import { task, logger } from "@trigger.dev/sdk";
import { createServerDatabase } from "../lib/database";
import { analysePdf } from "../lib/extract";
import { MAX_BYTES, PAPER_BUCKET } from "../lib/papers";

type Payload = { paperId: string; runId: string };

export const analysePaper = task({
  id: "analyse-paper",
  queue: { concurrencyLimit: 4 },
  retry: { maxAttempts: 2 },
  onFailure: async ({ payload, error }) => {
    const { paperId, runId } = payload;
    logger.error("Analysis failed", { paperId, errorType: error instanceof Error ? error.name : "Unknown" });
    const message = error instanceof Error && /^(Papers must|No readable exam|The uploaded file)/.test(error.message)
      ? error.message : "Analysis could not finish. Check that the PDF opens and retry.";
    const db = createServerDatabase();
    const result = await db.from("papers").update({ status: "failed", error: message }).eq("id", paperId).eq("run_id", runId).neq("status", "ready");
    if (result.error) throw result.error;
  },
  run: async ({ paperId, runId }: Payload) => {
    const db = createServerDatabase();
    const { data: paper, error } = await db.from("papers").select("owner_id,status")
      .eq("id", paperId).eq("run_id", runId).maybeSingle();
    if (error) throw error;
    if (!paper || paper.status === "ready") return;
    const { data: file, error: downloadError } = await db.storage.from(PAPER_BUCKET).download(`${paper.owner_id}/${paperId}.pdf`);
    if (downloadError) throw downloadError;
    if (!file.size || file.size > MAX_BYTES || !new TextDecoder().decode(await file.slice(0, 5).arrayBuffer()).startsWith("%PDF-")) {
      throw new Error("The uploaded file is not a supported PDF.");
    }
    const setProgress = async (status: string, progress: number, pages: number) => {
      const result = await db.from("papers").update({ status, progress, pages })
        .eq("id", paperId).eq("run_id", runId).select("id").maybeSingle();
      if (result.error) throw result.error;
      if (!result.data) throw new Error("Paper processing was cancelled.");
    };
    await setProgress("reading", 10, 0);
    const { info, items } = await analysePdf(await file.arrayBuffer(), setProgress);
    const result = await db.rpc("publish_paper", { paper: paperId, run: runId, info, items });
    if (result.error) throw result.error;
  },
});
