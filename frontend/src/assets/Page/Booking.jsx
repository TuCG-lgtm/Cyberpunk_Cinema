import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Loader2, Clock, CheckCircle2, Lock, Star, CalendarDays, MapPin, LayoutDashboard, Home } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { ShowtimesAPI, BookingsAPI, ConcessionsAPI, AcledaAPI, OffersAPI, MoviesAPI, BakongAPI, Auth, AuthAPI } from "../../api/client";
import { QRCodeCanvas } from "qrcode.react";
import SeatMap from "./booking/SeatMap";
import SnackStep from "./booking/SnackStep";
import PayStep from "./booking/PayStep";
import OrderPanel from "./booking/OrderPanel";
import { findBestAvailable } from "./booking/seatUtils";
import BookingErrorBoundary from "./booking/BookingErrorBoundary";
import CyberBackground from "./CyberBackground";

const PROMOS = [
  { code: "WELCOME10", pct: 10 },
  { code: "STUDENT20", pct: 20 },
  { code: "LOTUS15", pct: 15 },
  { code: "XMAS25", pct: 25 },
];

const CART_KEY = "lotus_food_cart";
const MMSS = (seconds) => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

export default function Booking() {
  const { showtimeId } = useParams();
  const { t, isKhmer } = useLanguage();
  const { user, isManager } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [selected, setSelected] = useState([]);
  const [coupon, setCoupon] = useState("");
  const [memberPct, setMemberPct] = useState(0);
  useEffect(() => {
    if (Auth.token) AuthAPI.membership().then((m) => setMemberPct(m.pct)).catch(() => {});
  }, []);
  const [livePromos, setLivePromos] = useState([]);
  const [liveOffersLoaded, setLiveOffersLoaded] = useState(false);
  const [checkedPromo, setCheckedPromo] = useState(null);
  const [method, setMethod] = useState("KHQR");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [step, setStep] = useState(1);
  const [seatCount, setSeatCount] = useState(1);
  const [seatWarning, setSeatWarning] = useState("");
  const [timeLeft, setTimeLeft] = useState(300);
  const [timerActive, setTimerActive] = useState(false);
  const [pay, setPay] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [acledaLive, setAcledaLive] = useState(false);

  const [menu, setMenu] = useState([]);
  const [cart, setCart] = useState(() => {
    try { return JSON.parse(localStorage.getItem(CART_KEY)) || {}; } catch { return {}; }
  });

  const refreshSeats = () =>
    ShowtimesAPI.seats(showtimeId)
      .then((next) => {
        setData(next);
        setSelected((cur) => {
          const availableIds = new Set(next.seats.filter((seat) => seat.status === "AVAILABLE").map((seat) => seat.show_seat_id));
          const kept = cur.filter((id) => availableIds.has(id));
          if (kept.length !== cur.length) setError(t("A selected seat was just taken. Please choose another seat.", "កៅអីដែលអ្នកជ្រើសត្រូវបានកក់រួច។ សូមជ្រើសកៅអីផ្សេង។"));
          return kept;
        });
      })
      .catch((e) => setError(e.message));

  useEffect(() => {
    refreshSeats().catch(() => {});
    ConcessionsAPI.list().then(setMenu).catch(() => {});
    AcledaAPI.status().then((s) => setAcledaLive(!!s.enabled)).catch(() => setAcledaLive(false));
    OffersAPI.list()
      .then((offers) => {
        setLivePromos(offers.filter((o) => o.code && o.discountPct != null).map((o) => ({ code: o.code, pct: Number(o.discountPct) })));
        setLiveOffersLoaded(true);
      })
      .catch(() => {
        setLivePromos(PROMOS);
        setLiveOffersLoaded(false);
      });
  }, [showtimeId]);

  const [movieMeta, setMovieMeta] = useState(null);
  const movieId = data?.showtime?.movie_id;
  const needMeta = data && !(data.showtime.banner_url && data.showtime.poster_url);
  useEffect(() => {
    if (!movieId || !needMeta) return;
    let alive = true;
    MoviesAPI.get(movieId).then((m) => { if (alive) setMovieMeta(m); }).catch(() => {});
    return () => { alive = false; };
  }, [movieId, needMeta]);

  useEffect(() => {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch {}
  }, [cart]);

  useEffect(() => {
    if (selected.length > 0 && !timerActive) setTimerActive(true);
  }, [selected.length, timerActive]);

  useEffect(() => {
    if (selected.length === 0) {
      setTimerActive(false);
      setTimeLeft(300);
      return;
    }
  }, [selected.length]);

  useEffect(() => {
    if (!timerActive || busy) return;
    const interval = setInterval(() => {
      setTimeLeft((value) => {
        if (value <= 1) {
          clearInterval(interval);
          setSelected([]);
          setTimerActive(false);
          setStep(1);
          refreshSeats();
          setError(t("Time's up. Please choose your seats again.", "អស់ពេលហើយ។ សូមជ្រើសកៅអីម្តងទៀត។"));
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timerActive, busy]);

  useEffect(() => {
    if (!data || step !== 1) return;
    const interval = setInterval(() => refreshSeats(), 20000);
    return () => clearInterval(interval);
  }, [data, step, showtimeId]);

  useEffect(() => {
    const code = coupon.trim();
    if (!code) { setCheckedPromo(null); return undefined; }
    const id = setTimeout(() => {
      OffersAPI.checkCode(code)
        .then((r) => setCheckedPromo(r.valid ? { code: code.toUpperCase(), pct: Number(r.pct) } : null))
        .catch(() => setCheckedPromo(PROMOS.find((p) => p.code === code) || null));
    }, 300);
    return () => clearTimeout(id);
  }, [coupon]);

  useEffect(() => {
    if (!pay) return;
    setSecondsLeft(300);
    const id = setInterval(() => {
      setSecondsLeft((value) => {
        if (value <= 1) { clearInterval(id); return 0; }
        return value - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [pay]);

  // Is real Bakong verification configured on the server?
  const [bakongLive, setBakongLive] = useState(false);
  useEffect(() => {
    BakongAPI.status().then((s) => setBakongLive(!!s.enabled)).catch(() => setBakongLive(false));
  }, []);

  // While the QR is showing and Bakong is live, poll for the real payment
  // and open the ticket automatically once it arrives.
  const qrExpired = secondsLeft <= 0;
  useEffect(() => {
    if (!pay || !bakongLive || qrExpired) return undefined;
    let stopped = false;
    const id = setInterval(async () => {
      try {
        const r = await BakongAPI.check(pay.bookingId);
        if (!stopped && r.paid) {
          stopped = true;
          clearInterval(id);
          navigate(`/ticket/${pay.bookingId}`);
        }
      } catch {
        /* Bakong unreachable this tick — keep trying until the QR expires */
      }
    }, 4000);
    return () => { stopped = true; clearInterval(id); };
  }, [pay, bakongLive, qrExpired, navigate]);

  if (isManager)
    return (
      <div className="bk-page">
        <CyberBackground />
        <style>{css}</style>
        <div className="bk-wrap">
          <section className="bk-blocked" role="alert">
            <Lock size={34} />
            <p className="bk-mono">// {t("ACCESS RESTRICTED", "ការចូលត្រូវបានរឹតបន្តឹង")}</p>
            <h2>{t("Customers only", "សម្រាប់អតិថិជនប៉ុណ្ណោះ")}</h2>
            <p>{t("Manager accounts can't book tickets or order snacks. Sign in with a customer account to book a seat.", "គណនីអ្នកគ្រប់គ្រងមិនអាចកក់សំបុត្រ ឬបញ្ជាទិញអាហារបានទេ។ សូមចូលដោយគណនីអតិថិជនដើម្បីកក់កៅអី។")}</p>
            <div className="bk-blocked-actions">
              <button type="button" className="bk-continue" onClick={() => navigate("/manager")}><LayoutDashboard size={15} /> {t("Manager dashboard", "ផ្ទាំងអ្នកគ្រប់គ្រង")}</button>
              <button type="button" className="bk-back" onClick={() => navigate("/")}><Home size={15} /> {t("Home", "ទំព័រដើម")}</button>
            </div>
          </section>
        </div>
      </div>
    );
  if (error && !data)
    return <div className="min-h-screen bg-gray-950 text-white pt-40 md:pt-56 text-center">{error}</div>;
  if (!data)
    return <div className="min-h-screen bg-gray-950 text-white pt-40 md:pt-56 flex justify-center"><Loader2 className="animate-spin" /></div>;

  const st = data.showtime;
  const poster = st.poster_url || movieMeta?.poster || "";
  const banner = st.banner_url || movieMeta?.banner || "";
  const rating = st.rating ?? movieMeta?.rating;
  const runtime = st.runtime || movieMeta?.runtime;
  const selectedSeats = data.seats.filter((seat) => selected.includes(seat.show_seat_id));
  const seatTotal = selectedSeats.reduce((sum, seat) => sum + Number(seat.price), 0);
  const foodLines = Object.entries(cart)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => ({ item: menu.find((item) => item.id === Number(id)), qty }))
    .filter((line) => line.item);
  const foodTotal = foodLines.reduce((sum, line) => sum + Number(line.item.price) * line.qty, 0);
  const subtotal = Math.round((seatTotal + foodTotal) * 100) / 100;
  const promo = liveOffersLoaded
    ? (checkedPromo && checkedPromo.code === coupon.trim().toUpperCase() ? checkedPromo : null)
    : PROMOS.find((p) => p.code === coupon.trim().toUpperCase());
  const discountPct = Math.max(promo ? promo.pct : 0, memberPct);
  const estDiscount = Math.round(subtotal * (discountPct / 100) * 100) / 100;
  const estTotal = Math.round((subtotal - estDiscount) * 100) / 100;

  const addItem = (id) => setCart((cur) => ({ ...cur, [id]: (cur[id] || 0) + 1 }));
  const removeItem = (id) => setCart((cur) => {
    const qty = (cur[id] || 0) - 1;
    const next = { ...cur };
    if (qty <= 0) delete next[id]; else next[id] = qty;
    return next;
  });

  const toggleSeat = (seat) => {
    if (seat.status !== "AVAILABLE") return;
    setSelected((cur) => {
      if (cur.includes(seat.show_seat_id)) {
        setSeatWarning("");
        return cur.filter((id) => id !== seat.show_seat_id);
      }
      if (cur.length >= 8) {
        setSeatWarning(t("Maximum 8 seats per booking.", "អតិបរមា 8 កៅអីក្នុងមួយការកក់។"));
        return cur;
      }
      setSeatWarning("");
      return [...cur, seat.show_seat_id];
    });
  };

  const removeSeat = (seat) => setSelected((cur) => cur.filter((id) => id !== seat.show_seat_id));
  const bestAvailable = () => {
    const result = findBestAvailable(data.seats, seatCount);
    setSelected(result.seats.map((seat) => seat.show_seat_id));
    setSeatWarning(result.exact ? "" : t("A full group was not available; the closest options were selected.", "មិនមានក្រុមពេញទេ។ បានជ្រើសជម្រើសជិតបំផុត។"));
  };

  const canContinue = selected.length > 0;
  const disabledReason = !canContinue ? t("Select at least 1 seat", "ជ្រើសកៅអីយ៉ាងតិច 1") : "";

  const checkout = async () => {
    setError("");
    if (!user) { navigate("/Login"); return; }
    if (!selected.length) { setError(t("Please select at least one seat.", "សូមជ្រើសរើសកៅអីយ៉ាងតិចមួយ។")); return; }
    setBusy(true);
    try {
      const res = await BookingsAPI.create({
        showtimeId: Number(showtimeId),
        showSeatIds: selected,
        couponCode: coupon.trim() || undefined,
        paymentMethod: method,
        food: foodLines.map((line) => ({ itemId: line.item.id, quantity: line.qty })),
      });
      try { localStorage.removeItem(CART_KEY); } catch {}
      if (method === "ABA" || method === "KHQR") {
        if (acledaLive) {
          try {
            const p = await AcledaAPI.pay(res.bookingId);
            sessionStorage.setItem("lotus_pending_booking", String(res.bookingId));
            const form = document.createElement("form");
            form.method = "POST";
            form.action = p.action;
            Object.entries(p.fields).forEach(([key, value]) => {
              const input = document.createElement("input");
              input.type = "hidden";
              input.name = key;
              input.value = value;
              form.appendChild(input);
            });
            document.body.appendChild(form);
            form.submit();
            return;
          } catch (e) {
            console.warn("ACLEDA live payment unavailable:", e.message);
          }
        }
        setPay({ bookingId: res.bookingId, khqr: res.khqrString, total: res.total });
      } else {
        navigate(`/ticket/${res.bookingId}`);
      }
    } catch (e) {
      setError(e.message);
      const conflict = /just taken|taken|seat/i.test(e.message);
      if (conflict) setStep(1);
      await refreshSeats();
    } finally {
      setBusy(false);
    }
  };

  const goStep = (next) => {
    if (next === 2 && !selected.length) return;
    if (next === 3 && !selected.length) return;
    setStep(next);
  };

  return (
    <div className="bk-page">
      <CyberBackground />
      <style>{css}</style>
      <div className="bk-wrap">
        <header className="bk-hero">
          <div className={`bk-hero-bg ${banner ? "" : "bk-hero-bg-poster"}`} style={{ backgroundImage: `url(${banner || poster})` }} />
          <div className="bk-hero-shade" />
          <div className="bk-hero-body">
            <div className="bk-hero-info">
              <p className="bk-mono">// {t("BOOKING", "ការកក់")}</p>
              <h1 className="cp-title cp-glitch-hover">{isKhmer && st.title_km ? st.title_km : st.title}</h1>
              <div className="bk-hero-tags">
                {st.screen_type && <span className={`bk-screen-badge bk-badge-${st.screen_type}`}>{st.screen_type}</span>}
                {rating != null && rating !== "" && <span className="bk-tag bk-tag-star"><Star size={12} /> {rating}</span>}
                {runtime && <span className="bk-tag"><Clock size={12} /> {runtime}</span>}
              </div>
              <dl className="bk-facts">
                <div><dt><CalendarDays size={12} /> {t("DATE", "កាលបរិច្ឆេទ")}</dt><dd>{String(st.show_date).slice(0, 10)}</dd></div>
                <div><dt><Clock size={12} /> {t("SHOWTIME", "ម៉ោងចាក់")}</dt><dd>{String(st.start_time).slice(0, 5)}</dd></div>
                <div><dt><MapPin size={12} /> {t("VENUE", "ទីតាំង")}</dt><dd>{st.cinema} · {st.hall_name} · {t("Floor", "ជាន់")} {st.floor}</dd></div>
              </dl>
            </div>
          </div>
        </header>

        <nav className="bk-stepbar" aria-label={t("Booking steps", "ជំហានការកក់")}>
          {[1, 2, 3].map((n) => {
            const labels = [
              t("Seats", "កៅអី"),
              t("Snacks", "អាហារសម្រន់"),
              t("Pay", "ទូទាត់"),
            ];
            const valid = n === 1 || (n === 2 && selected.length > 0) || (n === 3 && selected.length > 0);
            const finished = n < step;
            return (
              <button
                type="button"
                key={n}
                disabled={!valid}
                onClick={() => goStep(n)}
                className={`${step === n ? "bk-step-on" : ""} ${finished ? "bk-step-done" : ""}`}
              >
                <b>{n}</b><span>{labels[n - 1]}</span>
              </button>
            );
          })}
          {selected.length > 0 && (
            <div className={`bk-timer ${timeLeft <= 60 ? "bk-timer-low" : ""}`}>
              <Clock size={15} />
              {t("Complete your booking in", "បញ្ចប់ការកក់ក្នុង")} <b>{MMSS(timeLeft)}</b>
            </div>
          )}
        </nav>

        {error && <p className="bk-error" role="alert">{error}</p>}

        <div className="bk-layout">
          <main className="bk-main">
            {step === 1 && (
              <BookingErrorBoundary t={t} onBack={() => setStep(1)} onReload={() => window.location.reload()}>
                <SeatMap
                  t={t}
                  seats={data.seats}
                  selected={selected}
                  onToggle={toggleSeat}
                  onClear={() => setSelected([])}
                  onBestAvailable={bestAvailable}
                  seatCount={seatCount}
                  setSeatCount={setSeatCount}
                  warning={seatWarning}
                />
              </BookingErrorBoundary>
            )}
            {step === 2 && (
              <BookingErrorBoundary t={t} onBack={() => setStep(1)} onReload={() => window.location.reload()}>
                <SnackStep
                  t={t}
                  isKhmer={isKhmer}
                  menu={menu}
                  cart={cart}
                  addItem={addItem}
                  removeItem={removeItem}
                  onSkip={() => setStep(3)}
                />
              </BookingErrorBoundary>
            )}
            {step === 3 && (
              <BookingErrorBoundary t={t} onBack={() => setStep(1)} onReload={() => window.location.reload()}>
                <PayStep
                  t={t}
                  coupon={coupon}
                  setCoupon={setCoupon}
                  method={method}
                  setMethod={setMethod}
                  livePromos={livePromos}
                  liveOffersLoaded={liveOffersLoaded}
                  oldPromos={PROMOS}
                  estDiscount={estDiscount}
                  discountPct={discountPct}
                  estTotal={estTotal}
                  promo={promo}
                  busy={busy}
                  canContinue={canContinue}
                  onPay={checkout}
                />
              </BookingErrorBoundary>
            )}
          </main>

          <OrderPanel
            t={t}
            isKhmer={isKhmer}
            st={st}
            poster={poster}
            selectedSeats={selectedSeats}
            foodLines={foodLines}
            subtotal={subtotal}
            estDiscount={estDiscount}
            discountPct={discountPct}
            estTotal={estTotal}
            promo={promo}
            step={step}
            busy={busy}
            canContinue={canContinue}
            disabledReason={disabledReason}
            onRemoveSeat={removeSeat}
            onBack={() => setStep((n) => Math.max(1, n - 1))}
            onContinue={() => setStep((n) => Math.min(3, n + 1))}
            onPay={checkout}
          />
        </div>
      </div>

      {pay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm overflow-hidden rounded-3xl bg-white text-gray-900 shadow-2xl">
            <div className="flex items-center justify-between bg-[#E21A2C] px-6 py-4">
              <span className="text-lg font-extrabold tracking-wide text-white">KHQR</span>
              <span className="flex items-center gap-1 text-xs text-white/90"><Clock size={16} /> {MMSS(secondsLeft)}</span>
            </div>
            <div className="p-6 text-center">
              <p className="text-sm text-gray-500">{t("CyberpunkCinema", "CyberpunkCinema")}</p>
              <p className="mt-1 text-3xl font-extrabold">${pay.total.toFixed(2)} <span className="text-base font-medium text-gray-500">USD</span></p>
              {secondsLeft > 0 ? (
                <>
                  <div className="my-5 flex justify-center"><div className="rounded-2xl border-2 border-gray-200 p-3">{bakongLive && pay.khqr
                    ? <QRCodeCanvas value={pay.khqr} size={220} className="h-[220px] w-[220px]" />
                    : <div className="flex h-[220px] w-[220px] items-center justify-center text-center text-sm text-gray-500">{t("Bakong payment is not available right now.", "ការទូទាត់ Bakong មិនអាចប្រើបានទេឥឡូវនេះ។")}</div>}</div></div>
                  <p className="mb-1 text-sm font-semibold text-gray-700">{t("Scan with your bank app", "ស្កេនដោយកម្មវិធីធនាគាររបស់អ្នក")}</p>
                  <p className="mb-5 text-xs text-gray-500">{bakongLive
                    ? t("The amount is filled in for you. This page updates by itself once payment arrives.", "ចំនួនទឹកប្រាក់ត្រូវបានបំពេញរួច។ ទំព័រនេះនឹងធ្វើបច្ចុប្បន្នភាពដោយខ្លួនឯងពេលទូទាត់ជោគជ័យ។")
                    : t(`Enter $${pay.total.toFixed(2)} in your bank app.`, `បញ្ចូល $${pay.total.toFixed(2)} នៅក្នុងកម្មវិធីធនាគារ។`)}</p>
                  {bakongLive
                    ? <p className="w-full py-3 text-center text-sm text-gray-500">{t("Waiting for payment…", "កំពុងរង់ចាំការទូទាត់…")}</p>
                    : <button onClick={() => navigate(`/ticket/${pay.bookingId}`)} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E21A2C] py-3 font-semibold text-white"><CheckCircle2 size={20} />{t("Confirm payment — show my ticket", "បញ្ជាក់ការទូទាត់ — បង្ហាញសំបុត្រ")}</button>}
                  <button
                    onClick={() => {
                      // unpaid + Bakong on: give the seats back right away instead of waiting for the 5-minute expiry
                      if (bakongLive) BookingsAPI.cancel(pay.bookingId).catch(() => {});
                      setPay(null);
                    }}
                    className="mt-2 w-full py-2 text-sm text-gray-500"
                  >{t("Cancel", "បោះបង់")}</button>
                </>
              ) : (
                <div className="my-6">
                  {bakongLive ? (
                    <>
                      <p className="mb-4 font-semibold text-red-600">{t("QR expired. No payment was received, so your seats were released.", "QR ផុតកំណត់។ មិនទាន់ទទួលបានការទូទាត់ ដូច្នេះកៅអីត្រូវបានដោះលែង។")}</p>
                      <button onClick={() => setPay(null)} className="w-full rounded-xl bg-gray-900 py-3 font-semibold text-white">{t("Pick seats again", "ជ្រើសកៅអីម្តងទៀត")}</button>
                    </>
                  ) : (
                    <>
                      <p className="mb-4 font-semibold text-red-600">{t("QR expired. Your booking is still saved.", "QR ផុតកំណត់។ ការកក់នៅរក្សាទុក។")}</p>
                      <button onClick={() => navigate(`/ticket/${pay.bookingId}`)} className="w-full rounded-xl bg-gray-900 py-3 font-semibold text-white">{t("Show my ticket", "បង្ហាញសំបុត្រ")}</button>
                    </>
                  )}
                </div>
              )}
              <p className="mt-4 text-[10px] text-gray-400">{t("CyberpunkCinema · KHQR payment", "CyberpunkCinema · ការទូទាត់តាម KHQR")}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const css = `
.bk-page{--cyan:#00f0ff;--red:#ff003c;--yellow:#fde047;--line:#2a1f4d;--muted:#9aa3b5;min-height:100vh;background:#05030a;color:#fff;padding:160px 20px 90px;position:relative;isolation:isolate}
@media(max-width:767px){.bk-page{padding:160px 12px 110px}}
@media(min-width:768px){.bk-page{padding:224px 20px 90px}}
.bk-page button,.bk-page input,.bk-page textarea{font-family:inherit}
.bk-wrap{max-width:1280px;margin:auto}
.bk-mono{font-family:ui-monospace,Menlo,monospace;font-size:10px;letter-spacing:.25em;color:#67e8f9}
.bk-screen-badge{padding:4px 9px;font:800 11px ui-monospace,monospace;border:1px solid #67e8f9;color:#67e8f9}
.bk-badge-IMAX{border-color:#60a5fa;color:#93c5fd}.bk-badge-3D{border-color:#c084fc;color:#d8b4fe}.bk-badge-4DX{border-color:#fb923c;color:#fdba74}.bk-badge-VIP{border-color:#fde047;color:#fde047}
.bk-stepbar{display:flex;align-items:center;gap:8px;overflow-x:auto;padding:8px 0 14px}
.bk-stepbar>button{flex:none;display:flex;align-items:center;gap:8px;border:1px solid #2a1f4d;background:#0a0712;color:#9ca3af;padding:8px 12px}
.bk-stepbar>button:disabled{opacity:.45}
.bk-stepbar>button>b{display:grid;place-items:center;width:24px;height:24px;border:1px solid #4b5563;font-size:11px}
.bk-stepbar>button.bk-step-on{border-color:#00f0ff;color:#fff;background:rgba(0,240,255,.1)}
.bk-stepbar>button.bk-step-on>b{background:#ff003c;border-color:#ff003c}
.bk-stepbar>button.bk-step-done>b{background:#34d399;border-color:#34d399;color:#052e16}
.bk-timer{margin-left:auto;display:flex;align-items:center;gap:6px;color:#67e8f9;font-size:12px;white-space:nowrap}
.bk-timer b{color:#fde047;font-family:ui-monospace,Menlo,monospace}
.bk-error{margin:8px 0;padding:10px 12px;border:1px solid rgba(255,0,60,.5);background:rgba(255,0,60,.1);color:#fecaca;font-size:.84rem}
.bk-error-boundary{min-height:240px;border:1px solid rgba(255,0,60,.5);background:linear-gradient(160deg,rgba(255,0,60,.10),rgba(0,240,255,.05)),#0a0712;padding:24px}
.bk-error-boundary h2{margin:10px 0 18px;font-size:1.25rem}
.bk-error-actions{display:flex;gap:8px}
.bk-error-actions button{border:1px solid #2a1f4d;background:rgba(255,255,255,.05);color:#fff;padding:9px 12px;font-weight:700}
.bk-layout{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:18px;align-items:start}
.bk-main{min-width:0}
.bk-heading{margin-bottom:14px}.bk-heading h2{margin:5px 0 0;font-size:1.35rem}
.bk-seat-step,.bk-snacks,.bk-pay-step{border:1px solid rgba(0,240,255,.18);background:linear-gradient(160deg,#0a0712,#12091f);padding:20px;clip-path:polygon(0 0,calc(100% - 14px) 0,100% 14px,100% 100%,14px 100%,0 calc(100% - 14px))}
/* ===== seat step: HUD ===== */
.bk-hud{display:grid;grid-template-columns:repeat(3,minmax(0,.7fr)) minmax(0,1.3fr);gap:10px;margin-bottom:12px}
.bk-hud-tile{--cut:8px;--a:#00f0ff;display:flex;align-items:center;gap:10px;padding:10px 12px;color:var(--a);border:1px solid color-mix(in srgb,var(--a) 35%,transparent);background:linear-gradient(135deg,color-mix(in srgb,var(--a) 10%,transparent),transparent 70%),#08060f;clip-path:polygon(0 0,calc(100% - var(--cut)) 0,100% var(--cut),100% 100%,var(--cut) 100%,0 calc(100% - var(--cut)))}
.bk-hud-red{--a:#ff003c}.bk-hud-yellow{--a:#fcee09}
.bk-hud-tile small{display:block;font:700 9px ui-monospace,monospace;letter-spacing:.22em;color:#8b87ad}
.bk-hud-tile b{display:block;font:800 1.15rem ui-monospace,monospace;color:#fff;text-shadow:0 0 10px color-mix(in srgb,var(--a) 60%,transparent)}.bk-hud-tile em{font-style:normal;font-size:.75rem;color:#6b6790}
.bk-hud-occ{--cut:8px;padding:10px 12px;border:1px solid #2a1f4d;background:#08060f;clip-path:polygon(0 0,calc(100% - var(--cut)) 0,100% var(--cut),100% 100%,var(--cut) 100%,0 calc(100% - var(--cut)));display:flex;flex-direction:column;justify-content:center;gap:8px}
.bk-hud-occ-top{display:flex;justify-content:space-between;align-items:baseline}.bk-hud-occ small{font:700 9px ui-monospace,monospace;letter-spacing:.22em;color:#8b87ad}.bk-hud-occ b{font:800 .95rem ui-monospace,monospace;color:#fde047}
.bk-hud-bar{height:6px;background:rgba(255,255,255,.07);overflow:hidden;position:relative}
.bk-hud-bar i{position:absolute;inset:0 auto 0 0;width:var(--w);background:linear-gradient(90deg,#00f0ff,#ff003c);box-shadow:0 0 12px rgba(255,0,60,.6);animation:bkfill 1.1s cubic-bezier(.2,.8,.2,1) both}
@keyframes bkfill{from{width:0}}
/* ===== toolbar ===== */
.bk-helper{--cut:10px;display:flex;align-items:center;flex-wrap:wrap;gap:10px;border:1px solid #2a1f4d;background:rgba(255,255,255,.02);padding:10px 12px;margin-bottom:12px;clip-path:polygon(0 0,calc(100% - var(--cut)) 0,100% var(--cut),100% 100%,var(--cut) 100%,0 calc(100% - var(--cut)))}
.bk-helper>div:first-child{margin-right:auto}.bk-helper .bk-mono{margin:0 0 6px}
.bk-stepper{display:flex;align-items:center;gap:8px}.bk-stepper button,.bk-zoom button{width:32px;height:32px;border:1px solid #2a1f4d;background:#08060f;color:#fff;display:grid;place-items:center;transition:border-color .15s,box-shadow .15s,transform .1s}
.bk-stepper button:hover,.bk-zoom button:hover{border-color:#00f0ff;box-shadow:0 0 10px rgba(0,240,255,.35)}.bk-stepper button:active,.bk-zoom button:active{transform:scale(.9)}
.bk-stepper b{min-width:26px;text-align:center;font:800 1.15rem ui-monospace,monospace;color:#fff}
.bk-bump{animation:bkbump .3s ease}@keyframes bkbump{40%{transform:scale(1.5);color:#00f0ff}}
.bk-best,.bk-clear{display:inline-flex;align-items:center;gap:6px;border:1px solid #2a1f4d;background:rgba(255,255,255,.05);color:#fff;padding:9px 12px;font-size:.76rem;font-weight:700;transition:box-shadow .2s,transform .15s,border-color .15s}
.bk-best{border-color:rgba(0,240,255,.6);color:#67e8f9}.bk-best:hover{box-shadow:0 0 16px rgba(0,240,255,.45);transform:translateY(-2px)}.bk-clear{color:#a7a3c9}.bk-clear:hover:not(:disabled){border-color:#ff003c;color:#fff}.bk-clear:disabled{opacity:.35;cursor:not-allowed}
.bk-zoom{display:flex;align-items:center;gap:6px}.bk-zoom span{font:700 10px ui-monospace,monospace;color:#9ca3af;min-width:34px;text-align:center}
.bk-warning{margin:8px 0;color:#fde047;font-size:.78rem;border-left:2px solid #fde047;padding:4px 0 4px 8px;background:linear-gradient(90deg,rgba(253,224,71,.08),transparent);animation:bkshake .4s ease}
@keyframes bkshake{25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
/* ===== screen ===== */
.bk-screen-wrap{position:relative;height:128px;margin:10px auto 14px;display:flex;align-items:flex-start;justify-content:center;overflow:hidden}
.bk-screen{position:relative;width:min(74%,720px);height:58px;transform:perspective(320px) rotateX(-24deg);transform-origin:top;border-top:3px solid #67e8f9;border-radius:50% 50% 10px 10px / 100% 100% 10px 10px;background:linear-gradient(to bottom,rgba(0,240,255,.34),rgba(0,240,255,.02));box-shadow:0 -10px 34px rgba(0,240,255,.5),inset 0 8px 20px rgba(0,240,255,.15);overflow:hidden;animation:bkscreen 3.2s ease-in-out infinite}
@keyframes bkscreen{50%{box-shadow:0 -10px 46px rgba(0,240,255,.8),inset 0 8px 26px rgba(0,240,255,.28)}}
.bk-screen-sweep{position:absolute;top:0;bottom:0;left:-30%;width:30%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.55),transparent);transform:skewX(-20deg);animation:bksweep 4s linear infinite}
@keyframes bksweep{to{left:130%}}
.bk-screen span{position:absolute;left:0;right:0;top:18px;display:flex;justify-content:center;align-items:center;gap:10px;font:800 10px ui-monospace,monospace;letter-spacing:.55em;color:#cffafe;text-shadow:0 0 8px #00f0ff;animation:bkflick 6s steps(1) infinite}
.bk-screen span u{width:6px;height:6px;border-radius:50%;background:#ff003c;box-shadow:0 0 8px #ff003c;animation:cp-blink 1.2s steps(2,start) infinite}
@keyframes bkflick{0%,92%,96%,100%{opacity:1}94%{opacity:.3}98%{opacity:.6}}
.bk-screen-wing{position:absolute;top:22px;width:15%;height:2px;background:linear-gradient(90deg,transparent,#ff003c);box-shadow:0 0 10px #ff003c;animation:bkwing 2.4s ease-in-out infinite}
.bk-wing-left{left:6%;transform:rotate(12deg)}.bk-wing-right{right:6%;transform:rotate(-12deg);background:linear-gradient(90deg,#ff003c,transparent);animation-delay:-1.2s}
@keyframes bkwing{50%{opacity:.35}}
.bk-screen-light{position:absolute;left:18%;right:18%;top:50px;height:78px;clip-path:polygon(18% 0,82% 0,100% 100%,0 100%);background:linear-gradient(to bottom,rgba(0,240,255,.2),transparent);animation:bkcone 3.2s ease-in-out infinite}
@keyframes bkcone{50%{opacity:.45}}
/* ===== seats ===== */
.bk-seat-scroll{overflow-x:auto;padding:14px 4px 6px}
.bk-seat-map{width:max-content;min-width:100%;margin:auto;transition:transform .2s}
.bk-seat-row{display:flex;align-items:center;justify-content:center;gap:12px;margin:10px 0;animation:bkrise .5s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i) * 70ms)}
@keyframes bkrise{from{opacity:0;transform:translateY(14px)}}
.bk-row-label{width:20px;text-align:center;color:#6b6790;font:800 11px ui-monospace,monospace}
.bk-seat-line{display:flex;align-items:center;justify-content:center;gap:9px}
.bk-aisle{width:22px}
.bk-cell{--c:#8a94b8;--cut:9px;position:relative;display:block;width:42px;height:42px;min-width:42px;transition:transform .18s cubic-bezier(.3,1.6,.5,1),filter .2s,opacity .25s}
.bk-cell-premium{--c:#00f0ff}.bk-cell-vip{--c:#fcee09}
.bk-seat{position:relative;display:grid;place-items:center;width:100%;height:100%;padding:0;border:0;cursor:pointer;color:var(--c);background:var(--c);font:800 11px ui-monospace,monospace;clip-path:polygon(0 0,calc(100% - var(--cut)) 0,100% var(--cut),100% 100%,var(--cut) 100%,0 calc(100% - var(--cut)));transition:color .2s}
.bk-seat::before{content:"";position:absolute;inset:1.5px;background:linear-gradient(160deg,color-mix(in srgb,var(--c) 24%,#0b0716),#0b0716 85%);clip-path:polygon(0 0,calc(100% - var(--cut)) 0,100% var(--cut),100% 100%,var(--cut) 100%,0 calc(100% - var(--cut)));transition:background .2s}
.bk-seat::after{content:"";position:absolute;left:22%;right:22%;bottom:5px;height:2px;background:var(--c);opacity:.7;box-shadow:0 0 6px var(--c)}
.bk-seat-number{position:relative;z-index:1;margin-top:-3px;display:grid;place-items:center}
.bk-cell:not(.bk-cell-booked):hover{transform:translateY(-4px) scale(1.08);filter:drop-shadow(0 0 8px var(--c));z-index:3}
.bk-cell:not(.bk-cell-booked):hover .bk-seat::before{background:linear-gradient(160deg,color-mix(in srgb,var(--c) 45%,#0b0716),color-mix(in srgb,var(--c) 12%,#0b0716))}
.bk-cell:not(.bk-cell-booked):hover .bk-seat{color:#fff}
.bk-cell:has(.bk-seat:focus-visible){outline:2px solid #fff;outline-offset:3px}
.bk-cell-selected{--c:#ff003c;animation:bkpop .42s cubic-bezier(.3,1.7,.5,1),bkglow 1.8s ease-in-out .42s infinite}
.bk-cell-selected .bk-seat{color:#fff}.bk-cell-selected .bk-seat::before{background:linear-gradient(160deg,#ff3d6b,#ff003c 60%,#a30026)}
.bk-cell-selected .bk-seat::after{background:#fff;opacity:.9}
@keyframes bkpop{0%{transform:scale(.7)}60%{transform:scale(1.18)}100%{transform:scale(1)}}
@keyframes bkglow{0%,100%{filter:drop-shadow(0 0 4px rgba(255,0,60,.55))}50%{filter:drop-shadow(0 0 12px rgba(255,0,60,.95))}}
.bk-cell-booked{--c:#3a3358}.bk-cell-booked .bk-seat{cursor:not-allowed;color:#5a5380}
.bk-cell-booked .bk-seat::before{background:repeating-linear-gradient(135deg,#0b0716 0 4px,#16102a 4px 8px)}.bk-cell-booked .bk-seat::after{opacity:.25;box-shadow:none}
.bk-seat-map[data-focus=STANDARD] .bk-cell:not(.bk-cell-standard):not(.bk-cell-selected),
.bk-seat-map[data-focus=PREMIUM] .bk-cell:not(.bk-cell-premium):not(.bk-cell-selected),
.bk-seat-map[data-focus=VIP] .bk-cell:not(.bk-cell-vip):not(.bk-cell-selected){opacity:.18}
.bk-seat-tip{position:absolute;left:50%;bottom:calc(100% + 8px);transform:translate(-50%,6px);white-space:nowrap;pointer-events:none;opacity:0;padding:5px 9px;font:700 10px ui-monospace,monospace;letter-spacing:.06em;color:#fff;background:#0a0712;border:1px solid var(--c);box-shadow:0 0 12px color-mix(in srgb,var(--c) 50%,transparent);transition:opacity .15s,transform .15s;z-index:5}
.bk-cell:not(.bk-cell-booked):hover .bk-seat-tip,.bk-cell:has(.bk-seat:focus-visible) .bk-seat-tip{opacity:1;transform:translate(-50%,0)}
.bk-swipe-hint{display:none;text-align:center;margin:2px 0 8px;font:700 10px ui-monospace,monospace;letter-spacing:.18em;color:#6b6790;animation:cp-blink 2s steps(2,start) infinite}
/* ===== legend ===== */
.bk-legend{display:flex;flex-wrap:wrap;justify-content:center;gap:8px 10px;margin-top:10px;color:#a7a3c9;font-size:.74rem}
.bk-leg-item{display:inline-flex;align-items:center;gap:7px;padding:6px 10px;border:1px solid transparent;background:transparent;color:#a7a3c9;font-size:.74rem;transition:border-color .15s,background .15s,color .15s}
button.bk-leg-item{cursor:pointer}button.bk-leg-item:hover,.bk-leg-on{border-color:rgba(0,240,255,.5);background:rgba(0,240,255,.07);color:#fff}
.bk-leg-item b{color:#fde047;font:700 .72rem ui-monospace,monospace}
.bk-leg{--cut:4px;width:14px;height:14px;display:inline-block;clip-path:polygon(0 0,calc(100% - var(--cut)) 0,100% var(--cut),100% 100%,var(--cut) 100%,0 calc(100% - var(--cut)))}
.bk-leg-standard{background:#8a94b8}.bk-leg-premium{background:#00f0ff}.bk-leg-vip{background:#fcee09}.bk-leg-selected{background:#ff003c;box-shadow:0 0 8px #ff003c}.bk-leg-booked{background:repeating-linear-gradient(135deg,#3a3358 0 2px,#16102a 2px 4px)}
/* ===== your pick ===== */
.bk-pick{--cut:10px;margin-top:14px;padding:12px 14px;border:1px solid #2a1f4d;background:rgba(255,255,255,.02);clip-path:polygon(0 0,calc(100% - var(--cut)) 0,100% var(--cut),100% 100%,var(--cut) 100%,0 calc(100% - var(--cut)));transition:border-color .3s,background .3s}
.bk-pick-done{border-color:rgba(52,211,153,.55);background:linear-gradient(90deg,rgba(52,211,153,.09),transparent)}
.bk-pick .bk-mono{margin:0 0 8px}
.bk-pick-body{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
.bk-pick-chip{display:inline-flex;align-items:baseline;gap:6px;padding:6px 10px;border:1px solid rgba(255,0,60,.6);background:rgba(255,0,60,.12);color:#fff;font:800 .82rem ui-monospace,monospace;animation:bkpop .35s cubic-bezier(.3,1.7,.5,1);transition:background .15s}
.bk-pick-chip small{color:#fde047;font-size:.68rem}.bk-pick-chip:hover{background:rgba(255,0,60,.3)}
.bk-pick-empty{display:grid;place-items:center;color:#6b6790}
.bk-pick-hint{margin-left:auto;font-size:.76rem;color:#67e8f9}.bk-pick-done .bk-pick-hint{color:#34d399}
.bk-order{position:sticky;top:224px}
.bk-order-card{border:1px solid rgba(0,240,255,.24);background:linear-gradient(160deg,#0a0712,#12091f);padding:14px;clip-path:polygon(0 0,calc(100% - 12px) 0,100% 12px,100% 100%,12px 100%,0 calc(100% - 12px))}
.bk-order-head{display:flex;gap:10px;padding-bottom:12px;border-bottom:1px solid #2a1f4d}.bk-order-head{gap:14px}.bk-order-head .bk-poster-frame{box-shadow:0 0 22px rgba(255,0,60,.35);transition:transform .3s}.bk-order-head .bk-poster-frame:hover{transform:perspective(500px) rotateY(-10deg) scale(1.04)}.bk-order-head>div{justify-content:center}.bk-order-head>div{display:flex;flex-direction:column;gap:3px}.bk-order-head b{font-size:.9rem}.bk-order-head span{font-size:.68rem;color:#a7a3c9}
.bk-seat-chips{display:flex;flex-wrap:wrap;gap:5px;margin:12px 0}.bk-seat-chips button{display:flex;align-items:center;gap:3px;border:1px solid rgba(255,0,60,.45);background:rgba(255,0,60,.1);color:#fecaca;padding:5px 7px;font-size:.66rem}
.bk-no-seats{margin:12px 0;color:#9ca3af;font-size:.78rem}
.bk-order-lines{display:flex;flex-direction:column;gap:5px;margin:10px 0}.bk-order-lines div,.bk-totals div{display:flex;justify-content:space-between;gap:8px;font-size:.76rem}.bk-order-lines b{color:#fde047}
.bk-totals{border-top:1px solid #2a1f4d;padding-top:10px;display:flex;flex-direction:column;gap:7px}.bk-discount{color:#34d399}.bk-total{border-top:1px solid #2a1f4d;padding-top:8px;font-size:1.05rem!important}.bk-total b{color:#fff;font-size:1.15rem}
.bk-disabled{margin:10px 0 0;color:#fca5a5;font-size:.72rem}
.bk-order-actions{display:flex;gap:7px;margin-top:12px}.bk-order-actions>*{flex:1}
.bk-back,.bk-continue,.bk-pay-btn{border:1px solid #2a1f4d;background:rgba(255,255,255,.05);color:#fff;padding:10px;font-weight:800;font-size:.8rem;transition:filter .15s,background .15s}.bk-back:hover{background:rgba(255,255,255,.1)}.bk-continue,.bk-pay-btn{display:flex;justify-content:center;align-items:center;gap:6px;border:0;background:#ff003c}.bk-continue:hover:not(:disabled),.bk-pay-btn:hover:not(:disabled){filter:brightness(1.12)}.bk-pay-btn:disabled,.bk-continue:disabled{opacity:.45;cursor:not-allowed}
.bk-spin{animation:bkspin 1s linear infinite}@keyframes bkspin{to{transform:rotate(360deg)}}
.bk-mobile-order{display:none}
.bk-category-tabs{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}
.bk-category-tabs button{--cut:7px;position:relative;display:inline-flex;align-items:center;gap:8px;border:1px solid #2a1f4d;background:rgba(255,255,255,.04);color:#b9c0d0;padding:8px 14px;font-size:.78rem;font-weight:700;clip-path:polygon(0 0,calc(100% - var(--cut)) 0,100% var(--cut),100% 100%,var(--cut) 100%,0 calc(100% - var(--cut)));transition:background .2s,color .2s,transform .15s}
.bk-category-tabs button:hover{background:rgba(0,240,255,.08);color:#fff;transform:translateY(-2px)}
.bk-category-tabs .bk-tab-on{border-color:#00f0ff;background:linear-gradient(135deg,rgba(0,240,255,.2),rgba(255,0,60,.1));color:#fff;box-shadow:inset 0 -2px 0 #00f0ff}
.bk-tab-count{font-style:normal;display:grid;place-items:center;min-width:18px;height:18px;padding:0 4px;background:#ff003c;color:#fff;font:800 10px ui-monospace,monospace;animation:bkpop .35s cubic-bezier(.3,1.7,.5,1)}
.bk-snack-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.bk-snack-card{--cut:12px;position:relative;display:grid;grid-template-columns:72px 1fr auto;align-items:center;gap:12px;border:1px solid #2a1f4d;background:linear-gradient(160deg,rgba(255,255,255,.04),rgba(255,255,255,.01));padding:10px;clip-path:polygon(0 0,calc(100% - var(--cut)) 0,100% var(--cut),100% 100%,var(--cut) 100%,0 calc(100% - var(--cut)));transition:transform .22s,border-color .22s,box-shadow .22s;animation:bkrise .45s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i) * 55ms)}
.bk-snack-card::after{content:"";position:absolute;top:0;left:-60%;width:40%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.12),transparent);transform:skewX(-20deg);pointer-events:none}
.bk-snack-card:hover{transform:translateY(-4px);border-color:rgba(0,240,255,.6);box-shadow:inset 0 0 28px rgba(0,240,255,.1)}.bk-snack-card:hover::after{animation:bksheen .8s ease}
@keyframes bksheen{to{left:160%}}
.bk-snack-selected{border-color:rgba(255,0,60,.7);background:linear-gradient(160deg,rgba(255,0,60,.13),rgba(255,0,60,.02));box-shadow:inset 0 0 24px rgba(255,0,60,.12)}
.bk-snack-image{width:72px;height:72px;display:grid;place-items:center;overflow:hidden;background:linear-gradient(135deg,#1d1040,#0b3a4a);color:#67e8f9}.bk-snack-image img{width:100%;height:100%;object-fit:cover;transition:transform .35s}.bk-snack-card:hover .bk-snack-image img{transform:scale(1.12) rotate(1.5deg)}
.bk-snack-info{min-width:0}.bk-snack-info b{display:block;font-size:.86rem}.bk-snack-info p{margin:3px 0;font-size:.7rem;color:#a7a3c9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bk-snack-info strong{color:#fde047;font:800 .84rem ui-monospace,monospace;text-shadow:0 0 8px rgba(253,224,71,.4)}
.bk-add,.bk-qty{border:1px solid #2a1f4d;background:rgba(255,255,255,.05);color:#fff}
.bk-add{display:flex;align-items:center;gap:4px;padding:8px 10px;font-size:.74rem;font-weight:700;border-color:rgba(0,240,255,.5);color:#67e8f9;transition:background .15s,color .15s,box-shadow .15s}.bk-add:hover{background:#00f0ff;color:#06040c;box-shadow:0 0 14px rgba(0,240,255,.6)}.bk-add:active{transform:scale(.92)}
.bk-qty{display:flex;align-items:center;border-color:rgba(255,0,60,.6)}.bk-qty button{width:30px;height:30px;border:0;background:transparent;color:#fff;display:grid;place-items:center;transition:background .15s}.bk-qty button:hover{background:#ff003c}.bk-qty button:active{transform:scale(.85)}.bk-qty b{min-width:22px;text-align:center;font:800 .9rem ui-monospace,monospace}
.bk-snack-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:18px;padding-top:14px;border-top:1px solid #2a1f4d}
.bk-snack-sum{display:flex;align-items:center;gap:8px;color:#a7a3c9;font-size:.82rem}.bk-snack-sum svg{color:#ff003c}.bk-snack-sum b{color:#fde047;font-family:ui-monospace,monospace;display:inline-block;animation:bkbump .3s}
.bk-ghost{display:inline-flex;align-items:center;gap:8px;border:1px solid rgba(0,240,255,.5);background:rgba(0,240,255,.06);color:#67e8f9;padding:9px 14px;font-weight:700;font-size:.8rem;transition:background .15s,color .15s,box-shadow .15s}.bk-ghost:hover{background:#00f0ff;color:#06040c;box-shadow:0 0 16px rgba(0,240,255,.6)}.bk-ghost svg{transition:transform .2s}.bk-ghost:hover svg{transform:translateX(4px)}
.bk-empty{text-align:center;color:#a7a3c9;padding:30px}
.bk-payment-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
.bk-payment{position:relative;display:flex;align-items:center;gap:12px;border:1px solid #2a1f4d;background:rgba(255,255,255,.03);padding:12px 14px;cursor:pointer;transition:border-color .15s,background .15s,box-shadow .15s}
.bk-payment:hover{border-color:rgba(0,240,255,.45);background:rgba(0,240,255,.04)}
.bk-payment input{position:absolute;opacity:0;pointer-events:none}
.bk-payment-icon{display:grid;place-items:center;flex:none;width:40px;height:40px;background:rgba(255,255,255,.06);color:#a7a3c9;transition:background .15s,color .15s}
.bk-payment-text{display:flex;flex-direction:column;min-width:0;flex:1}.bk-payment-text b{font-size:.92rem;color:#fff}.bk-payment-text small{font-size:.7rem;color:#8b87ad;margin-top:2px}
.bk-payment-check{display:grid;place-items:center;flex:none;width:20px;height:20px;border-radius:50%;border:1.5px solid #4b5563;color:#041014;transition:background .15s,border-color .15s}
.bk-payment-on{border-color:#00f0ff;background:rgba(0,240,255,.09);box-shadow:0 0 0 1px rgba(0,240,255,.35),0 0 18px rgba(0,240,255,.12)}
.bk-payment-on .bk-payment-icon{background:#00f0ff;color:#041014}.bk-payment-on .bk-payment-check{background:#00f0ff;border-color:#00f0ff}
.bk-payment:has(input:focus-visible){outline:2px solid #fde047;outline-offset:2px}
.bk-promo{margin-top:22px;border:1px solid #2a1f4d;background:rgba(255,255,255,.02);padding:16px}
.bk-promo-head{display:flex;align-items:center;gap:7px;margin-bottom:12px;color:#fde047;font:800 .72rem ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase}
.bk-promo-box{display:flex;gap:8px}
.bk-promo-box input{flex:1;min-width:0;border:1px solid #2a1f4d;background:#08060f;color:#fff;padding:11px 12px;font:700 .86rem ui-monospace,monospace;letter-spacing:.08em;outline:none;transition:border-color .15s}
.bk-promo-box input::placeholder{color:#5f5b80;font-weight:500;letter-spacing:0}.bk-promo-box input:focus{border-color:#00f0ff}
.bk-promo-box button{border:0;background:#ff003c;color:#fff;padding:0 20px;font-weight:800;font-size:.8rem;display:grid;place-items:center;min-width:76px}.bk-promo-box button:disabled{opacity:.4;cursor:not-allowed}
.bk-promo-message{display:flex;align-items:center;gap:6px;margin-top:10px;font-size:.78rem}.bk-promo-valid{color:#34d399}.bk-promo-bad{color:#fca5a5}
.bk-promo-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.bk-promo-chips button{display:flex;align-items:center;gap:8px;border:1px dashed rgba(253,224,71,.5);background:rgba(253,224,71,.06);color:#fde047;padding:6px 10px;font-size:.74rem;transition:background .15s}
.bk-promo-chips button:hover{background:rgba(253,224,71,.14)}.bk-promo-chips b{font-family:ui-monospace,monospace;letter-spacing:.06em}.bk-promo-chips span{color:#34d399;font-weight:800}
.bk-promo-applied{display:flex;align-items:center;gap:12px;border:1px solid rgba(52,211,153,.5);background:rgba(52,211,153,.08);padding:12px 14px;color:#34d399}
.bk-promo-applied>div{flex:1;display:flex;flex-direction:column}.bk-promo-applied b{color:#fff;font-family:ui-monospace,monospace;letter-spacing:.08em}.bk-promo-applied small{font-size:.74rem;color:#86efac;margin-top:2px}
.bk-promo-applied button{display:grid;place-items:center;width:30px;height:30px;border:1px solid rgba(255,255,255,.15);background:transparent;color:#fff}.bk-promo-applied button:hover{background:rgba(255,255,255,.1)}
.bk-due{display:flex;align-items:center;justify-content:space-between;margin-top:22px;padding:16px;border:1px solid rgba(255,0,60,.4);background:linear-gradient(90deg,rgba(255,0,60,.14),rgba(255,0,60,.02))}
.bk-due span{display:flex;align-items:center;gap:8px;color:#d1d5e8;font-size:.86rem}.bk-due b{font-size:1.5rem;color:#fff}
@media(max-width:960px){.bk-layout{grid-template-columns:1fr}.bk-order{display:none}.bk-mobile-order{position:fixed;display:flex;z-index:40;left:0;right:0;bottom:0;align-items:center;gap:8px;background:rgba(8,6,16,.97);border-top:1px solid #00f0ff;padding:10px 12px calc(10px + env(safe-area-inset-bottom));}.bk-mobile-expand{flex:1;border:0;background:transparent;color:#fff;display:flex;justify-content:flex-start;align-items:center;gap:6px}.bk-mobile-action{border:0;background:#ff003c;color:#fff;padding:10px 14px;font-weight:800}.bk-mobile-action:disabled{opacity:.45}.bk-mobile-details{position:absolute;left:0;right:0;bottom:100%;background:#0a0712;border-top:1px solid #00f0ff;padding:10px 12px;display:flex;flex-wrap:wrap;gap:6px}.bk-mobile-details button{border:1px solid rgba(255,0,60,.4);background:rgba(255,0,60,.1);color:#fecaca;padding:5px}.bk-mobile-details p{width:100%;color:#34d399;font-size:.72rem}}
@media(max-width:700px){.bk-snack-grid{grid-template-columns:1fr}.bk-seat-row{gap:4px}.bk-seat-line{gap:5px}.bk-payment-grid{grid-template-columns:1fr}.bk-seat-step,.bk-snacks,.bk-pay-step{padding:14px}.bk-promo-box button{min-width:64px;padding:0 14px}.bk-screen-wrap{height:90px}}
/* ===== cyberpunk layer (matches Home / Now Showing / Offers) ===== */
.bk-stepbar{position:relative}
.bk-stepbar>button{--cut:8px;clip-path:polygon(0 0,calc(100% - var(--cut)) 0,100% var(--cut),100% 100%,var(--cut) 100%,0 calc(100% - var(--cut)));transition:transform .15s,color .2s,background .2s,border-color .2s}
.bk-stepbar>button:not(:disabled):hover{transform:translateY(-2px);color:#fff;border-color:#00f0ff}
.bk-stepbar>button.bk-step-on{box-shadow:inset 0 -2px 0 #00f0ff;animation:bkstep 2.4s ease-in-out infinite}
@keyframes bkstep{50%{background:rgba(0,240,255,.2)}}
.bk-timer{padding:6px 10px;border:1px solid rgba(0,240,255,.25);background:rgba(0,240,255,.05)}
.bk-timer-low{border-color:rgba(255,0,60,.7);background:rgba(255,0,60,.12);color:#fca5a5;animation:bkshake .5s ease 1}
.bk-timer-low b{color:#ff003c;text-shadow:0 0 10px #ff003c;animation:cp-blink 1s steps(2,start) infinite}
.bk-seat-step,.bk-snacks,.bk-pay-step{position:relative;--cut:14px;border:1px solid rgba(0,240,255,.25);background:linear-gradient(160deg,rgba(10,7,18,.92),rgba(18,9,31,.92));animation:bkrise .45s cubic-bezier(.2,.8,.2,1) both}
.bk-seat-step::before,.bk-snacks::before,.bk-pay-step::before{content:"";position:absolute;left:0;right:0;top:0;height:2px;background:linear-gradient(90deg,#00f0ff,#ff003c,#fcee09,#00f0ff);background-size:200% 100%;animation:bkline 4s linear infinite}
@keyframes bkline{to{background-position:200% 0}}
.bk-heading h2{text-shadow:0 0 18px rgba(0,240,255,.25)}
.bk-order-card{position:relative;border-color:rgba(0,240,255,.3);box-shadow:0 0 30px rgba(0,240,255,.07)}
.bk-order-card::before{content:"";position:absolute;left:0;right:0;top:0;height:2px;background:linear-gradient(90deg,#00f0ff,#ff003c);}
.bk-total b{text-shadow:0 0 12px rgba(255,0,60,.6)}
.bk-continue,.bk-pay-btn,.bk-mobile-action{position:relative;overflow:hidden}
.bk-continue::before,.bk-pay-btn::before{content:"";position:absolute;top:0;left:-60%;width:40%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.55),transparent);transform:skewX(-20deg)}
.bk-continue:hover:not(:disabled)::before,.bk-pay-btn:hover:not(:disabled)::before{animation:bksheen .7s ease}
.bk-continue:not(:disabled),.bk-pay-btn:not(:disabled){box-shadow:0 0 18px rgba(255,0,60,.45)}
.bk-seat-chips button{animation:bkpop .35s cubic-bezier(.3,1.7,.5,1)}
@media(max-width:960px){.bk-hud{grid-template-columns:repeat(3,1fr)}.bk-hud-occ{grid-column:1/-1}.bk-swipe-hint{display:block}}
@media(max-width:700px){.bk-cell{width:38px;height:38px;min-width:38px}.bk-seat-line{gap:6px}.bk-seat-row{gap:6px}.bk-hud-tile{padding:8px}.bk-hud-tile svg{display:none}.bk-pick-hint{margin-left:0;width:100%}}
@media(prefers-reduced-motion:reduce){.bk-page *,.bk-page *::before,.bk-page *::after{animation:none!important}}
/* ===== hero banner + poster ===== */
.bk-hero{--cut:16px;position:relative;margin-bottom:18px;min-height:440px;border:1px solid rgba(0,240,255,.3);background:#0a0712;clip-path:polygon(0 0,calc(100% - var(--cut)) 0,100% var(--cut),100% 100%,var(--cut) 100%,0 calc(100% - var(--cut)));overflow:hidden}
.bk-hero-bg{position:absolute;inset:0;background-size:cover;background-position:center 18%;background-repeat:no-repeat;animation:bkdrift 28s ease-in-out infinite alternate}
.bk-hero-bg-poster{filter:blur(8px) saturate(1.3);opacity:.8}
@keyframes bkdrift{from{transform:scale(1)}to{transform:scale(1.05)}}
.bk-hero-shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(5,3,10,.8) 0%,rgba(5,3,10,.35) 32%,rgba(5,3,10,0) 55%),linear-gradient(0deg,rgba(10,7,18,.92) 0%,rgba(10,7,18,.3) 30%,transparent 52%),linear-gradient(135deg,rgba(0,240,255,.06),rgba(255,0,60,.1))}
.bk-hero::before{content:"";position:absolute;inset:0;pointer-events:none;z-index:2;background:repeating-linear-gradient(0deg,rgba(0,0,0,.2) 0 1px,transparent 1px 3px);mix-blend-mode:multiply}
.bk-hero::after{content:"";position:absolute;left:0;right:0;top:0;height:110px;pointer-events:none;z-index:2;background:linear-gradient(180deg,transparent,rgba(0,240,255,.12),transparent);animation:cp-beam 6s linear infinite}
.bk-hero-body{position:relative;z-index:1;display:flex;align-items:flex-end;min-height:440px;padding:30px 34px}
.bk-hero-info{min-width:0;flex:1}
.bk-hero h1{margin:6px 0 14px;font-size:clamp(2rem,5vw,3.4rem);font-weight:800;line-height:1.1;text-shadow:1px 0 rgba(0,240,255,.6),-1px 0 rgba(255,0,60,.6)}
.bk-hero-tags{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:16px}
.bk-screen-badge{font:800 11px ui-monospace,monospace;border:1px solid #67e8f9;color:#67e8f9;background:rgba(0,240,255,.08)}
.bk-badge-IMAX{border-color:#60a5fa;color:#93c5fd}.bk-badge-3D{border-color:#c084fc;color:#d8b4fe}.bk-badge-4DX{border-color:#fb923c;color:#fdba74}.bk-badge-VIP{border-color:#fde047;color:#fde047}
.bk-tag{display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#e5e7f5;font:700 11px ui-monospace,monospace}.bk-tag-star{border-color:rgba(253,224,71,.5);color:#fde047}
.bk-facts{display:flex;flex-wrap:wrap;gap:12px 34px;margin:0}
.bk-facts dt{display:flex;align-items:center;gap:5px;font:700 9px ui-monospace,monospace;letter-spacing:.22em;color:#67e8f9}
.bk-facts dd{margin:4px 0 0;font-size:.95rem;font-weight:700;color:#fff}
.bk-poster-frame{--cut:14px;position:relative;width:128px;flex:none;filter:none;aspect-ratio:2/3;padding:2px;background:linear-gradient(135deg,#00f0ff,#ff003c 55%,#fcee09);clip-path:polygon(0 0,calc(100% - var(--cut)) 0,100% var(--cut),100% 100%,var(--cut) 100%,0 calc(100% - var(--cut)));overflow:hidden}
.bk-poster-frame img{display:block;width:100%;height:100%;object-fit:cover;clip-path:polygon(0 0,calc(100% - var(--cut)) 0,100% var(--cut),100% 100%,var(--cut) 100%,0 calc(100% - var(--cut)))}
.bk-poster-frame::after{content:"";position:absolute;top:0;left:-60%;width:40%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.4),transparent);transform:skewX(-20deg);animation:bksheen 5s ease-in-out infinite 1s}
/* ===== manager blocked ===== */
.bk-blocked{--cut:16px;position:relative;max-width:560px;margin:40px auto;padding:36px 30px;text-align:center;border:1px solid rgba(255,0,60,.5);background:linear-gradient(160deg,rgba(255,0,60,.12),rgba(10,7,18,.95));clip-path:polygon(0 0,calc(100% - var(--cut)) 0,100% var(--cut),100% 100%,var(--cut) 100%,0 calc(100% - var(--cut)));display:flex;flex-direction:column;align-items:center;gap:10px}
.bk-blocked>svg{color:#ff003c;filter:drop-shadow(0 0 12px #ff003c)}
.bk-blocked h2{margin:0;font-size:1.7rem;font-weight:800}.bk-blocked p:not(.bk-mono){color:#cbd0e6;font-size:.92rem;line-height:1.6;margin:0}
.bk-blocked-actions{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:14px}.bk-blocked-actions button{padding:10px 16px;display:inline-flex;align-items:center;gap:7px}
@media(max-width:700px){.bk-hero-body{padding:18px;min-height:300px}.bk-hero{min-height:300px}.bk-facts{gap:10px 18px}.bk-hero{min-height:0}}
@media(prefers-reduced-motion:reduce){.bk-page *{transition:none!important}.bk-spin{animation:none!important}}
`;
