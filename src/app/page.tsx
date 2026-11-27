import { Workspace } from "@/components/workspace";

export default function Home() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.TRIGGER_SECRET_KEY);
  return <Workspace configured={configured} />;
}
