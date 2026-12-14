import { useCallback, useEffect, useState } from "react";
import { BookOpenCheck, MessageSquare } from "lucide-react";
import { fetchSources } from "./api/client";
import ChatPanel from "./components/ChatPanel";
import QuizPanel from "./components/QuizPanel";
import SourceSidebar from "./components/SourceSidebar";

export default function App() {
  const [sources, setSources] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [activeTab, setActiveTab] = useState("chat");

  const loadSources = useCallback(async () => {
    try {
      const data = await fetchSources();
      setSources(data);
      setSelectedIds((prev) => prev.filter((id) => data.some((s) => s.source_id === id)));
    } catch {
      // Backend might not be running yet during initial UI load
    }
  }, []);

  useEffect(() => {
    loadSources();
  }, [loadSources]);

  function handleToggleSelect(sourceId) {
    setSelectedIds((prev) =>
      prev.includes(sourceId) ? prev.filter((id) => id !== sourceId) : [...prev, sourceId]
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-950 text-slate-100">
      <SourceSidebar
        sources={sources}
        selectedIds={selectedIds}
        onToggleSelect={handleToggleSelect}
        onSourcesChanged={loadSources}
      />

      <main className="flex flex-1 flex-col overflow-hidden">
        <header className="flex items-center justify-between border-b border-slate-800 bg-slate-900/50 px-6 py-3">
          <div className="flex gap-2">
            <button
              onClick={() => setActiveTab("chat")}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                activeTab === "chat"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              }`}
            >
              <MessageSquare className="h-4 w-4" />
              Q&amp;A Chat
            </button>
            <button
              onClick={() => setActiveTab("prep")}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                activeTab === "prep"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              }`}
            >
              <BookOpenCheck className="h-4 w-4" />
              Quiz &amp; Interview Prep
            </button>
          </div>
          <span className="text-xs text-slate-500">
            {selectedIds.length > 0
              ? `Scoped to ${selectedIds.length} selected source(s)`
              : `Using all ${sources.length} source(s)`}
          </span>
        </header>

        <div className="flex-1 overflow-hidden">
          {activeTab === "chat" ? (
            <ChatPanel selectedIds={selectedIds} hasSources={sources.length > 0} />
          ) : (
            <QuizPanel selectedIds={selectedIds} hasSources={sources.length > 0} />
          )}
        </div>
      </main>
    </div>
  );
}
