import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2, Ticket, XCircle } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { BookingsAPI } from "../../api/client";
import CyberBackground from "./CyberBackground";
import { fmtDate } from "./account/dateFmt";
import "./account/account.css";

export default function MyBookings() {
  const { t, isKhmer } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("ALL");

  const load = () => BookingsAPI.mine().then(setRows).catch((e) => setError(e.message));

  useEffect(() => {
    if (!user) {
      navigate("/Login");
      return;
    }
    load();
  }, [user]);

  const cancel = async (id) => {
    if (!confirm(t("Cancel this booking? Seats will be released.", "បោះបង់ការកក់នេះ?"))) return;
    try {
      await BookingsAPI.cancel(id);
      load();
    } catch (e) {
      alert(e.message);
    }
  };

  const counts = useMemo(() => {
    const list = rows || [];
    return {
      ALL: list.length,
      CONFIRMED: list.filter((b) => b.status === "CONFIRMED" || b.status === "PENDING").length,
      CANCELLED: list.filter((b) => b.status === "CANCELLED").length,
    };
  }, [rows]);

  const shown = useMemo(() => {
    const list = rows || [];
    if (tab === "ALL") return list;
    if (tab === "CONFIRMED") return list.filter((b) => b.status === "CONFIRMED" || b.status === "PENDING");
    return list.filter((b) => b.status === tab);
  }, [rows, tab]);

  const tabs = [
    { key: "ALL", label: t("All", "ទាំងអស់") },
    { key: "CONFIRMED", label: t("Active", "សកម្ម") },
    { key: "CANCELLED", label: t("Cancelled", "បានបោះបង់") },
  ];

  const statusPill = (s) =>
    s === "CONFIRMED" ? (
      <span className="ac-pill ac-pill-ok">{t("Confirmed", "បានបញ្ជាក់")}</span>
    ) : s === "CANCELLED" ? (
      <span className="ac-pill ac-pill-off">{t("Cancelled", "បានបោះបង់")}</span>
    ) : s === "PENDING" ? (
      <span className="ac-pill ac-pill-wait">{t("Awaiting payment", "រង់ចាំការទូទាត់")}</span>
    ) : (
      <span className="ac-pill ac-pill-wait">{s}</span>
    );

  return (
    <div className="ac-page">
      <CyberBackground />
      <div className="ac-wrap">
        <div className="ac-head">
          <div>
            <p className="ac-mono">// {t("MY TICKETS", "សំបុត្ររបស់ខ្ញុំ")}</p>
            <h1 className="ac-title">{t("My Bookings", "ការកក់របស់ខ្ញុំ")}</h1>
          </div>
          <Link to="/" className="ac-btn ac-btn-cyan">
            {t("Book a movie", "កក់ភាពយន្ត")}
          </Link>
        </div>

        {error && <p className="ac-err">{error}</p>}

        {!rows ? (
          <div className="ac-spin"><Loader2 className="animate-spin" size={32} /></div>
        ) : rows.length === 0 ? (
          <div className="ac-empty">
            <p>{t("No bookings yet.", "មិនទាន់មានការកក់ទេ។")}</p>
            <Link to="/" className="ac-btn ac-btn-main">{t("Find a movie →", "រកភាពយន្ត →")}</Link>
          </div>
        ) : (
          <>
            <div className="ac-tabs" role="tablist">
              {tabs.map((x) => (
                <button
                  key={x.key}
                  role="tab"
                  aria-selected={tab === x.key}
                  className={`ac-tab ${tab === x.key ? "is-on" : ""}`}
                  onClick={() => setTab(x.key)}
                >
                  {x.label} <b>{counts[x.key]}</b>
                </button>
              ))}
            </div>

            {shown.length === 0 ? (
              <div className="ac-empty"><p>{t("Nothing here.", "គ្មានអ្វីនៅទីនេះទេ។")}</p></div>
            ) : (
              <div className="ac-list">
                {shown.map((b) => {
                  const off = b.status === "CANCELLED";
                  const live = b.status === "CONFIRMED" || b.status === "PENDING";
                  return (
                    <article key={b.booking_id} className={`ac-card ${off ? "is-off" : ""}`}>
                      {b.poster_url ? (
                        <img className="ac-poster" src={b.poster_url} alt={b.title} />
                      ) : (
                        <div className="ac-poster" />
                      )}
                      <div className="ac-card-main">
                        <div className="ac-card-top">
                          <h2 className="ac-card-title">{b.title}</h2>
                          {statusPill(b.status)}
                        </div>

                        <div className="ac-facts">
                          <div className="ac-fact is-key"><small>{t("Date", "កាលបរិច្ឆេទ")}</small><b>{fmtDate(b.show_date, isKhmer)}</b></div>
                          <div className="ac-fact is-key"><small>{t("Time", "ម៉ោង")}</small><b>{b.start_time}</b></div>
                          <div className="ac-fact"><small>{t("Cinema", "រោងកុន")}</small><b>{b.cinema}</b></div>
                          <div className="ac-fact"><small>{t("Hall", "សាល")}</small><b>{b.hall_name}</b></div>
                        </div>

                        <div className="ac-card-foot">
                          <span className="ac-ref">
                            {b.booking_ref}
                            <em>${Number(b.total_price).toFixed(2)}</em>
                          </span>
                          <div className="ac-actions">
                            <Link to={`/ticket/${b.booking_id}`} className="ac-btn ac-btn-main">
                              <Ticket size={16} /> {t("View ticket", "មើលសំបុត្រ")}
                            </Link>
                            {live && (
                              <button onClick={() => cancel(b.booking_id)} className="ac-btn ac-btn-ghost">
                                <XCircle size={16} /> {t("Cancel", "បោះបង់")}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
