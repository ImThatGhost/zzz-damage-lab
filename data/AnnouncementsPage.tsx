"use client";

import { useCallback, useEffect, useState, type CSSProperties } from "react";
import type { Announcement } from "../data/announcements";

const tint = { info: "#34ff7a", update: "#5ab0ff", warning: "#ffb340" } as const;
const typeLabel = { info: "ANNOUNCEMENT", update: "UPDATE", warning: "NOTICE" } as const;

// Loads announcements from the server, refreshing when the tab regains focus and once a minute.
export function useAnnouncements() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loaded, setLoaded] = useState(false);
  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/announcements", { cache: "no-store" });
      const data = (await response.json()) as { announcements?: Announcement[] };
      setItems(Array.isArray(data.announcements) ? data.announcements : []);
    } catch { /* keep what we already have */ }
    setLoaded(true);
  }, []);
  useEffect(() => {
    void refresh();
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 60000);
    return () => { document.removeEventListener("visibilitychange", onVisible); window.clearInterval(timer); };
  }, [refresh]);
  return { items, loaded, refresh };
}

// 16px text keeps iOS from zooming into fields; 44px minimum height keeps buttons easy to tap.
const field: CSSProperties = { width: "100%", boxSizing: "border-box", fontSize: 16, minHeight: 44, padding: "10px 12px" };
const tapButton: CSSProperties = { minHeight: 44, padding: "0 18px" };

export default function AnnouncementsPage({ items, loaded, refresh }: { items: Announcement[]; loaded: boolean; refresh: () => Promise<void> }) {
  const [admin, setAdmin] = useState(false);
  const [configured, setConfigured] = useState(true);
  const [persistent, setPersistent] = useState(true);
  const [showLogin, setShowLogin] = useState(false);
  const [password, setPassword] = useState("");
  const [draft, setDraft] = useState({ title: "", message: "", type: "info", expires: "" });
  const [status, setStatus] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/announcements/session", { cache: "no-store" }).then((response) => response.json()).then((data: { admin?: boolean; configured?: boolean; persistent?: boolean }) => {
      setAdmin(Boolean(data.admin));
      setConfigured(data.configured !== false);
      setPersistent(data.persistent !== false);
    }).catch(() => undefined);
  }, []);

  const request = async (input: string, init: RequestInit) => {
    setBusy(true);
    setStatus(null);
    try {
      const response = await fetch(input, { ...init, headers: { "Content-Type": "application/json" } });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) { setStatus({ kind: "error", text: data.error ?? "Something went wrong." }); if (response.status === 401) setAdmin(false); return false; }
      return true;
    } catch { setStatus({ kind: "error", text: "Couldn’t reach the server." }); return false; } finally { setBusy(false); }
  };

  const signIn = async () => {
    if (!password) return;
    if (await request("/api/announcements/session", { method: "POST", body: JSON.stringify({ password }) })) { setAdmin(true); setShowLogin(false); setPassword(""); }
  };
  const signOut = async () => { await request("/api/announcements/session", { method: "DELETE" }); setAdmin(false); };
  const post = async () => {
    if (!draft.message.trim()) return;
    if (await request("/api/announcements", { method: "POST", body: JSON.stringify(draft) })) {
      setDraft({ title: "", message: "", type: "info", expires: "" });
      setStatus({ kind: "ok", text: "Posted. Everyone will see it within a minute." });
      await refresh();
    }
  };
  const remove = async (id: string) => {
    if (!window.confirm("Delete this announcement for everyone?")) return;
    if (await request(`/api/announcements?id=${encodeURIComponent(id)}`, { method: "DELETE" })) await refresh();
  };

  return (
    <section className="panel" style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <div className="section-kicker">NEWS</div>
          <h2 style={{ margin: 0 }}>Announcements</h2>
        </div>
        {admin
          ? <button type="button" className="outline-button" style={tapButton} onClick={signOut} disabled={busy}>SIGN OUT</button>
          : <button type="button" className="outline-button" style={tapButton} onClick={() => setShowLogin((open) => !open)} aria-expanded={showLogin}>ADMIN</button>}
      </div>

      {!admin && showLogin && <form onSubmit={(event) => { event.preventDefault(); void signIn(); }} style={{ display: "grid", gap: 10, maxWidth: 420 }}>
        <label htmlFor="announcement-admin-password">ADMIN PASSWORD</label>
        <input id="announcement-admin-password" type="password" autoComplete="current-password" style={field} value={password} onChange={(event) => setPassword(event.target.value)} />
        {!configured && <small>Admin access isn’t set up on the server yet (ADMIN_PASSWORD is missing).</small>}
        <button type="submit" className="green-button" style={tapButton} disabled={busy || !password}>SIGN IN</button>
      </form>}

      {admin && <div style={{ display: "grid", gap: 10, padding: 14, border: "1px solid var(--user-border, #2a3a2f)", borderRadius: 8 }}>
        <strong>Send an announcement to everyone</strong>
        {!persistent && <small>Storage isn’t configured, so announcements are kept in a local file and may disappear on serverless hosting. See the setup notes.</small>}
        <input style={field} maxLength={120} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="Title (optional)" aria-label="Title" />
        <textarea style={{ ...field, minHeight: 110, resize: "vertical" }} maxLength={2000} value={draft.message} onChange={(event) => setDraft({ ...draft, message: event.target.value })} placeholder="Message" aria-label="Message" />
        <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
          <label style={{ display: "grid", gap: 4 }}>TYPE
            <select style={field} value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value })}><option value="info">Announcement</option><option value="update">Update</option><option value="warning">Notice</option></select>
          </label>
          <label style={{ display: "grid", gap: 4 }}>HIDE FROM BANNER AFTER (optional)
            <input style={field} type="date" value={draft.expires} onChange={(event) => setDraft({ ...draft, expires: event.target.value })} />
          </label>
        </div>
        <button type="button" className="green-button" style={tapButton} onClick={post} disabled={busy || !draft.message.trim()}>{busy ? "SENDING…" : "SEND TO ALL USERS"}</button>
      </div>}

      {status && <p role="status" style={{ margin: 0, color: status.kind === "error" ? "#ff6b6b" : "#34ff7a" }}>{status.text}</p>}

      <div style={{ display: "grid", gap: 10 }}>
        {!loaded && <p className="muted-note">Loading…</p>}
        {loaded && !items.length && <p className="muted-note">No announcements yet.</p>}
        {items.map((item) => { const color = tint[item.type ?? "info"]; return <article key={item.id} style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "12px 14px", border: `1px solid ${color}`, borderLeft: `4px solid ${color}`, borderRadius: 8, background: "var(--user-card, rgba(255,255,255,0.04))" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11, letterSpacing: 1, color }}>{typeLabel[item.type ?? "info"]} · {item.date}</div>
            <strong>{item.title}</strong>
            <p style={{ margin: "4px 0 0", overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>{item.message}</p>
          </div>
          {admin && <button type="button" className="outline-button" style={{ minWidth: 44, minHeight: 44 }} aria-label={`Delete announcement: ${item.title}`} onClick={() => void remove(item.id)} disabled={busy}>×</button>}
        </article>; })}
      </div>
    </section>
  );
}
