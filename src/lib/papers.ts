export type Difficulty = "Easy" | "Moderate" | "Hard";
export type PaperStatus = "uploading" | "queued" | "reading" | "analysing" | "ready" | "failed";

export interface Question {
  id: string;
  number: string;
  page: number;
  text: string;
  options: string[];
  subject: string;
  topic: string;
  subtopic: string;
  theme: string;
  framing: string;
  traps: string[];
  difficulty: Difficulty;
  effort: number;
  answer: number | null;
  answerStatus: "key" | "suggested" | "unknown";
  keyPage?: number;
  explanation: string;
  elimination: string[];
  review: string | null;
}

export interface Paper {
  id: string;
  filename: string;
  exam: string | null;
  year: number | null;
  tier: string | null;
  shift: string | null;
  language: string | null;
  pages: number;
  status: PaperStatus;
  progress: number;
  created_at: string;
  error?: string | null;
  notes?: string[];
  references?: { title: string; url: string }[];
  reference_summary?: string | null;
  questions?: Question[];
  sourceUrl?: string;
  breakdown?: {
    topics: Count[];
    subjects: Count[];
    micro: Count[];
    framing: Count[];
    traps: Count[];
    avgEffort: number;
    trend: { year: number; "Hard questions": number; "Statement-based": number }[];
  };
}

type Count = { name: string; count: number };

export interface Attempt {
  questionId: string;
  correct: boolean | null;
  seconds: number;
  skipped: boolean;
  subject: string;
}

export const MAX_BYTES = 20 * 1024 * 1024;
export const MAX_PAGES = 150;
export const PAPER_BUCKET = "papers";
export const ACTIVE_STATUS = ["uploading", "queued", "reading", "analysing"];

export function tally(values: string[]) {
  const counts = new Map<string, number>();
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));
  return [...counts].map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export function comparable(a: Paper, b: Paper) {
  const normalized = (value: string | null) => value?.trim().toLowerCase() ?? "";
  return Boolean(a.exam && b.exam && a.year && b.year &&
    normalized(a.exam) === normalized(b.exam) && normalized(a.tier) === normalized(b.tier));
}
