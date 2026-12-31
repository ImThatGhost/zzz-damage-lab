"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type CSSProperties, type FormEvent } from "react";
import type { SiteEvent } from "../myEvents";

const field: CSSProperties = { width: "100%", boxSizing: "border-box", fontSize: 16, minHeight: 44, padding: "8px 12px", borderRadius: 8, border: "1px solid #6b5a99", background: "#171006", color: "#fff", colorScheme: "dark" };
const button: CSSProperties = { ...field, width: "auto", cursor: "pointer", borderColor: "#ffc83d", color: "#ffc83d" };
const empty = { name: "", icon: "📺", href: "", start: "", end: "", showDaysBefore: "7" };

export default function ManageEvents() {
  const [events, setEvents] = useState<SiteEvent[]>([]);
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [form, setForm] = useState(empty);
  const [message, setMessage] = useState("");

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
    if (await send("/api/events", { method: "POST", body: JSON.stringify(body) }, "Event added.")) setForm(empty);
  };
  const input = (key: keyof typeof empty, label: string, type = "text", required = true) =>
    <label>{label}<input style={field} type={type} required={required} value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} /></label>;

  return <main style={{ minHeight: "100vh", boxSizing: "border-box", padding: "24px max(16px, calc((100% - 560px) / 2))", background: "#0e0918", color: "#fff" }}>
    <Link href="/" style={{ color: "#ffc83d" }}>Back to the damage calculator</Link>
    <h1>Manage events</h1>
    <p role="status">{message}</p>
    {admin === false && <form onSubmit={login} style={{ display: "grid", gap: 12 }}>
      <label>Admin password<input style={field} type="password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
      <button style={button}>Sign in</button>
    </form>}
    {admin && <>
      <form onSubmit={add} style={{ display: "grid", gap: 12 }}>
        {input("name", "Name")}
        {input("href", "Link (https://… or /page)")}
        {input("start", "Starts (your time)", "datetime-local")}
        {input("end", "Ends (your time)", "datetime-local")}
        {input("showDaysBefore", "Show this many days early", "number")}
        {input("icon", "Icon", "text", false)}
        <button style={button}>Add event</button>
      </form>
      <h2>Your events</h2>
      {events.length === 0 && <p>No events yet. Add one with the form.</p>}
      {events.map((item) => <p key={item.id}>
        {item.icon} {item.name}, {new Date(item.start).toLocaleString()}{" "}
        <button style={button} onClick={() => { void send(`/api/events?id=${item.id}`, { method: "DELETE" }, "Event deleted."); }}>Delete</button>
      </p>)}
    </>}
  </main>;
}
