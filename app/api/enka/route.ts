import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const HEADERS = { "User-Agent": "ZZZ-Damage-Lab/1.0 (public showcase importer)" };

// Why the saved-builds lookup did or didn't return data. Shown in the importer status line so it never fails silently.
type SavedBuildsStatus = "ok" | "no-owner" | "empty" | "timeout" | "network-error" | `http-${number}`;

// The UID endpoint only returns the agents the player displays in game. When the UID is linked to an Enka account,
// the response includes an `owner`, and that account's saved builds cover every agent they've saved.
async function fetchSavedBuilds(owner: unknown): Promise<{ data: unknown; status: SavedBuildsStatus }> {
  const { username, hash } = (owner ?? {}) as { username?: unknown; hash?: unknown };
  if (typeof username !== "string" || typeof hash !== "string" || !username || !hash) return { data: null, status: "no-owner" };
  try {
    const response = await fetch(
      `https://enka.network/api/profile/${encodeURIComponent(username)}/hoyos/${encodeURIComponent(hash)}/builds/`,
      { headers: HEADERS, cache: "no-store", signal: AbortSignal.timeout(8000) },
    );
    if (!response.ok) {
      console.warn(`[enka] saved builds request failed: ${response.status}`);
      return { data: null, status: `http-${response.status}` };
    }
    const data = await response.json().catch(() => null);
    if (!data || (typeof data === "object" && Object.keys(data as object).length === 0)) return { data: null, status: "empty" };
    return { data, status: "ok" };
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    console.warn(`[enka] saved builds request ${timedOut ? "timed out" : "errored"}`, error);
    return { data: null, status: timedOut ? "timeout" : "network-error" };
  }
}

// Fae has no documented public API. Once you find the JSON request Fae's profile page makes (browser DevTools → Network),
// set FAE_BUILDS_URL to that URL with {uid} where the UID goes, then map its response in the importer.
async function handleFae(uid: string) {
  const template = process.env.FAE_BUILDS_URL;
  if (!template) {
    return NextResponse.json(
      { error: "Fae import isn't set up yet. Use Enka for now, or configure FAE_BUILDS_URL with Fae's builds endpoint." },
      { status: 501 },
    );
  }
  try {
    const response = await fetch(template.replace("{uid}", encodeURIComponent(uid)), {
      headers: HEADERS,
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return NextResponse.json({ error: `Fae returned an error (${response.status}).` }, { status: 502 });
    const payload: unknown = await response.json().catch(() => null);
    return NextResponse.json({ source: "fae", faeData: payload }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not reach Fae. Try again later." }, { status: 502 });
  }
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const uid = params.get("uid") ?? "";
  const source = params.get("source") === "fae" ? "fae" : "enka";
  if (!/^\d{9,10}$/.test(uid)) {
    return NextResponse.json({ error: "Enter a valid 9 or 10 digit Zenless Zone Zero UID." }, { status: 400 });
  }

  if (source === "fae") return handleFae(uid);

  try {
    const response = await fetch(`https://enka.network/api/zzz/uid/${uid}/`, {
      headers: HEADERS,
      cache: "no-store",
    });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const message = response.status === 404
        ? "Enka could not find that UID or its public agent showcase."
        : response.status === 429
          ? "Enka is rate limiting requests. Wait a little before trying again."
          : `Enka returned an error (${response.status}).`;
      return NextResponse.json({ error: message }, { status: response.status === 429 ? 429 : response.status === 404 ? 404 : 502 });
    }
    if (payload && typeof payload === "object" && !Array.isArray(payload)) {
      const { data, status } = await fetchSavedBuilds((payload as { owner?: unknown }).owner);
      const body = data ? { ...payload, savedBuilds: data, savedBuildsStatus: status } : { ...payload, savedBuildsStatus: status };
      return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not reach Enka. Try again later." }, { status: 502 });
  }
}