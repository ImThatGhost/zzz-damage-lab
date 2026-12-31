"use client";

import { useEffect, useState } from "react";

// Times Square New Year's Eve 2027 webcast. Change these three values each year.
const VIDEO_ID = "ndBNcbSdlQk";
const STARTS = Date.UTC(2026, 11, 31, 23, 0); // 6:00 PM Eastern, Dec 31
const DROP = Date.UTC(2027, 0, 1, 5, 0); // midnight Eastern
const ENDS = DROP + 15 * 60000;

const local = (time: number) => new Date(time).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" });

export default function Broadcast() {
  // Starts empty so the server and browser render the same thing.
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  return <section aria-label="Ball drop broadcast">
    <iframe
      className="ny-screen"
      src={`https://www.youtube-nocookie.com/embed/${VIDEO_ID}`}
      title="Times Square ball drop broadcast"
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      referrerPolicy="strict-origin-when-cross-origin"
      allowFullScreen
    />
    {now > 0 && <p>{now < STARTS
      ? `The broadcast starts ${local(STARTS)}, and the ball drops at ${local(DROP)} your time.`
      : now < ENDS
        ? `The broadcast is on. The ball drops at ${local(DROP)} your time.`
        : "The live broadcast has ended."}</p>}
    <p><a href={`https://www.youtube.com/watch?v=${VIDEO_ID}`} target="_blank" rel="noreferrer">Open on YouTube</a> if the player doesn’t load.</p>
  </section>;
}
