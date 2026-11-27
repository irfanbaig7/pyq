"use client";

import { useRef, useState } from "react";
import { Activity, BookOpen, ChartNoAxesCombined, ChevronDown, CircleHelp, ClipboardCheck, FileText, Files, FolderOpen, Layers3, LayoutDashboard, ScanLine, Sparkles, Trash2, UploadCloud } from "lucide-react";
import { MAX_PAGES, type Paper } from "@/lib/papers";
import { Overview } from "./overview";
import { Practice } from "./practice";
import { Questions } from "./questions";
import { Button } from "./ui/button";
import { Modal } from "./ui/modal";
import { useLibrary } from "./use-library";

const navigation = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Paper library", icon: FolderOpen },
  { name: "Question explorer", icon: ScanLine },
  { name: "Practice", icon: ClipboardCheck },
] as const;
type View = typeof navigation[number]["name"];

function paperName(paper: Paper) {
  return [paper.exam, paper.tier, paper.year].filter(Boolean).join(" · ") || paper.filename;
}

function Hero({ onUpload }: { onUpload: () => void }) {
  return <section className="hero">
    <div className="hero-text">
      <div className="hero-kicker"><Sparkles size={15} /> AI-powered paper analysis</div>
      <h1>Find the patterns.<br /><em>Study what matters.</em></h1>
      <p>Upload a previous year paper and turn it into topic insights, question breakdowns and focused practice.</p>
      <Button className="hero-button" onClick={onUpload}><UploadCloud size={18} /> Upload a paper</Button>
    </div>
    <div className="hero-art" aria-hidden="true">
      <div className="orbit orbit-one" /><div className="orbit orbit-two" />
      <Sparkles className="art-star" size={29} />
      <div className="art-sheet back-sheet"><div /><div /><div /></div>
      <div className="art-sheet front-sheet"><div className="art-icon"><FileText size={21} /></div><div className="art-line long" /><div className="art-line" /><div className="art-line short" />
        <div className="art-chart"><i /><i /><i /><i /><i /></div></div>
      <div className="art-float"><Activity size={19} /></div>
    </div>
  </section>;
}

export function Workspace({ configured }: { configured: boolean }) {
  const library = useLibrary(configured);
  const { papers, paper, attempts, loading, uploading, error, request, record, select } = library;
  const [view, setView] = useState<View>("Overview");
  const [topic, setTopic] = useState("");
  const [questionId, setQuestionId] = useState("");
  const [dialog, setDialog] = useState<"upload" | "help" | null>(null);
  const [deleting, setDeleting] = useState<Paper | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  function choosePaper(id: string) {
    select(id); setTopic(""); setQuestionId("");
  }

  function openQuestions(filter = "") {
    setTopic(filter); setQuestionId(""); setView("Question explorer");
  }

  async function upload(file?: File) {
    if (!file || !configured) return;
    setDialog(null); setView("Overview"); setTopic(""); setQuestionId("");
    await library.upload(file);
  }

  return <div className="workspace">
    <aside className="sidebar">
      <button className="brand" onClick={() => setView("Overview")}><span><Layers3 size={22} /></span><strong>papertrail<span>.</span></strong></button>
      <nav aria-label="Workspace">
        <p>Workspace</p>
        {navigation.map(({ name, icon: Icon }) => <button key={name} aria-current={view === name ? "page" : undefined} className={view === name ? "active" : ""} onClick={() => setView(name)}><Icon size={19} /><span>{name}</span></button>)}
      </nav>
      <div className="sidebar-bottom">
        <button className="help-link" onClick={() => setDialog("help")}><CircleHelp size={18} /><span>Help & guide</span></button>
        <div className="profile"><span>{configured ? "G" : "D"}</span><div><strong>{configured ? "Guest workspace" : "Demo workspace"}</strong><small>{configured ? "Private library" : "Illustrative papers"}</small></div></div>
      </div>
    </aside>
    <div className="workspace-main">
      <header className="topbar"><div><span>Workspace</span><span className="crumb">/</span><strong>{view}</strong></div><Button variant="outline" onClick={() => setDialog("upload")}><UploadCloud size={17} /> <span>Upload paper</span></Button></header>
      <main>
        {view === "Overview" && <Hero onUpload={() => setDialog("upload")} />}
        {view !== "Overview" && <div className="page-heading"><h1>{view}</h1><p>{view === "Paper library" ? "Manage your uploaded papers and open their analyses." : view === "Question explorer" ? "Find questions by topic and trace insights to the original paper." : "Work through original questions and track your speed and accuracy."}</p></div>}
        {!configured && <div className="demo-note"><FlaskIcon /> Sample workspace using illustrative questions</div>}
        {error && <div className="notice" role="alert">{error}<button className="text-button" onClick={() => library.setError("")}>Dismiss</button></div>}
        {uploading && <div className="notice" role="status"><UploadCloud size={17} /> Uploading your PDF…</div>}
        {loading ? <div className="card empty-state" role="status"><Files size={26} /><h2>Loading your workspace…</h2></div>
          : view === "Paper library" ? <>
            {papers.length ? <div className="card library-list">{papers.map((item) => <div className="library-row" key={item.id}>
              <span className="metric-icon purple"><FileText size={19} /></span>
              <button className="library-name" onClick={() => { choosePaper(item.id); setView("Overview"); }}><strong>{paperName(item)}</strong><small>{item.filename}</small></button>
              <span className="tag">{item.status === "ready" ? "Ready" : item.status}</span>
              {configured && <button className="icon-button" aria-label={`Delete ${item.filename}`} onClick={() => setDeleting(item)}><Trash2 size={18} /></button>}
            </div>)}</div> : <EmptyWorkspace onUpload={() => setDialog("upload")} />}
          </> : !paper ? <EmptyWorkspace onUpload={() => setDialog("upload")} />
            : <>
              <div className="analysis-heading"><div><h2>{view === "Overview" ? "Analysis overview" : "Selected paper"}</h2>
                <p>{[paper.exam || "Exam unconfirmed", paper.tier, paper.year, paper.shift, paper.language].filter(Boolean).join(" · ")}</p></div>
                <label className="paper-picker"><FileText size={17} /><select aria-label="Selected paper" value={paper.id} onChange={(event) => choosePaper(event.target.value)}>
                  {papers.map((item) => <option key={item.id} value={item.id}>{paperName(item)}</option>)}</select><ChevronDown size={16} /></label>
              </div>
              {paper.status !== "ready" ? <div className="card empty-state process-state" role="status">
                <ScanLine size={30} /><h2>{paper.status === "failed" ? "Analysis needs a retry" : paper.status === "reading" ? "Reading your paper" : paper.status === "analysing" ? "Analysing questions" : "Waiting to analyse"}</h2>
                <p>{paper.error || paper.filename}</p>
                {["failed", "uploading"].includes(paper.status) ? <Button variant="outline" onClick={() => void library.mutate("queue", paper.id)}>Retry processing</Button>
                  : <><progress max={100} value={paper.progress} aria-label="Analysis progress" /><small>{paper.progress}% · You can come back later.</small></>}
              </div> : !paper.questions ? <div className="card empty-state" role="status"><h2>Loading analysis…</h2></div>
                : view === "Overview" ? <Overview papers={papers} paper={paper} openQuestions={openQuestions} />
                  : view === "Practice" ? <Practice key={paper.id} paper={paper} attempts={attempts} record={record} />
                    : <Questions key={paper.id} paper={paper} papers={papers} topic={topic} setTopic={setTopic} questionId={questionId} selectQuestion={setQuestionId} request={request}
                      goToRelated={(id, question) => { select(id); setTopic(""); setQuestionId(question); }} />}
            </>}
        <footer className="workspace-footer"><Layers3 size={15} /> Papertrail <span>Previous year question workspace</span></footer>
      </main>
    </div>
    <Modal open={dialog === "upload"} onChange={(open) => { if (!open) setDialog(null); }} title="Upload a paper" description="Papertrail reads the PDF and identifies the exam automatically.">
      {configured ? <div className={`drop-zone ${dragging ? "dragging" : ""}`}
        onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)}
        onDrop={(event) => { event.preventDefault(); setDragging(false); void upload(event.dataTransfer.files[0]); }}>
        <UploadCloud size={34} /><strong>Drop your PDF here</strong><p>Up to 20 MB · {MAX_PAGES} pages</p>
        <input type="file" accept=".pdf,application/pdf" hidden ref={fileInput} onChange={(event) => void upload(event.target.files?.[0])} />
        <Button onClick={() => fileInput.current?.click()}>Browse files</Button>
      </div> : <div className="drop-zone"><FileText size={30} /><strong>Live processing requires setup</strong><p>You can explore the sample papers and try timed practice now.</p><Button onClick={() => { setDialog(null); setView("Paper library"); }}>Explore sample papers</Button></div>}
    </Modal>
    <Modal open={dialog === "help"} onChange={(open) => { if (!open) setDialog(null); }} title="How Papertrail works" description="From paper to practice in one workspace.">
      <ol className="guide"><li>Upload a digital or scanned PDF. The app reads it in the background.</li><li>Open an analysis to see topic weightage and jump to source questions.</li><li>Use timed practice to track your pace, accuracy and skipped questions.</li></ol>
      <p className="empty-inline">AI estimates and suggested answers can be imperfect. Use the original PDF and the document key to verify important results.</p>
    </Modal>
    <Modal open={Boolean(deleting)} onChange={(open) => { if (!open) setDeleting(null); }} title="Delete this paper?" description="This removes the PDF, its analysis and its practice history from your workspace.">
      <div className="practice-actions"><Button variant="outline" onClick={() => setDeleting(null)}>Cancel</Button><Button onClick={() => { if (deleting) void library.mutate("delete", deleting.id); setDeleting(null); }}>Delete paper</Button></div>
    </Modal>
  </div>;
}

function FlaskIcon() { return <Sparkles size={14} />; }

function EmptyWorkspace({ onUpload }: { onUpload: () => void }) {
  return <div className="card empty-state"><BookOpen size={30} /><h2>Your workspace starts with a paper</h2><p>Upload a previous year PDF to see its analysis here.</p><Button onClick={onUpload}><UploadCloud size={17} /> Upload a paper</Button></div>;
}
