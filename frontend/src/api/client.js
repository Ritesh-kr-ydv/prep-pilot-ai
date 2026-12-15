const API_BASE = import.meta.env.VITE_API_URL || "/api";

const TOKEN_KEY = "preppilot_token";
const USER_KEY = "preppilot_user";

export function getStoredAuth() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const rawUser = localStorage.getItem(USER_KEY);
    return { token, user: rawUser ? JSON.parse(rawUser) : null };
  } catch {
    return { token: null, user: null };
  }
}

export function setStoredAuth(token, user) {
  if (token && user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }
}

function authHeaders(extra = {}) {
  const { token } = getStoredAuth();
  return token ? { ...extra, Authorization: `Bearer ${token}` } : extra;
}

async function handleResponse(res) {
  if (!res.ok) {
    if (res.status === 401) {
      setStoredAuth(null, null);
    }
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

export async function loginWithGoogle(credential) {
  const res = await fetch(`${API_BASE}/auth/google`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ credential }),
  });
  const data = await handleResponse(res);
  setStoredAuth(data.access_token, data.user);
  return data;
}

export async function fetchSources() {
  const res = await fetch(`${API_BASE}/sources`, {
    headers: authHeaders(),
  });
  return handleResponse(res);
}

export async function deleteSource(sourceId) {
  const res = await fetch(`${API_BASE}/sources/${encodeURIComponent(sourceId)}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  return handleResponse(res);
}

export async function uploadDocument(file) {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`${API_BASE}/ingest/document`, {
    method: "POST",
    headers: authHeaders(),
    body: formData,
  });
  return handleResponse(res);
}

export async function ingestGitHubRepo(repoUrl, branch = null) {
  const res = await fetch(`${API_BASE}/ingest/github`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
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
    headers: authHeaders({ "Content-Type": "application/json" }),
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
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      question,
      source_ids: sourceIds?.length ? sourceIds : null,
      history,
    }),
  });

  if (!res.ok) {
    if (res.status === 401) setStoredAuth(null, null);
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
