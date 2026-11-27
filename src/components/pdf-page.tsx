"use client";

import { useEffect, useRef, useState } from "react";

export function PdfPage({ url, page }: { url: string; page: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let active = true;
    let dispose = () => {};
    const target = canvas.current;
    if (!target) return;
    async function render(target: HTMLCanvasElement) {
      const pdfjs = await import("pdfjs-dist");
      if (!active) return;
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      const loading = pdfjs.getDocument({ url });
      dispose = () => { void loading.destroy().catch(() => undefined); };
      const document = await loading.promise;
      if (!active) return;
      const source = await document.getPage(page);
      if (!active) return;
      const base = source.getViewport({ scale: 1 });
      const width = target.parentElement?.clientWidth || 640;
      const viewport = source.getViewport({ scale: Math.min(width / base.width, 1.5) * Math.min(window.devicePixelRatio || 1, 2) });
      target.width = Math.ceil(viewport.width);
      target.height = Math.ceil(viewport.height);
      const task = source.render({ canvas: target, viewport });
      const destroyDocument = dispose;
      dispose = () => { task.cancel(); destroyDocument(); };
      await task.promise;
      if (active) setState("ready");
    }
    render(target).catch(() => { if (active) setState("error"); });
    return () => { active = false; dispose(); };
  }, [url, page]);

  return <div className="pdf-canvas">
    {state !== "ready" && <p role="status">{state === "loading" ? "Rendering original page…" : "Couldn’t render this page. Open the PDF using the source link above."}</p>}
    <canvas ref={canvas} hidden={state !== "ready"} aria-label={`Original paper page ${page}`} />
  </div>;
}
