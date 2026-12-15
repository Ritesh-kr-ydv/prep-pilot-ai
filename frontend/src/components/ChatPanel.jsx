import { useState } from "react";
import Markdown from "react-markdown";
import { Loader2, Send, Sparkles } from "lucide-react";
import { streamChat } from "../api/client";
import CitationBadge from "./CitationBadge";

const STARTER_PROMPTS = [
  "Summarize the main architecture and key concepts.",
  "Explain how the core logic works in this repo.",
  "What are potential edge cases or improvements here?",
];

export default function ChatPanel({ selectedIds, hasSources }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);

  async function sendQuestion(text) {
    const q = text.trim();
    if (!q || streaming) return;

    const historySnapshot = messages.map((m) => ({ role: m.role, content: m.content }));
    const userMsg = { role: "user", content: q };
    const assistantMsg = { role: "assistant", content: "", citations: [] };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setInput("");
    setStreaming(true);

    try {
      await streamChat({
        question: q,
        sourceIds: selectedIds,
        history: historySnapshot,
        onToken: (token) => {
          setMessages((prev) => {
            const updated = [...prev];
            const last = updated[updated.length - 1];
            updated[updated.length - 1] = { ...last, content: last.content + token };
            return updated;
          });
        },
        onCitations: (citations) => {
          setMessages((prev) => {
            const updated = [...prev];
            const last = updated[updated.length - 1];
            updated[updated.length - 1] = { ...last, citations };
            return updated;
          });
        },
      });
    } catch (err) {
      setMessages((prev) => {
        const updated = [...prev];
        updated[updated.length - 1] = {
          role: "assistant",
          content: `Error: ${err.message}`,
          citations: [],
        };
        return updated;
      });
    } finally {
      setStreaming(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-5 overflow-y-auto p-3 sm:p-6">
        {messages.length === 0 ? (
          <div className="mx-auto mt-12 max-w-xl text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
              <Sparkles className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Ask anything about your notes &amp; code</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {hasSources
                ? "Answers are grounded strictly in your indexed documents and GitHub files with citations."
                : "Upload a PDF or add a GitHub URL from the sidebar to get started."}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => sendQuestion(prompt)}
                  className="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs text-slate-700 transition hover:border-indigo-500 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-white"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-3xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-200 bg-white text-slate-800 shadow-xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:shadow-none"
                }`}
              >
                {msg.role === "assistant" ? (
                  <>
                    <div className="prose prose-sm max-w-none dark:prose-invert">
                      <Markdown>{msg.content || (streaming && idx === messages.length - 1 ? "Thinking..." : "")}</Markdown>
                    </div>
                    {msg.citations?.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-200 pt-2.5 dark:border-slate-800">
                        {msg.citations.map((cit, cIdx) => (
                          <CitationBadge key={cIdx} citation={cit} />
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  msg.content
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion(input);
        }}
        className="border-t border-slate-200 bg-white/80 p-3 sm:p-4 dark:border-slate-800 dark:bg-slate-900/50"
      >
        <div className="mx-auto flex max-w-3xl gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question about your uploaded docs or GitHub repo..."
            className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
          />
          <button
            type="submit"
            disabled={streaming || !input.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
          >
            {streaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Ask
          </button>
        </div>
      </form>
    </div>
  );
}
