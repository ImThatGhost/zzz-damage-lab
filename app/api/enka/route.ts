import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const uid = new URL(request.url).searchParams.get("uid") ?? "";
  if (!/^\d{9,10}$/.test(uid)) {
    return NextResponse.json({ error: "Enter a valid 9 or 10 digit Zenless Zone Zero UID." }, { status: 400 });
  }

  try {
    const response = await fetch(`https://enka.network/api/zzz/uid/${uid}/`, {
      headers: { "User-Agent": "ZZZ-Damage-Lab/1.0 (public showcase importer)" },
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
    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not reach Enka. Try again later." }, { status: 502 });
  }
}
