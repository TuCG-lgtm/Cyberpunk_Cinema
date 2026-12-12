import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import {
  BadgeCheck, Camera, Crown, Heart, LayoutGrid, Loader2, Lock, LogOut, Settings, Ticket, Trash2, X, XCircle,
} from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { AuthAPI, BookingsAPI, FavoritesAPI, assetUrl } from "../../api/client";
import { fmtDate } from "./account/dateFmt";
import "./account/profile.css";

// Ranks (XP thresholds + discounts) come from the server; this is only the look.
const TIER_UI = {
  ROOKIE: { color: "#9aa3b5", km: "អ្នកថ្មី" },
  NETRUNNER: { color: "#05d9e8", km: "នេតរ៉ាន់នើរ" },
  SAMURAI: { color: "#e11d2e", km: "សាមូរ៉ៃ" },
  LEGEND: { color: "#f9f002", km: "ព្រឹទ្ធាចារ្យ" },
};

function CountUp({ to, fmt = (n) => String(Math.round(n)) }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf, t0;
    const step = (ts) => {
      t0 ??= ts;
      const p = Math.min(1, (ts - t0) / 900);
      setV(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{fmt(v)}</>;
}

// center-crop to a square and shrink, so uploads are small and fast
async function squarePhoto(file, size = 512) {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const c = document.createElement("canvas");
  c.width = c.height = Math.min(size, side);
  c.getContext("2d").drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Could not read image"))), "image/jpeg", 0.88));
}

const showTime = (b) => {
  const d = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(b.show_date || ""));
  const h = /(\d{1,2}):(\d{2})/.exec(String(b.start_time || ""));
  if (!d) return new Date(0);
  return new Date(+d[1], +d[2] - 1, +d[3], h ? +h[1] : 0, h ? +h[2] : 0);
};
const live = (b) => b.status === "CONFIRMED" || b.status === "PENDING";

function Pill({ s }) {
  const { t } = useLanguage();
  if (s === "CONFIRMED") return <span className="pf-pill ok">{t("Confirmed", "បានបញ្ជាក់")}</span>;
  if (s === "PENDING") return <span className="pf-pill wait">{t("Awaiting payment", "រង់ចាំការទូទាត់")}</span>;
  if (s === "CANCELLED") return <span className="pf-pill off">{t("Cancelled", "បានបោះបង់")}</span>;
  return <span className="pf-pill off">{s}</span>;
}

function Poster({ src, alt }) {
  return src ? <img src={src} alt={alt} /> : <div className="ph" />;
}

export default function Profile() {
  const { t, isKhmer } = useLanguage();
  const { user, logout, isManager, updateProfile, refreshUser, saveUser } = useAuth();
  const [mem, setMem] = useState(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const fileRef = useRef(null);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") || "overview";
  const setTab = (k) => setParams(k === "overview" ? {} : { tab: k }, { replace: true });

  const [bookings, setBookings] = useState(null);
  const [favs, setFavs] = useState(null);
  const [error, setError] = useState("");
  const [seg, setSeg] = useState("upcoming");

  const loadBookings = () => BookingsAPI.mine().then(setBookings).catch((e) => setError(e.message));
  const loadFavs = () => FavoritesAPI.list().then(setFavs).catch((e) => setError(e.message));

  useEffect(() => {
    if (!user || isManager) return;
    loadBookings();
    loadFavs();
    AuthAPI.membership().then(setMem).catch(() => {});
    refreshUser(); // picks up "member since" for older logins
  }, [user?.id]);

  const data = useMemo(() => {
    const now = new Date();
    const list = bookings || [];
    const upcoming = list.filter((b) => live(b) && showTime(b) >= now).sort((a, b) => showTime(a) - showTime(b));
    const past = list.filter((b) => b.status === "CONFIRMED" && showTime(b) < now);
    const cancelled = list.filter((b) => b.status === "CANCELLED");
    const spent = list.filter((b) => b.status === "CONFIRMED").reduce((s, b) => s + Number(b.total_price || 0), 0);
    return {
      upcoming, past, cancelled, spent,
      tickets: list.filter((b) => b.status === "CONFIRMED").length,
    };
  }, [bookings]);

  const tierKey = mem?.tier || "ROOKIE";
  const ui = TIER_UI[tierKey];
  const xp = mem?.xp ?? 0;
  const next = mem?.next || null;
  const curAt = mem ? mem.tiers.find((x) => x.key === tierKey).at : 0;
  const tierPct = next ? Math.max(0, Math.min(100, ((xp - curAt) / (next.at - curAt)) * 100)) : 100;

  if (!user) return <Navigate to="/Login" replace />;
  if (isManager) return <Navigate to="/manager" replace />;

  const cancel = async (id) => {
    if (!confirm(t("Cancel this booking? Seats will be released.", "បោះបង់ការកក់នេះ?"))) return;
    try { await BookingsAPI.cancel(id); loadBookings(); } catch (e) { alert(e.message); }
  };
  const removeFav = async (id) => {
    try {
      await FavoritesAPI.remove(id);
      setFavs((c) => c.filter((m) => m.id !== id));
      window.dispatchEvent(new Event("favorites-change"));
    } catch (e) { alert(e.message); }
  };

  const pickPhoto = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setPhotoBusy(true); setError("");
    try { saveUser(await AuthAPI.uploadAvatar(await squarePhoto(file))); }
    catch (err) { setError(err.message); }
    setPhotoBusy(false);
  };
  const dropPhoto = async () => {
    setPhotoBusy(true);
    try { saveUser(await AuthAPI.removeAvatar()); } catch (err) { setError(err.message); }
    setPhotoBusy(false);
  };

  const display = user.fullName || user.username;
  const since = user.createdAt ? fmtDate(String(user.createdAt).slice(0, 10), isKhmer) : null;

  const tabs = [
    { k: "overview", label: t("Overview", "ទិដ្ឋភាពទូទៅ"), icon: <LayoutGrid size={16} /> },
    { k: "tickets", label: t("Tickets", "សំបុត្រ"), icon: <Ticket size={16} />, n: data.upcoming.length },
    { k: "membership", label: t("Membership", "សមាជិកភាព"), icon: <Crown size={16} /> },
    { k: "favorites", label: t("Favorites", "ចំណូលចិត្ត"), icon: <Heart size={16} />, n: favs?.length },
    { k: "settings", label: t("Settings", "ការកំណត់"), icon: <Settings size={16} /> },
  ];

  /* ---------- ticket card ---------- */
  const TicketCard = ({ b }) => {
    const off = b.status === "CANCELLED";
    return (
      <article className={`pf-ticket pf-box pf-cut-sm ${off ? "off" : ""}`}>
        <Poster src={b.poster_url} alt={b.title} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", gap: 8, justifyContent: "space-between", alignItems: "flex-start" }}>
            <h3>{b.title}</h3>
            <Pill s={b.status} />
          </div>
          <p className="pf-meta">
            <b>{fmtDate(b.show_date, isKhmer)}</b> · <b>{b.start_time}</b>
            <br />
            {b.cinema} · {b.hall_name}
          </p>
          <div className="pf-foot">
            <span className="pf-ref">{b.booking_ref} · ${Number(b.total_price).toFixed(2)}</span>
            <Link to={`/ticket/${b.booking_id}`} className="pf-btn main">
              <Ticket size={15} /> {t("Ticket", "សំបុត្រ")}
            </Link>
            {live(b) && showTime(b) >= new Date() && (
              <button className="pf-btn ghost" onClick={() => cancel(b.booking_id)}>
                <XCircle size={15} /> {t("Cancel", "បោះបង់")}
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  const loading = !bookings;
  const spin = <div className="pf-empty"><Loader2 className="animate-spin" style={{ margin: "0 auto" }} /></div>;

  /* ---------- tabs content ---------- */
  const overview = loading ? spin : (
    <div className="pf-grid2 two">
      <div>
        <h2 className="pf-h2">{t("Next screening", "ការបញ្ចាំងបន្ទាប់")}</h2>
        {data.upcoming[0] ? (() => {
          const b = data.upcoming[0];
          const mins = Math.max(0, Math.round((showTime(b) - new Date()) / 60000));
          const days = Math.floor(mins / 1440), hrs = Math.floor((mins % 1440) / 60);
          return (
            <div className="pf-next pf-box pf-cut">
              <Poster src={b.poster_url} alt={b.title} />
              <div style={{ minWidth: 0 }}>
                <p className="pf-mono">// {t("Incoming", "ជិតមកដល់")}</p>
                <h3>{b.title}</h3>
                <p className="pf-meta">
                  <b>{fmtDate(b.show_date, isKhmer)}</b> · <b>{b.start_time}</b><br />
                  {b.cinema} · {b.hall_name}
                </p>
                <p className="pf-count">
                  ⏱ {days > 0 ? `${days}${t("d", "ថ្ងៃ")} ` : ""}{hrs}{t("h", "ម៉ោង")} {t("to go", "ទៀត")}
                </p>
                <div className="pf-foot">
                  <Link to={`/ticket/${b.booking_id}`} className="pf-btn main"><Ticket size={15} /> {t("Open ticket", "បើកសំបុត្រ")}</Link>
                </div>
              </div>
            </div>
          );
        })() : (
          <div className="pf-empty pf-box pf-cut">
            <p>{t("No upcoming screenings. Time to pick a movie.", "មិនមានការបញ្ចាំងខាងមុខទេ។ ជ្រើសរើសភាពយន្តមួយ។")}</p>
            <Link to="/" className="pf-btn main">{t("Browse movies", "រកភាពយន្ត")}</Link>
          </div>
        )}
      </div>
      <div>
        <h2 className="pf-h2">{t("Recent activity", "សកម្មភាពថ្មីៗ")}</h2>
        {(bookings || []).slice(0, 3).length === 0 ? (
          <div className="pf-empty pf-box pf-cut-sm"><p>{t("Nothing yet.", "មិនទាន់មានទេ។")}</p></div>
        ) : (
          (bookings || []).slice(0, 3).map((b) => (
            <Link key={b.booking_id} to={`/ticket/${b.booking_id}`} className="pf-box pf-cut-sm" style={{ display: "flex", gap: 10, padding: 10, marginBottom: 10, textDecoration: "none", color: "#fff", alignItems: "center" }}>
              <div style={{ width: 40, height: 56, flex: "none" }}><Poster src={b.poster_url} alt="" /></div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontWeight: 800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{b.title}</div>
                <div className="pf-meta" style={{ margin: 0 }}>{fmtDate(b.show_date, isKhmer)} · {b.start_time}</div>
              </div>
              <Pill s={b.status} />
            </Link>
          ))
        )}
      </div>
    </div>
  );

  const segs = [
    ["upcoming", t("Upcoming", "ខាងមុខ"), data.upcoming],
    ["past", t("Watched", "បានមើល"), data.past],
    ["cancelled", t("Cancelled", "បានបោះបង់"), data.cancelled],
  ];
  const shown = (segs.find((x) => x[0] === seg) || segs[0])[2];
  const tickets = loading ? spin : (
    <>
      <div className="pf-seg" role="tablist">
        {segs.map(([k, label, arr]) => (
          <button key={k} className={seg === k ? "on" : ""} onClick={() => setSeg(k)}>{label} ({arr.length})</button>
        ))}
      </div>
      {shown.length === 0 ? (
        <div className="pf-empty pf-box pf-cut">
          <p>{t("Nothing here.", "គ្មានអ្វីនៅទីនេះទេ។")}</p>
          {seg === "upcoming" && <Link to="/" className="pf-btn main">{t("Book a movie", "កក់ភាពយន្ត")}</Link>}
        </div>
      ) : shown.map((b) => <TicketCard key={b.booking_id} b={b} />)}
    </>
  );

  const favorites = !favs ? spin : favs.length === 0 ? (
    <div className="pf-empty pf-box pf-cut">
      <p>{t("No favorites yet. Tap the heart on a movie to save it.", "មិនទាន់មានចំណូលចិត្តទេ។ ចុចបេះដូងលើភាពយន្តដើម្បីរក្សាទុក។")}</p>
      <Link to="/" className="pf-btn main">{t("Browse movies", "រកភាពយន្ត")}</Link>
    </div>
  ) : (
    <div className="pf-favs">
      {favs.map((m) => (
        <div key={m.id} className="pf-fav pf-cut-sm">
          <Link to={`/Detail/${m.id}`} style={{ color: "#fff", textDecoration: "none" }}>
            <Poster src={m.poster} alt={m.title} />
            <div className="t">{isKhmer && m.titleKm ? m.titleKm : m.title}</div>
          </Link>
          <button className="x" onClick={() => removeFav(m.id)} title={t("Remove", "លុប")} aria-label="Remove"><X size={16} /></button>
        </div>
      ))}
    </div>
  );

  const settings = (
    <div className="pf-grid2 two">
      <ProfileForm user={user} updateProfile={updateProfile} t={t} />
      <div style={{ display: "grid", gap: 14, alignContent: "start" }}>
        {user.hasPassword && <PasswordForm t={t} />}
        <div className="pf-form pf-box pf-cut">
          <h2 className="pf-h2">{t("Session", "សម័យ")}</h2>
          <button className="pf-btn danger" onClick={() => { logout(); navigate("/"); }}>
            <LogOut size={15} /> {t("Log out", "ចេញ")}
          </button>
        </div>
        <DeleteAccount t={t} onDeleted={() => { logout(); navigate("/"); }} />
      </div>
    </div>
  );

  return (
    <div className="pf-page">
      <div className="pf-wrap">
        {/* ID card */}
        <section className="pf-id pf-box pf-cut">
          <div className="pf-avatar-wrap">
            <div className="pf-avatar">
              {user.avatarUrl ? <img src={assetUrl(user.avatarUrl)} alt="" /> : display.trim().charAt(0).toUpperCase()}
              {photoBusy && <span className="pf-avatar-busy"><Loader2 className="animate-spin" /></span>}
            </div>
            <button className="pf-cam" onClick={() => fileRef.current?.click()} title={t("Change photo", "ប្តូររូបភាព")} aria-label="Change photo" disabled={photoBusy}>
              <Camera size={16} />
            </button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pickPhoto} />
            {user.avatarUrl && (
              <button className="pf-rmphoto" onClick={dropPhoto} disabled={photoBusy}>{t("Remove photo", "លុបរូបភាព")}</button>
            )}
          </div>
          <div style={{ minWidth: 0 }}>
            <p className="pf-mono">// {t("Citizen ID", "អត្តសញ្ញាណ")}</p>
            <h1 className="pf-name">{display}</h1>
            <div className="pf-user">@{user.username}</div>
            <div className="pf-chips">
              {user.phone && (
                <span className="pf-chip ok"><BadgeCheck size={14} /> {user.phone}</span>
              )}
              {since && <span className="pf-chip">{t("Member since", "សមាជិកតាំងពី")} {since}</span>}
            </div>
          </div>
          <button className="pf-tier pf-cut-sm" onClick={() => setTab("membership")} style={{ textAlign: "left", border: 0, color: "#fff", cursor: "pointer" }}>
            <p className="pf-mono" style={{ color: "#9aa3b5" }}>{t("Rank", "ឋានន្តរស័ក្តិ")}</p>
            <div className="pf-tier-name" style={{ color: ui.color, textShadow: `0 0 14px ${ui.color}` }}>
              {isKhmer ? ui.km : tierKey}
            </div>
            <div className="pf-bar"><i style={{ width: `${tierPct}%` }} /></div>
            <small>
              {next
                ? t(`${next.at - xp} XP to ${next.key}`, `ត្រូវការ ${next.at - xp} XP ដើម្បីដល់ ${next.key}`)
                : t("Max rank reached", "ឋានន្តរស័ក្តិខ្ពស់បំផុត")}
              {" · "}{xp} XP
            </small>
          </button>
        </section>

        {/* stats */}
        <div className="pf-stats">
          {[
            [data.tickets, (n) => String(Math.round(n)), t("Tickets", "សំបុត្រ")],
            [data.upcoming.length, (n) => String(Math.round(n)), t("Upcoming", "ខាងមុខ")],
            [data.spent, (n) => `$${n.toFixed(2)}`, t("Spent", "បានចំណាយ")],
            [favs ? favs.length : null, (n) => String(Math.round(n)), t("Favorites", "ចំណូលចិត្ត")],
          ].map(([v, fmt, l]) => (
            <div key={l} className="pf-stat pf-box pf-cut-sm">
              <b>{v === null ? "–" : <CountUp to={v} fmt={fmt} />}</b>
              <span>{l}</span>
            </div>
          ))}
        </div>

        {/* tabs */}
        <div className="pf-tabs" role="tablist">
          {tabs.map((x) => (
            <button key={x.k} role="tab" aria-selected={tab === x.k} className={`pf-tab ${tab === x.k ? "on" : ""}`} onClick={() => setTab(x.k)}>
              {x.icon} {x.label} {x.n > 0 && <em>{x.n}</em>}
            </button>
          ))}
        </div>

        {error && <p className="pf-msg err">{error}</p>}
        <div key={tab} className="pf-fade">
        {tab === "tickets" ? tickets : tab === "membership" ? (
          <MembershipTab t={t} isKhmer={isKhmer} mem={mem} ui={ui} tierKey={tierKey} xp={xp} next={next} tierPct={tierPct}
            display={display} history={data.past.concat(bookings ? bookings.filter((b) => b.status === "CONFIRMED" && showTime(b) >= new Date()) : [])} loading={loading} />
        ) : tab === "favorites" ? favorites : tab === "settings" ? settings : overview}
        </div>
      </div>
    </div>
  );
}

function ProfileForm({ user, updateProfile, t }) {
  const [f, setF] = useState({ fullName: user.fullName || "", username: user.username, email: user.email || "" });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const canAddEmail = !user.email;
  const dirty = f.fullName !== (user.fullName || "") || f.username !== user.username || (canAddEmail && f.email);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      await updateProfile({ fullName: f.fullName, username: f.username, ...(canAddEmail && f.email ? { email: f.email } : {}) });
      setMsg({ ok: true, text: t("Saved.", "បានរក្សាទុក។") });
    } catch (err) { setMsg({ ok: false, text: err.message }); }
    setBusy(false);
  };

  return (
    <form className="pf-form pf-box pf-cut" onSubmit={save}>
      <h2 className="pf-h2">{t("Your details", "ព័ត៌មានរបស់អ្នក")}</h2>
      {msg && <p className={`pf-msg ${msg.ok ? "ok" : "err"}`}>{msg.text}</p>}
      <div className="pf-two">
        <div className="pf-field">
          <label>{t("Display name", "ឈ្មោះបង្ហាញ")}</label>
          <input className="pf-input" value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} placeholder={t("Your full name", "ឈ្មោះពេញ")} maxLength={80} />
        </div>
        <div className="pf-field">
          <label>{t("Username", "ឈ្មោះអ្នកប្រើប្រាស់")}</label>
          <input className="pf-input" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} required minLength={3} maxLength={30} />
        </div>
      </div>
      <div className="pf-two">
        <div className="pf-field">
          <label>{t("Phone number", "លេខទូរស័ព្ទ")}</label>
          <input className="pf-input" value={user.phone || "—"} readOnly />
          <div className="pf-help"><Lock size={11} style={{ display: "inline", verticalAlign: "-1px" }} /> {t("Verified by SMS. It's your login, so it can't be edited.", "បានផ្ទៀងផ្ទាត់ដោយ SMS។ វាជាគណនីចូលរបស់អ្នក មិនអាចកែបានទេ។")}</div>
        </div>
        <div className="pf-field">
          <label>{t("Email", "អ៊ីមែល")}</label>
          <input className="pf-input" type="email" value={f.email} readOnly={!canAddEmail} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder={t("Add an email (optional)", "បន្ថែមអ៊ីមែល (ស្រេចចិត្ត)")} />
          <div className="pf-help">{canAddEmail ? t("You can add it once. It can't be changed afterwards.", "អាចបន្ថែមបានម្តង ហើយមិនអាចកែបានទៀតទេ។") : t("Can't be changed.", "មិនអាចកែបានទេ។")}</div>
        </div>
      </div>
      <button className="pf-btn main" disabled={busy || !dirty}>{busy ? "…" : t("Save changes", "រក្សាទុក")}</button>
    </form>
  );
}

function PasswordForm({ t }) {
  const [f, setF] = useState({ current: "", next: "" });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      await AuthAPI.changePassword(f.current, f.next);
      setF({ current: "", next: "" });
      setMsg({ ok: true, text: t("Password updated.", "បានប្តូរពាក្យសម្ងាត់។") });
    } catch (err) { setMsg({ ok: false, text: err.message }); }
    setBusy(false);
  };
  return (
    <form className="pf-form pf-box pf-cut" onSubmit={save}>
      <h2 className="pf-h2">{t("Password", "ពាក្យសម្ងាត់")}</h2>
      {msg && <p className={`pf-msg ${msg.ok ? "ok" : "err"}`}>{msg.text}</p>}
      <div className="pf-field">
        <label>{t("Current password", "ពាក្យសម្ងាត់បច្ចុប្បន្ន")}</label>
        <input className="pf-input" type="password" autoComplete="current-password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} required />
      </div>
      <div className="pf-field">
        <label>{t("New password", "ពាក្យសម្ងាត់ថ្មី")}</label>
        <input className="pf-input" type="password" autoComplete="new-password" minLength={6} value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} required />
      </div>
      <button className="pf-btn cyan" disabled={busy}>{busy ? "…" : t("Update password", "ប្តូរពាក្យសម្ងាត់")}</button>
    </form>
  );
}

function DeleteAccount({ t, onDeleted }) {
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try { await AuthAPI.deleteMe(); onDeleted(); }
    catch (x) { setErr(x.message); setBusy(false); }
  };
  return (
    <div className="pf-form pf-box pf-cut pf-danger">
      <h2 className="pf-h2" style={{ color: "#ff6b76" }}>{t("Danger zone", "តំបន់គ្រោះថ្នាក់")}</h2>
      {!open ? (
        <>
          <p className="pf-help" style={{ marginBottom: 12 }}>
            {t("Permanently delete your account and personal data.", "លុបគណនី និងទិន្នន័យផ្ទាល់ខ្លួនរបស់អ្នកជាអចិន្ត្រៃយ៍។")}
          </p>
          <button className="pf-btn danger" onClick={() => setOpen(true)}>
            <Trash2 size={15} /> {t("Delete account", "លុបគណនី")}
          </button>
        </>
      ) : (
        <form onSubmit={go}>
          <ul className="pf-help" style={{ margin: "0 0 12px", paddingLeft: 18, lineHeight: 1.6 }}>
            <li>{t("Upcoming and unpaid bookings are cancelled and the seats are released.", "ការកក់ខាងមុខ និងមិនទាន់បង់ត្រូវបានបោះបង់ ហើយកៅអីត្រូវបានដោះលែង។")}</li>
            <li>{t("Your name, phone, email, favorites, reviews and messages are erased.", "ឈ្មោះ លេខទូរស័ព្ទ អ៊ីមែល ចំណូលចិត្ត ការវាយតម្លៃ និងសារ ត្រូវបានលុប។")}</li>
            <li>{t("Past tickets stay as anonymous sales records.", "សំបុត្រពីមុនត្រូវបានរក្សាទុកជាកំណត់ត្រាលក់អនាមិក។")}</li>
            <li>{t("This can't be undone.", "មិនអាចត្រឡប់វិញបានទេ។")}</li>
          </ul>
          {err && <p className="pf-msg err">{err}</p>}
          <div className="pf-field">
            <label>{t("Type DELETE to confirm", "វាយ DELETE ដើម្បីបញ្ជាក់")}</label>
            <input className="pf-input" value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" placeholder="DELETE" />
          </div>
          <div className="pf-foot">
            <button className="pf-btn danger" disabled={busy || word !== "DELETE"}>
              <Trash2 size={15} /> {busy ? "…" : t("Delete forever", "លុបជាអចិន្ត្រៃយ៍")}
            </button>
            <button type="button" className="pf-btn ghost" onClick={() => { setOpen(false); setWord(""); setErr(""); }}>
              {t("Keep my account", "រក្សាគណនី")}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function MembershipTab({ t, isKhmer, mem, ui, tierKey, xp, next, tierPct, display, history, loading }) {
  if (!mem) return <div className="pf-empty"><Loader2 className="animate-spin" style={{ margin: "0 auto" }} /></div>;
  const idx = mem.tiers.findIndex((x) => x.key === tierKey);
  const rows = [...history].sort((a, b) => showTime(b) - showTime(a));
  return (
    <div className="pf-mem">
      {/* member card + current perk */}
      <section className="pf-mem-top">
        <div className="pf-mcard" style={{ "--tc": ui.color }}>
          <div className="pf-mcard-in">
            <div className="pf-mcard-row">
              <span className="pf-mono" style={{ color: "#fff" }}>CYBERPUNK CINEMA</span>
              <span className="pf-chipic" />
            </div>
            <div className="pf-mcard-tier" style={{ color: ui.color }}>{isKhmer ? ui.km : tierKey}</div>
            <div className="pf-mcard-no">{mem.memberNo}</div>
            <div className="pf-mcard-row" style={{ alignItems: "flex-end" }}>
              <span className="pf-mcard-name">{display}</span>
              <span className="pf-mono" style={{ color: ui.color }}>● {t("ACTIVE", "សកម្ម")}</span>
            </div>
          </div>
        </div>

        <div className="pf-perk pf-box pf-cut">
          <p className="pf-mono">// {t("Your perk", "ប្រយោជន៍របស់អ្នក")}</p>
          <div className="pf-perk-big" style={{ color: ui.color }}>{mem.pct > 0 ? `${mem.pct}%` : "—"}</div>
          <p className="pf-meta" style={{ margin: 0 }}>
            {mem.pct > 0
              ? t("off every booking, applied automatically at checkout. No code needed.", "បញ្ចុះតម្លៃគ្រប់ការកក់ ដោយស្វ័យប្រវត្តិពេលទូទាត់។ មិនចាំបាច់ប្រើកូដទេ។")
              : t("Rank up to unlock automatic discounts.", "ឡើងឋានន្តរស័ក្តិដើម្បីទទួលបានការបញ្ចុះតម្លៃស្វ័យប្រវត្តិ។")}
          </p>
          <div className="pf-bar" style={{ marginTop: 16 }}><i style={{ width: `${tierPct}%` }} /></div>
          <small style={{ color: "#9aa3b5", fontSize: 12 }}>
            {next
              ? t(`${next.at - xp} XP to ${next.key} (${next.pct}% off)`, `ត្រូវការ ${next.at - xp} XP ដើម្បីដល់ ${next.key} (បញ្ចុះ ${next.pct}%)`)
              : t("You're at the top rank. Respect.", "អ្នកនៅឋានន្តរស័ក្តិខ្ពស់បំផុត។")}
          </small>
          <div className="pf-foot" style={{ marginTop: 16 }}>
            <Link to="/" className="pf-btn main"><Ticket size={15} /> {t("Book a movie", "កក់ភាពយន្ត")}</Link>
          </div>
        </div>
      </section>

      {/* how it works */}
      <h2 className="pf-h2" style={{ marginTop: 26 }}>{t("How it works", "របៀបដំណើរការ")}</h2>
      <div className="pf-steps">
        {[
          ["01", t("Book tickets", "កក់សំបុត្រ"), t("Pay for a movie as usual.", "ទូទាត់សំបុត្រដូចធម្មតា។")],
          ["02", t("Earn XP", "ទទួល XP"), t("1 XP for every $1 on confirmed bookings.", "១ XP រាល់ $1 លើការកក់ដែលបានបញ្ជាក់។")],
          ["03", t("Rank up", "ឡើងឋានន្តរស័ក្តិ"), t("A higher rank means a bigger automatic discount.", "ឋានន្តរស័ក្តិខ្ពស់ = បញ្ចុះតម្លៃស្វ័យប្រវត្តិច្រើនជាង។")],
        ].map(([n, h, d]) => (
          <div key={n} className="pf-step pf-box pf-cut-sm"><b>{n}</b><h3>{h}</h3><p>{d}</p></div>
        ))}
      </div>

      {/* rank ladder = member benefits */}
      <h2 className="pf-h2" style={{ marginTop: 26 }}>{t("Member benefits", "ប្រយោជន៍សមាជិក")}</h2>
      <div className="pf-ladder">
        {mem.tiers.map((x, i) => {
          const u = TIER_UI[x.key];
          const state = i < idx ? "done" : i === idx ? "now" : "lock";
          return (
            <div key={x.key} className={`pf-rank ${state}`} style={{ "--tc": u.color }}>
              <span className="pf-rank-tag">
                {state === "now" ? t("YOU ARE HERE", "អ្នកនៅទីនេះ") : state === "done" ? t("UNLOCKED", "បានដោះសោ") : <><Lock size={11} /> {t("LOCKED", "ចាក់សោ")}</>}
              </span>
              <h3 style={{ color: u.color }}>{isKhmer ? u.km : x.key}</h3>
              <div className="pf-rank-pct">{x.pct > 0 ? `${x.pct}%` : "—"}</div>
              <p>{x.pct > 0 ? t("off every booking", "បញ្ចុះគ្រប់ការកក់") : t("Starting rank", "ឋានន្តរស័ក្តិចាប់ផ្តើម")}</p>
              <small>{x.at} XP</small>
            </div>
          );
        })}
      </div>

      {/* purchase history */}
      <h2 className="pf-h2" style={{ marginTop: 26 }}>{t("Purchase history", "ប្រវត្តិទិញ")}</h2>
      {loading ? null : rows.length === 0 ? (
        <div className="pf-empty pf-box pf-cut">
          <svg width="84" height="60" viewBox="0 0 84 60" style={{ margin: "0 auto 10px", display: "block" }} aria-hidden="true">
            <rect x="8" y="14" width="68" height="34" fill="none" stroke="#05d9e8" strokeWidth="2" />
            <path d="M8 26h68" stroke="#e11d2e" strokeWidth="2" strokeDasharray="4 3" />
            <circle cx="42" cy="38" r="4" fill="#f9f002" />
          </svg>
          <p>{t("No purchases yet. Your first ticket starts the XP.", "មិនទាន់មានការទិញទេ។ សំបុត្រដំបូងចាប់ផ្តើម XP។")}</p>
        </div>
      ) : (
        <div className="pf-hist pf-box pf-cut">
          {rows.map((b) => (
            <Link key={b.booking_id} to={`/ticket/${b.booking_id}`} className="pf-hrow">
              <div style={{ minWidth: 0 }}>
                <b>{b.title}</b>
                <span>{fmtDate(b.show_date, isKhmer)} · {b.cinema}</span>
              </div>
              <span className="pf-ref">{b.booking_ref}</span>
              <em>${Number(b.total_price).toFixed(2)}</em>
              <i>+{Math.floor(Number(b.total_price))} XP</i>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
