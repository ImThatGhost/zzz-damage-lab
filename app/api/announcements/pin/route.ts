import { isAdminRequest, sameOrigin } from "../../../../lib/announcementStore";
import { setPinOverride } from "../../../../lib/pinnedStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Admin only: POST { id, pinned } pins or unpins one announcement on the website.
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Forbidden" }, 403);
  if (!isAdminRequest(request)) return json({ error: "Not signed in as admin." }, 401);
  let body: Record<string, unknown> = {};
  try { body = (await request.json()) as Record<string, unknown>; } catch { /* handled below */ }
  const id = typeof body.id === "string" ? body.id : "";
  if (!/^[A-Za-z0-9_:.-]{1,200}$/.test(id) || typeof body.pinned !== "boolean") return json({ error: "Invalid request." }, 400);
  try { await setPinOverride(id, body.pinned); return json({ ok: true }); } catch { return json({ error: "Could not save the pin." }, 500); }
}
