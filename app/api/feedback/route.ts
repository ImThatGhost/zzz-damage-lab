import { sameOrigin } from "../../../lib/announcementStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Environment variables:
//   DISCORD_BOT_TOKEN                 same bot as the announcement feed
//   DISCORD_FEEDBACK_CHANNEL_ID       channel the bot posts feedback into (bot needs View Channel, Send Messages, Embed Links there)
//   DISCORD_FEEDBACK_PING_USER_ID     optional, your Discord user ID: you get pinged on every report

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

const categories = {
  bug: { label: "Bug report", color: 0xff5a5a },
  suggestion: { label: "Suggestion", color: 0x5ab0ff },
  other: { label: "Feedback", color: 0x39ed70 },
} as const;

// Best-effort spam limit: 3 reports per IP per 10 minutes. (In-memory, so it resets when the serverless instance restarts.)
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((time) => now - time < 600_000);
  if (recent.length >= 3) { hits.set(ip, recent); return true; }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 500) for (const [key, times] of hits) if (!times.some((time) => now - time < 600_000)) hits.delete(key);
  return false;
}

// Turns the long user-agent string into something readable, like "Opera 141 on Windows".
function describeBrowser(ua: string): string {
  if (!ua) return "";
  const browsers: [string, RegExp][] = [
    ["Edge", /Edg(?:e|A|iOS)?\/(\d+)/],
    ["Opera", /OPR\/(\d+)/],
    ["Samsung Internet", /SamsungBrowser\/(\d+)/],
    ["Firefox", /(?:Firefox|FxiOS)\/(\d+)/],
    ["Chrome", /(?:Chrome|CriOS)\/(\d+)/],
    ["Safari", /Version\/(\d+)[\d.]* .*Safari/],
  ];
  let browser = "Unknown browser";
  for (const [name, pattern] of browsers) {
    const match = pattern.exec(ua);
    if (match) { browser = `${name} ${match[1]}`; break; }
  }
  const system = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Mac OS X/.test(ua) ? "macOS" : /CrOS/.test(ua) ? "ChromeOS" : /Linux/.test(ua) ? "Linux" : "";
  const mobile = /Mobi|Android|iPhone|iPad/.test(ua) ? " (mobile)" : "";
  return `${browser}${system ? ` on ${system}` : ""}${mobile}`.slice(0, 100);
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Forbidden" }, 403);

  const token = process.env.DISCORD_BOT_TOKEN;
  const channel = process.env.DISCORD_FEEDBACK_CHANNEL_ID ?? "";
  if (!token || !/^\d{15,25}$/.test(channel)) return json({ error: "Feedback isn't set up on the server yet." }, 503);

  let body: Record<string, unknown> = {};
  try { body = (await request.json()) as Record<string, unknown>; } catch { /* handled below */ }

  if (typeof body.website === "string" && body.website) return json({ ok: true }); // honeypot: bots fill this in, people can't see it

  const category = typeof body.category === "string" && body.category in categories ? (body.category as keyof typeof categories) : "other";
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 1500) : "";
  const contact = typeof body.contact === "string" ? body.contact.trim().slice(0, 100) : "";
  if (message.length < 3) return json({ error: "Please write a little more." }, 400);

  const ip = (request.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  if (limited(ip)) return json({ error: "You've sent a few already. Try again in a few minutes." }, 429);

  const ping = process.env.DISCORD_FEEDBACK_PING_USER_ID ?? "";
  const pingId = /^\d{15,25}$/.test(ping) ? ping : "";
  const { label, color } = categories[category];
  const browser = describeBrowser(request.headers.get("user-agent") ?? "");

  try {
    const response = await fetch(`https://discord.com/api/v10/channels/${channel}/messages`, {
      method: "POST",
      headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        content: `${pingId ? `<@${pingId}> ` : ""}New ${label.toLowerCase()} from the website`,
        allowed_mentions: { users: pingId ? [pingId] : [] }, // visitors can't make the bot ping anyone else
        embeds: [{
          title: label,
          description: message,
          color,
          fields: [
            ...(contact ? [{ name: "Contact", value: contact, inline: true }] : []),
            ...(browser ? [{ name: "Browser", value: browser, inline: false }] : []),
          ],
          timestamp: new Date().toISOString(),
        }],
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) { console.error("Feedback post failed:", response.status); return json({ error: "Couldn't send that right now. Please try again later." }, 502); }
    return json({ ok: true });
  } catch (error) {
    console.error("Feedback post failed:", error);
    return json({ error: "Couldn't send that right now. Please try again later." }, 502);
  }
}