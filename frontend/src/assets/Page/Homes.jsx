import React, { useState, useEffect, useRef } from "react";
import { Play, Info } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useLanguage } from "../../context/LanguageContext";
import { MoviesAPI, BannerAPI } from "../../api/client";
import NowShowing from "./NowShowing";
import useReveal from "./useReveal";
import HomePopup from "../controls/HomePopup";

// The loading screen is only for opening the website: not when coming back to Home
// from another page, not on a refresh, and not if you first opened some other page.
const INTRO_KEY = "cc_intro_seen";
const openedOnHome = window.location.pathname === "/";
let homeCache = null; // keeps the slides so returning to Home is instant

// the blocks below the hero that fade in as you reach them
const REVEAL = ".cs-in-now .on-white:not(.cp-card .on-white), .cp-date, .cp-card, .cs-head, .cs-card, .cs-banner, .cs-combo";

function Homes() {
  const { t, isKhmer } = useLanguage();
  const [loading, setLoading] = useState(() => openedOnHome && !sessionStorage.getItem(INTRO_KEY));

  // Movie rows now come from the database (was a hardcoded list of image URLs).
  const [moviesData, setMoviesData] = useState(() => homeCache || { trending: [] });

  useEffect(() => {
  Promise.all([
    MoviesAPI.list({ status: "NOW_SHOWING" }),
    BannerAPI.live().catch(() => ({ slides: [] })),
  ])
    .then(([all, banner]) => {
      const withPoster = all.filter((m) => m.poster);
      homeCache = {
        trending: banner.slides && banner.slides.length ? banner.slides : withPoster.slice(0, 13),
      };
      setMoviesData(homeCache);
    })
    .catch(() => {})
    .finally(() => setLoading(false));
  }, []);

  // Keep the cinematic intro on screen a moment, but never longer than the data fetch needs.
  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 8000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!loading) sessionStorage.setItem(INTRO_KEY, "1");
  }, [loading]);

  const pageRef = useRef(null);
  useReveal(pageRef, REVEAL, "footer.cpf", !loading);

  // === Hero Slider ===
  const [index, setIndex] = useState(0);
  const autoplayRef = useRef(null);

    const dragStartX = useRef(null);
  const [dragging, setDragging] = useState(false);

  // auto-advance every 6s (restarts whenever the slide changes)
  useEffect(() => {
    if (loading || !moviesData.trending.length) return;
    const id = setTimeout(
      () => setIndex((i) => (i + 1) % moviesData.trending.length),
      6000
    );
    return () => clearTimeout(id);
  }, [loading, index, moviesData.trending.length]);

  const goTo = (i) => {
    const n = moviesData.trending.length;
    if (n) setIndex(((i % n) + n) % n);
  };

  // mouse / touch swipe
  const onDragStart = (e) => {
    if (e.target.closest("a, button")) return; // let buttons click normally
    dragStartX.current = e.clientX;
    setDragging(true);
  };
  const onDragEnd = (e) => {
    if (dragStartX.current === null) return;
    const dx = e.clientX - dragStartX.current;
    dragStartX.current = null;
    setDragging(false);
    if (Math.abs(dx) > 60) goTo(index + (dx < 0 ? 1 : -1));
  };

  // Show loading screen
  if (loading) {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center bg-black text-white z-50 overflow-hidden px-4">
        {/* Animated grid background */}
        <div className="absolute inset-0 opacity-20">
          <div className="absolute inset-0 grid-background" />
        </div>

        {/* Flying energy particles */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {[...Array(20)].map((_, i) => (
            <motion.div
              key={`particle-${i}`}
              className="absolute w-2 h-2 bg-red-500 rounded-full"
              style={{
                left: '50%',
                top: '50%',
                boxShadow: '0 0 10px rgba(239, 68, 68, 0.8)'
              }}
              animate={{
                x: [0, (Math.random() - 0.5) * 600],
                y: [0, (Math.random() - 0.5) * 600],
                opacity: [1, 0],
                scale: [1, 0]
              }}
              transition={{
                duration: 2 + Math.random() * 2,
                repeat: Infinity,
                delay: i * 0.15,
                ease: "easeOut"
              }}
            />
          ))}
        </div>

        {/* Speed lines effect */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {[...Array(15)].map((_, i) => (
            <motion.div
              key={`line-${i}`}
              className="absolute h-0.5 bg-gradient-to-r from-transparent via-cyan-400 to-transparent"
              style={{
                width: `${80 + Math.random() * 150}px`,
                top: `${Math.random() * 100}%`,
                left: '-200px'
              }}
              animate={{
                x: ['0vw', '120vw'],
                opacity: [0, 1, 0]
              }}
              transition={{
                duration: 1 + Math.random() * 1,
                repeat: Infinity,
                delay: i * 0.3,
                ease: "linear"
              }}
            />
          ))}
        </div>

        {/* Explosion rings */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          {[...Array(4)].map((_, i) => (
            <motion.div
              key={`ring-${i}`}
              className="absolute border-2 border-red-500 rounded-full"
              initial={{ width: 0, height: 0, opacity: 0.8 }}
              animate={{
                width: [0, 500],
                height: [0, 500],
                opacity: [0.8, 0],
                borderWidth: [4, 0]
              }}
              transition={{
                duration: 2,
                repeat: Infinity,
                delay: i * 0.5,
                ease: "easeOut"
              }}
            />
          ))}
        </div>

        {/* Scanning lines effect */}
        <motion.div
          className="absolute inset-0 pointer-events-none scan-line"
          animate={{ y: ['-200px', '100vh'] }}
          transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
        />

        {/* Hexagonal particles */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {[...Array(8)].map((_, i) => (
            <motion.div
              key={`hex-${i}`}
              className="absolute w-8 h-8 border border-red-500 opacity-30 hexagon"
              style={{
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`
              }}
              animate={{
                y: [0, -150],
                rotate: [0, 360],
                opacity: [0, 0.5, 0],
                scale: [0.5, 1.5, 0.5]
              }}
              transition={{
                duration: 3 + i * 0.5,
                repeat: Infinity,
                delay: i * 0.4
              }}
            />
          ))}
        </div>

        {/* Logo with holographic frame and shake effect */}
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{
            opacity: 1,
            scale: 1,
            rotate: [0, -2, 2, -2, 0]
          }}
          transition={{
            opacity: { duration: 0.8 },
            scale: { duration: 0.8 },
            rotate: { duration: 0.5, repeat: Infinity, repeatDelay: 2 }
          }}
          className="relative mb-8 sm:mb-12 z-10"
        >
          {/* Outer frame corners with glow */}
          <div className="absolute -inset-3 sm:-inset-4">
            <motion.div
              className="absolute top-0 left-0 w-4 h-4 sm:w-6 sm:h-6 border-t-2 border-l-2 border-red-500"
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 1, repeat: Infinity }}
            />
            <motion.div
              className="absolute top-0 right-0 w-4 h-4 sm:w-6 sm:h-6 border-t-2 border-r-2 border-red-500"
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 1, repeat: Infinity, delay: 0.25 }}
            />
            <motion.div
              className="absolute bottom-0 left-0 w-4 h-4 sm:w-6 sm:h-6 border-b-2 border-l-2 border-red-500"
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 1, repeat: Infinity, delay: 0.5 }}
            />
            <motion.div
              className="absolute bottom-0 right-0 w-4 h-4 sm:w-6 sm:h-6 border-b-2 border-r-2 border-red-500"
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 1, repeat: Infinity, delay: 0.75 }}
            />
          </div>

          {/* Glowing pulse effect */}
          <motion.div
            className="absolute inset-0 blur-2xl bg-red-500"
            animate={{
              opacity: [0.2, 0.6, 0.2],
              scale: [1, 1.2, 1]
            }}
            transition={{ duration: 1.5, repeat: Infinity }}
          />

          <div className="relative z-10 flex items-center gap-3 sm:gap-4">
            <img src="/videos/Cyberpunk_Arasaka.png" alt="" className="h-14 sm:h-20 md:h-24 w-auto logo-glow" />
            <span className="whitespace-nowrap font-['Mulish'] text-2xl font-extrabold text-white sm:text-4xl">
              Cyberpunk<span className="text-red-500">Cinema</span>
            </span>
          </div>

          {/* Multiple scanning lines */}
          <motion.div className="absolute inset-0 overflow-hidden">
            {[0, 0.3, 0.6].map((delay, i) => (
              <motion.div
                key={`scan-${i}`}
                className="absolute w-full h-1 bg-gradient-to-r from-transparent via-cyan-400 to-transparent"
                style={{ opacity: 0.6 }}
                animate={{ y: ['-100%', '200%'] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "linear", delay }}
              />
            ))}
          </motion.div>
        </motion.div>

        {/* Advanced circular HUD spinner with trails */}
        <div className="relative w-24 h-24 sm:w-32 sm:h-32 md:w-40 md:h-40 mb-6 sm:mb-8">
          {/* Outer ring segments with trails */}
          {[...Array(12)].map((_, i) => (
            <motion.div
              key={`segment-${i}`}
              className="absolute inset-0"
              style={{ rotate: `${i * 30}deg` }}
              animate={{
                opacity: [0.2, 1, 0.2],
                scale: [0.9, 1.1, 0.9]
              }}
              transition={{
                duration: 1.5,
                repeat: Infinity,
                delay: i * 0.08
              }}
            >
              <div className="w-1 h-5 sm:w-1.5 sm:h-8 bg-gradient-to-b from-red-500 to-transparent rounded-full mx-auto" />
            </motion.div>
          ))}

          {/* Fast rotating outer ring */}
          <motion.div
            className="absolute inset-2 border-2 border-red-500 rounded-full rotating-ring"
            animate={{ rotate: 360 }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
          />

          {/* Counter-rotating middle ring */}
          <motion.div
            className="absolute inset-4 sm:inset-6 border-2 border-cyan-400 rounded-full"
            style={{ borderTopColor: 'transparent', borderLeftColor: 'transparent' }}
            animate={{ rotate: -360 }}
            transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
          />

          {/* Inner pulsing circle with energy */}
          <motion.div
            className="absolute inset-7 sm:inset-10 border-2 border-red-400 rounded-full"
            animate={{
              scale: [1, 1.3, 1],
              opacity: [0.3, 1, 0.3],
              rotate: 360
            }}
            transition={{ duration: 2, repeat: Infinity }}
          />

          {/* Center energy core */}
          <div className="absolute inset-0 flex items-center justify-center">
            <motion.div
              className="w-3 h-3 sm:w-4 sm:h-4 bg-red-500 rounded-full"
              animate={{
                scale: [1, 1.8, 1],
                boxShadow: [
                  '0 0 10px rgba(239, 68, 68, 0.8)',
                  '0 0 30px rgba(239, 68, 68, 1)',
                  '0 0 10px rgba(239, 68, 68, 0.8)'
                ]
              }}
              transition={{ duration: 1, repeat: Infinity }}
            />
          </div>
        </div>

        {/* System status text with glitch effect */}
        <motion.div
          className="text-center space-y-2 sm:space-y-3 px-2"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
        >
          <div className="flex items-center justify-center gap-2 sm:gap-3 font-mono text-cyan-400 text-xs sm:text-sm">
            <motion.span
              className="text-red-500 text-base sm:text-lg"
              animate={{ scale: [1, 1.5, 1] }}
              transition={{ duration: 1, repeat: Infinity }}
            >
              ●
            </motion.span>
            <motion.span
              className="whitespace-nowrap"
              animate={{
                opacity: [0.5, 1, 0.5],
                textShadow: [
                  '0 0 5px rgba(6, 182, 212, 0.5)',
                  '0 0 10px rgba(6, 182, 212, 1)',
                  '0 0 5px rgba(6, 182, 212, 0.5)'
                ]
              }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              INITIALIZING SYSTEM
            </motion.span>
            {[0, 0.2, 0.4].map((delay, i) => (
              <motion.span
                key={`dot-${i}`}
                animate={{ opacity: [0, 1, 0] }}
                transition={{ duration: 1.5, repeat: Infinity, delay, times: [0, 0.5, 1] }}
              >
                .
              </motion.span>
            ))}
          </div>

          <motion.div
            className="font-mono text-red-500 text-[10px] sm:text-xs tracking-widest"
            animate={{
              opacity: [0.7, 1, 0.7],
              scale: [1, 1.05, 1]
            }}
            transition={{ duration: 1, repeat: Infinity }}
          >
            LOADING PROTOCOL
          </motion.div>
        </motion.div>

        {/* Dynamic progress bars with energy flow */}
        <div className="mt-6 sm:mt-8 space-y-2 w-full max-w-[260px] sm:max-w-xs md:max-w-sm">
          {[60, 80, 45].map((width, i) => (
            <motion.div
              key={`bar-${i}`}
              className="flex items-center gap-3"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.8 + i * 0.1 }}
            >
              <div className="w-full h-1.5 bg-gray-900 border border-gray-800 rounded-full overflow-hidden relative">
                <motion.div
                  className="h-full bg-gradient-to-r from-red-600 via-red-500 to-cyan-400 rounded-full progress-bar relative"
                  initial={{ width: "0%" }}
                  animate={{ width: `${width}%` }}
                  transition={{
                    duration: 2,
                    repeat: Infinity,
                    ease: "easeInOut",
                    delay: i * 0.3
                  }}
                >
                  {/* Energy spark at the end */}
                  <motion.div
                    className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-2 bg-white rounded-full"
                    animate={{
                      boxShadow: [
                        '0 0 5px rgba(255, 255, 255, 1)',
                        '0 0 15px rgba(255, 255, 255, 1)',
                        '0 0 5px rgba(255, 255, 255, 1)'
                      ]
                    }}
                    transition={{ duration: 0.5, repeat: Infinity }}
                  />
                </motion.div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Corner UI elements with animation */}
        <motion.div
          className="hidden sm:block absolute top-6 left-6 md:top-8 md:left-8 font-mono text-[10px] md:text-xs text-gray-600"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1 }}
        >
          <div>VER 2.0.1</div>
          <motion.div
            className="text-red-500"
            animate={{ opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 1.5, repeat: Infinity }}
          >
            ONLINE
          </motion.div>
        </motion.div>

        <motion.div
          className="hidden sm:block absolute bottom-6 right-6 md:bottom-8 md:right-8 font-mono text-[10px] md:text-xs text-gray-600 text-right"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1 }}
        >
          <div>SYS_ID: {Date.now().toString().slice(-6)}</div>
          <motion.div
            className="text-cyan-400"
            animate={{ opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 1.5, repeat: Infinity }}
          >
            ACTIVE
          </motion.div>
        </motion.div>

        <style>{`
          .grid-background {
            background-image: linear-gradient(rgba(239, 68, 68, 0.1) 1px, transparent 1px),
                              linear-gradient(90deg, rgba(239, 68, 68, 0.1) 1px, transparent 1px);
            background-size: 50px 50px;
            animation: gridMove 20s linear infinite;
          }
          @keyframes gridMove {
            0% { transform: translateY(0); }
            100% { transform: translateY(50px); }
          }
          .scan-line {
            background: linear-gradient(180deg, transparent 0%, rgba(239, 68, 68, 0.1) 50%, transparent 100%);
            height: 200px;
          }
          .hexagon {
            clip-path: polygon(30% 0%, 70% 0%, 100% 50%, 70% 100%, 30% 100%, 0% 50%);
          }
          .logo-glow {
            filter: drop-shadow(0 0 20px rgba(239, 68, 68, 0.5));
          }
          .rotating-ring {
            border-top-color: transparent;
            border-right-color: transparent;
          }
          .progress-bar {
            box-shadow: 0 0 15px rgba(239, 68, 68, 0.7);
          }
        `}</style>
      </div>
    );
  }

  const heroMovie = moviesData.trending[index];
const total = moviesData.trending.length;
const pad = (n) => String(n).padStart(2, "0");

return (
  <>
  {/* cyberpunk entrance: a neon scan line and two glitch bars sweep the screen once */}
  <div className="home-fx" aria-hidden="true"><i /><i /><i /></div>
  <div ref={pageRef} className="home-page home-in relative isolate bg-black text-white min-h-screen font-sans overflow-x-hidden">
    {/* ===== BLURRED NEON GLOW BACKGROUND ===== */}
    <div className="home-glow pointer-events-none absolute inset-x-0 top-0 -z-10 h-[900px] overflow-hidden">
      {moviesData.trending.map((movie, i) => (
        <img
          key={movie.id}
          src={movie.banner || movie.poster}
          alt=""
          aria-hidden="true"
          className={`absolute inset-0 h-full w-full scale-125 object-cover blur-3xl transition-opacity duration-1000 ${
            i === index ? "opacity-50" : "opacity-0"
          }`}
        />
      ))}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_0%,rgba(0,240,255,0.14),transparent_50%),radial-gradient(ellipse_at_80%_0%,rgba(255,0,60,0.2),transparent_50%)]" />
      <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-black/70 to-black" />
    </div>

    {/* ===== CYBERPUNK HERO CARD ===== */}
    <section className="mx-auto max-w-[1340px] px-4 pt-20 sm:px-6 md:pt-36">
      <div className="cp-glow">
        <div className="cp-clip cp-frame p-[2px]">
          <div
            className={`cp-clip relative h-[55vh] min-h-[480px] select-none overflow-hidden bg-gray-950 md:h-[620px] ${
              dragging ? "cursor-grabbing" : "cursor-grab"
            }`}
            style={{ touchAction: "pan-y" }}
            onPointerDown={onDragStart}
            onPointerUp={onDragEnd}
            onPointerLeave={onDragEnd}
            onPointerCancel={onDragEnd}
          >
            {/* slides */}
            {moviesData.trending.map((movie, i) => (
              <div
                key={movie.id}
                className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${
                  i === index ? "opacity-100" : "opacity-0"
                }`}
              >
                <img
                  src={movie.banner || movie.poster}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="absolute inset-0 h-full w-full scale-125 object-cover opacity-50 blur-2xl md:hidden"
                />
                <img
                  src={movie.banner || movie.poster}
                  alt={movie.title}
                  draggable={false}
                  className="absolute inset-0 h-full w-full object-contain object-top md:object-cover md:object-center"
                />
              </div>
            ))}
            <div className="absolute inset-0 hidden bg-gradient-to-r from-black/90 via-black/45 to-transparent md:block" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />

            {/* scanlines + moving scan beam */}
            <div className="cp-scan pointer-events-none absolute inset-0" />
            <div className="cp-beam pointer-events-none absolute inset-x-0 top-0" />

            {/* HUD */}
            <div className="pointer-events-none absolute left-4 top-4 flex items-center gap-2 bg-black/70 px-2 py-1 font-mono md:left-10 md:top-5 md:bg-transparent md:p-0 text-[11px] tracking-[0.25em] text-cyan-300">
              <span className="cp-blink h-2 w-2 bg-red-500" />
              LIVE // {pad(index + 1)}/{pad(total || 1)}
            </div>
            <div className="pointer-events-none absolute right-10 top-5 hidden font-mono text-[11px] tracking-[0.25em] text-yellow-300 sm:block">
              SYS.ONLINE
            </div>

            {/* text */}
            <div className="absolute inset-x-0 bottom-0 max-w-3xl p-5 pb-14 sm:p-8 sm:pb-16 md:p-12 md:pb-20">
              <p className="mb-2 font-mono text-xs font-semibold tracking-widest text-cyan-300 sm:text-sm">
                {"// "}
                {t("NOW SHOWING", "កំពុងចាក់បញ្ចាំង")}
              </p>
              <h1
                key={heroMovie?.id ?? "empty"}
                className="cp-title mb-3 text-2xl font-extrabold sm:mb-4 sm:text-3xl md:text-5xl"
              >
                {heroMovie
                  ? isKhmer && heroMovie.titleKm
                    ? heroMovie.titleKm
                    : heroMovie.title
                  : t("Up Coming Movie !!", "ភាពយន្តដែលនឹងមកដល់ឆាប់ៗនេះ !!")}
              </h1>
              <p className="mb-5 max-w-2xl text-sm text-gray-300 line-clamp-2 sm:text-base md:mb-6 md:text-lg md:line-clamp-3">
                {heroMovie?.overview ||
                  t("Book your seat at CyberpunkCinema.", "កក់កៅអីរបស់អ្នកនៅ CyberpunkCinema។")}
              </p>

              <div className="flex flex-wrap gap-2 sm:gap-4">
                <Link
                  to={heroMovie?.link || (heroMovie ? `/Detail/${heroMovie.id}` : "/Movie")}
                  className="cp-btn cp-btn-red"
                >
                  <span className="cp-btn-face bg-red-600 text-white">
                    <Play size={18} className="cp-ico" /> {heroMovie?.buttonLabel || t("Book Now", "កក់ឥឡូវ")}
                  </span>
                </Link>
                <Link
                  to={heroMovie ? `/Detail/${heroMovie.id}` : "/"}
                  className="cp-btn cp-btn-cyan"
                >
                  <span className="cp-btn-face bg-cyan-400/15 text-cyan-200 shadow-[inset_0_0_0_1px_rgba(0,240,255,0.7)] backdrop-blur hover:bg-cyan-400/25">
                    <Info size={18} className="cp-ico" /> {t("More Info", "ព័ត៌មានបន្ថែម")}
                  </span>
                </Link>
              </div>
            </div>

            {/* segmented slide indicators */}
            <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-1.5">
              {moviesData.trending.map((movie, i) => (
                <button
                  key={movie.id}
                  onClick={() => goTo(i)}
                  aria-label={`Slide ${i + 1}`}
                  className={`h-1.5 transition-all duration-300 ${
                    i === index
                      ? "w-10 bg-red-600 shadow-[0_0_10px_rgba(255,0,60,0.9)]"
                      : "w-5 bg-white/30 hover:bg-cyan-300"
                  }`}
                />
              ))}
            </div>

            {/* autoplay progress bar */}
            <div className="absolute inset-x-0 bottom-0 h-[3px] bg-white/10">
              <div key={index} className="cp-progress h-full bg-gradient-to-r from-cyan-400 to-red-600" />
            </div>
          </div>
        </div>
      </div>
    </section>

      {/* ===== NOW SHOWING / COMING SOON (date strip) ===== */}
      <NowShowing />

      {/* ===== ANNOUNCEMENT POPUP (edited by the manager) ===== */}
      <HomePopup />

      {/* ===== CUSTOM STYLES ===== */}
      <style>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </div>
  </>
  );
}

export default Homes;