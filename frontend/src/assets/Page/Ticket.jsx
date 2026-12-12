import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { QRCodeCanvas } from "qrcode.react";
import { Loader2, Printer, Star, ListChecks, Film } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { BookingsAPI } from "../../api/client";
import CyberBackground from "./CyberBackground";
import { fmtDate } from "./account/dateFmt";
import "./account/account.css";

export default function Ticket() {
  const { bookingId } = useParams();
  const { t, isKhmer } = useLanguage();
  const [b, setB] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    BookingsAPI.get(bookingId).then(setB).catch((e) => setError(e.message));
  }, [bookingId]);

  if (error)
    return (
      <div className="ac-page">
        <CyberBackground />
        <p className="ac-err">{error}</p>
      </div>
    );
  if (!b)
    return (
      <div className="ac-page">
        <CyberBackground />
        <div className="ac-spin"><Loader2 className="animate-spin" size={32} /></div>
      </div>
    );

  const seatList = b.seats.map((s) => `${s.seat_row}${s.seat_col}`);
  const primaryQR = b.seats[0]?.qr_code || b.booking_ref;
  const ok = b.status === "CONFIRMED";
  const cancelled = b.status === "CANCELLED";
  const pending = b.status === "PENDING";

  return (
    <div className="ac-page">
      <CyberBackground />
      <div className="ac-wrap" style={{ maxWidth: 560 }}>
        <div className="ac-ticket-wrap">
          <div className="ac-ticket">
            {/* ---------- top: movie + when + where ---------- */}
            <div className="ac-ticket-top">
              <div className="ac-brandbar">
                <span className="ac-brand">Cyberpunk<span>Cinema</span></span>
                <span className={`ac-pill ${ok ? "ac-pill-ok" : pending ? "ac-pill-wait" : "ac-pill-off"}`}>
                  {ok ? t("Confirmed", "បានបញ្ជាក់") : cancelled ? t("Cancelled", "បានបោះបង់") : pending ? t("Awaiting payment", "រង់ចាំការទូទាត់") : b.status}
                </span>
              </div>

              <div className="ac-movie">
                {b.poster_url ? <img src={b.poster_url} alt={b.title} /> : <Film size={48} />}
                <div>
                  <h1>{b.title}</h1>
                  {b.title_km && <p className="km">{b.title_km}</p>}
                  <p className="meta">
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                      <Star size={14} fill="currentColor" /> {b.rating}
                    </span>
                    <span>{b.runtime}</span>
                  </p>
                </div>
              </div>

              <div className="ac-when">
                <div><small>{t("Date", "កាលបរិច្ឆេទ")}</small><b>{fmtDate(b.show_date, isKhmer)}</b></div>
                <div><small>{t("Time", "ម៉ោង")}</small><b>{b.start_time}</b></div>
              </div>

              <div className="ac-info">
                <div><small>{t("Cinema", "រោងកុន")}</small><b>{b.cinema}</b></div>
                <div><small>{t("City", "ទីក្រុង")}</small><b>{b.city}</b></div>
                <div><small>{t("Hall", "សាល")}</small><b>{b.hall_name}{b.hall_type ? ` · ${b.hall_type}` : ""}</b></div>
                {cancelled ? (
                  <div className="ac-seats">
                    <p className="ac-cancelled-note">
                      {t(
                        "This booking was cancelled. Your seats were released and this ticket is no longer valid.",
                        "ការកក់នេះត្រូវបានបោះបង់។ កៅអីត្រូវបានដោះលែង ហើយសំបុត្រនេះលែងមានសុពលភាព។"
                      )}
                    </p>
                  </div>
                ) : (
                  <div className="ac-seats">
                    <small>{t("Seats", "កៅអី")}</small>
                    <div className="ac-seatchips">
                      {seatList.map((s) => <span key={s} className="ac-seatchip">{s}</span>)}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <hr className="ac-perf" />

            {/* ---------- stub: ref + paid + QR ---------- */}
            <div className="ac-stub">
              <div className="ac-stub-info">
                <small>{t("Booking Ref", "លេខកក់")}</small>
                <div className="ac-stub-ref">{b.booking_ref}</div>
                <small>{cancelled ? t("Booking cancelled", "ការកក់ត្រូវបានបោះបង់") : pending ? t("Not paid yet", "មិនទាន់បានទូទាត់") : `${t("Paid", "បានទូទាត់")} · ${b.method}`}</small>
                <div className="ac-paid" style={cancelled ? { color: "#8b87a8", textDecoration: "line-through", textShadow: "none" } : undefined}>${Number(b.total_price).toFixed(2)}</div>
              </div>
              <div className="ac-qr">
                {cancelled ? (
                  <div className="ac-void">{t("VOID", "អសារបង់")}</div>
                ) : pending ? (
                  <div className="ac-void" style={{ color: "#fde047", borderColor: "#fde047", fontSize: "1rem" }}>{t("UNPAID", "មិនទាន់បង់")}</div>
                ) : (
                  <>
                    <div className="ac-qr-box"><QRCodeCanvas value={primaryQR} size={130} /></div>
                    <p>{t("SCAN AT ENTRANCE", "ស្កេនពេលចូល")}</p>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ---------- per-seat tickets ---------- */}
        {ok && <p className="ac-mono ac-seat-title">// {t("PER-SEAT TICKETS", "សំបុត្រតាមកៅអី")}</p>}
        {ok && b.seats.map((s) => (
          <div key={s.qr_code} className="ac-seat-row">
            <span>
              <b>{s.seat_row}{s.seat_col}</b>
              <i>{s.seat_type}</i>
            </span>
            <code>{s.qr_code}</code>
          </div>
        ))}

        {/* ---------- actions ---------- */}
        <div className="ac-ticket-actions">
          {ok && (
            <button onClick={() => window.print()} className="ac-btn ac-btn-main">
              <Printer size={16} /> {t("Print / Save PDF", "បោះពុម្ព")}
            </button>
          )}
          <Link to="/my-bookings" className="ac-btn ac-btn-cyan">
            <ListChecks size={16} /> {t("My Bookings", "ការកក់របស់ខ្ញុំ")}
          </Link>
          <Link to="/" className="ac-btn">{t("Book another", "កក់ម្តងទៀត")}</Link>
        </div>
      </div>
    </div>
  );
}
