"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type CSSProperties, type FormEvent } from "react";
import Channel from "../Channel";
import type { SiteEvent } from "../myEvents";

const field: CSSProperties = { width: "100%", boxSizing: "border-box", fontSize: 16, minHeight: 44, padding: "8px 12px", borderRadius: 8, border: "1px solid #6b5a99", background: "#171006", color: "#fff", colorScheme: "dark" };
const button: CSSProperties = { ...field, width: "auto", cursor: "pointer", borderColor: "#ffc83d", color: "#ffc83d" };
const empty = { name: "", channel: "", channelIcon: "", icon: "📺", href: "", twitch: "", youtube: "", tiktok: "", start: "", end: "", showDaysBefore: "7" };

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

const neon: CSSProperties = { border: "2px solid #ffe3a3cc", boxShadow: "0 0 6px #ffc83dbb, 0 0 18px #ffc83d88, 0 0 36px #ffc83d44", borderRadius: 16, background: "#171006ee" };

const youtubeId = (href: string) => /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|live\/|embed\/|shorts\/))([\w-]{11})/.exec(href)?.[1];
const picture = (href: string) => {
  const id = youtubeId(href);
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : "";
};

function Thumb({ href, icon, width }: { href: string; icon: string; width: number | string }) {
  const src = picture(href);
  return <span style={{ width, aspectRatio: "16 / 9", flexShrink: 0, display: "grid", placeItems: "center", background: `${src ? `url(${src}) center / cover, ` : ""}#0006`, borderRadius: 8, fontSize: 32 }}>{src ? "" : icon}</span>;
}

export default function ManageEvents() {
  const [events, setEvents] = useState<SiteEvent[]>([]);
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [form, setForm] = useState(empty);
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [background, setBackground] = useState("");
  useEffect(() => { setBackground(savedBackground()); }, []);

  const refresh = useCallback(async () => {
    try {
      const data = await (await fetch("/api/events", { cache: "no-store" })).json();
      setEvents(data.events ?? []);
      setAdmin(Boolean(data.admin));
      if (data.error) setMessage(data.error);
    } catch { setMessage("Couldn’t reach the server."); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  const send = async (url: string, init: RequestInit, success: string) => {
    try {
      const response = await fetch(url, { ...init, headers: { "Content-Type": "application/json" } });
      const data = await response.json().catch(() => ({}));
      setMessage(response.ok ? success : data.error ?? "Something went wrong.");
      await refresh();
      return response.ok;
    } catch { setMessage("Couldn’t reach the server."); return false; }
  };

  const login = async (event: FormEvent) => {
    event.preventDefault();
    if (await send("/api/announcements", { method: "POST", body: JSON.stringify({ action: "login", password }) }, "Signed in.")) setPassword("");
  };
  const add = async (event: FormEvent) => {
    event.preventDefault();
    // The pickers give your local time; send it with the time zone included.
    const body = { ...form, start: new Date(form.start).toISOString(), end: new Date(form.end).toISOString() };
    if (!await send("/api/events", { method: "POST", body: JSON.stringify(body) }, editing ? "Changes saved." : "Event added.")) return;
    // An edit saves a new copy first, then removes the old one, so a failed save loses nothing.
    if (editing) await send(`/api/events?id=${editing}`, { method: "DELETE" }, "Changes saved.");
    stopEditing();
  };
  // A saved time as the date picker wants it: your local time, without a zone.
  const toPicker = (value: string) => {
    const date = new Date(value);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  };
  const edit = (item: SiteEvent) => {
    setEditing(item.id ?? null);
    setForm({ name: item.name, channel: item.channel ?? "", channelIcon: item.channelIcon ?? "", icon: item.icon, href: item.href, twitch: item.twitch ?? "", youtube: item.youtube ?? "", tiktok: item.tiktok ?? "", start: toPicker(item.start), end: toPicker(item.end), showDaysBefore: String(item.showDaysBefore ?? 0) });
    setMessage(`Editing ${item.name}.`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const stopEditing = () => { setEditing(null); setForm(empty); };
  const input = (key: keyof typeof empty, label: string, type = "text", required = true) =>
    <label>{label}<input style={field} type={type} required={required} value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} /></label>;

  const fade = "linear-gradient(to top, #000 20%, #0006)";
  return <main style={{ minHeight: "100vh", isolation: "isolate", boxSizing: "border-box", padding: "24px max(16px, calc((100% - 1200px) / 2))", background: background || "radial-gradient(ellipse at top, #2a1850, #0e0918 70%)", color: "#fff" }}>
    <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: -1, pointerEvents: "none", background: "repeating-linear-gradient(135deg, #ffc83d38 0 24px, transparent 24px 60px)", maskImage: fade, WebkitMaskImage: fade }} />
    <Link href="/events" style={{ color: "#ffc83d" }}>Back to events</Link>
    <h1 style={{ fontSize: "clamp(32px, 7vw, 56px)", color: "#ffe3a3", margin: "24px 0 16px" }}>Manage events</h1>
    <p role="status">{message}</p>
    {admin === false && <form onSubmit={login} style={{ ...neon, display: "grid", gap: 12, padding: 24, maxWidth: 480 }}>
      <label>Admin password<input style={field} type="password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
      <button style={button}>Sign in</button>
    </form>}
    {admin && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(440px, 100%), 1fr))", gap: 28, alignItems: "start" }}>
      <form onSubmit={add} style={{ ...neon, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14, padding: 24 }}>
        <div style={{ gridColumn: "1 / -1" }}>{input("name", "Name")}</div>
        <div style={{ gridColumn: "1 / -1" }}>{input("href", "Main link, opened by the card (https://… or /page)")}</div>
        <div style={{ gridColumn: "1 / -1" }}>{input("twitch", "Twitch link (optional)", "url", false)}</div>
        <div style={{ gridColumn: "1 / -1" }}>{input("youtube", "YouTube link (optional)", "url", false)}</div>
        <div style={{ gridColumn: "1 / -1" }}>{input("tiktok", "TikTok link (optional)", "url", false)}</div>
        {input("channel", "Channel streaming it", "text", false)}
        {input("channelIcon", "Channel picture link (optional)", "url", false)}
        {input("start", "Starts (your time)", "datetime-local")}
        {input("end", "Ends (your time)", "datetime-local")}
        {input("showDaysBefore", "Show this many days early", "number")}
        {input("icon", "Icon", "text", false)}
        <button style={{ ...button, gridColumn: "1 / -1", background: "#ffc83d", color: "#171006", fontWeight: 800 }}>{editing ? "Save changes" : "Add event"}</button>
        {editing && <button type="button" style={{ ...button, gridColumn: "1 / -1" }} onClick={() => { stopEditing(); setMessage(""); }}>Cancel editing</button>}
      </form>
      <div style={{ display: "grid", gap: 14 }}>
        <div style={{ ...neon, display: "grid", gap: 8, padding: 16 }}>
          <Thumb href={`${form.href} ${form.youtube}`} icon={form.icon || "📺"} width="100%" />
          <b style={{ fontSize: 28 }}>{form.icon || "📺"} {form.name || "Your event name"}</b>
          <span style={{ color: "#ffc83d" }}>{form.start ? new Date(form.start).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "Pick a start time"}</span>
          <Channel videoId={youtubeId(`${form.href} ${form.youtube}`)} name={form.channel} icon={form.channelIcon} />
        </div>
        <h2 style={{ margin: "12px 0 0", color: "#ffe3a3" }}>Your events</h2>
        {events.length === 0 && <p>No events yet. Add one with the form.</p>}
        {events.map((item) => <div key={item.id} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12, padding: 12, borderRadius: 12, border: `1px solid ${editing === item.id ? "#ffc83d" : "#ffffff33"}`, background: "#000000b3" }}>
          <Thumb href={`${item.href} ${item.youtube ?? ""}`} icon={item.icon} width={112} />
          <span style={{ flex: "1 1 160px" }}><b>{item.icon} {item.name}</b><br />{new Date(item.start).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</span>
          <button style={button} onClick={() => edit(item)}>Edit</button>
          <button style={button} onClick={() => { if (editing === item.id) stopEditing(); void send(`/api/events?id=${item.id}`, { method: "DELETE" }, "Event deleted."); }}>Delete</button>
        </div>)}
      </div>
    </div>}
  </main>;
}
