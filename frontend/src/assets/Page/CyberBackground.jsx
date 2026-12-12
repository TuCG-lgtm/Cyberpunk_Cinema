// src/assets/Page/CyberBackground.jsx
// The animated cyberpunk background from CyberSections, as a reusable piece.
// Put it inside a section that has the classes "relative isolate" and it fills that section.

import { useEffect, useRef } from "react";

// fixed values, so the background looks the same on every load
const STREAKS = Array.from({ length: 5 }, (_, i) => ({
  left: `${12 + i * 20}%`,
  height: 110 + ((i * 17) % 70),
  delay: `${i * 1.9}s`,
  dur: `${9 + (i % 3) * 2}s`,
  c: i % 2 ? "cb-c" : "cb-r",
}));

const SPARKS = Array.from({ length: 7 }, (_, i) => ({
  left: `${8 + i * 14}%`,
  size: 4 + (i % 2) * 2,
  delay: `${i * 1.4}s`,
  dur: `${11 + (i % 3) * 2}s`,
  c: i % 3 === 0 ? "cb-r" : i % 3 === 1 ? "cb-c" : "cb-p",
}));

export default function CyberBackground() {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // the moving pieces travel the full height of the section
    const setHeight = () => el.style.setProperty("--cb-h", `${el.offsetHeight}px`);
    setHeight();
    const resize = new ResizeObserver(setHeight);
    resize.observe(el);

    // pause every animation while the section is off screen
    const visible = new IntersectionObserver(
      ([entry]) => el.classList.toggle("cb-paused", !entry.isIntersecting),
      { rootMargin: "100px" }
    );
    visible.observe(el);

    return () => {
      resize.disconnect();
      visible.disconnect();
    };
  }, []);

  return (
    <div className="cb" ref={ref} aria-hidden="true">
      <style>{css}</style>

      <i className="cb-orb cb-o1" />
      <i className="cb-orb cb-o2" />
      <i className="cb-orb cb-o4" />
      <i className="cb-bandscan" />
      <i className="cb-beam cb-b1" />
      <i className="cb-beam cb-b2" />
      <i className="cb-beam cb-b3" />
      <i className="cb-gbar cb-g1" />
      <i className="cb-gbar cb-g2" />
      {STREAKS.map((s, i) => (
        <i
          key={`st${i}`}
          className={`cb-streak ${s.c}${i >= 3 ? " cb-more" : ""}`}
          style={{ left: s.left, height: s.height, animationDelay: s.delay, animationDuration: s.dur }}
        />
      ))}
      {SPARKS.map((s, i) => (
        <i
          key={`sp${i}`}
          className={`cb-spark ${s.c}${i >= 4 ? " cb-more" : ""}`}
          style={{ left: s.left, width: s.size, height: s.size, animationDelay: s.delay, animationDuration: s.dur }}
        />
      ))}
    </div>
  );
}

const css = `
.cb {
  --cyan: #00f0ff;
  --red: #ff003c;
  --cb-h: 1200px;
  position: absolute; inset: 0; z-index: -1; overflow: hidden; pointer-events: none;
  contain: layout paint;
  background:
    radial-gradient(760px 440px at 8% 6%, rgba(0,240,255,.11), transparent 62%),
    radial-gradient(860px 520px at 94% 38%, rgba(255,0,60,.17), transparent 62%),
    radial-gradient(760px 460px at 6% 82%, rgba(255,0,60,.10), transparent 62%);
}
/* grid */
.cb::before {
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background-image:
    linear-gradient(rgba(255,0,60,.07) 1px, transparent 1px),
    linear-gradient(90deg, rgba(0,240,255,.06) 1px, transparent 1px);
  background-size: 50px 50px;
  -webkit-mask-image: linear-gradient(to bottom, transparent, #000 10%, #000 90%, transparent);
          mask-image: linear-gradient(to bottom, transparent, #000 10%, #000 90%, transparent);
}
/* scanlines (drawn on top of the moving pieces) */
.cb::after {
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background: repeating-linear-gradient(0deg, rgba(0,240,255,.035) 0 1px, transparent 1px 4px);
}
.cb i { position: absolute; display: block; will-change: transform; }
.cb.cb-paused i { animation-play-state: paused; }

/* floating neon glows */
.cb-orb { border-radius: 50%; animation: cb-float 20s ease-in-out infinite alternate; }
.cb-o1 { top: 3%;    left: -8%;   width: 440px; height: 440px; background: radial-gradient(circle, rgba(0,240,255,.18), transparent 65%); }
.cb-o2 { top: 30%;   right: -10%; width: 520px; height: 520px; background: radial-gradient(circle, rgba(255,0,60,.20), transparent 65%); animation-duration: 24s; animation-delay: -6s; }
.cb-o4 { bottom: 2%; right: 4%;   width: 460px; height: 460px; background: radial-gradient(circle, rgba(162,28,245,.17), transparent 65%); animation-duration: 28s; animation-delay: -3s; }
@keyframes cb-float {
  from { transform: translate3d(0, 0, 0); }
  to   { transform: translate3d(50px, -40px, 0); }
}

/* a wide scanner band that sweeps down the section */
.cb-bandscan {
  top: -160px; left: 0; width: 100%; height: 160px;
  background: linear-gradient(to bottom, transparent, rgba(0,240,255,.06) 70%, rgba(0,240,255,.20) 99%, transparent);
  animation: cb-band 18s linear infinite;
}
@keyframes cb-band {
  from { transform: translate3d(0, 0, 0); }
  to   { transform: translate3d(0, calc(var(--cb-h) + 160px), 0); }
}

/* light beams that shoot across */
.cb-beam { left: 0; width: 32%; height: 3px; animation: cb-beam 8s linear infinite; }
.cb-b1 { top: 14%; background: linear-gradient(90deg, transparent, var(--cyan), transparent); animation-duration: 7s; }
.cb-b2 { top: 46%; background: linear-gradient(90deg, transparent, var(--red), transparent);  animation-duration: 9s; animation-delay: 2.5s; }
.cb-b3 { top: 78%; background: linear-gradient(90deg, transparent, var(--cyan), transparent); animation-duration: 8s; animation-delay: 4s; }
@keyframes cb-beam {
  from { transform: translate3d(-110%, 0, 0); }
  to   { transform: translate3d(330%, 0, 0); }
}

/* quick, faint glitch flashes */
.cb-gbar { left: 0; width: 100%; height: 5px; opacity: 0; animation: cb-gflick 6s steps(1) infinite; }
.cb-g1 { top: 24%; background: var(--red); }
.cb-g2 { top: 62%; background: var(--cyan); animation-delay: 3s; }
@keyframes cb-gflick {
  0%, 90%  { opacity: 0;   transform: translate3d(0, 0, 0); }
  91%      { opacity: .16; transform: translate3d(-24px, 0, 0); }
  93%      { opacity: 0; }
  95%      { opacity: .12; transform: translate3d(30px, 0, 0); }
  97%,100% { opacity: 0; }
}

/* falling data streaks */
.cb-streak { top: 0; width: 2px; opacity: 0; animation: cb-fall 10s linear infinite; }
.cb-streak.cb-c { background: linear-gradient(to bottom, transparent, var(--cyan)); }
.cb-streak.cb-r { background: linear-gradient(to bottom, transparent, var(--red)); }
@keyframes cb-fall {
  0%   { transform: translate3d(0, -200px, 0); opacity: 0; }
  10%  { opacity: .9; }
  90%  { opacity: .9; }
  100% { transform: translate3d(0, var(--cb-h), 0); opacity: 0; }
}

/* rising sparks */
.cb-spark { top: 0; opacity: 0; animation: cb-rise 12s linear infinite; }
.cb-spark.cb-c { background: var(--cyan); }
.cb-spark.cb-r { background: var(--red); }
.cb-spark.cb-p { background: #a21cf5; }
@keyframes cb-rise {
  0%   { transform: translate3d(0, var(--cb-h), 0); opacity: 0; }
  15%  { opacity: .85; }
  85%  { opacity: .6; }
  100% { transform: translate3d(30px, -20px, 0); opacity: 0; }
}

/* fewer pieces on phones */
@media (max-width: 680px) {
  .cb-more { display: none; }
}

/* reduced motion: no moving pieces, the glows stay as a still picture */
@media (prefers-reduced-motion: reduce) {
  .cb-orb { animation: none !important; }
  .cb-bandscan, .cb-beam, .cb-gbar, .cb-streak, .cb-spark { display: none; }
}
`;