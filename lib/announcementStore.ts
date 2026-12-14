// Server-only: announcement storage and admin authentication. Never import this from a client component.
import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { Announcement } from "../data/announcements";

const STORE_KEY = "zzz-damage-lab:announcements";
const MAX_ITEMS = 100;
const SESSION_COOKIE = "zzz_admin";
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const dataFile = path.join(process.cwd(), ".data", "announcements.json");

// ---------- Storage ----------
// Production: set UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN (or Vercel KV's KV_REST_API_URL + KV_REST_API_TOKEN).
// Without them it falls back to a local JSON file, which only persists on a normal server (not on serverless hosts).
const redisUrl = () => process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const redisToken = () => process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
export const usingRedis = () => Boolean(redisUrl() && redisToken());

async function redis(command: unknown[]): Promise<unknown> {
  const response = await fetch(redisUrl() as string, { method: "POST", headers: { Authorization: `Bearer ${redisToken()}`, "Content-Type": "application/json" }, body: JSON.stringify(command), cache: "no-store" });
  if (!response.ok) throw new Error(`Storage request failed (${response.status})`);
  const data = (await response.json()) as { result?: unknown; error?: string };
  if (data.error) throw new Error(data.error);
  return data.result;
}

const isDate = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
const types = ["info", "update", "warning"] as const;

function parseStored(raw: string | null | undefined): Announcement[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is Announcement => Boolean(item) && typeof item === "object" && typeof item.id === "string" && typeof item.message === "string" && typeof item.title === "string" && isDate(item.date));
  } catch { return []; }
}

export async function readAnnouncements(): Promise<Announcement[]> {
  if (usingRedis()) return parseStored((await redis(["GET", STORE_KEY])) as string | null);
  try { return parseStored(await fs.readFile(dataFile, "utf8")); } catch { return []; }
}

async function writeAnnouncements(items: Announcement[]) {
  const body = JSON.stringify(items.slice(0, MAX_ITEMS));
  if (usingRedis()) { await redis(["SET", STORE_KEY, body]); return; }
  await fs.mkdir(path.dirname(dataFile), { recursive: true });
  await fs.writeFile(dataFile, body, "utf8");
}

export async function addAnnouncement(input: { title?: unknown; message?: unknown; type?: unknown; expires?: unknown }): Promise<Announcement> {
  const message = typeof input.message === "string" ? input.message.trim().slice(0, 2000) : "";
  if (!message) throw new Error("A message is required.");
  const title = typeof input.title === "string" ? input.title.trim().slice(0, 120) : "";
  const type = types.find((item) => item === input.type) ?? "info";
  const entry: Announcement = { id: randomUUID(), title: title || "Announcement", message, date: new Date().toISOString().slice(0, 10), type, ...(isDate(input.expires) ? { expires: input.expires } : {}) };
  await writeAnnouncements([entry, ...(await readAnnouncements())]);
  return entry;
}

export async function removeAnnouncement(id: string): Promise<boolean> {
  const current = await readAnnouncements();
  const next = current.filter((item) => item.id !== id);
  if (next.length === current.length) return false;
  await writeAnnouncements(next);
  return true;
}

// ---------- Admin auth ----------
// ADMIN_PASSWORD (required) is the only way in. ADMIN_SESSION_SECRET (optional) signs the login cookie; it defaults to the password.
export const adminConfigured = () => Boolean(process.env.ADMIN_PASSWORD);
const secret = () => process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || "";
const digest = (value: string) => createHash("sha256").update(value).digest();
const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("hex");

export function passwordMatches(input: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  return timingSafeEqual(digest(input), digest(expected));
}

export const createSessionToken = () => { const payload = String(Date.now() + SESSION_MS); return `${payload}.${sign(payload)}`; };

function tokenValid(token: string | undefined): boolean {
  if (!token || !adminConfigured()) return false;
  const [payload, signature] = token.split(".");
  if (!payload || !signature || !/^\d+$/.test(payload) || Number(payload) < Date.now()) return false;
  const expected = sign(payload);
  return signature.length === expected.length && timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

export function isAdminRequest(request: Request): boolean {
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  return tokenValid(match ? decodeURIComponent(match.slice(SESSION_COOKIE.length + 1)) : undefined);
}

export const sessionCookie = (token: string, maxAgeSeconds = SESSION_MS / 1000) =>
  `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${maxAgeSeconds}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
export const clearedSessionCookie = () => sessionCookie("", 0);

// Rejects cross-site writes: browsers always send Origin on POST/DELETE fetches.
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try { return new URL(origin).host === (request.headers.get("x-forwarded-host") ?? request.headers.get("host")); } catch { return false; }
}

// Best-effort login throttle (per server instance): 5 wrong passwords per 15 minutes per IP.
const attempts = new Map<string, { count: number; resetAt: number }>();
export function loginThrottled(request: Request): boolean {
  const ip = (request.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  const entry = attempts.get(ip);
  return Boolean(entry && entry.resetAt > Date.now() && entry.count >= 5);
}
export function recordLoginAttempt(request: Request, success: boolean) {
  const ip = (request.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  if (success) { attempts.delete(ip); return; }
  const entry = attempts.get(ip);
  attempts.set(ip, entry && entry.resetAt > Date.now() ? { count: entry.count + 1, resetAt: entry.resetAt } : { count: 1, resetAt: Date.now() + 15 * 60 * 1000 });
}
