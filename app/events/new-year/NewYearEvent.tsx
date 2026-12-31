"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type CSSProperties } from "react";

// A small live New Year's event that follows the visitor's own time zone:
//   Dec 31 (local)         countdown card
//   last 10 seconds        big on-screen countdown
//   first 60 seconds       full-screen fireworks
//   rest of January 1      greeting card
// Tapping the dimmed background (or pressing Escape) fades everything out together.
// Add ?nye=preview to the address to rehearse it, starting 15 seconds before midnight.

const DISMISS_KEY = "zzz-damage-lab-nye-dismissed";
const FINALE_SECONDS = 60;
const CITIES: Array<[string, string]> = [
  ["Auckland", "Pacific/Auckland"], ["Tokyo", "Asia/Tokyo"], ["Dubai", "Asia/Dubai"],
  ["London", "Europe/London"], ["New York", "America/New_York"], ["Los Angeles", "America/Los_Angeles"],
];
const COLORS = ["#ffc83d", "#ff5db1", "#4de1ff", "#b9a7ff", "#6dff9c", "#ff7a45", "#ffffff"];

const yearIn = (timeZone: string, date: Date) => Number(new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric" }).format(date));

export default function NewYearEvent() {
  const [now, setNow] = useState<Date | null>(null);
  const [preview, setPreview] = useState(false);
  const [dismissed, setDismissed] = useState("");
  const [closing, setClosing] = useState(false);
  const onEventPage = usePathname() === "/events/new-year";

  useEffect(() => {
    if (!closing || !now) return;
    // Wait for the fade, then remember the choice.
    const timer = window.setTimeout(() => {
      const year = String(now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear());
      setDismissed(year);
      setClosing(false);
      setPreview(false);
      // Closing a rehearsal must not hide the real event.
      if (preview) return;
      try { window.localStorage.setItem(DISMISS_KEY, year); } catch { /* Hidden until reload. */ }
    }, 400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closing]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && document.querySelector(".nye-sky")) setClosing(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const rehearsal = new URLSearchParams(window.location.search).get("nye") === "preview";
    const real = new Date();
    const offset = rehearsal ? new Date(real.getFullYear() + 1, 0, 1).getTime() - 15000 - real.getTime() : 0;
    setPreview(rehearsal);
    try { setDismissed(window.localStorage.getItem(DISMISS_KEY) ?? ""); } catch { /* Show the event. */ }
    let timer = 0;
    const tick = () => {
      const current = new Date(Date.now() + offset);
      setNow(current);
      const eventDay = (current.getMonth() === 11 && current.getDate() === 31) || (current.getMonth() === 0 && current.getDate() === 1);
      timer = window.setTimeout(tick, eventDay ? 250 : 30000);
    };
    tick();
    return () => window.clearTimeout(timer);
  }, []);

  if (!now) return null;
  const eve = now.getMonth() === 11 && now.getDate() === 31;
  const newDay = now.getMonth() === 0 && now.getDate() === 1;
  // The days before the event: a small link to the event page.
  if (!eve && !newDay) return now.getMonth() === 11 && now.getDate() >= 27
    ? <><style>{styles}</style><Link href="/events/new-year" className="nye-promo">🎆 New Year live event →</Link></>
    : null;

  const year = eve ? now.getFullYear() + 1 : now.getFullYear();
  const midnight = new Date(year, 0, 1).getTime();
  const left = Math.max(0, Math.ceil((midnight - now.getTime()) / 1000));
  const sinceMidnight = (now.getTime() - midnight) / 1000;
  const finale = newDay && sinceMidnight < FINALE_SECONDS;
  const lastTen = eve && left <= 10;
  const hidden = !preview && dismissed === String(year);
  if (hidden) return null;

  const pad = (value: number) => String(value).padStart(2, "0");
  const celebrating = CITIES.filter(([, zone]) => yearIn(zone, now) >= year).map(([city]) => city);
  const close = () => setClosing(true);
  // On the event page, Eastern-time visitors are watching the ball drop, so don't cover it.
  const coversDrop = onEventPage && midnight === Date.UTC(year, 0, 1, 5);
  const fade = closing ? " nye-closing" : "";

  return <>
    <style>{styles}</style>
    {finale && <div className={`nye-sky${fade}`} aria-hidden="true" onClick={close}>
      {[[18, 28, 0], [80, 22, .4], [50, 16, .8], [32, 62, 1.2], [68, 56, 1.6], [90, 68, .6], [10, 74, 1], [50, 44, 1.9], [24, 12, 2.2]].map(([x, y, delay], burst) =>
        <div key={burst} className="nye-burst" style={{ left: `${x}%`, top: `${y}%`, color: COLORS[burst % COLORS.length], "--delay": `${delay}s` } as CSSProperties}>
          {Array.from({ length: 36 }, (_, spark) => <i key={spark} style={{ "--angle": `${spark * 20 + (spark >= 18 ? 10 : 0)}deg`, "--reach": `${spark >= 18 ? 90 : 170}px` } as CSSProperties} />)}
        </div>)}
      {Array.from({ length: 120 }, (_, index) => <span key={index} className="nye-confetti" style={{ left: `${(index * 41) % 100}%`, background: COLORS[index % COLORS.length], animationDuration: `${3 + (index * 7) % 5}s`, animationDelay: `${(index * .17) % 4}s` }} />)}
      <div className="nye-headline">HAPPY NEW YEAR<strong>{year}</strong></div>
    </div>}
    {lastTen && !coversDrop && <div className={`nye-count${fade}`} aria-hidden="true"><span key={left}>{left}</span></div>}
    <aside className={`nye-card${fade}`} aria-label="New Year event">
      <button type="button" onClick={close} aria-label="Close New Year event">×</button>
      <small>{eve ? "LIVE · NEW YEAR’S EVE" : "LIVE · NEW YEAR’S DAY"}</small>
      {eve
        ? <><b>{pad(Math.floor(left / 3600))}:{pad(Math.floor(left / 60) % 60)}:{pad(left % 60)}</b><span>until {year} where you are</span></>
        : <><b>{year}</b><span>Happy New Year, Proxy!</span></>}
      <em>Your time zone: {Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/_/g, " ")}</em>
      {celebrating.length > 0 && <em>Already in {year}: {celebrating.join(", ")}</em>}
      {!onEventPage && <Link href="/events/new-year">Watch the ball drop →</Link>}
    </aside>
  </>;
}

const styles = `
.nye-card { position: fixed; z-index: 4000; right: 14px; bottom: calc(14px + env(safe-area-inset-bottom, 0px)); width: min(280px, calc(100vw - 28px)); box-sizing: border-box; display: grid; gap: 4px; padding: 14px 16px; border: 1px solid #ffc83d; border-radius: 12px; background: linear-gradient(150deg, #171006, #1b1030); color: #fff; box-shadow: 0 0 26px #ffc83d55; }
.nye-card small { color: #ffc83d; font-weight: 900; letter-spacing: .14em; font-size: 10px; }
.nye-card b { font-size: 34px; line-height: 1.1; font-variant-numeric: tabular-nums; color: #ffe3a3; }
.nye-card span { font-size: 13px; }
.nye-card em { font-style: normal; font-size: 11px; color: #c9bde8; }
.nye-card a { font-size: 12px; color: #ffc83d; }
.nye-promo { position: fixed; z-index: 4000; right: 14px; bottom: calc(14px + env(safe-area-inset-bottom, 0px)); padding: 10px 14px; border: 1px solid #ffc83d; border-radius: 999px; background: #1b1030; color: #ffe3a3; font-size: 13px; font-weight: 800; text-decoration: none; box-shadow: 0 0 18px #ffc83d55; }
.nye-card button { position: absolute; top: 6px; right: 8px; border: 0; background: none; color: #fff; font-size: 18px; cursor: pointer; }
.nye-sky, .nye-count { position: fixed; inset: 0; z-index: 3900; overflow: hidden; pointer-events: none; }
.nye-card, .nye-sky, .nye-count { transition: opacity .4s ease; }
.nye-closing { opacity: 0; }
.nye-sky { pointer-events: auto; cursor: pointer; }
.nye-sky { background: radial-gradient(ellipse at center, #1b103055, #000000aa); }
.nye-burst { position: absolute; width: 0; height: 0; }
.nye-burst i { position: absolute; left: -3px; top: -14px; width: 5px; height: 28px; border-radius: 5px; background: linear-gradient(currentColor, transparent); box-shadow: 0 0 10px currentColor; opacity: 0; animation: nye-burst 2.4s var(--delay) cubic-bezier(.1,.7,.3,1) infinite; }
@keyframes nye-burst { 0% { opacity: 0; transform: rotate(var(--angle)) translateY(0) scaleY(.3); } 8% { opacity: 1; } 60% { opacity: .9; transform: rotate(var(--angle)) translateY(calc(-1 * var(--reach))) scaleY(1); } 100% { opacity: 0; transform: rotate(var(--angle)) translateY(calc(-1.2 * var(--reach) - 24px)) scaleY(.4); } }
.nye-confetti { position: absolute; top: -20px; width: 8px; height: 15px; animation: nye-fall linear infinite; }
@keyframes nye-fall { to { transform: translate3d(70px, calc(100vh + 50px), 0) rotateX(1440deg) rotateZ(540deg); } }
.nye-headline { position: absolute; top: 50%; left: 0; right: 0; transform: translateY(-50%); text-align: center; color: #fff; font-size: clamp(24px, 6vw, 72px); font-weight: 900; letter-spacing: .14em; text-shadow: 0 0 24px #ffc83d; }
.nye-headline strong { display: block; font-size: 2.4em; line-height: 1.1; color: #ffc83d; }
.nye-count { display: grid; place-items: center; }
.nye-count span { font-size: min(48vw, 320px); font-weight: 900; color: #ffc83d; text-shadow: 0 0 40px #ff5db1; animation: nye-pop 1s ease-out both; }
@keyframes nye-pop { 0% { transform: scale(1.5); opacity: 0; } 20% { opacity: 1; } 100% { transform: scale(.8); opacity: .25; } }
@media (prefers-reduced-motion: reduce) { .nye-burst, .nye-confetti { display: none; } .nye-count span { animation: none; } }
`;
