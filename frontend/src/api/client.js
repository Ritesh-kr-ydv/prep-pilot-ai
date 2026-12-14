const API_BASE = import.meta.env.VITE_API_URL || "/api";

async function handleResponse(res) {
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) detail = data.detail;
    } catch {
      // ignore non-JSON error bodies
    }
    throw new Error(detail);
  }
  return res.json();
}

export async function fetchSources() {
  const res = await fetch(`${API_BASE}/sources`);
  return handleResponse(res);
}

export async function deleteSource(sourceId) {
  const res = await fetch(`${API_BASE}/sources/${encodeURIComponent(sourceId)}`, {
    method: "DELETE",
  });
  return handleResponse(res);
}

export async function uploadDocument(file) {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`${API_BASE}/ingest/document`, {
    method: "POST",
    body: formData,
  });
  return handleResponse(res);
}

export async function ingestGitHubRepo(repoUrl, branch = null) {
  const res = await fetch(`${API_BASE}/ingest/github`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      repo_url: repoUrl,
      branch: branch || null,
      max_files: 40,
    }),
  });
  return handleResponse(res);
}

export async function generatePrep({ mode, topic, difficulty, count, sourceIds }) {
  const res = await fetch(`${API_BASE}/generate-prep`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mode,
      topic: topic || null,
      difficulty,
      count,
      source_ids: sourceIds?.length ? sourceIds : null,
    }),
  });
  return handleResponse(res);
}

export async function streamChat({ question, sourceIds, history, onToken, onCitations, onDone }) {
  const res = await fetch(`${API_BASE}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question,
      source_ids: sourceIds?.length ? sourceIds : null,
      history,
    }),
  });

  if (!res.ok) {
    let detail = `Chat failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) detail = data.detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const events = buffer.split("\n\n");
    buffer = events.pop() || "";

    for (const rawEvent of events) {
      const line = rawEvent.trim();
      if (!line.startsWith("data:")) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr) continue;
      const evt = JSON.parse(jsonStr);
      if (evt.type === "token" && onToken) onToken(evt.content);
      if (evt.type === "citations" && onCitations) onCitations(evt.citations || []);
      if (evt.type === "done" && onDone) onDone();
    }
  }
}
