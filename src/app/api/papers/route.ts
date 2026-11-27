import { randomUUID } from "node:crypto";
import { tasks } from "@trigger.dev/sdk";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerDatabase } from "@/lib/database";
import { MAX_BYTES, PAPER_BUCKET } from "@/lib/papers";
import type { analysePaper } from "@/trigger/analyse-paper";

const uuid = z.string().uuid();
const fields = "id,filename,exam,year,tier,shift,language,pages,status,progress,created_at,error,notes,references,reference_summary";
const mutation = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), filename: z.string().trim().min(1).max(240), bytes: z.number().int().min(1).max(MAX_BYTES) }),
  z.object({ action: z.literal("queue"), id: uuid }),
  z.object({ action: z.literal("delete"), id: uuid }),
  z.object({ action: z.literal("attempt"), id: uuid, option: z.number().int().min(0).max(99).nullable(), seconds: z.number().int().min(0).max(3600) }),
]);
const response = (message: string, status: number) => NextResponse.json({ error: message }, { status });
const json = (data: unknown) => NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });

async function authenticate(request: Request) {
  const token = request.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return null;
  const db = createServerDatabase(token);
  const { data, error } = await db.auth.getUser(token);
  return !error && data.user ? { db, user: data.user } : null;
}

export async function GET(request: Request) {
  try {
    const session = await authenticate(request);
    if (!session) return response("Your workspace session has expired.", 401);
    const { db, user } = session;
    const params = new URL(request.url).searchParams;
    const id = params.get("id");
    const related = params.get("related");
    if (related) {
      if (!uuid.safeParse(related).success) return response("Invalid question ID.", 400);
      const { data, error } = await db.rpc("related_questions", { question: related });
      if (error) throw error;
      return json(data);
    }
    if (id) {
      if (!uuid.safeParse(id).success) return response("Invalid paper ID.", 400);
      const { data: paper, error } = await db.from("papers").select(fields).eq("id", id).maybeSingle();
      if (error) throw error;
      if (!paper) return response("Paper not found.", 404);
      if (paper.status !== "ready") return json(paper);
      const [questions, signed, breakdown] = await Promise.all([
        db.from("questions").select("id,data").eq("paper_id", id).order("ordinal").limit(1000),
        db.storage.from(PAPER_BUCKET).createSignedUrl(`${user.id}/${id}.pdf`, 3600),
        db.rpc("paper_breakdown", { paper: id }),
      ]);
      if (questions.error) throw questions.error;
      if (breakdown.error) throw breakdown.error;
      return json({ ...paper, questions: questions.data.map((row) => ({ ...row.data, id: row.id })), sourceUrl: signed.data?.signedUrl, breakdown: breakdown.data });
    }
    const [papers, attempts] = await Promise.all([
      db.from("papers").select(fields).order("created_at", { ascending: false }).limit(60),
      db.from("attempts").select("question_id,correct,seconds,skipped,subject").order("created_at", { ascending: false }).limit(1000),
    ]);
    if (papers.error) throw papers.error;
    if (attempts.error) throw attempts.error;
    return json({ papers: papers.data, attempts: attempts.data.map(({ question_id, ...attempt }) => ({ ...attempt, questionId: question_id })) });
  } catch {
    return response("The workspace could not load. Please try again.", 503);
  }
}

export async function POST(request: Request) {
  try {
    const session = await authenticate(request);
    if (!session) return response("Your workspace session has expired.", 401);
    const input = mutation.safeParse(await request.json().catch(() => null));
    if (!input.success) return response("Invalid request.", 400);
    const { user, db } = session;
    const admin = createServerDatabase();
    const body = input.data;
    if (body.action === "create") {
      if (!process.env.TRIGGER_SECRET_KEY) return response("Paper processing has not been configured.", 503);
      if (!body.filename.toLowerCase().endsWith(".pdf")) return response("Choose a PDF file.", 400);
      const { count, error } = await db.from("papers").select("id", { count: "exact", head: true });
      if (error) throw error;
      if ((count ?? 0) >= 60) return response("Your library is full. Delete a paper before uploading.", 429);
      const result = await admin.from("papers").insert({ owner_id: user.id, filename: body.filename, bytes: body.bytes }).select("id").single();
      if (result.error) throw result.error;
      return json({ id: result.data.id, path: `${user.id}/${result.data.id}.pdf` });
    }
    if (body.action === "attempt") {
      const { data, error } = await db.from("questions").select("data").eq("id", body.id).maybeSingle();
      if (error) throw error;
      if (!data) return response("Question not found.", 404);
      const skipped = body.option === null;
      if (body.option !== null && body.option >= data.data.options.length) return response("Invalid option.", 400);
      const result = await admin.from("attempts").insert({
        owner_id: user.id, question_id: body.id, seconds: body.seconds, skipped,
        correct: skipped || data.data.answer === null ? null : body.option === data.data.answer,
        subject: data.data.subject,
      });
      if (result.error) throw result.error;
      return json({ ok: true });
    }
    const { data: paper, error } = await db.from("papers").select("status").eq("id", body.id).maybeSingle();
    if (error) throw error;
    if (!paper) return response("Paper not found.", 404);
    const path = `${user.id}/${body.id}.pdf`;
    if (body.action === "delete") {
      const removed = await admin.storage.from(PAPER_BUCKET).remove([path]);
      if (removed.error) throw removed.error;
      const deleted = await admin.from("papers").delete().eq("owner_id", user.id).eq("id", body.id);
      if (deleted.error) throw deleted.error;
      return json({ ok: true });
    }
    if (!["uploading", "failed"].includes(paper.status)) return json({ ok: true });
    const runId = randomUUID();
    const reserved = await admin.from("papers").update({ status: "queued", progress: 3, error: null, run_id: runId })
      .eq("owner_id", user.id).eq("id", body.id).eq("status", paper.status).select("id").maybeSingle();
    if (reserved.error) throw reserved.error;
    if (reserved.data) {
      try {
        await tasks.trigger<typeof analysePaper>("analyse-paper", { paperId: body.id, runId }, { idempotencyKey: runId });
      } catch {
        await admin.from("papers").update({ status: "failed", error: "Could not queue analysis. Please retry." }).eq("id", body.id).eq("run_id", runId).eq("status", "queued");
        return response("Could not queue analysis. Try again from your library.", 503);
      }
    }
    return json({ ok: true });
  } catch {
    return response("The request could not finish. Please try again.", 503);
  }
}
