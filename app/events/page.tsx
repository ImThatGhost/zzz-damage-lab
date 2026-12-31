"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Channel from "./Channel";
import { EVENTS, type SiteEvent } from "./myEvents";

// The extra places an event can be watched, with each site's colour.
const SITES = [["twitch", "Twitch", "#9146ff"], ["youtube", "YouTube", "#ff0033"], ["tiktok", "TikTok", "#25f4ee"]] as const;

const until = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(s / 86400);
  const [h, m, sec] = [Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, "0"));
  return `${d ? `${d}d ` : ""}${h}h ${m}m ${sec}s`;
};

const thumbnail = (event: SiteEvent) => {
  if (event.image) return event.image;
  const id = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|live\/|embed\/|shorts\/))([\w-]{11})/.exec(`${event.href} ${event.youtube ?? ""}`)?.[1];
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : "";
};

// The YouTube video behind an event: from its link, or else from its thumbnail.
const videoId = (event: SiteEvent) =>
  /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|live\/|embed\/|shorts\/)|ytimg\.com\/vi\/)([\w-]{11})/.exec(`${event.href} ${event.youtube ?? ""} ${thumbnail(event)}`)?.[1];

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

// Decoration behind the cards. It's see-through, so the chosen background still shows.
function Backdrop() {
  const fade = "linear-gradient(to top, #000 20%, #0006)";
  return <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: -1, pointerEvents: "none", background: "repeating-linear-gradient(135deg, #ffc83d38 0 24px, transparent 24px 60px)", maskImage: fade, WebkitMaskImage: fade }} />;
}

export default function EventsPage() {
  const [now, setNow] = useState(0);
  const [added, setAdded] = useState<SiteEvent[] | null>(null);
  const [admin, setAdmin] = useState(false);
  const [failed, setFailed] = useState(false);
  const [background, setBackground] = useState("");
  const [watching, setWatching] = useState<{ video: string; name: string; href: string; start: number } | null>(null);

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

  return <main style={{ minHeight: "100vh", isolation: "isolate", boxSizing: "border-box", padding: "24px max(16px, calc((100% - 1400px) / 2))", background: background || "radial-gradient(ellipse at top, #2a1850, #0e0918 70%)", color: "#fff" }}>
    <Backdrop />
    <style>{".ev-btn { display: inline-flex; align-items: center; min-height: 44px; padding: 0 18px; border: 1px solid #ffc83d; border-radius: 10px; background: #171006; color: #ffc83d; font-weight: 800; text-decoration: none; box-shadow: 0 0 14px #ffc83d44; } .ev-btn:hover, .ev-btn:focus-visible { background: #ffc83d; color: #171006; }"}</style>
    <Link href="/" className="ev-btn">Back to the damage calculator</Link>
    <h1 style={{ fontSize: "clamp(32px, 7vw, 56px)", color: "#ffe3a3", margin: "24px 0 16px" }}>Upcoming events</h1>
    {failed && <p role="status">Some events couldn’t be loaded. Trying again in a minute.</p>}
    {now > 0 && upcoming.length === 0 && added && <p>Nothing is scheduled right now. Check back soon.</p>}
    <div style={{ display: "flex", flexWrap: "wrap", gap: 20 }}>
      {now > 0 && upcoming.map((event) => {
        const start = Date.parse(event.start);
        const live = now >= start;
        const links = SITES.filter(([key]) => event[key]);
        return <div key={event.id ?? event.name} style={{ flex: "1 1 min(420px, 100%)", maxWidth: 800, display: "flex", flexDirection: "column", overflow: "hidden", border: "2px solid #ffe3a3cc", boxShadow: "0 0 6px #ffc83dbb, 0 0 18px #ffc83d88, 0 0 36px #ffc83d44, inset 0 0 8px #ffc83d88", borderRadius: 16, background: live ? "#2b2110ee" : "#000000b3" }}>
        <Link href={event.href} target={event.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" onClick={(e) => {
          const video = videoId(event);
          // Pages on this site open as usual, and so do Ctrl, Cmd or Shift clicks.
          if (!video || event.href.startsWith("/") || e.ctrlKey || e.metaKey || e.shiftKey) return;
          e.preventDefault();
          setWatching({ video, name: event.name, href: event.href, start });
        }} style={{ flex: 1, display: "flex", flexDirection: "column", color: "#fff", textDecoration: "none" }}>
          <span style={{ position: "relative", display: "grid", placeItems: "center", aspectRatio: "16 / 9", fontSize: 96 }}>
            <span aria-hidden="true">{event.icon}</span>
            {thumbnail(event) && <img src={thumbnail(event)} alt="" onError={(e) => { e.currentTarget.style.display = "none"; }} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />}
          </span>
          <span style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 16, padding: "20px 24px" }}>
            <span style={{ display: "grid", gap: 4 }}>
              <b style={{ fontSize: 28 }}><span aria-hidden="true" style={{ marginRight: 8 }}>{event.icon}</span>{event.name}</b>
              <span style={{ fontSize: 16, color: "#c9bde8" }}>{new Date(start).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
              <span style={{ fontSize: 20, color: "#ffc83d", fontVariantNumeric: "tabular-nums" }}>{live ? "Happening now" : `Starts in ${until(start - now)}`}</span>
            </span>
            <Channel videoId={videoId(event)} name={event.channel} icon={event.channelIcon} />
          </span>
        </Link>
        {links.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", gap: 10, padding: "0 24px 20px" }}>
          {links.map(([key, label, color]) => <a key={key} href={event[key]} target="_blank" rel="noreferrer" className="ev-btn" style={{ borderColor: color, boxShadow: `0 0 12px ${color}66` }}>{label}</a>)}
        </div>}
        </div>;
      })}
    </div>
    {watching && (() => {
      const left = watching.start - now;
      const total = Math.max(0, Math.ceil(left / 1000));
      const clock = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60];
      return <dialog className="watch" ref={(node) => { if (node && !node.open) node.showModal(); }} onClose={() => setWatching(null)} onClick={(e) => { if (e.target === e.currentTarget) setWatching(null); }} aria-label={watching.name} style={{ width: "min(1000px, 94vw, 120vh)", padding: 0, border: "1px solid #ffc83d", borderRadius: 16, background: "radial-gradient(ellipse at top, #2a1850, #0e0918 70%)", color: "#fff", boxShadow: "0 0 40px #ffc83d33" }}>
        <style>{".watch::backdrop { background: #000000d9; }"}</style>
        <div style={{ display: "grid", gap: 14, padding: 20, textAlign: "center" }}>
          <h2 style={{ margin: 0, fontSize: "clamp(26px, 5vw, 48px)", color: "#ffe3a3" }}>{watching.name}</h2>
          {left > 0
            ? <div role="timer" style={{ display: "flex", justifyContent: "center", gap: "clamp(16px, 5vw, 48px)" }}>
                {["hours", "minutes", "seconds"].map((unit, i) => <div key={unit} style={{ display: "grid" }}>
                  <strong style={{ fontSize: "clamp(36px, 8vw, 72px)", lineHeight: 1, color: "#ffc83d", fontVariantNumeric: "tabular-nums", textShadow: "0 0 32px #ffc83d66" }}>{String(clock[i]).padStart(2, "0")}</strong>
                  <span>{unit}</span>
                </div>)}
              </div>
            : <strong style={{ fontSize: 28, color: "#ffc83d" }}>Happening now</strong>}
          <iframe src={`https://www.youtube-nocookie.com/embed/${watching.video}?autoplay=1`} title={watching.name} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" style={{ width: "100%", boxSizing: "border-box", aspectRatio: "16 / 9", border: "1px solid #ffc83d", borderRadius: 12, background: "#000", boxShadow: "0 0 40px #ffc83d33" }} />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16 }}>
            <a href={watching.href} target="_blank" rel="noreferrer" style={{ color: "#ffc83d" }}>Open original link</a>
            <button type="button" onClick={() => setWatching(null)} style={{ padding: "8px 18px", borderRadius: 8, border: "1px solid #ffffff55", background: "transparent", color: "#fff", cursor: "pointer" }}>Close</button>
          </div>
        </div>
      </dialog>;
    })()}
    {admin && <p style={{ marginTop: 28 }}><Link href="/events/manage" className="ev-btn">Add, edit or delete events</Link></p>}
  </main>;
}
