// src/assets/Page/Locations.jsx
// Public "Locations" page: branch list + live Google map for the selected branch.
import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  MapPin, Phone, Clock, Navigation, ExternalLink, Search, Loader2, Copy, Check, Armchair, Building2,
} from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { LocationsAPI } from "../../api/client";
import CyberBackground from "./CyberBackground";
import { embedUrl, openUrl, directionsUrl } from "./mapLinks";

export default function Locations() {
  const { t, isKhmer: km } = useLanguage();
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [city, setCity] = useState("ALL");
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState(null);
  const [copied, setCopied] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    LocationsAPI.list().then(setList).catch((e) => setError(e.message));
  }, []);

  const L = (pair) => (km && pair?.[1] ? pair[1] : pair?.[0] || "");

  const cities = useMemo(() => [...new Set((list || []).map((l) => l.city).filter(Boolean))], [list]);
  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (list || []).filter((l) => {
      if (city !== "ALL" && l.city !== city) return false;
      if (!needle) return true;
      return [...l.name, ...l.address, l.city].some((v) => (v || "").toLowerCase().includes(needle));
    });
  }, [list, city, query]);

  const active = rows.find((l) => l.id === activeId) || rows[0] || null;
  useEffect(() => { setMapReady(false); }, [active?.id]);

  const copyAddress = async () => {
    if (!active) return;
    try {
      await navigator.clipboard.writeText(`${L(active.name)}, ${L(active.address)}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch { /* clipboard may be blocked */ }
  };

  return (
    <section className="relative isolate min-h-screen bg-black pb-20 pt-40 text-white md:pt-56">
      <style>{css}</style>
      <CyberBackground />

      <div className="relative mx-auto max-w-[1340px] px-4 sm:px-6">
        {/* heading */}
        <div className="on-white mb-10">
          <p className="mb-3 flex items-center gap-2 font-mono text-[11px] tracking-[0.3em] text-cyan-300">
            <span className="cp-blink h-2 w-2 bg-red-500" />
            {"// "}{t("LOCATIONS", "ទីតាំង")}
          </p>
          <h1 className="cp-glitch-hover inline-block text-3xl font-extrabold sm:text-5xl">
            {t("Find Your Cinema", "ស្វែងរករោងកុនរបស់អ្នក")}
          </h1>
          <div className="mt-3 h-[3px] w-24 bg-gradient-to-r from-cyan-400 to-red-600 shadow-[0_0_10px_rgba(255,0,60,0.8)]" />
          <p className="mt-4 max-w-2xl text-gray-400">
            {t(
              "Pick a branch to see it on the map, get directions, or call ahead before you come.",
              "ជ្រើសរើសសាខា ដើម្បីមើលលើផែនទី ទទួលបានទិសដៅ ឬទូរស័ព្ទមុនមក។"
            )}
          </p>
        </div>

        {/* filters */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {["ALL", ...cities].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => { setCity(c); setActiveId(null); }}
                className={`cp-clip-xs border px-4 py-2 text-xs font-bold tracking-wide transition ${
                  city === c ? "border-cyan-300 bg-cyan-400/15 text-white shadow-[0_0_14px_rgba(0,240,255,.35)]" : "border-gray-700 bg-white/5 text-gray-400 hover:text-white"
                }`}
              >
                {c === "ALL" ? t("All cities", "ទាំងអស់") : c}
              </button>
            ))}
          </div>
          <label className="relative block w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-cyan-300" size={15} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("Search branch or address…", "ស្វែងរកសាខា ឬអាសយដ្ឋាន…")}
              className="cp-clip-xs block w-full bg-gray-950 py-2.5 pl-9 pr-3 text-sm text-white placeholder-gray-500 outline-none ring-1 ring-cyan-400/25 focus:ring-cyan-300"
            />
          </label>
        </div>

        {!list && !error && <div className="flex justify-center py-24"><Loader2 className="animate-spin text-cyan-300" /></div>}
        {error && <p className="py-16 text-center text-red-400">{error}</p>}
        {list && rows.length === 0 && (
          <p className="py-20 text-center text-gray-500">{t("No locations found.", "រកមិនឃើញទីតាំងទេ។")}</p>
        )}

        {list && rows.length > 0 && active && (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
            {/* ---------- branch list ---------- */}
            <div className="space-y-4">
              {rows.map((l, i) => {
                const on = l.id === active.id;
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setActiveId(l.id)}
                    className={`lc-card ${on ? "lc-on" : ""}`}
                    style={{ "--i": i }}
                    aria-pressed={on}
                  >
                    <div className="cp-clip-sm lc-frame p-[1.5px]">
                      <div className="cp-clip-sm lc-body">
                        <div className="lc-thumb">
                          {l.imageUrl ? <img src={l.imageUrl} alt="" loading="lazy" /> : <Building2 size={28} />}
                          <span className="lc-idx">{String(i + 1).padStart(2, "0")}</span>
                        </div>
                        <div className="min-w-0 flex-1 text-left">
                          <p className="font-mono text-[10px] tracking-[0.25em] text-cyan-300/80">{(l.city || "").toUpperCase()}</p>
                          <h3 className="mt-1 text-base font-extrabold leading-snug sm:text-lg">{L(l.name)}</h3>
                          <p className="mt-1 flex items-start gap-1.5 text-sm text-gray-400">
                            <MapPin size={14} className="mt-0.5 flex-none text-red-500" />
                            <span>{L(l.address)}</span>
                          </p>
                          {l.features.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {l.features.slice(0, 4).map((f) => <span key={f} className="lc-chip">{f}</span>)}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* ---------- map + details ---------- */}
            <div className="lg:sticky lg:top-44">
              <div className="cp-glow">
                <div className="cp-clip cp-frame p-[1.5px]">
                  <div className="cp-clip relative overflow-hidden bg-gray-950/95">
                    <div className="lc-map">
                      {!mapReady && <div className="lc-map-load"><Loader2 className="animate-spin" size={22} /><span>{t("LOADING MAP", "កំពុងផ្ទុកផែនទី")}</span></div>}
                      <iframe
                        key={active.id}
                        title={L(active.name)}
                        src={embedUrl(active)}
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                        onLoad={() => setMapReady(true)}
                      />
                      <i className="lc-corner lc-tl" /><i className="lc-corner lc-tr" /><i className="lc-corner lc-bl" /><i className="lc-corner lc-br" />
                      <div className="cp-scan pointer-events-none absolute inset-0 opacity-30" />
                    </div>

                    <div className="relative p-5 sm:p-7" key={active.id + "d"}>
                      <div className="lc-fade">
                        <p className="font-mono text-[11px] tracking-[0.25em] text-cyan-300">{"// "}{t("SELECTED BRANCH", "សាខាដែលបានជ្រើស")}</p>
                        <h2 className="mt-2 text-2xl font-extrabold sm:text-3xl">{L(active.name)}</h2>
                        <p className="mt-2 text-sm text-gray-400">{L(active.address)}</p>

                        <div className="mt-5 grid gap-3 sm:grid-cols-3">
                          <Fact icon={Clock} label={t("HOURS", "ម៉ោង")} value={active.hours || "—"} />
                          <Fact icon={Phone} label={t("PHONE", "ទូរស័ព្ទ")} value={active.phone || "—"} href={active.phone ? `tel:${active.phone.replace(/\s/g, "")}` : null} />
                          <Fact icon={Armchair} label={t("HALLS", "ឡាល្ង")} value={active.halls ? String(active.halls) : "—"} />
                        </div>

                        <div className="mt-6 flex flex-wrap gap-3">
                          <a href={directionsUrl(active)} target="_blank" rel="noreferrer" className="cp-btn cp-btn-red">
                            <span className="cp-btn-face bg-red-600 text-sm text-white"><Navigation size={16} className="cp-ico" />{t("Get directions", "ទិសដៅ")}</span>
                          </a>
                          <a href={openUrl(active)} target="_blank" rel="noreferrer" className="cp-btn cp-btn-cyan">
                            <span className="cp-btn-face bg-cyan-400/15 text-sm text-cyan-200"><ExternalLink size={16} className="cp-ico" />{t("Open in Google Maps", "បើកក្នុង Google Maps")}</span>
                          </a>
                          <button type="button" onClick={copyAddress} className="cp-btn cp-btn-cyan">
                            <span className="cp-btn-face bg-white/10 text-sm text-white">{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? t("Copied", "បានចម្លង") : t("Copy address", "ចម្លងអាសយដ្ឋាន")}</span>
                          </button>
                        </div>

                        <p className="mt-6 text-xs text-gray-500">
                          {t("Ready to watch? ", "ត្រៀមមើលហើយ? ")}
                          <Link to="/" className="text-cyan-300 underline-offset-4 hover:underline">{t("Browse movies", "មើលភាពយន្ត")}</Link>
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function Fact({ icon: Icon, label, value, href }) {
  const body = (
    <div className="cp-clip-xs flex items-center gap-3 border border-white/10 bg-white/5 px-3 py-3 transition hover:border-cyan-300/50">
      <Icon size={17} className="flex-none text-red-400" />
      <div className="min-w-0">
        <p className="font-mono text-[9px] tracking-[0.25em] text-cyan-300/80">{label}</p>
        <p className="truncate text-sm font-bold">{value}</p>
      </div>
    </div>
  );
  return href ? <a href={href}>{body}</a> : body;
}

const css = `
.lc-card { display:block; width:100%; padding:0; border:0; background:none; text-align:left; color:inherit; cursor:pointer;
  animation: lcin .5s ease both; animation-delay: calc(var(--i) * 70ms); transition: transform .25s ease, filter .25s ease; }
.lc-card:hover { transform: translateX(6px); filter: drop-shadow(0 0 12px rgba(0,240,255,.35)); }
.lc-card:active { transform: scale(.985); }
.lc-card:focus-visible { outline:2px solid #00f0ff; outline-offset:3px; }
.lc-frame { background: rgba(255,255,255,.16); transition: background .3s ease; }
.lc-card:hover .lc-frame, .lc-on .lc-frame { background: linear-gradient(135deg,#00f0ff,#ff003c 55%,#fcee09); }
.lc-on { filter: drop-shadow(0 0 14px rgba(255,0,60,.45)); }
.lc-body { display:flex; gap:14px; padding:12px; background:#07050d; }
.lc-on .lc-body { background: linear-gradient(160deg,#0d0618,#150a24); }
.lc-thumb { position:relative; flex:none; width:96px; height:96px; display:grid; place-items:center; overflow:hidden;
  color:#67e8f9; background:linear-gradient(135deg,rgba(0,240,255,.12),rgba(255,0,60,.18)); border:1px solid rgba(0,240,255,.25); }
.lc-thumb img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
.lc-idx { position:absolute; left:0; bottom:0; padding:2px 6px; background:#ff003c; color:#fff; font:700 10px ui-monospace,monospace; letter-spacing:.1em; }
.lc-chip { border:1px solid rgba(253,224,71,.4); color:#fde047; padding:2px 7px; font:700 10px ui-monospace,monospace; letter-spacing:.06em; }
.lc-map { position:relative; height:340px; background:#050309; border-bottom:1px solid rgba(0,240,255,.25); }
.lc-map iframe { position:absolute; inset:0; width:100%; height:100%; border:0; filter: invert(.92) hue-rotate(180deg) saturate(.8) contrast(.95); }
.lc-map-load { position:absolute; inset:0; z-index:1; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px;
  color:#67e8f9; font:700 10px ui-monospace,monospace; letter-spacing:.3em; }
.lc-corner { position:absolute; width:18px; height:18px; z-index:2; pointer-events:none; border:2px solid #00f0ff; }
.lc-tl { left:10px; top:10px; border-right:0; border-bottom:0; }
.lc-tr { right:36px; top:10px; border-left:0; border-bottom:0; border-color:#ff003c; }
.lc-bl { left:10px; bottom:10px; border-right:0; border-top:0; border-color:#ff003c; }
.lc-br { right:10px; bottom:10px; border-left:0; border-top:0; }
.lc-fade { animation: lcfade .4s ease both; }
@keyframes lcin { from { opacity:0; transform:translateX(-14px); } to { opacity:1; transform:none; } }
@keyframes lcfade { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:none; } }
@media (max-width:640px){ .lc-thumb{width:72px;height:72px} .lc-map{height:260px} }
@media (prefers-reduced-motion:reduce){ .lc-card,.lc-fade{animation:none} .lc-card:hover{transform:none} }
`;
