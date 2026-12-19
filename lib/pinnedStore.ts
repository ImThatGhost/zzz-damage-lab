// Remembers which announcements the admin pinned or unpinned from the website.
// The site's choice wins over Discord's own pin/[pin] tag. Stored per announcement id, so it works for Discord posts and admin-form posts alike.
// Uses the same Upstash/Vercel Redis as the rest of the site when its variables exist (KV_REST_API_URL + KV_REST_API_TOKEN, or UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN);
// otherwise falls back to a temp file, which is fine for local testing but is wiped on serverless hosts.
import { promises as fs } from "fs";
import os from "os";
import path from "path";

const KEY = "zzz-damage-lab:pinned-announcements";
const redisUrl = () => process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL ?? "";
const redisToken = () => process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN ?? "";
const useRedis = () => Boolean(redisUrl() && redisToken());
const file = path.join(os.tmpdir(), "zzz-pinned-announcements.json");

async function redis(command: string[]): Promise<unknown> {
  const response = await fetch(redisUrl(), {
    method: "POST",
    headers: { Authorization: `Bearer ${redisToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  });
  const data = (await response.json()) as { result?: unknown; error?: string };
  if (!response.ok || data.error) throw new Error(data.error ?? String(response.status));
  return data.result;
}

// id -> true (pinned on the site) or false (unpinned on the site). Never throws: on any problem the site just falls back to Discord's own pins.
export async function readPinOverrides(): Promise<Map<string, boolean>> {
  const map = new Map<string, boolean>();
  try {
    if (useRedis()) {
      const result = await redis(["HGETALL", KEY]);
      if (Array.isArray(result)) for (let i = 0; i + 1 < result.length; i += 2) map.set(String(result[i]), String(result[i + 1]) === "1");
    } else {
      const saved = JSON.parse(await fs.readFile(file, "utf8")) as Record<string, boolean>;
      for (const [id, pinned] of Object.entries(saved)) map.set(id, pinned === true);
    }
  } catch { /* nothing saved yet, or storage unreachable */ }
  return map;
}

export async function setPinOverride(id: string, pinned: boolean): Promise<void> {
  if (useRedis()) { await redis(["HSET", KEY, id, pinned ? "1" : "0"]); return; }
  let saved: Record<string, boolean> = {};
  try { saved = JSON.parse(await fs.readFile(file, "utf8")) as Record<string, boolean>; } catch { /* first write */ }
  saved[id] = pinned;
  await fs.writeFile(file, JSON.stringify(saved));
}
