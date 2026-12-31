"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Channel from "./Channel";
import { EVENTS, type SiteEvent } from "./myEvents";

const until = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(s / 86400);
  const [h, m, sec] = [Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, "0"));
  return `${d ? `${d}d ` : ""}${h}h ${m}m ${sec}s`;
};

const thumbnail = (event: SiteEvent) => {
  if (event.image) return event.image;
  const id = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|live\/|embed\/|shorts\/))([\w-]{11})/.exec(event.href)?.[1];
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : "";
};

// The YouTube video behind an event: from its link, or else from its thumbnail.
const videoId = (event: SiteEvent) =>
  /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|live\/|embed\/|shorts\/)|ytimg\.com\/vi\/)([\w-]{11})/.exec(`${event.href} ${thumbnail(event)}`)?.[1];

// The background chosen in the calculator's settings, or "" to keep this page's own.
function savedBackground() {
  try {
    const saved = JSON.parse(window.localStorage.getItem("zzz-damage-lab-appearance") ?? "null");
    if (!saved) return "";
    const hex = (value: unknown): value is string => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
    const colors: string[] = Array.isArray(saved.gradientColors) ? saved.gradientColors.filter(hex).slice(0, 4) : [];
    if (!saved.gradient || colors.length < 2) return hex(saved.background) ? saved.background : "";
    const num = (value: unknown, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);
    return ["circle", "radial", "radial-light"].includes(saved.gradientStyle)
      ? `radial-gradient(circle ${num(saved.gradientRadius, 75)}vmin at ${num(saved.gradientX, 50)}% ${num(saved.gradientY, 50)}%, ${colors.join(", ")})`
      : `linear-gradient(${num(saved.gradientAngle, 135)}deg, ${colors.join(", ")})`;
  } catch { return ""; }
}

export default function EventsPage() {
  const [now, setNow] = useState(0);
  const [added, setAdded] = useState<SiteEvent[] | null>(null);
  const [admin, setAdmin] = useState(false);
  const [failed, setFailed] = useState(false);
  const [background, setBackground] = useState("");

  useEffect(() => {
    setNow(Date.now());
    setBackground(savedBackground());
    const clock = window.setInterval(() => setNow(Date.now()), 1000);
    const load = async () => {
      try {
        const data = await (await fetch("/api/events", { cache: "no-store" })).json();
        setFailed(Boolean(data.error));
        setAdmin(Boolean(data.admin));
        if (!data.error) setAdded(data.events ?? []);
      } catch { setFailed(true); }
    };
    void load();
    const poll = window.setInterval(load, 60000);
    return () => { window.clearInterval(clock); window.clearInterval(poll); };
  }, []);

  const upcoming = [...EVENTS, ...(added ?? [])]
    .filter((event) => event.href && Date.parse(event.end) > now)
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));

  return <main style={{ minHeight: "100vh", boxSizing: "border-box", padding: "24px max(16px, calc((100% - 760px) / 2))", background: background || "radial-gradient(ellipse at top, #2a1850, #0e0918 70%)", color: "#fff" }}>
    <Link href="/" style={{ color: "#ffc83d" }}>Back to the damage calculator</Link>
    <h1 style={{ fontSize: "clamp(32px, 7vw, 56px)", color: "#ffe3a3", margin: "24px 0 16px" }}>Upcoming events</h1>
    {failed && <p role="status">Some events couldn’t be loaded. Trying again in a minute.</p>}
    {now > 0 && upcoming.length === 0 && added && <p>Nothing is scheduled right now. Check back soon.</p>}
    <div style={{ display: "grid", gap: 12 }}>
      {now > 0 && upcoming.map((event) => {
        const start = Date.parse(event.start);
        const live = now >= start;
        return <Link key={event.id ?? event.name} href={event.href} target={event.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" style={{ display: "flex", gap: 16, alignItems: "center", padding: "16px 18px", border: `1px solid ${live ? "#ffc83d" : "#ffffff33"}`, borderRadius: 12, background: live ? "#2b2110cc" : "#00000080", color: "#fff", textDecoration: "none" }}>
          <span aria-hidden="true" style={{ fontSize: 32 }}>{event.icon}</span>
          <span style={{ display: "grid", gap: 2 }}>
            <b style={{ fontSize: 20 }}>{event.name}</b>
            <span style={{ fontSize: 14, color: "#c9bde8" }}>{new Date(start).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
            <span style={{ fontSize: 14, color: "#ffc83d", fontVariantNumeric: "tabular-nums" }}>{live ? "Happening now" : `Starts in ${until(start - now)}`}</span>
            {videoId(event) && <Channel videoId={videoId(event)!} />}
          </span>
          {thumbnail(event) && <img src={thumbnail(event)} alt="" onError={(e) => { e.currentTarget.style.display = "none"; }} style={{ marginLeft: "auto", width: "clamp(96px, 30%, 220px)", aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 8, flexShrink: 0 }} />}
        </Link>;
      })}
    </div>
    {admin && <p><Link href="/events/manage" style={{ color: "#ffc83d" }}>Add or delete events</Link></p>}
  </main>;
}
