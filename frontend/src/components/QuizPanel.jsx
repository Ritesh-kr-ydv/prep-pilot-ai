import { useState } from "react";
import { CheckCircle2, ChevronLeft, ChevronRight, HelpCircle, Loader2, RotateCw, XCircle } from "lucide-react";
import { generatePrep } from "../api/client";

export default function QuizPanel({ selectedIds, hasSources }) {
  const [mode, setMode] = useState("mcq");
  const [difficulty, setDifficulty] = useState("medium");
  const [count, setCount] = useState(5);
  const [topic, setTopic] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  // Interactive states
  const [answers, setAnswers] = useState({});
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [revealedKeys, setRevealedKeys] = useState({});

  async function handleGenerate(e) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    setAnswers({});
    setCardIndex(0);
    setFlipped(false);
    setRevealedKeys({});
    try {
      const data = await generatePrep({
        mode,
        topic: topic.trim(),
        difficulty,
        count,
        sourceIds: selectedIds,
      });
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const mcqScore =
    result?.mode === "mcq"
      ? result.questions.reduce((acc, q, i) => (answers[i] === q.correct_index ? acc + 1 : acc), 0)
      : 0;

  return (
    <div className="flex h-full flex-col overflow-y-auto p-3 sm:p-6">
      {/* Generator Controls */}
      <form
        onSubmit={handleGenerate}
        className="mx-auto mb-6 grid w-full max-w-4xl grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none md:grid-cols-5"
      >
        <div>
          <label className="mb-1 block text-xs text-slate-500 dark:text-slate-400">Mode</label>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="mcq">MCQ Quiz</option>
            <option value="flashcard">Flashcards</option>
            <option value="interview">Mock Interview</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-500 dark:text-slate-400">Difficulty</label>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-500 dark:text-slate-400">Items</label>
          <select
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value={3}>3</option>
            <option value={5}>5</option>
            <option value={10}>10</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-500 dark:text-slate-400">Topic (optional)</label>
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. Auth, API"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
          />
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={loading || !hasSources}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Generate
          </button>
        </div>
      </form>

      {error && (
        <div className="mx-auto mb-4 w-full max-w-4xl rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </div>
      )}

      {!result && !loading && (
        <div className="mx-auto mt-10 max-w-lg text-center text-sm text-slate-500 dark:text-slate-400">
          <HelpCircle className="mx-auto mb-2 h-8 w-8 text-slate-400 dark:text-slate-600" />
          {hasSources
            ? "Choose MCQ Quiz, Flashcards, or Mock Interview above and click Generate."
            : "Upload a document or add a GitHub repo first to generate study material."}
        </div>
      )}

      {/* MCQ Mode */}
      {result?.mode === "mcq" && (
        <div className="mx-auto w-full max-w-4xl space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-900">
            <span className="font-medium text-slate-800 dark:text-slate-200">
              Answered {Object.keys(answers).length} / {result.questions.length}
            </span>
            <span className="font-semibold text-indigo-600 dark:text-indigo-400">
              Score: {mcqScore} / {result.questions.length}
            </span>
          </div>

          {result.questions.map((q, qIdx) => {
            const chosen = answers[qIdx];
            const hasAnswered = chosen !== undefined;
            return (
              <div key={qIdx} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
                <div className="mb-3 flex items-start justify-between gap-4">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {qIdx + 1}. {q.question}
                  </h3>
                  <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                    {q.source_ref}
                  </span>
                </div>
                <div className="space-y-2">
                  {q.options.map((opt, oIdx) => {
                    const isSelected = chosen === oIdx;
                    const isCorrect = q.correct_index === oIdx;
                    let style = "border-slate-200 bg-slate-50 text-slate-800 hover:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300";
                    if (hasAnswered) {
                      if (isCorrect) style = "border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-200";
                      else if (isSelected) style = "border-rose-500 bg-rose-50 text-rose-900 dark:border-rose-600 dark:bg-rose-950/50 dark:text-rose-200";
                      else style = "border-slate-200 bg-slate-50/50 text-slate-400 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-500";
                    }
                    return (
                      <button
                        key={oIdx}
                        disabled={hasAnswered}
                        onClick={() => setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                        className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm transition ${style}`}
                      >
                        <span>{opt}</span>
                        {hasAnswered && isCorrect && <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
                        {hasAnswered && isSelected && !isCorrect && <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />}
                      </button>
                    );
                  })}
                </div>
                {hasAnswered && (
                  <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 dark:bg-slate-950/80 dark:text-slate-300">
                    <span className="font-semibold text-indigo-600 dark:text-indigo-400">Explanation: </span>
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Flashcard Mode */}
      {result?.mode === "flashcard" && result.cards?.length > 0 && (
        <div className="mx-auto flex w-full max-w-2xl flex-col items-center">
          <div
            onClick={() => setFlipped((f) => !f)}
            className="flex min-h-64 w-full cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:shadow-none"
          >
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{flipped ? "ANSWER" : "CONCEPT / QUESTION"}</span>
              <span>{result.cards[cardIndex].source_ref}</span>
            </div>
            <p className="my-6 text-center text-lg font-medium text-slate-900 dark:text-white">
              {flipped ? result.cards[cardIndex].back : result.cards[cardIndex].front}
            </p>
            <div className="flex items-center justify-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400">
              <RotateCw className="h-3.5 w-3.5" /> Click card to flip
            </div>
          </div>

          <div className="mt-4 flex items-center gap-4">
            <button
              onClick={() => {
                setCardIndex((i) => Math.max(0, i - 1));
                setFlipped(false);
              }}
              disabled={cardIndex === 0}
              className="rounded-lg border border-slate-300 p-2 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm text-slate-700 dark:text-slate-300">
              {cardIndex + 1} / {result.cards.length}
            </span>
            <button
              onClick={() => {
                setCardIndex((i) => Math.min(result.cards.length - 1, i + 1));
                setFlipped(false);
              }}
              disabled={cardIndex === result.cards.length - 1}
              className="rounded-lg border border-slate-300 p-2 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Mock Interview Mode */}
      {result?.mode === "interview" && (
        <div className="mx-auto w-full max-w-4xl space-y-4">
          {result.questions.map((iq, idx) => {
            const open = !!revealedKeys[idx];
            return (
              <div key={idx} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
                <div className="mb-2 flex items-center justify-between">
                  <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:text-indigo-300">
                    {iq.category}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">{iq.source_ref}</span>
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {idx + 1}. {iq.question}
                </h3>
                <button
                  onClick={() => setRevealedKeys((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                  className="mt-3 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  {open ? "Hide interviewer rubric" : "Show expected key points & follow-up"}
                </button>
                {open && (
                  <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-700 dark:bg-slate-950 dark:text-slate-300">
                    <div>
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">Expected Key Points:</span>
                      <ul className="mt-1 list-disc space-y-1 pl-5">
                        {iq.expected_key_points.map((pt, pIdx) => (
                          <li key={pIdx}>{pt}</li>
                        ))}
                      </ul>
                    </div>
                    <p>
                      <span className="font-semibold text-amber-600 dark:text-amber-400">Likely Follow-up: </span>
                      {iq.follow_up}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
