"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EVENTS, type SiteEvent } from "./events/myEvents";

const DAY = 86400000;

export default function SidebarEvents() {
  // Starts empty so the server and browser render the same thing.
  const [now, setNow] = useState(0);
  const [added, setAdded] = useState<SiteEvent[]>([]);
  useEffect(() => {
    const load = async () => {
      try { setAdded((await (await fetch("/api/events", { cache: "no-store" })).json()).events ?? []); } catch { /* keep what we have */ }
    };
    void load();
    const timer = window.setInterval(load, 60000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  // Events with a missing link or an unreadable date never match, so they stay hidden.
  const shown = [...EVENTS, ...added].filter((event) => event.href && now >= Date.parse(event.start) - (event.showDaysBefore ?? 0) * DAY && now < Date.parse(event.end));
  // The section appears while anything is upcoming; each card appears when its "days early" window opens.
  if (now === 0 || ![...EVENTS, ...added].some((event) => event.href && now < Date.parse(event.end))) return null;

  return <section aria-label="Special events" style={{ display: "grid", gap: 6, margin: "14px 0" }}>
    <Link href="/events" style={{ fontSize: 13, fontWeight: 800, color: "#ffc83d" }}>Special events: see all</Link>
    {shown.map((event) => <Link key={event.id ?? event.name} href={event.href} target={event.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" style={{ display: "flex", gap: 10, alignItems: "center", padding: "10px 12px", border: "1px solid #ffc83d", borderRadius: 10, background: "linear-gradient(150deg, #171006, #1b1030)", color: "#fff", textDecoration: "none", boxShadow: "0 0 14px #ffc83d55" }}>
      <span aria-hidden="true" style={{ fontSize: 20 }}>{event.icon}</span>
      <span style={{ display: "grid" }}>
        <b style={{ fontSize: 13 }}>{event.name}</b>
        <small style={{ fontSize: 11, color: "#c9bde8" }}>{now >= Date.parse(event.start) ? "Happening now" : new Date(event.start).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</small>
      </span>
    </Link>)}
  </section>;
}
