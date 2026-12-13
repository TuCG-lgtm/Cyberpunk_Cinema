// "My Collection": every movie starts locked. Buying a ticket unlocks it and earns points,
// and points can be spent on personal discount codes for your next booking.
// (Route is still /favorites so existing links keep working.)
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2, Lock, Unlock, Heart, Gift, Copy, Check, Star, Trophy, Ticket, ArrowRight } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { CollectionAPI, FavoritesAPI } from "../../api/client";

const bigText =
  "bg-gradient-to-br from-cyan-300 via-white to-red-500 bg-clip-text font-extrabold leading-none text-transparent drop-shadow-[0_0_24px_rgba(255,0,60,0.55)]";

// counts up to `value` so numbers roll instead of just appearing
function useCountUp(value, ms = 900) {
  const [n, setN] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf;
    const step = (now) => {
      const k = Math.min(1, (now - start) / ms);
      setN(Math.round(a + (value - a) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return n;
}

const CONFETTI = Array.from({ length: 36 }, (_, i) => {
  const a = (i / 36) * Math.PI * 2;
  const d = 140 + ((i * 37) % 160);
  return {
    dx: Math.round(Math.cos(a) * d), dy: Math.round(Math.sin(a) * d - 60), rot: (i * 53) % 540,
    color: ["#00f0ff", "#ff003c", "#fcee09", "#ffffff"][i % 4], delay: (i % 6) * 0.03,
  };
});
const PARTICLES = Array.from({ length: 8 }, (_, i) => ({
  left: (i * 53) % 100, dur: 7 + ((i * 7) % 9), delay: (i * 1.3) % 8, color: i % 3 === 0 ? "#ff003c" : "#00f0ff",
}));

const Eyebrow = ({ children, color = "text-cyan-300" }) => (
  <p className={`flex items-center gap-2 font-mono text-[11px] tracking-[0.3em] ${color}`}>
    <span className="cp-blink h-2 w-2 bg-red-500" />
    {"// "}
    {children}
  </p>
);

function CopyCode({ code, t }) {
  const [done, setDone] = useState(false);
  const copy = () =>
    navigator.clipboard
      ?.writeText(code)
      .then(() => {
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      })
      .catch(() => {});
  return (
    <button
      onClick={copy}
      className="cp-clip-xs flex items-center gap-2 border border-yellow-300/50 bg-black/60 px-3 py-2 font-mono text-xs font-bold tracking-widest text-yellow-300 transition hover:bg-yellow-300/10 active:scale-95"
    >
      {code}
      {done ? <Check size={14} className="text-green-400" /> : <Copy size={14} />}
      <span className="text-[10px] font-normal text-gray-400">{done ? t("COPIED", "បានចម្លង") : t("COPY", "ចម្លង")}</span>
    </button>
  );
}

// One movie card. Memoized so a heart click re-renders only that card, not all of them.
const Tile = React.memo(function Tile({ m, n, fav, onFav, points, isKhmer, t }) {
  return (
    <div className="cp-tile cp-rise group relative" style={{ animationDelay: `${Math.min(n, 12) * 0.03}s` }}>
      <div className="cp-clip-sm cp-tile-frame h-full p-[1.5px]">
        <div className="cp-clip-sm flex h-full flex-col bg-gray-950">
          <Link to={`/Detail/${m.id}`} className="cp-lockbox relative block h-64 overflow-hidden bg-gray-900">
            <img
              src={m.poster || "/videos/default.jpg"}
              alt={m.unlocked ? m.title : ""}
              loading="lazy"
              decoding="async"
              draggable={false}
              className={`h-full w-full object-cover ${m.unlocked ? "transition-transform duration-500 group-hover:scale-105" : "opacity-20"}`}
            />
            {m.unlocked ? (
              <>
                <span className="cp-shine" />
                <span className="cp-clip-xs absolute left-2 top-2 flex items-center gap-1 bg-black/80 px-2 py-1 font-mono text-[10px] font-bold tracking-widest text-yellow-300">
                  <Unlock size={11} /> +{points}
                </span>
              </>
            ) : (
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-2">
                <Lock size={32} className="cp-lockicon text-red-500" />
                <span className="flex items-center gap-1 px-3 text-center font-mono text-[10px] tracking-widest text-cyan-300">
                  <Ticket size={12} /> {t("BUY TICKET TO UNLOCK", "ទិញសំបុត្រដើម្បីដោះសោ")}
                </span>
              </span>
            )}
          </Link>
          {m.unlocked && (
          <button
            onClick={() => onFav(m.id)}
            aria-label={t("Favorite", "ចំណូលចិត្ត")}
            className={`absolute right-2 top-2 z-10 rounded-full p-2 transition-colors active:scale-75 ${fav ? "bg-red-600" : "bg-black/75 hover:bg-red-600"}`}
          >
            <Heart className={`h-4 w-4 text-white ${fav ? "fill-white" : ""}`} />
          </button>
          )}
          <div className="p-3 text-center">
            <h3 className={`line-clamp-2 text-sm font-bold ${m.unlocked ? "" : "tracking-[0.3em] text-gray-500"}`}>
              {m.unlocked ? (isKhmer && m.titleKm ? m.titleKm : m.title) : "???"}
            </h3>
            {m.unlocked && (
              <p className="mt-1 flex items-center justify-center gap-1 font-mono text-[11px] text-gray-400">
                <Star size={11} className="fill-yellow-400 text-yellow-400" /> {m.rating} · {m.releaseYear}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

function Favorites() {
  const { t, isKhmer } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [favIds, setFavIds] = useState(new Set());
  const [tab, setTab] = useState("ALL");
  const [error, setError] = useState("");
  const [busyKey, setBusyKey] = useState("");
  const [fresh, setFresh] = useState(null);
  const [barOn, setBarOn] = useState(false);
  const balanceN = useCountUp(data ? data.balance : 0);
  const unlockedN = useCountUp(data ? data.unlockedCount : 0);
  useEffect(() => {
    if (!data) return;
    const id = setTimeout(() => setBarOn(true), 150);
    return () => clearTimeout(id);
  }, [!!data]);
  useEffect(() => {
    if (!fresh) return;
    const id = setTimeout(() => setFresh((f) => (f ? { ...f, burst: false } : f)), 1800);
    return () => clearTimeout(id);
  }, [fresh && fresh.code]);

  const load = () =>
    Promise.all([CollectionAPI.get(), FavoritesAPI.list().catch(() => [])])
      .then(([col, favs]) => {
        if (!col || !Array.isArray(col.movies)) throw new Error("The server needs a restart to load the collection feature.");
        setData(col);
        setFavIds(new Set((Array.isArray(favs) ? favs : []).map((f) => f.id)));
      })
      .catch((e) => setError(e.message));

  useEffect(() => {
    if (user) load();
  }, [user]);

  const redeem = async (reward) => {
    setBusyKey(reward.key);
    setError("");
    try {
      setFresh({ ...(await CollectionAPI.redeem(reward.key)), burst: true });
      await load();
      window.dispatchEvent(new Event("points-change"));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyKey("");
    }
  };

  // optimistic: the heart changes at once, and rolls back if the server says no
  const favRef = useRef(favIds);
  favRef.current = favIds;
  const toggleFav = async (id) => {
    const was = favRef.current.has(id);
    setError("");
    setFavIds((cur) => {
      const next = new Set(cur);
      was ? next.delete(id) : next.add(id);
      return next;
    });
    try {
      const call = was ? FavoritesAPI.remove(id) : FavoritesAPI.add(id);
      await Promise.race([call, new Promise((_, rej) => setTimeout(() => rej(new Error("The server did not respond. Please restart the backend.")), 8000))]);
      window.dispatchEvent(new Event("favorites-change"));
    } catch (e) {
      setFavIds((cur) => {
        const next = new Set(cur);
        was ? next.add(id) : next.delete(id);
        return next;
      });
      setError(e.message);
    }
  };

  const toggleFavRef = useCallback((id) => toggleFavLatest.current(id), []);
  const toggleFavLatest = useRef(toggleFav);
  toggleFavLatest.current = toggleFav;

  const shell = (children) => (
    <div className="relative min-h-screen overflow-hidden bg-black pb-20 pt-40 text-white md:pt-56">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[560px] bg-[radial-gradient(ellipse_at_15%_0%,rgba(0,240,255,0.12),transparent_55%),radial-gradient(ellipse_at_85%_0%,rgba(255,0,60,0.22),transparent_60%)]" />
      <div className="cp-grid pointer-events-none absolute inset-x-0 top-0 h-[560px]" />
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {PARTICLES.map((p, i) => (
          <span key={i} className="cp-float" style={{ left: `${p.left}%`, animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s`, background: p.color }} />
        ))}
      </div>
      <div className="relative mx-auto max-w-[1340px] px-4 sm:px-6">{children}</div>
    </div>
  );

  if (!user)
    return shell(
      <div className="text-center">
        <h1 className="mb-4 text-3xl font-extrabold sm:text-5xl">{t("My Movie Collection", "បណ្តុំភាពយន្តរបស់ខ្ញុំ")}</h1>
        <p className="mb-6 text-gray-400">{t("Log in to unlock movies and earn points.", "សូមចូលគណនីដើម្បីដោះសោភាពយន្ត និងរកពិន្ទុ។")}</p>
        <button onClick={() => navigate("/Login")} className="cp-btn cp-btn-red">
          <span className="cp-btn-face bg-red-600 text-sm text-white">{t("Login", "ចូលគណនី")}</span>
        </button>
      </div>
    );

  if (!data)
    return shell(
      <div className="flex justify-center py-24">
        {error ? <p className="font-mono text-sm text-red-400">{error}</p> : <Loader2 className="h-8 w-8 animate-spin text-red-500" />}
      </div>
    );

  const pct = data.total ? Math.round((data.unlockedCount / data.total) * 100) : 0;
  const shown = data.movies.filter((m) =>
    tab === "UNLOCKED" ? m.unlocked : tab === "LOCKED" ? !m.unlocked : tab === "FAV" ? m.unlocked && favIds.has(m.id) : true
  );
  const tabs = [
    ["ALL", t("All", "ទាំងអស់"), data.movies.length],
    ["UNLOCKED", t("Unlocked", "បានដោះសោ"), data.unlockedCount],
    ["LOCKED", t("Locked", "ជាប់សោ"), data.total - data.unlockedCount],
    ["FAV", t("Favorites", "ចំណូលចិត្ត"), data.movies.filter((m) => m.unlocked && favIds.has(m.id)).length],
  ];
  const unusedCodes = data.codes.filter((c) => !c.used);
  const nextReward = data.rewards.find((r) => r.cost > data.balance);
  const tabClass = (on) =>
    `cp-glitch-hover relative pb-2 text-sm font-bold uppercase tracking-widest transition sm:text-base ${on ? "text-white" : "text-gray-500 hover:text-cyan-300"}`;

  return shell(
    <>
      {/* heading */}
      <div className="on-white cp-rise mb-10 text-center">
        <div className="flex justify-center"><Eyebrow>{t("COLLECTION", "បណ្តុំ")}</Eyebrow></div>
        <h1 className="cp-glitch-hover mt-3 inline-block text-3xl font-extrabold sm:text-5xl">{t("My Movie Collection", "បណ្តុំភាពយន្តរបស់ខ្ញុំ")}</h1>
        <div className="mx-auto mt-3 h-[3px] w-24 bg-gradient-to-r from-cyan-400 to-red-600 shadow-[0_0_10px_rgba(255,0,60,0.8)]" />
        <p className="mx-auto mt-4 max-w-2xl text-gray-400">
          {t(
            `Buy a ticket to unlock a movie and earn ${data.pointsPerMovie} points. Spend points on discounts for your next booking.`,
            `ទិញសំបុត្រដើម្បីដោះសោភាពយន្ត ហើយទទួលបាន ${data.pointsPerMovie} ពិន្ទុ។ ប្រើពិន្ទុដើម្បីទទួលបានការបញ្ចុះតម្លៃលើការកក់បន្ទាប់។`
          )}
        </p>
      </div>

      {error && <p className="mb-4 text-center font-mono text-sm text-red-400">{error}</p>}

      {/* points + progress */}
      <div className="cp-rise mb-12 grid gap-6 md:grid-cols-[1fr_1.5fr]" style={{ animationDelay: "0.08s" }}>
        <div className="cp-glow">
          <div className="cp-clip cp-frame h-full p-[2px]">
            <div className="cp-clip relative h-full overflow-hidden bg-gray-950 p-6">
              <div className="cp-scan pointer-events-none absolute inset-0" />
              <div className="relative">
                <Eyebrow color="text-yellow-300"><Trophy size={13} className="inline" /> {t("YOUR POINTS", "ពិន្ទុរបស់អ្នក")}</Eyebrow>
                <p key={data.balance} className={`cp-tick mt-4 text-7xl sm:text-8xl ${bigText}`}>{balanceN}</p>
                <p className="mt-3 font-mono text-[11px] tracking-widest text-gray-500">
                  {t("EARNED", "ទទួលបាន")} {data.earned} · {t("SPENT", "បានប្រើ")} {data.spent}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="cp-glow">
          <div className="cp-clip cp-frame h-full p-[2px]">
            <div className="cp-clip relative h-full overflow-hidden bg-gray-950 p-6">
              <div className="cp-scan pointer-events-none absolute inset-0" />
              <div className="relative">
                <Eyebrow><Unlock size={13} className="inline" /> {t("UNLOCKED", "បានដោះសោ")}</Eyebrow>
                <p className="mt-4 text-5xl font-extrabold">
                  {unlockedN} <span className="text-gray-600">/ {data.total}</span>
                  <span className="ml-3 text-base font-normal text-gray-400">{t("movies", "ភាពយន្ត")}</span>
                </p>
                <div className="mt-5 h-3 w-full overflow-hidden bg-white/10">
                  <div className="cp-bar h-full bg-gradient-to-r from-cyan-400 to-red-600 shadow-[0_0_12px_rgba(255,0,60,0.8)] transition-all ease-out" style={{ width: barOn ? `${pct}%` : "0%", transitionDuration: "1.4s" }} />
                </div>
                <p className="mt-3 font-mono text-[11px] tracking-widest text-gray-500">
                  {nextReward
                    ? `${nextReward.cost - data.balance} ${t("POINTS TO YOUR NEXT REWARD", "ពិន្ទុទៀតដើម្បីទទួលរង្វាន់បន្ទាប់")}`
                    : t("ALL REWARDS AVAILABLE", "រង្វាន់ទាំងអស់អាចប្តូរបាន")}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* rewards */}
      <div className="on-white mb-6 text-center">
        <div className="flex justify-center"><Eyebrow>{t("REWARDS", "រង្វាន់")}</Eyebrow></div>
        <h2 className="mt-2 text-2xl font-extrabold sm:text-3xl"><Gift size={24} className="mr-2 inline text-red-500" />{t("Spend your points", "ប្រើពិន្ទុរបស់អ្នក")}</h2>
      </div>
      <div className="mb-6 grid gap-6 sm:grid-cols-3">
        {data.rewards.map((r, n) => {
          const can = data.balance >= r.cost;
          return (
            <div key={r.key} className={`cp-rise `} style={{ animationDelay: `${0.1 + n * 0.08}s` }}>
              <div className={`cp-clip-sm p-[1.5px] ${can ? "cp-frame" : "bg-white/15"}`}>
                <div className="cp-clip-sm relative overflow-hidden bg-gray-950 p-5">
                  <div className="cp-scan pointer-events-none absolute inset-0 opacity-60" />
                  <div className="relative">
                    <p className={`text-6xl ${can ? bigText : "font-extrabold leading-none text-gray-600"}`}>{r.pct}%</p>
                    <p className="mt-2 text-sm text-gray-400">{t("Off your next booking · one-time code", "បញ្ចុះលើការកក់បន្ទាប់ · កូដប្រើម្តង")}</p>
                    <button
                      disabled={!can || busyKey === r.key}
                      onClick={() => redeem(r)}
                      className="cp-btn cp-btn-red mt-5 w-full disabled:pointer-events-none"
                    >
                      <span className={`cp-btn-face text-sm ${can ? "bg-red-600 text-white" : "bg-white/10 text-gray-500"}`}>
                        {busyKey === r.key ? <Loader2 size={16} className="animate-spin" /> : can ? <Gift size={16} /> : <Lock size={14} />}
                        {can ? `${t("Redeem", "ប្តូរ")} · ${r.cost}` : `${r.cost} ${t("pts", "ពិន្ទុ")}`}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {fresh && (
        <div className="cp-pop cp-clip-sm relative mb-6 bg-gradient-to-r from-green-400/60 to-cyan-400/60 p-[1.5px]">
          {fresh.burst && (
            <div className="pointer-events-none absolute inset-0 z-20">
              {CONFETTI.map((c, i) => (
                <span key={i} className="cp-confetti" style={{ "--dx": `${c.dx}px`, "--dy": `${c.dy}px`, "--rot": `${c.rot}deg`, background: c.color, animationDelay: `${c.delay}s` }} />
              ))}
            </div>
          )}
          <div className="cp-clip-sm flex flex-wrap items-center gap-4 bg-gray-950 px-5 py-4">
            <span className="font-bold text-green-300">{t(`${fresh.pct}% code unlocked!`, `កូដ ${fresh.pct}% ត្រូវបានដោះសោ!`)}</span>
            <CopyCode code={fresh.code} t={t} />
            <Link to="/" className="ml-auto flex items-center gap-1 font-mono text-xs tracking-widest text-cyan-300 hover:text-white">
              {t("BOOK A MOVIE", "កក់ភាពយន្ត")} <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      )}

      {unusedCodes.length > 0 && (
        <div className="cp-clip-sm mb-6 bg-gradient-to-r from-yellow-300/30 via-red-600/40 to-cyan-400/30 p-[1.5px]">
          <div className="cp-clip-sm bg-gray-950 p-5">
            <p className="mb-3 font-mono text-[11px] tracking-[0.3em] text-yellow-300">{"// "}{t("YOUR CODES", "កូដរបស់អ្នក")}</p>
            <div className="flex flex-wrap items-center gap-4">
              {unusedCodes.map((c) => (
                <div key={c.code} className="flex items-center gap-2">
                  <CopyCode code={c.code} t={t} />
                  <span className="font-mono text-xs text-gray-400">{c.pct}%</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-gray-500">{t("Enter the code at checkout. Each code works once.", "បញ្ចូលកូដនៅពេលទូទាត់។ កូដនីមួយៗប្រើបានតែម្តង។")}</p>
          </div>
        </div>
      )}

      {/* collection */}
      <div className="on-white mb-8 mt-14 text-center">
        <div className="flex justify-center"><Eyebrow>{t("YOUR MOVIES", "ភាពយន្តរបស់អ្នក")}</Eyebrow></div>
        <h2 className="cp-glitch-hover mt-2 inline-block text-2xl font-extrabold sm:text-4xl">{t("Your Collection", "បណ្តុំរបស់អ្នក")}</h2>
        <div className="mx-auto mt-3 h-[3px] w-24 bg-gradient-to-r from-cyan-400 to-red-600 shadow-[0_0_10px_rgba(255,0,60,0.8)]" />
      </div>

      <div className="on-white mb-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
        {tabs.map(([k, label, count]) => (
          <button key={k} onClick={() => setTab(k)} className={tabClass(tab === k)}>
            {label} <span className="font-mono text-xs text-gray-500">{count}</span>
            {tab === k && <span className="absolute bottom-0 left-0 h-[3px] w-full bg-gradient-to-r from-cyan-400 to-red-600 shadow-[0_0_10px_rgba(255,0,60,0.8)]" />}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="py-10 text-center font-mono text-sm tracking-widest text-gray-500">{t("NOTHING HERE YET", "មិនទាន់មានអ្វីនៅទីនេះទេ")}</p>
      ) : (
        <div key={tab} className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {shown.map((m, n) => (
            <Tile key={m.id} m={m} n={n} fav={favIds.has(m.id)} onFav={toggleFavRef} points={data.pointsPerMovie} isKhmer={isKhmer} t={t} />
          ))}
        </div>
      )}
    </>
  );
}

export default Favorites;
