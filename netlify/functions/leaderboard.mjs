import { getStore } from "@netlify/blobs";
import { checkName } from "../../public/name-filter.mjs";

const KEY = "top";
const SIZE = 10;
const MAX_SCORE = 100000;
const MAX_PER_SECOND = 200; // the fastest plausible scoring rate in the game
const COOLDOWN_MS = 10000;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

async function readTop(store) {
  const data = await store.get(KEY, { type: "json" });
  // Hide the one test entry saved during setup (AMG, 10 points, 2026-11-30).
  return Array.isArray(data) ? data.filter((e) => !(e.name === "AMG" && e.score === 10)) : [];
}

async function ipKey(ip) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("amg-lb:" + (ip || "unknown")));
  return "rate/" + Array.from(new Uint8Array(buf)).slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export default async (req, context) => {
  const store = getStore({ name: "leaderboard", consistency: "strong" });

  if (req.method === "GET") {
    return json({ scores: await readTop(store) });
  }
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Bad request." }, 400);
  }

  const check = checkName(body?.name);
  if (!check.ok) return json({ error: check.reason }, 422);

  const score = Number(body?.score);
  const ms = Number(body?.ms);
  if (!Number.isInteger(score) || score <= 0 || score > MAX_SCORE) return json({ error: "That score can't be saved." }, 422);
  if (!Number.isFinite(ms) || ms < 1000 || score > (ms / 1000) * MAX_PER_SECOND + 50) {
    return json({ error: "That score can't be saved." }, 422);
  }

  const rk = await ipKey(context.ip);
  const lastAt = Number(await store.get(rk)) || 0;
  if (Date.now() - lastAt < COOLDOWN_MS) return json({ error: "Slow down a little, then try again." }, 429);
  await store.set(rk, String(Date.now()));

  const top = await readTop(store);
  const lower = check.name.toLowerCase();
  const existing = top.find((e) => e.name.toLowerCase() === lower);
  if (existing) {
    if (score > existing.score) {
      existing.score = score;
      existing.at = new Date().toISOString();
    }
  } else {
    top.push({ name: check.name, score, at: new Date().toISOString() });
  }
  top.sort((a, b) => b.score - a.score || a.at.localeCompare(b.at));
  const trimmed = top.slice(0, SIZE);
  await store.setJSON(KEY, trimmed);

  const rank = trimmed.findIndex((e) => e.name.toLowerCase() === lower) + 1;
  return json({ scores: trimmed, rank: rank || null });
};

export const config = { path: "/api/leaderboard" };
