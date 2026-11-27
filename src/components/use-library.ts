"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createBrowserDatabase } from "@/lib/database";
import { demoPapers } from "@/lib/demo";
import { ACTIVE_STATUS, MAX_BYTES, PAPER_BUCKET, type Attempt, type Paper } from "@/lib/papers";

export function useLibrary(configured: boolean) {
  const db = useMemo(() => configured ? createBrowserDatabase() : null, [configured]);
  const [papers, setPapers] = useState<Paper[]>(configured ? [] : demoPapers);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [loading, setLoading] = useState(configured);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [id, select] = useState(configured ? "" : demoPapers[0].id);

  const request = useCallback(async <T,>(path = "", payload?: object): Promise<T> => {
    if (!db) throw new Error("Live uploads are available once processing is configured.");
    const { data } = await db.auth.getSession();
    if (!data.session) throw new Error("Your guest workspace is unavailable. Refresh to reconnect.");
    const response = await fetch(`/api/papers${path}`, {
      method: payload ? "POST" : "GET",
      headers: { Authorization: `Bearer ${data.session.access_token}`, "Content-Type": "application/json" },
      body: payload ? JSON.stringify(payload) : undefined,
      cache: "no-store",
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? "Unable to finish the request.");
    return result;
  }, [db]);

  const refresh = useCallback(async () => {
    if (!db) return;
    const result = await request<{ papers: Paper[]; attempts: Attempt[] }>();
    setAttempts(result.attempts);
    setPapers((current) => result.papers.map((entry) => ({ ...current.find((paper) => paper.id === entry.id), ...entry })));
    select((current) => result.papers.some((entry) => entry.id === current) ? current : result.papers[0]?.id ?? "");
  }, [db, request]);

  useEffect(() => {
    if (!db) return;
    let running = true;
    async function start() {
      try {
        const session = await db!.auth.getSession();
        if (session.error) throw session.error;
        if (!session.data.session) {
          const login = await db!.auth.signInAnonymously();
          if (login.error) throw login.error;
        }
        if (running) await refresh();
      } catch (problem) {
        if (running) setError(problem instanceof Error ? problem.message : "Workspace could not connect.");
      } finally {
        if (running) setLoading(false);
      }
    }
    void start();
    return () => { running = false; };
  }, [db, refresh]);

  const paper = papers.find((item) => item.id === id);
  const needsPolling = papers.some((item) => ACTIVE_STATUS.includes(item.status) && item.status !== "uploading");
  useEffect(() => {
    if (!needsPolling) return;
    const timer = window.setInterval(() => void refresh().catch(() => undefined), 3500);
    return () => window.clearInterval(timer);
  }, [needsPolling, refresh]);

  const pendingDetails = papers.filter((item) => item.status === "ready" && !item.questions).map((item) => item.id).join(",");
  useEffect(() => {
    if (!pendingDetails) return;
    let active = true;
    const load = async () => {
      const ids = pendingDetails.split(",");
      for (let i = 0; i < ids.length && active; i += 4) {
        const results = await Promise.allSettled(ids.slice(i, i + 4).map((entry) => request<Paper>(`?id=${entry}`)));
        if (!active) return;
        const received = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
        setPapers((current) => current.map((entry) => received.find((item) => item.id === entry.id) ?? entry));
        if (received.length !== results.length) {
          setError("Some paper details couldn’t load. Refresh the workspace to try again.");
        }
      }
    };
    void load();
    return () => { active = false; };
  }, [pendingDetails, request]);

  async function upload(file: File) {
    if (!db || uploading) return;
    if (!file.name.toLowerCase().endsWith(".pdf") || !file.size || file.size > MAX_BYTES) {
      setError("Choose a PDF between 1 byte and 20 MB.");
      return;
    }
    setUploading(true);
    setError("");
    let created: { id: string; path: string } | undefined;
    let fileSaved = false;
    try {
      const header = await file.slice(0, 5).text();
      if (header !== "%PDF-") throw new Error("This file does not appear to be a valid PDF.");
      created = await request<{ id: string; path: string }>("", { action: "create", filename: file.name, bytes: file.size });
      const result = await db.storage.from(PAPER_BUCKET).upload(created.path, file, { contentType: "application/pdf" });
      if (result.error) throw result.error;
      fileSaved = true;
      await request("", { action: "queue", id: created.id });
      await refresh();
      select(created.id);
    } catch (problem) {
      if (created && !fileSaved) await request("", { action: "delete", id: created.id }).catch(() => undefined);
      await refresh().catch(() => undefined);
      setError(problem instanceof Error ? problem.message : "Upload could not finish.");
    } finally {
      setUploading(false);
    }
  }

  async function mutate(action: "queue" | "delete", entry: string) {
    setError("");
    try {
      await request("", { action, id: entry });
      await refresh();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "The change could not be saved.");
    }
  }

  async function record(attempt: Attempt, option: number | null) {
    if (!configured) {
      setAttempts((current) => [attempt, ...current]);
      return;
    }
    await request("", { action: "attempt", id: attempt.questionId, seconds: attempt.seconds, option });
    setAttempts((current) => [attempt, ...current]);
  }

  return { papers, paper, attempts, select, loading, error, setError, uploading, upload, mutate, request, record };
}
