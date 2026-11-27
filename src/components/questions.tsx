"use client";

import { useEffect, useState } from "react";
import { BookOpen, ExternalLink, FileText, Search, Sparkles } from "lucide-react";
import { type Paper, type Question } from "@/lib/papers";
import { PdfPage } from "./pdf-page";

type Related = { id: string; paper_id: string; data: Question; exam: string | null; year: number | null };

export function Questions({ paper, papers, topic, setTopic, questionId, selectQuestion, goToRelated, request }: {
  paper: Paper; papers: Paper[]; topic: string; setTopic: (topic: string) => void;
  questionId: string; selectQuestion: (id: string) => void;
  goToRelated: (paperId: string, questionId: string) => void;
  request: <T>(path?: string, payload?: object) => Promise<T>;
}) {
  const [search, setSearch] = useState("");
  const [related, setRelated] = useState<Related[]>([]);
  const [relatedError, setRelatedError] = useState(false);
  const [preview, setPreview] = useState(false);
  const questions = paper.questions ?? [];
  const term = search.trim().toLowerCase();
  const filtered = questions.filter((question) =>
    (!topic || question.topic === topic || question.subtopic === topic) &&
    (!term || [question.text, question.number, question.topic, question.subtopic, ...question.traps]
      .some((field) => field.toLowerCase().includes(term))));
  const question = filtered.find((item) => item.id === questionId) ?? filtered[0];
  const selected = question?.id;
  const demo = paper.id.startsWith("demo-");

  useEffect(() => {
    if (!selected || demo) return;
    let active = true;
    request<Related[]>(`?related=${selected}`).then((data) => {
      if (active) { setRelated(data); setRelatedError(false); }
    }).catch(() => { if (active) { setRelated([]); setRelatedError(true); } });
    return () => { active = false; };
  }, [selected, demo, request]);

  const matches = demo && question
    ? papers.flatMap((entry) => (entry.questions ?? []).filter((item) => item.id !== selected && item.theme === question.theme)
      .map((item) => ({ id: item.id, paper_id: entry.id, data: item, exam: entry.exam, year: entry.year }))).slice(0, 5)
    : related;

  return <div className="explorer">
    <aside className="card question-list">
      <div className="question-controls">
        <label className="search"><Search size={17} /><input type="search" aria-label="Search questions" placeholder="Search questions…" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <select value={topic} aria-label="Filter by topic" onChange={(event) => setTopic(event.target.value)}>
          <option value="">All topics</option>
          {[...new Set(questions.flatMap((item) => [item.topic, item.subtopic]))].sort().map((item) => <option key={item}>{item}</option>)}
        </select>
      </div>
      <div className="question-navigation">
        {filtered.map((item) => <button type="button" key={item.id} aria-current={item.id === selected ? "true" : undefined} className={item.id === selected ? "selected" : ""} onClick={() => selectQuestion(item.id)}>
          <span className="question-number">Q{item.number}</span><span><strong>{item.subtopic}</strong><small>{item.text}</small></span>
        </button>)}
        {!filtered.length && <p className="empty-inline">No questions match your filters.</p>}
      </div>
    </aside>
    {question && <article className="card question-detail">
      <div className="question-meta"><span>Question {question.number} · Page {question.page}</span><span className="tag">{question.difficulty} · est. {question.effort}s</span></div>
      <div className="tag-list"><span className="tag accent">{question.subject}</span><span className="tag">{question.topic}</span><span className="tag">{question.subtopic}</span><span className="tag">{question.framing}</span></div>
      <h2>{question.text}</h2>
      {question.options.map((option, index) => <div className={`answer-option ${question.answer === index ? "correct" : ""}`} key={index}><span>{String.fromCharCode(65 + index)}</span>{option}</div>)}
      {!!question.traps.length && <div className="tag-list">{question.traps.map((trap) => <span className="tag warning" key={trap}>{trap}</span>)}</div>}
      <div className="answer-note">
        <h3><Sparkles size={17} /> {question.answerStatus === "key" ? "Answer from document key" : question.answerStatus === "suggested" ? "AI-suggested answer" : "Answer unconfirmed"}</h3>
        {question.keyPage && paper.sourceUrl && <a className="text-button" href={`${paper.sourceUrl}#page=${question.keyPage}`} target="_blank" rel="noreferrer">Key on page {question.keyPage} <ExternalLink size={14} /></a>}
        {question.explanation && <p>{question.explanation}</p>}
        {!!question.elimination.length && <><h4>How to eliminate options</h4><ul>{question.elimination.map((line, index) => <li key={index}>{line}</li>)}</ul></>}
        {question.review && <p><strong>Review note:</strong> {question.review}</p>}
      </div>
      <div className="source-preview">
        <h3><FileText size={17} /> Original source</h3>
        {paper.sourceUrl ? <a className="text-button" href={`${paper.sourceUrl}#page=${question.page}`} target="_blank" rel="noreferrer">Open PDF page {question.page} <ExternalLink size={15} /></a>
          : <p>{demo ? "Illustrative question from the sample workspace." : "Source link unavailable. Refresh the workspace to renew it."}</p>}
        {paper.sourceUrl && <details onToggle={(event) => setPreview(event.currentTarget.open)}><summary>Preview PDF page</summary>{preview && <PdfPage key={question.page} url={paper.sourceUrl} page={question.page} />}</details>}
      </div>
      <div className="source-preview"><h3><BookOpen size={17} /> Related questions</h3>
        {matches.map((item) => <button key={item.id} className="related-link" onClick={() => { setSearch(""); goToRelated(item.paper_id, item.id); }}>
          <small>{[item.exam, item.year, `Q${item.data.number}`].filter(Boolean).join(" · ")}</small>{item.data.text}
        </button>)}
        {!matches.length && <p>{relatedError ? "Related questions could not load." : "No close matches in your library yet."}</p>}
      </div>
    </article>}
  </div>;
}
