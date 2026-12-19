import { addAnnouncement, adminConfigured, clearedSessionCookie, createSessionToken, isAdminRequest, loginThrottled, passwordMatches, readAnnouncements, recordLoginAttempt, removeAnnouncement, sameOrigin, sessionCookie, usingRedis } from "../../../lib/announcementStore";
import { fetchDiscordAnnouncements } from "../../../lib/discordFeed";
import { readPinOverrides } from "../../../lib/pinnedStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

// Public: everyone can read announcements. The response also says whether this visitor is signed in as admin.
export async function GET(request: Request) {
  const session = { admin: isAdminRequest(request), configured: adminConfigured(), persistent: usingRedis() };
  const overrides = await readPinOverrides(); // pins/unpins the admin made on the website
  const [local, discord] = await Promise.all([
    readAnnouncements().catch(() => null),
    fetchDiscordAnnouncements(overrides), // never throws; returns [] if Discord isn't configured or is down
  ]);
  const localMarked = (local ?? []).map((item) => (overrides.has(item.id) ? { ...item, pinned: overrides.get(item.id) } : item));
  if (local === null && !discord.length) return json({ announcements: [], error: "Announcements are unavailable right now.", ...session });
  const isPinned = (item: object) => "pinned" in item && item.pinned === true;
  const announcements = [...discord, ...localMarked].sort((a, b) => Number(isPinned(b)) - Number(isPinned(a)) || b.date.localeCompare(a.date)); // pinned first, then newest
  return json({ announcements, ...session });
}

// POST { action: "login", password } signs in, { action: "logout" } signs out, anything else (admin only) posts an announcement.
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Forbidden" }, 403);
  let body: Record<string, unknown> = {};
  try { body = (await request.json()) as Record<string, unknown>; } catch { /* handled below */ }

  if (body.action === "login") {
    if (!adminConfigured()) return json({ error: "Admin access isn't set up on the server (ADMIN_PASSWORD is missing)." }, 503);
    if (loginThrottled(request)) return json({ error: "Too many attempts. Try again in 15 minutes." }, 429);
    const ok = passwordMatches(typeof body.password === "string" ? body.password : "");
    recordLoginAttempt(request, ok);
    if (!ok) { await new Promise((resolve) => setTimeout(resolve, 600)); return json({ error: "Wrong password." }, 401); }
    return json({ admin: true }, 200, { "Set-Cookie": sessionCookie(createSessionToken()) });
  }

  if (body.action === "logout") return json({ admin: false }, 200, { "Set-Cookie": clearedSessionCookie() });

  if (!isAdminRequest(request)) return json({ error: "Not signed in as admin." }, 401);
  try { return json({ announcement: await addAnnouncement(body) }, 201); } catch (error) { return json({ error: error instanceof Error ? error.message : "Could not save the announcement." }, 400); }
}

// Admin only: delete one announcement (?id=...).
export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Forbidden" }, 403);
  if (!isAdminRequest(request)) return json({ error: "Not signed in as admin." }, 401);
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return json({ error: "Missing id." }, 400);
  if (id.startsWith("discord-")) return json({ error: "Delete this one in Discord." }, 400);
  try { return (await removeAnnouncement(id)) ? json({ ok: true }) : json({ error: "Not found." }, 404); } catch { return json({ error: "Could not delete the announcement." }, 500); }
}