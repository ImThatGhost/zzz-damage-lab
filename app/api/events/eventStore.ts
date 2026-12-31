// Server-only: storage for events added from /events/manage.
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { SiteEvent } from "../app/events/myEvents";
import { usingRedis } from "./announcementStore";

const KEY = "zzz-damage-lab:events";
const file = path.join(process.cwd(), ".data", "events.json");

async function redis(command: string[]): Promise<unknown> {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  const response = await fetch(url as string, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(command), cache: "no-store" });
  const data = (await response.json()) as { result?: unknown; error?: string };
  if (!response.ok || data.error) throw new Error(data.error ?? "Storage request failed.");
  return data.result;
}

export async function readEvents(): Promise<SiteEvent[]> {
  let raw: string | null = null;
  if (usingRedis()) raw = (await redis(["GET", KEY])) as string | null;
  else {
    try { raw = await fs.readFile(file, "utf8"); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
  }
  return raw ? (JSON.parse(raw) as SiteEvent[]) : [];
}

async function writeEvents(events: SiteEvent[]) {
  const body = JSON.stringify(events);
  if (usingRedis()) { await redis(["SET", KEY, body]); return; }
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, body, "utf8");
}

export async function addEvent(input: Record<string, unknown>) {
  const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
  const name = text(input.name, 80);
  const href = text(input.href, 500);
  const start = Date.parse(text(input.start, 40));
  const end = Date.parse(text(input.end, 40));
  if (!name) throw new Error("A name is required.");
  if (!/^(https:\/\/|\/(?![\/\\]))/.test(href)) throw new Error("The link must start with https:// or /");
  if (!(end > start)) throw new Error("The end time must be after the start time.");
  const event: SiteEvent = { id: randomUUID(), name, href, icon: text(input.icon, 8) || "📺", start: new Date(start).toISOString(), end: new Date(end).toISOString(), showDaysBefore: Math.min(60, Math.max(0, Number(input.showDaysBefore) || 0)) };
  await writeEvents([...(await readEvents()), event].slice(-50));
}

export async function removeEvent(id: string) {
  await writeEvents((await readEvents()).filter((event) => event.id !== id));
}
