import { useCallback, useEffect, useState } from "react";
import { GoogleLogin, googleLogout } from "@react-oauth/google";
import { BookOpenCheck, LogOut, Menu, MessageSquare, Moon, Sparkles, Sun } from "lucide-react";
import { fetchSources, getStoredAuth, loginWithGoogle, setStoredAuth } from "./api/client";
import ChatPanel from "./components/ChatPanel";
import QuizPanel from "./components/QuizPanel";
import SourceSidebar from "./components/SourceSidebar";

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

export default function App() {
  const [sources, setSources] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [activeTab, setActiveTab] = useState("chat");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem("theme") || "dark");
  const [user, setUser] = useState(() => getStoredAuth().user);
  const [authError, setAuthError] = useState(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("theme", theme);
  }, [theme]);

  const loadSources = useCallback(async () => {
    if (GOOGLE_CLIENT_ID && !user) return;
    try {
      const data = await fetchSources();
      setSources(data);
      setSelectedIds((prev) => prev.filter((id) => data.some((s) => s.source_id === id)));
    } catch {
      // Backend might not be running yet or session expired
    }
  }, [user]);

  useEffect(() => {
    loadSources();
  }, [loadSources]);

  function handleToggleSelect(sourceId) {
    setSelectedIds((prev) =>
      prev.includes(sourceId) ? prev.filter((id) => id !== sourceId) : [...prev, sourceId]
    );
  }

  async function handleGoogleSuccess(credentialResponse) {
    setAuthError(null);
    try {
      const data = await loginWithGoogle(credentialResponse.credential);
      setUser(data.user);
    } catch (err) {
      setAuthError(err.message);
    }
  }

  function handleLogout() {
    googleLogout();
    setStoredAuth(null, null);
    setUser(null);
    setSources([]);
    setSelectedIds([]);
  }

  if (GOOGLE_CLIENT_ID && !user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
        <button
          onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
          className="absolute top-5 right-5 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          {theme === "dark" ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-indigo-600" />}
          {theme === "dark" ? "Light" : "Dark"}
        </button>

        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
            <Sparkles className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">PrepPilot AI</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Sign in with Google to upload your notes &amp; GitHub repos, ask grounded questions, and generate quizzes.
          </p>

          <div className="mt-6 flex justify-center">
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={() => setAuthError("Google sign-in popup failed or was cancelled.")}
              theme={theme === "dark" ? "filled_black" : "outline"}
              shape="pill"
              size="large"
            />
          </div>

          {authError && (
            <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
              {authError}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <SourceSidebar
        sources={sources}
        selectedIds={selectedIds}
        onToggleSelect={handleToggleSelect}
        onSourcesChanged={loadSources}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white/80 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900/50 md:px-6 md:py-3">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => setSidebarOpen(true)}
              title="Open sources"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 md:hidden"
            >
              <Menu className="h-4 w-4" />
              <span>({sources.length})</span>
            </button>
            <button
              onClick={() => setActiveTab("chat")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition sm:gap-2 sm:px-3.5 sm:text-sm ${
                activeTab === "chat"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              }`}
            >
              <MessageSquare className="h-4 w-4" />
              <span>Chat</span>
            </button>
            <button
              onClick={() => setActiveTab("prep")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition sm:gap-2 sm:px-3.5 sm:text-sm ${
                activeTab === "prep"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              }`}
            >
              <BookOpenCheck className="h-4 w-4" />
              <span className="hidden sm:inline">Quiz &amp; Interview Prep</span>
              <span className="sm:hidden">Prep</span>
            </button>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden text-xs text-slate-500 lg:inline">
              {selectedIds.length > 0
                ? `Scoped to ${selectedIds.length} selected source(s)`
                : `Using all ${sources.length} source(s)`}
            </span>
            <button
              onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:px-2.5"
            >
              {theme === "dark" ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-indigo-600" />}
              <span className="hidden sm:inline">{theme === "dark" ? "Light" : "Dark"}</span>
            </button>
            {user && (
              <div className="flex items-center gap-2 border-l border-slate-200 pl-2 dark:border-slate-800 sm:pl-3">
                {user.picture && (
                  <img
                    src={user.picture}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                    className="h-6 w-6 rounded-full"
                  />
                )}
                <span className="hidden text-xs font-medium text-slate-700 sm:inline dark:text-slate-200">
                  {user.name}
                </span>
                <button
                  onClick={handleLogout}
                  title="Sign out"
                  className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800 dark:hover:text-rose-400"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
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
