"use client";

import { Children, Fragment, isValidElement, useCallback, useEffect, useId, useRef, useState, type ChangeEvent, type CSSProperties, type InputHTMLAttributes, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  agents,
  createCustomAgent,
  type Agent,
  type AgentClass,
  type CustomAbilityBuff,
  type CustomAdditionalAbility,
  type CustomAbilityIfThen,
  type CustomAbilityTrigger,
} from "../data/agents";
import agentMovesData from "../data/agentMoves.json";
import wEnginePassives from "../data/wenginePassives.json";
import { wEngines, type WEngine } from "../data/wengines";
import { discDrives, type DiscDriveSet } from "../data/discDrives";
import { kitBuffPresets } from "../data/agentKitBuffs";
import { discSetBuffPresets } from "../data/discSetBuffs";
import { type Announcement } from "../data/announcements";
import { monsterPresets } from "../data/monsters";

const announcementTint = { info: "var(--user-accent, #34ff7a)", update: "#5ab0ff", warning: "#ffb340" } as const;
const announcementTypeLabel = { info: "ANNOUNCEMENT", update: "UPDATE", warning: "NOTICE" } as const;

// Loads announcements from the server, refreshing when the tab regains focus and once a minute.
function useAnnouncements() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [admin, setAdmin] = useState(false);
  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/announcements", { cache: "no-store" });
      const data = (await response.json()) as { announcements?: Announcement[]; admin?: boolean };
      setItems(Array.isArray(data.announcements) ? data.announcements : []);
      setAdmin(Boolean(data.admin));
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
  return { items, loaded, admin, refresh };
}

// 16px text keeps iOS from zooming into fields; 44px minimum height keeps buttons easy to tap.
const announcementField: CSSProperties = { width: "100%", boxSizing: "border-box", fontSize: 16, minHeight: 44, padding: "10px 12px" };
const announcementTapButton: CSSProperties = { minHeight: 44, padding: "0 18px" };

// Sends bug reports and feedback to the server, which posts them into a Discord channel.
// Panel mode (default) has an open/close toggle; modal mode is always open and is used by the header Feedback button.
function FeedbackForm({ modal = false, onClose }: { modal?: boolean; onClose?: () => void }) {
  const [open, setOpen] = useState(modal);
  const [category, setCategory] = useState("bug");
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [website, setWebsite] = useState(""); // honeypot, stays empty for real visitors
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ kind: "error" | "ok"; text: string } | null>(null);

  const send = async () => {
    if (message.trim().length < 3) { setStatus({ kind: "error", text: "Please write a little more." }); return; }
    setBusy(true);
    setStatus(null);
    try {
      const response = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ category, message, contact, website }) });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) { setStatus({ kind: "error", text: data.error ?? "Something went wrong." }); return; }
      setMessage("");
      setContact("");
      setStatus({ kind: "ok", text: "Thanks! Your message was sent." });
    } catch { setStatus({ kind: "error", text: "Couldn’t reach the server." }); } finally { setBusy(false); }
  };

  const fields = open && <div style={{ display: "grid", gap: 10 }}>
    <label style={{ display: "grid", gap: 4 }}>TYPE
      <select style={announcementField} value={category} onChange={(event) => setCategory(event.target.value)}><option value="bug">Bug report</option><option value="suggestion">Suggestion</option><option value="other">Other feedback</option></select>
    </label>
    <textarea autoFocus={modal} style={{ ...announcementField, minHeight: 120, resize: "vertical" }} maxLength={1500} value={message} onChange={(event) => setMessage(event.target.value)} placeholder={category === "bug" ? "What happened? What did you expect? Which agent/build were you using?" : "What would you like to tell us?"} aria-label="Message" />
    <input style={announcementField} maxLength={100} value={contact} onChange={(event) => setContact(event.target.value)} placeholder="Discord name or email (optional, only if you want a reply)" aria-label="Contact" />
    <input tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(event) => setWebsite(event.target.value)} style={{ position: "absolute", left: -9999, width: 1, height: 1, opacity: 0 }} />
    <small>{message.length}/1500</small>
    <button type="button" className="green-button" style={announcementTapButton} onClick={send} disabled={busy}>{busy ? "SENDING…" : "SEND"}</button>
  </div>;
  const statusLine = status && <p role="status" style={{ margin: 0, color: status.kind === "error" ? "#ff6b6b" : "var(--user-accent, #34ff7a)" }}>{status.text}</p>;

  if (modal) return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
        <h2 style={{ margin: 0 }}>Send feedback</h2>
        <button type="button" className="outline-button" style={announcementTapButton} onClick={onClose}>CLOSE</button>
      </div>
      <small>Found a bug or have an idea? Tell us.</small>
      {fields}
      {statusLine}
    </div>
  );

  return (
    <div style={{ display: "grid", gap: 10, padding: 14, border: "1px solid var(--user-border, #2a3a2f)", borderRadius: 8 }}>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <div className="section-kicker">FEEDBACK</div>
          <strong>Report a bug or send feedback</strong>
        </div>
        <button type="button" className="outline-button" style={announcementTapButton} onClick={() => setOpen((value) => !value)} aria-expanded={open}>{open ? "CLOSE" : "SEND FEEDBACK"}</button>
      </div>
      {fields}
      {statusLine}
    </div>
  );
}

function AnnouncementsPage({ items, loaded, refresh }: { items: Announcement[]; loaded: boolean; refresh: () => Promise<void> }) {
  const [admin, setAdmin] = useState(false);
  const [configured, setConfigured] = useState(true);
  const [persistent, setPersistent] = useState(true);
  const [showLogin, setShowLogin] = useState(false);
  const [password, setPassword] = useState("");
  const [draft, setDraft] = useState({ title: "", message: "", type: "info", expires: "" });
  const [status, setStatus] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/announcements", { cache: "no-store" }).then((response) => response.json()).then((data: { admin?: boolean; configured?: boolean; persistent?: boolean }) => {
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
    if (await request("/api/announcements", { method: "POST", body: JSON.stringify({ action: "login", password }) })) { setAdmin(true); setShowLogin(false); setPassword(""); void refresh(); }
  };
  const signOut = async () => { await request("/api/announcements", { method: "POST", body: JSON.stringify({ action: "logout" }) }); setAdmin(false); void refresh(); };
  const post = async () => {
    if (!draft.message.trim()) return;
    if (await request("/api/announcements", { method: "POST", body: JSON.stringify(draft) })) {
      setDraft({ title: "", message: "", type: "info", expires: "" });
      setStatus({ kind: "ok", text: "Posted. Everyone will see it within a minute." });
      await refresh();
    }
  };
  const togglePin = async (id: string, pinned: boolean) => {
    if (await request("/api/announcements/pin", { method: "POST", body: JSON.stringify({ id, pinned }) })) await refresh();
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
          ? <button type="button" className="outline-button" style={announcementTapButton} onClick={signOut} disabled={busy}>SIGN OUT</button>
          : <button type="button" className="outline-button" style={announcementTapButton} onClick={() => setShowLogin((open) => !open)} aria-expanded={showLogin}>ADMIN</button>}
      </div>

      {!admin && showLogin && <form onSubmit={(event) => { event.preventDefault(); void signIn(); }} style={{ display: "grid", gap: 10, maxWidth: 420 }}>
        <label htmlFor="announcement-admin-password">ADMIN PASSWORD</label>
        <input id="announcement-admin-password" type="password" autoComplete="current-password" style={announcementField} value={password} onChange={(event) => setPassword(event.target.value)} />
        {!configured && <small>Admin access isn’t set up on the server yet (ADMIN_PASSWORD is missing).</small>}
        <button type="submit" className="green-button" style={announcementTapButton} disabled={busy || !password}>SIGN IN</button>
      </form>}

      {admin && <div style={{ display: "grid", gap: 10, padding: 14, border: "1px solid var(--user-border, #2a3a2f)", borderRadius: 8 }}>
        <strong>Send an announcement to everyone</strong>
        {!persistent && <small>Storage isn’t configured, so announcements are kept in a local file and may disappear on serverless hosting. See the setup notes.</small>}
        <input style={announcementField} maxLength={120} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="Title (optional)" aria-label="Title" />
        <textarea style={{ ...announcementField, minHeight: 110, resize: "vertical" }} maxLength={2000} value={draft.message} onChange={(event) => setDraft({ ...draft, message: event.target.value })} placeholder="Message" aria-label="Message" />
        <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
          <label style={{ display: "grid", gap: 4 }}>TYPE
            <select style={announcementField} value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value })}><option value="info">Announcement</option><option value="update">Update</option><option value="warning">Notice</option></select>
          </label>
          <label style={{ display: "grid", gap: 4 }}>HIDE FROM BANNER AFTER (optional)
            <input style={announcementField} type="date" value={draft.expires} onChange={(event) => setDraft({ ...draft, expires: event.target.value })} />
          </label>
        </div>
        <button type="button" className="green-button" style={announcementTapButton} onClick={post} disabled={busy || !draft.message.trim()}>{busy ? "SENDING…" : "SEND TO ALL USERS"}</button>
      </div>}

      {status && <p role="status" style={{ margin: 0, color: status.kind === "error" ? "#ff6b6b" : "var(--user-accent, #34ff7a)" }}>{status.text}</p>}

      <div style={{ display: "grid", gap: 10 }}>
        {!loaded && <p className="muted-note">Loading…</p>}
        {loaded && !items.length && <p className="muted-note">No announcements yet.</p>}
        {items.map((item) => { const color = announcementTint[item.type ?? "info"]; return <article key={item.id} style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "12px 14px", border: `1px solid ${color}`, borderLeft: `4px solid ${color}`, borderRadius: 8, background: "var(--user-card, rgba(255,255,255,0.04))" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11, letterSpacing: 1, color }}>{item.pinned ? "📌 PINNED · " : ""}{announcementTypeLabel[item.type ?? "info"]} · {item.date}</div>
            <strong>{item.title}</strong>
            <p style={{ margin: "4px 0 0", overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>{item.message}</p>
            {item.url && <a href={item.url} target="_blank" rel="noopener noreferrer" style={{ display: "grid", gap: 8, marginTop: 10, maxWidth: 420, textDecoration: "none", color: "inherit" }}>
              {item.image && <img src={item.image} alt="" loading="lazy" style={{ width: "100%", borderRadius: 6, display: "block" }} />}
              <span style={{ color, fontSize: 12, letterSpacing: 1 }}>OPEN LINK ↗</span>
            </a>}
          </div>
          {admin && <div style={{ display: "grid", gap: 6 }}>
            <button type="button" className="outline-button" style={{ minWidth: 44, minHeight: 44 }} aria-label={`${item.pinned ? "Unpin" : "Pin"} announcement: ${item.title}`} onClick={() => void togglePin(item.id, !item.pinned)} disabled={busy}>{item.pinned ? "UNPIN" : "PIN"}</button>
            {!item.id.startsWith("discord-") && <button type="button" className="outline-button" style={{ minWidth: 44, minHeight: 44 }} aria-label={`Delete announcement: ${item.title}`} onClick={() => void remove(item.id)} disabled={busy}>×</button>}
          </div>}
        </article>; })}
      </div>
      <FeedbackForm />
    </section>
  );
}

const navigation = [
  { name: "Damage Calculator", icon: "⌗" },
  { name: "Build Import", icon: "⇧" },
  { name: "Team Builder", icon: "♙" },
  { name: "Database", icon: "▦" },
  { name: "Analysis", icon: "◈" },
  { name: "Announcements", icon: "✉" },
  { name: "Settings", icon: "⚙" },
];
const mobileNavigationItems = navigation;
// Sub-pages that live inside the Database page. Each keeps its own page name so existing links (Favorites, etc.) still land on the right tab.
const databasePages = ["Agent Database", "W-Engines", "Disc Drives", "Enemies"];
const analysisPages = ["Rotations", "Fight Simulator", "Build Comparison"];
// Sidebar entries that open a page with a tab bar of sub-pages. Each sub-page keeps its own page name, so existing links still land on the right tab.
const pageGroups: Array<{ name: string; pages: string[] }> = [{ name: "Database", pages: databasePages }, { name: "Analysis", pages: analysisPages }];
const pageTabIcons: Record<string, string> = { "Agent Database": "▦", "W-Engines": "⚔", "Disc Drives": "◉", Enemies: "☠", Rotations: "↻", "Fight Simulator": "⏱", "Build Comparison": "⇄" };
const databasePageLabels: Record<string, string> = { "Agent Database": "Agents", "W-Engines": "W-Engines", "Disc Drives": "Disc Drives", Enemies: "Enemies", Rotations: "Rotations", "Fight Simulator": "Fight Simulator", "Build Comparison": "Build Comparison" };

type EnemyPreset = { id: string; name: string; level: number; defense: number; resistances: Record<string, number>; notes: string; faction?: string; rank?: string; hp?: number; atk?: number; impact?: number; stunMultiplier?: number; stunDuration?: number; weaknesses?: string[]; anomalyResistances?: Record<string, number>; dazeResistances?: Record<string, number>; maxAnomalyBuildup?: Record<string, number>; image?: string };
const ENEMY_PRESETS_KEY = "zzz-damage-lab-custom-enemies";
const enemyElementOptions = ["Physical", "Fire", "Ice", "Electric", "Ether", "Wind"];
const zeroResistances = () => Object.fromEntries(enemyElementOptions.map((element) => [element, 0])) as Record<string, number>;
const defaultEnemyPreset: EnemyPreset = { id: "default-lv60", name: "Standard Lv. 60 target", level: 60, defense: 952.8, resistances: zeroResistances(), notes: "The calculator's default target." };
const deadEndButcherPreset: EnemyPreset = { id: "builtin-dead-end-butcher", name: "Dead End Butcher", image: "/monsters/Monster_CottusGrey.webp", level: 70, defense: 952, notes: "ID 30007. Stats at Lv. 70.", faction: "Ether Mutants", rank: "S", hp: 545249, atk: 1109, impact: 10004, stunMultiplier: 150, stunDuration: 12, weaknesses: ["Ice", "Ether"], resistances: { ...zeroResistances(), Ice: -20, Ether: -20 }, anomalyResistances: { ...zeroResistances(), Ice: -20, Ether: -20 }, dazeResistances: { ...zeroResistances(), Ice: -20, Ether: -20 }, maxAnomalyBuildup: { Ice: 3000, Fire: 3000, Electric: 3000, Ether: 3000, Physical: 3600, Wind: 1500 } };
const recordFromUnknown = (raw: unknown) => {
  if (!raw || typeof raw !== "object") return undefined;
  const out: Record<string, number> = {};
  enemyElementOptions.forEach((element) => { const value = optionalNumber((raw as Record<string, unknown>)[element]); if (value !== undefined) out[element] = value; });
  return Object.keys(out).length ? out : undefined;
};
const recordFromInputs = (source: Record<string, string | undefined>) => {
  const out: Record<string, number> = {};
  enemyElementOptions.forEach((element) => { const value = optionalNumber(source[element]); if (value !== undefined) out[element] = value; });
  return Object.keys(out).length ? out : undefined;
};
const builtinEnemyPresets: EnemyPreset[] = [defaultEnemyPreset, deadEndButcherPreset, ...monsterPresets];
const optionalNumber = (value: unknown) => (value === undefined || value === null || value === "" || !Number.isFinite(Number(value)) ? undefined : Number(value));
const enemyStatLine = (item: EnemyPreset) => [`Lv. ${item.level}`, `DEF ${item.defense}`, item.hp !== undefined ? `HP ${item.hp.toLocaleString("en-US")}` : "", item.atk !== undefined ? `ATK ${item.atk.toLocaleString("en-US")}` : "", item.impact !== undefined ? `Impact ${item.impact.toLocaleString("en-US")}` : "", item.stunMultiplier !== undefined ? `Stun DMG ${item.stunMultiplier}%` : "", item.stunDuration !== undefined ? `Stun ${item.stunDuration}s` : ""].filter(Boolean).join(" · ");

// Accepts enemies saved by earlier versions (one element + one resistance) as well as the current per-element format.
function normalizeEnemyPreset(raw: unknown): EnemyPreset | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;
  if (typeof item.id !== "string" || typeof item.name !== "string") return null;
  const resistances = zeroResistances();
  if (item.resistances && typeof item.resistances === "object") {
    enemyElementOptions.forEach((element) => { resistances[element] = Number((item.resistances as Record<string, unknown>)[element]) || 0; });
  } else if (typeof item.element === "string" && enemyElementOptions.includes(item.element)) {
    resistances[item.element] = Number(item.resistance) || 0;
  }
  return { id: item.id, name: item.name, level: Number(item.level) || 0, defense: Number(item.defense) || 0, resistances, notes: typeof item.notes === "string" ? item.notes : "", faction: typeof item.faction === "string" && item.faction ? item.faction : undefined, rank: typeof item.rank === "string" && item.rank ? item.rank : undefined, hp: optionalNumber(item.hp), atk: optionalNumber(item.atk), impact: optionalNumber(item.impact), stunMultiplier: optionalNumber(item.stunMultiplier), stunDuration: optionalNumber(item.stunDuration), weaknesses: Array.isArray(item.weaknesses) ? item.weaknesses.filter((entry): entry is string => typeof entry === "string" && enemyElementOptions.includes(entry)) : undefined, anomalyResistances: recordFromUnknown(item.anomalyResistances), dazeResistances: recordFromUnknown(item.dazeResistances), maxAnomalyBuildup: recordFromUnknown(item.maxAnomalyBuildup) };
}

const enemySortOptions: [string, string][] = [["default", "Default (S rank first)"], ["release-new", "Release order (newest first)"], ["release-old", "Release order (oldest first)"], ["name-asc", "Name (A–Z)"], ["name-desc", "Name (Z–A)"], ["hp-desc", "HP (high to low)"], ["hp-asc", "HP (low to high)"], ["def-desc", "Defense (high to low)"], ["def-asc", "Defense (low to high)"], ["atk-desc", "ATK (high to low)"], ["impact-desc", "Impact (high to low)"], ["faction", "Faction (A–Z)"], ["custom", "Custom enemies first"]];
const enemyRankOrder = (item: EnemyPreset) => { const index = ["S", "A", "B"].indexOf((item.rank ?? "").trim().toUpperCase()); return index < 0 ? 3 : index; };
function sortEnemies(list: EnemyPreset[], mode: string, builtinIds: Set<string>): EnemyPreset[] {
  const sorted = sortEnemiesBy(list, mode, builtinIds);
  return mode === "default" ? sorted.sort((a, b) => enemyRankOrder(a) - enemyRankOrder(b)) : sorted; // default order: S rank first, then A, B, the rest
}
function sortEnemiesBy(list: EnemyPreset[], mode: string, builtinIds: Set<string>): EnemyPreset[] {
  const items = [...list];
  const byNumber = (get: (item: EnemyPreset) => number | undefined, direction: 1 | -1) => items.sort((a, b) => { const x = get(a); const y = get(b); if (x === undefined || y === undefined) return x === y ? 0 : x === undefined ? 1 : -1; return (x - y) * direction; });
  switch (mode) {
    case "release-new":
    case "release-old": { // the game's own enemy ID grows with each release; enemies you added yourself count as the newest
      const position = new Map(items.map((item, index) => [item.id, index]));
      const key = (item: EnemyPreset) => builtinIds.has(item.id) ? (Number(item.notes.match(/ID (\d+)/)?.[1] ?? item.id.match(/(\d+)$/)?.[1]) || -1) : 1e9 + (position.get(item.id) ?? 0);
      return items.sort((a, b) => (key(a) - key(b)) * (mode === "release-new" ? -1 : 1));
    }
    case "name-asc": return items.sort((a, b) => a.name.localeCompare(b.name));
    case "name-desc": return items.sort((a, b) => b.name.localeCompare(a.name));
    case "hp-desc": return byNumber((item) => item.hp, -1);
    case "hp-asc": return byNumber((item) => item.hp, 1);
    case "def-desc": return byNumber((item) => item.defense, -1);
    case "def-asc": return byNumber((item) => item.defense, 1);
    case "atk-desc": return byNumber((item) => item.atk, -1);
    case "impact-desc": return byNumber((item) => item.impact, -1);
    case "faction": return items.sort((a, b) => (a.faction ? 0 : 1) - (b.faction ? 0 : 1) || (a.faction ?? "").localeCompare(b.faction ?? "") || a.name.localeCompare(b.name));
    case "custom": return items.sort((a, b) => Number(builtinIds.has(a.id)) - Number(builtinIds.has(b.id)));
    default: return items;
  }
}
function EnemiesPage({ current, onUse }: { current: { level: string; element: string; defense: string; resistance: string }; onUse: (enemy: EnemyPreset, element: string) => void }) {
  const [custom, setCustom] = useState<EnemyPreset[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [sort, setSort] = useState("default");
  const [rankFilter, setRankFilter] = useState("All");
  const [factionFilter, setFactionFilter] = useState("All");
  const [weakFilter, setWeakFilter] = useState("All");
  const [sourceFilter, setSourceFilter] = useState("All");
  const [shown, setShown] = useState(40); // the built-in list is long, so show it a page at a time
  const blank = { name: "", level: "60", defense: "952.8", notes: "", faction: "", rank: "", hp: "", atk: "", impact: "", stunMultiplier: "", stunDuration: "", weaknesses: [] as string[], anomaly: Object.fromEntries(enemyElementOptions.map((element) => [element, "0"])) as Record<string, string>, daze: Object.fromEntries(enemyElementOptions.map((element) => [element, "0"])) as Record<string, string>, maxAnomaly: Object.fromEntries(enemyElementOptions.map((element) => [element, ""])) as Record<string, string>, resistances: Object.fromEntries(enemyElementOptions.map((element) => [element, "0"])) as Record<string, string> };
  const [draft, setDraft] = useState(blank);
  const [useElement, setUseElement] = useState(enemyElementOptions.includes(current.element) ? current.element : "Physical");

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(window.localStorage.getItem(ENEMY_PRESETS_KEY) ?? "[]");
      if (Array.isArray(saved)) setCustom(saved.map(normalizeEnemyPreset).filter((item): item is EnemyPreset => item !== null));
    } catch { /* Start with no saved enemies. */ }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try { window.localStorage.setItem(ENEMY_PRESETS_KEY, JSON.stringify(custom)); } catch { /* Enemies just will not persist. */ }
  }, [custom, loaded]);

  const add = () => {
    const name = draft.name.trim();
    if (!name) return;
    const resistances = zeroResistances();
    enemyElementOptions.forEach((element) => { resistances[element] = Number(draft.resistances[element]) || 0; });
    const entry: EnemyPreset = { id: "enemy-" + Date.now().toString(36), name, level: Number(draft.level) || 0, defense: Number(draft.defense) || 0, resistances, notes: draft.notes.trim(), faction: draft.faction.trim() || undefined, rank: draft.rank.trim() || undefined, hp: optionalNumber(draft.hp), atk: optionalNumber(draft.atk), impact: optionalNumber(draft.impact), stunMultiplier: optionalNumber(draft.stunMultiplier), stunDuration: optionalNumber(draft.stunDuration), weaknesses: draft.weaknesses.length ? draft.weaknesses : undefined, anomalyResistances: recordFromInputs(draft.anomaly), dazeResistances: recordFromInputs(draft.daze), maxAnomalyBuildup: recordFromInputs(draft.maxAnomaly) };
    setCustom((list) => [...list, entry]);
    setDraft(blank);
    setShowForm(false);
  };
  const copyCalculatorTarget = () => setDraft({ ...draft, level: current.level, defense: current.defense, resistances: { ...draft.resistances, ...(enemyElementOptions.includes(current.element) ? { [current.element]: current.resistance } : {}) } });
  const builtinIds = new Set(builtinEnemyPresets.map((entry) => entry.id));
  const pool = [...builtinEnemyPresets, ...custom];
  const rankKey = (item: EnemyPreset) => (item.rank ?? "").trim().toUpperCase();
  const rankOptions = Array.from(new Set(pool.map(rankKey).filter(Boolean))).sort((a, b) => { const x = ["S", "A", "B"].indexOf(a); const y = ["S", "A", "B"].indexOf(b); return (x < 0 ? 9 : x) - (y < 0 ? 9 : y) || a.localeCompare(b); });
  const factionOptions = Array.from(new Set(pool.map((item) => item.faction?.trim() ?? "").filter(Boolean))).sort((a, b) => a.localeCompare(b));
  const filtersActive = rankFilter !== "All" || factionFilter !== "All" || weakFilter !== "All" || sourceFilter !== "All";
  const clearFilters = () => { setRankFilter("All"); setFactionFilter("All"); setWeakFilter("All"); setSourceFilter("All"); setQuery(""); setShown(40); };
  const all = sortEnemies(pool.filter((item) => item.name.toLowerCase().includes(query.trim().toLowerCase())
    && (rankFilter === "All" || (rankFilter === "Unranked" ? !rankKey(item) : rankKey(item) === rankFilter))
    && (factionFilter === "All" || item.faction?.trim() === factionFilter)
    && (weakFilter === "All" || (item.weaknesses ?? []).includes(weakFilter))
    && (sourceFilter === "All" || (sourceFilter === "Built-in") === builtinIds.has(item.id))), sort, builtinIds);

  return (
    <section className="panel database-page">
      <div className="database-heading">
        <div>
          <div className="section-kicker">TARGET COLLECTION</div>
          <h2>Enemies</h2>
          <p>Save enemy presets with a resistance for every element, then load them into the Damage Calculator in one click.</p>
        </div>
        <div className="database-heading-actions"><button type="button" className="outline-button" onClick={() => { setShowForm((open) => !open); setDraft(blank); }}>{showForm ? "CANCEL CUSTOM ENEMY" : "+ CUSTOM ENEMY"}</button></div>
      </div>

      {showForm && <div className="enemy-form">
      <div className="config-group-title" style={{ marginTop: 18 }}>ADD AN ENEMY</div>
      <div className="form-grid">
        <div><label>NAME</label><input type="text" value={draft.name} placeholder="e.g. Boss name" onChange={(event: ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, name: event.target.value })} /></div>
        <div><label>LEVEL</label><NumberStepper type="number" min="1" value={draft.level} onChange={(event) => setDraft({ ...draft, level: event.target.value })} /></div>
        <div><label>DEFENSE</label><NumberStepper type="number" min="0" step="0.1" value={draft.defense} onChange={(event) => setDraft({ ...draft, defense: event.target.value })} /></div>
        <div><label>NOTES (OPTIONAL)</label><input type="text" value={draft.notes} onChange={(event: ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, notes: event.target.value })} /></div>
      </div>
      <div className="config-group-title" style={{ marginTop: 14 }}>WEAKNESS &amp; RESISTANCE</div>
      <div className="enemies-resist-wrap">
        <table className="enemies-resist-table">
          <thead><tr><th>TYPE</th><th>DAMAGE %</th><th>ANOMALY BUILDUP %</th><th>DAZE %</th><th>MAX ANOMALY BUILDUP</th></tr></thead>
          <tbody>
            {enemyElementOptions.map((element) => (
              <tr key={element}>
                <th scope="row">{element}</th>
                <td><input type="number" aria-label={`${element} damage resistance %`} value={draft.resistances[element] ?? "0"} onChange={(event: ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, resistances: { ...draft.resistances, [element]: event.target.value } })} /></td>
                <td><input type="number" aria-label={`${element} anomaly buildup resistance %`} value={draft.anomaly[element] ?? "0"} onChange={(event: ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, anomaly: { ...draft.anomaly, [element]: event.target.value } })} /></td>
                <td><input type="number" aria-label={`${element} daze resistance %`} value={draft.daze[element] ?? "0"} onChange={(event: ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, daze: { ...draft.daze, [element]: event.target.value } })} /></td>
                <td><input type="number" min="0" aria-label={`${element} max anomaly buildup`} value={draft.maxAnomaly[element] ?? ""} placeholder="—" onChange={(event: ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, maxAnomaly: { ...draft.maxAnomaly, [element]: event.target.value } })} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="config-group-title" style={{ marginTop: 14 }}>DETAILS (OPTIONAL)</div>
      <div className="form-grid">
        <div><label>FACTION</label><input type="text" value={draft.faction} placeholder="e.g. Ether Mutants" onChange={(event: ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, faction: event.target.value })} /></div>
        <div><label>RANK</label><input type="text" value={draft.rank} placeholder="e.g. S" onChange={(event: ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, rank: event.target.value })} /></div>
        <div><label>HP</label><NumberStepper type="number" min="0" value={draft.hp} onChange={(event) => setDraft({ ...draft, hp: event.target.value })} /></div>
        <div><label>ATK</label><NumberStepper type="number" min="0" value={draft.atk} onChange={(event) => setDraft({ ...draft, atk: event.target.value })} /></div>
        <div><label>IMPACT</label><NumberStepper type="number" min="0" value={draft.impact} onChange={(event) => setDraft({ ...draft, impact: event.target.value })} /></div>
        <div><label>STUN DMG MULTIPLIER %</label><NumberStepper type="number" min="0" value={draft.stunMultiplier} onChange={(event) => setDraft({ ...draft, stunMultiplier: event.target.value })} /></div>
        <div><label>STUN DURATION (S)</label><NumberStepper type="number" min="0" value={draft.stunDuration} onChange={(event) => setDraft({ ...draft, stunDuration: event.target.value })} /></div>
      </div>
      <div className="config-group-title" style={{ marginTop: 14 }}>WEAKNESSES</div>
      <div className="enemies-weaknesses">
        {enemyElementOptions.map((element) => (
          <label key={element} className="enemies-weakness-option"><input type="checkbox" checked={draft.weaknesses.includes(element)} onChange={(event: ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, weaknesses: event.target.checked ? [...draft.weaknesses, element] : draft.weaknesses.filter((entry) => entry !== element) })} />{element}</label>
        ))}
      </div>
      <div className="enemies-actions">
        <button type="button" className="green-button" disabled={!draft.name.trim()} onClick={add}>SAVE ENEMY</button>
        <button type="button" className="outline-button" onClick={copyCalculatorTarget}>COPY CALCULATOR TARGET</button>
        <button type="button" className="outline-button" onClick={() => { setShowForm(false); setDraft(blank); }}>CANCEL</button>
      </div>
      </div>}

      <div className="database-filter-heading"><span>SAVED ENEMIES</span><span>{all.length}</span></div>
      <div className="enemies-toolbar">
        <input type="search" className="enemies-search" value={query} placeholder="Search enemies…" aria-label="Search enemies" onChange={(event: ChangeEvent<HTMLInputElement>) => { setQuery(event.target.value); setShown(40); }} />
        <label className="enemies-use-element">SORT BY
          <Select value={sort} onChange={(event) => { setSort(event.target.value); setShown(40); }}>{enemySortOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
        </label>
        <label className="enemies-use-element">USE RESISTANCE FOR
          <Select value={useElement} onChange={(event) => setUseElement(event.target.value)}>{enemyElementOptions.map((element) => <option key={element}>{element}</option>)}</Select>
        </label>
      </div>
      <div className="enemies-toolbar">
        <label className="enemies-use-element">RANK
          <Select value={rankFilter} onChange={(event) => { setRankFilter(event.target.value); setShown(40); }}><option value="All">All ranks</option>{rankOptions.map((rank) => <option key={rank} value={rank}>Rank {rank}</option>)}<option value="Unranked">Unranked</option></Select>
        </label>
        <label className="enemies-use-element">FACTION
          <Select value={factionFilter} onChange={(event) => { setFactionFilter(event.target.value); setShown(40); }}><option value="All">All factions</option>{factionOptions.map((faction) => <option key={faction} value={faction}>{faction}</option>)}</Select>
        </label>
        <label className="enemies-use-element">WEAK TO
          <Select value={weakFilter} onChange={(event) => { setWeakFilter(event.target.value); setShown(40); }}><option value="All">Any element</option>{enemyElementOptions.map((element) => <option key={element} value={element}>{element}</option>)}</Select>
        </label>
        <label className="enemies-use-element">SOURCE
          <Select value={sourceFilter} onChange={(event) => { setSourceFilter(event.target.value); setShown(40); }}><option value="All">All enemies</option><option value="Built-in">Built-in</option><option value="Custom">My custom enemies</option></Select>
        </label>
        <button type="button" className="outline-button" disabled={!filtersActive && !query} onClick={clearFilters}>CLEAR FILTERS</button>
      </div>
      <div className="enemies-list">
        {all.length === 0 && <p>No enemies match your search.</p>}
        {all.slice(0, shown).map((item) => (
          <article className="enemy-card" key={item.id}>
            <span className="enemy-portrait">{item.image ? <img src={item.image} alt={`${item.name} portrait`} loading="lazy" onError={(event) => { event.currentTarget.style.display = "none"; }} /> : <span aria-hidden="true">✦</span>}</span>
            <strong>{item.name}</strong>
            {(item.faction || item.rank) && <small>{[item.faction, item.rank ? `Rank ${item.rank}` : ""].filter(Boolean).join(" · ")}</small>}
            <small>{enemyStatLine(item)}</small>
            {item.weaknesses && item.weaknesses.length > 0 && <div className="enemy-resistances"><span className="has-value">Weak to: {item.weaknesses.join(", ")}</span></div>}
            <div className="enemy-resistances">{enemyElementOptions.map((element) => <span key={element} className={item.resistances[element] ? "has-value" : ""}>{element} {item.resistances[element] ?? 0}%</span>)}</div>
            {(item.anomalyResistances || item.dazeResistances || item.maxAnomalyBuildup) && <details className="enemy-details"><summary>ANOMALY &amp; DAZE DETAILS</summary><div className="enemies-resist-wrap"><table className="enemies-resist-table"><thead><tr><th>TYPE</th><th>DAMAGE</th><th>ANOMALY</th><th>DAZE</th><th>MAX ANOMALY</th></tr></thead><tbody>{enemyElementOptions.map((element) => <tr key={element}><th scope="row">{element}</th><td>{item.resistances[element] ?? 0}%</td><td>{item.anomalyResistances?.[element] ?? 0}%</td><td>{item.dazeResistances?.[element] ?? 0}%</td><td>{item.maxAnomalyBuildup?.[element]?.toLocaleString("en-US") ?? "—"}</td></tr>)}</tbody></table></div></details>}
            {item.notes && <small>{item.notes}</small>}
            <div className="enemy-card-actions">
              <button type="button" className="green-button" onClick={() => onUse(item, useElement)}>USE IN CALCULATOR</button>
              {!builtinEnemyPresets.some((entry) => entry.id === item.id) && <button type="button" className="outline-button" aria-label={`Delete ${item.name}`} title="Delete" onClick={() => setCustom((list) => list.filter((entry) => entry.id !== item.id))}>×</button>}
            </div>
          </article>
        ))}
        {all.length > shown && <button type="button" className="outline-button" onClick={() => setShown((value) => value + 40)}>SHOW MORE ({all.length - shown} MORE)</button>}
      </div>
    </section>
  );
}

type GoogleTokenClient = { requestAccessToken: (options?: { prompt?: string }) => void };
type GoogleIdentityApi = { accounts: { oauth2: { initTokenClient: (options: { client_id: string; scope: string; callback: (response: { access_token?: string; expires_in?: number; error?: string }) => void; error_callback?: (error: { type?: string }) => void }) => GoogleTokenClient } } };
declare global { interface Window { google?: GoogleIdentityApi } }

const appFontOptions = ["Quicksand", "Nunito", "Poppins", "Inter", "DM Sans", "Space Grotesk", "Montserrat", "Outfit", "Rubik", "Lato", "Roboto", "Fira Sans", "Josefin Sans", "Exo 2", "Orbitron"];
const appFontStyleOptions = [{ id: "regular", label: "Regular", weight: 500, italic: false }, { id: "bold", label: "Bold", weight: 700, italic: false }, { id: "italic", label: "Italic", weight: 500, italic: true }, { id: "bold-italic", label: "Bold Italic", weight: 700, italic: true }] as const;
type AppFontStyle = typeof appFontStyleOptions[number]["id"];
type GradientStyle = "linear" | "circle";
type GradientControlSettings = { enabled: boolean; colors: string[]; style: GradientStyle; angle: number; radius: number; x: number; y: number };
const gradientControl = (color: string): GradientControlSettings => ({ enabled: false, colors: [color, color], style: "linear", angle: 135, radius: 75, x: 50, y: 50 });
type AppearanceSettings = { accent: string; panel: string; panelGradient: GradientControlSettings; control: string; border: string; fontScale: number; sidebarFontScale: number; labelAccent: string; labelAccentGradient: GradientControlSettings; sidebarActiveBackground: string; sidebarActiveBackgroundGradient: GradientControlSettings; sidebarActiveText: string; sidebarActiveTextGradient: GradientControlSettings; sidebarIcon: string; sidebarActiveBorder: string; background: string; gradientEnd: string; gradient: boolean; gradientColors: string[]; gradientStyle: GradientStyle; gradientAngle: number; gradientRadius: number; gradientX: number; gradientY: number; sidebar: string; sidebarGradient: boolean; sidebarGradientEnd: string; sidebarGradientColors: string[]; sidebarGradientStyle: GradientStyle; sidebarGradientAngle: number; sidebarGradientRadius: number; sidebarGradientX: number; sidebarGradientY: number; text: string; textOutline: boolean; textOutlineColor: string; textOutlineWidth: number; fontDataUrl: string; fontFormat: string; fontName: string; mutedText: string; sidebarText: string; card: string; outlineButtonText: string; dangerButton: string; primaryButtonText: string; slotCenter: string; slotEdge: string; fontFamily: string; fontStyle: AppFontStyle };
const defaultAppearance: AppearanceSettings = { accent: "#39ed70", panel: "#0d140f", panelGradient: gradientControl("#0d140f"), control: "#101a13", border: "#1e3825", fontScale: 1, sidebarFontScale: 1.4, labelAccent: "#6c9275", labelAccentGradient: gradientControl("#6c9275"), sidebarActiveBackground: "#14231a", sidebarActiveBackgroundGradient: gradientControl("#14231a"), sidebarActiveText: "#39ed70", sidebarActiveTextGradient: gradientControl("#39ed70"), sidebarIcon: "#39ed70", sidebarActiveBorder: "#216a38", background: "#080b09", gradientEnd: "#14251a", gradient: false, gradientColors: ["#080b09", "#14251a"], gradientStyle: "linear", gradientAngle: 135, gradientRadius: 75, gradientX: 50, gradientY: 50, sidebar: "#0c110d", sidebarGradient: false, sidebarGradientEnd: "#111b14", sidebarGradientColors: ["#0c110d", "#111b14"], sidebarGradientStyle: "linear", sidebarGradientAngle: 135, sidebarGradientRadius: 75, sidebarGradientX: 50, sidebarGradientY: 50, text: "#e8eee9", textOutline: false, textOutlineColor: "#000000", textOutlineWidth: 1, fontDataUrl: "", fontFormat: "", fontName: "", mutedText: "#91a997", sidebarText: "#9eafa1", card: "#101811", outlineButtonText: "#b9cbbd", dangerButton: "#8f202b", primaryButtonText: "#061009", slotCenter: "#1b3824", slotEdge: "#101811", fontFamily: "Quicksand", fontStyle: "bold" };
// One-click gradient themes: a bright accent pair on a black base. They only change colors, so fonts, text sizes and outlines stay as the person set them.
const hexToRgb = (hex: string) => [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
const mixHex = (from: string, to: string, amount: number) => { const a = hexToRgb(from); const b = hexToRgb(to); return "#" + a.map((value, index) => Math.round(value + (b[index] - value) * amount).toString(16).padStart(2, "0")).join(""); };
const presetGradient = (colors: string[], angle = 135): GradientControlSettings => ({ enabled: true, colors, style: "linear", angle, radius: 75, x: 50, y: 50 });
const colorPresets = [
  { id: "yellow", label: "Yellow on Black", a: "#ffd60a", b: "#ff9500" },
  { id: "red", label: "Red on Black", a: "#ff4d4d", b: "#ff8a3d" },
  { id: "blue", label: "Blue on Black", a: "#3ba0ff", b: "#5ce1ff" },
  { id: "green", label: "Green on Black", a: "#39ed70", b: "#b6ff3d" },
  { id: "purple", label: "Purple on Black", a: "#b57bff", b: "#ff6ad5" },
  { id: "orange", label: "Orange on Black", a: "#ff8a1f", b: "#ffd23d" },
  { id: "pink", label: "Pink on Black", a: "#ff4fa3", b: "#ffa3d7" },
  { id: "cyan", label: "Cyan on Black", a: "#22e6d6", b: "#4d8dff" },
  { id: "white", label: "White on Black", a: "#f2f2f2", b: "#8f8f8f" },
];
const applyColorPreset = (previous: AppearanceSettings, preset: { a: string; b: string }): AppearanceSettings => {
  const { a, b } = preset;
  const black = "#000000";
  const bgEnd = mixHex(black, a, 0.2);
  const sideEnd = mixHex(black, b, 0.16);
  const panel = mixHex("#050505", a, 0.07);
  return {
    ...previous,
    accent: a,
    text: mixHex("#ffffff", a, 0.08),
    background: black, gradient: true, gradientColors: [black, bgEnd], gradientEnd: bgEnd, gradientStyle: "linear", gradientAngle: 135, gradientRadius: 75, gradientX: 50, gradientY: 50,
    sidebar: black, sidebarGradient: true, sidebarGradientColors: [black, sideEnd], sidebarGradientEnd: sideEnd, sidebarGradientStyle: "linear", sidebarGradientAngle: 160, sidebarGradientRadius: 75, sidebarGradientX: 50, sidebarGradientY: 50,
    panel, panelGradient: presetGradient([mixHex("#050505", a, 0.04), mixHex("#050505", b, 0.16)]),
    control: mixHex("#050505", a, 0.1), card: mixHex("#050505", a, 0.08), border: mixHex("#050505", a, 0.38),
    mutedText: mixHex("#a8a8a8", a, 0.25), sidebarText: mixHex("#b4b4b4", a, 0.3), outlineButtonText: mixHex("#ffffff", a, 0.35), primaryButtonText: "#050505",
    labelAccent: a, labelAccentGradient: presetGradient([a, b], 90),
    // Sidebar: accent-colored icons, muted labels, and a dark neutral pill for the active page with a bright accent-tinted outline and near-white text.
    sidebarIcon: a,
    sidebarActiveBackground: mixHex(mixHex(black, "#ffffff", 0.12), a, 0.08), sidebarActiveBackgroundGradient: presetGradient([mixHex(mixHex(black, "#ffffff", 0.2), a, 0.1), mixHex(mixHex(black, "#ffffff", 0.07), b, 0.1)], 180),
    sidebarActiveBorder: mixHex("#ffffff", a, 0.55),
    sidebarActiveText: "#ffffff", sidebarActiveTextGradient: presetGradient(["#ffffff", mixHex("#ffffff", b, 0.45)], 90),
    slotCenter: mixHex(black, a, 0.18), slotEdge: mixHex("#050505", a, 0.05),
  };
};
type ComparisonImageAppearance = Pick<AppearanceSettings, "accent" | "background" | "gradient" | "gradientColors" | "gradientStyle" | "gradientAngle" | "gradientRadius" | "gradientX" | "gradientY" | "panel" | "panelGradient" | "text" | "textOutline" | "textOutlineColor" | "textOutlineWidth"> & { panelBorder: string; portraitBorderColor: string; portraitBorderWidth: number; singleAgentPortraitPosition: "right" | "build" | "panel"; rightPanelImage: string; rightPanelImageWidth: number; rightPanelImageHeight: number; panelImageX: number; panelImageY: number; panelImageZoom: number; rightPanelArtistCredit: string; panelPortraitX: number; panelPortraitY: number; panelPortraitSize: number };
type ComparisonLayerKey = "header" | "builds" | "sideArt" | "footer";
type ComparisonLayerLayout = Record<ComparisonLayerKey, { x: number; y: number; scale: number }>;
const defaultComparisonLayerLayout: ComparisonLayerLayout = { header: { x: 0, y: 0, scale: 1 }, builds: { x: 0, y: 0, scale: 1 }, sideArt: { x: 0, y: 0, scale: 1 }, footer: { x: 0, y: 0, scale: 1 } };
const comparisonLayerNames: Array<[ComparisonLayerKey, string]> = [["header", "Title & header"], ["builds", "Build cards & stats"], ["sideArt", "Side image panel"], ["footer", "Footer"]];
const imageAppearanceFromSite = (appearance: AppearanceSettings): ComparisonImageAppearance => ({ accent: appearance.accent, background: appearance.background, gradient: appearance.gradient, gradientColors: [...appearance.gradientColors], gradientStyle: appearance.gradientStyle, gradientAngle: appearance.gradientAngle, gradientRadius: appearance.gradientRadius, gradientX: appearance.gradientX, gradientY: appearance.gradientY, panel: appearance.panel, panelGradient: { ...appearance.panelGradient, colors: [...appearance.panelGradient.colors] }, panelBorder: appearance.border, portraitBorderColor: appearance.accent, portraitBorderWidth: 2, singleAgentPortraitPosition: "right", rightPanelImage: "", rightPanelImageWidth: 0, rightPanelImageHeight: 0, panelImageX: 50, panelImageY: 50, panelImageZoom: 100, rightPanelArtistCredit: "", panelPortraitX: 50, panelPortraitY: 8, panelPortraitSize: 52, text: appearance.text, textOutline: appearance.textOutline, textOutlineColor: appearance.textOutlineColor, textOutlineWidth: appearance.textOutlineWidth });

function readComparisonPanelImage(file: File, onRead: (dataUrl: string, width: number, height: number) => void) {
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result !== "string") return;
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");
      if (!context) return;
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      onRead(canvas.toDataURL("image/webp", 0.84), canvas.width, canvas.height);
    };
    image.src = reader.result;
  };
  reader.readAsDataURL(file);
}
const TEMPLATE_IMAGE_COLORS = ["#39e56e", "#000000", "#171d19", "#0e120f", "#19231c", "#25352a"];
const keepColor = (color: string) => TEMPLATE_IMAGE_COLORS.includes(color.toLowerCase()) ? `__KEEP_${color.slice(1).toLowerCase()}__` : color;
const appearanceGradient = (colors: string[], style: GradientStyle, angle = 135, radius = 75, x = 50, y = 50) => {
  const stops = colors.length > 1 ? colors : [colors[0] ?? "#080b09", "#14251a"];
  const colorList = stops.join(", ");
  if (style === "circle") return `radial-gradient(circle ${radius}vmin at ${x}% ${y}%, ${colorList})`;
  return `linear-gradient(${angle}deg, ${colorList})`;
};
const gradientStyles: Array<{ id: GradientStyle; label: string }> = [{ id: "linear", label: "Line" }, { id: "circle", label: "Circle" }];
const parseGradientStyle = (value: unknown): GradientStyle => value === "circle" || value === "radial" || value === "radial-light" ? "circle" : "linear";
const parseGradientAngle = (value: unknown, legacyStyle: unknown, fallback = 135) => typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(360, value)) : legacyStyle === "horizontal" ? 90 : legacyStyle === "vertical" ? 180 : fallback;
const parseGradientControl = (value: unknown, color: string): GradientControlSettings => {
  const saved = value && typeof value === "object" ? value as Partial<GradientControlSettings> : {};
  const colors = Array.isArray(saved.colors) ? saved.colors.filter((item): item is string => typeof item === "string" && /^#[0-9a-f]{6}$/i.test(item)).slice(0, 4) : [];
  return { enabled: Boolean(saved.enabled), colors: colors.length > 1 ? colors : [color, color], style: parseGradientStyle(saved.style), angle: parseGradientAngle(saved.angle, saved.style), radius: typeof saved.radius === "number" ? Math.max(10, Math.min(200, saved.radius)) : 75, x: typeof saved.x === "number" ? Math.max(0, Math.min(100, saved.x)) : 50, y: typeof saved.y === "number" ? Math.max(0, Math.min(100, saved.y)) : 50 };
};
let quicksandSvgFontPromise: Promise<string> | null = null;
function loadQuicksandSvgFont(): Promise<string> {
  if (!quicksandSvgFontPromise) quicksandSvgFontPromise = (async () => {
    try {
      const cssResponse = await fetch("https://fonts.googleapis.com/css2?family=Quicksand:wght@600&display=swap");
      if (!cssResponse.ok) return "";
      const css = await cssResponse.text();
      const faces = [...css.matchAll(/@font-face\s*\{([^}]+)\}/g)].map((match) => match[1]);
      const latinFace = faces.find((face) => /unicode-range:\s*[^;]*U\+0000-00FF/i.test(face)) ?? faces[faces.length - 1];
      const fontUrl = latinFace && /src:\s*url\(([^)]+)\)\s*format\(['"]?woff2['"]?\)/i.exec(latinFace)?.[1].replace(/^['"]|['"]$/g, "");
      if (!fontUrl) return "";
      const fontResponse = await fetch(fontUrl);
      if (!fontResponse.ok) return "";
      const fontBuffer = await fontResponse.arrayBuffer();
      const reader = new FileReader();
      const dataUrl = await new Promise<string>((resolve, reject) => { reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Font read failed")); reader.onerror = () => reject(reader.error); reader.readAsDataURL(new Blob([fontBuffer], { type: "font/woff2" })); });
      return `@font-face{font-family:'ZZZComparisonQuicksand';font-style:normal;font-weight:600;src:url('${dataUrl}') format('woff2');}`;
    } catch { return ""; }
  })();
  return quicksandSvgFontPromise;
}

function hexToHsv(hex: string) {
  const normalized = /^#[0-9a-f]{6}$/i.test(hex) ? hex.slice(1) : "ffffff";
  const r = parseInt(normalized.slice(0, 2), 16) / 255, g = parseInt(normalized.slice(2, 4), 16) / 255, b = parseInt(normalized.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min;
  let h = 0;
  if (delta) h = max === r ? 60 * (((g - b) / delta) % 6) : max === g ? 60 * ((b - r) / delta + 2) : 60 * ((r - g) / delta + 4);
  return { h: (h + 360) % 360, s: max ? delta / max : 0, v: max };
}
function hsvToHex(h: number, s: number, v: number) {
  const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return `#${[r, g, b].map((n) => Math.round((n + m) * 255).toString(16).padStart(2, "0")).join("")}`;
}

type SelectChangeEvent = { target: { value: string; id: string }; currentTarget: { value: string; id: string } };
type SelectOptionItem = { value: string; label: string; disabled?: boolean; icon?: string; iconFallback?: string };

function SearchableSelect({ value, onChange, options, hiddenOptions = [], placeholder = "Search…", ariaLabel, id, disabled, className, style, title }: { value: string; onChange: (value: string) => void; options: SelectOptionItem[]; hiddenOptions?: SelectOptionItem[]; placeholder?: string; ariaLabel?: string; id?: string; disabled?: boolean; className?: string; style?: CSSProperties; title?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);
  const [box, setBox] = useState<{ left: number; width: number; top?: number; bottom?: number; maxHeight: number } | null>(null);
  const selected = options.find((option) => option.value === value) ?? hiddenOptions.find((option) => option.value === value);
  const needle = query.trim().toLowerCase();
  const filtered = options.filter((option) => !needle || option.label.toLowerCase().includes(needle));
  const closeList = () => { setOpen(false); setQuery(""); };
  const measure = () => {
    const el = rootRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom - 10;
    const above = rect.top - 10;
    const up = below < 180 && above > below;
    setBox({ left: rect.left, width: Math.max(rect.width, 160), maxHeight: Math.max(120, Math.min(280, up ? above : below)), ...(up ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }) });
  };
  useEffect(() => {
    if (!open) return;
    measure();
    const handleOutside = (event: PointerEvent) => { const target = event.target as Node; if (!rootRef.current?.contains(target) && !listRef.current?.contains(target)) closeList(); };
    document.addEventListener("pointerdown", handleOutside);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => { document.removeEventListener("pointerdown", handleOutside); window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure, true); };
  }, [open]);
  useEffect(() => { if (open) setHighlight(query ? 0 : Math.max(0, filtered.findIndex((option) => option.value === value))); }, [query, open]);
  useEffect(() => { if (!open) return; (listRef.current?.children[highlight] as HTMLElement | undefined)?.scrollIntoView({ block: "nearest" }); }, [highlight, open, box]);
  useEffect(() => { if (disabled && open) closeList(); }, [disabled]);
  const choose = (option?: SelectOptionItem) => { if (!option || option.disabled) return; if (option.value !== value) onChange(option.value); closeList(); };
  const portalTarget = open && typeof document !== "undefined" ? (rootRef.current?.closest(".app-shell") as HTMLElement | null) ?? document.body : null;
  return (
    <div className={`searchable-select ${disabled ? "is-disabled" : ""} ${className ?? ""}`} style={style} ref={rootRef}>
      <input
        id={id}
        type="text"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        spellCheck={false}
        title={title}
        disabled={disabled}
        value={open ? query : selected?.label ?? ""}
        placeholder={open ? (selected?.label || placeholder) : placeholder}
        onFocus={() => { if (!disabled) setOpen(true); }}
        onClick={() => { if (!disabled) setOpen(true); }}
        onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") { event.preventDefault(); if (!open) setOpen(true); else setHighlight((index) => Math.min(index + 1, Math.max(filtered.length - 1, 0))); }
          else if (event.key === "ArrowUp") { event.preventDefault(); setHighlight((index) => Math.max(index - 1, 0)); }
          else if (event.key === "Enter") { if (open && filtered[highlight]) { event.preventDefault(); choose(filtered[highlight]); } }
          else if (event.key === "Escape" || event.key === "Tab") closeList();
        }}
      />
      <span className="searchable-select-caret" aria-hidden="true"><svg className={`select-chevron${open ? " is-open" : ""}`} viewBox="0 0 10 6" width="10" height="6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M1 1l4 4 4-4" /></svg></span>
      {open && box && portalTarget && createPortal(
        <div className="searchable-select-list" id={listId} role="listbox" ref={listRef} style={{ left: box.left, width: box.width, top: box.top, bottom: box.bottom, maxHeight: box.maxHeight }}>
          {filtered.length === 0 ? <div className="searchable-select-empty">No matches</div> : filtered.map((option, index) => (
            <div key={`${index}-${option.value}`} role="option" aria-selected={option.value === value} aria-disabled={option.disabled || undefined} className={`searchable-select-option ${index === highlight ? "is-highlighted" : ""} ${option.value === value ? "is-selected" : ""} ${option.disabled ? "is-disabled" : ""}`} onMouseEnter={() => setHighlight(index)} onMouseDown={(event) => event.preventDefault()} onClick={(event) => { event.preventDefault(); event.stopPropagation(); choose(option); }}>{option.icon && <img className="select-option-icon" src={option.icon} alt="" referrerPolicy="no-referrer" onError={iconFallbackHandler(option.iconFallback)} />}{option.label}</div>
          ))}
        </div>,
        portalTarget
      )}
    </div>
  );
}

const selectNodeText = (node: ReactNode): string => Array.isArray(node) ? node.map(selectNodeText).join("") : typeof node === "string" || typeof node === "number" ? String(node) : isValidElement(node) ? selectNodeText((node.props as { children?: ReactNode }).children) : "";
function collectSelectOptions(children: ReactNode, visible: SelectOptionItem[] = [], hidden: SelectOptionItem[] = []) {
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const props = child.props as { value?: string | number; children?: ReactNode; disabled?: boolean; hidden?: boolean };
    if (child.type === Fragment || child.type === "optgroup") { collectSelectOptions(props.children, visible, hidden); return; }
    if (child.type !== "option") return;
    const label = selectNodeText(props.children);
    const item: SelectOptionItem = { value: props.value === undefined ? label : String(props.value), label, disabled: props.disabled };
    (props.hidden ? hidden : visible).push(item);
  });
  return { visible, hidden };
}

/** Drop-in replacement for a native select: same props and option children, but searchable and opens on click/focus. */
function Select({ value, defaultValue, onChange, children, ...rest }: { value?: string | number | null; defaultValue?: string; onChange?: (event: SelectChangeEvent) => void; children?: ReactNode; size?: number; id?: string; disabled?: boolean; className?: string; style?: CSSProperties; title?: string; "aria-label"?: string }) {
  const [internal, setInternal] = useState(defaultValue ?? "");
  const current = defaultValue === undefined ? String(value ?? "") : internal;
  const { visible, hidden } = collectSelectOptions(children);
  return <SearchableSelect
    value={current}
    options={visible}
    hiddenOptions={hidden}
    ariaLabel={rest["aria-label"]}
    id={rest.id}
    disabled={rest.disabled}
    className={rest.className}
    style={rest.style}
    title={rest.title}
    placeholder={visible.find((option) => option.value === "")?.label ?? "Search…"}
    onChange={(next) => { if (defaultValue !== undefined) setInternal(next); onChange?.({ target: { value: next, id: rest.id ?? "" }, currentTarget: { value: next, id: rest.id ?? "" } }); }}
  />;
}

function SearchableMultiSelect({ items, ariaLabel, emptyLabel = "None active", placeholder = "Search…" }: { items: Array<{ id: string; label: string; checked: boolean; onToggle: (checked: boolean) => void }>; ariaLabel: string; emptyLabel?: string; placeholder?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);
  const [box, setBox] = useState<{ left: number; width: number; top?: number; bottom?: number; maxHeight: number } | null>(null);
  const needle = query.trim().toLowerCase();
  const filtered = items.filter((item) => !needle || item.label.toLowerCase().includes(needle));
  const summary = items.filter((item) => item.checked).map((item) => item.label).join(", ") || emptyLabel;
  const closeList = () => { setOpen(false); setQuery(""); };
  const measure = () => {
    const el = rootRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom - 10;
    const above = rect.top - 10;
    const up = below < 150 && above > below;
    setBox({ left: rect.left, width: Math.max(rect.width, 190), maxHeight: Math.max(100, Math.min(260, up ? above : below)), ...(up ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }) });
  };
  useEffect(() => {
    if (!open) return;
    measure();
    const handleOutside = (event: PointerEvent) => { const target = event.target as Node; if (!rootRef.current?.contains(target) && !listRef.current?.contains(target)) closeList(); };
    document.addEventListener("pointerdown", handleOutside);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => { document.removeEventListener("pointerdown", handleOutside); window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure, true); };
  }, [open]);
  useEffect(() => { setHighlight(0); }, [query, open]);
  const portalTarget = open && typeof document !== "undefined" ? (rootRef.current?.closest(".app-shell") as HTMLElement | null) ?? document.body : null;
  return (
    <div className="searchable-select" ref={rootRef}>
      <input
        type="text"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        spellCheck={false}
        value={open ? query : summary}
        placeholder={open ? placeholder : emptyLabel}
        title={summary}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") { event.preventDefault(); if (!open) setOpen(true); else setHighlight((index) => Math.min(index + 1, Math.max(filtered.length - 1, 0))); }
          else if (event.key === "ArrowUp") { event.preventDefault(); setHighlight((index) => Math.max(index - 1, 0)); }
          else if (event.key === "Enter") { if (open && filtered[highlight]) { event.preventDefault(); filtered[highlight].onToggle(!filtered[highlight].checked); } }
          else if (event.key === "Escape" || event.key === "Tab") closeList();
        }}
      />
      <span className="searchable-select-caret" aria-hidden="true"><svg className={`select-chevron${open ? " is-open" : ""}`} viewBox="0 0 10 6" width="10" height="6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M1 1l4 4 4-4" /></svg></span>
      {open && box && portalTarget && createPortal(
        <div className="searchable-select-list" id={listId} role="listbox" aria-multiselectable="true" ref={listRef} style={{ left: box.left, width: box.width, top: box.top, bottom: box.bottom, maxHeight: box.maxHeight }}>
          {filtered.length === 0 ? <div className="searchable-select-empty">No matches</div> : filtered.map((item, index) => (
            <div key={item.id} role="option" aria-selected={item.checked} className={`searchable-select-option is-check ${index === highlight ? "is-highlighted" : ""} ${item.checked ? "is-selected" : ""}`} onMouseEnter={() => setHighlight(index)} onMouseDown={(event) => event.preventDefault()} onClick={(event) => { event.preventDefault(); event.stopPropagation(); item.onToggle(!item.checked); }}><input type="checkbox" checked={item.checked} readOnly tabIndex={-1} /><span>{item.label}</span></div>
          ))}
        </div>,
        portalTarget
      )}
    </div>
  );
}

function DraggableColorPicker({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  const pickerId = useId();
  const pickerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [hsv, setHsv] = useState(() => hexToHsv(value));
  const [hexDraft, setHexDraft] = useState(value.toUpperCase());
  const [dragMode, setDragMode] = useState<"sv" | "hue" | null>(null);
  useEffect(() => { const closeOtherPickers = (event: Event) => { if ((event as CustomEvent<string>).detail !== pickerId) setOpen(false); }; window.addEventListener("zzz-color-picker-open", closeOtherPickers); return () => window.removeEventListener("zzz-color-picker-open", closeOtherPickers); }, [pickerId]);
  useEffect(() => { const handleOutside = (event: PointerEvent) => { if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) setOpen(false); }; document.addEventListener("pointerdown", handleOutside); return () => document.removeEventListener("pointerdown", handleOutside); }, []);
  useEffect(() => { const next = hexToHsv(value); setHsv(next); setHexDraft(value.toUpperCase()); }, [value]);
  const apply = (next: { h: number; s: number; v: number }) => { setHsv(next); const hex = hsvToHex(next.h, next.s, next.v); setHexDraft(hex.toUpperCase()); onChange(hex); };
  const updateSV = (event: React.PointerEvent<HTMLDivElement>) => { const rect = event.currentTarget.getBoundingClientRect(); apply({ ...hsv, s: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)), v: 1 - Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)) }); };
  const updateHue = (event: React.PointerEvent<HTMLDivElement>) => { const rect = event.currentTarget.getBoundingClientRect(); apply({ ...hsv, h: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)) * 360 }); };
  return <div className="draggable-color-picker" ref={pickerRef}>
    <button type="button" className="color-picker-trigger" aria-label={`Choose ${label} color`} aria-expanded={open} onClick={() => setOpen((v) => { if (!v) window.dispatchEvent(new CustomEvent("zzz-color-picker-open", { detail: pickerId })); return !v; })}><span style={{ backgroundColor: value }} /></button>
    {open && <div className="color-picker-popover" role="dialog" aria-label={`${label} color picker`}>
      <div className="color-picker-sv" style={{ backgroundColor: `hsl(${hsv.h} 100% 50%)` }} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDragMode("sv"); updateSV(e); }} onPointerMove={(e) => { if (dragMode === "sv") updateSV(e); }} onPointerUp={() => setDragMode(null)} onPointerCancel={() => setDragMode(null)}><span className="color-picker-crosshair-v" style={{ left: `${hsv.s * 100}%` }} /><span className="color-picker-crosshair-h" style={{ top: `${(1 - hsv.v) * 100}%` }} /><span className="color-picker-knob" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }} /></div>
      <div className="color-picker-hue" role="slider" aria-label={`${label} hue`} aria-valuemin={0} aria-valuemax={360} aria-valuenow={Math.round(hsv.h)} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDragMode("hue"); updateHue(e); }} onPointerMove={(e) => { if (dragMode === "hue") updateHue(e); }} onPointerUp={() => setDragMode(null)} onPointerCancel={() => setDragMode(null)}><span style={{ left: `${hsv.h / 360 * 100}%` }} /></div>
      <div className="color-picker-hex-row"><span style={{ backgroundColor: value }} /><input aria-label={`${label} hex color`} value={hexDraft} onChange={(e) => { const next = e.target.value; setHexDraft(next); if (/^#[0-9a-f]{6}$/i.test(next)) { const parsed = hexToHsv(next); setHsv(parsed); onChange(next.toLowerCase()); } }} onBlur={() => setHexDraft(value.toUpperCase())} maxLength={7} /><button type="button" onClick={() => setOpen(false)}>Done</button></div>
    </div>}
  </div>;
}

function GradientNumberInput({ value, min, max, label, onCommit }: { value: number; min: number; max: number; label: string; onCommit: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return <input aria-label={label} type="number" min={min} max={max} value={draft ?? String(value)} onFocus={(event) => event.currentTarget.select()} onChange={(event) => { const text = event.target.value; setDraft(text); const num = Number(text); if (text !== "" && Number.isFinite(num)) onCommit(Math.max(min, Math.min(max, num))); }} onBlur={() => setDraft(null)} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} />;
}
function AppearanceColorPicker({ label, solidColor, gradientColors, gradient, gradientStyle, gradientAngle, gradientRadius, gradientX, gradientY, onSolidChange, onGradientChange, onGradientColorsChange, onGradientStyleChange, onGradientAngleChange, onGradientRadiusChange, onGradientPositionChange }: {
  label: string; solidColor: string; gradientColors: string[]; gradient: boolean; gradientStyle: GradientStyle; gradientAngle: number; gradientRadius: number; gradientX: number; gradientY: number;
  onSolidChange: (value: string) => void; onGradientChange: (value: boolean) => void;
  onGradientColorsChange: (value: string[]) => void; onGradientStyleChange: (value: GradientStyle) => void; onGradientAngleChange: (value: number) => void; onGradientRadiusChange: (value: number) => void; onGradientPositionChange: (axis: "x" | "y", value: number) => void;
}) {
  const pickerAnchorRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"solid" | "gradient">(gradient ? "gradient" : "solid");
  const [draggedStopIndex, setDraggedStopIndex] = useState<number | null>(null);
  const [dragOverStopIndex, setDragOverStopIndex] = useState<number | null>(null);
  useEffect(() => { const handleOutside = (event: PointerEvent) => { if (pickerAnchorRef.current && !pickerAnchorRef.current.contains(event.target as Node)) setOpen(false); }; document.addEventListener("pointerdown", handleOutside); return () => document.removeEventListener("pointerdown", handleOutside); }, []);
  const safeColors = gradientColors.length > 1 ? gradientColors : [solidColor, "#14251a"];
  const updateColor = (index: number, value: string) => onGradientColorsChange(safeColors.map((color, colorIndex) => colorIndex === index ? value : color));
  return <div className="appearance-color-control"><span>{label}</span><div className="background-picker-anchor" ref={pickerAnchorRef}>
    <button type="button" className="background-picker-trigger" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((previous) => !previous)}><span className="background-picker-swatch" style={{ background: gradient ? appearanceGradient(safeColors, gradientStyle, gradientAngle, gradientRadius, gradientX, gradientY) : solidColor }} />{gradient ? "Gradient" : "Solid color"}<strong>EDIT</strong></button>
    {open && <section className="background-picker-popup" role="dialog" aria-label={`${label.toLowerCase()} color settings`}>
      <div className="background-picker-popup-heading"><strong>{label === "BACKGROUND" ? "Background" : "Sidebar"}</strong><button type="button" aria-label="Close color settings" onClick={() => setOpen(false)}>×</button></div>
      <div className="background-picker-tabs"><button type="button" className={mode === "solid" ? "selected" : ""} onClick={() => { setMode("solid"); onGradientChange(false); }}>Solid color</button><button type="button" className={mode === "gradient" ? "selected" : ""} onClick={() => { setMode("gradient"); onGradientChange(true); }}>Gradient</button></div>
      {mode === "solid" ? <div className="background-popup-solid"><DraggableColorPicker value={solidColor} onChange={onSolidChange} label={label} /><span>Solid color</span><code>{solidColor.toUpperCase()}</code></div> : <>
        <strong className="background-popup-section-title">Gradient colors</strong>
        <div className="background-gradient-stops">{safeColors.map((color, index) => <div className={`background-gradient-stop ${draggedStopIndex === index ? "dragging" : ""} ${dragOverStopIndex === index ? "drop-target" : ""}`} key={index} onDragEnter={() => setDragOverStopIndex(index)} onDragOver={(event) => { event.preventDefault(); setDragOverStopIndex(index); }} onDrop={(event) => { event.preventDefault(); const sourceIndex = Number(event.dataTransfer.getData("text/plain")); if (Number.isInteger(sourceIndex) && sourceIndex !== index) { const colors = [...safeColors]; const [movedColor] = colors.splice(sourceIndex, 1); colors.splice(index, 0, movedColor); onGradientColorsChange(colors); } setDraggedStopIndex(null); setDragOverStopIndex(null); }}><button type="button" className="background-stop-drag" draggable aria-label={`Drag gradient color ${index + 1} to reorder`} title="Drag to reorder" onDragStart={(event) => { setDraggedStopIndex(index); setDragOverStopIndex(null); event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", String(index)); }} onDragEnd={() => { setDraggedStopIndex(null); setDragOverStopIndex(null); }}>⠿</button><DraggableColorPicker value={color} onChange={(value) => updateColor(index, value)} label={`gradient color ${index + 1}`} />{safeColors.length > 2 && <button type="button" className="background-stop-remove" aria-label={`Remove gradient color ${index + 1}`} onClick={() => onGradientColorsChange(safeColors.filter((_, colorIndex) => colorIndex !== index))}>×</button>}</div>)}{safeColors.length < 4 && <button type="button" className="background-gradient-add" aria-label="Add gradient color" onClick={() => onGradientColorsChange([...safeColors, safeColors[safeColors.length - 1] ?? "#ffffff"])}>+</button>}</div>
        <strong className="background-popup-section-title">Style</strong>
        <div className="background-gradient-styles">{gradientStyles.map((style) => <button type="button" key={style.id} title={style.label} aria-label={style.label} aria-pressed={gradientStyle === style.id} className={gradientStyle === style.id ? "selected" : ""} onClick={() => { onGradientStyleChange(style.id); onGradientChange(true); }}><span style={{ background: appearanceGradient(safeColors, style.id, gradientAngle, gradientRadius, gradientX, gradientY) }} />{style.label}</button>)}</div>
        {gradientStyle === "linear" && <label className="gradient-angle-control"><span>Angle</span><input type="range" min="0" max="360" value={gradientAngle} onChange={(event) => onGradientAngleChange(Number(event.target.value))} /><span className="gradient-manual-value"><GradientNumberInput label={`${label} gradient angle`} min={0} max={360} value={gradientAngle} onCommit={onGradientAngleChange} />°</span></label>}
        {gradientStyle === "circle" && <><label className="gradient-angle-control"><span>Circle size</span><input type="range" min="10" max="200" value={gradientRadius} onChange={(event) => onGradientRadiusChange(Number(event.target.value))} /><span className="gradient-manual-value"><GradientNumberInput label={`${label} gradient circle size`} min={10} max={200} value={gradientRadius} onCommit={onGradientRadiusChange} />%</span></label>{(["x", "y"] as const).map((axis) => { const position = axis === "x" ? gradientX : gradientY; return <label className="gradient-angle-control" key={axis}><span>{axis === "x" ? "Circle position X" : "Circle position Y"}</span><input type="range" min="0" max="100" value={position} onChange={(event) => onGradientPositionChange(axis, Number(event.target.value))} /><span className="gradient-manual-value"><GradientNumberInput label={`${label} gradient circle ${axis === "x" ? "horizontal" : "vertical"} position`} min={0} max={100} value={position} onCommit={(next) => onGradientPositionChange(axis, next)} />%</span></label>; })}</>}
      </>}
    </section>}
  </div></div>;
}

function ThemeColorPicker({ label, color, settings, onColorChange, onSettingsChange }: { label: string; color: string; settings: GradientControlSettings; onColorChange: (value: string) => void; onSettingsChange: (patch: Partial<GradientControlSettings>) => void }) {
  return <AppearanceColorPicker label={label} solidColor={color} gradientColors={settings.colors} gradient={settings.enabled} gradientStyle={settings.style} gradientAngle={settings.angle} gradientRadius={settings.radius} gradientX={settings.x} gradientY={settings.y} onSolidChange={(value) => { onColorChange(value); onSettingsChange({ colors: [value, ...settings.colors.slice(1)] }); }} onGradientChange={(enabled) => onSettingsChange({ enabled })} onGradientColorsChange={(colors) => onSettingsChange({ colors })} onGradientStyleChange={(style) => onSettingsChange({ style, enabled: true })} onGradientAngleChange={(angle) => onSettingsChange({ angle, enabled: true })} onGradientRadiusChange={(radius) => onSettingsChange({ radius, enabled: true })} onGradientPositionChange={(axis, value) => onSettingsChange({ [axis]: value, enabled: true })} />;
}

function EtherVeilPicker({ providers, selected, onChange, compact = false, label = "ETHER VEILS", onReset }: { providers: string[]; selected: string[]; onChange: (next: string[]) => void; compact?: boolean; label?: string; onReset?: () => void }) {
  const pickerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => { const closeOnOutside = (event: PointerEvent) => { if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) setOpen(false); }; document.addEventListener("pointerdown", closeOnOutside); return () => document.removeEventListener("pointerdown", closeOnOutside); }, []);
  const toggle = (name: string) => onChange(selected.includes(name) ? selected.filter((item) => item !== name) : [...selected, name]);
  return <div className={`ether-veil-picker${compact ? " compact" : ""}`} ref={pickerRef}>
    <span className="ether-veil-picker-label">{label}</span>
    <button type="button" className="ether-veil-picker-trigger" aria-haspopup="true" aria-expanded={open} onClick={() => setOpen((value) => !value)}><span className="ether-veil-picker-value">{selected.length ? selected.join(" + ") : "None active"}</span><span className="ether-veil-picker-caret" aria-hidden="true"><svg className={`select-chevron${open ? " is-open" : ""}`} viewBox="0 0 10 6" width="10" height="6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M1 1l4 4 4-4" /></svg></span></button>
    {open && <div className="ether-veil-picker-menu" role="group" aria-label={label}>
      {providers.map((name) => <label key={name} className="ether-veil-picker-option"><input type="checkbox" checked={selected.includes(name)} onChange={() => toggle(name)} /><span>{name}</span></label>)}
      {selected.length > 0 && <button type="button" className="ether-veil-picker-clear" onClick={() => onChange([])}>Clear all</button>}
      {onReset && <button type="button" className="ether-veil-picker-clear" onClick={() => { onReset(); setOpen(false); }}>Use global selection</button>}
    </div>}
  </div>;
}

function NumberStepper({ value, onChange, step, min, max, disabled, readOnly, ...inputProps }: InputHTMLAttributes<HTMLInputElement>) {
  const adjust = (direction: -1 | 1) => {
    if (!onChange || disabled || readOnly) return;
    const increment = step && step !== "any" ? Number(step) : 1;
    const current = Number(value);
    const next = Math.min(max === undefined ? Infinity : Number(max), Math.max(min === undefined ? -Infinity : Number(min), (Number.isFinite(current) ? current : Number(min) || 0) + direction * increment));
    onChange({ target: { value: String(Number(next.toFixed(6))) } } as ChangeEvent<HTMLInputElement>);
  };
  return <div className="number-stepper"><input {...inputProps} type="number" value={value} step={step} min={min} max={max} disabled={disabled} readOnly={readOnly} onChange={onChange} /><div className="number-stepper-buttons"><button type="button" className="disc-roll-button" aria-label="Increase value" title="Increase value" disabled={disabled || readOnly} onClick={() => adjust(1)}>↑</button><button type="button" className="disc-roll-button" aria-label="Decrease value" title="Decrease value" disabled={disabled || readOnly} onClick={() => adjust(-1)}>↓</button></div></div>;
}

function readCatalogIcon(file: File, onRead: (dataUrl: string) => void) {
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result !== "string") return;
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, 320 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");
      if (!context) return;
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      onRead(canvas.toDataURL("image/webp", 0.82));
    };
    image.src = reader.result;
  };
  reader.readAsDataURL(file);
}
type RotationStep = {
  id: number;
  ability: string;
  multiplier: string;
  hits: string;
  maimMultiplier: string;
  maimInstances: string;
  skillLevel?: string;
  manualMultiplier?: boolean; // true once the person typed a multiplier by hand, so level changes only scale it
  anomalyProc?: boolean;
  anomalyType?: string;
  anomalyCanCrit?: boolean;
  anomalyCritRate?: string;
  anomalyCritDamage?: string;
  apMultiplier?: string;
  polaritySkillLevel?: string;
  originalDisorderShare?: string;
  sourceAnomalyAp?: string;
  sourceAnomalyElement?: string;
  sunnasCatGaze?: "Attack" | "Anomaly";
  isMaimAction?: boolean;
  isEmberburst?: boolean;
  embermark?: string;
  isAftershock?: boolean;
  aftershockProvider?: string;
  fangedMetalActive?: boolean;
  cissiaVenomGain?: string;
  cissiaExtraEnergy?: string;
  kitStackGain?: string;
  kitStackSpend?: string;
  inStun?: boolean;
  inEtherVeil?: boolean;
  etherVeilProviders?: string[];
  buffIds?: string[];
  timeSeconds?: string;
  engineBuffs?: string[];
  isLuminize?: boolean;
  luminizeSkill?: string;
  luminizeMultiplier?: string;
  voidflares?: string;
  voidflareSource?: string;
  voidflareBase?: string;
  specialVoidflarePercent?: string;
  apOverride?: string; // internal: use this Anomaly Proficiency instead of the agent's own (special Voidflares use Remielle's AP)
};

type RotationBuff = {
  id: string;
  name: string;
  source: string;
  stat: string;
  value: number;
};

const anomalyProcTypes = [
  { name: "Assault", multiplier: 713 },
  { name: "Shatter", multiplier: 500 },
  { name: "Burn", multiplier: 250 },
  { name: "Shock", multiplier: 375 },
  { name: "Corruption", multiplier: 312.5 },
  { name: "Vortex", multiplier: 750 },
  { name: "Frostbite", multiplier: 700 },
  { name: "Disorder", multiplier: 525 },
  { name: "Polarized Assault", multiplier: 713 },
  { name: "Polarity Disorder", multiplier: 100 },
  { name: "Abloom", multiplier: 0 },
];
const abloomApRates: Record<string, number> = { Physical: 0.00075, Ice: 0.00108, Fire: 0.008, Electric: 0.0032, Ether: 0.00615 };
function defaultAnomalyType(element: string) {
  return ({ Physical: "Assault", Fire: "Burn", Electric: "Shock", Ether: "Corruption", Ice: "Shatter", Wind: "Vortex" } as Record<string, string>)[element] ?? "Assault";
}
function anomalyProcMultiplier(type: string) { return anomalyProcTypes.find((item) => item.name === type)?.multiplier ?? 713; }
function defaultAbloomElement() { return "Physical"; }
const critMultiplierFor = (mode: string, rate: number, damage: number) => mode === "Expected" ? 1 + Math.min(100, rate) / 100 * damage / 100 : mode === "Critical" ? 1 + damage / 100 : 1;
function configureAnomalyProcStep(step: RotationStep, type: string, element: string, agentName: string, mindscape: string): RotationStep {
  return {
    ...step,
    ability: "Anomaly Proc",
    anomalyProc: true,
    anomalyType: type,
    multiplier: type === "Polarity Disorder" ? (step.anomalyType === type ? step.multiplier : "100") : type === "Abloom" ? (step.anomalyType === type ? step.multiplier : "713") : String(anomalyProcMultiplier(type)),
    apMultiplier: type === "Polarity Disorder" ? step.apMultiplier ?? String(725 + 225 * Number(step.polaritySkillLevel ?? 12)) : step.apMultiplier,
    polaritySkillLevel: type === "Polarity Disorder" ? step.polaritySkillLevel ?? "12" : step.polaritySkillLevel,
    originalDisorderShare: type === "Polarity Disorder" ? step.originalDisorderShare ?? (agentName === "Yanagi" ? (Number(mindscape.replace("M", "")) >= 6 ? "80" : Number(mindscape.replace("M", "")) >= 2 ? "50" : "15") : "15") : step.originalDisorderShare,
    sourceAnomalyAp: type === "Abloom" ? step.sourceAnomalyAp ?? "" : step.sourceAnomalyAp,
    sourceAnomalyElement: type === "Abloom" ? step.sourceAnomalyElement ?? defaultAbloomElement() : step.sourceAnomalyElement,
    maimMultiplier: "0",
    maimInstances: "0",
  };
}
// Remielle (Lumiflux): she stores teammates' Refringed Attribute Anomalies as Voidflares (max 3) and replays each one as Luminize.
// Luminize = Voidflare base Anomaly DMG x (1 + Refringe coefficient) x (skill multiplier + core AP rate x AP + 12% at M4+) x Anomaly buff zone,
// x2 triggers at M6 for Rainbow's End / Fleeting Grace. M1 ignores 50% of enemy RES for Luminize.
// Values come from Gachabase / Prydwen kit text; the skill multipliers and core AP rate are max-level figures.
const remielleLuminizeSkills = [
  { name: "Basic Attack: Rainbow's End", base: 100, perLevel: 5, doubleAtM6: true, manual: false, clearsVoidflares: true },
  { name: "Basic Attack: Fleeting Grace", base: 200, perLevel: 10, doubleAtM6: true, manual: false, clearsVoidflares: true },
  { name: "Assist / Ultimate / other (enter multiplier)", base: 0, perLevel: 0, doubleAtM6: false, manual: true, clearsVoidflares: false },
];
const remielleMaxVoidflares = 3;
const remielleStartingVoidflares = 3; // M1: she gains 3 Voidflares on entering the field
const remielleRefringePerAp = 0.0002; // Refringe coefficient = 0.02% of Remielle's Anomaly Proficiency
const remielleCoreApRate = 0.002; // Luminize multiplier gains 0.2% of AP at max Core Skill
const voidflareExcludedAnomalyTypes = ["Disorder", "Polarity Disorder", "Abloom"];
function luminizeResRatio(resPoints: number, mindscapeLevel: number) {
  if (mindscapeLevel < 1 || resPoints <= 0 || resPoints >= 100) return 1;
  return (1 - resPoints / 200) / (1 - resPoints / 100);
}
function computeLuminizeDamage(input: { base: number; stored: number; skillPercent: number; ap: number; mindscapeLevel: number; buffMultiplier: number; resPoints: number; doubleTrigger: boolean; uses: number; specialStored?: number; specialBase?: number }) {
  const stored = Math.min(remielleMaxVoidflares, Math.max(0, Math.floor(input.stored) || 0));
  const special = Math.min(stored, Math.max(0, Math.floor(input.specialStored ?? 0) || 0));
  const strength = (stored - special) * Math.max(0, input.base) + special * Math.max(0, input.specialBase ?? 0);
  if (!stored || !(strength > 0)) return 0;
  const refringe = 1 + remielleRefringePerAp * input.ap;
  const rate = input.skillPercent / 100 + remielleCoreApRate * input.ap + (input.mindscapeLevel >= 4 ? 0.12 : 0);
  const triggers = input.mindscapeLevel >= 6 && input.doubleTrigger ? 2 : 1;
  return strength * refringe * rate * input.buffMultiplier * luminizeResRatio(input.resPoints, input.mindscapeLevel) * triggers * Math.max(0, input.uses);
}
function configureLuminizeStep(step: RotationStep): RotationStep {
  return { ...step, ability: "Luminize", anomalyProc: false, isLuminize: true, luminizeSkill: step.luminizeSkill ?? remielleLuminizeSkills[0].name, luminizeMultiplier: step.luminizeMultiplier ?? "", voidflares: step.voidflares ?? "", voidflareSource: step.voidflareSource ?? "", voidflareBase: step.voidflareBase ?? "", multiplier: "0", hits: "1", maimMultiplier: "0", maimInstances: "0" };
}
type SavedRotation = { id: string; name: string; agent: string; steps: RotationStep[]; buildId?: string; mindscape?: string; durationSeconds?: string };

type LevelTable = Record<string, number> | number[];
type AgentMove = { name: string; multiplier: number; maimMultiplier: number; multipliers?: LevelTable; maimMultipliers?: LevelTable; multipliersEstimated?: boolean };
type AgentMoveCatalogEntry = { name: string; source: string; skillLevel: number; moves: AgentMove[] };
const agentMoveCatalog = agentMovesData as unknown as Record<string, AgentMoveCatalogEntry>;
const wEnginePassiveDescriptions: Record<string, string> = (() => {
  const base = wEnginePassives as Record<string, string>;
  const byLowerName = new Map(Object.entries(base).map(([name, text]) => [name.toLowerCase(), text]));
  const resolved: Record<string, string> = { ...base };
  // The catalog and the passive text file don't always spell an engine the same way (e.g. "Fur-Nace" / "Fur-nace").
  for (const engine of wEngines) if (!(engine.name in resolved)) { const match = byLowerName.get(engine.name.toLowerCase()); if (match) resolved[engine.name] = match; }
  return resolved;
})();
// Wording that means a bonus only exists while something is happening (a trigger, a timer, a stack count).
const enginePassiveConditionPattern = /\b(?:when|whenever|while|upon|after|if|once|for every|launch(?:es|ing)?|activat(?:e|es|ing)|each stack|stacks?|stacking|lasting|lasts?|with all|using|uses|hits?|hitting|enters?|entering|triggers?|triggering|consum(?:e|es|ing)|accumulating|for \d+(?:\.\d+)?\s?s)\b/i;
const hasConditionalEnginePassive = (description: string) => enginePassiveConditionPattern.test(description);
// The sentence a match sits in. Only a "." or ";" followed by whitespace ends a sentence, so decimals like 7.2 don't split it.
function enginePassiveClause(description: string, index: number) {
  const boundary = /[.;](?=\s|$)/g;
  let start = 0;
  let end = description.length;
  for (let found = boundary.exec(description); found; found = boundary.exec(description)) {
    if (found.index < index) start = found.index + 1;
    else { end = found.index; break; }
  }
  return { clause: description.slice(start, end), before: description.slice(start, index) };
}
// Skill-type wording ("EX Special Attack and Ultimate DMG increases…") before a bonus means it only applies to those skills.
const enginePassiveSkillPattern = /\b(?:ex special attacks?|ultimates?|chain attacks?|dash attacks?|basic attacks?|dodge counters?)\b/i;
const isConditionalEnginePassive = (description: string, index: number) => {
  const { clause, before } = enginePassiveClause(description, index);
  return enginePassiveConditionPattern.test(clause) || enginePassiveSkillPattern.test(before);
};
type ParsedEnginePassiveEffect = { stat: string; value: number; conditional: boolean };
type EngineMoveBuffField = "atkPercent" | "critRate" | "critDamage" | "damageBonus" | "anomalyProficiency" | "defIgnore" | "resIgnore";
// One selectable W-Engine bonus. `key` identifies it inside a step's engineBuffs; squad bonuses are stored as `${wearer}::${key}`.
// `viaTotals` means the global "condition active" path already adds it to the team totals, so the per-action path must not add it again.
type EngineActionEffect = { key: string; stat: string; label: string; value: number; field: EngineMoveBuffField; viaTotals: boolean };
type EngineActionExtra = { key: string; label: string; stat: string; field: EngineMoveBuffField; values: number[]; stacks?: number; scope?: "self" | "squad"; always?: boolean; element?: string };
const engineBuffUnit = (field: EngineMoveBuffField) => (field === "anomalyProficiency" ? "" : "%");
// Passive bonuses the text parser can't read (they name a target state, a skill type, or the whole squad).
// Values are per refinement (W1-W5); stacking effects are modelled at max stacks. `element` limits a bonus to wearers of that element.
const wEngineActionExtras: Record<string, EngineActionExtra[]> = {
  "Angel in the Shell": [{ key: "anomaly-target-dmg", label: "DMG vs enemies with an Attribute Anomaly", stat: "DMG%", field: "damageBonus", values: [20, 23, 26, 29, 32], element: "Ether" }],
  "Boisterous Echoes": [{ key: "anomaly-target-dmg", label: "DMG vs enemies with an Attribute Anomaly", stat: "DMG%", field: "damageBonus", values: [11.5, 13.2, 15, 16.7, 18.4] }],
  "Candlelit Scheme": [{ key: "low-hp-dmg", label: "DMG vs target below 50% HP", stat: "DMG%", field: "damageBonus", values: [15, 17.3, 19.5, 21.8, 24] }],
  "Electro-Lip Gloss": [{ key: "anomaly-target-dmg", label: "DMG vs the Anomaly-afflicted target", stat: "DMG%", field: "damageBonus", values: [15, 17.5, 20, 22.5, 25] }],
  "Gilded Blossom": [{ key: "ex-special-dmg", label: "EX Special Attack DMG", stat: "DMG%", field: "damageBonus", values: [15, 17.2, 19.5, 21.8, 24] }],
  "Heartstring Nocturne": [{ key: "fire-res-ignore", label: "Ignore Fire RES on Chain/Ultimate (2 stacks)", stat: "Target RES Ignore%", field: "resIgnore", values: [12.5, 14.5, 16.5, 18.5, 20], stacks: 2, element: "Fire" }],
  "Incarcerating Grip": [{ key: "wind-res-ignore", label: "Ignore Wind RES after a Basic Attack hit", stat: "Target RES Ignore%", field: "resIgnore", values: [15, 17.3, 19.5, 21.8, 24], element: "Wind" }],
  "Knight's Extolment": [{ key: "ice-res-ignore", label: "Bonechill: ignore Ice RES (2 stacks)", stat: "Target RES Ignore%", field: "resIgnore", values: [20, 23, 26, 29, 32], element: "Ice" }],
  "Severed Innocence": [{ key: "stack-crit-dmg", label: "Buff stacks CRIT DMG (3 stacks)", stat: "Crit DMG", field: "critDamage", values: [10, 11.5, 13, 14.5, 16], stacks: 3 }],
  "Sol Exuvia": [{ key: "eclipse-res-ignore", label: "Eclipse: ignore Ether RES", stat: "Target RES Ignore%", field: "resIgnore", values: [16, 17.5, 19, 20.5, 22], element: "Ether" }],
  "Drill Rig - Red Axis": [{ key: "basic-dash-dmg", label: "Basic/Dash Attack Electric DMG", stat: "DMG%", field: "damageBonus", values: [50, 57.5, 65, 72.5, 80], element: "Electric" }],
  "[Lunar] Pleniluna": [{ key: "basic-dash-dodge-dmg", label: "Basic/Dash/Dodge Counter DMG", stat: "DMG%", field: "damageBonus", values: [12, 14, 16, 18, 20] }],
  "Street Superstar": [{ key: "ultimate-dmg", label: "Ultimate DMG (3 Charge stacks)", stat: "DMG%", field: "damageBonus", values: [15, 17.2, 19.5, 21.7, 24], stacks: 3 }],
  "Zanshin Herb Case": [{ key: "extra-crit-rate", label: "Extra CRIT Rate after a squad Anomaly/Stun", stat: "Crit Rate", field: "critRate", values: [10, 11.5, 13, 14.5, 16] }],
  "Chief Sidekick": [{ key: "fire-res-ignore", label: "Ignore Fire RES", stat: "Target RES Ignore%", field: "resIgnore", values: [15, 17.2, 19.5, 21.7, 24], always: true, element: "Fire" }],
  "Crimson Moon Casket": [
    { key: "wind-res-ignore", label: "Ignore Wind RES", stat: "Target RES Ignore%", field: "resIgnore", values: [15, 17.3, 19.5, 21.8, 24], always: true, element: "Wind" },
    { key: "squad-dmg", label: "Squad DMG after a Wind EX Special", stat: "DMG%", field: "damageBonus", values: [20, 23, 26, 29, 32], scope: "squad", element: "Wind" },
  ],
  "Spectral Gaze": [{ key: "squad-def-down", label: "Squad: target DEF reduced", stat: "Target DEF Reduction%", field: "defIgnore", values: [25, 28.75, 32.5, 36.25, 40], scope: "squad", element: "Electric" }],
  "Dreamlit Hearth": [{ key: "squad-dmg", label: "Squad DMG (Ether Veil)", stat: "DMG%", field: "damageBonus", values: [25, 28.8, 32.5, 36.3, 40], scope: "squad" }],
  "Ode of Resurrected Wings": [{ key: "squad-dmg", label: "Squad DMG (Refringe)", stat: "DMG%", field: "damageBonus", values: [30, 34.5, 39, 43.5, 48], scope: "squad" }],
  "Weeping Cradle": [
    { key: "squad-dmg", label: "Squad DMG vs struck target", stat: "DMG%", field: "damageBonus", values: [10, 12.5, 15, 17.5, 20], scope: "squad" },
    { key: "squad-dmg-ramp", label: "Squad DMG ramp (max)", stat: "DMG%", field: "damageBonus", values: [10.2, 12, 15, 18, 19.8], scope: "squad" },
  ],
  "Unfettered Game Ball": [{ key: "squad-crit-rate", label: "Squad CRIT Rate", stat: "Crit Rate", field: "critRate", values: [12, 13.5, 15.5, 17.5, 20], scope: "squad" }],
  "[Reverb] Mark III": [{ key: "squad-atk", label: "Squad ATK", stat: "ATK%", field: "atkPercent", values: [8, 9, 10, 11, 12], scope: "squad" }],
  "[Reverb] Mark II": [{ key: "squad-ap", label: "Squad Anomaly Proficiency", stat: "Anomaly Proficiency", field: "anomalyProficiency", values: [10, 12, 13, 15, 16], scope: "squad" }],
  "Joyau Dore": [{ key: "squad-ap", label: "Squad Anomaly Proficiency (2 stacks)", stat: "Anomaly Proficiency", field: "anomalyProficiency", values: [60, 69, 78, 87, 96], scope: "squad" }],
  "Half-Sugar Bunny": [
    { key: "squad-atk", label: "Squad ATK", stat: "ATK%", field: "atkPercent", values: [10, 11.5, 13, 14.5, 16], scope: "squad", always: true },
    { key: "squad-crit-dmg", label: "Squad CRIT DMG (Ether Veil)", stat: "Crit DMG", field: "critDamage", values: [30, 34.5, 39, 43.5, 48], scope: "squad" },
  ],
};
function parseEnginePassiveEffects(description: string, refinement: string): ParsedEnginePassiveEffect[] {
  const rankIndex = Number(normalizeEngineRefinement(refinement).slice(1)) - 1;
  const statPattern = "ATK|DEF|HP|CRIT Rate|CRIT DMG|Anomaly Proficiency|Anomaly Mastery|Impact|Physical DMG|Ice DMG|Fire DMG|Electric DMG|Ether DMG|Wind DMG|DMG dealt|DMG";
  const patterns = [
    new RegExp(`(?:increases?\\s+(?:(?:the equipper|their|all squad members|the whole squad)(?:'s)?\\s+)?(${statPattern})|(${statPattern}))\\s+(?:is\\s+)?increased\\s+by\\s+(\\d+(?:\\.\\d+)?(?:\\/\\d+(?:\\.\\d+)?)*)\\s*(%)?`, "gi"),
    new RegExp(`increases?\\s+(?:(?:the equipper|their|all squad members|the whole squad)(?:'s)?\\s+)?(${statPattern})\\s+by\\s+(\\d+(?:\\.\\d+)?(?:\\/\\d+(?:\\.\\d+)?)*)\\s*(%)?`, "gi"),
    new RegExp(`(${statPattern})\\s+(?:dealt\\s+)?increases\\s+by\\s+(\\d+(?:\\.\\d+)?(?:\\/\\d+(?:\\.\\d+)?)*)\\s*(%)?`, "gi"),
  ];
  const effects: ParsedEnginePassiveEffect[] = [];
  const seen = new Set<string>();
  for (const [patternIndex, pattern] of patterns.entries()) {
    for (const match of description.matchAll(pattern)) {
      const rawStat = (match[1] || match[2] || "").trim();
      const values = (patternIndex === 0 ? match[3] : match[2])?.split("/").map(Number) ?? [];
      const value = values[Math.min(rankIndex, values.length - 1)];
      if (!rawStat || !Number.isFinite(value)) continue;
      const statKey = rawStat.toLowerCase();
      const stat = statKey === "atk" ? "ATK%" : statKey === "def" ? "DEF%" : statKey === "hp" ? "HP%" : statKey === "crit rate" ? "Crit Rate" : statKey === "crit dmg" ? "Crit DMG" : statKey === "dmg" || statKey === "dmg dealt" ? "DMG%" : rawStat;
      const conditional = isConditionalEnginePassive(description, match.index ?? 0);
      const uniqueKey = `${stat}:${value}:${conditional}`;
      if (!seen.has(uniqueKey)) effects.push({ stat, value, conditional });
      seen.add(uniqueKey);
    }
  }
  const defenseIgnorePattern = /ignore\s+(\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)*)\s*%\s+of\s+(?:(?:the|an)\s+)?(?:target|enemy)(?:'s)?\s+DEF/gi;
  for (const match of description.matchAll(defenseIgnorePattern)) {
    const values = match[1].split("/").map(Number);
    const value = values[Math.min(rankIndex, values.length - 1)];
    if (!Number.isFinite(value)) continue;
    const conditional = isConditionalEnginePassive(description, match.index ?? 0);
    const uniqueKey = `Target DEF Reduction%:${value}:${conditional}`;
    if (!seen.has(uniqueKey)) effects.push({ stat: "Target DEF Reduction%", value, conditional });
    seen.add(uniqueKey);
  }
  return effects;
}
const agentMoveCatalogByName = new Map(Object.values(agentMoveCatalog).map((entry) => [entry.name, entry]));
const customAgentBaseStatFields = [["hp", "HP", "1"], ["atk", "ATK", "1"], ["def", "DEF", "1"], ["impact", "IMPACT", "1"], ["critRate", "CRIT RATE", "0.1"], ["critDamage", "CRIT DMG", "0.1"], ["anomalyProficiency", "ANOMALY PROFICIENCY", "1"], ["anomalyMastery", "ANOMALY MASTERY", "1"]] as const;
const blankCustomAgentBaseStats = (): Record<string, string> => Object.fromEntries(customAgentBaseStatFields.map(([key]) => [key, ""]));
// Always-on buffs for a custom agent (no team requirement).
type BaseBuff = CustomAbilityBuff & { selfOnly: boolean };
type AgentWithBaseBuffs = Agent & { baseBuffs?: BaseBuff[] };
const emptyAgentSelection: Agent = { ...agents[0], id: "", name: "Choose an Agent", element: "", faction: "", specialty: "Attack", group: "DPS", specialtyStats: undefined, baseStats: { hp: 0, atk: 0, def: 0, impact: 0, critRate: 0, critDamage: 0, anomalyProficiency: 0, anomalyMastery: 0 }, portrait: "", corePassive: "", mindscapes: ["M0", "M1", "M2", "M3", "M4", "M5", "M6"] };
const gachabaseSkillSections = ["Basic Attack", "Dodge Counter", "Dash Attack", "Quick Assist", "Assist Follow-Up", "Special Attack", "EX Special Attack", "Chain Attack", "Ultimate"];
const aftershockMoveByAgent: Record<string, string> = {
  "Anby: Soldier 0": "Chain Attack: Leaping Thunderstrike",
  Trigger: "Basic Attack: Harmonizing Shot",
  Pulchra: "Special Attack: Rending Claw - Nightmare Shadow",
  Lucia: "EX Special Attack: Symphony of the Reaper - Daybreak",
  "Orphie & Magus": "EX Special Attack: Fiery Eruption",
  "Ju Fufu": "Chain Attack: Suppressing Tiger Cauldron",
  Yuzuha: "Basic Attack: Hard Candy Shot",
  Robin: "Assist Follow-Up: Perfect Rhythm",
};
const aftershockAgentNames = new Set(Object.keys(aftershockMoveByAgent));
const voidHunterAgentNames = new Set(["Miyabi", "Remielle", "Ye Shunguang", "Sunbringer"]);
const grandmasterAgentNames = new Set(["Yixuan"]);
const factionTagColors: Record<string, string> = {
  "Angels of Delusion": "#e6a8ff",
  "Belobog Heavy Industries": "#b6c7e8",
  "Cunning Hares": "#f3c66b",
  "Covenant of Dayat": "#a9d5d8",
  "Hollow Special Operations Section 6": "#83c8ff",
  "Krampus Compliance Authority": "#e2a6c8",
  Mockingbird: "#c7a7ed",
  "New Eridu Public Security": "#86d7bb",
  "Obol Squad": "#f09783",
  Phaethon: "#a8d4ef",
  Roscaelifer: "#9fe4c2",
  "Sons of Calydon": "#f0a46e",
  "Spook Shack": "#b5a4ed",
  "Stars of Lyra": "#f0d889",
  "Unknown Realm": "#a7b3c4",
  "Victoria Housekeeping Co.": "#b8d9e8",
  "Yunkui Summit": "#e99b9b",
  Unknown: "#83918a",
};
const factionDisplayName = (faction: string) => faction === "Roscaelifer" ? "Rosacelfier" : faction === "New Eridu Public Security" ? "Pubsec" : faction === "Krampus Compliance Authority" ? "Krampus" : faction;
const normalizeFactionKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
// Short / alternate names -> the key used in factionTagColors
const factionColorAliases: Record<string, string> = {
  "krampus": "Krampus Compliance Authority",
  "pubsec": "New Eridu Public Security",
  "rosacelfier": "Roscaelifer",
  "section 6": "Hollow Special Operations Section 6",
  "belobog": "Belobog Heavy Industries",
  "victoria housekeeping": "Victoria Housekeeping Co.",
};
// Extra factions that were missing from the map
const extraFactionColors: Record<string, string> = { "Ridu Times": "#8fd3a4" };
const normalizedFactionColors: Record<string, string> = Object.fromEntries(Object.entries({ ...factionTagColors, ...extraFactionColors }).map(([name, color]) => [normalizeFactionKey(name), color]));
const factionColorFor = (faction: string): string => {
  const key = normalizeFactionKey(faction);
  const aliased = factionColorAliases[key] ? normalizeFactionKey(factionColorAliases[key]) : key;
  if (normalizedFactionColors[aliased]) return normalizedFactionColors[aliased];
  // Unknown faction: stable color from the name so it never turns gray
  let hash = 0;
  for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return `hsl(${hash % 360} 60% 72%)`;
};
const aftershockMultiplierOverrides: Record<string, string> = { Lucia: "1100" };
function rotationAbilityOptions(agentName: string, includeSunnaCatGaze = false, includeEmberburst = false, includeAftershock = false) { const moves = agentMoveCatalogByName.get(agentName)?.moves.map((move) => move.name) ?? gachabaseSkillSections; return [...moves, ...(agentName === "Cissia" ? ["Venom Count"] : []), ...(includeSunnaCatGaze ? ["Cat’s Gaze"] : []), ...(includeEmberburst ? ["Emberburst"] : []), ...(includeAftershock ? ["Aftershock"] : [])]; }
function level12AbilityDamage(agentName: string, ability: string) {
  const move = agentMoveCatalogByName.get(agentName)?.moves.find((entry) => entry.name === ability);
  return move ? { multiplier: String(move.multiplier), maimMultiplier: String(move.maimMultiplier) } : undefined;
}
function aftershockMultiplierFor(agentName: string) { const override = aftershockMultiplierOverrides[agentName]; if (override) return override; const moveName = aftershockMoveByAgent[agentName]; return moveName ? level12AbilityDamage(agentName, moveName)?.multiplier ?? "0" : "0"; }
function skillLevelCap(mindscape: string) { const level = Number(mindscape.replace("M", "")) || 0; return 12 + (level >= 3 ? 2 : 0) + (level >= 5 ? 2 : 0); }
const multiplierGrowthPerLevel = 0.04548; // fallback only: measured from the real per-level data (step = 4.548% of the Lv 12 value)
function scaleMoveMultiplier(value: string, fromLevel: number, toLevel: number) {
  const multiplier = Number(value);
  if (!Number.isFinite(multiplier)) return value;
  return (multiplier * (1 + multiplierGrowthPerLevel * (toLevel - fromLevel))).toFixed(1);
}
function levelTableValue(table: LevelTable | undefined, level: number) {
  if (!table) return undefined;
  const value = Array.isArray(table) ? table[level - 1] : table[String(level)];
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}
// Real per-level multipliers from agentMoves.json (levels 1-16). Moves without a level table fall back to scaling the Lv 12 value.
function moveLevelDamage(agentName: string, ability: string, level: number) {
  const move = agentMoveCatalogByName.get(agentName)?.moves.find((entry) => entry.name === ability);
  if (!move) return undefined;
  const lv = Math.min(16, Math.max(1, Math.round(level) || 12));
  const exact = levelTableValue(move.multipliers, lv);
  const exactMaim = levelTableValue(move.maimMultipliers, lv);
  return {
    multiplier: exact !== undefined ? String(exact) : scaleMoveMultiplier(String(move.multiplier), 12, lv),
    maimMultiplier: exactMaim !== undefined ? String(exactMaim) : scaleMoveMultiplier(String(move.maimMultiplier), 12, lv),
    exact: exact !== undefined,
  };
}
// When the skill level changes, jump to the real value for that level. Only a multiplier the person typed by hand is scaled proportionally.
function rescaleStepForLevel(agentName: string, ability: string, multiplier: string, maimMultiplier: string, oldLevel: number, newLevel: number, manual = false) {
  const after = manual ? undefined : moveLevelDamage(agentName, ability, newLevel);
  return {
    multiplier: after ? after.multiplier : scaleMoveMultiplier(multiplier, oldLevel, newLevel),
    maimMultiplier: after ? after.maimMultiplier : scaleMoveMultiplier(maimMultiplier, oldLevel, newLevel),
  };
}
// Bring a loaded step back in line with the real value for its skill level. Old saves were scaled click by click, which drifted
// (e.g. 680.8 instead of 691.6 at Lv 9). Steps with a hand-typed multiplier, or one far from the real value, are left alone.
function syncStepToLevel<T extends RotationStep>(agentName: string, step: T): T {
  if (step.manualMultiplier) return step;
  const at = moveLevelDamage(agentName, step.ability, Number(step.skillLevel) || 12);
  if (!at) return step;
  const close = (current: string | undefined, reference: string) => {
    const cur = Number(current);
    if (!current || !Number.isFinite(cur) || cur === 0) return true;
    const ref = Number(reference);
    return Math.abs(cur - ref) <= Math.max(0.15, ref * 0.08);
  };
  const multiplier = close(step.multiplier, at.multiplier) ? at.multiplier : step.multiplier;
  const maimMultiplier = close(step.maimMultiplier, at.maimMultiplier) ? at.maimMultiplier : step.maimMultiplier;
  return { ...step, multiplier, maimMultiplier, maimInstances: Number(maimMultiplier) > 0 && step.maimInstances === "0" ? "1" : step.maimInstances };
}
function aftershockMultiplierAtLevel(agentName: string, level: number) {
  const moveName = aftershockMoveByAgent[agentName];
  const exact = !aftershockMultiplierOverrides[agentName] && moveName ? moveLevelDamage(agentName, moveName, level) : undefined;
  return exact?.exact ? exact.multiplier : scaleMoveMultiplier(aftershockMultiplierFor(agentName), 12, level);
}

function newRotationStep(
  ability: string,
  agentName = "",
  maxLevel = 12,
  engineBuffs?: string[]
): RotationStep {
  const atLevel = moveLevelDamage(agentName, ability, maxLevel);

  return {
    id: Date.now() + Math.random(),
    ability,
    multiplier: atLevel?.multiplier ?? "0.0",
    hits: "1",
    maimMultiplier: atLevel?.maimMultiplier ?? "0.0",
    maimInstances: Number(atLevel?.maimMultiplier) > 0 ? "1" : "0",
    skillLevel: String(maxLevel),

    // New rotation buff properties
    buffIds: [],
    timeSeconds: "0",
    ...(engineBuffs?.length ? { engineBuffs: [...engineBuffs] } : {})
  };
}

type AdditionalAbilityRule = {
  requirement: string;
  specialties?: AgentClass[];
  sameFaction?: boolean;
  sameElement?: boolean;
  anyTeammate?: boolean;
  alwaysActive?: boolean;
  triggers?: CustomAbilityTrigger[];
  source: string;
};
const customAbilityTriggerLabel = (trigger: CustomAbilityTrigger) => trigger.condition === "specialty"
  ? `Another ${trigger.specialty ?? "selected specialty"} agent`
  : trigger.condition === "sameFaction" ? "Another agent shares this faction"
    : trigger.condition === "sameElement" ? "Another agent shares this element"
      : trigger.condition === "always" ? "Always active"
        : "Another agent is on the team";
const newCustomAbilityBuff = (): CustomAbilityBuff => ({ id: `${Date.now()}-${Math.random()}`, name: "", stat: "ATK%", value: "" });

type TeamBuffSetting = { enabled: boolean; stat: string; value: string };
type TeamBuffToggleState = Record<string, TeamBuffSetting>;
type TeamBuffPreset = { label: string; stat: string; value: string; refinementValues?: [number, number, number, number, number]; source: string; mindscape?: number; selfOnly?: boolean; appliesWhileUnstunned?: boolean; requiresEtherVeil?: boolean; requiresEtherVeilFrom?: string; dynamicValue?: boolean; conditionMet?: boolean };
type DriveSetGroup = { name: string; pieces: number };
type TeamShowcaseLoadout = { agent: string; engine: string; refinement?: string; driveSetGroups: DriveSetGroup[]; buildId?: string };
type SavedCharacterBuild = { id: string; name: string; sourceLabel?: string; agent: string; engine: string; engineRefinement?: string; engineEffectEnabled?: boolean; driveSets: string[]; stats: Record<string, string>; damage: number; mindscape: string; discSetAssignmentMode: "Preset" | "Manual"; manualDiscSelections: string[]; discSetMode: "4+2" | "2+2+2"; discSetChoices: string[]; discMainStats: Array<{ stat: string; value: string }>; discSubstats: Array<Array<{ stat: string; rolls: number }>>; manualStatDrafts: Record<string, string>; buffs: Record<string, string> };
const bangbooData: Record<string, { rank: "S" | "A"; hp?: number; atk?: number; def?: number; impact?: number }> = {
  "Agent Gulliver": { rank: "S", hp: 4210, atk: 8380, def: 666, impact: 103 },
  "Amillion": { rank: "S", hp: 4210, atk: 8863, def: 666, impact: 103 },
  "Ariel": { rank: "S", hp: 4210, atk: 8863, def: 666, impact: 103 },
  "Bangvolver": { rank: "S", hp: 4210, atk: 8057, def: 781, impact: 103 },
  "Belion": { rank: "S", hp: 4210, atk: 8863, def: 666, impact: 103 },
  "Biggest Fan": { rank: "S", hp: 5095, atk: 7896, def: 666, impact: 110 },
  "Birkblick": { rank: "S", hp: 4210, atk: 7896, def: 666, impact: 123 },
  "Butler": { rank: "S", hp: 5095, atk: 7896, def: 666, impact: 110 },
  "Mercury": { rank: "S", hp: 4210, atk: 8863, def: 666, impact: 103 },
  "Miss Esme": { rank: "S", hp: 5095, atk: 7896, def: 666, impact: 110 },
  "Officer Cui": { rank: "S", hp: 4210, atk: 8863, def: 666, impact: 103 },
  "Plugboo": { rank: "S", hp: 4210, atk: 8057, def: 723, impact: 99 },
  "Red Moccus": { rank: "S", hp: 4210, atk: 8863, def: 666, impact: 103 },
  "Resonaboo": { rank: "S", hp: 4210, atk: 8057, def: 723, impact: 99 },
  "Robin": { rank: "S", hp: 4210, atk: 8621, def: 666, impact: 117 },
  "Rocketboo": { rank: "S", hp: 4210, atk: 8541, def: 723, impact: 99 },
  "Safety": { rank: "S", hp: 4210, atk: 8863, def: 666, impact: 103 },
  "Sharkboo": { rank: "S", hp: 4210, atk: 8057, def: 723, impact: 99 },
  "Snap": { rank: "S", hp: 5095, atk: 7896, def: 666, impact: 110 },
  "Sprout": { rank: "S", hp: 4210, atk: 8863, def: 666, impact: 103 },
  "Ultra Jake": { rank: "S", hp: 4210, atk: 8863, def: 666, impact: 103 },
  "Sleepwalkerboo": { rank: "S" },
  "Avocaboo": { rank: "A", hp: 4632, atk: 5825, def: 781, impact: 100 },
  "Baddieboo": { rank: "A", hp: 3827, atk: 6570, def: 781, impact: 94 },
  "Bagboo": { rank: "A", hp: 3827, atk: 6570, def: 781, impact: 94 },
  "Bild N. Boolok": { rank: "A", hp: 3827, atk: 6570, def: 781, impact: 94 },
  "Boollseye": { rank: "A", hp: 3827, atk: 6570, def: 781, impact: 94 },
  "Booltergeist": { rank: "A", hp: 3827, atk: 6570, def: 781, impact: 94 },
  "Booressure": { rank: "A", hp: 4632, atk: 5825, def: 781, impact: 100 },
  "Brawlerboo": { rank: "A", hp: 3827, atk: 6570, def: 781, impact: 94 },
  "Cryboo": { rank: "A", hp: 3827, atk: 6198, def: 723, impact: 90 },
  "Devilboo": { rank: "A", hp: 3827, atk: 6570, def: 723, impact: 90 },
  "Electroboo": { rank: "A", hp: 3827, atk: 6198, def: 723, impact: 90 },
  "Excaliboo": { rank: "A", hp: 3827, atk: 6570, def: 781, impact: 94 },
  "Exploreboo": { rank: "A", hp: 4632, atk: 6074, def: 666, impact: 100 },
  "Knightboo": { rank: "A", hp: 4632, atk: 5825, def: 781, impact: 100 },
  "Luckyboo": { rank: "A", hp: 3827, atk: 6198, def: 781, impact: 94 },
  "Magnetiboo": { rank: "A", hp: 3827, atk: 6570, def: 781, impact: 94 },
  "Overtimeboo": { rank: "A", hp: 3827, atk: 6570, def: 781, impact: 94 },
  "Paperboo": { rank: "A", hp: 4632, atk: 5825, def: 781, impact: 100 },
  "Penguinboo": { rank: "A", hp: 3827, atk: 6198, def: 723, impact: 90 },
  "Pom-Pom": { rank: "A" },
  "Sumoboo": { rank: "A", hp: 3827, atk: 5825, def: 781, impact: 112 }
};
type BangbooRequirement = { kind: "faction" | "element" | "specialty" | "text"; value: string; count: number };
type BangbooPassive = { requirement: BangbooRequirement; effects: string[]; chainAttackDmg?: number; chainAttackDmgConditional?: number; note?: string };
const bangbooPassives: Record<string, BangbooPassive> = {
  "Agent Gulliver": { requirement: { kind: "faction", value: "Section 6", count: 2 }, effects: ["+60% DMG against Shocked enemies", "+120% Anomaly Buildup against other Attribute Anomalies"] },
  "Amillion": { requirement: { kind: "faction", value: "Cunning Hares", count: 2 }, effects: ["Up to +90% Chain Attack DMG, scaling with fewer enemies"], chainAttackDmg: 90, note: "Max value assumed (single enemy)." },
  "Belion": { requirement: { kind: "faction", value: "Yunkui Summit", count: 2 }, effects: ["+50% Bangboo DMG", "Ultimate reduces Active Skill cooldown by 4s, up to 2 triggers"] },
  "Miss Esme": { requirement: { kind: "faction", value: "Spook Shack", count: 2 }, effects: ["+30% HP recovery", "+30% Energy generated"] },
  "Officer Cui": { requirement: { kind: "faction", value: "Criminal Investigation Special Response Team", count: 2 }, effects: ["50% chance of an extra bite, up to 3 consecutive triggers", "+70% Chain Attack DMG"], chainAttackDmg: 70 },
  "Birkblick": { requirement: { kind: "faction", value: "Krampus Compliance Authority", count: 2 }, effects: [] },
  "Mercury": { requirement: { kind: "faction", value: "Defense Force", count: 2 }, effects: [] },
  "Biggest Fan": { requirement: { kind: "faction", value: "Angels of Delusion", count: 2 }, effects: [] },
  "Plugboo": { requirement: { kind: "element", value: "Electric", count: 2 }, effects: ["+200% Chain Attack Anomaly Buildup"] },
  "Red Moccus": { requirement: { kind: "faction", value: "Sons of Calydon", count: 2 }, effects: ["+72% Active Skill DMG", "Cooldown reduced by 8s when its target is defeated"] },
  "Resonaboo": { requirement: { kind: "element", value: "Ether", count: 2 }, effects: ["+200% Chain Attack Anomaly Buildup"] },
  "Robin": { requirement: { kind: "faction", value: "Mockingbird", count: 1 }, effects: ["Attack: +90% DMG", "Stun: +54% Daze", "Anomaly: +180% Anomaly Buildup"] },
  "Rocketboo": { requirement: { kind: "element", value: "Fire", count: 2 }, effects: ["+200% Chain Attack Anomaly Buildup"] },
  "Safety": { requirement: { kind: "faction", value: "Belobog", count: 2 }, effects: ["+40% Chain Attack DMG", "Additional +40% against Burning or Shocked enemies"], chainAttackDmg: 40, chainAttackDmgConditional: 40 },
  "Sharkboo": { requirement: { kind: "element", value: "Ice", count: 2 }, effects: ["+200% Chain Attack Anomaly Buildup"] },
  "Snap": { requirement: { kind: "faction", value: "Stars of Lyra", count: 2 }, effects: ["Restores 8% Max HP when applying Superstar"] },
  "Bangvolver": { requirement: { kind: "element", value: "Physical", count: 2 }, effects: ["+200% Chain Attack Anomaly Buildup"] },
  "Avocaboo": { requirement: { kind: "specialty", value: "Support", count: 1 }, effects: ["+40% HP recovery", "+3 Active Skill charges"] },
  "Baddieboo": { requirement: { kind: "specialty", value: "Anomaly", count: 1 }, effects: ["+40% Chain Attack DMG", "Additional +30% against Organic enemies"], chainAttackDmg: 40 },
  "Bagboo": { requirement: { kind: "specialty", value: "Attack", count: 1 }, effects: ["+60% Chain Attack DMG"], chainAttackDmg: 60 },
  "Boollseye": { requirement: { kind: "text", value: "1 Pierce-type agent", count: 1 }, effects: ["+60% Chain Attack DMG"], chainAttackDmg: 60 },
  "Booressure": { requirement: { kind: "specialty", value: "Support", count: 1 }, effects: ["+100% additional Energy for off-field agents"] },
  "Brawlerboo": { requirement: { kind: "text", value: "1 Attack or Anomaly", count: 1 }, effects: ["+240% first dive attack DMG"] },
  "Butler": { requirement: { kind: "faction", value: "Victoria Housekeeping", count: 2 }, effects: ["+40% Energy generated"] },
  "Cryboo": { requirement: { kind: "element", value: "Fire", count: 2 }, effects: ["+120% Chain Attack Anomaly Buildup"] },
  "Devilboo": { requirement: { kind: "element", value: "Ether", count: 2 }, effects: ["+80% Chain Attack Anomaly Buildup", "+9 seconds coordination duration and +8 activations"] },
  "Electroboo": { requirement: { kind: "element", value: "Electric", count: 2 }, effects: ["+120% Chain Attack Anomaly Buildup"] },
  "Exploreboo": { requirement: { kind: "specialty", value: "Support", count: 1 }, effects: ["+30% HP recovery and shield generation", "+0.08 Energy Regen/s"] },
  "Knightboo": { requirement: { kind: "specialty", value: "Support", count: 1 }, effects: ["+40 + (Bangboo level × 2) ATK for 10 seconds"] },
  "Luckyboo": { requirement: { kind: "element", value: "Physical", count: 2 }, effects: ["+40% Active Skill Anomaly Buildup", "+1.6 seconds continuous attack duration"] },
  "Magnetiboo": { requirement: { kind: "specialty", value: "Anomaly", count: 1 }, effects: ["+60% Active Skill DMG and increased attack range"] },
  "Overtimeboo": { requirement: { kind: "text", value: "1 Attack or Anomaly", count: 1 }, effects: ["+40% Active Skill DMG per activation, up to +160%"] },
  "Paperboo": { requirement: { kind: "specialty", value: "Defense", count: 1 }, effects: ["Shield up to 21% of its Max HP"] },
  "Penguinboo": { requirement: { kind: "element", value: "Ice", count: 2 }, effects: ["+120% Chain Attack Anomaly Buildup"] },
  "Sumoboo": { requirement: { kind: "specialty", value: "Stun", count: 1 }, effects: ["+36% Active Skill Daze against enemies above 50% Daze"] },
};
type BangbooCoreInfo = { icon: string; lines?: Array<[string, string[]]>; reqs?: number[]; chain?: number[] };
const bangbooCoreData: Record<string, BangbooCoreInfo> = {
  "Agent Gulliver": { icon: "https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_Agent_Gulliver_Icon.png", lines: [["DMG vs Shocked enemies", ["30%", "37%", "45%", "52%", "60%"]], ["Anomaly Buildup vs other non-Electric Attribute Anomalies", ["60%", "75%", "90%", "105%", "120%"]]] },
  "Avocaboo": { icon: "https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_Avocaboo_Icon.png", lines: [["Active Skill HP recovery", ["20%", "25%", "30%", "35%", "40%"]], ["Additional charges", ["3", "3", "3", "3", "3"]]] },
  "Bangvolver": { icon: "https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_Bangvolver_Icon.png", lines: [["Chain Attack Anomaly Buildup", ["100%", "125%", "150%", "175%", "200%"]]] },
  "Belion": { icon: "https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_Belion_Icon.png", lines: [["Bangboo DMG", ["25%", "31%", "37%", "43%", "50%"]], ["Ultimate cooldown reduction (max 2 triggers)", ["4s", "4s", "4s", "4s", "4s"]]], reqs: [2, 1, 1, 1, 1] },
  "Birkblick": { icon: "https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_Birkblick_Icon.png", lines: [["Daze per stack (max 3, 15s, on EX Special Attack)", ["4%", "5%", "6%", "7%", "8%"]], ["DMG at 3 stacks", ["10%", "12.5%", "15%", "17.5%", "20%"]]], reqs: [2, 1, 1, 1, 1] },
  "Biggest Fan": { icon: "https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_Biggest_Fan_Icon.png", lines: [["Squad ATK for 30s after Active Skill", ["50", "62", "75", "87", "100"]], ["Anomaly Buildup from Bangboo Chain Attack", ["15%", "18.8%", "22.5%", "26%", "30%"]]], reqs: [2, 1, 1, 1, 1] },
  "Booressure": { icon: "https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_Booressure_Icon.png", lines: [["Additional Energy for off-field characters", ["60%", "70%", "80%", "90%", "100%"]]] },
  "Brawlerboo": { icon: "https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_Brawlerboo_Icon.png", lines: [["First dive attack DMG", ["120%", "150%", "180%", "210%", "240%"]]] },
  "Butler": { icon: "https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_Butler_Icon.png", lines: [["Active Skill Energy generation", ["20%", "25%", "30%", "35%", "40%"]]] },
  "Cryboo": { icon: "https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_Cryboo_Icon.png", lines: [["Chain Attack Anomaly Buildup", ["60%", "75%", "90%", "105%", "120%"]]] },
  "Devilboo": { icon: "https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_Devilboo_Icon.png", lines: [["Chain Attack Anomaly Buildup", ["40%", "50%", "60%", "70%", "80%"]], ["Coordination duration", ["5s", "6s", "7s", "8s", "9s"]], ["Additional activations", ["4", "5", "6", "7", "8"]]] },
  "Knightboo": { icon: "https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_Knightboo_Icon.png", lines: [["ATK for 10s", ["20 + Lv x 1.2", "25 + Lv x 1.4", "30 + Lv x 1.6", "35 + Lv x 1.8", "40 + Lv x 2"]]] },
  "Luckyboo": { icon: "https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_Luckyboo_Icon.png", lines: [["Active Skill Anomaly Buildup", ["20%", "25%", "30%", "35%", "40%"]], ["Continuous strike duration", ["+0.8s", "+1.0s", "+1.2s", "+1.4s", "+1.6s"]]] },
  "Mercury": { icon: "https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_Mercury_Icon.png", lines: [["Next Active Skill DMG (on Aftershock DMG, max 2 stacks)", ["22.5%", "28.1%", "33.7%", "39.3%", "45%"]]], reqs: [2, 1, 1, 1, 1] },
  "Miss Esme": { icon: "https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_Miss_Esme_Icon.png", lines: [["Spectral Bubble HP recovery", ["20%", "25%", "30%", "35%", "40%"]], ["Twinkling Star Energy generation", ["20%", "25%", "30%", "35%", "40%"]]], reqs: [2, 1, 1, 1, 1] },
  "Officer Cui": { icon: "https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_Officer_Cui_Icon.png", lines: [["Chain Attack DMG", ["35%", "43%", "52%", "60%", "70%"]], ["Extra bite chance (max 3 consecutive)", ["50%", "50%", "50%", "50%", "50%"]]], chain: [35, 43, 52, 60, 70] },
  "Overtimeboo": { icon: "https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_Overtimeboo_Icon.png", lines: [["Active Skill DMG per activation", ["25%", "29%", "32%", "36%", "40%"]], ["Maximum DMG increase", ["100%", "116%", "128%", "144%", "160%"]]] },
  "Paperboo": { icon: "https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_Paperboo_Icon.png", lines: [["Chain Attack shield, 1 enemy (% Max HP)", ["10%", "11%", "12%", "13%", "14%"]], ["2 enemies", ["12%", "13.2%", "14.4%", "15.6%", "16.8%"]], ["3 enemies", ["15%", "16.5%", "18%", "19.5%", "21%"]]] },
  "Plugboo": { icon: "https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_Plugboo_Icon.png", lines: [["Chain Attack Anomaly Buildup", ["100%", "125%", "150%", "175%", "200%"]]] },
  "Robin": { icon: "https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_Robin_Icon.png", lines: [["Attack: DMG", ["45%", "56%", "67%", "78%", "90%"]], ["Stun: Daze", ["27%", "34%", "40%", "47%", "54%"]], ["Anomaly: Anomaly Buildup", ["90%", "112.5%", "135%", "157.5%", "180%"]]] },
  "Rocketboo": { icon: "https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_Rocketboo_Icon.png", lines: [["Chain Attack Anomaly Buildup", ["100%", "125%", "150%", "175%", "200%"]]] },
  "Resonaboo": { icon: "https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_Resonaboo_Icon.png", lines: [["Chain Attack Anomaly Buildup", ["100%", "125%", "150%", "175%", "200%"]]] },
  "Safety": { icon: "https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_Safety_Icon.png", lines: [["Chain Attack DMG", ["20%", "25%", "30%", "35%", "40%"]], ["Additional DMG vs Burning or Shocked", ["20%", "25%", "30%", "35%", "40%"]]], chain: [20, 25, 30, 35, 40] },
};
const bangbooCoreInfo = (name: string) => bangbooCoreData[name];
const bangbooSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const bangbooLocalIcon = (name: string) => `/bangboo/${bangbooSlug(name)}.png`;
const iconFallbackHandler = (fallback?: string) => (event: { currentTarget: HTMLImageElement }) => { const img = event.currentTarget; if (fallback && !img.dataset.fallbackTried) { img.dataset.fallbackTried = "1"; img.src = fallback; } else img.style.visibility = "hidden"; };
const bangbooIconProps = (name: string) => ({ src: bangbooLocalIcon(name), alt: "", referrerPolicy: "no-referrer" as const, onError: iconFallbackHandler(bangbooCoreInfo(name)?.icon ?? `https://zenless-zone-zero.fandom.com/wiki/Special:FilePath/Bangboo_${name.replace(/ /g, "_")}_Icon.png`) });
const bangbooCategories = (name: string): string[] => {
  const text = [...(bangbooCoreData[name]?.lines?.map((line) => line[0]) ?? []), ...(bangbooPassives[name]?.effects ?? [])].join(" ").toLowerCase();
  const out: string[] = [];
  if (/dmg/.test(text) && !/shield|hp recovery/.test(text.replace(/dmg/g, ""))) out.push("Damage");
  if (/dmg/.test(text) && !out.includes("Damage")) out.push("Damage");
  if (/anomaly buildup/.test(text)) out.push("Anomaly");
  if (/daze/.test(text)) out.push("Stun");
  if (/energy|hp recovery|shield|charges|atk for|squad atk|duration|activations/.test(text)) out.push("Support");
  return [...new Set(out)];
};
const bangbooEffectFilters = ["All effects", "Damage", "Anomaly", "Stun", "Support"];
const bangbooRequirementLabel = (r: BangbooRequirement) => r.kind === "text" ? r.value : `${r.count} ${r.value}${r.kind === "specialty" ? " agent" : ""}`;
const bangbooRequirementMet = (r: BangbooRequirement, members: Array<{ element?: string; faction?: string; specialty?: string }>): boolean | null => {
  if (r.kind === "text") {
    if (/pierce/i.test(r.value)) return null;
    const options = r.value.replace(/^\d+\s*/, "").split(/\s+or\s+/i).map((value) => value.trim().toLowerCase());
    return members.filter((member) => options.includes((member.specialty ?? "").toLowerCase())).length >= r.count;
  }
  const field = r.kind;
  if (field === "faction") {
    // Agents store short faction names (e.g. "Krampus"); Bangboo requirements use full names ("Krampus Compliance Authority").
    // Bangboo wording -> the faction names stored on agents (departments that sit under a larger faction).
    const factionAliases: Record<string, string[]> = { "criminal investigation special response team": ["new eridu public security"], "defense force": ["obol squad"], "section 6": ["hollow special operations section 6"] };
    const wanted = [r.value, factionDisplayName(r.value), ...(factionAliases[r.value.toLowerCase()] ?? [])].map((value) => value.toLowerCase());
    return members.filter((member) => { const faction = (member.faction ?? "").toLowerCase(); return Boolean(faction) && wanted.some((value) => faction.includes(value) || value.includes(faction)); }).length >= r.count;
  }
  return members.filter((member) => (member[field] ?? "").toLowerCase().includes(r.value.toLowerCase())).length >= r.count;
};
const teamBangbooSuggestions = Object.keys(bangbooData);
type SavedTeamPreset = { id: string; name: string; team: string[]; groups: Array<"DPS" | "Support">; specialties: Array<AgentClass | "All">; mindscapes: string[]; engineSelections: string[]; engineRefinements: string[]; buildSelections: string[]; bangboo?: string };
type FavoriteEntry = { type: "agent" | "wengine" | "disc" | "rotation"; id: string; label: string };
const isEnkaImportedBuild = (build: SavedCharacterBuild) => Boolean(build.sourceLabel) || build.name.startsWith("Enka ") || build.name.includes(" Enka:");
const getImportedBuildAccountLabel = (build: SavedCharacterBuild) => {
  const source = build.sourceLabel ?? build.name;
  const match = source.match(/^(.*?)\s*(?:\|\s*)?Enka:\s*(\d{9,10})/i);
  if (match) return `${match[1].trim()} | ${match[2]}`;
  const legacyMatch = source.match(/Enka\s+(\d{9,10})/i);
  return legacyMatch ? `UID ${legacyMatch[1]} | ${legacyMatch[1]}` : "Unknown account | Unknown UID";
};
const wEngineTeamPassives: Record<string, TeamBuffPreset[]> = {
  "Elegant Vanity": [{ label: "Passive: Squad DMG (2 stacks)", stat: "DMG%", value: "20", refinementValues: [20, 25, 30, 35, 40], source: "https://www.zzz-build.com/w-engines/elegant-vanity" }],
  "Bashful Demon": [{ label: "Passive: Squad ATK (4 stacks)", stat: "ATK%", value: "8", refinementValues: [8, 10, 12, 14, 16], source: "https://www.zzz-build.com/w-engines/bashful-demon" }],
  "Kaboom the Cannon": [{ label: "Passive: Squad ATK (4 stacks)", stat: "ATK%", value: "10", refinementValues: [10, 12.52, 15, 17.52, 20], source: "https://www.zzz-build.com/w-engines/kaboom-the-cannon" }],
  "The Vault": [{ label: "Passive: Squad DMG vs target", stat: "DMG Taken%", value: "15", refinementValues: [15, 18.75, 22.5, 26.25, 30], source: "https://www.zzz-build.com/w-engines/the-vault" }],
  "Roaring Fur-Nace": [{ label: "Passive: Squad DMG (2 stacks)", stat: "DMG%", value: "20", refinementValues: [20, 25, 30, 35, 40], source: "https://www.zzz-build.com/w-engines/roaring-furnace" }],
  "Neon Fantasies": [{ label: "Passive: Squad DMG (2 stacks)", stat: "DMG%", value: "30", refinementValues: [30, 37.5, 45, 52.5, 60], source: "https://www.zzz-build.com/w-engines/neon-fantasies" }],
  "Yesterday Calls": [{ label: "Passive: Squad CRIT DMG (3 stacks, 40s)", stat: "Crit DMG", value: "30", refinementValues: [30, 34.5, 39, 43.5, 48], source: "https://www.icy-veins.com/zenless-zone-zero/w-engines/14148" }],
  Thoughtbop: [
    { label: "Passive: Squad DMG (2 stacks)", stat: "DMG%", value: "25", refinementValues: [25, 31.26, 37.5, 43.76, 50], source: "https://www.zzz-build.com/w-engines/thoughtbop" },
    { label: "Passive: Squad ATK (2 stacks)", stat: "ATK%", value: "20", refinementValues: [20, 25, 30, 35, 40], source: "https://www.zzz-build.com/w-engines/thoughtbop" },
  ],
  "Chief Sidekick": [{ label: "Passive: Squad DMG (2 stacks)", stat: "DMG%", value: "25", refinementValues: [25, 28.8, 32.6, 36.2, 40], source: "https://www.zzz-build.com/w-engines/chief-sidekick" }],
  "Iridescent Starsong": [
    { label: "Passive: Squad Laceration DMG", stat: "Laceration DMG", value: "15", refinementValues: [15, 17.3, 19.5, 21.8, 24], source: "https://www.zzz-build.com/w-engines/iridescent-starsong" },
    { label: "Passive: Squad DMG (2 stacks)", stat: "DMG%", value: "17", refinementValues: [17, 19.6, 22, 24.6, 27.2], source: "https://www.zzz-build.com/w-engines/iridescent-starsong" },
  ],
};
const normalizeEngineRefinement = (value?: string) => {
  const match = value?.match(/^[RW]([1-5])$/i);
  return match ? `W${match[1]}` : "W1";
};
const refinementIndex = (value?: string) => Number(normalizeEngineRefinement(value).slice(1)) - 1;
const teamBuffPresets: Record<string, TeamBuffPreset[]> = {
  "Astra Yao": [
    { label: "Squad DMG +20%", stat: "DMG%", value: "20", source: "https://zzz.gachabase.net/agents/1311/astra-yao/release?branch=release&lang=en" },
    { label: "Squad CRIT DMG +25%", stat: "Crit DMG", value: "25", source: "https://zzz.gachabase.net/agents/1311/astra-yao/release?branch=release&lang=en" },
    { label: "Active agent ATK +1,200", stat: "ATK", value: "1200", source: "https://zzz.gachabase.net/agents/1311/astra-yao/release?branch=release&lang=en" },
  ],
  Caesar: [
    { label: "Shield bearer ATK +1,000", stat: "ATK", value: "1000", source: "https://zzz.gachabase.net/agents/1071/caesar/release?lang=en-us" },
    { label: "Additional Ability: enemy takes +25% DMG", stat: "DMG Taken%", value: "25", source: "https://zzz.gachabase.net/agents/1071/caesar/release?lang=en-us" },
  ],
  Ben: [
    { label: "Additional Ability: Shielded agent CRIT Rate +16%", stat: "Crit Rate", value: "16", source: "https://zzz.gachabase.net/agents/1121/ben/release?branch=release&lang=en" },
  ],
  Koleda: [
    { label: "Furnace Fire consumed: Squad DMG +35%", stat: "DMG%", value: "35", source: "https://zzz.gachabase.net/agents/1101/koleda/release?branch=release&lang=en" },
    { label: "Additional Ability: +35% Chain Attack DMG vs stunned target", stat: "Stunned Chain Attack DMG%", value: "35", source: "https://zzz.gachabase.net/agents/1101/koleda/release?branch=release&lang=en" },
  ],
  Lucy: [
    { label: "Squad ATK +600 (maximum)", stat: "ATK", value: "600", source: "https://zzz.gachabase.net/agents/1151/lucy/release?branch=release&lang=en" },
  ],
  Nicole: [
    { label: "Core Passive: Target DEF −40%", stat: "Target DEF Reduction%", value: "40", source: "https://zzz.gachabase.net/agents/1031/nicole/release/1.6.0/7036823?lang=en-cn" },
    { label: "Additional Ability: Ether DMG +25%", stat: "Ether DMG", value: "25", source: "https://zzz.gachabase.net/agents/1031/nicole/release/1.6.0/7036823?lang=en-cn" },
  ],
  Lighter: [
    { label: "Fire RES −15%", stat: "Fire RES Reduction%", value: "15", source: "https://zzz.gachabase.net/agents/1161/lighter/release" },
    { label: "Ice RES −15%", stat: "Ice RES Reduction%", value: "15", source: "https://zzz.gachabase.net/agents/1161/lighter/release" },
    { label: "Elation: Fire DMG +25% (20 stacks)", stat: "Fire DMG", value: "25", source: "https://zzz.gachabase.net/agents/1161/lighter/release" },
    { label: "Elation: Ice DMG +25% (20 stacks)", stat: "Ice DMG", value: "25", source: "https://zzz.gachabase.net/agents/1161/lighter/release" },
    { label: "M2 Red Scarf: Target Stun DMG Multiplier +25%", stat: "Stun DMG Multiplier%", value: "25", source: "https://www.prydwen.gg/zenless/characters/lighter", mindscape: 2 },
  ],
  Lucia: [
    { label: "Additional Ability: CRIT DMG +30%", stat: "Crit DMG", value: "30", source: "https://zzz.gachabase.net/agents/1451/lucia/release/2.3.0/10706805?lang=en" },
    { label: "Dreamer's Nursery Rhyme: Squad DMG +20%", stat: "DMG%", value: "20", source: "https://zzz.gachabase.net/agents/1451/lucia/release/3.4.0/20966653?lang=en" },
  ],
  Ellen: [
    { label: "M1 Flash Freeze: CRIT Rate +12% (6 stacks)", stat: "Crit Rate", value: "12", source: "https://zzz.gachabase.net/agents/1191/ellen/release?lang=en", mindscape: 1, selfOnly: true },
  ],
  "Jane Doe": [
    { label: "M6 Passion State: CRIT Rate +20%", stat: "Crit Rate", value: "20", source: "https://zzz.gachabase.net/agents/1261/jane/release/1.1.0/4073383?lang=en", mindscape: 6, selfOnly: true },
    { label: "M6 Passion State: CRIT DMG +40%", stat: "Crit DMG", value: "40", source: "https://zzz.gachabase.net/agents/1261/jane/release/1.1.0/4073383?lang=en", mindscape: 6, selfOnly: true },
  ],
  Lycaon: [
    { label: "Additional Ability: Stun DMG Multiplier +35%", stat: "Stun DMG Multiplier%", value: "35", source: "https://zzz.gachabase.net/agents/1141/lycaon/creator/2.6.12/13707906?branch=release&lang=en" },
    { label: "Core Passive: Ice RES −25%", stat: "Ice RES Reduction%", value: "25", source: "https://zzz.gachabase.net/agents/1141/lycaon/creator/2.6.12/13707906?branch=release&lang=en" },
    { label: "Core Passive: Other Attribute DMG taken +30%", stat: "Other Attribute DMG Taken%", value: "30", source: "https://zzz.gachabase.net/agents/1141/lycaon/creator/2.6.12/13707906?branch=release&lang=en" },
  ],
  Roxy: [
    { label: "M2 Clocking Out Myth: Target Stun DMG Multiplier +30%", stat: "Stun DMG Multiplier%", value: "30", source: "https://zzz.gachabase.net/agents/1621/roxy/release/3.2.0/18761130?lang=en", mindscape: 2 },
  ],
  Qingyi: [
    { label: "Core Passive: Stun DMG Multiplier +80% (20 stacks)", stat: "Stun DMG Multiplier%", value: "80", source: "https://zzz.gachabase.net/agents/1251/qingyi/release?lang=en-US" },
    { label: "M2: Core Passive Stun Multiplier +28% (20 stacks)", stat: "Stun DMG Multiplier%", value: "28", source: "https://zzz.gachabase.net/agents/1251/qingyi/release?lang=en-US", mindscape: 2 },
  ],
  Norma: [
    { label: "Additional Ability: Stun DMG Multiplier +30% (10 stacks)", stat: "Stun DMG Multiplier%", value: "30", source: "https://zzz.gachabase.net/agents/1571/norma/release/3.0.0?lang=en" },
    { label: "M2: Stun DMG Multiplier +30% more (10 stacks)", stat: "Stun DMG Multiplier%", value: "30", source: "https://zzz.gachabase.net/agents/1571/norma/release/3.0.0?lang=en", mindscape: 2 },
  ],
  "Ju Fufu": [
    { label: "Chain Attack: Stun DMG Multiplier +35% (30s)", stat: "Stun DMG Multiplier%", value: "35", source: "https://zzz.gachabase.net/agents/1391/ju-fufu/release/3.4.0/20966653?lang=en" },
  ],
  Rina: [
    { label: "Squad PEN Ratio +15.6% (base build estimate)", stat: "PEN Ratio", value: "15.6", source: "https://zzz.gachabase.net/agents/1211/rina/release/3.2.0/18404427?lang=en" },
    { label: "Additional Ability: Electric DMG +10%", stat: "Electric DMG", value: "10", source: "https://zzz.gachabase.net/agents/1211/rina/release/3.2.0/18404427?lang=en" },
  ],
  "Nangong Yu": [
    { label: "Squad ATK +50", stat: "ATK", value: "50", source: "https://zzz.gachabase.net/agents/1511/nangong-yu/release?branch=release&lang=en" },
  ],
  Dialyn: [
    { label: "Additional Ability: Squad DMG +40%", stat: "DMG%", value: "40", source: "https://zzz.gachabase.net/agents/1481/dialyn/release?lang=en" },
    { label: "Core Passive: Stun DMG Multiplier +30%", stat: "Stun DMG Multiplier%", value: "30", source: "https://zzz.gachabase.net/agents/1481/dialyn/release?lang=en" },
    { label: "Additional Ability: M1 Boundless Hospitality: squad ignores 15% All-Attribute RES (Overwhelmingly Positive)", stat: "Target RES Reduction%", value: "15", source: "https://zzz.gachabase.net/agents/1481/dialyn/release?lang=en", mindscape: 1 },
    { label: "M2 24/7 Hotline: Stun DMG Multiplier +20% (Malicious Complaint)", stat: "Stun DMG Multiplier%", value: "20", source: "https://www.zzz-build.com/agents/dialyn/skills", mindscape: 2 },
    { label: "M2 24/7 Hotline: squad DMG +15% vs Malicious Complaint targets", stat: "DMG%", value: "15", source: "https://www.zzz-build.com/agents/dialyn/skills", mindscape: 2 },
    { label: "Additional Ability: M4 The Past Never Fades: Dialyn ATK +500 (Overwhelmingly Positive)", stat: "ATK", value: "500", source: "https://zzz.gachabase.net/agents/1481/dialyn/release?lang=en", mindscape: 4, selfOnly: true },
  ],
  Soukaku: [
    { label: "Quick Assist ATK +1,000 (maximum)", stat: "ATK", value: "1000", source: "https://zzz.gachabase.net/agents/1131/soukaku/release/3.4.0/20966653?lang=en" },
    { label: "Additional Ability: Ice DMG +20%", stat: "Ice DMG", value: "20", source: "https://zzz.gachabase.net/agents/1131/soukaku/release/3.4.0/20966653?lang=en" },
  ],
  Zhao: [
    { label: "Squad ATK +1,000", stat: "ATK", value: "1000", source: "https://zzz.gachabase.net/agents/1341/zhao/release?lang=en" },
    { label: "Additional Ability: Squad DMG +10% base", stat: "DMG%", value: "10", source: "https://zzz.gachabase.net/agents/1341/zhao/release?lang=en" },
  ],
  Sunna: [
    { label: "Squad ATK +1,050 (maximum)", stat: "ATK", value: "1050", source: "https://zzz.gachabase.net/agents/1491/sunna/release?branch=release&lang=en" },
    { label: "Additional Ability: Stun DMG Multiplier +30% (Ether Veil)", stat: "Stun DMG Multiplier%", value: "30", source: "https://zzz.gachabase.net/agents/1491/sunna/release?branch=release&lang=en", requiresEtherVeil: true, requiresEtherVeilFrom: "Sunna" },
    { label: "M2: Squad ATK +10% during Ether Veil", stat: "ATK%", value: "10", source: "https://zzz.gachabase.net/agents/1491/sunna/release?branch=release&lang=en", mindscape: 2, requiresEtherVeil: true, requiresEtherVeilFrom: "Sunna" },
    { label: "M4: Squad DMG +18% after Ultimate", stat: "DMG%", value: "18", source: "https://zzz.gachabase.net/agents/1491/sunna/release?branch=release&lang=en", mindscape: 4 },
  ],
  Cissia: [
    { label: "Additional Ability: Squad CRIT DMG +40%", stat: "Crit DMG", value: "40", source: "https://zzz.gachabase.net/agents/1521/cissia/release/3.2.0/18404427?lang=en-us" },
    { label: "Ether Veil: Cold-Blooded · Squad CRIT DMG +5%", stat: "Crit DMG", value: "5", source: "https://zzz.gachabase.net/agents/1521/cissia/release/3.2.0/18404427?lang=en-us", requiresEtherVeil: true, requiresEtherVeilFrom: "Cissia" },
    { label: "Additional Ability: Cissia's own CRIT DMG +10% (with Venom)", stat: "Crit DMG", value: "10", source: "https://www.icy-veins.com/zenless-zone-zero/cissia-profile-skills-mindscapes", selfOnly: true },
    { label: "Core Passive: Corrode Bone CRIT Rate +6% x3 stacks (self)", stat: "Crit Rate", value: "18", source: "https://www.icy-veins.com/zenless-zone-zero/cissia-profile-skills-mindscapes", selfOnly: true },
    { label: "Core Passive: squad Electric DMG ignores DEF (6% base, +1% per 0.12 Energy Regen above 1.4, max 25%; edit value)", stat: "Target DEF Reduction%", value: "6", source: "https://www.icy-veins.com/zenless-zone-zero/cissia-profile-skills-mindscapes" },
    { label: "M1 Traveler and Prey: Core Passive DEF ignore x1.4 (+40% of base 6%)", stat: "Target DEF Reduction%", value: "2.4", source: "https://www.icy-veins.com/zenless-zone-zero/cissia-profile-skills-mindscapes", mindscape: 1 },
    { label: "M1 Traveler and Prey: squad ignores 5% Electric RES", stat: "Electric RES Reduction%", value: "5", source: "https://www.icy-veins.com/zenless-zone-zero/cissia-profile-skills-mindscapes", mindscape: 1 },
  ],
  Seth: [
    { label: "Shielded agent Anomaly Proficiency +100", stat: "Anomaly Proficiency", value: "100", source: "https://zzz.gachabase.net/agents/1271/seth/release/2.7.0/14634631" },
  ],
  Trigger: [
    { label: "Core Passive: Stun DMG Multiplier +35% (works while unstunned)", stat: "Stun DMG Multiplier%", value: "35", source: "https://zzz.gachabase.net/agents/1361/trigger/release?lang=eng", appliesWhileUnstunned: true },
    { label: "M1 Sharpened Senses: Stun DMG Multiplier +20% (works while unstunned)", stat: "Stun DMG Multiplier%", value: "20", source: "https://www.prydwen.gg/zenless/characters/trigger", mindscape: 1, appliesWhileUnstunned: true },
    { label: "M2 Ether Vision: Hunter's Gaze squad CRIT DMG +24% (4 stacks x 6%)", stat: "Crit DMG", value: "24", source: "https://www.prydwen.gg/zenless/characters/trigger", mindscape: 2 },
  ],
  Robin: [
    { label: "Guardian Aria: Squad DMG +20%", stat: "DMG%", value: "20", source: "https://zzz.gachabase.net/agents/1661/robin/release?lang=en" },
    { label: "Additional Ability: Stun agent ATK +800", stat: "ATK", value: "800", source: "https://zzz.gachabase.net/agents/1661/robin/release?lang=en" },
  ],
  Yuzuha: [
    { label: "Squad ATK +1,200 (maximum)", stat: "ATK", value: "1200", source: "https://zzz.gachabase.net/agents/1411/yuzuha/release?lang=en-us" },
    { label: "Tanuki Wish: Squad DMG +15%", stat: "DMG%", value: "15", source: "https://zzz.gachabase.net/agents/1411/yuzuha/release?lang=en-us" },
    { label: "M1 Sweet Scare: target All-Attribute RES -10%", stat: "Target RES Reduction%", value: "10", source: "https://zzz.gachabase.net/agents/1411/yuzuha/release?lang=en-us", mindscape: 1 },
    { label: "M2: Squad DMG +15% after EX Special / Ultimate (40s)", stat: "DMG%", value: "15", source: "https://zzz.gachabase.net/agents/1411/yuzuha/release?lang=en-us", mindscape: 2 },
  ],
  "Pan Yinhu": [
    { label: "Quick Assist: Sheer Force +540 (maximum)", stat: "Sheer Force", value: "540", source: "https://zzz.gachabase.net/agents/1421/pan-yinhu/release?lang=zh" },
    { label: "Additional Ability: Target takes +20% DMG", stat: "DMG Taken%", value: "20", source: "https://zzz.gachabase.net/agents/1421/pan-yinhu/release?lang=zh" },
  ],
};

const additionalAbilityRules: Record<string, AdditionalAbilityRule> = {
  Alice: { requirement: "Another Anomaly or Support agent", specialties: ["Anomaly", "Support"], source: "https://zzz.gachabase.net/agents/1401/alice/release/3.4.0/20966653?lang=en" },
  Anby: { requirement: "Another agent with the same element or faction", sameElement: true, sameFaction: true, source: "https://zzz.gachabase.net/agents/1011/anby/beta" },
  "Anby: Soldier 0": { requirement: "Another Stun or Support agent", specialties: ["Stun", "Support"], source: "https://zzz.gachabase.net/agents/1381/soldier-0-anby/creator/2.3.12/10853573?lang=en" },
  Anton: { requirement: "Another agent with the same element or faction", sameElement: true, sameFaction: true, source: "https://zzz.gachabase.net/agents/1111/anton/release/3.2.0/18761130" },
  Aria: { requirement: "Another Stun, Support, or Anomaly agent, or an agent from the same faction", specialties: ["Stun", "Support", "Anomaly"], sameFaction: true, source: "https://zzz.gachabase.net/diff/agents/1501/aria?cur=release_3.1.0_17833330&prev=release_3.0.0_17756109" },
  "Astra Yao": { requirement: "Another Attack, Anomaly, or Rupture agent", specialties: ["Attack", "Anomaly", "Rupture"], source: "https://zzz.gachabase.net/agents/1311/astra-yao/beta/3.5.0/20863416?lang=en" },
  Banyue: { requirement: "Another Support or Stun agent", specialties: ["Support", "Stun"], source: "https://zzz.gachabase.net/agents/1471/banyue/creator/2.4.12/11871755?lang=en-us" },
  Ben: { requirement: "Another agent with the same element or faction", sameElement: true, sameFaction: true, source: "https://zzz.gachabase.net/agents/1121/ben/beta" },
  Billy: { requirement: "Another agent with the same element or faction", sameElement: true, sameFaction: true, source: "https://zzz.gachabase.net/agents/1081/billy/release?branch=release&lang=en" },
  "Billy - Starlight": { requirement: "Another Stun, Defense, or Support agent", specialties: ["Stun", "Defense", "Support"], source: "https://zzz.gachabase.net/agents/1531/starlight-billy/release?lang=en" },
  Burnice: { requirement: "Another Anomaly agent or an agent from the same faction", specialties: ["Anomaly"], sameFaction: true, source: "https://zzz.gachabase.net/agents/1171/burnice/release/1.2.0/4082247?branch=release&lang=en-US" },
  Caesar: { requirement: "Another agent who can activate Defensive Assist, or an agent from the same faction", anyTeammate: true, sameFaction: true, source: "https://zzz.gachabase.net/agents/1071/caesar/release?lang=en-us" },
  Cissia: { requirement: "Another Stun agent or an agent with the same element", specialties: ["Stun"], sameElement: true, source: "https://zzz.gachabase.net/agents/1521/cissia/release/3.2.0/18761130" },
  Claret: { requirement: "Another Stun or Armorer agent, or an agent with the same element", specialties: ["Stun", "Armorer"], sameElement: true, source: "https://zzz.gachabase.net/diff/agents/1611/claret?cur=release_3.2.0_18761130&lang=en&prev=creator_3.2.12_18461906" },
  Corin: { requirement: "Another agent with the same element or faction", sameElement: true, sameFaction: true, source: "https://zzz.gachabase.net/agents/1061/corin/release?lang=en-US" },
  Dialyn: { requirement: "Another Attack or Rupture agent", specialties: ["Attack", "Rupture"], source: "https://zzz.gachabase.net/agents/1481/dialyn/release?lang=en" },
  Ellen: { requirement: "Another Stun agent, or an agent with the same element or faction", specialties: ["Stun"], sameElement: true, sameFaction: true, source: "https://zzz.gachabase.net/agents/1191/ellen/release/2.4.0/11588599" },
  Evelyn: { requirement: "Another Stun or Support agent", specialties: ["Stun", "Support"], source: "https://zzz.gachabase.net/agents/1321/evelyn/release/1.5.0/6485932" },
  Grace: { requirement: "Another Anomaly agent, or an agent with the same element or faction", specialties: ["Anomaly"], sameElement: true, sameFaction: true, source: "https://zzz.gachabase.net/agents/1181/grace/beta/3.0.4/16012339" },
  Harumasa: { requirement: "Another Stun or Anomaly agent", specialties: ["Stun", "Anomaly"], source: "https://zzz.gachabase.net/agents/1201/harumasa/release/3.3.0/20245314?lang=en-gb" },
  Hugo: { requirement: "Another Stun agent or an agent with the same element", specialties: ["Stun"], sameElement: true, source: "https://zzz.gachabase.net/agents/1291/hugo/beta" },
  "Jane Doe": { requirement: "Another Anomaly agent or an agent from the same faction", specialties: ["Anomaly"], sameFaction: true, source: "https://zzz.gachabase.net/agents/1261/jane/release/1.7.0/7403777?lang=en-us" },
  "Ju Fufu": { requirement: "Another Attack or Rupture agent", specialties: ["Attack", "Rupture"], source: "https://zzz.gachabase.net/agents/1391/ju-fufu/release/3.4.0/20966653?lang=en" },
  Kafka: { requirement: "Another Support or Anomaly agent", specialties: ["Support", "Anomaly"], source: "https://zzz.gachabase.net/diff/agents/1651/kafka?branch=creator&cur=creator_3.4.12_20779791&lang=en" },
  Koleda: { requirement: "Another Rupture or Armorer agent, or an agent with the same element or faction", specialties: ["Rupture", "Armorer"], sameElement: true, sameFaction: true, source: "https://zzz.gachabase.net/agents/1101/koleda/release?branch=release&lang=en" },
  Lighter: { requirement: "Another Attack agent or an agent from the same faction", specialties: ["Attack"], sameFaction: true, source: "https://zzz.gachabase.net/agents/1161/lighter/release" },
  Lucia: { requirement: "Another Rupture or Stun agent", specialties: ["Rupture", "Stun"], source: "https://zzz.gachabase.net/agents/1451/lucia/release/2.3.0/10989858?lang=en-US" },
  Lucy: { requirement: "Another Rupture agent, or an agent with the same element or faction", specialties: ["Rupture"], sameElement: true, sameFaction: true, source: "https://zzz.gachabase.net/agents/1151/lucy/creator" },
  Lycaon: { requirement: "Another Anomaly agent, or an agent with the same element or faction", specialties: ["Anomaly"], sameElement: true, sameFaction: true, source: "https://zzz.gachabase.net/agents/1141/lycaon/creator/2.6.12/13707906" },
  Manato: { requirement: "Another Support or Stun agent", specialties: ["Support", "Stun"], source: "https://zzz.gachabase.net/agents/1441/manato/release/2.3.0/10989858?lang=en" },
  Miyabi: { requirement: "Another Support or Anomaly agent, or an agent from the same faction", specialties: ["Support", "Anomaly"], sameFaction: true, source: "https://zzz.gachabase.net/agents/1091/miyabi/release?lang=eng" },
  "Nangong Yu": { requirement: "Another Anomaly agent or an agent from the same faction", specialties: ["Anomaly"], sameFaction: true, source: "https://zzz.gachabase.net/agents/1511/nangong-yu/beta/3.0.3/15825894?lang=en" },
  Nekomata: { requirement: "Another Support agent, or an agent with the same element or faction", specialties: ["Support"], sameElement: true, sameFaction: true, source: "https://zzz.gachabase.net/agents/1021/nekomata/release/3.2.0/18404427?lang=en" },
  Nicole: { requirement: "Another agent with the same element or faction", sameElement: true, sameFaction: true, source: "https://zzz.gachabase.net/agents/1031/nicole/beta?lang=eng" },
  Norma: { requirement: "Another Attack or Rupture agent, or an agent from the same faction", specialties: ["Attack", "Rupture"], sameFaction: true, source: "https://zzz.gachabase.net/agents/1571/norma/release/3.0.0?lang=en" },
  "Orphie & Magus": { requirement: "Another Stun or Support agent", specialties: ["Stun", "Support"], source: "https://zzz.gachabase.net/agents/1301/orphie-magus/release/3.2.0/18404427?lang=en-us" },
  "Pan Yinhu": { requirement: "Another Rupture agent or an agent from the same faction", specialties: ["Rupture"], sameFaction: true, source: "https://zzz.gachabase.net/agents/1421/pan-yinhu/release/2.5.0/12706998?lang=en" },
  Phoenix: { requirement: "Another Anomaly agent or an agent from the same faction", specialties: ["Anomaly"], sameFaction: true, source: "https://zzz.gachabase.net/diff/agents/1641/phoenix?cur=beta_3.3.4_19281144&lang=en" },
  Piper: { requirement: "Another Anomaly agent, or an agent with the same element or faction", specialties: ["Anomaly"], sameElement: true, sameFaction: true, source: "https://zzz.gachabase.net/agents/1281/piper/release" },
  Promeia: { requirement: "Another Anomaly or Support agent", specialties: ["Anomaly", "Support"], source: "https://zzz.gachabase.net/agents/1541/promeia/release?branch=release&lang=en" },
  Pulchra: { requirement: "Another Attack or Rupture agent, or an agent from the same faction", specialties: ["Attack", "Rupture"], sameFaction: true, source: "https://zzz.gachabase.net/agents/1351/pulchra/release/2.6.0/14028417?lang=en" },
  Pyrois: { requirement: "Another Stun or Support agent", specialties: ["Stun", "Support"], source: "https://zzz.gachabase.net/agents/1551/pyrois/beta/3.0.4/16012339" },
  Qingyi: { requirement: "Another Attack agent or an agent from the same faction", specialties: ["Attack"], sameFaction: true, source: "https://zzz.gachabase.net/agents/1251/qingyi/release/1.2.0/4082247?lang=en-US" },
  Remielle: { requirement: "Another Anomaly agent or an agent from the same faction", specialties: ["Anomaly"], sameFaction: true, source: "https://zzz.gachabase.net/agents/1581/remielle/release/3.1.0/18626312?lang=en" },
  Rina: { requirement: "Another agent with the same element or faction", sameElement: true, sameFaction: true, source: "https://zzz.gachabase.net/agents/1211/rina/beta/2.8.2/14741525" },
  Robin: { requirement: "Another Armorer or Stun agent", specialties: ["Armorer", "Stun"], source: "https://zzz.gachabase.net/agents/1661/robin/beta/3.4.1/19834130?lang=eng" },
  Roxy: { requirement: "Another Attack, Rupture, or Armorer agent", specialties: ["Attack", "Rupture", "Armorer"], source: "https://zzz.gachabase.net/agents/1621/roxy/creator?lang=en" },
  Seed: { requirement: "Another Attack agent", specialties: ["Attack"], source: "https://zzz.gachabase.net/agents/1461/seed/beta/2.2.2/9531444?lang=en-us" },
  Seth: { requirement: "Another agent with the same element or faction", sameElement: true, sameFaction: true, source: "https://zzz.gachabase.net/agents/1271/seth/release/3.0.0/16229018" },
  Severian: { requirement: "Another Support or Stun agent, or an agent from the same faction", specialties: ["Support", "Stun"], sameFaction: true, source: "https://zzz.gachabase.net/diff/agents/1631/severian?cur=release_3.3.0_19696643&lang=en&prev=creator_3.3.12_19634983" },
  Sigrid: { requirement: "Another Support or Stun agent", specialties: ["Support", "Stun"], source: "https://zzz.gachabase.net/diff/agents/1591/sigrid?cur=beta_3.2.0_17775226&prev=beta_3.1.5_17516165" },
  "Soldier 11": { requirement: "Another agent with the same element or faction", sameElement: true, sameFaction: true, source: "https://zzz.gachabase.net/agents/1041/soldier-11/release/1.6.0/6898738?branch=release&lang=en" },
  Soukaku: { requirement: "Another agent with the same element or faction", sameElement: true, sameFaction: true, source: "https://zzz.gachabase.net/agents/1131/soukaku/release/3.4.0/20966653?lang=en" },
  Sunbringer: { requirement: "Another Stun, Defense, or Armorer agent", specialties: ["Stun", "Defense", "Armorer"], source: "https://zzz.gachabase.net/agents/1601/sunbringer/beta/3.4.4/20528983?lang=en-gb" },
  Sunna: { requirement: "Another Attack agent or an agent from the same faction", specialties: ["Attack"], sameFaction: true, source: "https://zzz.gachabase.net/agents/1491/1491/beta/2.6.2/13283603?lang=en" },
  Trigger: { requirement: "Another Attack agent or an agent with the same element", specialties: ["Attack"], sameElement: true, source: "https://zzz.gachabase.net/agents/1361/trigger/beta/2.5.2/12323125?lang=en" },
  Velina: { requirement: "Another Anomaly agent or an agent with the same element", specialties: ["Anomaly"], sameElement: true, source: "https://zzz.gachabase.net/agents/1561/1561/beta/3.0.2/15586210" },
  Vivian: { requirement: "Another Anomaly agent or an agent with the same element", specialties: ["Anomaly"], sameElement: true, source: "https://zzz.gachabase.net/diff/agents/1331/vivian?cur=beta_3.4.3_20266797&prev=beta_3.4.3_20233037" },
  Yanagi: { requirement: "Another Anomaly agent or an agent with the same element", specialties: ["Anomaly"], sameElement: true, source: "https://zzz.gachabase.net/agents/1221/yanagi/release" },
  "Ye Shunguang": { requirement: "Another Support or Defense agent", specialties: ["Support", "Defense"], source: "https://zzz.gachabase.net/agents/1431/ye-shunguang/beta/2.5.4/12625204?lang=en" },
  Yidhari: { requirement: "Another Stun or Support agent", specialties: ["Stun", "Support"], source: "https://zzz.gachabase.net/agents/1051/yidhari/beta" },
  Yixuan: { requirement: "Another Stun or Support agent", specialties: ["Stun", "Support"], source: "https://zzz.gachabase.net/agents/1371/yixuan/beta/2.0.4/8354157?lang=en" },
  Yuzuha: { requirement: "Another Anomaly agent or an agent from the same faction", specialties: ["Anomaly"], sameFaction: true, source: "https://zzz.gachabase.net/agents/1411/yuzuha/release?lang=eng" },
  Zhao: { requirement: "Another Attack, Anomaly, or Support agent", specialties: ["Attack", "Anomaly", "Support"], source: "https://zzz.gachabase.net/agents/1341/zhao/beta/2.8.3/14894963?lang=en" },
  "Zhu Yuan": { requirement: "Another Support agent or an agent from the same faction", specialties: ["Support"], sameFaction: true, source: "https://zzz.gachabase.net/agents/1241/zhu-yuan/release/1.3.0/4626751?lang=en" },
};

// These agents are affiliated with Roscaelifer's departments or city factions.
// Faction-based Additional Abilities treat those branches as one shared faction.
const roscaeliferFactionGroup = new Set(["Sunbringer", "Velina", "Norma", "Sigrid", "Claret", "Roxy"]);

const standardStatNames = [
  "HP", "ATK", "DEF", "Impact", "Crit Rate", "Crit DMG",
  "Anomaly Proficiency", "Anomaly Mastery", "Anomaly Mastery%", "Energy Regen", "Impact%", "PEN", "PEN Ratio",
];
const customBuffStatOptions = [
  "HP", "HP%", "ATK", "ATK%", "DEF", "DEF%", "Impact", "Crit Rate", "Crit DMG",
  "Anomaly Proficiency", "Anomaly Mastery", "Energy Regen", "PEN", "PEN Ratio",
  "DMG%", "Basic DMG%", "Physical DMG", "Fire DMG", "Ice DMG", "Electric DMG", "Ether DMG", "Wind DMG",
  "Sheer Force", "Laceration DMG", "Stun DMG Multiplier%",
];
const driveTwoPieceCategoryEffects: Record<string, { description: string; stat?: string; value?: string }> = {
  "ATK": { description: "ATK +10%", stat: "ATK%", value: "10" },
  "HP": { description: "HP +10%", stat: "HP%", value: "10" },
  "DEF": { description: "DEF +16%", stat: "DEF%", value: "16" },
  "CRIT Rate": { description: "CRIT Rate +8%", stat: "Crit Rate", value: "8" },
  "CRIT DMG": { description: "CRIT DMG +16%", stat: "Crit DMG", value: "16" },
  "Anomaly Proficiency": { description: "Anomaly Proficiency +30", stat: "Anomaly Proficiency", value: "30" },
  "Anomaly Mastery": { description: "Anomaly Mastery +8%", stat: "Anomaly Mastery%", value: "8" },
  "PEN Ratio": { description: "PEN Ratio +8%", stat: "PEN Ratio", value: "8" },
  "Energy Regen": { description: "Energy Regen +20%", stat: "Energy Regen", value: "20" },
  "Impact": { description: "Impact +6%", stat: "Impact%", value: "6" },
  "Physical DMG": { description: "Physical DMG +10%", stat: "Physical DMG", value: "10" },
  "Fire DMG": { description: "Fire DMG +10%", stat: "Fire DMG", value: "10" },
  "Ice DMG": { description: "Ice DMG +10%", stat: "Ice DMG", value: "10" },
  "Electric DMG": { description: "Electric DMG +10%", stat: "Electric DMG", value: "10" },
  "Ether DMG": { description: "Ether DMG +10%", stat: "Ether DMG", value: "10" },
  "Wind DMG": { description: "Wind DMG +10%", stat: "Wind DMG", value: "10" },
  "Basic Attack DMG": { description: "Basic Attack DMG +15%" },
  "Aftershock / Dash Attack DMG": { description: "Aftershock and Dash Attack DMG +15%" },
  "Daze": { description: "Daze +6%" },
  "Shield Effect": { description: "Shield Effect +15%" },
};
const driveSubstatOptions = [
  "", "HP", "HP%", "ATK", "ATK%", "DEF", "DEF%",
  "Crit Rate", "Crit DMG", "Anomaly Proficiency", "PEN",
];
const driveSubstatBaseValues: Record<string, number> = {
  HP: 112, "HP%": 3, ATK: 19, "ATK%": 3, DEF: 15, "DEF%": 4.8,
  "Crit Rate": 2.4, "Crit DMG": 4.8, "Anomaly Proficiency": 9, PEN: 9,
};
const percentageDriveSubstats = new Set(["HP%", "ATK%", "DEF%", "Crit Rate", "Crit DMG"]);
const baseElementBySpecialAttribute: Record<string, string> = {
  "Genesis Flare": "Fire",
  "Honed Edge": "Physical",
  "Auric Ink": "Ether",
};
const baseElementForAttribute = (element: string) => baseElementBySpecialAttribute[element] ?? element;
const elementDamageStatAliases = (stat: string) => {
  const element = stat.endsWith(" DMG") ? stat.slice(0, -4) : "";
  const baseElement = baseElementForAttribute(element);
  return element ? [...new Set([stat, ...Object.entries(baseElementBySpecialAttribute).filter(([, base]) => base === baseElement).map(([alias]) => `${alias} DMG`)])] : [stat];
};
const driveElementNames = ["Physical", "Fire", "Ice", "Electric", "Ether", "Wind"];
const driveMainStatOptions: Record<number, string[]> = {
  0: ["HP"],
  1: ["ATK"],
  2: ["DEF"],
  3: ["HP%", "ATK%", "DEF%", "Crit Rate", "Crit DMG", "Anomaly Proficiency"],
  4: ["HP%", "ATK%", "DEF%", "PEN Ratio", "Elemental DMG%"],
  5: ["HP%", "ATK%", "DEF%", "Anomaly Mastery", "Energy Regen", "Impact%"],
};
const driveMainStatValues: Record<string, number> = {
  HP: 2200, ATK: 316, DEF: 184,
  "HP%": 30, "ATK%": 30, "DEF%": 48,
  "Crit Rate": 24, "Crit DMG": 48, "Anomaly Proficiency": 92,
  "PEN Ratio": 24, "Anomaly Mastery": 30, "Energy Regen": 60, "Impact%": 18,
};
const driveMainStatCap = (stat: string): number | undefined => stat === "Elemental DMG%" ? 30 : driveMainStatValues[stat];
// Imported discs sometimes arrive at level-0 values (1/4 of max) or as raw 0.01%-unit numbers; bring them to the S-rank Lv.15 cap.
const capImportedMainStat = (stat: string, value: number) => {
  const cap = driveMainStatCap(stat);
  if (!cap) return value;
  if (!Number.isFinite(value) || value <= 0) return cap;
  if (Math.abs(value * 4 - cap) < cap * 0.02) return cap;
  return Math.min(value, cap);
};
const importedBuildSortOptions = [{ id: "RECENT", label: "Recently imported" }, { id: "OLDEST", label: "Oldest first" }, { id: "AGENT_AZ", label: "Agent A–Z" }, { id: "AGENT_ZA", label: "Agent Z–A" }, { id: "MINDSCAPE_HIGH", label: "Mindscape high → low" }, { id: "MINDSCAPE_LOW", label: "Mindscape low → high" }] as const;
type ImportedBuildSort = typeof importedBuildSortOptions[number]["id"];
const importedBuildTimestamp = (build: { id: string }) => Number(build.id.match(/-(\d{13})-\d+$/)?.[1]) || 0;
const importedBuildMindscapeNumber = (build: { mindscape: string }) => Number(String(build.mindscape).replace(/\D/g, "")) || 0;
const normalizeImportedBuildMainStats = (build: SavedCharacterBuild): SavedCharacterBuild => {
  if (!isEnkaImportedBuild(build)) return build;
  const discMainStats = build.discMainStats.map((item, slot) => {
    if (!driveMainStatOptions[slot]?.includes(item.stat)) {
      const fixedStat = ["HP", "ATK", "DEF"][slot] ?? "";
      return { stat: fixedStat, value: fixedStat ? String(driveMainStatValues[fixedStat]) : "" };
    }
    const value = Number(item.value);
    // Earlier importer versions stored Enka's 0.01%-unit Electric DMG base value directly.
    if (item.stat === "Elemental DMG%" && value > 100 && value <= 10000) return { ...item, value: String(Number((value / (value <= 1000 ? 25 : 100)).toFixed(2))) };
    if (item.stat && Number.isFinite(value)) { const capped = String(capImportedMainStat(item.stat, value)); return capped === item.value ? item : { ...item, value: capped }; }
    return item;
  });
  return discMainStats.every((item, index) => item.stat === build.discMainStats[index]?.stat && item.value === build.discMainStats[index]?.value)
    ? build
    : { ...build, discMainStats };
};

const damageTypes = [
  "Direct DMG", "Critical DMG", "Anomaly DMG", "Disorder DMG",
  "Vortex DMG", "Sheer Force", "Laceration DMG", "Additional DMG",
];

const buffInputDefinitions = [
  { stat: "HP", label: "Flat HP", unit: "" }, { stat: "HP%", label: "HP%", unit: "%" },
  { stat: "ATK", label: "Flat ATK", unit: "" }, { stat: "ATK%", label: "ATK%", unit: "%" },
  { stat: "DEF", label: "Flat DEF", unit: "" }, { stat: "DEF%", label: "DEF%", unit: "%" },
  { stat: "Impact", label: "Impact", unit: "" }, { stat: "Crit Rate", label: "Crit Rate", unit: "%" },
  { stat: "Crit DMG", label: "Crit DMG", unit: "%" },
  { stat: "Anomaly Proficiency", label: "Anomaly Proficiency", unit: "" },
  { stat: "Anomaly Mastery", label: "Anomaly Mastery", unit: "" },
  { stat: "Energy Regen", label: "Energy Regen", unit: "%" },
  { stat: "PEN", label: "PEN", unit: "" }, { stat: "PEN Ratio", label: "PEN Ratio", unit: "%" },
];

const dpsClasses: AgentClass[] = [
  "Attack", "Anomaly", "Rupture", "Armorer",
];

const supportClasses: AgentClass[] = [
  "Support", "Defense", "Stun",
];

function formatStatValue(value: string | number): string {
  if (value === "") return "";
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? String(Number(Math.max(0, numericValue).toFixed(1))) : "";
}

function formatEnergyRegen(value: string | number): string {
  if (value === "") return "";
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return "";
  const truncatedValue = Math.trunc((Math.max(0, numericValue) + Number.EPSILON) * 100) / 100;
  return truncatedValue.toFixed(2);
}

function statUnit(stat: string): string {
  return ["HP", "ATK", "DEF", "Impact", "Anomaly Proficiency", "PEN", "Sheer Force"].includes(stat) ? "" : "%";
}

const FIGHT_LENGTH_SECONDS = 180; // one Deadly Assault boss fight
const FIGHT_RUNS_KEY = "zzz-damage-lab-fight-runs";
type FightTarget = { bossName: string; defense: number; resistance: number; element: string };
type FightRun = { id: string; name: string; teamDamage: number; teamDps: number; loopSeconds: number; target?: FightTarget & { defShare: number; parts?: Array<{ element: string; resistance: number; share: number; ignoresDef: boolean }> }; rotation?: Record<string, RotationStep[]>; teamId?: string };
const fightDefMultiplier = (defense: number) => 794 / (794 + Math.max(0, defense));
const fightResMultiplier = (resistance: number) => Math.max(0, 1 - resistance / 100);

type FightBoss = { id: string; resistances: Record<string, number>; values: Record<string, string> };
const fightBossFields = [["hp", "HP"], ["level", "Level"], ["defense", "DEF"], ["atk", "ATK"], ["impact", "Impact"], ["stunMultiplier", "Stun DMG %"], ["stunDuration", "Stun time (s)"]] as const;
const toFightBoss = (enemy: EnemyPreset): FightBoss => ({ id: enemy.id, resistances: enemy.resistances, values: Object.fromEntries(fightBossFields.map(([key]) => [key, enemy[key] === undefined ? "" : String(enemy[key])])) });

function FightSimulator({ activeRotationId, onUseRun, teams, teamId, onTeamChange, target, ruptureMembers, fightBoss, onBossChange, rows, loopSeconds, onLoopSecondsChange, defaultName }: { activeRotationId: string; onUseRun: (run: FightRun | null) => void; teams: Array<{ id: string; name: string; team: string[] }>; teamId: string; onTeamChange: (id: string) => void; target: FightTarget; ruptureMembers: string[]; fightBoss: FightBoss | null; onBossChange: (boss: FightBoss | null) => void; rows: Array<{ member: string; damage: number; hasBuild: boolean; steps: RotationStep[]; element: string }>; loopSeconds: string; onLoopSecondsChange: (value: string) => void; defaultName: string }) {
  const [runs, setRuns] = useState<FightRun[]>([]);
  const [runName, setRunName] = useState("");
  const [customBosses, setCustomBosses] = useState<EnemyPreset[]>([]);
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(window.localStorage.getItem(ENEMY_PRESETS_KEY) ?? "[]");
      if (Array.isArray(saved)) setCustomBosses(saved.map(normalizeEnemyPreset).filter((item): item is EnemyPreset => item !== null));
    } catch { /* Only built-in bosses are listed. */ }
  }, []);
  const bosses = [...customBosses, ...builtinEnemyPresets.filter((item) => item.rank?.trim().toUpperCase() === "S")];
  const boss = bosses.find((item) => item.id === fightBoss?.id);
  useEffect(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem(FIGHT_RUNS_KEY) ?? "[]");
      if (Array.isArray(stored)) setRuns(stored);
    } catch {}
  }, []);
  const storeRuns = (next: FightRun[]) => {
    setRuns(next);
    try { window.localStorage.setItem(FIGHT_RUNS_KEY, JSON.stringify(next)); } catch {}
  };

  const loop = Math.max(0, Number(loopSeconds) || 0);
  const loops = loop > 0 ? FIGHT_LENGTH_SECONDS / loop : 0;
  const agentRows = rows.map((row) => ({ ...row, fightDamage: row.damage * loops, dps: loop > 0 ? row.damage / loop : 0 }));
  const teamDamage = agentRows.reduce((sum, row) => sum + row.fightDamage, 0);
  const teamDps = teamDamage / FIGHT_LENGTH_SECONDS;
  const [compareBy, setCompareBy] = useState<"current" | "saved">("current");
  // Sheer damage ignores DEF, so only the rest of the team's damage is rescaled for it.
  const defShare = teamDamage > 0 ? agentRows.reduce((sum, row) => sum + (ruptureMembers.includes(row.member) ? 0 : row.fightDamage), 0) / teamDamage : 1;
  const resistanceFor = (element: string) => fightBoss ? Number(fightBoss.resistances[element]) || 0 : target.resistance;
  const resFactor = (element: string, savedResistance: number) => fightResMultiplier(savedResistance) > 0 ? fightResMultiplier(resistanceFor(element)) / fightResMultiplier(savedResistance) : 1;
  // Estimate a saved result against the current boss by swapping its DEF and RES multipliers.
  const shownRuns = runs.map((run) => {
    const saved = run.target;
    if (compareBy === "saved" || !saved) return { ...run, estimated: false };
    const defRatio = fightDefMultiplier(target.defense) / fightDefMultiplier(saved.defense);
    const factor = saved.parts
      ? saved.parts.reduce((sum, part) => sum + part.share * (part.ignoresDef ? 1 : defRatio) * resFactor(part.element, part.resistance), 0)
      : (saved.defShare * defRatio + 1 - saved.defShare) * resFactor(saved.element, saved.resistance); // results saved before per-agent elements
    return { ...run, teamDamage: run.teamDamage * factor, teamDps: run.teamDps * factor, estimated: Math.abs(factor - 1) > 0.00001 };
  });
  const bestDps = Math.max(0, ...shownRuns.map((run) => run.teamDps));
  const baseline = shownRuns[0]?.teamDps ?? 0;
  const format = (value: number) => Math.round(value).toLocaleString();

  return <div className="rotation-page">
    <section className="welcome-row">
      <div><h2>Deadly Assault fight</h2><p>Your current team rotation, repeated for {FIGHT_LENGTH_SECONDS} seconds.</p></div>
    </section>

    <section className="panel">
      <div className="fight-boss-row">
        <span className="enemy-portrait">{boss?.image ? <img key={boss.id} src={boss.image} alt={`${boss.name} icon`} onError={(event) => { event.currentTarget.style.display = "none"; }} /> : <span aria-hidden="true">✦</span>}</span>
        <label className="fight-boss-picker">Boss<SearchableSelect ariaLabel="Boss" value={boss?.id ?? ""} onChange={(value) => { const next = bosses.find((item) => item.id === value); onBossChange(next ? toFightBoss(next) : null); }} placeholder="Choose a boss" options={bosses.map((item) => ({ value: item.id, label: `${item.name} (Lv. ${item.level})`, icon: item.image }))} /></label>
      </div>
      {fightBoss && <h3 className="fight-boss-heading">Boss stats</h3>}
      {fightBoss && <div className="form-grid fight-boss-stats">{fightBossFields.map(([key, label]) => <label key={key}>{label}<NumberStepper type="number" min="0" step="1" value={fightBoss.values[key] ?? ""} onChange={(event) => onBossChange({ ...fightBoss, values: { ...fightBoss.values, [key]: event.target.value } })} /></label>)}</div>}
      {fightBoss && <>
        <p className="muted-note">Changes here only affect this fight page.{boss?.weaknesses?.length ? ` Weak to ${boss.weaknesses.join(", ")}.` : ""}</p>
        {boss && <button type="button" className="outline-button" onClick={() => onBossChange(toFightBoss(boss))}>Reset boss stats</button>}
      </>}
    </section>

    <section className="panel">
      <div className="team-rotation-summary-stats">
        <label>One rotation takes (seconds)<NumberStepper type="number" min="0" step="0.1" value={loopSeconds} onChange={(event) => onLoopSecondsChange(event.target.value)} placeholder="Enter time" /></label>
        <div className="team-rotation-stat"><span>All team damage</span><strong>{loop > 0 ? format(teamDamage) : "—"}</strong><small>{loop > 0 ? `${Number(loops.toFixed(2))} rotations in ${FIGHT_LENGTH_SECONDS}s` : "Enter the rotation time"}</small></div>
        <div className="team-rotation-stat"><span>Team DPS</span><strong>{loop > 0 ? format(teamDps) : "—"}</strong><small>All team damage ÷ {FIGHT_LENGTH_SECONDS}s</small></div>
      </div>
      {!rows.some((row) => row.steps.length > 0) && <p className="muted-note">Add actions on the Rotations page to simulate a fight.</p>}
    </section>

    <section className="panel">
      <div className="panel-heading"><h3>Damage by agent</h3></div>
      <div className="fight-table-wrap"><table className="fight-table">
        <thead><tr><th>Agent</th><th>One rotation</th><th>{FIGHT_LENGTH_SECONDS}s damage</th><th>DPS</th><th>Share</th></tr></thead>
        <tbody>{agentRows.map((row) => { const share = teamDamage > 0 ? row.fightDamage / teamDamage * 100 : 0; return <tr key={row.member}>
          <th scope="row">{row.member}{!row.hasBuild && <small>No build assigned</small>}</th>
          <td>{format(row.damage)}</td>
          <td>{loop > 0 ? format(row.fightDamage) : "—"}</td>
          <td>{loop > 0 ? format(row.dps) : "—"}</td>
          <td><div className="team-rotation-share-bar"><span style={{ width: `${Math.min(100, share)}%` }} /></div><small>{share.toFixed(1)}%</small></td>
        </tr>; })}</tbody>
      </table></div>
    </section>

    <section className="panel">
      <div className="panel-heading"><h3>DPS comparison</h3></div>
      <label className="fight-team-picker">Team<SearchableSelect ariaLabel="Team" value={teamId} onChange={onTeamChange} placeholder={teams.length ? "Choose a saved team" : "Save a team in Team Builder first"} options={teams.map((item) => ({ value: item.id, label: `${item.name}: ${item.team.filter(Boolean).join(", ")}` }))} /></label>
      <div className="fight-save-row">
        <input aria-label="Name for this result" value={runName} onChange={(event) => setRunName(event.target.value)} placeholder={defaultName} />
        <button type="button" className="green-button" disabled={teamDamage <= 0} onClick={() => { storeRuns([...runs, { id: `${Date.now()}`, name: runName.trim() || defaultName, teamDamage, teamDps, loopSeconds: loop, target: { ...target, defShare, parts: agentRows.map((row) => ({ element: row.element, resistance: resistanceFor(row.element), share: row.fightDamage / teamDamage, ignoresDef: ruptureMembers.includes(row.member) })) }, teamId: teamId || undefined, rotation: Object.fromEntries(rows.map((row) => [row.member, row.steps.map((step) => ({ ...step }))])) }]); setRunName(""); }}>Save this result</button>
      </div>
      {runs.length > 0 && <label className="fight-boss-picker">Compare saved results against<Select value={compareBy} onChange={(event) => setCompareBy(event.target.value === "saved" ? "saved" : "current")}><option value="current">The boss chosen now</option><option value="saved">The boss each was saved with</option></Select></label>}
      {activeRotationId && <p className="muted-note">This page is using the rotation saved with “{runs.find((run) => run.id === activeRotationId)?.name ?? "a removed result"}”. <button type="button" className="outline-button" onClick={() => onUseRun(null)}>Back to current rotation</button></p>}
      {runs.length === 0 ? <p className="muted-note">Save a result, change your team, mindscape or build, then save again. The first one saved counts as 100%.</p>
        : <ul className="fight-run-list">{shownRuns.map((run) => <li key={run.id}>
          <div className="fight-run-head"><strong>{run.name}</strong><span>{baseline > 0 ? (run.teamDps / baseline * 100).toFixed(2) : "0.00"}%</span></div>
          <div className="team-rotation-share-bar"><span style={{ width: `${bestDps > 0 ? run.teamDps / bestDps * 100 : 0}%` }} /></div>
          <div className="fight-run-head"><small>{run.estimated ? "≈ " : ""}{format(run.teamDps)} DPS, {format(run.teamDamage)} damage, {run.loopSeconds}s rotation. {run.target ? `Saved against ${run.target.bossName}` : "Saved before bosses were recorded, so it isn’t adjusted"}</small>{run.rotation && <button type="button" className="outline-button" disabled={activeRotationId === run.id} onClick={() => onUseRun(runs.find((item) => item.id === run.id) ?? null)}>{activeRotationId === run.id ? "Using this rotation" : "Use this rotation"}</button>}<button type="button" className="outline-button" aria-label={`Remove ${run.name}`} onClick={() => storeRuns(runs.filter((item) => item.id !== run.id))}>Remove</button></div>
        </li>)}</ul>}
    </section>
  </div>;
}

type TutorialStep = { page?: string; kicker: string; title: string; intro: string; points: string[] };
const TUTORIAL_SEEN_KEY = "zzz-damage-lab-tutorial-seen";
const tutorialSteps: TutorialStep[] = [
  { kicker: "WELCOME", title: "Welcome to ZZZ Damage Calcs", intro: "This optional tour shows what each page does and a good order to use them in. It takes about two minutes.", points: [
    "Use the sidebar on the left to switch pages (on a phone, tap ☰ at the top).",
    "Everything you enter is saved in this browser. There is no account to make.",
    "You can leave the tour at any time and reopen it later from the “? Tutorial” button at the top.",
  ] },
  { page: "Damage Calculator", kicker: "STEP 1 · DAMAGE CALCULATOR", title: "Calculate damage for one agent", intro: "This is the main page. Work down the panels from top to bottom.", points: [
    "Agent Configuration: choose your agent and their Mindscape.",
    "W-Engine & Disc Drives: pick an engine and its refinement, then your Disc Drive sets, main stats and substats.",
    "Three-Agent Team: add teammates. Their team buffs are applied for you.",
    "Enemy Configuration and Buffs: set the target and any extra bonuses.",
    "Damage Breakdown shows every factor in the result. Press SAVE CURRENT BUILD to keep the build for the other pages.",
  ] },
  { page: "Build Import", kicker: "STEP 2 · BUILD IMPORT", title: "Skip the typing: import your real builds", intro: "Bring in the agents and equipment shown on your in-game profile.", points: [
    "Enter your UID or profile link under “Import from UID or profile link”, then import.",
    "Only agents you display in your in-game showcase can be imported.",
    "Imported builds appear in the Imported builds list. Save the ones you want, or use SAVE ALL.",
    "Saved builds can then be picked in the Team Builder and Rotation pages.",
  ] },
  { page: "Team Builder", kicker: "STEP 3 · TEAM BUILDER", title: "Plan a three-agent squad", intro: "Put a team together and see how the members affect each other.", points: [
    "Choose up to three agents, then equip a W-Engine or assign one of your saved builds to each slot.",
    "Team Overview and Additional Ability Check show which agent abilities are active for this team.",
    "Combat Buffs and Character Buffs let you switch individual team effects on or off.",
    "You can also add a Bangboo. Press SAVE TEAM to store the team and load it again later.",
  ] },
  { page: "Agent Database", kicker: "STEP 4 · DATABASE", title: "Look things up", intro: "Browse the game data used by the calculator.", points: [
    "Tabs along the top: Agents, W-Engines, Disc Drives and Enemies.",
    "Search and filter each list. Star an entry to mark it as a favorite, and use Favorites only or Favorites first.",
    "Something missing, or want to test a new release? Add your own custom agent, W-Engine or Disc Drive.",
    "On the Enemies tab you can save targets and press USE IN CALCULATOR to load one.",
  ] },
  { page: "Rotations", kicker: "STEP 5 · ANALYSIS · ROTATIONS", title: "Estimate damage over a whole rotation", intro: "String several moves together and add up the damage.", points: [
    "Choose SINGLE CHARACTER or TEAM at the top. Team mode adds every teammate’s actions into one total with team DPS.",
    "Add actions from the agent’s move list. Each has a multiplier and a hit count, and you can attach buffs to a single action.",
    "Press SAVE ROTATION to keep it. You can also add your own custom moves.",
    "The Fight Simulator tab repeats your team rotation across a 180-second fight. Enter how long one rotation takes.",
  ] },
  { page: "Build Comparison", kicker: "STEP 6 · ANALYSIS · BUILD COMPARISON", title: "Compare builds side by side", intro: "See how much better one build is than another under the same target and rotation.", points: [
    "Use the capture buttons to snapshot your current setup into Build A and Build B.",
    "Choose a baseline. Every percentage in the report is measured against it.",
    "The page produces a comparison image you can preview and share.",
  ] },
  { page: "Announcements", kicker: "ANNOUNCEMENTS", title: "News and your own notes", intro: "Site updates show up here and as a banner at the top of the page.", points: [
    "Dismiss a banner with × and it stays hidden.",
    "“+ Announcement” in the top bar adds a personal note that is only shown in this browser.",
  ] },
  { page: "Settings", kicker: "SETTINGS", title: "Back up your data and make it yours", intro: "Two things worth knowing about.", points: [
    "Save Sync moves your saved builds, teams and rotations between devices using Google Drive or a save file. Use it as a backup too, since data lives in this browser only.",
    "Appearance has color presets, such as Purple on Black, that restyle the whole site in one click. You can fine-tune any color after that.",
  ] },
  { kicker: "YOU’RE READY", title: "A good order to work in", intro: "That is the whole site.", points: [
    "Import your builds, assemble a team, check damage in the calculator, then build a rotation and compare setups.",
    "Press SAVE CURRENT BUILD often, and back up with Save Sync now and then.",
    "Reopen this tour any time with “? Tutorial” at the top of the page.",
  ] },
];

function TutorialGuide({ step, onStep, onClose, onGo, activePage }: { step: number; onStep: (next: number) => void; onClose: () => void; onGo: (page: string) => void; activePage: string }) {
  const current = tutorialSteps[Math.min(Math.max(step, 0), tutorialSteps.length - 1)];
  const last = step >= tutorialSteps.length - 1;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { onClose(); return; }
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (event.key === "ArrowRight" && !last) onStep(step + 1);
      if (event.key === "ArrowLeft" && step > 0) onStep(step - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, last, onStep, onClose]);
  const onThatPage = current.page ? (activePage === current.page || (current.page === "Rotations" && activePage === "Fight Simulator") || (current.page === "Agent Database" && databasePages.includes(activePage))) : true;
  return <aside className="tutorial-card" role="dialog" aria-label="Website tutorial" aria-live="polite">
    <div className="tutorial-card-top"><span className="tutorial-kicker">{current.kicker}</span><button type="button" className="tutorial-close" aria-label="Close tutorial" title="Close tutorial (Esc)" onClick={onClose}>×</button></div>
    <h3>{current.title}</h3>
    <p className="tutorial-intro">{current.intro}</p>
    <ul>{current.points.map((point) => <li key={point}>{point}</li>)}</ul>
    {current.page && <div className="tutorial-go">{onThatPage ? <span className="tutorial-here">✓ You’re on this page</span> : <button type="button" className="outline-button" onClick={() => onGo(current.page as string)}>TAKE ME THERE →</button>}</div>}
    <div className="tutorial-dots" aria-hidden="true">{tutorialSteps.map((item, index) => <button type="button" tabIndex={-1} key={item.title} className={index === step ? "on" : index < step ? "done" : ""} onClick={() => onStep(index)} />)}</div>
    <div className="tutorial-nav">
      <button type="button" className="outline-button" onClick={onClose}>{last ? "CLOSE" : "SKIP TOUR"}</button>
      <span className="tutorial-count">{step + 1} / {tutorialSteps.length}</span>
      <div className="tutorial-nav-buttons">
        {step > 0 && <button type="button" className="outline-button" onClick={() => onStep(step - 1)}>BACK</button>}
        {last ? <button type="button" className="green-button" onClick={onClose}>FINISH</button> : <button type="button" className="green-button" onClick={() => onStep(step + 1)}>{step === 0 ? "START" : "NEXT"}</button>}
      </div>
    </div>
  </aside>;
}

export default function Home() {
  const [activePage, setActivePage] = useState("Damage Calculator");
  const [lastGroupPage, setLastGroupPage] = useState<Record<string, string>>({});
  const activeGroup = pageGroups.find((group) => group.pages.includes(activePage));
  useEffect(() => { const group = pageGroups.find((item) => item.pages.includes(activePage)); if (group) setLastGroupPage((previous) => (previous[group.name] === activePage ? previous : { ...previous, [group.name]: activePage })); }, [activePage]);
  const navActive = (name: string) => (pageGroups.some((group) => group.name === name) ? activeGroup?.name === name : activePage === name);
  const openNavItem = (name: string) => { const group = pageGroups.find((item) => item.name === name); setActivePage(group ? (lastGroupPage[group.name] ?? group.pages[0]) : name); };
  const [saveSyncStatus, setSaveSyncStatus] = useState("");
  const saveSyncFileInput = useRef<HTMLInputElement>(null);
  const [googleAuthReady, setGoogleAuthReady] = useState(false);
  const [driveAccessToken, setDriveAccessToken] = useState("");
  const driveTokenClient = useRef<GoogleTokenClient | null>(null);
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
  useEffect(() => {
    if (!googleClientId) return;
    if (window.google?.accounts.oauth2) { setGoogleAuthReady(true); return; }
    let script = document.getElementById("google-identity-services") as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script");
      script.id = "google-identity-services";
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    const handleLoad = () => setGoogleAuthReady(Boolean(window.google?.accounts.oauth2));
    script.addEventListener("load", handleLoad);
    if (window.google?.accounts.oauth2) handleLoad();
    return () => script?.removeEventListener("load", handleLoad);
  }, [googleClientId]);
  const connectGoogleDrive = () => {
    if (!googleClientId || !window.google?.accounts.oauth2) { setSaveSyncStatus("Google Drive is not configured for this deployment yet."); return; }
    if (!driveTokenClient.current) driveTokenClient.current = window.google.accounts.oauth2.initTokenClient({
      client_id: googleClientId,
      scope: "https://www.googleapis.com/auth/drive.appdata",
      callback: (response) => {
        if (response.error || !response.access_token) { setSaveSyncStatus("Google Drive authorization was not completed. Try connecting again."); return; }
        setDriveAccessToken(response.access_token);
        setSaveSyncStatus("Google Drive connected for this browser session. Choose upload or restore below.");
      },
      error_callback: (error) => setSaveSyncStatus(
        error?.type === "popup_failed_to_open" ? "Your browser blocked the Google sign-in window. Allow pop-ups for this site (look for an icon in the address bar), then try again."
          : error?.type === "popup_closed" ? "The Google sign-in window was closed before it finished. If it showed an error message, that message says what to fix; otherwise just try again."
          : "Google sign-in couldn’t start. Try again, or use a save file instead.",
      ),
    });
    driveTokenClient.current.requestAccessToken({ prompt: "" });
  };
  const getLocalSavePayload = () => {
    // Appearance and all other preferences use this app-owned key prefix too.
    const data = Object.fromEntries(Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index)).filter((key): key is string => Boolean(key?.startsWith("zzz-damage-lab-"))).map((key) => [key, localStorage.getItem(key) ?? ""]));
    return { format: "zzz-damage-lab-save", version: 1, createdAt: new Date().toISOString(), data };
  };
  const driveRequest = async (url: string, init: RequestInit = {}) => {
    const response = await fetch(url, { ...init, headers: { Authorization: `Bearer ${driveAccessToken}`, ...(init.headers ?? {}) } });
    if (!response.ok) {
      if (response.status === 401) setDriveAccessToken("");
      throw new Error(response.status === 401 ? "Google Drive access expired. Connect Google Drive again and retry." : `Google Drive request failed (${response.status}).`);
    }
    return response;
  };
  const findDriveSave = async () => {
    const query = new URLSearchParams({ spaces: "appDataFolder", q: "name='zzz-damage-lab-save.json' and trashed=false", fields: "files(id,name,modifiedTime)", pageSize: "10" });
    const response = await driveRequest(`https://www.googleapis.com/drive/v3/files?${query}`);
    const result = await response.json() as { files?: Array<{ id: string; name: string }> };
    return result.files?.[0] ?? null;
  };
  const uploadSaveToDrive = async () => {
    if (!driveAccessToken) { setSaveSyncStatus("Connect Google Drive first, then upload your saves."); return; }
    try {
      const payload = getLocalSavePayload();
      if (!Object.keys(payload.data).length) { setSaveSyncStatus("No saved app data was found in this browser yet."); return; }
      const existing = await findDriveSave();
      const body = JSON.stringify(payload);
      if (existing) {
        await driveRequest(`https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existing.id)}?uploadType=media`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body });
      } else {
        const boundary = `zzz_damage_lab_${Date.now()}`;
        const metadata = JSON.stringify({ name: "zzz-damage-lab-save.json", parents: ["appDataFolder"], mimeType: "application/json" });
        const multipart = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`;
        await driveRequest("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name", { method: "POST", headers: { "Content-Type": `multipart/related; boundary=${boundary}` }, body: multipart });
      }
      setSaveSyncStatus(`Uploaded ${Object.keys(payload.data).length} saved data items to Google Drive.`);
    } catch (error) { setSaveSyncStatus(error instanceof Error ? error.message : "Could not upload saves to Google Drive."); }
  };
  const restoreSaveFromDrive = async () => {
    if (!driveAccessToken) { setSaveSyncStatus("Connect Google Drive first, then restore your saves."); return; }
    try {
      const file = await findDriveSave();
      if (!file) { setSaveSyncStatus("No ZZZ Damage Lab save was found in this Google Drive account."); return; }
      const response = await driveRequest(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`);
      const payload = await response.json() as { format?: unknown; version?: unknown; data?: unknown };
      if (payload.format !== "zzz-damage-lab-save" || payload.version !== 1 || !payload.data || typeof payload.data !== "object" || Array.isArray(payload.data)) throw new Error("The Google Drive save file is invalid or unsupported.");
      const entries = Object.entries(payload.data as Record<string, unknown>);
      if (!entries.length || entries.some(([key, value]) => !key.startsWith("zzz-damage-lab-") || typeof value !== "string")) throw new Error("The Google Drive save file contains invalid app data.");
      if (!window.confirm(`Replace this browser’s ZZZ Damage Lab data with ${entries.length} items from Google Drive? This replaces current builds, custom content, settings, teams, and rotations on this device.`)) return;
      const existingKeys = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index)).filter((key): key is string => Boolean(key?.startsWith("zzz-damage-lab-")));
      existingKeys.forEach((key) => localStorage.removeItem(key));
      entries.forEach(([key, value]) => localStorage.setItem(key, value as string));
      setSaveSyncStatus(`Restored ${entries.length} saved data items from Google Drive. Reloading…`);
      window.location.reload();
    } catch (error) { setSaveSyncStatus(error instanceof Error ? error.message : "Could not restore saves from Google Drive."); }
  };
  const downloadSaveSyncFile = (file: File) => {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    URL.revokeObjectURL(url);
  };
  const exportSaveData = async () => {
    const data = Object.fromEntries(Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index)).filter((key): key is string => Boolean(key?.startsWith("zzz-damage-lab-"))).map((key) => [key, localStorage.getItem(key) ?? ""]));
    if (!Object.keys(data).length) { setSaveSyncStatus("No saved app data was found in this browser yet."); return; }
    const date = new Date().toISOString().slice(0, 10);
    const file = new File([JSON.stringify({ format: "zzz-damage-lab-save", version: 1, createdAt: new Date().toISOString(), data }, null, 2)], `zzz-damage-lab-save-${date}.json`, { type: "application/json" });
    try {
      if (navigator.canShare?.({ files: [file] }) && navigator.share) {
        await navigator.share({ files: [file], title: "ZZZ Damage Lab Save", text: "Transfer this save file to your other device, then import it in Save Sync." });
        setSaveSyncStatus(`Shared ${Object.keys(data).length} saved data items.`);
      } else {
        downloadSaveSyncFile(file);
        setSaveSyncStatus(`Downloaded a save file with ${Object.keys(data).length} saved data items. Send it to your phone and import it there.`);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      downloadSaveSyncFile(file);
      setSaveSyncStatus("Sharing was unavailable, so the save file was downloaded instead.");
    }
  };
  const importSaveData = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!parsed || typeof parsed !== "object") throw new Error("That file is not a save file.");
      const payload = parsed as { format?: unknown; version?: unknown; data?: unknown };
      if (payload.format !== "zzz-damage-lab-save" || payload.version !== 1 || !payload.data || typeof payload.data !== "object" || Array.isArray(payload.data)) throw new Error("This file is not a supported ZZZ Damage Lab save.");
      const entries = Object.entries(payload.data as Record<string, unknown>);
      if (!entries.length || entries.some(([key, value]) => !key.startsWith("zzz-damage-lab-") || typeof value !== "string")) throw new Error("The save file contains invalid app data.");
      if (!window.confirm(`Replace this browser’s ZZZ Damage Lab data with ${entries.length} items from this save? This replaces current builds, custom content, settings, teams, and rotations on this device.`)) return;
      const existingKeys = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index)).filter((key): key is string => Boolean(key?.startsWith("zzz-damage-lab-")));
      existingKeys.forEach((key) => localStorage.removeItem(key));
      entries.forEach(([key, value]) => localStorage.setItem(key, value as string));
      setSaveSyncStatus(`Restored ${entries.length} saved data items. Reloading this browser…`);
      window.location.reload();
    } catch (error) {
      setSaveSyncStatus(error instanceof Error ? error.message : "Could not read that save file.");
    }
  };
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const [sidebarHidden, setSidebarHidden] = useState(false); // desktop only; phones already have their own slide-out menu
  useEffect(() => { try { if (window.localStorage.getItem("zzz-damage-lab-sidebar-hidden") === "1") setSidebarHidden(true); } catch { /* Start with the sidebar showing. */ } }, []);
  const toggleSidebarHidden = (hidden: boolean) => { setSidebarHidden(hidden); try { window.localStorage.setItem("zzz-damage-lab-sidebar-hidden", hidden ? "1" : "0"); } catch { /* The choice just will not persist. */ } };
  useEffect(() => {
    if (!workspaceMenuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setWorkspaceMenuOpen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [workspaceMenuOpen]);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  const [tutorialOfferVisible, setTutorialOfferVisible] = useState(false);
  useEffect(() => { try { if (!window.localStorage.getItem(TUTORIAL_SEEN_KEY)) setTutorialOfferVisible(true); } catch { /* No offer if storage is unavailable. */ } }, []);
  const markTutorialSeen = () => { setTutorialOfferVisible(false); try { window.localStorage.setItem(TUTORIAL_SEEN_KEY, "1"); } catch { /* The offer may show again next visit. */ } };
  const openTutorial = () => { markTutorialSeen(); setTutorialStep(0); setTutorialOpen(true); setWorkspaceMenuOpen(false); };
  const closeTutorial = () => { setTutorialOpen(false); markTutorialSeen(); };
  const [mainAgentGroup, setMainAgentGroup] = useState<"DPS" | "Support">("DPS");
  const [mainAgentSpecialty, setMainAgentSpecialty] = useState<AgentClass | "All">("All");
  const [teamGroups, setTeamGroups] = useState<Array<"DPS" | "Support">>(["DPS", "Support", "Support"]);
  const [teamSpecialties, setTeamSpecialties] = useState<Array<AgentClass | "All">>(["All", "All", "All"]);
  const [agentDatabaseGroup, setAgentDatabaseGroup] = useState<"All" | "DPS" | "Support">("All");
  const [agentDatabaseSearch, setAgentDatabaseSearch] = useState("");
  const [selectedAgent, setSelectedAgent] = useState("");
  const [mainAgentSearch, setMainAgentSearch] = useState("");
  const [mainAgentDropdownOpen, setMainAgentDropdownOpen] = useState(false);
  const [selectedClass, setSelectedClass] = useState<AgentClass | "All">("All");
  const [agentFactionFilter, setAgentFactionFilter] = useState("All");
  const [agentRankFilter, setAgentRankFilter] = useState<"All" | "S" | "A" | "Unranked">("All");
  const [agentElementFilter, setAgentElementFilter] = useState("All");
  const [agentFeatureFilter, setAgentFeatureFilter] = useState<"All" | "Ether Veil" | "Aftershock" | "Custom">("All");
  const [agentReleaseSort, setAgentReleaseSort] = useState<"newest" | "oldest">("newest");
  const [agentFavoritesOnly, setAgentFavoritesOnly] = useState(false);
  const [agentFavoritesFirst, setAgentFavoritesFirst] = useState(true);
  const [team, setTeam] = useState(["", "", ""]);
  const [teamBangboo, setTeamBangboo] = useState("");
  const [bangbooCore, setBangbooCore] = useState(5);
  const [bangbooRankFilter, setBangbooRankFilter] = useState("All ranks");
  const [bangbooEffectFilter, setBangbooEffectFilter] = useState("All effects");
  const [bangbooTeamOnly, setBangbooTeamOnly] = useState(false);
  const [teamMindscapes, setTeamMindscapes] = useState(["M0", "M0", "M0"]);
  const [teamEngineRefinements, setTeamEngineRefinements] = useState(["W1", "W1", "W1"]);
  const [teamEngineSelections, setTeamEngineSelections] = useState(["", "", ""]);
  const [savedCharacterBuilds, setSavedCharacterBuilds] = useState<SavedCharacterBuild[]>([]);
  const [savedBuildsReady, setSavedBuildsReady] = useState(false);
  const [currentSavedBuildId, setCurrentSavedBuildId] = useState("");
  const [showcaseImportInput, setShowcaseImportInput] = useState("");
  const [showcaseImportStatus, setShowcaseImportStatus] = useState("");
  const [showcaseImportSource, setShowcaseImportSource] = useState<"enka" | "fae">("enka");
  const [teamAgentDestination, setTeamAgentDestination] = useState<string | null>(null);
  const [siteUpdateNotice, setSiteUpdateNotice] = useState<"" | "updated" | "available">("");
  const loadedSiteVersionRef = useRef("");
  const latestSiteVersionRef = useRef("");
  const dismissedSiteVersionRef = useRef("");
  useEffect(() => {
    let cancelled = false;
    const readVersion = async () => {
      try {
        const response = await fetch("/api/version", { cache: "no-store" });
        if (!response.ok) return "";
        const data: unknown = await response.json().catch(() => null);
        const version = (data as { version?: unknown } | null)?.version;
        return typeof version === "string" ? version : "";
      } catch { return ""; }
    };
    const check = async () => {
      const version = await readVersion();
      if (cancelled || !version || version === "dev") return;
      latestSiteVersionRef.current = version;
      if (!loadedSiteVersionRef.current) {
        loadedSiteVersionRef.current = version;
        try {
          const lastSeen = window.localStorage.getItem("zzz-damage-lab-last-seen-version");
          if (lastSeen && lastSeen !== version) setSiteUpdateNotice("updated");
          window.localStorage.setItem("zzz-damage-lab-last-seen-version", version);
        } catch { /* Without storage the "updated since your last visit" message is simply skipped. */ }
        return;
      }
      if (version !== loadedSiteVersionRef.current && version !== dismissedSiteVersionRef.current) setSiteUpdateNotice("available");
    };
    void check();
    const interval = window.setInterval(() => { void check(); }, 5 * 60 * 1000);
    const onVisible = () => { if (document.visibilityState === "visible") void check(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { cancelled = true; window.clearInterval(interval); document.removeEventListener("visibilitychange", onVisible); };
  }, []);
  useEffect(() => {
    if (siteUpdateNotice !== "updated") return;
    const timer = window.setTimeout(() => setSiteUpdateNotice(""), 9000);
    return () => window.clearTimeout(timer);
  }, [siteUpdateNotice]);
  const [showcaseImportLoading, setShowcaseImportLoading] = useState(false);
  const [showcaseImportConflicts, setShowcaseImportConflicts] = useState<Array<{ incoming: SavedCharacterBuild; existing: SavedCharacterBuild }>>([]);
  const [showcaseImportConflictIndex, setShowcaseImportConflictIndex] = useState(0);
  const [showcaseImportReviewStage, setShowcaseImportReviewStage] = useState<"duplicate" | "name" | null>(null);
  const [showcaseImportChoice, setShowcaseImportChoice] = useState<"update" | "separate" | "batch-copy" | "single-copy" | null>(null);
  const [showcaseImportBuildName, setShowcaseImportBuildName] = useState("");
  const [importTeamSlotsByBuild, setImportTeamSlotsByBuild] = useState<Record<string, string>>({});
  const [selectedImportedBuildIds, setSelectedImportedBuildIds] = useState<string[]>([]);
  const [isRemovingImportedBuilds, setIsRemovingImportedBuilds] = useState(false);
  const [isBatchSavingImportedBuilds, setIsBatchSavingImportedBuilds] = useState(false);
  const [importAccountFilter, setImportAccountFilter] = useState("ALL_ACCOUNTS");
  const [importedBuildSearch, setImportedBuildSearch] = useState("");
  const [importedBuildSort, setImportedBuildSort] = useState<ImportedBuildSort>("RECENT");
  const [importedFavoritesFirst, setImportedFavoritesFirst] = useState(true);
  const [importedFavoritesOnly, setImportedFavoritesOnly] = useState(false);
  const [importedMindscapeFilter, setImportedMindscapeFilter] = useState("ANY");
  const [importedSpecialtyFilter, setImportedSpecialtyFilter] = useState("ANY");
  const [appearance, setAppearance] = useState<AppearanceSettings>(defaultAppearance);
  const [appearanceReady, setAppearanceReady] = useState(false);
  const [fontUploadStatus, setFontUploadStatus] = useState("");
  const [teamBuildSelections, setTeamBuildSelections] = useState(["", "", ""]);
  const [savedTeamPresets, setSavedTeamPresets] = useState<SavedTeamPreset[]>([]);
  const [savedTeamPresetsReady, setSavedTeamPresetsReady] = useState(false);
  const [teamPresetName, setTeamPresetName] = useState("");
  const [selectedTeamPresetId, setSelectedTeamPresetId] = useState("");
  const [loadedTeamPresetId, setLoadedTeamPresetId] = useState("");
  const [teamPresetConfirm, setTeamPresetConfirm] = useState<"overwrite" | "delete" | null>(null);
  const [favoriteEntries, setFavoriteEntries] = useState<FavoriteEntry[]>([]);
  const [favoritesReady, setFavoritesReady] = useState(false);
  const [actionToast, setActionToast] = useState("");
  const actionToastTimer = useRef<number | null>(null);
  const [teamAgentSearch, setTeamAgentSearch] = useState(["", "", ""]);
  const [mainTeamAgentSearch, setMainTeamAgentSearch] = useState(["", "", ""]);
  const [mindscape, setMindscape] = useState("M0");
  const [engine, setEngine] = useState("Select W-Engine");
  const [engineRefinement, setEngineRefinement] = useState("W1");
  const [engineEffectEnabled, setEngineEffectEnabled] = useState(true);
  const [engineGroup, setEngineGroup] = useState<"DPS" | "Support">("DPS");
  const [mainEngineSpecialty, setMainEngineSpecialty] = useState<AgentClass | "All">("All");
  const [engineSearch, setEngineSearch] = useState("");
  const [engineRank, setEngineRank] = useState<"All" | "S" | "A" | "B">("All");
  const [engineSpecialty, setEngineSpecialty] = useState("All");
  const [engineExclusiveAgent, setEngineExclusiveAgent] = useState("All");
  const [engineMainStat, setEngineMainStat] = useState("All");
  const [engineReleaseSort, setEngineReleaseSort] = useState<"newest" | "oldest">("newest");
  const [engineFavoritesOnly, setEngineFavoritesOnly] = useState(false);
  const [engineFavoritesFirst, setEngineFavoritesFirst] = useState(true);
  const [customWEngines, setCustomWEngines] = useState<WEngine[]>([]);
  const [pendingDeleteCustomWEngine, setPendingDeleteCustomWEngine] = useState<WEngine | null>(null);
  const [customCatalogsReady, setCustomCatalogsReady] = useState(false);
  const [showCustomWEngineForm, setShowCustomWEngineForm] = useState(false);
  const [customWEngineDraft, setCustomWEngineDraft] = useState({ name: "", rank: "A" as WEngine["rank"], specialty: "Attack", exclusiveAgent: "", mainStat: "ATK", mainLv60: "", subStat: "Crit Rate", subLv60: "", imageUrl: "", notes: "", buffs: [] as Array<{ stat: string; value: string }> });
  const [editingCustomWEngineId, setEditingCustomWEngineId] = useState<string | null>(null);
  const [discSetAssignmentMode, setDiscSetAssignmentMode] = useState<"Preset" | "Manual">("Preset");
  const [manualDiscSelections, setManualDiscSelections] = useState<string[]>(["", "", "", "", "", ""]);
  const [discSetMode, setDiscSetMode] = useState<"4+2" | "2+2+2">("4+2");
  const [discSetChoices, setDiscSetChoices] = useState<string[]>(["", "", ""]);
  const [discMainStats, setDiscMainStats] = useState<Array<{ stat: string; value: string }>>(
    Array.from({ length: 6 }, (_, slot) => {
      const stat = ["HP", "ATK", "DEF"][slot] ?? "";
      return { stat, value: stat ? String(driveMainStatValues[stat]) : "" };
    })
  );
  const [discSubstats, setDiscSubstats] = useState<Array<Array<{ stat: string; rolls: number }>>>(
    Array.from({ length: 6 }, () => Array.from({ length: 4 }, () => ({ stat: "", rolls: 0 })))
  );
  const [activeDiscSetGroup, setActiveDiscSetGroup] = useState(0);
  const [discSearch, setDiscSearch] = useState("");
  const [discCategory, setDiscCategory] = useState("All");
  const [discOriginFilter, setDiscOriginFilter] = useState<"All" | "Built-in" | "Custom">("All");
  const [discReleaseSort, setDiscReleaseSort] = useState<"newest" | "oldest">("newest");
  const [discFavoritesOnly, setDiscFavoritesOnly] = useState(false);
  const [discFavoritesFirst, setDiscFavoritesFirst] = useState(true);
  const [customDiscDrives, setCustomDiscDrives] = useState<DiscDriveSet[]>([]);
  const [pendingDeleteCustomDiscDrive, setPendingDeleteCustomDiscDrive] = useState<DiscDriveSet | null>(null);
  const [showCustomDiscDriveForm, setShowCustomDiscDriveForm] = useState(false);
  const [customDiscDriveDraft, setCustomDiscDriveDraft] = useState({ name: "", category: "ATK", twoPieceEffect: "", fourPieceEffect: "", imageUrl: "", twoPieceBuffs: [] as Array<{ stat: string; value: string }>, fourPieceBuffs: [] as Array<{ stat: string; value: string }> });
  const [editingCustomDiscDriveId, setEditingCustomDiscDriveId] = useState<string | null>(null);
  const [buildName, setBuildName] = useState("My Build");
  const [characterBuildName, setCharacterBuildName] = useState("Character Build");
  const [storedRotationSteps, setRotationStepsByAgent] = useState<Record<string, RotationStep[]>>({});
  // A saved fight result's rotation replaces the current one on the fight page only.
  const [fightRotation, setFightRotation] = useState<FightRun | null>(null);
  const rotationStepsByAgent = activePage === "Fight Simulator" && fightRotation?.rotation ? { ...storedRotationSteps, ...fightRotation.rotation } : storedRotationSteps;
  const [rotationBuildSelections, setRotationBuildSelections] = useState<Record<string, string>>({});
  const [rotationEngineEffects, setRotationEngineEffects] = useState<Record<string, boolean>>({});
  // Last W-Engine buff selection made for each agent; new actions start with it.
  const [engineBuffMemory, setEngineBuffMemory] = useState<Record<string, string[]>>({});
  const [chosenRotationAgent, setChosenRotationAgent] = useState("");
  const [rotationSavedSelections, setRotationSavedSelections] = useState<Record<string, string>>({});
  const [rotationBuffOptions, setRotationBuffOptions] = useState<RotationBuff[]>([]);
  const [rotationBuffStat, setRotationBuffStat] = useState("ATK%");
  const [customRotationMovesByAgent, setCustomRotationMovesByAgent] = useState<Record<string, string[]>>({});
  const [customRotationMoveScalings, setCustomRotationMoveScalings] = useState<Record<string, Record<string, string>>>({});
  const [customRotationMovesReady, setCustomRotationMovesReady] = useState(false);
  const [customRotationMoveName, setCustomRotationMoveName] = useState("");
  const [customRotationMoveType, setCustomRotationMoveType] = useState("Basic atk");
  const [customRotationMoveScaling, setCustomRotationMoveScaling] = useState("0");
  const [showCustomRotationMoveForm, setShowCustomRotationMoveForm] = useState(false);
  const [showCustomMoveLibrary, setShowCustomMoveLibrary] = useState(true);
  const [showTeamRotationOrder, setShowTeamRotationOrder] = useState(true);
  const [rotationSlotPicker, setRotationSlotPicker] = useState<{ slot: number } | null>(null);
  const [rotationSlotPickerSearch, setRotationSlotPickerSearch] = useState("");
  const [rotationMode, setRotationMode] = useState<"single" | "team">("single");
  const [teamRotationDuration, setTeamRotationDuration] = useState("");
  const [rotationModeReady, setRotationModeReady] = useState(false);
  const [teamActionPattern, setTeamActionPattern] = useState<string[]>([]);
  const [cissiaStartingVenomByAgent, setCissiaStartingVenomByAgent] = useState<Record<string, string>>({});
  const [kitStartingStacksByAgent, setKitStartingStacksByAgent] = useState<Record<string, string>>({});
  const [kitStartingStacksReady, setKitStartingStacksReady] = useState(false);
  const [kitStackResourceNamesByAgent, setKitStackResourceNamesByAgent] = useState<Record<string, string>>({});
  const [kitStackResourceVisibleByAgent, setKitStackResourceVisibleByAgent] = useState<Record<string, boolean>>({});
  const [cissiaStartingVenomReady, setCissiaStartingVenomReady] = useState(false);
  const [rotationDurationByAgent, setRotationDurationByAgent] = useState<Record<string, string>>({});
  const [rotationAgentOrder, setRotationAgentOrder] = useState<string[]>([]);
  const [rotationAgentOrderReady, setRotationAgentOrderReady] = useState(false);
  const [sunbringerEmbermark, setSunbringerEmbermark] = useState("0");
  const [rotationDataReady, setRotationDataReady] = useState(false);
  const [savedRotations, setSavedRotations] = useState<SavedRotation[]>([]);
  const [savedRotationsReady, setSavedRotationsReady] = useState(false);
  const [rotationName, setRotationName] = useState("My Rotation");
  const [selectedRotationId, setSelectedRotationId] = useState("");
  const [comparisonBuilds, setComparisonBuilds] = useState<Array<{ name: string; notes?: string; agent: string; mindscape?: string; element: string; specialty: string; engine: string; engineRefinement?: string; engineEffect?: string; team: string[]; teamMindscapes?: string[]; teamLoadouts?: TeamShowcaseLoadout[]; bangboo?: string; bangbooCore?: number; teamRotationContributions?: Array<{ agent: string; damage: number }>; rotationOrder?: string[]; driveSets: string[]; driveSetGroups?: DriveSetGroup[]; stats: Record<string, string>; selectedSubstats?: Array<{ stat: string; value: string }>; damage: number; rotationName: string; rotationDamage: number; rotationDurationSeconds: number; damageBasis: string; anomalyCanCrit?: boolean; skillMultiplier: string; damageTarget: string } | null>>([null, null]);
  const [comparisonBuildNames, setComparisonBuildNames] = useState(["Build A", "Build B"]);
  const [comparisonBuildNotes, setComparisonBuildNotes] = useState(["", ""]);
  const [comparisonBaselineIndex, setComparisonBaselineIndex] = useState(0);
  const [comparisonPreviewUrl, setComparisonPreviewUrl] = useState("");
  const [showComparisonPreview, setShowComparisonPreview] = useState(false);
  const [comparisonPreviewLoading, setComparisonPreviewLoading] = useState(false);
  const [comparisonPreviewDirty, setComparisonPreviewDirty] = useState(false);
  const [comparisonPreviewTitle, setComparisonPreviewTitle] = useState("BUILD DAMAGE COMPARISON");
  const [comparisonPreviewDescription, setComparisonPreviewDescription] = useState("");
  const [comparisonManualMode, setComparisonManualMode] = useState(false);
  const [comparisonLayerLayout, setComparisonLayerLayout] = useState<ComparisonLayerLayout>(defaultComparisonLayerLayout);
  const [comparisonImageAppearance, setComparisonImageAppearance] = useState<ComparisonImageAppearance>(imageAppearanceFromSite(defaultAppearance));
  const [comparisonPortraitDragPosition, setComparisonPortraitDragPosition] = useState<{ x: number; y: number } | null>(null);
  const [comparisonPanelImageDragPosition, setComparisonPanelImageDragPosition] = useState<{ startX: number; startY: number; initialX: number; initialY: number; x: number; y: number } | null>(null);
  const comparisonPanelColor = comparisonImageAppearance.panel ?? appearance.panel ?? defaultAppearance.panel;
  const comparisonPanelGradient = comparisonImageAppearance.panelGradient ?? gradientControl(comparisonPanelColor);
  const comparisonPanelBorder = comparisonImageAppearance.panelBorder ?? appearance.border ?? defaultAppearance.border;
  const [stats, setStats] = useState<Record<string, string>>({});
  const [manualStatDrafts, setManualStatDrafts] = useState<Record<string, string>>({});
  const [personalAnnouncements, setPersonalAnnouncements] = useState<Announcement[]>([]);
  const [announcementFormOpen, setAnnouncementFormOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [announcementDraft, setAnnouncementDraft] = useState({ title: "", message: "", type: "info" as NonNullable<Announcement["type"]>, expires: "" });
  const savePersonalAnnouncements = (next: Announcement[]) => {
    setPersonalAnnouncements(next);
    try { window.localStorage.setItem("zzz-damage-lab-personal-announcements", JSON.stringify(next)); } catch { /* Personal announcements just will not persist. */ }
  };
  useEffect(() => {
    try { const saved = window.localStorage.getItem("zzz-damage-lab-personal-announcements"); if (saved) { const parsed: unknown = JSON.parse(saved); if (Array.isArray(parsed)) setPersonalAnnouncements(parsed.filter((item): item is Announcement => Boolean(item) && typeof item === "object" && typeof item.id === "string" && typeof item.message === "string")); } } catch { /* Start with none if saved ones are unavailable. */ }
  }, []);
  const serverAnnouncements = useAnnouncements();
  const [dismissedAnnouncements, setDismissedAnnouncements] = useState<string[]>([]);
  useEffect(() => {
    try { const saved = window.localStorage.getItem("zzz-damage-lab-dismissed-announcements"); if (saved) { const parsed: unknown = JSON.parse(saved); if (Array.isArray(parsed)) setDismissedAnnouncements(parsed.filter((item): item is string => typeof item === "string")); } } catch { /* Show every announcement if saved dismissals are unavailable. */ }
  }, []);
  const dismissAnnouncement = (id: string) => setDismissedAnnouncements((current) => {
    const next = [...new Set([...current, id])];
    try { window.localStorage.setItem("zzz-damage-lab-dismissed-announcements", JSON.stringify(next)); } catch { /* Dismissal just will not persist. */ }
    return next;
  });
  const [buffs, setBuffs] = useState<Record<string, string>>({});
  const [teamBuffSettings, setTeamBuffSettings] = useState<TeamBuffToggleState>({});
  const [customTeamBuffRows, setCustomTeamBuffRows] = useState<Record<string, string[]>>({});
  const [calculatorEnemyLevel, setEnemyLevel] = useState("60");
  const [enemyElement, setEnemyElement] = useState("Physical");
  const [calculatorEnemyResistance, setEnemyResistance] = useState("0");
  const [calculatorEnemyDefense, setEnemyDefense] = useState("952.8");
  const [skillMultiplier, setSkillMultiplier] = useState("100");
  const [attackType, setAttackType] = useState("Basic Attack");
  const [extraDamageBonus, setExtraDamageBonus] = useState("0");
  const [calculatorStunDamageMultiplier, setStunDamageMultiplier] = useState("150");
  // Boss stats edited on the fight page replace the calculator's target there only.
  const [fightBoss, setFightBoss] = useState<FightBoss | null>(null);
  const activeBoss = activePage === "Fight Simulator" ? fightBoss : null;
  const fightValue = (key: string, fallback: string) => activeBoss?.values[key]?.trim() ? activeBoss.values[key] : fallback;
  const enemyLevel = fightValue("level", calculatorEnemyLevel);
  const enemyDefense = fightValue("defense", calculatorEnemyDefense);
  const stunDamageMultiplier = fightValue("stunMultiplier", calculatorStunDamageMultiplier);
  const [damageBasis, setDamageBasis] = useState<"ATK" | "Sheer Force" | "Anomaly" | "Sharp">("Anomaly");
  const [sharpDamageBonus, setSharpDamageBonus] = useState("0");
  const [maimMultiplier, setMaimMultiplier] = useState("");
  const [maimInstances, setMaimInstances] = useState("0");
  const [anomalyMultiplier, setAnomalyMultiplier] = useState("");
  const [anomalyLevelMultiplier, setAnomalyLevelMultiplier] = useState("2");
  const [anomalyDamageBonus, setAnomalyDamageBonus] = useState("0");
  const [anomalyCanCrit, setAnomalyCanCrit] = useState(false);
  const [critMode, setCritMode] = useState<"Expected" | "Non-critical" | "Critical">("Expected");
  const [enemyState, setEnemyState] = useState("Normal");
  const [yeEnlightenedMindActive, setYeEnlightenedMindActive] = useState(false);
  const [etherVeilProviders, setEtherVeilProviders] = useState<string[]>([]);
  const [customAgent, setCustomAgent] = useState("");
  const [customAgentSpecialty, setCustomAgentSpecialty] = useState<AgentClass>("Attack");
  const [customAgentElement, setCustomAgentElement] = useState("Physical");
  const [customAgentFaction, setCustomAgentFaction] = useState("Unknown");
  const [customAgentFactionName, setCustomAgentFactionName] = useState("");
  const [customAgentHasAdditionalAbility, setCustomAgentHasAdditionalAbility] = useState(false);
  const [customAgentAbilityTriggers, setCustomAgentAbilityTriggers] = useState<CustomAbilityTrigger[]>([{ condition: "anyTeammate" }]);
  const [customAgentAbilityEffectName, setCustomAgentAbilityEffectName] = useState("");
  const [customAgentAbilityBuffs, setCustomAgentAbilityBuffs] = useState<CustomAbilityBuff[]>(() => [newCustomAbilityBuff()]);
  const [customAgentAbilitySelfOnly, setCustomAgentAbilitySelfOnly] = useState(true);
  const [customAgentRank, setCustomAgentRank] = useState<"S" | "A">("S");
  const [customAgentBaseStats, setCustomAgentBaseStats] = useState<Record<string, string>>(blankCustomAgentBaseStats);
  const [customAgentBaseBuffs, setCustomAgentBaseBuffs] = useState<BaseBuff[]>([]);
  const [customAgentPortrait, setCustomAgentPortrait] = useState("");
  const [customAgentHasAftershock, setCustomAgentHasAftershock] = useState(false);
  const [customAgentHasEtherVeil, setCustomAgentHasEtherVeil] = useState(false);
  const [customAgentEtherVeilDescription, setCustomAgentEtherVeilDescription] = useState("");
  const [customAgentEtherVeilBuffs, setCustomAgentEtherVeilBuffs] = useState<CustomAbilityBuff[]>([]);
  const [customAgentIsVoidHunter, setCustomAgentIsVoidHunter] = useState(false);
  const [customAgentSpecialElementName, setCustomAgentSpecialElementName] = useState("");
  const [editingCustomAgentId, setEditingCustomAgentId] = useState<string | null>(null);
  const [showCustomAgent, setShowCustomAgent] = useState(false);
  const [customAgents, setCustomAgents] = useState<Agent[]>([]);
  const [pendingDeleteCustomAgent, setPendingDeleteCustomAgent] = useState<Agent | null>(null);

  useEffect(() => {
    try {
      const savedEngines = window.localStorage.getItem("zzz-damage-lab-custom-wengines");
      const savedDiscs = window.localStorage.getItem("zzz-damage-lab-custom-disc-drives");
      const savedAgents = window.localStorage.getItem("zzz-damage-lab-custom-agents");
      if (savedAgents) {
        const parsed: unknown = JSON.parse(savedAgents);
        if (Array.isArray(parsed)) setCustomAgents(parsed.filter((item): item is Agent => Boolean(item) && typeof item === "object" && typeof item.id === "string" && item.id.startsWith("custom-") && typeof item.name === "string" && typeof item.specialty === "string" && typeof item.group === "string" && Boolean(item.baseStats) && Array.isArray(item.mindscapes)));
      }
      if (savedEngines) {
        const parsed: unknown = JSON.parse(savedEngines);
        if (Array.isArray(parsed)) setCustomWEngines(parsed.filter((item): item is WEngine => Boolean(item) && typeof item === "object" && typeof item.id === "string" && typeof item.name === "string"));
      }
      if (savedDiscs) {
        const parsed: unknown = JSON.parse(savedDiscs);
        if (Array.isArray(parsed)) setCustomDiscDrives(parsed.filter((item): item is DiscDriveSet => Boolean(item) && typeof item === "object" && typeof item.id === "string" && typeof item.name === "string").map((item) => {
          if (!item.id.startsWith("custom-")) return item;
          const automaticTwoPiece = driveTwoPieceCategoryEffects[item.category];
          return automaticTwoPiece ? {
            ...item,
            twoPieceBonus: automaticTwoPiece.description,
            twoPieceEffect: automaticTwoPiece.description,
            twoPieceBuffs: automaticTwoPiece.stat && automaticTwoPiece.value ? [{ stat: automaticTwoPiece.stat, value: automaticTwoPiece.value }] : [],
          } : item;
        }));
      }
    } catch { /* Start with the built-in catalogs if saved custom entries are unavailable. */ }
    setCustomCatalogsReady(true);
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("zzz-damage-lab-appearance");
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<AppearanceSettings>;
        const validColor = (value: unknown, fallback: string) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
        const background = validColor(parsed.background, defaultAppearance.background);
        const gradientEnd = validColor(parsed.gradientEnd, defaultAppearance.gradientEnd);
        const gradientColors = Array.isArray(parsed.gradientColors) ? parsed.gradientColors.filter((value): value is string => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)).slice(0, 4) : [];
        const sidebar = validColor(parsed.sidebar, defaultAppearance.sidebar);
        const sidebarGradientEnd = validColor(parsed.sidebarGradientEnd, defaultAppearance.sidebarGradientEnd);
        const sidebarGradientColors = Array.isArray(parsed.sidebarGradientColors) ? parsed.sidebarGradientColors.filter((value): value is string => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)).slice(0, 4) : [];
        setAppearance({
          accent: validColor(parsed.accent, defaultAppearance.accent),
          panel: validColor(parsed.panel, defaultAppearance.panel),
          panelGradient: parseGradientControl(parsed.panelGradient, validColor(parsed.panel, defaultAppearance.panel)),
          control: validColor(parsed.control, defaultAppearance.control),
          border: validColor(parsed.border, defaultAppearance.border),
          fontScale: typeof parsed.fontScale === "number" ? Math.max(0.75, Math.min(1.5, parsed.fontScale)) : defaultAppearance.fontScale,
          sidebarFontScale: typeof parsed.sidebarFontScale === "number" ? Math.max(0.75, Math.min(1.5, parsed.sidebarFontScale <= 1.25 ? 1.4 : parsed.sidebarFontScale)) : defaultAppearance.sidebarFontScale,
          labelAccent: validColor(parsed.labelAccent, defaultAppearance.labelAccent),
          mutedText: validColor(parsed.mutedText, defaultAppearance.mutedText),
          sidebarText: validColor(parsed.sidebarText, defaultAppearance.sidebarText),
          card: validColor(parsed.card, defaultAppearance.card),
          outlineButtonText: validColor(parsed.outlineButtonText, defaultAppearance.outlineButtonText),
          dangerButton: validColor(parsed.dangerButton, defaultAppearance.dangerButton),
          primaryButtonText: validColor(parsed.primaryButtonText, defaultAppearance.primaryButtonText),
          slotCenter: validColor(parsed.slotCenter, defaultAppearance.slotCenter),
          slotEdge: validColor(parsed.slotEdge, defaultAppearance.slotEdge),
          labelAccentGradient: parseGradientControl(parsed.labelAccentGradient, validColor(parsed.labelAccent, defaultAppearance.labelAccent)),
          sidebarActiveBackground: validColor(parsed.sidebarActiveBackground, defaultAppearance.sidebarActiveBackground),
          sidebarActiveBackgroundGradient: parseGradientControl(parsed.sidebarActiveBackgroundGradient, validColor(parsed.sidebarActiveBackground, defaultAppearance.sidebarActiveBackground)),
          sidebarActiveText: validColor(parsed.sidebarActiveText, defaultAppearance.sidebarActiveText),
          sidebarActiveTextGradient: parseGradientControl(parsed.sidebarActiveTextGradient, validColor(parsed.sidebarActiveText, defaultAppearance.sidebarActiveText)),
          sidebarIcon: validColor(parsed.sidebarIcon, validColor(parsed.accent, defaultAppearance.sidebarIcon)),
          sidebarActiveBorder: validColor(parsed.sidebarActiveBorder, mixHex(validColor(parsed.sidebarActiveBackground, defaultAppearance.sidebarActiveBackground), validColor(parsed.sidebarActiveText, defaultAppearance.sidebarActiveText), 0.35)),
          background,
          gradientEnd,
          gradient: typeof parsed.gradient === "boolean" ? parsed.gradient : defaultAppearance.gradient,
          gradientColors: gradientColors.length > 1 ? gradientColors : [background, gradientEnd],
          gradientStyle: parseGradientStyle(parsed.gradientStyle),
          gradientAngle: parseGradientAngle(parsed.gradientAngle, parsed.gradientStyle, defaultAppearance.gradientAngle),
          gradientRadius: typeof parsed.gradientRadius === "number" ? Math.max(10, Math.min(200, parsed.gradientRadius)) : defaultAppearance.gradientRadius,
          gradientX: typeof parsed.gradientX === "number" ? Math.max(0, Math.min(100, parsed.gradientX)) : defaultAppearance.gradientX,
          gradientY: typeof parsed.gradientY === "number" ? Math.max(0, Math.min(100, parsed.gradientY)) : defaultAppearance.gradientY,
          sidebar,
          sidebarGradient: typeof parsed.sidebarGradient === "boolean" ? parsed.sidebarGradient : defaultAppearance.sidebarGradient,
          sidebarGradientEnd,
          sidebarGradientColors: sidebarGradientColors.length > 1 ? sidebarGradientColors : [sidebar, sidebarGradientEnd],
          sidebarGradientStyle: parseGradientStyle(parsed.sidebarGradientStyle),
          sidebarGradientAngle: parseGradientAngle(parsed.sidebarGradientAngle, parsed.sidebarGradientStyle, defaultAppearance.sidebarGradientAngle),
          sidebarGradientRadius: typeof parsed.sidebarGradientRadius === "number" ? Math.max(10, Math.min(200, parsed.sidebarGradientRadius)) : defaultAppearance.sidebarGradientRadius,
          sidebarGradientX: typeof parsed.sidebarGradientX === "number" ? Math.max(0, Math.min(100, parsed.sidebarGradientX)) : defaultAppearance.sidebarGradientX,
          sidebarGradientY: typeof parsed.sidebarGradientY === "number" ? Math.max(0, Math.min(100, parsed.sidebarGradientY)) : defaultAppearance.sidebarGradientY,
          text: validColor(parsed.text, defaultAppearance.text),
          textOutline: typeof parsed.textOutline === "boolean" ? parsed.textOutline : defaultAppearance.textOutline,
          textOutlineColor: validColor(parsed.textOutlineColor, defaultAppearance.textOutlineColor),
          textOutlineWidth: typeof parsed.textOutlineWidth === "number" && Number.isFinite(parsed.textOutlineWidth) ? Math.min(3, Math.max(0.5, parsed.textOutlineWidth)) : defaultAppearance.textOutlineWidth,
          fontDataUrl: typeof parsed.fontDataUrl === "string" && parsed.fontDataUrl.startsWith("data:") ? parsed.fontDataUrl : "",
          fontFormat: typeof parsed.fontFormat === "string" ? parsed.fontFormat : "",
          fontName: typeof parsed.fontName === "string" ? parsed.fontName : "",
          fontStyle: appFontStyleOptions.some((option) => option.id === parsed.fontStyle) ? parsed.fontStyle as AppFontStyle : defaultAppearance.fontStyle,
          fontFamily: typeof parsed.fontFamily === "string" && appFontOptions.includes(parsed.fontFamily) ? parsed.fontFamily : defaultAppearance.fontFamily,
        });
      }
    } catch { /* Keep the default appearance if a saved preference cannot be read. */ }
    setAppearanceReady(true);
  }, []);

  useEffect(() => {
    if (!appearanceReady) return;
    try { window.localStorage.setItem("zzz-damage-lab-appearance", JSON.stringify(appearance)); }
    catch { /* Appearance remains active for this session if storage is unavailable. */ }
  }, [appearance, appearanceReady]);

  useEffect(() => {
    if (!appearance.fontFamily || appearance.fontFamily === "Quicksand") return;
    const id = `zzz-google-font-${appearance.fontFamily.replace(/\s+/g, "-")}`;
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id; link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(appearance.fontFamily).replace(/%20/g, "+")}:wght@400;500;600;700&display=swap`;
    document.head.appendChild(link);
  }, [appearance.fontFamily]);

  useEffect(() => {
    if (!appearance.fontDataUrl || typeof FontFace === "undefined") return;
    let active = true;
    const fontFace = new FontFace("ZZZUserUploadedFont", `url(${appearance.fontDataUrl})`);
    fontFace.load().then((loadedFont) => { if (active) document.fonts.add(loadedFont); }).catch(() => { if (active) setFontUploadStatus("That font could not be loaded. Try a WOFF2, WOFF, TTF, or OTF file."); });
    return () => { active = false; };
  }, [appearance.fontDataUrl]);

  useEffect(() => {
    if (!appearanceReady) return;
    try {
      const saved = window.localStorage.getItem("zzz-damage-lab-comparison-preview");
      if (saved) {
        const parsed = JSON.parse(saved) as { title?: unknown; description?: unknown; imageAppearance?: Partial<ComparisonImageAppearance>; manualMode?: unknown; layerLayout?: Partial<ComparisonLayerLayout> };
        if (typeof parsed.title === "string") setComparisonPreviewTitle(parsed.title);
        if (typeof parsed.description === "string") setComparisonPreviewDescription(parsed.description);
        if (typeof parsed.manualMode === "boolean") setComparisonManualMode(parsed.manualMode);
        if (parsed.layerLayout) setComparisonLayerLayout({ ...defaultComparisonLayerLayout, ...parsed.layerLayout });
        const savedTheme = parsed.imageAppearance;
        const validColor = (value: unknown, fallback: string) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
        if (savedTheme) {
          const background = validColor(savedTheme.background, appearance.background);
          const panel = validColor(savedTheme.panel, appearance.panel);
          const panelGradient = parseGradientControl(savedTheme.panelGradient, panel);
          const gradientColors = Array.isArray(savedTheme.gradientColors) ? savedTheme.gradientColors.filter((value): value is string => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)).slice(0, 4) : [];
          setComparisonImageAppearance({
            accent: validColor(savedTheme.accent, appearance.accent), background, panel, panelGradient,
            panelBorder: validColor(savedTheme.panelBorder, appearance.border),
            portraitBorderColor: validColor(savedTheme.portraitBorderColor, appearance.accent),
            portraitBorderWidth: typeof savedTheme.portraitBorderWidth === "number" && Number.isFinite(savedTheme.portraitBorderWidth) ? Math.min(12, Math.max(0, savedTheme.portraitBorderWidth)) : 2,
            singleAgentPortraitPosition: savedTheme.singleAgentPortraitPosition === "build" || savedTheme.singleAgentPortraitPosition === "panel" ? savedTheme.singleAgentPortraitPosition : "right",
            rightPanelImage: typeof savedTheme.rightPanelImage === "string" && savedTheme.rightPanelImage.startsWith("data:image/") ? savedTheme.rightPanelImage : "",
            rightPanelImageWidth: typeof savedTheme.rightPanelImageWidth === "number" ? Math.max(0, savedTheme.rightPanelImageWidth) : 0,
            rightPanelImageHeight: typeof savedTheme.rightPanelImageHeight === "number" ? Math.max(0, savedTheme.rightPanelImageHeight) : 0,
            panelImageX: typeof savedTheme.panelImageX === "number" ? Math.max(0, Math.min(100, savedTheme.panelImageX)) : 50,
            panelImageY: typeof savedTheme.panelImageY === "number" ? Math.max(0, Math.min(100, savedTheme.panelImageY)) : 50,
            panelImageZoom: typeof savedTheme.panelImageZoom === "number" ? Math.max(100, Math.min(300, savedTheme.panelImageZoom)) : 100,
            rightPanelArtistCredit: typeof savedTheme.rightPanelArtistCredit === "string" ? savedTheme.rightPanelArtistCredit.slice(0, 100) : "",
            panelPortraitX: typeof savedTheme.panelPortraitX === "number" ? Math.max(0, Math.min(100, savedTheme.panelPortraitX)) : 50,
            panelPortraitY: typeof savedTheme.panelPortraitY === "number" ? Math.max(0, Math.min(100, savedTheme.panelPortraitY)) : 8,
            panelPortraitSize: typeof savedTheme.panelPortraitSize === "number" ? Math.max(20, Math.min(100, savedTheme.panelPortraitSize)) : 52,
            gradient: typeof savedTheme.gradient === "boolean" ? savedTheme.gradient : appearance.gradient,
            gradientColors: gradientColors.length > 1 ? gradientColors : [background, appearance.gradientEnd],
            gradientStyle: parseGradientStyle(savedTheme.gradientStyle),
            gradientAngle: parseGradientAngle(savedTheme.gradientAngle, savedTheme.gradientStyle, appearance.gradientAngle),
            gradientRadius: typeof savedTheme.gradientRadius === "number" ? Math.max(10, Math.min(200, savedTheme.gradientRadius)) : appearance.gradientRadius,
            gradientX: typeof savedTheme.gradientX === "number" ? Math.max(0, Math.min(100, savedTheme.gradientX)) : appearance.gradientX,
            gradientY: typeof savedTheme.gradientY === "number" ? Math.max(0, Math.min(100, savedTheme.gradientY)) : appearance.gradientY,
            text: validColor(savedTheme.text, appearance.text),
            textOutline: typeof savedTheme.textOutline === "boolean" ? savedTheme.textOutline : appearance.textOutline,
            textOutlineColor: validColor(savedTheme.textOutlineColor, appearance.textOutlineColor),
            textOutlineWidth: typeof savedTheme.textOutlineWidth === "number" && Number.isFinite(savedTheme.textOutlineWidth) ? Math.min(3, Math.max(0.5, savedTheme.textOutlineWidth)) : appearance.textOutlineWidth,
          });
        } else {
          setComparisonImageAppearance(imageAppearanceFromSite(appearance));
        }
      } else {
        setComparisonImageAppearance(imageAppearanceFromSite(appearance));
      }
    } catch { /* Preview text can be re-entered if local storage is unavailable. */ }
  }, [appearanceReady]);

  useEffect(() => () => { if (comparisonPreviewUrl) URL.revokeObjectURL(comparisonPreviewUrl); }, [comparisonPreviewUrl]);

  useEffect(() => {
    if (!customCatalogsReady) return;
    try {
      window.localStorage.setItem("zzz-damage-lab-custom-wengines", JSON.stringify(customWEngines));
      window.localStorage.setItem("zzz-damage-lab-custom-disc-drives", JSON.stringify(customDiscDrives));
      window.localStorage.setItem("zzz-damage-lab-custom-agents", JSON.stringify(customAgents));
    } catch { /* Custom catalog entries remain available for this session. */ }
  }, [customCatalogsReady, customWEngines, customDiscDrives, customAgents]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("zzz-damage-lab-character-builds");
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) setSavedCharacterBuilds(parsed.filter((item): item is SavedCharacterBuild => Boolean(item) && typeof item === "object" && typeof item.id === "string" && typeof item.agent === "string").map(normalizeImportedBuildMainStats));
      }
    } catch { /* Ignore unavailable or malformed saved builds. */ }
    setSavedBuildsReady(true);
  }, []);

  useEffect(() => {
    if (!savedBuildsReady) return;
    try { window.localStorage.setItem("zzz-damage-lab-character-builds", JSON.stringify(savedCharacterBuilds)); }
    catch { /* Saved builds remain usable for this session if storage is unavailable. */ }
  }, [savedBuildsReady, savedCharacterBuilds]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("zzz-damage-lab-team-presets");
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) setSavedTeamPresets(parsed.filter((preset): preset is SavedTeamPreset => Boolean(preset) && typeof preset === "object" && typeof preset.id === "string" && typeof preset.name === "string" && Array.isArray(preset.team)));
      }
    } catch { /* Ignore malformed team presets. */ }
    setSavedTeamPresetsReady(true);
  }, []);

  useEffect(() => {
    if (!savedTeamPresetsReady) return;
    try { window.localStorage.setItem("zzz-damage-lab-team-presets", JSON.stringify(savedTeamPresets)); }
    catch { /* Presets remain available for this session if storage is unavailable. */ }
  }, [savedTeamPresetsReady, savedTeamPresets]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("zzz-damage-lab-favorites");
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) setFavoriteEntries(parsed.filter((entry): entry is FavoriteEntry => Boolean(entry) && typeof entry === "object" && ["agent", "wengine", "disc", "rotation"].includes((entry as FavoriteEntry).type) && typeof (entry as FavoriteEntry).id === "string" && typeof (entry as FavoriteEntry).label === "string"));
      }
    } catch { /* Ignore malformed favorite data. */ }
    setFavoritesReady(true);
  }, []);

  useEffect(() => {
    if (!favoritesReady) return;
    try { window.localStorage.setItem("zzz-damage-lab-favorites", JSON.stringify(favoriteEntries)); }
    catch { /* Favorites remain available for this session if storage is unavailable. */ }
  }, [favoritesReady, favoriteEntries]);

  useEffect(() => () => { if (actionToastTimer.current !== null) window.clearTimeout(actionToastTimer.current); }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("zzz-damage-lab-cissia-starting-venom");
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) setCissiaStartingVenomByAgent(parsed as Record<string, string>);
      }
    } catch { /* Use the Mindscape default if saved starting Venom is unavailable. */ }
    setCissiaStartingVenomReady(true);
  }, []);

  useEffect(() => {
    if (!cissiaStartingVenomReady) return;
    try { window.localStorage.setItem("zzz-damage-lab-cissia-starting-venom", JSON.stringify(cissiaStartingVenomByAgent)); }
    catch { /* The manual starting Venom remains available for the current session. */ }
  }, [cissiaStartingVenomReady, cissiaStartingVenomByAgent]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("zzz-damage-lab-kit-starting-stacks");
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) setKitStartingStacksByAgent(parsed as Record<string, string>);
      }
    } catch { /* Start kit counters at zero if saved values are unavailable. */ }
    setKitStartingStacksReady(true);
  }, []);

  useEffect(() => {
    if (!kitStartingStacksReady) return;
    try { window.localStorage.setItem("zzz-damage-lab-kit-starting-stacks", JSON.stringify(kitStartingStacksByAgent)); }
    catch { /* Starting kit stacks remain available for the current session. */ }
  }, [kitStartingStacksReady, kitStartingStacksByAgent]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("zzz-damage-lab-kit-stack-resource-names");
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) setKitStackResourceNamesByAgent(parsed as Record<string, string>);
      }
    } catch { /* Use the generic resource label if saved names are unavailable. */ }
  }, []);

  useEffect(() => {
    try { window.localStorage.setItem("zzz-damage-lab-kit-stack-resource-names", JSON.stringify(kitStackResourceNamesByAgent)); }
    catch { /* Resource names remain available for the current session. */ }
  }, [kitStackResourceNamesByAgent]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("zzz-damage-lab-kit-stack-resource-visibility");
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) setKitStackResourceVisibleByAgent(parsed as Record<string, boolean>);
      }
    } catch { /* Show resource counters by default if saved preferences are unavailable. */ }
  }, []);

  useEffect(() => {
    try { window.localStorage.setItem("zzz-damage-lab-kit-stack-resource-visibility", JSON.stringify(kitStackResourceVisibleByAgent)); }
    catch { /* Visibility preferences remain available for the current session. */ }
  }, [kitStackResourceVisibleByAgent]);

  useEffect(() => {
    try {
      const savedCustomMoves = window.localStorage.getItem("zzz-damage-lab-custom-rotation-moves");
      if (savedCustomMoves) {
        const parsed: unknown = JSON.parse(savedCustomMoves);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          setCustomRotationMovesByAgent(Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, string[]] => Array.isArray(entry[1]) && entry[1].every((move) => typeof move === "string"))));
        }
      }
      const savedCustomMoveScalings = window.localStorage.getItem("zzz-damage-lab-custom-rotation-move-scalings");
      if (savedCustomMoveScalings) {
        const parsed: unknown = JSON.parse(savedCustomMoveScalings);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          const restored: Record<string, Record<string, string>> = {};
          for (const [agentName, rawScalings] of Object.entries(parsed)) {
            if (!rawScalings || typeof rawScalings !== "object" || Array.isArray(rawScalings)) continue;
            restored[agentName] = Object.fromEntries(Object.entries(rawScalings).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
          }
          setCustomRotationMoveScalings(restored);
        }
      }
      const savedRotations = window.localStorage.getItem("zzz-damage-lab-rotations");
      if (savedRotations) {
        const parsed: unknown = JSON.parse(savedRotations);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          const restored: Record<string, RotationStep[]> = {};
          for (const [agentName, rawSteps] of Object.entries(parsed)) {
            if (!Array.isArray(rawSteps)) continue;
            const steps = rawSteps.filter((step): step is RotationStep => Boolean(step) && typeof step === "object" && typeof step.ability === "string");
            restored[agentName] = steps.map((step) => syncStepToLevel(agentName, step));
          }
          setRotationStepsByAgent(restored);
        }
      }
    } catch {
      // Ignore malformed or unavailable local storage and start with empty rotations.
    }
    setCustomRotationMovesReady(true);
    setRotationDataReady(true);
  }, []);

  useEffect(() => {
    if (!customRotationMovesReady) return;
    try { window.localStorage.setItem("zzz-damage-lab-custom-rotation-moves", JSON.stringify(customRotationMovesByAgent)); }
    catch { /* Custom move names remain available for the current session. */ }
    try { window.localStorage.setItem("zzz-damage-lab-custom-rotation-move-scalings", JSON.stringify(customRotationMoveScalings)); }
    catch { /* Custom move scaling remains available for the current session. */ }
  }, [customRotationMovesReady, customRotationMovesByAgent, customRotationMoveScalings]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("zzz-damage-lab-rotation-agent-order");
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) setRotationAgentOrder(parsed.filter((name): name is string => typeof name === "string"));
      }
    } catch { /* Use the default team order if saved order data is unavailable. */ }
    setRotationAgentOrderReady(true);
  }, []);

  useEffect(() => {
    if (!rotationAgentOrderReady) return;
    try { window.localStorage.setItem("zzz-damage-lab-rotation-agent-order", JSON.stringify(rotationAgentOrder)); }
    catch { /* Rotation order remains available for the current session. */ }
  }, [rotationAgentOrderReady, rotationAgentOrder]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("zzz-damage-lab-rotation-mode");
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (parsed && typeof parsed === "object") {
          const { mode, duration } = parsed as { mode?: unknown; duration?: unknown };
          if (mode === "single" || mode === "team") setRotationMode(mode);
          if (typeof duration === "string") setTeamRotationDuration(duration);
          const { pattern } = parsed as { pattern?: unknown };
          if (Array.isArray(pattern)) setTeamActionPattern(pattern.filter((name): name is string => typeof name === "string"));
        }
      }
    } catch { /* Start in single-character mode if saved mode data is unavailable. */ }
    setRotationModeReady(true);
  }, []);

  useEffect(() => {
    if (!rotationModeReady) return;
    try { window.localStorage.setItem("zzz-damage-lab-rotation-mode", JSON.stringify({ mode: rotationMode, duration: teamRotationDuration, pattern: teamActionPattern })); }
    catch { /* Rotation mode remains available for the current session. */ }
  }, [rotationModeReady, rotationMode, teamRotationDuration, teamActionPattern]);

  useEffect(() => {
    if (!rotationDataReady) return;
    try {
      window.localStorage.setItem("zzz-damage-lab-rotations", JSON.stringify(storedRotationSteps));
    } catch {
      // The rotation editor remains usable when browser storage is unavailable.
    }
  }, [rotationDataReady, storedRotationSteps]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("zzz-damage-lab-saved-rotations");
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) setSavedRotations(parsed.filter((item): item is SavedRotation => Boolean(item) && typeof item === "object" && typeof item.id === "string" && typeof item.name === "string" && typeof item.agent === "string" && Array.isArray(item.steps)));
      }
    } catch { /* Ignore malformed or unavailable saved rotations. */ }
    setSavedRotationsReady(true);
  }, []);

  useEffect(() => {
    if (!savedRotationsReady) return;
    try { window.localStorage.setItem("zzz-damage-lab-saved-rotations", JSON.stringify(savedRotations)); }
    catch { /* Saved rotations remain usable for this session if storage is unavailable. */ }
  }, [savedRotationsReady, savedRotations]);

  const allAgents = [...customAgents, ...agents];
  const capturedComparisonBuilds = comparisonBuilds.filter((snapshot) => snapshot !== null);
  const comparisonAgentNames = Array.from(new Set(capturedComparisonBuilds.map((snapshot) => snapshot.agent)));
  const hasSingleComparisonAgent = comparisonAgentNames.length === 1;
  const comparisonPreviewAgent = allAgents.find((agent) => agent.name === comparisonAgentNames[0]);
  const comparisonPanelEditorWidth = 240;
  const comparisonPanelEditorHeight = Math.max(240, (190 + capturedComparisonBuilds.length * 250 + 48) * comparisonPanelEditorWidth / 270);
  const comparisonPanelPortraitSize = comparisonPanelEditorWidth * comparisonImageAppearance.panelPortraitSize / 100;
  const comparisonPanelPortraitDragPosition = comparisonPortraitDragPosition ?? { x: comparisonImageAppearance.panelPortraitX, y: comparisonImageAppearance.panelPortraitY };
  const comparisonPanelImagePosition = comparisonPanelImageDragPosition ?? { x: comparisonImageAppearance.panelImageX, y: comparisonImageAppearance.panelImageY };
  const comparisonPanelEditorImageWidth = comparisonImageAppearance.rightPanelImageWidth || 1200;
  const comparisonPanelEditorImageHeight = comparisonImageAppearance.rightPanelImageHeight || 1200;
  const comparisonPanelEditorImageScale = Math.max(comparisonPanelEditorWidth / comparisonPanelEditorImageWidth, comparisonPanelEditorHeight / comparisonPanelEditorImageHeight) * comparisonImageAppearance.panelImageZoom / 100;
  const comparisonPanelEditorImageSize = `${comparisonPanelEditorImageWidth * comparisonPanelEditorImageScale}px ${comparisonPanelEditorImageHeight * comparisonPanelEditorImageScale}px`;
  function getComparisonPanelImagePosition(clientX: number, clientY: number, start: NonNullable<typeof comparisonPanelImageDragPosition>, stage: HTMLElement) {
    const rect = stage.getBoundingClientRect();
    const imageWidth = comparisonImageAppearance.rightPanelImageWidth || 1200;
    const imageHeight = comparisonImageAppearance.rightPanelImageHeight || 1200;
    const coverScale = Math.max(rect.width / imageWidth, rect.height / imageHeight) * comparisonImageAppearance.panelImageZoom / 100;
    const horizontalTravel = Math.max(1, imageWidth * coverScale - rect.width);
    const verticalTravel = Math.max(1, imageHeight * coverScale - rect.height);
    return {
      x: Math.max(0, Math.min(100, start.initialX - (clientX - start.startX) / horizontalTravel * 100)),
      y: Math.max(0, Math.min(100, start.initialY - (clientY - start.startY) / verticalTravel * 100)),
    };
  }
  function getComparisonPanelPortraitPosition(clientX: number, clientY: number, stage: HTMLElement) {
    const rect = stage.getBoundingClientRect();
    const size = rect.width * comparisonImageAppearance.panelPortraitSize / 100;
    const xTravel = Math.max(1, rect.width - size);
    const yTravel = Math.max(1, rect.height - size);
    return {
      x: Math.max(0, Math.min(100, (clientX - rect.left - size / 2) / xTravel * 100)),
      y: Math.max(0, Math.min(100, (clientY - rect.top - size / 2) / yTravel * 100)),
    };
  }
  const factionOptions = Array.from(new Set(allAgents.map((agent) => agent.faction).filter(Boolean))).sort((a, b) => a.localeCompare(b));
  const allWEngines = [...wEngines, ...customWEngines];
  const allDiscDrives = [...discDrives, ...customDiscDrives];
  const discSelections = discSetAssignmentMode === "Manual"
    ? manualDiscSelections
    : discSetMode === "4+2"
      ? Array.from({ length: 6 }, (_, slot) => discSetChoices[slot < 4 ? 0 : 1] ?? "")
      : Array.from({ length: 6 }, (_, slot) => discSetChoices[Math.floor(slot / 2)] ?? "");
  const discSetGroupCount = discSetAssignmentMode === "Manual" ? 6 : discSetMode === "4+2" ? 2 : 3;
  const activeDiscGroupPieces = discSetAssignmentMode === "Manual" ? 1 : discSetMode === "4+2" && activeDiscSetGroup === 0 ? 4 : 2;
  const whiteWaterBalladPieces = discSelections.filter((setName) => setName === "White Water Ballad").length;
  const currentAgentFangedMetalPieces = discSelections.filter((setName) => setName === "Fanged Metal").length;
  const etherVeilCapableAgents = new Set(["Ye Shunguang", "Sunna", "Zhao", "Lucia", "Cissia", "Yidhari", "Nangong Yu", "Aria"]);
  const isEtherVeilProvider = (agentName: string) => etherVeilCapableAgents.has(agentName) || Boolean(allAgents.find((agent) => agent.name === agentName)?.hasEtherVeil);
  const mainAgentOptions = allAgents.filter(
    (agent) => agent.group === mainAgentGroup &&
      (mainAgentSpecialty === "All" || agent.specialty === mainAgentSpecialty) &&
      agent.name !== selectedAgent &&
      agent.name.toLowerCase().includes(mainAgentSearch.trim().toLowerCase())
  );

  const visibleAgents = allAgents.filter(
    (agent) =>
      (!agentFavoritesOnly || favoriteEntries.some((favorite) => favorite.type === "agent" && favorite.id === agent.id)) &&
      (!agentDatabaseSearch.trim() || `${agent.name} ${agent.element} ${agent.specialty} ${agent.faction}`.toLowerCase().includes(agentDatabaseSearch.trim().toLowerCase())) &&
      (agentDatabaseGroup === "All" || agent.group === agentDatabaseGroup) &&
      (selectedClass === "All" || agent.specialty === selectedClass) &&
      (agentFactionFilter === "All" || agent.faction === agentFactionFilter) &&
      (agentElementFilter === "All" || agent.element === agentElementFilter) &&
      (agentFeatureFilter === "All" || (agentFeatureFilter === "Ether Veil" ? isEtherVeilProvider(agent.name) : agentFeatureFilter === "Aftershock" ? Boolean(agent.hasAftershock) || aftershockAgentNames.has(agent.name) : Boolean(agent.isCustom))) &&
      (agentRankFilter === "All" || (agentRankFilter === "Unranked" ? !agent.rank : agent.rank === agentRankFilter))
  ).sort((left, right) => {
    if (Boolean(left.isCustom) !== Boolean(right.isCustom)) return left.isCustom ? -1 : 1;
    if (agentFavoritesFirst) { const isFav = (agent: Agent) => favoriteEntries.some((favorite) => favorite.type === "agent" && favorite.id === agent.id); const diff = Number(isFav(right)) - Number(isFav(left)); if (diff) return diff; }
    const releaseId = (agent: Agent) => Number(agentMoveCatalog[agent.id]?.source.match(/\/agents\/(\d+)\//)?.[1]) || 0;
    const releaseOrder = agentReleaseSort === "newest" ? releaseId(right) - releaseId(left) : releaseId(left) - releaseId(right);
    if (releaseOrder) return releaseOrder;
    const order = (agent: Agent) => agent.isCustom ? 0 : favoriteEntries.some((favorite) => favorite.type === "agent" && favorite.id === agent.id) ? 1 : 2;
    return order(left) - order(right);
  });

  const currentAgent =
    allAgents.find((agent) => agent.name === selectedAgent) ?? emptyAgentSelection;
  const enemyResistance = activeBoss ? String(activeBoss.resistances[baseElementForAttribute(currentAgent.element)] ?? 0) : calculatorEnemyResistance;
  const rotationOrderCandidates = [...new Set([currentAgent.name, ...team.filter(Boolean)].filter((name) => name && name !== "Choose an Agent"))];
  const orderedRotationAgents = [
    ...rotationAgentOrder.filter((name) => rotationOrderCandidates.includes(name)),
    ...rotationOrderCandidates.filter((name) => !rotationAgentOrder.includes(name)),
  ];
  const rotationTeamMembersKey = team.filter(Boolean).slice().sort().join("|");
  const rotationTeamName = team.some(Boolean) ? (savedTeamPresets.find((item) => item.id === loadedTeamPresetId && item.team.filter(Boolean).slice().sort().join("|") === rotationTeamMembersKey) ?? savedTeamPresets.find((item) => item.team.filter(Boolean).slice().sort().join("|") === rotationTeamMembersKey))?.name ?? "Unsaved team" : "";
  const remielleFluxElement = () => {
    const index = orderedRotationAgents.indexOf("Remielle");
    const next = index >= 0 && orderedRotationAgents.length > 1 ? allAgents.find((item) => item.name === orderedRotationAgents[(index + 1) % orderedRotationAgents.length]) : undefined;
    return next ? baseElementForAttribute(next.element) : null;
  };
  const partyEtherVeilProviders = [...new Set([currentAgent.name, ...team].filter((name) => name && name !== "Choose an Agent"))].filter(isEtherVeilProvider);
  const etherVeilToggleAvailable = partyEtherVeilProviders.length > 0;
  const activeEtherVeilProviders = etherVeilProviders.filter((name) => partyEtherVeilProviders.includes(name));
  const etherVeilActive = activeEtherVeilProviders.length > 0;
  const isEtherVeilPresetActive = (effect: TeamBuffPreset) => etherVeilActive && (!effect.requiresEtherVeilFrom || activeEtherVeilProviders.includes(effect.requiresEtherVeilFrom));
  const currentAgentMoveData = agentMoveCatalog[currentAgent.id];
  const specialtyStat = currentAgent.specialty === "Armorer"
    ? "Laceration DMG"
    : currentAgent.specialty === "Rupture"
      ? "Sheer Force"
      : undefined;
  const damageElement = (currentAgent.name === "Remielle" ? remielleFluxElement() : null) ?? baseElementForAttribute(currentAgent.element);
  const elementDamageStat = driveElementNames.includes(damageElement)
    ? `${damageElement} DMG`
    : undefined;
  const buffDefinitions = [
    ...buffInputDefinitions,
    ...(elementDamageStat ? [{ stat: elementDamageStat, label: `${damageElement} DMG`, unit: "%" }] : []),
    ...(currentAgent.specialty === "Armorer" ? [{ stat: "Laceration DMG", label: "Laceration DMG", unit: "%" }] : []),
  ];
  const teamBuffStatOptions = [...buffInputDefinitions.map((item) => item.stat), ...driveElementNames.map((element) => `${element} DMG`), "Laceration DMG", "DMG%", "Basic DMG%", "DMG Taken%", "Other Attribute DMG Taken%", "Stun DMG Multiplier%", "Stunned Chain Attack DMG%", "Target DEF Reduction%", "Target RES Reduction%", "Fire RES Reduction%", "Ice RES Reduction%", "Physical RES Reduction%", "Electric RES Reduction%", "Ether RES Reduction%", "Wind RES Reduction%"];
  const getAdditionalAbilityRule = (agentName: string): AdditionalAbilityRule | undefined => {
    const existing = additionalAbilityRules[agentName];
    if (existing) return existing;
    const custom = allAgents.find((agent) => agent.name === agentName)?.additionalAbility;
    if (!custom) return undefined;
    return {
      requirement: custom.requirement,
      triggers: custom.triggers ?? (custom.condition ? [{ condition: custom.condition, specialty: custom.specialty }] : [{ condition: "anyTeammate" }]),
      source: "",
    };
  };
  function getAgentConditionStat(agentName: string, stat: string): number {
    if (agentName === currentAgent.name) return Number(getPreCombatTotal(stat)) || 0;
    const slot = team.indexOf(agentName);
    const buildId = slot >= 0 ? teamBuildSelections[slot] : undefined;
    const build = buildId ? savedCharacterBuilds.find((item) => item.id === buildId && item.agent === agentName) : undefined;
    if (build?.stats[stat] !== undefined) return Number(build.stats[stat]) || 0;
    const agent = allAgents.find((item) => item.name === agentName);
    const baseValue = stat === "HP" ? agent?.baseStats.hp : stat === "ATK" ? agent?.baseStats.atk : stat === "DEF" ? agent?.baseStats.def : stat === "Impact" ? agent?.baseStats.impact : stat === "Crit Rate" ? agent?.baseStats.critRate : stat === "Crit DMG" ? agent?.baseStats.critDamage : stat === "Anomaly Proficiency" ? agent?.baseStats.anomalyProficiency : stat === "Anomaly Mastery" ? agent?.baseStats.anomalyMastery : undefined;
    return baseValue ?? 0;
  }
  function getCustomIfThenValue(agentName: string, buff: CustomAbilityBuff) {
    const rule = buff.ifThen;
    if (!rule) return { value: buff.value, conditionMet: true };
    const current = getAgentConditionStat(agentName, rule.conditionStat);
    const threshold = Number(rule.threshold) || 0;
    const conditionMet = rule.operator === ">" ? current > threshold : rule.operator === ">=" ? current >= threshold : rule.operator === "<" ? current < threshold : rule.operator === "<=" ? current <= threshold : current === threshold;
    if (!conditionMet) return { value: "0", conditionMet: false };
    const stepSize = Number(rule.stepSize) || 0;
    const stepBonus = Number(rule.bonusPerStep) || 0;
    const distanceFromThreshold = rule.operator === "<" || rule.operator === "<=" ? threshold - current : current - threshold;
    const steps = stepSize > 0 ? Math.floor(Math.max(0, distanceFromThreshold) / stepSize) : 0;
    let value = Math.max(0, steps * stepBonus);
    const cap = rule.maxBonus.trim() === "" ? undefined : Number(rule.maxBonus);
    if (cap !== undefined && Number.isFinite(cap)) value = Math.min(value, cap);
    return { value: String(Number(value.toFixed(2))), conditionMet: true };
  }
  // Drive Disc 4-piece effects for the set(s) an agent has equipped (live selections for the active agent, saved/assigned build for teammates).
  const discSetTeamPresets = (agentName: string): TeamBuffPreset[] => {
    const agentInfo = allAgents.find((item) => item.name === agentName);
    if (!agentInfo) return [];
    const slot = team.indexOf(agentName);
    const selectedBuildId = rotationBuildSelections[agentName] || (slot >= 0 ? teamBuildSelections[slot] : "");
    const assignedBuild = savedCharacterBuilds.find((item) => item.id === selectedBuildId && item.agent === agentName);
    const groups = agentName === currentAgent.name
      ? resolveDriveSetGroups(discSetAssignmentMode, manualDiscSelections, discSetMode, discSetChoices)
      : assignedBuild ? resolveDriveSetGroups(assignedBuild.discSetAssignmentMode, assignedBuild.manualDiscSelections, assignedBuild.discSetMode, assignedBuild.discSetChoices) : [];
    const wearerElement = baseElementForAttribute(agentInfo.element);
    return groups.filter((group) => group.pieces >= 4).flatMap((group) => {
      const set = allDiscDrives.find((item) => item.name === group.name);
      const entries: Array<{ label: string; stat: string; value: number; scope: "self" | "squad"; specialty?: string[]; element?: string }> = discSetBuffPresets[group.name] ?? (set?.fourPieceBuffs ?? []).map((buff) => ({ label: buff.stat, stat: buff.stat, value: Number(buff.value) || 0, scope: "self" as const }));
      return entries
        .filter((entry) => !entry.specialty || entry.specialty.includes(agentInfo.specialty))
        .filter((entry) => !entry.element || entry.element === wearerElement)
        .map((entry) => ({ label: `Disc Drive: ${group.name} 4-pc · ${entry.label}`, stat: entry.stat, value: String(entry.value), source: "discDrives.ts", ...(entry.scope === "self" ? { selfOnly: true } : {}) }));
    });
  };
  const getTeamBuffPresets = (agentName: string): TeamBuffPreset[] => {
    const existingBase = teamBuffPresets[agentName] ?? [];
    const kitBase = (kitBuffPresets[agentName] ?? []).filter((kit) => !existingBase.some((item) => item.stat === kit.stat && item.value === kit.value && (item.mindscape ?? 0) === (kit.mindscape ?? 0)));
    const base = [...existingBase, ...kitBase, ...discSetTeamPresets(agentName)];
    const owner = allAgents.find((agent) => agent.name === agentName);
    const custom = owner?.additionalAbility;
    const veilBuffs = (owner?.etherVeilBuffs ?? []).map((buff, index) => {
      const computed = getCustomIfThenValue(agentName, buff);
      return {
        label: `Ether Veil: ${buff.name || buff.stat} (${index + 1})`,
        stat: buff.stat,
        value: computed.value,
        source: "",
        requiresEtherVeil: true,
        requiresEtherVeilFrom: agentName,
        dynamicValue: Boolean(buff.ifThen),
        conditionMet: computed.conditionMet,
      };
    });
    base.push(...((owner as AgentWithBaseBuffs | undefined)?.baseBuffs ?? []).map((buff, index) => ({ label: `Base buff: ${buff.name || buff.stat} (${index + 1})`, stat: buff.stat, value: buff.value, source: "", selfOnly: buff.selfOnly })));
    if (!custom) return [...base, ...veilBuffs];
    const customBuffs = custom.buffs ?? (custom.stat ? [{ id: "legacy-additional-buff", name: "", stat: custom.stat, value: custom.value ?? "", ifThen: custom.ifThen }] : []);
    return [...base, ...veilBuffs, ...customBuffs.map((buff, index) => {
      const computed = getCustomIfThenValue(agentName, buff);
      return { label: `Additional Ability: ${custom.effectName || "Custom effect"} · ${buff.name || buff.stat} (${index + 1})`, stat: buff.stat, value: computed.value, source: "", selfOnly: custom.selfOnly, dynamicValue: Boolean(buff.ifThen), conditionMet: computed.conditionMet };
    })];
  };
  const getTeamBuffSetting = (agentName: string, effect: TeamBuffPreset) => {
    const saved = teamBuffSettings[`${agentName}::${effect.label}`];
    return saved
      ? { ...saved, ...(effect.dynamicValue ? { stat: effect.stat, value: effect.value } : {}) }
      : { enabled: true, stat: effect.stat, value: effect.value };
  };
  const selectedWEngine = allWEngines.find((item) => item.name === engine);
  const getTeamEngineChoice = (slot: number, agentName: string) => {
    const explicit = teamEngineSelections[slot];
    if (explicit) return explicit;
    const build = savedCharacterBuilds.find((item) => item.id === teamBuildSelections[slot]);
    if (build) return build.engine;
    return agentName === currentAgent.name ? selectedWEngine?.name ?? "None" : "None";
  };
  const resolveDriveSetGroups = (assignmentMode: "Preset" | "Manual", manual: string[], mode: "4+2" | "2+2+2", choices: string[]): DriveSetGroup[] => {
    if (assignmentMode === "Manual") return [...new Set(manual.filter(Boolean))].map((name) => ({ name, pieces: manual.filter((piece) => piece === name).length }));
    return (mode === "4+2" ? [{ name: choices[0] ?? "", pieces: 4 }, { name: choices[1] ?? "", pieces: 2 }] : choices.slice(0, 3).map((name) => ({ name, pieces: 2 }))).filter((group) => group.name);
  };
  const agentHasFangedMetalFourPiece = (agentName: string) => {
    const slot = team.indexOf(agentName);
    const selectedBuildId = rotationBuildSelections[agentName] || (slot >= 0 ? teamBuildSelections[slot] : "");
    const build = savedCharacterBuilds.find((item) => item.id === selectedBuildId && item.agent === agentName);
    const hasSavedFangedSet = Boolean(build && resolveDriveSetGroups(build.discSetAssignmentMode, build.manualDiscSelections, build.discSetMode, build.discSetChoices).some((group) => group.name === "Fanged Metal" && group.pieces >= 4));
    return hasSavedFangedSet || (agentName === currentAgent.name && currentAgentFangedMetalPieces >= 4);
  };
  const teamHasFangedMetalFourPiece = [...new Set([currentAgent.name, ...team])].some((name) => agentHasFangedMetalFourPiece(name));
  const getTeamLoadoutSummary = (slot: number, agentName: string) => {
    const build = savedCharacterBuilds.find((item) => item.id === teamBuildSelections[slot]);
    const engineName = getTeamEngineChoice(slot, agentName);
    const refinement = normalizeEngineRefinement(teamEngineRefinements[slot] ?? build?.engineRefinement ?? (agentName === currentAgent.name ? engineRefinement : undefined));
    const groups = build
      ? resolveDriveSetGroups(build.discSetAssignmentMode, build.manualDiscSelections, build.discSetMode, build.discSetChoices)
      : agentName === currentAgent.name
        ? resolveDriveSetGroups(discSetAssignmentMode, manualDiscSelections, discSetMode, discSetChoices)
        : [];
    return {
      engine: engineName === "None" ? "None equipped" : `${engineName} · ${refinement}`,
      discs: groups.map((group) => `${group.name} (${group.pieces}-pc)`).join(" · ") || "No Drive Disc sets",
    };
  };
  const compatibleTeamEngines = (agentName: string) => {
    const specialty = allAgents.find((item) => item.name === agentName)?.specialty;
    return allWEngines.filter((item) => item.specialty === specialty);
  };
  const abilityCheckMemberNames = [...new Set([...team.filter(Boolean), currentAgent.name].filter((name) => name && name !== "Choose an Agent"))];
  const sunnaCatGazeEligible = abilityCheckMemberNames.includes("Sunna") && (currentAgent.specialty === "Attack" || currentAgent.specialty === "Anomaly");
  const teamAftershockProviders = abilityCheckMemberNames.filter((name) => aftershockAgentNames.has(name) || Boolean(allAgents.find((agent) => agent.name === name)?.hasAftershock));
  const aftershockEligible = teamAftershockProviders.some((name) => name !== currentAgent.name);
  const aftershockSkillCap = (agentName: string) => skillLevelCap(agentName === currentAgent.name ? mindscape : teamMindscapes[team.indexOf(agentName)] ?? "M0");
  const aftershockStepMultiplier = (agentName: string) => aftershockMultiplierAtLevel(agentName, aftershockSkillCap(agentName));
  const isAdditionalAbilityMet = (agentName: string) => {
    const agent = allAgents.find((item) => item.name === agentName);
    const rule = getAdditionalAbilityRule(agentName);
    if (!agent || !rule) return false;
    if (rule.alwaysActive || rule.triggers?.some((trigger) => trigger.condition === "always")) return true;
    const teammates = abilityCheckMemberNames.filter((name) => name !== agentName).map((name) => allAgents.find((item) => item.name === name)).filter((item): item is Agent => Boolean(item));
    if (rule.triggers) return teammates.some((other) => rule.triggers?.some((trigger) => trigger.condition === "anyTeammate" || (trigger.condition === "sameFaction" && agent.faction !== "Unknown" && agent.faction === other.faction) || (trigger.condition === "sameElement" && agent.element !== "Unknown" && agent.element === other.element) || (trigger.condition === "specialty" && trigger.specialty === other.specialty)));
    return teammates.some((other) => Boolean(rule.specialties?.includes(other.specialty)) || Boolean(rule.sameFaction && ((agent.faction !== "Unknown" && agent.faction === other.faction) || (roscaeliferFactionGroup.has(agent.name) && roscaeliferFactionGroup.has(other.name)))) || Boolean(rule.sameElement && agent.element !== "Unknown" && agent.element === other.element) || Boolean(rule.anyTeammate));
  };
  const isAdditionalAbilityPreset = (effect?: TeamBuffPreset) => Boolean(effect?.label.startsWith("Additional Ability:"));
  const teamBuffMindscapeLevel = (agentName: string) => {
    const slot = team.indexOf(agentName);
    const assignedRotationBuild = savedCharacterBuilds.find((item) => item.agent === agentName && item.id === rotationBuildSelections[agentName])
      ?? (slot >= 0 ? savedCharacterBuilds.find((item) => item.agent === agentName && item.id === teamBuildSelections[slot]) : undefined);
    if (assignedRotationBuild) return Number(String(assignedRotationBuild.mindscape ?? "M0").replace("M", "")) || 0;
    const level = slot >= 0 ? teamMindscapes[slot] ?? "M0" : "M0";
    return Number(level.replace("M", "")) || 0;
  };
  const stunBuffProviders = [...new Set([...team.filter(Boolean), currentAgent.name].filter((name) => name && name !== "Choose an Agent"))];
  const stunBuffMindscapeLevel = (agentName: string) => agentName === currentAgent.name ? Number(mindscape.replace("M", "")) || 0 : teamBuffMindscapeLevel(agentName);
  const unstunnedStunDamageBonus = stunBuffProviders.reduce((total, agentName) => {
    const effects = getTeamBuffPresets(agentName);
    return total + effects.reduce((agentTotal, effect) => {
      if (effect.stat !== "Stun DMG Multiplier%" || !effect.appliesWhileUnstunned || (effect.mindscape && stunBuffMindscapeLevel(agentName) < effect.mindscape) || effect.conditionMet === false || (effect.requiresEtherVeil && !isEtherVeilPresetActive(effect)) || (isAdditionalAbilityPreset(effect) && (!isAdditionalAbilityMet(agentName) || (effect.selfOnly && currentAgent.name !== agentName)))) return agentTotal;
      const setting = getTeamBuffSetting(agentName, effect);
      return setting.enabled && setting.stat === "Stun DMG Multiplier%" ? agentTotal + (Number(setting.value) || 0) : agentTotal;
    }, 0);
  }, 0);
  const rotationAssignedBuildFor = (agentName: string) => savedCharacterBuilds.find((item) => item.agent === agentName && item.id === rotationBuildSelections[agentName]);
  const teamEngines = team.flatMap((agentName, slot) => {
    if (!agentName) return [];
    let name = getTeamEngineChoice(slot, agentName);
    const rotationBuild = agentName !== currentAgent.name ? rotationAssignedBuildFor(agentName) : undefined;
    const usingRotationEngine = (!name || name === "None") && Boolean(rotationBuild?.engine);
    if (usingRotationEngine && rotationBuild) name = rotationBuild.engine;
    if (!name || name === "None") return [];
    const build = savedCharacterBuilds.find((item) => item.id === teamBuildSelections[slot]);
    const refinement = usingRotationEngine
      ? rotationBuild?.engineRefinement
      : agentName === currentAgent.name && name === selectedWEngine?.name
        ? engineRefinement
        : teamEngineRefinements[slot] ?? build?.engineRefinement;
    const effectEnabled = agentName === currentAgent.name
      ? engineEffectEnabled
      : rotationEngineEffects[agentName] ?? true;
    return [{ name, refinement: normalizeEngineRefinement(refinement), agent: agentName, effectEnabled }];
  });
  if (selectedWEngine && selectedWEngine.specialty === currentAgent.specialty && !teamEngines.some((equipped) => equipped.name === selectedWEngine.name && equipped.agent === currentAgent.name)) {
    teamEngines.push({ name: selectedWEngine.name, refinement: normalizeEngineRefinement(engineRefinement), agent: currentAgent.name, effectEnabled: engineEffectEnabled });
  }
  const selectedEnginePassives = [...new Map(teamEngines.map((equipped) => [equipped.name, equipped])).values()].flatMap((equipped) => {
    const selected = allWEngines.find((item) => item.name === equipped.name);
    const wearer = allAgents.find((item) => item.name === equipped.agent);
    if (!selected || (wearer && wearer.specialty !== selected.specialty)) return [];
    const passiveDescription = wEnginePassiveDescriptions[equipped.name] ?? "";
    if (hasConditionalEnginePassive(passiveDescription) && !equipped.effectEnabled) return [];
    return (wEngineTeamPassives[equipped.name] ?? []).map((passive) => ({ ...passive, value: String(passive.refinementValues?.[refinementIndex(equipped.refinement)] ?? passive.value) }));
  });
  const teamBuffTotalsCache = new Map<string, Record<string, number>>();
  const buildTeamBuffTotalsFor = (recipientName: string): Record<string, number> => {
  const totals = stunBuffProviders.reduce<Record<string, number>>((totals, agentName) => {
    for (const preset of getTeamBuffPresets(agentName)) {
      const mindscapeUnlocked = !preset.mindscape || stunBuffMindscapeLevel(agentName) >= preset.mindscape;
      if (preset.stat === "Stun DMG Multiplier%" || isAdditionalAbilityPreset(preset) || !mindscapeUnlocked || preset.conditionMet === false || (preset.selfOnly && recipientName !== agentName) || (preset.requiresEtherVeil && !isEtherVeilPresetActive(preset))) continue;
      const setting = getTeamBuffSetting(agentName, preset);
      if (setting.enabled && setting.stat) totals[setting.stat] = (totals[setting.stat] ?? 0) + (Number(setting.value) || 0);
    }
    return totals;
  }, {});
  totals["Stun DMG Multiplier%"] = stunBuffProviders.reduce((total, agentName) => {
    const effects = getTeamBuffPresets(agentName);
    return total + effects.reduce((agentTotal, effect) => {
      if (effect.stat !== "Stun DMG Multiplier%" || (effect.mindscape && stunBuffMindscapeLevel(agentName) < effect.mindscape) || effect.conditionMet === false || (effect.requiresEtherVeil && !isEtherVeilPresetActive(effect)) || (isAdditionalAbilityPreset(effect) && (!isAdditionalAbilityMet(agentName) || (effect.selfOnly && recipientName !== agentName)))) return agentTotal;
      const setting = getTeamBuffSetting(agentName, effect);
      return setting.enabled && setting.stat === "Stun DMG Multiplier%" ? agentTotal + (Number(setting.value) || 0) : agentTotal;
    }, 0);
  }, 0);
  for (const agentName of stunBuffProviders) {
    for (const effect of getTeamBuffPresets(agentName)) {
      if (!isAdditionalAbilityPreset(effect) || effect.stat === "Stun DMG Multiplier%" || !isAdditionalAbilityMet(agentName) || effect.conditionMet === false || (effect.selfOnly && recipientName !== agentName) || (effect.mindscape && stunBuffMindscapeLevel(agentName) < effect.mindscape)) continue;
      const setting = getTeamBuffSetting(agentName, effect);
      if (setting.enabled && setting.stat) totals[setting.stat] = (totals[setting.stat] ?? 0) + (Number(setting.value) || 0);
    }
  }
  for (const passive of selectedEnginePassives) totals[passive.stat] = (totals[passive.stat] ?? 0) + Number(passive.value);
    {
      const recipientAgent = allAgents.find((item) => item.name === recipientName);
      const recipientIsActive = recipientName === currentAgent.name;
      const recipientSlot = team.indexOf(recipientName);
      const recipientBuild = recipientIsActive ? undefined : rotationAssignedBuildFor(recipientName) ?? (recipientSlot >= 0 ? savedCharacterBuilds.find((item) => item.agent === recipientName && item.id === teamBuildSelections[recipientSlot]) : undefined);
      const recipientEngineName = recipientIsActive ? selectedWEngine?.name : ((recipientSlot >= 0 && teamEngineSelections[recipientSlot]) || recipientBuild?.engine);
      const recipientEngine = recipientEngineName ? allWEngines.find((item) => item.name === recipientEngineName) : undefined;
      const recipientRefinement = recipientIsActive ? engineRefinement : normalizeEngineRefinement(recipientBuild?.engineRefinement ?? (recipientSlot >= 0 ? teamEngineRefinements[recipientSlot] : undefined));
      const recipientEffectOn = recipientIsActive ? engineEffectEnabled : (rotationEngineEffects[recipientName] ?? true);
      if (recipientEngine && recipientAgent && recipientEngine.specialty === recipientAgent.specialty) {
        if (!wEngineTeamPassives[recipientEngine.name] && recipientEngine.name !== "Cloudcleave Radiance") {
          for (const effect of parseEnginePassiveEffects(wEnginePassiveDescriptions[recipientEngine.name] ?? "", recipientRefinement)) {
            if (!effect.conditional || recipientEffectOn) totals[effect.stat] = (totals[effect.stat] ?? 0) + effect.value;
          }
        }
        if (recipientEngine.customBuffs) {
          for (const buff of recipientEngine.customBuffs) totals[buff.stat] = (totals[buff.stat] ?? 0) + (Number(buff.value) || 0);
        }
      }
    }
    return totals;
  };
  const teamBuffTotalsFor = (recipientName: string) => {
    const cached = teamBuffTotalsCache.get(recipientName);
    if (cached) return cached;
    const computed = buildTeamBuffTotalsFor(recipientName);
    teamBuffTotalsCache.set(recipientName, computed);
    return computed;
  };
  const enabledTeamBuffTotals = teamBuffTotalsFor(currentAgent.name);
  const statNames = [
    ...standardStatNames,
    ...(elementDamageStat ? [elementDamageStat] : []),
    ...(currentAgent.specialty === "Armorer" ? ["Overcrit"] : []),
    ...(specialtyStat ? [specialtyStat] : []),
  ];

  const attackerLevelCoefficient = 794;
  const resolvedDamageBasis = damageBasis === "Sheer Force" && currentAgent.specialty !== "Rupture" ? "ATK" : damageBasis === "Sharp" && currentAgent.specialty !== "Armorer" ? "ATK" : damageBasis;
  const isAnomalyDamage = resolvedDamageBasis === "Anomaly";
  const isSharpDamage = resolvedDamageBasis === "Sharp";
  const attackStatForDamage = resolvedDamageBasis === "Sheer Force" ? "Sheer Force" : isSharpDamage ? "DEF" : "ATK";
  const baseDamageStat = Number(getFinalStatTotal(attackStatForDamage)) || 0;
  const skillScale = Math.max(0, Number(skillMultiplier) || 0) / 100;
  const anomalyProcScale = Math.max(0, Number(anomalyMultiplier) || 0) / 100;
  const anomalyProficiencyMultiplier = Math.max(0, Number(getFinalStatTotal("Anomaly Proficiency")) || 0) / 100;
  const anomalyLevelFactor = Math.max(0, Number(anomalyLevelMultiplier) || 0);
  const bangbooTeamMembers = [...new Set([...team.filter(Boolean), currentAgent.name])].map((name) => allAgents.find((agent) => agent.name === name)).filter((agent): agent is Agent => Boolean(agent));
  const filteredBangboos = teamBangbooSuggestions.filter((name) => {
    if (bangbooRankFilter !== "All ranks" && bangbooData[name].rank !== bangbooRankFilter[0]) return false;
    if (bangbooEffectFilter !== "All effects" && !bangbooCategories(name).includes(bangbooEffectFilter)) return false;
    if (bangbooTeamOnly) { const passive = bangbooPassives[name]; if (!passive) return false; const requirement = { ...passive.requirement, count: bangbooCoreInfo(name)?.reqs?.[bangbooCore - 1] ?? passive.requirement.count }; if (bangbooRequirementMet(requirement, bangbooTeamMembers) !== true) return false; }
    return true;
  });
  const activeBangbooPassive = bangbooPassives[teamBangboo.trim()];
  const activeBangbooRequirement = activeBangbooPassive ? { ...activeBangbooPassive.requirement, count: bangbooCoreInfo(teamBangboo.trim())?.reqs?.[bangbooCore - 1] ?? activeBangbooPassive.requirement.count } : undefined;
  const bangbooChainDmgValue = bangbooCoreInfo(teamBangboo.trim())?.chain?.[bangbooCore - 1] ?? activeBangbooPassive?.chainAttackDmg ?? 0;
  const bangbooChainDmgBonus = activeBangbooRequirement && attackType === "Chain Attack" && bangbooRequirementMet(activeBangbooRequirement, bangbooTeamMembers) === true ? bangbooChainDmgValue : 0;
  const attackTypeBonus = (attackType === "Chain Attack" && enemyState === "Stunned" ? (enabledTeamBuffTotals["Stunned Chain Attack DMG%"] ?? 0) : 0) + (attackType === "Basic Attack" ? (enabledTeamBuffTotals["Basic DMG%"] ?? 0) : 0) + bangbooChainDmgBonus;
  const cloudcleaveVeilDamageBonus = selectedWEngine?.name === "Cloudcleave Radiance" && etherVeilActive ? 25 : 0;
  const yeShunguangUnityDamageBonus = currentAgent.name === "Ye Shunguang" ? 25 + (Number(mindscape.replace("M", "")) >= 1 ? 10 : 0) : 0;
  const damageBonusPercent = Math.max(-100, Number(getFinalStatTotal(elementDamageStat ?? "")) || 0) + (Number(extraDamageBonus) || 0) + (enabledTeamBuffTotals["DMG%"] ?? 0) + attackTypeBonus + cloudcleaveVeilDamageBonus + yeShunguangUnityDamageBonus;
  const damageBonusMultiplier = Math.max(0, 1 + damageBonusPercent / 100);
  const stepEtherVeilProviders = (step: RotationStep): string[] => step.etherVeilProviders ? step.etherVeilProviders.filter((name) => partyEtherVeilProviders.includes(name)) : step.inEtherVeil === false ? [] : activeEtherVeilProviders;
  const isStepInEtherVeil = (step: RotationStep) => step.etherVeilProviders ? stepEtherVeilProviders(step).length > 0 : step.inEtherVeil ?? etherVeilActive;
  const rotationDamageBonusMultiplier = (step: RotationStep) => {
    const veilBonus = selectedWEngine?.name === "Cloudcleave Radiance" && isStepInEtherVeil(step) ? 25 : 0;
    const actionBuffBonus = getActionBuffTotals(step).damageBonus;

    return Math.max(
      0,
      1 + (damageBonusPercent - cloudcleaveVeilDamageBonus + veilBonus + actionBuffBonus) / 100
    );
  };
  const anomalyDamageBonusMultiplier = Math.max(0, 1 + (Number(anomalyDamageBonus) || 0) / 100);
  const sharpDamageMultiplier = Math.max(0, 1 + (Number(sharpDamageBonus) || 0) / 100);
  const rawCritRate = Math.max(0, Number(getFinalStatTotal("Crit Rate")) || 0);
  const critRate = Math.min(100, rawCritRate) / 100;
  const critDamage = Math.max(0, Number(getFinalStatTotal("Crit DMG")) || 0) / 100;
  const lacerationBonus = Math.max(0, Number(getFinalStatTotal("Laceration DMG")) || 0) / 100;
  const critMultiplier = critMode === "Critical" ? 1 + critDamage : critMode === "Non-critical" ? 1 : 1 + critRate * critDamage;
  const armorerExtraCritChance = Math.min(100, Math.max(0, rawCritRate - 100)) / 100;
  const armorerLacerationMultiplier = critMode === "Non-critical" ? 1 : critMode === "Critical"
    ? 1 + lacerationBonus * (1 + armorerExtraCritChance)
    : 1 + critRate * lacerationBonus * (1 + armorerExtraCritChance);
  const effectiveCritMultiplier = isSharpDamage ? armorerLacerationMultiplier : isAnomalyDamage && !anomalyCanCrit ? 1 : critMultiplier;
  const penRatio = Math.min(100, Math.max(0, Number(getFinalStatTotal("PEN Ratio")) || 0)) / 100;
  const penFlat = Math.max(0, Number(getFinalStatTotal("PEN")) || 0);
  const yeShunguangUnityDefenseIgnore = currentAgent.name === "Ye Shunguang" && Number(mindscape.replace("M", "")) >= 1 ? 20 : 0;
  const targetDefenseReduction = Math.min(100, Math.max(0, (enabledTeamBuffTotals["Target DEF Reduction%"] ?? 0) + yeShunguangUnityDefenseIgnore)) / 100;
  const effectiveEnemyDefense = Math.max(0, (Number(enemyDefense) || 0) * (1 - targetDefenseReduction) * (1 - penRatio) - penFlat);
  const defenseMultiplier = attackerLevelCoefficient / (attackerLevelCoefficient + effectiveEnemyDefense);
  const matchingElementResReduction = enabledTeamBuffTotals[`${damageElement} RES Reduction%`] ?? 0;
  const cloudcleaveResIgnore = selectedWEngine?.name === "Cloudcleave Radiance" ? 20 : 0;
  const targetResReduction = (enabledTeamBuffTotals["Target RES Reduction%"] ?? 0) + matchingElementResReduction + cloudcleaveResIgnore;
  const resistanceMultiplier = Math.max(0, 1 - ((Number(enemyResistance) || 0) - targetResReduction) / 100);
  // Same as the two multipliers above, with an action's own DEF ignore / RES ignore (from W-Engine buffs) added on top.
  const defenseMultiplierWithIgnore = (extraIgnore: number) => extraIgnore ? attackerLevelCoefficient / (attackerLevelCoefficient + Math.max(0, (Number(enemyDefense) || 0) * (1 - Math.min(100, Math.max(0, (enabledTeamBuffTotals["Target DEF Reduction%"] ?? 0) + yeShunguangUnityDefenseIgnore + extraIgnore)) / 100) * (1 - penRatio) - penFlat)) : defenseMultiplier;
  const resistanceMultiplierWithIgnore = (extraIgnore: number) => extraIgnore ? Math.max(0, 1 - ((Number(enemyResistance) || 0) - (targetResReduction + extraIgnore)) / 100) : resistanceMultiplier;
  const usesStunMultiplier = enemyState === "Stunned" || (currentAgent.name === "Ye Shunguang" && yeEnlightenedMindActive);
  const targetStunDamageFactor = usesStunMultiplier ? (Math.max(0, Number(stunDamageMultiplier) || 0) + (enabledTeamBuffTotals["Stun DMG Multiplier%"] ?? 0)) / 100 : 1 + unstunnedStunDamageBonus / 100;
  const targetDamageTakenMultiplier = targetStunDamageFactor * (1 + (enabledTeamBuffTotals["DMG Taken%"] ?? 0) / 100) * (damageElement !== "Ice" ? 1 + (enabledTeamBuffTotals["Other Attribute DMG Taken%"] ?? 0) / 100 : 1);
  const targetDamageMultiplierForRotationStep = (step: RotationStep, agentElement = currentAgent.name === "Remielle" ? damageElement : currentAgent.element, totals: Record<string, number> = enabledTeamBuffTotals, forceStun = false) => {
    const stepDamageElement = baseElementForAttribute(agentElement);
    const stepIsStunned = step.inStun ?? (enemyState === "Stunned" || forceStun || (currentAgent.name === "Ye Shunguang" && yeEnlightenedMindActive));
    const stunFactor = stepIsStunned
      ? (Math.max(0, Number(stunDamageMultiplier) || 0) + (totals["Stun DMG Multiplier%"] ?? 0)) / 100
      : 1 + unstunnedStunDamageBonus / 100;
    return stunFactor * (1 + (totals["DMG Taken%"] ?? 0) / 100) * (stepDamageElement !== "Ice" ? 1 + (totals["Other Attribute DMG Taken%"] ?? 0) / 100 : 1);
  };
  const damageBreakdown = [
    { label: isSharpDamage ? "Final DEF (Sharp scaling)" : resolvedDamageBasis === "Sheer Force" ? "Base Sheer Force" : "Final ATK", value: baseDamageStat, display: baseDamageStat.toFixed(1) },
    ...(isAnomalyDamage ? [
      { label: "Anomaly proc multiplier", value: anomalyProcScale, display: anomalyProcScale.toFixed(2) + "× (" + anomalyMultiplier + "% ATK)" },
      { label: "Anomaly Proficiency (AP ÷ 100)", value: anomalyProficiencyMultiplier, display: anomalyProficiencyMultiplier.toFixed(3) + "×" },
      { label: "Anomaly level multiplier", value: anomalyLevelFactor, display: anomalyLevelFactor.toFixed(3) + "×" },
      { label: "Elemental / general DMG bonus", value: damageBonusMultiplier, display: damageBonusMultiplier.toFixed(3) + "× (" + damageBonusPercent.toFixed(1) + "%)" },
      { label: "Anomaly DMG bonus", value: anomalyDamageBonusMultiplier, display: anomalyDamageBonusMultiplier.toFixed(3) + "× (" + (Number(anomalyDamageBonus) || 0).toFixed(1) + "%)" },
      { label: "Crit factor", value: effectiveCritMultiplier, display: anomalyCanCrit ? effectiveCritMultiplier.toFixed(3) + "×" : "1.000× (standard Anomaly cannot crit)" },
    ] : isSharpDamage ? [
      { label: "Skill multiplier of DEF", value: skillScale, display: skillScale.toFixed(2) + "× (" + skillMultiplier + "% DEF)" },
      { label: "Elemental / general DMG bonus", value: damageBonusMultiplier, display: damageBonusMultiplier.toFixed(3) + "× (" + damageBonusPercent.toFixed(1) + "%)" },
      { label: "Sharp DMG bonus", value: sharpDamageMultiplier, display: sharpDamageMultiplier.toFixed(3) + "× (" + (Number(sharpDamageBonus) || 0).toFixed(1) + "%)" },
      { label: "Laceration crit factor", value: effectiveCritMultiplier, display: effectiveCritMultiplier.toFixed(3) + "× (Laceration " + lacerationBonus.toFixed(1) + "%; Crit Rate " + rawCritRate.toFixed(1) + "%)" },
    ] : [
      { label: "Skill multiplier", value: skillScale, display: skillScale.toFixed(2) + "× (" + skillMultiplier + "% ATK)" },
      { label: "Damage bonus", value: damageBonusMultiplier, display: damageBonusMultiplier.toFixed(3) + "× (" + damageBonusPercent.toFixed(1) + "%)" },
      { label: critMode === "Expected" ? "Expected crit factor" : critMode + " factor", value: effectiveCritMultiplier, display: effectiveCritMultiplier.toFixed(3) + "×" },
    ]),
    { label: "Enemy defense factor (Lv. 60 attacker)", value: defenseMultiplier, display: defenseMultiplier.toFixed(3) + "×" },
    { label: "Enemy resistance factor", value: resistanceMultiplier, display: resistanceMultiplier.toFixed(3) + "×" },
    { label: usesStunMultiplier ? currentAgent.name === "Ye Shunguang" && yeEnlightenedMindActive && enemyState !== "Stunned" ? "Ye Enlightened Mind stun factor" : "Stun damage-taken factor" : "Target state factor", value: targetDamageTakenMultiplier, display: targetDamageTakenMultiplier.toFixed(3) + "×" },
  ];
  const mainHitDamage = damageBreakdown.reduce((product, factor) => product * factor.value, 1);
  const maimScale = Math.max(0, Number(maimMultiplier) || 0) / 100;
  const maimCount = Math.min(3, Math.max(0, Math.floor(Number(maimInstances) || 0)));
  const maimDamagePerInstance = isSharpDamage
    ? baseDamageStat * maimScale * damageBonusMultiplier * sharpDamageMultiplier *
      armorerLacerationMultiplier * defenseMultiplier * resistanceMultiplier * targetDamageTakenMultiplier
    : 0;
  const totalMaimDamage = maimDamagePerInstance * maimCount;
  const estimatedDamage = mainHitDamage + totalMaimDamage;
  // Rotation moves are direct skill hits. For Anomaly agents, the calculator's
  // main estimate can be an Anomaly proc (which may have a blank/zero proc
  // multiplier), so derive move damage from ATK instead of scaling that proc.
  const cissiaVenomAddedByStep = (step: RotationStep) => {
    if (step.ability === "Basic Attack: Tongue Flick") return (step.inStun ?? enemyState === "Stunned") ? 3 : 2;
    if (step.ability === "EX Special Attack: Venomous Bite") return 3 + Math.min(3, Math.floor(Math.max(0, Number(step.cissiaExtraEnergy) || 0) / 20));
    if (step.ability === "Chain Attack: Gang Operation" || step.ability === "Ultimate: Ophidiophobia") return 3 + (Number(mindscape.replace("M", "")) >= 2 && (step.inStun ?? enemyState === "Stunned") ? 3 : 0);
    return 0;
  };
  const cissiaVenomStacksBefore = (step: RotationStep) => {
    if (currentAgent.name !== "Cissia") return 0;
    const manualStartingVenom = cissiaStartingVenomByAgent.Cissia;
    let stacks = manualStartingVenom === undefined ? (Number(mindscape.replace("M", "")) >= 1 ? 6 : 3) : Math.max(0, Number(manualStartingVenom) || 0);
    for (const item of rotationStepsByAgent.Cissia ?? []) {
      if (item.id === step.id) break;
      if (item.ability === "Corrode Bone") stacks = Math.max(0, stacks - Math.max(0, Math.floor(Number(item.hits) || 0)));
      else if (item.ability === "Basic Attack: Serpent's Kiss" && Math.max(0, Math.floor(Number(item.hits) || 0)) > 0) stacks = 0;
      else stacks += cissiaVenomAddedByStep(item);
    }
    return stacks;
  };
  const cissiaVenomStacksAfter = (step: RotationStep) => {
    const stacks = cissiaVenomStacksBefore(step);
    if (step.ability === "Corrode Bone") return Math.max(0, stacks - Math.max(0, Math.floor(Number(step.hits) || 0)));
    if (step.ability === "Basic Attack: Serpent's Kiss" && Math.max(0, Math.floor(Number(step.hits) || 0)) > 0) return 0;
    return stacks + cissiaVenomAddedByStep(step);
  };
  const remielleStartingStacks = () => {
    if (kitStartingStacksByAgent.Remielle !== undefined) return Math.max(0, Number(kitStartingStacksByAgent.Remielle) || 0);
    const level = currentAgent.name === "Remielle" ? Number(mindscape.replace("M", "")) || 0 : Number((teamMindscapes[team.indexOf("Remielle")] ?? "M0").replace("M", "")) || 0;
    return level >= 1 ? remielleStartingVoidflares : 0;
  };
  // Stacks after one step. Remielle: Rainbow's End / Fleeting Grace Luminize clears every stored Voidflare, and she holds at most 3.
  const kitStepStacksAfter = (agentName: string, before: number, item: RotationStep) => {
    const clears = agentName === "Remielle" && item.isLuminize && Boolean((remielleLuminizeSkills.find((skill) => skill.name === item.luminizeSkill) ?? remielleLuminizeSkills[0]).clearsVoidflares);
    const after = Math.max(0, (clears ? 0 : before - (Number(item.kitStackSpend) || 0)) + (Number(item.kitStackGain) || 0));
    return agentName === "Remielle" ? Math.min(remielleMaxVoidflares, after) : after;
  };
  const kitStacksBefore = (agentName: string, step: RotationStep) => {
    const starting = agentName === "Cissia"
      ? (cissiaStartingVenomByAgent.Cissia === undefined ? (Number(mindscape.replace("M", "")) >= 1 ? 6 : 3) : Math.max(0, Number(cissiaStartingVenomByAgent.Cissia) || 0))
      : agentName === "Remielle" ? remielleStartingStacks() : Math.max(0, Number(kitStartingStacksByAgent[agentName]) || 0);
    let stacks = starting;
    for (const item of rotationStepsByAgent[agentName] ?? []) {
      if (item.id === step.id) break;
      stacks = agentName === "Cissia"
        ? cissiaVenomStacksAfter(item)
        : kitStepStacksAfter(agentName, stacks, item);
    }
    return stacks;
  };
  const kitStacksAfter = (agentName: string, step: RotationStep) => agentName === "Cissia"
    ? cissiaVenomStacksAfter(step)
    : kitStepStacksAfter(agentName, kitStacksBefore(agentName, step), step);
    const buildFinalStat = (build: SavedCharacterBuild, buildAgent: Agent, name: string): number => {
      const buildTeamTotals = teamBuffTotalsFor(buildAgent.name);
      const conversion = buildAgent.specialtyStats;
      if (name === "Sheer Force" && conversion?.sheerForceConversion !== undefined) {
        return buildFinalStat(build, buildAgent, "HP") * conversion.sheerForceConversion + buildFinalStat(build, buildAgent, "ATK") * (conversion.sheerForceAtkConversion ?? 0);
      }
      const buildEngine = allWEngines.find((item) => item.name === build.engine);
      const groups = resolveDriveSetGroups(build.discSetAssignmentMode, build.manualDiscSelections, build.discSetMode, build.discSetChoices);
      const buildElement = baseElementForAttribute(buildAgent.element);
      const buildElementStat = driveElementNames.includes(buildElement) ? `${buildElement} DMG` : undefined;
      const agentValue = Number(build.stats[name] ?? (name === "Energy Regen" ? "1.2" : 0)) || 0;
      const sub = { percent: 0, flat: 0 };
      for (const slot of build.discSubstats) for (const item of slot) {
        if (!item.stat) continue;
        const value = (driveSubstatBaseValues[item.stat] ?? 0) * (item.rolls + 1);
        if (item.stat === `${name}%`) sub.percent += value;
        else if (item.stat === name) sub.flat += value;
      }
      const main = { percent: 0, flat: 0 };
      for (const item of build.discMainStats) {
        if (!item.stat || !item.value) continue;
        const value = Number(item.value) || 0;
        if (item.stat === `${name}%` || (item.stat === "Energy Regen" && name === "Energy Regen") || (item.stat === "Impact%" && name === "Impact") || (item.stat === "Elemental DMG%" && name === buildElementStat)) main.percent += value;
        else if (item.stat === name) main.flat += value;
      }
      const setBonus = { percent: 0, flat: 0 };
      for (const set of allDiscDrives) {
        const count = groups.find((group) => group.name === set.name)?.pieces ?? 0;
        const setBuffs = [...(count >= 2 ? set.twoPieceBuffs ?? [] : []), ...(count >= 4 ? set.fourPieceBuffs ?? [] : [])];
        for (const buff of setBuffs) {
          const value = Number(buff.value) || 0;
          if (buff.stat === `${name}%` || (buff.stat === "Energy Regen" && name === "Energy Regen")) setBonus.percent += value;
          else if (elementDamageStatAliases(name).includes(buff.stat)) setBonus.flat += value;
        }
      }
      const engineMain = buildEngine?.mainStat === name ? Number(buildEngine.mainLv60) || 0 : 0;
      const engineSub = buildEngine && buildEngine.subStat === name ? Number.parseFloat(buildEngine.subLv60) || 0 : 0;
      const scalesWithBase = ["HP", "ATK", "DEF", "Impact", "Anomaly Mastery", "Energy Regen"].includes(name);
      const preCombat = scalesWithBase
        ? (agentValue + engineMain + sub.flat + main.flat + setBonus.flat) * (1 + (engineSub + sub.percent + main.percent + setBonus.percent) / 100)
        : agentValue + engineMain + engineSub + sub.flat + sub.percent + main.flat + main.percent + setBonus.flat + setBonus.percent;
      const flatBuff = elementDamageStatAliases(name).reduce((total, stat) => total + (Number(build.buffs?.[stat] ?? 0) || 0) + (buildTeamTotals[stat] ?? 0), 0);
      const yeCritRate = name === "Crit Rate" && buildAgent.name === "Ye Shunguang" ? 30 : 0;
      const buildWhiteWaterPhysicalDamage = name === "Physical DMG" && (groups.find((group) => group.name === "White Water Ballad")?.pieces ?? 0) >= 2 ? 10 : 0;
      if (["HP", "ATK", "DEF"].includes(name)) {
        const percentBuff = (Number(build.buffs?.[`${name}%`] ?? 0) || 0) + (buildTeamTotals[`${name}%`] ?? 0);
        return (preCombat + flatBuff) * (1 + percentBuff / 100);
      }
      if (name === "Anomaly Mastery" || name === "Impact") return (preCombat + flatBuff) * (1 + ((Number(build.buffs?.[`${name}%`] ?? 0) || 0) + (buildTeamTotals[`${name}%`] ?? 0)) / 100);
      if (name === "Energy Regen") return preCombat * (1 + ((Number(build.buffs?.[name] ?? 0) || 0) + (buildTeamTotals[name] ?? 0)) / 100);
      return preCombat + flatBuff + yeCritRate + buildWhiteWaterPhysicalDamage;
    };
    const engineMoveCache = new Map<string, ReturnType<typeof computeEngineMoveBuffs>>();
    const engineMoveBuffsFor = (ownerName: string) => {
      const cached = engineMoveCache.get(ownerName);
      if (cached) return cached;
      const computed = computeEngineMoveBuffs(ownerName);
      engineMoveCache.set(ownerName, computed);
      return computed;
    };
    function computeEngineMoveBuffs(ownerName: string) {
      const owner = allAgents.find((item) => item.name === ownerName);
      const isActive = ownerName === currentAgent.name;
      const slot = team.indexOf(ownerName);
      const build = isActive ? undefined : rotationAssignedBuildFor(ownerName) ?? (slot >= 0 ? savedCharacterBuilds.find((item) => item.agent === ownerName && item.id === teamBuildSelections[slot]) : undefined);
      const engineName = isActive ? selectedWEngine?.name : ((slot >= 0 && teamEngineSelections[slot]) || build?.engine);
      const engine = engineName ? allWEngines.find((item) => item.name === engineName) : undefined;
      const refinement = isActive ? engineRefinement : normalizeEngineRefinement(build?.engineRefinement ?? (slot >= 0 ? teamEngineRefinements[slot] : undefined));
      const conditionOn = isActive ? engineEffectEnabled : (rotationEngineEffects[ownerName] ?? true);
      const tablePassives = engine ? wEngineTeamPassives[engine.name] : undefined;
      const matchesSpecialty = Boolean(engine && owner && engine.specialty === owner.specialty);
      const allTeamPassives: Array<{ stat: string; value: number }> = engine && matchesSpecialty && tablePassives ? tablePassives.map((passive) => ({ stat: passive.stat, value: Number(passive.refinementValues?.[refinementIndex(refinement)] ?? passive.value) })) : [];
      const effects: EngineActionEffect[] = [];
      const squadEffects: EngineActionEffect[] = [];
      const alwaysEffects: Array<EngineActionEffect & { scope: "self" | "squad" }> = [];
      const none = { engineName: engine?.name ?? "", effects, squadEffects, alwaysEffects, summary: "", conditionOn, teamPassives: allTeamPassives };
      if (!engine || !owner || !matchesSpecialty || engine.name === "Cloudcleave Radiance") return none;
      const element = baseElementForAttribute(owner.element);
      const rank = refinementIndex(refinement);
      const fieldForStat = (stat: string): EngineMoveBuffField | undefined =>
        stat === "ATK%" ? "atkPercent" : stat === "Crit Rate" ? "critRate" : stat === "Crit DMG" ? "critDamage" : stat === "Anomaly Proficiency" ? "anomalyProficiency" : stat === "Target DEF Reduction%" ? "defIgnore"
        : stat === "DMG%" || (element && stat.toLowerCase() === `${element} dmg`.toLowerCase()) ? "damageBonus" : undefined;
      const usedKeys = new Set<string>();
      const uniqueKey = (base: string) => { let key = base; for (let n = 2; usedKeys.has(key); n++) key = `${base}#${n}`; usedKeys.add(key); return key; };
      const description = wEnginePassiveDescriptions[engine.name] ?? "";
      const selectableTableIndexes = new Set<number>();
      if (!tablePassives) {
        // Bonuses read straight from the passive text. These are the wearer's own.
        for (const effect of parseEnginePassiveEffects(description, refinement)) {
          if (!effect.conditional) continue;
          const field = fieldForStat(effect.stat);
          if (field) effects.push({ key: uniqueKey(effect.stat), stat: effect.stat, label: field === "defIgnore" ? "ignore target DEF" : effect.stat.replace(/%$/, ""), value: effect.value, field, viaTotals: true });
        }
      } else if (hasConditionalEnginePassive(description)) {
        // Hand-modelled squad bonuses: let each action opt in when the engine's condition is not applied to the whole rotation.
        tablePassives.forEach((passive, passiveIndex) => {
          const field = fieldForStat(passive.stat);
          if (!field) return;
          selectableTableIndexes.add(passiveIndex);
          squadEffects.push({ key: uniqueKey(`table-${passiveIndex}`), stat: passive.stat, label: passive.label.replace(/^Passive:\s*/, ""), value: Number(passive.refinementValues?.[rank] ?? passive.value), field, viaTotals: true });
        });
      }
      for (const extra of wEngineActionExtras[engine.name] ?? []) {
        if (extra.element && extra.element.toLowerCase() !== String(element).toLowerCase()) continue;
        const value = Math.round((extra.values[Math.min(rank, extra.values.length - 1)] ?? 0) * (extra.stacks ?? 1) * 100) / 100;
        const entry: EngineActionEffect = { key: uniqueKey(extra.key), stat: extra.stat, label: extra.label, value, field: extra.field, viaTotals: false };
        const scope = extra.scope === "squad" ? "squad" : "self";
        if (extra.always) alwaysEffects.push({ ...entry, scope });
        else (scope === "squad" ? squadEffects : effects).push(entry);
      }
      const teamPassives = allTeamPassives.filter((_, passiveIndex) => !selectableTableIndexes.has(passiveIndex));
      return { engineName: engine.name, effects, squadEffects, alwaysEffects, summary: effects.map((effect) => `+${effect.value}${engineBuffUnit(effect.field)} ${effect.label}`).join(" · "), conditionOn, teamPassives };
    }
    const getActionBuffTotals = (step: RotationStep, ownerName: string = currentAgent.name) => {
  const selectedBuffs = rotationBuffOptions.filter((buff) =>
    (step.buffIds ?? []).includes(buff.id)
  );

  const getTotal = (stat: string) =>
    selectedBuffs
      .filter((buff) => buff.stat === stat)
      .reduce((total, buff) => total + buff.value, 0);

  const totals = {
    atkPercent: getTotal("ATK%"),
    flatAtk: getTotal("ATK"),
    critRate: getTotal("Crit Rate"),
    critDamage: getTotal("Crit DMG"),
    damageBonus: getTotal("DMG%"),
    anomalyProficiency: getTotal("Anomaly Proficiency"),
    defIgnore: 0,
    resIgnore: 0,
  };
  // W-Engine bonuses: the wearer's own, plus squad bonuses from every engine on the team.
  const selectedEngineBuffs = step.engineBuffs ?? [];
  for (const member of [...new Set([currentAgent.name, ...team, ...orderedRotationAgents, ownerName])].filter(Boolean)) {
    const engineMove = engineMoveBuffsFor(member);
    if (!engineMove.engineName) continue;
    const isOwner = member === ownerName;
    for (const effect of engineMove.alwaysEffects) if (isOwner || effect.scope === "squad") totals[effect.field] += effect.value;
    const addIfActive = (effect: EngineActionEffect, selectionKey: string) => {
      if (engineMove.conditionOn ? !effect.viaTotals : selectedEngineBuffs.includes(selectionKey)) totals[effect.field] += effect.value;
    };
    if (isOwner) for (const effect of engineMove.effects) addIfActive(effect, effect.key);
    for (const effect of engineMove.squadEffects) addIfActive(effect, `${member}::${effect.key}`);
  }
  return totals;
};
  const calculateRotationStepDamage = (step: RotationStep): number => {
    const fangedMultiplier = teamHasFangedMetalFourPiece && step.fangedMetalActive ? 1.35 : 1;
    const calculateBaseDamage = (): number => {
      const actionBuffs = getActionBuffTotals(step);
      const stepDefenseMultiplier = defenseMultiplierWithIgnore(actionBuffs.defIgnore);
      const stepResistanceMultiplier = resistanceMultiplierWithIgnore(actionBuffs.resIgnore);
      const stepApMultiplier = Math.max(0, step.apOverride?.trim() ? Number(step.apOverride) || 0 : (Number(getFinalStatTotal("Anomaly Proficiency")) || 0) + actionBuffs.anomalyProficiency) / 100;
      const actionDamageMultiplier = 1 + actionBuffs.damageBonus / 100;

const actionAttack =
  ((Number(getFinalStatTotal("ATK")) || 0) + actionBuffs.flatAtk) *
  (1 + actionBuffs.atkPercent / 100);

const actionCritRate =
  (Number(getFinalStatTotal("Crit Rate")) || 0) + actionBuffs.critRate;

const actionCritDamage =
  (Number(getFinalStatTotal("Crit DMG")) || 0) + actionBuffs.critDamage;

const actionCritMultiplier =
  critMode === "Expected"
    ? 1 + Math.min(100, actionCritRate) / 100 * actionCritDamage / 100
    : critMode === "Critical"
      ? 1 + actionCritDamage / 100
      : 1;
    const multiplier = Math.max(0, Number(step.multiplier) || 0) / 100;
    const hits = Math.max(0, Math.floor(Number(step.hits) || 0));
    const cissiaVenomBefore = cissiaVenomStacksBefore(step);
    const cissiaCorrodeTriggers = currentAgent.name === "Cissia" && step.ability === "Corrode Bone" ? Math.min(hits, cissiaVenomBefore) : 0;
    const cissiaCashoutStacks = currentAgent.name === "Cissia" && step.ability === "Basic Attack: Serpent's Kiss" && hits > 0 ? cissiaVenomBefore : 0;
    if (step.isEmberburst || step.ability === "Emberburst") return currentAgent.name === "Sunbringer" ? Math.max(0, Number(step.embermark) || 0) : 0;
    if (currentAgent.name === "Cissia" && step.ability === "Venom Count") return 0;
    if (step.isLuminize) return currentAgent.name === "Remielle" ? luminizeStepDamage(step, stepApMultiplier * 100, Number(mindscape.replace("M", "")) || 0, (Number(enemyResistance) || 0) - targetResReduction) : 0;
    if (step.isAftershock) {
      const providerName = step.aftershockProvider ?? "";
      const provider = allAgents.find((item) => item.name === providerName);
      if (!provider) return 0;
      const providerSlot = team.indexOf(providerName);
      const providerBuild = providerSlot >= 0 ? savedCharacterBuilds.find((item) => item.id === teamBuildSelections[providerSlot] && item.agent === providerName) : undefined;
      const providerBaseAtk = provider.baseStats.atk;
      const providerAtk = providerName === currentAgent.name ? Number(getFinalStatTotal("ATK")) || providerBaseAtk : (providerBuild ? buildFinalStat(providerBuild, provider, "ATK") : 0) || providerBaseAtk;
      const providerCritDamage = providerName === currentAgent.name ? Number(getFinalStatTotal("Crit DMG")) || 0 : (providerBuild ? buildFinalStat(providerBuild, provider, "Crit DMG") : 0) || provider.baseStats.critDamage;
      const providerCritRate = providerName === currentAgent.name ? Number(getFinalStatTotal("Crit Rate")) || 0 : (providerBuild ? buildFinalStat(providerBuild, provider, "Crit Rate") : 0) || provider.baseStats.critRate;
      const providerCrit = critMode === "Expected" ? 1 + Math.min(100, providerCritRate) / 100 * providerCritDamage / 100 : critMode === "Critical" ? 1 + providerCritDamage / 100 : 1;
      return providerAtk * multiplier * hits * rotationDamageBonusMultiplier(step) * stepDefenseMultiplier * stepResistanceMultiplier * targetDamageMultiplierForRotationStep(step) * providerCrit;
    }
    if (step.ability === "Cat’s Gaze") {
      if (!sunnaCatGazeEligible || (currentAgent.specialty !== "Attack" && currentAgent.specialty !== "Anomaly")) return 0;
      const triggerType = currentAgent.specialty;
      const sunnaSlot = team.indexOf("Sunna");
      const sunnaMindscape = sunnaSlot >= 0 ? Number((teamMindscapes[sunnaSlot] ?? "M0").replace("M", "")) || 0 : 0;
      const m2Bonus = sunnaMindscape >= 2 && isStepInEtherVeil(step) && stepEtherVeilProviders(step).includes("Sunna") ? (triggerType === "Attack" ? 200 : 300) : 0;
      const gazeMultiplier = ((triggerType === "Attack" ? 300 : 480) + m2Bonus) / 100;
      const gazeCrit = triggerType === "Anomaly" ? 1 + (Number(getFinalStatTotal("Crit DMG")) + 150) / 100 : critMultiplier;
      return (Number(getFinalStatTotal("ATK")) || 0) * gazeMultiplier * hits * rotationDamageBonusMultiplier(step) * stepDefenseMultiplier * stepResistanceMultiplier * targetDamageMultiplierForRotationStep(step) * gazeCrit;
    }
    if (step.anomalyProc) {
      const anomalyCritMultiplier = (step.anomalyCanCrit ?? anomalyCanCrit) ? (step.anomalyCritRate?.trim() || step.anomalyCritDamage?.trim() ? critMultiplierFor(critMode, step.anomalyCritRate?.trim() ? Number(step.anomalyCritRate) || 0 : actionCritRate, step.anomalyCritDamage?.trim() ? Number(step.anomalyCritDamage) || 0 : actionCritDamage) : actionCritMultiplier) : 1;
      const attack = actionAttack;
      const procFactors = hits * anomalyLevelFactor * rotationDamageBonusMultiplier(step) * anomalyDamageBonusMultiplier * anomalyCritMultiplier * stepDefenseMultiplier * stepResistanceMultiplier * targetDamageMultiplierForRotationStep(step);
      if (step.anomalyType === "Polarity Disorder") {
        const originalDisorderShare = Math.max(0, Number(step.originalDisorderShare) || 0) / 100;
        const apMultiplier = Math.max(0, Number(step.apMultiplier) || 0) / 100;
        return (attack * multiplier * originalDisorderShare + ((Number(getFinalStatTotal("Anomaly Proficiency")) || 0) + actionBuffs.anomalyProficiency) * apMultiplier) * procFactors;
      }
      if (step.anomalyType === "Abloom") {
        const sourceAp = Math.max(0, step.sourceAnomalyAp === undefined || step.sourceAnomalyAp.trim() === "" ? (Number(getFinalStatTotal("Anomaly Proficiency")) || 0) + actionBuffs.anomalyProficiency : Number(step.sourceAnomalyAp) || 0);
        const apRate = abloomApRates[step.sourceAnomalyElement ?? "Physical"] ?? 0;
        return attack * multiplier * sourceAp * apRate * procFactors;
      }
      return attack * multiplier * hits * stepApMultiplier * anomalyLevelFactor * rotationDamageBonusMultiplier(step) * anomalyDamageBonusMultiplier * anomalyCritMultiplier * stepDefenseMultiplier * stepResistanceMultiplier * targetDamageMultiplierForRotationStep(step);
    }
    const moveBase = isSharpDamage ? baseDamageStat : actionAttack;
   const moveCrit = isSharpDamage ? armorerLacerationMultiplier : actionCritMultiplier;
    const cissiaMindscapeLevel = currentAgent.name === "Cissia" ? Number(mindscape.replace("M", "")) || 0 : 0;
    const cissiaCorrodeResMultiplier = cissiaMindscapeLevel >= 1 ? Math.max(0, 1 - ((Number(enemyResistance) || 0) - targetResReduction - 10) / 100) : stepResistanceMultiplier;
    const cissiaKissMultiplier = cissiaMindscapeLevel >= 2 && step.ability === "Basic Attack: Serpent's Kiss" ? 1.35 : 1;
    const main = moveBase * multiplier * (step.ability === "Corrode Bone" && currentAgent.name === "Cissia" ? cissiaCorrodeTriggers : hits) * cissiaKissMultiplier * rotationDamageBonusMultiplier(step) * (isSharpDamage ? sharpDamageMultiplier : 1) * moveCrit * stepDefenseMultiplier * (step.ability === "Corrode Bone" && currentAgent.name === "Cissia" ? cissiaCorrodeResMultiplier : stepResistanceMultiplier) * targetDamageMultiplierForRotationStep(step);
    const corrodeBoneMultiplier = Math.max(0, Number(moveLevelDamage("Cissia", "Corrode Bone", Number(step.skillLevel) || 12)?.multiplier) || 0) / 100;
    const cissiaCashoutDamage = cissiaCashoutStacks * actionAttack * corrodeBoneMultiplier * rotationDamageBonusMultiplier(step) * critMultiplier * stepDefenseMultiplier * cissiaCorrodeResMultiplier * targetDamageMultiplierForRotationStep(step);
    const maimMultiplierForStep = Math.max(0, Number(step.maimMultiplier) || 0) / 100;
    const maimHits = Math.min(3, Math.max(0, Math.floor(Number(step.maimInstances) || 0)));
    const maim = isSharpDamage && step.isMaimAction ? baseDamageStat * maimMultiplierForStep * rotationDamageBonusMultiplier(step) * sharpDamageMultiplier * armorerLacerationMultiplier * stepDefenseMultiplier * stepResistanceMultiplier * targetDamageMultiplierForRotationStep(step) * maimHits : 0;
    return main + maim + cissiaCashoutDamage;
    };
    return calculateBaseDamage() * fangedMultiplier;
  };
  const calculateRotationDamage = (steps: RotationStep[]) => steps.reduce((total, step) => total + calculateRotationStepDamage(step), 0);
  const calculateTeammateRotationDamage = (agentName: string, catGazeMode: "all" | "exclude" | "only" = "all", excludeAftershock = false, aftershockProvider?: string, onlyStepIndex?: number, overrideSteps?: RotationStep[]) => {
    const agent = allAgents.find((item) => item.name === agentName);
    if (!agent) return 0;
    const slot = team.indexOf(agentName);
    const build = savedCharacterBuilds.find((item) => item.id === rotationBuildSelections[agentName] && item.agent === agentName)
      ?? (slot >= 0 ? savedCharacterBuilds.find((item) => item.id === teamBuildSelections[slot] && item.agent === agentName) : undefined);

    if (!build) return 0;
    const ownTeamTotals = teamBuffTotalsFor(agentName);

    const stat = (name: string) => buildFinalStat(build, agent, name);
    const ownElement = (agentName === "Remielle" ? remielleFluxElement() : null) ?? baseElementForAttribute(agent.element);
    const ownElementStat = driveElementNames.includes(ownElement) ? `${ownElement} DMG` : undefined;
    const ownMindscape = slot >= 0 ? Number((teamMindscapes[slot] ?? "M0").replace("M", "")) || 0 : 0;
    const ownYeDamageBonus = agentName === "Ye Shunguang" ? 25 + (ownMindscape >= 1 ? 10 : 0) : 0;
    const ownYeDefenseIgnore = agentName === "Ye Shunguang" && ownMindscape >= 1 ? 20 : 0;
    const ownDamageBonus = Math.max(-100, ownElementStat ? stat(ownElementStat) : 0) + (ownTeamTotals["DMG%"] ?? 0) + (Number(extraDamageBonus) || 0) + ownYeDamageBonus;
    const ownPenRatio = Math.min(100, Math.max(0, stat("PEN Ratio"))) / 100;
    const ownPenFlat = Math.max(0, stat("PEN"));
    const ownDefenseReduction = Math.min(100, Math.max(0, (ownTeamTotals["Target DEF Reduction%"] ?? 0) + ownYeDefenseIgnore)) / 100;
    const ownEffectiveDefense = Math.max(0, (Number(enemyDefense) || 0) * (1 - ownDefenseReduction) * (1 - ownPenRatio) - ownPenFlat);
    const ownDefenseMultiplier = attackerLevelCoefficient / (attackerLevelCoefficient + ownEffectiveDefense);
    const ownResReduction = (ownTeamTotals["Target RES Reduction%"] ?? 0) + (ownTeamTotals[`${ownElement} RES Reduction%`] ?? 0) + (build.engine === "Cloudcleave Radiance" ? 20 : 0);
    const ownEnemyResistance = activeBoss ? Number(activeBoss.resistances[ownElement]) || 0 : Number(calculatorEnemyResistance) || 0;
    const ownResistanceMultiplier = Math.max(0, 1 - (ownEnemyResistance - ownResReduction) / 100);
    const steps = (overrideSteps ?? rotationStepsByAgent[agentName] ?? []).filter((step, stepIndex) => (onlyStepIndex === undefined || stepIndex === onlyStepIndex) && (catGazeMode === "all" || (catGazeMode === "only" ? step.ability === "Cat’s Gaze" : step.ability !== "Cat’s Gaze")) && (!excludeAftershock || !step.isAftershock) && (!aftershockProvider || (step.isAftershock && step.aftershockProvider === aftershockProvider)));
    const crit = critMode === "Expected" ? 1 + Math.min(100, stat("Crit Rate")) / 100 * stat("Crit DMG") / 100 : critMode === "Critical" ? 1 + stat("Crit DMG") / 100 : 1;
    const critFor = (step: RotationStep) => {
      const buffsForStep = getActionBuffTotals(step, agentName);
      const rate = stat("Crit Rate") + buffsForStep.critRate;
      const damage = stat("Crit DMG") + buffsForStep.critDamage;
      return critMode === "Expected" ? 1 + Math.min(100, rate) / 100 * damage / 100 : critMode === "Critical" ? 1 + damage / 100 : 1;
    };
    const common = (step: RotationStep) => {
      const commonBuffs = getActionBuffTotals(step, agentName);
      const stepDefenseMultiplier = commonBuffs.defIgnore ? attackerLevelCoefficient / (attackerLevelCoefficient + Math.max(0, (Number(enemyDefense) || 0) * (1 - Math.min(100, Math.max(0, (ownTeamTotals["Target DEF Reduction%"] ?? 0) + ownYeDefenseIgnore + commonBuffs.defIgnore)) / 100) * (1 - ownPenRatio) - ownPenFlat)) : ownDefenseMultiplier;
      const stepResistanceMultiplier = commonBuffs.resIgnore ? Math.max(0, 1 - (ownEnemyResistance - (ownResReduction + commonBuffs.resIgnore)) / 100) : ownResistanceMultiplier;
      return Math.max(0, 1 + (ownDamageBonus + commonBuffs.damageBonus + (build.engine === "Cloudcleave Radiance" && isStepInEtherVeil(step) ? 25 : 0)) / 100) * stepDefenseMultiplier * stepResistanceMultiplier * targetDamageMultiplierForRotationStep(step, agentName === "Remielle" ? ownElement : agent.element, ownTeamTotals, agentName === "Ye Shunguang" && yeEnlightenedMindActive) * (teamHasFangedMetalFourPiece && step.fangedMetalActive ? 1.35 : 1);
    };
    return steps.reduce((sum, step) => {
      const multiplier = Math.max(0, Number(step.multiplier) || 0) / 100;
      const hits = Math.max(0, Math.floor(Number(step.hits) || 0));
      const atk = stat("ATK");
      const ap = step.sourceAnomalyAp?.trim() ? Number(step.sourceAnomalyAp) || 0 : stat("Anomaly Proficiency");
      if (step.isLuminize) return agentName === "Remielle" ? sum + luminizeStepDamage(step, stat("Anomaly Proficiency") + getActionBuffTotals(step, agentName).anomalyProficiency, ownMindscape, ownEnemyResistance - ownResReduction) : sum;
      if (step.isEmberburst || step.ability === "Emberburst") return agentName === "Sunbringer" ? sum + Math.max(0, Number(step.embermark) || 0) * (teamHasFangedMetalFourPiece && step.fangedMetalActive ? 1.35 : 1) : sum;
      if (step.isMaimAction) return sum + stat("DEF") * Math.max(0, Number(step.maimMultiplier) || 0) / 100 * Math.min(3, Math.max(0, Number(step.maimInstances) || 0)) * common(step);
      if (step.ability === "Cat’s Gaze") {
        const triggerAgent = allAgents.find((item) => item.name === agentName);
        const sunnaPresent = [...new Set([currentAgent.name, ...team])].includes("Sunna");
        if (!sunnaPresent || !triggerAgent || (triggerAgent.specialty !== "Attack" && triggerAgent.specialty !== "Anomaly") || agentName === "Sunna") return sum;
        const sunnaSlot = team.indexOf("Sunna");
        const sunnaMindscape = sunnaSlot >= 0 ? Number((teamMindscapes[sunnaSlot] ?? "M0").replace("M", "")) || 0 : 0;
        const triggerType = triggerAgent.specialty;
        const m2Bonus = sunnaMindscape >= 2 && isStepInEtherVeil(step) && stepEtherVeilProviders(step).includes("Sunna") ? (triggerType === "Attack" ? 200 : 300) : 0;
        const gazeMultiplier = ((triggerType === "Attack" ? 300 : 480) + m2Bonus) / 100;
        const gazeCrit = triggerType === "Anomaly" ? 1 + (stat("Crit DMG") + 150) / 100 : crit;
        return sum + atk * gazeMultiplier * hits * common(step) * gazeCrit;
      }
      if (step.isAftershock) {
        const providerName = step.aftershockProvider ?? "";
        const provider = allAgents.find((item) => item.name === providerName);
        if (!provider) return sum;
        const providerSlot = team.indexOf(providerName);
        const providerBuild = providerSlot >= 0 ? savedCharacterBuilds.find((item) => item.id === teamBuildSelections[providerSlot] && item.agent === providerName) : undefined;
        const providerAtk = (providerBuild ? buildFinalStat(providerBuild, provider, "ATK") : 0) || provider.baseStats.atk;
        const providerCritRate = (providerBuild ? buildFinalStat(providerBuild, provider, "Crit Rate") : 0) || provider.baseStats.critRate;
        const providerCritDamage = (providerBuild ? buildFinalStat(providerBuild, provider, "Crit DMG") : 0) || provider.baseStats.critDamage;
        const providerCrit = critMode === "Expected" ? 1 + Math.min(100, providerCritRate) / 100 * providerCritDamage / 100 : critMode === "Critical" ? 1 + providerCritDamage / 100 : 1;
        return sum + providerAtk * multiplier * hits * common(step) * providerCrit;
      }
      if (step.anomalyProc) {
        const anomalyBuffs = getActionBuffTotals(step, agentName);
        const stepAp = step.apOverride?.trim() ? Number(step.apOverride) || 0 : stat("Anomaly Proficiency") + anomalyBuffs.anomalyProficiency;
        const anomalyAtk = (atk + anomalyBuffs.flatAtk) * (1 + anomalyBuffs.atkPercent / 100);
        const anomalyExtras = Math.max(0, 1 + (Number(anomalyDamageBonus) || 0) / 100) * ((step.anomalyCanCrit ?? anomalyCanCrit) ? (step.anomalyCritRate?.trim() || step.anomalyCritDamage?.trim() ? critMultiplierFor(critMode, step.anomalyCritRate?.trim() ? Number(step.anomalyCritRate) || 0 : stat("Crit Rate") + anomalyBuffs.critRate, step.anomalyCritDamage?.trim() ? Number(step.anomalyCritDamage) || 0 : stat("Crit DMG") + anomalyBuffs.critDamage) : critFor(step)) : 1);
        if (step.anomalyType === "Abloom") return sum + anomalyAtk * multiplier * (step.sourceAnomalyAp?.trim() ? ap : stepAp) * (abloomApRates[step.sourceAnomalyElement ?? agent.element] ?? 0) * hits * common(step) * anomalyLevelFactor * anomalyExtras;
        if (step.anomalyType === "Polarity Disorder") return sum + (anomalyAtk * multiplier * (Number(step.originalDisorderShare) || 0) / 100 + stepAp * (Number(step.apMultiplier) || 0) / 100) * hits * common(step) * anomalyLevelFactor * anomalyExtras;
        return sum + anomalyAtk * multiplier * hits * (stepAp / 100) * anomalyLevelFactor * common(step) * anomalyExtras;
      }
      const stepBuffs = getActionBuffTotals(step, agentName);
      const stepAtk = (atk + stepBuffs.flatAtk) * (1 + stepBuffs.atkPercent / 100);
      const base = agent.specialty === "Rupture" ? (stat("Sheer Force") || stepAtk) : stepAtk;
      return sum + base * multiplier * hits * common(step) * critFor(step);
    }, 0);
  };
  // Luminize helpers: the Voidflare base is one teammate's strongest single Attribute Anomaly proc (from their rotation), or a typed override.
  const voidflareBaseDamage = (step: RotationStep): number => {
    const typed = step.voidflareBase?.trim();
    if (typed) return Math.max(0, Number(typed) || 0);
    const candidates = step.voidflareSource ? [step.voidflareSource] : orderedRotationAgents;
    let best = 0;
    for (const member of candidates) {
      if (member === "Remielle") continue;
      (rotationStepsByAgent[member] ?? []).forEach((memberStep, memberIndex) => {
        if (!memberStep.anomalyProc || voidflareExcludedAnomalyTypes.includes(memberStep.anomalyType ?? "")) return;
        const procHits = Math.max(1, Math.floor(Number(memberStep.hits) || 1));
        const procDamage = member === currentAgent.name ? calculateRotationStepDamage(memberStep) : calculateTeammateRotationDamage(member, "all", false, undefined, memberIndex);
        best = Math.max(best, procDamage / procHits);
      });
    }
    return best;
  };
  // Voidflares in storage, oldest first. The ones from entering the field (M1) are "special"; teammate Refringe pushes the oldest out at 3.
  const remielleVoidflareMix = (step: RotationStep) => {
    let queue: Array<"special" | "regular"> = Array.from({ length: Math.min(remielleMaxVoidflares, remielleStartingStacks()) }, () => "special" as const);
    for (const item of rotationStepsByAgent.Remielle ?? []) {
      if (item.id === step.id) break;
      const clears = item.isLuminize && Boolean((remielleLuminizeSkills.find((skill) => skill.name === item.luminizeSkill) ?? remielleLuminizeSkills[0]).clearsVoidflares);
      if (clears) queue = [];
      else queue = queue.slice(Math.min(queue.length, Math.max(0, Math.floor(Number(item.kitStackSpend) || 0))));
      for (let i = 0; i < Math.max(0, Math.floor(Number(item.kitStackGain) || 0)); i++) queue.push("regular");
      queue = queue.slice(-remielleMaxVoidflares);
    }
    return { special: queue.filter((kind) => kind === "special").length, regular: queue.filter((kind) => kind === "regular").length };
  };
  // Special Voidflares take the stats of the next character in the team order (ATK, CRIT, DMG bonuses, element...) but use Remielle's Anomaly Proficiency.
  // The proc follows the Luminize step's stun toggle (falling back to the enemy state). The order wraps, so the last slot's next character is the first. Without another character, or without a saved build for them, this falls back to one of Remielle's own Attribute Anomaly procs.
  const remielleSpecialVoidflareDamage = (remielleAp: number, luminizeStep: RotationStep): number => {
    const remielleName = "Remielle";
    const orderIndex = orderedRotationAgents.indexOf(remielleName);
    const nextName = orderIndex >= 0 && orderedRotationAgents.length > 1 ? orderedRotationAgents[(orderIndex + 1) % orderedRotationAgents.length] : undefined;
    const nextAgent = nextName ? allAgents.find((item) => item.name === nextName) : undefined;
    const procFor = (name: string, element: string) => {
      const mindscapeText = name === currentAgent.name ? mindscape : (teamMindscapes[team.indexOf(name)] ?? "M0");
      return { ...configureAnomalyProcStep(newRotationStep("Anomaly Proc", name, 12, []), defaultAnomalyType(element), element, name, mindscapeText), inStun: luminizeStep.inStun };
    };
    if (nextAgent) {
      const element = baseElementForAttribute(nextAgent.element);
      const proc = { ...procFor(nextAgent.name, element), apOverride: String(remielleAp) };
      const damage = nextAgent.name === currentAgent.name ? calculateRotationStepDamage(proc) : calculateTeammateRotationDamage(nextAgent.name, "all", false, undefined, undefined, [proc]);
      if (damage > 0) return damage;
    }
    const ownElement = remielleFluxElement() ?? baseElementForAttribute(allAgents.find((item) => item.name === remielleName)?.element ?? "");
    const ownProc = procFor(remielleName, ownElement);
    return currentAgent.name === remielleName ? calculateRotationStepDamage(ownProc) : calculateTeammateRotationDamage(remielleName, "all", false, undefined, undefined, [ownProc]);
  };
  const luminizeStepDamage = (step: RotationStep, ap: number, mindscapeLevel: number, resPoints: number): number => {
    const skill = remielleLuminizeSkills.find((item) => item.name === step.luminizeSkill) ?? remielleLuminizeSkills[0];
    const level = Math.max(1, Number(step.skillLevel) || 12);
    const storedCount = step.voidflares?.trim() ? Number(step.voidflares) || 0 : Math.min(remielleMaxVoidflares, kitStacksBefore("Remielle", step));
    const specialCount = Math.min(Math.max(0, Math.floor(storedCount)), remielleVoidflareMix(step).special);
    const specialPercent = step.specialVoidflarePercent?.trim() ? Math.max(0, Number(step.specialVoidflarePercent) || 0) : 100;
    return computeLuminizeDamage({
      base: voidflareBaseDamage(step),
      stored: storedCount,
      specialStored: specialCount,
      specialBase: specialCount > 0 ? remielleSpecialVoidflareDamage(ap, step) * specialPercent / 100 : 0,
      skillPercent: skill.manual ? Math.max(0, Number(step.luminizeMultiplier) || 0) : skill.base + skill.perLevel * level,
      ap, mindscapeLevel, resPoints,
      buffMultiplier: Math.max(0, 1 + (Number(anomalyDamageBonus) || 0) / 100),
      doubleTrigger: skill.doubleAtM6,
      uses: Math.max(0, Math.floor(Number(step.hits) || 0)),
    });
  };
  const calculateTeamRotationDamage = () =>
  [...new Set(team.filter(Boolean))].reduce(
    (sum, member) =>
      sum + calculateTeammateRotationDamage(member),
    0
  );
  const teamRotationSummary = (activePage === "Rotations" && rotationMode === "team") || activePage === "Fight Simulator" ? (() => {
    const rows = orderedRotationAgents.map((member) => {
      const isCurrent = member === currentAgent.name;
      const steps = rotationStepsByAgent[member] ?? [];
      const hasBuild = isCurrent || savedCharacterBuilds.some((build) => build.agent === member && (build.id === rotationBuildSelections[member] || teamBuildSelections.includes(build.id)));
      const stepDamages = steps.map((step, stepIndex) => isCurrent ? calculateRotationStepDamage(step) : calculateTeammateRotationDamage(member, "all", false, undefined, stepIndex));
      const damage = stepDamages.reduce((sum, value) => sum + value, 0);
      const memberAgent = allAgents.find((agent) => agent.name === member);
      const element = (member === "Remielle" ? remielleFluxElement() : null) ?? baseElementForAttribute(memberAgent?.element ?? "");
      return { member, isCurrent, hasBuild, steps, stepDamages, damage, element };
    });
    const totalDamage = rows.reduce((sum, row) => sum + row.damage, 0);
    const stepCounts = new Map(rows.map((row) => [row.member, row.steps.length]));
    const seen = new Map<string, number>();
    const pattern: string[] = [];
    for (const member of teamActionPattern) {
      const count = seen.get(member) ?? 0;
      if (count < (stepCounts.get(member) ?? 0)) { pattern.push(member); seen.set(member, count + 1); }
    }
    for (const row of rows) for (let i = seen.get(row.member) ?? 0; i < row.steps.length; i++) pattern.push(row.member);
    const pointers = new Map<string, number>();
    const actions = pattern.map((member) => {
      const row = rows.find((item) => item.member === member)!;
      const stepIndex = pointers.get(member) ?? 0;
      pointers.set(member, stepIndex + 1);
      return { member, step: row.steps[stepIndex], stepIndex, damage: row.stepDamages[stepIndex] ?? 0 };
    });
    const duration = Math.max(0, Number(teamRotationDuration) || 0);
    return { rows, actions, pattern, totalDamage, duration, dps: duration > 0 ? totalDamage / duration : null };
  })() : null;
  const displayedDamageBreakdown = [
    ...damageBreakdown,
    ...(isSharpDamage ? [
      { label: "Maim DEF × multiplier", value: baseDamageStat * maimScale, display: baseDamageStat.toFixed(1) + " × " + maimScale.toFixed(3) + " = " + (baseDamageStat * maimScale).toFixed(1) },
      { label: "Maim instances (Gash stacks consumed)", value: maimCount, display: String(maimCount) + " / 3" },
      { label: "Total Maim damage", value: totalMaimDamage, display: Math.round(totalMaimDamage).toLocaleString() },
      { label: "Main hit + Maim", value: estimatedDamage, display: Math.round(estimatedDamage).toLocaleString() },
    ] : []),
  ];

  const classOptions = [...dpsClasses, ...supportClasses];
  const engineBelongsToGroup = (item: (typeof wEngines)[number], group: "DPS" | "Support") =>
    (group === "DPS" ? dpsClasses : supportClasses).includes(item.specialty as AgentClass);
  const engineRankOrder: Record<(typeof wEngines)[number]["rank"], number> = { S: 0, A: 1, B: 2 };
  const engineDropdownOptions = allWEngines.filter(
    (item) => engineBelongsToGroup(item, engineGroup) &&
      (mainEngineSpecialty === "All" || item.specialty === mainEngineSpecialty) &&
      (item.name === engine || !engineSearch.trim() || `${item.name} ${item.exclusiveAgent} ${item.specialty}`.toLowerCase().includes(engineSearch.trim().toLowerCase()))
  ).sort((a, b) => engineRankOrder[a.rank] - engineRankOrder[b.rank] || a.name.localeCompare(b.name));
  const engineMainValue = Number(selectedWEngine?.mainLv60 ?? 0);
  const agentMainValue = Number(stats[selectedWEngine?.mainStat ?? ""] ?? 0);
  const combinedMainValue = selectedWEngine
    ? Number(getPreCombatTotal(selectedWEngine.mainStat))
    : agentMainValue + engineMainValue;
  const visibleWEngines = allWEngines.filter((item) => {
    const query = engineSearch.trim().toLowerCase();
    const matchesSearch = !query || `${item.name} ${item.exclusiveAgent} ${item.specialty}`.toLowerCase().includes(query);
    const matchesRank = engineRank === "All" || item.rank === engineRank;
    const matchesSpecialty = engineSpecialty === "All" || item.specialty === engineSpecialty;
    const matchesExclusiveAgent = engineExclusiveAgent === "All" || (engineExclusiveAgent === "None" ? !item.exclusiveAgent : item.exclusiveAgent === engineExclusiveAgent);
    const matchesMainStat = engineMainStat === "All" || item.mainStat === engineMainStat;
    const matchesFavorite = !engineFavoritesOnly || favoriteEntries.some((favorite) => favorite.type === "wengine" && favorite.id === item.id);
    return matchesSearch && matchesRank && matchesSpecialty && matchesExclusiveAgent && matchesMainStat && matchesFavorite;
  }).sort((a, b) => {
    const aCustom = a.id.startsWith("custom-");
    const bCustom = b.id.startsWith("custom-");
    if (aCustom !== bCustom) return aCustom ? -1 : 1;
    if (engineFavoritesFirst) { const isFav = (id: string) => favoriteEntries.some((favorite) => favorite.type === "wengine" && favorite.id === id); const diff = Number(isFav(b.id)) - Number(isFav(a.id)); if (diff) return diff; }
    const aIndex = wEngines.findIndex((item) => item.id === a.id);
    const bIndex = wEngines.findIndex((item) => item.id === b.id);
    return engineReleaseSort === "newest" ? aIndex - bIndex : bIndex - aIndex;
  });
  const visibleDiscDrives = allDiscDrives.filter((item) => {
    const query = discSearch.trim().toLowerCase();
    const matchesSearch = !query || `${item.name} ${item.category} ${item.twoPieceBonus} ${item.fourPieceBonus}`.toLowerCase().includes(query);
    const matchesOrigin = discOriginFilter === "All" || (discOriginFilter === "Custom" ? item.id.startsWith("custom-") : !item.id.startsWith("custom-"));
    const matchesFavorite = !discFavoritesOnly || favoriteEntries.some((favorite) => favorite.type === "disc" && favorite.id === item.id);
    return matchesSearch && matchesOrigin && matchesFavorite && (discCategory === "All" || item.category === discCategory);
  }).sort((a, b) => {
    const aCustom = a.id.startsWith("custom-");
    const bCustom = b.id.startsWith("custom-");
    if (aCustom !== bCustom) return aCustom ? -1 : 1;
    if (discFavoritesFirst) { const isFav = (id: string) => favoriteEntries.some((favorite) => favorite.type === "disc" && favorite.id === id); const diff = Number(isFav(b.id)) - Number(isFav(a.id)); if (diff) return diff; }
    const idOrder = (Number.parseInt(b.id, 10) || 0) - (Number.parseInt(a.id, 10) || 0);
    return discReleaseSort === "newest" ? idOrder : -idOrder;
  });
  const discDropdownOptions = allDiscDrives.filter((item) => {
    const query = discSearch.trim().toLowerCase();
    return !query || `${item.name} ${item.category} ${item.twoPieceBonus} ${item.fourPieceBonus}`.toLowerCase().includes(query);
  });
  const equippedDiscSets = allDiscDrives.map((item) => ({
    ...item,
    count: discSelections.filter((setName) => setName === item.name).length,
  })).filter((item) => item.count > 0);

  function addCustomWEngine() {
    const draft = customWEngineDraft;
    const name = draft.name.trim();
    if (!name || allWEngines.some((item) => item.id !== editingCustomWEngineId && item.name.toLowerCase() === name.toLowerCase())) return;
    const previous = customWEngines.find((item) => item.id === editingCustomWEngineId);
    const custom: WEngine = {
      ...previous,
      id: previous?.id ?? `custom-${Date.now()}`, name, rank: draft.rank, specialty: draft.specialty,
      exclusiveAgent: draft.exclusiveAgent.trim(), mainStat: draft.mainStat,
      mainLv60: draft.mainLv60 || "0", subStat: draft.subStat, subLv60: draft.subLv60 || "0",
      imageUrl: draft.imageUrl, sourceUrl: "", notes: draft.notes.trim(), customBuffs: draft.buffs.filter((buff) => buff.stat && Number.isFinite(Number(buff.value)) && buff.value !== ""),
    };
    setCustomWEngines((items) => editingCustomWEngineId ? items.map((item) => item.id === editingCustomWEngineId ? custom : item) : [...items, custom]);
    if (previous && previous.name !== name) {
      setEngine((value) => value === previous.name ? name : value);
      setTeamEngineSelections((items) => items.map((value) => value === previous.name ? name : value));
    }
    setEngine(name); setEngineRefinement("W1"); setEngineEffectEnabled(true);
    setEngineGroup(engineBelongsToGroup(custom, "DPS") ? "DPS" : "Support");
    setMainEngineSpecialty(custom.specialty as AgentClass);
    const currentAgentSlot = team.indexOf(currentAgent.name);
    if (currentAgentSlot >= 0) setTeamEngineSelections((previous) => previous.map((item, index) => index === currentAgentSlot ? name : item));
    setCustomWEngineDraft({ name: "", rank: "A", specialty: "Attack", exclusiveAgent: "", mainStat: "ATK", mainLv60: "", subStat: "Crit Rate", subLv60: "", imageUrl: "", notes: "", buffs: [] });
    setShowCustomWEngineForm(false);
    setEditingCustomWEngineId(null);
  }

  function addCustomDiscDrive() {
    const draft = customDiscDriveDraft;
    const name = draft.name.trim();
    if (!name || allDiscDrives.some((item) => item.id !== editingCustomDiscDriveId && item.name.toLowerCase() === name.toLowerCase())) return;
    const previous = customDiscDrives.find((item) => item.id === editingCustomDiscDriveId);
    const automaticTwoPiece = driveTwoPieceCategoryEffects[draft.category] ?? { description: `${draft.category} bonus` };
    const custom: DiscDriveSet = {
      id: previous?.id ?? `custom-${Date.now()}`, name, category: draft.category,
      twoPieceBonus: automaticTwoPiece.description, fourPieceBonus: draft.fourPieceEffect.trim(),
      twoPieceEffect: automaticTwoPiece.description, fourPieceEffect: draft.fourPieceEffect.trim(),
      twoPieceBuffs: automaticTwoPiece.stat && automaticTwoPiece.value ? [{ stat: automaticTwoPiece.stat, value: automaticTwoPiece.value }] : [],
      fourPieceBuffs: draft.fourPieceBuffs.filter((buff) => buff.stat && Number.isFinite(Number(buff.value)) && buff.value !== ""),
      imageUrl: draft.imageUrl, sourceUrl: "",
    };
    setCustomDiscDrives((items) => editingCustomDiscDriveId ? items.map((item) => item.id === editingCustomDiscDriveId ? custom : item) : [...items, custom]);
    if (previous && previous.name !== name) {
      setDiscSetChoices((items) => items.map((value) => value === previous.name ? name : value));
      setManualDiscSelections((items) => items.map((value) => value === previous.name ? name : value));
    }
    setCustomDiscDriveDraft({ name: "", category: "ATK", twoPieceEffect: "", fourPieceEffect: "", imageUrl: "", twoPieceBuffs: [], fourPieceBuffs: [] });
    setShowCustomDiscDriveForm(false);
    setEditingCustomDiscDriveId(null);
    equipDiscDrive(name);
  }

  function deleteCustomDiscDrive(item: DiscDriveSet) {
    setCustomDiscDrives((items) => items.filter((entry) => entry.id !== item.id));
    setDiscSetChoices((items) => items.map((name) => name === item.name ? "" : name));
    setManualDiscSelections((items) => items.map((name) => name === item.name ? "" : name));
    if (editingCustomDiscDriveId === item.id) {
      setEditingCustomDiscDriveId(null);
      setShowCustomDiscDriveForm(false);
      setCustomDiscDriveDraft({ name: "", category: "ATK", twoPieceEffect: "", fourPieceEffect: "", imageUrl: "", twoPieceBuffs: [], fourPieceBuffs: [] });
    }
  }

  function equipDiscDrive(name: string) {
    if (discSetAssignmentMode === "Manual") {
      setManualDiscSelections((previous) => previous.map((item, index) => index === activeDiscSetGroup ? name : item));
    } else {
      setDiscSetChoices((previous) => previous.map((item, index) => index === activeDiscSetGroup ? name : item));
    }
    setActivePage("Damage Calculator");
  }

  function openDiscDrives(group?: number) {
    const assignments = discSetAssignmentMode === "Manual" ? discSelections : discSetChoices.slice(0, discSetGroupCount);
    const firstEmptyGroup = assignments.findIndex((name) => !name);
    setActiveDiscSetGroup(group ?? (firstEmptyGroup >= 0 ? firstEmptyGroup : 0));
    setActivePage("Disc Drives");
  }

  function selectWEngine(name: string) {
    const selected = allWEngines.find((item) => item.name === name);
    setEngine(name);
    setEngineRefinement("W1");
    setEngineEffectEnabled(true);
    const currentAgentSlot = team.indexOf(currentAgent.name);
    if (currentAgentSlot >= 0) setTeamEngineSelections((previous) => previous.map((item, index) => index === currentAgentSlot ? name : item));
    if (selected) {
      setEngineGroup(engineBelongsToGroup(selected, "DPS") ? "DPS" : "Support");
      setMainEngineSpecialty(selected.specialty as AgentClass);
    }
    setActivePage("Damage Calculator");
  }

  function updateStat(name: string, value: string) {
    if (value === "") {
      setStats((previous) => ({ ...previous, [name]: "" }));
      return;
    }
    const precision = name === "Energy Regen" ? 2 : 1;
    const requestedTotal = Number(Math.max(0, Number(value) || 0).toFixed(precision));
    const rawValue = Math.max(0, getAgentStatFromPreCombatTotal(name, requestedTotal));
    const roundedRawValue = Number(Math.max(0, rawValue).toFixed(precision));
    setStats((previous) => ({ ...previous, [name]: roundedRawValue ? String(roundedRawValue) : "" }));
  }

  function updateDiscSubstatType(slot: number, substat: number, stat: string) {
    setDiscSubstats((previous) => previous.map((row, rowIndex) => rowIndex !== slot
      ? row
      : row.map((item, itemIndex) => itemIndex !== substat ? item : { ...item, stat })));
  }

  function adjustDiscSubstatRoll(slot: number, substat: number, change: number) {
    setDiscSubstats((previous) => previous.map((row, rowIndex) => {
      if (rowIndex !== slot) return row;
      const totalRolls = row.reduce((total, item) => total + item.rolls, 0);
      return row.map((item, itemIndex) => {
        if (itemIndex !== substat || !item.stat) return item;
        const rolls = Math.max(0, Math.min(5, item.rolls + change));
        if ((change > 0 && totalRolls >= 5) || (change < 0 && item.rolls <= 0)) return item;
        return { ...item, rolls };
      });
    }));
  }

  function getDiscSubstatBonus(name: string): { percent: number; flat: number } {
    return discSubstats.reduce((total, slot) => {
      slot.forEach((item) => {
        if (!item.stat) return;
        const base = driveSubstatBaseValues[item.stat] ?? 0;
        const val = base * (item.rolls + 1);
        if (item.stat === `${name}%`) total.percent += val;
        else if (item.stat === name) total.flat += val;
      });
      return total;
    }, { percent: 0, flat: 0 });
  }

  function getCustomDiscSetBonus(name: string): { percent: number; flat: number } {
    return allDiscDrives.reduce((total, set) => {
      const count = discSelections.filter((selected) => selected === set.name).length;
      const buffs = [...(count >= 2 ? set.twoPieceBuffs ?? [] : []), ...(count >= 4 ? set.fourPieceBuffs ?? [] : [])];
      for (const buff of buffs) {
        const value = Number(buff.value) || 0;
        if (buff.stat === `${name}%` || (buff.stat === "Energy Regen" && name === "Energy Regen")) total.percent += value;
        else if (elementDamageStatAliases(name).includes(buff.stat)) total.flat += value;
      }
      return total;
    }, { percent: 0, flat: 0 });
  }

  function getDiscMainStatBonus(name: string): { percent: number; flat: number } {
    return discMainStats.reduce((total, item) => {
      if (!item.stat || !item.value) return total;
      const val = Number(item.value) || 0;
      if (item.stat === `${name}%` || (item.stat === "Energy Regen" && name === "Energy Regen") || (item.stat === "Impact%" && name === "Impact") ||
        (item.stat === "Elemental DMG%" && name === elementDamageStat)) total.percent += val;
      else if (item.stat === name) total.flat += val;
      return total;
    }, { percent: 0, flat: 0 });
  }

  function getPreCombatTotal(name: string): string {
    const agentValue = Number(stats[name] ?? (name === "Energy Regen" ? "1.2" : 0));
    if (name === "Overcrit" && currentAgent.specialty === "Armorer") {
      const critRate = Number(getPreCombatTotal("Crit Rate")) || 0;
      return String(Math.max(0, Number((critRate - 100).toFixed(1))));
    }
    if (name === "Sheer Force" && currentAgent.specialtyStats?.sheerForceConversion !== undefined) {
      const maxHp = Number(getPreCombatTotal("HP")) || 0;
      const attack = Number(getPreCombatTotal("ATK")) || 0;
      const hpConversion = maxHp * currentAgent.specialtyStats.sheerForceConversion;
      const atkConversion = attack * (currentAgent.specialtyStats.sheerForceAtkConversion ?? 0);
      const convertedSheerForce = hpConversion + atkConversion;
      const total = agentValue + convertedSheerForce;
      return formatStatValue(total);
    }
    const discBonus = getDiscSubstatBonus(name);
    const discMainBonus = getDiscMainStatBonus(name);
    const customDriveBonus = getCustomDiscSetBonus(name);
    if (!selectedWEngine && !discBonus.percent && !discBonus.flat && !discMainBonus.percent && !discMainBonus.flat && !customDriveBonus.percent && !customDriveBonus.flat) return name === "Energy Regen" ? formatEnergyRegen(stats[name] ?? "1.2") : formatStatValue(stats[name] ?? "");

    const mainBonus = selectedWEngine?.mainStat === name ? Number(selectedWEngine.mainLv60) : 0;
    const subTarget: Record<string, string> = {
      HP: "HP", ATK: "ATK", DEF: "DEF", Impact: "Impact",
      "Crit Rate": "Crit Rate", "Crit DMG": "Crit DMG",
      "Anomaly Proficiency": "Anomaly Proficiency", "Anomaly Mastery": "Anomaly Mastery",
      "Energy Regen": "Energy Regen", "PEN": "PEN", "PEN Ratio": "PEN Ratio",
      "Laceration DMG": "Laceration DMG", "Sheer Force": "Sheer Force",
    };
    const subBonus = selectedWEngine && subTarget[selectedWEngine.subStat] === name
      ? Number.parseFloat(selectedWEngine.subLv60)
      : 0;
    const percentageScalesBase = ["HP", "ATK", "DEF", "Impact", "Anomaly Mastery", "Energy Regen"].includes(name);
    const total = percentageScalesBase
      ? (agentValue + mainBonus + discBonus.flat + discMainBonus.flat + customDriveBonus.flat) * (1 + (subBonus + discBonus.percent + discMainBonus.percent + customDriveBonus.percent) / 100)
      : agentValue + mainBonus + subBonus + discBonus.flat + discBonus.percent + discMainBonus.flat + discMainBonus.percent + customDriveBonus.flat + customDriveBonus.percent;
    return name === "Energy Regen" ? formatEnergyRegen(total) : formatStatValue(total);
  }

  function getFinalStatTotal(name: string): string {
    if (name === "Overcrit" && currentAgent.specialty === "Armorer") {
      const critRate = Number(getFinalStatTotal("Crit Rate")) || 0;
      return formatStatValue(Math.max(0, critRate - 100));
    }
    if (name === "Sheer Force" && currentAgent.specialtyStats?.sheerForceConversion !== undefined) {
      const maxHp = Number(getFinalStatTotal("HP")) || 0;
      const attack = Number(getFinalStatTotal("ATK")) || 0;
      return formatStatValue(
        maxHp * currentAgent.specialtyStats.sheerForceConversion +
        attack * (currentAgent.specialtyStats.sheerForceAtkConversion ?? 0)
      );
    }

    const preCombatValue = Number(getPreCombatTotal(name)) || 0;
    const flatBuff = elementDamageStatAliases(name).reduce((total, stat) => total + (Number(buffs[stat] ?? 0) || 0) + (enabledTeamBuffTotals[stat] ?? 0), 0);
    const whiteWaterCritRate = name === "Crit Rate" && whiteWaterBalladPieces >= 4 && etherVeilActive
      ? 10 + (currentAgent.specialty === "Attack" ? 10 : 0)
      : 0;
    const yeShunguangUnityCritRate = name === "Crit Rate" && currentAgent.name === "Ye Shunguang" ? 30 : 0;
    const whiteWaterPhysicalDamage = name === "Physical DMG" && whiteWaterBalladPieces >= 2 ? 10 : 0;
    const cloudcleaveCritDamage = name === "Crit DMG" && selectedWEngine?.name === "Cloudcleave Radiance" && etherVeilActive ? 25 : 0;
    if (["HP", "ATK", "DEF"].includes(name)) {
      const whiteWaterAttack = name === "ATK" && whiteWaterBalladPieces >= 4 && etherVeilActive && currentAgent.specialty === "Attack" ? 10 : 0;
      const percentBuff = (Number(buffs[`${name}%`] ?? 0) || 0) + (enabledTeamBuffTotals[`${name}%`] ?? 0) + whiteWaterAttack;
      return formatStatValue((preCombatValue + flatBuff) * (1 + percentBuff / 100));
    }
    if (name === "Anomaly Mastery" || name === "Impact") {
      const percentBuff = (Number(buffs[`${name}%`] ?? 0) || 0) + (enabledTeamBuffTotals[`${name}%`] ?? 0);
      return formatStatValue((preCombatValue + flatBuff) * (1 + percentBuff / 100));
    }
    if (name === "Energy Regen") {
      const percentBuff = (Number(buffs[name] ?? 0) || 0) + (enabledTeamBuffTotals[name] ?? 0);
      return formatEnergyRegen(preCombatValue * (1 + percentBuff / 100));
    }
    return formatStatValue(preCombatValue + flatBuff + whiteWaterCritRate + yeShunguangUnityCritRate + whiteWaterPhysicalDamage + cloudcleaveCritDamage);
  }

  // Flat and percentage bonuses on top of the agent's own stat, shown beside each Final Stats card.
  function getStatBonusLines(name: string): string[] {
    if (name === "Sheer Force" || name === "Overcrit") return []; // converted from other stats
    const round = (value: number) => Number(value.toFixed(name === "Energy Regen" ? 2 : 1));
    if (!["HP", "ATK", "DEF", "Impact", "Anomaly Mastery", "Energy Regen"].includes(name)) {
      // Nothing scales these, so the bonus is simply what was added to the agent's value.
      const added = round((Number(getFinalStatTotal(name)) || 0) - (Number(stats[name]) || 0));
      const isPercent = percentageDriveSubstats.has(name) || ["PEN Ratio", "Laceration DMG", elementDamageStat].includes(name);
      return [`${added >= 0 ? "+" : ""}${added}${isPercent ? "%" : " flat"}`];
    }
    const sources = [getDiscSubstatBonus(name), getDiscMainStatBonus(name), getCustomDiscSetBonus(name)];
    let flat = sources.reduce((total, item) => total + item.flat, selectedWEngine?.mainStat === name ? Number(selectedWEngine.mainLv60) || 0 : 0);
    let percent = sources.reduce((total, item) => total + item.percent, selectedWEngine?.subStat === name ? Number.parseFloat(selectedWEngine.subLv60) || 0 : 0);
    // Combat buffs, matching how getFinalStatTotal applies them.
    const buffed = (stat: string) => (Number(buffs[stat] ?? 0) || 0) + (enabledTeamBuffTotals[stat] ?? 0);
    if (name === "Energy Regen") percent += buffed(name);
    else flat += elementDamageStatAliases(name).reduce((total, stat) => total + buffed(stat), 0);
    if (["HP", "ATK", "DEF"].includes(name)) percent += buffed(`${name}%`);
    if (name === "Anomaly Mastery" || name === "Impact") percent += buffed(`${name}%`);
    if (name === "ATK" && whiteWaterBalladPieces >= 4 && etherVeilActive && currentAgent.specialty === "Attack") percent += 10;
    return [`${flat >= 0 ? "+" : ""}${round(flat)} flat`, `${percent >= 0 ? "+" : ""}${round(percent)}%`];
  }

  function applyEnemy(enemy: EnemyPreset, element: string) {
    setEnemyLevel(String(enemy.level)); setEnemyElement(element); setEnemyDefense(String(enemy.defense)); setEnemyResistance(String(enemy.resistances[element] ?? 0)); if (enemy.stunMultiplier !== undefined) setStunDamageMultiplier(String(enemy.stunMultiplier));
  }

  function getAgentStatFromPreCombatTotal(name: string, requestedTotal: number) {
    const discBonus = getDiscSubstatBonus(name);
    const discMainBonus = getDiscMainStatBonus(name);
    const customDriveBonus = getCustomDiscSetBonus(name);
    if (driveElementNames.some((element) => `${element} DMG` === name)) {
      return requestedTotal - discBonus.percent - discMainBonus.percent - customDriveBonus.flat - customDriveBonus.percent;
    }
    if (!selectedWEngine && !discBonus.percent && !discBonus.flat && !discMainBonus.percent && !discMainBonus.flat && !customDriveBonus.percent && !customDriveBonus.flat) return requestedTotal;
    const mainBonus = selectedWEngine?.mainStat === name ? Number(selectedWEngine.mainLv60) : 0;
    const subTarget: Record<string, string> = {
      HP: "HP", ATK: "ATK", DEF: "DEF", Impact: "Impact",
      "Crit Rate": "Crit Rate", "Crit DMG": "Crit DMG",
      "Anomaly Proficiency": "Anomaly Proficiency", "Anomaly Mastery": "Anomaly Mastery",
      "Energy Regen": "Energy Regen", "PEN": "PEN", "PEN Ratio": "PEN Ratio",
      "Laceration DMG": "Laceration DMG", "Sheer Force": "Sheer Force",
    };
    const subBonus = selectedWEngine && subTarget[selectedWEngine.subStat] === name
      ? Number.parseFloat(selectedWEngine.subLv60)
      : 0;
    const percentageScalesBase = ["HP", "ATK", "DEF", "Impact", "Anomaly Mastery", "Energy Regen"].includes(name);
    return percentageScalesBase
      ? requestedTotal / (1 + (subBonus + discBonus.percent + discMainBonus.percent + customDriveBonus.percent) / 100) - mainBonus - discBonus.flat - discMainBonus.flat - customDriveBonus.flat
      : requestedTotal - mainBonus - subBonus - discBonus.flat - discBonus.percent - discMainBonus.flat - discMainBonus.percent - customDriveBonus.flat - customDriveBonus.percent;
  }

  function addToTeam(name: string, slot: number) {
    setTeam((previous) =>
      previous.map((agent, index) => (index === slot ? name : agent))
    );
    setTeamBuildSelections((previous) => previous.map((id, index) => index === slot ? "" : id));
    setTeamEngineSelections((previous) => previous.map((selected, index) => index === slot ? "" : selected));
    setTeamMindscapes((previous) => previous.map((level, index) => index === slot ? "M0" : level));
    setTeamEngineRefinements((previous) => previous.map((rank, index) => index === slot ? "W1" : rank));
    setMainTeamAgentSearch((previous) => previous.map((search, index) => index === slot ? "" : search));
    setTeamAgentSearch((previous) => previous.map((search, index) => index === slot ? "" : search));
  }

  function selectMainTeamAgentForCalculator(slot: number) {
    const agentName = team[slot];
    if (!agentName) return;
    const buildId = teamBuildSelections[slot];
    const build = savedCharacterBuilds.find((item) => item.id === buildId && item.agent === agentName);
    if (build) {
      loadSavedCharacterBuild(build.id);
    } else {
      selectAgent(agentName);
      updateAgentMindscape(teamMindscapes[slot]);
      const selectedEngine = teamEngineSelections[slot];
      if (selectedEngine) setEngine(selectedEngine);
      setEngineRefinement(normalizeEngineRefinement(teamEngineRefinements[slot]));
    }
    showActionToast(`${agentName} selected for Damage Calculator`);
  }

  function saveCurrentTeamPreset() {
    const name = teamPresetName.trim() || `Team ${savedTeamPresets.length + 1}`;
    const preset: SavedTeamPreset = {
      id: `${Date.now()}`,
      name,
      team: [...team],
      groups: [...teamGroups],
      specialties: [...teamSpecialties],
      mindscapes: [...teamMindscapes],
      engineSelections: [...teamEngineSelections],
      engineRefinements: [...teamEngineRefinements],
      buildSelections: [...teamBuildSelections],
      bangboo: teamBangboo.trim(),
    };
    setSavedTeamPresets((previous) => [...previous, preset]);
    setSelectedTeamPresetId(preset.id);
    setLoadedTeamPresetId(preset.id);
    setTeamPresetName(name);
  }

  function overwriteTeamPreset() {
    const presetId = loadedTeamPresetId;
    const existing = savedTeamPresets.find((item) => item.id === presetId);
    if (!existing || !team.some(Boolean)) return;
    const newName = teamPresetName.trim() || existing.name;
    const updated: SavedTeamPreset = {
      ...existing,
      name: newName,
      team: [...team],
      groups: [...teamGroups],
      specialties: [...teamSpecialties],
      mindscapes: [...teamMindscapes],
      engineSelections: [...teamEngineSelections],
      engineRefinements: [...teamEngineRefinements],
      buildSelections: [...teamBuildSelections],
      bangboo: teamBangboo.trim(),
    };
    setSavedTeamPresets((previous) => previous.map((item) => item.id === presetId ? updated : item));
    setTeamPresetName(newName);
    setTeamPresetConfirm(null);
  }

  function deleteSelectedTeamPreset() {
    if (!selectedTeamPresetId) return;
    setSavedTeamPresets((previous) => previous.filter((preset) => preset.id !== selectedTeamPresetId));
    if (selectedTeamPresetId === loadedTeamPresetId) setLoadedTeamPresetId("");
    setSelectedTeamPresetId("");
    setTeamPresetConfirm(null);
  }

  function clearCurrentTeam() {
    setTeam(["", "", ""]);
    setTeamGroups(["DPS", "Support", "Support"]);
    setTeamSpecialties(["All", "All", "All"]);
    setTeamMindscapes(["M0", "M0", "M0"]);
    setTeamEngineSelections(["", "", ""]);
    setTeamEngineRefinements(["W1", "W1", "W1"]);
    setTeamBuildSelections(["", "", ""]);
    setTeamBangboo("");
    setMainTeamAgentSearch(["", "", ""]);
    setTeamAgentSearch(["", "", ""]);
    setLoadedTeamPresetId("");
    setTeamPresetName("");
    setTeamPresetConfirm(null);
  }

  function loadTeamPreset(presetId: string) {
    const preset = savedTeamPresets.find((item) => item.id === presetId);
    if (!preset) return;
    setTeamPresetName(preset.name);
    setLoadedTeamPresetId(preset.id);
    const slots = Array.from({ length: 3 }, (_, index) => preset.team[index] ?? "");
    const builds = Array.from({ length: 3 }, (_, index) => {
      const build = savedCharacterBuilds.find((item) => item.id === preset.buildSelections[index] && item.agent === slots[index]);
      return build?.id ?? "";
    });
    setTeam(slots);
    setTeamGroups(Array.from({ length: 3 }, (_, index) => preset.groups[index] ?? "Support"));
    setTeamSpecialties(Array.from({ length: 3 }, (_, index) => preset.specialties[index] ?? "All"));
    setTeamMindscapes(Array.from({ length: 3 }, (_, index) => preset.mindscapes[index] ?? "M0"));
    setTeamEngineSelections(Array.from({ length: 3 }, (_, index) => preset.engineSelections[index] ?? ""));
    setTeamEngineRefinements(Array.from({ length: 3 }, (_, index) => preset.engineRefinements[index] ?? "W1"));
    setTeamBuildSelections(builds);
    setTeamBangboo(typeof preset.bangboo === "string" ? preset.bangboo : "");
    setMainTeamAgentSearch(["", "", ""]);
    setTeamAgentSearch(["", "", ""]);
    const activeSlot = slots.indexOf(currentAgent.name);
    if (activeSlot >= 0) {
      const activeBuild = savedCharacterBuilds.find((item) => item.id === builds[activeSlot]);
      const selectedEngine = activeBuild?.engine ?? preset.engineSelections[activeSlot] ?? "";
      setEngine(selectedEngine && selectedEngine !== "None" ? selectedEngine : "Select W-Engine");
      setEngineRefinement(normalizeEngineRefinement(activeBuild?.engineRefinement ?? preset.engineRefinements[activeSlot] ?? "W1"));
      setMindscape(activeBuild?.mindscape ?? preset.mindscapes[activeSlot] ?? "M0");
    }
  }

  // Loads a saved team from the fight page, making sure the active agent is one of its members.
  function chooseFightTeam(presetId: string) {
    const preset = savedTeamPresets.find((item) => item.id === presetId);
    if (!preset) return;
    const slot = preset.team.findIndex(Boolean);
    if (slot < 0 || preset.team.includes(currentAgent.name)) { loadTeamPreset(presetId); return; }
    const lead = preset.team[slot];
    const build = savedCharacterBuilds.find((item) => item.id === preset.buildSelections[slot] && item.agent === lead);
    if (build) loadSavedCharacterBuild(build.id);
    else {
      selectAgent(lead);
      const savedEngine = preset.engineSelections[slot];
      if (savedEngine && savedEngine !== "None") setEngine(savedEngine);
      setEngineRefinement(normalizeEngineRefinement(preset.engineRefinements[slot] ?? "W1"));
      setMindscape(preset.mindscapes[slot] ?? "M0");
    }
    loadTeamPreset(presetId);
  }

  function addImportedBuildToTeam(build: SavedCharacterBuild, slot: number) {
    addToTeam(build.agent, slot);
    setTeamBuildSelections((previous) => previous.map((id, index) => index === slot ? build.id : id));
    setTeamMindscapes((previous) => previous.map((level, index) => index === slot ? build.mindscape : level));
    setTeamEngineRefinements((previous) => previous.map((rank, index) => index === slot ? normalizeEngineRefinement(build.engineRefinement) : rank));
  }

  function updateAgentMindscape(level: string) {
    setMindscape(level);
  }

  function updateTeamMindscape(slot: number, level: string) {
    setTeamMindscapes((previous) => previous.map((value, index) => index === slot ? level : value));
  }

  function updateTeamEngineRefinement(slot: number, refinement: string) {
    setTeamEngineRefinements((previous) => previous.map((rank, index) => index === slot ? refinement : rank));
  }

  function updateTeamEngineSelection(slot: number, selectedEngine: string) {
    setTeamEngineSelections((previous) => previous.map((selected, index) => index === slot ? selectedEngine : selected));
    if (selectedEngine) updateTeamEngineRefinement(slot, "W1");
    if (team[slot] === currentAgent.name) {
      setEngine(selectedEngine === "None" ? "Select W-Engine" : selectedEngine || engine);
      if (selectedEngine && selectedEngine !== "None") setEngineRefinement("W1");
      setEngineEffectEnabled(true);
    }
  }

  function updateMainEngineRefinement(refinement: string) {
    const normalizedRefinement = normalizeEngineRefinement(refinement);
    setEngineRefinement(normalizedRefinement);
    const currentAgentSlot = team.indexOf(currentAgent.name);
    if (currentAgentSlot >= 0) updateTeamEngineRefinement(currentAgentSlot, normalizedRefinement);
  }

  function updateTeamBuildSelection(slot: number, buildId: string) {
    setTeamBuildSelections((previous) => previous.map((id, index) => index === slot ? buildId : id));
    setTeamEngineSelections((previous) => previous.map((selected, index) => index === slot ? "" : selected));
    const savedBuild = savedCharacterBuilds.find((item) => item.id === buildId);
    if (!savedBuild) return;
    setTeamMindscapes((previous) => previous.map((level, index) => index === slot ? savedBuild.mindscape : level));
    setTeamEngineRefinements((previous) => previous.map((rank, index) => index === slot ? normalizeEngineRefinement(savedBuild.engineRefinement) : rank));
  }

  function moveRotationAgent(agentName: string, direction: -1 | 1) {
    const ordered = [...orderedRotationAgents];
    const index = ordered.indexOf(agentName);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= ordered.length) return;
    [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
    setRotationAgentOrder(ordered);
  }

  // The selection a new action for this agent starts with: whatever was chosen last, else what the agent's latest action has.
  function rememberedEngineBuffs(agentName: string): string[] | undefined {
    const remembered = engineBuffMemory[agentName] ?? (rotationStepsByAgent[agentName] ?? []).slice(-1)[0]?.engineBuffs;
    return remembered?.length ? [...remembered] : undefined;
  }

  function rememberEngineBuffs(agentName: string, keys: string[]) {
    setEngineBuffMemory((previous) => ({ ...previous, [agentName]: [...keys] }));
  }

  function toggleStepEngineBuff(member: string, stepIndex: number) {
    const ownKeys = [...new Set(engineMoveBuffsFor(member).effects.map((effect) => effect.key))];
    const current = (rotationStepsByAgent[member] ?? [])[stepIndex]?.engineBuffs ?? [];
    const ownSelected = current.some((key) => ownKeys.includes(key));
    const kept = current.filter((key) => !ownKeys.includes(key));
    const next = ownSelected ? kept : [...kept, ...ownKeys];
    setRotationStepsByAgent((saved) => ({ ...saved, [member]: (saved[member] ?? []).map((item, index) => index === stepIndex ? { ...item, engineBuffs: next.length ? next : undefined } : item) }));
    rememberEngineBuffs(member, next);
  }

  function setAgentEngineCondition(member: string, on: boolean) {
    if (member === currentAgent.name) setEngineEffectEnabled(on);
    else setRotationEngineEffects((previous) => ({ ...previous, [member]: on }));
  }

  function moveTeamAction(index: number, direction: -1 | 1) {
    if (!teamRotationSummary) return;
    const { pattern, actions } = teamRotationSummary;
    const target = index + direction;
    if (target < 0 || target >= pattern.length) return;
    const member = pattern[index];
    if (member === pattern[target]) {
      const steps = [...(rotationStepsByAgent[member] ?? [])];
      const a = actions[index].stepIndex;
      const b = actions[target].stepIndex;
      [steps[a], steps[b]] = [steps[b], steps[a]];
      setRotationStepsByAgent((saved) => ({ ...saved, [member]: steps }));
      return;
    }
    const next = [...pattern];
    [next[index], next[target]] = [next[target], next[index]];
    setTeamActionPattern(next);
  }

  function openTeamRotationAgent(member: string) {
    if (member === currentAgent.name) return;
    selectAgent(member);
    const build = savedCharacterBuilds.find((item) => item.id === rotationBuildSelections[member] && item.agent === member);
    if (build) loadSavedCharacterBuild(build.id);
  }

  function renameComparisonBuild(slot: number, name: string) {
    setComparisonBuildNames((previous) => previous.map((value, index) => index === slot ? name : value));
    setComparisonBuilds((previous) => previous.map((snapshot, index) => index === slot && snapshot ? { ...snapshot, name } : snapshot));
  }

  function updateComparisonBuildNotes(slot: number, notes: string) {
    setComparisonBuildNotes((previous) => previous.map((value, index) => index === slot ? notes : value));
    setComparisonBuilds((previous) => previous.map((snapshot, index) => index === slot && snapshot ? { ...snapshot, notes } : snapshot));
  }

  async function generateComparisonPreview() {
    setComparisonPreviewLoading(true);
    setComparisonPreviewDirty(false);
    const capturedBuilds = comparisonBuilds.map((snapshot, index) => ({ snapshot, index })).filter((item) => item.snapshot);
    if (!capturedBuilds.length) { setComparisonPreviewLoading(false); return; }
    const escapeSvg = (value: unknown) => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
    const baseline = comparisonBuilds[comparisonBaselineIndex];
    const agentComparison = new Set(capturedBuilds.map(({ snapshot }) => snapshot!.agent)).size > 1;
    const rowHasAgentIdentity = agentComparison || (!agentComparison && comparisonImageAppearance.singleAgentPortraitPosition === "build");
    const showRightImagePanel = !agentComparison && comparisonImageAppearance.singleAgentPortraitPosition === "panel";
    const newHeaderLayout = !agentComparison && comparisonImageAppearance.singleAgentPortraitPosition === "build";
    const websiteName = "ZZZ Damage Lab";
    const hideOneHit = newHeaderLayout && !capturedBuilds.some(({ snapshot }) => (snapshot?.damage ?? 0) > 0);
    const artworkUrls = capturedBuilds.flatMap(({ snapshot }) => {
      const item = snapshot!;
      const team = (item.team.filter(Boolean).length ? item.team.filter(Boolean) : [item.agent]).map((name) => allAgents.find((agent) => agent.name === name)?.portrait ?? "");
      const teammateEquipment = item.teamLoadouts?.flatMap((loadout) => {
        const engineUrl = allWEngines.find((entry) => entry.name === loadout.engine)?.imageUrl ?? "";
        const discUrls = (loadout.driveSetGroups ?? []).map((group) => allDiscDrives.find((entry) => entry.name === group.name || entry.id === group.name)?.imageUrl ?? "");
        return [engineUrl, ...discUrls];
      }) ?? [];
      const engine = allWEngines.find((entry) => entry.name === item.engine)?.imageUrl ?? "";
      const discs = item.driveSets.map((name) => allDiscDrives.find((entry) => entry.name === name || entry.id === name)?.imageUrl ?? "");
      const testedAgentPortrait = allAgents.find((agent) => agent.name === item.agent)?.portrait ?? "";
      return [...team, ...teammateEquipment, engine, ...discs, testedAgentPortrait];
    });
    const testedBuild = baseline ?? capturedBuilds[0]?.snapshot;
    if (testedBuild) artworkUrls.push(allAgents.find((agent) => agent.name === testedBuild.agent)?.portrait ?? "");
    const testedBangbooName = testedBuild?.bangboo?.trim() ?? "";
    for (const name of new Set(capturedBuilds.map(({ snapshot }) => snapshot?.bangboo?.trim() ?? "").filter(Boolean))) artworkUrls.push(bangbooLocalIcon(name), bangbooCoreInfo(name)?.icon ?? "");
    const artwork = new Map<string, string>();
    await Promise.all([...new Set(artworkUrls.filter(Boolean))].map(async (url) => {
      try {
        const response = await fetch(url, { mode: "cors" });
        if (!response.ok) return;
        const blob = await response.blob();
        const reader = new FileReader();
        const dataUrl = await new Promise<string>((resolve, reject) => {
          reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Image conversion failed"));
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(blob);
        });
        artwork.set(url, dataUrl);
      } catch { /* Keep the text/initials fallback if an image host blocks cross-origin access. */ }
    }));
    try { await document.fonts.load("600 20px Quicksand"); } catch { /* The image still exports with a sans-serif fallback. */ }
    const imageFor = (url: string) => artwork.get(url) ?? "";
    const width = showRightImagePanel ? 1770 : 1500;
    const headerHeight = 190;
    const rowHeight = 260;
    const bangbooRingWidth = Math.max(2, comparisonImageAppearance.portraitBorderWidth);
    let bangbooClipCounter = 0;
    const bangbooIconFor = (name: string) => imageFor(bangbooLocalIcon(name)) || imageFor(bangbooCoreInfo(name)?.icon ?? "");
    const bangbooRingIcon = (name: string, cx: number, top: number, size: number) => {
      const id = `bangboo-clip-${++bangbooClipCounter}`;
      const r = size / 2;
      const cy = top + r;
      const icon = bangbooIconFor(name);
      const inner = r - bangbooRingWidth / 2;
      return `<defs><clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${inner}"/></clipPath></defs>${icon ? `<image href="${escapeSvg(icon)}" x="${cx - r}" y="${top}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>` : `<circle cx="${cx}" cy="${cy}" r="${inner}" fill="#29352d"/>`}<circle cx="${cx}" cy="${cy}" r="${inner}" fill="none" stroke="${keepColor(escapeSvg(comparisonImageAppearance.portraitBorderColor))}" stroke-width="${bangbooRingWidth}"/>`;
    };
    const bangbooBadge = (name: string, core: number | undefined, cx: number, top: number, size: number, labelSize = 8) => {
      const shortName = name.length > 12 ? `${name.slice(0, 11)}…` : name;
      return `${bangbooRingIcon(name, cx, top, size)}<text x="${cx}" y="${top + size + labelSize + 6}" text-anchor="middle" font-size="${labelSize}" font-weight="800" fill="#000000">${escapeSvg(shortName)}</text>${core ? `<text x="${cx}" y="${top + size + labelSize * 2 + 8}" text-anchor="middle" font-size="${Math.max(7, labelSize - 1)}" font-weight="800" fill="#000000">Core ${core}</text>` : ""}`;
    };
    const height = headerHeight + capturedBuilds.length * rowHeight + 48;
    const rows = capturedBuilds.map(({ snapshot, index }, rowIndex) => {
      const item = snapshot!;
      const y = headerHeight + rowIndex * rowHeight;
      const rowGradientColors = comparisonPanelGradient.colors.length > 1 ? comparisonPanelGradient.colors : [comparisonPanelColor, comparisonPanelColor];
      const rowGradientStops = rowGradientColors.map((color, stopIndex) => `<stop offset="${rowGradientColors.length > 1 ? stopIndex / (rowGradientColors.length - 1) * 100 : 0}%" stop-color="${keepColor(escapeSvg(color))}"/>`).join("");
      const rowGradientAngle = comparisonPanelGradient.angle * Math.PI / 180;
      const rowGradientDx = Math.cos(rowGradientAngle) * 50;
      const rowGradientDy = Math.sin(rowGradientAngle) * 50;
      const rowGradientDefinition = comparisonPanelGradient.style === "circle"
        ? `<radialGradient id="row-bg-${rowIndex}" cx="${comparisonPanelGradient.x}%" cy="${comparisonPanelGradient.y}%" r="${comparisonPanelGradient.radius}%">${rowGradientStops}</radialGradient>`
        : `<linearGradient id="row-bg-${rowIndex}" x1="${50 - rowGradientDx}%" y1="${50 - rowGradientDy}%" x2="${50 + rowGradientDx}%" y2="${50 + rowGradientDy}%">${rowGradientStops}</linearGradient>`;
      const rowFill = comparisonPanelGradient.enabled ? `url(#row-bg-${rowIndex})` : keepColor(comparisonPanelColor);
      const agentPortraitUrl = allAgents.find((agent) => agent.name === item.agent)?.portrait ?? "";
      const agentPortrait = imageFor(agentPortraitUrl);
      const rotationDps = item.rotationDurationSeconds > 0 ? item.rotationDamage / item.rotationDurationSeconds : null;
      const baselineDps = baseline && baseline.rotationDurationSeconds > 0 ? baseline.rotationDamage / baseline.rotationDurationSeconds : null;
      const damagePercent = baseline?.damage ? item.damage / baseline.damage * 100 : null;
      const rotationPercent = baseline?.rotationDamage ? item.rotationDamage / baseline.rotationDamage * 100 : null;
      const dpsPercent = rotationDps !== null && baselineDps ? rotationDps / baselineDps * 100 : null;
      const note = (item.notes ?? "").trim();
      const noteLines: string[] = [];
      for (const word of note.split(/\s+/).filter(Boolean)) {
        const lastLine = noteLines.length - 1;
        if (lastLine < 0 || noteLines[lastLine].length + word.length + 1 > 38) noteLines.push(word);
        else noteLines[lastLine] += ` ${word}`;
      }
      if (noteLines.length > 5) noteLines.splice(5, noteLines.length - 5, `${noteLines[4].slice(0, 35)}…`);
      const hasNotes = noteLines.length > 0;
      const oneHitFreed = hideOneHit ? 155 * (hasNotes ? 1 : 1428 / 1235) : 0;
      const teammateExtraWidth = newHeaderLayout ? (hasNotes ? 30 : 60) + Math.round(oneHitFreed * 0.6) : 0;
      const layoutX = (x: number) => (hasNotes ? x : 30 + (x - 30) * (1428 / 1235)) + (x > 198 ? teammateExtraWidth : 0) - (x >= 925 ? oneHitFreed : 0);
      const teamNames = item.team.filter((name) => Boolean(name) && name !== item.agent);
      const contributionEntries = [...(item.teamRotationContributions ?? [])].sort((a, b) => {
        const order = item.rotationOrder?.length ? item.rotationOrder : [item.agent, ...teamNames];
        const ai = order.indexOf(a.agent);
        const bi = order.indexOf(b.agent);
        return (ai < 0 ? Number.MAX_SAFE_INTEGER : ai) - (bi < 0 ? Number.MAX_SAFE_INTEGER : bi);
      });
      const totalTeamRotationDamage = contributionEntries.reduce((sum, entry) => sum + Math.max(0, entry.damage), 0);
      const maxAgentRotationDamage = Math.max(0, ...contributionEntries.map((entry) => entry.damage));
      const damageShareColumnCenter = (layoutX(285) + layoutX(445)) / 2;
      const contributionGraphBarWidth = Math.min(132, layoutX(445) - layoutX(285) - 24);
      const contributionGraphBarX = damageShareColumnCenter - contributionGraphBarWidth / 2;
      const contributionGraphEntries = contributionEntries.slice(0, 3);
      const contributionGraphStep = 42;
      const contributionGraphStartY = y + 123 - ((Math.max(1, contributionGraphEntries.length) - 1) * contributionGraphStep + 20) / 2;
      const contributionGraph = `<text x="${damageShareColumnCenter}" y="${y + 48}" text-anchor="middle" font-size="9" font-weight="800" letter-spacing=".5" fill="#000000">DAMAGE SHARE</text>${contributionGraphEntries.map((entry, graphIndex) => { const graphY = contributionGraphStartY + graphIndex * contributionGraphStep; const percent = totalTeamRotationDamage > 0 ? entry.damage / totalTeamRotationDamage * 100 : 0; const barWidth = maxAgentRotationDamage > 0 ? Math.max(1, contributionGraphBarWidth * entry.damage / maxAgentRotationDamage) : 0; return `<rect x="${contributionGraphBarX}" y="${graphY}" width="${contributionGraphBarWidth}" height="8" rx="4" fill="#29352d" stroke="#526b58" stroke-width=".7"/><rect x="${contributionGraphBarX}" y="${graphY}" width="${barWidth}" height="8" rx="4" fill="#39e56e"/><text x="${damageShareColumnCenter}" y="${graphY + 22}" text-anchor="middle" font-size="12" font-weight="800" fill="#000000">${escapeSvg(entry.agent)} · ${percent.toFixed(0)}%</text>`; }).join("")}`;
      const teammatePortraitSize = 52;
      const teamIcons = teamNames.slice(0, 3).map((name, memberIndex) => {
        const x = layoutX(48);
        const memberY = teamNames.length === 1 ? y + 89 : teamNames.length === 2 ? (item.bangboo ? y + 46 + memberIndex * 84 : y + 52 + memberIndex * 92) : y + 58 + memberIndex * 78;
        const portraitCenter = teammatePortraitSize / 2;
        const portraitY = memberY + 10;
        const teammateTextX = x + teammatePortraitSize + 6;
        const teammateTextCenter = (teammateTextX + layoutX(285)) / 2;
        const initials = escapeSvg(name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2));
        const agent = allAgents.find((entry) => entry.name === name);
        const portrait = imageFor(agent?.portrait ?? "");
        const clipId = `team-${rowIndex}-${memberIndex}`;
        const portraitMarkup = portrait ? `<defs><clipPath id="${clipId}"><circle cx="${x + portraitCenter}" cy="${portraitY + portraitCenter}" r="${portraitCenter}"/></clipPath></defs><image href="${escapeSvg(portrait)}" x="${x}" y="${portraitY}" width="${teammatePortraitSize}" height="${teammatePortraitSize}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>` : `<circle cx="${x + portraitCenter}" cy="${portraitY + portraitCenter}" r="${portraitCenter}" fill="#ffffff" stroke="#111111"/><text x="${x + portraitCenter}" y="${portraitY + portraitCenter + 3}" text-anchor="middle" font-size="9" font-weight="800" fill="#000000">${initials}</text>`;
        const originalMemberIndex = item.team.indexOf(name);
        const mindscape = item.teamMindscapes?.[originalMemberIndex] ?? (name === item.agent ? item.mindscape ?? "M0" : "M0");
        const loadout = item.teamLoadouts?.find((entry) => entry.agent === name);
        const agentDamage = item.teamRotationContributions?.find((entry) => entry.agent === name)?.damage;
        const agentPercent = totalTeamRotationDamage > 0 ? (agentDamage ?? 0) / totalTeamRotationDamage * 100 : 0;
        const nameParts = name.split(/\s+/);
        const visibleName = nameParts[0].length > 8 ? `${nameParts[0].slice(0, 7)}…` : nameParts[0];
        const visibleNameTail = nameParts.slice(1).join(" ");
        const supportBadge = agent?.group === "Support" ? `<svg x="${x + teammatePortraitSize - 9}" y="${portraitY - 3}" width="14" height="14" viewBox="0 0 13 13"><circle cx="6.5" cy="6.5" r="6" fill="#ffffff" stroke="#111111"/><path d="M6.5 2.1 7.7 5.3 10.9 6.5 7.7 7.7 6.5 10.9 5.3 7.7 2.1 6.5 5.3 5.3Z" fill="#36bd69"/></svg>` : "";
        const teammateEngine = loadout?.engine && loadout.engine !== "None" ? allWEngines.find((entry) => entry.name === loadout.engine) : undefined;
        const teammateEngineImage = imageFor(teammateEngine?.imageUrl ?? "");
        const teammateGearIconSize = 34;
        const teammateGearY = memberY + 50;
        const teammateGearCount = (teammateEngine ? 1 : 0) + (loadout?.driveSetGroups ?? []).slice(0, 3).length;
        const teammateGearStep = 40;
        const teammateGearWidth = teammateGearCount ? (teammateGearCount - 1) * teammateGearStep + teammateGearIconSize : 0;
        const teammateGearStartX = (teammateTextX + layoutX(285) - teammateGearWidth) / 2;
        const teammateEngineX = teammateGearStartX;
        const teammateEngineMarkup = teammateEngine ? `${teammateEngineImage ? `<image href="${escapeSvg(teammateEngineImage)}" x="${teammateEngineX}" y="${teammateGearY}" width="${teammateGearIconSize}" height="${teammateGearIconSize}" preserveAspectRatio="xMidYMid meet"/>` : `<rect x="${teammateEngineX}" y="${teammateGearY}" width="${teammateGearIconSize}" height="${teammateGearIconSize}" rx="3" fill="#29352d" stroke="#526258"/>`}<text x="${teammateEngineX + teammateGearIconSize / 2}" y="${memberY + 95}" text-anchor="middle" font-size="8" font-weight="800" fill="#000000">${normalizeEngineRefinement(loadout?.refinement)}</text>` : "";
        const teammateDiscMarkup = (loadout?.driveSetGroups ?? []).slice(0, 3).map((group, discIndex) => {
          const discEntry = allDiscDrives.find((entry) => entry.name === group.name || entry.id === group.name);
          const discImage = imageFor(discEntry?.imageUrl ?? "");
          const discX = teammateGearStartX + (teammateEngine ? teammateGearStep : 0) + discIndex * teammateGearStep;
          const icon = discImage ? `<image href="${escapeSvg(discImage)}" x="${discX}" y="${teammateGearY}" width="${teammateGearIconSize}" height="${teammateGearIconSize}" preserveAspectRatio="xMidYMid meet"/>` : `<rect x="${discX}" y="${teammateGearY}" width="${teammateGearIconSize}" height="${teammateGearIconSize}" rx="3" fill="#29352d" stroke="#526258"/>`;
          return `${icon}<text x="${discX + teammateGearIconSize / 2}" y="${memberY + 95}" text-anchor="middle" font-size="8" font-weight="800" fill="#000000">${group.pieces}pc</text>`;
        }).join("");
        const portraitBorder = `<circle cx="${x + portraitCenter}" cy="${portraitY + portraitCenter}" r="${Math.max(1, portraitCenter - 1)}" fill="none" stroke="${keepColor(escapeSvg(comparisonImageAppearance.portraitBorderColor))}" stroke-width="${Math.max(1, Math.min(2, comparisonImageAppearance.portraitBorderWidth || 1))}"/>`;
        const teammateBuild = loadout?.buildId ? savedCharacterBuilds.find((build) => build.id === loadout.buildId && build.agent === name) : undefined;
        const teammateBuildLabel = teammateBuild?.name ?? "Current Build";
      const teammateNameAndBuild = `${name} · ${teammateBuildLabel}`;
      const teammateNameAndBuildText = teammateNameAndBuild.length > 46 ? `${teammateNameAndBuild.slice(0, 45)}…` : teammateNameAndBuild;
      return `${portraitMarkup}${portraitBorder}${supportBadge}<text x="${teammateTextCenter}" y="${memberY + 18}" text-anchor="middle" font-size="9" font-weight="900" fill="#000000">${escapeSvg(teammateNameAndBuildText)}</text><text x="${teammateTextCenter}" y="${memberY + 34}" text-anchor="middle" font-size="8.5" font-weight="800" fill="#000000">Investment ${mindscape}</text>${teammateEngineMarkup}${teammateDiscMarkup}`;
      }).join("");
      const agentIdentity = rowHasAgentIdentity ? (() => {
        if (newHeaderLayout) {
          const colLeft = layoutX(30);
          const colRight = layoutX(198);
          const colCenter = (colLeft + colRight) / 2;
          const hasBangboo = Boolean(item.bangboo);
          const gap = 8;
          const boxW = hasBangboo ? Math.min(83, (colRight - colLeft - 20 - gap) / 2) : 83;
          const boxH = 97;
          const boxTop = y + 83;
          const startX = colCenter - (hasBangboo ? boxW * 2 + gap : boxW) / 2;
          const clipId = `agent-row-${rowIndex}`;
          const iconMarkup = agentPortrait
            ? `<defs><clipPath id="${clipId}"><rect x="${startX}" y="${boxTop}" width="${boxW}" height="${boxH}" rx="8"/></clipPath></defs><image href="${escapeSvg(agentPortrait)}" x="${startX}" y="${boxTop}" width="${boxW}" height="${boxH}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>`
            : `<rect x="${startX}" y="${boxTop}" width="${boxW}" height="${boxH}" rx="8" fill="#29352d" stroke="#526258"/>`;
          const iconBorder = comparisonImageAppearance.portraitBorderWidth > 0 ? `<rect x="${startX + 0.5}" y="${boxTop + 0.5}" width="${boxW - 1}" height="${boxH - 1}" rx="8" fill="none" stroke="${keepColor(escapeSvg(comparisonImageAppearance.portraitBorderColor))}" stroke-width="${comparisonImageAppearance.portraitBorderWidth}"/>` : "";
          const bangbooMarkup = hasBangboo ? bangbooBadge(item.bangboo!, item.bangbooCore, startX + boxW + gap + boxW / 2, boxTop, Math.min(boxW - 6, 70), 9) : "";
          return `<text x="${colCenter}" y="${y + 29}" text-anchor="middle" font-size="11" font-weight="800" fill="#000000">BUILD ${String.fromCharCode(65 + index)}</text><text x="${colCenter}" y="${y + 47}" text-anchor="middle" font-size="13" font-weight="800" fill="#000000">${escapeSvg(item.agent)}</text>${iconMarkup}${iconBorder}${bangbooMarkup}`;
        }
        const portraitX = layoutX(48);
        const portraitY = y + 51;
        const portraitWidth = 54;
        const portraitHeight = 74;
        const textX = layoutX(111);
        const clipId = `agent-row-${rowIndex}`;
        const portraitMarkup = agentPortrait
          ? `<defs><clipPath id="${clipId}"><rect x="${portraitX}" y="${portraitY}" width="${portraitWidth}" height="${portraitHeight}" rx="6"/></clipPath></defs><image href="${escapeSvg(agentPortrait)}" x="${portraitX}" y="${portraitY}" width="${portraitWidth}" height="${portraitHeight}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>`
          : `<rect x="${portraitX}" y="${portraitY}" width="${portraitWidth}" height="${portraitHeight}" rx="6" fill="#29352d" stroke="#526258"/>`;
        const portraitBorder = `<rect x="${portraitX + 0.5}" y="${portraitY + 0.5}" width="${portraitWidth - 1}" height="${portraitHeight - 1}" rx="6" fill="none" stroke="${keepColor(escapeSvg(comparisonImageAppearance.portraitBorderColor))}" stroke-width="${comparisonImageAppearance.portraitBorderWidth}"/>`;
        const damageElement = baseElementForAttribute(item.element);
        const statKeys = item.damageBasis === "Sheer Force"
          ? [["CR", "Crit Rate"], ["CD", "Crit DMG"], ["HP", "HP%"], ["SF", "Sheer Force"]]
          : item.damageBasis === "Anomaly"
            ? [["AP", "Anomaly Proficiency"], ["AM", "Anomaly Mastery"], ["ATK", "ATK"], ["PR", "PEN Ratio"], ["PEN", "PEN"]]
            : item.damageBasis === "Sharp"
              ? [["LAC", "Laceration DMG"], ["CR", "Crit Rate"], ["PR", "PEN Ratio"], ["PEN", "PEN"]]
              : [["CR", "Crit Rate"], ["CD", "Crit DMG"], ["ATK", "ATK"], [damageElement.slice(0, 3).toUpperCase(), `${damageElement} DMG`], ["PR", "PEN Ratio"], ["PEN", "PEN"]];
        const statLines = statKeys.slice(0, 6).map(([label, key], statIndex) => {
          const suffix = key.endsWith("%") || key === "Crit Rate" || key === "Crit DMG" || key === "PEN Ratio" || key === "Laceration DMG" || key.endsWith(" DMG") ? "%" : "";
          return `<text x="${textX}" y="${y + 67 + statIndex * 11}" font-size="8" font-weight="800" fill="#000000">${label}: ${escapeSvg(item.stats[key] ?? "—")}${suffix}</text>`;
        }).join("");
        return `${portraitMarkup}${comparisonImageAppearance.portraitBorderWidth > 0 ? portraitBorder : ""}<text x="${textX}" y="${y + 29}" font-size="11" font-weight="800" fill="#000000">BUILD ${String.fromCharCode(65 + index)}</text><text x="${textX}" y="${y + 47}" font-size="13" font-weight="800" fill="#000000">${escapeSvg(item.agent)}</text>${statLines}${item.bangboo ? bangbooBadge(item.bangboo, item.bangbooCore, portraitX + portraitWidth / 2, portraitY + portraitHeight + 8, 28, 8) : ""}`;
      })() : (() => {
        const normalizedTeam = item.team.filter(Boolean).slice().sort().join("|");
        const savedTeamName = savedTeamPresets.find((preset) => preset.team.filter(Boolean).slice().sort().join("|") === normalizedTeam)?.name;
        const teamName = savedTeamName || `Team: ${item.team.filter(Boolean).join(" + ")}`;
        const teamSectionCenter = (layoutX(30) + layoutX(285)) / 2;
        return `<text x="${teamSectionCenter}" y="${y + 38}" text-anchor="middle" font-size="13" font-weight="900" fill="#000000">${escapeSvg(teamName)}</text>${item.bangboo ? (teamNames.length > 2 ? bangbooBadge(item.bangboo, item.bangbooCore, teamSectionCenter, y + 44, 20, 7) : (() => { const lastMemberY = teamNames.length === 1 ? y + 89 : y + 46 + 84; const top = lastMemberY + 98; const left = layoutX(48); const label = item.bangboo.length > 22 ? `${item.bangboo.slice(0, 21)}…` : item.bangboo; return `${bangbooRingIcon(item.bangboo, left + 12, top, 24)}<text x="${left + 32}" y="${top + 10}" font-size="8" font-weight="800" fill="#000000">${escapeSvg(label)}</text>${item.bangbooCore ? `<text x="${left + 32}" y="${top + 21}" font-size="7" font-weight="800" fill="#000000">Core ${item.bangbooCore}</text>` : ""}`; })()) : ""}${teamIcons}`;
      })();
      const teammateColumnCenter = (layoutX(198) + layoutX(285)) / 2;
      const agentTeamColumnNew = `<line x1="${layoutX(198)}" y1="${y + 18}" x2="${layoutX(198)}" y2="${y + rowHeight - 18}" stroke="#000000" stroke-width="1"/><text x="${teammateColumnCenter}" y="${y + 48}" text-anchor="middle" font-size="10" font-weight="800" letter-spacing=".5" fill="#000000">TEAMMATES</text>${teamNames.slice(0, 2).map((name, memberIndex) => {
        const colLeft = layoutX(198);
        const teamColWidth = layoutX(285) - colLeft;
        const available = teamColWidth - 20;
        const circle = Math.min(72, Math.round(available * 0.3));
        const memberY = y + 66 + memberIndex * 92;
        const circleCx = colLeft + 10 + circle / 2;
        const circleCy = memberY + 38;
        const agent = allAgents.find((entry) => entry.name === name);
        const portrait = imageFor(agent?.portrait ?? "");
        const clipId = `agent-team-${rowIndex}-${memberIndex}`;
        const portraitMarkup = portrait ? `<defs><clipPath id="${clipId}"><circle cx="${circleCx}" cy="${circleCy}" r="${circle / 2}"/></clipPath></defs><image href="${escapeSvg(portrait)}" x="${circleCx - circle / 2}" y="${circleCy - circle / 2}" width="${circle}" height="${circle}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>` : `<circle cx="${circleCx}" cy="${circleCy}" r="${circle / 2}" fill="#29352d" stroke="#526258"/>`;
        const portraitRing = comparisonImageAppearance.portraitBorderWidth > 0 ? `<circle cx="${circleCx}" cy="${circleCy}" r="${Math.max(1, circle / 2 - 1)}" fill="none" stroke="${keepColor(escapeSvg(comparisonImageAppearance.portraitBorderColor))}" stroke-width="${Math.min(3, comparisonImageAppearance.portraitBorderWidth)}"/>` : "";
        const textX = colLeft + 10 + circle + 10;
        const boxW = Math.max(60, colLeft + teamColWidth - 10 - textX);
        const boxCx = textX + boxW / 2;
        const originalIndex = item.team.indexOf(name);
        const mindscape = item.teamMindscapes?.[originalIndex] ?? "M0";
        const nameChars = Math.max(6, Math.floor(boxW / 7.5) - mindscape.length - 3);
        const shortName = `${name.length > nameChars ? `${name.slice(0, nameChars - 1)}…` : name} · ${mindscape}`;
        const loadout = item.teamLoadouts?.find((entry) => entry.agent === name);
        const teammateBuild = loadout?.buildId ? savedCharacterBuilds.find((build) => build.id === loadout.buildId && build.agent === name) : undefined;
        const buildChars = Math.max(8, Math.floor(boxW / 6.3));
        const buildLabelFull = teammateBuild?.name ?? `Current Build · ${mindscape}`;
        const buildLabel = buildLabelFull.length > buildChars ? `${buildLabelFull.slice(0, buildChars - 1)}…` : buildLabelFull;
        const engine = loadout?.engine && loadout.engine !== "None" ? allWEngines.find((entry) => entry.name === loadout.engine) : undefined;
        const gearItems = [...(engine ? [{ imageUrl: engine.imageUrl ?? "", title: engine.name, label: normalizeEngineRefinement(loadout?.refinement) }] : []), ...[...(loadout?.driveSetGroups ?? [])].sort((a, b) => (b.pieces ?? 0) - (a.pieces ?? 0)).slice(0, 3).map((group) => ({ imageUrl: allDiscDrives.find((entry) => entry.name === group.name || entry.id === group.name)?.imageUrl ?? "", title: group.name, label: `${group.pieces}pc` }))];
        const gearLabelWidth = (label: string) => label.length * 6.2;
        const gearGap = 7;
        const gearTotal = (size: number) => gearItems.reduce((sum, entry) => sum + size + 3 + gearLabelWidth(entry.label), 0) + Math.max(0, gearItems.length - 1) * gearGap;
        let gearSize = 24;
        while (gearSize > 14 && gearTotal(gearSize) > boxW - 12) gearSize -= 1;
        let gearCursor = boxCx - gearTotal(gearSize) / 2;
        const nameBoxH = 22;
        const buildBoxTop = memberY + 27;
        const buildBoxH = 50;
        const gearY = buildBoxTop + 21;
        const gearMarkup = gearItems.map((entry) => { const gearX = gearCursor; gearCursor += gearSize + 3 + gearLabelWidth(entry.label) + gearGap; const icon = imageFor(entry.imageUrl); return `<g><title>${escapeSvg(entry.title)}</title>${icon ? `<image href="${escapeSvg(icon)}" x="${gearX}" y="${gearY}" width="${gearSize}" height="${gearSize}" preserveAspectRatio="xMidYMid meet"/>` : `<rect x="${gearX}" y="${gearY}" width="${gearSize}" height="${gearSize}" rx="4" fill="#29352d" stroke="#526258"/>`}<text x="${gearX + gearSize + 3}" y="${gearY + gearSize / 2 + 3.5}" font-size="10" font-weight="800" fill="#000000">${escapeSvg(entry.label)}</text></g>`; }).join("");
        return `${portraitMarkup}${portraitRing}<rect x="${textX}" y="${memberY}" width="${boxW}" height="${nameBoxH}" rx="8" fill="#29352d" fill-opacity=".55"/><text x="${boxCx}" y="${memberY + 15}" text-anchor="middle" font-size="12" font-weight="800" fill="#000000">${escapeSvg(shortName)}</text><rect x="${textX}" y="${buildBoxTop}" width="${boxW}" height="${buildBoxH}" rx="10" fill="#29352d" fill-opacity=".55"/><text x="${boxCx}" y="${buildBoxTop + 15}" text-anchor="middle" font-size="10" font-weight="800" fill="#000000">${escapeSvg(buildLabel)}</text>${gearMarkup}`;
      }).join("")}`;
      const agentTeamColumn = newHeaderLayout ? agentTeamColumnNew : rowHasAgentIdentity ? `<line x1="${layoutX(198)}" y1="${y + 18}" x2="${layoutX(198)}" y2="${y + rowHeight - 18}" stroke="#000000" stroke-width="1"/><text x="${teammateColumnCenter}" y="${y + 48}" text-anchor="middle" font-size="8" font-weight="800" letter-spacing=".5" fill="#000000">TEAMMATES</text>${teamNames.slice(0, 2).map((name, memberIndex) => { const memberY = y + 57 + memberIndex * 52; const size = 26; const x = teammateColumnCenter - 30; const agent = allAgents.find((entry) => entry.name === name); const portrait = imageFor(agent?.portrait ?? ""); const clipId = `agent-team-${rowIndex}-${memberIndex}`; const portraitMarkup = portrait ? `<defs><clipPath id="${clipId}"><rect x="${x}" y="${memberY}" width="${size}" height="${size}" rx="4"/></clipPath></defs><image href="${escapeSvg(portrait)}" x="${x}" y="${memberY}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>` : `<rect x="${x}" y="${memberY}" width="${size}" height="${size}" rx="4" fill="#29352d" stroke="#526258"/>`; const textX = teammateColumnCenter + 1; const shortName = name.length > 10 ? `${name.slice(0, 9)}…` : name; const originalIndex = item.team.indexOf(name); const mindscape = item.teamMindscapes?.[originalIndex] ?? "M0"; const loadout = item.teamLoadouts?.find((entry) => entry.agent === name); const engine = loadout?.engine && loadout.engine !== "None" ? allWEngines.find((entry) => entry.name === loadout.engine) : undefined; const gear = [...(engine ? [{ imageUrl: engine.imageUrl, label: "W", title: engine.name }] : []), ...(loadout?.driveSetGroups ?? []).slice(0, 3).map((group, gearIndex) => ({ imageUrl: allDiscDrives.find((entry) => entry.name === group.name || entry.id === group.name)?.imageUrl ?? "", label: `D${gearIndex + 1}`, title: group.name }))]; const gearWidth = gear.length ? (gear.length - 1) * 18 + 15 : 0; const gearStart = teammateColumnCenter - gearWidth / 2; const gearMarkup = gear.map((piece, gearIndex) => { const gearX = gearStart + gearIndex * 18; const icon = imageFor(piece.imageUrl); return `<g><title>${escapeSvg(piece.title)}</title>${icon ? `<image href="${escapeSvg(icon)}" x="${gearX}" y="${memberY + 29}" width="15" height="15" preserveAspectRatio="xMidYMid meet"/>` : `<rect x="${gearX}" y="${memberY + 29}" width="15" height="15" rx="3" fill="#29352d" stroke="#526258"/>`}<text x="${gearX + 7.5}" y="${memberY + 49}" text-anchor="middle" font-size="5" font-weight="800" fill="#000000">${piece.label}</text></g>`; }).join(""); return `${portraitMarkup}<text x="${textX}" y="${memberY + 11}" font-size="7" font-weight="800" fill="#000000">${escapeSvg(shortName)}</text><text x="${textX}" y="${memberY + 22}" font-size="6" fill="#000000">${escapeSvg(mindscape)}</text>${gearMarkup}`; }).join("")}` : "";
      const engineColumnCenter = (layoutX(445) + layoutX(600)) / 2;
      const engineIconSize = 58;
      const engineIconX = engineColumnCenter - engineIconSize / 2;
      const engineEntry = allWEngines.find((entry) => entry.name === item.engine);
      const engineImage = imageFor(engineEntry?.imageUrl ?? "");
      const engineIcon = engineImage ? `<image href="${escapeSvg(engineImage)}" x="${engineIconX}" y="${y + 64}" width="${engineIconSize}" height="${engineIconSize}" preserveAspectRatio="xMidYMid meet"/>` : `<rect x="${engineIconX}" y="${y + 64}" width="${engineIconSize}" height="${engineIconSize}" rx="7" fill="#29352d" stroke="#526258"/>`;
      const engineNameLines = (() => { const lines: string[] = []; for (const word of (item.engine || "None").split(/\s+/).filter(Boolean)) { const last = lines.length - 1; if (last >= 0 && lines[last].length + 1 + word.length <= 10) lines[last] += ` ${word}`; else lines.push(word); } return lines.length ? lines : ["None"]; })();
      const driveSetGroups = (item.driveSetGroups?.length ? item.driveSetGroups : item.driveSets.slice(0, 3).map((name) => ({ name, pieces: 2 }))).slice().sort((a, b) => (b.pieces ?? 0) - (a.pieces ?? 0));
      const driveColumnCenter = (layoutX(600) + layoutX(770)) / 2;
      const driveColumnWidth = layoutX(770) - layoutX(600);
      const driveIconCount = Math.max(1, Math.min(3, driveSetGroups.length));
      const driveIconSize = Math.min(62, (driveColumnWidth - 16 - (driveIconCount - 1) * 6) / driveIconCount);
      const driveIconStep = driveIconSize + 6;
      const driveIconStart = driveColumnCenter - (((driveIconCount - 1) * driveIconStep + driveIconSize) / 2);
      const driveIcons = driveSetGroups.slice(0, 3).map((group, setIndex) => {
        const setName = group.name;
        const driveImage = imageFor(allDiscDrives.find((entry) => entry.name === setName || entry.id === setName)?.imageUrl ?? "");
        const x = driveIconStart + setIndex * driveIconStep;
        const icon = driveImage ? `<image href="${escapeSvg(driveImage)}" x="${x}" y="${y + 112}" width="${driveIconSize}" height="${driveIconSize}" preserveAspectRatio="xMidYMid meet"/>` : `<rect x="${x}" y="${y + 112}" width="${driveIconSize}" height="${driveIconSize}" rx="6" fill="#29352d" stroke="#526258"/>`;
        const setNameLines = (() => { const lines: string[] = []; for (const word of setName.split(/\s+/).filter(Boolean)) { const last = lines.length - 1; if (last >= 0 && lines[last].length + 1 + word.length <= 10) lines[last] += ` ${word}`; else lines.push(word); } return lines.length ? lines.slice(0, 2) : [setName.slice(0, 10)]; })();
        if (setName.length > 20 && setNameLines.length === 2) setNameLines[1] = `${setNameLines[1].slice(0, 8)}…`;
        const setNameMarkup = setNameLines.map((line, lineIndex) => `<text x="${x + driveIconSize / 2}" y="${y + 112 + driveIconSize + 14 + lineIndex * 10}" text-anchor="middle" font-size="9" fill="#000000">${escapeSvg(line)}</text>`).join("");
        return `${icon}<text x="${x + driveIconSize / 2}" y="${y + 102}" text-anchor="middle" font-size="24" font-weight="800" fill="#000000">${group.pieces}pc</text>${setNameMarkup}`;
      }).join("");
      const metrics = [
        ["ONE-HIT DMG", Math.round(item.damage).toLocaleString(), damagePercent === null ? "—" : `${damagePercent.toFixed(1)}% of baseline`],
        ["ROTATION DMG", Math.round(item.rotationDamage).toLocaleString(), rotationPercent === null ? "—" : `${rotationPercent.toFixed(1)}% of baseline`],
        ["ROTATION DPS", rotationDps === null ? "Add duration" : Math.round(rotationDps).toLocaleString(), dpsPercent === null ? "—" : `${dpsPercent.toFixed(1)}% of baseline`],
      ].filter(([label]) => !(hideOneHit && label === "ONE-HIT DMG")).map(([label, value, note], metricIndex) => {
        const x = label === "ONE-HIT DMG"
          ? (layoutX(770) + layoutX(925)) / 2
          : label === "ROTATION DMG"
            ? (layoutX(925) + layoutX(1085)) / 2
            : hasNotes
              ? (layoutX(1085) + 1265) / 2
              : (layoutX(1085) + 1470) / 2;
        const dataStartY = label === "ROTATION DPS" ? y + 101 : y + 111;
        const duration = label === "ROTATION DPS" ? `<text x="${x}" y="${dataStartY + 48}" text-anchor="middle" font-size="10" fill="#000000">Time: ${item.rotationDurationSeconds > 0 ? `${item.rotationDurationSeconds}s` : "—"}</text>` : "";
        return `<text x="${x}" y="${y + 48}" text-anchor="middle" font-size="11" font-weight="800" letter-spacing="1" fill="#000000">${label}</text><text x="${x}" y="${dataStartY}" text-anchor="middle" font-size="25" font-weight="900" fill="#000000">${escapeSvg(value)}</text><text x="${x}" y="${dataStartY + 24}" text-anchor="middle" font-size="11" fill="#000000">${escapeSvg(note)}</text>${duration}`;
      }).join("");
      const notesStartY = y + 123 - Math.max(0, noteLines.length - 1) * 8.5;
      const notesColumn = noteLines.length ? `<text x="1367.5" y="${y + 48}" text-anchor="middle" font-size="10" font-weight="800" letter-spacing="1" fill="#000000">NOTES</text>${noteLines.map((line, lineIndex) => `<text x="1367.5" y="${notesStartY + lineIndex * 17}" text-anchor="middle" font-size="9" fill="#000000">${escapeSvg(line)}</text>`).join("")}` : "";
      const engineNameMarkup = engineNameLines.map((line, lineIndex) => `<text x="${engineColumnCenter}" y="${y + 182 + lineIndex * 27}" text-anchor="middle" font-size="25" font-weight="800" fill="#000000">${escapeSvg(line)}</text>`).join("");
      const rowHeaderRules = `<g stroke="#526258" stroke-width="1">${rowHasAgentIdentity ? `<line x1="${newHeaderLayout ? layoutX(30) + 10 : layoutX(111)}" y1="${y + 55}" x2="${newHeaderLayout ? layoutX(198) - 10 : layoutX(190)}" y2="${y + 55}"/><line x1="${newHeaderLayout ? layoutX(198) + 8 : layoutX(206)}" y1="${y + 55}" x2="${layoutX(277)}" y2="${y + 55}"/>` : `<line x1="${layoutX(48)}" y1="${y + 55}" x2="${layoutX(277)}" y2="${y + 55}"/>`}<line x1="${layoutX(292)}" y1="${y + 55}" x2="${layoutX(438)}" y2="${y + 55}"/><line x1="${layoutX(452)}" y1="${y + 55}" x2="${layoutX(593)}" y2="${y + 55}"/><line x1="${layoutX(607)}" y1="${y + 55}" x2="${layoutX(763)}" y2="${y + 55}"/>${hideOneHit ? "" : `<line x1="${layoutX(777)}" y1="${y + 55}" x2="${layoutX(918)}" y2="${y + 55}"/>`}<line x1="${layoutX(932)}" y1="${y + 55}" x2="${layoutX(1078)}" y2="${y + 55}"/><line x1="${layoutX(1092)}" y1="${y + 55}" x2="${hasNotes ? 1258 : 1463}" y2="${y + 55}"/>${hasNotes ? `<line x1="1272" y1="${y + 55}" x2="1463" y2="${y + 55}"/>` : ""}</g>`;
      return `<defs>${rowGradientDefinition}</defs><rect x="30" y="${y}" width="1440" height="${rowHeight - 10}" rx="10" fill="${rowFill}" stroke="__IMAGE_PANEL_BORDER__"/>${agentIdentity}${agentTeamColumn}${contributionGraph}${rowHeaderRules}<text x="${engineColumnCenter}" y="${y + 48}" text-anchor="middle" font-size="10" font-weight="800" letter-spacing="1" fill="#000000">W-ENGINE</text>${engineIcon}<text x="${engineColumnCenter}" y="${y + 149}" text-anchor="middle" font-size="25" font-weight="900" fill="#000000">${escapeSvg(normalizeEngineRefinement(item.engineRefinement))}</text>${engineNameMarkup}<text x="${driveColumnCenter}" y="${y + 48}" text-anchor="middle" font-size="10" font-weight="800" letter-spacing="1" fill="#000000">DRIVE DISCS</text>${driveIcons}${metrics}${notesColumn}<g stroke="#000000" stroke-width="1"><line x1="${layoutX(285)}" y1="${y + 18}" x2="${layoutX(285)}" y2="${y + rowHeight - 18}"/><line x1="${layoutX(445)}" y1="${y + 18}" x2="${layoutX(445)}" y2="${y + rowHeight - 18}"/><line x1="${layoutX(600)}" y1="${y + 18}" x2="${layoutX(600)}" y2="${y + rowHeight - 18}"/><line x1="${layoutX(770)}" y1="${y + 18}" x2="${layoutX(770)}" y2="${y + rowHeight - 18}"/><line x1="${layoutX(925)}" y1="${y + 18}" x2="${layoutX(925)}" y2="${y + rowHeight - 18}"/><line x1="${layoutX(1085)}" y1="${y + 18}" x2="${layoutX(1085)}" y2="${y + rowHeight - 18}"/>${hasNotes ? `<line x1="1265" y1="${y + 18}" x2="1265" y2="${y + rowHeight - 18}"/>` : ""}</g><line x1="30" y1="${y + rowHeight - 5}" x2="1470" y2="${y + rowHeight - 5}" stroke="#000000" stroke-width="1.5"/>`;
    }).join("");
    const title = "BUILD DAMAGE COMPARISON";
    const testedAgentName = testedBuild?.agent ?? "No agent selected";
    const otherAgentEntry = capturedBuilds.find(({ snapshot }) => Boolean(snapshot && snapshot.agent !== testedAgentName));
    const otherAgentBuild = otherAgentEntry?.snapshot ?? null;
    const testedAgentPortrait = imageFor(allAgents.find((agent) => agent.name === testedAgentName)?.portrait ?? "");
    const testedAgentImage = showRightImagePanel && comparisonImageAppearance.rightPanelImage
      ? `${testedAgentPortrait ? `<image href="${escapeSvg(testedAgentPortrait)}" x="1084" y="59" width="72" height="94" preserveAspectRatio="xMidYMid slice"/>` : `<rect x="1084" y="59" width="72" height="94" rx="8" fill="#29352d"/>`}${comparisonImageAppearance.portraitBorderWidth > 0 ? `<rect x="1084.5" y="59.5" width="71" height="93" rx="8" fill="none" stroke="${keepColor(escapeSvg(comparisonImageAppearance.portraitBorderColor))}" stroke-width="${comparisonImageAppearance.portraitBorderWidth}"/>` : ""}`
      : comparisonImageAppearance.singleAgentPortraitPosition === "right" ? `${testedAgentPortrait ? `<image href="${escapeSvg(testedAgentPortrait)}" x="1290" y="18" width="140" height="140" preserveAspectRatio="xMidYMid slice"/>` : `<rect x="1290" y="18" width="140" height="140" rx="10" fill="#29352d"/>`}${comparisonImageAppearance.portraitBorderWidth > 0 ? `<rect x="1290.5" y="18.5" width="139" height="139" rx="10" fill="none" stroke="${keepColor(escapeSvg(comparisonImageAppearance.portraitBorderColor))}" stroke-width="${comparisonImageAppearance.portraitBorderWidth}"/>` : ""}` : "";
    const panelPortraitSize = 270 * comparisonImageAppearance.panelPortraitSize / 100;
    const panelPortraitX = 1500 + (270 - panelPortraitSize) * comparisonImageAppearance.panelPortraitX / 100;
    const panelPortraitY = Math.max(0, height - panelPortraitSize) * comparisonImageAppearance.panelPortraitY / 100;
    const panelImageDimensions = await new Promise<{ width: number; height: number }>((resolve) => {
      if (!comparisonImageAppearance.rightPanelImage) { resolve({ width: 0, height: 0 }); return; }
      if (comparisonImageAppearance.rightPanelImageWidth > 0 && comparisonImageAppearance.rightPanelImageHeight > 0) { resolve({ width: comparisonImageAppearance.rightPanelImageWidth, height: comparisonImageAppearance.rightPanelImageHeight }); return; }
      const image = new Image();
      image.onload = () => resolve({ width: image.naturalWidth || 1200, height: image.naturalHeight || 1200 });
      image.onerror = () => resolve({ width: 1200, height: 1200 });
      image.src = comparisonImageAppearance.rightPanelImage;
    });
    const panelImageScale = panelImageDimensions.width > 0 && panelImageDimensions.height > 0 ? Math.max(270 / panelImageDimensions.width, height / panelImageDimensions.height) * comparisonImageAppearance.panelImageZoom / 100 : 0;
    const panelImageWidth = panelImageDimensions.width * panelImageScale;
    const panelImageHeight = panelImageDimensions.height * panelImageScale;
    const panelImageX = 1500 - Math.max(0, panelImageWidth - 270) * comparisonImageAppearance.panelImageX / 100;
    const panelImageY = -Math.max(0, panelImageHeight - height) * comparisonImageAppearance.panelImageY / 100;
    const rightImagePanel = showRightImagePanel ? `<defs><clipPath id="right-art-clip"><rect x="1500" y="0" width="270" height="${height}"/></clipPath><clipPath id="right-portrait-clip"><rect x="${panelPortraitX}" y="${panelPortraitY}" width="${panelPortraitSize}" height="${panelPortraitSize}" rx="10"/></clipPath></defs><rect x="1500" y="0" width="270" height="${height}" fill="${keepColor(escapeSvg(comparisonPanelColor))}" stroke="${keepColor(escapeSvg(comparisonPanelBorder))}" stroke-width="2"/>${comparisonImageAppearance.rightPanelImage ? `<image href="${escapeSvg(comparisonImageAppearance.rightPanelImage)}" x="${panelImageX}" y="${panelImageY}" width="${panelImageWidth}" height="${panelImageHeight}" preserveAspectRatio="none" clip-path="url(#right-art-clip)"/>` : testedAgentPortrait ? `<image href="${escapeSvg(testedAgentPortrait)}" x="${panelPortraitX}" y="${panelPortraitY}" width="${panelPortraitSize}" height="${panelPortraitSize}" preserveAspectRatio="xMidYMid slice" clip-path="url(#right-portrait-clip)"/>` : `<rect x="${panelPortraitX}" y="${panelPortraitY}" width="${panelPortraitSize}" height="${panelPortraitSize}" rx="10" fill="#29352d"/>`}${!comparisonImageAppearance.rightPanelImage && comparisonImageAppearance.portraitBorderWidth > 0 ? `<rect x="${panelPortraitX + 0.5}" y="${panelPortraitY + 0.5}" width="${Math.max(0, panelPortraitSize - 1)}" height="${Math.max(0, panelPortraitSize - 1)}" rx="10" fill="none" stroke="${keepColor(escapeSvg(comparisonImageAppearance.portraitBorderColor))}" stroke-width="${comparisonImageAppearance.portraitBorderWidth}"/>` : ""}` : "";
    const rightPanelCreditMarkup = showRightImagePanel && comparisonImageAppearance.rightPanelImage && comparisonImageAppearance.rightPanelArtistCredit.trim() ? `<rect x="1500" y="${height - 28}" width="270" height="28" fill="#080b09" opacity=".72"/><text x="1635" y="${height - 10}" text-anchor="middle" font-size="9" font-weight="800" fill="#ffffff">ART: ${escapeSvg(comparisonImageAppearance.rightPanelArtistCredit.trim())}</text>` : "";
    const getBuildDisplayStats = (build: typeof testedBuild): Array<[string, string, string]> => {
      if (!build) return [];
      const damageElement = baseElementForAttribute(build.element);
      const elementKey = `${damageElement} DMG`;
      const elementLabel = `${damageElement.toUpperCase()} DMG`;
      const standard = [["ATK", "ATK", ""], ["CRIT RATE", "Crit Rate", "%"], ["CRIT DMG", "Crit DMG", "%"], [elementLabel, elementKey, "%"], ["DMG BONUS", "DMG Bonus", "%"], ["PEN RATIO", "PEN Ratio", "%"], ["PEN", "PEN", ""]] as Array<[string, string, string]>;
      if (build.damageBasis === "Sheer Force") return [["SHEER FORCE", "Sheer Force", ""], ["HP%", "HP%", "%"], ["CRIT RATE", "Crit Rate", "%"], ["CRIT DMG", "Crit DMG", "%"], [elementLabel, elementKey, "%"], ["DMG BONUS", "DMG Bonus", "%"]];
      if (build.damageBasis === "Sharp") return [["DEF", "DEF", ""], ["LACERATION DMG", "Laceration DMG", "%"], ["CRIT RATE", "Crit Rate", "%"], ["SHARP DMG", "Sharp DMG Bonus", "%"], [elementLabel, elementKey, "%"], ["DMG BONUS", "DMG Bonus", "%"], ["PEN RATIO", "PEN Ratio", "%"], ["PEN", "PEN", ""]];
      if (build.damageBasis === "Anomaly") return [["ATK", "ATK", ""], ["ANOMALY PROF", "Anomaly Proficiency", ""], ["ANOMALY MASTERY", "Anomaly Mastery", ""], ...(build.anomalyCanCrit ? [["CRIT RATE", "Crit Rate", "%"], ["CRIT DMG", "Crit DMG", "%"]] as Array<[string, string, string]> : []), [elementLabel, elementKey, "%"], ["DMG BONUS", "DMG Bonus", "%"], ["ANOMALY DMG", "Anomaly DMG Bonus", "%"], ["PEN RATIO", "PEN Ratio", "%"], ["PEN", "PEN", ""]];
      return standard;
    };
    const statValues = testedBuild?.stats ?? {};
    const displayStats = getBuildDisplayStats(testedBuild).filter(([, key]) => statValues[key] !== undefined);
    const statLineSpacing = displayStats.length > 1 ? Math.min(showRightImagePanel ? 16 : 13, Math.max(showRightImagePanel ? 12 : 10, (showRightImagePanel ? 112 : 80) / (displayStats.length - 1))) : showRightImagePanel ? 16 : 14;
    const statStartY = 154 - (displayStats.length - 1) * statLineSpacing;
    const nonPanelHeaderX = comparisonImageAppearance.singleAgentPortraitPosition === "right" ? 1090 : 1010;
    const testedAgentStatsX = showRightImagePanel ? 1347 : nonPanelHeaderX;
    const testedAgentStats = displayStats.map(([label, key, unit], index) => `<text x="${testedAgentStatsX}" y="${statStartY + index * statLineSpacing}" text-anchor="${showRightImagePanel ? "middle" : "start"}" font-size="${showRightImagePanel ? 14 : displayStats.length > 7 ? 9 : 10}" font-weight="800" fill="#000000">${label}: ${escapeSvg(statValues[key] ?? "—")}${unit}</text>`).join("");
    const headerPortraitRight = !showRightImagePanel && comparisonImageAppearance.singleAgentPortraitPosition === "right";
    const testedBangbooCx = showRightImagePanel ? 1450 : headerPortraitRight ? 1466 : 1170;
    const testedBangbooTop = showRightImagePanel ? 64 : 62;
    const testedBangbooMarkup = testedBangbooName && !rowHasAgentIdentity ? `<text x="${testedBangbooCx}" y="${testedBangbooTop - 8}" text-anchor="middle" font-size="8" font-weight="800" letter-spacing=".6" fill="#000000">BANGBOO</text>${bangbooBadge(testedBangbooName, testedBuild?.bangbooCore, testedBangbooCx, testedBangbooTop, showRightImagePanel ? 44 : 40, 9)}` : "";
    const otherAgentImageUrl = allAgents.find((agent) => agent.name === otherAgentBuild?.agent)?.portrait ?? "";
    const otherAgentPortrait = imageFor(otherAgentImageUrl);
    const otherAgentImage = otherAgentBuild ? otherAgentPortrait ? `<image href="${escapeSvg(otherAgentPortrait)}" x="1000" y="46" width="82" height="100" preserveAspectRatio="xMidYMid slice"/>` : `<rect x="1000" y="46" width="82" height="100" rx="8" fill="#29352d" stroke="#708177"/>` : "";
    const compactAgentStatLabel = (label: string, key: string, build: typeof testedBuild) => {
      const shortLabels: Record<string, string> = { "Crit Rate": "CRIT RATE", "Crit DMG": "CRIT DMG", "Anomaly Proficiency": "AP", "Anomaly Mastery": "AM", "PEN Ratio": "PEN RATIO", "Laceration DMG": "LAC DMG", "Sheer Force": "SHEER FORCE" };
      if (shortLabels[key]) return shortLabels[key];
      if (key === `${build?.element ?? ""} DMG`) return `${({ Physical: "PHYS", Electric: "ELEC", "Auric Ink": "AURIC", "Genesis Flare": "GENESIS", "Honed Edge": "HONED" } as Record<string, string>)[build?.element ?? ""] ?? build?.element?.slice(0, 5).toUpperCase() ?? "ELE"} DMG`;
      return label;
    };
    const otherAgentStats = otherAgentBuild ? getBuildDisplayStats(otherAgentBuild).filter(([, key]) => otherAgentBuild.stats[key] !== undefined).map(([label, key, unit], index) => `<text x="930" y="${70 + index * 13}" font-size="7" font-weight="800" fill="#000000">${compactAgentStatLabel(label, key, otherAgentBuild)}: ${escapeSvg(otherAgentBuild.stats[key] ?? "—")}${unit}</text>`).join("") : "";
    const otherAgentPanel = otherAgentBuild ? `<text x="930" y="30" font-size="8" font-weight="800" letter-spacing=".6" fill="#000000">BUILD ${String.fromCharCode(65 + (otherAgentEntry?.index ?? 0))} · OTHER AGENT</text><text x="930" y="44" font-size="9" font-weight="900" fill="#000000">${escapeSvg(otherAgentBuild.agent)}</text>${otherAgentImage}${otherAgentStats}` : "";
    const topAgentDivider = otherAgentBuild ? `<line x1="1085" y1="20" x2="1085" y2="156" stroke="#39e56e" stroke-width="1.5"/>` : "";
    const dpsChartItems = capturedBuilds.slice(0, 4).map(({ snapshot, index }) => ({ snapshot: snapshot!, index, dps: snapshot!.rotationDurationSeconds > 0 ? snapshot!.rotationDamage / snapshot!.rotationDurationSeconds : null }));
    const maxChartDps = Math.max(0, ...dpsChartItems.map((entry) => entry.dps ?? 0));
    const dpsChartX = newHeaderLayout ? 1165 : showRightImagePanel ? 640 : agentComparison ? 1110 : 700;
    const dpsChartBarX = dpsChartX + 22;
    const dpsChartBarMaxWidth = newHeaderLayout ? 185 : agentComparison ? 236 : showRightImagePanel ? 270 : 176;
    const dpsChartBarHeight = agentComparison ? 12 : 9;
    const dpsChartRowStep = agentComparison ? 26 : 23;
    const rightPanelChartTop = 18 + (138 - (50 + Math.max(0, dpsChartItems.length - 1) * dpsChartRowStep)) / 2;
    const dpsChartFirstRowY = newHeaderLayout ? 68 : showRightImagePanel ? rightPanelChartTop + 34 : agentComparison ? 55 : 59;
    const dpsChartTitleY = newHeaderLayout ? 42 : showRightImagePanel ? rightPanelChartTop + 12 : 35;
    const dpsChartValueX = dpsChartBarX + dpsChartBarMaxWidth + 8;
    const dpsChartCenterX = (dpsChartX + dpsChartValueX + 60) / 2;
    const dpsChartRows = dpsChartItems.map(({ snapshot, index, dps }, chartIndex) => {
      const chartY = dpsChartFirstRowY + chartIndex * dpsChartRowStep;
      const barWidth = dps !== null && maxChartDps > 0 ? Math.max(3, dpsChartBarMaxWidth * dps / maxChartDps) : 0;
      const barColor = index === comparisonBaselineIndex ? "#39e56e" : ["#ff9f43", "#44c9d0", "#b38cff"][index % 3];
      const dpsText = dps === null ? "Add duration" : Math.round(dps).toLocaleString();
      return `<text x="${dpsChartX}" y="${chartY}" font-size="${agentComparison ? 10 : 9}" font-weight="800" fill="#000000">${String.fromCharCode(65 + index)}</text><rect x="${dpsChartBarX}" y="${chartY - dpsChartBarHeight + 2}" width="${dpsChartBarMaxWidth}" height="${dpsChartBarHeight}" rx="${dpsChartBarHeight / 2}" fill="#28342c" stroke="#49614f" stroke-width=".7"/><rect x="${dpsChartBarX}" y="${chartY - dpsChartBarHeight + 2}" width="${barWidth}" height="${dpsChartBarHeight}" rx="${dpsChartBarHeight / 2}" fill="${barColor}"/><text x="${dpsChartValueX}" y="${chartY}" font-size="${agentComparison ? 10 : 9}" font-weight="800" fill="#000000">${escapeSvg(dpsText)}</text>`;
    }).join("");
    const remainingDpsBuildCount = Math.max(0, capturedBuilds.length - dpsChartItems.length);
    const dpsChart = `${newHeaderLayout ? `<rect x="1147" y="14" width="311" height="140" rx="8" fill="#0b100c" stroke="#39e56e" stroke-width="1.5"/>` : ""}<text x="${dpsChartCenterX}" y="${dpsChartTitleY}" text-anchor="middle" font-size="${agentComparison ? 12 : 10}" font-weight="800" letter-spacing="1" fill="#000000">ROTATION DPS COMPARISON</text>${dpsChartRows}${remainingDpsBuildCount ? `<text x="${dpsChartX}" y="${dpsChartFirstRowY + dpsChartItems.length * dpsChartRowStep}" font-size="8" fill="#000000">+${remainingDpsBuildCount} more builds in rows</text>` : ""}`;
    const reportTitle = escapeSvg(comparisonPreviewTitle.trim() || "BUILD DAMAGE COMPARISON");
    const reportDescription = escapeSvg(comparisonPreviewDescription.trim() || `Baseline: ${baseline?.name ?? `Build ${String.fromCharCode(65 + comparisonBaselineIndex)}`} · Captured team, equipment, and damage results`);
    const baselineBoxX = newHeaderLayout ? 597 : 665;
    const baselineBoxW = newHeaderLayout ? 225 : 245;
    const baselineBoxY = newHeaderLayout ? 14 : 20;
    const baselineBoxH = newHeaderLayout ? 140 : 116;
    const baselineTextShift = newHeaderLayout ? 6 : 0;
    const baselineBoxCx = baselineBoxX + baselineBoxW / 2;
    const baselineHeader = (agentComparison || newHeaderLayout) && baseline
      ? `<rect x="${baselineBoxX}" y="${baselineBoxY}" width="${baselineBoxW}" height="${baselineBoxH}" rx="8" fill="#0b100c" stroke="#39e56e" stroke-width="1.5"/><text x="${baselineBoxCx}" y="${52 + baselineTextShift}" text-anchor="middle" font-size="15" font-weight="700" fill="#000000">Baseline build:</text><text x="${baselineBoxCx}" y="${82 + baselineTextShift}" text-anchor="middle" font-size="17" font-weight="800" fill="#000000">${escapeSvg(baseline.agent)}</text><text x="${baselineBoxCx}" y="${108 + baselineTextShift}" text-anchor="middle" font-size="15" fill="#000000">${escapeSvg(baseline.name)}</text>`
      : "";
    const testedBuildIndex = Math.max(0, capturedBuilds.findIndex(({ snapshot }) => snapshot === testedBuild));
    const headerAgentX = showRightImagePanel ? 1120 : nonPanelHeaderX;
    const headerAgentAnchor = showRightImagePanel ? "middle" : "start";
    const statsBoxX = 832;
    const statsBoxW = 306;
    const statsRows = Math.ceil(displayStats.length / 2);
    const statsSpacing = statsRows > 1 ? Math.min(18, 78 / (statsRows - 1)) : 18;
    const statsFont = displayStats.length > 8 ? 10 : 11;
    const newHeaderStats = `<rect x="${statsBoxX}" y="14" width="${statsBoxW}" height="140" rx="8" fill="#0b100c" stroke="#39e56e" stroke-width="1.5"/><text x="${statsBoxX + statsBoxW / 2}" y="44" text-anchor="middle" font-size="15" font-weight="700" fill="#000000">Stats</text>${displayStats.map(([label, key, unit], statIndex) => { const column = statIndex < statsRows ? 0 : 1; const row = column === 0 ? statIndex : statIndex - statsRows; return `<text x="${statsBoxX + 18 + column * (statsBoxW / 2 - 4)}" y="${70 + row * statsSpacing}" font-size="${statsFont}" font-weight="800" fill="#000000">${label}: ${escapeSvg(statValues[key] ?? "—")}${unit}</text>`; }).join("")}`;
    const headerAgentPanels = newHeaderLayout ? newHeaderStats : agentComparison ? "" : `${otherAgentPanel}${topAgentDivider}<text x="${headerAgentX}" y="29" text-anchor="${headerAgentAnchor}" font-size="10" font-weight="800" fill="#000000">${showRightImagePanel ? `BUILD ${String.fromCharCode(65 + testedBuildIndex)} · TESTED AGENT` : "Tested Agent:"}</text><text x="${headerAgentX}" y="50" text-anchor="${headerAgentAnchor}" font-size="15" font-weight="900" fill="#000000">${escapeSvg(testedAgentName)}</text>${testedAgentImage}${testedAgentStats}${testedBangbooMarkup}`;
    const headerPanelDividers = showRightImagePanel ? `<line x1="610" y1="18" x2="610" y2="156" stroke="${keepColor(escapeSvg(comparisonPanelBorder))}" stroke-width="1.5"/><line x1="1035" y1="18" x2="1035" y2="156" stroke="${keepColor(escapeSvg(comparisonPanelBorder))}" stroke-width="1.5"/><line x1="1205" y1="18" x2="1205" y2="156" stroke="${keepColor(escapeSvg(comparisonPanelBorder))}" stroke-width="1.5"/>` : "";
    const comparisonLayer = (key: ComparisonLayerKey, centerX: number, centerY: number, contents: string) => {
      if (!comparisonManualMode) return contents;
      const layer = comparisonLayerLayout[key];
      return `<g transform="translate(${layer.x} ${layer.y}) translate(${centerX} ${centerY}) scale(${layer.scale}) translate(${-centerX} ${-centerY})">${contents}</g>`;
    };
    const headerLayer = comparisonLayer("header", 750, 95, `<text x="42" y="56" font-size="14" font-weight="800" letter-spacing="3" fill="#000000">ZZZ DAMAGE LAB · BUILD ANALYSIS</text><text x="42" y="108" font-size="38" font-weight="900" fill="#000000">${reportTitle}</text><text x="42" y="143" font-size="14" fill="#000000">${reportDescription}</text>${baselineHeader}${dpsChart}${headerAgentPanels}${headerPanelDividers}<line x1="42" y1="164" x2="1458" y2="164" stroke="#000000"/>`);
    const buildLayer = comparisonLayer("builds", 750, headerHeight + (capturedBuilds.length * rowHeight) / 2, rows);
    const sideArtLayer = comparisonLayer("sideArt", 1635, height / 2, `${rightImagePanel}${rightPanelCreditMarkup}`);
    const footerLayer = comparisonLayer("footer", 750, height - 16, `<text x="42" y="${height - 16}" font-size="10" fill="#000000">Generated from the current Build Comparison report</text><text x="1458" y="${height - 14}" text-anchor="end" font-size="16" font-weight="800" fill="#000000">${escapeSvg(websiteName)}</text>`);
    const outputWidth = 1920;
    const outputHeight = Math.round(height * outputWidth / width);
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${outputWidth}" height="${outputHeight}" viewBox="0 0 ${width} ${height}"><defs><linearGradient id="bg" x2="0" y2="1"><stop stop-color="#171d19"/><stop offset="1" stop-color="#0e120f"/></linearGradient></defs><style>@import url('https://fonts.googleapis.com/css2?family=Quicksand:wght@600&amp;display=swap');text{font-family:'Quicksand',sans-serif;font-weight:600;paint-order:stroke fill;stroke:#39e56e;stroke-width:2.5px;stroke-linejoin:round;}</style><rect width="100%" height="100%" fill="url(#bg)"/>${sideArtLayer}${headerLayer}${buildLayer}${footerLayer}</svg>`;
    const imageColors = comparisonImageAppearance.gradientColors.length > 1 ? comparisonImageAppearance.gradientColors : [comparisonImageAppearance.background, comparisonImageAppearance.background];
    const imageStops = (comparisonImageAppearance.gradient ? imageColors : [comparisonImageAppearance.background, comparisonImageAppearance.background]).map((color, index, colors) => `<stop offset="${colors.length > 1 ? (index / (colors.length - 1)) * 100 : 0}%" stop-color="${keepColor(color)}"/>`).join("");
    const radians = comparisonImageAppearance.gradientAngle * Math.PI / 180;
    const gradientDx = Math.cos(radians) * 50, gradientDy = Math.sin(radians) * 50;
    const backgroundDefinition = comparisonImageAppearance.gradientStyle === "circle"
      ? `<radialGradient id="bg" cx="${comparisonImageAppearance.gradientX}%" cy="${comparisonImageAppearance.gradientY}%" r="${comparisonImageAppearance.gradientRadius}%">${imageStops}</radialGradient>`
      : `<linearGradient id="bg" x1="${50 - gradientDx}%" y1="${50 - gradientDy}%" x2="${50 + gradientDx}%" y2="${50 + gradientDy}%">${imageStops}</linearGradient>`;
    const embeddedFont = await loadQuicksandSvgFont();
    const imageFontName = embeddedFont ? "ZZZComparisonQuicksand" : "Quicksand";
    const outlineColor = comparisonImageAppearance.textOutline ? comparisonImageAppearance.textOutlineColor : "none";
    const outlineWidth = comparisonImageAppearance.textOutline ? comparisonImageAppearance.textOutlineWidth : 0;
    const lastImageColor = imageColors[imageColors.length - 1] ?? comparisonImageAppearance.background;
    const templateColorMap: Record<string, string> = { "#39e56e": comparisonImageAppearance.accent, "#000000": comparisonImageAppearance.text, "#171d19": comparisonImageAppearance.background, "#0e120f": lastImageColor, "#19231c": lastImageColor, "#25352a": imageColors[1] ?? comparisonImageAppearance.background };
    svg = svg
      .replace('<linearGradient id="bg" x2="0" y2="1"><stop stop-color="#171d19"/><stop offset="1" stop-color="#0e120f"/></linearGradient>', backgroundDefinition)
      .replace(/<style>[\s\S]*?<\/style>/, `<style>@import url('https://fonts.googleapis.com/css2?family=Quicksand:wght@600&amp;display=swap');${embeddedFont}text{font-family:'${imageFontName}',sans-serif;font-weight:600;paint-order:stroke fill;stroke:__IMAGE_OUTLINE_COLOR__;stroke-width:${outlineWidth}px;stroke-linejoin:round;}</style>`)
      .replace(/#(?:39e56e|000000|171d19|0e120f|19231c|25352a)\b/gi, (match) => templateColorMap[match.toLowerCase()] ?? match)
      .replace(/__KEEP_([0-9a-f]{6})__/gi, "#$1")
      .replaceAll("__IMAGE_OUTLINE_COLOR__", outlineColor)
      .replaceAll("__IMAGE_PANEL_BORDER__", comparisonPanelBorder);
    const svgUrl = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = outputWidth;
      canvas.height = outputHeight;
      const context = canvas.getContext("2d");
      if (!context) { URL.revokeObjectURL(svgUrl); setComparisonPreviewLoading(false); return; }
      context.drawImage(image, 0, 0, outputWidth, outputHeight);
      URL.revokeObjectURL(svgUrl);
      canvas.toBlob((blob) => {
        if (!blob) { setComparisonPreviewLoading(false); return; }
        setComparisonPreviewUrl(URL.createObjectURL(blob));
        setComparisonPreviewLoading(false);
        setComparisonPreviewDirty(false);
      }, "image/png");
    };
    image.onerror = () => { URL.revokeObjectURL(svgUrl); setComparisonPreviewLoading(false); };
    image.src = svgUrl;
  }

  function openComparisonPreview() {
    setShowComparisonPreview(true);
  }

  useEffect(() => {
    if (!comparisonBuilds.some(Boolean) || (activePage !== "Build Comparison" && !showComparisonPreview)) return;
    const timer = window.setTimeout(() => { void generateComparisonPreview(); }, 180);
    return () => window.clearTimeout(timer);
  }, [activePage, showComparisonPreview, comparisonBuilds, comparisonBaselineIndex, comparisonPreviewTitle, comparisonPreviewDescription, comparisonImageAppearance, appearance.fontDataUrl]);

  function downloadComparisonPreview() {
    if (!comparisonPreviewUrl) return;
    const link = document.createElement("a");
    link.href = comparisonPreviewUrl;
    link.download = "zzz-build-damage-comparison.png";
    link.click();
  }

  function loadCapturedTeam(snapshot: NonNullable<(typeof comparisonBuilds)[number]>) {
    const members = snapshot.team.filter(Boolean).slice(0, 3);
    const slots = [...members, ...Array(Math.max(0, 3 - members.length)).fill("")];
    const loadouts = slots.map((agentName) => snapshot.teamLoadouts?.find((item) => item.agent === agentName));
    const mindscapes = slots.map((agentName, index) => agentName ? snapshot.teamMindscapes?.[index] ?? savedCharacterBuilds.find((build) => build.id === loadouts[index]?.buildId)?.mindscape ?? "M0" : "M0");
    const buildIds = slots.map((agentName, index) => {
      if (!agentName) return "";
      const loadout = loadouts[index];
      const exact = savedCharacterBuilds.find((build) => build.id === loadout?.buildId && build.agent === agentName);
      if (exact) return exact.id;
      const groupsMatch = (build: SavedCharacterBuild) => {
        if (!loadout?.driveSetGroups?.length) return true;
        const groups = resolveDriveSetGroups(build.discSetAssignmentMode, build.manualDiscSelections, build.discSetMode, build.discSetChoices)
          .map((group) => `${group.name}:${group.pieces}`).sort().join("|");
        const captured = loadout.driveSetGroups.map((group) => `${group.name}:${group.pieces}`).sort().join("|");
        return groups === captured;
      };
      return savedCharacterBuilds.find((build) => build.agent === agentName && build.engine === loadout?.engine && build.mindscape === mindscapes[index] && groupsMatch(build))?.id ?? "";
    });
    setTeam(slots);
    setTeamMindscapes(mindscapes);
    setTeamEngineSelections(slots.map((agentName, index) => agentName ? loadouts[index]?.engine || "" : ""));
    setTeamEngineRefinements(slots.map((agentName, index) => agentName ? normalizeEngineRefinement(loadouts[index]?.refinement ?? savedCharacterBuilds.find((build) => build.id === buildIds[index])?.engineRefinement) : "W1"));
    setTeamBuildSelections(buildIds);
    setTeamBangboo(snapshot.bangboo ?? "");
    if (snapshot.bangbooCore) setBangbooCore(snapshot.bangbooCore);
    setTeamGroups(slots.map((agentName) => (allAgents.find((agent) => agent.name === agentName)?.group === "DPS" ? "DPS" : "Support")));
    setTeamSpecialties(slots.map((agentName) => allAgents.find((agent) => agent.name === agentName)?.specialty ?? "All"));
    setTeamAgentSearch(["", "", ""]);
    setMainTeamAgentSearch(["", "", ""]);
    setActivePage("Team Builder");
  }

  function captureComparisonBuild(slot: number) {
    const buildLabel = `Build ${String.fromCharCode(65 + slot)}`;
    const showcaseMembers = team.filter(Boolean).length ? team.filter(Boolean) : [currentAgent.name];
    const teamLoadouts: TeamShowcaseLoadout[] = showcaseMembers.map((member) => {
      const memberSlot = team.indexOf(member);
      const selectedBuildId = rotationBuildSelections[member] || (memberSlot >= 0 ? teamBuildSelections[memberSlot] : "");
      const build = savedCharacterBuilds.find((entry) => entry.id === selectedBuildId && entry.agent === member);
      if (member === currentAgent.name && !build) return { agent: member, engine: getTeamEngineChoice(memberSlot, member), refinement: engineRefinement, driveSetGroups: resolveDriveSetGroups(discSetAssignmentMode, manualDiscSelections, discSetMode, discSetChoices), buildId: savedCharacterBuilds.some((item) => item.id === currentSavedBuildId && item.agent === member) ? currentSavedBuildId : undefined };
      return build ? { agent: member, engine: getTeamEngineChoice(memberSlot, member), refinement: teamEngineRefinements[memberSlot] ?? build.engineRefinement, driveSetGroups: resolveDriveSetGroups(build.discSetAssignmentMode, build.manualDiscSelections, build.discSetMode, build.discSetChoices), buildId: build.id } : { agent: member, engine: getTeamEngineChoice(memberSlot, member), refinement: teamEngineRefinements[memberSlot], driveSetGroups: [] };
    });
    const currentRotationSteps = rotationStepsByAgent[currentAgent.name] ?? [];
    const otherRotationMembers = team.filter((member) => member && member !== currentAgent.name);
    const catGazeDamage = currentRotationSteps.filter((step) => step.ability === "Cat’s Gaze").reduce((sum, step) => sum + calculateRotationStepDamage(step), 0) + otherRotationMembers.reduce((sum, member) => sum + calculateTeammateRotationDamage(member, "only"), 0);
   const teammateDamageCache = new Map<string, number>();

for (const member of otherRotationMembers) {
  teammateDamageCache.set(
    member,
    calculateTeammateRotationDamage(member, "exclude", true)
  );
}

const teamRotationContributions = [
  {
    agent: currentAgent.name,
    damage: calculateRotationDamage(
      currentRotationSteps.filter(
        (step) => step.ability !== "Cat’s Gaze" && !step.isAftershock
      )
    ),
  },
  ...otherRotationMembers.map((member) => ({
    agent: member,
    damage: teammateDamageCache.get(member) ?? 0,
  })),
];
    for (const provider of teamAftershockProviders) {
      const providerDamage = currentRotationSteps.filter((step) => step.isAftershock && step.aftershockProvider === provider).reduce((sum, step) => sum + calculateRotationStepDamage(step), 0)
        + otherRotationMembers.reduce((sum, member) => sum + calculateTeammateRotationDamage(member, "all", false, provider), 0);
      const providerContribution = teamRotationContributions.find((entry) => entry.agent === provider);
      if (providerContribution) providerContribution.damage += providerDamage;
      else teamRotationContributions.push({ agent: provider, damage: providerDamage });
    }
    if (team.includes("Sunna")) {
      const sunnaContribution = teamRotationContributions.find((entry) => entry.agent === "Sunna");
      if (sunnaContribution) sunnaContribution.damage += catGazeDamage;
      else teamRotationContributions.push({ agent: "Sunna", damage: catGazeDamage });
    }
    setComparisonBuilds((current) => current.map((entry, index) => index === slot ? {
      name: comparisonBuildNames[slot]?.trim() || buildLabel,
      notes: comparisonBuildNotes[slot] ?? "",
      agent: currentAgent.name,
      mindscape,
      element: currentAgent.element,
      specialty: currentAgent.specialty,
      engine: engine === "Select W-Engine" ? "None" : engine,
      engineRefinement,
      team: team.filter(Boolean),
      teamMindscapes: team.flatMap((member, index) => member ? [teamMindscapes[index] ?? "M0"] : []),
      teamLoadouts,
      bangboo: teamBangboo.trim() || undefined,
      bangbooCore: teamBangboo.trim() ? bangbooCore : undefined,
      teamRotationContributions,
      rotationOrder: orderedRotationAgents,
      driveSets: [...new Set(discSelections.filter(Boolean))],
      driveSetGroups: resolveDriveSetGroups(discSetAssignmentMode, manualDiscSelections, discSetMode, discSetChoices),
      selectedSubstats: discSubstats.flat().filter((substat) => substat.stat).map((substat) => ({
        stat: substat.stat,
        value: `${formatStatValue((driveSubstatBaseValues[substat.stat] ?? 0) * (substat.rolls + 1))}${percentageDriveSubstats.has(substat.stat) ? "%" : ""}`,
      })),
      stats: {
        ...Object.fromEntries(statNames.map((stat) => [stat, getFinalStatTotal(stat)])),
        "HP%": String(getDiscSubstatBonus("HP").percent + getDiscMainStatBonus("HP").percent + (selectedWEngine?.subStat === "HP%" ? Number.parseFloat(selectedWEngine.subLv60) || 0 : 0) + (Number(buffs["HP%"] ?? 0) || 0) + (enabledTeamBuffTotals["HP%"] ?? 0)),
        "DMG Bonus": String(Number(damageBonusPercent.toFixed(2))),
        "Anomaly DMG Bonus": String(Number((Number(anomalyDamageBonus) || 0).toFixed(2))),
        "Sharp DMG Bonus": String(Number((Number(sharpDamageBonus) || 0).toFixed(2))),
      },
      damage: estimatedDamage,
      rotationName: savedRotations.find((item) => item.id === selectedRotationId && item.agent === currentAgent.name)?.name ?? "Current rotation",
      rotationDamage: calculateTeamRotationDamage(),
      rotationDurationSeconds: Math.max(0, Number(rotationMode === "team" && Number(teamRotationDuration) > 0 ? teamRotationDuration : rotationDurationByAgent[currentAgent.name]) || 0),
      damageBasis: resolvedDamageBasis,
      anomalyCanCrit,
      skillMultiplier: isAnomalyDamage ? anomalyMultiplier : skillMultiplier,
      damageTarget: attackType + " · Enemy Lv. " + enemyLevel + " · DEF " + enemyDefense + " · " + enemyResistance + "% resistance · " + (usesStunMultiplier ? (enemyState === "Stunned" ? "stunned ×" : "Ye Enlightened Mind ×") + stunDamageMultiplier + "%" : "normal") + " · " + critMode + " crit · Sharp DMG +" + sharpDamageBonus + "% · Maim " + maimMultiplier + "% × " + maimInstances,
    } : entry));
  }

  function deleteCustomAgent(agent: Agent) {
    setCustomAgents((items) => items.filter((item) => item.id !== agent.id));
    setSavedRotations((items) => items.filter((item) => item.agent !== agent.name));
    setSavedCharacterBuilds((items) => items.filter((item) => item.agent !== agent.name));
    setRotationStepsByAgent((items) => { const { [agent.name]: _steps, ...rest } = items; return rest; });
    setRotationDurationByAgent((items) => { const { [agent.name]: _duration, ...rest } = items; return rest; });
    setCustomRotationMovesByAgent((items) => { const { [agent.name]: _moves, ...rest } = items; return rest; });
    setCustomRotationMoveScalings((items) => { const { [agent.name]: _scalings, ...rest } = items; return rest; });
    setKitStartingStacksByAgent((items) => { const { [agent.name]: _stacks, ...rest } = items; return rest; });
    setKitStackResourceNamesByAgent((items) => { const { [agent.name]: _resourceName, ...rest } = items; return rest; });
    setKitStackResourceVisibleByAgent((items) => { const { [agent.name]: _visible, ...rest } = items; return rest; });
    setTeam((items) => items.map((name) => name === agent.name ? "" : name));
    setTeamEngineSelections((items) => items.map((name, index) => team[index] === agent.name ? "" : name));
    setTeamBuildSelections((items) => items.map((id, index) => team[index] === agent.name ? "" : id));
    setTeamMindscapes((items) => items.map((value, index) => team[index] === agent.name ? "M0" : value));
    setTeamSpecialties((items) => items.map((value, index) => team[index] === agent.name ? "All" : value));
    setTeamGroups((items) => items.map((value, index) => team[index] === agent.name ? "DPS" : value));
    setRotationAgentOrder((items) => items.filter((name) => name !== agent.name));
    setSelectedRotationId((id) => savedRotations.some((item) => item.id === id && item.agent === agent.name) ? "" : id);
    if (selectedAgent === agent.name) selectAgent(agents[0]?.name ?? "");
    if (editingCustomAgentId === agent.id) {
      setShowCustomAgent(false);
      setEditingCustomAgentId(null);
      setCustomAgent("");
    }
  }

  function deleteCustomWEngine(item: WEngine) {
    setCustomWEngines((items) => items.filter((engineItem) => engineItem.id !== item.id));
    setTeamEngineSelections((items) => items.map((name) => name === item.name ? "" : name));
    if (engine === item.name) setEngine("Select W-Engine");
    if (editingCustomWEngineId === item.id) {
      setEditingCustomWEngineId(null);
      setShowCustomWEngineForm(false);
      setCustomWEngineDraft({ name: "", rank: "A", specialty: "Attack", exclusiveAgent: "", mainStat: "ATK", mainLv60: "", subStat: "Crit Rate", subLv60: "", imageUrl: "", notes: "", buffs: [] });
    }
  }

  function selectAgent(name: string) {
    if (!name) {
      setSelectedAgent("");
      setCurrentSavedBuildId("");
      setCharacterBuildName("Character Build");
      setMainAgentSearch("");
      setMainAgentDropdownOpen(true);
      setManualStatDrafts({});
      setStats({});
      setMindscape("M0");
      setEngine("Select W-Engine");
      setEngineRefinement("W1");
      setEngineEffectEnabled(true);
      setDiscSetAssignmentMode("Preset");
      setManualDiscSelections(["", "", "", "", "", ""]);
      setDiscSetMode("4+2");
      setDiscSetChoices(["", "", ""]);
      setDiscMainStats(Array.from({ length: 6 }, (_, slot) => {
        const stat = ["HP", "ATK", "DEF"][slot] ?? "";
        return { stat, value: stat ? String(driveMainStatValues[stat]) : "" };
      }));
      setDiscSubstats(Array.from({ length: 6 }, () => Array.from({ length: 4 }, () => ({ stat: "", rolls: 0 }))));
      setActiveDiscSetGroup(0);
      setEngineSearch("");
      setBuffs({});
      return;
    }
    const agent = allAgents.find((item) => item.name === name);
    if (!agent) return;

    setSelectedAgent(name);
    setMainAgentSearch("");
    setMainAgentDropdownOpen(false);
    setCurrentSavedBuildId("");
    setCharacterBuildName(`${name} Build`);
    setDamageBasis(agent.specialty === "Armorer" ? "Sharp" : agent.specialty === "Rupture" ? "Sheer Force" : agent.specialty === "Anomaly" ? "Anomaly" : "ATK");
    setAnomalyMultiplier("");
    setMaimMultiplier("");
    setMaimInstances("0");
    setManualStatDrafts({});
    setMainAgentGroup(agent.group);
    setMainAgentSpecialty(agent.specialty);
    setSelectedClass("All");
    setMindscape("M0");
    const signatureEngine = allWEngines.find((item) => item.exclusiveAgent === agent.name);
    setEngine(signatureEngine?.name ?? "Select W-Engine");
    setEngineRefinement("W1");
    setEngineEffectEnabled(true);
    setEngineSearch("");
    setDiscSetAssignmentMode("Preset");
    setManualDiscSelections(["", "", "", "", "", ""]);
    setDiscSetMode("4+2");
    setDiscSetChoices(["", "", ""]);
    setDiscMainStats(Array.from({ length: 6 }, (_, slot) => {
      const stat = ["HP", "ATK", "DEF"][slot] ?? "";
      return { stat, value: stat ? String(driveMainStatValues[stat]) : "" };
    }));
    setDiscSubstats(Array.from({ length: 6 }, () => Array.from({ length: 4 }, () => ({ stat: "", rolls: 0 }))));
    setActiveDiscSetGroup(0);
    if (signatureEngine) {
      setEngineGroup(engineBelongsToGroup(signatureEngine, "DPS") ? "DPS" : "Support");
      setMainEngineSpecialty(signatureEngine.specialty as AgentClass);
    } else {
      setEngineGroup(agent.group);
      setMainEngineSpecialty("All");
    }
    const base = agent.baseStats;

    setStats({
      HP: base.hp ? String(base.hp) : "",
      ATK: base.atk ? String(base.atk) : "",
      DEF: base.def ? String(base.def) : "",
      Impact: base.impact ? String(base.impact) : "",
      "Crit Rate": base.critRate ? String(base.critRate) : "",
      "Crit DMG": base.critDamage ? String(base.critDamage) : "",
      "Anomaly Proficiency": base.anomalyProficiency
        ? String(base.anomalyProficiency)
        : "",
      "Anomaly Mastery": base.anomalyMastery
        ? String(base.anomalyMastery)
        : "",
      "Energy Regen": "1.2",
      ...(agent.specialty === "Armorer" && agent.specialtyStats?.lacerationDmg !== undefined
        ? { "Laceration DMG": String(agent.specialtyStats.lacerationDmg) }
        : {}),
      ...(agent.specialty === "Rupture" && agent.specialtyStats?.sheerForce !== undefined
        ? { "Sheer Force": String(agent.specialtyStats.sheerForce) }
        : {}),
    });
  }

  function makeCurrentCharacterBuild(id: string, name: string): SavedCharacterBuild {
    return {
      id,
      name,
      agent: currentAgent.name,
      engine: engine === "Select W-Engine" ? "None" : engine,
      engineRefinement,
      engineEffectEnabled,
      driveSets: [...new Set(discSelections.filter(Boolean))],
      stats: { ...stats },
      damage: estimatedDamage,
      mindscape,
      discSetAssignmentMode,
      manualDiscSelections: [...manualDiscSelections],
      discSetMode,
      discSetChoices: [...discSetChoices],
      discMainStats: discMainStats.map((item) => ({ ...item })),
      discSubstats: discSubstats.map((row) => row.map((item) => ({ ...item }))),
      manualStatDrafts: {},
      buffs: { ...buffs },
    };
  }

  function saveCurrentRotation() {
    if (!selectedAgent) return;
    const name = rotationName.trim() || `${currentAgent.name} Rotation`;
    const existing = savedRotations.find((item) => item.agent === currentAgent.name && item.name === name);
    const saved: SavedRotation = { id: existing?.id ?? `${Date.now()}`, name, agent: currentAgent.name, steps: (rotationStepsByAgent[currentAgent.name] ?? []).map((step) => ({ ...step })), buildId: savedCharacterBuilds.some((item) => item.id === currentSavedBuildId && item.agent === currentAgent.name) ? currentSavedBuildId : savedCharacterBuilds.some((item) => item.id === rotationBuildSelections[currentAgent.name] && item.agent === currentAgent.name) ? rotationBuildSelections[currentAgent.name] : undefined, mindscape, durationSeconds: rotationDurationByAgent[currentAgent.name] ?? "" };
    setSavedRotations((previous) => [...previous.filter((item) => item.id !== saved.id), saved]);
    setSelectedRotationId(saved.id);
  }

  const rotationDefaultedAgents = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!savedRotationsReady || !selectedAgent || rotationDefaultedAgents.current.has(currentAgent.name)) return;
    const agentRotations = savedRotations.filter((item) => item.agent === currentAgent.name);
    if (!agentRotations.length) return;
    rotationDefaultedAgents.current.add(currentAgent.name);
    if (agentRotations.some((item) => item.id === selectedRotationId)) return;
    // Preselect the first saved rotation; only load its steps when nothing is in the editor, so unsaved work is never replaced.
    if ((rotationStepsByAgent[currentAgent.name] ?? []).length === 0) loadSavedRotation(agentRotations[0].id);
    else setSelectedRotationId(agentRotations[0].id);
  }, [savedRotationsReady, savedRotations, currentAgent.name, selectedAgent]);

  function overwriteSelectedRotation() {
    const existing = savedRotations.find((item) => item.id === selectedRotationId && item.agent === currentAgent.name);
    if (!existing) return;
    const buildId = savedCharacterBuilds.some((item) => item.id === currentSavedBuildId && item.agent === currentAgent.name)
      ? currentSavedBuildId
      : savedCharacterBuilds.some((item) => item.id === rotationBuildSelections[currentAgent.name] && item.agent === currentAgent.name)
        ? rotationBuildSelections[currentAgent.name]
        : existing.buildId;
    const updated: SavedRotation = { ...existing, steps: (rotationStepsByAgent[currentAgent.name] ?? []).map((step) => ({ ...step })), buildId, mindscape, durationSeconds: rotationDurationByAgent[currentAgent.name] ?? "" };
    setSavedRotations((previous) => previous.map((item) => item.id === existing.id ? updated : item));
    setRotationName(existing.name);
  }

  function loadSavedRotation(id: string) {
    setSelectedRotationId(id);
    setRotationSavedSelections((previous) => ({
  ...previous,
  [savedRotations.find((item) => item.id === id)?.agent ?? ""]: id,
}));
    const saved = savedRotations.find((item) => item.id === id);
    if (!saved) return;
    if (saved.agent !== currentAgent.name) selectAgent(saved.agent);
    if (saved.buildId && savedCharacterBuilds.some((item) => item.id === saved.buildId)) {
      setRotationBuildSelections((previous) => ({ ...previous, [saved.agent]: saved.buildId! }));
      loadSavedCharacterBuild(saved.buildId);
    }
    else if (saved.mindscape) updateAgentMindscape(saved.mindscape);
    setRotationDurationByAgent((previous) => ({ ...previous, [saved.agent]: saved.durationSeconds ?? "" }));
    setRotationName(saved.name);
    setRotationStepsByAgent((previous) => ({ ...previous, [saved.agent]: saved.steps.map((step) => syncStepToLevel(saved.agent, { ...step })) }));
  }

  function assignSavedBuildToTeam(buildId: string) {
    const slot = team.findIndex((member) => member === currentAgent.name);
    if (slot >= 0) {
      setTeamBuildSelections((previous) => previous.map((id, index) => index === slot ? buildId : id));
      setTeamMindscapes((previous) => previous.map((level, index) => index === slot ? mindscape : level));
      setTeamEngineRefinements((previous) => previous.map((rank, index) => index === slot ? engineRefinement : rank));
    }
  }

  function saveCurrentCharacterBuild() {
    if (!selectedAgent) return;
    const name = characterBuildName.trim() || `${currentAgent.name} Build`;
    const existing = savedCharacterBuilds.find((item) => item.agent === currentAgent.name && item.name === name);
    const build = makeCurrentCharacterBuild(existing?.id ?? `${Date.now()}`, name);
    setSavedCharacterBuilds((previous) => [...previous.filter((item) => item.id !== build.id), build]);
    setCurrentSavedBuildId(build.id);
    assignSavedBuildToTeam(build.id);
  }

  function overwriteSelectedCharacterBuild() {
    const selected = savedCharacterBuilds.find((item) => item.id === currentSavedBuildId && item.agent === currentAgent.name);
    if (!selected) return;
    const name = characterBuildName.trim() || selected.name;
    const build = makeCurrentCharacterBuild(selected.id, name);
    setSavedCharacterBuilds((previous) => [...previous.filter((item) => item.id !== selected.id), build]);
    setCurrentSavedBuildId(build.id);
    assignSavedBuildToTeam(build.id);
  }

  function suggestedShowcaseBuildName(build: SavedCharacterBuild, buildNumber?: number) {
    const number = buildNumber ?? (savedCharacterBuilds.filter((item) => item.agent === build.agent).length + 1);
    return `Build #${number} | Mindscape: ${build.mindscape} · W-engine: ${build.engine} - ${build.engineRefinement ?? "W1"}`;
  }

  function beginShowcaseConflictResolution(choice: "update" | "separate") {
    const conflict = showcaseImportConflicts[showcaseImportConflictIndex];
    if (!conflict) return;
    setShowcaseImportChoice(choice);
    const priorNumber = Number(conflict.existing.name.match(/^Build #(\d+)/)?.[1]);
    const count = savedCharacterBuilds.filter((item) => item.agent === conflict.incoming.agent).length;
    const buildNumber = choice === "update" ? (priorNumber || count || 1) : count + 1;
    setShowcaseImportBuildName(suggestedShowcaseBuildName(conflict.incoming, buildNumber));
    setShowcaseImportReviewStage("name");
  }

  function saveShowcaseConflictResolution() {
    const conflict = showcaseImportConflicts[showcaseImportConflictIndex];
    if (!conflict || !showcaseImportChoice) return;
    const existingNumber = Number(conflict.existing.name.match(/^Build #(\d+)/)?.[1]);
    const agentBuildCount = savedCharacterBuilds.filter((item) => item.agent === conflict.incoming.agent).length;
    const defaultNumber = showcaseImportChoice === "update" ? (existingNumber || agentBuildCount || 1) : agentBuildCount + 1;
    const name = showcaseImportBuildName.trim() || suggestedShowcaseBuildName(conflict.incoming, defaultNumber);
    if (showcaseImportChoice === "update") {
      setSavedCharacterBuilds((previous) => previous.map((item) => item.id === conflict.existing.id
        ? { ...conflict.incoming, id: conflict.existing.id, name }
        : item));
    } else if (showcaseImportChoice === "batch-copy" || showcaseImportChoice === "single-copy") {
      const matchingSavedBuild = savedCharacterBuilds.some((item) => !isEnkaImportedBuild(item) && item.agent === conflict.incoming.agent && item.engine === conflict.incoming.engine && item.engineRefinement === conflict.incoming.engineRefinement && item.mindscape === conflict.incoming.mindscape && JSON.stringify([...item.driveSets].sort()) === JSON.stringify([...conflict.incoming.driveSets].sort()) && JSON.stringify(item.discMainStats) === JSON.stringify(conflict.incoming.discMainStats) && JSON.stringify(item.discSubstats) === JSON.stringify(conflict.incoming.discSubstats) && JSON.stringify(item.manualDiscSelections) === JSON.stringify(conflict.incoming.manualDiscSelections));
      if (showcaseImportChoice === "single-copy" || !matchingSavedBuild) setSavedCharacterBuilds((previous) => [...previous, { ...conflict.incoming, id: `saved-${Date.now()}-${Math.random()}`, name, sourceLabel: undefined }]);
    } else {
      setSavedCharacterBuilds((previous) => [...previous, { ...conflict.incoming, id: `${Date.now()}-${Math.random()}`, name }]);
    }
    const nextIndex = showcaseImportConflictIndex + 1;
    if (nextIndex >= showcaseImportConflicts.length) {
      const completedBatchSave = showcaseImportChoice === "batch-copy";
      const completedSingleSave = showcaseImportChoice === "single-copy";
      setShowcaseImportChoice(null);
      setShowcaseImportReviewStage(null);
      setShowcaseImportConflicts([]);
      if (completedBatchSave) {
        setShowcaseImportStatus("Selected builds saved to Character Builds.");
        setSelectedImportedBuildIds([]);
        setIsBatchSavingImportedBuilds(false);
      } else if (completedSingleSave) {
        setShowcaseImportStatus(`${conflict.incoming.agent} saved to Character Builds as “${name}”.`);
      } else {
        setShowcaseImportStatus("Duplicate review complete. Imported builds are ready to load or add to a team slot.");
      }
    } else {
      setShowcaseImportConflictIndex(nextIndex);
      if (showcaseImportChoice === "batch-copy") {
        const nextBuild = showcaseImportConflicts[nextIndex].incoming;
        const priorBatchCopies = showcaseImportConflicts.slice(0, nextIndex).filter((item) => item.incoming.agent === nextBuild.agent).length;
        const nextBuildNumber = savedCharacterBuilds.filter((item) => item.agent === nextBuild.agent).length + priorBatchCopies + 1;
        setShowcaseImportBuildName(suggestedShowcaseBuildName(nextBuild, nextBuildNumber));
        setShowcaseImportReviewStage("name");
      } else {
        setShowcaseImportChoice(null);
        setShowcaseImportReviewStage("duplicate");
      }
    }
  }

  async function importShowcaseBuilds() {
    const uid = showcaseImportInput.match(/\d{9,10}/)?.[0] ?? "";
    if (!uid) {
      setShowcaseImportStatus("Enter a 9 or 10 digit in-game UID, or a profile link containing one.");
      return;
    }
    setShowcaseImportLoading(true);
    setShowcaseImportStatus("");
    try {
      const response = await fetch(`/api/enka?uid=${encodeURIComponent(uid)}&source=${showcaseImportSource}`);
      const payload = await response.json() as Record<string, unknown>;
      if (!response.ok) throw new Error(typeof payload.error === "string" ? payload.error : "Could not load that public showcase.");

      type EnkaProperty = { PropertyId?: number; PropertyValue?: number; PropertyLevel?: number };
      type EnkaEquipment = { Id?: number; Level?: number; Rarity?: number; MainStatList?: EnkaProperty[]; MainPropertyList?: EnkaProperty[]; RandomPropertyList?: EnkaProperty[] };
      type EnkaAvatar = { Id?: number; TalentLevel?: number; IsHidden?: boolean; Weapon?: { Id?: number; UpgradeLevel?: number }; EquippedList?: Array<{ Slot?: number; Equipment?: EnkaEquipment }> };
      const playerInfo = payload.PlayerInfo as { ShowcaseDetail?: { AvatarList?: EnkaAvatar[] }; SocialDetail?: { ProfileDetail?: { Nickname?: string } } } | undefined;
      const showcaseAvatars: EnkaAvatar[] = Array.isArray(playerInfo?.ShowcaseDetail?.AvatarList) ? playerInfo?.ShowcaseDetail?.AvatarList ?? [] : [];
      // Agents beyond the in-game showcase come from the player's saved Enka builds (only present when the UID is linked to an Enka account).
      // The live showcase wins when an agent is in both, because saved builds are snapshots.
      type EnkaSavedBuild = { live?: boolean; avatar_id?: number | string; avatarId?: number | string; avatar_data?: EnkaAvatar; avatarData?: EnkaAvatar };
      const savedBuildsPayload = payload.savedBuilds;
      const savedBuildEntries = (Array.isArray(savedBuildsPayload) ? savedBuildsPayload : savedBuildsPayload && typeof savedBuildsPayload === "object" ? Object.values(savedBuildsPayload as Record<string, unknown>) : [])
        .flatMap((entry) => (Array.isArray(entry) ? entry : [entry]))
        .filter((entry): entry is EnkaSavedBuild => Boolean(entry) && typeof entry === "object");
      const showcaseAvatarIds = new Set(showcaseAvatars.map((avatar) => String(avatar.Id ?? "")));
      const bestSavedByAvatar = new Map<string, { avatar: EnkaAvatar; live: boolean }>();
      for (const entry of savedBuildEntries) {
        const data = entry.avatar_data ?? entry.avatarData;
        if (!data || typeof data !== "object") continue;
        const avatarId = String(data.Id ?? entry.avatar_id ?? entry.avatarId ?? "");
        if (!avatarId || showcaseAvatarIds.has(avatarId)) continue;
        const known = bestSavedByAvatar.get(avatarId);
        if (!known || (Boolean(entry.live) && !known.live)) bestSavedByAvatar.set(avatarId, { avatar: { ...data, Id: Number(avatarId) }, live: Boolean(entry.live) });
      }
      const savedAvatars = [...bestSavedByAvatar.values()].map((item) => item.avatar);
      const savedBuildsStatus = typeof payload.savedBuildsStatus === "string" ? payload.savedBuildsStatus : "";
      const savedBuildsReasons: Record<string, string> = { "no-owner": "this UID isn't linked to a public Enka account, so only showcase agents were available", empty: "your Enka account has no saved builds", timeout: "Enka's saved-builds request timed out", "network-error": "Enka's saved-builds request failed" };
      const savedBuildsNote = savedBuildsStatus && savedBuildsStatus !== "ok" ? ` Saved builds unavailable: ${savedBuildsReasons[savedBuildsStatus] ?? `Enka returned ${savedBuildsStatus.replace("http-", "error ")}`}.` : "";
      const avatarList: EnkaAvatar[] = [...showcaseAvatars, ...savedAvatars];
      if (!avatarList.length) throw new Error("No public agent showcase was found. Enable Agent Display in game and try again.");
      const owner = payload.owner as { username?: string } | undefined;
      const profileName = owner?.username?.trim() || playerInfo?.SocialDetail?.ProfileDetail?.Nickname?.trim() || `UID ${uid}`;
      const importedBuildLabel = `${profileName} | Enka: ${uid} · Showcase`;

      const agentByGameId = new Map<string, string>();
      for (const entry of Object.values(agentMoveCatalog)) {
        const gameId = entry.source.match(/\/agents\/(\d+)\//)?.[1];
        if (gameId) agentByGameId.set(gameId, entry.name);
      }
      const propertyNames: Record<number, string> = {
        11101: "HP", 11102: "HP%", 11103: "HP",
        12101: "ATK", 12102: "ATK%", 12103: "ATK",
        12201: "Impact", 12202: "Impact%",
        13101: "DEF", 13102: "DEF%", 13103: "DEF",
        20101: "Crit Rate", 20103: "Crit Rate", 21101: "Crit DMG", 21103: "Crit DMG",
        23101: "PEN Ratio", 23103: "PEN Ratio", 23201: "PEN", 23203: "PEN",
        30501: "Energy Regen", 30502: "Energy Regen",
        31201: "Anomaly Proficiency", 31203: "Anomaly Proficiency", 31401: "Anomaly Mastery", 31402: "Anomaly Mastery",
        31501: "Elemental DMG%", 31503: "Elemental DMG%", 31601: "Elemental DMG%", 31603: "Elemental DMG%",
        31701: "Elemental DMG%", 31703: "Elemental DMG%", 31801: "Elemental DMG%", 31803: "Elemental DMG%",
        31901: "Elemental DMG%", 31903: "Elemental DMG%", 32301: "Elemental DMG%", 32303: "Elemental DMG%",
      };
      const percentPropertyIds = new Set([11102, 12102, 12202, 13102, 20101, 20103, 21101, 21103, 23101, 23103, 30502, 31402, 31501, 31503, 31601, 31603, 31701, 31703, 31801, 31803, 31901, 31903, 32301, 32303]);
      const importedMainValue = (property: EnkaProperty, equipment: EnkaEquipment) => {
        const raw = Number(property.PropertyValue) || 0;
        const level = Math.max(0, Math.min(15, Number(equipment.Level) || 15));
        const rarity = Number(equipment.Rarity) || 4;
        // S-rank discs use a 20% main-stat increase per level (4x at level 15).
        // Lower-rarity discs use their own in-game level cap and growth.
        const perLevel = rarity >= 4 ? 2000 : rarity === 3 ? 2500 : 3000;
        const scaled = raw * (1 + level * perLevel / 10000);
        return percentPropertyIds.has(Number(property.PropertyId)) ? scaled / 100 : scaled;
      };
      const defaultMainStats = Array.from({ length: 6 }, (_, slot) => {
        const stat = ["HP", "ATK", "DEF"][slot] ?? "";
        return { stat, value: stat ? String(driveMainStatValues[stat]) : "" };
      });
      const importedBuilds: SavedCharacterBuild[] = [];
      let skipped = 0;
      for (const avatar of avatarList) {
        if (avatar.IsHidden) continue;
        const agentName = agentByGameId.get(String(avatar.Id ?? ""));
        const agent = allAgents.find((item) => item.name === agentName);
        if (!agent) { skipped += 1; continue; }

        const mainStats = defaultMainStats.map((item) => ({ ...item }));
        const substats = Array.from({ length: 6 }, () => Array.from({ length: 4 }, () => ({ stat: "", rolls: 0 })));
        const manualSets = Array.from({ length: 6 }, () => "");
        for (const equipped of avatar.EquippedList ?? []) {
          const equipment = equipped.Equipment;
          if (!equipment) continue;
          const sourceSlot = Number(equipped.Slot);
          const slot = sourceSlot >= 1 && sourceSlot <= 6 ? sourceSlot - 1 : sourceSlot;
          if (slot < 0 || slot > 5) continue;
          const setId = String(Math.floor((Number(equipment.Id) || 0) / 100) * 100);
          manualSets[slot] = discDrives.find((item) => item.id === setId)?.name ?? "";
          const main = equipment.MainStatList?.[0] ?? equipment.MainPropertyList?.[0];
          if (main) {
            const candidateStat = propertyNames[Number(main.PropertyId)] ?? "";
            const stat = driveMainStatOptions[slot]?.includes(candidateStat) ? candidateStat : "";
            const rawValue = stat ? importedMainValue(main, equipment) : 0;
            const value = stat === "Elemental DMG%" && rawValue > 100 ? rawValue / (rawValue <= 1000 ? 25 : 100) : rawValue;
            if (stat) mainStats[slot] = { stat, value: String(capImportedMainStat(stat, Number(value))) };
          }
          for (const [index, property] of (equipment.RandomPropertyList ?? []).slice(0, 4).entries()) {
            const stat = propertyNames[Number(property.PropertyId)] ?? "";
            if (!driveSubstatOptions.includes(stat) || stat === mainStats[slot].stat) continue;
            const totalRolls = Math.max(1, Number(property.PropertyLevel) || 1);
            substats[slot][index] = { stat, rolls: Math.min(5, totalRolls - 1) };
          }
        }

        const weaponId = String(avatar.Weapon?.Id ?? "");
        const weapon = wEngines.find((item) => item.id === weaponId);
        const rank = Math.min(5, Math.max(1, Number(avatar.Weapon?.UpgradeLevel) || 1));
        const mindscapeLevel = Math.min(6, Math.max(0, Number(avatar.TalentLevel) || 0));
        const stats: Record<string, string> = {
          HP: String(agent.baseStats.hp), ATK: String(agent.baseStats.atk), DEF: String(agent.baseStats.def), Impact: String(agent.baseStats.impact),
          "Crit Rate": String(agent.baseStats.critRate), "Crit DMG": String(agent.baseStats.critDamage),
          "Anomaly Proficiency": String(agent.baseStats.anomalyProficiency), "Anomaly Mastery": String(agent.baseStats.anomalyMastery), "Energy Regen": "1.2",
          ...(agent.specialty === "Armorer" && agent.specialtyStats?.lacerationDmg !== undefined ? { "Laceration DMG": String(agent.specialtyStats.lacerationDmg) } : {}),
        };
        const setNames = [...new Set(manualSets.filter(Boolean))];
        const id = `enka-${uid}-${agent.id}-${Date.now()}-${importedBuilds.length}`;
        const buildNumber = savedCharacterBuilds.filter((item) => item.agent === agent.name).length + 1;
        importedBuilds.push({
          id, name: `Build #${buildNumber} | Mindscape: M${mindscapeLevel} · W-engine: ${weapon?.name ?? "None"} - W${rank}`, sourceLabel: importedBuildLabel, agent: agent.name, engine: weapon?.name ?? "None", engineRefinement: `W${rank}`,
          engineEffectEnabled: true, driveSets: setNames, stats, damage: 0, mindscape: `M${mindscapeLevel}`,
          discSetAssignmentMode: "Manual", manualDiscSelections: manualSets, discSetMode: "4+2", discSetChoices: ["", "", ""],
          discMainStats: mainStats, discSubstats: substats, manualStatDrafts: {}, buffs: {},
        });
      }
      if (!importedBuilds.length) throw new Error("No supported, visible agents were found in that showcase.");

      const sameBuildData = (left: SavedCharacterBuild, right: SavedCharacterBuild) => JSON.stringify({ engine: left.engine, refinement: left.engineRefinement, mindscape: left.mindscape, sets: [...left.driveSets].sort(), main: left.discMainStats, sub: left.discSubstats, manualSets: left.manualDiscSelections }) === JSON.stringify({ engine: right.engine, refinement: right.engineRefinement, mindscape: right.mindscape, sets: [...right.driveSets].sort(), main: right.discMainStats, sub: right.discSubstats, manualSets: right.manualDiscSelections });
      const newBuilds: SavedCharacterBuild[] = [];
      const conflicts: Array<{ incoming: SavedCharacterBuild; existing: SavedCharacterBuild }> = [];
      let unchanged = 0;
      for (const incoming of importedBuilds) {
        const existing = [...savedCharacterBuilds].reverse().find((item) => item.agent === incoming.agent && (item.sourceLabel?.includes(`Enka: ${uid} · Showcase`) || item.name.includes(`Enka: ${uid} · Showcase`) || item.name === `Enka ${uid} · Showcase`));
        if (!existing) {
          const buildNumber = savedCharacterBuilds.filter((item) => item.agent === incoming.agent).length + 1;
          const mindscapeNumber = incoming.mindscape;
          newBuilds.push({ ...incoming, name: `Build #${buildNumber} | Mindscape: ${mindscapeNumber} · W-engine: ${incoming.engine} - ${incoming.engineRefinement ?? "W1"}` });
        } else if (sameBuildData(existing, incoming)) {
          unchanged += 1;
        } else {
          conflicts.push({ incoming, existing });
        }
      }
      if (newBuilds.length) setSavedCharacterBuilds((previous) => [...previous, ...newBuilds]);
      setShowcaseImportConflicts(conflicts);
      setShowcaseImportConflictIndex(0);
      setShowcaseImportChoice(null);
      setShowcaseImportReviewStage(conflicts.length ? "duplicate" : null);
      setShowcaseImportStatus(`${newBuilds.length} new build${newBuilds.length === 1 ? "" : "s"}${conflicts.length ? ` · ${conflicts.length} duplicate agent${conflicts.length === 1 ? "" : "s"} need review` : ""}${unchanged ? ` · ${unchanged} unchanged build${unchanged === 1 ? "" : "s"} skipped` : ""}${skipped ? ` · ${skipped} unsupported agent${skipped === 1 ? "" : "s"} skipped` : ""}${savedAvatars.length ? ` · ${savedAvatars.length} agent${savedAvatars.length === 1 ? "" : "s"} from saved Enka builds` : ""}.${savedBuildsNote}`);
    } catch (error) {
      setShowcaseImportStatus(error instanceof Error ? error.message : "Could not import that showcase.");
    } finally {
      setShowcaseImportLoading(false);
    }
  }

  function removeImportedBuilds(ids: string[]) {
    if (!ids.length) return;
    const removedIds = new Set(ids);
    setSavedCharacterBuilds((previous) => previous.filter((item) => !removedIds.has(item.id)));
    setTeamBuildSelections((previous) => previous.map((id) => removedIds.has(id) ? "" : id));
    setCurrentSavedBuildId((id) => removedIds.has(id) ? "" : id);
    setSelectedImportedBuildIds((previous) => previous.filter((id) => !removedIds.has(id)));
    setImportTeamSlotsByBuild((previous) => Object.fromEntries(Object.entries(previous).filter(([id]) => !removedIds.has(id))));
    setSavedRotations((previous) => previous.map((rotation) => rotation.buildId && removedIds.has(rotation.buildId) ? { ...rotation, buildId: undefined } : rotation));
    setIsRemovingImportedBuilds(false);
    setIsBatchSavingImportedBuilds(false);
  }

  function saveImportedBuildAsCharacterBuild(build: SavedCharacterBuild) {
    const buildNumber = savedCharacterBuilds.filter((candidate) => candidate.agent === build.agent).length + 1;
    setShowcaseImportConflicts([{ incoming: build, existing: build }]);
    setShowcaseImportConflictIndex(0);
    setShowcaseImportChoice("single-copy");
    setShowcaseImportBuildName(suggestedShowcaseBuildName(build, buildNumber));
    setShowcaseImportReviewStage("name");
  }

  function beginBatchSaveImportedBuilds() {
    const selectedBuilds = savedCharacterBuilds.filter((build) => selectedImportedBuildIds.includes(build.id) && isEnkaImportedBuild(build));
    if (!selectedBuilds.length) return;
    const queue = selectedBuilds.map((incoming) => ({ incoming, existing: incoming }));
    setShowcaseImportConflicts(queue);
    setShowcaseImportConflictIndex(0);
    setShowcaseImportChoice("batch-copy");
    setShowcaseImportBuildName(suggestedShowcaseBuildName(selectedBuilds[0], savedCharacterBuilds.filter((item) => item.agent === selectedBuilds[0].agent).length + 1));
    setShowcaseImportReviewStage("name");
  }

  function saveAllRemainingBatchBuilds() {
    if (showcaseImportChoice !== "batch-copy") return;
    const pending = showcaseImportConflicts.slice(showcaseImportConflictIndex);
    if (!pending.length) return;
    const additions: SavedCharacterBuild[] = [];
    pending.forEach(({ incoming }, queueIndex) => {
      const matches = (item: SavedCharacterBuild) => !isEnkaImportedBuild(item)
        && item.agent === incoming.agent
        && item.engine === incoming.engine
        && item.engineRefinement === incoming.engineRefinement
        && item.mindscape === incoming.mindscape
        && JSON.stringify([...item.driveSets].sort()) === JSON.stringify([...incoming.driveSets].sort())
        && JSON.stringify(item.discMainStats) === JSON.stringify(incoming.discMainStats)
        && JSON.stringify(item.discSubstats) === JSON.stringify(incoming.discSubstats)
        && JSON.stringify(item.manualDiscSelections) === JSON.stringify(incoming.manualDiscSelections);
      if (savedCharacterBuilds.some(matches) || additions.some(matches)) return;
      const alreadyNamedForAgent = savedCharacterBuilds.filter((item) => item.agent === incoming.agent).length + additions.filter((item) => item.agent === incoming.agent).length;
      const name = queueIndex === 0 && showcaseImportBuildName.trim()
        ? showcaseImportBuildName.trim()
        : suggestedShowcaseBuildName(incoming, alreadyNamedForAgent + 1);
      additions.push({ ...incoming, id: `saved-${Date.now()}-${queueIndex}-${Math.random()}`, name, sourceLabel: undefined });
    });
    if (additions.length) setSavedCharacterBuilds((previous) => [...previous, ...additions]);
    setShowcaseImportChoice(null);
    setShowcaseImportReviewStage(null);
    setShowcaseImportConflicts([]);
    setShowcaseImportStatus(`${additions.length} selected build${additions.length === 1 ? "" : "s"} saved to Character Builds.`);
    setSelectedImportedBuildIds([]);
    setIsBatchSavingImportedBuilds(false);
  }

  function loadSavedCharacterBuild(id: string) {
    const stored = savedCharacterBuilds.find((item) => item.id === id);
    if (!stored) { setCurrentSavedBuildId(""); return; }
    const saved = normalizeImportedBuildMainStats(stored);
    if (saved !== stored) setSavedCharacterBuilds((previous) => previous.map((item) => item.id === id ? saved : item));
    selectAgent(saved.agent);
    setCurrentSavedBuildId(id);
    const slot = team.findIndex((member) => member === saved.agent);
    const targetSlot = slot >= 0 ? slot : 0;
    setTeamBuildSelections((previous) => previous.map((selected, index) => index === targetSlot ? id : selected));
    setTeamMindscapes((previous) => previous.map((level, index) => index === targetSlot ? saved.mindscape : level));
    setTeamEngineRefinements((previous) => previous.map((rank, index) => index === targetSlot ? normalizeEngineRefinement(saved.engineRefinement) : rank));
    setCharacterBuildName(saved.name);
    setEngine(saved.engine === "None" ? "Select W-Engine" : saved.engine);
    setEngineRefinement(normalizeEngineRefinement(saved.engineRefinement));
    setEngineEffectEnabled(true);
    const savedEngine = allWEngines.find((item) => item.name === saved.engine);
    if (savedEngine) {
      setEngineGroup(engineBelongsToGroup(savedEngine, "DPS") ? "DPS" : "Support");
      setMainEngineSpecialty(savedEngine.specialty as AgentClass);
    }
    updateAgentMindscape(saved.mindscape);
    setDiscSetAssignmentMode(saved.discSetAssignmentMode);
    setManualDiscSelections([...saved.manualDiscSelections]);
    setDiscSetMode(saved.discSetMode);
    setDiscSetChoices([...saved.discSetChoices]);
    setDiscMainStats(saved.discMainStats.map((item) => ({ ...item })));
    setDiscSubstats(saved.discSubstats.map((row) => row.map((item) => ({ ...item }))));
    setStats({ ...saved.stats });
    setManualStatDrafts({});
    setBuffs({ ...saved.buffs });
  }

  function changeMainAgentGroup(group: "DPS" | "Support") {
    setMainAgentGroup(group);
    setMainAgentSpecialty("All");
    const currentMatches = allAgents.some((agent) => agent.name === selectedAgent && agent.group === group);
    const firstAgent = currentMatches ? undefined : allAgents.find((agent) => agent.group === group);
    if (firstAgent) {
      selectAgent(firstAgent.name);
      setMainAgentSpecialty("All");
    }
  }

  function changeMainAgentSpecialty(specialty: AgentClass | "All") {
    setMainAgentSpecialty(specialty);
    const firstAgent = allAgents.find((agent) =>
      agent.group === mainAgentGroup &&
      (specialty === "All" || agent.specialty === specialty)
    );
    const currentAgentMatches = allAgents.some((agent) => agent.name === selectedAgent &&
      agent.group === mainAgentGroup && (specialty === "All" || agent.specialty === specialty));
    if (firstAgent && !currentAgentMatches) {
      selectAgent(firstAgent.name);
      setMainAgentSpecialty(specialty);
    }
  }

  function changeMainEngineGroup(group: "DPS" | "Support") {
    setEngineGroup(group);
    setMainEngineSpecialty("All");
    const currentMatches = allWEngines.some((item) => item.name === engine && engineBelongsToGroup(item, group));
    if (!currentMatches) {
      const firstEngine = allWEngines.find((item) => engineBelongsToGroup(item, group));
      setEngine(firstEngine?.name ?? "Select W-Engine");
      setEngineRefinement("W1"); setEngineEffectEnabled(true);
    }
  }

  function changeMainEngineSpecialty(specialty: AgentClass | "All") {
    setMainEngineSpecialty(specialty);
    const firstEngine = allWEngines.find((item) =>
      engineBelongsToGroup(item, engineGroup) &&
      (specialty === "All" || item.specialty === specialty)
    );
    const currentEngineMatches = allWEngines.some((item) => item.name === engine &&
      engineBelongsToGroup(item, engineGroup) && (specialty === "All" || item.specialty === specialty));
    if (firstEngine && !currentEngineMatches) {
      setEngine(firstEngine.name);
      setEngineRefinement("W1"); setEngineEffectEnabled(true);
    }
  }

  function changeTeamGroup(group: "DPS" | "Support", slot: number) {
    setTeamGroups((previous) => previous.map((item, index) => index === slot ? group : item));
    setTeamSpecialties((previous) => previous.map((item, index) => index === slot ? "All" : item));
    const firstAgent = allAgents.find((agent) => agent.group === group);
    const currentMember = allAgents.find((agent) => agent.name === team[slot]);
    if (!currentMember || currentMember.group !== group) addToTeam(firstAgent?.name ?? "", slot);
  }

  function changeTeamSpecialty(specialty: AgentClass | "All", slot: number) {
    setTeamSpecialties((previous) => previous.map((item, index) => index === slot ? specialty : item));
    const group = teamGroups[slot];
    const firstAgent = allAgents.find((agent) =>
      agent.group === group && (specialty === "All" || agent.specialty === specialty)
    );
    const currentMember = allAgents.find((agent) => agent.name === team[slot]);
    if (!currentMember || currentMember.group !== group ||
      (specialty !== "All" && currentMember.specialty !== specialty)) {
      addToTeam(firstAgent?.name ?? "", slot);
    }
  }

  function addCustomAgent() {
    const name = customAgent.trim();
    const previous = customAgents.find((agent) => agent.id === editingCustomAgentId);

    if (
      !name ||
      allAgents.some(
        (agent) => agent.id !== editingCustomAgentId && agent.name.toLowerCase() === name.toLowerCase()
      )
    ) {
      return;
    }

    const specialty = customAgentSpecialty;
    const group: "DPS" | "Support" = ["Attack", "Anomaly", "Rupture", "Armorer"].includes(specialty) ? "DPS" : "Support";

    const baseAgent = previous ?? createCustomAgent(name, specialty, customAgentHasAftershock, customAgentPortrait, customAgentRank);
    const enteredBaseStats = Object.fromEntries(customAgentBaseStatFields.flatMap(([key]) => (customAgentBaseStats[key] ?? "").trim() === "" ? [] : [[key, Number(customAgentBaseStats[key]) || 0]]));
    const newAgent = {
      ...baseAgent,
      baseStats: { ...baseAgent.baseStats, ...enteredBaseStats }, // blank fields keep the default
      name,
      element: customAgentElement,
      faction: customAgentFaction === "__custom__" ? customAgentFactionName.trim() || "Unknown" : customAgentFaction,
      specialty,
      group,
      rank: customAgentRank,
      portrait: customAgentPortrait,
      hasAftershock: customAgentHasAftershock,
      hasEtherVeil: customAgentHasEtherVeil,
      etherVeilDescription: customAgentHasEtherVeil ? customAgentEtherVeilDescription.trim() : undefined,
      etherVeilBuffs: customAgentHasEtherVeil ? customAgentEtherVeilBuffs : undefined,
      isVoidHunter: customAgentIsVoidHunter,
      baseBuffs: customAgentBaseBuffs.filter((buff) => buff.stat && buff.value.trim() !== "" && Number.isFinite(Number(buff.value))),
      specialElementName: customAgentIsVoidHunter ? customAgentSpecialElementName.trim() : undefined,
      additionalAbility: customAgentHasAdditionalAbility ? {
        requirement: customAgentAbilityTriggers.map(customAbilityTriggerLabel).join(" OR "),
        triggers: customAgentAbilityTriggers,
        effectName: customAgentAbilityEffectName.trim() || "Custom effect",
        buffs: customAgentAbilityBuffs,
        selfOnly: customAgentAbilitySelfOnly,
      } : undefined,
    };

    setCustomAgents((items) => editingCustomAgentId ? items.map((agent) => agent.id === editingCustomAgentId ? newAgent : agent) : [...items, newAgent]);
    if (previous && previous.name !== name) {
      setRotationStepsByAgent((stepsByAgent) => { const { [previous.name]: oldSteps, ...remaining } = stepsByAgent; return oldSteps ? { ...remaining, [name]: oldSteps } : remaining; });
      setCustomRotationMovesByAgent((movesByAgent) => { const { [previous.name]: oldMoves, ...remaining } = movesByAgent; return oldMoves ? { ...remaining, [name]: oldMoves } : remaining; });
      setCustomRotationMoveScalings((scalingsByAgent) => { const { [previous.name]: oldScalings, ...remaining } = scalingsByAgent; return oldScalings ? { ...remaining, [name]: oldScalings } : remaining; });
      setRotationDurationByAgent((durations) => { const { [previous.name]: oldDuration, ...remaining } = durations; return oldDuration ? { ...remaining, [name]: oldDuration } : remaining; });
    }
    // Drop saved toggles so edited base buff values are not overridden by old ones.
    if (previous) setTeamBuffSettings((saved) => Object.fromEntries(Object.entries(saved).filter(([key]) => !key.startsWith(`${previous.name}::Base buff:`))));
    setSelectedAgent(name);
    setStats((previousStats) => ({
      ...previousStats,
      HP: newAgent.baseStats.hp ? String(newAgent.baseStats.hp) : "", ATK: newAgent.baseStats.atk ? String(newAgent.baseStats.atk) : "", DEF: newAgent.baseStats.def ? String(newAgent.baseStats.def) : "", Impact: newAgent.baseStats.impact ? String(newAgent.baseStats.impact) : "",
      "Crit Rate": newAgent.baseStats.critRate ? String(newAgent.baseStats.critRate) : "", "Crit DMG": newAgent.baseStats.critDamage ? String(newAgent.baseStats.critDamage) : "",
      "Anomaly Proficiency": newAgent.baseStats.anomalyProficiency ? String(newAgent.baseStats.anomalyProficiency) : "", "Anomaly Mastery": newAgent.baseStats.anomalyMastery ? String(newAgent.baseStats.anomalyMastery) : "",
    }));
    setCharacterBuildName(`${name} Build`);
    setMainAgentGroup(newAgent.group);
    setMainAgentSpecialty(newAgent.specialty);
    setSelectedClass("All");
    setEngine("Select W-Engine");
    setEngineRefinement("W1");
    setEngineEffectEnabled(true);
    setDiscSetAssignmentMode("Preset");
    setManualDiscSelections(["", "", "", "", "", ""]);
    setDiscSetMode("4+2");
    setDiscSetChoices(["", "", ""]);
    setDiscMainStats(Array.from({ length: 6 }, (_, slot) => {
      const stat = ["HP", "ATK", "DEF"][slot] ?? "";
      return { stat, value: stat ? String(driveMainStatValues[stat]) : "" };
    }));
    setDiscSubstats(Array.from({ length: 6 }, () => Array.from({ length: 4 }, () => ({ stat: "", rolls: 0 }))));
    setActiveDiscSetGroup(0);
    if (previous && previous.name !== name) setTeam((members) => members.map((member) => member === previous.name ? name : member));
    setTeamGroups((groups) => groups.map((value, index) => previous ? (team[index] === previous.name ? newAgent.group : value) : index === 0 ? newAgent.group : value));
    setTeamSpecialties((specialties) => specialties.map((value, index) => previous ? (team[index] === previous.name ? newAgent.specialty : value) : index === 0 ? "All" : value));
    setCustomAgent("");
    setCustomAgentRank("S");
    setCustomAgentSpecialty("Attack");
    setCustomAgentElement("Physical");
    setCustomAgentFaction("Unknown");
    setCustomAgentFactionName("");
    setCustomAgentHasAdditionalAbility(false);
    setCustomAgentAbilityTriggers([{ condition: "anyTeammate" }]);
    setCustomAgentAbilityEffectName("");
    setCustomAgentAbilityBuffs([newCustomAbilityBuff()]);
    setCustomAgentAbilitySelfOnly(true);
    setCustomAgentPortrait("");
    setCustomAgentHasAftershock(false);
    setCustomAgentHasEtherVeil(false);
    setCustomAgentEtherVeilDescription("");
    setCustomAgentEtherVeilBuffs([]);
    setCustomAgentIsVoidHunter(false);
    setCustomAgentSpecialElementName("");
    setCustomAgentBaseStats(blankCustomAgentBaseStats());
    setCustomAgentBaseBuffs([]);
    setShowCustomAgent(false);
    setEditingCustomAgentId(null);
  }

  function editCustomAgent(agent: Agent) {
    const ability = agent.additionalAbility;
    setEditingCustomAgentId(agent.id);
    setCustomAgent(agent.name);
    setCustomAgentRank(agent.rank ?? "S");
    setCustomAgentSpecialty(agent.specialty);
    setCustomAgentElement(agent.element);
    setCustomAgentFaction(agent.faction || "Unknown");
    setCustomAgentFactionName("");
    setCustomAgentSpecialElementName(agent.specialElementName ?? "");
    setCustomAgentPortrait(agent.portrait);
    setCustomAgentHasAftershock(Boolean(agent.hasAftershock));
    setCustomAgentHasEtherVeil(Boolean(agent.hasEtherVeil));
    setCustomAgentEtherVeilDescription(agent.etherVeilDescription ?? "");
    setCustomAgentEtherVeilBuffs(agent.etherVeilBuffs ?? []);
    setCustomAgentIsVoidHunter(Boolean(agent.isVoidHunter));
    setCustomAgentHasAdditionalAbility(Boolean(ability));
    setCustomAgentAbilityTriggers(ability?.triggers ?? [{ condition: ability?.condition ?? "anyTeammate", specialty: ability?.specialty ?? "Attack" }]);
    setCustomAgentAbilityEffectName(ability?.effectName ?? "");
    setCustomAgentAbilityBuffs(ability?.buffs ?? (ability?.stat ? [{ id: "legacy-additional-buff", name: "", stat: ability.stat, value: ability.value ?? "", ifThen: ability.ifThen }] : []));
    setCustomAgentAbilitySelfOnly(ability?.selfOnly ?? true);
    setCustomAgentBaseStats(Object.fromEntries(customAgentBaseStatFields.map(([key]) => { const value = (agent.baseStats as Record<string, number | undefined> | undefined)?.[key]; return [key, value ? String(value) : ""]; })));
    setCustomAgentBaseBuffs((agent as AgentWithBaseBuffs).baseBuffs ?? []);
    setShowCustomAgent(true);
  }

  const importedBuilds = savedCharacterBuilds.filter(isEnkaImportedBuild);
  const importedAccountOptions = [...new Set(importedBuilds.map(getImportedBuildAccountLabel))].sort((left, right) => left.localeCompare(right));
  const accountFilteredImportedBuilds = importAccountFilter === "ALL_ACCOUNTS" ? importedBuilds : importedBuilds.filter((build) => getImportedBuildAccountLabel(build) === importAccountFilter);
  const normalizedImportedBuildSearch = importedBuildSearch.trim().toLowerCase();
  const isFavorite = (type: FavoriteEntry["type"], id: string) => favoriteEntries.some((entry) => entry.type === type && entry.id === id);
  const importedBuildOrder = new Map(savedCharacterBuilds.map((build, index) => [build.id, index]));
  const importedBuildAgent = (build: SavedCharacterBuild) => allAgents.find((item) => item.name === build.agent);
  const isImportedBuildFavorite = (build: SavedCharacterBuild) => { const agent = importedBuildAgent(build); return agent ? isFavorite("agent", agent.id) : false; };
  const importedSpecialtyOptions: string[] = [...new Set(importedBuilds.flatMap((build) => { const specialty: string | undefined = importedBuildAgent(build)?.specialty; return specialty ? [specialty] : []; }))].sort((left, right) => left.localeCompare(right));
  const visibleImportedBuilds = accountFilteredImportedBuilds
    .filter((build) => !normalizedImportedBuildSearch || [build.agent, build.name, build.sourceLabel, build.mindscape, build.engine, ...build.driveSets, getImportedBuildAccountLabel(build)].some((value) => value?.toLowerCase().includes(normalizedImportedBuildSearch)))
    .filter((build) => !importedFavoritesOnly || isImportedBuildFavorite(build))
    .filter((build) => importedMindscapeFilter === "ANY" || importedBuildMindscapeNumber(build) === Number(importedMindscapeFilter))
    .filter((build) => importedSpecialtyFilter === "ANY" || importedBuildAgent(build)?.specialty === importedSpecialtyFilter)
    .sort((left, right) => {
      if (importedFavoritesFirst) { const diff = Number(isImportedBuildFavorite(right)) - Number(isImportedBuildFavorite(left)); if (diff) return diff; }
      const age = (importedBuildTimestamp(left) - importedBuildTimestamp(right)) || ((importedBuildOrder.get(left.id) ?? 0) - (importedBuildOrder.get(right.id) ?? 0));
      switch (importedBuildSort) {
        case "OLDEST": return age;
        case "AGENT_AZ": return left.agent.localeCompare(right.agent) || -age;
        case "AGENT_ZA": return right.agent.localeCompare(left.agent) || -age;
        case "MINDSCAPE_HIGH": return importedBuildMindscapeNumber(right) - importedBuildMindscapeNumber(left) || -age;
        case "MINDSCAPE_LOW": return importedBuildMindscapeNumber(left) - importedBuildMindscapeNumber(right) || -age;
        default: return -age;
      }
    });
  const importedFiltersActive = Boolean(normalizedImportedBuildSearch) || importedFavoritesOnly || importedMindscapeFilter !== "ANY" || importedSpecialtyFilter !== "ANY";
  const personalCharacterBuilds = savedCharacterBuilds.filter((build) => !isEnkaImportedBuild(build));
  function showActionToast(message: string) {
    setActionToast(message);
    if (actionToastTimer.current !== null) window.clearTimeout(actionToastTimer.current);
    actionToastTimer.current = window.setTimeout(() => {
      setActionToast("");
      actionToastTimer.current = null;
    }, 2600);
  }

  function toggleFavorite(type: FavoriteEntry["type"], id: string, label: string) {
    const wasFavorite = favoriteEntries.some((entry) => entry.type === type && entry.id === id);
    setFavoriteEntries((previous) => wasFavorite
      ? previous.filter((entry) => entry.type !== type || entry.id !== id)
      : [...previous, { type, id, label }]);
    showActionToast(`${label} ${wasFavorite ? "removed from" : "added to"} favorites`);
  }

  function batchDeleteCharacterBuilds(imported: boolean) {
    const builds = savedCharacterBuilds.filter((build) => isEnkaImportedBuild(build) === imported);
    if (!builds.length) return;
    const label = imported ? "imported builds" : "saved character builds";
    if (!window.confirm(`Delete all ${builds.length} ${label}? This cannot be undone.`)) return;
    const ids = new Set(builds.map((build) => build.id));
    setSavedCharacterBuilds((previous) => previous.filter((build) => !ids.has(build.id)));
    setTeamBuildSelections((previous) => previous.map((id) => ids.has(id) ? "" : id));
    setCurrentSavedBuildId((id) => ids.has(id) ? "" : id);
    if (imported) setSelectedImportedBuildIds([]);
  }

  const renderCombatBuffs = () => (() => {
                const formatBuff = (stat: string, value: number) => `${Number(value.toFixed(2))}${stat.endsWith("%") ? "%" : ""}`;
                const totalRows = Object.entries(enabledTeamBuffTotals).filter(([, value]) => Number.isFinite(value) && value !== 0).sort(([a], [b]) => a.localeCompare(b));
                const members = [...new Set([...team.filter(Boolean), currentAgent.name].filter((member) => member && member !== "Choose an Agent"))];
                const sources = members.map((member) => {
                  const memberMindscape = member === currentAgent.name ? Number(mindscape.replace("M", "")) || 0 : teamBuffMindscapeLevel(member);
                  const abilityMet = isAdditionalAbilityMet(member);
                  const rows = getTeamBuffPresets(member).filter((effect) => !effect.mindscape || memberMindscape >= effect.mindscape).flatMap((effect) => {
                    const effectKey = `${member}::${effect.label}`;
                    const isAdditional = isAdditionalAbilityPreset(effect);
                    const enabledByDefault = isAdditional ? abilityMet && effect.conditionMet !== false && (!effect.selfOnly || currentAgent.name === member) && (!effect.requiresEtherVeil || isEtherVeilPresetActive(effect)) : effect.requiresEtherVeil ? isEtherVeilPresetActive(effect) : true;
                    const setting = effect.dynamicValue ? getTeamBuffSetting(member, effect) : teamBuffSettings[effectKey] ?? { enabled: enabledByDefault, stat: effect.stat, value: effect.value };
                    const locked = (isAdditional && (!abilityMet || (effect.selfOnly && currentAgent.name !== member))) || effect.conditionMet === false || Boolean(effect.requiresEtherVeil && !isEtherVeilPresetActive(effect));
                    const value = Number(setting.value);
                    if (locked || !setting.enabled || !setting.stat || !Number.isFinite(value) || value === 0) return [];
                    return [{ key: effectKey, label: effect.label, stat: setting.stat, value, tag: effect.label.startsWith("Disc Drive:") ? "DISC" : isAdditional ? "ABILITY" : effect.mindscape ? `M${effect.mindscape}` : "PASSIVE" }];
                  });
                  return { member, rows };
                }).filter((source) => source.rows.length > 0);
                const enginePassiveRows = selectedEnginePassives.map((passive, index) => ({ key: `${passive.stat}-${index}`, label: (passive as { label?: string }).label ?? passive.stat, stat: passive.stat, value: Number(passive.value) || 0 })).filter((row) => row.value !== 0);
                const ownEngine = selectedWEngine && selectedWEngine.specialty === currentAgent.specialty ? selectedWEngine : undefined;
                const ownEngineRows = ownEngine && !wEngineTeamPassives[ownEngine.name] && ownEngine.name !== "Cloudcleave Radiance" ? [
                  ...parseEnginePassiveEffects(wEnginePassiveDescriptions[ownEngine.name] ?? "", engineRefinement).filter((effect) => !effect.conditional || engineEffectEnabled).map((effect, index) => ({ key: `own-engine-${effect.stat}-${index}`, label: effect.conditional ? "Conditional passive" : "Passive", stat: effect.stat, value: effect.value })),
                  ...(ownEngine.customBuffs ?? []).map((buff, index) => ({ key: `own-engine-custom-${index}`, label: "Custom buff", stat: buff.stat, value: Number(buff.value) || 0 })),
                ].filter((row) => Number.isFinite(row.value) && row.value !== 0) : [];
                const bangbooName = teamBangboo.trim();
                const bangbooInfo = bangbooData[bangbooName];
                return <div className="combat-buffs-grid">
                  <div className="combat-buffs-column">
                    {sources.map((source) => <div className="combat-buff-card" key={source.member}>
                      <h4>{(() => { const portrait = allAgents.find((agent) => agent.name === source.member)?.portrait; return portrait ? <img className="combat-buff-icon" src={portrait} alt="" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.style.display = "none"; }} /> : null; })()}{source.member.toUpperCase()}</h4>
                      {source.rows.map((row) => <div className="combat-buff-row" key={row.key}><b>{formatBuff(row.stat, row.value)}</b><span>{row.stat}<small>{row.label}</small></span><em>{row.tag}</em></div>)}
                    </div>)}
                    {!sources.length && !enginePassiveRows.length && !ownEngineRows.length && <p className="muted-note">Buff sources will be listed here once a character with an active buff is on the team.</p>}
                  </div>
                  <div className="combat-buffs-column">
                    <div className="combat-buff-card">
                      <h4>BUFF TOTALS</h4>
                      {totalRows.length ? totalRows.map(([stat, value]) => <div className="combat-buff-row" key={stat}><b>{formatBuff(stat, value)}</b><span>{stat}</span></div>) : <p className="muted-note">No active buffs yet.</p>}
                    </div>
                    {enginePassiveRows.length > 0 && <div className="combat-buff-card">
                      <h4>{selectedWEngine?.imageUrl && <img className="combat-buff-icon" src={selectedWEngine.imageUrl} alt="" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.style.display = "none"; }} />}W-ENGINE PASSIVES{selectedWEngine?.name ? ` · ${selectedWEngine.name.toUpperCase()}` : ""}</h4>
                      {enginePassiveRows.map((row) => <div className="combat-buff-row" key={row.key}><b>{formatBuff(row.stat, row.value)}</b><span>{row.stat}<small>{row.label}</small></span><em>W-ENGINE</em></div>)}
                    </div>}
                    {ownEngineRows.length > 0 && <div className="combat-buff-card">
                      <h4>{ownEngine?.imageUrl && <img className="combat-buff-icon" src={ownEngine.imageUrl} alt="" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.style.display = "none"; }} />}W-ENGINE · {ownEngine?.name.toUpperCase()}</h4>
                      {ownEngineRows.map((row) => <div className="combat-buff-row" key={row.key}><b>{formatBuff(row.stat, row.value)}</b><span>{row.stat}<small>{row.label}</small></span><em>W-ENGINE</em></div>)}
                    </div>}
                    {bangbooName && <div className="combat-buff-card">
                      <h4>{bangbooData[bangbooName] && <img className="combat-buff-icon" {...bangbooIconProps(bangbooName)} />}BANGBOO · {bangbooName.toUpperCase()}</h4>
                      {bangbooInfo?.hp !== undefined ? <>
                        <div className="combat-buff-row"><b>{bangbooInfo.hp.toLocaleString()}</b><span>HP</span></div>
                        <div className="combat-buff-row"><b>{bangbooInfo.atk?.toLocaleString()}</b><span>ATK</span></div>
                        <div className="combat-buff-row"><b>{bangbooInfo.def?.toLocaleString()}</b><span>DEF</span></div>
                        <div className="combat-buff-row"><b>{bangbooInfo.impact}</b><span>Impact</span></div>
                      </> : <p className="muted-note">Level 60 stats aren’t available for this Bangboo yet.</p>}
                      {(() => { const passive = bangbooPassives[bangbooName]; if (!passive) return <p className="muted-note">Passive values for this Bangboo aren’t in the database yet.</p>; const core = bangbooCoreInfo(bangbooName); const requirement = { ...passive.requirement, count: core?.reqs?.[bangbooCore - 1] ?? passive.requirement.count }; const met = bangbooRequirementMet(requirement, allAgents.filter((agent) => members.includes(agent.name))); const chainValue = core?.chain?.[bangbooCore - 1] ?? passive.chainAttackDmg; return <>
                        <div className="combat-buff-row"><b>{met === null ? "?" : met ? "ON" : "OFF"}</b><span>Core {bangbooCore} requirement<small>{bangbooRequirementLabel(requirement)}</small></span></div>
                        {core?.lines ? core.lines.map(([label, values]) => <div className="combat-buff-row" key={label}><b>{values[bangbooCore - 1]}</b><span>{label}</span></div>) : passive.effects.map((effect) => <div className="combat-buff-row" key={effect}><span>{effect}</span></div>)}
                        <p className="muted-note">{chainValue ? `Chain Attack DMG +${chainValue}% is applied to Chain Attack damage while the requirement is met. ` : ""}Other passive effects are shown for reference and aren’t applied to damage.{met === null ? " This requirement can’t be verified automatically." : ""}</p>
                      </>; })()}
                    </div>}
                  </div>
                </div>;
              })();

  const favoritesView = (
        <div className="favorites-page">
          <section className="welcome-row"><div><div className="section-kicker">SAVED SHORTCUTS</div><h2>Favorites</h2><p>Star agents, W-Engines, Drive Disc sets, and rotations to keep them here.</p></div><span className="tag">{favoriteEntries.length} FAVORITES</span></section>
          <section className="panel favorites-panel"><div className="favorites-section"><div className="panel-heading"><div><div className="section-kicker">AGENT DATABASE</div><h3>Agents</h3></div></div>{allAgents.filter((item) => isFavorite("agent", item.id)).map((item) => <article className="favorite-entry" key={item.id}>{item.portrait ? <img src={item.portrait} alt="" /> : <span className="favorite-entry-icon">✦</span>}<strong>{item.name}</strong><button type="button" className="outline-button" onClick={() => { selectAgent(item.name); setActivePage("Damage Calculator"); }}>OPEN AGENT</button><button type="button" className="favorite-toggle is-favorite" aria-label={`Unfavorite ${item.name}`} title="Remove from favorites" onClick={() => toggleFavorite("agent", item.id, item.name)}>★</button></article>)}</div>
            <div className="favorites-section"><div className="panel-heading"><div><div className="section-kicker">EQUIPMENT COLLECTION</div><h3>W-Engines</h3></div></div>{allWEngines.filter((item) => isFavorite("wengine", item.id)).map((item) => <article className="favorite-entry" key={item.id}>{item.imageUrl ? <img src={item.imageUrl} alt="" /> : <span className="favorite-entry-icon">⚔</span>}<strong>{item.name}</strong><button type="button" className="outline-button" onClick={() => setActivePage("W-Engines")}>OPEN W-ENGINES</button><button type="button" className="favorite-toggle is-favorite" aria-label={`Unfavorite ${item.name}`} title="Remove from favorites" onClick={() => toggleFavorite("wengine", item.id, item.name)}>★</button></article>)}</div>
            <div className="favorites-section"><div className="panel-heading"><div><div className="section-kicker">EQUIPMENT COLLECTION</div><h3>Drive Disc Sets</h3></div></div>{allDiscDrives.filter((item) => isFavorite("disc", item.id)).map((item) => <article className="favorite-entry" key={item.id}>{item.imageUrl ? <img src={item.imageUrl} alt="" /> : <span className="favorite-entry-icon">◉</span>}<strong>{item.name}</strong><button type="button" className="outline-button" onClick={() => setActivePage("Disc Drives")}>OPEN DRIVE DISCS</button><button type="button" className="favorite-toggle is-favorite" aria-label={`Unfavorite ${item.name}`} title="Remove from favorites" onClick={() => toggleFavorite("disc", item.id, item.name)}>★</button></article>)}</div>
            <div className="favorites-section"><div className="panel-heading"><div><div className="section-kicker">ROTATION BUILDER</div><h3>Rotations</h3></div></div>{savedRotations.filter((item) => isFavorite("rotation", item.id)).map((item) => <article className="favorite-entry" key={item.id}><span className="favorite-entry-icon">↻</span><strong>{item.agent} · {item.name}</strong><button type="button" className="outline-button" onClick={() => { loadSavedRotation(item.id); setActivePage("Rotations"); }}>OPEN ROTATION</button><button type="button" className="favorite-toggle is-favorite" aria-label={`Unfavorite ${item.name}`} title="Remove from favorites" onClick={() => toggleFavorite("rotation", item.id, item.name)}>★</button></article>)}</div>
            {!favoriteEntries.length && <div className="empty-database"><span>☆</span><h3>No favorites yet</h3><p>Use the star on an agent, W-Engine, Drive Disc set, or saved rotation to add it here.</p></div>}
          </section>
        </div>
  );

  return (
    <main className={`app-shell ${appearance.labelAccentGradient.enabled ? "label-accent-gradient" : ""} ${sidebarHidden ? "sidebar-is-hidden" : ""}`} onClickCapture={(event) => {
      const target = event.target instanceof Element ? event.target.closest("button, [role='button'], [role='tab']") : null;
      if (!target || target.getAttribute("aria-disabled") === "true") return;
      const label = (target.getAttribute("aria-label") || target.getAttribute("title") || target.textContent || "").replace(/\s+/g, " ").trim();
      if (/^(?:\+\s*)?(?:SAVE|ADD|DELETE|REMOVE|IMPORT|LOAD|UPDATE|OVERWRITE|CAPTURE|RESET|CLEAR|DOWNLOAD|UPLOAD|APPLY|EQUIP|BATCH SAVE|REGENERATE|FAVORITE|UNFAVORITE)\b/i.test(label)) showActionToast(`✓ ${label.slice(0, 64)}`);
    }} style={{
      "--user-accent": appearance.accent,
      "--user-panel": appearance.panel,
      "--user-panel-paint": appearance.panelGradient.enabled ? appearanceGradient(appearance.panelGradient.colors, appearance.panelGradient.style, appearance.panelGradient.angle, appearance.panelGradient.radius, appearance.panelGradient.x, appearance.panelGradient.y) : appearance.panel,
      "--user-control": appearance.control,
      "--user-border": appearance.border,
      "--user-muted-text": appearance.mutedText,
      "--user-sidebar-text": appearance.sidebarText,
      "--user-card": appearance.card,
      "--user-outline-button-text": appearance.outlineButtonText,
      "--user-danger-button": appearance.dangerButton,
      "--user-primary-button-text": appearance.primaryButtonText,
      "--user-slot-center": appearance.slotCenter,
      "--user-slot-edge": appearance.slotEdge,
      "--user-font-size-scale": appearance.fontScale,
      "--user-sidebar-font-size-scale": appearance.sidebarFontScale,
      "--user-font-size-delta": `${(appearance.fontScale - 1) * 12 + 1}px`,
      "--user-sidebar-font-size-delta": `${(appearance.sidebarFontScale - 1) * 12}px`,
      "--user-label-accent": appearance.labelAccent,
      "--user-label-gradient": appearanceGradient(appearance.labelAccentGradient.colors, appearance.labelAccentGradient.style, appearance.labelAccentGradient.angle, appearance.labelAccentGradient.radius, appearance.labelAccentGradient.x, appearance.labelAccentGradient.y),
      "--user-sidebar-active-background": appearance.sidebarActiveBackgroundGradient.enabled ? appearanceGradient(appearance.sidebarActiveBackgroundGradient.colors, appearance.sidebarActiveBackgroundGradient.style, appearance.sidebarActiveBackgroundGradient.angle, appearance.sidebarActiveBackgroundGradient.radius, appearance.sidebarActiveBackgroundGradient.x, appearance.sidebarActiveBackgroundGradient.y) : appearance.sidebarActiveBackground,
      "--user-sidebar-active-text": appearance.sidebarActiveTextGradient.enabled ? appearanceGradient(appearance.sidebarActiveTextGradient.colors, appearance.sidebarActiveTextGradient.style, appearance.sidebarActiveTextGradient.angle, appearance.sidebarActiveTextGradient.radius, appearance.sidebarActiveTextGradient.x, appearance.sidebarActiveTextGradient.y) : appearance.sidebarActiveText,
      "--user-sidebar-icon": (appearance.sidebarIcon ?? appearance.accent),
      "--user-sidebar-active-border": (appearance.sidebarActiveBorder ?? mixHex(appearance.sidebarActiveBackground, appearance.sidebarActiveText, 0.35)),
      "--user-sidebar": appearance.sidebarGradient ? appearanceGradient(appearance.sidebarGradientColors, appearance.sidebarGradientStyle, appearance.sidebarGradientAngle, appearance.sidebarGradientRadius, appearance.sidebarGradientX, appearance.sidebarGradientY) : appearance.sidebar,
      "--user-text": appearance.text,
      "--user-text-outline-shadow": appearance.textOutline ? (() => { const w = appearance.textOutlineWidth; const d = Number((w * 0.7).toFixed(2)); const c = appearance.textOutlineColor; return `${-w}px ${-w}px 0 ${c}, 0 ${-w}px 0 ${c}, ${w}px ${-w}px 0 ${c}, ${-w}px 0 0 ${c}, ${w}px 0 0 ${c}, ${-w}px ${w}px 0 ${c}, 0 ${w}px 0 ${c}, ${w}px ${w}px 0 ${c}, 0 0 ${w}px ${c}`; })() : "none",
      "--user-background": appearance.gradient ? appearanceGradient(appearance.gradientColors, appearance.gradientStyle, appearance.gradientAngle, appearance.gradientRadius, appearance.gradientX, appearance.gradientY) : appearance.background,
      "--user-font-family": appearance.fontDataUrl ? '"ZZZUserUploadedFont", Quicksand, sans-serif' : `"${appearance.fontFamily}", Quicksand, sans-serif`,
      "--user-text-outline-color": appearance.textOutlineColor,
      "--user-font-weight": appFontStyleOptions.find((option) => option.id === appearance.fontStyle)?.weight ?? 700,
      "--user-font-style": appFontStyleOptions.find((option) => option.id === appearance.fontStyle)?.italic ? "italic" : "normal",
      "--user-text-outline-width": appearance.textOutline ? `${appearance.textOutlineWidth}px` : "0px",
    } as CSSProperties}>
      {workspaceMenuOpen && <button type="button" className="workspace-menu-backdrop" aria-label="Close workspace menu" onClick={() => setWorkspaceMenuOpen(false)} />}
      {sidebarHidden && <button type="button" className="sidebar-show-button" aria-label="Show sidebar" title="Show sidebar" onClick={() => toggleSidebarHidden(false)}>☰</button>}
      <aside className={`sidebar ${workspaceMenuOpen ? "mobile-open" : ""} ${sidebarHidden ? "sidebar-collapsed" : ""}`} aria-label="Workspace navigation" style={{ background: appearance.sidebarGradient ? appearanceGradient(appearance.sidebarGradientColors, appearance.sidebarGradientStyle, appearance.sidebarGradientAngle, appearance.sidebarGradientRadius, appearance.sidebarGradientX, appearance.sidebarGradientY) : appearance.sidebar, color: appearance.text }}>
        <div className="brand">
          <button type="button" className="brand-mark" aria-label="Open Damage Calculator" title="Open Damage Calculator" onClick={() => { setActivePage("Damage Calculator"); setWorkspaceMenuOpen(false); }}><img src="/favicon.png" alt="" /></button>
          <div>
            <div className="brand-name">ZZZ DAMAGE</div>
            <div className="brand-subtitle">CALCS</div>
          </div>
        </div>

        <div className="side-label side-label-with-toggle" style={{ fontSize: `${10 * appearance.sidebarFontScale}px`, lineHeight: 1.2 }}><span>WORKSPACE</span><button type="button" className="sidebar-hide-button" aria-label="Hide sidebar" title="Hide sidebar" onClick={() => toggleSidebarHidden(true)}>«</button></div>

        <nav id="desktop-workspace-navigation" className="navigation desktop-navigation">
          {navigation.map((item) => (
            <button
              key={item.name}
              className={`nav-item ${navActive(item.name) ? `active ${appearance.sidebarActiveTextGradient.enabled ? "gradient-active-text" : ""}` : ""}`}
              style={{ fontSize: `${12 * appearance.sidebarFontScale}px`, lineHeight: 1.25, minHeight: `${44 * appearance.sidebarFontScale}px`, gap: 8, ...(navActive(item.name) ? { background: appearance.sidebarActiveBackgroundGradient.enabled ? appearanceGradient(appearance.sidebarActiveBackgroundGradient.colors, appearance.sidebarActiveBackgroundGradient.style, appearance.sidebarActiveBackgroundGradient.angle, appearance.sidebarActiveBackgroundGradient.radius, appearance.sidebarActiveBackgroundGradient.x, appearance.sidebarActiveBackgroundGradient.y) : appearance.sidebarActiveBackground, color: appearance.sidebarActiveTextGradient.enabled ? undefined : appearance.sidebarActiveText } : {}) }}
              onClick={() => { openNavItem(item.name); setWorkspaceMenuOpen(false); }}
            >
              <span className="nav-icon" style={{ display: "flex", flex: `0 0 ${20 * appearance.sidebarFontScale}px`, width: `${20 * appearance.sidebarFontScale}px`, height: `${20 * appearance.sidebarFontScale}px`, alignItems: "center", justifyContent: "center", lineHeight: 1, fontSize: `${18 * appearance.sidebarFontScale}px` }}>{item.icon}</span>
              <span className="nav-label" style={{ display: "block", lineHeight: 1.25, fontSize: `${12 * appearance.sidebarFontScale}px` }}>{item.name}</span>
            </button>
          ))}
        </nav>
        <nav id="workspace-navigation" className="mobile-navigation" aria-label="Mobile workspace pages">
          {mobileNavigationItems.map((item) => (
            <button
              type="button"
              key={item.name}
              className={`nav-item ${navActive(item.name) ? `active ${appearance.sidebarActiveTextGradient.enabled ? "gradient-active-text" : ""}` : ""}`}
              aria-current={navActive(item.name) ? "page" : undefined}
              onClick={() => { openNavItem(item.name); setWorkspaceMenuOpen(false); }}
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              <span className="nav-label">{item.name}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="status-dot" />
          <span>Calculator workspace</span>
          <span className="version">V1.1</span>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div>
            <div className="eyebrow">
              ZENLESS ZONE ZERO / THEORYCRAFTING
            </div>
            <h1>{activeGroup ? activeGroup.name : activePage}</h1>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="outline-button workspace-menu-toggle"
              aria-label={workspaceMenuOpen ? "Close workspace menu" : "Open workspace menu"}
              aria-expanded={workspaceMenuOpen}
              aria-controls="workspace-navigation"
              onClick={() => setWorkspaceMenuOpen((open) => !open)}
            >{workspaceMenuOpen ? "×" : "☰"}</button>
            <span className="online-label">
              <span className="status-dot" /> LOCAL WORKSPACE
            </span>
            <button type="button" className="outline-button" aria-haspopup="dialog" aria-expanded={tutorialOpen} onClick={openTutorial}>? Tutorial</button>
            {serverAnnouncements.admin
              ? <button type="button" className="outline-button" aria-expanded={announcementFormOpen} onClick={() => setAnnouncementFormOpen((open) => !open)}>+ Announcement</button>
              : serverAnnouncements.loaded && <button type="button" className="outline-button" aria-haspopup="dialog" aria-expanded={feedbackOpen} onClick={() => setFeedbackOpen(true)}>Feedback</button>}
            <button
              className="outline-button"
              onClick={() => setBuildName("New Build")}
            >
              + New Build
            </button>
          </div>
        </header>

        {tutorialOfferVisible && !tutorialOpen && <div className="tutorial-offer" role="region" aria-label="Optional tutorial">
          <div><strong>New here?</strong> <span>Take an optional two-minute tour of how the site works. You can always find it later under “? Tutorial” at the top.</span></div>
          <div className="tutorial-offer-actions"><button type="button" className="green-button" onClick={openTutorial}>START TOUR</button><button type="button" className="outline-button" onClick={markTutorialSeen}>NO THANKS</button></div>
        </div>}

        {(() => {
          const today = new Date().toISOString().slice(0, 10);
          const personalIds = new Set(personalAnnouncements.map((item) => item.id));
          const active: Announcement[] = [...personalAnnouncements, ...serverAnnouncements.items].filter((item) => (personalIds.has(item.id) || !dismissedAnnouncements.includes(item.id)) && (!item.expires || item.expires >= today));
          if (!active.length && !announcementFormOpen) return null;
          const tint = { info: "var(--user-accent, #34ff7a)", update: "#5ab0ff", warning: "#ffb340" } as const;
          const fieldStyle = { width: "100%" } as const;
          const addAnnouncement = () => {
            if (!announcementDraft.message.trim()) return;
            savePersonalAnnouncements([{ id: `personal-${Date.now()}`, title: announcementDraft.title.trim() || "Note", message: announcementDraft.message.trim(), date: today, type: announcementDraft.type, ...(announcementDraft.expires ? { expires: announcementDraft.expires } : {}) }, ...personalAnnouncements]);
            setAnnouncementDraft({ title: "", message: "", type: "info", expires: "" });
            setAnnouncementFormOpen(false);
          };
          return <div className="announcements" role="region" aria-label="Announcements" style={{ display: "grid", gap: 8, margin: "0 0 14px" }}>
            {announcementFormOpen && <div style={{ display: "grid", gap: 8, padding: "12px 14px", border: "1px solid var(--user-border, #2a3a2f)", borderRadius: 8, background: "var(--user-card, rgba(255,255,255,0.04))" }}>
              <strong>New personal announcement</strong>
              <small>Only shown in this browser. Stored locally, so it won’t appear for other visitors or devices.</small>
              <input style={fieldStyle} value={announcementDraft.title} onChange={(event) => setAnnouncementDraft({ ...announcementDraft, title: event.target.value })} placeholder="Title (optional)" />
              <textarea style={fieldStyle} rows={3} value={announcementDraft.message} onChange={(event) => setAnnouncementDraft({ ...announcementDraft, message: event.target.value })} placeholder="Message" />
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <label>TYPE <Select value={announcementDraft.type} onChange={(event) => setAnnouncementDraft({ ...announcementDraft, type: event.target.value as NonNullable<Announcement["type"]> })}><option value="info">Announcement</option><option value="update">Update</option><option value="warning">Notice</option></Select></label>
                <label>HIDE AFTER (optional) <input type="date" value={announcementDraft.expires} onChange={(event) => setAnnouncementDraft({ ...announcementDraft, expires: event.target.value })} /></label>
                <button type="button" className="green-button" disabled={!announcementDraft.message.trim()} onClick={addAnnouncement}>POST</button>
                <button type="button" className="outline-button" onClick={() => setAnnouncementFormOpen(false)}>CANCEL</button>
              </div>
            </div>}
            {active.map((item) => { const color = tint[item.type ?? "info"]; const personal = personalIds.has(item.id); return <div key={item.id} role="status" style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: "10px 14px", border: `1px solid ${color}`, borderLeft: `4px solid ${color}`, borderRadius: 8, background: "var(--user-card, rgba(255,255,255,0.04))" }}>
              <div
                role={personal ? undefined : "button"}
                tabIndex={personal ? undefined : 0}
                title={personal ? undefined : "Open the Announcements page"}
                onClick={personal ? undefined : () => { setActivePage("Announcements"); window.scrollTo({ top: 0 }); }}
                onKeyDown={personal ? undefined : (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setActivePage("Announcements"); window.scrollTo({ top: 0 }); } }}
                style={{ flex: 1, minWidth: 0, cursor: personal ? undefined : "pointer" }}
              >
                <div style={{ fontSize: 11, letterSpacing: 1, color, textTransform: "uppercase" }}>{item.type === "warning" ? "NOTICE" : item.type === "update" ? "UPDATE" : "ANNOUNCEMENT"} · {item.date}{personal ? " · PERSONAL" : ""}</div>
                <strong>{item.title}</strong>
                <p style={{ margin: "4px 0 0", overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>{item.message}</p>
              </div>
              <button type="button" className="outline-button" aria-label={`${personal ? "Delete" : "Dismiss"} announcement: ${item.title}`} title={personal ? "Delete" : "Dismiss"} onClick={() => personal ? savePersonalAnnouncements(personalAnnouncements.filter((entry) => entry.id !== item.id)) : dismissAnnouncement(item.id)}>×</button>
            </div>; })}
          </div>;
        })()}

        {activeGroup && (
          <div className="database-group-tabs database-subpage-tabs" role="tablist" aria-label={`${activeGroup.name} sections`}>
            {activeGroup.pages.map((page) => (
              <button key={page} type="button" role="tab" aria-selected={activePage === page} className={activePage === page ? "selected" : ""} onClick={() => setActivePage(page)}><span>{databasePageLabels[page].toUpperCase()}</span><span className="database-tab-icon" aria-hidden="true">{pageTabIcons[page]}</span></button>
            ))}
          </div>
        )}

        {activePage === "Damage Calculator" ? (
          <>
            <section className="welcome-row">
              <div>
                <h2>Damage Calculator</h2>
                <p>Configure your agent, equipment, team, and enemy.</p>
              </div>
              <input
                className="build-name"
                value={buildName}
                onChange={(event) => setBuildName(event.target.value)}
                aria-label="Build name"
              />
            </section>

            <div className="dashboard-grid">
              <div className="left-column">
                <section className="panel agent-panel">
                  <div className="panel-heading">
                    <div>
                      <div className="section-kicker">01 / CHARACTER</div>
                      <h3>Agent Configuration</h3>
                    </div>
                    <span className="tag">AGENT</span>
                  </div>

                  <div className="agent-layout">
                    <div className="portrait-placeholder">
                      {currentAgent.portrait ? (
                        <img
                          src={currentAgent.portrait}
                          alt={currentAgent.name}
                        />
                      ) : (
                        <>
                          <span className="portrait-symbol">{selectedAgent ? "✦" : "?"}</span>
                          <span>{selectedAgent ? "AGENT PORTRAIT" : "SELECT AN AGENT"}</span>
                          <small>{currentAgent.name}</small>
                        </>
                      )}
                    </div>

                    <div className="agent-controls">
                      <label>SELECT AGENT</label>
                      <div className="quick-group-tabs" role="group" aria-label="Filter agents by role">
                        {(["DPS", "Support"] as const).map((group) => (
                          <button type="button" key={group} className={mainAgentGroup === group ? "selected" : ""} onClick={() => changeMainAgentGroup(group)}>{group}</button>
                        ))}
                      </div>
                      <Select aria-label="Filter agents by specialty" value={mainAgentSpecialty} onChange={(event) => changeMainAgentSpecialty(event.target.value as AgentClass | "All")}>
                        <option value="All">All specialties</option>
                        {(mainAgentGroup === "DPS" ? dpsClasses : supportClasses).map((specialty) => <option key={specialty} value={specialty}>{specialty}</option>)}
                      </Select>
                      <Select
                        value={selectedAgent}
                       onChange={(event) => {
  const nextAgentName = event.target.value;

  if (
    !nextAgentName ||
    nextAgentName === "__reselect_current_agent__"
  ) {
    return;
  }

  selectAgent(nextAgentName);

  const buildId = rotationBuildSelections[nextAgentName];

  const savedBuild = savedCharacterBuilds.find(
    (item) =>
      item.id === buildId &&
      item.agent === nextAgentName
  );

  if (savedBuild) {
    loadSavedCharacterBuild(savedBuild.id);
  }
}}
                      >
                        {!selectedAgent && <option value="">Choose an Agent</option>}
                        {selectedAgent && <option value={selectedAgent} hidden>{currentAgent.name}</option>}
                        {selectedAgent && <option value="__reselect_current_agent__">Re-select {currentAgent.name}</option>}
                        {mainAgentOptions.map((agent) => (
                          <option key={agent.id} value={agent.name}>
                            {agent.name}
                          </option>
                        ))}
                      </Select>

                      <div className="agent-meta">
                        <div>
                          <label>ELEMENT</label>
                          <strong>{currentAgent.name === "Remielle" && remielleFluxElement() ? `${currentAgent.element} → ${remielleFluxElement()}` : currentAgent.element}</strong>
                        </div>
                        <div>
                          <label>SPECIALTY</label>
                          <strong>{currentAgent.specialty}</strong>
                        </div>
                      </div>

                      <label>MINDSCAPE CINEMA</label>
                      <Select
                        value={mindscape}
                        onChange={(event) => updateAgentMindscape(event.target.value)}
                      >
                        {currentAgent.mindscapes.map((m) => (
                          <option key={m}>{m}</option>
                        ))}
                      </Select>
                      <p className="muted-note">Skill level cap: {skillLevelCap(mindscape)} (M3 raises it to 14; M5 raises it to 16).</p>

                      <button
                        className="outline-button calculator-database-link"
                        onClick={() => setActivePage("Agent Database")}
                      >
                        OPEN AGENT DATABASE →
                      </button>
                    </div>
                  </div>
                </section>

                <section className="panel">
                  <div className="panel-heading">
                    <div>
                      <div className="section-kicker">02 / EQUIPMENT</div>
                      <h3>W-Engine & Disc Drives</h3>
                    </div>
                  </div>

                  <div className="form-grid">
                    <div>
                      <label>W-ENGINE · SIGNATURES AUTO-EQUIP ON AGENT CHANGE</label>
                      <div className="quick-group-tabs" role="group" aria-label="Filter W-Engines by role">
                        {(["DPS", "Support"] as const).map((group) => (
                          <button type="button" key={group} className={engineGroup === group ? "selected" : ""} onClick={() => changeMainEngineGroup(group)}>{group}</button>
                        ))}
                      </div>
                      <Select aria-label="Filter W-Engines by specialty" value={mainEngineSpecialty} onChange={(event) => changeMainEngineSpecialty(event.target.value as AgentClass | "All")}>
                        <option value="All">All specialties</option>
                        {(engineGroup === "DPS" ? dpsClasses : supportClasses).map((specialty) => <option key={specialty} value={specialty}>{specialty}</option>)}
                      </Select>
                      <Select
                        value={engine}
                        onChange={(event) => {
                          const nextEngine = event.target.value;
                          setEngineSearch("");
                          setEngine(nextEngine);
                          setEngineRefinement("W1"); setEngineEffectEnabled(true);
                          const match = allWEngines.find((item) => item.name === nextEngine);
                          if (match) {
                            setEngineGroup(engineBelongsToGroup(match, "DPS") ? "DPS" : "Support");
                            setMainEngineSpecialty(match.specialty as AgentClass);
                          }
                        }}
                      >
                        <option value="Select W-Engine">Select W-Engine</option>
                        {engineDropdownOptions.map((item) => (
                          <option key={item.id} value={item.name}>
                            {item.name} ({item.rank}){item.exclusiveAgent ? ` · Signature for ${item.exclusiveAgent}` : ""}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <label>W-ENGINE LEVEL · DATA AVAILABLE AT LEVEL 60</label>
                      <Select value="60" disabled>
                        <option value="60">60</option>
                      </Select>
                    </div>
                  </div>

                  {selectedWEngine && (
                    <div className="selected-engine-summary">
                      <strong>{selectedWEngine.name}</strong>
                      <span>{selectedWEngine.rank}-Rank · {selectedWEngine.specialty}</span>
                      <span>Lv. 60: {selectedWEngine.mainStat} {selectedWEngine.mainLv60} · {selectedWEngine.subStat} {selectedWEngine.subLv60}</span>
                      {selectedWEngine.customBuffs?.length ? <span>Custom buffs: {selectedWEngine.customBuffs.map((buff) => `${buff.stat} +${buff.value}`).join(" · ")}</span> : null}
                      {wEnginePassiveDescriptions[selectedWEngine.name] && <p className="engine-passive-description"><b>SIGNATURE PASSIVE</b> {wEnginePassiveDescriptions[selectedWEngine.name]}</p>}
                      {selectedWEngine.sourceUrl && <a href={selectedWEngine.sourceUrl} target="_blank" rel="noreferrer">View engine details on Gachabase ↗</a>}
                      <div className="engine-effect-controls">
                        <label>REFINEMENT<Select aria-label="W-Engine refinement" value={normalizeEngineRefinement(engineRefinement)} onChange={(event) => updateMainEngineRefinement(event.target.value)}>{[1, 2, 3, 4, 5].map((rank) => <option key={rank} value={`W${rank}`}>W{rank}</option>)}</Select></label>
                        {wEnginePassiveDescriptions[selectedWEngine.name] && hasConditionalEnginePassive(wEnginePassiveDescriptions[selectedWEngine.name]) && <button type="button" className={`engine-condition-button ${engineEffectEnabled ? "condition-active" : ""}`} aria-pressed={engineEffectEnabled} disabled={selectedWEngine.specialty !== currentAgent.specialty} onClick={() => setEngineEffectEnabled((active) => !active)}>{engineEffectEnabled ? "CONDITION ACTIVE ✓" : "CONDITION INACTIVE · CLICK TO ACTIVATE"}</button>}
                        {wEngineTeamPassives[selectedWEngine.name] && <div className="engine-auto-passive">{!hasConditionalEnginePassive(wEnginePassiveDescriptions[selectedWEngine.name] ?? "") && <strong>{`PASSIVE AUTO APPLIED · ${normalizeEngineRefinement(engineRefinement)}`}</strong>}<small>{wEngineTeamPassives[selectedWEngine.name].map((passive) => `${passive.stat} +${passive.refinementValues?.[refinementIndex(engineRefinement)] ?? passive.value}% at modeled max stacks`).join(" · ")}</small><small>Applied to the team estimate when the wearer matches the engine specialty.</small></div>}
                        {!wEngineTeamPassives[selectedWEngine.name] && <small className="engine-passive-model-note">Recognized passive bonuses are applied automatically at {normalizeEngineRefinement(engineRefinement)}. Conditional bonuses follow the active button.</small>}
                      </div>
                    </div>
                  )}

                  <div className="disc-slot-section">
<div className="disc-set-composition">
                      <label htmlFor="disc-assignment-mode">SET ASSIGNMENT</label>
                      <Select
                        id="disc-assignment-mode"
                        value={discSetAssignmentMode}
                        onChange={(event) => {
                          const mode = event.target.value as "Preset" | "Manual";
                          if (mode === "Manual") setManualDiscSelections(discSelections);
                          setDiscSetAssignmentMode(mode);
                          setActiveDiscSetGroup(0);
                        }}
                      >
                        <option value="Preset">Set Presets (Current System)</option>
                        <option value="Manual">Manual (Original)</option>
                      </Select>
                    </div>
                                        
                    <div className="disc-set-composition">
                      {discSetAssignmentMode === "Preset" ? (
                        <>
                      <label htmlFor="disc-set-mode">PRESET PIECE CONFIGURATION</label>
                      <Select id="disc-set-mode" value={discSetMode} onChange={(event) => { setDiscSetMode(event.target.value as "4+2" | "2+2+2"); setActiveDiscSetGroup(0); }}>
                        <option value="4+2">4-piece + 2-piece</option>
                        <option value="2+2+2">2-piece + 2-piece + 2-piece</option>
                      </Select>
                      <div className="disc-set-choice-grid">
                        {Array.from({ length: discSetGroupCount }, (_, group) => {
                          const pieceCount = discSetMode === "4+2" && group === 0 ? 4 : 2;
                          return (
                            <div key={group}>
                              <label htmlFor={`disc-set-choice-${group}`}>{pieceCount}-PIECE SET {group + 1}</label>
                              <Select
                                id={`disc-set-choice-${group}`}
                                value={discSetChoices[group]}
                                onChange={(event) => { setDiscSearch(""); setDiscSetChoices((previous) => previous.map((name, index) => index === group ? event.target.value : name)); }}
                              >
                                <option value="">Choose a Drive Disc set</option>
                                {discDropdownOptions.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}
                              </Select>
                            </div>
                          );
                        })}
                      </div>
                        </>
                      ) : (
                        <p className="muted-note">Choose a set independently for each of the six slots above.</p>
                      )}
                    </div>
                    <div className="disc-slot-heading">
  <strong>SET EFFECTS</strong>
</div>

{equippedDiscSets.length > 0 ? (
  <div className="active-disc-bonuses">
    {equippedDiscSets.map((item) => (
      <div className="active-disc-set" key={item.id}>
        <div className="active-disc-set-heading">
          <strong>{item.name}</strong>
          <span className="disc-piece-count">{item.count}/6 pieces</span>
        </div>

        {item.count >= 2 && (
          <div className="disc-bonus-line">
            <b>2-piece active</b>
            <span>{item.twoPieceBonus}</span>
          </div>
        )}

        {item.count >= 4 && (
          <div className="disc-bonus-line">
            <b>4-piece active</b>
            <span>{item.fourPieceBonus}</span>
          </div>
        )}

        {item.name === "White Water Ballad" ? (
          <small className="disc-set-calculation-note">
            White Water Ballad is included in damage estimates when its Ether Veil condition is active.
          </small>
        ) : item.name === "Fanged Metal" && item.count >= 4 ? (
          <small className="disc-set-calculation-note">
            Its 35% damage bonus is modeled when Assault is active. Set the checkmark in the Rotation Builder.
          </small>
        ) : (
          <small className="disc-set-calculation-note">
            Shown for reference; this set effect is not modeled in damage totals yet.
          </small>
        )}

        {item.count < 2 && (
          <span>Equip {2 - item.count} more to activate its 2-piece bonus.</span>
        )}
      </div>
    ))}
  </div>
) : (
  <p className="muted-note">
    Choose sets here or browse the Drive Disc catalog. White Water Ballad and active Fanged Metal effects are included in damage estimates; other set bonuses are shown for reference.
  </p>
)}
<hr className="disc-effects-divider" />
                    <div className="disc-slot-heading">
                      <strong>DRIVE DISC SLOTS</strong>
                      <span>{discSelections.filter(Boolean).length} / 6 equipped</span>
                    </div>
                    <div className="disc-slot-grid">
                      {discSelections.map((setName, index) => (
                        <div className="disc-slot" key={index}>
                          <label>SLOT {index + 1}</label>
                          {discSetAssignmentMode === "Manual" ? (
                            <Select
                              aria-label={`Set for Drive Disc slot ${index + 1}`}
                              value={manualDiscSelections[index]}
                              onChange={(event) => { setDiscSearch(""); setManualDiscSelections((previous) => previous.map((name, slot) => slot === index ? event.target.value : name)); }}
                            >
                              <option value="">No set</option>
                              {discDropdownOptions.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}
                            </Select>
                          ) : (
                            <small className="disc-slot-set-name">{setName || "NO SET ASSIGNED"}</small>
                          )}
                          <label className="disc-main-label" htmlFor={`disc-main-${index}`}>{index < 3 ? "FIXED MAIN STAT · S-RANK LV. 15" : "MAIN STAT · S-RANK LV. 15"}</label>
                          <div className="disc-main-row">
                            {index < 3 ? (
                              <strong className="fixed-disc-main-stat">{discMainStats[index].stat}</strong>
                            ) : (
                              <Select
                                id={`disc-main-${index}`}
                                aria-label={`Drive Disc slot ${index + 1} main stat`}
                                value={discMainStats[index].stat}
                                onChange={(event) => {
                                  const stat = event.target.value;
                                  setDiscMainStats((previous) => previous.map((item, slot) => slot !== index
                                    ? item
                                    : { stat, value: stat ? String(driveMainStatValues[stat] ?? 30) : "" }));
                                  const matchingSubstat = stat.endsWith(" DMG") ? "" : stat;
                                  if (matchingSubstat) {
                                    setDiscSubstats((previous) => previous.map((row, slot) => slot !== index
                                      ? row
                                      : row.map((item) => item.stat === matchingSubstat ? { ...item, stat: "" } : item)));
                                  }
                                }}
                              >
                                <option value="">Select main stat</option>
                                {driveMainStatOptions[index].map((stat) => <option key={stat} value={stat}>{stat}</option>)}
                              </Select>
                            )}
                            <input
                              type="number"
                              min="0"
                              step="0.1"
                              aria-label={`Drive Disc slot ${index + 1} main stat value`}
                              placeholder="0"
                              value={discMainStats[index].value}
                              disabled={!discMainStats[index].stat}
                              onChange={(event) => setDiscMainStats((previous) => previous.map((item, slot) => slot !== index
                                ? item
                                : { ...item, value: event.target.value }))}
                            />
                          </div>
                          <div className="disc-substat-list">
                            <small className="disc-roll-count">
                              SUBSTATS {discSubstats[index].filter((item) => item.stat).length}/4 · UPGRADE ROLLS {discSubstats[index].reduce((total, item) => total + item.rolls, 0)}/5 {discSubstats[index].reduce((total, item) => total + item.rolls, 0) < 4 ? "· ADD TO 4 MIN" : "· VALID"}
                            </small>
                            {discSubstats[index].map((substat, subIndex) => {
                              const baseValue = driveSubstatBaseValues[substat.stat] ?? 0;
                              const currentValue = substat.stat ? baseValue * (substat.rolls + 1) : 0;
                              const totalDiscRolls = discSubstats[index].reduce((total, item) => total + item.rolls, 0);
                              return (
                              <div className="disc-substat-row" key={subIndex}>
                                <Select
                                  aria-label={`Drive Disc slot ${index + 1}, substat ${subIndex + 1} type`}
                                  value={substat.stat}
                                  onChange={(event) => updateDiscSubstatType(index, subIndex, event.target.value)}
                                >
                                  {driveSubstatOptions.filter((option) =>
                                    !option || (option !== discMainStats[index].stat &&
                                      !discSubstats[index].some((other, otherIndex) => otherIndex !== subIndex && other.stat === option))
                                  ).map((option) => <option key={option || "empty"} value={option}>{option || `Substat ${subIndex + 1}`}</option>)}
                                </Select>
                                <input
                                  type="text"
                                  readOnly
                                  aria-label={`Drive Disc slot ${index + 1}, substat ${subIndex + 1} value`}
                                  title={substat.stat ? `Base ${baseValue} + ${substat.rolls} upgrade rolls × ${baseValue}` : "Choose a substat"}
                                  value={substat.stat ? `${formatStatValue(currentValue)}${percentageDriveSubstats.has(substat.stat) ? "%" : ""}` : ""}
                                />
                                <button type="button" className="disc-roll-button" aria-label={`Decrease one roll for slot ${index + 1} substat ${subIndex + 1}`} title="Decrease value" disabled={!substat.stat || substat.rolls === 0} onClick={() => adjustDiscSubstatRoll(index, subIndex, -1)}>−</button>
                                <button type="button" className="disc-roll-button" aria-label={`Increase one roll for slot ${index + 1} substat ${subIndex + 1}`} title="Increase value" disabled={!substat.stat || totalDiscRolls >= 5} onClick={() => adjustDiscSubstatRoll(index, subIndex, 1)}>+</button>
                                <small className="disc-roll-detail">Base {baseValue}{percentageDriveSubstats.has(substat.stat) ? "%" : ""} · {substat.rolls} added roll{substat.rolls === 1 ? "" : "s"}</small>
                              </div>
                            );})}
                          </div>
                        </div>
                      ))}
                    </div>
                    
                  </div>

                  <div className="saved-character-build-controls">
                    <div className="section-kicker">CHARACTER BUILDS</div>
                    <button type="button" className="outline-button" onClick={() => setActivePage("Build Import")}>OPEN BUILD IMPORT</button>
                    <div className="saved-character-build-actions">
                      <label htmlFor="character-build-name">BUILD NAME</label>
                      <input id="character-build-name" value={characterBuildName} onChange={(event) => setCharacterBuildName(event.target.value)} placeholder={`${currentAgent.name} Build`} />
                      <button type="button" className="green-button" disabled={!selectedAgent} onClick={saveCurrentCharacterBuild}>SAVE CURRENT BUILD</button>
                      <button type="button" className="outline-button" disabled={!savedCharacterBuilds.some((item) => item.id === currentSavedBuildId && item.agent === currentAgent.name)} onClick={overwriteSelectedCharacterBuild}>OVERWRITE SELECTED</button>
                      <Select aria-label="Choose a saved build for the selected character" value={currentSavedBuildId} onChange={(event) => loadSavedCharacterBuild(event.target.value)}>
                        <option value="">Choose saved {currentAgent.name} build</option>
                        {savedCharacterBuilds.filter((item) => item.agent === currentAgent.name).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                      </Select>
                      <button type="button" className="danger-button" disabled={!currentSavedBuildId} onClick={() => { setSavedCharacterBuilds((previous) => previous.filter((item) => item.id !== currentSavedBuildId)); setTeamBuildSelections((previous) => previous.map((id) => id === currentSavedBuildId ? "" : id)); setCurrentSavedBuildId(""); }}>DELETE SELECTED BUILD</button>
                    </div>
                    <p className="muted-note">Saved builds include this character’s W-Engine, Drive Disc main stats, substats, sets, and manual stat buffs. Select a saved build to load it.</p>
                  </div>

                  <div className="equipment-actions">
                    <button
                      className="outline-button"
                      onClick={() => setActivePage("W-Engines")}
                    >
                      Browse W-Engines
                    </button>
                    <button
                      className="outline-button"
                      onClick={() => openDiscDrives()}
                    >
                      Configure Disc Drives
                    </button>
                  </div>
                </section>

                <section className="panel">
                  <div className="panel-heading">
                    <div>
                      <div className="section-kicker">03 / PRE-COMBAT</div>
                      <h3>Pre-Combat Stats · {currentAgent.specialty}</h3>
                    </div>
                    <span className="tag">MANUAL INPUT</span>
                  </div>

                  <div className="stats-grid">
                    {statNames.map((stat) => (
                      <div key={stat}>
                        <label>
                          {stat === "Laceration DMG"
                            ? "LACERATION DMG (%)"
                            : stat === "Overcrit"
                              ? "OVERCRIT (%)"
                            : stat === "Sheer Force"
                              ? `SHEER FORCE · ${currentAgent.specialtyStats?.sheerForceAtkConversion ?? 0} ATK + ${currentAgent.specialtyStats?.sheerForceConversion ?? 0} HP`
                              : stat.toUpperCase()}
                        </label>
                        <NumberStepper
                          type="number"
                          min="0"
                          step={stat === "Energy Regen" ? "0.01" : "0.1"}
                          placeholder="0"
                          value={Object.prototype.hasOwnProperty.call(manualStatDrafts, stat) ? manualStatDrafts[stat] : getPreCombatTotal(stat)}
                          readOnly={(stat === "Sheer Force" && currentAgent.specialtyStats?.sheerForceConversion !== undefined) || stat === "Overcrit"}
                          className={(stat === "Sheer Force" && currentAgent.specialtyStats?.sheerForceConversion !== undefined) || stat === "Overcrit" ? "computed-stat" : ""}
                          onChange={(event) => {
                            const value = event.target.value;
                            setManualStatDrafts((previous) => ({ ...previous, [stat]: value }));
                            updateStat(stat, value);
                          }}
                          onBlur={() => setManualStatDrafts((previous) => {
                            const next = { ...previous };
                            delete next[stat];
                            return next;
                          })}
                        />
                      </div>
                    ))}
                  </div>

                  {selectedWEngine && (
                    <div className="engine-stat-contribution">
                      <strong>W-ENGINE STAT CONTRIBUTION · LEVEL 60</strong>
                      <span>Agent base {selectedWEngine.mainStat}: {agentMainValue}; W-Engine main stat: +{engineMainValue}</span>
                      <span>W-Engine secondary stat: {selectedWEngine.subStat} {selectedWEngine.subLv60}</span>
                      <span>Pre-combat {selectedWEngine.mainStat} total: <b>{combinedMainValue}</b></span>
                    </div>
                  )}

                  <p className="muted-note">
                    {currentAgent.specialty === "Armorer"
                      ? "Armorer Overcrit is the portion of pre-combat Crit Rate above 100%. It is shown separately and updates with Crit Rate and Drive Disc substats. Overcrit represents the additional Laceration check chance; skill-specific effects are not simulated."
                      : currentAgent.specialty === "Rupture" && currentAgent.specialtyStats?.sheerForceConversion !== undefined
                      ? `Sheer Force = ${currentAgent.specialtyStats.sheerForceAtkConversion ?? 0} × pre-combat ATK + ${currentAgent.specialtyStats.sheerForceConversion} × pre-combat Max HP. The field updates when either stat or W-Engine stats change.`
                      : "Agent base stats fill these fields when you choose an agent. Edit them for your pre-combat build; selected W-Engine and Drive Disc substats are included in totals."}
                  </p>
                </section>
              </div>

              <div className="right-column">
                <section className="panel team-panel">
                  <div className="panel-heading">
                    <div>
                      <div className="section-kicker">04 / TEAM SETUP</div>
                      <h3>Three-Agent Team</h3>
                    </div>
                    <span className="tag">3 SLOTS</span>
                  </div>

                  <div className="team-slots">
                    {team.map((member, index) => (
                      <div className="team-slot" key={index}>
        <div className="team-slot-heading"><div className="slot-number">0{index + 1}</div>{member && <button type="button" className="team-slot-use-agent" onClick={() => selectMainTeamAgentForCalculator(index)}>SELECT AGENT</button>}</div>
                        <div className="quick-group-tabs team-group-tabs" role="group" aria-label={`Filter team slot ${index + 1} by role`}>
                          {(["DPS", "Support"] as const).map((group) => (
                            <button type="button" key={group} className={teamGroups[index] === group ? "selected" : ""} onClick={() => changeTeamGroup(group, index)}>{group}</button>
                          ))}
                        </div>
                        <Select aria-label={`Filter team slot ${index + 1} by specialty`} value={teamSpecialties[index]} onChange={(event) => changeTeamSpecialty(event.target.value as AgentClass | "All", index)}>
                          <option value="All">All specialties</option>
                          {(teamGroups[index] === "DPS" ? dpsClasses : supportClasses).map((specialty) => <option key={specialty} value={specialty}>{specialty}</option>)}
                        </Select>
                        <div className="slot-portrait" style={{ width: "100%", overflow: "hidden" }}>
                          {member ? (
                            (() => {
                              const teamAgent = allAgents.find((agent) => agent.name === member);
                              return teamAgent?.portrait ? (
                                <img src={teamAgent.portrait} alt={teamAgent.name + " icon"} loading="lazy" style={{ display: "block", width: "100%", height: "auto", maxWidth: "100%", objectFit: "contain", objectPosition: "center" }} />
                              ) : "✦";
                            })()
                          ) : "+"}
                        </div>
                        <Select
                          value={member}
                          onChange={(event) => {
                            if (event.target.value === `__reselect_team_${index}__`) {
                              setMainTeamAgentSearch((previous) => previous.map((search, slot) => slot === index ? "" : search));
                              return;
                            }
                            addToTeam(event.target.value, index);
                          }}
                        >
                          {!member && <option value="">Choose an Agent</option>}
                          {member && <option value={member} hidden>{member}</option>}
                          {member && <option value={`__reselect_team_${index}__`}>Re-select {member}</option>}
                          {allAgents.filter((agent) => agent.group === teamGroups[index] && (teamSpecialties[index] === "All" || agent.specialty === teamSpecialties[index]) && agent.name !== member && agent.name.toLowerCase().includes(mainTeamAgentSearch[index].trim().toLowerCase())).map((agent) => (
                            <option key={agent.id} value={agent.name}>
                              {agent.name}
                            </option>
                          ))}
                        </Select>
                        <label htmlFor={`main-team-mindscape-${index}`}>MINDSCAPE</label>
                        <Select id={`main-team-mindscape-${index}`} aria-label={`Mindscape for main team slot ${index + 1}`} value={teamMindscapes[index]} disabled={!member} onChange={(event) => updateTeamMindscape(index, event.target.value)}>
                          {(allAgents.find((agent) => agent.name === member)?.mindscapes ?? ["M0", "M1", "M2", "M3", "M4", "M5", "M6"]).map((level) => <option key={level} value={level}>{level}</option>)}
                        </Select>
                        <label htmlFor={`main-team-engine-${index}`}>W-ENGINE</label>
                        <Select id={`main-team-engine-${index}`} aria-label={`W-Engine for main team slot ${index + 1}`} value={member ? getTeamEngineChoice(index, member) : ""} disabled={!member} onChange={(event) => updateTeamEngineSelection(index, event.target.value)}>
                          <option value="None">None equipped</option>
                          {compatibleTeamEngines(member).map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}
                        </Select>
                        <label htmlFor={`main-team-refinement-${index}`}>W-ENGINE REFINEMENT</label>
                        <Select id={`main-team-refinement-${index}`} aria-label={`W-Engine refinement for main team slot ${index + 1}`} value={teamEngineRefinements[index]} disabled={!member} onChange={(event) => updateTeamEngineRefinement(index, event.target.value)}>
                          {[1, 2, 3, 4, 5].map((rank) => <option key={rank} value={`W${rank}`}>W{rank}</option>)}
                        </Select>
                        {member && <div className="team-slot-build"><label htmlFor={`main-team-build-${index}`}>CHARACTER BUILD</label><Select id={`main-team-build-${index}`} aria-label={`Saved build for team slot ${index + 1}`} value={teamBuildSelections[index]} onChange={(event) => updateTeamBuildSelection(index, event.target.value)}><option value="">Choose saved build</option>{savedCharacterBuilds.filter((savedBuild) => savedBuild.agent === member).map((savedBuild) => <option key={savedBuild.id} value={savedBuild.id}>{savedBuild.name}</option>)}</Select>{teamBuildSelections[index] && <button type="button" className="small-button danger-button" onClick={() => { const removeId = teamBuildSelections[index]; setSavedCharacterBuilds((previous) => previous.filter((item) => item.id !== removeId)); setTeamBuildSelections((previous) => previous.map((id) => id === removeId ? "" : id)); setCurrentSavedBuildId((id) => id === removeId ? "" : id); }}>DELETE BUILD</button>}</div>}
                        {member && (() => { const loadout = getTeamLoadoutSummary(index, member); return <div className="team-loadout-summary"><strong>BUILD LOADOUT</strong><span>W-Engine: {loadout.engine}</span><span>Drive Discs: {loadout.discs}</span></div>; })()}
                      </div>
                    ))}
                  </div>
                  <p className="muted-note">
                    Select up to three agents, choose a W-Engine for each slot, and optionally load a saved build. Supported team W-Engine passives are included at maximum stacks.
                  </p>
                </section>

                <section className="panel">
                  <div className="panel-heading">
                    <div>
                      <div className="section-kicker">05 / ENEMY</div>
                      <h3>Enemy Configuration</h3>
                    </div>
                  </div>

                  <div className="config-group-title">TARGET</div>
                  <div className="form-grid">
                    <div>
                      <label>ENEMY LEVEL (REFERENCE)</label>
                      <NumberStepper
                        type="number"
                        value={enemyLevel}
                        onChange={(event) => setEnemyLevel(event.target.value)}
                      />
                    </div>
                    <div>
                      <label>ENEMY ELEMENT</label>
                      <Select
                        value={enemyElement}
                        onChange={(event) => setEnemyElement(event.target.value)}
                      >
                        {["Physical", "Fire", "Ice", "Electric", "Ether", "Wind"].map(
                          (element) => (
                            <option key={element}>{element}</option>
                          )
                        )}
                      </Select>
                    </div>
                    <div>
                      <label>ENEMY DEFENSE</label>
                      <NumberStepper type="number" min="0" step="0.1" value={enemyDefense} onChange={(event) => setEnemyDefense(event.target.value)} />
                    </div>
                    <div>
                      <label>ELEMENT RESISTANCE %</label>
                      <NumberStepper
                        type="number"
                        value={enemyResistance}
                        onChange={(event) =>
                          setEnemyResistance(event.target.value)
                        }
                      />
                    </div>
                    <label className="ether-veil-toggle enemy-stun-toggle">
                      <input type="checkbox" checked={enemyState === "Stunned"} onChange={(event) => setEnemyState(event.target.checked ? "Stunned" : "Normal")} />
                      <span><strong>ENEMY IS STUNNED</strong><small>Applies the stun damage-taken multiplier to damage estimates.</small></span>
                    </label>
                    <div>
                      <label>STUN DAMAGE-TAKEN MULTIPLIER %</label>
                      <NumberStepper type="number" min="0" step="1" value={stunDamageMultiplier} onChange={(event) => setStunDamageMultiplier(event.target.value)} />
                    </div>
                    {currentAgent.name === "Ye Shunguang" && <label className="ether-veil-toggle enemy-stun-toggle enemy-toggle-full">
                      <input type="checkbox" checked={yeEnlightenedMindActive} onChange={(event) => setYeEnlightenedMindActive(event.target.checked)} />
                      <span><strong>YE: ENLIGHTENED MIND ACTIVE</strong><small>Uses the stun damage multiplier for Ye’s damage even while the enemy is not stunned.</small></span>
                    </label>}
                  </div>

                  <div className="config-group-title">ATTACK</div>
                  <div className="form-grid damage-input-grid">
                    <div>
                      <label>ATTACK TYPE</label>
                      <Select value={attackType} onChange={(event) => setAttackType(event.target.value)}>{["Basic Attack", "Dodge Counter", "Dash Attack", "Quick Assist", "Assist Follow-Up", "Special Attack", "EX Special Attack", "Chain Attack", "Ultimate"].map((type) => <option key={type}>{type}</option>)}</Select>
                    </div>
                    <div>
                      <label>DAMAGE BASIS</label>
                      <Select value={damageBasis} onChange={(event) => setDamageBasis(event.target.value as "ATK" | "Sheer Force" | "Anomaly" | "Sharp")}>
                        <option value="ATK">ATK scaling</option>
                        {currentAgent.specialty === "Rupture" && <option value="Sheer Force">Sheer Force conversion</option>}
                        {currentAgent.specialty === "Armorer" && <option value="Sharp">Sharp DMG (DEF scaling)</option>}
                        <option value="Anomaly">Attribute Anomaly proc</option>
                      </Select>
                    </div>
                    <div>
                      <label>{isAnomalyDamage ? "ANOMALY MULTIPLIER % OF ATK" : isSharpDamage ? "SHARP SKILL MULTIPLIER % OF DEF" : "SKILL MULTIPLIER %"}</label>
                      <NumberStepper type="number" min="0" step="0.1" placeholder={isAnomalyDamage ? "Enter the proc multiplier" : "100"} value={isAnomalyDamage ? anomalyMultiplier : skillMultiplier} onChange={(event) => isAnomalyDamage ? setAnomalyMultiplier(event.target.value) : setSkillMultiplier(event.target.value)} />
                    </div>
                    {isAnomalyDamage && <>
                      <div>
                        <label>ANOMALY LEVEL MULTIPLIER (LV. 60 DEFAULT: 2)</label>
                        <NumberStepper type="number" min="0" step="0.01" value={anomalyLevelMultiplier} onChange={(event) => setAnomalyLevelMultiplier(event.target.value)} />
                      </div>
                      <div>
                        <label>ANOMALY DMG BONUS %</label>
                        <NumberStepper type="number" step="0.1" value={anomalyDamageBonus} onChange={(event) => setAnomalyDamageBonus(event.target.value)} />
                      </div>
                    </>}
                    {isSharpDamage && <>
                      <div>
                        <label>MAIM MULTIPLIER % OF DEF</label>
                        <NumberStepper type="number" min="0" step="0.1" placeholder="Enter multiplier for this skill" value={maimMultiplier} onChange={(event) => setMaimMultiplier(event.target.value)} />
                      </div>
                      <div>
                        <label>MAIM INSTANCES (0–3)</label>
                        <NumberStepper type="number" min="0" max="3" step="1" value={maimInstances} onChange={(event) => setMaimInstances(String(Math.min(3, Math.max(0, Number(event.target.value) || 0))))} />
                      </div>
                      <div>
                        <label>SHARP DMG BONUS %</label>
                        <NumberStepper type="number" step="0.1" value={sharpDamageBonus} onChange={(event) => setSharpDamageBonus(event.target.value)} />
                      </div>
                    </>}
                    <div>
                      <label>EXTRA DAMAGE BONUS %</label>
                      <NumberStepper type="number" step="0.1" value={extraDamageBonus} onChange={(event) => setExtraDamageBonus(event.target.value)} />
                    </div>
                    {isAnomalyDamage && <>
                      <div className="anomaly-crit-toggle">
                        <label htmlFor="anomaly-can-crit">THIS ANOMALY CAN CRIT</label>
                        <input id="anomaly-can-crit" type="checkbox" checked={anomalyCanCrit} onChange={(event) => setAnomalyCanCrit(event.target.checked)} />
                      </div>
                    </>}
                    <div>
                      <label>CRIT MODE</label>
                      <Select disabled={isAnomalyDamage && !anomalyCanCrit} value={critMode} onChange={(event) => setCritMode(event.target.value as "Expected" | "Non-critical" | "Critical")}>
                        <option>Expected</option><option>Non-critical</option><option>Critical</option>
                      </Select>
                    </div>
                  </div>

                  {etherVeilToggleAvailable && <>
                    <div className="config-group-title">FIELD CONDITIONS</div>
                    <div className="ether-veil-controls"><EtherVeilPicker providers={partyEtherVeilProviders} selected={activeEtherVeilProviders} onChange={setEtherVeilProviders} /><p className="ether-veil-hint">Ether Veils stack. Rotation steps can still override this with In Ether Veil.</p></div>
                  </>}
                </section>

                <section className="panel damage-panel">
                  <div className="panel-heading">
                    <div><div className="section-kicker">06 / RESULTS</div><h3>Damage Breakdown</h3></div>
                    <span className="live-tag">ESTIMATE</span>
                  </div>
                  <div className="total-damage">
                    <span>ESTIMATED ONE-HIT DAMAGE</span>
                    <strong>{Math.round(estimatedDamage).toLocaleString()}</strong>
                    <small>{resolvedDamageBasis === "Sharp" ? "Armorer Sharp DMG (DEF scaling)" : resolvedDamageBasis === "Anomaly" ? "Anomaly proc estimate" : resolvedDamageBasis === "Sheer Force" ? "Sheer Force scaling" : "ATK scaling"} · {isAnomalyDamage && !anomalyCanCrit ? "no crit" : critMode.toLowerCase() + " crit"}</small>
                  </div>
                  <div className="damage-list">
                    {displayedDamageBreakdown.map((factor) => <div className="damage-row" key={factor.label}><span>{factor.label}</span><strong>{factor.display}</strong></div>)}
                  </div>
                  <p className="muted-note">Community formula estimate. Standard Anomaly procs use ATK × type multiplier × (Anomaly Proficiency ÷ 100) × Anomaly Level Multiplier. Polarity Disorder adds an AP-scaled term, and Abloom scales from the selected source anomaly element and AP. Sharp/Armorer uses DEF × skill multiplier, Sharp DMG bonus, and Laceration instead of CRIT DMG; over-100% CRIT Rate can trigger an extra Laceration check. Maim is calculated separately using its skill-specific multiplier and 0–3 consumed Gash stacks. Attacker is assumed Lv. 60; target DEF, resistance, and stun multiplier are manual. Supported team W-Engine passives are applied automatically at their maximum stated stacks.</p>
                </section>
                <section className="panel utility-page" id="buffs-panel">
                  <div className="panel-heading">
                    <div>
                      <div className="section-kicker">07 / BUILD MODIFIERS</div>
                      <h3>Buffs</h3>
                      <p className="muted-note">Enter bonuses here; they are applied in Final Stats below.</p>
                    </div>
                    <button className="outline-button" onClick={() => setBuffs({})}>CLEAR BUFFS</button>
                  </div>
                  <div className="buff-grid">
                    {buffDefinitions.map((item) => (
                      <div className="buff-input" key={item.stat}>
                        <label htmlFor={`buff-${item.stat}`}>{item.label.toUpperCase()} BUFF{item.unit ? ` (${item.unit})` : ""}</label>
                        <NumberStepper
                          id={`buff-${item.stat}`}
                          type="number"
                          min="0"
                          step="0.1"
                          placeholder="0"
                          value={buffs[item.stat] ?? ""}
                          onChange={(event) => setBuffs((previous) => ({ ...previous, [item.stat]: event.target.value }))}
                        />
                      </div>
                    ))}
                  </div>
                  <p className="muted-note">HP%, ATK%, and DEF% buffs scale the corresponding Pre-Combat total. Other buffs add directly to that stat. Configure character buff values in Team Builder and enable them for the current team.</p>
                </section>

                <section className="panel utility-page" id="final-stats-panel">
                  <div className="panel-heading">
                    <div>
                      <div className="section-kicker">08 / FINAL BUILD STATS</div>
                      <h3>Final Stats · {currentAgent.name}</h3>
                      <p className="muted-note">Agent, W-Engine, Drive Disc, and manual Buff values combined.</p>
                    </div>
                  </div>
                  <div className="final-stats-grid">
                    {statNames.filter((stat) => stat !== "Anomaly Mastery%" && stat !== "Impact%").map((stat) => {
                      const percentStat = percentageDriveSubstats.has(stat) || ["PEN Ratio", "Overcrit", "Laceration DMG", elementDamageStat].includes(stat);
                      return (
                        <div className="final-stat-card" key={stat}>
                          <span>{stat.toUpperCase()}</span>
                          <strong>{getFinalStatTotal(stat)}{percentStat ? "%" : ""}</strong>
                          <small>Pre-Combat: {getPreCombatTotal(stat)}{percentStat ? "%" : ""}</small>
                          <div className="final-stat-bonus">{getStatBonusLines(stat).map((line) => <b key={line}>{line}</b>)}</div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            </div>
          </>
        ) : activePage === "Build Import" ? (
          <div className="build-import-page">
            <section className="welcome-row">
              <div>
                <div className="section-kicker">PUBLIC SHOWCASE</div>
                <h2>Build Import</h2>
                <p>Import your visible Zenless Zone Zero agents and equipped builds from an in-game UID.</p>
              </div>
              <span className="tag">{savedCharacterBuilds.filter(isEnkaImportedBuild).length} IMPORTED</span>
            </section>

            <section className="panel">
              <div className="panel-heading"><div><div className="section-kicker">ENKA NETWORK</div><h3>Import from UID or profile link</h3></div></div>
              <div className="showcase-import-form">
                <label htmlFor="showcase-import-source">IMPORT FROM</label>
                <Select id="showcase-import-source" value={showcaseImportSource} onChange={(event) => setShowcaseImportSource(event.target.value === "fae" ? "fae" : "enka")}><option value="enka">Enka (showcase + saved builds)</option><option value="fae">Fae (saved profile)</option></Select>
                <label htmlFor="showcase-import-uid">IN-GAME UID OR ENKA / FAE PROFILE LINK</label>
                <div className="showcase-import-row"><input id="showcase-import-uid" inputMode="numeric" value={showcaseImportInput} onChange={(event) => setShowcaseImportInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void importShowcaseBuilds(); }} placeholder="Enter UID or paste a profile link" /><button type="button" className="green-button" disabled={showcaseImportLoading} onClick={() => void importShowcaseBuilds()}>{showcaseImportLoading ? "IMPORTING…" : "IMPORT SHOWCASE"}</button></div>
                <small>Imports visible agents with their Mindscape, W-Engine, and Drive Discs. Keep Agent Display enabled in game. FAE links work when they include the in-game UID. Damage estimates use this calculator&apos;s stat and Drive Disc roll model.</small>
                {showcaseImportStatus && <p className="showcase-import-status" role="status">{showcaseImportStatus}</p>}
              </div>
            </section>

            <section className="panel">
              <div className="panel-heading imported-builds-heading">
                <div className="imported-builds-title"><span className="section-kicker">SAVED TO THIS BROWSER</span><span className="imported-builds-title-separator">·</span><h3>Imported builds</h3></div>
                <div className="imported-build-manage">
                  <span className="tag">{savedCharacterBuilds.filter(isEnkaImportedBuild).length} BUILDS</span>
                  {isBatchSavingImportedBuilds ? <button type="button" className="outline-button" onClick={() => { setIsBatchSavingImportedBuilds(false); setSelectedImportedBuildIds([]); }}>CANCEL BATCH SAVE</button> : isRemovingImportedBuilds ? <button type="button" className="outline-button" onClick={() => { setIsRemovingImportedBuilds(false); setSelectedImportedBuildIds([]); }}>CANCEL REMOVE</button> : <>
                    <button type="button" className="outline-button" onClick={() => { setIsBatchSavingImportedBuilds(true); setSelectedImportedBuildIds([]); }}>BATCH SAVE</button>
                    <button type="button" className="danger-button" onClick={() => { setIsRemovingImportedBuilds(true); setSelectedImportedBuildIds([]); }}>REMOVE BUILD</button>
                  </>}
                  {(isRemovingImportedBuilds || isBatchSavingImportedBuilds) && <>
                    <button type="button" className="outline-button" onClick={() => setSelectedImportedBuildIds(selectedImportedBuildIds.length > 0 && selectedImportedBuildIds.length === visibleImportedBuilds.length ? [] : visibleImportedBuilds.map((build) => build.id))}>{selectedImportedBuildIds.length > 0 && selectedImportedBuildIds.length === visibleImportedBuilds.length ? "CLEAR SELECTION" : "SELECT ALL"}</button>
                    {isRemovingImportedBuilds ? <button type="button" className="danger-button" disabled={!selectedImportedBuildIds.length} onClick={() => removeImportedBuilds(selectedImportedBuildIds)}>REMOVE SELECTED ({selectedImportedBuildIds.length})</button> : <button type="button" className="green-button" disabled={!selectedImportedBuildIds.length} onClick={beginBatchSaveImportedBuilds}>SAVE SELECTED ({selectedImportedBuildIds.length})</button>}
                  </>}
                </div>
              </div>
              <div className="imported-account-filter"><label htmlFor="import-account-filter">SORT BY ACCOUNT</label><Select id="import-account-filter" value={importAccountFilter} onChange={(event) => { setImportAccountFilter(event.target.value); setSelectedImportedBuildIds([]); }}><option value="ALL_ACCOUNTS">All accounts</option>{importedAccountOptions.map((account) => <option key={account} value={account}>{account}</option>)}</Select><label className="imported-build-search-label" htmlFor="imported-build-search">SEARCH BUILDS</label><input id="imported-build-search" type="search" value={importedBuildSearch} onChange={(event) => { setImportedBuildSearch(event.target.value); setSelectedImportedBuildIds([]); }} placeholder="Agent, build, W-Engine, Drive Disc…" /></div>
              <div className="imported-account-filter imported-build-filters"><label htmlFor="imported-build-sort">SORT BY</label><Select id="imported-build-sort" value={importedBuildSort} onChange={(event) => setImportedBuildSort(event.target.value as ImportedBuildSort)}>{importedBuildSortOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</Select><label htmlFor="imported-mindscape-filter">MINDSCAPE</label><Select id="imported-mindscape-filter" value={importedMindscapeFilter} onChange={(event) => { setImportedMindscapeFilter(event.target.value); setSelectedImportedBuildIds([]); }}><option value="ANY">Any</option>{[0, 1, 2, 3, 4, 5, 6].map((level) => <option key={level} value={level}>M{level}</option>)}</Select><label htmlFor="imported-specialty-filter">SPECIALTY</label><Select id="imported-specialty-filter" value={importedSpecialtyFilter} onChange={(event) => { setImportedSpecialtyFilter(event.target.value); setSelectedImportedBuildIds([]); }}><option value="ANY">Any</option>{importedSpecialtyOptions.map((specialty) => <option key={specialty} value={specialty}>{specialty}</option>)}</Select><button type="button" className={`imported-filter-chip ${importedFavoritesFirst ? "is-on" : ""}`} aria-pressed={importedFavoritesFirst} onClick={() => setImportedFavoritesFirst((value) => !value)}>★ FAVORITES FIRST</button><button type="button" className={`imported-filter-chip ${importedFavoritesOnly ? "is-on" : ""}`} aria-pressed={importedFavoritesOnly} onClick={() => { setImportedFavoritesOnly((value) => !value); setSelectedImportedBuildIds([]); }}>FAVORITES ONLY</button>{importedFiltersActive && <button type="button" className="imported-filter-chip" onClick={() => { setImportedBuildSearch(""); setImportedFavoritesOnly(false); setImportedMindscapeFilter("ANY"); setImportedSpecialtyFilter("ANY"); setSelectedImportedBuildIds([]); }}>CLEAR FILTERS</button>}</div>
              <div className="imported-account-divider" />
              {importedBuilds.length ? visibleImportedBuilds.length ? <div className="showcase-build-grid">{visibleImportedBuilds.map((build) => {
                const agent = allAgents.find((item) => item.name === build.agent);
                return <article className="showcase-build-card" key={build.id}>
                  {(isRemovingImportedBuilds || isBatchSavingImportedBuilds) && <label className="imported-build-select"><input type="checkbox" checked={selectedImportedBuildIds.includes(build.id)} onChange={(event) => setSelectedImportedBuildIds((previous) => event.target.checked ? [...previous, build.id] : previous.filter((id) => id !== build.id))} />SELECT BUILD</label>}
                  {agent && <span role="button" tabIndex={0} aria-pressed={isFavorite("agent", agent.id)} aria-label={`${isFavorite("agent", agent.id) ? "Unfavorite" : "Favorite"} ${agent.name}`} title={isFavorite("agent", agent.id) ? "Remove from favorites" : "Favorite this agent and keep their builds on top"} className={`imported-build-star ${isFavorite("agent", agent.id) ? "is-favorite" : ""}`} onClick={() => toggleFavorite("agent", agent.id, agent.name)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); toggleFavorite("agent", agent.id, agent.name); } }}>★</span>}
                  <div className="showcase-build-heading">{agent?.portrait && <img src={agent.portrait} alt={`${agent.name} portrait`} />}<div><strong>{build.agent}</strong><small>{build.name}</small>{build.sourceLabel && <small>{build.sourceLabel.replace(/\s+Enka:/, " | Enka:")}</small>}</div></div>
                  <p><b>Mindscape</b> {build.mindscape} · <b>W-Engine</b> {build.engine}{build.engine !== "None" ? ` · ${build.engineRefinement ?? "W1"}` : ""}</p>
                  <p><b>Drive Discs</b> {build.driveSets.length ? build.driveSets.join(" · ") : "None imported"}</p>
                  <div className="showcase-team-slot-row"><label htmlFor={`import-team-slot-${build.id}`}>ADD CHARACTER TO TEAM SLOT<Select id={`import-team-slot-${build.id}`} value={importTeamSlotsByBuild[build.id] ?? "0"} onChange={(event) => setImportTeamSlotsByBuild((previous) => ({ ...previous, [build.id]: event.target.value }))}>{[0, 1, 2].map((slot) => <option key={slot} value={slot}>Slot {slot + 1}{team[slot] ? ` · ${team[slot]}` : " · Empty"}</option>)}</Select></label><button type="button" className="outline-button" onClick={() => addImportedBuildToTeam(build, Number(importTeamSlotsByBuild[build.id] ?? "0"))}>ADD TO TEAM</button></div>
                  <div className="showcase-build-card-actions"><button type="button" className="outline-button" onClick={() => saveImportedBuildAsCharacterBuild(build)}>SAVE BUILD</button><button type="button" className="green-button" onClick={() => { loadSavedCharacterBuild(build.id); setActivePage("Damage Calculator"); }}>LOAD IN CALCULATOR</button></div>
                </article>;
              })}</div> : <div className="empty-database"><h3>{importedFiltersActive ? "No matching builds" : "No builds for this account"}</h3><p>{importedFiltersActive ? "Try different filters, a different search term or account." : "Choose another account to view its imported agents."}</p></div> : <div className="empty-database"><span>⇧</span><h3>No imported builds yet</h3><p>Enter your in-game UID above. Your Agent Display must be public for Enka to read the showcase.</p></div>}
            </section>
            {showcaseImportReviewStage && showcaseImportConflicts[showcaseImportConflictIndex] && (() => {
              const conflict = showcaseImportConflicts[showcaseImportConflictIndex];
              const duplicateAgent = allAgents.find((item) => item.name === conflict.incoming.agent);
              return <div className="showcase-import-modal-backdrop"><section className="showcase-import-modal" role="alertdialog" aria-modal="true" aria-labelledby="showcase-import-modal-title">
                <div className="section-kicker">{showcaseImportReviewStage === "duplicate" ? "BUILD CONFLICT" : "NAME YOUR BUILD"}</div>
                {showcaseImportReviewStage === "duplicate" ? <>
                  <div className="showcase-duplicate-heading">{duplicateAgent?.portrait && <img src={duplicateAgent.portrait} alt={`${duplicateAgent.name} portrait`} />}<h2 id="showcase-import-modal-title">DUPLICATE AGENT!</h2></div>
                  <p>{conflict.incoming.agent} already has a different build saved from this UID. Would you like to update your build on this character, or add a separate build for this character?</p>
                  <div className="showcase-import-modal-actions"><button type="button" className="green-button" onClick={() => beginShowcaseConflictResolution("update")}>UPDATE YOUR BUILD</button><button type="button" className="outline-button" onClick={() => beginShowcaseConflictResolution("separate")}>ADD A SEPARATE BUILD</button><button type="button" className="outline-button" onClick={() => { setShowcaseImportReviewStage(null); setShowcaseImportConflicts([]); setShowcaseImportStatus("Duplicate review canceled. New builds remain saved."); }}>CANCEL REVIEW</button></div>
                </> : <>
                  <h2 id="showcase-import-modal-title">Name this build</h2>
                  <p>{showcaseImportChoice === "batch-copy" || showcaseImportChoice === "single-copy" ? "Name this saved build. The suggested name is filled in; edit it if you want a custom name." : "The suggested name is filled in. Edit it if you want a custom name."}</p>
                  <label htmlFor="showcase-import-build-name">BUILD NAME<input id="showcase-import-build-name" autoFocus value={showcaseImportBuildName} onChange={(event) => setShowcaseImportBuildName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") saveShowcaseConflictResolution(); }} /></label>
                  <div className="showcase-import-modal-actions">{showcaseImportChoice === "batch-copy" || showcaseImportChoice === "single-copy" ? <button type="button" className="outline-button" onClick={() => { const batchSave = showcaseImportChoice === "batch-copy"; setShowcaseImportReviewStage(null); setShowcaseImportConflicts([]); setShowcaseImportChoice(null); if (batchSave) { setIsBatchSavingImportedBuilds(false); setSelectedImportedBuildIds([]); setShowcaseImportStatus("Batch save canceled. Builds already saved remain in Character Builds."); } else { setShowcaseImportStatus("Save canceled."); } }}>{showcaseImportChoice === "batch-copy" ? "CANCEL BATCH SAVE" : "CANCEL"}</button> : <button type="button" className="outline-button" onClick={() => setShowcaseImportReviewStage("duplicate")}>BACK</button>}{showcaseImportChoice === "batch-copy" && <button type="button" className="outline-button" onClick={saveAllRemainingBatchBuilds}>SAVE ALL</button>}<button type="button" className="green-button" onClick={saveShowcaseConflictResolution}>{showcaseImportChoice === "batch-copy" && showcaseImportConflictIndex < showcaseImportConflicts.length - 1 ? "SAVE & NEXT" : "SAVE BUILD"}</button></div>
                </>}
              </section></div>;
            })()}
          </div>
        ) : activePage === "Team Builder" ? (
          <div className="team-builder-page">
            <section className="welcome-row">
              <div>
                <div className="section-kicker">SQUAD PLANNING</div>
                <h2>Three-Agent Team Builder</h2>
                <p>Choose up to three agents, equip a W-Engine for each, and review their roles, elements, and factions together.</p>
              </div>
              <span className="tag">{team.filter(Boolean).length} / 3 SELECTED</span>
            </section>
            <section className="panel team-presets-panel">
              <div className="panel-heading"><div><div className="section-kicker">TEAM PRESETS</div><h3>Save & Load Teams</h3></div></div>
              <div className="team-presets-controls">
                <div className="team-presets-save-group"><label>TEAM NAME<input value={teamPresetName} onChange={(event) => setTeamPresetName(event.target.value)} placeholder={`Team ${savedTeamPresets.length + 1}`} /></label>{team.some(Boolean) && <button type="button" className="outline-button" title="Empty all three team slots and start a new team" onClick={clearCurrentTeam}>CLEAR TEAM</button>}{savedTeamPresets.some((item) => item.id === loadedTeamPresetId) && <button type="button" className="outline-button" disabled={!team.some(Boolean)} title="Replace the loaded team with your current setup. Edit the name first to rename it." onClick={() => setTeamPresetConfirm("overwrite")}>OVERWRITE TEAM</button>}<button type="button" className="green-button" disabled={!team.some(Boolean)} onClick={saveCurrentTeamPreset}>SAVE TEAM</button></div>
                <div className="team-presets-divider" aria-hidden="true" />
                <div className="team-presets-load-group"><div className="team-presets-field"><span className="team-presets-field-label">SAVED TEAMS</span><SearchableSelect ariaLabel="Search saved teams" placeholder="Search or choose a saved team" value={selectedTeamPresetId} onChange={(next) => { setSelectedTeamPresetId(next); setTeamPresetConfirm(null); }} options={[{ value: "", label: "Choose a saved team" }, ...savedTeamPresets.map((preset) => ({ value: preset.id, label: `${preset.name} · ${preset.team.filter(Boolean).join(", ") || "Empty team"}` }))]} /></div><button type="button" className="outline-button" disabled={!selectedTeamPresetId} onClick={() => loadTeamPreset(selectedTeamPresetId)}>LOAD TEAM</button><button type="button" className="outline-button danger-button" disabled={!selectedTeamPresetId} onClick={() => setTeamPresetConfirm("delete")}>DELETE TEAM</button></div>
              </div>
              {teamPresetConfirm && (() => {
                const target = savedTeamPresets.find((item) => item.id === (teamPresetConfirm === "overwrite" ? loadedTeamPresetId : selectedTeamPresetId));
                if (!target) return null;
                const renameTo = teamPresetName.trim();
                const isDelete = teamPresetConfirm === "delete";
                return <div className={`team-presets-confirm ${isDelete ? "is-delete" : "is-overwrite"}`} role="alertdialog" aria-live="assertive">
                  <span>{isDelete ? `Delete “${target.name}”? This can’t be undone.` : `Overwrite “${target.name}” with your current team${renameTo && renameTo !== target.name ? ` and rename it to “${renameTo}”` : ""}? This can’t be undone.`}</span>
                  <button type="button" className={isDelete ? "outline-button danger-button" : "green-button"} onClick={isDelete ? deleteSelectedTeamPreset : overwriteTeamPreset}>{isDelete ? "YES, DELETE" : "YES, OVERWRITE"}</button>
                  <button type="button" className="outline-button" onClick={() => setTeamPresetConfirm(null)}>CANCEL</button>
                </div>;
              })()}
              <p className="muted-note">Team presets save agent slots, mindscapes, W-Engines, refinements, selected character builds, and the team Bangboo in this browser. Loading a team fills in its name; Overwrite appears while a saved team is loaded and replaces it with your current setup (edit the name first to rename it).</p>
            </section>
            <div className="team-builder-grid">
              {team.map((member, index) => {
                const teamAgent = allAgents.find((agent) => agent.name === member);
                const selectedTeamBuild = savedCharacterBuilds.find((savedBuild) => savedBuild.id === teamBuildSelections[index] && savedBuild.agent === member);
                const eligibleAgents = allAgents.filter((agent) => agent.group === teamGroups[index] && (teamSpecialties[index] === "All" || agent.specialty === teamSpecialties[index]) && agent.name !== member && agent.name.toLowerCase().includes(teamAgentSearch[index].trim().toLowerCase()));
                return (
                  <section className="panel team-builder-card" key={index}>
                    <div className="panel-heading">
                      <div><div className="section-kicker">TEAM SLOT 0{index + 1}</div><h3>{teamAgent?.name ?? "Choose an Agent"}</h3></div>
                      {teamAgent && <div className="team-slot-build-context"><strong>{teamAgent.name} · {selectedTeamBuild?.name ?? "Current Build"}</strong><span>Investment {teamMindscapes[index]}</span></div>}
                      {teamAgent && <span className="tag">{teamAgent.specialty}</span>}
                      {teamAgent && <button type="button" className="outline-button team-builder-select-agent" onClick={() => { selectMainTeamAgentForCalculator(index); setTeamAgentDestination(teamAgent.name); }}>SELECT AGENT</button>}
                    </div>
                    <div className="team-builder-portrait" style={{ width: "100%", minHeight: "130px", overflow: "hidden" }}>
                      {teamAgent?.portrait ? <img src={teamAgent.portrait} alt={teamAgent.name + " icon"} loading="lazy" style={{ display: "block", width: "100%", height: "auto", maxWidth: "100%", objectFit: "contain", objectPosition: "center" }} /> : <span>{teamAgent ? "✦" : "+"}</span>}
                    </div>
                    <div className="quick-group-tabs team-group-tabs" role="group" aria-label={"Filter team slot " + (index + 1) + " by role"}>
                      {(["DPS", "Support"] as const).map((group) => <button type="button" key={group} className={teamGroups[index] === group ? "selected" : ""} onClick={() => changeTeamGroup(group, index)}>{group}</button>)}
                    </div>
                    <label htmlFor={"team-builder-specialty-" + index}>SPECIALTY</label>
                    <Select id={"team-builder-specialty-" + index} value={teamSpecialties[index]} onChange={(event) => changeTeamSpecialty(event.target.value as AgentClass | "All", index)}>
                      <option value="All">All specialties</option>
                      {(teamGroups[index] === "DPS" ? dpsClasses : supportClasses).map((specialty) => <option key={specialty} value={specialty}>{specialty}</option>)}
                    </Select>
                    <label htmlFor={"team-builder-agent-" + index}>AGENT</label>
                    <Select id={"team-builder-agent-" + index} value={member} onChange={(event) => {
                      if (event.target.value === `__reselect_team_${index}__`) {
                        setTeamAgentSearch((previous) => previous.map((search, slot) => slot === index ? "" : search));
                        return;
                      }
                      addToTeam(event.target.value, index);
                    }}>
                      {!member && <option value="">Choose an Agent</option>}
                      {member && <option value={member} hidden>{member}</option>}
                      {member && <option value={`__reselect_team_${index}__`}>Re-select {member}</option>}
                      {eligibleAgents.map((agent) => <option key={agent.id} value={agent.name}>{agent.name}</option>)}
                    </Select>
                    <label htmlFor={"team-builder-mindscape-" + index}>MINDSCAPE</label>
                    <Select id={"team-builder-mindscape-" + index} value={teamMindscapes[index]} disabled={!teamAgent} onChange={(event) => updateTeamMindscape(index, event.target.value)}>
                      {(teamAgent?.mindscapes ?? ["M0", "M1", "M2", "M3", "M4", "M5", "M6"]).map((level) => <option key={level} value={level}>{level}</option>)}
                    </Select>
                    <label htmlFor={"team-builder-engine-" + index}>W-ENGINE</label>
                    <Select id={"team-builder-engine-" + index} value={teamAgent ? getTeamEngineChoice(index, teamAgent.name) : ""} disabled={!teamAgent} onChange={(event) => updateTeamEngineSelection(index, event.target.value)}>
                      <option value="None">None equipped</option>
                      {teamAgent && compatibleTeamEngines(teamAgent.name).map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}
                    </Select>
                    <label htmlFor={"team-builder-refinement-" + index}>W-ENGINE REFINEMENT</label>
                    <Select id={"team-builder-refinement-" + index} value={teamEngineRefinements[index]} disabled={!teamAgent} onChange={(event) => updateTeamEngineRefinement(index, event.target.value)}>
                      {[1, 2, 3, 4, 5].map((rank) => <option key={rank} value={`W${rank}`}>W{rank}</option>)}
                    </Select>
                    {teamAgent ? <div className="team-builder-details"><span>{teamAgent.element || "Element unavailable"}</span><span>{teamAgent.specialty || "Specialty unavailable"}</span><span>{teamAgent.faction || "Faction unavailable"}</span></div> : <p className="muted-note">Pick an agent for this slot.</p>}
                    {teamAgent && <div className="team-build-picker"><label htmlFor={`team-build-${index}`}>SAVED BUILD</label><Select id={`team-build-${index}`} value={teamBuildSelections[index]} onChange={(event) => updateTeamBuildSelection(index, event.target.value)}><option value="">Choose saved build</option>{savedCharacterBuilds.filter((savedBuild) => savedBuild.agent === teamAgent.name).map((savedBuild) => <option key={savedBuild.id} value={savedBuild.id}>{savedBuild.name}</option>)}</Select>{teamBuildSelections[index] && (() => { const selectedBuild = savedCharacterBuilds.find((savedBuild) => savedBuild.id === teamBuildSelections[index]); return selectedBuild ? <div className="saved-build-details"><span>Saved estimate: {Math.round(selectedBuild.damage).toLocaleString()}</span><button type="button" className="small-button danger-button" onClick={() => { const removeId = selectedBuild.id; setSavedCharacterBuilds((previous) => previous.filter((item) => item.id !== removeId)); setTeamBuildSelections((previous) => previous.map((id) => id === removeId ? "" : id)); setCurrentSavedBuildId((id) => id === removeId ? "" : id); }}>DELETE BUILD</button></div> : null; })()}</div>}
                    {teamAgent && (() => { const loadout = getTeamLoadoutSummary(index, teamAgent.name); return <div className="team-loadout-summary"><strong>BUILD LOADOUT</strong><span>W-Engine: {loadout.engine}</span><span>Drive Discs: {loadout.discs}</span></div>; })()}
                    {teamAgent && <button type="button" className="outline-button team-clear-button" onClick={() => addToTeam("", index)}>Clear slot</button>}
                  </section>
                );
              })}
            </div>
            <section className="panel team-bangboo-panel">
              <div className="panel-heading"><div><div className="section-kicker">SUPPORT UNIT</div><h3>Bangboo</h3></div>{teamBangboo.trim() && <span className="tag">{teamBangboo.trim()}</span>}</div>
              <label htmlFor="team-bangboo-input">TEAM BANGBOO</label>
              <div className="team-bangboo-filters">
                <Select aria-label="Filter by rank" value={bangbooRankFilter} onChange={(event) => setBangbooRankFilter(event.target.value)}>{["All ranks", "S-Rank", "A-Rank"].map((option) => <option key={option} value={option}>{option}</option>)}</Select>
                <Select aria-label="Filter by effect" value={bangbooEffectFilter} onChange={(event) => setBangbooEffectFilter(event.target.value)}>{bangbooEffectFilters.map((option) => <option key={option} value={option}>{option}</option>)}</Select>
                <label className="team-bangboo-toggle"><input type="checkbox" checked={bangbooTeamOnly} onChange={(event) => setBangbooTeamOnly(event.target.checked)} /> Active with my team</label>
                <small>{filteredBangboos.length} of {teamBangbooSuggestions.length} shown</small>
              </div>
              <div className="team-bangboo-row">
                {bangbooData[teamBangboo.trim()] ? <img className="team-bangboo-icon" {...bangbooIconProps(teamBangboo.trim())} /> : <span className="team-bangboo-icon" aria-hidden="true" />}
                <SearchableSelect id="team-bangboo-input" ariaLabel="Team Bangboo" value={teamBangboo.trim()} onChange={setTeamBangboo} placeholder="Choose a Bangboo" options={filteredBangboos.map((name) => ({ value: name, label: `${name} · ${bangbooData[name].rank}`, icon: bangbooLocalIcon(name), iconFallback: bangbooCoreInfo(name)?.icon }))} hiddenOptions={teamBangboo.trim() ? [{ value: teamBangboo.trim(), label: teamBangboo.trim() }] : []} />
                <Select aria-label="Bangboo Core level" className="team-bangboo-core" value={String(bangbooCore)} onChange={(event) => setBangbooCore(Number(event.target.value))}>{[1, 2, 3, 4, 5].map((level) => <option key={level} value={String(level)}>{`Core ${level}`}</option>)}</Select>
                {teamBangboo && <button type="button" className="outline-button" onClick={() => setTeamBangboo("")}>CLEAR</button>}
              </div>
              {(() => { const name = teamBangboo.trim(); const info = bangbooData[name]; if (!info) return null; const passive = bangbooPassives[name]; const requirement = passive ? { ...passive.requirement, count: bangbooCoreInfo(name)?.reqs?.[bangbooCore - 1] ?? passive.requirement.count } : undefined; const met = requirement ? bangbooRequirementMet(requirement, bangbooTeamMembers) : undefined; return <div className="team-bangboo-card">
                <div className="team-bangboo-card-head"><span className={`bangboo-rank rank-${info.rank}`}>{info.rank}-RANK</span>{bangbooCategories(name).map((category) => <span className="tag" key={category}>{category}</span>)}{requirement && <span className={`bangboo-req ${met === null ? "unknown" : met ? "on" : "off"}`}>{met === null ? "Requirement unverified" : met ? "Requirement met" : "Requirement not met"} · {bangbooRequirementLabel(requirement)}</span>}</div>
                {info.hp !== undefined ? <div className="team-bangboo-tiles">{([["HP", info.hp], ["ATK", info.atk], ["DEF", info.def], ["IMPACT", info.impact]] as Array<[string, number | undefined]>).map(([label, value]) => <div className="team-bangboo-tile" key={label}><small>{label}</small><b>{value?.toLocaleString()}</b></div>)}<small className="team-bangboo-level">Level 60</small></div> : <small>Level 60 stats not available yet</small>}
              </div>; })()}
              <p className="muted-note">One Bangboo per team. It’s saved and loaded with your team presets. Pick a Bangboo from the list.</p>
            </section>
            <section className="panel team-summary-panel">
              <div className="panel-heading"><div><div className="section-kicker">CURRENT SQUAD</div><h3>Team Overview</h3></div></div>
              {team.some(Boolean) ? <div className="team-summary-list">{team.map((member, index) => { const teamAgent = allAgents.find((agent) => agent.name === member); return teamAgent ? <div className="team-summary-member" key={index}><strong>0{index + 1} · {teamAgent.name}</strong><span>{teamAgent.element} · {teamAgent.specialty} · {teamAgent.faction || "Faction unavailable"}</span></div> : <div className="team-summary-member empty" key={index}><strong>0{index + 1} · Empty slot</strong><span>Select an agent above to fill this position.</span></div>; })}{teamBangboo.trim() && <div className="team-summary-member"><strong>Bangboo · {teamBangboo.trim()}</strong><span>Team support unit</span></div>}</div> : <p className="muted-note">Your team overview will appear here after you select an agent.</p>}
            </section>

            <section className="panel ability-check-panel">
              <div className="panel-heading">
                <div><div className="section-kicker">SQUAD REQUIREMENTS</div><h3>Additional Ability Check</h3></div>
                <span className="tag">{team.filter(Boolean).length} / 3</span>
              </div>
              <p className="muted-note">Each agent’s trigger is checked against the other selected agents. Set a custom agent’s additional ability and activation condition in its agent form.</p>
              {abilityCheckMemberNames.length ? <div className="ability-check-list">{abilityCheckMemberNames.map((member) => {
                const agent = allAgents.find((item) => item.name === member);
                if (!agent) return null;
                const rule = getAdditionalAbilityRule(agent.name);
                const abilityMet = rule ? isAdditionalAbilityMet(agent.name) : false;
                return <div className="ability-check-row" key={agent.id}>
                  <div className="ability-check-agent">{agent.portrait ? <img src={agent.portrait} alt="" loading="lazy" /> : <span>✦</span>}<strong>{agent.name}</strong></div>
                  <div className="ability-check-requirement">{rule ? <><span>{rule.requirement}</span>{rule.source && <a href={rule.source} target="_blank" rel="noreferrer">Gachabase source ↗</a>}</> : <span>Activation requirement has not been recorded for this agent.</span>}</div>
                  <span className={rule ? abilityMet ? "ability-status met" : "ability-status unmet" : "ability-status unknown"}>{rule ? abilityMet ? "MET" : "NOT MET" : "UNAVAILABLE"}</span>
                </div>;
              })}</div> : <p className="muted-note">Add agents to see their Additional Ability status.</p>}
            </section>

            <section className="panel team-buffs-panel">
              <div className="panel-heading"><div><div className="section-kicker">TEAM EFFECTS</div><h3>Character Buffs</h3></div></div>
              <p className="muted-note">Additional Ability status and its live buff appear here. Buffs activate when the team requirement is met; custom IF / THEN values recalculate from pre-combat stats. Stun DMG passives also use the selected Mindscape, and stack-based bonuses assume max stacks.</p>
              {etherVeilToggleAvailable && <div className="ether-veil-controls"><EtherVeilPicker providers={partyEtherVeilProviders} selected={activeEtherVeilProviders} onChange={setEtherVeilProviders} /><p className="ether-veil-hint">Shared with the calculator. Ether Veils stack, so tick every Veil that is active.</p>{activeEtherVeilProviders.map((provider) => { const description = allAgents.find((agent) => agent.name === provider)?.etherVeilDescription; return description ? <p className="ether-veil-description" key={provider}><strong>{provider}’s Ether Veil:</strong> {description}</p> : null; })}</div>}
              <div className="team-buff-list">
                {[...new Set([...team.filter(Boolean), currentAgent.name].filter((member) => member && member !== "Choose an Agent"))].map((member) => {
                  const memberMindscape = member === currentAgent.name ? Number(mindscape.replace("M", "")) || 0 : teamBuffMindscapeLevel(member);
                  const presets = getTeamBuffPresets(member).filter((effect) => !effect.mindscape || memberMindscape >= effect.mindscape);
                  const customRows = customTeamBuffRows[member] ?? [];
                  const memberAbilityRule = getAdditionalAbilityRule(member);
                  const memberAbilityMet = isAdditionalAbilityMet(member);
                  const memberEffects: TeamBuffPreset[] = [...presets, ...(!presets.length && customRows.length === 0 ? [{ label: "Custom buff", stat: "ATK%", value: "", source: "" }] : []), ...customRows.map((label) => ({ label, stat: "ATK%", value: "", source: "" }))];
                  return <section className="team-buff-agent" key={member}>
                    <h4>{member}</h4>
                    {memberAbilityRule && <div className="team-buff-ability-status"><strong>ADDITIONAL ABILITY</strong><span className={memberAbilityMet ? "ability-status met" : "ability-status unmet"}>{memberAbilityMet ? "MET" : "NOT MET"}</span><small>{memberAbilityRule.requirement}</small></div>}
                    {memberEffects.map((effect) => {
                      const effectKey = `${member}::${effect.label}`;
                      const isAdditional = isAdditionalAbilityPreset(effect);
                      const enabledByDefault = isAdditional ? memberAbilityMet && effect.conditionMet !== false && (!effect.selfOnly || currentAgent.name === member) && (!effect.requiresEtherVeil || isEtherVeilPresetActive(effect)) : effect.requiresEtherVeil ? isEtherVeilPresetActive(effect) : true;
                      const setting = effect.dynamicValue ? getTeamBuffSetting(member, effect) : teamBuffSettings[effectKey] ?? { enabled: enabledByDefault, stat: effect.stat, value: effect.value };
                      const abilityEffectLocked = (isAdditional && (!memberAbilityMet || (effect.selfOnly && currentAgent.name !== member))) || effect.conditionMet === false || Boolean(effect.requiresEtherVeil && !isEtherVeilPresetActive(effect));
                      return <div className="team-buff-row" key={effectKey}>
                        <label className="team-buff-toggle"><input type="checkbox" checked={abilityEffectLocked ? false : setting.enabled} disabled={abilityEffectLocked} onChange={(event) => setTeamBuffSettings((previous) => ({ ...previous, [effectKey]: { ...setting, enabled: event.target.checked } }))} /><strong>{effect.label}</strong><span>{effect.requiresEtherVeil && !isEtherVeilPresetActive(effect) ? "Veil inactive" : effect.conditionMet === false ? "IF condition not met" : isAdditional ? !memberAbilityMet ? "Needs team requirement" : effect.selfOnly && currentAgent.name !== member ? "Character only" : "Ability active" : "Active"}</span></label>
                        {effect.source && <a className="team-buff-source" href={effect.source} target="_blank" rel="noreferrer">Source ↗</a>}
                        <label>BUFF STAT<Select value={setting.stat} disabled={effect.dynamicValue} onChange={(event) => setTeamBuffSettings((previous) => ({ ...previous, [effectKey]: { ...setting, stat: event.target.value } }))}>{teamBuffStatOptions.map((stat) => <option key={stat} value={stat}>{stat}</option>)}</Select></label>
                        <label>VALUE<NumberStepper type="number" step="0.1" value={setting.value} disabled={effect.dynamicValue} onChange={(event) => setTeamBuffSettings((previous) => ({ ...previous, [effectKey]: { ...setting, value: event.target.value } }))} /></label>
                      </div>;
                    })}
                    <button type="button" className="action-button" onClick={() => setCustomTeamBuffRows((previous) => ({ ...previous, [member]: [...(previous[member] ?? []), `Custom buff ${(previous[member]?.length ?? 0) + 1}`] }))}>ADD CUSTOM EFFECT</button>
                  </section>;
                })}
                {!abilityCheckMemberNames.length && <p className="muted-note">Add a character to configure its buff.</p>}
              </div>
            </section>

            <section className="panel combat-buffs-panel">
              <div className="panel-heading"><div><div className="section-kicker">TEAM EFFECTS</div><h3>Combat Buffs</h3></div><span className="tag">{currentAgent.name}</span></div>
              {renderCombatBuffs()}
            </section>
          </div>
        ) : activePage === "Announcements" ? (
          <AnnouncementsPage items={serverAnnouncements.items} loaded={serverAnnouncements.loaded} refresh={serverAnnouncements.refresh} />
        ) : activePage === "Agent Database" ? (
          <section className="panel database-page">
            <div className="database-heading">
              <div>
                <div className="section-kicker">AGENT COLLECTION</div>
                <h2>Agent Database</h2>
                <p className="muted-note">
                  {visibleAgents.length} agents shown · {allAgents.length} total
                  database entries
                </p>
              </div>
              <button
                className="green-button"
                onClick={() => { setShowCustomAgent(!showCustomAgent); setEditingCustomAgentId(null); setCustomAgentBaseStats(blankCustomAgentBaseStats()); setCustomAgentBaseBuffs([]); setCustomAgent(""); setCustomAgentRank("S"); setCustomAgentSpecialty(selectedClass !== "All" ? selectedClass : agentDatabaseGroup === "Support" ? "Support" : "Attack"); setCustomAgentElement("Physical"); setCustomAgentFaction("Unknown"); setCustomAgentFactionName(""); setCustomAgentHasAdditionalAbility(false); setCustomAgentAbilityTriggers([{ condition: "anyTeammate" }]); setCustomAgentAbilityEffectName(""); setCustomAgentAbilityBuffs([newCustomAbilityBuff()]); setCustomAgentAbilitySelfOnly(true); setCustomAgentSpecialElementName(""); setCustomAgentPortrait(""); setCustomAgentHasAftershock(false); setCustomAgentHasEtherVeil(false); setCustomAgentEtherVeilDescription(""); setCustomAgentEtherVeilBuffs([]); setCustomAgentIsVoidHunter(false); setCustomAgentBaseStats(blankCustomAgentBaseStats()); }}
              >
                + CUSTOM AGENT
              </button>
            </div>

            <div className="agent-database-filters">
              <label>SEARCH<input value={agentDatabaseSearch} onChange={(event) => setAgentDatabaseSearch(event.target.value)} placeholder="Name, element, faction…" /></label>
              <label>FILTER BY GROUP<Select value={agentDatabaseGroup} onChange={(event) => setAgentDatabaseGroup(event.target.value as "All" | "DPS" | "Support")}><option value="All">All groups</option><option value="DPS">DPS</option><option value="Support">Support</option></Select></label>
              <label>FILTER BY SPECIALTY<Select value={selectedClass} onChange={(event) => setSelectedClass(event.target.value as AgentClass | "All")}><option value="All">All specialties</option>{classOptions.map((specialty) => <option key={specialty} value={specialty}>{specialty}</option>)}</Select></label>
              <label>FILTER BY FACTION<Select value={agentFactionFilter} onChange={(event) => setAgentFactionFilter(event.target.value)}><option value="All">All factions</option>{factionOptions.map((faction) => <option key={faction} value={faction}>{factionDisplayName(faction)}</option>)}</Select></label>
              <label>FILTER BY ELEMENT<Select value={agentElementFilter} onChange={(event) => setAgentElementFilter(event.target.value)}><option value="All">All elements</option>{Array.from(new Set(allAgents.map((agent) => agent.element))).sort().map((element) => <option key={element} value={element}>{element}</option>)}</Select></label>
              <label>FILTER BY FEATURE<Select value={agentFeatureFilter} onChange={(event) => setAgentFeatureFilter(event.target.value as typeof agentFeatureFilter)}><option value="All">All features</option><option value="Ether Veil">Ether Veil</option><option value="Aftershock">Aftershock</option><option value="Custom">Custom agents</option></Select></label>
              <button type="button" className="outline-button engine-reset" onClick={() => { setAgentDatabaseSearch(""); setAgentDatabaseGroup("All"); setSelectedClass("All"); setAgentFactionFilter("All"); setAgentElementFilter("All"); setAgentFeatureFilter("All"); setAgentRankFilter("All"); setAgentFavoritesOnly(false); }}>CLEAR FILTERS</button>
            </div>

            <div className="database-filter-actions"><label className="agent-rank-filter">FILTER BY RANK<Select value={agentRankFilter} onChange={(event) => setAgentRankFilter(event.target.value as "All" | "S" | "A" | "Unranked")}>
              <option value="All">All ranks</option>
              <option value="S">S-Rank</option>
              <option value="A">A-Rank</option>
              <option value="Unranked">Unranked</option>
            </Select></label><button type="button" className="outline-button engine-reset" onClick={() => setAgentReleaseSort((value) => value === "newest" ? "oldest" : "newest")}>{agentReleaseSort === "newest" ? "NEWEST RELEASE ↓" : "OLDEST RELEASE ↑"}</button><button type="button" className={`outline-button engine-reset favorites-only-toggle ${agentFavoritesOnly ? "is-on" : ""}`} aria-pressed={agentFavoritesOnly} onClick={() => setAgentFavoritesOnly((value) => !value)}>★ FAVORITES ONLY</button><button type="button" className={`outline-button engine-reset favorites-only-toggle ${agentFavoritesFirst ? "is-on" : ""}`} aria-pressed={agentFavoritesFirst} onClick={() => setAgentFavoritesFirst((value) => !value)}>★ FAVORITES FIRST</button></div>

            {showCustomAgent && (
              <div className="custom-agent-box">
                <div>
                  <label>{editingCustomAgentId ? "EDIT CUSTOM AGENT NAME" : "NEW CUSTOM AGENT NAME"}</label>
                  <input
                    value={customAgent}
                    onChange={(event) => setCustomAgent(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") addCustomAgent();
                    }}
                    placeholder="Enter future agent name"
                  />
                </div>
                <div className="custom-agent-icon-picker" tabIndex={0} aria-label="Paste a custom agent icon" onPaste={(event) => {
                  const image = Array.from(event.clipboardData.items).find((item) => item.type.startsWith("image/"))?.getAsFile();
                  if (!image) return;
                  event.preventDefault();
                  const reader = new FileReader();
                  reader.onload = () => { if (typeof reader.result === "string") setCustomAgentPortrait(reader.result); };
                  reader.readAsDataURL(image);
                }}>
                  <label htmlFor="custom-agent-icon">IMAGE ICON</label>
                  <small className="custom-agent-paste-hint">Click here and press Ctrl+V to paste an image, or choose a file.</small>
                  <input id="custom-agent-icon" type="file" accept="image/*" onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => { if (typeof reader.result === "string") setCustomAgentPortrait(reader.result); };
                    reader.readAsDataURL(file);
                  }} />
                  {customAgentPortrait && <div className="custom-agent-icon-preview"><img src={customAgentPortrait} alt="Custom agent icon preview" /><button type="button" className="outline-button" onClick={() => { setCustomAgentPortrait(""); const picker = document.getElementById("custom-agent-icon") as HTMLInputElement | null; if (picker) picker.value = ""; }}>REMOVE ICON</button></div>}
                </div>
                <div className="custom-agent-class">
                  <label>BASE ELEMENT</label>
                  <Select value={customAgentElement} onChange={(event) => setCustomAgentElement(event.target.value)}>
                    {Array.from(new Set([...driveElementNames, customAgentElement])).map((element) => <option key={element} value={element}>{element}</option>)}
                  </Select>
                </div>
                <div className="custom-agent-class">
                  <label>FACTION</label>
                  <Select value={customAgentFaction} onChange={(event) => setCustomAgentFaction(event.target.value)}>
                    {factionOptions.map((faction) => <option key={faction} value={faction}>{factionDisplayName(faction)}</option>)}
                    <option value="__custom__">Create a custom faction…</option>
                  </Select>
                </div>
                {customAgentFaction === "__custom__" && <label className="custom-agent-special-element">CUSTOM FACTION NAME<input value={customAgentFactionName} onChange={(event) => setCustomAgentFactionName(event.target.value)} placeholder="Enter faction name" /></label>}
                <label className="custom-agent-void-hunter"><input type="checkbox" checked={customAgentIsVoidHunter} onChange={(event) => setCustomAgentIsVoidHunter(event.target.checked)} /><span>IS THIS CHARACTER A VOID HUNTER?</span></label>
                {customAgentIsVoidHunter && <label className="custom-agent-special-element">CUSTOM ELEMENT NAME<input value={customAgentSpecialElementName} onChange={(event) => setCustomAgentSpecialElementName(event.target.value)} placeholder="e.g. Genesis Flare" /></label>}
                <div className="custom-agent-class">
                  <label>AGENT SPECIALTY</label>
                  <Select value={customAgentSpecialty} onChange={(event) => setCustomAgentSpecialty(event.target.value as AgentClass)}>
                    {["Attack", "Anomaly", "Rupture", "Armorer", "Support", "Defense", "Stun"].map((specialty) => <option key={specialty} value={specialty}>{specialty}</option>)}
                  </Select>
                </div>
                <div className="custom-agent-class">
                  <label>AGENT RANK</label>
                  <Select value={customAgentRank} onChange={(event) => setCustomAgentRank(event.target.value as "S" | "A")}>
                    <option value="S">S-Rank</option>
                    <option value="A">A-Rank</option>
                  </Select>
                </div>
                <div className="custom-agent-base-stats custom-agent-section">
                  <label>BASE STATS (OPTIONAL)</label>
                  <p className="muted-note">These fill the Pre-Combat Stats whenever you choose this agent. Use the same units as that page. Leave a box empty to keep the default.</p>
                  <div className="form-grid">
                    {customAgentBaseStatFields.map(([key, label, step]) => <div key={key}><label>{label}</label><NumberStepper type="number" min="0" step={step} value={customAgentBaseStats[key] ?? ""} onChange={(event) => setCustomAgentBaseStats((previousStats) => ({ ...previousStats, [key]: event.target.value }))} /></div>)}
                  </div>
                </div>
                <div className="custom-ability-buffs custom-agent-section">
                  <label>BASE BUFFS (OPTIONAL)</label>
                  <p className="muted-note">Always active, with no team requirement. They appear in Character Buffs and Combat Buffs.</p>
                  {customAgentBaseBuffs.map((buff, index) => <div className="custom-ability-buff" key={buff.id}>
                    <div className="custom-ability-buff-heading"><strong>BASE BUFF {index + 1}</strong><button type="button" className="custom-ability-remove" onClick={() => setCustomAgentBaseBuffs((previous) => previous.filter((item) => item.id !== buff.id))}>REMOVE BUFF</button></div>
                    <label>BUFF NAME<input value={buff.name} onChange={(event) => setCustomAgentBaseBuffs((previous) => previous.map((item) => item.id === buff.id ? { ...item, name: event.target.value } : item))} /></label>
                    <label>BUFF STAT<Select value={buff.stat} onChange={(event) => setCustomAgentBaseBuffs((previous) => previous.map((item) => item.id === buff.id ? { ...item, stat: event.target.value } : item))}>{teamBuffStatOptions.map((stat) => <option key={stat} value={stat}>{stat}</option>)}</Select></label>
                    <label>BUFF VALUE<NumberStepper type="number" step="0.1" value={buff.value} onChange={(event) => setCustomAgentBaseBuffs((previous) => previous.map((item) => item.id === buff.id ? { ...item, value: event.target.value } : item))} /></label>
                    <label>APPLIES TO<Select value={buff.selfOnly ? "self" : "squad"} onChange={(event) => setCustomAgentBaseBuffs((previous) => previous.map((item) => item.id === buff.id ? { ...item, selfOnly: event.target.value === "self" } : item))}><option value="self">This character</option><option value="squad">Whole squad</option></Select></label>
                  </div>)}
                  <button type="button" className="outline-button custom-ability-add" onClick={() => setCustomAgentBaseBuffs((previous) => [...previous, { ...newCustomAbilityBuff(), selfOnly: true }])}>+ ADD BASE BUFF</button>
                </div>
                <label className="custom-agent-void-hunter"><input type="checkbox" checked={customAgentHasAdditionalAbility} onChange={(event) => setCustomAgentHasAdditionalAbility(event.target.checked)} /><span>HAS AN ADDITIONAL ABILITY?</span></label>
                {customAgentHasAdditionalAbility && <div className="custom-additional-ability-fields">
                  <div className="custom-ability-triggers">
                    {customAgentAbilityTriggers.map((trigger, index) => <div className="custom-ability-trigger-row" key={index}>
                      <label>ACTIVATION REQUIREMENT<Select value={trigger.condition} onChange={(event) => setCustomAgentAbilityTriggers((previous) => previous.map((item, itemIndex) => itemIndex === index ? { condition: event.target.value as CustomAbilityTrigger["condition"], specialty: event.target.value === "specialty" ? item.specialty ?? "Attack" : undefined } : item))}>
                        <option value="anyTeammate">Another agent is on the team</option><option value="sameElement">Another agent shares this element</option><option value="sameFaction">Another agent shares this faction</option><option value="specialty">Another agent has a selected specialty</option><option value="always">Always active</option>
                      </Select></label>
                      {trigger.condition === "specialty" && <label>TEAMMATE SPECIALTY<Select value={trigger.specialty ?? "Attack"} onChange={(event) => setCustomAgentAbilityTriggers((previous) => previous.map((item, itemIndex) => itemIndex === index ? { ...item, specialty: event.target.value as AgentClass } : item))}>{["Attack", "Anomaly", "Rupture", "Armorer", "Support", "Defense", "Stun"].map((specialty) => <option key={specialty} value={specialty}>{specialty}</option>)}</Select></label>}
                      {customAgentAbilityTriggers.length > 1 && <button type="button" className="custom-ability-remove" onClick={() => setCustomAgentAbilityTriggers((previous) => previous.filter((_, itemIndex) => itemIndex !== index))}>REMOVE</button>}
                    </div>)}
                    <button type="button" className="outline-button custom-ability-add" onClick={() => setCustomAgentAbilityTriggers((previous) => [...previous, { condition: "anyTeammate" }])}>+ ADD REQUIREMENT</button>
                  </div>
                  <label>ABILITY EFFECT NAME<input value={customAgentAbilityEffectName} onChange={(event) => setCustomAgentAbilityEffectName(event.target.value)} placeholder="e.g. Squad ATK bonus" /></label>
                  <label>APPLIES TO<Select value={customAgentAbilitySelfOnly ? "self" : "squad"} onChange={(event) => setCustomAgentAbilitySelfOnly(event.target.value === "self")}><option value="self">This character only</option><option value="squad">Whole squad</option></Select></label>
                  <div className="custom-ability-buffs">
                    {customAgentAbilityBuffs.map((buff, index) => <div className="custom-ability-buff" key={buff.id}>
                      <div className="custom-ability-buff-heading"><strong>BUFF {index + 1}</strong><button type="button" className="custom-ability-remove" onClick={() => setCustomAgentAbilityBuffs((previous) => previous.filter((item) => item.id !== buff.id))}>REMOVE BUFF</button></div>
                      <label>BUFF NAME<input value={buff.name} onChange={(event) => setCustomAgentAbilityBuffs((previous) => previous.map((item) => item.id === buff.id ? { ...item, name: event.target.value } : item))} placeholder="e.g. CRIT Rate bonus" /></label>
                      <label>BUFF STAT<Select value={buff.stat} onChange={(event) => setCustomAgentAbilityBuffs((previous) => previous.map((item) => item.id === buff.id ? { ...item, stat: event.target.value } : item))}>{teamBuffStatOptions.map((stat) => <option key={stat} value={stat}>{stat}</option>)}</Select></label>
                      {!buff.ifThen && <label>BUFF VALUE<NumberStepper type="number" step="0.1" value={buff.value} onChange={(event) => setCustomAgentAbilityBuffs((previous) => previous.map((item) => item.id === buff.id ? { ...item, value: event.target.value } : item))} /></label>}
                      <label className="custom-agent-void-hunter"><input type="checkbox" checked={Boolean(buff.ifThen)} onChange={(event) => setCustomAgentAbilityBuffs((previous) => previous.map((item) => {
                        if (item.id !== buff.id) return item;
                        if (event.target.checked) return { ...item, ifThen: item.ifThen ?? { conditionStat: "HP", operator: ">", threshold: "12000", stepSize: "500", bonusPerStep: "4", maxBonus: "60" } };
                        return { ...item, ifThen: undefined };
                      }))} /><span>ADD AN IF / THEN CONDITION</span></label>
                      {buff.ifThen && <div className="custom-ability-if-then">
                        <strong>IF</strong>
                        <label>STAT<Select value={buff.ifThen.conditionStat} onChange={(event) => setCustomAgentAbilityBuffs((previous) => previous.map((item) => item.id === buff.id && item.ifThen ? { ...item, ifThen: { ...item.ifThen, conditionStat: event.target.value } } : item))}>{["HP", "ATK", "DEF", "Impact", "Crit Rate", "Crit DMG", "Anomaly Proficiency", "Anomaly Mastery"].map((stat) => <option key={stat} value={stat}>{stat}</option>)}</Select></label>
                        <label>IS<Select value={buff.ifThen.operator} onChange={(event) => setCustomAgentAbilityBuffs((previous) => previous.map((item) => item.id === buff.id && item.ifThen ? { ...item, ifThen: { ...item.ifThen, operator: event.target.value as CustomAbilityIfThen["operator"] } } : item))}><option value=">">Greater than</option><option value=">=">At least</option><option value="<">Less than</option><option value="<=">At most</option><option value="=">Exactly</option></Select></label>
                        <label>THRESHOLD<NumberStepper type="number" step="1" value={buff.ifThen.threshold} onChange={(event) => setCustomAgentAbilityBuffs((previous) => previous.map((item) => item.id === buff.id && item.ifThen ? { ...item, ifThen: { ...item.ifThen, threshold: event.target.value } } : item))} /></label>
                        <strong>THEN</strong>
                        <label>EVERY THIS MUCH BEYOND THRESHOLD<NumberStepper type="number" min="0" step="1" value={buff.ifThen.stepSize} onChange={(event) => setCustomAgentAbilityBuffs((previous) => previous.map((item) => item.id === buff.id && item.ifThen ? { ...item, ifThen: { ...item.ifThen, stepSize: event.target.value } } : item))} /></label>
                        <label>ADD TO {buff.stat}<NumberStepper type="number" min="0" step="0.1" value={buff.ifThen.bonusPerStep} onChange={(event) => setCustomAgentAbilityBuffs((previous) => previous.map((item) => item.id === buff.id && item.ifThen ? { ...item, ifThen: { ...item.ifThen, bonusPerStep: event.target.value } } : item))} /></label>
                        <label>MAXIMUM {buff.stat} BONUS<NumberStepper type="number" min="0" step="0.1" value={buff.ifThen.maxBonus} onChange={(event) => setCustomAgentAbilityBuffs((previous) => previous.map((item) => item.id === buff.id && item.ifThen ? { ...item, ifThen: { ...item.ifThen, maxBonus: event.target.value } } : item))} /></label>
                        <small>Uses the character’s pre-combat stat. The buff value is calculated from each completed step, up to the maximum, and updates in Team → Character Buffs.</small>
                      </div>}
                    </div>)}
                    <button type="button" className="outline-button custom-ability-add" onClick={() => setCustomAgentAbilityBuffs((previous) => [...previous, newCustomAbilityBuff()])}>+ ADD BUFF</button>
                  </div>
                </div>}
                <label className="custom-agent-void-hunter"><input type="checkbox" checked={customAgentHasEtherVeil} onChange={(event) => setCustomAgentHasEtherVeil(event.target.checked)} /><span>CAN THIS CHARACTER CREATE AN ETHER VEIL?</span></label>
                {customAgentHasEtherVeil && <div className="custom-ether-veil-fields">
                  <label>WHAT DOES THIS ETHER VEIL DO?<textarea value={customAgentEtherVeilDescription} onChange={(event) => setCustomAgentEtherVeilDescription(event.target.value)} placeholder="Describe the Veil's effect" rows={3} /></label>
                  <div className="custom-veil-buffs">
                    <strong>VEIL BUFFS</strong>
                    {customAgentEtherVeilBuffs.map((buff, index) => <div className="custom-veil-buff" key={buff.id}>
                      <strong>BUFF {index + 1}</strong>
                      <label>BUFF NAME<input value={buff.name} onChange={(event) => setCustomAgentEtherVeilBuffs((previous) => previous.map((item) => item.id === buff.id ? { ...item, name: event.target.value } : item))} placeholder="e.g. Squad ATK bonus" /></label>
                      <label>BUFF STAT<Select value={buff.stat} onChange={(event) => setCustomAgentEtherVeilBuffs((previous) => previous.map((item) => item.id === buff.id ? { ...item, stat: event.target.value } : item))}>{teamBuffStatOptions.map((stat) => <option key={stat} value={stat}>{stat}</option>)}</Select></label>
                      {!buff.ifThen && <label>BUFF VALUE<NumberStepper type="number" step="0.1" value={buff.value} onChange={(event) => setCustomAgentEtherVeilBuffs((previous) => previous.map((item) => item.id === buff.id ? { ...item, value: event.target.value } : item))} /></label>}
                      <label className="custom-agent-void-hunter"><input type="checkbox" checked={Boolean(buff.ifThen)} onChange={(event) => setCustomAgentEtherVeilBuffs((previous) => previous.map((item) => {
                        if (item.id !== buff.id) return item;
                        if (event.target.checked) return { ...item, ifThen: item.ifThen ?? { conditionStat: "HP", operator: ">", threshold: "12000", stepSize: "500", bonusPerStep: "4", maxBonus: "60" } };
                        return { ...item, ifThen: undefined };
                      }))} /><span>ADD AN IF / THEN CONDITION</span></label>
                      {buff.ifThen && <div className="custom-ability-if-then">
                        <strong>IF</strong>
                        <label>STAT<Select value={buff.ifThen.conditionStat} onChange={(event) => setCustomAgentEtherVeilBuffs((previous) => previous.map((item) => item.id === buff.id && item.ifThen ? { ...item, ifThen: { ...item.ifThen, conditionStat: event.target.value } } : item))}>{["HP", "ATK", "DEF", "Impact", "Crit Rate", "Crit DMG", "Anomaly Proficiency", "Anomaly Mastery"].map((stat) => <option key={stat} value={stat}>{stat}</option>)}</Select></label>
                        <label>IS<Select value={buff.ifThen.operator} onChange={(event) => setCustomAgentEtherVeilBuffs((previous) => previous.map((item) => item.id === buff.id && item.ifThen ? { ...item, ifThen: { ...item.ifThen, operator: event.target.value as CustomAbilityIfThen["operator"] } } : item))}><option value=">">Greater than</option><option value=">=">At least</option><option value="<">Less than</option><option value="<=">At most</option><option value="=">Exactly</option></Select></label>
                        <label>THRESHOLD<NumberStepper type="number" step="1" value={buff.ifThen.threshold} onChange={(event) => setCustomAgentEtherVeilBuffs((previous) => previous.map((item) => item.id === buff.id && item.ifThen ? { ...item, ifThen: { ...item.ifThen, threshold: event.target.value } } : item))} /></label>
                        <strong>THEN</strong>
                        <label>EVERY THIS MUCH BEYOND THRESHOLD<NumberStepper type="number" min="0" step="1" value={buff.ifThen.stepSize} onChange={(event) => setCustomAgentEtherVeilBuffs((previous) => previous.map((item) => item.id === buff.id && item.ifThen ? { ...item, ifThen: { ...item.ifThen, stepSize: event.target.value } } : item))} /></label>
                        <label>ADD TO {buff.stat}<NumberStepper type="number" min="0" step="0.1" value={buff.ifThen.bonusPerStep} onChange={(event) => setCustomAgentEtherVeilBuffs((previous) => previous.map((item) => item.id === buff.id && item.ifThen ? { ...item, ifThen: { ...item.ifThen, bonusPerStep: event.target.value } } : item))} /></label>
                        <label>MAXIMUM {buff.stat} BONUS<NumberStepper type="number" min="0" step="0.1" value={buff.ifThen.maxBonus} onChange={(event) => setCustomAgentEtherVeilBuffs((previous) => previous.map((item) => item.id === buff.id && item.ifThen ? { ...item, ifThen: { ...item.ifThen, maxBonus: event.target.value } } : item))} /></label>
                        <small>Uses the character’s pre-combat stat. The Veil buff is calculated from each completed step, up to the maximum, and updates in Team → Character Buffs.</small>
                      </div>}
                      <button type="button" className="custom-ability-remove" onClick={() => setCustomAgentEtherVeilBuffs((previous) => previous.filter((item) => item.id !== buff.id))}>REMOVE BUFF</button>
                    </div>)}
                    <button type="button" className="outline-button custom-ability-add" onClick={() => setCustomAgentEtherVeilBuffs((previous) => [...previous, newCustomAbilityBuff()])}>+ ADD VEIL BUFF</button>
                  </div>
                </div>}
                <div className="custom-agent-aftershock">
                  <label>DOES THIS CHARACTER HAVE AN AFTERSHOCK?</label>
                  <div>
                    <button type="button" className={customAgentHasAftershock ? "selected" : "outline-button"} aria-pressed={customAgentHasAftershock} onClick={() => setCustomAgentHasAftershock(true)}>YES</button>
                    <button type="button" className={!customAgentHasAftershock ? "selected" : "outline-button"} aria-pressed={!customAgentHasAftershock} onClick={() => setCustomAgentHasAftershock(false)}>NO</button>
                  </div>
                </div>
                <div className="custom-agent-actions">
                  <button
                    className="green-button"
                    onClick={addCustomAgent}
                  >
                    {editingCustomAgentId ? "SAVE CHANGES" : "ADD AGENT"}
                  </button>
                  <button
                    className="outline-button"
                    onClick={() => {
                      setShowCustomAgent(false);
                      setCustomAgent("");
                      setCustomAgentRank("S");
                      setCustomAgentSpecialty("Attack");
                      setCustomAgentElement("Physical");
                      setCustomAgentFaction("Unknown");
                      setCustomAgentFactionName("");
                      setCustomAgentHasAdditionalAbility(false);
                      setCustomAgentAbilityTriggers([{ condition: "anyTeammate" }]);
                      setCustomAgentAbilityEffectName("");
                      setCustomAgentAbilityBuffs([newCustomAbilityBuff()]);
                      setCustomAgentAbilitySelfOnly(true);
                      setCustomAgentSpecialElementName("");
                      setCustomAgentPortrait("");
                      setCustomAgentHasAftershock(false);
                      setCustomAgentHasEtherVeil(false);
                      setCustomAgentEtherVeilDescription("");
                      setCustomAgentEtherVeilBuffs([]);
                      setCustomAgentIsVoidHunter(false);
                      setCustomAgentBaseStats(blankCustomAgentBaseStats());
                      setCustomAgentBaseBuffs([]);
                      setEditingCustomAgentId(null);
                    }}
                  >
                    CANCEL
                  </button>
                </div>
                <p className="muted-note">
                  Custom agents start with blank stats. You can fill them in
                  from the Damage Calculator.
                </p>
              </div>
            )}

            {visibleAgents.length > 0 ? (
              <div className="database-grid">
                {visibleAgents.map((agent) => (
                  <button
                    className="database-agent"
                    key={agent.id}
                    aria-label={`Select ${agent.name} for the Damage Calculator`}
                    onClick={() => {
                      selectAgent(agent.name);
                      setActivePage("Damage Calculator");
                      showActionToast(`${agent.name} selected for Damage Calculator`);
                    }}
                  >
                    <span className="database-portrait">
                      {agent.portrait ? (
                        <img src={agent.portrait} alt={agent.name} />
                      ) : (
                        "✦"
                      )}
                    </span>
                    <strong>{agent.name}</strong>
                    <small>{agent.specialElementName ? `${agent.specialElementName} (${agent.element})` : agent.element} / {agent.specialty}</small>
                    {agent.faction && <small className="database-faction" style={{ color: factionColorFor(agent.faction) }}>{factionDisplayName(agent.faction)}</small>}
                    {agent.rank && <span className={`agent-rank-badge agent-rank-${agent.rank.toLowerCase()}`}>{agent.rank}-RANK</span>}{isEtherVeilProvider(agent.name) && <span className="agent-tag agent-tag-ether-veil">ETHER VEIL</span>}{(agent.isVoidHunter || voidHunterAgentNames.has(agent.name)) && <span className="agent-tag agent-tag-void-hunter">VOID HUNTER</span>}{grandmasterAgentNames.has(agent.name) && <span className="agent-tag agent-tag-grandmaster">GRANDMASTER</span>}{agent.specialty !== "Armorer" && (aftershockAgentNames.has(agent.name) || Boolean(agent.hasAftershock)) && <span className="agent-tag agent-tag-aftershock">AFTERSHOCK</span>}
                    {agent.isCustom && (
                      <span className="custom-label">CUSTOM</span>
                    )}
                    <span role="button" tabIndex={0} aria-pressed={isFavorite("agent", agent.id)} aria-label={`${isFavorite("agent", agent.id) ? "Unfavorite" : "Favorite"} ${agent.name}`} title={isFavorite("agent", agent.id) ? "Remove from favorites" : "Add to favorites"} className={`card-action favorite-star ${isFavorite("agent", agent.id) ? "is-favorite" : ""}`} onClick={(event) => { event.stopPropagation(); toggleFavorite("agent", agent.id, agent.name); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.stopPropagation(); toggleFavorite("agent", agent.id, agent.name); } }}>★</span>
                    {agent.isCustom && <span role="button" tabIndex={0} className="card-action custom-agent-edit" onClick={(event) => { event.stopPropagation(); editCustomAgent(agent); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.stopPropagation(); editCustomAgent(agent); } }}>EDIT AGENT</span>}{agent.isCustom && <span role="button" tabIndex={0} className="card-action custom-agent-delete custom-agent-delete-action" onClick={(event) => { event.stopPropagation(); setPendingDeleteCustomAgent(agent); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.stopPropagation(); setPendingDeleteCustomAgent(agent); } }}>DELETE AGENT</span>}
                    <span className="card-action">OPEN AGENT →</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="empty-database">
                <span>✦</span>
                <h3>No agents in this class yet.</h3>
                <p>
                  Add a custom agent or choose another class to see more
                  entries.
                </p>
              </div>
            )}
          </section>
        ) : activePage === "W-Engines" ? (
          <section className="panel database-page">
            <div className="database-heading">
              <div>
                <div className="section-kicker">EQUIPMENT COLLECTION</div>
                <h2>W-Engine Database</h2>
                <p className="muted-note">
                  {visibleWEngines.length} W-Engines shown · {allWEngines.length} in the catalog. Choose an engine to equip it in the calculator.
                </p>
              </div>
              <div className="database-heading-actions">
              <button className="outline-button" onClick={() => { setShowCustomWEngineForm((open) => !open); setEditingCustomWEngineId(null); setCustomWEngineDraft({ name: "", rank: "A", specialty: "Attack", exclusiveAgent: "", mainStat: "ATK", mainLv60: "", subStat: "Crit Rate", subLv60: "", imageUrl: "", notes: "", buffs: [] }); }}>{showCustomWEngineForm ? "CANCEL CUSTOM W-ENGINE" : "+ CUSTOM W-ENGINE"}</button>
              <a
                className="green-button engine-source-button"
                href="https://zzz.gachabase.net/w-engines/release/3.4.0?lang=en-US"
                target="_blank"
                rel="noreferrer"
              >
                OPEN GACHABASE CATALOG ↗
              </a>
              </div>
            </div>

            {showCustomWEngineForm && <section className="custom-equipment-form">
              <h3>{editingCustomWEngineId ? "EDIT CUSTOM W-ENGINE" : "ADD CUSTOM W-ENGINE"}</h3>
              <div className="custom-equipment-grid">
                <label>NAME<input value={customWEngineDraft.name} onChange={(event) => setCustomWEngineDraft((draft) => ({ ...draft, name: event.target.value }))} /></label>
                <label>RANK<Select value={customWEngineDraft.rank} onChange={(event) => setCustomWEngineDraft((draft) => ({ ...draft, rank: event.target.value as WEngine["rank"] }))}>{["S", "A", "B"].map((rank) => <option key={rank} value={rank}>{rank}-Rank</option>)}</Select></label>
                <label>SPECIALTY<Select value={customWEngineDraft.specialty} onChange={(event) => setCustomWEngineDraft((draft) => ({ ...draft, specialty: event.target.value }))}>{["Attack", "Anomaly", "Stun", "Support", "Defense", "Rupture", "Armorer"].map((specialty) => <option key={specialty}>{specialty}</option>)}</Select></label>
                <label>SIGNATURE AGENT<Select value={customWEngineDraft.exclusiveAgent} onChange={(event) => setCustomWEngineDraft((draft) => ({ ...draft, exclusiveAgent: event.target.value }))}><option value="">N/A</option>{customAgents.filter((agent) => agent.specialty === customWEngineDraft.specialty).map((agent) => <option key={agent.id || agent.name} value={agent.name}>{agent.name}</option>)}</Select></label>
                <label>NOTES<textarea rows={2} value={customWEngineDraft.notes} onChange={(event) => setCustomWEngineDraft((draft) => ({ ...draft, notes: event.target.value }))} placeholder="Add W-Engine notes or effect details" /></label>
                <label>MAIN STAT<Select value={customWEngineDraft.mainStat} onChange={(event) => setCustomWEngineDraft((draft) => ({ ...draft, mainStat: event.target.value }))}>{["ATK", "HP", "DEF"].map((stat) => <option key={stat}>{stat}</option>)}</Select></label>
                <label>MAIN STAT VALUE<input type="number" min="0" step="1" value={customWEngineDraft.mainLv60} onChange={(event) => setCustomWEngineDraft((draft) => ({ ...draft, mainLv60: event.target.value }))} /></label>
                <label>SUB STAT<Select value={customWEngineDraft.subStat} onChange={(event) => setCustomWEngineDraft((draft) => ({ ...draft, subStat: event.target.value }))}>{["Crit Rate", "Crit DMG", "ATK", "DEF", "HP", "Impact", "Anomaly Proficiency", "Anomaly Mastery", "Energy Regen", "PEN", "PEN Ratio"].map((stat) => <option key={stat}>{stat}</option>)}</Select></label>
                <label>SUB STAT VALUE<input type="number" min="0" step="0.1" value={customWEngineDraft.subLv60} onChange={(event) => setCustomWEngineDraft((draft) => ({ ...draft, subLv60: event.target.value }))} /></label>
                <label>ICON IMAGE<input id="custom-wengine-image" type="file" accept="image/*" onChange={(event) => { const file = event.target.files?.[0]; if (file) readCatalogIcon(file, (imageUrl) => setCustomWEngineDraft((draft) => ({ ...draft, imageUrl }))); }} />{customWEngineDraft.imageUrl && <span className="custom-item-image-preview"><img src={customWEngineDraft.imageUrl} alt="Custom W-Engine preview" /><button type="button" className="outline-button" onClick={(event) => { event.preventDefault(); setCustomWEngineDraft((draft) => ({ ...draft, imageUrl: "" })); const input = document.getElementById("custom-wengine-image") as HTMLInputElement | null; if (input) input.value = ""; }}>REMOVE IMAGE</button></span>}</label>
              </div>
              <div className="custom-buff-editor"><strong>W-ENGINE BUFFS</strong>{customWEngineDraft.buffs.map((buff, index) => <div className="custom-buff-row" key={index}><Select aria-label={`W-Engine buff ${index + 1} stat`} value={buff.stat} onChange={(event) => setCustomWEngineDraft((draft) => ({ ...draft, buffs: draft.buffs.map((item, row) => row === index ? { ...item, stat: event.target.value } : item) }))}>{customBuffStatOptions.map((stat) => <option key={stat}>{stat}</option>)}</Select><input aria-label={`W-Engine buff ${index + 1} value`} type="number" step="0.1" value={buff.value} onChange={(event) => setCustomWEngineDraft((draft) => ({ ...draft, buffs: draft.buffs.map((item, row) => row === index ? { ...item, value: event.target.value } : item) }))} /><button className="outline-button" onClick={() => setCustomWEngineDraft((draft) => ({ ...draft, buffs: draft.buffs.filter((_, row) => row !== index) }))}>REMOVE</button></div>)}<button className="outline-button" onClick={() => setCustomWEngineDraft((draft) => ({ ...draft, buffs: [...draft.buffs, { stat: "ATK%", value: "" }] }))}>+ ADD BUFF</button></div>
              <div className="custom-equipment-actions"><button className="green-button" onClick={addCustomWEngine}>{editingCustomWEngineId ? "SAVE CHANGES" : "ADD W-ENGINE"}</button><button className="outline-button" onClick={() => { setShowCustomWEngineForm(false); setEditingCustomWEngineId(null); setCustomWEngineDraft({ name: "", rank: "A", specialty: "Attack", exclusiveAgent: "", mainStat: "ATK", mainLv60: "", subStat: "Crit Rate", subLv60: "", imageUrl: "", notes: "", buffs: [] }); }}>CANCEL</button></div>
            </section>}

            <div className="engine-filter-row">
              <input value={engineSearch} onChange={(event) => setEngineSearch(event.target.value)} placeholder="Search W-Engines or exclusive agents" aria-label="Search W-Engines" />
              <Select value={engineRank} onChange={(event) => setEngineRank(event.target.value as "All" | "S" | "A" | "B")} aria-label="Filter by rarity">
                {["All", "S", "A", "B"].map((rank) => <option key={rank} value={rank}>{rank === "All" ? "All rarities" : `${rank}-Rank`}</option>)}
              </Select>
              <Select value={engineSpecialty} onChange={(event) => setEngineSpecialty(event.target.value)} aria-label="Filter by specialty">
                {["All", ...Array.from(new Set(allWEngines.map((item) => item.specialty)))].map((specialty) => <option key={specialty} value={specialty}>{specialty === "All" ? "All specialties" : specialty}</option>)}
              </Select>
              <Select value={engineExclusiveAgent} onChange={(event) => setEngineExclusiveAgent(event.target.value)} aria-label="Filter W-Engines by signature agent">
                {["All", "None", ...Array.from(new Set(allWEngines.map((item) => item.exclusiveAgent).filter(Boolean))).sort()].map((name) => <option key={name} value={name}>{name === "All" ? "All signature agents" : name === "None" ? "No signature agent" : name}</option>)}
              </Select>
              <Select value={engineMainStat} onChange={(event) => setEngineMainStat(event.target.value)} aria-label="Filter W-Engines by main stat">
                {["All", ...Array.from(new Set(allWEngines.map((item) => item.mainStat))).sort()].map((stat) => <option key={stat} value={stat}>{stat === "All" ? "All main stats" : stat}</option>)}
              </Select>
              <button type="button" className="outline-button engine-reset" onClick={() => setEngineReleaseSort((value) => value === "newest" ? "oldest" : "newest")}>{engineReleaseSort === "newest" ? "NEWEST RELEASE ↓" : "OLDEST RELEASE ↑"}</button>
              <button type="button" className={`outline-button engine-reset favorites-only-toggle ${engineFavoritesOnly ? "is-on" : ""}`} aria-pressed={engineFavoritesOnly} onClick={() => setEngineFavoritesOnly((value) => !value)}>★ FAVORITES ONLY</button>
              <button type="button" className={`outline-button engine-reset favorites-only-toggle ${engineFavoritesFirst ? "is-on" : ""}`} aria-pressed={engineFavoritesFirst} onClick={() => setEngineFavoritesFirst((value) => !value)}>★ FAVORITES FIRST</button>
              <button type="button" className="outline-button engine-reset" onClick={() => { setEngineSearch(""); setEngineRank("All"); setEngineSpecialty("All"); setEngineExclusiveAgent("All"); setEngineMainStat("All"); setEngineFavoritesOnly(false); }}>
                CLEAR FILTERS
              </button>
            </div>

            {visibleWEngines.length ? (
              <div className="database-grid engine-grid">
                {visibleWEngines.map((item) => (
                  <button className={`database-agent engine-card ${engine === item.name ? "engine-selected" : ""}`} key={item.id} onClick={() => selectWEngine(item.name)}>
                    <span className={`engine-rank rank-${item.rank}`}>{item.rank}</span>
                    <span className="engine-portrait">
                      {item.imageUrl ? <img src={item.imageUrl} alt={`${item.name} W-Engine`} loading="lazy" /> : <span aria-hidden="true">⚔</span>}
                    </span>
                    <strong>{item.name}</strong>
                    {item.id.startsWith("custom-") && <span className="custom-label">CUSTOM</span>}
                    <span role="button" tabIndex={0} aria-pressed={isFavorite("wengine", item.id)} aria-label={`${isFavorite("wengine", item.id) ? "Unfavorite" : "Favorite"} ${item.name}`} title={isFavorite("wengine", item.id) ? "Remove from favorites" : "Add to favorites"} className={`card-action favorite-star ${isFavorite("wengine", item.id) ? "is-favorite" : ""}`} onClick={(event) => { event.stopPropagation(); toggleFavorite("wengine", item.id, item.name); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.stopPropagation(); toggleFavorite("wengine", item.id, item.name); } }}>★</span>
                    <small>{item.specialty}{item.exclusiveAgent ? ` · Signature for ${item.exclusiveAgent}` : " · No signature agent listed"}</small>
                    {wEnginePassiveDescriptions[item.name] && <small className="engine-card-passive">{wEnginePassiveDescriptions[item.name]}</small>}
                    {item.customBuffs?.length ? <small className="engine-card-passive">{item.customBuffs.map((buff) => `${buff.stat} +${buff.value}`).join(" · ")}</small> : null}
                    {item.notes && <small className="engine-card-passive">{item.notes}</small>}
                    <small>Lv. 60: {item.mainStat} {item.mainLv60}</small>
                    <small>{item.subStat} {item.subLv60}</small>
                    {item.id.startsWith("custom-") && <><span role="button" tabIndex={0} className="card-action custom-agent-edit" onClick={(event) => { event.stopPropagation(); setEditingCustomWEngineId(item.id); setCustomWEngineDraft({ name: item.name, rank: item.rank, specialty: item.specialty, exclusiveAgent: item.exclusiveAgent, mainStat: item.mainStat, mainLv60: item.mainLv60, subStat: item.subStat, subLv60: item.subLv60, imageUrl: item.imageUrl ?? "", notes: item.notes ?? "", buffs: item.customBuffs ?? [] }); setShowCustomWEngineForm(true); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.stopPropagation(); setEditingCustomWEngineId(item.id); setCustomWEngineDraft({ name: item.name, rank: item.rank, specialty: item.specialty, exclusiveAgent: item.exclusiveAgent, mainStat: item.mainStat, mainLv60: item.mainLv60, subStat: item.subStat, subLv60: item.subLv60, imageUrl: item.imageUrl ?? "", notes: item.notes ?? "", buffs: item.customBuffs ?? [] }); setShowCustomWEngineForm(true); } }}>EDIT W-ENGINE</span><span role="button" tabIndex={0} className="card-action custom-agent-delete custom-agent-delete-action" onClick={(event) => { event.stopPropagation(); setPendingDeleteCustomWEngine(item); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.stopPropagation(); setPendingDeleteCustomWEngine(item); } }}>DELETE W-ENGINE</span></>}
                    <span className="card-action">{engine === item.name ? "EQUIPPED ✓" : "EQUIP W-ENGINE →"}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="empty-database"><span>⚙</span><h3>No W-Engines match those filters.</h3><p>Try another name, rarity, or specialty.</p></div>
            )}
            <p className="muted-note">Level 60 base stats and secondary stats are shown for reference. Supported team passives from the selected W-Engine are included automatically in damage estimates.</p>
          </section>
        ) : activePage === "Disc Drives" ? (
          <section className="panel database-page">
            <div className="database-heading">
              <div>
                <div className="section-kicker">EQUIPMENT COLLECTION</div>
                <h2>Drive Disc Database</h2>
                <p className="muted-note">{visibleDiscDrives.length} sets shown · {allDiscDrives.length} in the Gachabase 3.4.0 catalog. {discSetAssignmentMode === "Manual" ? `Choose a set for slot ${activeDiscSetGroup + 1}.` : `Choose a set for group ${activeDiscSetGroup + 1}.`}</p>
              </div>
              <div className="database-heading-actions"><button className="outline-button" onClick={() => { setShowCustomDiscDriveForm((open) => !open); setEditingCustomDiscDriveId(null); setCustomDiscDriveDraft({ name: "", category: "ATK", twoPieceEffect: "", fourPieceEffect: "", imageUrl: "", twoPieceBuffs: [], fourPieceBuffs: [] }); }}>{showCustomDiscDriveForm ? "CANCEL CUSTOM SET" : "+ CUSTOM DRIVE DISC"}</button><a className="green-button engine-source-button" href="https://zzz.gachabase.net/drive-discs/release/3.4.0?lang=en-US" target="_blank" rel="noreferrer">OPEN GACHABASE CATALOG ↗</a></div>
            </div>

            {showCustomDiscDriveForm && <section className="custom-equipment-form">
              <h3>{editingCustomDiscDriveId ? "EDIT CUSTOM DRIVE DISC SET" : "ADD CUSTOM DRIVE DISC SET"}</h3>
              <div className="custom-equipment-grid">
                <label>SET NAME<input value={customDiscDriveDraft.name} onChange={(event) => setCustomDiscDriveDraft((draft) => ({ ...draft, name: event.target.value }))} /></label>
                <label>4-PIECE EFFECT<textarea value={customDiscDriveDraft.fourPieceEffect} onChange={(event) => setCustomDiscDriveDraft((draft) => ({ ...draft, fourPieceEffect: event.target.value }))} rows={2} /></label>
                <label>ICON IMAGE<input id="custom-disc-image" type="file" accept="image/*" onChange={(event) => { const file = event.target.files?.[0]; if (file) readCatalogIcon(file, (imageUrl) => setCustomDiscDriveDraft((draft) => ({ ...draft, imageUrl }))); }} />{customDiscDriveDraft.imageUrl && <span className="custom-item-image-preview"><img src={customDiscDriveDraft.imageUrl} alt="Custom Drive Disc preview" /><button type="button" className="outline-button" onClick={(event) => { event.preventDefault(); setCustomDiscDriveDraft((draft) => ({ ...draft, imageUrl: "" })); const input = document.getElementById("custom-disc-image") as HTMLInputElement | null; if (input) input.value = ""; }}>REMOVE IMAGE</button></span>}</label>
              </div>
              <div className="custom-category-auto">
                <label>BONUS CATEGORY<Select value={customDiscDriveDraft.category} onChange={(event) => setCustomDiscDriveDraft((draft) => ({ ...draft, category: event.target.value }))}>{Array.from(new Set(allDiscDrives.map((item) => item.category))).map((category) => <option key={category}>{category}</option>)}</Select></label>
                <p><strong>AUTOMATIC 2-PIECE EFFECT</strong><span>{driveTwoPieceCategoryEffects[customDiscDriveDraft.category]?.description ?? `${customDiscDriveDraft.category} bonus`}</span></p>
              </div>
              <div className="custom-buff-editor"><strong>4-PIECE BUFFS</strong>{customDiscDriveDraft.fourPieceBuffs.map((buff, index) => <div className="custom-buff-row" key={index}><Select aria-label={`4-piece buff ${index + 1} stat`} value={buff.stat} onChange={(event) => setCustomDiscDriveDraft((draft) => ({ ...draft, fourPieceBuffs: draft.fourPieceBuffs.map((item, row) => row === index ? { ...item, stat: event.target.value } : item) }))}>{customBuffStatOptions.map((stat) => <option key={stat}>{stat}</option>)}</Select><input aria-label={`4-piece buff ${index + 1} value`} type="number" step="0.1" value={buff.value} onChange={(event) => setCustomDiscDriveDraft((draft) => ({ ...draft, fourPieceBuffs: draft.fourPieceBuffs.map((item, row) => row === index ? { ...item, value: event.target.value } : item) }))} /><button className="outline-button" onClick={() => setCustomDiscDriveDraft((draft) => ({ ...draft, fourPieceBuffs: draft.fourPieceBuffs.filter((_, row) => row !== index) }))}>REMOVE</button></div>)}<button className="outline-button" onClick={() => setCustomDiscDriveDraft((draft) => ({ ...draft, fourPieceBuffs: [...draft.fourPieceBuffs, { stat: "ATK%", value: "" }] }))}>+ ADD BUFF</button></div>
              <div className="custom-equipment-actions"><button className="green-button" onClick={addCustomDiscDrive}>{editingCustomDiscDriveId ? "SAVE CHANGES" : "ADD DRIVE DISC SET"}</button><button className="outline-button" onClick={() => { setShowCustomDiscDriveForm(false); setEditingCustomDiscDriveId(null); setCustomDiscDriveDraft({ name: "", category: "ATK", twoPieceEffect: "", fourPieceEffect: "", imageUrl: "", twoPieceBuffs: [], fourPieceBuffs: [] }); }}>CANCEL</button></div>
            </section>}

            <div className="engine-filter-row disc-filter-row">
              <input value={discSearch} onChange={(event) => setDiscSearch(event.target.value)} placeholder="Search sets or bonuses" aria-label="Search Drive Disc sets" />
              <Select value={discCategory} onChange={(event) => setDiscCategory(event.target.value)} aria-label="Filter Drive Disc sets by bonus type">
                {["All", ...Array.from(new Set(allDiscDrives.map((item) => item.category)))].map((category) => <option key={category} value={category}>{category === "All" ? "All bonus types" : category}</option>)}
              </Select>
              <Select value={discOriginFilter} onChange={(event) => setDiscOriginFilter(event.target.value as typeof discOriginFilter)} aria-label="Filter Drive Disc sets by source">
                <option value="All">All set sources</option><option value="Built-in">Built-in sets</option><option value="Custom">Custom sets</option>
              </Select>
              <Select value={String(activeDiscSetGroup)} onChange={(event) => setActiveDiscSetGroup(Number(event.target.value))} aria-label="Choose Drive Disc set group">
                {Array.from({ length: discSetGroupCount }, (_, index) => <option key={index} value={index}>{discSetAssignmentMode === "Manual" ? `Slot ${index + 1}` : `${discSetMode === "4+2" && index === 0 ? "4-piece set" : "2-piece set"} ${index + 1}`}</option>)}
              </Select>
              <button type="button" className="outline-button engine-reset" onClick={() => setDiscReleaseSort((value) => value === "newest" ? "oldest" : "newest")}>{discReleaseSort === "newest" ? "NEWEST RELEASE ↓" : "OLDEST RELEASE ↑"}</button>
              <button type="button" className={`outline-button engine-reset favorites-only-toggle ${discFavoritesOnly ? "is-on" : ""}`} aria-pressed={discFavoritesOnly} onClick={() => setDiscFavoritesOnly((value) => !value)}>★ FAVORITES ONLY</button>
              <button type="button" className={`outline-button engine-reset favorites-only-toggle ${discFavoritesFirst ? "is-on" : ""}`} aria-pressed={discFavoritesFirst} onClick={() => setDiscFavoritesFirst((value) => !value)}>★ FAVORITES FIRST</button>
              <button className="outline-button engine-reset" onClick={() => { setDiscSearch(""); setDiscCategory("All"); setDiscOriginFilter("All"); setDiscFavoritesOnly(false); }}>CLEAR FILTERS</button>
            </div>

            {visibleDiscDrives.length ? (
              <div className="database-grid disc-grid">
                {visibleDiscDrives.map((item) => (
                  <button className={`database-agent disc-card ${discSelections[activeDiscSetGroup] === item.name ? "engine-selected" : ""}`} key={item.id} onClick={() => equipDiscDrive(item.name)}>
                    <span className="disc-portrait">{item.imageUrl ? <img src={item.imageUrl} alt={`${item.name} Drive Disc set`} loading="lazy" /> : <span aria-hidden="true">◉</span>}</span>
                    <strong>{item.name}</strong>
                    {item.id.startsWith("custom-") && <span className="custom-label">CUSTOM</span>}
                    <span role="button" tabIndex={0} aria-pressed={isFavorite("disc", item.id)} aria-label={`${isFavorite("disc", item.id) ? "Unfavorite" : "Favorite"} ${item.name}`} title={isFavorite("disc", item.id) ? "Remove from favorites" : "Add to favorites"} className={`card-action favorite-star ${isFavorite("disc", item.id) ? "is-favorite" : ""}`} onClick={(event) => { event.stopPropagation(); toggleFavorite("disc", item.id, item.name); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.stopPropagation(); toggleFavorite("disc", item.id, item.name); } }}>★</span>
                    <small>{item.category}</small>
                    <span className="disc-bonus"><b>2-PIECE</b>{item.twoPieceBonus}{item.twoPieceBuffs?.length ? ` · ${item.twoPieceBuffs.map((buff) => `${buff.stat} +${buff.value}`).join(" · ")}` : ""}</span>
                    <span className="disc-bonus"><b>4-PIECE</b>{item.fourPieceBonus}{item.fourPieceBuffs?.length ? ` · ${item.fourPieceBuffs.map((buff) => `${buff.stat} +${buff.value}`).join(" · ")}` : ""}</span>
                    {item.id.startsWith("custom-") && <><span role="button" tabIndex={0} className="card-action custom-agent-edit" onClick={(event) => { event.stopPropagation(); setEditingCustomDiscDriveId(item.id); setCustomDiscDriveDraft({ name: item.name, category: item.category, twoPieceEffect: item.twoPieceEffect ?? "", fourPieceEffect: item.fourPieceEffect ?? item.fourPieceBonus, imageUrl: item.imageUrl ?? "", twoPieceBuffs: item.twoPieceBuffs ?? [], fourPieceBuffs: item.fourPieceBuffs ?? [] }); setShowCustomDiscDriveForm(true); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.stopPropagation(); setEditingCustomDiscDriveId(item.id); setCustomDiscDriveDraft({ name: item.name, category: item.category, twoPieceEffect: item.twoPieceEffect ?? "", fourPieceEffect: item.fourPieceEffect ?? item.fourPieceBonus, imageUrl: item.imageUrl ?? "", twoPieceBuffs: item.twoPieceBuffs ?? [], fourPieceBuffs: item.fourPieceBuffs ?? [] }); setShowCustomDiscDriveForm(true); } }}>EDIT DRIVE DISC</span><span role="button" tabIndex={0} className="card-action custom-agent-delete custom-agent-delete-action" onClick={(event) => { event.stopPropagation(); setPendingDeleteCustomDiscDrive(item); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.stopPropagation(); setPendingDeleteCustomDiscDrive(item); } }}>DELETE DRIVE DISC</span></>}
                    <span className="card-action">{discSelections[activeDiscSetGroup] === item.name ? (discSetAssignmentMode === "Manual" ? "SELECTED FOR THIS SLOT" : "SELECTED FOR THIS GROUP") : discSetAssignmentMode === "Manual" ? `SELECT FOR SLOT ${activeDiscSetGroup + 1} →` : `SELECT FOR ${activeDiscGroupPieces}-PIECE GROUP →`}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="empty-database"><span>◉</span><h3>No Drive Disc sets match those filters.</h3><p>Try another set name or bonus type.</p></div>
            )}
            <p className="muted-note">Built-in set details are sourced from Gachabase. Custom set stat buffs apply when the matching 2-piece or 4-piece count is equipped; effect text is shown for reference.</p>
          </section>
        ) : activePage === "Enemies" ? (
          <EnemiesPage
            current={{ level: enemyLevel, element: enemyElement, defense: enemyDefense, resistance: enemyResistance }}
            onUse={(enemy, element) => { applyEnemy(enemy, element); setActivePage("Damage Calculator"); }}
          />
        ) : activePage === "Rotations" ? (
          <div className="rotation-page">
            <section className="welcome-row">
              <div><h2>Rotation Builder</h2><p>{rotationMode === "team" ? "Count every teammate’s actions together: one team total, team DPS, and each agent’s share. Pick an agent below to edit their actions." : "Build a character-specific action sequence and estimate its damage with the current calculator setup."}</p></div>
              <div className="rotation-mode-controls">
                <div className="rotation-mode-toggle" role="group" aria-label="Rotation calculation mode">
                  <button type="button" className={rotationMode === "single" ? "green-button" : "outline-button"} aria-pressed={rotationMode === "single"} onClick={() => setRotationMode("single")}>SINGLE CHARACTER</button>
                  <button type="button" className={rotationMode === "team" ? "green-button" : "outline-button"} aria-pressed={rotationMode === "team"} onClick={() => setRotationMode("team")}>TEAM</button>
                </div>
                <span className="tag">{rotationMode === "team" ? `Team · ${orderedRotationAgents.length} ${orderedRotationAgents.length === 1 ? "agent" : "agents"}` : `${currentAgent.name} · ${currentAgent.specialty}`}</span>
              </div>
            </section>

            {rotationMode === "team" && teamRotationSummary && <section className="panel team-rotation-summary">
              <div className="panel-heading"><div><div className="section-kicker">TEAM ROTATION</div><h3>Whole-team action sequence</h3></div><span className="tag">{teamRotationSummary.rows.length} {teamRotationSummary.rows.length === 1 ? "agent" : "agents"} · {teamRotationSummary.actions.length} {teamRotationSummary.actions.length === 1 ? "action" : "actions"}</span></div>
              <div className="team-rotation-summary-stats">
                <div className="team-rotation-stat"><span>TEAM ROTATION DAMAGE</span><strong>{Math.round(teamRotationSummary.totalDamage).toLocaleString()}</strong><small>Every agent’s actions added together</small></div>
                <label>TEAM ROTATION DURATION (SECONDS)<NumberStepper type="number" min="0" step="0.1" value={teamRotationDuration} onChange={(event) => setTeamRotationDuration(event.target.value)} placeholder="Enter time" /></label>
                <div className="team-rotation-stat"><span>TEAM DPS</span><strong>{teamRotationSummary.dps === null ? "Add duration" : Math.round(teamRotationSummary.dps).toLocaleString()}</strong><small>Team damage ÷ team duration</small></div>
              </div>
              {teamRotationSummary.rows.length === 0 ? <p className="muted-note">Choose an agent or build a team in Team Builder to start a team rotation.</p> : <>
                <div className="team-rotation-share-list">{teamRotationSummary.rows.map((row) => { const share = teamRotationSummary.totalDamage > 0 ? row.damage / teamRotationSummary.totalDamage * 100 : 0; return <div className="team-rotation-share-row" key={row.member}><strong>{row.member}{row.isCurrent ? " · editing" : ""}</strong><div className="team-rotation-share-bar"><span style={{ width: `${Math.min(100, share)}%` }} /></div><small>{Math.round(row.damage).toLocaleString()} · {share.toFixed(1)}%{row.hasBuild ? "" : " · no build assigned"}</small></div>; })}</div>
                {teamRotationSummary.actions.length > 0 ? <ol className="team-rotation-sequence">{teamRotationSummary.actions.map((action, index) => { const hitsLabel = action.step.isMaimAction || action.step.isEmberburst ? "" : ` ×${Math.max(0, Math.floor(Number(action.step.hits) || 0))}`; const isActive = action.member === currentAgent.name; return <li key={`${action.member}-${action.step.id}-${action.stepIndex}`} className={isActive ? "is-active-agent" : ""}><span className="team-rotation-seq-index">{String(index + 1).padStart(2, "0")}</span><span className="team-rotation-seq-agent">{action.member}</span><span className="team-rotation-seq-ability">{action.step.ability}{action.step.anomalyProc && action.step.anomalyType ? ` · ${action.step.anomalyType}` : ""}{hitsLabel}</span><strong>{Math.round(action.damage).toLocaleString()}</strong><span className="team-rotation-seq-controls">{(() => { const engineMove = engineMoveBuffsFor(action.member); if (!engineMove.effects.length) return null; const label = `${engineMove.engineName}: ${engineMove.summary}`; const ownOn = (action.step.engineBuffs ?? []).some((key) => engineMove.effects.some((effect) => effect.key === key)); return engineMove.conditionOn ? <button type="button" className="outline-button" title={`${label} — active on every move. Click to assign it to individual moves instead.`} onClick={() => setAgentEngineCondition(action.member, false)}>ENGINE · ALL</button> : <button type="button" className={ownOn ? "green-button" : "outline-button"} aria-pressed={ownOn} title={label} onClick={() => toggleStepEngineBuff(action.member, action.stepIndex)}>{ownOn ? "ENGINE ✓" : "ENGINE"}</button>; })()}<button type="button" className="outline-button team-rotation-seq-move" aria-label={`Move action ${index + 1} earlier`} disabled={index === 0} onClick={() => moveTeamAction(index, -1)}>↑</button><button type="button" className="outline-button team-rotation-seq-move" aria-label={`Move action ${index + 1} later`} disabled={index === teamRotationSummary.actions.length - 1} onClick={() => moveTeamAction(index, 1)}>↓</button><button type="button" className="outline-button" disabled={isActive} onClick={() => openTeamRotationAgent(action.member)}>{isActive ? "EDITING" : "EDIT"}</button></span></li>; })}</ol> : <p className="muted-note">No actions yet. Add actions for each agent in the editor below, then switch agents with EDIT or CHOOSE.</p>}
                <p className="muted-note">Use ↑ ↓ to reorder the team sequence. Moving an action past another agent’s changes the team order; swapping two of the same agent’s actions also reorders that agent’s own rotation. Each agent’s damage uses their assigned build; a teammate with no build assigned counts as 0. W-engine conditional buffs can be assigned per action with ENGINE (click ENGINE · ALL first to switch an agent from every move to chosen moves).</p>
              </>}
            </section>}
            <section className="panel">
              <div className="panel-heading rotation-title-box"><div><div className="section-kicker">{currentAgent.isCustom ? "CUSTOM MOVES" : "GACHABASE MOVES"}</div><h3>{currentAgent.name}’s rotation</h3></div>{rotationTeamName && <div className="rotation-header-team"><div className="section-kicker">TEAM</div><h3>{rotationTeamName}</h3></div>}</div>
              <div className={`rotation-setup-grid ${currentAgent.isCustom ? "has-custom-moves" : "has-rotation-order"}`}><div className="rotation-setup-agent">
              <div className="rotation-agent-picture-row"><div className="rotation-custom-agent-picture" aria-label={`${currentAgent.name} portrait`}>{currentAgent.portrait ? <img src={currentAgent.portrait} alt={currentAgent.name} style={{ width: "auto", height: "auto", maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} /> : <span aria-hidden="true">{currentAgent.name.slice(0, 1).toUpperCase()}</span>}</div></div>
              <label className="rotation-agent-picker">AGENT<Select value={selectedAgent} onChange={(event) => {
                if (event.target.value === "__reselect_current_agent__") {
                  return;
                }
                selectAgent(event.target.value);
              }}>
                {!selectedAgent && <option value="">Choose an Agent</option>}
                {selectedAgent && <option value={selectedAgent} hidden>{currentAgent.name}</option>}
                {selectedAgent && <option value="__reselect_current_agent__">Re-select {currentAgent.name}</option>}
                {allAgents.filter((agent) => agent.name !== selectedAgent).map((agent) => <option key={agent.id} value={agent.name}>{agent.name}</option>)}
              </Select></label>
              <label className="rotation-build-picker">
  CHARACTER BUILD
  <Select
    aria-label="Choose a character build for this rotation"
    value={rotationBuildSelections[currentAgent.name] ?? ""}
    onChange={(event) => {
      const buildId = event.target.value;

      setRotationBuildSelections((previous) => ({
        ...previous,
        [currentAgent.name]: buildId,
      }));

      if (buildId) {
        loadSavedCharacterBuild(buildId);
      }
    }}
    disabled={!selectedAgent}
  >
    <option value="">Current calculator setup · {mindscape}</option>

    {savedCharacterBuilds
      .filter((item) => item.agent === currentAgent.name)
      .map((item) => (
        <option key={item.id} value={item.id}>
          {item.name} · {item.mindscape}
        </option>
      ))}
  </Select>

  <small>
    Select a build to load its saved stats, equipment, buffs, and Mindscape.
  </small>
</label>
              <div className="rotation-build-picker rotation-team-picker"><span>TEAM</span><button type="button" className="outline-button" onClick={() => { setRotationSlotPickerSearch(""); setRotationSlotPicker({ slot: -1 }); }}>SELECT TEAM</button><button type="button" className="outline-button" onClick={() => { setActivePage("Team Builder"); window.scrollTo({ top: 0 }); }}>GO TO TEAM BUILDER</button><small>{team.some(Boolean) ? <><strong>{rotationTeamName}</strong><br />{team.filter(Boolean).join(" · ")}</> : "No team selected. Choose a saved team to fill all three slots."}</small></div>
              </div>
              <div className="rotation-setup-right">
              {currentAgent.isCustom && <section className="custom-move-manager"><div className="custom-move-manager-heading"><div><div className="section-kicker">CUSTOM MOVE LIBRARY</div><h3>Manage {currentAgent.name}’s moves</h3></div><div className="custom-move-manager-actions">{showCustomMoveLibrary && <button className="outline-button" onClick={() => setShowCustomRotationMoveForm((open) => !open)}>{showCustomRotationMoveForm ? "CANCEL NEW MOVE" : "ADD NEW MOVE"}</button>}<button className="outline-button" aria-expanded={showCustomMoveLibrary} onClick={() => setShowCustomMoveLibrary((visible) => !visible)}>{showCustomMoveLibrary ? "HIDE CUSTOM MOVE LIBRARY" : "SHOW CUSTOM MOVE LIBRARY"}</button></div></div><div className="custom-move-library-content" hidden={!showCustomMoveLibrary}>{showCustomRotationMoveForm && <div className="custom-rotation-move-form"><label className="custom-rotation-move-input">TYPE<Select value={customRotationMoveType} onChange={(event) => setCustomRotationMoveType(event.target.value)}>{["Basic atk", "Dodge counter", "Dash attack", "Quick assist", "Assist follow-up", "Special atk", "EX Special atk", "Chain atk", "Ultimate"].map((type) => <option key={type}>{type}</option>)}</Select></label><label className="custom-rotation-move-input">SKILL NAME<input value={customRotationMoveName} onChange={(event) => { setCustomRotationMoveName(event.target.value); }} placeholder="e.g. Quick Jab" onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); const moveName = customRotationMoveName.trim(); if (!moveName) return; const ability = `${customRotationMoveType}: ${moveName}`; setCustomRotationMovesByAgent((moves) => ({ ...moves, [currentAgent.name]: [...new Set([...(moves[currentAgent.name] ?? []), ability])] })); setCustomRotationMoveScalings((scalings) => ({ ...scalings, [currentAgent.name]: { ...(scalings[currentAgent.name] ?? {}), [ability]: customRotationMoveScaling } })); setCustomRotationMoveName(""); setShowCustomRotationMoveForm(false); } }} /></label><label className="custom-rotation-move-input">SCALING (%)<input type="number" min="0" step="0.1" value={customRotationMoveScaling} onChange={(event) => setCustomRotationMoveScaling(event.target.value)} /></label><button className="green-button" onClick={() => { const moveName = customRotationMoveName.trim(); if (!moveName) return; const ability = `${customRotationMoveType}: ${moveName}`; setCustomRotationMovesByAgent((moves) => ({ ...moves, [currentAgent.name]: [...new Set([...(moves[currentAgent.name] ?? []), ability])] })); setCustomRotationMoveScalings((scalings) => ({ ...scalings, [currentAgent.name]: { ...(scalings[currentAgent.name] ?? {}), [ability]: customRotationMoveScaling } })); setCustomRotationMoveName(""); setShowCustomRotationMoveForm(false); }}>ADD MOVE</button></div>}
{currentAgent.isCustom && (customRotationMovesByAgent[currentAgent.name] ?? []).length > 0 && <div className="custom-rotation-move-presets"><strong>SAVED MOVE PRESETS</strong>{(customRotationMovesByAgent[currentAgent.name] ?? []).map((move) => { const separator = move.indexOf(":"); const savedType = separator >= 0 ? move.slice(0, separator) : "Basic atk"; const savedName = separator >= 0 ? move.slice(separator + 1).trim() : move; const updatePreset = (type: string, name: string) => { const nextMove = `${type}: ${name}`; setCustomRotationMovesByAgent((moves) => ({ ...moves, [currentAgent.name]: (moves[currentAgent.name] ?? []).map((item) => item === move ? nextMove : item) })); setCustomRotationMoveScalings((scalings) => { const agentScalings = { ...(scalings[currentAgent.name] ?? {}) }; if (agentScalings[move] !== undefined) { agentScalings[nextMove] = agentScalings[move]; delete agentScalings[move]; } return { ...scalings, [currentAgent.name]: agentScalings }; }); setRotationStepsByAgent((stepsByAgent) => ({ ...stepsByAgent, [currentAgent.name]: (stepsByAgent[currentAgent.name] ?? []).map((step) => step.ability === move ? { ...step, ability: nextMove } : step) })); }; return <div className="custom-rotation-preset-row" key={move}><label>TYPE<Select value={savedType} onChange={(event) => updatePreset(event.target.value, savedName)}>{["Basic atk", "Dodge counter", "Dash attack", "Quick assist", "Assist follow-up", "Special atk", "EX Special atk", "Chain atk", "Ultimate"].map((type) => <option key={type}>{type}</option>)}</Select></label><label>SKILL NAME<input value={savedName} onChange={(event) => updatePreset(savedType, event.target.value)} /></label><label>SCALING (%)<input type="number" min="0" step="0.1" value={customRotationMoveScalings[currentAgent.name]?.[move] ?? "0"} onChange={(event) => setCustomRotationMoveScalings((scalings) => ({ ...scalings, [currentAgent.name]: { ...(scalings[currentAgent.name] ?? {}), [move]: event.target.value } }))} /></label><button className="outline-button" onClick={() => { const step = newRotationStep(move, currentAgent.name, skillLevelCap(mindscape), rememberedEngineBuffs(currentAgent.name)); step.multiplier = customRotationMoveScalings[currentAgent.name]?.[move] ?? "0"; setRotationStepsByAgent((saved) => ({ ...saved, [currentAgent.name]: [...(saved[currentAgent.name] ?? []), step] })); }}>ADD TO ROTATION</button><button className="danger-button" onClick={() => { setCustomRotationMovesByAgent((moves) => ({ ...moves, [currentAgent.name]: (moves[currentAgent.name] ?? []).filter((item) => item !== move) })); setCustomRotationMoveScalings((scalings) => { const agentScalings = { ...(scalings[currentAgent.name] ?? {}) }; delete agentScalings[move]; return { ...scalings, [currentAgent.name]: agentScalings }; }); setRotationStepsByAgent((steps) => ({ ...steps, [currentAgent.name]: (steps[currentAgent.name] ?? []).filter((step) => step.ability !== move) })); }}>DELETE MOVE</button></div>; })}</div>}
{currentAgent.isCustom && !(customRotationMovesByAgent[currentAgent.name] ?? []).length && <p className="muted-note custom-move-empty">No saved move presets yet. Add a custom move to start a library for this character.</p>}

              </div></section>}

              {<section className="panel team-rotation-panel"><div className="panel-heading"><div><div className="section-kicker">TEAM ROTATIONS</div><h3>Set character rotation order</h3></div><button className="outline-button" aria-expanded={showTeamRotationOrder} onClick={() => setShowTeamRotationOrder((visible) => !visible)}>{showTeamRotationOrder ? "HIDE ROTATION ORDER" : "SHOW ROTATION ORDER"}</button></div>{showTeamRotationOrder && <><div className="team-rotation-list">{orderedRotationAgents.map((member, index) => { const memberAgent = allAgents.find((agent) => agent.name === member); const isCurrent = member === currentAgent.name; const steps = rotationStepsByAgent[member] ?? []; const hasBuild = isCurrent || savedCharacterBuilds.some((build) => build.agent === member && (build.id === rotationBuildSelections[member] || teamBuildSelections.includes(build.id))); const damage = isCurrent
  ? calculateRotationDamage(steps)
  : calculateTeammateRotationDamage(member); /* TEMP-DIAG */ const diagElement = memberAgent ? baseElementForAttribute(memberAgent.element) : ""; const diagNames = ["ATK", "Crit Rate", "Crit DMG", "Anomaly Proficiency", ...(driveElementNames.includes(diagElement) ? [diagElement + " DMG"] : [])]; const diagSlot = team.indexOf(member); const diagBuild = savedCharacterBuilds.find((item) => item.agent === member && item.id === rotationBuildSelections[member]) ?? (diagSlot >= 0 ? savedCharacterBuilds.find((item) => item.agent === member && item.id === teamBuildSelections[diagSlot]) : undefined); const diagFmt = (values: number[]) => diagNames.map((name, i) => name.replace("Anomaly Proficiency", "AP").replace("Crit Rate", "CR").replace("Crit DMG", "CD") + " " + (Math.round(values[i] * 10) / 10)).join(" · "); const diagLive = isCurrent ? diagFmt(diagNames.map((name) => Number(getFinalStatTotal(name)) || 0)) : ""; const diagSaved = diagBuild && memberAgent ? diagFmt(diagNames.map((name) => buildFinalStat(diagBuild, memberAgent, name))) : ""; const diagSavedDamage = diagBuild ? Math.round(calculateTeammateRotationDamage(member)).toLocaleString() : ""; return <article className="team-rotation-item" key={member}><div className="rotation-order-index">{String(index + 1).padStart(2, "0")}</div><div className="team-rotation-agent-portrait">{memberAgent?.portrait ? <img src={memberAgent.portrait} alt={`${member} portrait`} /> : <span aria-hidden="true">{member.slice(0, 1).toUpperCase()}</span>}</div><div className="team-rotation-agent-details"><strong>{member}{isCurrent ? " · ACTIVE AGENT" : ""}</strong><small>{steps.length} actions · estimated {Math.round(damage).toLocaleString()} damage{hasBuild ? " · assigned build" : " · no build assigned — press CHOOSE to pick one"}</small><small className="team-rotation-diagnostic"><br />ROTATION: {savedRotations.find((item) => item.id === rotationSavedSelections[member] && item.agent === member)?.name ?? "current steps (no saved rotation selected)"}<br />BUILD: {diagBuild ? `${diagBuild.name} · ${diagBuild.mindscape}` : "none"}{diagBuild && <><br />MINDSCAPE USED FOR TEAM BUFFS: M{stunBuffMindscapeLevel(member)}<br />TEAM BUFFS APPLIED: {Object.entries(teamBuffTotalsFor(member)).filter(([, value]) => value).map(([key, value]) => key + " " + Math.round(value * 10) / 10).join(" · ") || "none"}</>}{isCurrent && <><br />LIVE CALC: {diagLive}</>}{diagSaved && <><br />SAVED BUILD: {diagSaved}<br />SAVED BUILD DAMAGE: {diagSavedDamage}</>}{!diagSaved && !isCurrent && <><br />No saved build found</>}</small></div><div className="rotation-order-controls">
  <button
    className="outline-button"
    aria-label={`Move ${member} earlier`}
    disabled={index === 0}
    onClick={() => moveRotationAgent(member, -1)}
  >
    ↑
  </button>

  <button
    className="outline-button"
    aria-label={`Move ${member} later`}
    disabled={index === orderedRotationAgents.length - 1}
    onClick={() => moveRotationAgent(member, 1)}
  >
    ↓
  </button>

  {!isCurrent && team.includes(member) && (
    <button
      className="outline-button rotation-order-edit"
      onClick={() => selectMainTeamAgentForCalculator(team.indexOf(member))}
    >
      EDIT
    </button>
  )}

  <button
    className="outline-button rotation-order-choose"
    onClick={() =>
      setChosenRotationAgent((previous) =>
        previous === member ? "" : member
      )
    }
  >
    {chosenRotationAgent === member ? "CLOSE" : "CHOOSE"}
  </button>
</div>{chosenRotationAgent === member && (
  <div className="team-rotation-choices">
    {(() => {
      const memberSlot = team.indexOf(member);
      const memberEngineName = member === currentAgent.name
        ? selectedWEngine?.name
        : rotationAssignedBuildFor(member)?.engine || getTeamEngineChoice(memberSlot, member);
      const memberEngineDescription = memberEngineName ? wEnginePassiveDescriptions[memberEngineName] : undefined;
      if (!memberEngineDescription || !hasConditionalEnginePassive(memberEngineDescription)) return null;
      const memberEffectOn = member === currentAgent.name
        ? engineEffectEnabled
        : rotationEngineEffects[member] ?? true;
      return (
        <button
          type="button"
          className={`engine-condition-button ${memberEffectOn ? "condition-active" : ""}`}
          aria-pressed={memberEffectOn}
          onClick={() => member === currentAgent.name
            ? setEngineEffectEnabled((active) => !active)
            : setRotationEngineEffects((previous) => ({ ...previous, [member]: !memberEffectOn }))}
        >
          {memberEngineName}: {memberEffectOn ? "CONDITION ACTIVE ✓" : "CONDITION INACTIVE · CLICK TO ACTIVATE"}
        </button>
      );
    })()}
    <label>
      CHARACTER BUILD
      <Select
        value={rotationBuildSelections[member] ?? ""}
        onChange={(event) => {
          const buildId = event.target.value;

          setRotationBuildSelections((previous) => ({
            ...previous,
            [member]: buildId,
          }));

          if (buildId && currentAgent.name === member) {
            loadSavedCharacterBuild(buildId);
          }
        }}
      >
        <option value="">Current calculator setup</option>
        {savedCharacterBuilds
          .filter((build) => build.agent === member)
          .map((build) => (
            <option key={build.id} value={build.id}>
              {build.name} · {build.mindscape}
            </option>
          ))}
      </Select>
    </label>

    <label>
      SAVED ROTATION
      <Select
        value={rotationSavedSelections[member] ?? ""}
        onChange={(event) => {
          const rotationId = event.target.value;

          setRotationSavedSelections((previous) => ({
            ...previous,
            [member]: rotationId,
          }));

          const saved = savedRotations.find(
            (item) => item.id === rotationId && item.agent === member
          );

          if (!saved) return;

          setRotationStepsByAgent((previous) => ({
            ...previous,
            [member]: saved.steps.map((step) => syncStepToLevel(member, { ...step })),
          }));

          setRotationDurationByAgent((previous) => ({
            ...previous,
            [member]: saved.durationSeconds ?? "",
          }));

          if (saved.buildId && savedCharacterBuilds.some((build) => build.id === saved.buildId && build.agent === member)) {
            setRotationBuildSelections((previous) => ({
              ...previous,
              [member]: saved.buildId!,
            }));
            if (member === currentAgent.name) loadSavedCharacterBuild(saved.buildId);
          }
        }}
      >
        <option value="">Choose a saved rotation</option>
        {savedRotations
          .filter((rotation) => rotation.agent === member)
          .map((rotation) => (
            <option key={rotation.id} value={rotation.id}>
              {rotation.name}
            </option>
          ))}
      </Select>
    </label>

    <button
      className="green-button"
      onClick={() => {
        selectAgent(member);

        const buildId = rotationBuildSelections[member];
        const build = savedCharacterBuilds.find(
          (item) => item.id === buildId && item.agent === member
        );

        if (build) loadSavedCharacterBuild(build.id);
      }}
    >
      SELECT CHARACTER
    </button>
  </div>
)}</article>; })}{Array.from({ length: Math.max(0, 3 - orderedRotationAgents.length) }, (_, emptyIndex) => { const emptyTeamSlots = team.map((name, slotIndex) => name ? -1 : slotIndex).filter((slotIndex) => slotIndex >= 0); const teamSlot = emptyTeamSlots[emptyIndex] ?? emptyIndex; return <article className="team-rotation-item team-rotation-empty" key={`empty-${emptyIndex}`}><div className="rotation-order-index">{String(orderedRotationAgents.length + emptyIndex + 1).padStart(2, "0")}</div><div className="team-rotation-agent-portrait"><span aria-hidden="true">?</span></div><div className="team-rotation-agent-details"><strong>Empty slot</strong><small>No character selected — pick a saved team or a character for this slot.</small><button type="button" className="outline-button" onClick={() => { setRotationSlotPickerSearch(""); setRotationSlotPicker({ slot: teamSlot }); }}>SELECT AGENT / TEAM</button></div></article>; })}</div><p className="muted-note">Set the order the characters take their turns in. Teammate rotations are included in the team damage total when you capture a comparison build; assign saved builds to use their build stats.</p></>}</section>}{rotationSlotPicker && (() => { const pickerSlot = rotationSlotPicker.slot; const pickerQuery = rotationSlotPickerSearch.trim().toLowerCase(); const closePicker = () => setRotationSlotPicker(null); const pickerAgents = allAgents.filter((agent) => agent.name && agent.name !== "Choose an Agent" && (!pickerQuery || agent.name.toLowerCase().includes(pickerQuery))); return <div className="agent-delete-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closePicker(); }}><section className="agent-delete-dialog rotation-slot-picker" role="dialog" aria-modal="true" aria-label={pickerSlot < 0 ? "Select a saved team" : `Choose a team or character for slot ${pickerSlot + 1}`}><h2>{pickerSlot < 0 ? "Select a team" : `Fill slot ${pickerSlot + 1}`}</h2><div className="rotation-slot-picker-section"><strong>SAVED TEAMS</strong>{savedTeamPresets.length === 0 ? <p className="muted-note">No saved teams yet. Save one from the Team Builder.</p> : <div className="rotation-slot-picker-list">{savedTeamPresets.map((preset) => <button type="button" key={preset.id} className="outline-button rotation-slot-picker-option" onClick={() => { loadTeamPreset(preset.id); closePicker(); }}><span><b>{preset.name}</b><small>{preset.team.filter(Boolean).join(" · ") || "Empty team"}</small></span></button>)}</div>}</div>{pickerSlot >= 0 && <div className="rotation-slot-picker-section"><strong>CHOOSE A CHARACTER</strong><input type="text" placeholder="Search agents..." value={rotationSlotPickerSearch} onChange={(event: ChangeEvent<HTMLInputElement>) => setRotationSlotPickerSearch(event.target.value)} /><div className="rotation-slot-picker-list">{pickerAgents.length === 0 ? <p className="muted-note">No agents match your search.</p> : pickerAgents.map((agent) => { const taken = team.includes(agent.name); return <button type="button" key={agent.id ?? agent.name} className="outline-button rotation-slot-picker-option" disabled={taken} onClick={() => { addToTeam(agent.name, pickerSlot); closePicker(); }}>{agent.portrait ? <img src={agent.portrait} alt="" /> : <span aria-hidden="true">✦</span>}<span><b>{agent.name}</b>{taken && <small>Already in this team</small>}</span></button>; })}</div></div>}<button type="button" className="outline-button" onClick={closePicker}>CANCEL</button></section></div>; })()}
              </div>
</div>
              <div className="rotation-save-controls">
                <label>ROTATION NAME<input value={rotationName} onChange={(event) => setRotationName(event.target.value)} placeholder={`${currentAgent.name} Rotation`} /></label>
                <label>ROTATION DURATION (SECONDS)<NumberStepper type="number" min="0" step="0.1" value={rotationDurationByAgent[currentAgent.name] ?? ""} onChange={(event) => setRotationDurationByAgent((previous) => ({ ...previous, [currentAgent.name]: event.target.value }))} placeholder="Enter time" /></label>
                <button className="green-button" onClick={saveCurrentRotation} disabled={!selectedAgent}>SAVE ROTATION</button>

                <div className="rotation-saved-picker"><label>SAVED ROTATIONS<Select value={savedRotations.some((item) => item.id === selectedRotationId && item.agent === currentAgent.name) ? selectedRotationId : ""} onChange={(event) => loadSavedRotation(event.target.value)}><option value="">Choose a saved rotation</option>{savedRotations.filter((item) => item.agent === currentAgent.name).map((item) => { const savedBuild = savedCharacterBuilds.find((build) => build.id === item.buildId); return <option key={item.id} value={item.id}>{item.name} · {savedBuild?.name ?? "Current setup"} · {item.mindscape ?? "M0"}</option>; })}</Select></label>{(() => { const saved = savedRotations.find((item) => item.id === selectedRotationId && item.agent === currentAgent.name); return <button type="button" className={`favorite-toggle ${saved && isFavorite("rotation", saved.id) ? "is-favorite" : ""}`} aria-pressed={Boolean(saved && isFavorite("rotation", saved.id))} aria-label={saved && isFavorite("rotation", saved.id) ? "Remove rotation from favorites" : "Add rotation to favorites"} title={saved ? "Toggle rotation favorite" : "Save a rotation to favorite it"} disabled={!saved} onClick={() => saved && toggleFavorite("rotation", saved.id, saved.name)}>{saved && isFavorite("rotation", saved.id) ? "★" : "☆"}</button>; })()}</div>
                <button className="outline-button" onClick={overwriteSelectedRotation} disabled={!savedRotations.some((item) => item.id === selectedRotationId && item.agent === currentAgent.name)} title="Replace the selected saved rotation with the current steps, build, mindscape and duration">OVERWRITE ROTATION</button>
                <button className="danger-button" disabled={!savedRotations.some((item) => item.id === selectedRotationId)} onClick={() => { setSavedRotations((previous) => previous.filter((item) => item.id !== selectedRotationId)); setSelectedRotationId(""); }}>DELETE ROTATION</button>
              </div>
<p className="rotation-instructions">
  Rotations are saved separately for each agent on this device. Skill levels cap at 12 for M0. Move multipliers default to Gachabase Level 12 values, with multi-hit rows summed for a complete action; higher levels scale automatically by an estimated 4.6% of the Lv. 12 value per level. Moves with no direct damage use 0%. Hits repeats the action. Anomaly Proc is available for every agent; set its multiplier as a percent of ATK. Its damage uses current AP, anomaly level, bonuses, crit setting, and target defenses. Maim values are separate for Armorer moves.
</p>
              
              <div className="rotation-header-actions rotation-add-actions"><button className="green-button" onClick={() => { const defaultMove = rotationAbilityOptions(currentAgent.name)[0]; setRotationStepsByAgent((saved) => ({ ...saved, [currentAgent.name]: [...(saved[currentAgent.name] ?? []), newRotationStep(defaultMove, currentAgent.name, skillLevelCap(mindscape), rememberedEngineBuffs(currentAgent.name))] })); }}>ADD ACTION</button><button className="outline-button" onClick={() => { const type = defaultAnomalyType(currentAgent.element); const anomalyStep = configureAnomalyProcStep(newRotationStep("Anomaly Proc", currentAgent.name, skillLevelCap(mindscape), rememberedEngineBuffs(currentAgent.name)), type, currentAgent.element, currentAgent.name, mindscape); setRotationStepsByAgent((saved) => ({ ...saved, [currentAgent.name]: [...(saved[currentAgent.name] ?? []), anomalyStep] })); }}>ADD ANOMALY PROC</button>{currentAgent.name === "Remielle" && <button className="outline-button" onClick={() => { const luminizeStep = configureLuminizeStep(newRotationStep("Luminize", currentAgent.name, skillLevelCap(mindscape), rememberedEngineBuffs(currentAgent.name))); setRotationStepsByAgent((saved) => ({ ...saved, [currentAgent.name]: [...(saved[currentAgent.name] ?? []), luminizeStep] })); }}>ADD LUMINIZE</button>}{sunnaCatGazeEligible && <button className="outline-button" onClick={() => { const trigger = currentAgent.specialty as "Attack" | "Anomaly"; const step: RotationStep = { ...newRotationStep("Cat’s Gaze", currentAgent.name, skillLevelCap(mindscape), rememberedEngineBuffs(currentAgent.name)), sunnasCatGaze: trigger, multiplier: trigger === "Anomaly" ? "480" : "300", hits: "1" }; setRotationStepsByAgent((saved) => ({ ...saved, [currentAgent.name]: [...(saved[currentAgent.name] ?? []), step] })); }}>ADD CAT’S GAZE</button>}{aftershockEligible && <button className="outline-button" onClick={() => { const step: RotationStep = { ...newRotationStep("Aftershock", currentAgent.name, skillLevelCap(mindscape), rememberedEngineBuffs(currentAgent.name)), isAftershock: true, aftershockProvider: teamAftershockProviders[0], skillLevel: String(aftershockSkillCap(teamAftershockProviders[0])), multiplier: aftershockStepMultiplier(teamAftershockProviders[0]), hits: "1" }; setRotationStepsByAgent((saved) => ({ ...saved, [currentAgent.name]: [...(saved[currentAgent.name] ?? []), step] })); }}>ADD AFTERSHOCK</button>}</div>
              {currentAgent.name === "Sunbringer" && <div className="rotation-header-actions sunbringer-embermark-controls"><label>EMBERMARK TO DETONATE<NumberStepper type="number" min="0" step="1" value={sunbringerEmbermark} onChange={(event) => setSunbringerEmbermark(event.target.value)} /></label><button className="outline-button" onClick={() => { const step: RotationStep = { ...newRotationStep("Emberburst", currentAgent.name, skillLevelCap(mindscape), rememberedEngineBuffs(currentAgent.name)), isEmberburst: true, embermark: sunbringerEmbermark, multiplier: "0", hits: "1" }; setRotationStepsByAgent((saved) => ({ ...saved, [currentAgent.name]: [...(saved[currentAgent.name] ?? []), step] })); }}>ADD EMBERBURST</button><small>Emberburst uses the entered Embermark amount as direct HP damage.</small></div>}
              {selectedAgent && currentAgent.specialty === "Armorer" && isSharpDamage && <div className="rotation-header-actions rotation-add-actions rotation-maim-actions"><button className="outline-button" onClick={() => { const maimStep = { ...newRotationStep("Maim", currentAgent.name, skillLevelCap(mindscape), rememberedEngineBuffs(currentAgent.name)), isMaimAction: true, multiplier: "0", maimMultiplier: maimMultiplier || "0", maimInstances: Number(maimInstances) > 0 ? maimInstances : "1" }; setRotationStepsByAgent((saved) => ({ ...saved, [currentAgent.name]: [...(saved[currentAgent.name] ?? []), maimStep] })); }}>ADD MAIM</button></div>}
<div className="rotation-buff-panels">
  {/* BUFF LIBRARY */}
  <div className="rotation-buff-creator">
    <details id="rotation-buff-library" className="rotation-buff-dropdown">
      <summary className="rotation-buff-title">
        BUFF LIBRARY
      </summary>

      <div className="rotation-buff-library-content">
        <p>Create buffs that can be assigned to any rotation action.</p>

        <label>
          Buff name
          <input
            id="rotation-buff-name"
            type="text"
            placeholder="Example: Sunna ATK Buff"
          />
        </label>

        <label>
          Source
          <input
            id="rotation-buff-source"
            type="text"
            placeholder="Example: Sunna EX Special"
          />
        </label>

        <label>
          Stat
          <Select id="rotation-buff-stat" value={rotationBuffStat} onChange={(event) => setRotationBuffStat(event.target.value)}>
            <option value="ATK%">ATK%</option>
            <option value="ATK">Flat ATK</option>
            <option value="HP%">HP%</option>
            <option value="DEF%">DEF%</option>
            <option value="Crit Rate">Crit Rate</option>
            <option value="Crit DMG">Crit DMG</option>
            <option value="DMG%">DMG Bonus</option>
            <option value="DEF Ignore%">DEF Ignore</option>
            <option value="PEN">PEN</option>
            <option value="PEN Ratio">PEN Ratio</option>
            <option value="Anomaly Proficiency">Anomaly Proficiency</option>
            <option value="Anomaly Mastery">Anomaly Mastery</option>
          </Select>
        </label>

        <label>
          Buff value
          <input
            id="rotation-buff-value"
            type="number"
            min="0"
            step="0.1"
            defaultValue="40"
          />
        </label>

        <button
          className="green-button"
          onClick={() => {
            const name = (document.getElementById("rotation-buff-name") as HTMLInputElement).value.trim();
            const source = (document.getElementById("rotation-buff-source") as HTMLInputElement).value.trim();
            const stat = rotationBuffStat;
            const value = Number((document.getElementById("rotation-buff-value") as HTMLInputElement).value);

            if (!name || !Number.isFinite(value) || value < 0) return;

            setRotationBuffOptions((previous) => [
              ...previous,
              {
                id: `buff-${Date.now()}`,
                name,
                source,
                stat,
                value,
              },
            ]);
          }}
        >
          CREATE BUFF
        </button>
      </div>
    </details>
  </div>

  {/* SAVED BUFFS */}
  <details className="rotation-buff-dropdown">
    <summary className="rotation-buff-title">
      SAVED BUFFS ({rotationBuffOptions.length})
    </summary>

    <div className="rotation-buff-saved-list">
      {rotationBuffOptions.length === 0 ? (
        <p>No buffs created yet.</p>
      ) : (
        rotationBuffOptions.map((buff) => (
          <div className="rotation-buff-saved-item" key={buff.id}>
            <div className="rotation-buff-saved-info">
              <strong>{buff.name}</strong>
              <small>
                {buff.source || "Custom source"} · {buff.stat} · {buff.value}
              </small>
            </div>

            <button
              type="button"
              className="small-button danger-button"
              onClick={() => {
                setRotationBuffOptions((previous) =>
                  previous.filter((item) => item.id !== buff.id)
                );

                setRotationStepsByAgent((previous) =>
                  Object.fromEntries(
                    Object.entries(previous).map(([agent, steps]) => [
                      agent,
                      steps.map((step) => ({
                        ...step,
                        buffIds: (step.buffIds ?? []).filter(
                          (id) => id !== buff.id
                        ),
                      })),
                    ])
                  )
                );
              }}
            >
              DELETE
            </button>
          </div>
        ))
      )}
    </div>
  </details>
</div>
              {(() => { const steps = rotationStepsByAgent[currentAgent.name] ?? []; const options = currentAgent.isCustom ? (customRotationMovesByAgent[currentAgent.name] ?? []) : [...rotationAbilityOptions(currentAgent.name, sunnaCatGazeEligible || steps.some((item) => Boolean(item.sunnasCatGaze)), currentAgent.name === "Sunbringer" || steps.some((item) => item.isEmberburst), aftershockEligible || steps.some((item) => item.isAftershock)), "__ANOMALY_PROC__", ...(currentAgent.name === "Remielle" ? ["__LUMINIZE__"] : [])]; const saveSteps = (next: RotationStep[]) => setRotationStepsByAgent((saved) => ({ ...saved, [currentAgent.name]: next })); const stepDamage = calculateRotationStepDamage; const total = steps.reduce((sum, step) => sum + stepDamage(step), 0); const stackResourceName = currentAgent.name === "Cissia" ? "Venom" : (kitStackResourceNamesByAgent[currentAgent.name]?.trim() || (currentAgent.name === "Remielle" ? "Voidflares" : "Kit stacks")); return <><div className="rotation-total cissia-venom-panel"><div className="kit-resource-summary"><button className="outline-button" onClick={() => setKitStackResourceVisibleByAgent((previous) => ({ ...previous, [currentAgent.name]: !(previous[currentAgent.name] ?? true) }))}>{(kitStackResourceVisibleByAgent[currentAgent.name] ?? true) ? "HIDE RESOURCE" : "SHOW RESOURCE"}</button>{(kitStackResourceVisibleByAgent[currentAgent.name] ?? true) && <><hr className="kit-resource-divider" /><span>{`${stackResourceName.toUpperCase()} REMAINING`}</span><strong>{kitStacksAfter(currentAgent.name, steps[steps.length - 1] ?? { id: -1, ability: "", multiplier: "0", hits: "0", maimMultiplier: "0", maimInstances: "0" })}</strong></>}</div>{(kitStackResourceVisibleByAgent[currentAgent.name] ?? true) && <div className="kit-resource-settings">{currentAgent.name === "Cissia" ? <><label>STARTING VENOM<NumberStepper type="number" min="0" step="1" value={cissiaStartingVenomByAgent.Cissia ?? (Number(mindscape.replace("M", "")) >= 1 ? "6" : "3")} onChange={(event) => setCissiaStartingVenomByAgent((previous) => ({ ...previous, Cissia: event.target.value }))} /></label><button className="outline-button" onClick={() => setCissiaStartingVenomByAgent((previous) => { const { Cissia: _cissia, ...rest } = previous; return rest; })}>USE MINDscape DEFAULT</button></> : <><label>STARTING {stackResourceName.toUpperCase()}<NumberStepper type="number" min="0" step="1" value={kitStartingStacksByAgent[currentAgent.name] ?? (currentAgent.name === "Remielle" && (Number(mindscape.replace("M", "")) || 0) >= 1 ? String(remielleStartingVoidflares) : "0")} onChange={(event) => setKitStartingStacksByAgent((previous) => ({ ...previous, [currentAgent.name]: event.target.value }))} /></label><label>RESOURCE NAME<input type="text" maxLength={40} value={kitStackResourceNamesByAgent[currentAgent.name] ?? ""} placeholder={currentAgent.name === "Remielle" ? "Voidflares" : "Kit stacks"} onChange={(event) => setKitStackResourceNamesByAgent((previous) => ({ ...previous, [currentAgent.name]: event.target.value }))} /></label></>}</div>}</div><div className="rotation-step-list">{steps.length ? steps.map((step, index) => <article className="rotation-step" key={step.id}><div className="rotation-step-heading"><strong>{String(index + 1).padStart(2, "0")}</strong><div className="rotation-step-actions"><button className="outline-button" aria-label={`Move action ${index + 1} up`} title="Move action up" disabled={index === 0} onClick={() => { const reordered = [...steps]; [reordered[index - 1], reordered[index]] = [reordered[index], reordered[index - 1]]; saveSteps(reordered); }}>↑</button><button className="outline-button" aria-label={`Move action ${index + 1} down`} title="Move action down" disabled={index === steps.length - 1} onClick={() => { const reordered = [...steps]; [reordered[index], reordered[index + 1]] = [reordered[index + 1], reordered[index]]; saveSteps(reordered); }}>↓</button><button className="small-button danger-button" onClick={() => saveSteps(steps.filter((item) => item.id !== step.id))}>REMOVE</button></div></div>{(!currentAgent.isCustom || options.length > 0) && <label>{currentAgent.isCustom ? "Custom move" : "Gachabase ability"}<Select value={step.isLuminize ? "__LUMINIZE__" : step.anomalyProc ? "__ANOMALY_PROC__" : currentAgent.isCustom && !options.includes(step.ability) ? "" : step.ability} onChange={(event) => { const next = steps.map((item) => { if (item.id !== step.id) return item; const ability = event.target.value; if (ability === "__LUMINIZE__") return configureLuminizeStep(item); if (ability === "__ANOMALY_PROC__") return { ...configureAnomalyProcStep(item, item.anomalyType ?? defaultAnomalyType(currentAgent.element), currentAgent.element, currentAgent.name, mindscape), isLuminize: false }; const atLevel = moveLevelDamage(currentAgent.name, ability, Number(item.skillLevel) || 12); return { ...item, ability, manualMultiplier: false, anomalyProc: false, isLuminize: false, cissiaVenomGain: "0", cissiaExtraEnergy: ability === "EX Special Attack: Venomous Bite" ? (item.cissiaExtraEnergy ?? "0") : "0", multiplier: atLevel?.multiplier ?? "0.0", maimMultiplier: atLevel?.maimMultiplier ?? "0.0", maimInstances: atLevel?.maimMultiplier && Number(atLevel.maimMultiplier) > 0 ? "1" : "0" }; }); saveSteps(next); }}>{currentAgent.isCustom && <option value="">Choose a custom move</option>}{options.map((ability) => <option key={ability} value={ability}>{ability === "__ANOMALY_PROC__" ? "Anomaly Proc" : ability === "__LUMINIZE__" ? "Luminize (stored Voidflares)" : ability}</option>)}</Select></label>}{step.isAftershock && <label>AFTERSHOCK SOURCE<Select value={step.aftershockProvider ?? teamAftershockProviders[0] ?? ""} onChange={(event) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, aftershockProvider: event.target.value, skillLevel: String(aftershockSkillCap(event.target.value)), multiplier: aftershockStepMultiplier(event.target.value), hits: "1" } : item))}>{teamAftershockProviders.map((provider) => <option key={provider} value={provider}>{provider}</option>)}</Select></label>}{!agentMoveCatalogByName.has(currentAgent.name) && !currentAgent.isCustom && !step.anomalyProc && !step.isLuminize && <label>Exact move title (optional)<input value={step.ability} onChange={(event) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, ability: event.target.value } : item))} placeholder="Copy the full move name from Gachabase" /></label>}<>{step.anomalyProc && <label>Anomaly type<Select value={step.anomalyType ?? defaultAnomalyType(currentAgent.element)} onChange={(event) => { const type = event.target.value; saveSteps(steps.map((item) => item.id === step.id ? configureAnomalyProcStep(item, type, currentAgent.element, currentAgent.name, mindscape) : item)); }}>{anomalyProcTypes.map((type) => <option key={type.name} value={type.name}>{type.name}{type.name === "Abloom" ? " (AP-scaled)" : type.name === "Polarity Disorder" ? " (base + AP)" : ` (${type.multiplier}% ATK)`}</option>)}</Select></label>}<div className="rotation-input-grid">{step.isLuminize && <><label>Luminize skill<Select value={step.luminizeSkill ?? remielleLuminizeSkills[0].name} onChange={(event) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, luminizeSkill: event.target.value } : item))}>{remielleLuminizeSkills.map((skill) => <option key={skill.name} value={skill.name}>{skill.name}</option>)}</Select></label>{remielleLuminizeSkills.find((skill) => skill.name === step.luminizeSkill)?.manual && <label>Luminize skill multiplier (%)<NumberStepper type="number" min="0" step="0.1" value={step.luminizeMultiplier ?? ""} onChange={(event) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, luminizeMultiplier: event.target.value } : item))} /></label>}<label>Voidflares used (blank = tracked count)<NumberStepper type="number" min="0" max={remielleMaxVoidflares} step="1" placeholder={String(Math.min(remielleMaxVoidflares, kitStacksBefore("Remielle", step)))} value={step.voidflares ?? ""} onChange={(event) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, voidflares: String(Math.min(remielleMaxVoidflares, Math.max(0, Math.floor(Number(event.target.value) || 0)))) } : item))} /></label><label>Voidflare source<Select value={step.voidflareSource ?? ""} onChange={(event) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, voidflareSource: event.target.value } : item))}><option value="">Auto: strongest teammate Anomaly</option>{orderedRotationAgents.filter((name) => name !== "Remielle").map((name) => <option key={name} value={name}>{name}</option>)}</Select></label><label>Voidflare base Anomaly DMG (blank = from teammate rotations)<NumberStepper type="number" min="0" step="1" value={step.voidflareBase ?? ""} placeholder={String(Math.round(voidflareBaseDamage({ ...step, voidflareBase: "" })))} onChange={(event) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, voidflareBase: event.target.value } : item))} /></label><label>Special Voidflare strength (% of next teammate’s Anomaly, using her AP)<NumberStepper type="number" min="0" step="1" placeholder="100" value={step.specialVoidflarePercent ?? ""} onChange={(event) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, specialVoidflarePercent: event.target.value } : item))} /></label></>}{!step.anomalyProc && step.ability !== "Venom Count" && <label>Skill level (max {step.isAftershock ? aftershockSkillCap(step.aftershockProvider ?? currentAgent.name) : skillLevelCap(mindscape)})<NumberStepper type="number" min="1" max={step.isAftershock ? aftershockSkillCap(step.aftershockProvider ?? currentAgent.name) : skillLevelCap(mindscape)} step="1" value={step.skillLevel ?? "12"} onChange={(event) => { const levelCap = step.isAftershock ? aftershockSkillCap(step.aftershockProvider ?? currentAgent.name) : skillLevelCap(mindscape); const value = Math.min(levelCap, Math.max(1, Number(event.target.value) || 1)); const oldLevel = Number(step.skillLevel) || 12; const levelOwner = step.isAftershock ? (step.aftershockProvider ?? currentAgent.name) : currentAgent.name; const levelMove = step.isAftershock ? (aftershockMoveByAgent[levelOwner] ?? step.ability) : step.ability; saveSteps(steps.map((item) => item.id === step.id ? { ...item, skillLevel: String(value), ...rescaleStepForLevel(levelOwner, levelMove, item.multiplier, item.maimMultiplier, oldLevel, value, item.manualMultiplier) } : item)); }} /></label>}{(!step.anomalyProc || step.anomalyType !== "Abloom") && step.ability !== "Venom Count" && !step.isLuminize && <label>{step.anomalyProc ? step.anomalyType === "Polarity Disorder" ? "Original Disorder base multiplier (% ATK)" : step.anomalyType === "Abloom" ? "Abloom base multiplier (% ATK)" : "Anomaly proc multiplier override (% ATK)" : "Multiplier (%)"}<NumberStepper type="number" min="0" step="0.1" value={step.multiplier} onChange={(event) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, multiplier: event.target.value, manualMultiplier: true } : item))} /></label>}{step.anomalyProc && step.anomalyType === "Polarity Disorder" && <><label>Polarity skill level<NumberStepper type="number" min="1" max="16" step="1" value={step.polaritySkillLevel ?? "12"} onChange={(event) => { const level = Math.min(16, Math.max(1, Number(event.target.value) || 1)); saveSteps(steps.map((item) => item.id === step.id ? { ...item, polaritySkillLevel: String(level), apMultiplier: String(725 + 225 * level) } : item)); }} /></label><label>Polarity share of original Disorder (%)<NumberStepper type="number" min="0" step="0.1" value={step.originalDisorderShare ?? "15"} onChange={(event) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, originalDisorderShare: event.target.value } : item))} /></label><label>AP multiplier (%)<NumberStepper type="number" min="0" step="1" value={step.apMultiplier ?? "3425"} onChange={(event) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, apMultiplier: event.target.value } : item))} /></label></>}{step.anomalyProc && step.anomalyType === "Abloom" && <><label>Source Anomaly element<Select value={step.sourceAnomalyElement ?? "Physical"} onChange={(event) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, sourceAnomalyElement: event.target.value } : item))}>{Object.keys(abloomApRates).map((element) => <option key={element} value={element}>{element}</option>)}</Select></label><label>Source Anomaly Proficiency (blank uses current AP)<NumberStepper type="number" min="0" step="1" value={step.sourceAnomalyAp ?? ""} placeholder={`Current build AP (${Math.round(Number(getFinalStatTotal("Anomaly Proficiency")) || 0)})`} onChange={(event) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, sourceAnomalyAp: event.target.value } : item))} /></label></>}{currentAgent.name === "Cissia" && step.ability === "Venom Count" ? ((kitStackResourceVisibleByAgent[currentAgent.name] ?? true) ? <div className="rotation-cissia-count"><span>Venom after this move</span><strong>{cissiaVenomStacksAfter(step)}</strong></div> : null) : <label>{currentAgent.name === "Cissia" && step.ability === "Corrode Bone" ? "Corrode Bone triggers" : step.isLuminize ? "Skill uses" : "Hits"}<NumberStepper type="number" min="0" step="1" value={step.hits} onChange={(event) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, hits: event.target.value } : item))} /></label>}{currentAgent.name !== "Cissia" && (kitStackResourceVisibleByAgent[currentAgent.name] ?? true) && <><label>{stackResourceName} gained<NumberStepper type="number" min="0" step="1" value={step.kitStackGain ?? "0"} onChange={(event) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, kitStackGain: event.target.value } : item))} /></label><label>{stackResourceName} spent<NumberStepper type="number" min="0" step="1" value={step.kitStackSpend ?? "0"} onChange={(event) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, kitStackSpend: event.target.value } : item))} /></label><div className="rotation-cissia-count"><span>{stackResourceName} after this move</span><strong>{kitStacksAfter(currentAgent.name, step)}</strong></div></>}{currentAgent.name === "Cissia" && step.ability === "EX Special Attack: Venomous Bite" && <label>Extra energy consumed<NumberStepper type="number" min="0" max="60" step="20" value={step.cissiaExtraEnergy ?? "0"} onChange={(event) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, cissiaExtraEnergy: String(Math.min(60, Math.max(0, Number(event.target.value) || 0))) } : item))} /></label>}{currentAgent.name === "Cissia" && (kitStackResourceVisibleByAgent[currentAgent.name] ?? true) && <small className="form-hint">Venom after this move: {cissiaVenomStacksAfter(step)}. Kit gains are applied automatically; Corrode Bone consumes one stack per trigger, and Serpent&apos;s Kiss cashes out all remaining Venom.</small>}<label>Step toggles<SearchableMultiSelect ariaLabel="Step toggles" placeholder="Search toggles…" items={[{ id: "stun", label: "In Stun", checked: step.inStun ?? (enemyState === "Stunned" || (currentAgent.name === "Ye Shunguang" && yeEnlightenedMindActive)), onToggle: (checked) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, inStun: checked } : item)) }, ...(step.anomalyProc ? [{ id: "anomaly-crit", label: "Anomaly can crit", checked: step.anomalyCanCrit ?? anomalyCanCrit, onToggle: (checked: boolean) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, anomalyCanCrit: checked } : item)) }] : []), ...(teamHasFangedMetalFourPiece ? [{ id: "fanged-metal", label: "Fanged Metal 4pc", checked: step.fangedMetalActive === true, onToggle: (checked: boolean) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, fangedMetalActive: checked } : item)) }] : [])]} /></label>{step.anomalyProc && (step.anomalyCanCrit ?? anomalyCanCrit) && <><label>Anomaly Crit Rate % (blank = build)<NumberStepper type="number" min="0" step="0.1" placeholder={String(Number(getFinalStatTotal("Crit Rate")) || 0)} value={step.anomalyCritRate ?? ""} onChange={(event) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, anomalyCritRate: event.target.value } : item))} /></label><label>Anomaly Crit DMG % (blank = build)<NumberStepper type="number" min="0" step="0.1" placeholder={String(Number(getFinalStatTotal("Crit DMG")) || 0)} value={step.anomalyCritDamage ?? ""} onChange={(event) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, anomalyCritDamage: event.target.value } : item))} /></label></>}{etherVeilToggleAvailable && <EtherVeilPicker compact label="IN ETHER VEIL" providers={partyEtherVeilProviders} selected={stepEtherVeilProviders(step)} onChange={(next) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, etherVeilProviders: next, inEtherVeil: next.length > 0 } : item))} onReset={step.etherVeilProviders || step.inEtherVeil !== undefined ? () => saveSteps(steps.map((item) => item.id === step.id ? { ...item, etherVeilProviders: undefined, inEtherVeil: undefined } : item)) : undefined} />}<div className="rotation-buff-section">
  <details className="rotation-buff-dropdown">
    <summary className="rotation-buff-title">
      ACTION BUFFS ({(step.buffIds ?? []).length} selected)
    </summary>
    <button
  type="button"
  className="buff-library-jump"
  onClick={() => {
    const library = document.getElementById("rotation-buff-library") as HTMLDetailsElement | null;
    if (library) {
      library.open = true;
      library.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }}
>
  GO TO BUFF LIBRARY ↗
</button>

    {rotationBuffOptions.length === 0 ? (
      <small className="form-hint">No buffs created yet.</small>
    ) : (
      <div className="rotation-buff-options">
        {rotationBuffOptions.map((buff) => (
          <label key={buff.id} className="rotation-buff-check">
            <input
              type="checkbox"
              checked={(step.buffIds ?? []).includes(buff.id)}
              onChange={(event) => {
                const selected = new Set(step.buffIds ?? []);

                if (event.target.checked) {
                  selected.add(buff.id);
                } else {
                  selected.delete(buff.id);
                }

                saveSteps(
                  steps.map((item) =>
                    item.id === step.id
                      ? { ...item, buffIds: Array.from(selected) }
                      : item
                  )
                );
              }}
            />
            <span>{buff.name}</span>
          </label>
        ))}
      </div>
    )}
  </details>
  {(() => {
    const engineMove = engineMoveBuffsFor(currentAgent.name);
    const selectedKeys = step.engineBuffs ?? [];
    const selected = selectedKeys.filter((key) => engineMove.effects.some((effect) => effect.key === key));
    const teammateEngines = orderedRotationAgents
      .filter((name) => name !== currentAgent.name)
      .map((name) => ({ name, move: engineMoveBuffsFor(name) }));
    // Squad bonuses from any engine on the team (including the one being edited) can be applied to this action.
    const squadSources = [...new Set([currentAgent.name, ...orderedRotationAgents])]
      .map((name) => ({ name, move: engineMoveBuffsFor(name) }))
      .filter(({ move }) => move.squadEffects.length > 0 || move.alwaysEffects.some((effect) => effect.scope === "squad"));
    const selectedSquadCount = squadSources.reduce((count, { name, move }) => count + move.squadEffects.filter((effect) => selectedKeys.includes(`${name}::${effect.key}`)).length, 0);
    const statLabel = (stat: string) => stat.replace(/%$/, "");
    const buffText = (effect: EngineActionEffect) => `+${effect.value}${engineBuffUnit(effect.field)} ${effect.label}`;
    // Saves this action's selection and remembers it so the next action added for this agent starts the same way.
    const setSelection = (next: string[]) => {
      saveSteps(steps.map((item) => item.id === step.id ? { ...item, engineBuffs: next.length ? next : undefined } : item));
      rememberEngineBuffs(currentAgent.name, next);
    };
    const toggleKey = (key: string, checked: boolean) => {
      const next = new Set(selectedKeys);
      if (checked) next.add(key); else next.delete(key);
      setSelection(Array.from(next));
    };
    const hasAnyBuff = (move: ReturnType<typeof engineMoveBuffsFor>) => move.effects.length > 0 || move.squadEffects.length > 0 || move.alwaysEffects.length > 0 || move.teamPassives.length > 0;
    const emptyMessage = (move: ReturnType<typeof engineMoveBuffsFor>) => move.engineName === "Cloudcleave Radiance" ? "Cloudcleave Radiance’s bonuses are applied automatically while an Ether Veil is active." : move.engineName ? `${move.engineName} has no conditional buffs that can be assigned to a move.` : "No W-Engine equipped. Equip one or assign a saved build in Team Builder.";
    const squadPassives = (name: string, move: ReturnType<typeof engineMoveBuffsFor>) => {
      if (!move.teamPassives.length) return null;
      const toggleable = hasConditionalEnginePassive(wEnginePassiveDescriptions[move.engineName] ?? "");
      return <div style={{ marginTop: 6 }}>
        <small className="form-hint" style={{ display: "block", marginBottom: 4 }}>{move.engineName} squad passive (applies to the whole team, not per move):</small>
        <div className="rotation-buff-options">{move.teamPassives.map((passive) => <label key={passive.stat} className="rotation-buff-check"><input type="checkbox" disabled readOnly checked={!toggleable || move.conditionOn} /><span>+{passive.value}% {statLabel(passive.stat)}</span></label>)}</div>
        {toggleable && <div className="engine-move-buff"><small className="form-hint">{move.conditionOn ? "Condition active." : "Condition inactive."}</small><button type="button" className="outline-button" onClick={() => setAgentEngineCondition(name, !move.conditionOn)}>{move.conditionOn ? "DEACTIVATE CONDITION" : "ACTIVATE CONDITION"}</button></div>}
      </div>;
    };
    return <details className="rotation-buff-dropdown">
      <summary className="rotation-buff-title">W-ENGINE BUFFS ({selected.length + selectedSquadCount} selected{teammateEngines.length ? ` · ${teammateEngines.length} teammate${teammateEngines.length === 1 ? "" : "s"}` : ""})</summary>
      <small className="form-hint" style={{ display: "block", marginBottom: 6 }}><b>{currentAgent.name} (editing)</b>{engineMove.engineName ? ` · ${engineMove.engineName}` : ""}</small>
      {!engineMove.effects.length && !engineMove.alwaysEffects.some((effect) => effect.scope === "self") ? (!hasAnyBuff(engineMove) && <small className="form-hint" style={{ display: "block" }}>{emptyMessage(engineMove)}</small>) : <>
        {engineMove.effects.length > 0 && engineMove.conditionOn && <div className="engine-move-buff"><small className="form-hint">The engine’s condition is active for every move, so these are already applied. Turn it off to choose moves.</small><button type="button" className="outline-button" onClick={() => setEngineEffectEnabled(false)}>APPLY PER MOVE INSTEAD</button></div>}
        <div className="rotation-buff-options">
          {engineMove.alwaysEffects.filter((effect) => effect.scope === "self").map((effect) => <label key={`always-${effect.key}`} className="rotation-buff-check"><input type="checkbox" disabled readOnly checked /><span>{engineMove.engineName}: {buffText(effect)} (always on)</span></label>)}
          {engineMove.effects.map((effect) => <label key={effect.key} className="rotation-buff-check"><input type="checkbox" disabled={engineMove.conditionOn} checked={engineMove.conditionOn || selectedKeys.includes(effect.key)} onChange={(event) => toggleKey(effect.key, event.target.checked)} /><span>{engineMove.engineName}: {buffText(effect)}</span></label>)}
        </div>
      </>}
      {squadPassives(currentAgent.name, engineMove)}
      {squadSources.length > 0 && <div style={{ marginTop: 10, paddingTop: 8, borderTop: "1px solid var(--user-border, #294b32)" }}>
        <small className="form-hint" style={{ display: "block", marginBottom: 6 }}><b>Squad buffs from W-Engines</b> · apply to this action, whoever performs it</small>
        {squadSources.map(({ name, move }) => <div key={`squad-${name}`} style={{ marginBottom: 6 }}>
          <small className="form-hint" style={{ display: "block", marginBottom: 4 }}>{name} · {move.engineName}</small>
          <div className="rotation-buff-options">
            {move.alwaysEffects.filter((effect) => effect.scope === "squad").map((effect) => <label key={`always-${effect.key}`} className="rotation-buff-check"><input type="checkbox" disabled readOnly checked /><span>{buffText(effect)} (always on)</span></label>)}
            {move.squadEffects.map((effect) => { const selectionKey = `${name}::${effect.key}`; return <label key={selectionKey} className="rotation-buff-check"><input type="checkbox" disabled={move.conditionOn} checked={move.conditionOn || selectedKeys.includes(selectionKey)} onChange={(event) => toggleKey(selectionKey, event.target.checked)} /><span>{buffText(effect)}</span></label>; })}
          </div>
          {move.squadEffects.length > 0 && <div className="engine-move-buff">
            <small className="form-hint">{move.conditionOn ? "Applied to every action. Turn it off to choose actions." : "Choose the actions this applies to."}</small>
            <button type="button" className="outline-button" onClick={() => setAgentEngineCondition(name, !move.conditionOn)}>{move.conditionOn ? "APPLY PER MOVE INSTEAD" : "APPLY TO ALL MOVES"}</button>
          </div>}
        </div>)}
      </div>}
      {teammateEngines.map(({ name, move }) => {
        const memberSteps = rotationStepsByAgent[name] ?? [];
        const assigned = memberSteps.filter((item) => (item.engineBuffs ?? []).some((key) => move.effects.some((effect) => effect.key === key))).length;
        return <div key={name} style={{ marginTop: 10, paddingTop: 8, borderTop: "1px solid var(--user-border, #294b32)" }}>
          <small className="form-hint" style={{ display: "block", marginBottom: 6 }}><b>{name}</b> · {move.engineName || "No W-Engine equipped"}</small>
          {!move.effects.length ? (!hasAnyBuff(move) && <small className="form-hint" style={{ display: "block" }}>{emptyMessage(move)}</small>) : <>
            <div className="rotation-buff-options">{move.effects.map((effect) => <label key={effect.key} className="rotation-buff-check"><input type="checkbox" disabled readOnly checked={move.conditionOn || memberSteps.some((item) => item.engineBuffs?.includes(effect.key))} /><span>{buffText(effect)}</span></label>)}</div>
            <div className="engine-move-buff">
              <small className="form-hint">{move.conditionOn ? "Active on every move." : `Assigned to ${assigned} of ${memberSteps.length} move${memberSteps.length === 1 ? "" : "s"}.`}</small>
              <button type="button" className="outline-button" onClick={() => setAgentEngineCondition(name, !move.conditionOn)}>{move.conditionOn ? "SWITCH TO PER MOVE" : "APPLY TO ALL MOVES"}</button>
              <button type="button" className="outline-button" onClick={() => openTeamRotationAgent(name)}>EDIT {name.toUpperCase()}</button>
            </div>
          </>}
          {squadPassives(name, move)}
        </div>;
      })}
    </details>;
  })()}
</div>{isSharpDamage && step.isMaimAction && <><label>Maim multiplier (%)<NumberStepper type="number" min="0" step="0.1" value={step.maimMultiplier} onChange={(event) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, maimMultiplier: event.target.value, manualMultiplier: true } : item))} /></label><label>Maim instances (0–3)<NumberStepper type="number" min="0" max="3" step="1" value={step.maimInstances} onChange={(event) => saveSteps(steps.map((item) => item.id === step.id ? { ...item, maimInstances: event.target.value } : item))} /></label></>}</div>{step.anomalyProc && <small className="form-hint">Standard types use ATK × AP/100. Polarity Disorder adds its AP-scaled term; Abloom uses the selected source element and source AP. Enter the original Disorder share or source AP for your rotation.</small>}</><div className="rotation-step-total">Estimated step damage <strong>{Math.round(stepDamage(step)).toLocaleString()}</strong></div></article>) : <div className="empty-database"><span>↻</span><h3>No actions yet</h3><p>Add a move, then enter the multiplier and number of hits shown on Gachabase.</p></div>}</div>{steps.length > 0 && <div className="rotation-header-actions rotation-bottom-actions"><button className="green-button" onClick={() => { const defaultMove = rotationAbilityOptions(currentAgent.name)[0]; setRotationStepsByAgent((saved) => ({ ...saved, [currentAgent.name]: [...(saved[currentAgent.name] ?? []), newRotationStep(defaultMove, currentAgent.name, skillLevelCap(mindscape), rememberedEngineBuffs(currentAgent.name))] })); }}>ADD ACTION</button><button className="outline-button" onClick={() => { const type = defaultAnomalyType(currentAgent.element); const anomalyStep = configureAnomalyProcStep(newRotationStep("Anomaly Proc", currentAgent.name, skillLevelCap(mindscape), rememberedEngineBuffs(currentAgent.name)), type, currentAgent.element, currentAgent.name, mindscape); setRotationStepsByAgent((saved) => ({ ...saved, [currentAgent.name]: [...(saved[currentAgent.name] ?? []), anomalyStep] })); }}>ADD ANOMALY PROC</button>{currentAgent.name === "Remielle" && <button className="outline-button" onClick={() => { const luminizeStep = configureLuminizeStep(newRotationStep("Luminize", currentAgent.name, skillLevelCap(mindscape), rememberedEngineBuffs(currentAgent.name))); setRotationStepsByAgent((saved) => ({ ...saved, [currentAgent.name]: [...(saved[currentAgent.name] ?? []), luminizeStep] })); }}>ADD LUMINIZE</button>}{sunnaCatGazeEligible && <button className="outline-button" onClick={() => { const trigger = currentAgent.specialty as "Attack" | "Anomaly"; const step: RotationStep = { ...newRotationStep("Cat’s Gaze", currentAgent.name, skillLevelCap(mindscape), rememberedEngineBuffs(currentAgent.name)), sunnasCatGaze: trigger, multiplier: trigger === "Anomaly" ? "480" : "300", hits: "1" }; setRotationStepsByAgent((saved) => ({ ...saved, [currentAgent.name]: [...(saved[currentAgent.name] ?? []), step] })); }}>ADD CAT’S GAZE</button>}{aftershockEligible && <button className="outline-button" onClick={() => { const step: RotationStep = { ...newRotationStep("Aftershock", currentAgent.name, skillLevelCap(mindscape), rememberedEngineBuffs(currentAgent.name)), isAftershock: true, aftershockProvider: teamAftershockProviders[0], skillLevel: String(aftershockSkillCap(teamAftershockProviders[0])), multiplier: aftershockStepMultiplier(teamAftershockProviders[0]), hits: "1" }; setRotationStepsByAgent((saved) => ({ ...saved, [currentAgent.name]: [...(saved[currentAgent.name] ?? []), step] })); }}>ADD AFTERSHOCK</button>}{selectedAgent && currentAgent.specialty === "Armorer" && isSharpDamage && <button className="outline-button" onClick={() => { const maimStep = { ...newRotationStep("Maim", currentAgent.name, skillLevelCap(mindscape), rememberedEngineBuffs(currentAgent.name)), isMaimAction: true, multiplier: "0", maimMultiplier: maimMultiplier || "0", maimInstances: Number(maimInstances) > 0 ? maimInstances : "1" }; setRotationStepsByAgent((saved) => ({ ...saved, [currentAgent.name]: [...(saved[currentAgent.name] ?? []), maimStep] })); }}>ADD MAIM</button>}</div>}<div className="rotation-total"><span>ESTIMATED ROTATION DAMAGE</span><strong>{Math.round(total).toLocaleString()}</strong><small>Uses current build, target defense/resistance, crit mode, and damage type.</small></div></>; })()}
            </section>
            <section className="panel"><div className="panel-heading"><div><div className="section-kicker">SOURCE</div><h3>Level 12 move data</h3></div></div><p className="muted-note">Move names and Lv. 12 multipliers are sourced from Gachabase for {currentAgent.name}. <a href={currentAgentMoveData?.source ?? "https://zzz.gachabase.net/agents/release/3.4.0?lang=en-US"} target="_blank" rel="noreferrer">Open agent source ↗</a> Multi-hit rows are summed for each complete move. Zero values are retained for moves with no direct damage multiplier.</p></section>
          
            <section className="panel combat-buffs-panel">
              <div className="panel-heading"><div><div className="section-kicker">TEAM EFFECTS</div><h3>Combat Buffs</h3></div><span className="tag">{currentAgent.name}</span></div>
              {renderCombatBuffs()}
            </section>
          </div>
        ) : activePage === "Fight Simulator" && teamRotationSummary ? (
          <FightSimulator teams={savedTeamPresets} teamId={savedTeamPresets.find((item) => item.name === rotationTeamName && item.team.filter(Boolean).slice().sort().join("|") === rotationTeamMembersKey)?.id ?? ""} onTeamChange={(id) => { setFightRotation(null); chooseFightTeam(id); }} activeRotationId={fightRotation?.id ?? ""} onUseRun={(run) => { setFightRotation(run); if (!run?.rotation) return; setTeamRotationDuration(String(run.loopSeconds)); if (run.teamId && Object.keys(run.rotation).some((member) => !team.includes(member))) chooseFightTeam(run.teamId); }} target={{ bossName: builtinEnemyPresets.find((item) => item.id === fightBoss?.id)?.name ?? (fightBoss ? "a custom boss" : "the calculator target"), defense: Number(enemyDefense) || 0, resistance: Number(enemyResistance) || 0, element: baseElementForAttribute(currentAgent.element) }} ruptureMembers={allAgents.filter((agent) => agent.specialty === "Rupture").map((agent) => agent.name)} fightBoss={fightBoss} onBossChange={setFightBoss} rows={teamRotationSummary.rows} loopSeconds={teamRotationDuration} onLoopSecondsChange={setTeamRotationDuration} defaultName={`${rotationTeamName && rotationTeamName !== "Unsaved team" ? `${rotationTeamName}: ` : ""}${currentAgent.name} ${mindscape}, ${teamRotationSummary.rows.length} ${teamRotationSummary.rows.length === 1 ? "agent" : "agents"}`} />
        ) : activePage === "Build Comparison" ? (
          <div className="comparison-page">
            <section className="comparison-hero">
              <div><span className="section-kicker">ZZZ DAMAGE LAB · BUILD ANALYSIS</span><h2>BUILD COMPARISON</h2><p>Compare builds under the same target and rotation settings.</p></div>
              <button className="green-button" onClick={() => { setComparisonBuilds([null, null]); setComparisonBuildNames(["Build A", "Build B"]); setComparisonBuildNotes(["", ""]); setComparisonBaselineIndex(0); }}>CLEAR ALL BUILDS</button>
            </section>
            <section className="panel">
              <div className="comparison-report-heading"><div><div className="section-kicker">DAMAGE REPORT</div><h3>BUILD PERFORMANCE</h3><p>Choose a baseline build; all report percentages compare against it.</p><label className="comparison-baseline-picker">COMPARE ALL AGAINST<Select value={comparisonBaselineIndex} onChange={(event) => setComparisonBaselineIndex(Number(event.target.value))}>{comparisonBuilds.map((snapshot, index) => <option value={index} key={index}>{String.fromCharCode(65 + index)} · {snapshot?.name ?? comparisonBuildNames[index] ?? `Build ${String.fromCharCode(65 + index)}`}</option>)}</Select></label></div><div className="comparison-actions"><button className="green-button comparison-add" onClick={() => { setComparisonBuilds((current) => [...current, null]); setComparisonBuildNames((current) => [...current, `Build ${String.fromCharCode(65 + current.length)}`]); setComparisonBuildNotes((current) => [...current, ""]); }}>+ ADD BUILD</button><button className="outline-button comparison-export" onClick={openComparisonPreview} disabled={!comparisonBuilds.some(Boolean)}>PREVIEW COMPARISON</button></div></div>
              <div className="comparison-inline-preview" aria-label="Comparison image preview">{comparisonPreviewLoading ? <div className="comparison-inline-preview-placeholder">Updating comparison image…</div> : comparisonPreviewUrl ? <img src={comparisonPreviewUrl} alt="Current build comparison report" /> : <div className="comparison-inline-preview-placeholder">Capture a build to preview the comparison image here.</div>}</div>
              <section className="comparison-capture-section" aria-label="Capture builds for comparison">
                <div className="comparison-loadouts-heading"><div><div className="section-kicker">CAPTURE SETUPS</div><h3>CAPTURE BUILDS</h3></div><span>Capture the current agent setup into a comparison slot</span></div>
                <div className="comparison-capture-grid">{comparisonBuilds.map((snapshot, slot) => <div className="comparison-capture-slot" key={slot}><b className="comparison-capture-letter">{String.fromCharCode(65 + slot)}</b><div className="comparison-capture-fields"><label>BUILD NAME<input value={snapshot?.name ?? comparisonBuildNames[slot] ?? `Build ${String.fromCharCode(65 + slot)}`} onChange={(event) => renameComparisonBuild(slot, event.target.value)} placeholder={`Build ${String.fromCharCode(65 + slot)}`} /></label><label>NOTES<textarea value={snapshot?.notes ?? comparisonBuildNotes[slot] ?? ""} onChange={(event) => updateComparisonBuildNotes(slot, event.target.value)} placeholder="Add notes for this build" rows={2} /></label></div><div className="comparison-capture-actions"><small>{snapshot ? `Saved ${snapshot.agent} setup` : "Ready for current setup"}</small><div><button className="green-button comparison-capture" disabled={!selectedAgent} onClick={() => captureComparisonBuild(slot)}>{snapshot ? "UPDATE CAPTURE" : "CAPTURE BUILD"}</button>{slot > 0 && <button className="comparison-remove" onClick={() => { setComparisonBuilds((current) => current.filter((_, index) => index !== slot)); setComparisonBuildNames((current) => current.filter((_, index) => index !== slot)); setComparisonBuildNotes((current) => current.filter((_, index) => index !== slot)); setComparisonBaselineIndex((current) => current === slot ? 0 : current > slot ? current - 1 : current); }} aria-label={`Remove Build ${String.fromCharCode(65 + slot)}`}>×</button>}</div></div></div>)}</div>
              </section>
              <section className="comparison-loadouts" aria-label="Compared teams and equipment">
                <div className="comparison-loadouts-heading"><div><div className="section-kicker">LOADOUT OVERVIEW</div><h3>TEAM & EQUIPMENT</h3></div><span>Captured setup for each build</span></div>
                <div className="comparison-loadout-grid">{comparisonBuilds.map((snapshot, index) => {
                  const members = snapshot ? (snapshot.team.filter(Boolean).length ? snapshot.team.filter(Boolean) : [snapshot.agent]) : [];
                  return <article className="comparison-loadout" key={index}>
                    <div className="comparison-loadout-title"><b>{String.fromCharCode(65 + index)}</b><span><strong>{snapshot?.name ?? comparisonBuildNames[index] ?? `Build ${String.fromCharCode(65 + index)}`}</strong><small>{snapshot ? `${snapshot.agent} · ${snapshot.element} ${snapshot.specialty}` : "No build captured"}</small></span><button className="green-button comparison-use-team" disabled={!snapshot} onClick={() => snapshot && loadCapturedTeam(snapshot)}>USE TEAM</button></div>
                    <div className="comparison-loadout-body">
                      <div className="comparison-team-icons">{members.length ? members.map((name, memberIndex) => { const agent = allAgents.find((item) => item.name === name); return <span className="comparison-team-icon" key={`${name}-${memberIndex}`} title={name}>{agent?.portrait ? <img src={agent.portrait} alt={name} /> : <i>{name.slice(0, 1)}</i>}</span>; }) : <span className="comparison-empty">Capture a build to show its team</span>}</div>
                      <div className="comparison-loadout-notes"><div><small>TEAM</small><strong>{snapshot ? members.join(" · ") : "Capture a build to show its team"}</strong></div><div><small>EQUIPMENT</small><strong>{snapshot ? `${snapshot.engine || "No W-Engine"} ${snapshot.engineRefinement ?? ""} · ${snapshot.driveSets.length ? snapshot.driveSets.join(" / ") : "No Drive Disc sets"}` : "Capture a build to show equipment"}</strong></div>{snapshot?.bangboo && <div><small>BANGBOO</small><strong>{snapshot.bangboo}</strong></div>}{snapshot?.engineEffect && <div><small>W-ENGINE EFFECT</small><strong>{snapshot.engineEffect}</strong></div>}{snapshot?.notes?.trim() && <div><small>NOTES</small><strong>{snapshot.notes}</strong></div>}</div>
                    </div>
                  </article>;
                })}</div>
              </section>
              <div className="comparison-table-wrap">
                <table className="comparison-table comparison-report-table">
                  <thead><tr><th>Build / Agent</th><th>One-hit DMG</th><th>% DMG</th><th>Rotation DMG</th><th>Rotation DPS</th><th>% Rotation</th><th>% DPS</th></tr></thead>
                  <tbody>
                {comparisonBuilds.map((snapshot, slot) => {
                  const baseline = comparisonBuilds[comparisonBaselineIndex];
                  const buildLabel = `Build ${String.fromCharCode(65 + slot)}`;
                  const damagePercent = snapshot && baseline && baseline.damage !== 0 ? snapshot.damage / baseline.damage * 100 : null;
                  const rotationPercent = snapshot && baseline && baseline.rotationDamage !== 0 ? snapshot.rotationDamage / baseline.rotationDamage * 100 : null;
                  const rotationDps = snapshot && snapshot.rotationDurationSeconds > 0 ? snapshot.rotationDamage / snapshot.rotationDurationSeconds : null;
                  const baselineDps = baseline && baseline.rotationDurationSeconds > 0 ? baseline.rotationDamage / baseline.rotationDurationSeconds : null;
                  const dpsPercent = rotationDps !== null && baselineDps !== null && baselineDps !== 0 ? rotationDps / baselineDps * 100 : null;
                  return (
                    <tr className={slot === comparisonBaselineIndex ? "comparison-baseline-row" : ""} key={slot}>
                      <td><div className="comparison-name-cell"><b>{String.fromCharCode(65 + slot)}</b><span><strong>{snapshot?.name ?? comparisonBuildNames[slot] ?? buildLabel}</strong><small>{snapshot ? `${snapshot.agent} · ${snapshot.element} ${snapshot.specialty}` : "No snapshot captured"}</small></span>{slot === comparisonBaselineIndex && <em>BASELINE</em>}</div></td>
                      <td className="comparison-number">{snapshot ? Math.round(snapshot.damage).toLocaleString() : "—"}</td>
                      <td className="comparison-number comparison-percent">{damagePercent === null ? "—" : `${damagePercent.toFixed(2)}%`}</td>
                      <td className="comparison-number">{snapshot ? Math.round(snapshot.rotationDamage).toLocaleString() : "—"}<small>{snapshot?.rotationName ?? ""}</small></td>
                      <td className="comparison-number">{rotationDps === null ? "—" : Math.round(rotationDps).toLocaleString()}<small>{snapshot?.rotationDurationSeconds ? `${snapshot.rotationDurationSeconds}s duration` : "Add duration"}</small></td>
                      <td className="comparison-number comparison-percent">{rotationPercent === null ? "—" : `${rotationPercent.toFixed(2)}%`}</td>
                      <td className="comparison-number comparison-percent">{dpsPercent === null ? "—" : `${dpsPercent.toFixed(2)}%`}</td>
                    </tr>
                  );
                })}
                  </tbody>
                </table>
              </div>
              <div className="comparison-report-foot">Rotation DPS is rotation damage divided by the duration entered in Rotations. Add a duration to each rotation before capturing it; percentages are relative to the selected baseline.</div>
            </section>
            <section className="panel">
              <div className="panel-heading"><div><div className="section-kicker">FINAL STATS</div><h3>Side-by-side comparison</h3></div></div>
              {comparisonBuilds[0] && comparisonBuilds[1] ? (
                <div className="comparison-table-wrap comparison-stat-wrap">
                  <table className="comparison-table">
                    <thead><tr><th>Stat</th><th>{comparisonBuilds[0].name}</th><th>{comparisonBuilds[1].name}</th><th>B − A</th></tr></thead>
                    <tbody>{statNames.map((stat) => {
                      const valueA = Number(comparisonBuilds[0]?.stats[stat] ?? 0);
                      const valueB = Number(comparisonBuilds[1]?.stats[stat] ?? 0);
                      const delta = valueB - valueA;
                      const precision = stat === "Energy Regen" ? 2 : 1;
                      const unit = percentageDriveSubstats.has(stat) || ["PEN Ratio", "Overcrit", "Laceration DMG", elementDamageStat].includes(stat) ? "%" : "";
                      return <tr key={stat}><th>{stat}</th><td>{valueA.toFixed(precision)}{unit}</td><td>{valueB.toFixed(precision)}{unit}</td><td className={delta > 0 ? "comparison-positive" : delta < 0 ? "comparison-negative" : ""}>{delta > 0 ? "+" : ""}{delta.toFixed(precision)}{unit}</td></tr>;
                    })}</tbody>
                  </table>
                </div>
              ) : <p className="muted-note">Capture both Build A and Build B to see their final-stat differences.</p>}
            </section>
            <section className="panel">
              <div className="panel-heading"><div><div className="section-kicker">DAMAGE COMPARISON</div><h3>Estimated one-hit damage</h3></div></div>
              {comparisonBuilds[0] && comparisonBuilds[1] ? (() => {
                const damageA = comparisonBuilds[0]?.damage ?? 0;
                const damageB = comparisonBuilds[1]?.damage ?? 0;
                const difference = damageB - damageA;
                const percentDifference = damageA === 0 ? null : (difference / damageA) * 100;
                return <div className="comparison-damage-values">
                  <div><span>{comparisonBuilds[0]?.name}</span><strong>{Math.round(damageA).toLocaleString()}</strong></div>
                  <div><span>{comparisonBuilds[1]?.name}</span><strong>{Math.round(damageB).toLocaleString()}</strong></div>
                  <div><span>B − A</span><strong className={difference > 0 ? "comparison-positive" : difference < 0 ? "comparison-negative" : ""}>{difference > 0 ? "+" : ""}{Math.round(difference).toLocaleString()}</strong><small>{percentDifference === null ? "—" : (percentDifference > 0 ? "+" : "") + percentDifference.toFixed(1) + "%"}</small></div>
                </div>;
              })() : <p className="muted-note">Capture both builds to compare their saved damage estimates.</p>}
              <p className="muted-note">Each snapshot stores its damage settings and estimate at capture time. Update either snapshot after changing settings.</p>
            </section>
            <section className="panel">
              <div className="panel-heading"><div><div className="section-kicker">ROTATION COMPARISON</div><h3>Saved rotation damage</h3></div></div>
              {comparisonBuilds[0] && comparisonBuilds[1] ? (() => {
                const damageA = comparisonBuilds[0]?.rotationDamage ?? 0;
                const damageB = comparisonBuilds[1]?.rotationDamage ?? 0;
                const difference = damageB - damageA;
                const percentDifference = damageA === 0 ? null : difference / damageA * 100;
                return <div className="comparison-damage-values">
                  <div><span>{comparisonBuilds[0]?.name} · {comparisonBuilds[0]?.rotationName}</span><strong>{Math.round(damageA).toLocaleString()}</strong></div>
                  <div><span>{comparisonBuilds[1]?.name} · {comparisonBuilds[1]?.rotationName}</span><strong>{Math.round(damageB).toLocaleString()}</strong></div>
                  <div><span>B − A rotation damage</span><strong className={difference > 0 ? "comparison-positive" : difference < 0 ? "comparison-negative" : ""}>{difference > 0 ? "+" : ""}{Math.round(difference).toLocaleString()}</strong><small>{percentDifference === null ? "—" : (difference > 0 ? "+" : "") + percentDifference.toFixed(1) + "%"}</small></div>
                </div>;
              })() : <p className="muted-note">Capture both builds with their saved or current rotations to compare rotation damage.</p>}
              <p className="muted-note">Rotation estimates are captured with the selected build and its current calculator settings.</p>
            </section>
          </div>
        ) : activePage === "Settings" ? (
          <div className="settings-page">
            <section className="welcome-row settings-welcome"><div><div className="section-kicker">WORKSPACE PREFERENCES</div><h2>Settings</h2><p>Sync saves, customize the workspace, and manage saved data.</p></div><span className="tag">SAVED IN THIS BROWSER</span></section>

          <div className="save-sync-page">
            <section className="welcome-row"><div><div className="section-kicker">CROSS DEVICE TRANSFER</div><h2>Save Sync</h2><p>Move your saved builds and workspace data between your computer and phone.</p></div><span className="tag">GOOGLE DRIVE</span></section>
            <section className="panel save-sync-panel">
              <div className="section-kicker">HOW IT WORKS</div>
              <h3>Sync through Google Drive</h3>
              <p className="muted-note">Connect the same Google account on both devices. Upload the saves from one device, then restore them on the other. The save is kept in Google Drive’s private app-data folder, which is only accessible to this app.</p>
              {!googleClientId && <p className="save-sync-setup-note">Google Drive needs an OAuth web client ID configured for this deployment. Add <code>NEXT_PUBLIC_GOOGLE_CLIENT_ID</code> to the Vercel project after creating the Google OAuth client.</p>}
              <div className="save-sync-actions">
                <button type="button" className="green-button" disabled={!googleClientId || !googleAuthReady} onClick={connectGoogleDrive}>{driveAccessToken ? "RECONNECT GOOGLE DRIVE" : googleAuthReady ? "CONNECT GOOGLE DRIVE" : "LOADING GOOGLE SIGN-IN…"}</button>
                <button type="button" className="outline-button" disabled={!driveAccessToken} onClick={() => void uploadSaveToDrive()}>UPLOAD THIS DEVICE TO DRIVE</button>
                <button type="button" className="outline-button" disabled={!driveAccessToken} onClick={() => void restoreSaveFromDrive()}>RESTORE FROM DRIVE</button>
                {driveAccessToken && <button type="button" className="outline-button" onClick={() => { setDriveAccessToken(""); setSaveSyncStatus("Cleared Google Drive access for this browser session."); }}>CLEAR SESSION</button>}
              </div>
              <p className="save-sync-status" role="status" aria-live="polite">{saveSyncStatus || "The save includes builds, custom agents and equipment, teams, rotations, favorites, and personalization: colors, backgrounds, font sizes, and custom fonts."}</p>
              <details className="save-sync-backup"><summary>USE A SAVE FILE INSTEAD</summary><p className="muted-note">Export a portable backup to send through AirDrop, messages, or another file transfer app.</p><div className="save-sync-actions"><button type="button" className="outline-button" onClick={() => void exportSaveData()}>SHARE OR DOWNLOAD SAVE</button><button type="button" className="outline-button" onClick={() => saveSyncFileInput.current?.click()}>IMPORT SAVE FILE</button><input ref={saveSyncFileInput} className="save-sync-file-input" type="file" accept=".json,application/json" onChange={(event) => void importSaveData(event)} /></div></details>
            </section>
          </div>

          <div className="appearance-page">
            <section className="welcome-row">
              <div><div className="section-kicker">PERSONALIZATION</div><h2>Appearance</h2><p>Choose the colors and background style for this workspace.</p></div>
              <span className="tag">SAVED IN THIS BROWSER</span>
            </section>
            <section className="panel">
              <div className="panel-heading"><div><div className="section-kicker">CUSTOM THEME</div><h3>Color and background</h3></div><button type="button" className="outline-button" onClick={() => setAppearance(defaultAppearance)}>RESET DEFAULTS</button></div>
              <div className="appearance-presets">
                <div className="section-kicker">COLOR PRESETS</div>
                <div className="appearance-preset-grid">
                  {colorPresets.map((preset) => {
                    const selected = appearance.accent === preset.a && appearance.background === "#000000" && appearance.gradient;
                    return (
                      <button key={preset.id} type="button" className={`appearance-preset${selected ? " selected" : ""}`} aria-pressed={selected} onClick={() => setAppearance((previous) => applyColorPreset(previous, preset))} style={{ background: `linear-gradient(135deg, #000000, ${mixHex("#000000", preset.a, 0.28)})`, borderColor: selected ? preset.a : mixHex("#000000", preset.a, 0.5) }}>
                        <span style={{ backgroundImage: `linear-gradient(90deg, ${preset.a}, ${preset.b})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", WebkitTextFillColor: "transparent" }}>{preset.label.toUpperCase()}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="muted-note">Presets change colors and gradients only. You can still fine-tune anything below, or press Reset defaults to go back.</p>
              </div>
              <div className="appearance-grid">
                <label className="appearance-color-control">ACCENT COLOR<div><DraggableColorPicker value={appearance.accent} label="accent" onChange={(value) => setAppearance((previous) => ({ ...previous, accent: value }))} /><code>{appearance.accent.toUpperCase()}</code></div></label>
                <div className="appearance-theme-picker"><ThemeColorPicker label="PANEL COLOR" color={appearance.panel} settings={appearance.panelGradient} onColorChange={(value) => setAppearance((previous) => ({ ...previous, panel: value }))} onSettingsChange={(patch) => setAppearance((previous) => ({ ...previous, panelGradient: { ...previous.panelGradient, ...patch } }))} /><code>{appearance.panel.toUpperCase()}</code></div>
                <label className="appearance-color-control">INPUT COLOR<div><DraggableColorPicker value={appearance.control} label="input and control" onChange={(value) => setAppearance((previous) => ({ ...previous, control: value }))} /><code>{appearance.control.toUpperCase()}</code></div></label>
                <label className="appearance-color-control">BORDER COLOR<div><DraggableColorPicker value={appearance.border} label="border" onChange={(value) => setAppearance((previous) => ({ ...previous, border: value }))} /><code>{appearance.border.toUpperCase()}</code></div></label>
                <label className="appearance-color-control">SECONDARY TEXT<div><DraggableColorPicker value={appearance.mutedText} label="secondary text" onChange={(value) => setAppearance((previous) => ({ ...previous, mutedText: value }))} /><code>{appearance.mutedText.toUpperCase()}</code></div></label>
                <label className="appearance-color-control">SIDEBAR MENU TEXT<div><DraggableColorPicker value={appearance.sidebarText} label="sidebar menu text" onChange={(value) => setAppearance((previous) => ({ ...previous, sidebarText: value }))} /><code>{appearance.sidebarText.toUpperCase()}</code></div></label>
                <label className="appearance-color-control">SIDEBAR ICONS<div><DraggableColorPicker value={(appearance.sidebarIcon ?? appearance.accent)} label="sidebar icons" onChange={(value) => setAppearance((previous) => ({ ...previous, sidebarIcon: value }))} /><code>{(appearance.sidebarIcon ?? appearance.accent).toUpperCase()}</code></div></label>
                <label className="appearance-color-control">ACTIVE SIDEBAR BORDER<div><DraggableColorPicker value={(appearance.sidebarActiveBorder ?? mixHex(appearance.sidebarActiveBackground, appearance.sidebarActiveText, 0.35))} label="active sidebar border" onChange={(value) => setAppearance((previous) => ({ ...previous, sidebarActiveBorder: value }))} /><code>{(appearance.sidebarActiveBorder ?? mixHex(appearance.sidebarActiveBackground, appearance.sidebarActiveText, 0.35)).toUpperCase()}</code></div></label>
                <label className="appearance-color-control">CARD COLOR<div><DraggableColorPicker value={appearance.card} label="card" onChange={(value) => setAppearance((previous) => ({ ...previous, card: value }))} /><code>{appearance.card.toUpperCase()}</code></div></label>
                <label className="appearance-color-control">OUTLINE BUTTON TEXT<div><DraggableColorPicker value={appearance.outlineButtonText} label="outline button text" onChange={(value) => setAppearance((previous) => ({ ...previous, outlineButtonText: value }))} /><code>{appearance.outlineButtonText.toUpperCase()}</code></div></label>
                <label className="appearance-color-control">GREEN BUTTON TEXT<div><DraggableColorPicker value={appearance.primaryButtonText} label="primary button text" onChange={(value) => setAppearance((previous) => ({ ...previous, primaryButtonText: value }))} /><code>{appearance.primaryButtonText.toUpperCase()}</code></div></label>
                <label className="appearance-color-control">DANGER BUTTON<div><DraggableColorPicker value={appearance.dangerButton} label="danger button" onChange={(value) => setAppearance((previous) => ({ ...previous, dangerButton: value }))} /><code>{appearance.dangerButton.toUpperCase()}</code></div></label>
                <label className="appearance-color-control">EMPTY SLOT CENTER<div><DraggableColorPicker value={appearance.slotCenter} label="empty slot center" onChange={(value) => setAppearance((previous) => ({ ...previous, slotCenter: value }))} /><code>{appearance.slotCenter.toUpperCase()}</code></div></label>
                <label className="appearance-color-control">EMPTY SLOT EDGE<div><DraggableColorPicker value={appearance.slotEdge} label="empty slot edge" onChange={(value) => setAppearance((previous) => ({ ...previous, slotEdge: value }))} /><code>{appearance.slotEdge.toUpperCase()}</code></div></label>
                <div className="appearance-live-preview" aria-label="Live preview of the colors above">
                  <span className="appearance-live-preview-title">LIVE PREVIEW</span>
                  <div className="appearance-live-preview-grid">
                    <div className="appearance-live-preview-item appearance-live-preview-sidebar"><small>SIDEBAR MENU TEXT</small><button type="button" tabIndex={-1} className="nav-item" style={{ fontSize: `${12 * appearance.sidebarFontScale}px`, lineHeight: 1.25, minHeight: `${44 * appearance.sidebarFontScale}px`, gap: 12 }}><span className="nav-icon" style={{ display: "flex", flex: `0 0 ${20 * appearance.sidebarFontScale}px`, width: `${20 * appearance.sidebarFontScale}px`, height: `${20 * appearance.sidebarFontScale}px`, alignItems: "center", justifyContent: "center", lineHeight: 1, fontSize: `${18 * appearance.sidebarFontScale}px` }}>◈</span><span className="nav-label" style={{ display: "block", lineHeight: 1.25, fontSize: `${12 * appearance.sidebarFontScale}px` }}>Inactive item</span></button><button type="button" tabIndex={-1} className={`nav-item active ${appearance.sidebarActiveTextGradient.enabled ? "gradient-active-text" : ""}`} style={{ fontSize: `${12 * appearance.sidebarFontScale}px`, lineHeight: 1.25, minHeight: `${44 * appearance.sidebarFontScale}px`, gap: 12, background: appearance.sidebarActiveBackgroundGradient.enabled ? appearanceGradient(appearance.sidebarActiveBackgroundGradient.colors, appearance.sidebarActiveBackgroundGradient.style, appearance.sidebarActiveBackgroundGradient.angle, appearance.sidebarActiveBackgroundGradient.radius, appearance.sidebarActiveBackgroundGradient.x, appearance.sidebarActiveBackgroundGradient.y) : appearance.sidebarActiveBackground, color: appearance.sidebarActiveTextGradient.enabled ? undefined : appearance.sidebarActiveText }}><span className="nav-icon" style={{ display: "flex", flex: `0 0 ${20 * appearance.sidebarFontScale}px`, width: `${20 * appearance.sidebarFontScale}px`, height: `${20 * appearance.sidebarFontScale}px`, alignItems: "center", justifyContent: "center", lineHeight: 1, fontSize: `${18 * appearance.sidebarFontScale}px` }}>◈</span><span className="nav-label" style={{ display: "block", lineHeight: 1.25, fontSize: `${12 * appearance.sidebarFontScale}px` }}>Active item</span></button></div>
                    <div className="appearance-live-preview-item"><small>CARD COLOR · SECONDARY TEXT</small><div className="showcase-build-card"><strong>Agent name</strong><p>Secondary text sample · Build #1 | Mindscape: M0</p></div></div>
                    <div className="appearance-live-preview-item"><small>BUTTONS</small><div className="appearance-live-preview-buttons"><button type="button" tabIndex={-1} className="outline-button">OUTLINE</button><button type="button" tabIndex={-1} className="green-button">GREEN</button><button type="button" tabIndex={-1} className="danger-button">DANGER</button><span className="tag">BADGE</span></div></div>
                    <div className="appearance-live-preview-item"><small>EMPTY SLOT CENTER · EDGE</small><div className="team-builder-portrait appearance-live-preview-slot">+</div></div>
                  </div>
                </div>
                <label className="appearance-size-control">WEBSITE TEXT SIZE <div><input type="range" min="0.75" max="1.5" step="0.05" value={appearance.fontScale} onChange={(event) => setAppearance((previous) => ({ ...previous, fontScale: Number(event.target.value) }))} /><output>{Math.round(appearance.fontScale * 100)}%</output></div></label>
                <label className="appearance-size-control">SIDEBAR TEXT SIZE <div><input type="range" min="0.75" max="1.5" step="0.05" value={appearance.sidebarFontScale} onChange={(event) => setAppearance((previous) => ({ ...previous, sidebarFontScale: Number(event.target.value) }))} /><output>{Math.round(appearance.sidebarFontScale * 100)}%</output></div></label>
                <div className="appearance-theme-picker"><ThemeColorPicker label="SECTION LABELS & BADGES" color={appearance.labelAccent} settings={appearance.labelAccentGradient} onColorChange={(value) => setAppearance((previous) => ({ ...previous, labelAccent: value }))} onSettingsChange={(patch) => setAppearance((previous) => ({ ...previous, labelAccentGradient: { ...previous.labelAccentGradient, ...patch } }))} /><code>{appearance.labelAccent.toUpperCase()}</code></div>
                <div className="appearance-theme-picker"><ThemeColorPicker label="ACTIVE SIDEBAR BACKGROUND" color={appearance.sidebarActiveBackground} settings={appearance.sidebarActiveBackgroundGradient} onColorChange={(value) => setAppearance((previous) => ({ ...previous, sidebarActiveBackground: value }))} onSettingsChange={(patch) => setAppearance((previous) => ({ ...previous, sidebarActiveBackgroundGradient: { ...previous.sidebarActiveBackgroundGradient, ...patch } }))} /><code>{appearance.sidebarActiveBackground.toUpperCase()}</code></div>
                <div className="appearance-theme-picker"><ThemeColorPicker label="ACTIVE SIDEBAR TEXT" color={appearance.sidebarActiveText} settings={appearance.sidebarActiveTextGradient} onColorChange={(value) => setAppearance((previous) => ({ ...previous, sidebarActiveText: value }))} onSettingsChange={(patch) => setAppearance((previous) => ({ ...previous, sidebarActiveTextGradient: { ...previous.sidebarActiveTextGradient, ...patch } }))} /><code>{appearance.sidebarActiveText.toUpperCase()}</code></div>
                <AppearanceColorPicker label="BACKGROUND" solidColor={appearance.background} gradientColors={appearance.gradientColors} gradient={appearance.gradient} gradientStyle={appearance.gradientStyle} gradientAngle={appearance.gradientAngle} gradientRadius={appearance.gradientRadius} gradientX={appearance.gradientX} gradientY={appearance.gradientY}
                  onSolidChange={(value) => setAppearance((previous) => ({ ...previous, background: value, gradientColors: [value, ...previous.gradientColors.slice(1)] }))}
                  onGradientChange={(value) => setAppearance((previous) => ({ ...previous, gradient: value }))}
                  onGradientColorsChange={(colors) => setAppearance((previous) => ({ ...previous, background: colors[0] ?? previous.background, gradientEnd: colors[colors.length - 1] ?? previous.gradientEnd, gradientColors: colors }))}
                  onGradientStyleChange={(value) => setAppearance((previous) => ({ ...previous, gradientStyle: value, gradient: true }))}
                  onGradientAngleChange={(value) => setAppearance((previous) => ({ ...previous, gradientAngle: value, gradient: true }))}
                  onGradientRadiusChange={(value) => setAppearance((previous) => ({ ...previous, gradientRadius: value, gradient: true }))}
                  onGradientPositionChange={(axis, value) => setAppearance((previous) => ({ ...previous, [axis === "x" ? "gradientX" : "gradientY"]: value, gradient: true }))} />
                <AppearanceColorPicker label="SIDEBAR" solidColor={appearance.sidebar} gradientColors={appearance.sidebarGradientColors} gradient={appearance.sidebarGradient} gradientStyle={appearance.sidebarGradientStyle} gradientAngle={appearance.sidebarGradientAngle} gradientRadius={appearance.sidebarGradientRadius} gradientX={appearance.sidebarGradientX} gradientY={appearance.sidebarGradientY}
                  onSolidChange={(value) => setAppearance((previous) => ({ ...previous, sidebar: value, sidebarGradientColors: [value, ...previous.sidebarGradientColors.slice(1)] }))}
                  onGradientChange={(value) => setAppearance((previous) => ({ ...previous, sidebarGradient: value }))}
                  onGradientColorsChange={(colors) => setAppearance((previous) => ({ ...previous, sidebar: colors[0] ?? previous.sidebar, sidebarGradientEnd: colors[colors.length - 1] ?? previous.sidebarGradientEnd, sidebarGradientColors: colors }))}
                  onGradientStyleChange={(value) => setAppearance((previous) => ({ ...previous, sidebarGradientStyle: value, sidebarGradient: true }))}
                  onGradientAngleChange={(value) => setAppearance((previous) => ({ ...previous, sidebarGradientAngle: value, sidebarGradient: true }))}
                  onGradientRadiusChange={(value) => setAppearance((previous) => ({ ...previous, sidebarGradientRadius: value, sidebarGradient: true }))}
                  onGradientPositionChange={(axis, value) => setAppearance((previous) => ({ ...previous, [axis === "x" ? "sidebarGradientX" : "sidebarGradientY"]: value, sidebarGradient: true }))} />
                <label className="appearance-color-control">TEXT COLOR<div><DraggableColorPicker value={appearance.text} label="text" onChange={(value) => setAppearance((previous) => ({ ...previous, text: value }))} /><code>{appearance.text.toUpperCase()}</code></div></label>
                <label className="appearance-color-control">FONT<Select value={appearance.fontFamily} onChange={(event) => setAppearance((previous) => ({ ...previous, fontFamily: event.target.value }))}>{appFontOptions.map((font) => <option key={font} value={font}>{font}</option>)}</Select><small className="appearance-font-name">{appearance.fontDataUrl ? "An uploaded custom font is active and overrides this choice." : "Used everywhere in the app. Upload a custom font below to override it."}</small></label>
                <label className="appearance-color-control">FONT STYLE<Select value={appearance.fontStyle} onChange={(event) => setAppearance((previous) => ({ ...previous, fontStyle: event.target.value as AppFontStyle }))}>{appFontStyleOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</Select><small className="appearance-font-name">Regular, Bold, Italic or Bold Italic. Headings and buttons that are already bold stay bold.</small></label>
                <div className="appearance-color-control"><span>CUSTOM FONT</span><div className="appearance-font-actions"><label className="font-upload-button">{appearance.fontName ? "CHANGE FONT" : "UPLOAD FONT"}<input type="file" accept=".woff,.woff2,.ttf,.otf,font/woff,font/woff2,font/ttf,font/otf" onChange={(event) => { const file = event.target.files?.[0]; if (!file) return; const extension = file.name.split(".").pop()?.toLowerCase() ?? ""; if (!["woff", "woff2", "ttf", "otf"].includes(extension)) { setFontUploadStatus("Choose a WOFF, WOFF2, TTF, or OTF font file."); return; } if (file.size > 2 * 1024 * 1024) { setFontUploadStatus("Font files must be 2 MB or smaller."); return; } const reader = new FileReader(); reader.onload = () => { if (typeof reader.result === "string") { setAppearance((previous) => ({ ...previous, fontDataUrl: reader.result as string, fontFormat: extension, fontName: file.name })); setFontUploadStatus(`${file.name} loaded and saved in this browser.`); } }; reader.onerror = () => setFontUploadStatus("Could not read that font file."); reader.readAsDataURL(file); event.currentTarget.value = ""; }} /></label>{appearance.fontName && <button type="button" className="outline-button" onClick={() => { setAppearance((previous) => ({ ...previous, fontDataUrl: "", fontFormat: "", fontName: "" })); setFontUploadStatus("Custom font removed."); }}>REMOVE FONT</button>}</div>{appearance.fontName && <small className="appearance-font-name">{appearance.fontName}</small>}{fontUploadStatus && <small className="appearance-font-status" role="status">{fontUploadStatus}</small>}</div>
                <div className="appearance-color-control appearance-outline-controls"><span>FONT OUTLINE</span><label className="appearance-outline-toggle"><input type="checkbox" checked={appearance.textOutline} onChange={(event) => setAppearance((previous) => ({ ...previous, textOutline: event.target.checked }))} /> ENABLE TEXT OUTLINE</label>{appearance.textOutline && <><label>OUTLINE COLOR<div><DraggableColorPicker value={appearance.textOutlineColor} label="outline" onChange={(value) => setAppearance((previous) => ({ ...previous, textOutlineColor: value }))} /><code>{appearance.textOutlineColor.toUpperCase()}</code></div></label><label>OUTLINE SIZE<div className="appearance-outline-size"><input type="range" min="0.5" max="3" step="0.5" value={appearance.textOutlineWidth} onChange={(event) => setAppearance((previous) => ({ ...previous, textOutlineWidth: Number(event.target.value) }))} /><code>{appearance.textOutlineWidth}px</code></div></label></>}</div>
              </div>
              <div className="appearance-preview" style={{ background: appearance.gradient ? appearanceGradient(appearance.gradientColors, appearance.gradientStyle, appearance.gradientAngle, appearance.gradientRadius, appearance.gradientX, appearance.gradientY) : appearance.background, color: appearance.text, fontFamily: 'Quicksand, sans-serif', fontWeight: 600, WebkitTextStroke: appearance.textOutline ? `${appearance.textOutlineWidth}px ${appearance.textOutlineColor}` : undefined }}><aside style={{ background: appearance.sidebarGradient ? appearanceGradient(appearance.sidebarGradientColors, appearance.sidebarGradientStyle, appearance.sidebarGradientAngle, appearance.sidebarGradientRadius, appearance.sidebarGradientX, appearance.sidebarGradientY) : appearance.sidebar }}>SIDEBAR PREVIEW</aside><div className="appearance-panel-preview" style={{ background: appearance.panelGradient.enabled ? appearanceGradient(appearance.panelGradient.colors, appearance.panelGradient.style, appearance.panelGradient.angle, appearance.panelGradient.radius, appearance.panelGradient.x, appearance.panelGradient.y) : appearance.panel, borderColor: appearance.border }}>PANEL PREVIEW</div><div><span style={{ color: appearance.accent }}>ACCENT PREVIEW</span><strong>Custom workspace colors</strong><small>Your style is saved on this device and restored when you reload.</small></div></div>
            </section>
          </div>

          <div className="settings-favorites">
            {favoritesView}
          </div>

          <div className="batch-delete-page">
            <section className="welcome-row"><div><div className="section-kicker">DATA MANAGEMENT</div><h2>Batch Delete</h2><p>Remove saved items in bulk. Each action asks you to confirm before deleting.</p></div><span className="tag">LOCAL DATA</span></section>
            <section className="panel"><div className="batch-delete-grid">
              <article className="batch-delete-item"><div><h3>Saved character builds</h3><p>Builds saved from the calculator or copied from imported builds.</p><span>{personalCharacterBuilds.length} items</span></div><button type="button" className="danger-button" disabled={!personalCharacterBuilds.length} onClick={() => batchDeleteCharacterBuilds(false)}>DELETE ALL BUILDS</button></article>
              <article className="batch-delete-item"><div><h3>Imported builds</h3><p>Removes imported showcase builds from the Build Import page.</p><span>{importedBuilds.length} items</span></div><button type="button" className="danger-button" disabled={!importedBuilds.length} onClick={() => batchDeleteCharacterBuilds(true)}>DELETE ALL IMPORTS</button></article>
              <article className="batch-delete-item"><div><h3>Saved rotations</h3><p>Deletes saved rotation presets while leaving the current editor steps intact.</p><span>{savedRotations.length} items</span></div><button type="button" className="danger-button" disabled={!savedRotations.length} onClick={() => { if (!window.confirm(`Delete all ${savedRotations.length} saved rotations? This cannot be undone.`)) return; setSavedRotations([]); setSelectedRotationId(""); }}>DELETE ALL ROTATIONS</button></article>
              <article className="batch-delete-item"><div><h3>Saved team presets</h3><p>Deletes named teams saved from the Team Builder page.</p><span>{savedTeamPresets.length} items</span></div><button type="button" className="danger-button" disabled={!savedTeamPresets.length} onClick={() => { if (!window.confirm(`Delete all ${savedTeamPresets.length} saved team presets? This cannot be undone.`)) return; setSavedTeamPresets([]); setSelectedTeamPresetId(""); }}>DELETE ALL TEAMS</button></article>
              <article className="batch-delete-item"><div><h3>Custom agents</h3><p>Deletes custom agents and their associated saved builds, rotations, and team assignments.</p><span>{customAgents.length} items</span></div><button type="button" className="danger-button" disabled={!customAgents.length} onClick={() => { if (!window.confirm(`Delete all ${customAgents.length} custom agents and their associated data? This cannot be undone.`)) return; [...customAgents].forEach(deleteCustomAgent); }}>DELETE ALL CUSTOM AGENTS</button></article>
              <article className="batch-delete-item"><div><h3>Custom W-Engines</h3><p>Deletes W-Engines added to the custom catalog.</p><span>{customWEngines.length} items</span></div><button type="button" className="danger-button" disabled={!customWEngines.length} onClick={() => { if (!window.confirm(`Delete all ${customWEngines.length} custom W-Engines? This cannot be undone.`)) return; const engineNames = new Set(customWEngines.map((item) => item.name)); setCustomWEngines([]); setTeamEngineSelections((previous) => previous.map((name) => engineNames.has(name) ? "" : name)); if (engineNames.has(engine)) { setEngine("Select W-Engine"); setEngineEffectEnabled(true); } }}>DELETE ALL W-ENGINES</button></article>
              <article className="batch-delete-item"><div><h3>Custom Drive Disc sets</h3><p>Deletes Drive Disc sets added to the custom catalog.</p><span>{customDiscDrives.length} items</span></div><button type="button" className="danger-button" disabled={!customDiscDrives.length} onClick={() => { if (!window.confirm(`Delete all ${customDiscDrives.length} custom Drive Disc sets? This cannot be undone.`)) return; setCustomDiscDrives([]); }}>DELETE ALL DISC SETS</button></article>
            </div></section>
          </div>
          </div>
        ) : (
          <section className="panel page-placeholder">
            <div className="section-kicker">ZZZ DAMAGE CALCS</div>
            <h2>{activePage}</h2>
            <p>
              This workspace is planned and will be built as part of the next
              development stages.
            </p>
            <button
              className="green-button"
              onClick={() => setActivePage("Damage Calculator")}
            >
              RETURN TO CALCULATOR
            </button>
          </section>
        )}

        <footer>
          <span>ZZZ DAMAGE CALCS <i>•</i> COMMUNITY THEORYCRAFTING PROJECT</span>
          <a href="/privacy">Privacy</a>
        </footer>
      </section>

      {showComparisonPreview && <div className="comparison-preview-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowComparisonPreview(false); }}><section className="comparison-preview-dialog" role="dialog" aria-modal="true" aria-labelledby="comparison-preview-heading">
        <div className="comparison-preview-dialog-heading"><h2 id="comparison-preview-heading">Comparison Preview</h2><button type="button" aria-label="Close preview" onClick={() => setShowComparisonPreview(false)}>×</button></div>
        <div className="comparison-preview-editor">
          <label htmlFor="comparison-preview-title">Title<input id="comparison-preview-title" value={comparisonPreviewTitle} onChange={(event) => { setComparisonPreviewTitle(event.target.value); setComparisonPreviewDirty(true); }} placeholder="Title of comparison" /></label>
          <label htmlFor="comparison-preview-description">Description<textarea id="comparison-preview-description" value={comparisonPreviewDescription} onChange={(event) => { setComparisonPreviewDescription(event.target.value); setComparisonPreviewDirty(true); }} placeholder={`Baseline: ${comparisonBuilds[comparisonBaselineIndex]?.name ?? `Build ${String.fromCharCode(65 + comparisonBaselineIndex)}`} · Captured team, equipment, and damage results`} rows={2} /></label>
          <details className="comparison-image-appearance"><summary>EDIT IMAGE APPEARANCE</summary><div className="comparison-image-appearance-reset"><span>Customize the comparison image independently.</span><button type="button" className="outline-button" onClick={() => { setComparisonImageAppearance(imageAppearanceFromSite(appearance)); setComparisonPreviewDirty(true); }}>RESET IMAGE STYLE</button></div><div className="comparison-image-appearance-grid">
            <AppearanceColorPicker label="IMAGE BACKGROUND" solidColor={comparisonImageAppearance.background} gradientColors={comparisonImageAppearance.gradientColors} gradient={comparisonImageAppearance.gradient} gradientStyle={comparisonImageAppearance.gradientStyle} gradientAngle={comparisonImageAppearance.gradientAngle} gradientRadius={comparisonImageAppearance.gradientRadius} gradientX={comparisonImageAppearance.gradientX} gradientY={comparisonImageAppearance.gradientY}
              onSolidChange={(value) => { setComparisonImageAppearance((previous) => ({ ...previous, background: value, gradientColors: [value, ...previous.gradientColors.slice(1)] })); setComparisonPreviewDirty(true); }}
              onGradientChange={(value) => { setComparisonImageAppearance((previous) => ({ ...previous, gradient: value })); setComparisonPreviewDirty(true); }}
              onGradientColorsChange={(colors) => { setComparisonImageAppearance((previous) => ({ ...previous, background: colors[0] ?? previous.background, gradientColors: colors })); setComparisonPreviewDirty(true); }}
              onGradientStyleChange={(value) => { setComparisonImageAppearance((previous) => ({ ...previous, gradientStyle: value, gradient: true })); setComparisonPreviewDirty(true); }}
              onGradientAngleChange={(value) => { setComparisonImageAppearance((previous) => ({ ...previous, gradientAngle: value, gradient: true })); setComparisonPreviewDirty(true); }}
              onGradientRadiusChange={(value) => { setComparisonImageAppearance((previous) => ({ ...previous, gradientRadius: value, gradient: true })); setComparisonPreviewDirty(true); }}
              onGradientPositionChange={(axis, value) => { setComparisonImageAppearance((previous) => ({ ...previous, [axis === "x" ? "gradientX" : "gradientY"]: value, gradient: true })); setComparisonPreviewDirty(true); }} />
            <AppearanceColorPicker label="IMAGE PANELS" solidColor={comparisonPanelColor} gradientColors={comparisonPanelGradient.colors} gradient={comparisonPanelGradient.enabled} gradientStyle={comparisonPanelGradient.style} gradientAngle={comparisonPanelGradient.angle} gradientRadius={comparisonPanelGradient.radius} gradientX={comparisonPanelGradient.x} gradientY={comparisonPanelGradient.y}
              onSolidChange={(value) => { setComparisonImageAppearance((previous) => { const panelGradient = previous.panelGradient ?? gradientControl(previous.panel ?? defaultAppearance.panel); return { ...previous, panel: value, panelGradient: { ...panelGradient, colors: [value, ...panelGradient.colors.slice(1)] } }; }); setComparisonPreviewDirty(true); }}
              onGradientChange={(value) => { setComparisonImageAppearance((previous) => { const panelGradient = previous.panelGradient ?? gradientControl(previous.panel ?? defaultAppearance.panel); return { ...previous, panelGradient: { ...panelGradient, enabled: value } }; }); setComparisonPreviewDirty(true); }}
              onGradientColorsChange={(colors) => { setComparisonImageAppearance((previous) => { const panelGradient = previous.panelGradient ?? gradientControl(previous.panel ?? defaultAppearance.panel); return { ...previous, panel: colors[0] ?? previous.panel ?? defaultAppearance.panel, panelGradient: { ...panelGradient, colors, enabled: true } }; }); setComparisonPreviewDirty(true); }}
              onGradientStyleChange={(value) => { setComparisonImageAppearance((previous) => { const panelGradient = previous.panelGradient ?? gradientControl(previous.panel ?? defaultAppearance.panel); return { ...previous, panelGradient: { ...panelGradient, style: value, enabled: true } }; }); setComparisonPreviewDirty(true); }}
              onGradientAngleChange={(value) => { setComparisonImageAppearance((previous) => { const panelGradient = previous.panelGradient ?? gradientControl(previous.panel ?? defaultAppearance.panel); return { ...previous, panelGradient: { ...panelGradient, angle: value, enabled: true } }; }); setComparisonPreviewDirty(true); }}
              onGradientRadiusChange={(value) => { setComparisonImageAppearance((previous) => { const panelGradient = previous.panelGradient ?? gradientControl(previous.panel ?? defaultAppearance.panel); return { ...previous, panelGradient: { ...panelGradient, radius: value, enabled: true } }; }); setComparisonPreviewDirty(true); }}
              onGradientPositionChange={(axis, value) => { setComparisonImageAppearance((previous) => { const panelGradient = previous.panelGradient ?? gradientControl(previous.panel ?? defaultAppearance.panel); return { ...previous, panelGradient: { ...panelGradient, [axis]: value, enabled: true } }; }); setComparisonPreviewDirty(true); }} />
            <label>IMAGE PANEL BORDER<div><DraggableColorPicker value={comparisonPanelBorder} label="image panel border" onChange={(value) => { setComparisonImageAppearance((previous) => ({ ...previous, panelBorder: value })); setComparisonPreviewDirty(true); }} /><code>{comparisonPanelBorder.toUpperCase()}</code></div></label>
             <label>AGENT PORTRAIT BORDER<div><DraggableColorPicker value={comparisonImageAppearance.portraitBorderColor} label="agent portrait border" onChange={(value) => { setComparisonImageAppearance((previous) => ({ ...previous, portraitBorderColor: value })); setComparisonPreviewDirty(true); }} /><code>{comparisonImageAppearance.portraitBorderColor.toUpperCase()}</code></div></label>
             <label className="comparison-agent-border-size">PORTRAIT BORDER SIZE<input type="range" min="0" max="12" step="1" value={comparisonImageAppearance.portraitBorderWidth} onChange={(event) => { setComparisonImageAppearance((previous) => ({ ...previous, portraitBorderWidth: Number(event.target.value) })); setComparisonPreviewDirty(true); }} /><code>{comparisonImageAppearance.portraitBorderWidth}px · 0 hides border</code></label>
             {hasSingleComparisonAgent && <>
               <label className="comparison-agent-position">SINGLE AGENT IMAGE LAYOUT<Select value={comparisonImageAppearance.singleAgentPortraitPosition} onChange={(event) => { setComparisonImageAppearance((previous) => ({ ...previous, singleAgentPortraitPosition: event.target.value === "build" || event.target.value === "panel" ? event.target.value : "right" })); setComparisonPreviewDirty(true); }}><option value="right">Header right</option><option value="panel">Right-side image panel (Enka style)</option><option value="build">Build-row portrait position</option></Select><small>Choose the portrait location for this single-agent report.</small></label>
                {comparisonImageAppearance.singleAgentPortraitPosition === "panel" && <div className="comparison-right-panel-editor">
                  <div className="comparison-right-panel-actions"><label className="outline-button">UPLOAD CUSTOM SIDE IMAGE<input type="file" accept="image/*" onChange={(event) => { const file = event.target.files?.[0]; if (file) readComparisonPanelImage(file, (dataUrl, imageWidth, imageHeight) => { setComparisonImageAppearance((previous) => ({ ...previous, rightPanelImage: dataUrl, rightPanelImageWidth: imageWidth, rightPanelImageHeight: imageHeight, panelImageX: 50, panelImageY: 50, panelImageZoom: 100, rightPanelArtistCredit: "" })); setComparisonPanelImageDragPosition(null); setComparisonPreviewDirty(true); }); event.currentTarget.value = ""; }} /></label>{comparisonImageAppearance.rightPanelImage && <button type="button" className="danger-button" onClick={() => { setComparisonImageAppearance((previous) => ({ ...previous, rightPanelImage: "", rightPanelImageWidth: 0, rightPanelImageHeight: 0, panelImageX: 50, panelImageY: 50, panelImageZoom: 100, rightPanelArtistCredit: "" })); setComparisonPanelImageDragPosition(null); setComparisonPreviewDirty(true); }}>REMOVE IMAGE</button>}</div>
                  {comparisonImageAppearance.rightPanelImage && <label className="comparison-right-panel-credit">ARTIST CREDIT<input maxLength={100} value={comparisonImageAppearance.rightPanelArtistCredit} onChange={(event) => { setComparisonImageAppearance((previous) => ({ ...previous, rightPanelArtistCredit: event.target.value })); setComparisonPreviewDirty(true); }} placeholder="Artist name or source" /><small>Shown at the bottom of the image panel.</small></label>}
                  <div className={`comparison-right-panel-editor-stage ${comparisonImageAppearance.rightPanelImage ? "is-image-draggable" : ""}`} style={{ width: comparisonPanelEditorWidth, height: comparisonPanelEditorHeight, backgroundColor: comparisonPanelColor, backgroundImage: comparisonImageAppearance.rightPanelImage ? `linear-gradient(#080b0920,#080b0920),url("${comparisonImageAppearance.rightPanelImage}")` : undefined, backgroundSize: comparisonImageAppearance.rightPanelImage ? `cover,${comparisonPanelEditorImageSize}` : undefined, backgroundPosition: `${comparisonPanelImagePosition.x}% ${comparisonPanelImagePosition.y}%` }} aria-label="Right-side image panel preview" onPointerDown={(event) => { if (!comparisonImageAppearance.rightPanelImage) return; event.currentTarget.setPointerCapture(event.pointerId); setComparisonPanelImageDragPosition({ startX: event.clientX, startY: event.clientY, initialX: comparisonImageAppearance.panelImageX, initialY: comparisonImageAppearance.panelImageY, x: comparisonImageAppearance.panelImageX, y: comparisonImageAppearance.panelImageY }); }} onPointerMove={(event) => { if (!event.currentTarget.hasPointerCapture(event.pointerId) || !comparisonPanelImageDragPosition) return; const position = getComparisonPanelImagePosition(event.clientX, event.clientY, comparisonPanelImageDragPosition, event.currentTarget); setComparisonPanelImageDragPosition((previous) => previous ? { ...previous, ...position } : null); }} onPointerUp={(event) => { if (!event.currentTarget.hasPointerCapture(event.pointerId) || !comparisonPanelImageDragPosition) return; const position = getComparisonPanelImagePosition(event.clientX, event.clientY, comparisonPanelImageDragPosition, event.currentTarget); setComparisonPanelImageDragPosition(null); setComparisonImageAppearance((previous) => ({ ...previous, panelImageX: position.x, panelImageY: position.y })); setComparisonPreviewDirty(true); }} onPointerCancel={() => setComparisonPanelImageDragPosition(null)}>
                    {comparisonImageAppearance.rightPanelImage ? <span className="comparison-right-panel-drag-hint">DRAG IMAGE TO REPOSITION</span> : comparisonPreviewAgent?.portrait ? <button type="button" className="comparison-right-panel-portrait" aria-label="Drag agent portrait to reposition it" title="Drag to move the portrait" style={{ left: (comparisonPanelEditorWidth - comparisonPanelPortraitSize) * comparisonPanelPortraitDragPosition.x / 100, top: (comparisonPanelEditorHeight - comparisonPanelPortraitSize) * comparisonPanelPortraitDragPosition.y / 100, width: comparisonPanelPortraitSize, height: comparisonPanelPortraitSize, borderColor: comparisonImageAppearance.portraitBorderColor, borderWidth: comparisonImageAppearance.portraitBorderWidth }} onPointerDown={(event) => { event.preventDefault(); event.stopPropagation(); event.currentTarget.setPointerCapture(event.pointerId); setComparisonPortraitDragPosition({ x: comparisonImageAppearance.panelPortraitX, y: comparisonImageAppearance.panelPortraitY }); }} onPointerMove={(event) => { if (!event.currentTarget.hasPointerCapture(event.pointerId)) return; const stage = event.currentTarget.parentElement; if (stage) setComparisonPortraitDragPosition(getComparisonPanelPortraitPosition(event.clientX, event.clientY, stage)); }} onPointerUp={(event) => { if (!event.currentTarget.hasPointerCapture(event.pointerId)) return; const stage = event.currentTarget.parentElement; if (stage) { const position = getComparisonPanelPortraitPosition(event.clientX, event.clientY, stage); setComparisonPortraitDragPosition(null); setComparisonImageAppearance((previous) => ({ ...previous, panelPortraitX: position.x, panelPortraitY: position.y, singleAgentPortraitPosition: "panel" })); setComparisonPreviewDirty(true); } }} onPointerCancel={() => setComparisonPortraitDragPosition(null)} onKeyDown={(event) => { if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return; event.preventDefault(); const dx = event.key === "ArrowLeft" ? -2 : event.key === "ArrowRight" ? 2 : 0; const dy = event.key === "ArrowUp" ? -2 : event.key === "ArrowDown" ? 2 : 0; setComparisonImageAppearance((previous) => ({ ...previous, panelPortraitX: Math.max(0, Math.min(100, previous.panelPortraitX + dx)), panelPortraitY: Math.max(0, Math.min(100, previous.panelPortraitY + dy)), singleAgentPortraitPosition: "panel" })); setComparisonPreviewDirty(true); }}><img src={comparisonPreviewAgent.portrait} alt={`${comparisonPreviewAgent.name} portrait`} /></button> : <div className="comparison-right-panel-portrait-placeholder">{comparisonPreviewAgent?.name.slice(0, 1) ?? "?"}</div>}
                  </div>
                  {comparisonImageAppearance.rightPanelImage ? <label className="comparison-agent-border-size">IMAGE ZOOM<input type="range" min="100" max="300" step="1" value={comparisonImageAppearance.panelImageZoom} onChange={(event) => { setComparisonImageAppearance((previous) => ({ ...previous, panelImageZoom: Number(event.target.value) })); setComparisonPreviewDirty(true); }} /><code>{comparisonImageAppearance.panelImageZoom}%</code></label> : <label className="comparison-agent-border-size">PORTRAIT SIZE<input type="range" min="20" max="100" step="1" value={comparisonImageAppearance.panelPortraitSize} onChange={(event) => { setComparisonImageAppearance((previous) => ({ ...previous, panelPortraitSize: Number(event.target.value) })); setComparisonPreviewDirty(true); }} /><code>{Math.round(comparisonImageAppearance.panelPortraitSize * 2.7)}px in report</code></label>}
                  <small>{comparisonImageAppearance.rightPanelImage ? "The portrait icon is hidden when a custom image is uploaded. Drag the image in this preview to frame the side panel." : "Drag the portrait in this preview to place it in the panel. Arrow keys move it in small steps."}</small>
               </div>}
             </>}
            <label>IMAGE ACCENT<div><DraggableColorPicker value={comparisonImageAppearance.accent} label="image accent" onChange={(value) => { setComparisonImageAppearance((previous) => ({ ...previous, accent: value })); setComparisonPreviewDirty(true); }} /><code>{comparisonImageAppearance.accent.toUpperCase()}</code></div></label>
            <label>IMAGE TEXT<div><DraggableColorPicker value={comparisonImageAppearance.text} label="image text" onChange={(value) => { setComparisonImageAppearance((previous) => ({ ...previous, text: value })); setComparisonPreviewDirty(true); }} /><code>{comparisonImageAppearance.text.toUpperCase()}</code></div></label>
            <label className="comparison-image-outline-toggle"><input type="checkbox" checked={comparisonImageAppearance.textOutline} onChange={(event) => { setComparisonImageAppearance((previous) => ({ ...previous, textOutline: event.target.checked })); setComparisonPreviewDirty(true); }} /> OUTLINE TEXT</label>
            {comparisonImageAppearance.textOutline && <><label>OUTLINE COLOR<div><DraggableColorPicker value={comparisonImageAppearance.textOutlineColor} label="image outline" onChange={(value) => { setComparisonImageAppearance((previous) => ({ ...previous, textOutlineColor: value })); setComparisonPreviewDirty(true); }} /><code>{comparisonImageAppearance.textOutlineColor.toUpperCase()}</code></div></label><label>OUTLINE SIZE<div className="comparison-image-outline-size"><input type="range" min="0.5" max="3" step="0.5" value={comparisonImageAppearance.textOutlineWidth} onChange={(event) => { setComparisonImageAppearance((previous) => ({ ...previous, textOutlineWidth: Number(event.target.value) })); setComparisonPreviewDirty(true); }} /><code>{comparisonImageAppearance.textOutlineWidth}px</code></div></label></>}
            <small>Image text uses Quicksand SemiBold 600.</small>
          </div></details>
          <div className="comparison-preview-actions"><button type="button" className="outline-button" disabled={!comparisonPreviewUrl || comparisonPreviewLoading || comparisonPreviewDirty} onClick={downloadComparisonPreview}>DOWNLOAD IMAGE</button><button type="button" className="green-button" onClick={() => { try { window.localStorage.setItem("zzz-damage-lab-comparison-preview", JSON.stringify({ title: comparisonPreviewTitle, description: comparisonPreviewDescription, imageAppearance: comparisonImageAppearance })); } catch { /* Keep the saved form values for this session. */ } setShowComparisonPreview(false); void generateComparisonPreview(); }}>SAVE</button></div>
          <div className="comparison-preview-regenerate"><span>{comparisonPreviewLoading ? "Generating preview…" : comparisonPreviewDirty ? "Changes need a new preview." : comparisonPreviewUrl ? "Preview ready." : "No preview image?"}</span><button type="button" disabled={comparisonPreviewLoading} onClick={() => void generateComparisonPreview()}>{comparisonPreviewUrl ? "Regenerate now" : "Generate now"}</button></div>
        </div>
        <div className="comparison-preview-image-wrap">{comparisonPreviewLoading ? <div className="comparison-preview-loading">Preparing comparison preview…</div> : comparisonPreviewUrl ? <img src={comparisonPreviewUrl} alt="Comparison report preview" /> : <div className="comparison-preview-loading">No preview image yet. Generate one to review it here.</div>}</div>
      </section></div>}

      {pendingDeleteCustomAgent && <div className="agent-delete-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setPendingDeleteCustomAgent(null); }}><section className="agent-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-agent-question"><div className="agent-delete-portrait">{pendingDeleteCustomAgent.portrait ? <img src={pendingDeleteCustomAgent.portrait} alt={`${pendingDeleteCustomAgent.name} icon`} /> : <span aria-hidden="true">✦</span>}</div><h2 id="delete-agent-question">Are you sure you want to <span className="agent-delete-word">DELETE</span> <strong>{pendingDeleteCustomAgent.name}</strong>?</h2><div className="agent-delete-actions"><button className="outline-button" onClick={() => setPendingDeleteCustomAgent(null)}>CANCEL</button><button className="danger-button" onClick={() => { deleteCustomAgent(pendingDeleteCustomAgent); setPendingDeleteCustomAgent(null); }}>DELETE AGENT</button></div></section></div>}
      {pendingDeleteCustomWEngine && <div className="agent-delete-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setPendingDeleteCustomWEngine(null); }}><section className="agent-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-wengine-question"><div className="agent-delete-portrait">{pendingDeleteCustomWEngine.imageUrl ? <img src={pendingDeleteCustomWEngine.imageUrl} alt={`${pendingDeleteCustomWEngine.name} icon`} /> : <span aria-hidden="true">⚔</span>}</div><h2 id="delete-wengine-question">Are you sure you want to <span className="agent-delete-word">DELETE</span> <strong>{pendingDeleteCustomWEngine.name}</strong>?</h2><div className="agent-delete-actions"><button className="outline-button" onClick={() => setPendingDeleteCustomWEngine(null)}>CANCEL</button><button className="danger-button" onClick={() => { deleteCustomWEngine(pendingDeleteCustomWEngine); setPendingDeleteCustomWEngine(null); }}>DELETE W-ENGINE</button></div></section></div>}
      {pendingDeleteCustomDiscDrive && <div className="agent-delete-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setPendingDeleteCustomDiscDrive(null); }}><section className="agent-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-disc-question"><div className="agent-delete-portrait">{pendingDeleteCustomDiscDrive.imageUrl ? <img src={pendingDeleteCustomDiscDrive.imageUrl} alt={`${pendingDeleteCustomDiscDrive.name} icon`} /> : <span aria-hidden="true">◉</span>}</div><h2 id="delete-disc-question">Are you sure you want to <span className="agent-delete-word">DELETE</span> <strong>{pendingDeleteCustomDiscDrive.name}</strong>?</h2><div className="agent-delete-actions"><button className="outline-button" onClick={() => setPendingDeleteCustomDiscDrive(null)}>CANCEL</button><button className="danger-button" onClick={() => { deleteCustomDiscDrive(pendingDeleteCustomDiscDrive); setPendingDeleteCustomDiscDrive(null); }}>DELETE DRIVE DISC</button></div></section></div>}
      <style jsx global>{`
        * { box-sizing: border-box; }
        body { margin: 0; background: color-mix(in srgb, var(--user-card, #080b09) 55%, #000000); color: var(--user-text, #e8eee9); font-family: Quicksand, sans-serif; font-weight: 700; }
        button, input, select { font: inherit; }
        button { cursor: pointer; }
        .app-shell { min-height: 100vh; display: flex; background: color-mix(in srgb, var(--user-card, #080b09) 55%, #000000); }
        .sidebar { width: 245px; flex-shrink: 0; min-height: 100vh; padding: 27px 17px; background: color-mix(in srgb, var(--user-card, #0c110d) 55%, #000000); border-right: 1px solid var(--user-border, #1d3021); display: flex; flex-direction: column; }
        .brand { display: flex; align-items: center; gap: 12px; padding: 0 8px 35px; }
        .side-label-with-toggle { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .sidebar-hide-button { margin: -2px 0 -2px auto; flex: 0 0 auto; width: 26px; height: 26px; display: grid; place-items: center; padding: 0 0 2px; border: 1px solid var(--user-border, #1e3825); border-radius: 8px; background: transparent; color: var(--user-sidebar-text, #9eafa1); font-size: 18px; line-height: 1; cursor: pointer; transition: .15s; }
        .sidebar-hide-button:hover { color: var(--user-accent, #39ed70); border-color: var(--user-accent, #39ed70); }
        .sidebar-show-button { position: fixed; top: 14px; left: 14px; z-index: 900; width: 40px; height: 40px; display: grid; place-items: center; padding: 0; border: 1px solid var(--user-border, #1e3825); border-radius: 10px; background: var(--user-sidebar, #0c110d); color: var(--user-accent, #39ed70); font-size: 20px; line-height: 1; cursor: pointer; box-shadow: 0 6px 18px rgba(0, 0, 0, .45); transition: .15s; }
        .sidebar-show-button:hover { border-color: var(--user-accent, #39ed70); }
        @media (min-width: 651px) {
          .sidebar.sidebar-collapsed { display: none; }
          .app-shell.sidebar-is-hidden .main-area { padding-left: 72px; }
        }
        @media (max-width: 650px) { .sidebar-hide-button, .sidebar-show-button { display: none; } }
        .brand-mark img { display: block; width: 100%; height: 100%; object-fit: contain; }
        .brand-mark { width: 42px; height: 42px; display: grid; place-items: center; border: 0; padding: 0; border-radius: 11px; color: var(--user-primary-button-text, #061009); background: var(--user-accent, #39ed70); font-weight: 900; font-size:calc(25px + var(--user-font-size-delta, 0px)); box-shadow: 0 0 22px color-mix(in srgb, var(--user-accent, #27e75a) 20%, transparent); cursor: pointer; }
        .brand-name { font-size:calc(13px + var(--user-font-size-delta, 0px)); letter-spacing: 1.4px; font-weight: 900; color: var(--user-text, #e9f5eb); }
        .brand-subtitle { margin-top: 3px; font-size:calc(11px + var(--user-font-size-delta, 0px)); letter-spacing: 4px; color: var(--user-accent, #42e875); font-weight: 800; }
        .side-label, .eyebrow, .section-kicker { font-size:calc(10px + var(--user-font-size-delta, 0px)); letter-spacing: 1.5px; color: var(--user-label-accent, #6c9275); font-weight: 800; }
        .side-label { margin-bottom: 10px; padding: 0 10px 12px; border-bottom: 1px solid var(--user-border, #1d3021); }
        .navigation { display: grid; flex: 0 0 auto; align-content: start; grid-auto-flow: row; gap: 6px; }
        .mobile-navigation { display: none; }
        .nav-item { width: 100%; display: flex; align-items: center; gap: 12px; border: 1px solid transparent; border-radius: 8px; background: transparent; color: var(--user-muted-text, #9eafa1); text-align: left; padding: 12px 11px; font-size:calc(12px + var(--user-font-size-delta, 0px)); transition: .15s; }
        .nav-item:hover, .nav-item.active { color: var(--user-accent, #4af17a); background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #14231a)); border-color: var(--user-border, #244a2e); }
        .nav-icon { flex: 0 0 24px; width: 24px; display: flex; align-items: center; justify-content: center; line-height: 1; text-align: center; }
        .sidebar-bottom { display: flex; align-items: center; gap: 8px; margin-top: auto; padding: 14px 8px 0; border-top: 1px solid var(--user-border, #1d3021); color: var(--user-muted-text, #75917b); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .workspace-menu-toggle, .workspace-menu-backdrop { display: none; }
        .status-dot { width: 7px; height: 7px; display: inline-block; border-radius: 50%; background: var(--user-accent, #39ed70); box-shadow: 0 0 9px var(--user-accent, #39ed70); }
        .version { margin-left: auto; color: var(--user-muted-text, #4d6853); }
        .main-area { min-width: 0; flex: 1; padding: 29px 34px 18px; }
        .topbar { display: flex; justify-content: space-between; align-items: center; padding-bottom: 23px; border-bottom: 1px solid var(--user-border, #1d3021); }
        h1 { margin: 7px 0 0; font-size:calc(25px + var(--user-font-size-delta, 0px)); letter-spacing: -.6px; }
        .topbar-actions { display: flex; align-items: center; gap: 18px; }
        .online-label { display: flex; align-items: center; gap: 8px; color: var(--user-muted-text, #8eaa94); font-size:calc(9px + var(--user-font-size-delta, 0px)); letter-spacing: 1px; }
        .outline-button, .green-button { border-radius: 7px; padding: 10px 13px; font-size:calc(10px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .4px; }
        .danger-button, .action-button { display: inline-flex; align-items: center; justify-content: center; min-height: 32px; padding: 8px 12px; border-radius: 6px; font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .4px; line-height: 1; cursor: pointer; }
        .danger-button { color: #fff; background: #8f202b; border: 1px solid #df5560; }
        .danger-button:hover:not(:disabled) { background: #b52b38; border-color: #ff7780; }
        .danger-button:disabled { cursor: not-allowed; opacity: .45; }
        .action-button { color: var(--user-accent, #7df39b); background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #14281a)); border: 1px solid var(--user-border, #39734a); }
        .action-button:hover { color: var(--user-muted-text, #07120a); background: var(--user-accent, #72ff98); border-color: var(--user-accent, #72ff98); }
        .outline-button { background: var(--user-card, #101811); color: var(--user-text, #b9cbbd); border: 1px solid var(--user-border, #294b32); }
        .outline-button:hover { border-color: var(--user-border, #40e872); color: var(--user-accent, #4af17a); }
        .green-button { background: var(--user-accent, #39ed70); border: 1px solid var(--user-accent, #39ed70); color: var(--user-primary-button-text, #061009); }
        .green-button:hover { background: var(--user-accent, #72ff98); }
        .welcome-row { display: flex; justify-content: space-between; align-items: end; padding: 24px 0 18px; }
        h2 { margin: 0 0 5px; font-size:calc(18px + var(--user-font-size-delta, 0px)); }
        .welcome-row p, .page-placeholder p { margin: 0; color: var(--user-muted-text, #829687); font-size:calc(12px + var(--user-font-size-delta, 0px)); }
        .build-name { width: 155px; }
        .dashboard-grid { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(300px, .85fr); gap: 16px; align-items: start; }
        .left-column, .right-column { display: grid; gap: 16px; min-width: 0; }
        .panel { min-width: 0; padding: 19px; border: 1px solid var(--user-border, #1e3825); border-radius: 11px; background: var(--user-panel, #0d140f); box-shadow: 0 8px 25px #00000014; }
        .panel-heading { display: flex; align-items: center; justify-content: space-between; margin-bottom: 18px; }
        h3 { margin: 5px 0 0; font-size:calc(15px + var(--user-font-size-delta, 0px)); }
        .tag, .live-tag { padding: 5px 8px; border-radius: 5px; color: var(--user-accent, #53ed7c); background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #14281a)); border: 1px solid var(--user-border, #285234); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .8px; }
        .live-tag { color: var(--user-text, #a5d9af); }
        .agent-layout { display: grid; grid-template-columns: 125px 1fr; gap: 17px; }
        .portrait-placeholder { min-height: 164px; display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 9px; border: 1px dashed var(--user-border, #31563a); border-radius: 8px; color: var(--user-muted-text, #73947a); background: radial-gradient(ellipse at center, color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #1a3522)) 0%, color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #0d170f)) 75%); font-size:calc(9px + var(--user-font-size-delta, 0px)); letter-spacing: 1px; overflow: hidden; }
        .portrait-placeholder img { width: 100%; height: 164px; object-fit: contain; }
        .portrait-symbol { color: var(--user-accent, #45ef77); font-size:calc(36px + var(--user-font-size-delta, 0px)); text-shadow: 0 0 20px color-mix(in srgb, var(--user-accent, #39ed70) 40%, transparent); }
        .portrait-placeholder small { color: var(--user-text, #b9d9c0); font-size:calc(11px + var(--user-font-size-delta, 0px)); }
        .agent-controls { display: grid; align-content: start; gap: 8px; }
        .agent-controls select[size], .form-grid > div > select[size], .team-slot select[size], .team-builder-card select[size] { margin-top: 7px; }
        .form-grid > div > input[aria-label^="Search W-Engines"] { margin: 7px 0; }
        .quick-group-tabs { display: flex; gap: 5px; }
        .quick-group-tabs button { flex: 1; padding: 7px 9px; border: 1px solid var(--user-border, #29432f); border-radius: 5px; color: var(--user-muted-text, #9ab6a0); background: var(--user-card, #101811); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 900; letter-spacing: .6px; }
        .quick-group-tabs button:hover { border-color: var(--user-accent, #39ed70); color: var(--user-accent, #4af17a); }
        .quick-group-tabs button.selected { color: var(--user-primary-button-text, #061009); background: var(--user-accent, #39ed70); border-color: var(--user-accent, #39ed70); }
        .team-group-tabs { margin: 6px 0 8px; }
        .team-group-tabs button { padding: 6px 3px; font-size:calc(8px + var(--user-font-size-delta, 0px)); }
        label { display: block; margin-bottom: 6px; color: var(--user-muted-text, #76917c); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .8px; }
        input, select { width: 100%; min-width: 0; padding: 10px 11px; border: 1px solid var(--user-border, #29432f); border-radius: 6px; outline: none; background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #101a13)); color: var(--user-text, #dce9df); font-size:calc(11px + var(--user-font-size-delta, 0px)); }
        input:focus, select:focus { border-color: var(--user-accent, #39ed70); box-shadow: 0 0 0 2px color-mix(in srgb, var(--user-accent, #39ed70) 8%, transparent); }
        input.computed-stat { color: var(--user-accent, #4af17a); background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #14231a)); border-color: var(--user-border, #285a35); cursor: default; }
        select option { background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #101a13)); }
        .agent-meta { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; padding: 8px 0 3px; }
        .agent-meta strong { display: block; font-size:calc(11px + var(--user-font-size-delta, 0px)); color: var(--user-text, #d7e7da); }
        .calculator-database-link { justify-self: start; margin-top: 7px; }
        .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 13px; }
        .config-group-title { margin: 20px 0 12px; padding-bottom: 7px; border-bottom: 1px solid var(--user-border, #1e3825); color: var(--user-label-accent, #6c9275); font-size:calc(10px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: 1.5px; }
        .panel-heading + .config-group-title { margin-top: 0; }
        .enemy-stun-toggle { margin-top: 0; align-self: end; }
        .enemy-toggle-full { grid-column: 1 / -1; }
        .equipment-actions { display: flex; gap: 8px; margin-top: 15px; flex-wrap: wrap; }
        .stats-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
        .utility-page { margin-top: 25px; }
        .buff-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
        .buff-input { display: grid; gap: 6px; }
        .fight-boss-row { display: flex; flex-direction: column; align-items: center; gap: 16px; padding: 14px 0 26px; margin-bottom: 22px; border-bottom: 1px solid var(--user-border, #294b32); }
        .fight-boss-row .enemy-portrait { width: 180px; height: 180px; }
        .fight-boss-row .enemy-portrait img { width: 100%; height: 100%; object-fit: contain; }
        .fight-boss-row .fight-boss-picker { width: 100%; }
        .fight-boss-heading { display: flex; align-items: center; gap: 16px; margin: 0 0 24px; color: var(--user-text, #dce9df); font-size:calc(18px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .5px; }
        .fight-boss-heading::before, .fight-boss-heading::after { content: ""; flex: 1; height: 1px; background: linear-gradient(to right, transparent, var(--user-accent, #39ed70)); }
        .fight-boss-heading::after { transform: scaleX(-1); }
        .fight-boss-stats { gap: 18px; }
        .fight-boss-stats label { display: grid; gap: 6px; }
        .fight-team-picker { display: grid; gap: 6px; max-width: 420px; margin-bottom: 12px; }
        .fight-boss-picker { display: grid; min-width: 0; gap: 6px; max-width: 420px; }
        .final-stats-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(165px, 1fr)); gap: 10px; }
        .final-stat-card { display: grid; gap: 7px; min-height: 85px; padding: 13px; border: 1px solid var(--user-border, #244a2e); border-radius: 7px; background: var(--user-card, #101811); grid-template-columns: minmax(0, 1fr) auto; column-gap: 8px; }
        .final-stat-card > span, .final-stat-card > strong, .final-stat-card > small { grid-column: 1; }
        .final-stat-bonus { grid-column: 2; grid-row: 1 / span 3; align-self: center; justify-self: end; display: grid; gap: 4px; text-align: right; color: var(--user-muted-text, #8eaa94); font-size:calc(11px + var(--user-font-size-delta, 0px)); }
        .final-stat-card span { color: var(--user-muted-text, #8eaa94); font-size:calc(9px + var(--user-font-size-delta, 0px)); letter-spacing: .7px; }
        .final-stat-card strong { color: var(--user-accent, #4af17a); font-size:calc(20px + var(--user-font-size-delta, 0px)); }
        .final-stat-card small { color: var(--user-muted-text, #718a76); font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .saved-character-build-controls { display: grid; gap: 8px; padding: 12px; margin: 12px 0; border: 1px solid var(--user-border, #285a35); border-radius: 7px; background: var(--user-card, #101811); }
        .showcase-import-form { display: grid; width: min(100%, 620px); gap: 7px; padding: 10px; border: 1px solid var(--user-border, #294b32); border-radius: 6px; background: var(--user-panel, #0d140f); }
        .showcase-import-form label { margin: 0; }
        .showcase-import-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; }
        .showcase-import-form small, .showcase-import-status { margin: 0; color: var(--user-muted-text, #91a997); font-size:calc(10px + var(--user-font-size-delta, 0px)); line-height: 1.5; }
        .showcase-import-status { color: var(--user-accent, #4be978); }
        .showcase-import-modal-backdrop { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 18px; background: rgb(0 0 0 / 78%); }
        .showcase-import-modal { display: grid; width: min(100%, 520px); gap: 12px; padding: 20px; border: 1px solid var(--user-border, #39734a); border-radius: 9px; background: var(--user-card, #101811); box-shadow: 0 18px 60px rgb(0 0 0 / 55%); }
        .showcase-import-modal h2 { margin: 0; color: var(--user-text, #e5f0e8); font-size:calc(20px + var(--user-font-size-delta, 0px)); }
        .showcase-duplicate-heading { display: flex; flex-direction: row-reverse; align-items: center; justify-content: space-between; gap: 12px; }
        .showcase-duplicate-heading img { width: 76px; height: 76px; flex: 0 0 76px; object-fit: contain; border: 1px solid var(--user-border, #31583b); border-radius: 6px; background: var(--user-panel, #0d140f); }
        .showcase-duplicate-heading h2 { color: #ff5b64; font-weight: 900; }
        .showcase-import-modal p { margin: 0; color: var(--user-text, #a7b9ab); font-size:calc(13px + var(--user-font-size-delta, 0px)); line-height: 1.55; }
        .showcase-import-modal label { display: grid; gap: 6px; margin: 0; }
        .showcase-import-modal-actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; margin-top: 3px; }
        .build-import-page { display: grid; gap: 15px; }
        .showcase-build-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 10px; }
        .showcase-build-card { display: grid; align-content: start; gap: 9px; min-width: 0; padding: 12px; border: 1px solid var(--user-border, #294b32); border-radius: 7px; background: var(--user-card, #101811); }
        .imported-build-manage { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 7px; }
        .imported-builds-heading { margin-bottom: 0; }
        .imported-builds-title { display: flex; align-items: baseline; gap: 8px; }
        .imported-builds-title h3 { margin: 0; color: var(--user-text, #edf1ed); font-size:calc(19px + var(--user-font-size-delta, 0px)); font-weight: 800; }
        .imported-builds-title-separator { color: var(--user-muted-text, #91a997); }
        .imported-account-filter { display: flex; align-items: center; gap: 10px; margin-top: 8px; }
        .imported-account-filter label { margin: 0; }
        .showcase-build-card { position: relative; }
        .imported-build-filters { flex-wrap: wrap; row-gap: 8px; }
        .imported-build-filters select, .imported-build-filters .searchable-select input { width: min(100%, 190px); }
        .imported-filter-chip { padding: 8px 12px; border: 1px solid var(--user-border, #31583b); border-radius: 6px; color: var(--user-text, #b9cdbd); background: var(--user-card, #101811); font-size: 11px; font-weight: 800; letter-spacing: .04em; cursor: pointer; }
        .imported-filter-chip:hover { border-color: var(--user-accent, #39ed70); }
        .imported-filter-chip.is-on { color: #ffd52e; border-color: #b18b32; background: #29230f; }
        .outline-button.favorites-only-toggle.is-on { color: #ffd52e; border-color: #b18b32; background: #29230f; }
        .imported-build-star { position: absolute; top: 8px; right: 8px; z-index: 2; display: grid; place-items: center; width: 30px; height: 30px; border: 1px solid var(--user-border, #31583b); border-radius: 6px; background: var(--user-card, #101811); color: #000000; -webkit-text-stroke: 1px var(--user-text, #c9d8cc); font-size: 19px; line-height: 1; cursor: pointer; }
        .imported-build-star:hover { border-color: #b18b32; }
        .imported-build-star.is-favorite { color: #ffd52e; -webkit-text-stroke: 0; border-color: #b18b32; background: #29230f; }
        .showcase-build-card:has(.imported-build-star) .showcase-build-heading { padding-right: 36px; }
        .imported-account-filter select, .imported-account-filter .searchable-select input { width: min(100%, 320px); font-weight: 700; }
        .imported-build-search-label { margin-left: 10px !important; }
        .imported-account-filter input[type="search"] { width: min(100%, 360px); }
        .imported-account-divider { height: 1px; margin: 8px 0; background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #29432f)); }
        @media (max-width: 700px) { .imported-account-filter { align-items: stretch; flex-wrap: wrap; } .imported-build-search-label { margin-left: 0 !important; } .imported-account-filter input[type="search"] { flex: 1 1 100%; } }
        .imported-build-select { display: flex; align-items: center; gap: 6px; margin: 0; color: var(--user-muted-text, #91a997); font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .imported-build-select input { width: 14px; min-height: 14px; margin: 0; accent-color: var(--user-accent, #35e875); }
        .showcase-build-card-actions { display: flex; flex-wrap: wrap; gap: 8px; }
        .showcase-build-heading { display: flex; align-items: center; gap: 9px; min-width: 0; }
        .showcase-build-heading img { width: 42px; height: 42px; object-fit: contain; border: 1px solid var(--user-border, #31583b); border-radius: 5px; background: var(--user-panel, #0d140f); }
        .showcase-build-heading div { display: grid; min-width: 0; gap: 3px; }
        .showcase-build-heading strong { color: var(--user-text, #dce9df); font-size:calc(12px + var(--user-font-size-delta, 0px)); }
        .showcase-build-heading small, .showcase-build-card p { margin: 0; color: var(--user-muted-text, #91a997); font-size:calc(9px + var(--user-font-size-delta, 0px)); line-height: 1.5; overflow-wrap: anywhere; }
        .showcase-build-card p b { color: var(--user-text, #c6d8ca); }
        .showcase-build-card button { justify-self: start; margin-top: 3px; }
        .showcase-build-card-actions button { margin-top: 0; }
        .showcase-team-slot-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: end; gap: 8px; }
        .showcase-team-slot-row label { margin: 0; }
        .saved-character-build-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .saved-character-build-actions select, .saved-character-build-actions .searchable-select input { min-width: 200px; }
        .saved-character-build-actions input { min-width: 155px; }
        .team-slot-build { display: grid; gap: 5px; margin-top: 9px; }
        .team-build-picker { display: grid; gap: 6px; margin-top: 10px; }
        .team-loadout-summary { display: grid; gap: 4px; margin-top: 8px; padding: 8px; border: 1px solid var(--user-border, #294b32); border-radius: 5px; color: var(--user-muted-text, #91a996); font-size:calc(9px + var(--user-font-size-delta, 0px)); overflow-wrap: anywhere; }
        .team-loadout-summary strong { color: var(--user-accent, #4be978); font-size:calc(9px + var(--user-font-size-delta, 0px)); letter-spacing: .6px; }
        .saved-build-details { display: grid; gap: 5px; color: var(--user-muted-text, #91a996); font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .team-slots { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
        .team-slot { min-width: 0; padding: 9px; border: 1px solid var(--user-border, #213b28); border-radius: 7px; background: var(--user-card, #101811); }
        .team-slot-heading { display: flex; align-items: center; justify-content: space-between; gap: 5px; }
        .team-slot-use-agent { min-height: 30px; padding: 5px 7px; border: 1px solid var(--user-border, #285234); border-radius: 6px; color: var(--user-text, #c5d9ca); background: var(--user-card, #101811); font-size: 8px; font-weight: 900; letter-spacing: .25px; white-space: nowrap; }
        .team-slot-use-agent:hover { color: var(--user-primary-button-text, #061009); background: var(--user-accent, #39ed70); border-color: var(--user-accent, #39ed70); }
        .slot-number { color: var(--user-accent, #4be978); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 900; }
        .slot-portrait { display: grid; place-items: center; min-width: 0; min-height: 78px; margin: 8px 0; overflow: hidden; border: 1px dashed var(--user-border, #31583b); border-radius: 5px; color: var(--user-accent, #45ef77); background: radial-gradient(circle, color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #1b3824)), var(--user-card, #101811)); font-size:calc(25px + var(--user-font-size-delta, 0px)); }
        .slot-portrait img { display: block; width: 100%; height: auto; max-width: 100%; object-fit: contain; }
        .rotation-page { display: grid; gap: 15px; }
        .rotation-setup-grid { display: grid; grid-template-columns: minmax(260px, .75fr) minmax(0, 1.6fr); align-items: stretch; gap: 14px; }
        .rotation-setup-agent { display: grid; min-width: 0; align-content: start; }
        .rotation-setup-right { position: relative; display: flex; min-width: 0; flex-direction: column; gap: 8px; }
        .rotation-setup-right::before { position: absolute; z-index: 0; top: 0; bottom: 0; left: -7px; width: 1px; background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #29432f)); content: ""; pointer-events: none; }
        .rotation-setup-grid.has-rotation-order { grid-template-columns: minmax(260px, .75fr) minmax(0, 1.6fr); }
        .rotation-setup-grid:not(.has-custom-moves):not(.has-rotation-order) { grid-template-columns: minmax(0, 1fr); }
        .rotation-header-actions { display: flex; align-items: center; justify-content: flex-end; gap: 8px; flex-wrap: wrap; }
        .rotation-maim-actions { align-content: end; }
        .custom-rotation-move-input { display: grid; gap: 4px; color: var(--user-muted-text, #91a997); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .5px; }
        .custom-rotation-move-input input, .custom-rotation-move-input select, .custom-rotation-move-input .searchable-select input { width: 100%; min-width: 0; padding: 8px; border: 1px solid var(--user-border, #294b32); border-radius: 5px; color: var(--user-text, #dce9df); background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); }
        .custom-rotation-move-form { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)) auto; align-items: end; gap: 8px; margin-top: 10px; }
        .rotation-agent-picture-row { display: flex; align-items: flex-start; margin: 10px 0 12px; }
        .custom-move-manager { display: grid; min-width: 0; align-self: start; align-content: start; gap: 14px; margin: 0; padding: 14px; border: 1px solid var(--user-border, #294b32); border-radius: 7px; background: var(--user-card, #101811); }
        .custom-move-manager-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
        .custom-move-manager-heading h3 { margin-top: 4px; }
        .custom-move-manager-actions { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 8px; }
        .custom-move-library-content { display: grid; gap: 14px; }
        .custom-move-library-content[hidden] { display: none; }
        .custom-move-manager .custom-rotation-move-form { margin-top: 0; }
        .custom-move-manager .custom-rotation-move-presets { display: grid; grid-template-columns: 1fr; gap: 9px; width: 100%; }
        .custom-move-manager .custom-rotation-preset-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)) auto auto; align-items: end; gap: 8px; width: 100%; }
        .custom-move-empty { margin: 0; }
        .team-rotation-panel { align-self: start; }
        .rotation-custom-agent-picture { display: grid; place-items: center; align-self: center; flex: 0 0 125px; width: 125px; height: 164px; margin-right: auto; overflow: hidden; border: 1px solid var(--user-border, #31583b); border-radius: 6px; color: var(--user-accent, #45ef77); background: radial-gradient(circle, color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #1b3824)), var(--user-card, #101811)); font-size:calc(28px + var(--user-font-size-delta, 0px)); font-weight: 900; }
        .rotation-custom-agent-picture img { display: block; object-fit: contain; }
        .custom-rotation-move-presets { display: grid; grid-template-columns: 1fr; gap: 8px; margin-top: 8px; }
        .custom-rotation-move-presets > strong { align-self: center; color: var(--user-muted-text, #91a997); font-size:calc(9px + var(--user-font-size-delta, 0px)); letter-spacing: .5px; }
        .custom-rotation-move-presets label { display: grid; gap: 4px; color: var(--user-muted-text, #91a997); font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .custom-rotation-move-presets input, .custom-rotation-move-presets select, .custom-rotation-move-presets .searchable-select input { width: 100%; min-width: 0; padding: 8px; border: 1px solid var(--user-border, #294b32); border-radius: 5px; color: var(--user-text, #dce9df); background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); }
        .custom-rotation-preset-row { display: flex; align-items: end; flex-wrap: wrap; gap: 7px; }
        .sunbringer-embermark-controls { justify-content: flex-start; align-items: end; margin: auto 0 10px; padding: 10px; border: 1px solid var(--user-border, #31583b); border-radius: 6px; background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #15231a)); }
        .sunbringer-embermark-controls label { display: grid; min-width: 210px; gap: 6px; color: var(--user-muted-text, #91a997); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .sunbringer-embermark-controls small { color: var(--user-text, #a7b9aa); }
        .rotation-agent-picker { display: grid; gap: 6px; max-width: 320px; margin: 12px 0; color: var(--user-muted-text, #91a997); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .rotation-agent-picker select, .rotation-agent-picker .searchable-select input { width: 100%; padding: 9px; border: 1px solid var(--user-border, #294b32); border-radius: 5px; color: var(--user-text, #dce9df); background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); }
        .rotation-save-controls { display: grid; grid-template-columns: minmax(150px, 1fr) minmax(150px, 1fr) auto minmax(180px, 1.2fr) auto auto; align-items: end; gap: 9px; margin: 12px 0; }
        .rotation-save-controls label { margin-bottom: 0; display: grid; gap: 6px; color: var(--user-muted-text, #91a997); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .rotation-save-controls > button, .rotation-save-controls .rotation-saved-picker .favorite-toggle { height: 40px; min-height: 40px; box-sizing: border-box; white-space: nowrap; }
        .rotation-save-controls input, .rotation-save-controls select, .rotation-save-controls .searchable-select input { height: 40px; box-sizing: border-box; width: 100%; min-width: 0; padding: 9px; border: 1px solid var(--user-border, #294b32); border-radius: 5px; color: var(--user-text, #dce9df); background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); }
        @media (max-width: 850px) { .rotation-setup-grid.has-custom-moves, .rotation-setup-grid.has-rotation-order { grid-template-columns: minmax(0, 1fr); } .rotation-setup-right::before { display: none; } .rotation-setup-grid .team-rotation-list { grid-template-columns: repeat(2, minmax(0, 1fr)); } .custom-rotation-move-form { grid-template-columns: repeat(2, minmax(0, 1fr)); } .custom-move-manager .custom-rotation-preset-row { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
        .rotation-step-list { display: grid; gap: 10px; margin-top: 16px; }
        .rotation-bottom-actions { margin-top: 14px; }
        .team-rotation-list { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
        .team-rotation-item { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 10px 12px; border: 1px solid var(--user-border, #31583b); border-radius: 7px; background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #15231a)); }
        .team-rotation-item > div { display: grid; gap: 4px; }
        .team-rotation-agent-portrait { display: grid; flex: 0 0 42px; place-items: center; width: 42px; height: 50px; overflow: hidden; border: 1px solid var(--user-border, #31583b); border-radius: 5px; background: var(--user-card, #101811); }
        .team-rotation-agent-portrait img { display: block; width: 100%; height: 100%; object-fit: contain; }
        .team-rotation-agent-portrait span { align-self: center; justify-self: center; color: var(--user-accent, #45ef77); font-weight: 900; }
        .team-rotation-agent-details { min-width: 0; flex: 1 1 auto; overflow-wrap: anywhere; }
        .team-rotation-item small { color: var(--user-text, #a7b9aa); }
        .rotation-order-index { display: grid !important; place-items: center; width: 28px; height: 28px; border: 1px solid var(--user-border, #39e56e); border-radius: 50%; color: var(--user-accent, #39e56e); font-weight: 800; }
        .rotation-title-box { display: grid; grid-template-columns: minmax(260px, .75fr) minmax(0, 1.6fr); align-items: center; gap: 14px; }
        .rotation-title-box .rotation-header-team { margin: 0; justify-self: center; }
        @media (max-width: 850px) { .rotation-title-box { grid-template-columns: minmax(0, 1fr); justify-items: center; } }
        .rotation-title-box > div:first-child { display: flex; align-items: baseline; gap: 12px; width: fit-content; padding: 8px 18px; border: 1px solid var(--user-border, #31583b); border-radius: 8px; background: color-mix(in srgb, var(--user-accent, #39ed70) 10%, var(--user-card, #15231a)); }
        .rotation-title-box > div:first-child h3 { margin: 0; }
        .rotation-header-team { display: flex; align-items: center; justify-content: center; gap: 12px; width: fit-content; max-width: 100%; margin: 22px auto 24px; padding: 10px 28px; border: 1px solid var(--user-border, #31583b); border-radius: 8px; background: color-mix(in srgb, var(--user-accent, #39ed70) 10%, var(--user-card, #15231a)); }
        .rotation-header-team .section-kicker { margin: 0; }
        .rotation-header-team h3 { margin: 0; font-size: calc(22px + var(--user-font-size-delta, 0px)); }
        .rotation-add-actions { display: flex; flex-wrap: wrap; justify-content: flex-start; gap: 8px; margin: 0 0 10px; }
        .rotation-order-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
        .team-rotation-item > .rotation-order-controls { display: flex; flex: 1 1 100%; flex-wrap: nowrap; align-items: stretch; gap: 6px; width: 100%; min-width: 0; box-sizing: border-box; }
        .rotation-order-controls .outline-button { min-width: 32px; padding: 6px 9px; }
        .rotation-order-controls .outline-button.rotation-order-choose, .rotation-order-controls .outline-button.rotation-order-edit { position: static; flex: 1 1 0; width: auto; min-width: 0; max-width: 100%; margin: 0; box-sizing: border-box; }
        .rotation-step { display: grid; gap: 10px; padding: 13px; border: 1px solid var(--user-border, #285a35); border-radius: 7px; background: var(--user-card, #101811); }
        .rotation-step-actions { display: flex; align-items: center; gap: 6px; } .rotation-step-actions .outline-button { min-width: 32px; padding: 5px 9px; }
        .rotation-step-heading { display: flex; justify-content: space-between; align-items: center; color: var(--user-accent, #45ef77); }
        .rotation-step label { display: grid; gap: 6px; color: var(--user-muted-text, #91a997); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .searchable-select-option.is-check { display: flex; align-items: center; gap: 9px; }
        .searchable-select-option input[type="checkbox"] { width: auto; min-width: 15px; margin: 0; padding: 0; accent-color: var(--user-accent, #45ef77); pointer-events: none; }
        .rotation-step label.rotation-stun-check { display: flex; align-items: center; align-self: end; gap: 7px; min-height: 35px; color: var(--user-accent, #45ef77); font-size:calc(11px + var(--user-font-size-delta, 0px)); font-weight: 800; } .rotation-step label.rotation-stun-check input { width: auto; min-width: 15px; accent-color: var(--user-accent, #45ef77); }
        .rotation-step label.rotation-fanged-check { display: flex; align-items: center; align-self: end; gap: 7px; min-height: 35px; color: var(--user-accent, #45ef77); font-size:calc(11px + var(--user-font-size-delta, 0px)); font-weight: 800; }
        .rotation-step label.rotation-fanged-check input { width: auto; min-width: 15px; accent-color: var(--user-accent, #45ef77); }
        .rotation-step label.rotation-veil-check { display: flex; align-items: center; align-self: end; gap: 7px; min-height: 35px; color: var(--user-accent, #45ef77); font-size:calc(11px + var(--user-font-size-delta, 0px)); font-weight: 800; }
        .rotation-step label.rotation-veil-check input { width: auto; min-width: 15px; accent-color: var(--user-accent, #45ef77); }
        .rotation-step select, .rotation-step input, .rotation-step .searchable-select input { width: 100%; min-width: 0; padding: 9px; border: 1px solid var(--user-border, #294b32); border-radius: 5px; color: var(--user-text, #dce9df); background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); }
        .rotation-total.cissia-venom-panel { grid-template-columns: minmax(220px, .85fr) minmax(360px, 1.15fr); align-items: stretch; gap: 0; margin-top: 8px; padding: 10px 14px; } .kit-resource-summary { display: grid; align-content: center; gap: 5px; padding-right: 18px; } .kit-resource-settings { display: flex; align-items: center; gap: 14px; padding-left: 18px; border-left: 1px solid var(--user-border, #31503a); } .kit-resource-settings label { display: grid; flex: 1; min-width: 0; gap: 5px; color: var(--user-muted-text, #91a997); font-size:calc(10px + var(--user-font-size-delta, 0px)); font-weight: 800; } .kit-resource-summary span { color: var(--user-muted-text, #91a997); font-size:calc(10px + var(--user-font-size-delta, 0px)); font-weight: 800; } .kit-resource-summary strong { color: var(--user-accent, #45ef77); font-size:calc(18px + var(--user-font-size-delta, 0px)); } .kit-resource-divider { width: 100%; margin: 3px 0; border: 0; border-top: 1px solid var(--user-border, #31503a); } .cissia-venom-panel .number-stepper { width: 100%; } .cissia-venom-panel button { white-space: nowrap; } .rotation-cissia-count { display: grid; align-content: end; gap: 7px; color: var(--user-muted-text, #91a997); font-size:calc(10px + var(--user-font-size-delta, 0px)); font-weight: 700; } .rotation-cissia-count strong { color: var(--user-accent, #45ef77); font-size:calc(20px + var(--user-font-size-delta, 0px)); }
        .rotation-input-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 9px; }
        .rotation-step-total { display: flex; justify-content: space-between; align-items: center; color: var(--user-muted-text, #879a8b); font-size:calc(11px + var(--user-font-size-delta, 0px)); }
        .rotation-step-total strong, .rotation-total strong { color: var(--user-accent, #45ef77); font-size:calc(18px + var(--user-font-size-delta, 0px)); }
        .rotation-total { display: grid; gap: 5px; margin-top: 14px; padding: 15px; border: 1px solid var(--user-accent, #39ed70); border-radius: 7px; background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #112017)); }
        .rotation-total span { color: var(--user-muted-text, #90a695); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: 1px; }
        .rotation-total small { color: var(--user-muted-text, #829687); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .rotation-mode-controls { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 10px; }
        .rotation-mode-toggle { display: inline-flex; gap: 6px; padding: 4px; border: 1px solid var(--user-border, #294b32); border-radius: 8px; background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); }
        .rotation-mode-toggle button { padding: 8px 12px; font-size:calc(11px + var(--user-font-size-delta, 0px)); }
        .fight-table-wrap { overflow-x: auto; }
        .fight-table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
        .fight-table th, .fight-table td { padding: 10px 8px; text-align: right; border-bottom: 1px solid color-mix(in srgb, var(--user-muted-text, #90a695) 25%, transparent); }
        .fight-table th:first-child { text-align: left; }
        .fight-table small { display: block; color: var(--user-muted-text, #90a695); }
        .fight-table .team-rotation-share-bar { min-width: 90px; }
        .fight-save-row { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0; }
        .fight-save-row input { flex: 1; min-width: 180px; }
        .fight-run-list { list-style: none; padding: 0; margin: 0; display: grid; gap: 16px; }
        .fight-run-list li { display: grid; gap: 6px; }
        .fight-run-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
        .team-rotation-summary-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); align-items: end; gap: 12px; margin-top: 12px; }
        .team-rotation-summary-stats > label { display: grid; gap: 6px; color: var(--user-muted-text, #90a695); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: 1px; }
        .team-rotation-stat { display: grid; gap: 5px; padding: 15px; border: 1px solid var(--user-accent, #39ed70); border-radius: 7px; background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #112017)); }
        .team-rotation-stat span { color: var(--user-muted-text, #90a695); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: 1px; }
        .team-rotation-stat strong { color: var(--user-accent, #45ef77); font-size:calc(22px + var(--user-font-size-delta, 0px)); }
        .team-rotation-stat small { color: var(--user-muted-text, #829687); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .team-rotation-share-list { display: grid; gap: 8px; margin-top: 16px; }
        .team-rotation-share-row { display: grid; grid-template-columns: minmax(90px, 170px) minmax(0, 1fr) auto; align-items: center; gap: 10px; }
        .team-rotation-share-row strong { color: var(--user-text, #dce9de); font-size:calc(12px + var(--user-font-size-delta, 0px)); overflow-wrap: anywhere; }
        .team-rotation-share-row small { color: var(--user-text, #a7b9aa); font-size:calc(11px + var(--user-font-size-delta, 0px)); white-space: nowrap; }
        .team-rotation-share-bar { height: 8px; overflow: hidden; border: 1px solid var(--user-border, #1e3825); border-radius: 4px; background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); }
        .team-rotation-share-bar span { display: block; height: 100%; background: var(--user-accent, #39ed70); }
        .team-rotation-sequence { display: grid; gap: 6px; margin: 16px 0 0; padding: 0; list-style: none; }
        .team-rotation-sequence li { display: grid; grid-template-columns: 32px minmax(80px, 150px) minmax(0, 1fr) auto auto; align-items: center; gap: 10px; padding: 8px 12px; border: 1px solid var(--user-border, #31583b); border-radius: 7px; background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #15231a)); }
        .team-rotation-sequence li.is-active-agent { border-color: var(--user-accent, #39ed70); }
        .team-rotation-seq-index { color: var(--user-accent, #45ef77); font-size:calc(11px + var(--user-font-size-delta, 0px)); font-weight: 800; }
        .team-rotation-seq-agent { color: var(--user-text, #dce9de); font-size:calc(12px + var(--user-font-size-delta, 0px)); font-weight: 800; overflow-wrap: anywhere; }
        .team-rotation-seq-ability { color: var(--user-text, #a7b9aa); font-size:calc(12px + var(--user-font-size-delta, 0px)); overflow-wrap: anywhere; }
        .team-rotation-sequence strong { color: var(--user-accent, #45ef77); font-size:calc(13px + var(--user-font-size-delta, 0px)); text-align: right; }
        .team-rotation-sequence .outline-button { min-width: 74px; padding: 5px 9px; font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .team-rotation-seq-controls { display: flex; align-items: center; gap: 6px; }
        .team-rotation-sequence .team-rotation-seq-move { min-width: 32px; padding: 5px 8px; }
        .team-rotation-sequence .green-button { min-width: 74px; padding: 5px 9px; font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .engine-move-buff { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 8px; }
        .engine-move-buff .outline-button { padding: 5px 9px; font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        @media (max-width: 700px) { .team-rotation-sequence li { grid-template-columns: 28px minmax(0, 1fr) auto; } .team-rotation-sequence strong { grid-column: 3; grid-row: 1; } .team-rotation-seq-ability { grid-column: 2 / span 2; } .team-rotation-seq-controls { grid-column: 2 / span 2; justify-self: start; } .team-rotation-share-row { grid-template-columns: minmax(0, 1fr); gap: 4px; } }
        .rotation-page a { color: var(--user-accent, #45ef77); }
        .rotation-build-picker { display: grid; gap: 5px; max-width: 420px; margin: 12px 0; color: var(--user-muted-text, #a9b8ad); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .5px; }
        .rotation-build-picker select, .rotation-build-picker .searchable-select input { padding: 9px 8px; font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .rotation-build-picker small { color: var(--user-muted-text, #7f9083); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 400; letter-spacing: 0; }
        @media (max-width: 700px) { .rotation-save-controls { grid-template-columns: 1fr 1fr; } }
        .comparison-page { display: grid; gap: 15px; }
        .comparison-hero { display: flex; align-items: end; justify-content: space-between; gap: 20px; padding: 20px 22px; border: 1px solid var(--user-border, #4c5850); background: linear-gradient(115deg, #292a29, #171b19 65%, #202322); box-shadow: inset 0 0 0 2px #101311; }
        .comparison-hero h2 { margin: 4px 0; color: var(--user-text, #f0f2ef); font-size: clamp(24px, 4vw, 38px); font-weight: 950; letter-spacing: 1.5px; }
        .comparison-hero p { margin: 0; color: var(--user-muted-text, #a8b2ac); font-size:calc(11px + var(--user-font-size-delta, 0px)); }
        .comparison-loadouts { padding: 13px 15px; border: 1px solid #444b46; background: color-mix(in srgb, var(--user-card, #1b211e) 55%, #000000); }
        .comparison-capture-section { margin-top: 12px; padding: 13px 15px; border: 1px solid #444b46; background: #202622; }
        .comparison-capture-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
        .comparison-capture-slot { display: grid; grid-template-columns: 27px minmax(0, 1fr) auto; align-items: center; gap: 10px; min-width: 0; padding: 10px; border: 1px solid var(--user-border, #354139); background: color-mix(in srgb, var(--user-card, #121815) 55%, #000000); }
        .comparison-capture-letter { display: grid; place-items: center; width: 26px; height: 30px; border: 1px solid var(--user-border, #59625c); color: #d6ddd8; background: color-mix(in srgb, var(--user-card, #111714) 55%, #000000); font-size:calc(13px + var(--user-font-size-delta, 0px)); }
        .comparison-capture-fields { display: grid; grid-template-columns: minmax(100px, .8fr) minmax(130px, 1.2fr); align-items: start; gap: 7px; min-width: 0; }
        .comparison-capture-fields label { display: grid; gap: 4px; color: var(--user-muted-text, #85928a); font-size:calc(8px + var(--user-font-size-delta, 0px)); }
        .comparison-capture-fields input, .comparison-capture-fields textarea { width: 100%; min-width: 0; padding: 6px 7px; border: 1px solid var(--user-border, #354139); border-radius: 4px; color: #e2e7e3; background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); font-size:calc(10px + var(--user-font-size-delta, 0px)); resize: vertical; }
        .comparison-capture-actions { display: grid; justify-items: end; gap: 5px; }
        .comparison-capture-actions > small { color: var(--user-muted-text, #85928a); font-size:calc(8px + var(--user-font-size-delta, 0px)); }
        .comparison-capture-actions > div { display: flex; align-items: center; }
        .comparison-loadouts-heading { display: flex; justify-content: space-between; align-items: end; gap: 12px; margin-bottom: 11px; }
        .comparison-loadouts-heading h3 { margin: 4px 0 0; color: var(--user-text, #edf1ed); font-size:calc(13px + var(--user-font-size-delta, 0px)); }
        .comparison-loadouts-heading > span { color: var(--user-muted-text, #89958e); font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .comparison-loadout-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
        .comparison-loadout { display: grid; gap: 10px; min-width: 0; padding: 11px; border: 1px solid var(--user-border, #354139); background: color-mix(in srgb, var(--user-card, #121815) 55%, #000000); }
        .comparison-loadout-title { display: flex; align-items: center; gap: 9px; padding-bottom: 8px; border-bottom: 1px solid var(--user-border, #29332c); }
        .comparison-use-team { margin-left: auto; padding: 6px 10px; white-space: nowrap; font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .comparison-loadout-title > b { display: grid; place-items: center; width: 25px; height: 29px; border: 1px solid var(--user-border, #59625c); color: #d6ddd8; background: color-mix(in srgb, var(--user-card, #111714) 55%, #000000); font-size:calc(14px + var(--user-font-size-delta, 0px)); }
        .comparison-loadout-title > span, .comparison-loadout > div:not(.comparison-loadout-title) { display: grid; gap: 4px; min-width: 0; }
        .comparison-loadout-title strong { color: #e2e7e3; font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .comparison-loadout-title small, .comparison-loadout > div > small { color: var(--user-muted-text, #85928a); font-size:calc(8px + var(--user-font-size-delta, 0px)); }
        .comparison-loadout > div > strong { color: var(--user-text, #bdc8c0); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 600; overflow-wrap: anywhere; }
        .comparison-loadout-body { display: flex !important; align-items: center; gap: 12px !important; }
        .comparison-team-icons { display: flex !important; flex: 0 0 auto; align-items: center; gap: 4px !important; }
        .comparison-team-icon { display: grid; place-items: center; width: 40px; height: 40px; overflow: hidden; border: 1px solid var(--user-border, #56645a); background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #202923)); }
        .comparison-team-icon img { width: 100%; height: 100%; object-fit: contain; }
        .comparison-team-icon i { color: var(--user-text, #d1ddd4); font-size:calc(12px + var(--user-font-size-delta, 0px)); font-style: normal; }
        .comparison-loadout-notes { display: grid !important; gap: 8px !important; min-width: 0; }
        .comparison-loadout-notes > div { display: grid; gap: 3px; min-width: 0; }
        .comparison-loadout-notes small { color: var(--user-muted-text, #85928a); font-size:calc(8px + var(--user-font-size-delta, 0px)); }
        .comparison-loadout-notes strong { color: var(--user-text, #bdc8c0); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 600; overflow-wrap: anywhere; }
        .comparison-report-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 13px 15px; border: 1px solid #444b46; background: #292a29; }
        .comparison-report-heading h3 { margin: 4px 0; color: var(--user-text, #f1f2ef); font-size:calc(16px + var(--user-font-size-delta, 0px)); letter-spacing: .3px; }
        .comparison-report-heading p { margin: 0; color: #a6ada8; font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .comparison-baseline-picker { display: flex; align-items: center; gap: 8px; margin-top: 10px; color: var(--user-muted-text, #adb8b0); font-size:calc(8px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .7px; }
        .comparison-baseline-picker select, .comparison-baseline-picker .searchable-select input { min-width: 140px; padding: 6px 8px; border: 1px solid var(--user-border, #4e5a52); border-radius: 4px; background: color-mix(in srgb, var(--user-card, #111714) 55%, #000000); color: var(--user-text, #e0e7e2); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .comparison-actions { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 7px; }
        .comparison-export { padding: 8px 10px; font-size:calc(8px + var(--user-font-size-delta, 0px)); }
        .comparison-export:disabled { opacity: .45; cursor: not-allowed; }
        .comparison-report-heading > span { color: var(--user-text, #b1bab4); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: 1px; }
        .comparison-report-table { min-width: 1180px; background: color-mix(in srgb, var(--user-card, #151c19) 55%, #000000); }
        .comparison-report-table thead th { color: #e0e5e1; background: color-mix(in srgb, var(--user-card, #111714) 55%, #000000); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .comparison-report-table tbody td { height: 66px; color: var(--user-muted-text, #abb6af); }
        .comparison-report-table tbody tr:nth-child(2) { background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #1d2622)); }
        .comparison-report-table .comparison-baseline-row { background: #222724; }
        .comparison-name-cell { display: flex; align-items: center; gap: 9px; min-width: 180px; text-align: left; }
        .comparison-name-cell > b { display: grid; place-items: center; width: 28px; height: 34px; border: 1px solid var(--user-border, #59625c); background: color-mix(in srgb, var(--user-card, #111714) 55%, #000000); color: #d6ddd8; font-size:calc(15px + var(--user-font-size-delta, 0px)); }
        .comparison-name-cell > span, .comparison-team-cell { display: grid; gap: 5px; white-space: normal; }
        .comparison-name-cell strong, .comparison-team-cell strong { color: #e2e7e3; font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .comparison-name-cell small, .comparison-team-cell small, .comparison-number small { display: block; margin-top: 4px; color: var(--user-muted-text, #85928a); font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .comparison-name-cell em { padding: 3px 5px; background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #39433d)); color: #c6cec8; font-size:calc(7px + var(--user-font-size-delta, 0px)); font-style: normal; font-weight: 800; }
        .comparison-team-cell { min-width: 150px; text-align: left; }
        .comparison-number { color: var(--user-text, #c0cac3) !important; font-variant-numeric: tabular-nums; }
        .comparison-percent { color: var(--user-text, #e1e7e3) !important; font-weight: 800; }
        .comparison-capture { min-width: 74px; padding: 7px 8px; font-size:calc(8px + var(--user-font-size-delta, 0px)); }
        .comparison-add { flex: 0 0 auto; padding: 9px 12px; font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .comparison-remove { margin-left: 5px; padding: 4px 8px; border: 1px solid var(--user-border, #59645d); border-radius: 4px; background: color-mix(in srgb, var(--user-card, #171d19) 55%, #000000); color: var(--user-muted-text, #aeb8b1); cursor: pointer; }
        .comparison-remove:hover { border-color: #db827b; color: #ffaaa2; }
        .comparison-empty { color: var(--user-muted-text, #727e76); font-size:calc(9px + var(--user-font-size-delta, 0px)); white-space: normal; }
        .comparison-report-foot { margin-top: 10px; color: var(--user-muted-text, #87938b); font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .comparison-cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 16px; }
        .comparison-card { min-width: 0; padding: 14px; border: 1px solid var(--user-border, #285a35); border-radius: 7px; background: var(--user-card, #101811); }
        .comparison-card-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
        .comparison-card-heading h3 { margin: 6px 0 0; color: var(--user-text, #e8eee9); font-size:calc(15px + var(--user-font-size-delta, 0px)); }
        .comparison-details { display: grid; gap: 8px; margin-top: 15px; color: var(--user-text, #b9d9c0); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .comparison-damage-values { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; width: min(100%, 900px); margin: 12px auto 0; }
        .comparison-stat-wrap { width: min(100%, 900px); margin-inline: auto; }
        .comparison-damage-values > div { display: grid; gap: 7px; padding: 12px; border: 1px solid var(--user-border, #285a35); border-radius: 6px; background: var(--user-card, #101811); }
        .comparison-damage-values span { color: var(--user-muted-text, #91a996); font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .comparison-damage-values strong { color: var(--user-text, #e8eee9); font-size:calc(19px + var(--user-font-size-delta, 0px)); }
        .comparison-damage-values small { color: var(--user-muted-text, #91a996); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .comparison-table-wrap { overflow-x: auto; margin-top: 12px; }
        .comparison-table { width: 100%; border-collapse: collapse; font-size:calc(10px + var(--user-font-size-delta, 0px)); text-align: right; }
        .comparison-table th, .comparison-table td { padding: 9px 10px; border-bottom: 1px solid var(--user-border, #213928); white-space: nowrap; }
        .comparison-table thead th { color: var(--user-accent, #4af17a); background: var(--user-card, #101811); }
        .comparison-table th:first-child { text-align: left; }
        .comparison-positive { color: #4af17a; }
        .comparison-negative { color: #ff8c83; }
        .ether-veil-toggle { display: flex; align-items: center; gap: 10px; margin-top: 12px; padding: 10px 12px; border: 1px solid var(--user-border, #365a43); border-radius: 5px; background: var(--user-card, #101811); cursor: pointer; }
        .ether-veil-controls { display: flex; flex-wrap: wrap; align-items: stretch; gap: 10px; margin-top: 12px; }
        .ether-veil-controls .ether-veil-toggle { flex: 1 1 260px; margin-top: 0; }
        .ether-veil-provider { display: flex; flex-direction: column; gap: 5px; min-width: 180px; padding: 10px 12px; border: 1px solid var(--user-border, #365a43); border-radius: 5px; color: var(--user-muted-text, #8f9c93); background: var(--user-card, #101811); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .5px; }
        .ether-veil-provider select, .ether-veil-provider .searchable-select input { width: 100%; padding: 6px 8px; border: 1px solid var(--user-border, #294b32); border-radius: 4px; color: var(--user-text, #dce9df); background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); }
        .ether-veil-picker { position: relative; display: flex; flex-direction: column; gap: 5px; min-width: 220px; flex: 1 1 260px; padding: 10px 12px; border: 1px solid var(--user-border, #365a43); border-radius: 5px; background: var(--user-card, #101811); }
        .ether-veil-picker-label { color: var(--user-muted-text, #8f9c93); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .5px; }
        .ether-veil-picker-trigger { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; padding: 6px 8px; border: 1px solid var(--user-border, #294b32); border-radius: 4px; color: var(--user-text, #dce9df); background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); font: inherit; text-align: left; cursor: pointer; }
        .ether-veil-picker-menu { position: absolute; top: calc(100% - 4px); left: 12px; right: 12px; z-index: 30; display: grid; gap: 2px; padding: 6px; border: 1px solid var(--user-border, #365a43); border-radius: 5px; background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); box-shadow: 0 8px 22px rgba(0, 0, 0, .55); }
        .ether-veil-picker-option { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 4px; color: var(--user-text, #dce9df); cursor: pointer; }
        .ether-veil-picker-option:hover { background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #17251b)); }
        .ether-veil-picker-option input { width: 16px; height: 16px; accent-color: var(--user-accent, #45ef77); }
        .ether-veil-picker-clear { margin-top: 4px; padding: 5px 8px; border: 1px solid var(--user-border, #294b32); border-radius: 4px; color: var(--user-muted-text, #8f9c93); background: transparent; font: inherit; cursor: pointer; }
        .ether-veil-picker-value { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .ether-veil-picker.compact { flex: 0 1 220px; min-width: 150px; padding: 4px 8px; }
        .ether-veil-picker.compact .ether-veil-picker-menu { left: 0; right: auto; min-width: 210px; }
        .ether-veil-hint { flex: 1 1 220px; margin: 0; align-self: center; color: var(--user-muted-text, #8f9c93); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .ether-veil-toggle input { width: 16px; height: 16px; accent-color: var(--user-accent, #45ef77); }
        .ether-veil-toggle span { display: grid; gap: 3px; }
        .ether-veil-toggle strong { color: var(--user-text, #dce7df); font-size:calc(10px + var(--user-font-size-delta, 0px)); letter-spacing: .5px; }
        .ether-veil-toggle small, .disc-set-calculation-note { color: var(--user-muted-text, #8f9c93); font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        @media (max-width: 700px) { .comparison-hero { align-items: flex-start; flex-direction: column; padding: 15px; } .comparison-loadout-grid, .comparison-capture-grid { grid-template-columns: 1fr; } .comparison-loadouts-heading { align-items: flex-start; flex-direction: column; } .comparison-report-heading { align-items: flex-start; flex-direction: column; } .comparison-capture-slot { grid-template-columns: 26px minmax(0, 1fr); } .comparison-capture-fields { grid-template-columns: 1fr; } .comparison-capture-actions { grid-column: 2; justify-items: start; } .comparison-loadout-body { align-items: flex-start; } .comparison-team-icon { width: 34px; height: 34px; } .comparison-damage-values { grid-template-columns: 1fr; } }
        .comparison-damage-note h3 { margin: 7px 0; font-size:calc(14px + var(--user-font-size-delta, 0px)); }
        .team-builder-page { display: grid; gap: 15px; }
        .batch-delete-page, .favorites-page { display: grid; gap: 15px; }
        .batch-delete-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 10px; }
        .batch-delete-item { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-width: 0; padding: 13px; border: 1px solid var(--user-border, #285a35); border-radius: 7px; background: var(--user-control, #101811); }
        .batch-delete-item > div { display: grid; gap: 4px; min-width: 0; }
        .batch-delete-item h3 { margin: 0; color: var(--user-text, #e6eee7); font-size:calc(13px + var(--user-font-size-delta, 0px)); }
        .batch-delete-item p, .batch-delete-item span { margin: 0; color: var(--user-muted-text, #91a997); font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .batch-delete-item .danger-button { flex: 0 0 auto; }
        .favorites-panel { display: grid; gap: 16px; }
        .favorites-section { display: grid; gap: 8px; }
        .favorites-section .panel-heading { margin-bottom: 0; }
        .favorite-entry { display: grid; grid-template-columns: 42px minmax(0, 1fr) auto 38px; align-items: center; gap: 10px; padding: 8px; border: 1px solid var(--user-border, #285a35); border-radius: 6px; background: var(--user-control, #101811); }
        .favorite-entry > img, .favorite-entry-icon { display: grid; place-items: center; width: 42px; height: 42px; object-fit: contain; border-radius: 5px; background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #14281a)); color: var(--user-accent, #44ef78); font-size: 22px; }
        .favorite-entry > strong { min-width: 0; color: var(--user-text, #dce9df); overflow-wrap: anywhere; }
        .favorite-toggle { display: inline-grid; place-items: center; width: 38px; height: 36px; padding: 0; border: 1px solid var(--user-border, #31583b); border-radius: 5px; background: var(--user-card, #101811); color: #000000; -webkit-text-stroke: .8px var(--user-text, #c9d8cc); font-size: 23px; line-height: 1; cursor: pointer; }
        .favorite-toggle:hover, .favorite-toggle.is-favorite, .favorite-star.is-favorite { color: #ffd52e; -webkit-text-stroke: 0; border-color: #b18b32; }
        .database-agent > .favorite-star.is-favorite { color: #ffd52e; -webkit-text-stroke: 0; border-color: #b18b32; background: #29230f; }
        .favorite-toggle:disabled { opacity: .45; cursor: not-allowed; }
        .database-agent > .favorite-star { position: absolute; z-index: 3; top: 8px; left: 8px; display: grid; place-items: center; width: 38px; height: 38px; margin: 0; padding: 0; border: 1px solid var(--user-border, #31583b); border-radius: 6px; background: var(--user-card, #101811); color: #000000; -webkit-text-stroke: 1px var(--user-text, #c9d8cc); font-size: 29px; line-height: 1; cursor: pointer; }
        .database-agent > .favorite-star:hover { border-color: #b18b32; }
        .rotation-saved-picker { display: flex; align-items: end; gap: 6px; min-width: 0; }
        .rotation-saved-picker label { flex: 1; min-width: 0; }
        @media (max-width: 620px) { .batch-delete-item { align-items: flex-start; flex-direction: column; } .favorite-entry { grid-template-columns: 38px minmax(0, 1fr) 36px; } .favorite-entry > img, .favorite-entry-icon { width: 38px; height: 38px; } .favorite-entry > .outline-button { grid-column: 2 / 4; justify-self: start; } }
        .team-presets-panel { min-width: 0; text-align: center; }
        .team-presets-panel .panel-heading { justify-content: center; text-align: center; }
        .team-presets-controls { display: grid; grid-template-columns: minmax(0, 1fr) 1px minmax(0, 1fr); align-items: stretch; gap: 18px; width: 100%; margin: 0 auto; }
        .team-presets-save-group, .team-presets-load-group { display: flex; align-items: flex-end; gap: 8px; min-width: 0; }
        .team-presets-save-group { justify-content: flex-end; }
        .team-presets-load-group { justify-content: flex-start; }
        .team-bangboo-row { display: flex; align-items: center; gap: 8px; max-width: 520px; }
        .team-bangboo-row .searchable-select { flex: 1 1 220px; }
        .team-bangboo-row .team-bangboo-core { flex: 0 0 110px; width: 110px; }
        .team-bangboo-row .searchable-select input { width: 100%; padding: 9px; border: 1px solid var(--user-border, #294b32); border-radius: 5px; color: var(--user-text, #e8eee9); background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); }
        .team-bangboo-icon { width: 40px; height: 40px; flex: none; border: 1px solid var(--user-border, #294b32); border-radius: 8px; object-fit: contain; background: var(--user-card, #101811); }
        .select-option-icon { width: 22px; height: 22px; margin-right: 8px; vertical-align: middle; border-radius: 4px; object-fit: contain; }
        .team-bangboo-filters { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; max-width: 520px; margin: 4px 0 10px; }
        .team-bangboo-filters .searchable-select { flex: 1 1 130px; width: auto; }
        .team-bangboo-filters .searchable-select input { width: 100%; padding: 8px; border: 1px solid var(--user-border, #294b32); border-radius: 5px; color: var(--user-text, #e8eee9); background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); font-size: calc(12px + var(--user-font-size-delta, 0px)); }
        .team-bangboo-toggle { display: inline-flex !important; align-items: center; gap: 6px; margin: 0 !important; color: var(--user-text, #b6c9bb); font-size: calc(11px + var(--user-font-size-delta, 0px)); font-weight: 700; cursor: pointer; }
        .team-bangboo-toggle input { width: 14px; height: 14px; margin: 0; accent-color: var(--user-accent, #39ed70); }
        .team-bangboo-filters > small { margin-left: auto; color: var(--user-label-accent, #6c9275); }
        .team-bangboo-card { display: grid; gap: 10px; max-width: 520px; margin-top: 12px; padding: 12px; border: 1px solid var(--user-border, #1e3825); border-radius: 8px; background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); }
        .team-bangboo-card-head { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
        .bangboo-rank { padding: 3px 8px; border-radius: 4px; font-size: calc(10px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .8px; }
        .bangboo-rank.rank-S { color: #1a1204; background: #f3c44e; }
        .bangboo-rank.rank-A { color: #14091f; background: #b58cf0; }
        .bangboo-req { padding: 3px 8px; border-radius: 4px; border: 1px solid var(--user-border, #294b32); font-size: calc(10px + var(--user-font-size-delta, 0px)); font-weight: 700; }
        .bangboo-req.on { color: var(--user-accent, #39ed70); border-color: var(--user-accent, #39ed70); }
        .bangboo-req.off { color: #f08a7e; border-color: #8a4038; }
        .bangboo-req.unknown { color: #d9c27a; border-color: #6e6032; }
        .team-bangboo-tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; align-items: stretch; }
        .team-bangboo-tile { display: grid; gap: 2px; padding: 8px 10px; border: 1px solid var(--user-border, #1e3825); border-radius: 6px; background: var(--user-card, #101811); }
        .team-bangboo-tile small { color: var(--user-label-accent, #6c9275); font-size: calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: 1px; }
        .team-bangboo-tile b { color: var(--user-text, #e8f3ea); font-size: calc(15px + var(--user-font-size-delta, 0px)); }
        .team-bangboo-level { grid-column: 1 / -1; color: var(--user-label-accent, #6c9275); }
        @media (max-width: 520px) { .team-bangboo-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
        .team-bangboo-stats { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; margin: 8px 0 2px; color: var(--user-text, #b6c9bb); font-size: calc(11px + var(--user-font-size-delta, 0px)); }
        .team-bangboo-stats b { color: var(--user-text, #e8f3ea); margin-left: 4px; }
        .team-bangboo-stats small { color: var(--user-label-accent, #6c9275); }
        .combat-buffs-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; align-items: start; }
        .combat-buffs-column { display: grid; gap: 12px; min-width: 0; }
        .combat-buff-card { padding: 10px 12px; border: 1px solid var(--user-border, #1e3825); border-radius: 8px; background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); }
        .combat-buff-icon { width: 28px; height: 28px; flex: none; border-radius: 6px; object-fit: cover; background: var(--user-card, #101811); }
        .combat-buff-card h4 { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; padding-bottom: 6px; border-bottom: 1px solid var(--user-border, #1e3825); color: var(--user-label-accent, #6c9275); font-size: calc(10px + var(--user-font-size-delta, 0px)); letter-spacing: 1.2px; }
        .combat-buff-row { display: grid; grid-template-columns: 74px minmax(0, 1fr) auto; align-items: baseline; gap: 10px; padding: 4px 0; color: var(--user-text, #dce9df); font-size: calc(12px + var(--user-font-size-delta, 0px)); }
        .combat-buff-row b { color: var(--user-accent, #39ed70); font-weight: 700; }
        .combat-buff-row span small { display: block; color: var(--user-label-accent, #6c9275); font-size: calc(10px + var(--user-font-size-delta, 0px)); }
        .combat-buff-row em { padding: 1px 6px; border: 1px solid var(--user-border, #294b32); border-radius: 4px; color: var(--user-muted-text, #91a997); font-size: calc(9px + var(--user-font-size-delta, 0px)); font-style: normal; letter-spacing: .6px; }
        @media (max-width: 760px) { .combat-buffs-grid { grid-template-columns: 1fr; } }
        .team-presets-save-group label { flex: 0 1 340px; }
        .team-presets-load-group .team-presets-field { flex: 0 1 380px; }
        .team-presets-divider { align-self: stretch; width: 1px; background: var(--user-border, #285a35); }
        .team-presets-controls label, .team-presets-field { display: grid; margin: 0; gap: 5px; min-width: 0; text-align: center; color: var(--user-muted-text, #83aa8d); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .6px; }
        .team-presets-field-label { display: block; }
        .team-presets-controls input, .team-presets-controls select, .team-presets-controls .searchable-select input { width: 100%; min-width: 0; padding: 9px 8px; text-align: left; }
        .searchable-select { position: relative; display: block; min-width: 0; width: 100%; }
        .searchable-select input { width: 100%; padding-right: 26px !important; text-overflow: ellipsis; cursor: text; }
        .searchable-select.is-disabled input { opacity: .55; cursor: not-allowed; }
        .searchable-select-caret { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); display: flex; align-items: center; color: var(--user-label-accent, #6c9275); pointer-events: none; transition: color .15s ease; }
        .searchable-select:hover .searchable-select-caret, .searchable-select:focus-within .searchable-select-caret { color: var(--user-accent, #39ed70); }
        .select-chevron { display: block; transition: transform .18s ease; }
        .select-chevron.is-open { transform: rotate(180deg); }
        .ether-veil-picker-caret { display: flex; align-items: center; color: var(--user-label-accent, #6c9275); }
        .searchable-select-list { position: fixed; z-index: 9999; overflow-y: auto; padding: 4px; border: 1px solid var(--user-border, #29432f); border-radius: 6px; background: var(--user-control, #101a13); box-shadow: 0 10px 28px #000000aa; text-align: left; box-sizing: border-box; }
        .searchable-select-option { padding: 8px 9px; border-radius: 4px; color: var(--user-text, #dce9df); font-size: calc(11px + var(--user-font-size-delta, 0px)); font-weight: 600; letter-spacing: 0; line-height: 1.3; cursor: pointer; overflow-wrap: anywhere; }
        .searchable-select-option.is-highlighted { background: color-mix(in srgb, var(--user-accent, #39ed70) 15%, transparent); }
        .searchable-select-option.is-selected { color: var(--user-accent, #39ed70); }
        .searchable-select-option.is-disabled { opacity: .4; cursor: not-allowed; }
        .searchable-select-empty { padding: 10px; color: var(--user-muted-text, #718876); font-size: calc(11px + var(--user-font-size-delta, 0px)); font-weight: 600; letter-spacing: 0; text-align: center; }
        .saved-character-build-actions .searchable-select { min-width: 200px; }
        .comparison-baseline-picker .searchable-select { min-width: 140px; }
        .imported-account-filter .searchable-select { width: min(100%, 320px); }
        .team-presets-controls .outline-button.danger-button { color: #fff; background: #8f202b; border: 1px solid #df5560; }
        .team-presets-controls .outline-button.danger-button:hover:not(:disabled) { background: #b52b38; border-color: #ff7780; }
        .team-presets-controls .outline-button.danger-button:disabled { opacity: .45; }
        .team-presets-confirm { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 10px; margin-top: 14px; padding: 10px 14px; border: 1px solid var(--user-border, #365a43); border-radius: 7px; background: var(--user-card, #101811); color: var(--user-text, #dce9df); font-size:calc(11px + var(--user-font-size-delta, 0px)); font-weight: 700; }
        .team-presets-confirm.is-delete { border-color: #df5560; background: #1a1012; }
        .team-presets-confirm.is-overwrite { border-color: var(--user-accent, #39ed70); }
        .team-presets-panel > .muted-note { margin-top: 8px; text-align: center; }
        .team-builder-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
        .team-builder-card { min-width: 0; }
        .team-slot-build-context { display: grid; flex: 1 1 auto; gap: 3px; min-width: 0; margin: 0 8px; color: var(--user-text, #b4d0bc); text-align: center; }
        .team-slot-build-context strong { overflow-wrap: anywhere; color: var(--user-text, #e8eee9); font-size: 11px; font-weight: 900; line-height: 1.2; }
        .team-slot-build-context span { color: var(--user-muted-text, #91a997); font-size: 9px; font-weight: 800; }
        .team-builder-select-agent { min-height: 30px; padding: 6px 9px; font-size: 9px; white-space: nowrap; }
        .team-builder-card > label { display: block; margin-top: 10px; }
        .team-builder-card select, .team-builder-card .searchable-select input { padding: 9px 7px; font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .team-builder-card > input { width: 100%; margin-top: 8px; padding: 9px 7px; font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .team-builder-portrait { display: grid; place-items: center; width: 100%; min-width: 0; min-height: 130px; margin: 12px 0; overflow: hidden; border: 1px solid var(--user-border, #31583b); border-radius: 6px; background: radial-gradient(circle, color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #1b3824)), var(--user-card, #101811)); color: var(--user-accent, #45ef77); font-size:calc(30px + var(--user-font-size-delta, 0px)); }
        .team-builder-portrait img { display: block; width: 100%; height: auto; max-width: 100%; object-fit: contain; }
        .team-builder-card .team-group-tabs { margin-bottom: 10px; }
        .team-builder-details { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
        .team-builder-details span { padding: 5px 7px; border: 1px solid var(--user-border, #285a35); border-radius: 4px; color: var(--user-text, #b9d9c0); background: var(--user-card, #101811); font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .team-clear-button { width: 100%; margin-top: 10px; }
        .team-summary-list { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
        .team-summary-member { display: grid; gap: 5px; padding: 10px; border: 1px solid var(--user-border, #285a35); border-radius: 6px; background: var(--user-card, #101811); }
        .team-summary-member strong { color: var(--user-accent, #4af17a); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .team-summary-member span { color: var(--user-muted-text, #91a996); font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .team-summary-member.empty { opacity: .65; }
        .ability-check-panel { margin-top: 14px; }
        .ability-check-list { display: grid; gap: 8px; margin-top: 12px; }
        .ability-check-row { display: grid; grid-template-columns: minmax(125px, .8fr) minmax(0, 2fr) auto; align-items: center; gap: 12px; padding: 10px; border: 1px solid var(--user-border, #285a35); border-radius: 6px; background: var(--user-card, #101811); }
        .ability-check-agent { display: flex; align-items: center; gap: 8px; color: var(--user-text, #e5f1e7); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .ability-check-agent img { width: 34px; height: 34px; object-fit: contain; border-radius: 4px; background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #14281a)); }
        .ability-check-agent > span { display: grid; place-items: center; width: 34px; height: 34px; color: var(--user-accent, #4af17a); background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #14281a)); }
        .ability-check-requirement { display: grid; gap: 4px; color: var(--user-text, #b9d9c0); font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .ability-check-requirement a { color: var(--user-accent, #4af17a); font-size:calc(8px + var(--user-font-size-delta, 0px)); text-decoration: none; }
        .ability-status { padding: 5px 8px; border-radius: 4px; font-size:calc(8px + var(--user-font-size-delta, 0px)); font-weight: 900; letter-spacing: .5px; }
        .ability-status.met { color: var(--user-accent, #4af17a); background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #14281a)); }
        .ability-status.unmet { color: #f2c878; background: #302819; }
        .ability-status.unknown { color: var(--user-muted-text, #aab7ad); background: #242a25; }
        .team-buffs-panel { margin-top: 14px; }
        .team-buff-list { display: grid; gap: 9px; margin-top: 12px; }
        .team-buff-agent { display: grid; gap: 7px; }
        .team-buff-agent h4 { margin: 5px 0 0; color: var(--user-text, #dce9df); font-size:calc(11px + var(--user-font-size-delta, 0px)); }
        .team-buff-ability-status { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 5px 10px; padding: 9px 10px; border: 1px solid var(--user-border, #285a35); border-radius: 6px; background: var(--user-card, #101811); }
        .team-buff-ability-status > strong { color: var(--user-muted-text, #91a997); font-size:calc(8px + var(--user-font-size-delta, 0px)); letter-spacing: .6px; }
        .team-buff-ability-status > small { grid-column: 1 / -1; color: var(--user-muted-text, #8f9c93); font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .team-buff-row { display: grid; grid-template-columns: minmax(180px, 1.4fr) minmax(65px, .4fr) minmax(115px, 1fr) minmax(90px, .7fr); align-items: end; gap: 12px; padding: 10px; border: 1px solid var(--user-border, #285a35); border-radius: 6px; background: var(--user-card, #101811); }
        .team-buff-row > label { display: grid; gap: 6px; color: var(--user-muted-text, #91a997); font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .team-buff-row select, .team-buff-row input[type=number], .team-buff-row .searchable-select input { width: 100%; min-width: 0; padding: 8px; border: 1px solid var(--user-border, #294b32); border-radius: 5px; color: var(--user-text, #dce9df); background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); }
        .team-buff-toggle { display: flex !important; align-items: center; gap: 8px !important; min-height: 35px; color: var(--user-text, #e5f1e7) !important; }
        .team-buff-toggle input { accent-color: var(--user-accent, #45ef77); }
        .team-buff-toggle span { margin-left: auto; color: var(--user-muted-text, #91a996); }
        .team-buff-source { color: var(--user-accent, #4af17a); font-size:calc(8px + var(--user-font-size-delta, 0px)); text-decoration: none; align-self: center; }
        @media (max-width: 650px) { .ability-check-row { grid-template-columns: 1fr; } }
        @media (max-width: 760px) { .team-buff-row { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
        @media (max-width: 650px) { .team-buff-row { grid-template-columns: 1fr; } }
        @media (max-width: 760px) { .team-builder-grid, .team-summary-list { grid-template-columns: 1fr; } .team-presets-controls { grid-template-columns: 1fr; } .team-presets-divider { height: 1px; width: 100%; } .team-presets-save-group, .team-presets-load-group { flex-wrap: wrap; justify-content: center; } .team-presets-save-group label, .team-presets-load-group .team-presets-field { flex: 1 1 100%; } }
        .team-slot select, .team-slot .searchable-select input { padding: 8px 5px; font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .muted-note { margin: 12px 0 0; color: var(--user-muted-text, #718876); font-size:calc(10px + var(--user-font-size-delta, 0px)); line-height: 1.6; }
        .damage-panel { border-color: var(--user-border, #285a35); }
        .total-damage { padding: 16px; text-align: center; border: 1px solid var(--user-border, #285a35); border-radius: 8px; background: radial-gradient(ellipse at center, color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #183321)), var(--user-card, #101811)); }
        .total-damage span { display: block; color: var(--user-muted-text, #83a88b); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: 1.4px; }
        .total-damage strong { display: block; padding: 8px 0 3px; color: var(--user-accent, #45f17a); font-size:calc(34px + var(--user-font-size-delta, 0px)); letter-spacing: 1px; }
        .total-damage small { color: var(--user-muted-text, #7e9984); font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .damage-list { display: grid; gap: 0; margin-top: 11px; }
        .damage-row { display: flex; justify-content: space-between; padding: 10px 2px; border-bottom: 1px solid var(--user-border, #1c3021); color: var(--user-muted-text, #9fb1a2); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .damage-row strong { color: var(--user-text, #d9e9dc); }
        .page-placeholder { margin-top: 25px; min-height: 280px; display: flex; flex-direction: column; align-items: flex-start; justify-content: center; gap: 15px; }
        .settings-page { display: grid; gap: 24px; }
        .settings-welcome { padding-bottom: 4px; }
        .save-sync-page { max-width: 920px; margin: 0 auto; }
        .save-sync-panel { display: grid; gap: 10px; }
        .save-sync-panel h3 { margin: 0; }
        .save-sync-panel .muted-note { max-width: 720px; margin: 0; }
        .save-sync-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 10px; }
        .save-sync-file-input { display: none; }
        .save-sync-status { min-height: 1.5em; margin: 4px 0 0; color: var(--user-muted-text, #9ab19f); font-size: 12px; line-height: 1.5; }
        .save-sync-setup-note { margin: 4px 0; padding: 11px 13px; border: 1px solid #775d2b; border-radius: 7px; color: #e4d39d; background: #241e12; font-size: 12px; line-height: 1.6; }
        .save-sync-setup-note code { color: #fff0bd; overflow-wrap: anywhere; }
        .save-sync-actions button:disabled { cursor: not-allowed; opacity: .5; }
        .save-sync-backup { margin-top: 8px; border-top: 1px solid var(--user-border, #1e3825); padding-top: 12px; }
        .save-sync-backup summary { color: var(--user-muted-text, #91a896); font-size: 11px; font-weight: 800; letter-spacing: .8px; cursor: pointer; }
        .save-sync-backup .muted-note { margin-top: 10px; }
        @media (max-width: 640px) { .save-sync-page .welcome-row { align-items: flex-start; flex-direction: column; gap: 10px; } .save-sync-actions { display: grid; grid-template-columns: 1fr; } .save-sync-actions button { width: 100%; } }

        .engine-source-button { display: inline-flex; align-items: center; text-decoration: none; white-space: nowrap; }
        .engine-filter-row { display: grid; grid-template-columns: minmax(180px, 1.4fr) repeat(4, minmax(110px, .8fr)) auto auto; gap: 10px; margin-top: 22px; }
        .disc-filter-row { grid-template-columns: minmax(180px, 1.3fr) repeat(3, minmax(110px, .8fr)) auto auto; }
        .engine-reset { min-height: 36px; }
        .engine-card { min-height: 230px; }
        .engine-card.engine-selected { border-color: var(--user-accent, #39ed70); box-shadow: 0 0 0 1px color-mix(in srgb, var(--user-accent, #39ed70) 31%, transparent), 0 0 18px color-mix(in srgb, var(--user-accent, #39ed70) 10%, transparent); }
        .engine-card strong { text-align: center; }
        .engine-card .engine-card-passive { display: -webkit-box; overflow: hidden; color: var(--user-muted-text, #aab7ad); font-size:calc(9px + var(--user-font-size-delta, 0px)); line-height: 1.4; text-align: left; -webkit-box-orient: vertical; -webkit-line-clamp: 4; }
        .engine-portrait { display: grid; place-items: center; width: 94px; height: 94px; overflow: hidden; border: 1px solid var(--user-border, #31583b); border-radius: 8px; background: radial-gradient(circle, color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #23452e)), var(--user-card, #101811)); }
        .engine-portrait img { width: 100%; height: 100%; object-fit: contain; }
        .engine-rank { padding: 4px 8px; border: 1px solid var(--user-border, #31583b); border-radius: 5px; color: var(--user-accent, #39ed70); background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #14281a)); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 900; }
        .rank-A { color: #76b7ff; border-color: #325074; background: #152234; }
        .rank-B { color: var(--user-text, #b6c2ba); border-color: var(--user-border, #46534a); background: color-mix(in srgb, var(--user-card, #1a211c) 55%, #000000); }
        .selected-engine-summary { display: grid; gap: 6px; margin-top: 13px; padding: 12px; border: 1px solid var(--user-border, #285a35); border-radius: 7px; background: var(--user-card, #101811); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .selected-engine-summary strong { color: var(--user-accent, #4af17a); font-size:calc(12px + var(--user-font-size-delta, 0px)); }
        .selected-engine-summary span { color: var(--user-muted-text, #91a996); }
        .selected-engine-summary a { color: var(--user-accent, #4af17a); text-decoration: none; }
        .engine-passive-description { margin: 3px 0; color: var(--user-text, #c1cbc4); font-size:calc(10px + var(--user-font-size-delta, 0px)); line-height: 1.5; }
        .engine-passive-description b { display: block; margin-bottom: 3px; color: var(--user-accent, #7bd98e); font-size:calc(9px + var(--user-font-size-delta, 0px)); letter-spacing: .7px; }
        .engine-condition-button { grid-column: 1 / -1; padding: 9px 11px; border: 1px solid var(--user-border, #53675a); border-radius: 5px; background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #172019)); color: var(--user-text, #c0ccc3); font: inherit; font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .4px; cursor: pointer; }
        .engine-condition-button.condition-active { border-color: var(--user-accent, #39ed70); background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #18301f)); color: var(--user-accent, #7df09a); }
        .engine-condition-button:disabled { cursor: not-allowed; opacity: .5; }
        .engine-effect-controls { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-top: 6px; padding-top: 10px; border-top: 1px solid var(--user-border, #29432f); }
        .engine-effect-controls > label:not(.engine-effect-toggle) { display: grid; gap: 5px; color: var(--user-muted-text, #91a997); font-size:calc(8px + var(--user-font-size-delta, 0px)); letter-spacing: .5px; }
        .engine-effect-controls select, .engine-effect-controls .searchable-select input { padding: 7px; border: 1px solid var(--user-border, #294b32); border-radius: 4px; color: var(--user-text, #dce9df); background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .engine-effect-toggle { display: flex; align-items: center; gap: 7px; grid-column: 1 / -1; padding: 8px; border: 1px solid var(--user-border, #29432f); background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #121b14)); }
        .engine-effect-toggle input { accent-color: var(--user-accent, #4af17a); }
        .engine-effect-toggle span { display: grid; gap: 3px; }
        .engine-effect-toggle strong { color: var(--user-text, #dce9df); font-size:calc(8px + var(--user-font-size-delta, 0px)); }
        .engine-effect-toggle small, .engine-effect-controls > small { color: var(--user-muted-text, #85928a); font-size:calc(8px + var(--user-font-size-delta, 0px)); line-height: 1.4; }
        .engine-effect-controls > small { grid-column: 1 / -1; }
        .engine-stat-contribution { display: grid; gap: 6px; margin-top: 13px; padding: 12px; border: 1px solid var(--user-border, #285a35); border-radius: 7px; background: var(--user-card, #101811); color: var(--user-muted-text, #91a996); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .engine-stat-contribution strong { color: var(--user-accent, #4af17a); font-size:calc(9px + var(--user-font-size-delta, 0px)); letter-spacing: .8px; }
        .engine-stat-contribution b { color: var(--user-text, #e5f1e7); }
        .disc-slot-section { margin-top: 17px; padding-top: 15px; border-top: 1px solid var(--user-border, #1d3021); }
        .disc-set-composition { display: grid; gap: 7px; margin-bottom: 15px; padding: 12px; border: 1px solid var(--user-border, #285a35); border-radius: 7px; background: var(--user-card, #101811); }
        .disc-set-composition > label { color: var(--user-accent, #4af17a); font-size:calc(9px + var(--user-font-size-delta, 0px)); letter-spacing: .7px; }
        .disc-set-choice-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
        .disc-set-choice-grid > div { display: grid; gap: 5px; }
        .disc-set-choice-grid label { font-size:calc(8px + var(--user-font-size-delta, 0px)); }
        @media (max-width: 650px) { .disc-set-choice-grid { grid-template-columns: 1fr; } }
        .disc-effects-divider { height: 1px; margin: 18px 0 14px; border: 0; background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #285a35)); }
        .disc-slot-heading { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 10px; color: var(--user-accent, #4af17a); font-size:calc(9px + var(--user-font-size-delta, 0px)); letter-spacing: .7px; }
        .disc-slot-heading span { color: var(--user-muted-text, #829687); }
        .disc-slot-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
        .disc-slot { min-width: 0; }
        .disc-slot label { font-size:calc(8px + var(--user-font-size-delta, 0px)); }
        .disc-slot select, .disc-slot .searchable-select input { padding: 8px 5px; font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .disc-slot .disc-main-label { display: block; margin-top: 6px; color: var(--user-muted-text, #94a997); }
        .disc-main-row { display: grid; grid-template-columns: minmax(0, 1fr) 54px; gap: 4px; margin-top: 3px; }
        .disc-main-row select, .disc-main-row input, .disc-main-row .searchable-select input { padding: 6px 4px; font-size:calc(8px + var(--user-font-size-delta, 0px)); }
        .disc-substat-list { display: grid; gap: 4px; margin-top: 6px; }
        .disc-substat-row { display: grid; grid-template-columns: minmax(0, 1fr) 54px 24px 24px; gap: 4px; }
        .disc-substat-row select, .disc-substat-row input, .disc-substat-row .searchable-select input { padding: 6px 4px; font-size:calc(8px + var(--user-font-size-delta, 0px)); }
        .disc-roll-count { color: var(--user-muted-text, #98b29d); font-size:calc(7px + var(--user-font-size-delta, 0px)); letter-spacing: .35px; }
        .disc-roll-detail { grid-column: 1 / -1; color: var(--user-muted-text, #718a76); font-size:calc(7px + var(--user-font-size-delta, 0px)); }
        .fixed-disc-main-stat { display: flex; align-items: center; padding: 6px 4px; color: var(--user-accent, #4af17a); font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .disc-roll-button { min-width: 23px; padding: 0 4px; border: 1px solid var(--user-border, #29432f); border-radius: 4px; color: var(--user-accent, #4af17a); background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #101a13)); font-weight: 900; }
        .disc-roll-button:disabled { opacity: .4; cursor: not-allowed; }
        .number-stepper { display: flex; align-items: stretch; gap: 4px; width: 100%; min-width: 0; }
        .number-stepper > input { flex: 1; width: 0; min-width: 0; }
        .number-stepper-buttons { display: grid; grid-template-rows: 1fr 1fr; gap: 2px; }
        .number-stepper-buttons .disc-roll-button { min-width: 23px; padding: 0 4px; line-height: 1; }
        .disc-substat-row :disabled { opacity: .45; cursor: not-allowed; }
        .active-disc-bonuses { display: grid; gap: 7px; margin-top: 12px; }
        .active-disc-set { display: grid; gap: 5px; padding: 10px; border: 1px solid var(--user-border, #285a35); border-radius: 7px; background: var(--user-card, #101811); color: var(--user-muted-text, #91a996); font-size:calc(9px + var(--user-font-size-delta, 0px)); line-height: 1.5; }
        .active-disc-set strong { color: var(--user-accent, #4af17a); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .active-disc-set b { color: var(--user-text, #ccebd2); }

        .database-page { width: 100%; max-width: none; min-width: 0; margin-top: 25px; }
        .database-page .database-grid { display: grid; width: 100%; min-width: 0; grid-template-columns: repeat(auto-fill, minmax(min(100%, 190px), 1fr)); align-items: stretch; }
        .database-heading > div { min-width: 0; }
        .database-heading .muted-note { max-width: 68ch; white-space: normal; overflow-wrap: anywhere; }
        .database-heading > a { flex: 0 0 auto; white-space: normal; text-align: center; }
        .database-page .engine-grid { grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr)); }
        .engine-card { align-items: stretch; min-width: 0; text-align: left; }
        .engine-card > strong, .engine-card > .engine-rank, .engine-card > .engine-portrait, .engine-card > .card-action { align-self: center; text-align: center; }
        .engine-card small, .engine-card-passive { align-self: stretch; min-width: 0; white-space: normal; overflow-wrap: anywhere; line-height: 1.5; }
        .database-page .disc-grid { grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr)); }
        .disc-card { align-items: flex-start; text-align: left; }
        .disc-card strong { align-self: center; text-align: center; }
        .disc-card small { align-self: stretch; min-width: 0; text-align: center; white-space: normal; overflow-wrap: anywhere; }
        .disc-portrait { display: grid; place-items: center; align-self: center; width: 86px; height: 86px; overflow: hidden; border: 1px solid var(--user-border, #31583b); border-radius: 8px; background: radial-gradient(circle, color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #23452e)), var(--user-card, #101811)); }
        .disc-portrait img { width: 100%; height: 100%; object-fit: contain; }
        .disc-bonus { align-self: stretch; min-width: 0; color: var(--user-text, #a6b9aa); font-size:calc(9px + var(--user-font-size-delta, 0px)); line-height: 1.5; white-space: normal; overflow-wrap: anywhere; }
        .disc-bonus b { display: block; margin-bottom: 3px; color: var(--user-accent, #4af17a); font-size:calc(8px + var(--user-font-size-delta, 0px)); letter-spacing: .6px; }
        .disc-card .card-action { align-self: center; }
        .database-heading { display: flex; justify-content: space-between; align-items: center; gap: 15px; }
        .database-heading-actions { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 8px; }
        .custom-equipment-form { display: grid; gap: 12px; margin-top: 16px; padding: 15px; border: 1px solid var(--user-border, #285a35); border-radius: 8px; background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #101a13)); }
        .custom-equipment-form h3 { margin: 0; color: var(--user-text, #dce9df); font-size:calc(13px + var(--user-font-size-delta, 0px)); }
        .custom-equipment-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; }
        .custom-equipment-grid label { display: grid; align-content: start; gap: 5px; min-width: 0; color: var(--user-muted-text, #91a997); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .5px; }
        .custom-equipment-grid textarea { min-width: 0; resize: vertical; }
        .custom-equipment-grid input[type="file"] { width: 100%; padding: 7px; color: var(--user-text, #a6b9aa); font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .custom-item-image-preview { display: flex; align-items: center; gap: 9px; margin-top: 5px; }
        .custom-item-image-preview img { width: 54px; height: 54px; border: 1px solid var(--user-border, #31583b); border-radius: 6px; background: var(--user-card, #101811); object-fit: cover; }
        .custom-buff-editor { display: grid; gap: 7px; }
        .custom-buff-editor > strong { color: var(--user-muted-text, #91a997); font-size:calc(9px + var(--user-font-size-delta, 0px)); letter-spacing: .6px; }
        .custom-category-auto { display: grid; grid-template-columns: minmax(220px, .55fr) minmax(0, 1fr); align-items: end; gap: 14px; padding: 12px; border: 1px solid var(--user-border, #285a35); border-radius: 7px; background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #0d160f)); }
        .custom-category-auto label { display: grid; gap: 6px; color: var(--user-muted-text, #91a997); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .5px; }
        .custom-category-auto p { display: grid; gap: 5px; margin: 0; color: var(--user-text, #dce9df); font-size:calc(12px + var(--user-font-size-delta, 0px)); }
        .custom-category-auto p strong { color: var(--user-muted-text, #91a997); font-size:calc(9px + var(--user-font-size-delta, 0px)); letter-spacing: .6px; }
        .custom-buff-row { display: grid; grid-template-columns: minmax(150px, 1fr) minmax(100px, 180px) auto; gap: 7px; }
        .custom-equipment-actions { display: flex; justify-content: flex-end; }
        .database-group-tabs { display: flex; gap: 8px; margin-top: 24px; padding-bottom: 15px; border-bottom: 1px solid var(--user-border, #1d3021); }
        .database-group-tabs button { min-width: 125px; padding: 11px 18px; border: 1px solid var(--user-border, #29432f); border-radius: 6px; color: var(--user-muted-text, #9ab6a0); background: var(--user-card, #101811); font-size:calc(10px + var(--user-font-size-delta, 0px)); font-weight: 900; letter-spacing: 1px; }
        .database-group-tabs button.selected { color: var(--user-primary-button-text, #061009); background: var(--user-accent, #39ed70); border-color: var(--user-accent, #39ed70); box-shadow: 0 0 16px color-mix(in srgb, var(--user-accent, #39ed70) 13%, transparent); }
        .database-subpage-tabs button { display: inline-flex; align-items: center; justify-content: center; gap: 9px; }
        .database-tab-icon { font-size: 15px; line-height: 1; }
        .database-subpage-tabs { flex-wrap: wrap; margin: 0 0 16px; padding-bottom: 0; border-bottom: 0; }
        .enemies-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
        .enemies-toolbar { display: flex; flex-wrap: wrap; align-items: end; gap: 10px; margin: 10px 0 4px; }
        .enemies-weaknesses { display: flex; flex-wrap: wrap; gap: 8px 16px; margin-top: 8px; }
        .enemies-weakness-option { display: flex; align-items: center; gap: 6px; color: var(--user-muted-text, #9ab6a0); font-size: 12px; font-weight: 700; }
        .appearance-presets { margin-bottom: 18px; }
        .appearance-preset-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 8px; margin: 8px 0; }
        .appearance-preset { min-height: 48px; padding: 10px 12px; border: 1px solid; border-radius: 8px; text-align: left; font-size: 11px; font-weight: 900; letter-spacing: .8px; cursor: pointer; }
        .appearance-preset.selected { box-shadow: 0 0 0 2px rgb(255 255 255 / 25%); }
        .appearance-preset:hover { filter: brightness(1.25); }
        .enemies-resist-wrap { overflow-x: auto; margin-top: 8px; }
        .enemies-resist-table { width: 100%; border-collapse: collapse; font-size: 12px; }
        .enemies-resist-table th, .enemies-resist-table td { padding: 5px 8px; text-align: right; border-bottom: 1px solid var(--user-border, #1d3021); white-space: nowrap; }
        .enemies-resist-table thead th { color: var(--user-muted-text, #76917c); font-size: 9px; font-weight: 800; letter-spacing: 1px; }
        .enemies-resist-table th:first-child { text-align: left; }
        .enemies-resist-table tbody th { color: var(--user-text, #e8eee9); font-weight: 700; }
        .enemies-resist-table td input { width: 100%; min-width: 80px; box-sizing: border-box; text-align: right; }
        .enemy-details summary { margin-top: 4px; color: var(--user-muted-text, #9ab6a0); cursor: pointer; font-size: 10px; font-weight: 800; letter-spacing: .8px; }
        .enemies-search { flex: 1 1 220px; min-width: 0; box-sizing: border-box; }
        .enemies-use-element { display: grid; gap: 4px; flex: 0 1 200px; color: var(--user-muted-text, #76917c); font-size: 9px; font-weight: 800; letter-spacing: 1px; }
        .enemy-resistances { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 2px; }
        .enemy-resistances span { padding: 2px 7px; border: 1px solid var(--user-border, #29432f); border-radius: 4px; color: var(--user-muted-text, #91a997); font-size: 11px; }
        .enemy-resistances span.has-value { color: var(--user-text, #e8eee9); border-color: var(--user-accent, #39ed70); }
        .enemies-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 250px), 1fr)); gap: 12px; margin-top: 10px; align-items: stretch; }
        .enemy-card { display: flex; flex-direction: column; align-items: center; gap: 8px; min-width: 0; padding: 15px 12px; border: 1px solid var(--user-border, #29432f); border-radius: 8px; background: var(--user-card, #101811); text-align: center; }
        .enemy-card > strong { max-width: 100%; font-size: calc(13px + var(--user-font-size-delta, 0px)); overflow-wrap: anywhere; }
        .enemy-card small { align-self: stretch; min-width: 0; color: var(--user-muted-text, #91a997); font-size: calc(10px + var(--user-font-size-delta, 0px)); line-height: 1.5; white-space: normal; overflow-wrap: anywhere; }
        .enemy-portrait { display: grid; place-items: center; align-self: center; width: 110px; height: 110px; overflow: hidden; border: 1px solid var(--user-border, #31583b); border-radius: 8px; background: radial-gradient(circle, var(--user-slot-center, #1b3824), var(--user-slot-edge, #101811)); }
        .enemy-portrait img { width: 100%; height: 100%; object-fit: cover; object-position: center top; }
        .enemy-card .enemy-resistances { justify-content: center; }
        .enemy-card .enemy-details { align-self: stretch; text-align: left; }
        .enemy-card-actions { display: flex; justify-content: center; gap: 6px; width: 100%; margin-top: auto; }
        .enemy-card-actions > button:first-child { flex: 1; }
        .database-filter-heading { display: flex; justify-content: space-between; margin-top: 18px; color: var(--user-muted-text, #76917c); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: 1px; }
        .database-filter-heading span:last-child { color: var(--user-muted-text, #4b8057); }
        .class-list { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0 18px; }
        .agent-rank-filter { display: grid; grid-template-columns: auto minmax(130px, 220px); align-items: center; gap: 10px; width: fit-content; margin: 0 0 16px; color: var(--user-muted-text, #76917c); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: 1px; }
        .agent-rank-filter select, .agent-rank-filter .searchable-select input { width: 100%; padding: 8px 10px; font-size:calc(10px + var(--user-font-size-delta, 0px)); letter-spacing: 0; }
        .agent-database-filters { display: flex; flex-wrap: wrap; gap: 12px; margin: 18px 0 10px; }
        .agent-database-filters label { display: grid; min-width: 180px; gap: 6px; color: var(--user-muted-text, #76917c); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: 1px; }
        .agent-database-filters select, .agent-database-filters .searchable-select input { width: 100%; padding: 8px 10px; border: 1px solid var(--user-border, #294b32); border-radius: 5px; color: var(--user-text, #dce9df); background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); font-size:calc(10px + var(--user-font-size-delta, 0px)); letter-spacing: 0; }
        .agent-database-filters input { width: min(280px, 100%); padding: 8px 10px; font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .database-filter-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-bottom: 14px; }
        .class-chip { padding: 8px 13px; border: 1px solid var(--user-border, #27442e); border-radius: 20px; color: var(--user-muted-text, #9ab6a0); background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #111c14)); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .class-chip:hover { border-color: var(--user-accent, #39ed70); color: var(--user-accent, #4af17a); }
        .class-chip.chip-selected { color: var(--user-primary-button-text, #061009); background: var(--user-accent, #39ed70); border-color: var(--user-accent, #39ed70); }
        .custom-agent-box { width: min(100%, 900px); margin: 20px auto; padding: clamp(18px, 2.5vw, 28px); border: 1px solid var(--user-border, #285a35); border-radius: 10px; background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #101a13)); }
        .custom-agent-box > div:first-child { width: 100%; max-width: none; }
        .custom-agent-icon-picker { width: 100%; max-width: none; margin-top: 16px; }
        .custom-agent-icon-picker:focus-visible { outline: 2px solid var(--user-accent, #39ed70); outline-offset: 3px; }
        .custom-agent-icon-picker > label { display: block; margin-bottom: 6px; color: var(--user-muted-text, #91a997); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .7px; }
        .custom-agent-paste-hint { display: block; margin: 0 0 6px; color: var(--user-muted-text, #77947d); font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .custom-agent-icon-picker input[type="file"] { width: 100%; padding: 8px; color: var(--user-text, #a6b9aa); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .custom-agent-icon-preview { display: flex; align-items: center; gap: 10px; margin-top: 9px; }
        .custom-agent-icon-preview img { width: 58px; height: 58px; border: 1px solid var(--user-border, #31583b); border-radius: 7px; background: var(--user-card, #101811); object-fit: contain; }
        .custom-agent-class { width: 100%; margin-top: 16px; }
        .custom-agent-class strong { color: var(--user-accent, #4af17a); font-size:calc(12px + var(--user-font-size-delta, 0px)); }
        .custom-agent-class select, .custom-agent-class .searchable-select input { width: 100%; min-width: 0; padding: 11px; border: 1px solid var(--user-border, #294b32); border-radius: 5px; color: var(--user-text, #dce9df); background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); }
        .custom-agent-edit { display: inline-flex; align-items: center; justify-content: center; min-width: 88px; min-height: 30px; padding: 5px 10px; border: 1px solid var(--user-border, #39734a); border-radius: 5px; color: var(--user-text, #9cebb1); background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #14281a)); font-size:calc(8px + var(--user-font-size-delta, 0px)); letter-spacing: .5px; }
        .custom-agent-edit:hover { border-color: var(--user-accent, #39ed70); color: var(--user-accent, #39ed70); background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #193522)); }
        .custom-agent-void-hunter { display: flex; align-items: center; gap: 8px; margin-top: 14px; color: var(--user-muted-text, #91a997); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .7px; }
        .custom-agent-void-hunter input { width: 16px; height: 16px; accent-color: var(--user-accent, #39ed70); }
        .custom-additional-ability-fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin: 12px 0; padding: 14px; border: 1px solid var(--user-border, #294b32); border-radius: 7px; background: color-mix(in srgb, var(--user-card, #0c140e) 55%, #000000); }
        .custom-additional-ability-fields label { display: flex; flex-direction: column; gap: 6px; color: var(--user-muted-text, #91a997); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .6px; }
        .custom-additional-ability-fields input, .custom-additional-ability-fields select, .custom-additional-ability-fields .searchable-select input { min-width: 0; padding: 9px; border: 1px solid var(--user-border, #294b32); border-radius: 5px; color: var(--user-text, #dce9df); background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); }
        .custom-ability-triggers { display: flex; flex-direction: column; grid-column: 1 / -1; gap: 8px; }
        .custom-ability-trigger-row { display: grid; grid-template-columns: minmax(220px, 1fr) minmax(160px, .7fr) auto; align-items: end; gap: 10px; }
        .custom-ability-add { align-self: flex-start; padding: 8px 12px; font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .custom-ability-remove { padding: 9px 12px; border: 1px solid #b84a55; border-radius: 5px; color: #ff98a0; background: #251014; font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; cursor: pointer; }
        .custom-ability-buffs { display: grid; grid-column: 1 / -1; gap: 10px; }
        .custom-ether-veil-fields { display: grid; grid-column: 1 / -1; gap: 12px; margin-top: 10px; padding: 14px; border: 1px solid var(--user-border, #294b32); border-radius: 7px; background: color-mix(in srgb, var(--user-card, #0c140e) 55%, #000000); }
        .custom-ether-veil-fields > label { display: flex; flex-direction: column; gap: 6px; color: var(--user-muted-text, #91a997); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .6px; }
        .custom-ether-veil-fields textarea { width: 100%; min-height: 70px; padding: 10px; border: 1px solid var(--user-border, #294b32); border-radius: 5px; color: var(--user-text, #dce9df); background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); font: inherit; resize: vertical; }
        .custom-veil-buffs { display: grid; gap: 10px; }
        .custom-veil-buffs > strong { color: var(--user-accent, #39ed70); font-size:calc(10px + var(--user-font-size-delta, 0px)); letter-spacing: .8px; }
        .custom-veil-buff { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); align-items: end; gap: 10px; padding: 12px; border: 1px solid var(--user-border, #294b32); border-radius: 6px; background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #101a13)); }
        .custom-veil-buff > strong { grid-column: 1 / -1; color: var(--user-accent, #39ed70); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .custom-veil-buff > label { display: flex; min-width: 0; flex-direction: column; gap: 6px; color: var(--user-muted-text, #91a997); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .6px; }
        .custom-veil-buff input, .custom-veil-buff select, .custom-veil-buff .searchable-select input { min-width: 0; padding: 9px; border: 1px solid var(--user-border, #294b32); border-radius: 5px; color: var(--user-text, #dce9df); background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); }
        .ether-veil-description { grid-column: 1 / -1; margin: 0; color: var(--user-text, #a7bcae); font-size:calc(11px + var(--user-font-size-delta, 0px)); line-height: 1.55; }
        .ether-veil-description strong { color: var(--user-accent, #39ed70); }
        .custom-ability-buff { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); align-items: end; gap: 10px; padding: 12px; border: 1px solid var(--user-border, #294b32); border-radius: 6px; background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #101a13)); }
        .custom-ability-buff-heading { display: flex; grid-column: 1 / -1; align-items: center; justify-content: space-between; color: var(--user-accent, #39ed70); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .custom-ability-buff > label { min-width: 0; }
        .custom-ability-if-then { display: grid; grid-column: 1 / -1; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); align-items: end; gap: 10px; padding: 12px; border: 1px solid var(--user-border, #294b32); border-radius: 6px; background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #101a13)); }
        .custom-ability-if-then > strong { align-self: center; color: var(--user-accent, #39ed70); font-size:calc(11px + var(--user-font-size-delta, 0px)); letter-spacing: .8px; }
        .custom-ability-if-then > small { grid-column: 1 / -1; color: var(--user-muted-text, #91a997); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        @media (max-width: 600px) { .custom-ability-trigger-row { grid-template-columns: 1fr; } }
        .custom-agent-special-element { display: grid; max-width: 420px; gap: 6px; margin-top: 12px; color: var(--user-muted-text, #91a997); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .7px; }
        .custom-agent-special-element input { width: 100%; padding: 9px; border: 1px solid var(--user-border, #294b32); border-radius: 5px; color: var(--user-text, #dce9df); background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); }
        .custom-agent-section { display: grid; gap: 10px; margin-top: 16px; padding: 14px; border: 1px solid var(--user-border, #294b32); border-radius: 7px; }
        .custom-agent-section > p { margin: 0; }
        .custom-agent-aftershock { margin-top: 13px; }
        .custom-agent-aftershock > label { display: block; margin-bottom: 7px; color: var(--user-muted-text, #91a997); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .7px; }
        .custom-agent-aftershock > div { display: flex; gap: 7px; }
        .custom-agent-aftershock button { min-width: 72px; padding: 8px 14px; border: 1px solid var(--user-border, #29432f); border-radius: 5px; color: var(--user-muted-text, #9ab6a0); background: var(--user-card, #101811); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 900; }
        .custom-agent-aftershock button.selected { color: var(--user-primary-button-text, #061009); background: var(--user-accent, #39ed70); border-color: var(--user-accent, #39ed70); }
        .custom-agent-actions { display: flex; gap: 8px; margin-top: 14px; }
        .custom-agent-delete { color: #ef727b; cursor: pointer; }
        .custom-agent-delete-action { display: inline-flex; align-items: center; justify-content: center; min-width: 88px; min-height: 30px; padding: 5px 10px; border: 1px solid #9f3440; border-radius: 5px; color: #ff9ca4; background: #35161a; font-size:calc(8px + var(--user-font-size-delta, 0px)); letter-spacing: .5px; }
        .custom-agent-delete-action:hover { border-color: #ef727b; color: #fff; background: #592028; }
        .agent-delete-backdrop { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 20px; background: rgba(0, 0, 0, .72); }
        .agent-delete-dialog { width: min(420px, 100%); display: grid; justify-items: center; gap: 16px; padding: 24px; border: 1px solid var(--user-border, #31583b); border-radius: 12px; color: var(--user-text, #dce9df); background: var(--user-card, #101811); box-shadow: 0 20px 70px rgba(0, 0, 0, .55); text-align: center; }
        .agent-delete-portrait { display: grid; place-items: center; width: 64px; height: 64px; overflow: hidden; border: 1px solid var(--user-border, #31583b); border-radius: 9px; color: var(--user-accent, #45ef77); background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #15231a)); font-size:calc(28px + var(--user-font-size-delta, 0px)); }
        .agent-delete-portrait img { width: 100%; height: 100%; object-fit: contain; }
        .agent-delete-dialog h2 { margin: 0; font-size:calc(16px + var(--user-font-size-delta, 0px)); line-height: 1.4; }
        .agent-delete-word { color: #ef727b; font-weight: 900; }
        .agent-delete-dialog h2 strong { font-weight: 900; }
        .agent-delete-actions { display: flex; justify-content: center; gap: 9px; }
        .database-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(145px, 1fr)); gap: 12px; margin-top: 20px; }
        .database-agent { position: relative; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 15px 12px; border: 1px solid var(--user-border, #213928); border-radius: 8px; color: var(--user-text, #dce9df); background: var(--user-card, #101811); transition: .15s; }
        .database-agent:hover { transform: translateY(-2px); border-color: var(--user-accent, #39ed70); background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #14291a)); }
        .database-agent strong, .database-agent small { max-width: 100%; white-space: normal; overflow-wrap: anywhere; }
        .database-portrait { display: grid; place-items: center; width: 85px; height: 95px; overflow: hidden; border: 1px dashed var(--user-border, #31583b); border-radius: 6px; color: var(--user-accent, #45ef77); background: color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #1b3824)); font-size:calc(27px + var(--user-font-size-delta, 0px)); }
        .database-portrait img { width: 100%; height: 100%; object-fit: contain; }
        .database-agent strong { font-size:calc(12px + var(--user-font-size-delta, 0px)); }
        .database-agent small { color: var(--user-muted-text, #77947d); font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .database-agent small.database-faction { font-weight: 800; }
        .custom-label { padding: 3px 6px; border-radius: 4px; color: var(--user-primary-button-text, #061009); background: var(--user-accent, #39ed70); font-size:calc(8px + var(--user-font-size-delta, 0px)); font-weight: 900; letter-spacing: .7px; }
        .agent-tag { display: inline-flex; align-items: center; padding: 3px 6px; border: 1px solid #375344; border-radius: 4px; font-size:calc(8px + var(--user-font-size-delta, 0px)); font-weight: 900; letter-spacing: .7px; }
        .agent-tag-aftershock { color: #b8f5c6; background: #1a3824; }
        .agent-tag-ether-veil { color: #d8c8ff; background: #211a32; border-color: #66518d; }
        .agent-tag-void-hunter { border-color: transparent; color: #f7fbff; background: linear-gradient(110deg, #226f79, #6954a5 35%, #a94f85 68%, #8f7040); box-shadow: 0 0 9px #b17be455; }
        .agent-tag-grandmaster { color: #f7fbff; background: #000; }
        .agent-rank-badge { padding: 3px 7px; border: 1px solid #9d823e; border-radius: 4px; color: #f4d980; background: #292315; font-size:calc(8px + var(--user-font-size-delta, 0px)); font-weight: 900; letter-spacing: .7px; }
        .agent-rank-a { border-color: #5874a2; color: #bfd4ff; background: #172438; }
        .card-action { margin-top: 4px; color: var(--user-accent, #4af17a); font-size:calc(8px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .8px; }
        .empty-database { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 200px; margin-top: 18px; border: 1px dashed var(--user-border, #294b32); border-radius: 8px; color: var(--user-muted-text, #829687); text-align: center; }
        .empty-database > span { color: var(--user-accent, #45ef77); font-size:calc(30px + var(--user-font-size-delta, 0px)); }
        .empty-database h3 { color: var(--user-text, #dce9df); }
        .empty-database p { max-width: 300px; font-size:calc(10px + var(--user-font-size-delta, 0px)); line-height: 1.6; }
        footer { padding: 25px 0 5px; color: var(--user-muted-text, #506a56); font-size:calc(9px + var(--user-font-size-delta, 0px)); letter-spacing: 1px; }
        footer span { padding: 0 6px; color: var(--user-accent, #40e872); }

        @media (max-width: 1050px) {
          .sidebar { width: 205px; }
          .main-area { padding: 24px 20px; }
          .dashboard-grid { grid-template-columns: 1fr; }
        }
        @media (max-width: 650px) {
          .app-shell { display: block; }
          .sidebar { position: fixed; inset: 0 auto 0 0; z-index: 1001; width: min(320px, 86vw); min-height: 100dvh; padding: 22px 17px; overflow-y: auto; transform: translateX(-105%); transition: transform .24s ease; box-shadow: 16px 0 45px rgba(0, 0, 0, .45); }
          .sidebar.mobile-open { transform: translateX(0); }
          .workspace-menu-toggle { position: fixed; right: max(16px, env(safe-area-inset-right)); bottom: calc(22px + env(safe-area-inset-bottom)); z-index: 1002; display: inline-flex; align-items: center; justify-content: center; width: 54px; min-height: 54px; padding: 6px; border-radius: 50%; font-size: 25px; line-height: 1; background: var(--user-control, #101a13); box-shadow: 0 5px 20px rgba(0, 0, 0, .45); }
          .workspace-menu-backdrop { position: fixed; inset: 0; z-index: 1000; display: block; width: 100%; height: 100%; border: 0; padding: 0; background: rgba(0, 0, 0, .58); }
          .brand { padding-bottom: 15px; }
          .side-label { padding-bottom: 10px; }
          .desktop-navigation { display: none !important; }
          .mobile-navigation { display: grid; flex: 0 0 auto; align-content: start; grid-auto-flow: row; grid-template-columns: minmax(0, 1fr); gap: 7px; }
          .mobile-navigation .nav-item { display: flex; min-width: 0; min-height: 52px; flex-direction: row; align-items: center; justify-content: flex-start; gap: 12px; padding: 10px 12px; text-align: left; }
          .mobile-navigation .nav-icon { flex: 0 0 26px; width: 26px; height: 26px; font-size: 21px; }
          .mobile-navigation .nav-label { display: block; width: auto; min-height: 0; overflow-wrap: normal; font-size: 13px; line-height: 1.25; }
          .sidebar-bottom { margin-top: 15px; }
          .main-area { width: 100%; min-width: 0; padding: 20px 13px calc(112px + env(safe-area-inset-bottom)); overflow-x: clip; }
          .topbar { height: auto; min-height: 0; flex-direction: column; align-items: center; gap: 12px; padding-bottom: 20px; text-align: center; }
          .topbar > div:first-child { width: 100%; min-width: 0; }
          .eyebrow { max-width: 100%; margin-inline: auto; line-height: 1.35; overflow-wrap: anywhere; }
          h1 { max-width: 100%; margin: 10px 0 0; padding-bottom: 5px; font-size: clamp(20px, 6vw, 27px); line-height: 1.25; overflow-wrap: anywhere; }
          .topbar-actions { width: 100%; flex-direction: row; align-items: center; justify-content: center; gap: 8px; }
          .online-label { display: none; }
          .agent-layout { grid-template-columns: minmax(0, 1fr); gap: 16px; }
          .portrait-placeholder { width: min(100%, 190px); min-height: 160px; margin-inline: auto; }
          .agent-controls { width: 100%; min-width: 0; }
          .agent-meta { text-align: center; }
          .form-grid { grid-template-columns: minmax(0, 1fr); }
          .panel { min-width: 0; padding: 15px; }
          .panel-heading { flex-direction: column; align-items: center; justify-content: center; gap: 9px; text-align: center; }
          .welcome-row { align-items: center; flex-direction: column; gap: 12px; text-align: center; }
          .database-heading { align-items: center; flex-direction: column; text-align: center; }
          .database-group-tabs button { flex: 1; min-width: 0; }
          .database-filter-heading { gap: 8px; }
          .engine-source-button { white-space: normal; }
          .database-heading-actions { justify-content: center; }
          .custom-buff-row { grid-template-columns: minmax(0, 1fr) 90px; }
          .custom-buff-row button { grid-column: 1 / -1; justify-self: start; }
          .custom-category-auto { grid-template-columns: 1fr; }
          .engine-filter-row { grid-template-columns: 1fr; }
          .database-heading { align-items: center; flex-direction: column; }
          .database-heading > a { align-self: center; }
          .engine-grid, .disc-grid { grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr)); }
          .disc-slot-grid { grid-template-columns: minmax(0, 1fr); }
          .buff-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .rotation-input-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .team-rotation-list { grid-template-columns: 1fr; }
        }
        body, .app-shell { font-family: var(--user-font-family, Quicksand, sans-serif); font-weight: var(--user-font-weight, 700); font-style: var(--user-font-style, normal); }
        .app-shell button, .app-shell input, .app-shell select, .app-shell textarea { font-style: var(--user-font-style, normal); }
        .app-shell { background: var(--user-background, #080b09); color: var(--user-text, #e8eee9); -webkit-text-stroke: var(--user-text-outline-width, 0px) var(--user-text-outline-color, #000000); paint-order: stroke fill; }
        .app-shell, .app-shell * { -webkit-text-stroke: 0; text-shadow: var(--user-text-outline-shadow, none); }
        .green-button, .green-button *, .brand-mark, .brand-mark * { text-shadow: none !important; -webkit-text-stroke: 0 !important; }
        .app-shell .sidebar, .app-shell .sidebar * { -webkit-text-stroke: 0 transparent !important; text-shadow: none !important; }
        .sidebar { background: var(--user-sidebar, #0c110d); color: var(--user-text, #e8eee9); }
        .brand-mark, .green-button { background: var(--user-accent, #39ed70); border-color: var(--user-accent, #39ed70); }
        .brand-subtitle, .nav-item.active, .nav-item:hover, .tag, .live-tag, .status-dot { color: var(--user-accent, #39ed70); }
        .section-kicker { color: color-mix(in srgb, var(--user-accent, #39ed70) 58%, #ffffff 10%); }
        .nav-item.active, .nav-item:hover { border-color: color-mix(in srgb, var(--user-accent, #39ed70) 28%, var(--user-border, #244a2e)); background: color-mix(in srgb, var(--user-accent, #39ed70) 9%, color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #14231a))); }
        .nav-item.active { color: var(--user-sidebar-active-text, var(--user-accent, #39ed70)); background: var(--user-sidebar-active-background, #14231a); border-color: color-mix(in srgb, var(--user-sidebar-active-text, var(--user-accent, #39ed70)) 35%, var(--user-sidebar-active-background, #14231a)); }
        .section-kicker { color: var(--user-label-accent, #6c9275); }
        .tag, .live-tag { color: var(--user-label-accent, var(--user-accent, #39ed70)); border-color: color-mix(in srgb, var(--user-label-accent, var(--user-accent, #39ed70)) 35%, var(--user-border, #285234)); }
        .label-accent-gradient .section-kicker { background-image: var(--user-label-gradient); background-clip: text; -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
        .label-accent-gradient .tag, .label-accent-gradient .live-tag { background: linear-gradient(color-mix(in srgb, var(--user-label-accent, #39ed70) 14%, #050505), color-mix(in srgb, var(--user-label-accent, #39ed70) 14%, #050505)) padding-box, var(--user-label-gradient) border-box; border-color: transparent; color: var(--user-label-accent, #39ed70); -webkit-text-fill-color: currentColor; font-weight: 900; }
        .nav-item.active.gradient-active-text .nav-icon, .nav-item.active.gradient-active-text .nav-label { background: var(--user-sidebar-active-text); background-clip: text; -webkit-background-clip: text; color: transparent; -webkit-text-fill-color: transparent; }
        .green-button { color: var(--user-primary-button-text, #061009); }
        .appearance-live-preview { grid-column: 1 / -1; width: 100%; box-sizing: border-box; display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; margin-top: 10px; padding: 20px; border: 1px solid var(--user-border, #1e3825); border-radius: 8px; background: var(--user-panel, #0d140f); }
        .appearance-live-preview, .appearance-live-preview * { pointer-events: none; }
        .appearance-live-preview-title { color: var(--user-label-accent, #6c9275); font-size: 10px; font-weight: 800; letter-spacing: .8px; }
        .appearance-live-preview-grid { width: 100%; display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 24px 20px; align-items: start; }
        .appearance-live-preview-item { display: grid; gap: 12px; min-width: 0; }
        .appearance-live-preview-item > small { color: var(--user-muted-text, #91a997); font-size: 9px; font-weight: 800; letter-spacing: .6px; }
        .appearance-live-preview-sidebar { gap: 8px; padding: 14px; border-radius: 8px; background: var(--user-sidebar, #0c110d); }
        .appearance-live-preview-buttons { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
        .appearance-live-preview-slot { min-height: 96px !important; margin: 0 !important; }
        .nav-item { color: var(--user-sidebar-text, #9eafa1); }
        .appearance-live-preview-sidebar .nav-item { align-items: center; }
        .appearance-live-preview-sidebar .nav-item.active:not(.gradient-active-text) { color: var(--user-sidebar-active-text, var(--user-accent, #39ed70)); }
        .team-builder-portrait, .slot-portrait, .rotation-custom-agent-picture, .engine-portrait, .disc-portrait { background: radial-gradient(circle, var(--user-slot-center, #1b3824), var(--user-slot-edge, #101811)); }
        .portrait-placeholder { background: radial-gradient(ellipse at center, var(--user-slot-center, #1a3522) 0%, var(--user-slot-edge, #0d170f) 75%); }
        .showcase-build-heading small, .showcase-build-card p, .welcome-row p, .panel-heading p, .empty-database p, .appearance-color-control { color: var(--user-muted-text, #91a997); }
        .showcase-build-card, .outline-button, .imported-filter-chip, .imported-build-star { background-color: var(--user-card, #101811); }
        .outline-button, .imported-filter-chip { color: var(--user-outline-button-text, #b9cbbd); }
        .outline-button:hover { color: var(--user-accent, #4af17a); }
        .green-button { color: var(--user-primary-button-text, #061009); }
        .danger-button, .team-presets-controls .outline-button.danger-button { background: var(--user-danger-button, #8f202b); border-color: color-mix(in srgb, var(--user-danger-button, #8f202b) 60%, #ffffff); color: #fff; }
        .danger-button:hover:not(:disabled), .team-presets-controls .outline-button.danger-button:hover:not(:disabled) { background: color-mix(in srgb, var(--user-danger-button, #8f202b) 78%, #ffffff); border-color: color-mix(in srgb, var(--user-danger-button, #8f202b) 45%, #ffffff); }
        .main-area h1, .main-area h2, .main-area h3, .main-area p, .main-area label, .main-area .outline-button, .brand-name { color: var(--user-text, #e8eee9); }
        .main-area .section-kicker, .main-area .showcase-import-status, .main-area .tag, .main-area .green-button { color: var(--user-accent, #39ed70); }
        .main-area .green-button { color: var(--user-primary-button-text, #061009); }
        .app-shell .main-area .section-kicker, .app-shell .main-area .tag, .app-shell .main-area .live-tag { color: var(--user-label-accent, #6c9275); }
        .app-shell .main-area .tag, .app-shell .main-area .live-tag { background-color: color-mix(in srgb, var(--user-label-accent, #6c9275) 16%, color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #14281a))); }
        .app-shell.label-accent-gradient .main-area .section-kicker { background-image: var(--user-label-gradient); background-clip: text; -webkit-background-clip: text; color: transparent; -webkit-text-fill-color: transparent; }
        .app-shell.label-accent-gradient .main-area .tag, .app-shell.label-accent-gradient .main-area .live-tag { background: linear-gradient(color-mix(in srgb, var(--user-label-accent, #39ed70) 14%, #050505), color-mix(in srgb, var(--user-label-accent, #39ed70) 14%, #050505)) padding-box, var(--user-label-gradient) border-box; border-color: transparent; color: var(--user-label-accent, #39ed70); -webkit-text-fill-color: currentColor; font-weight: 900; }
        .app-shell .sidebar { --user-font-size-scale: var(--user-sidebar-font-size-scale, 1); --user-font-size-delta: var(--user-sidebar-font-size-delta, 0px); border-right-color: var(--user-border, #1e3825); }
        .app-shell .sidebar .brand-name { font-size: calc(13px + var(--user-font-size-delta, 0px)); }
        .app-shell .sidebar .brand-subtitle { font-size: calc(11px + var(--user-font-size-delta, 0px)); }
        .app-shell .sidebar .side-label, .app-shell .sidebar .nav-item, .app-shell .sidebar .sidebar-bottom { font-size: calc(12px + var(--user-font-size-delta, 0px)); }
        .app-shell .sidebar .nav-icon { font-size: calc(17px + var(--user-font-size-delta, 0px)); }
        .app-shell .main-area .panel { background: var(--user-panel-paint, var(--user-panel, #0d140f)) !important; border-color: var(--user-border, #1e3825); }
        .app-shell .main-area input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]), .app-shell .main-area select, .app-shell .main-area textarea, .app-shell .main-area .searchable-select input { color: var(--user-text, #e8eee9); background-color: var(--user-control, #101a13); border-color: var(--user-border, #29432f); }
        .app-shell .main-area .outline-button { color: var(--user-text, #e8eee9); background-color: var(--user-control, #101a13); border-color: var(--user-border, #294b32); }
        .app-shell .sidebar .nav-item.active:not(.gradient-active-text) { color: var(--user-sidebar-active-text, var(--user-accent, #39ed70)); }
        .app-shell .sidebar .nav-item, .appearance-live-preview-sidebar .nav-item { color: var(--user-sidebar-text, #9eafa1); }
        .app-shell .sidebar .nav-item:hover:not(.active) { color: var(--user-text, #e8eee9); }
        .app-shell .sidebar .nav-icon, .appearance-live-preview-sidebar .nav-icon { color: var(--user-sidebar-icon, var(--user-accent, #39ed70)); }
        .app-shell .sidebar .nav-item.active:not(.gradient-active-text) .nav-icon, .appearance-live-preview-sidebar .nav-item.active:not(.gradient-active-text) .nav-icon { color: inherit; }
        .app-shell .sidebar .nav-item.active, .appearance-live-preview-sidebar .nav-item.active { border-color: var(--user-sidebar-active-border, #216a38); }
        .appearance-page { display: grid; gap: 15px; }
        .appearance-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 24px 20px; }
        .appearance-theme-picker { display: grid; align-content: start; gap: 5px; }
        .appearance-theme-picker > code { padding-left: 2px; color: var(--user-text, #e8eee9); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .appearance-size-control { display: grid; align-content: start; gap: 7px; color: var(--user-muted-text, #91a997); font-size:calc(10px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .7px; }
        .appearance-size-control > div { display: flex; align-items: center; gap: 9px; min-height: 40px; }
        .appearance-size-control input { flex: 1; accent-color: var(--user-accent, #39ed70); }
        .appearance-size-control output { min-width: 38px; color: var(--user-text, #e8eee9); font-size:calc(10px + var(--user-font-size-delta, 0px)); text-align: right; }
        .appearance-color-control { display: grid; align-content: start; gap: 10px; margin: 0; color: var(--user-muted-text, #91a997); font-size:calc(10px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .7px; }
        .appearance-color-control > div { display: flex; align-items: center; gap: 9px; }
        .appearance-color-control input[type="color"] { width: 48px; height: 34px; padding: 2px; border: 1px solid var(--user-border, #294b32); border-radius: 5px; background: var(--user-card, #101811); cursor: pointer; }
        .appearance-color-control code { color: var(--user-text, #e8eee9); font-size:calc(11px + var(--user-font-size-delta, 0px)); }
        .background-picker-anchor { position: relative; display: block !important; }
        .background-picker-trigger { display: flex; align-items: center; gap: 9px; width: min(100%, 260px); min-height: 40px; padding: 6px 9px; border: 1px solid #294b32; border-radius: 6px; color: var(--user-text, #e8eee9); background: #101811; text-align: left; font-size:calc(11px + var(--user-font-size-delta, 0px)); }
        .background-picker-trigger strong { margin-left: auto; color: var(--user-accent, #39ed70); font-size:calc(9px + var(--user-font-size-delta, 0px)); letter-spacing: .7px; }
        .background-picker-swatch { width: 26px; height: 26px; border: 1px solid #87908b; border-radius: 5px; }
        .background-picker-popup { position: absolute; top: calc(100% + 8px); left: 0; z-index: 80; display: grid; width: min(320px, calc(100vw - 42px)); gap: 13px; padding: 12px; border: 1px solid #494b53; border-radius: 12px; color: #e8e9ed; background: #24252c; box-shadow: 0 14px 36px #0009; }
        .background-picker-popup-heading { display: flex; align-items: center; justify-content: space-between; font-size:calc(12px + var(--user-font-size-delta, 0px)); }
        .background-picker-popup-heading button { width: 26px; height: 26px; border: 0; border-radius: 5px; color: #d5d6dc; background: transparent; font-size:calc(20px + var(--user-font-size-delta, 0px)); }
        .background-picker-tabs { display: grid; grid-template-columns: 1fr 1fr; border-bottom: 1px solid #464850; }
        .background-picker-tabs button { padding: 8px 5px; border: 0; border-bottom: 3px solid transparent; color: #c4c5cb; background: transparent; font-size:calc(12px + var(--user-font-size-delta, 0px)); }
        .background-picker-tabs button.selected { border-bottom-color: var(--user-accent, #39ed70); color: #f5f5f7; font-weight: 800; }
        .background-popup-solid { display: flex; align-items: center; gap: 10px; font-size:calc(12px + var(--user-font-size-delta, 0px)); }
        .background-popup-solid code { margin-left: auto; color: #c5c6cd; font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .background-popup-section-title { color: #e4e5e9; font-size:calc(11px + var(--user-font-size-delta, 0px)); }
        .background-gradient-stops { display: flex; align-items: center; gap: 8px; min-height: 42px; }
        .background-gradient-stop { position: relative; display: flex; align-items: center; cursor: grab; }
        .background-gradient-stop:active { cursor: grabbing; }
        .background-gradient-stop.dragging { opacity: .45; }
        .background-gradient-stop.drop-target::before { position: absolute; z-index: 5; top: 50%; left: -6px; width: 3px; height: 48px; border-radius: 3px; background: #c587ff; box-shadow: 0 0 0 2px #c587ff33, 0 0 10px #c587ffcc; content: ""; transform: translateY(-50%); pointer-events: none; }
        .background-stop-drag { display: grid; width: 17px; height: 28px; place-items: center; padding: 0; border: 0; color: #9ba09f; background: transparent; cursor: grab; font-size:calc(15px + var(--user-font-size-delta, 0px)); touch-action: none; }
        .draggable-color-picker { position: relative; display: inline-flex; flex: 0 0 auto; }
        .color-picker-trigger { display: grid; width: 40px; height: 40px; place-items: center; padding: 3px; border: 1px solid #85868c; border-radius: 50%; background: #24252c; cursor: pointer; }
        .color-picker-trigger > span { display: block; width: 100%; height: 100%; border: 1px solid #ffffff55; border-radius: 50%; }
        .color-picker-popover { position: absolute; z-index: 1500; top: calc(100% + 8px); left: 0; display: grid; width: 284px; gap: 12px; padding: 13px; border: 1px solid #45464f; border-radius: 14px; color: #f0f0f4; background: #24252c; box-shadow: 0 12px 32px #0009; }
        .color-picker-sv { position: relative; height: 150px; overflow: hidden; border-radius: 10px; cursor: crosshair; touch-action: none; }
        .color-picker-sv::before, .color-picker-sv::after { position: absolute; inset: 0; content: ""; pointer-events: none; }
        .color-picker-sv::before { background: linear-gradient(to right, #fff, transparent); }
        .color-picker-sv::after { background: linear-gradient(to top, #000, transparent); }
        .color-picker-crosshair-v, .color-picker-crosshair-h { position: absolute; z-index: 1; display: block; pointer-events: none; }
        .color-picker-crosshair-v { top: 0; bottom: 0; width: 1px; margin-left: -0.5px; background: #fff9; box-shadow: 1px 0 #0008; }
        .color-picker-crosshair-h { right: 0; left: 0; height: 1px; margin-top: -0.5px; background: #fff9; box-shadow: 0 1px #0008; }
        .color-picker-knob { position: absolute; z-index: 2; width: 18px; height: 18px; border: 2px solid #fff; border-radius: 50%; box-shadow: 0 1px 4px #000b, inset 0 0 0 1px #0005; transform: translate(-50%, -50%); pointer-events: none; }
        .color-picker-hue { position: relative; height: 15px; border-radius: 10px; background: linear-gradient(90deg, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00); cursor: ew-resize; touch-action: none; }
        .color-picker-hue > span { position: absolute; top: 50%; width: 18px; height: 18px; border: 2px solid white; border-radius: 50%; box-shadow: 0 1px 4px #000a; transform: translate(-50%, -50%); pointer-events: none; }
        .color-picker-hex-row { display: flex; align-items: center; gap: 8px; padding: 6px; border: 1px solid #45464f; border-radius: 9px; }
        .color-picker-hex-row > span { width: 24px; height: 24px; flex: 0 0 auto; border: 1px solid #ffffff55; border-radius: 50%; }
        .color-picker-hex-row input { width: 0; min-width: 0; flex: 1; border: 0; outline: 0; color: #f0f0f4; background: transparent; font: inherit; }
        .color-picker-hex-row button { padding: 6px 9px; border: 1px solid #5a5b64; border-radius: 6px; color: #f0f0f4; background: #303139; font-size:calc(10px + var(--user-font-size-delta, 0px)); cursor: pointer; }
        .background-color-circle { display: block; width: 40px; height: 40px; margin: 0; overflow: hidden; border: 1px solid #85868c; border-radius: 50%; background: #fff; cursor: pointer; }
        .background-color-circle input[type="color"] { display: block; width: 52px; height: 52px; margin: -6px; padding: 0; border: 0; border-radius: 50%; background: transparent; cursor: pointer; }
        .background-color-circle input[type="color"]::-webkit-color-swatch-wrapper { padding: 0; }
        .background-color-circle input[type="color"]::-webkit-color-swatch { border: 0; border-radius: 50%; }
        .background-stop-remove { position: absolute; top: -4px; right: -5px; display: grid; width: 16px; height: 16px; place-items: center; padding: 0; border: 1px solid #565861; border-radius: 50%; color: #f2f2f5; background: #34353c; font-size:calc(12px + var(--user-font-size-delta, 0px)); }
        .background-gradient-add { display: grid; width: 40px; height: 40px; place-items: center; border: 1px solid #555760; border-radius: 50%; color: #f5f5f7; background: conic-gradient(#ed42d0, #ffdb32, color-mix(in srgb, var(--user-accent, #39ed70) 16%, var(--user-card, #44e77c)), #26bfff, #8b54ff, #ed42d0); font-size:calc(20px + var(--user-font-size-delta, 0px)); }
        .background-gradient-styles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
        .background-gradient-styles button { display: flex; align-items: center; gap: 8px; min-height: 38px; padding: 5px 8px; border: 1px solid #454850; border-radius: 8px; color: #dedfe4; background: #2b2c34; font-size:calc(11px + var(--user-font-size-delta, 0px)); }
        .background-gradient-styles button.selected { border: 2px solid var(--user-accent, #39ed70); box-shadow: 0 0 0 2px #ffffff22; }
        .background-gradient-styles button span { display: block; width: 25px; height: 25px; flex: 0 0 25px; border: 1px solid #777982; border-radius: 5px; }
        .gradient-angle-control { display: grid; grid-template-columns: auto 1fr 42px; align-items: center; gap: 10px; color: #dedfe4; font-size:calc(11px + var(--user-font-size-delta, 0px)); }
        .gradient-angle-control input { width: 100%; accent-color: var(--user-accent, #39ed70); }
        .gradient-angle-control output { color: #b7bec2; text-align: right; font-variant-numeric: tabular-nums; }
        .gradient-manual-value { display: flex; align-items: center; gap: 3px; color: #b7bec2; }
        .gradient-manual-value input { width: 42px; padding: 4px 3px; border: 1px solid #454850; border-radius: 4px; color: #f0f0f4; background: #191a20; text-align: right; font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .background-picker-popup .gradient-angle-control { grid-template-columns: auto minmax(0, 1fr) auto; gap: 14px; font-size: 13px; }
        .background-picker-popup .gradient-manual-value { gap: 6px; font-size: 14px; }
        .background-picker-popup .gradient-angle-control input[type="range"] { -webkit-appearance: none; appearance: none; width: 100%; height: 24px; margin: 0; padding: 0; border: 0; background: transparent; cursor: pointer; }
        .background-picker-popup .gradient-angle-control input[type="range"]::-webkit-slider-runnable-track { height: 6px; border-radius: 3px; background: #5a5d68; }
        .background-picker-popup .gradient-angle-control input[type="range"]::-moz-range-track { height: 6px; border-radius: 3px; background: #5a5d68; }
        .background-picker-popup .gradient-angle-control input[type="range"]::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 20px; height: 20px; margin-top: -7px; border: 2px solid #24252c; border-radius: 50%; background: var(--user-accent, #39ed70); }
        .background-picker-popup .gradient-angle-control input[type="range"]::-moz-range-thumb { width: 16px; height: 16px; border: 2px solid #24252c; border-radius: 50%; background: var(--user-accent, #39ed70); }
        .background-picker-popup .gradient-manual-value input[type="number"] { width: 72px; height: 36px; padding: 4px 8px; font-size: 15px; font-weight: 700; box-sizing: border-box; color: #f0f0f4 !important; -webkit-text-fill-color: #f0f0f4; opacity: 1; background: #191a20 !important; border-color: #454850 !important; -moz-appearance: textfield; appearance: textfield; }
        .appearance-font-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
        .font-upload-button { display: inline-flex; align-items: center; justify-content: center; min-height: 34px; padding: 8px 12px; border: 1px solid var(--user-border, #294b32); border-radius: 6px; color: var(--user-text, #e8eee9); background: var(--user-card, #101811); font-size:calc(10px + var(--user-font-size-delta, 0px)); font-weight: 800; cursor: pointer; }
        .font-upload-button input { display: none; }
        .appearance-font-name, .appearance-font-status { color: var(--user-muted-text, #91a997); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .appearance-outline-controls { gap: 8px; }
        .appearance-outline-toggle { display: flex; align-items: center; gap: 8px; margin: 0; color: var(--user-text, #e8eee9); font-size:calc(10px + var(--user-font-size-delta, 0px)); font-weight: 800; }
        .appearance-outline-toggle input { width: 15px; height: 15px; margin: 0; accent-color: var(--user-accent, #39ed70); }
        .appearance-outline-controls > label:not(.appearance-outline-toggle) { display: grid; gap: 6px; margin: 0; color: var(--user-muted-text, #91a997); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; }
        .appearance-outline-size { display: flex; align-items: center; gap: 8px; }
        .appearance-outline-size input { flex: 1; accent-color: var(--user-accent, #39ed70); }
        .appearance-outline-size code { min-width: 34px; color: var(--user-text, #e8eee9); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .appearance-preview { display: flex; min-height: 120px; gap: 14px; margin-top: 18px; padding: 12px; border: 1px solid var(--user-border, #294b32); border-radius: 8px; }
        .appearance-preview aside { display: grid; place-items: center; width: 155px; border-radius: 5px; font-size:calc(10px + var(--user-font-size-delta, 0px)); font-weight: 800; }
        .appearance-panel-preview { display: grid; place-items: center; width: 180px; min-height: 80px; align-self: center; border: 1px solid; border-radius: 6px; color: var(--user-text, #e8eee9); font-size:calc(10px + var(--user-font-size-delta, 0px)); font-weight: 800; }
        .appearance-preview > div { display: grid; align-content: center; gap: 7px; }
        .appearance-preview strong { font-size:calc(15px + var(--user-font-size-delta, 0px)); }
        .appearance-preview small { opacity: .78; }
        @media (max-width: 650px) { .appearance-preview { flex-direction: column; } .appearance-preview aside { width: 100%; min-height: 45px; } }
        .comparison-preview-backdrop { position: fixed; inset: 0; z-index: 1200; display: grid; place-items: center; padding: 18px; background: rgb(0 0 0 / 78%); }
        .comparison-preview-dialog { display: grid; width: min(100%, 1040px); max-height: 94vh; gap: 14px; overflow: auto; padding: 18px; border: 1px solid var(--user-border, #31583b); border-radius: 10px; color: var(--user-text, #e8eee9); background: var(--user-card, #101811); box-shadow: 0 18px 60px #000b; }
        .comparison-preview-dialog-heading { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
        .comparison-preview-dialog-heading h2 { margin: 0; color: var(--user-text, #e8eee9); font-size:calc(18px + var(--user-font-size-delta, 0px)); }
        .comparison-preview-dialog-heading button { width: 30px; height: 30px; border: 1px solid var(--user-border, #294b32); border-radius: 6px; color: var(--user-text, #e8eee9); background: var(--user-panel, #0d140f); font-size:calc(20px + var(--user-font-size-delta, 0px)); }
        .comparison-preview-editor { display: grid; gap: 10px; }
        .comparison-preview-editor > label { display: grid; gap: 5px; margin: 0; color: var(--user-muted-text, #91a997); font-size:calc(10px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .7px; }
        .comparison-preview-editor input, .comparison-preview-editor textarea { width: 100%; padding: 10px; border: 1px solid var(--user-border, #294b32); border-radius: 5px; color: var(--user-text, #e8eee9); background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); font-size:calc(13px + var(--user-font-size-delta, 0px)); }
        .comparison-preview-editor textarea { resize: vertical; min-height: 60px; }
        .comparison-image-appearance { padding: 10px; border: 1px solid var(--user-border, #294b32); border-radius: 6px; background: var(--user-panel, #0d140f); }
        .comparison-image-appearance summary { color: var(--user-accent, #39ed70); font-size:calc(10px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .7px; cursor: pointer; }
        .comparison-image-appearance-reset { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; padding-top: 10px; color: var(--user-muted-text, #91a997); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .comparison-image-appearance-reset button { padding: 7px 9px; font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .comparison-image-appearance-grid { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 12px; padding-top: 12px; }
        .comparison-image-appearance-grid > * { flex: 1 1 180px; min-width: 0; }
        .comparison-image-appearance-grid > label { display: grid; gap: 6px; margin: 0; color: var(--user-muted-text, #91a997); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; }
        .comparison-image-appearance-grid > label > div { display: flex; align-items: center; gap: 8px; }
        .comparison-image-appearance-grid input[type="color"] { width: 42px; height: 32px; padding: 2px; border: 1px solid var(--user-border, #294b32); border-radius: 5px; background: var(--user-card, #101811); cursor: pointer; }
        .comparison-image-appearance-grid code { color: var(--user-text, #e8eee9); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .comparison-image-outline-toggle { display: flex !important; align-items: center; align-self: end; gap: 8px; min-height: 35px; color: var(--user-text, #e8eee9) !important; }
        .comparison-image-outline-toggle input { width: 15px; height: 15px; margin: 0; accent-color: var(--user-accent, #39ed70); }
        .comparison-image-outline-size { display: flex; align-items: center; gap: 8px; }
        .comparison-image-outline-size input { flex: 1; accent-color: var(--user-accent, #39ed70); }
        .comparison-agent-border-size input { padding: 0 !important; border: 0 !important; accent-color: var(--user-accent, #39ed70); }
        .comparison-agent-position select, .comparison-agent-position .searchable-select input { width: 100%; padding: 9px; border: 1px solid var(--user-border, #294b32); border-radius: 5px; color: var(--user-text, #e8eee9); background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); font-size:calc(13px + var(--user-font-size-delta, 0px)); }
        .comparison-agent-position small { grid-column: auto; }
        .comparison-right-panel-editor { flex: 1 0 100%; width: 100%; min-width: 0; display: grid; grid-template-columns: minmax(220px, 240px) minmax(0, 1fr); align-items: start; justify-items: stretch; gap: 10px 18px; padding: 10px; border: 1px solid var(--user-border, #294b32); border-radius: 6px; background: color-mix(in srgb, var(--user-card, #080d09) 55%, #000000); }
        .comparison-right-panel-actions { grid-column: 2; grid-row: 1; display: flex; flex-wrap: wrap; align-items: center; gap: 7px; }
        .comparison-right-panel-actions label, .comparison-right-panel-actions button { position: relative; padding: 7px 9px; font-size:calc(9px + var(--user-font-size-delta, 0px)); }
        .comparison-right-panel-actions input { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; }
        .comparison-right-panel-credit { grid-column: 2; grid-row: 3; display: grid; align-content: start; gap: 7px; width: min(100%, 420px); color: var(--user-muted-text, #91a997); font-size:calc(9px + var(--user-font-size-delta, 0px)); font-weight: 800; }
        .comparison-right-panel-credit input { width: 100%; padding: 9px; border: 1px solid var(--user-border, #294b32); border-radius: 5px; color: var(--user-text, #e8eee9); background: color-mix(in srgb, var(--user-card, #0b100c) 55%, #000000); font-size:calc(13px + var(--user-font-size-delta, 0px)); }
        .comparison-right-panel-credit small { color: var(--user-muted-text, #91a997); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .comparison-right-panel-editor-stage { grid-column: 1; grid-row: 1 / span 4; position: relative; overflow: hidden; border: 1px solid var(--user-border, #294b32); background-position: center; background-size: cover; touch-action: none; }
        .comparison-right-panel-editor-stage.is-image-draggable { cursor: grab; }
        .comparison-right-panel-editor-stage.is-image-draggable:active { cursor: grabbing; }
        .comparison-right-panel-drag-hint { position: absolute; right: 6px; bottom: 6px; left: 6px; padding: 4px 6px; border: 1px solid var(--user-accent, #39ed70); border-radius: 4px; color: var(--user-text, #e8eee9); background: rgb(8 11 9 / 75%); font-size: 8px; font-weight: 800; text-align: center; pointer-events: none; }
        .comparison-right-panel-portrait { position: absolute; display: block; overflow: hidden; padding: 0; border-style: solid; border-radius: 10px; background: var(--user-card, #101811); cursor: grab; touch-action: none; }
        .comparison-right-panel-portrait:active { cursor: grabbing; }
        .comparison-right-panel-portrait img { display: block; width: 100%; height: 100%; object-fit: cover; pointer-events: none; }
        .comparison-right-panel-portrait-placeholder { position: absolute; top: 8%; left: 50%; display: grid; width: 52%; aspect-ratio: 1; place-items: center; transform: translateX(-50%); border: 2px solid var(--user-accent, #39ed70); border-radius: 10px; color: var(--user-text, #e8eee9); background: var(--user-card, #101811); font-size: 34px; }
        .comparison-right-panel-editor > small { max-width: 340px; color: var(--user-muted-text, #91a997); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .comparison-right-panel-editor > .comparison-agent-border-size { grid-column: 2; grid-row: 2; width: 100%; }
        .comparison-right-panel-editor > small { grid-column: 2; grid-row: 4; max-width: none; }
        @media (max-width: 700px) { .comparison-right-panel-editor { grid-template-columns: minmax(0, 1fr); } .comparison-right-panel-editor-stage, .comparison-right-panel-actions, .comparison-right-panel-credit, .comparison-right-panel-editor > .comparison-agent-border-size, .comparison-right-panel-editor > small { grid-column: 1; grid-row: auto; } }
        .comparison-image-appearance-grid > small { flex: 1 0 100%; color: var(--user-muted-text, #91a997); font-size:calc(10px + var(--user-font-size-delta, 0px)); }
        .comparison-preview-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 9px; margin-top: 3px; }
        .comparison-preview-actions button { min-height: 40px; font-size:calc(13px + var(--user-font-size-delta, 0px)); }
        .comparison-preview-actions button:disabled { cursor: not-allowed; opacity: .45; }
        .comparison-preview-regenerate { display: flex; justify-content: center; align-items: center; flex-wrap: wrap; gap: 5px; color: var(--user-muted-text, #91a997); font-size:calc(11px + var(--user-font-size-delta, 0px)); }
        .comparison-preview-regenerate button { padding: 2px; border: 0; color: var(--user-accent, #39ed70); background: transparent; text-decoration: underline; font-size:calc(11px + var(--user-font-size-delta, 0px)); }
        .comparison-preview-regenerate button:disabled { cursor: wait; opacity: .6; }
        .comparison-preview-image-wrap { min-height: 180px; overflow: auto; padding: 8px; border: 1px solid var(--user-border, #294b32); border-radius: 6px; background: color-mix(in srgb, var(--user-card, #080b09) 55%, #000000); }
        .comparison-preview-image-wrap img { display: block; width: 100%; height: auto; }
        .comparison-preview-loading { display: grid; min-height: 180px; place-items: center; color: var(--user-muted-text, #91a997); font-size:calc(12px + var(--user-font-size-delta, 0px)); }
        .comparison-inline-preview { display: grid; min-height: 90px; max-height: 520px; place-items: center; overflow: auto; margin: 12px 0; padding: 6px; border: 1px solid var(--user-border, #1e3825); border-radius: 7px; background: color-mix(in srgb, var(--user-card, #080b09) 55%, #000000); }
        .comparison-inline-preview img { display: block; width: 100%; max-height: 500px; object-fit: contain; object-position: top center; }
        .comparison-inline-preview-placeholder { display: grid; min-height: 78px; place-items: center; color: var(--user-muted-text, #91a997); font-size:calc(11px + var(--user-font-size-delta, 0px)); }
        .tutorial-offer { display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; margin: 0 0 14px; padding: 12px 16px; border: 1px solid color-mix(in srgb, var(--user-accent, #39ed70) 55%, var(--user-border, #1e3825)); border-left: 4px solid var(--user-accent, #39ed70); border-radius: 8px; background: var(--user-card, #101811); color: var(--user-text, #e8eee9); }
        .tutorial-offer strong { color: var(--user-accent, #39ed70); }
        .tutorial-offer-actions { display: flex; gap: 8px; flex-wrap: wrap; }
        .tutorial-card { position: fixed; z-index: 3500; right: 22px; bottom: 22px; width: min(400px, calc(100vw - 32px)); max-height: calc(100vh - 44px); overflow-y: auto; box-sizing: border-box; display: grid; gap: 10px; padding: 16px 18px; border: 1px solid var(--user-accent, #39ed70); border-radius: 10px; background: var(--user-card, #101811); color: var(--user-text, #e8eee9); box-shadow: 0 14px 40px rgba(0, 0, 0, .55), 0 0 24px color-mix(in srgb, var(--user-accent, #39ed70) 18%, transparent); text-align: left; }
        .tutorial-card h3 { margin: 0; font-size: calc(17px + var(--user-font-size-delta, 0px)); color: var(--user-text, #e8eee9); }
        .tutorial-card-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
        .tutorial-kicker { font-size: calc(10px + var(--user-font-size-delta, 0px)); letter-spacing: 1.4px; font-weight: 800; color: var(--user-accent, #39ed70); }
        .tutorial-close { width: 30px; height: 30px; display: grid; place-items: center; padding: 0 0 2px; border: 1px solid var(--user-border, #1e3825); border-radius: 8px; background: transparent; color: var(--user-muted-text, #91a997); font-size: 20px; line-height: 1; cursor: pointer; }
        .tutorial-close:hover { color: var(--user-accent, #39ed70); border-color: var(--user-accent, #39ed70); }
        .tutorial-intro { margin: 0; color: var(--user-muted-text, #91a997); font-size: calc(13px + var(--user-font-size-delta, 0px)); line-height: 1.45; }
        .tutorial-card ul { margin: 0; padding-left: 18px; display: grid; gap: 7px; font-size: calc(13px + var(--user-font-size-delta, 0px)); line-height: 1.45; }
        .tutorial-card li::marker { color: var(--user-accent, #39ed70); }
        .tutorial-go { display: flex; }
        .tutorial-here { color: var(--user-accent, #39ed70); font-size: calc(12px + var(--user-font-size-delta, 0px)); font-weight: 800; letter-spacing: .6px; }
        .tutorial-dots { display: flex; flex-wrap: wrap; gap: 6px; }
        .tutorial-dots button { width: 8px; height: 8px; padding: 0; border: 0; border-radius: 50%; background: color-mix(in srgb, var(--user-muted-text, #91a997) 45%, transparent); cursor: pointer; }
        .tutorial-dots button.done { background: color-mix(in srgb, var(--user-accent, #39ed70) 55%, transparent); }
        .tutorial-dots button.on { width: 20px; border-radius: 6px; background: var(--user-accent, #39ed70); }
        .tutorial-nav { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
        .tutorial-nav-buttons { display: flex; gap: 8px; }
        .tutorial-count { color: var(--user-muted-text, #91a997); font-size: calc(11px + var(--user-font-size-delta, 0px)); letter-spacing: .8px; }
        @media (max-width: 640px) { .tutorial-card { left: 12px; right: 12px; width: auto; bottom: calc(12px + env(safe-area-inset-bottom)); max-height: 62vh; } }
        .action-toast { position: fixed; z-index: 4000; right: 22px; bottom: 22px; max-width: min(420px, calc(100vw - 32px)); padding: 10px 15px; border: 1px solid var(--user-accent, #39ed70); border-radius: 7px; color: var(--user-text, #e8eee9); background: var(--user-control, #101811); box-shadow: 0 8px 28px #000a; font-size:calc(12px + var(--user-font-size-delta, 0px)); font-weight: 700; animation: action-toast-in .18s ease-out; pointer-events: none; }
        @keyframes action-toast-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
        @media (max-width: 650px) { .comparison-preview-backdrop { padding: 8px; } .comparison-preview-dialog { max-height: 96vh; padding: 12px; } .comparison-preview-actions { grid-template-columns: 1fr; } }
        /* Update popup (top of screen) */
        .site-update-popup { position: fixed; z-index: 4100; top: calc(12px + env(safe-area-inset-top, 0px)); left: 50%; transform: translateX(-50%); display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px 10px; width: max-content; max-width: min(520px, calc(100vw - 24px)); padding: 8px 10px 8px 14px; border: 1px solid var(--user-accent, #39ed70); border-radius: 8px; color: var(--user-text, #dce9df); background: var(--user-panel, #0d140f); box-shadow: 0 10px 30px rgb(0 0 0 / 50%); font-size: 12px; font-weight: 700; animation: site-update-in .22s ease; }
        .site-update-popup span { flex: 1 1 auto; min-width: 0; }
        .site-update-popup button { min-height: 32px; padding: 4px 11px; font-size: 10px; }
        @keyframes site-update-in { from { opacity: 0; transform: translate(-50%, -10px); } to { opacity: 1; transform: translate(-50%, 0); } }
        /* Team Builder card header: let the build label take its own row instead of being squeezed into a one-letter-wide column. */
        .team-builder-card > .panel-heading { flex-wrap: wrap; row-gap: 8px; }
        .team-builder-card .team-slot-build-context { order: 1; flex: 1 1 100%; margin: 0; }
        .team-builder-card .team-slot-build-context strong { overflow-wrap: break-word; word-break: normal; }
        .team-builder-card .team-builder-select-agent { flex: 0 0 auto; }
        /* Starting-resource panel (kit stacks / venom): its two columns need ~580px, so stack them on tablets and phones. */
        @media (max-width: 760px) {
          .rotation-total.cissia-venom-panel { grid-template-columns: minmax(0, 1fr); gap: 10px; padding: 12px; }
          .kit-resource-summary { padding-right: 0; }
          .kit-resource-settings { flex-direction: column; align-items: stretch; gap: 10px; padding-left: 0; padding-top: 10px; border-left: 0; border-top: 1px solid var(--user-border, #31503a); }
          .kit-resource-settings label { flex: none; width: 100%; }
          .cissia-venom-panel button { width: 100%; white-space: normal; }
          .cissia-venom-panel .number-stepper { max-width: 100%; }
        }
        /* Mobile polish: readable inputs, bigger tap targets, compact filter rows. */
        @media (max-width: 650px) {
          .app-shell button, .app-shell input, .app-shell select, .app-shell textarea, .app-shell [role="button"] { touch-action: manipulation; }
          .app-shell input, .app-shell select, .app-shell textarea, .app-shell .searchable-select input { font-size: 16px !important; }
          .app-shell button, .app-shell select, .app-shell input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), .app-shell .searchable-select input { min-height: 44px; }
          .database-agent > .favorite-star, .favorite-toggle { width: 44px; height: 44px; }
          .engine-filter-row { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
          .engine-filter-row > :not(button) { grid-column: 1 / -1; }
          .engine-filter-row > button { min-width: 0; padding-inline: 8px; white-space: normal; line-height: 1.2; }
          .agent-database-filters { gap: 10px; }
          .agent-database-filters label { min-width: 0; flex: 1 1 100%; }
          .agent-database-filters input { width: 100%; }
          .agent-database-filters > button { flex: 1 1 100%; }
          .database-filter-actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
          .database-filter-actions > label { grid-column: 1 / -1; }
          .database-filter-actions > button { min-width: 0; padding-inline: 8px; white-space: normal; line-height: 1.2; }
          .imported-build-filters select, .imported-build-filters .searchable-select input, .imported-account-filter select, .imported-account-filter .searchable-select input, .imported-account-filter .searchable-select { width: 100%; }
          .imported-filter-chip { min-height: 44px; }
          .showcase-import-form { width: 100%; }
          .showcase-import-row { grid-template-columns: minmax(0, 1fr); }
          .showcase-import-modal-backdrop { padding: 10px; align-items: end; }
          .showcase-import-modal { max-height: 92dvh; overflow-y: auto; padding: 16px; }
          .showcase-import-modal-actions { display: grid; grid-template-columns: 1fr; }
          .action-toast { left: 12px; right: 12px; bottom: calc(88px + env(safe-area-inset-bottom)); max-width: none; text-align: center; }
        }
        .app-shell input[type="checkbox"], .app-shell input[type="radio"], .app-shell input[type="range"] { accent-color: var(--user-accent, #39ed70); }
        /* Agent / W-Engine / Disc cards: background, CUSTOM tag and action buttons follow the color preset. */
        .app-shell .database-agent:not(.engine-selected) { background: var(--user-card, #101811); border-color: var(--user-border, #213928); }
        .app-shell .database-agent:not(.engine-selected):hover { border-color: var(--user-accent, #39ed70); background: color-mix(in srgb, var(--user-accent, #39ed70) 14%, var(--user-card, #101811)); }
        .app-shell .database-agent .custom-label { color: var(--user-primary-button-text, #061009); background: var(--user-accent, #39ed70); }
        .app-shell .database-agent .card-action:not(.favorite-star):not(.custom-agent-edit):not(.custom-agent-delete-action) { color: var(--user-accent, #39ed70); }
        .app-shell .custom-agent-edit { color: color-mix(in srgb, var(--user-accent, #39ed70) 70%, #ffffff); border-color: color-mix(in srgb, var(--user-accent, #39ed70) 45%, var(--user-border, #39734a)); background: color-mix(in srgb, var(--user-accent, #39ed70) 12%, var(--user-card, #14281a)); }
        .app-shell .custom-agent-edit:hover { color: var(--user-accent, #39ed70); border-color: var(--user-accent, #39ed70); background: color-mix(in srgb, var(--user-accent, #39ed70) 22%, var(--user-card, #14281a)); }
        .app-shell .custom-agent-delete-action { color: color-mix(in srgb, var(--user-danger-button, #8f202b) 40%, #ffffff); border-color: color-mix(in srgb, var(--user-danger-button, #8f202b) 75%, var(--user-accent, #39ed70) 25%); background: color-mix(in srgb, var(--user-danger-button, #8f202b) 30%, var(--user-card, #35161a)); }
        .app-shell .custom-agent-delete-action:hover { color: #fff; border-color: color-mix(in srgb, var(--user-danger-button, #8f202b) 80%, #ffffff); background: color-mix(in srgb, var(--user-danger-button, #8f202b) 60%, var(--user-card, #592028)); }
        /* Rotation, Fight Simulator, Build Comparison and Team Builder follow the chosen theme colors instead of fixed green. */
        .app-shell .team-rotation-stat, .app-shell .rotation-total { border-color: var(--user-accent, #39ed70); background: color-mix(in srgb, var(--user-accent, #39ed70) 12%, var(--user-card, #101811)); }
        .app-shell .team-rotation-stat strong, .app-shell .rotation-step-total strong, .app-shell .rotation-total strong, .app-shell .team-rotation-seq-index, .app-shell .team-rotation-sequence strong, .app-shell .rotation-step-heading, .app-shell .rotation-step label.rotation-stun-check, .app-shell .rotation-step label.rotation-fanged-check, .app-shell .rotation-step label.rotation-veil-check, .app-shell .rotation-page a, .app-shell .rotation-custom-agent-picture, .app-shell .team-builder-portrait, .app-shell .team-rotation-agent-portrait span, .app-shell .comparison-table thead th, .app-shell .comparison-positive, .app-shell .team-summary-member strong, .app-shell .team-buff-source { color: var(--user-accent, #39ed70); }
        .app-shell .rotation-step label.rotation-fanged-check input, .app-shell .rotation-step label.rotation-veil-check input, .app-shell .rotation-step label.rotation-stun-check input, .app-shell .team-buff-toggle input { accent-color: var(--user-accent, #39ed70); }
        .app-shell .rotation-custom-agent-picture, .app-shell .team-builder-portrait { border-color: color-mix(in srgb, var(--user-accent, #39ed70) 45%, var(--user-border, #31583b)); background: radial-gradient(circle, color-mix(in srgb, var(--user-accent, #39ed70) 22%, #050505), var(--user-card, #101811)); }
        .app-shell .rotation-step, .app-shell .team-rotation-sequence li { border-color: var(--user-border, #285a35); background: var(--user-card, #101811); }
        .app-shell .team-rotation-agent-portrait { border-color: var(--user-border, #31583b); background: var(--user-card, #101811); }
        .app-shell .rotation-step label.rotation-stun-check, .app-shell .team-rotation-sequence li.is-active-agent { border-color: var(--user-accent, #39ed70); }
        .app-shell .rotation-agent-picker select, .app-shell .rotation-agent-picker .searchable-select input, .app-shell .rotation-step select, .app-shell .rotation-step input, .app-shell .rotation-step .searchable-select input, .app-shell .rotation-save-controls input, .app-shell .rotation-save-controls select, .app-shell .rotation-save-controls .searchable-select input, .app-shell .custom-rotation-move-input input, .app-shell .custom-rotation-move-input select, .app-shell .custom-rotation-move-input .searchable-select input, .app-shell .custom-rotation-move-presets input, .app-shell .custom-rotation-move-presets select, .app-shell .custom-rotation-move-presets .searchable-select input, .app-shell .team-buff-row select, .app-shell .team-buff-row input[type=number], .app-shell .team-buff-row .searchable-select input, .app-shell .team-bangboo-row .searchable-select input, .app-shell .team-bangboo-filters .searchable-select input, .app-shell .team-loadout-summary { border-color: var(--user-border, #294b32); background-color: var(--user-control, #0b100c); }
        .app-shell .rotation-step input[type=checkbox], .app-shell .rotation-step input[type=radio] { background-color: transparent; }
        /* Number steppers, sidebar/page labels, status dot and sub-page tabs follow the theme too. */
        .app-shell .disc-roll-button { border-color: var(--user-border, #29432f); color: var(--user-accent, #39ed70); background: var(--user-control, #101a13); }
        .app-shell .disc-roll-button:hover:not(:disabled) { border-color: var(--user-accent, #39ed70); }
        .app-shell .status-dot { background: var(--user-accent, #39ed70); box-shadow: 0 0 9px var(--user-accent, #39ed70); }
        .app-shell .side-label, .app-shell .eyebrow { color: var(--user-label-accent, #6c9275); }
        .app-shell .side-label { border-bottom-color: var(--user-border, #1d3021); }
        .app-shell .eyebrow { width: fit-content; }
        .app-shell.label-accent-gradient .eyebrow, .app-shell.label-accent-gradient .side-label > span:first-child { background-image: var(--user-label-gradient); background-clip: text; -webkit-background-clip: text; color: transparent; -webkit-text-fill-color: transparent; }
        .app-shell .database-group-tabs button, .app-shell .quick-group-tabs button { border-color: var(--user-border, #29432f); color: var(--user-muted-text, #9ab6a0); background: var(--user-control, #101811); }
        .app-shell .database-group-tabs button:hover, .app-shell .quick-group-tabs button:hover { border-color: var(--user-accent, #39ed70); color: var(--user-accent, #39ed70); }
        .app-shell .database-group-tabs button.selected, .app-shell .quick-group-tabs button.selected { border-color: var(--user-accent, #39ed70); color: var(--user-primary-button-text, #061009); background: var(--user-accent, #39ed70); box-shadow: 0 0 16px color-mix(in srgb, var(--user-accent, #39ed70) 28%, transparent); }
        .app-shell.label-accent-gradient .database-group-tabs button.selected, .app-shell.label-accent-gradient .quick-group-tabs button.selected { background: var(--user-label-gradient); }
        /* Rotation buff panels (Buff Library, Saved Buffs, Action Buffs, W-Engine Buffs) follow the chosen theme. */
        .app-shell .rotation-buff-dropdown { border-color: var(--user-border, #1e3825); background-color: var(--user-card, #101811); }
        .app-shell .rotation-buff-dropdown[open] { border-color: color-mix(in srgb, var(--user-accent, #39ed70) 45%, var(--user-border, #1e3825)); }
        .app-shell .rotation-buff-title { color: color-mix(in srgb, var(--user-accent, #39ed70) 70%, #ffffff); }
        .app-shell .rotation-buff-title::before, .app-shell .rotation-buff-title::after, .app-shell .rotation-buff-title::marker { color: var(--user-accent, #39ed70); }
        .app-shell .rotation-buff-title:hover { color: var(--user-accent, #39ed70); }
        .app-shell .rotation-buff-section, .app-shell .rotation-buff-saved-item, .app-shell .rotation-buff-library-content, .app-shell .rotation-buff-options, .app-shell .rotation-buff-saved-list { border-color: var(--user-border, #1e3825); }
        .app-shell .rotation-buff-saved-item, .app-shell .rotation-buff-section { background-color: var(--user-card, #101811); }
        .app-shell .rotation-buff-saved-info, .app-shell .rotation-buff-check { color: var(--user-muted-text, #91a997); }
        .app-shell .rotation-buff-check input { accent-color: var(--user-accent, #39ed70); }
        .app-shell .buff-library-jump { color: var(--user-accent, #39ed70); border-color: var(--user-border, #1e3825); }
        /* Rotation order: empty slots and the slot picker popup */
        .team-rotation-empty { border-style: dashed; }
        .team-rotation-empty .team-rotation-agent-portrait span { color: var(--user-accent, #39ed70); }
        .rotation-slot-picker { width: min(520px, 100%); max-height: min(80vh, 680px); overflow-y: auto; justify-items: stretch; text-align: left; }
        .rotation-slot-picker h2 { text-align: center; }
        .rotation-slot-picker-section { display: grid; gap: 8px; }
        .rotation-slot-picker-section > strong { color: var(--user-label-accent, #6c9275); font-size:calc(10px + var(--user-font-size-delta, 0px)); letter-spacing: .8px; }
        .rotation-slot-picker-section input { width: 100%; }
        .rotation-slot-picker-list { display: grid; gap: 6px; max-height: 220px; overflow-y: auto; }
        .rotation-slot-picker-option { display: flex; align-items: center; justify-content: flex-start; gap: 10px; text-align: left; }
        .rotation-slot-picker-option img { width: 34px; height: 34px; flex: none; object-fit: contain; border-radius: 6px; }
        .rotation-slot-picker-option span { display: grid; gap: 2px; min-width: 0; }
        .rotation-slot-picker-option small { display: block; color: var(--user-muted-text, #91a997); font-weight: 600; }
      `}</style>
      {siteUpdateNotice && <div className="site-update-popup" role="status" aria-live="polite">
        <span>{siteUpdateNotice === "available" ? "A new version of the site is available." : "The site was updated since your last visit."}</span>
        {siteUpdateNotice === "available" && <button type="button" className="green-button" onClick={() => window.location.reload()}>REFRESH</button>}
        <button type="button" className="outline-button" aria-label="Dismiss update message" onClick={() => { dismissedSiteVersionRef.current = latestSiteVersionRef.current; setSiteUpdateNotice(""); }}>✕</button>
      </div>}
      {teamAgentDestination && <div className="showcase-import-modal-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setTeamAgentDestination(null); }} onKeyDown={(event) => { if (event.key === "Escape") setTeamAgentDestination(null); }}>
        <section className="showcase-import-modal" role="dialog" aria-modal="true" aria-labelledby="team-agent-destination-title">
          <h2 id="team-agent-destination-title">{teamAgentDestination} selected</h2>
          <p>Where would you like to go next?</p>
          <div className="showcase-import-modal-actions">
            <button type="button" className="outline-button" onClick={() => setTeamAgentDestination(null)}>STAY HERE</button>
            <button type="button" className="outline-button" autoFocus onClick={() => { setTeamAgentDestination(null); setActivePage("Rotations"); }}>GO TO ROTATION</button>
            <button type="button" className="green-button" onClick={() => { setTeamAgentDestination(null); setActivePage(navigation[0].name); }}>GO TO CALCULATOR</button>
          </div>
        </section>
      </div>}
      {feedbackOpen && <div className="showcase-import-modal-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setFeedbackOpen(false); }} onKeyDown={(event) => { if (event.key === "Escape") setFeedbackOpen(false); }}>
        <section className="showcase-import-modal" role="dialog" aria-modal="true" aria-label="Send feedback" style={{ maxHeight: "90vh", overflowY: "auto" }}>
          <FeedbackForm modal onClose={() => setFeedbackOpen(false)} />
        </section>
      </div>}
      {tutorialOpen && <TutorialGuide step={tutorialStep} onStep={setTutorialStep} onClose={closeTutorial} onGo={(page) => { setActivePage(page); setWorkspaceMenuOpen(false); }} activePage={activePage} />}
      {actionToast && <div className="action-toast" role="status" aria-live="polite">{actionToast}</div>}
    </main>
  );
}