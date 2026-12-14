// src/assets/Page/ManagerTheme.jsx
// Cyberpunk frame for the Manager page (same look as Contact):
//   - animated CyberBackground, glitch heading, angled sidebar
//   - a scoped style block (.mg) that restyles every tab's cards, tables, forms and buttons
// The Manager.jsx tabs themselves are not changed.

import React, { useEffect, useRef, useState } from "react";
import { TrendingUp, BarChart3, ChevronLeft, ChevronRight } from "lucide-react";
import CyberBackground from "./CyberBackground";

const SIDEBAR_GROUPS = [
  { key: "OVERVIEW", en: "OVERVIEW", km: "ទិដ្ឋភាពទូទៅ", keys: ["dashboard", "reports"] },
  { key: "CONTENT", en: "CONTENT", km: "មាតិកា", keys: ["movies", "banner", "popup", "showtimes", "locations", "homelocations"] },
  { key: "FOOD_OFFERS", en: "FOOD & OFFERS", km: "អាហារ និងការផ្តល់ជូន", keys: ["food", "combos", "offers"] },
  { key: "SALES", en: "SALES", km: "ការលក់", keys: ["bookings"] },
  { key: "SUPPORT", en: "SUPPORT", km: "ជំនួយ", keys: ["messages"] },
];

export default function ManagerFrame({ user, tabs, tab, setTab, t, children }) {
  const active = tabs.find((x) => x.key === tab);
  const ActiveIcon = active?.icon;
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem("mgSidebarCollapsed") === "true";
    } catch {
      return false;
    }
  });
  const [sidebarTop, setSidebarTop] = useState(224);
  const [navMaxHeight, setNavMaxHeight] = useState("calc(100vh - 224px)");
  const headerRef = useRef(null);
  const navRef = useRef(null);
  const collapseRef = useRef(null);

  useEffect(() => {
    const measure = () => {
      const navbar = document.querySelector("nav");
      const top = navbar?.offsetHeight ? navbar.offsetHeight + 24 : 224;
      setSidebarTop(top);
      const headerHeight = headerRef.current?.offsetHeight || 0;
      const collapseHeight = collapseRef.current?.offsetHeight || 44;
      setNavMaxHeight(`calc(100vh - ${top}px - ${headerHeight}px - ${collapseHeight}px)`);
    };
    measure();
    window.addEventListener("resize", measure);
    const observer = typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(measure)
      : null;
    if (observer) {
      if (headerRef.current) observer.observe(headerRef.current);
      if (collapseRef.current) observer.observe(collapseRef.current);
    }
    return () => {
      window.removeEventListener("resize", measure);
      if (observer) observer.disconnect();
    };
  }, [collapsed]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia("(min-width: 1024px)").matches) return;
    const button = navRef.current?.querySelector(`[data-sidebar-tab="${CSS.escape(tab)}"]`);
    button?.scrollIntoView({ block: "nearest" });
  }, [tab]);

  const toggleCollapsed = () => {
    setCollapsed((current) => {
      const next = !current;
      try {
        localStorage.setItem("mgSidebarCollapsed", String(next));
      } catch {}
      return next;
    });
  };

  const groupedTabs = SIDEBAR_GROUPS.map((group) => ({
    ...group,
    tabs: tabs.filter((x) => group.keys.includes(x.key)),
  })).filter((group) => group.tabs.length);
  const groupedKeys = new Set(SIDEBAR_GROUPS.flatMap((group) => group.keys));
  const remainingTabs = tabs.filter((x) => !groupedKeys.has(x.key));
  if (remainingTabs.length) groupedTabs.push({ key: "OTHER", tabs: remainingTabs, en: "", km: "" });

  return (
    <section className="mg relative min-h-screen bg-black pb-20 pt-40 text-white md:pt-56">
      <style>{css}</style>

      {/* The background lives in its own layer, so popups (modals) can still sit above the navbar. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 isolate overflow-hidden">
        <CyberBackground />
      </div>

      <div className={`relative mx-auto max-w-[1340px] px-4 sm:px-6 lg:grid ${collapsed ? "lg:grid-cols-[76px_1fr]" : "lg:grid-cols-[230px_1fr]"} lg:gap-10`}>
        {/* ---------- Sidebar ---------- */}
        <aside className="no-print mb-8 lg:sticky lg:mb-0 lg:h-fit" style={{ top: sidebarTop }}>
          <div ref={headerRef} className="mb-6 hidden cp-clip-sm bg-gradient-to-r from-cyan-400/30 via-red-600/40 to-yellow-300/30 p-[1.5px] lg:block">
            <div className={`cp-clip-sm bg-gray-950 ${collapsed ? "px-2 py-3" : "px-4 py-4"} overflow-hidden`}>
              {!collapsed && (
                <>
                  <p className="font-mono text-[10px] tracking-[0.3em] text-cyan-300">
                    {"// "}CyberpunkCinema
                  </p>
                  <h1 className="mt-1 text-xl font-extrabold">{t("Manager", "អ្នកគ្រប់គ្រង")}</h1>
                  <p className="mt-2 flex items-center gap-2 font-mono text-[11px] text-gray-400">
                    <span className="cp-blink h-2 w-2 bg-green-400" />
                    {user.username}
                  </p>
                </>
              )}
              {collapsed && (
                <div className="flex justify-center py-1">
                  <span className="cp-blink h-2 w-2 bg-green-400" />
                </div>
              )}
            </div>
          </div>

          <nav ref={navRef} className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-y-auto" style={{ maxHeight: navMaxHeight }}>
            {groupedTabs.map((group) => (
              <div key={group.key} className="flex gap-2 lg:block">
                {group.en && (
                  collapsed
                    ? <div className="my-2 hidden h-px bg-cyan-300/20 lg:block" aria-label={t(group.en, group.km)} />
                    : <p className="on-white mb-1.5 mt-2 hidden px-1 font-mono text-[10px] tracking-[0.3em] text-cyan-300/70 lg:block">
                        {"// "}{t(group.en, group.km)}
                      </p>
                )}
                <div className="flex gap-2 lg:flex-col">
                  {group.tabs.map((x) => {
                    const on = tab === x.key;
                    const Icon = x.icon;
                    const label = t(x.en, x.km);
                    return (
                      <button
                        key={x.key}
                        data-sidebar-tab={x.key}
                        onClick={() => setTab(x.key)}
                        aria-current={on ? "page" : undefined}
                        title={collapsed ? label : undefined}
                        className={`cp-clip-xs relative flex flex-none items-center ${collapsed ? "justify-center px-2" : "gap-2.5 px-4"} border-l-2 py-2.5 text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                          on
                            ? "border-cyan-300 bg-gradient-to-r from-red-600 to-red-800 text-white"
                            : "border-white/10 bg-white/5 text-gray-400 hover:border-cyan-400 hover:bg-cyan-400/10 hover:text-white"
                        }`}
                      >
                        <Icon className="h-4 w-4 flex-none" />
                        {!collapsed && <span>{label}</span>}
                        {Number(x.badge) > 0 && (
                          <span className={`${collapsed ? "absolute -right-1 -top-1" : "ml-auto"} flex h-5 min-w-5 items-center justify-center bg-red-600 px-1 text-[10px] font-bold text-white shadow-[0_0_10px_rgba(255,0,60,.8)]`}>
                            {Number(x.badge)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <button
            ref={collapseRef}
            type="button"
            onClick={toggleCollapsed}
            title={collapsed ? t("Expand menu", "ពង្រីកម៉ឺនុយ") : t("Collapse menu", "បង្រួមម៉ឺនុយ")}
            aria-label={collapsed ? t("Expand menu", "ពង្រីកម៉ឺនុយ") : t("Collapse menu", "បង្រួមម៉ឺនុយ")}
            className={`mt-3 hidden w-full items-center justify-center gap-2 border border-cyan-300/25 bg-white/5 px-2 py-2.5 text-xs font-bold text-cyan-200 transition hover:border-cyan-300 hover:bg-cyan-400/10 lg:flex ${collapsed ? "" : ""}`}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            {!collapsed && <span>{t("Collapse menu", "បង្រួមម៉ឺនុយ")}</span>}
          </button>
        </aside>

        {/* ---------- Content ---------- */}
        <main className="min-w-0">
          <div className="on-white no-print mb-8">
            <p className="mb-3 flex items-center gap-2 font-mono text-[11px] tracking-[0.3em] text-cyan-300">
              <span className="cp-blink h-2 w-2 bg-red-500" />
              {"// "}
              {active && t(active.en.toUpperCase(), active.km)}
            </p>
            <h2 className="cp-glitch-hover inline-flex items-center gap-3 text-3xl font-extrabold sm:text-4xl">
              {ActiveIcon && <ActiveIcon className="h-7 w-7 text-red-500" />}
              {active && t(active.en, active.km)}
            </h2>
            <div className="mt-3 h-[3px] w-24 bg-gradient-to-r from-cyan-400 to-red-600 shadow-[0_0_10px_rgba(255,0,60,0.8)]" />
          </div>

          {children}
        </main>
      </div>
    </section>
  );
}

export const Spin = () => (
  <div className="flex justify-center py-10">
    <span aria-hidden="true" className="block h-5 w-5 animate-spin rounded-full border-2 border-cyan-300 border-t-transparent motion-reduce:animate-none" />
  </div>
);

export const Field = ({ label, value, onChange, type = "text", placeholder }) => (
  <div>
    <label className="text-xs text-gray-400">{label}</label>
    <input
      type={type}
      placeholder={placeholder}
      value={value}
      onChange={onChange}
      className="w-full bg-gray-800 rounded-lg p-2 text-sm mt-1 focus:outline-none focus:ring-1 focus:ring-red-500"
    />
  </div>
);

/* ---------- Dashboard stat cards (revenue, bookings, ...) ---------- */

// Counts up from 0 to the number when the card appears (skipped if the visitor prefers reduced motion).
function useCountUp(target, ms = 900) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!Number.isFinite(target)) return;
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setV(target);
      return;
    }
    let raf;
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / ms);
      setV(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

export const Stat = ({ icon: Icon, color, label, val, sub, tint = "", ring = "" }) => {
  const raw = String(val);
  const prefix = raw.startsWith("$") ? "$" : "";
  const num = Number(raw.replace(/[^0-9.-]/g, ""));
  const decimals = raw.includes(".") ? raw.split(".")[1].length : 0;
  const animated = useCountUp(num);
  const shown = Number.isFinite(num) ? `${prefix}${animated.toFixed(decimals)}` : raw;

  return (
    <div className="cp-card group">
      <div className="cp-clip-sm cp-card-frame p-[1.5px]">
        <div className="cp-clip-sm relative overflow-hidden bg-gray-950 p-5">
          <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${tint}`} />
          <span className="cp-blink absolute right-3 top-3 h-1.5 w-1.5 bg-red-500" />

          <div className="relative">
            <span
              className={`mb-4 flex h-10 w-10 items-center justify-center border border-white/10 bg-black/40 ring-1 ${ring} ${color}`}
            >
              <Icon size={20} />
            </span>
            <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-cyan-300/80">{label}</p>
            <p className="mt-1 text-3xl font-extrabold leading-none tabular-nums [text-shadow:0_0_18px_rgba(0,240,255,0.45)]">
              {shown}
            </p>
            {sub && <p className="mt-2 font-mono text-[10px] text-gray-500">{sub}</p>}
          </div>

          {/* neon bar that sweeps across on hover */}
          <span className="absolute bottom-0 left-0 h-[2px] w-1/4 bg-gradient-to-r from-cyan-400 to-red-600 transition-all duration-500 group-hover:w-full" />
        </div>
      </div>
    </div>
  );
};

/* ---------- Dashboard: "Revenue by movie" and "Revenue by day" ---------- */

// Flips to true right after the first paint, so bars can grow in. Skipped for reduced motion
// (the transitions are switched off with motion-reduce:transition-none).
function usePop() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return on;
}

function Panel({ title, tag, icon: Icon, children }) {
  return (
    <div className="cp-card h-full">
      <div className="cp-clip-sm cp-card-frame h-full p-[1.5px]">
        <div className="cp-clip-sm h-full bg-gray-950 p-5">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2.5 text-sm font-extrabold">
              <span className="flex h-8 w-8 flex-none items-center justify-center border border-red-500/40 bg-red-600/15 text-red-400">
                <Icon size={16} />
              </span>
              {title}
            </h3>
            <span className="font-mono text-[10px] tracking-[0.25em] text-cyan-300/80">
              {"// "}
              {tag}
            </span>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

export function RevenuePanels({ t, d }) {
  const on = usePop();

  const movies = d.byMovie.slice(0, 8);
  const maxRev = Math.max(1, ...d.byMovie.map((m) => Number(m.revenue) || 0));
  const days = d.byDay.slice(-14);
  const maxDay = Math.max(1, ...d.byDay.map((x) => Number(x.revenue) || 0));

  const noData = (
    <p className="py-10 text-center font-mono text-xs tracking-widest text-gray-500">
      {t("NO DATA YET", "មិនទាន់មានទិន្នន័យ")}
    </p>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* ----- revenue by movie ----- */}
      <Panel title={t("Revenue by movie", "ចំណូលតាមភាពយន្ត")} tag={t("MOVIES", "ភាពយន្ត")} icon={TrendingUp}>
        {movies.length === 0 ? (
          noData
        ) : (
          <div className="space-y-4">
            {movies.map((m, i) => {
              const rev = Number(m.revenue) || 0;
              return (
                <div key={m.title} className="group">
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-xs">
                    <span className="flex min-w-0 items-baseline gap-2.5">
                      <span className="font-mono text-[10px] text-cyan-300/70">{String(i + 1).padStart(2, "0")}</span>
                      <span className="truncate text-gray-200 transition group-hover:text-white">{m.title}</span>
                    </span>
                    <span className="flex-none font-mono text-yellow-300">${rev.toFixed(2)}</span>
                  </div>
                  <div className="relative h-2.5 overflow-hidden bg-white/5">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-400 via-fuchsia-500 to-red-600 shadow-[0_0_12px_rgba(255,0,60,0.55)] transition-[width] duration-700 ease-out motion-reduce:transition-none"
                      style={{ width: on ? `${(rev / maxRev) * 100}%` : "0%", transitionDelay: `${i * 70}ms` }}
                    />
                    {/* segment marks, like a HUD meter */}
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        backgroundImage:
                          "repeating-linear-gradient(90deg, transparent 0 9px, rgba(5,3,10,0.7) 9px 10px)",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      {/* ----- revenue by day ----- */}
      <Panel title={t("Revenue by day", "ចំណូលតាមថ្ងៃ")} tag={t("DAILY", "ប្រចាំថ្ងៃ")} icon={BarChart3}>
        {days.length === 0 ? (
          noData
        ) : (
          <>
            <p className="mb-2 text-right font-mono text-[10px] tracking-widest text-gray-500">
              MAX <span className="text-yellow-300">${maxDay.toFixed(0)}</span>
            </p>

            <div
              className="relative h-44 border-b border-l border-cyan-400/30"
              style={{
                backgroundImage: "linear-gradient(to top, rgba(0,240,255,0.10) 1px, transparent 1px)",
                backgroundSize: "100% 25%",
              }}
            >
              <div className="absolute inset-0 flex gap-2 px-2">
                {days.map((x, i) => {
                  const rev = Number(x.revenue) || 0;
                  const pct = Math.max(3, (rev / maxDay) * 100);
                  return (
                    <div key={x.day} className="group relative h-full flex-1" title={`${x.day}: $${rev.toFixed(2)}`}>
                      <div
                        className="absolute inset-x-0 bottom-0 origin-bottom bg-gradient-to-t from-red-600 to-cyan-300 shadow-[0_0_12px_rgba(255,0,60,0.5)] transition-transform duration-700 ease-out group-hover:brightness-125 motion-reduce:transition-none"
                        style={{
                          height: `${pct}%`,
                          transform: on ? "scaleY(1)" : "scaleY(0)",
                          transitionDelay: `${i * 50}ms`,
                        }}
                      >
                        <span className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-[10px] text-yellow-300 opacity-0 transition group-hover:opacity-100">
                          ${rev.toFixed(0)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-2 flex gap-2 px-2">
              {days.map((x) => (
                <span key={x.day} className="flex-1 truncate text-center font-mono text-[9px] text-gray-500">
                  {String(x.day).slice(5)}
                </span>
              ))}
            </div>
          </>
        )}
      </Panel>
    </div>
  );
}

/* ---------- Dashboard extras: sales over time, halls, seats ---------- */

const NoData = ({ t }) => (
  <p className="py-10 text-center font-mono text-xs tracking-widest text-gray-500">
    {t("NO DATA YET", "មិនទាន់មានទិន្នន័យ")}
  </p>
);

const RANGES = [
  ["day", "Day", "ថ្ងៃ"],
  ["week", "Week", "សប្តាហ៍"],
  ["month", "Month", "ខែ"],
  ["year", "Year", "ឆ្នាំ"],
];

// which bucket a 'YYYY-MM-DD' date belongs to
function bucketKey(iso, range) {
  if (range === "day") return iso;
  if (range === "month") return iso.slice(0, 7);
  if (range === "year") return iso.slice(0, 4);
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - ((dt.getUTCDay() + 6) % 7)); // back to Monday
  return dt.toISOString().slice(0, 10);
}

function buildSeries(rows, range) {
  const map = {};
  rows.forEach((r) => {
    if (!r.date) return;
    const k = bucketKey(r.date, range);
    map[k] = (map[k] || 0) + r.value;
  });
  const limit = range === "day" ? 14 : range === "year" ? 8 : 12;
  return Object.keys(map)
    .sort()
    .slice(-limit)
    .map((k) => ({ key: k, value: map[k] }));
}

const chip = (active) =>
  `border px-3 py-1.5 font-mono text-[11px] uppercase tracking-widest transition ${
    active
      ? "border-cyan-400/70 bg-cyan-400/15 text-cyan-200"
      : "border-white/10 text-gray-500 hover:border-cyan-400/40 hover:text-white"
  }`;

export function SalesOverTime({ t, byDay, bookings }) {
  const on = usePop();
  const [range, setRange] = useState("day");
  const [metric, setMetric] = useState("revenue");
  const money = metric === "revenue";

  const rows = money
    ? byDay.map((x) => ({ date: String(x.day).slice(0, 10), value: Number(x.revenue) || 0 }))
    : bookings
        .filter((b) => b.status === "CONFIRMED")
        .map((b) => ({ date: String(b.show_date).slice(0, 10), value: Number(b.seats) || 0 }));

  const series = buildSeries(rows, range);
  const max = Math.max(1, ...series.map((s) => s.value));
  const total = series.reduce((a, s) => a + s.value, 0);
  const last = series[series.length - 1];
  const prev = series[series.length - 2];
  const change = last && prev && prev.value > 0 ? ((last.value - prev.value) / prev.value) * 100 : null;
  const fmt = (v) => (money ? `$${v.toFixed(0)}` : String(Math.round(v)));
  const label = (k) => (range === "day" || range === "week" ? k.slice(5) : k);

  return (
    <Panel title={t("Sales over time", "ការលក់តាមពេល")} tag={t("TREND", "និន្នាការ")} icon={TrendingUp}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5">
          {RANGES.map(([k, en, km]) => (
            <button key={k} onClick={() => setRange(k)} className={chip(range === k)}>
              {t(en, km)}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5">
          {[
            ["revenue", "Revenue", "ចំណូល"],
            ["tickets", "Tickets", "សំបុត្រ"],
          ].map(([k, en, km]) => (
            <button key={k} onClick={() => setMetric(k)} className={chip(metric === k)}>
              {t(en, km)}
            </button>
          ))}
        </div>
      </div>

      {series.length === 0 ? (
        <NoData t={t} />
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-end gap-x-6 gap-y-1">
            <p className="text-3xl font-extrabold tabular-nums text-yellow-300">
              {money ? `$${total.toFixed(2)}` : Math.round(total)}
            </p>
            {change !== null && (
              <span className={`font-mono text-[11px] ${change >= 0 ? "text-green-400" : "text-red-400"}`}>
                {change >= 0 ? "▲" : "▼"} {Math.abs(change).toFixed(1)}% {t("vs previous", "ធៀបមុន")}
              </span>
            )}
          </div>

          <div
            className="relative h-52 border-b border-l border-cyan-400/30"
            style={{
              backgroundImage: "linear-gradient(to top, rgba(0,240,255,0.10) 1px, transparent 1px)",
              backgroundSize: "100% 25%",
            }}
          >
            <div className="absolute inset-0 flex gap-2 px-2">
              {series.map((s, i) => {
                const pct = Math.max(3, (s.value / max) * 100);
                const isLast = i === series.length - 1;
                return (
                  <div key={s.key} className="group relative h-full flex-1" title={`${s.key}: ${fmt(s.value)}`}>
                    <div
                      className={`absolute inset-x-0 bottom-0 origin-bottom transition-transform duration-700 ease-out group-hover:brightness-125 motion-reduce:transition-none ${
                        isLast
                          ? "bg-gradient-to-t from-red-600 to-yellow-300 shadow-[0_0_14px_rgba(253,224,71,0.5)]"
                          : "bg-gradient-to-t from-red-600 to-cyan-300 shadow-[0_0_12px_rgba(255,0,60,0.5)]"
                      }`}
                      style={{
                        height: `${pct}%`,
                        transform: on ? "scaleY(1)" : "scaleY(0)",
                        transitionDelay: `${i * 50}ms`,
                      }}
                    >
                      <span className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-[10px] text-yellow-300 opacity-0 transition group-hover:opacity-100">
                        {fmt(s.value)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-2 flex gap-2 px-2">
            {series.map((s) => (
              <span key={s.key} className="flex-1 truncate text-center font-mono text-[9px] text-gray-500">
                {label(s.key)}
              </span>
            ))}
          </div>

          {!money && (
            <p className="mt-3 font-mono text-[10px] text-gray-500">
              {t("Tickets are counted on the screening date.", "សំបុត្ររាប់តាមថ្ងៃបញ្ចាំង។")}
            </p>
          )}
        </>
      )}
    </Panel>
  );
}

export function HallsAndSeats({ t, halls, occ }) {
  const on = usePop();
  const sold = occ.reduce((a, o) => a + (Number(o.sold) || 0), 0);
  const total = occ.reduce((a, o) => a + (Number(o.total) || 0), 0);
  const open = Math.max(0, total - sold);
  const pct = total ? (sold / total) * 100 : 0;
  const maxRev = Math.max(1, ...halls.map((h) => Number(h.revenue) || 0));
  const dots = ["bg-cyan-400", "bg-red-500", "bg-yellow-300", "bg-fuchsia-500", "bg-green-400"];

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* ----- sales by hall ----- */}
      <Panel title={t("Sales by hall", "ការលក់តាមសាល")} tag={t("HALLS", "សាល")} icon={BarChart3}>
        {halls.length === 0 ? (
          <NoData t={t} />
        ) : (
          <div className="space-y-4">
            {halls.map((h, i) => {
              const rev = Number(h.revenue) || 0;
              const dot = dots[i % dots.length];
              return (
                <div key={h.hall_id}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-xs">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className={`h-2.5 w-2.5 flex-none ${dot}`} />
                      <span className="truncate text-gray-200">{h.hall_name}</span>
                      <span className="font-mono text-[10px] text-gray-500">
                        {h.seats_sold} {t("seats", "កៅអី")}
                      </span>
                    </span>
                    <span className="flex-none font-mono text-yellow-300">${rev.toFixed(2)}</span>
                  </div>
                  <div className="h-2.5 overflow-hidden bg-white/5">
                    <div
                      className={`h-full transition-[width] duration-700 ease-out motion-reduce:transition-none ${dot}`}
                      style={{ width: on ? `${(rev / maxRev) * 100}%` : "0%", transitionDelay: `${i * 70}ms` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      {/* ----- seats sold vs available ----- */}
      <Panel title={t("Seats sold vs available", "កៅអីលក់ និងនៅសល់")} tag={t("SEATS", "កៅអី")} icon={TrendingUp}>
        {total === 0 ? (
          <NoData t={t} />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-green-400">
                  ● {t("Sold", "លក់រួច")}
                </p>
                <p className="mt-1 text-4xl font-extrabold tabular-nums">{sold}</p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-yellow-300">
                  ● {t("Available", "នៅសល់")}
                </p>
                <p className="mt-1 text-4xl font-extrabold tabular-nums">{open}</p>
              </div>
            </div>

            <div className="mt-6 flex h-3 overflow-hidden bg-white/5">
              <div
                className="bg-gradient-to-r from-green-400 to-cyan-300 transition-[width] duration-700 ease-out motion-reduce:transition-none"
                style={{ width: on ? `${pct}%` : "0%" }}
              />
              <div className="flex-1 bg-yellow-400/40" />
            </div>
            <p className="mt-2 font-mono text-[11px] text-gray-400">
              {pct.toFixed(1)}% {t("filled", "ពេញ")} · {sold}/{total}
            </p>
            <p className="mt-3 font-mono text-[10px] text-gray-500">
              {t("Across all scheduled screenings.", "សរុបគ្រប់ការបញ្ចាំងដែលបានកំណត់។")}
            </p>
          </>
        )}
      </Panel>
    </div>
  );
}

/* Everything is inside @media screen, so printing the report looks exactly as before. */
const css = `
@media screen {
  /* panels: dark gradient, neon gradient edge, cut corner */
  .mg .bg-gray-900 {
    background: linear-gradient(160deg, #0a0712, #12091f) !important;
    border: 1px solid transparent !important;
    border-image: linear-gradient(135deg, rgba(0,240,255,.55), rgba(255,0,60,.55)) 1 !important;
    border-radius: 0 !important;
    clip-path: polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 14px 100%, 0 calc(100% - 14px));
  }
  /* small controls that happen to use the same colour keep a plain look */
  .mg select.bg-gray-900,
  .mg button.bg-gray-900 {
    clip-path: none;
    border-image: none !important;
    border: 1px solid rgba(0,240,255,.35) !important;
    border-radius: 2px !important;
  }
  .mg .rounded-2xl, .mg .rounded-xl { border-radius: 0; }
  .mg .rounded-lg { border-radius: 2px; }

  /* borders and dividers */
  .mg .border-gray-800 { border-color: rgba(0,240,255,.16); }
  .mg .border-gray-900, .mg .border-gray-900\\/70 { border-color: rgba(255,255,255,.07); }

  /* inputs, selects, text areas */
  .mg input.bg-gray-800, .mg select.bg-gray-800, .mg textarea.bg-gray-800 {
    background: #07050d !important;
    border: 1px solid rgba(0,240,255,.28) !important;
    color: #fff;
    transition: border-color .2s, box-shadow .2s;
  }
  .mg input:focus, .mg select:focus, .mg textarea:focus {
    outline: none;
    border-color: #00f0ff !important;
    box-shadow: 0 0 0 1px #00f0ff, 0 0 14px rgba(0,240,255,.35);
  }
  .mg option { background: #0a0712; color: #fff; }

  /* grey buttons and chips */
  .mg button.bg-gray-800 {
    background: rgba(255,255,255,.07) !important;
    border: 1px solid rgba(255,255,255,.14);
    transition: border-color .2s, color .2s, background .2s;
  }
  .mg button.bg-gray-800:hover { border-color: #00f0ff; color: #fff; background: rgba(0,240,255,.12) !important; }

  /* red buttons: neon red, angled corners, turn cyan on hover */
  .mg .bg-red-600 { background: #ff003c !important; }
  .mg button.bg-red-600 {
    border-radius: 0;
    clip-path: polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 8px 100%, 0 calc(100% - 8px));
    transition: background .2s, color .2s, transform .15s;
  }
  .mg button.bg-red-600:hover { background: #00f0ff !important; color: #06040c; }
  .mg button.bg-red-600:active { transform: scale(.95); }

  /* tables */
  .mg th {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 10px; letter-spacing: .12em; text-transform: uppercase; color: #67e8f9 !important;
  }
  .mg tbody tr { transition: background .15s; }
  .mg tbody tr:hover { background: rgba(0,240,255,.05); }

  /* bars glow a little */
  .mg .from-red-600.to-yellow-500 { box-shadow: 0 0 10px rgba(255,0,60,.5); }

  /* desktop sidebar: a thin cyan scrollbar and a 200ms width transition */
  .mg aside nav {
    scrollbar-width: thin;
    scrollbar-color: rgba(0,240,255,.35) rgba(255,255,255,.04);
  }
  .mg aside nav::-webkit-scrollbar { width: 5px; height: 5px; }
  .mg aside nav::-webkit-scrollbar-track { background: rgba(255,255,255,.04); }
  .mg aside nav::-webkit-scrollbar-thumb { background: rgba(0,240,255,.35); border-radius: 4px; }
  .mg aside, .mg aside nav, .mg aside .cp-clip-sm { transition: width 200ms ease, max-height 200ms ease; }

  /* popups sit above the navbar */
  .mg .fixed.inset-0 { z-index: 70; background: rgba(2,1,6,.85); }
}
`;