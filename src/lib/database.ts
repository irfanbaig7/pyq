import { createClient } from "@supabase/supabase-js";

let browserDatabase: ReturnType<typeof createClient> | undefined;

function required(value: string | undefined, name: string) {
  if (!value) throw new Error(`Missing configuration: ${name}`);
  return value;
}

export function createBrowserDatabase() {
  return browserDatabase ??= createClient(
    required(process.env.NEXT_PUBLIC_SUPABASE_URL, "Supabase URL"),
    required(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, "Supabase publishable key"),
  );
}

export function createServerDatabase(token?: string) {
  const key = token
    ? required(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, "Supabase publishable key")
    : required(process.env.SUPABASE_SERVICE_ROLE_KEY, "Supabase service role key");
  return createClient(required(process.env.NEXT_PUBLIC_SUPABASE_URL, "Supabase URL"), key, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: token ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
  });
}
