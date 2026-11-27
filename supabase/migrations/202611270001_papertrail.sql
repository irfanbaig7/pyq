create extension if not exists vector with schema extensions;

create table public.papers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  filename text not null,
  bytes integer not null check (bytes between 1 and 20971520),
  exam text, year integer, tier text, shift text, language text,
  pages integer not null default 0,
  status text not null default 'uploading' check (status in ('uploading','queued','reading','analysing','ready','failed')),
  progress integer not null default 0 check (progress between 0 and 100),
  error text,
  notes jsonb not null default '[]',
  "references" jsonb not null default '[]',
  reference_summary text,
  run_id uuid,
  created_at timestamptz not null default now()
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  paper_id uuid not null references public.papers(id) on delete cascade,
  ordinal integer not null,
  data jsonb not null,
  embedding extensions.vector(1536),
  search_text tsvector generated always as (
    to_tsvector('simple', coalesce(data->>'text','') || ' ' ||
    coalesce(data->>'topic','') || ' ' || coalesce(data->>'subtopic',''))
  ) stored,
  unique (paper_id, ordinal)
);

create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  correct boolean,
  seconds integer not null check (seconds between 0 and 3600),
  skipped boolean not null,
  subject text not null,
  created_at timestamptz not null default now()
);

create index papers_owner_idx on public.papers(owner_id, created_at desc);
create index attempts_owner_idx on public.attempts(owner_id, created_at desc);
create index attempts_question_idx on public.attempts(question_id);
create index question_search_idx on public.questions using gin(search_text);

alter table public.papers enable row level security;
alter table public.questions enable row level security;
alter table public.attempts enable row level security;
create policy paper_read on public.papers for select to authenticated using (owner_id = (select auth.uid()));
create policy question_read on public.questions for select to authenticated using (
  exists (select 1 from public.papers p where p.id = paper_id and p.owner_id = (select auth.uid()) and p.status = 'ready')
);
create policy attempt_read on public.attempts for select to authenticated using (owner_id = (select auth.uid()));
grant select on public.papers, public.questions, public.attempts to authenticated;
grant all on public.papers, public.questions, public.attempts to service_role;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('papers', 'papers', false, 20971520, array['application/pdf']);

create policy upload_own_paper on storage.objects for insert to authenticated with check (
  bucket_id = 'papers' and exists (
    select 1 from public.papers p
    where p.owner_id = (select auth.uid()) and p.status = 'uploading'
    and storage.objects.name = p.owner_id::text || '/' || p.id::text || '.pdf'
  )
);
create policy read_own_paper on storage.objects for select to authenticated using (
  bucket_id = 'papers' and (storage.foldername(name))[1] = (select auth.uid())::text
);

create function public.publish_paper(paper uuid, run uuid, info jsonb, items jsonb) returns void
language plpgsql set search_path = public, extensions as $$
begin
  perform 1 from public.papers where id = paper and run_id = run and status = 'analysing' for update;
  if not found then return; end if;
  delete from public.questions where paper_id = paper;
  insert into public.questions(paper_id, ordinal, data, embedding)
  select paper, ordinality, value - 'embedding', (value->>'embedding')::extensions.vector
  from jsonb_array_elements(items) with ordinality;
  update public.papers set status = 'ready', progress = 100, error = null,
    exam = info->>'exam', year = (info->>'year')::integer, tier = info->>'tier',
    shift = info->>'shift', language = info->>'language',
    notes = coalesce(info->'notes', '[]'::jsonb),
    "references" = coalesce(info->'references', '[]'::jsonb),
    reference_summary = info->>'referenceSummary'
  where id = paper;
end;
$$;
revoke all on function public.publish_paper(uuid, uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.publish_paper(uuid, uuid, jsonb, jsonb) to service_role;

create function public.related_questions(question uuid) returns table (id uuid, paper_id uuid, data jsonb, exam text, year integer)
language sql stable set search_path = public, extensions as $$
  select q.id, q.paper_id, q.data, p.exam, p.year
  from public.questions seed
  join public.questions q on q.id <> seed.id
  join public.papers p on p.id = q.paper_id
  where seed.id = question
    and (q.search_text @@ plainto_tsquery('simple', seed.data->>'subtopic')
      or (q.embedding <=> seed.embedding) < 0.42)
  order by coalesce(q.embedding <=> seed.embedding, 1)
    - case when q.search_text @@ plainto_tsquery('simple', seed.data->>'subtopic') then 0.15 else 0 end
  limit 6
$$;
revoke all on function public.related_questions(uuid) from public, anon;
grant execute on function public.related_questions(uuid) to authenticated;

create function public.paper_breakdown(paper uuid) returns jsonb
language sql stable set search_path = public as $$
  with seed as (select * from public.papers where id = paper and status = 'ready'),
  items as (select data from public.questions where paper_id = paper),
  dimensions as (
    select labels.dimension, labels.name from items
    cross join lateral (values ('topics', data->>'topic'), ('subjects', data->>'subject'),
      ('micro', data->>'subtopic'), ('framing', data->>'framing')) labels(dimension, name)
    union all
    select 'traps', trap from items cross join lateral jsonb_array_elements_text(data->'traps') t(trap)
  ),
  totals as (select dimension, name, count(*) as count from dimensions where name <> '' group by dimension, name),
  trends as (
    select p.year,
      round(100.0 * count(*) filter (where q.data->>'difficulty' = 'Hard') / count(*)) as "Hard questions",
      round(100.0 * count(*) filter (where q.data->>'framing' ~* 'statement|assertion') / count(*)) as "Statement-based"
    from seed s join public.papers p on p.owner_id = s.owner_id
      and lower(trim(p.exam)) = lower(trim(s.exam))
      and lower(trim(coalesce(p.tier, ''))) = lower(trim(coalesce(s.tier, '')))
    join public.questions q on q.paper_id = p.id
    where s.year is not null and p.year is not null and p.status = 'ready'
    group by p.year
  ),
  groups as (
    select label.dimension, coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'count', t.count)
      order by t.count desc, t.name) filter (where t.name is not null), '[]'::jsonb) as entries
    from unnest(array['topics','subjects','micro','framing','traps']) label(dimension)
    left join totals t using (dimension) group by label.dimension
  )
  select (select jsonb_object_agg(dimension, entries) from groups)
    || jsonb_build_object(
      'avgEffort', coalesce((select round(avg((data->>'effort')::integer)) from items), 0),
      'trend', coalesce((select jsonb_agg(to_jsonb(trends) order by year) from trends), '[]'::jsonb)
    )
  from seed
$$;
revoke all on function public.paper_breakdown(uuid) from public, anon;
grant execute on function public.paper_breakdown(uuid) to authenticated;
