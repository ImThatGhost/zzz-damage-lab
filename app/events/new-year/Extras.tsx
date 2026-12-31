"use client";

import { useEffect, useState, type CSSProperties } from "react";

// City and its UTC offset in hours on December 31.
const CITIES: Array<[string, number]> = [
  ["Auckland", 13], ["Sydney", 11], ["Tokyo", 9], ["Hong Kong", 8], ["Mumbai", 5.5], ["Dubai", 4],
  ["London", 0], ["São Paulo", -3], ["New York", -5], ["Chicago", -6], ["Los Angeles", -8], ["Honolulu", -10],
];
const pad = (n: number) => String(n).padStart(2, "0");
const split = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60];
};

function useNow() {
  // Starts empty so the server and browser render the same thing.
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

export function Countdown() {
  const now = useNow();
  if (!now) return <div className="ny-clock" />;
  const left = new Date(2027, 0, 1).getTime() - now;
  if (left <= 0) return <div className="ny-clock"><strong>Happy 2027!</strong></div>;
  const units = ["hours", "minutes", "seconds"];
  return <div className="ny-clock" role="timer" aria-label="Time until 2027">
    {split(left).map((value, i) => <div key={units[i]}><strong>{pad(value)}</strong><span>{units[i]}</span></div>)}
  </div>;
}

export function Cities() {
  const now = useNow();
  return <ul className="ny-cities">
    {CITIES.map(([city, offset]) => {
      const left = Date.UTC(2027, 0, 1) - offset * 3600000 - now;
      const [h, m, s] = split(left);
      const done = now > 0 && left <= 0;
      return <li key={city} className={done ? "done" : ""}>
        <b>{city}</b>
        <span>{!now ? "…" : done ? "In 2027 🎉" : `${h}h ${pad(m)}m ${pad(s)}s to go`}</span>
      </li>;
    })}
  </ul>;
}

export function Sky() {
  return <div className="ny-fx" aria-hidden="true">
    {[[10, 18, "#ff5db1", 0], [88, 14, "#4de1ff", 1.1], [6, 62, "#ffc83d", 2.2], [92, 55, "#6dff9c", .6], [16, 88, "#b9a7ff", 1.7], [82, 86, "#ff7a45", 2.8]].map(([x, y, color, delay], i) =>
      <div key={i} style={{ left: `${x}%`, top: `${y}%`, color: String(color), "--delay": `${delay}s` } as CSSProperties}>
        {Array.from({ length: 18 }, (_, s) => <i key={s} style={{ "--angle": `${s * 20}deg` } as CSSProperties} />)}
      </div>)}
  </div>;
}
