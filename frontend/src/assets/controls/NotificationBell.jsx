import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Megaphone, MessageSquare, Receipt, BellOff } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { NotificationsAPI } from "../../api/client";
import "./notifications.css";

const ICON = { order: Receipt, message: MessageSquare, announcement: Megaphone };

function ago(iso, t) {
  if (!iso) return "";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return t("just now", "អម្បាញ់មិញ");
  if (s < 3600) return `${Math.floor(s / 60)}${t("m ago", " នាទីមុន")}`;
  if (s < 86400) return `${Math.floor(s / 3600)}${t("h ago", " ម៉ោងមុន")}`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}${t("d ago", " ថ្ងៃមុន")}`;
  return new Date(iso).toLocaleDateString();
}

export default function NotificationBell() {
  const { t, isKhmer } = useLanguage();
  const { user, isManager } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState(null);
  const [ring, setRing] = useState(false);
  const [freshSince, setFreshSince] = useState(0); // highlight window while the panel is open
  const box = useRef(null);
  const prevUnread = useRef(0);

  const key = user ? `lotus_notif_seen_${user.id}` : null;
  const [seen, setSeen] = useState(() => (key ? Number(localStorage.getItem(key)) || 0 : 0));
  useEffect(() => {
    setSeen(key ? Number(localStorage.getItem(key)) || 0 : 0);
    setItems([]);
  }, [key]);

  const load = useCallback(() => {
    if (!user || document.visibilityState !== "visible") return;
    NotificationsAPI.list().then((r) => setItems(r.items || [])).catch(() => {});
  }, [user?.id]);

  useEffect(() => {
    if (!user) return;
    load();
    const id = setInterval(load, 20000);
    return () => clearInterval(id);
  }, [load]);

  const isNew = (it, since) => !it.read && it.type !== "announcement" && it.at && new Date(it.at).getTime() > since;
  const unread = useMemo(() => items.filter((it) => isNew(it, seen)).length, [items, seen]);

  // ring the bell when something new arrives
  useEffect(() => {
    if (unread > prevUnread.current) {
      setRing(true);
      const id = setTimeout(() => setRing(false), 1400);
      prevUnread.current = unread;
      return () => clearTimeout(id);
    }
    prevUnread.current = unread;
  }, [unread]);

  // close on outside click / Esc
  useEffect(() => {
    if (!open) return;
    const away = (e) => { if (box.current && !box.current.contains(e.target)) close(); };
    const esc = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  if (!user) return null;

  const tabs = isManager
    ? [{ k: "message", label: t("Messages", "សារ") }, { k: "order", label: t("Orders", "ការកក់") }]
    : [{ k: "order", label: t("Orders", "ការកក់") }, { k: "message", label: t("Messages", "សារ") }, { k: "announcement", label: t("News", "ព័ត៌មាន") }];
  const current = tab || tabs[0].k;
  const shown = items.filter((i) => i.type === current);
  const countFor = (k) => items.filter((i) => i.type === k && isNew(i, seen)).length;

  const openPanel = () => {
    setFreshSince(seen);
    setOpen(true);
    load();
    // jump to a tab that has something new
    const first = tabs.find((x) => countFor(x.k) > 0);
    if (first) setTab(first.k);
    const now = Date.now();
    localStorage.setItem(key, String(now));
    setSeen(now);
  };
  function close() { setOpen(false); }

  const go = (it) => {
    close();
    navigate(it.link);
  };

  const title = (it) => {
    if (it.type === "announcement") return isKhmer && it.titleKm ? it.titleKm : it.title;
    if (it.type === "message") return isManager ? `${it.title}` : t("Support replied", "ផ្នែកជំនួយបានឆ្លើយតប");
    if (isManager) return `${t("New booking", "ការកក់ថ្មី")} · ${it.title}`;
    if (it.status === "CANCELLED") return t("Booking cancelled", "ការកក់ត្រូវបានបោះបង់");
    if (it.status === "PENDING") return t("Awaiting payment", "រង់ចាំការទូទាត់");
    return t("Booking confirmed", "ការកក់ត្រូវបានបញ្ជាក់");
  };
  const body = (it) => {
    if (it.type === "announcement") return (isKhmer && it.bodyKm ? it.bodyKm : it.body) || it.big;
    if (it.type === "order" && !isManager) return `${it.title} · ${it.body}`;
    return it.body;
  };

  return (
    <div className="nb-root" ref={box}>
      <button
        className={`nb-btn ${open ? "on" : ""} ${ring ? "ring" : ""}`}
        onClick={() => (open ? close() : openPanel())}
        aria-label={t("Notifications", "ការជូនដំណឹង")}
        aria-expanded={open}
        title={t("Notifications", "ការជូនដំណឹង")}
      >
        <Bell size={17} />
        {unread > 0 && <span className="nb-badge">{unread > 9 ? "9+" : unread}</span>}
      </button>

      {open && (
        <div className="nb-panel" role="dialog" aria-label="Notifications">
          <div className="nb-head">
            <span className="nb-mono">// {t("NOTIFICATIONS", "ការជូនដំណឹង")}</span>
            <span className="nb-role">{isManager ? t("MANAGER", "អ្នកគ្រប់គ្រង") : t("CITIZEN", "អតិថិជន")}</span>
          </div>

          <div className="nb-tabs">
            {tabs.map((x) => {
              const n = items.filter((i) => i.type === x.k && isNew(i, freshSince)).length;
              return (
                <button key={x.k} className={current === x.k ? "on" : ""} onClick={() => setTab(x.k)}>
                  {x.label}{n > 0 && <em>{n}</em>}
                </button>
              );
            })}
          </div>

          <div className="nb-list">
            {shown.length === 0 ? (
              <div className="nb-empty">
                <BellOff size={26} />
                <p>{t("All quiet. Nothing here yet.", "មិនទាន់មានអ្វីនៅទីនេះទេ។")}</p>
              </div>
            ) : (
              shown.map((it, i) => {
                const Icon = ICON[it.type] || Bell;
                const fresh = isNew(it, freshSince);
                return (
                  <button key={it.id} className={`nb-item ${fresh ? "fresh" : ""}`} style={{ animationDelay: `${i * 45}ms` }} onClick={() => go(it)}>
                    <span className={`nb-ico ${it.type} ${it.status || ""}`}><Icon size={18} /></span>
                    <span className="nb-txt">
                      <b>{title(it)}{fresh && <i>{t("NEW", "ថ្មី")}</i>}</b>
                      <small>{ago(it.at, t)}</small>
                      <span>{body(it)}</span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
