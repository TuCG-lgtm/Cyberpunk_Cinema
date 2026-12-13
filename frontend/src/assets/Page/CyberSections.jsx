// CyberSections.jsx  (src/assets/Page/)
// Cyberpunk sections that match the NowShowing / hero theme.
// All classes use the `cs-` prefix so they can't clash with `cp-` styles in index.css.

import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";
import { HomeCombosAPI, HomeLocationsAPI } from "../../api/client";
import { DEFAULT_HOME_LOCATIONS } from "./homeLocationDefaults";

// Combo photos live in  frontend/public/combos/  (solo-combo.jpg, couple-combo.jpg, family-combo.jpg).
// If a photo is missing, the card falls back to the colored gradient with the combo name.
const COMBOS = [
  { name: ["Solo Combo", "កុំបូម្នាក់"], desc: ["1 medium popcorn + 1 regular drink", "ពោតលីងមធ្យម ១ + ភេសជ្ជៈធម្មតា ១"], price: "$5.00", img: "/combos/solo-combo.jpg" },
  { name: ["Couple Combo", "កុំបូគូស្នេហ៍"], desc: ["1 large popcorn + 2 regular drinks", "ពោតលីងធំ ១ + ភេសជ្ជៈធម្មតា ២"], price: "$7.50", img: "/combos/couple-combo.jpg" },
  { name: ["Family Combo", "កុំបូគ្រួសារ"], desc: ["1 large popcorn + 4 drinks + nachos", "ពោតលីងធំ ១ + ភេសជ្ជៈ ៤ + ណាឆូស"], price: "$13.00", img: "/combos/family-combo.jpg" },
];

const REASONS = [
  { title: ["Book in minutes", "កក់ក្នុងរយៈពេលប៉ុន្មាននាទី"], text: ["Pick a movie, a showtime and your exact seats online.", "ជ្រើសរើសភាពយន្ត ម៉ោងចាក់ និងកៅអីរបស់អ្នកតាមអនឡាញ។"] },
  { title: ["Choose your comfort", "ជ្រើសរើសភាពសុខស្រួលរបស់អ្នក"], text: ["Standard, Premium and VIP seats. See the price before you book.", "កៅអីធម្មតា ព្រីមៀម និង VIP។ មើលតម្លៃមុនពេលកក់។"] },
  { title: ["Easy payment", "បង់ប្រាក់ងាយស្រួល"], text: ["Pay with KHQR, ABA Pay, Visa or MasterCard.", "បង់ប្រាក់តាម KHQR, ABA Pay, Visa ឬ MasterCard។"] },
  { title: ["Snacks with your ticket", "អាហារសម្រន់ជាមួយសំបុត្រ"], text: ["Add popcorn, drinks and combos to the same booking.", "បន្ថែមពោតលីង ភេសជ្ជៈ និងកុំបូក្នុងការកក់តែមួយ។"] },
];

// ---- background animation pieces (fixed values, so they look the same on every load) ----
const STREAKS = Array.from({ length: 5 }, (_, i) => ({
  left: `${12 + i * 20}%`,
  height: 110 + ((i * 17) % 70),
  delay: `${i * 1.9}s`,
  dur: `${9 + (i % 3) * 2}s`,
  c: i % 2 ? "cs-c" : "cs-r",
}));

const SPARKS = Array.from({ length: 7 }, (_, i) => ({
  left: `${8 + i * 14}%`,
  size: 4 + (i % 2) * 2,
  delay: `${i * 1.4}s`,
  dur: `${11 + (i % 3) * 2}s`,
  c: i % 3 === 0 ? "cs-r" : i % 3 === 1 ? "cs-c" : "cs-p",
}));

function Heading({ tag, title, sub, link }) {
  return (
    <div className="cs-head">
      <div>
        <p className="cs-eyebrow"><i className="cs-dot" />{"// "}{tag}</p>
        <h2 className="cs-title" data-text={title}>{title}</h2>
        <span className="cs-rule" />
        {sub && <p className="cs-sub">{sub}</p>}
      </div>
      {link && <a className="cs-link" href={link.href}>{link.label}</a>}
    </div>
  );
}

// The photo on a location card; a plain neon panel if there is none or it will not load.
function LocationPhoto({ src, alt }) {
  const [failed, setFailed] = useState("");
  return (
    <div className="cs-loc-img">
      {src && failed !== src ? (
        <img src={src} alt={alt} loading="lazy" onError={() => setFailed(src)} />
      ) : (
        <span aria-hidden="true">//</span>
      )}
    </div>
  );
}

// Shows the combo photo, or the name on a gradient if the photo is missing.
function ComboImage({ src, alt }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <span className="cs-combo-fallback">{alt}</span>;
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} />;
}

export default function CyberSections() {
  const { t } = useLanguage();
  const pick = (pair) => t(pair[0], pair[1]);

  // Location cards: saved from Manager > Home Locations (built-in ones until then)
  const [locations, setLocations] = useState(null);
  useEffect(() => {
    HomeLocationsAPI.get()
      .then((r) => setLocations(r.cards || DEFAULT_HOME_LOCATIONS))
      .catch(() => setLocations(DEFAULT_HOME_LOCATIONS));
  }, []);
  const places = locations || DEFAULT_HOME_LOCATIONS;
  const anyPhoto = places.some((l) => l.photo);

  // Snacks & Combos section: settings saved from Manager > Home Combos
  const [hc, setHc] = useState(null);
  useEffect(() => {
    HomeCombosAPI.get().then(setHc).catch(() => {});
  }, []);
  const S = (hc && hc.settings) || {};
  const comboCards =
    hc && hc.items && hc.items.length
      ? hc.items.map((i) => ({
          id: i.id,
          name: [i.name, i.nameKm || i.name],
          desc: [i.description || "", i.description || ""],
          price: `$${Number(i.price || 0).toFixed(2)}`,
          img: i.image || "",
        }))
      : COMBOS;

  const rootRef = useRef(null);
  const bgRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    const bg = bgRef.current;
    if (!root || !bg) return;

    // The moving pieces travel the full height of this section.
    const setHeight = () => bg.style.setProperty("--cs-h", `${root.offsetHeight}px`);
    setHeight();
    const resize = new ResizeObserver(setHeight);
    resize.observe(root);

    // Pause every background animation while the section is off screen.
    const visible = new IntersectionObserver(
      ([entry]) => bg.classList.toggle("cs-paused", !entry.isIntersecting),
      { rootMargin: "100px" }
    );
    visible.observe(root);

    return () => {
      resize.disconnect();
      visible.disconnect();
    };
  }, []);

  return (
    <div className="cs" ref={rootRef}>
      <style>{css}</style>

      {/* ===== Animated background (sits behind everything) ===== */}
      <div className="cs-bg" ref={bgRef} aria-hidden="true">
        <i className="cs-orb cs-o1" />
        <i className="cs-orb cs-o2" />
        <i className="cs-orb cs-o4" />
        <i className="cs-bandscan" />
        <i className="cs-beam cs-b1" />
        <i className="cs-beam cs-b2" />
        <i className="cs-beam cs-b3" />
        <i className="cs-gbar cs-g1" />
        <i className="cs-gbar cs-g2" />
        {STREAKS.map((s, i) => (
          <i
            key={`st${i}`}
            className={`cs-streak ${s.c}${i >= 3 ? " cs-more" : ""}`}
            style={{ left: s.left, height: s.height, animationDelay: s.delay, animationDuration: s.dur }}
          />
        ))}
        {SPARKS.map((s, i) => (
          <i
            key={`sp${i}`}
            className={`cs-spark ${s.c}${i >= 4 ? " cs-more" : ""}`}
            style={{ left: s.left, width: s.size, height: s.size, animationDelay: s.delay, animationDuration: s.dur }}
          />
        ))}
      </div>

      {/* Locations */}
      <section className="cs-section">
        <Heading
          tag={t("LOCATIONS", "ទីតាំង")}
          title={t("Our Cinema Locations", "ទីតាំងរោងកុនរបស់យើង")}
          sub={t("Find a CyberpunkCinema near you.", "ស្វែងរក CyberpunkCinema ដែលនៅជិតអ្នក។")}
          link={{ href: "#locations", label: t("All locations", "ទីតាំងទាំងអស់") }}
        />
        <div className="cs-grid cs-grid-3">
          {places.map((l, i) => (
            <article className="cs-frame cs-card" key={i}>
              <div className="cs-frame-in">
                {anyPhoto && <LocationPhoto src={l.photo} alt={t(l.nameEn, l.nameKm || l.nameEn)} />}
                <div className="cs-card-in">
                  <h3>{t(l.nameEn, l.nameKm || l.nameEn)}</h3>
                  <p className="cs-meta">{l.address}</p>
                  <p className="cs-meta cs-hours">{l.hours}</p>
                  {l.map && (
                    <a className="cs-link" href={l.map} target="_blank" rel="noreferrer">
                      {t("Open in Google Maps", "បើកក្នុង Google Maps")}
                    </a>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Snacks banner */}
      <section className="cs-section">
        <div className="cs-frame cs-banner">
          <div className="cs-frame-in cs-banner-in">
            <div className="cs-banner-copy">
              <p className="cs-eyebrow"><i className="cs-dot" />{"// "}{t("SNACKS & COMBOS", "អាហារសម្រន់ និងកុំបូ")}</p>
              <h2 className="cs-banner-title">
                {t(S.titleEn || "Make Movie Night", S.titleKm || "ធ្វើឱ្យយប់មើលកុន")}{" "}
                <span>{t(S.highlightEn || "Better", S.highlightKm || "កាន់តែល្អ")}</span>
              </h2>
              <p className="cs-meta">
                {t(
                  S.textEn || "Popcorn, drinks and combos. Add them to your booking and pay together with your ticket.",
                  S.textKm || "ពោតលីង ភេសជ្ជៈ និងកុំបូ។ បន្ថែមទៅក្នុងការកក់របស់អ្នក ហើយបង់ប្រាក់រួមជាមួយសំបុត្រ។"
                )}
              </p>
              <span className="cs-btn-wrap">
                <Link className="cs-btn" to={S.buttonLink || "/products"}>
                  <span>{t(S.buttonEn || "Explore snacks", S.buttonKm || "មើលអាហារសម្រន់")}</span>
                  <span className="cs-btn-arrow" aria-hidden="true">//</span>
                </Link>
              </span>
            </div>

            <div className="cs-combos">
              {comboCards.map((c) => (
                <article className="cs-frame cs-combo" key={c.id ?? c.name[0]}>
                  <div className="cs-frame-in">
                    <div className="cs-combo-img">
                      <ComboImage src={c.img} alt={pick(c.name)} />
                      <b className="cs-badge">{t("COMBO", "កុំបូ")}</b>
                      <b className="cs-chip">{c.price}</b>
                    </div>
                    <div className="cs-combo-body">
                      <h3>{pick(c.name)}</h3>
                      <p className="cs-meta">{pick(c.desc)}</p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Why choose */}
      <section className="cs-section">
        <Heading tag={t("WHY US", "ហេតុអ្វីយើង")} title={t("Why Choose CyberpunkCinema", "ហេតុអ្វីជ្រើសរើស CyberpunkCinema")} />
        <div className="cs-grid cs-grid-4">
          {REASONS.map((r) => (
            <article className="cs-frame cs-card" key={r.title[0]}>
              <div className="cs-frame-in cs-card-in">
                <h3>{pick(r.title)}</h3>
                <p className="cs-meta">{pick(r.text)}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

const css = `
.cs {
  --panel-a: #0a0712;
  --panel-b: #12091f;
  --cyan: #00f0ff;
  --red: #ff003c;
  --yellow: #fde047;
  --muted: #a7a3c9;
  position: relative; isolation: isolate;
  color: #fff; font-family: inherit;
  padding: 48px 16px 88px;
  background:
    radial-gradient(760px 440px at 8% 6%, rgba(0,240,255,.11), transparent 62%),
    radial-gradient(860px 520px at 94% 38%, rgba(255,0,60,.17), transparent 62%),
    radial-gradient(760px 460px at 6% 82%, rgba(255,0,60,.10), transparent 62%);
}
.cs::before {
  content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
  background-image:
    linear-gradient(rgba(255,0,60,.07) 1px, transparent 1px),
    linear-gradient(90deg, rgba(0,240,255,.06) 1px, transparent 1px);
  background-size: 50px 50px;
  -webkit-mask-image: linear-gradient(to bottom, transparent, #000 10%, #000 90%, transparent);
          mask-image: linear-gradient(to bottom, transparent, #000 10%, #000 90%, transparent);
}
.cs::after {
  content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
  background: repeating-linear-gradient(0deg, rgba(0,240,255,.035) 0 1px, transparent 1px 4px);
}
.cs *, .cs *::before, .cs *::after { box-sizing: border-box; }
.cs h2, .cs h3, .cs p { margin: 0; }
.cs-section { max-width: 1340px; margin: 0 auto 96px; }
@media (min-width: 640px) { .cs { padding-left: 24px; padding-right: 24px; } }

/* ── animated background layers ──
   Everything here moves with transform/opacity only, so the graphics card does the work
   and the page stays smooth. No glow shadows on moving pieces. */
.cs-bg {
  position: absolute; inset: 0; z-index: -1; overflow: hidden; pointer-events: none;
  contain: layout paint; --cs-h: 2400px;
}
.cs-bg i { position: absolute; display: block; will-change: transform; }
.cs-bg.cs-paused i { animation-play-state: paused; }

/* floating neon glows */
.cs-orb { border-radius: 50%; animation: cs-float 20s ease-in-out infinite alternate; }
.cs-o1 { top: 3%;    left: -8%;   width: 440px; height: 440px; background: radial-gradient(circle, rgba(0,240,255,.18), transparent 65%); }
.cs-o2 { top: 30%;   right: -10%; width: 520px; height: 520px; background: radial-gradient(circle, rgba(255,0,60,.20), transparent 65%); animation-duration: 24s; animation-delay: -6s; }
.cs-o4 { bottom: 2%; right: 4%;   width: 460px; height: 460px; background: radial-gradient(circle, rgba(162,28,245,.17), transparent 65%); animation-duration: 28s; animation-delay: -3s; }
@keyframes cs-float {
  from { transform: translate3d(0, 0, 0); }
  to   { transform: translate3d(50px, -40px, 0); }
}

/* a wide scanner band that sweeps down the whole section */
.cs-bandscan {
  top: -160px; left: 0; width: 100%; height: 160px;
  background: linear-gradient(to bottom, transparent, rgba(0,240,255,.06) 70%, rgba(0,240,255,.20) 99%, transparent);
  animation: cs-band 18s linear infinite;
}
@keyframes cs-band {
  from { transform: translate3d(0, 0, 0); }
  to   { transform: translate3d(0, calc(var(--cs-h) + 160px), 0); }
}

/* light beams that shoot across */
.cs-beam { left: 0; width: 32%; height: 3px; animation: cs-beam 8s linear infinite; }
.cs-b1 { top: 14%; background: linear-gradient(90deg, transparent, var(--cyan), transparent); animation-duration: 7s; }
.cs-b2 { top: 46%; background: linear-gradient(90deg, transparent, var(--red), transparent);  animation-duration: 9s; animation-delay: 2.5s; }
.cs-b3 { top: 78%; background: linear-gradient(90deg, transparent, var(--cyan), transparent); animation-duration: 8s; animation-delay: 4s; }
@keyframes cs-beam {
  from { transform: translate3d(-110%, 0, 0); }
  to   { transform: translate3d(330%, 0, 0); }
}

/* quick, faint glitch flashes */
.cs-gbar { left: 0; width: 100%; height: 5px; opacity: 0; animation: cs-gflick 6s steps(1) infinite; }
.cs-g1 { top: 24%; background: var(--red); }
.cs-g2 { top: 62%; background: var(--cyan); animation-delay: 3s; }
@keyframes cs-gflick {
  0%, 90%  { opacity: 0;   transform: translate3d(0, 0, 0); }
  91%      { opacity: .16; transform: translate3d(-24px, 0, 0); }
  93%      { opacity: 0; }
  95%      { opacity: .12; transform: translate3d(30px, 0, 0); }
  97%,100% { opacity: 0; }
}

/* falling data streaks */
.cs-streak { top: 0; width: 2px; opacity: 0; animation: cs-fall 10s linear infinite; }
.cs-streak.cs-c { background: linear-gradient(to bottom, transparent, var(--cyan)); }
.cs-streak.cs-r { background: linear-gradient(to bottom, transparent, var(--red)); }
@keyframes cs-fall {
  0%   { transform: translate3d(0, -200px, 0); opacity: 0; }
  10%  { opacity: .9; }
  90%  { opacity: .9; }
  100% { transform: translate3d(0, var(--cs-h), 0); opacity: 0; }
}

/* rising sparks */
.cs-spark { top: 0; opacity: 0; animation: cs-rise 12s linear infinite; }
.cs-spark.cs-c { background: var(--cyan); }
.cs-spark.cs-r { background: var(--red); }
.cs-spark.cs-p { background: #a21cf5; }
@keyframes cs-rise {
  0%   { transform: translate3d(0, var(--cs-h), 0); opacity: 0; }
  15%  { opacity: .85; }
  85%  { opacity: .6; }
  100% { transform: translate3d(30px, -20px, 0); opacity: 0; }
}

/* ── headings ── */
.cs-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; margin-bottom: 28px; }
.cs-eyebrow {
  display: flex; align-items: center; gap: 8px; margin-bottom: 8px !important;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px; letter-spacing: .25em; color: #67e8f9;
}
.cs-dot { width: 8px; height: 8px; background: var(--red); display: inline-block; animation: cs-blink 1.2s steps(2) infinite; }
@keyframes cs-blink { 50% { opacity: .25; } }
.cs-title {
  position: relative; display: inline-block;
  font-size: clamp(1.7rem, 3.4vw, 2.6rem); font-weight: 800; line-height: 1.15;
}
.cs-rule {
  display: block; width: 84px; height: 3px; margin-top: 10px;
  background: linear-gradient(90deg, var(--cyan), var(--red));
  box-shadow: 0 0 12px rgba(0,240,255,.6);
}
.cs-sub { margin-top: 12px !important; color: var(--muted); font-size: .95rem; }

/* glitch on hover only */
.cs-title::before, .cs-title::after {
  content: attr(data-text); position: absolute; left: 0; top: 0; width: 100%;
  opacity: 0; pointer-events: none;
}
.cs-title::before { color: var(--red); }
.cs-title::after  { color: var(--cyan); }
.cs-title:hover::before { opacity: .85; animation: cs-glitch-a .35s steps(2) 2; }
.cs-title:hover::after  { opacity: .85; animation: cs-glitch-b .35s steps(2) 2; }
@keyframes cs-glitch-a { 0%{transform:translate(0)} 50%{transform:translate(-3px,1px); clip-path: inset(10% 0 55% 0)} 100%{transform:translate(2px,-1px); clip-path: inset(60% 0 5% 0)} }
@keyframes cs-glitch-b { 0%{transform:translate(0)} 50%{transform:translate(3px,-1px); clip-path: inset(55% 0 10% 0)} 100%{transform:translate(-2px,1px); clip-path: inset(5% 0 60% 0)} }

/* text links */
.cs-link {
  color: var(--cyan); font-size: .85rem; font-weight: 700; text-decoration: none; letter-spacing: .04em;
  background: linear-gradient(90deg, var(--cyan), var(--red)) 0 100% / 0% 2px no-repeat;
  padding-bottom: 3px; transition: background-size .25s, color .2s;
}
.cs-link:hover, .cs-link:focus-visible { background-size: 100% 2px; color: #fff; outline: none; }

/* ── gradient-frame clipped panels (same look as the poster cards) ── */
.cs-frame {
  --cut: 14px; position: relative; padding: 1px;
  background: linear-gradient(135deg, rgba(0,240,255,.75), rgba(255,0,60,.75));
  clip-path: polygon(0 0, calc(100% - var(--cut)) 0, 100% var(--cut), 100% 100%, var(--cut) 100%, 0 calc(100% - var(--cut)));
  transition: transform .25s ease, background .25s ease;
}
.cs-frame-in {
  height: 100%;
  background: linear-gradient(160deg, var(--panel-a), var(--panel-b));
  clip-path: polygon(0 0, calc(100% - var(--cut)) 0, 100% var(--cut), 100% 100%, var(--cut) 100%, 0 calc(100% - var(--cut)));
}
.cs-card:hover, .cs-combo:hover { transform: translateY(-6px); background: linear-gradient(135deg, #00f0ff, #ff003c); }
.cs-card:hover .cs-frame-in, .cs-combo:hover .cs-frame-in { box-shadow: inset 0 0 28px rgba(0,240,255,.12); }

.cs-grid { display: grid; gap: 20px; }
.cs-grid-3 { grid-template-columns: repeat(3, 1fr); }
.cs-grid-4 { grid-template-columns: repeat(4, 1fr); }
.cs-head .cs-link { white-space: nowrap; }
.cs-card-in { padding: 22px; }
.cs-loc-img { height: 190px; display: grid; place-items: center; overflow: hidden; background: linear-gradient(120deg, #1d1040, #0b3a4a); color: #67e8f9; font-weight: 800; letter-spacing: .2em; }
.cs-loc-img img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .5s ease; }
.cs-card:hover .cs-loc-img img { transform: scale(1.06); }
.cs-card h3 { font-size: 1.05rem; font-weight: 700; margin-bottom: 8px; }
.cs-meta { color: var(--muted); font-size: .88rem; line-height: 1.65; max-width: 60ch; }
.cs-hours { color: var(--yellow); margin: 4px 0 16px !important; }

/* ── snacks banner ── */
.cs-banner { --cut: 28px; }
.cs-banner-in {
  display: grid; grid-template-columns: minmax(250px, 1fr) 2fr; gap: 32px; align-items: center;
  padding: 36px;
  background: linear-gradient(135deg, rgba(255,0,60,.16), rgba(0,240,255,.07) 55%, transparent), var(--panel-a);
}
.cs-banner-title { font-size: clamp(1.8rem, 3.6vw, 2.7rem); font-weight: 800; line-height: 1.15; margin-bottom: 12px; }
.cs-banner-title span {
  background: linear-gradient(90deg, var(--cyan), var(--red)); -webkit-background-clip: text; background-clip: text;
  color: transparent; -webkit-text-fill-color: transparent;
}

/* combo cards */
.cs-combos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
.cs-combo { --cut: 12px; }
.cs-combo-img {
  position: relative; height: 150px; display: grid; place-items: center; overflow: hidden;
  background: linear-gradient(120deg, #1d1040, #0b3a4a); color: #67e8f9; font-weight: 700; font-size: .9rem;
}
.cs-combo-img img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .5s ease; }
.cs-combo:hover .cs-combo-img img { transform: scale(1.08); }
/* dark + cyan fade over the photo so the badge, price and edges stay readable */
.cs-combo-img::after {
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(to top, rgba(10,7,18,.9), rgba(10,7,18,.1) 55%, rgba(0,240,255,.14));
}
.cs-combo-fallback { position: relative; z-index: 1; }
.cs-badge {
  z-index: 2;
  position: absolute; left: 8px; top: 8px; padding: 3px 9px; background: #a21cf5; color: #fff;
  font-family: ui-monospace, Menlo, monospace; font-size: 10px; letter-spacing: .15em;
  clip-path: polygon(0 0, 100% 0, calc(100% - 6px) 100%, 0 100%);
}
.cs-chip {
  z-index: 2;
  position: absolute; right: 8px; top: 8px; padding: 3px 9px; background: rgba(0,0,0,.75); color: var(--yellow);
  font-size: 12px; border: 1px solid rgba(253,224,71,.35);
}
.cs-combo-body { padding: 14px 16px 18px; }
.cs-combo-body h3 { font-size: .98rem; font-weight: 700; margin-bottom: 4px; }

/* ── lively button ── */
.cs-btn-wrap { display: inline-block; margin-top: 24px; filter: drop-shadow(0 0 8px rgba(255,0,60,.55)); transition: transform .18s, filter .2s; }
.cs-btn-wrap:hover { filter: drop-shadow(0 0 14px rgba(0,240,255,.8)) drop-shadow(0 0 4px rgba(255,0,60,.7)); }
.cs-btn {
  position: relative; overflow: hidden; display: inline-flex; align-items: center; gap: 12px;
  padding: 13px 28px; background: var(--red); color: #fff;
  font-weight: 800; font-size: .92rem; letter-spacing: .06em; text-decoration: none;
  clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 12px 100%, 0 calc(100% - 12px));
  transition: transform .18s ease, background .2s, color .2s, letter-spacing .2s;
}
.cs-btn::before {
  content: ""; position: absolute; top: 0; left: -60%; width: 40%; height: 100%;
  background: linear-gradient(100deg, transparent, rgba(255,255,255,.6), transparent);
  transform: skewX(-20deg);
}
.cs-btn:hover::before { animation: cs-shine .7s ease; }
@keyframes cs-shine { from { left: -60%; } to { left: 160%; } }
.cs-btn:hover, .cs-btn:focus-visible { background: var(--cyan); color: #06040c; transform: translateY(-3px); letter-spacing: .1em; outline: none; }
.cs-btn-arrow { display: inline-block; transition: transform .2s; }
.cs-btn:hover .cs-btn-arrow { transform: translateX(6px); }

.cs-btn::after {
  content: ""; position: absolute; inset: 0; opacity: 0; transform: scale(.2);
  background: radial-gradient(circle, rgba(255,255,255,.95), transparent 60%);
}
.cs-btn:active { transform: translateY(1px) scale(.94); background: #fff; color: #06040c; transition-duration: .05s; }
.cs-btn:active::after { animation: cs-burst .45s ease-out; }
@keyframes cs-burst { 0% { opacity: .9; transform: scale(.2); } 100% { opacity: 0; transform: scale(2.6); } }

/* ── responsive ── */
@media (max-width: 1000px) {
  .cs-grid-4 { grid-template-columns: repeat(2, 1fr); }
  .cs-banner-in { grid-template-columns: 1fr; }
}
@media (max-width: 680px) {
  .cs-grid-3, .cs-grid-4, .cs-combos { grid-template-columns: 1fr; }
  .cs-banner-in { padding: 24px; }
  .cs-more { display: none; }
}

/* ── reduced motion: no moving background, glows stay as a still picture ── */
@media (prefers-reduced-motion: reduce) {
  .cs-orb, .cs-title::before, .cs-title::after, .cs-dot, .cs-btn::before, .cs-btn::after { animation: none !important; }
  .cs-bandscan, .cs-beam, .cs-gbar, .cs-streak, .cs-spark { display: none; }
  .cs * { transition: none !important; }
}
`;