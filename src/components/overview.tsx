"use client";

import { ArrowUpRight, BookOpen, ChartNoAxesCombined, CircleHelp, Files, Fingerprint, Link2, ScanSearch, ShieldAlert } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { comparable, tally, type Paper } from "@/lib/papers";

const colors = ["#594bcc", "#9185e3", "#54a387", "#f1b474", "#b0a6e8"];

export function Overview({ papers, paper, openQuestions }: { papers: Paper[]; paper: Paper; openQuestions: (topic?: string) => void }) {
  const questions = paper.questions ?? [];
  const breakdown = paper.breakdown;
  const peers = papers.filter((item) => item.status === "ready" && comparable(paper, item));
  const cohort = peers.length ? peers : [paper];
  const all = cohort.flatMap((item) => item.questions ?? []);
  const topics = breakdown?.topics ?? tally(questions.map((item) => item.topic));
  const subjects = breakdown?.subjects ?? tally(questions.map((item) => item.subject));
  const themes = tally(all.map((item) => item.theme)).filter((item) => item.count > 1).slice(0, 5);
  const grouped = new Map<number, { total: number; hard: number; statements: number }>();
  for (const entry of peers) {
    if (!entry.year || !entry.questions?.length) continue;
    const aggregate = grouped.get(entry.year) ?? { total: 0, hard: 0, statements: 0 };
    aggregate.total += entry.questions.length;
    aggregate.hard += entry.questions.filter((item) => item.difficulty === "Hard").length;
    aggregate.statements += entry.questions.filter((item) => /statement|assertion/i.test(item.framing)).length;
    grouped.set(entry.year, aggregate);
  }
  const loadedTrend = [...grouped].sort(([a], [b]) => a - b).map(([year, entry]) => ({
    year, "Hard questions": Math.round(100 * entry.hard / entry.total), "Statement-based": Math.round(100 * entry.statements / entry.total),
  }));
  const trend = peers.every((entry) => entry.questions) ? loadedTrend : breakdown?.trend ?? loadedTrend;
  const traps = breakdown?.traps ?? tally(questions.flatMap((item) => item.traps));
  const micro = breakdown?.micro ?? tally(questions.map((item) => item.subtopic));
  const reviews = questions.filter((item) => item.review);
  const effort = breakdown?.avgEffort ?? (questions.length ? Math.round(questions.reduce((sum, item) => sum + item.effort, 0) / questions.length) : 0);
  const metrics = [
    { icon: Files, label: "Questions analysed", value: questions.length, detail: `Across ${paper.pages} source pages`, color: "purple" },
    { icon: BookOpen, label: "Topics covered", value: topics.length, detail: `${micro.length} micro-topics mapped`, color: "green" },
    { icon: Fingerprint, label: "Recurring themes", value: tally(all.map((item) => item.theme)).filter((item) => item.count > 1).length, detail: `Across ${cohort.length} comparable ${cohort.length === 1 ? "paper" : "papers"}`, color: "yellow" },
    { icon: ChartNoAxesCombined, label: "Avg. question effort", value: `${effort}s`, detail: "AI estimate", color: "blue" },
  ];

  return <>
    {!!paper.notes?.length && <div className="notice" role="status">{paper.notes.join(" ")}</div>}
    <div className="metric-grid">
      {metrics.map(({ icon: Icon, label, value, detail, color }) => <article className="card metric" key={label}>
        <div className={`metric-icon ${color}`}><Icon size={18} /></div>
        <p>{label}</p><strong>{value}</strong><small>{detail}</small>
      </article>)}
    </div>
    <div className="section-title"><h2>Paper insights</h2><button className="text-button" onClick={() => openQuestions()}>Explore questions <ArrowUpRight size={16} /></button></div>
    <div className="insight-grid">
      <article className="card insight-card">
        <header><div><h3>Topic weightage</h3><p>{topics[0] ? `Start with ${topics[0].name}, the most common topic here.` : "Where this paper concentrated its questions"}</p></div><BookOpen size={19} /></header>
        <div className="bar-list">{topics.slice(0, 6).map((topic, index) => <button className="bar-row" key={topic.name} onClick={() => openQuestions(topic.name)}>
          <span>{topic.name}</span><span className="bar-track"><span style={{ width: `${topic.count / (topics[0]?.count || 1) * 100}%`, background: colors[index % colors.length] }} /></span><b>{topic.count}</b>
        </button>)}</div>
      </article>
      <article className="card insight-card">
        <header><div><h3>Section breakdown</h3><p>Share of extracted questions by subject</p></div><ScanSearch size={19} /></header>
        <div className="distribution" role="img" aria-label={subjects.map((entry) => `${entry.name}: ${entry.count}`).join(", ")}>
          {subjects.map((entry, index) => <span key={entry.name} style={{ flex: entry.count, background: colors[index % colors.length] }} />)}
        </div>
        <div className="legend">{subjects.map((entry, index) => <div key={entry.name}><span className="legend-dot" style={{ background: colors[index % colors.length] }} /><span>{entry.name}</span><b>{entry.count}</b></div>)}</div>
      </article>
      <article className="card insight-card">
        <header><div><h3>Difficulty & framing over time</h3><p>Estimated difficulty and question styles by year</p></div><ChartNoAxesCombined size={19} /></header>
        {trend.length > 1 ? <><div className="chart">
          <ResponsiveContainer width="100%" height={154}><AreaChart data={trend} margin={{ left: -18, right: 10, top: 10 }}>
            <CartesianGrid stroke="#eceaf2" vertical={false} /><XAxis dataKey="year" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis domain={[0, 100]} tickFormatter={(value) => `${value}%`} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip formatter={(value) => `${value}%`} /><Area type="monotone" dataKey="Hard questions" stroke="#594bcc" fill="#ece8ff" />
            <Area type="monotone" dataKey="Statement-based" stroke="#54a387" fill="transparent" />
          </AreaChart></ResponsiveContainer>
        </div><div className="chart-key"><span><i /> Hard questions</span><span><i /> Statement-based</span></div></> : <p className="empty-inline">Upload papers from another year of this exam to compare trends.</p>}
      </article>
      <article className="card insight-card">
        <header><div><h3>Recurring themes</h3><p>Concepts that appear more than once in this set</p></div><Fingerprint size={19} /></header>
        {themes.length ? <div className="legend">{themes.map((entry) => <div key={entry.name}><span>{entry.name}</span><b>{entry.count} questions</b></div>)}</div> : <p className="empty-inline">Repeated themes will appear as more questions are analysed.</p>}
      </article>
      <article className="card insight-card">
        <header><div><h3>Question traps</h3><p>Wording and distractors worth a second look</p></div><ShieldAlert size={19} /></header>
        {traps.length ? <div className="legend">{traps.map((entry) => <div key={entry.name}><span>{entry.name}</span><b>{entry.count}</b></div>)}</div> : <p className="empty-inline">No clear trap patterns were identified in this paper.</p>}
        <div className="tag-list">{(breakdown?.framing ?? tally(questions.map((item) => item.framing))).map((entry) => <span className="tag" key={entry.name}>{entry.name} · {entry.count}</span>)}</div>
      </article>
      <article className="card insight-card">
        <header><div><h3>Micro-topic map</h3><p>The specific concepts that each question tests</p></div><BookOpen size={19} /></header>
        <div className="tag-list">{micro.slice(0, 18).map((entry) => <button className="tag tag-button" key={entry.name} onClick={() => openQuestions(entry.name)}>{entry.name} · {entry.count}</button>)}</div>
      </article>
      <article className="card insight-card">
        <header><div><h3>Questions to review</h3><p>Potential surprises or extraction ambiguities</p></div><CircleHelp size={19} /></header>
        {reviews.length ? <div className="legend">{reviews.slice(0, 5).map((question) => <button className="review-link" key={question.id} onClick={() => openQuestions(question.subtopic)}><strong>Q{question.number}</strong> {question.review}</button>)}</div>
          : <p className="empty-inline">No questions flagged for review in this paper.</p>}
      </article>
      {!!paper.references?.length && <article className="card insight-card">
        <header><div><h3>Official references</h3><p>Sources found for this exam or topic</p></div><Link2 size={19} /></header>
        {paper.reference_summary && <p className="empty-inline reference-summary">{paper.reference_summary}</p>}
        <div className="legend">{paper.references.map((source) => <a key={source.url} className="text-button" href={source.url} target="_blank" rel="noreferrer">{source.title}</a>)}</div>
      </article>}
    </div>
  </>;
}
