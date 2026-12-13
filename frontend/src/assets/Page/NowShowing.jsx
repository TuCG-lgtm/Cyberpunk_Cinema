import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Star, Clock, Loader2, CalendarDays } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { MoviesAPI, ShowtimesAPI } from "../../api/client";
import CyberBackground from "./CyberBackground";
import CyberSections from "./CyberSections";

/* 'YYYY-MM-DD' from the LOCAL date parts (not toISOString, which shifts to UTC). */
function localISO(d) {
  return (
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0")
  );
}

/* next n days, starting today */
function nextDays(n = 7) {
  const out = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = 0; i < n; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    out.push({
      iso: localISO(d),
      dow: d.toLocaleDateString("en-US", { weekday: "short" }),
      day: d.getDate(),
      mon: d.toLocaleDateString("en-US", { month: "short" }),
      isToday: i === 0,
    });
  }
  return out;
}

const pad = (n) => String(n).padStart(2, "0");

export default function NowShowing() {
  const { t, isKhmer } = useLanguage();
  const [days] = useState(() => nextDays(7));

  const [tab, setTab] = useState("now"); // 'now' | 'soon'
  const [date, setDate] = useState(days[0].iso);
  const [byDay, setByDay] = useState(null); // { 'YYYY-MM-DD': [movies] }
  const [soon, setSoon] = useState(null);

  // load all 7 days once, so we know which days have screenings
  useEffect(() => {
    let alive = true;
    Promise.all(
      days.map((d) =>
        ShowtimesAPI.byDate(d.iso)
          .then((r) => [d.iso, r])
          .catch(() => [d.iso, []])
      )
    ).then((entries) => {
      if (!alive) return;
      const map = Object.fromEntries(entries);
      setByDay(map);
      // if today is empty, jump to the first day that has screenings
      if (!map[days[0].iso]?.length) {
        const first = days.find((d) => map[d.iso]?.length);
        if (first) setDate(first.iso);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  // coming soon list
  useEffect(() => {
    if (tab !== "soon" || soon) return;
    MoviesAPI.list({ status: "COMING_SOON" })
      .then(setSoon)
      .catch(() => setSoon([]));
  }, [tab]);

  const movies = byDay ? byDay[date] || [] : null;
  const list = tab === "now" ? movies : soon;

  const tabClass = (active) =>
    `cp-glitch-hover relative whitespace-nowrap pb-2 text-xl font-extrabold transition sm:text-4xl ${
      active ? "text-white" : "text-gray-500 hover:text-cyan-300"
    }`;

  return (
    <section className="cs-in-now relative isolate text-white">
      {/* ONE background behind everything in this section (schedule + CyberSections) */}
      <CyberBackground />

      {/* CyberSections brings its own background; here we switch that one off */}
      <style>{`
        .cs-in-now .cs { background: none; }
        .cs-in-now .cs::before, .cs-in-now .cs::after { display: none; }
        .cs-in-now .cs-bg { display: none; }
      `}</style>

      {/* ---------- schedule ---------- */}
      <div className="relative px-4 py-10 sm:px-6 sm:py-14">
        <div className="mx-auto max-w-[1340px]">
          {/* HUD label */}
          <p className="on-white mb-3 flex items-center gap-2 font-mono text-[11px] tracking-[0.3em] text-cyan-300">
            <span className="cp-blink h-2 w-2 bg-red-500" />
            {"// "}
            {t("SCHEDULE", "កាលវិភាគ")}
          </p>

          {/* Tabs */}
          <div className="on-white mb-8 flex items-center gap-5 sm:gap-6">
            <button onClick={() => setTab("now")} className={tabClass(tab === "now")}>
              {t("Now Showing", "កំពុងបញ្ចាំង")}
              {tab === "now" && (
                <span className="absolute bottom-0 left-0 h-[3px] w-full bg-gradient-to-r from-cyan-400 to-red-600 shadow-[0_0_10px_rgba(255,0,60,0.8)]" />
              )}
            </button>
            <span className="h-8 w-px bg-white/20" />
            <button onClick={() => setTab("soon")} className={tabClass(tab === "soon")}>
              {t("Coming Soon", "នឹងមកដល់")}
              {tab === "soon" && (
                <span className="absolute bottom-0 left-0 h-[3px] w-full bg-gradient-to-r from-cyan-400 to-red-600 shadow-[0_0_10px_rgba(255,0,60,0.8)]" />
              )}
            </button>
          </div>

          {/* Date strip: only for Now Showing */}
          {tab === "now" && (
            <div className="mb-10 flex gap-3 overflow-x-auto px-1 pb-4 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-[26px]">
              {days.map((d) => {
                const active = d.iso === date;
                const hasShows = byDay ? byDay[d.iso]?.length > 0 : true;
                return (
                  <button
                    key={d.iso}
                    onClick={() => setDate(d.iso)}
                    className={`cp-date group flex-none w-[120px] sm:w-[190px] ${active ? "cp-date-on" : ""}`}
                  >
                    <div
                      className={`cp-clip-sm p-[1.5px] transition ${
                        active
                          ? "cp-frame"
                          : hasShows
                          ? "bg-white/25 group-hover:bg-cyan-400"
                          : "bg-white/10 group-hover:bg-white/30"
                      }`}
                    >
                      <div
                        className={`cp-clip-sm relative py-4 text-center ${
                          hasShows ? "bg-black" : "bg-black/70"
                        } ${active ? "text-white" : hasShows ? "text-gray-200" : "text-gray-600"}`}
                      >
                        {active && <span className="cp-blink absolute right-4 top-3 h-1.5 w-1.5 bg-red-500" />}
                        <p className="font-mono text-xs uppercase tracking-[0.2em]">
                          {d.isToday ? t("Today", "ថ្ងៃនេះ") : d.dow}
                        </p>
                        <p className={`text-3xl font-extrabold leading-tight ${active ? "cp-neon" : ""}`}>{d.day}</p>
                        <p className="font-mono text-xs uppercase tracking-[0.2em]">{d.mon}</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Poster grid */}
          {!list ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-cyan-400" />
            </div>
          ) : list.length === 0 ? (
            <div className="py-16 text-center">
              <CalendarDays className="mx-auto mb-3 h-10 w-10 text-cyan-400/60" />
              <p className="cp-blink font-mono text-sm tracking-[0.3em] text-red-500">
                {t("NO SIGNAL", "គ្មានសញ្ញា")}
              </p>
              <p className="mt-2 text-gray-400">
                {tab === "now"
                  ? t("No screenings on this day.", "គ្មានការបញ្ចាំងនៅថ្ងៃនេះទេ។")
                  : t("Nothing announced yet.", "មិនទាន់មានការប្រកាសទេ។")}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4 lg:gap-[30px]">
              {list.map((m, i) => (
                <Link key={m.id} to={`/Detail/${m.id}`} className="cp-card group block">
                  <div className="cp-clip-sm cp-card-frame p-[1.5px]">
                    <div className="cp-clip-sm relative aspect-[2/3] overflow-hidden bg-gray-950">
                      <img
                        src={m.poster}
                        alt={isKhmer && m.titleKm ? m.titleKm : m.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="cp-scan pointer-events-none absolute inset-0 opacity-60" />

                      {/* ribbon */}
                      {tab === "soon" ? (
                        <span className="cp-clip-xs absolute left-2 top-2 bg-purple-600 px-2.5 py-1 font-mono text-[10px] font-bold tracking-widest">
                          {t("SOON", "ឆាប់ៗ")}
                        </span>
                      ) : (
                        m.showCount > 0 && (
                          <span className="cp-clip-xs absolute left-2 top-2 bg-red-600 px-2.5 py-1 font-mono text-[10px] font-bold tracking-widest">
                            {m.showCount} {t("SHOWS", "ការបញ្ចាំង")}
                          </span>
                        )
                      )}

                      {m.rating != null && (
                        <span className="cp-clip-xs absolute right-2 top-2 flex items-center gap-1 bg-black/80 px-2 py-1 font-mono text-[11px] text-cyan-300">
                          <Star className="h-3 w-3 fill-yellow-300 text-yellow-300" />
                          {m.rating}
                        </span>
                      )}

                      {/* hover CTA bar slides up */}
                      <div className="absolute inset-x-0 bottom-0 translate-y-full transition-transform duration-300 group-hover:translate-y-0">
                        <span className="block bg-red-600 py-3 text-center font-mono text-xs font-bold tracking-[0.25em] shadow-[0_0_18px_rgba(255,0,60,0.8)]">
                          {tab === "now" ? t("BOOK NOW //", "កក់ឥឡូវ //") : t("DETAILS //", "ព័ត៌មាន //")}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="on-white px-1 pt-3">
                    <p className="font-mono text-[10px] tracking-[0.3em] text-cyan-300/70">#{pad(i + 1)}</p>
                    <h3 className="line-clamp-1 text-sm font-bold transition group-hover:text-cyan-300 sm:text-base">
                      {isKhmer && m.titleKm ? m.titleKm : m.title}
                    </h3>
                    <p className="mt-1 flex items-center gap-3 text-xs text-gray-400">
                      {m.runtime && (
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {m.runtime}
                        </span>
                      )}
                      {tab === "now" && m.fromPrice != null && (
                        <span className="font-mono text-yellow-300">
                          {t("from", "ចាប់ពី")} ${Number(m.fromPrice).toFixed(2)}
                        </span>
                      )}
                      {tab === "soon" && m.releaseYear && <span className="font-mono">{m.releaseYear}</span>}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ---------- locations, snacks and "why us" now live in the same section ---------- */}
      <div className="relative">
        <CyberSections />
      </div>
    </section>
  );
}