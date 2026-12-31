import type { Metadata } from "next";
import Link from "next/link";
import NewYearEvent from "../../NewYearEvent";
import Broadcast from "./Broadcast";
import { Cities, Countdown, Sky } from "./Extras";

export const metadata: Metadata = {
  title: "New Year live event and ball drop",
  description: "Watch the Times Square ball drop and count down to midnight in your own time zone.",
};

export default function NewYearPage() {
  return <main className="ny">
    <style>{styles}</style>
    <Sky />
    <div className="ny-wrap">
      <nav className="ny-nav">
        <Link href="/events">Back to events</Link>
        <Link href="/">Back to the damage calculator</Link>
      </nav>
      <header>
        <h1>Ring in the New Year, Proxy</h1>
        <p>Count down with us, watch the ball drop in Times Square and see who has already reached 2027.</p>
        <Countdown />
      </header>
      <div className="ny-main">
        <Broadcast />
        <aside className="ny-box">
          <h2>Tonight in Times Square</h2>
          <dl>
            <dt>6:00 PM Eastern</dt><dd>Webcast starts and the ball is raised</dd>
            <dt>Through the night</dt><dd>Fitz and the Tantrums, Ashe and Jessica Vosk, with hosts Jonathan Bennett and Jeremy Hassell</dd>
            <dt>11:59 PM Eastern</dt><dd>The 60-second ball drop</dd>
            <dt>12:15 AM Eastern</dt><dd>Webcast ends</dd>
          </dl>
        </aside>
      </div>
      <h2>Midnight around the world</h2>
      <Cities />
      <h2>What happens at your midnight</h2>
      <p>The last 10 seconds count down on screen, then fireworks play for a minute. Tap the background to close them.</p>
    </div>
    <NewYearEvent />
  </main>;
}

const styles = `
.ny { position: relative; isolation: isolate; min-height: 100vh; box-sizing: border-box; padding: 24px 16px 200px; background: radial-gradient(ellipse at top, #2a1850, #0e0918 70%); color: #fff; line-height: 1.6; overflow: hidden; }
.ny-wrap { max-width: 1180px; margin: 0 auto; }
.ny a { color: #ffc83d; }
.ny-nav { display: flex; flex-wrap: wrap; gap: 12px; }
.ny-nav a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 18px; border: 1px solid #ffc83d; border-radius: 10px; background: #171006; font-weight: 800; text-decoration: none; box-shadow: 0 0 14px #ffc83d44; }
.ny-nav a:hover, .ny-nav a:focus-visible { background: #ffc83d; color: #171006; }
.ny header { text-align: center; margin: 20px 0 28px; }
.ny h1 { margin: 0; font-size: clamp(34px, 7vw, 76px); line-height: 1.05; color: #ffe3a3; text-wrap: balance; }
.ny h2 { margin: 32px 0 12px; font-size: 22px; }
.ny p, .ny dd { color: #e3daf5; }
.ny-clock { display: flex; justify-content: center; gap: clamp(16px, 5vw, 56px); min-height: 130px; }
.ny-clock div { display: grid; justify-items: center; }
.ny-clock strong { font-size: clamp(48px, 11vw, 112px); line-height: 1; color: #ffc83d; font-variant-numeric: tabular-nums; text-shadow: 0 0 32px #ffc83d66; }
.ny-main { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 20px; align-items: start; }
.ny-box { border: 1px solid #ffffff22; border-radius: 12px; background: #ffffff0d; padding: 4px 20px; }
.ny-box h2 { margin-top: 14px; }
.ny dt { color: #ffc83d; font-weight: 800; }
.ny dd { margin: 0 0 14px; }
.ny-screen { width: 100%; aspect-ratio: 16 / 9; border: 1px solid #ffc83d; border-radius: 12px; background: #000; box-shadow: 0 0 40px #ffc83d33; }
.ny-cities { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 10px; }
.ny-cities li { display: grid; padding: 12px 14px; border: 1px solid #ffffff22; border-radius: 10px; background: #ffffff0d; }
.ny-cities span { font-size: 13px; color: #c9bde8; font-variant-numeric: tabular-nums; }
.ny-cities li.done { border-color: #ffc83d; background: #ffc83d1f; }
.ny-fx { position: absolute; inset: 0; z-index: -1; pointer-events: none; }
.ny-fx div { position: absolute; }
.ny-fx i { position: absolute; width: 4px; height: 20px; border-radius: 4px; background: linear-gradient(currentColor, transparent); opacity: 0; animation: ny-pop 3.4s var(--delay) ease-out infinite; }
@keyframes ny-pop { 0% { opacity: 0; transform: rotate(var(--angle)) translateY(0); } 10% { opacity: .8; } 100% { opacity: 0; transform: rotate(var(--angle)) translateY(-120px); } }
@media (max-width: 860px) { .ny-main { grid-template-columns: minmax(0, 1fr); } }
@media (prefers-reduced-motion: reduce) { .ny-fx { display: none; } }
`;
