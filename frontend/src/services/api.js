import axios from "axios";
import { isDemoId, loadDemo } from "./demo";

// In dev this defaults to the local backend. For a deployed frontend, set
// VITE_API_BASE_URL at build time to point at the deployed backend's URL
// (see the README's deployment section).
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api",
  // Required for the session cookie (set by /auth/github/callback) to be
  // sent on every request - without this, a signed-in user's GitHub token
  // never actually gets used for /analyze.
  withCredentials: true,
});

/**
 * File paths are used as URL path segments (e.g. "src/my file.js"). Encode
 * each segment individually - encodeURIComponent alone would also escape
 * "/" and break multi-segment matching against the backend's
 * {file_path:path} route.
 */
function encodeFilePath(filePath) {
  return filePath.split("/").map(encodeURIComponent).join("/");
}

/**
 * What this server allows (e.g. whether analyzing a local folder is enabled).
 * If it can't be reached, assume the restrictive answer: the server enforces
 * its own limits regardless, so this only decides what the UI offers.
 */
export async function getServerConfig() {
  try {
    const { data } = await api.get("/config");
    return { allowLocalPaths: Boolean(data.allowLocalPaths) };
  } catch {
    return { allowLocalPaths: false };
  }
}

const STORAGE_STATES = ["ok", "degraded", "disabled", "unmanaged"];
const STORAGE_REASONS = ["provider_refused", "timeout", "unreachable", "corrupt"];

/**
 * Is the server awake, and is its backup storage usable? Answering at all proves
 * the server is awake (a sleeping free host wakes on its first request), so this
 * one call is both the warm-up and the source of the "backups offline" banner.
 *
 * Throws if the server can't be reached: the caller decides how to wait and retry.
 * The reply is re-validated against fixed words even though the server already
 * does that, so a misbehaving proxy can't put arbitrary text on the page.
 */
export async function getServerStatus({ timeoutMs = 90000 } = {}) {
  const { data } = await api.get("/status", { timeout: timeoutMs });
  const raw = data && typeof data === "object" ? data.storage : null;
  const state = raw && STORAGE_STATES.includes(raw.state) ? raw.state : "unmanaged";
  if (state !== "degraded") return { state };
  return { state, reason: STORAGE_REASONS.includes(raw.reason) ? raw.reason : "unknown" };
}

/** source: { path } for a local filesystem path, or { githubUrl } for a GitHub repo URL. */
export async function analyzeRepository(source) {
  const { data } = await api.post("/analyze", source);
  return data;
}

export async function getProjectGraph(projectId) {
  if (isDemoId(projectId)) return (await loadDemo(projectId)).graph;
  const { data } = await api.get(`/projects/${projectId}/graph`);
  return data;
}

export async function getProjectSummary(projectId) {
  if (isDemoId(projectId)) {
    const { summary, snapshotDate } = await loadDemo(projectId);
    return { ...summary, snapshotDate };
  }
  const { data } = await api.get(`/projects/${projectId}`);
  return data;
}

export async function getProjectCycles(projectId) {
  const { data } = await api.get(`/projects/${projectId}/cycles`);
  return data;
}

export async function getProjectMetrics(projectId) {
  const { data } = await api.get(`/projects/${projectId}/metrics`);
  return data;
}

export async function getFileImpact(projectId, filePath) {
  if (isDemoId(projectId)) return (await loadDemo(projectId)).impact[filePath];
  const { data } = await api.get(
    `/projects/${projectId}/files/${encodeFilePath(filePath)}/impact`
  );
  return data;
}

export async function getProjectTour(projectId, mode = "trace") {
  if (isDemoId(projectId)) return (await loadDemo(projectId)).tour[mode];
  const { data } = await api.get(`/projects/${projectId}/tour`, { params: { mode } });
  return data;
}

/** POST, not GET: narration is an opt-in action that may call a paid/rate-
 * limited third-party AI provider - it must only happen when the user
 * explicitly asks for it, never as a side effect of loading a page. */
export async function narrateProjectTour(projectId, mode = "trace") {
  const { data } = await api.post(`/projects/${projectId}/tour/narrate`, null, { params: { mode } });
  return data;
}

export default api;
