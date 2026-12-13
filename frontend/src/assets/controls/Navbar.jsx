// src/components/Navbar.jsx
import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  Heart, X, Languages, LogOut, LayoutDashboard, Ticket, Sun, Moon,
  Search, Home, Tag, ShoppingBag, Phone, User, Menu, MapPin,
} from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { CollectionAPI, assetUrl } from "../../api/client";
import { useTheme } from "../../context/ThemeContext";
import NotificationBell from "./NotificationBell";

// ---- helpers for the movie search dropdown ----
const getTitle = (m) => m.title || m.name || "";
const getPoster = (m) => m.poster || m.poster_url || m.posterUrl || m.image || "";
const getDate = (m) => {
  const raw = m.release_date || m.releaseDate || m.release || "";
  const d = new Date(raw);
  return raw && !isNaN(d)
    ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : "";
};

function SearchResults({ results, onPick, t }) {
  if (results.length === 0) {
    return <p className="text-sm text-gray-400">{t("No movies found.", "រកមិនឃើញភាពយន្តទេ។")}</p>;
  }
  return (
    <ul>
      {results.map((m) => (
        <li key={m.id} className="border-b border-white/10 last:border-0">
          <button
            type="button"
            onClick={() => onPick(m)}
            className="flex w-full items-center gap-4 py-3 text-left transition hover:opacity-80"
          >
            {getPoster(m) ? (
              <img src={getPoster(m)} alt="" className="h-20 w-14 rounded-md object-cover" />
            ) : (
              <div className="h-20 w-14 rounded-md bg-white/10" />
            )}
            <div>
              <div className="font-semibold text-white">{getTitle(m)}</div>
              <div className="text-sm text-gray-400">{getDate(m)}</div>
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [points, setPoints] = useState(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef(null);
  const { isKhmer, toggleLanguage, t } = useLanguage();
  const { user, logout, isManager } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const closeMenu = () => setIsOpen(false);

  const handleLogout = () => {
    logout();
    closeMenu();
    navigate("/");
  };

  const pickMovie = (m) => {
    navigate(`/Detail/${m.id}`);
    setQuery("");
    setSearchOpen(false);
    closeMenu();
  };

  // keep the page still behind the open menu
  useEffect(() => {
    if (!isOpen) return undefined;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [isOpen]);

  // Search the movies as the person types (waits 250 ms after the last key)
  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/movies?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : []))
        .then((data) => setResults(Array.isArray(data) ? data : data.movies || []))
        .catch(() => {});
    }, 250);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [query]);

  // Close the dropdown when clicking outside it
  useEffect(() => {
    const onClick = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  useEffect(() => {
    const updatePoints = () => {
      if (!user || user.role === "MANAGER") return setPoints(null);
      CollectionAPI.get()
        .then((c) => setPoints(Number.isFinite(c.balance) ? c.balance : null))
        .catch(() => setPoints(null));
    };
    updatePoints();
    window.addEventListener("points-change", updatePoints);
    window.addEventListener("focus", updatePoints);
    return () => {
      window.removeEventListener("points-change", updatePoints);
      window.removeEventListener("focus", updatePoints);
    };
  }, [user, pathname]);

  const navItems = [
    { to: "/", label: t("Home", "ទំព័រដើម"), icon: Home },
    { to: "/products", label: t("Foods & Beverages", "អាហារ និងភេសជ្ជៈ"), icon: ShoppingBag },
    { to: "/offers", label: t("Offers", "ប្រូម៉ូសិន"), icon: Tag },
    { to: "/locations", label: t("Locations", "ទីតាំង"), icon: MapPin },
    { to: "/contact", label: t("Contact", "ទាក់ទង"), icon: Phone },
  ];

  const isActive = (to) =>
    to === "/" ? pathname === "/" : pathname.toLowerCase().startsWith(to.toLowerCase());

  const pill =
    "flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 hover:border-white/20";

  return (
    <>
    <nav className="fixed top-0 w-full z-50 bg-black/60 backdrop-blur-md shadow-[0_2px_20px_rgba(0,0,0,0.4)]">
      {/* ===== Row 1: search | logo | actions ===== */}
      <div className="max-w-[1340px] mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between md:grid md:grid-cols-3 h-16 md:h-[72px]">
          {/* Search (desktop) */}
          <div ref={searchRef} className="relative hidden md:block">
            <div className="flex items-center w-full max-w-[320px] rounded-full border border-white/10 bg-white/5 pl-5 pr-3 py-2.5 focus-within:border-red-500/60 transition">
              <input
                type="text"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setSearchOpen(true); }}
                onFocus={() => setSearchOpen(true)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setSearchOpen(false);
                  if (e.key === "Enter" && results[0]) pickMovie(results[0]);
                }}
                placeholder={t("Search Movies...", "ស្វែងរកភាពយន្ត...")}
                className="flex-1 bg-transparent text-sm text-white placeholder-gray-400 outline-none"
              />
              <Search size={18} className="text-gray-300" />
            </div>

            {searchOpen && query.trim() && (
              <div className="absolute left-0 top-full mt-2 w-[360px] max-h-[70vh] overflow-y-auto rounded-2xl border border-white/10 bg-black p-5 shadow-2xl">
                <h3 className="mb-3 text-xl font-bold text-white">{t("Search", "ស្វែងរក")}</h3>
                <SearchResults results={results} onPick={pickMovie} t={t} />
              </div>
            )}
          </div>

          {/* Logo */}
          <Link
            to="/"
            onClick={closeMenu}
            className="flex items-center justify-start md:justify-center gap-2 text-white"
          >
            <img src="/videos/Cyberpunk_Arasaka.png" alt="Logo" className="w-9 h-9 object-contain" />
            <span className="font-['Mulish'] text-xl font-extrabold">
              Cyberpunk<span className="text-red-500">Cinema</span>
            </span>
          </Link>

          {/* Actions (desktop) */}
          <div className="hidden md:flex items-center justify-end gap-2.5">
            {!isManager && (
              <Link
                to={user ? "/profile?tab=tickets" : "/Login"}
                className={pill}
                title={t("My Bookings", "ការកក់របស់ខ្ញុំ")}
              >
                <Ticket size={16} /> {t("Ticket", "សំបុត្រ")}
              </Link>
            )}

            {user && !isManager ? (
              <Link to="/profile" className={pill} title={t("My Profile", "ប្រវត្តិរូបរបស់ខ្ញុំ")}>
                <span className="flex h-6 w-6 items-center justify-center overflow-hidden rounded-full bg-[#e11d2e] text-xs font-black text-white">
                  {user.avatarUrl ? (
                    <img src={assetUrl(user.avatarUrl)} alt="" className="h-full w-full object-cover" />
                  ) : (
                    (user.fullName || user.username || "?").trim().charAt(0).toUpperCase()
                  )}
                </span>
                <span className="max-w-[110px] truncate">{user.username}</span>
              </Link>
            ) : user ? (
              <button onClick={handleLogout} className={pill} title={user.username}>
                <LogOut size={16} /> {t("Logout", "ចេញ")}
              </button>
            ) : (
              <Link
                to="/Login"
                className="flex items-center gap-2 rounded-full bg-gradient-to-r from-red-600 to-red-800 px-5 py-2.5 text-sm font-semibold text-white transition hover:from-red-500 hover:to-red-700"
              >
                <User size={16} /> {t("Join Now", "ចូលគណនី")}
              </Link>
            )}

            <NotificationBell />

            {/* Favorites */}
            <Link
              to="/favorites"
              title={t("My collection & points", "បណ្តុំ និងពិន្ទុរបស់ខ្ញុំ")}
              className="relative flex h-10 items-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 text-white transition hover:bg-white/10 hover:text-red-500"
            >
              <Heart size={17} className="text-red-500" />
              {points !== null && (
                <span key={points} className="cp-tick font-mono text-xs font-bold text-yellow-300">
                  {points.toLocaleString()} <span className="font-normal text-gray-400">{t("pts", "ពិន្ទុ")}</span>
                </span>
              )}
            </Link>

            {/* Language */}
            <button onClick={toggleLanguage} className="flex items-center gap-1.5 rounded-full px-2 py-2 text-sm font-semibold text-white hover:text-red-500 transition">
              <Languages size={17} />
              <span>{isKhmer ? "EN" : "KM"}</span>
            </button>

            {/* Theme */}
            <button
              onClick={toggleTheme}
              title={theme === "dark" ? "Light mode" : "Dark mode"}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white transition hover:bg-white/10"
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>

          {/* Mobile: bell + menu button */}
          <div className="md:hidden flex items-center justify-end gap-1">
            <NotificationBell />
            <button
              onClick={() => setIsOpen(true)}
              aria-label="Open Menu"
              className="p-2 text-gray-300 hover:text-white rounded focus:outline-none"
            >
              <Menu size={24} />
            </button>
          </div>
        </div>
      </div>

      {/* ===== Row 2: menu links with icons (desktop) ===== */}
      <div className="hidden md:block border-t border-white/10">
        <div className="max-w-[1340px] mx-auto px-6">
          <div className="flex items-center gap-9 h-12">
            {navItems.map(({ to, label, icon: Icon }) => {
              const active = isActive(to);
              return (
                <Link
                  key={to}
                  to={to}
                  className={`flex items-center gap-2 text-[15px] transition ${
                    active ? "font-bold text-white" : "font-medium text-gray-300 hover:text-white"
                  }`}
                >
                  <Icon size={18} fill={active ? "currentColor" : "none"} className={active ? "text-red-500" : ""} />
                  {label}
                </Link>
              );
            })}
            {isManager && (
              <Link
                to="/manager"
                className={`flex items-center gap-2 text-[15px] transition ${
                  isActive("/manager") ? "font-bold text-white" : "font-medium text-gray-300 hover:text-white"
                }`}
              >
                <LayoutDashboard size={18} className={isActive("/manager") ? "text-red-500" : ""} />
                {t("Manager", "អ្នកគ្រប់គ្រង")}
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>

    {/* The menu and its backdrop stay outside <nav>: the bar's blur would trap them at its own height */}
    {isOpen && (
      <div onClick={closeMenu} className="fixed inset-0 z-[55] bg-black/60 backdrop-blur-sm md:hidden"></div>
    )}

      {/* ===== Mobile slide menu ===== */}
      <div
        className={`fixed top-0 right-0 flex h-dvh w-72 max-w-[85vw] flex-col bg-black/95 backdrop-blur-md border-l border-white/10 shadow-lg transform transition-all duration-300 ease-in-out ${
          isOpen ? "visible translate-x-0" : "invisible translate-x-full"
        } md:hidden z-[60]`}
      >
        <div className="flex justify-between items-center p-4 border-b border-white/10">
          <span className="font-['Mulish'] text-xl font-extrabold text-white">
            Cyberpunk<span className="text-red-500">Cinema</span>
          </span>
          <button onClick={closeMenu} aria-label="Close Menu" className="p-2 text-gray-400 hover:text-red-500 transition">
            <X size={24} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain p-5">
          <div>
            <div className="flex items-center rounded-full border border-white/10 bg-white/5 pl-4 pr-3 py-2">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("Search Movies...", "ស្វែងរកភាពយន្ត...")}
                className="flex-1 bg-transparent text-sm text-white placeholder-gray-400 outline-none"
              />
              <Search size={18} className="text-gray-300" />
            </div>
            {query.trim() && (
              <div className="mt-3">
                <SearchResults results={results} onPick={pickMovie} t={t} />
              </div>
            )}
          </div>

          {navItems.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              onClick={closeMenu}
              className={`flex items-center gap-3 text-base ${
                isActive(to) ? "font-bold text-white" : "font-medium text-gray-300"
              }`}
            >
              <Icon size={19} fill={isActive(to) ? "currentColor" : "none"} className={isActive(to) ? "text-red-500" : ""} />
              {label}
            </Link>
          ))}

          <Link to="/favorites" onClick={closeMenu} className="flex items-center gap-3 text-base font-medium text-gray-300">
            <Heart size={19} />
            {t("My Collection", "បណ្តុំរបស់ខ្ញុំ")} {points !== null && `· ${points.toLocaleString()} ${t("pts", "ពិន្ទុ")}`}
          </Link>

          <div className="flex gap-2 pt-2">
            <button onClick={toggleLanguage} className={`${pill} flex-1 justify-center`}>
              <Languages size={16} /> {isKhmer ? "EN" : "KM"}
            </button>
            <button onClick={toggleTheme} className={`${pill} flex-1 justify-center`}>
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>

          {user ? (
            <>
              {isManager && (
                <Link to="/manager" onClick={closeMenu} className={`${pill} justify-center`}>
                  <LayoutDashboard size={16} /> {t("Manager", "អ្នកគ្រប់គ្រង")}
                </Link>
              )}
              {!isManager && (
                <>
                <Link to="/profile" onClick={closeMenu} className={`${pill} justify-center`}>
                  <User size={16} /> {t("My Profile", "ប្រវត្តិរូបរបស់ខ្ញុំ")}
                </Link>
                <Link to="/profile?tab=tickets" onClick={closeMenu} className={`${pill} justify-center`}>
                  <Ticket size={16} /> {t("My Tickets", "សំបុត្ររបស់ខ្ញុំ")}
                </Link>
                </>
              )}
              <button onClick={handleLogout} className={`${pill} justify-center`}>
                <LogOut size={16} /> {t("Logout", "ចេញ")} ({user.username})
              </button>
            </>
          ) : (
            <Link
              to="/Login"
              onClick={closeMenu}
              className="flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-red-600 to-red-800 px-5 py-2.5 text-sm font-semibold text-white"
            >
              <User size={16} /> {t("Join Now", "ចូលគណនី")}
            </Link>
          )}
        </div>
      </div>
    </>
  );
}

export default Navbar;