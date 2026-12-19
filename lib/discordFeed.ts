// Turns messages posted in one Discord channel into website announcements.
// Server-side only. It just reads the channel over Discord's REST API, so it works on serverless hosts (no always-on bot needed).
//
// Environment variables:
//   DISCORD_BOT_TOKEN                bot token (never NEXT_PUBLIC_*)
//   DISCORD_ANNOUNCE_CHANNEL_ID      channel to read (several allowed, comma-separated)
//   DISCORD_ANNOUNCE_USER_IDS        optional, comma-separated Discord user IDs allowed to publish (strongly recommended)
//   DISCORD_ANNOUNCE_MAX_AGE_DAYS    optional, ignore older messages (default 30)

export type FeedAnnouncement = { id: string; title: string; message: string; date: string; type: "info" | "update" | "warning"; url?: string; image?: string; pinned?: boolean };

type DiscordEmbed = { type?: string; title?: string; description?: string; url?: string; thumbnail?: { url?: string }; image?: { url?: string }; fields?: { name: string; value: string }[] };
type DiscordMessage = { id: string; type: number; content: string; embeds?: DiscordEmbed[]; pinned?: boolean; timestamp: string; author: { id: string; bot?: boolean } };

const titles = { info: "Announcement", update: "Update", warning: "Notice" } as const;
type PoolEntry = { item: FeedAnnouncement; ts: number };
let cache: { at: number; pool: PoolEntry[] } | null = null;
const CACHE_MS = 60_000; // one Discord request per minute, however many visitors there are

// DISCORD_ANNOUNCE_CHANNEL_ID can hold one channel ID or several separated by commas.
function channelIds(): string[] {
  return (process.env.DISCORD_ANNOUNCE_CHANNEL_ID ?? "").split(",").map((id) => id.trim()).filter((id) => /^\d{15,25}$/.test(id));
}

export function discordFeedConfigured(): boolean {
  return Boolean(process.env.DISCORD_BOT_TOKEN && channelIds().length);
}

// Readable plain text: no pings, channel links or custom-emoji markup.
function clean(raw: string) {
  return raw
    .replace(/<@[!&]?\d+>|<#\d+>/g, "")
    .replace(/<a?:(\w+):\d+>/g, ":$1:")
    .replace(/@(everyone|here)/g, "")
    .replace(/\r\n/g, "\n")
    .trim();
}

// Message format in Discord (both parts optional):
//   [update] or [notice] on the first line (of the text, or in an embed title) picks the color/label (default is a normal announcement)
//   [pin] (alone or next to the label, e.g. "[update] [pin]") pins it to the top; so does pinning the message in Discord itself
//   "# Title" on the first line (after the tag) becomes the title; everything else is the body.
export function parseDiscordMessage(raw: string): Pick<FeedAnnouncement, "title" | "message" | "type" | "pinned"> {
  let text = clean(raw);
  let type: FeedAnnouncement["type"] = "info";
  let pinned = false;
  for (;;) {
    const tag = /^(#{1,3}\s+)?\[(info|announcement|update|notice|warning|pin|pinned)\]\s*/i.exec(text);
    if (!tag) break;
    const name = tag[2].toLowerCase();
    if (name === "pin" || name === "pinned") pinned = true;
    else type = name === "update" ? "update" : name === "notice" || name === "warning" ? "warning" : "info";
    text = (tag[1] ?? "") + text.slice(tag[0].length);
  }
  let title: string = titles[type];
  const heading = /^#{1,3}\s+(.+?)\s*(?:\n|$)/.exec(text);
  if (heading) { title = heading[1].slice(0, 120); text = text.slice(heading[0].length).trim(); }
  return { title, message: text.slice(0, 2000), type, ...(pinned ? { pinned } : {}) };
}

// Message text plus any embeds (bots and webhooks usually post embeds with no plain text).
// Only "rich" embeds count; the link previews Discord generates for pasted URLs are ignored.
// With no plain text, the first embed's title becomes the announcement title.
function messageText(message: DiscordMessage): string {
  const hasContent = Boolean(message.content?.trim());
  const embeds = (message.embeds ?? []).filter((embed) => embed.type === undefined || embed.type === "rich");
  const parts = embeds.map((embed, index) => [
    embed.title ? `${!hasContent && index === 0 ? "# " : ""}${embed.title}` : "",
    embed.description ?? "",
    ...(embed.fields ?? []).map((field) => `${field.name}: ${field.value}`),
  ].filter(Boolean).join("\n"));
  return [message.content, ...parts].filter((part) => part && part.trim()).join("\n\n");
}

const safeUrl = (value?: string) => (value && /^https:\/\//i.test(value) ? value : undefined);

// One Discord message -> one announcement. A pasted link (YouTube, etc.) or an embed with a link becomes a card with a thumbnail and a button.
function toAnnouncement(message: DiscordMessage): FeedAnnouncement {
  const preview = (message.embeds ?? []).find((embed) => safeUrl(embed.url));
  const autoPreview = Boolean(preview && preview.type !== "rich"); // the preview Discord made for a pasted URL
  let text = messageText(message);
  if (autoPreview) text = text.replace(/https?:\/\/\S+/, "").trim(); // the pasted link itself is replaced by the card
  const parsed = parseDiscordMessage(text);
  const title = autoPreview && parsed.title === titles[parsed.type] && preview?.title ? preview.title.slice(0, 120) : parsed.title;
  return {
    id: `discord-${message.id}`,
    date: message.timestamp.slice(0, 10),
    ...parsed,
    ...(message.pinned ? { pinned: true } : {}),
    title,
    url: safeUrl(preview?.url),
    image: safeUrl(preview?.image?.url) ?? safeUrl(preview?.thumbnail?.url),
  };
}

// Messages pinned in the channel, even ones too old to be in the latest 30. Never throws; returns [] if Discord says no.
async function fetchPins(channelId: string): Promise<DiscordMessage[]> {
  const options = { headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }, cache: "no-store" as const };
  const asMessages = (data: unknown): DiscordMessage[] => {
    const list = Array.isArray(data) ? data : (data as { items?: unknown[] } | null)?.items;
    return (Array.isArray(list) ? list : []).map((entry) => ((entry as { message?: DiscordMessage }).message ?? entry) as DiscordMessage).map((message) => ({ ...message, pinned: true }));
  };
  try {
    let response = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages/pins?limit=50`, { ...options, signal: AbortSignal.timeout(5000) });
    if (response.ok) return asMessages(await response.json());
    response = await fetch(`https://discord.com/api/v10/channels/${channelId}/pins`, { ...options, signal: AbortSignal.timeout(5000) }); // older endpoint
    if (response.ok) return asMessages(await response.json());
  } catch { /* pins are a bonus; ignore failures */ }
  return [];
}

// Applies the site admin's pin/unpin choices (they win over Discord's) and the age limit (pinned posts never age out), newest first.
function visible(pool: PoolEntry[], overrides?: Map<string, boolean>): FeedAnnouncement[] {
  const maxAgeMs = (Number(process.env.DISCORD_ANNOUNCE_MAX_AGE_DAYS) || 30) * 86_400_000;
  return pool
    .map(({ item, ts }) => {
      const pinned = overrides?.has(item.id) ? overrides.get(item.id) === true : item.pinned === true;
      const next: FeedAnnouncement = { ...item };
      delete next.pinned;
      if (pinned) next.pinned = true;
      return { item: next, ts, pinned };
    })
    .filter(({ ts, pinned }) => pinned || Date.now() - ts <= maxAgeMs)
    .map(({ item }) => item)
    .sort((a, b) => b.date.localeCompare(a.date));
}

// overrides: the admin's pin/unpin choices from the website (id -> pinned), if any.
export async function fetchDiscordAnnouncements(overrides?: Map<string, boolean>): Promise<FeedAnnouncement[]> {
  if (!discordFeedConfigured()) return [];
  if (cache && Date.now() - cache.at < CACHE_MS) return visible(cache.pool, overrides);
  try {
    // One request per channel, in parallel. A channel that fails (wrong ID, no access) is skipped as long as at least one works.
    const results = await Promise.allSettled(channelIds().map(async (channelId) => {
      const response = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages?limit=30`, {
        headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw new Error(String(response.status));
      const recent = (await response.json()) as DiscordMessage[];
      const pins = await fetchPins(channelId);
      const pinnedIds = new Set(pins.map((pin) => pin.id));
      return [...recent.filter((message) => !pinnedIds.has(message.id)), ...pins];
    }));
    const worked = results.filter((result): result is PromiseFulfilledResult<DiscordMessage[]> => result.status === "fulfilled");
    if (!worked.length) throw new Error("all channels failed");
    const messages = worked.flatMap((result) => result.value);
    const allowed = (process.env.DISCORD_ANNOUNCE_USER_IDS ?? "").split(",").map((id) => id.trim()).filter(Boolean);
    const pool = messages
      .filter((message) => message.type === 0 || message.type === 19)
      .filter((message) => (allowed.length ? allowed.includes(message.author.id) : !message.author.bot))
      .map((message) => ({ item: toAnnouncement(message), ts: Date.parse(message.timestamp) }))
      .filter(({ item }) => item.message.length > 0 || item.title !== titles[item.type] || item.url); // keep title-only and link posts
    cache = { at: Date.now(), pool };
    return visible(pool, overrides);
  } catch {
    // Discord being unreachable must never break the Announcements page: keep showing the last good result.
    if (cache) cache.at = Date.now() - CACHE_MS + 10_000;
    return cache ? visible(cache.pool, overrides) : [];
  }
}
