// GET /api/events/channel?v=VIDEO_ID returns the YouTube channel's name, address and icon.
export const runtime = "nodejs";

const get = (url: string) => fetch(url, { headers: { "Accept-Language": "en-US", Cookie: "SOCS=CAI" }, signal: AbortSignal.timeout(5000), next: { revalidate: 86400 } });

export async function GET(request: Request) {
  // Only a video ID is accepted, so this can't be used to fetch other addresses.
  const id = new URL(request.url).searchParams.get("v") ?? "";
  if (!/^[\w-]{11}$/.test(id)) return Response.json({ error: "Invalid video." }, { status: 400 });
  try {
    const info = await get(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`);
    let { author_name: name, author_url: url } = (info.ok ? await info.json() : {}) as { author_name?: string; author_url?: string };
    // Some videos come back without a channel, so read it from the video page instead.
    if (!name || !url) {
      const page = await (await get(`https://www.youtube.com/watch?v=${id}`)).text();
      const found = /"ownerChannelName":"((?:[^"\\]|\\.)*)"/.exec(page) ?? /"author":"((?:[^"\\]|\\.)*)"/.exec(page);
      const channelId = /"(?:externalChannelId|channelId)":"(UC[\w-]{22})"/.exec(page)?.[1];
      if (!name && found) name = JSON.parse(`"${found[1]}"`) as string;
      if (!url && channelId) url = `https://www.youtube.com/channel/${channelId}`;
    }
    if (!name) return Response.json({ error: "Channel not found." }, { status: 404 });
    let icon = "";
    if (url?.startsWith("https://www.youtube.com/")) {
      try {
        const html = await (await get(url)).text();
        icon = /<meta property="og:image" content="(https:\/\/[^"]+)"/.exec(html)?.[1] ?? "";
      } catch { /* Try the video page next. */ }
    }
    // Backup: the video page lists the channel's picture beside its name.
    if (!icon) {
      try {
        const page = await (await get(`https://www.youtube.com/watch?v=${id}`)).text();
        icon = /"videoOwnerRenderer":\{"thumbnail":\{"thumbnails":\[\{"url":"(https:\/\/yt3\.[^"\\]+)"/.exec(page)?.[1] ?? "";
      } catch { /* The name still shows without an icon. */ }
    }
    return Response.json({ name, url, icon }, { headers: { "Cache-Control": icon ? "public, max-age=3600" : "no-store" } });
  } catch {
    return Response.json({ error: "Couldn’t reach YouTube." }, { status: 502 });
  }
}
