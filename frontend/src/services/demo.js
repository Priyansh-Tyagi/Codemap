// Prebuilt analyses of the example repos, served as static files, so the first
// click never waits for the (sleeping) backend.
export const DEMOS = {
  "pallets/flask": "flask",
  "expressjs/express": "express",
  "fastapi/full-stack-fastapi-template": "fastapi-template",
};

const PREFIX = "demo-"; // real project ids are UUIDs, so they can't collide
const cache = new Map();

export const isDemoId = (id) => typeof id === "string" && id.startsWith(PREFIX);
export const demoPath = (repo) => `/p/${PREFIX}${DEMOS[repo]}`;

// Same shape as an axios 404, so pages show their usual "not found".
const notFound = () => Object.assign(new Error("demo not found"), { response: { status: 404 } });

async function fetchSnapshot(slug) {
  const res = await fetch(`/demo/${slug}.json`);
  if (!res.ok) throw new Error(`demo snapshot failed: ${res.status}`);
  return res.json();
}

export async function loadDemo(id) {
  const slug = id.slice(PREFIX.length);
  if (!Object.values(DEMOS).includes(slug)) throw notFound();
  if (!cache.has(slug)) {
    const pending = fetchSnapshot(slug);
    cache.set(slug, pending);
    pending.catch(() => cache.delete(slug)); // let a retry try again
  }
  return cache.get(slug);
}
