"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Clock3, Focus, RotateCcw } from "lucide-react";
import { Button } from "./ui/button";
import type { Attempt, Paper } from "@/lib/papers";

export function Practice({ paper, attempts, record }: {
  paper: Paper; attempts: Attempt[]; record: (attempt: Attempt, option: number | null) => Promise<void>;
}) {
  const questions = (paper.questions ?? []).filter((item) => item.options.length > 1);
  const [index, setIndex] = useState(0);
  const [option, setOption] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [started, setStarted] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const question = questions[index];

  useEffect(() => {
    if (started === null || submitted) return;
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [started, submitted]);

  async function submit(selected: number | null) {
    if (!question || started === null || saving) return;
    setSaving(true);
    setError("");
    const duration = Math.min(3600, Math.floor((Date.now() - started) / 1000));
    try {
      await record({
        questionId: question.id, seconds: duration, subject: question.subject,
        skipped: selected === null, correct: selected === null || question.answer === null ? null : selected === question.answer,
      }, selected);
      setOption(selected);
      setSeconds(duration);
      setSubmitted(true);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Your attempt could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  function advance(next: number) {
    setIndex(next);
    setOption(null);
    setSubmitted(false);
    setSeconds(0);
    setStarted(next < questions.length ? Date.now() : null);
  }

  const ids = new Set(questions.map((item) => item.id));
  const history = attempts.filter((item) => ids.has(item.questionId));
  const scored = history.filter((item) => item.correct !== null);
  const accuracy = scored.length ? `${Math.round(100 * scored.filter((item) => item.correct).length / scored.length)}%` : "—";
  const average = history.length ? `${Math.round(history.reduce((total, item) => total + item.seconds, 0) / history.length)}s` : "—";
  const subjects = [...new Set(history.map((item) => item.subject))];

  return <div className="practice-layout">
    <article className="card practice-card">
      <div className="question-meta"><span>{question ? `Question ${index + 1} of ${questions.length}` : "Timed practice"}</span><span className="tag"><Clock3 size={15} /> {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span></div>
      {!question ? <div className="empty-state"><CheckCircle2 size={30} /><h2>{questions.length ? "Practice complete" : "No multiple-choice questions"}</h2>
        {questions.length > 0 && <Button onClick={() => advance(0)}><RotateCcw size={16} /> Start again</Button>}</div>
        : started === null ? <div className="empty-state"><Focus size={30} /><h2>Ready to practise?</h2><p>Work through this paper in order. Your time starts when you begin.</p><Button onClick={() => advance(0)}>Start timed practice</Button></div>
        : <>
          <h2>{question.text}</h2>
          {question.options.map((text, i) => <button key={i} disabled={submitted || saving} aria-pressed={option === i} className={`answer-option practice-option ${option === i ? "chosen" : ""} ${submitted && question.answer === i ? "correct" : ""}`} onClick={() => setOption(i)}><span>{String.fromCharCode(65 + i)}</span>{text}</button>)}
          {error && <p role="alert" className="notice">{error}</p>}
          {submitted && <div className="answer-note"><h3>{option === null ? "Skipped" : question.answer === null ? "Answer unconfirmed" : option === question.answer ? "Correct" : "Review this one"}{question.answerStatus === "suggested" ? " · AI-suggested key" : ""}</h3>
            {question.explanation && <p>{question.explanation}</p>}
            {!!question.elimination.length && <ul>{question.elimination.map((line, i) => <li key={i}>{line}</li>)}</ul>}
          </div>}
          <div className="practice-actions">{submitted ? <Button onClick={() => advance(index + 1)}>{index + 1 < questions.length ? "Next question" : "Finish practice"}</Button>
            : <><Button variant="outline" disabled={saving} onClick={() => void submit(null)}>Skip</Button><Button disabled={saving || option === null} onClick={() => void submit(option)}>{saving ? "Saving…" : "Check answer"}</Button></>}</div>
        </>}
    </article>
    <article className="card insight-card benchmarks">
      <header><div><h3>Your benchmarks</h3><p>Measured during practice</p></div><Clock3 size={19} /></header>
      <div className="legend"><div><span>Attempts</span><b>{history.length}</b></div><div><span>Accuracy</span><b>{accuracy}</b></div><div><span>Average time</span><b>{average}</b></div><div><span>Skipped</span><b>{history.filter((item) => item.skipped).length}</b></div></div>
      {subjects.length > 0 && <><h3>By section</h3><div className="legend">{subjects.map((subject) => {
        const group = history.filter((item) => item.subject === subject);
        const graded = group.filter((item) => item.correct !== null);
        return <div key={subject}><span>{subject}</span><b>{Math.round(group.reduce((sum, item) => sum + item.seconds, 0) / group.length)}s · {graded.length ? `${Math.round(100 * graded.filter((item) => item.correct).length / graded.length)}%` : "—"}</b></div>;
      })}</div></>}
      {!!scored.length && <p className="empty-inline">Accuracy can include questions scored with AI-suggested answers.</p>}
    </article>
  </div>;
}
