import { isAdminRequest, sameOrigin } from "../../../lib/announcementStore";
import { addEvent, readEvents, removeEvent } from "../../../lib/eventStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const failed = (error: unknown) => json({ error: error instanceof Error ? error.message : "Something went wrong." }, 400);

export async function GET(request: Request) {
  const admin = isAdminRequest(request);
  try { return json({ events: await readEvents(), admin }); } catch { return json({ events: [], admin, error: "Events are unavailable right now." }); }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Forbidden" }, 403);
  if (!isAdminRequest(request)) return json({ error: "Not signed in as admin." }, 401);
  try { await addEvent((await request.json()) as Record<string, unknown>); return json({ ok: true }, 201); } catch (error) { return failed(error); }
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Forbidden" }, 403);
  if (!isAdminRequest(request)) return json({ error: "Not signed in as admin." }, 401);
  try { await removeEvent(new URL(request.url).searchParams.get("id") ?? ""); return json({ ok: true }); } catch (error) { return failed(error); }
}