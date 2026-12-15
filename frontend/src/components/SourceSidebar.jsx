import { useState } from "react";
import { FileText, GitBranch, Loader2, Trash2, Upload, X } from "lucide-react";
import { deleteSource, ingestGitHubRepo, uploadDocument } from "../api/client";

export default function SourceSidebar({
  sources,
  selectedIds,
  onToggleSelect,
  onSourcesChanged,
  isOpen,
  onClose,
}) {
  const [repoUrl, setRepoUrl] = useState("");
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [loadingRepo, setLoadingRepo] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoadingDoc(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await uploadDocument(file);
      setStatusMsg(res.message);
      await onSourcesChanged();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoadingDoc(false);
      e.target.value = "";
    }
  }

  async function handleRepoSubmit(e) {
    e.preventDefault();
    if (!repoUrl.trim()) return;
    setLoadingRepo(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await ingestGitHubRepo(repoUrl.trim());
      setStatusMsg(res.message);
      setRepoUrl("");
      await onSourcesChanged();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoadingRepo(false);
    }
  }

  async function handleDelete(sourceId) {
    setErrorMsg(null);
    try {
      await deleteSource(sourceId);
      await onSourcesChanged();
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  return (
    <>
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-[1px] md:hidden"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-80 max-w-[85vw] shrink-0 flex-col border-r border-slate-200 bg-white p-4 transition-transform duration-200 dark:border-slate-800 dark:bg-slate-900 md:static md:translate-x-0 md:bg-white md:dark:bg-slate-900/70 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-5 flex items-start justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">PrepPilot AI</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">Upload notes &amp; GitHub repos to study</p>
          </div>
          <button
            onClick={onClose}
            title="Close sidebar"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 md:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

      {/* Document Upload */}
      <label className="mb-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center transition hover:border-indigo-500/70 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950/60 dark:hover:bg-slate-900">
        {loadingDoc ? (
          <Loader2 className="mb-1.5 h-5 w-5 animate-spin text-indigo-600 dark:text-indigo-400" />
        ) : (
          <Upload className="mb-1.5 h-5 w-5 text-indigo-600 dark:text-indigo-400" />
        )}
        <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
          {loadingDoc ? "Indexing document..." : "Upload PDF, MD, or TXT"}
        </span>
        <span className="mt-0.5 text-xs text-slate-500">Lecture notes, resumes, specs</span>
        <input
          type="file"
          accept=".pdf,.md,.markdown,.txt"
          className="hidden"
          disabled={loadingDoc}
          onChange={handleFileChange}
        />
      </label>

      {/* GitHub URL Input */}
      <form onSubmit={handleRepoSubmit} className="mb-4 space-y-2">
        <label className="block text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Add GitHub Repository
        </label>
        <div className="flex gap-2">
          <input
            type="url"
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            placeholder="https://github.com/user/repo"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
          />
          <button
            type="submit"
            disabled={loadingRepo || !repoUrl.trim()}
            className="inline-flex shrink-0 items-center justify-center rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
          >
            {loadingRepo ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add"}
          </button>
        </div>
      </form>

      {statusMsg && (
        <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Indexed Sources List */}
      <div className="flex items-center justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
        <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Indexed Sources ({sources.length})
        </span>
        {selectedIds.length > 0 && (
          <span className="text-[11px] text-indigo-600 dark:text-indigo-400">{selectedIds.length} filtered</span>
        )}
      </div>

      <div className="mt-2 flex-1 space-y-2 overflow-y-auto pr-1">
        {sources.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            No sources yet. Upload a PDF or paste a GitHub URL above.
          </p>
        ) : (
          sources.map((src) => {
            const checked = selectedIds.includes(src.source_id);
            const isGitHub = src.source_type === "github";
            return (
              <div
                key={src.source_id}
                className={`flex items-start justify-between gap-2 rounded-lg border p-2.5 text-xs transition ${
                  checked
                    ? "border-indigo-500/70 bg-indigo-50 dark:bg-indigo-950/30"
                    : "border-slate-200 bg-slate-50 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-slate-700"
                }`}
              >
                <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleSelect(src.source_id)}
                    className="mt-0.5 accent-indigo-500"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
                      {isGitHub ? (
                        <GitBranch className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                      ) : (
                        <FileText className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      )}
                      <span className="truncate">{src.source_name}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {src.files_count} {src.files_count === 1 ? "section" : "files"} · {src.chunk_count} chunks
                    </p>
                  </div>
                </label>
                <button
                  onClick={() => handleDelete(src.source_id)}
                  title="Remove source"
                  className="rounded p-1 text-slate-400 transition hover:bg-slate-200 hover:text-rose-600 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
      </aside>
    </>
  );
}
