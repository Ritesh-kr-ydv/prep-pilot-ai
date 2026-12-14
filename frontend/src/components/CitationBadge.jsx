import { FileText, GitBranch } from "lucide-react";

export default function CitationBadge({ citation }) {
  const isGitHub = citation.source_type === "github";
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs text-slate-300">
      {isGitHub ? (
        <GitBranch className="h-3 w-3 text-indigo-400" />
      ) : (
        <FileText className="h-3 w-3 text-emerald-400" />
      )}
      <span className="font-medium text-slate-200">{citation.source_name}</span>
      <span className="text-slate-400">· {citation.location}</span>
    </span>
  );
}
