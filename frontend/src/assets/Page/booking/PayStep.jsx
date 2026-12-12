import React, { useEffect, useState } from "react";
import {
  CreditCard, Wallet, QrCode, Smartphone, Check, Tag, X, Loader2,
  ShieldCheck, CheckCircle2, AlertCircle,
} from "lucide-react";
import { Link } from "react-router-dom";
import { OffersAPI, CollectionAPI, Auth } from "../../../api/client";

const METHODS = [
  { key: "VISA", label: "Visa", icon: CreditCard, en: "Credit / debit card", km: "កាតឥណទាន / ឥណពន្ធ" },
  { key: "MASTERCARD", label: "MasterCard", icon: CreditCard, en: "Credit / debit card", km: "កាតឥណទាន / ឥណពន្ធ" },
  { key: "KHQR", label: "KHQR", icon: QrCode, en: "Scan to pay", km: "ស្កេនដើម្បីបង់" },
  { key: "ABA", label: "ABA Pay", icon: Smartphone, en: "Mobile banking", km: "ធនាគារលើទូរស័ព្ទ" },
  { key: "PAYPAL", label: "PayPal", icon: Wallet, en: "Online wallet", km: "កាបូបអនឡាញ" },
];

export default function PayStep({
  t, coupon, setCoupon, method, setMethod, livePromos, liveOffersLoaded,
  oldPromos, estDiscount, estTotal, promo,
}) {
  const [typed, setTyped] = useState(coupon);
  const [promoMessage, setPromoMessage] = useState(null); // { ok, text }
  const [applying, setApplying] = useState(false);
  const [myCodes, setMyCodes] = useState([]); // unused codes bought with collection points
  useEffect(() => {
    if (!Auth.token) return;
    CollectionAPI.get()
      .then((c) => setMyCodes((c.codes || []).filter((x) => !x.used)))
      .catch(() => {});
  }, []);

  useEffect(() => setTyped(coupon), [coupon]);

  const okMsg = (code) => ({ ok: true, text: t(`${code} applied`, `${code} បានប្រើ`) });
  const badMsg = () => ({ ok: false, text: t("Code not valid", "កូដមិនត្រឹមត្រូវ") });

  const applyCode = async () => {
    const code = typed.trim().toUpperCase();
    if (!code) {
      setCoupon("");
      setPromoMessage(null);
      return;
    }
    setApplying(true);
    try {
      const result = await OffersAPI.checkCode(code);
      if (result.valid) {
        setCoupon(code);
        setPromoMessage(okMsg(code));
      } else {
        setCoupon("");
        setPromoMessage(badMsg());
      }
    } catch {
      setCoupon(code);
      const fallback = oldPromos.find((p) => p.code === code);
      setPromoMessage(fallback ? okMsg(code) : badMsg());
    } finally {
      setApplying(false);
    }
  };

  const removeCode = () => {
    setCoupon("");
    setTyped("");
    setPromoMessage(null);
  };

  const chips = liveOffersLoaded ? livePromos : oldPromos;

  return (
    <section className="bk-pay-step">
      <div className="bk-heading">
        <p className="bk-mono">// {t("PAYMENT", "ការទូទាត់")}</p>
        <h2>{t("Choose a payment method", "ជ្រើសរើសវិធីទូទាត់")}</h2>
      </div>

      <div className="bk-payment-grid" role="radiogroup" aria-label={t("Payment method", "វិធីទូទាត់")}>
        {METHODS.map((p) => {
          const Icon = p.icon;
          const on = method === p.key;
          return (
            <label key={p.key} className={`bk-payment ${on ? "bk-payment-on" : ""}`}>
              <input type="radio" name="payment" value={p.key} checked={on} onChange={() => setMethod(p.key)} />
              <span className="bk-payment-icon"><Icon size={20} /></span>
              <span className="bk-payment-text">
                <b>{p.label}</b>
                <small>{t(p.en, p.km)}</small>
              </span>
              <span className="bk-payment-check">{on && <Check size={13} strokeWidth={3} />}</span>
            </label>
          );
        })}
      </div>

      <div className="bk-promo">
        <div className="bk-promo-head">
          <Tag size={15} />
          <span>{t("Promo code", "កូដបញ្ចុះតម្លៃ")}</span>
        </div>

        {coupon && promo ? (
          <div className="bk-promo-applied">
            <CheckCircle2 size={20} />
            <div>
              <b>{coupon}</b>
              <small>
                {promo.pct}% {t("off", "បញ្ចុះ")}
                {estDiscount > 0 && ` · ${t("you save", "សន្សំបាន")} $${estDiscount.toFixed(2)}`}
              </small>
            </div>
            <button type="button" onClick={removeCode} aria-label={t("Remove promo code", "ដកកូដ")}>
              <X size={16} />
            </button>
          </div>
        ) : (
          <>
            <form className="bk-promo-box" onSubmit={(e) => { e.preventDefault(); applyCode(); }}>
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value.toUpperCase())}
                placeholder={t("Enter a promo code", "បញ្ចូលកូដបញ្ចុះតម្លៃ")}
                aria-label={t("Promo code", "កូដបញ្ចុះតម្លៃ")}
              />
              <button type="submit" disabled={applying || !typed.trim()}>
                {applying ? <Loader2 size={15} className="bk-spin" /> : t("Apply", "ប្រើ")}
              </button>
            </form>
            {promoMessage && (
              <p className={`bk-promo-message ${promoMessage.ok ? "bk-promo-valid" : "bk-promo-bad"}`} role="status">
                {promoMessage.ok ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />} {promoMessage.text}
              </p>
            )}
            {Auth.token && (
              <div className="bk-promo-chips" aria-label={t("Your reward codes", "កូដរង្វាន់របស់អ្នក")}>
                {myCodes.map((c) => (
                  <button
                    type="button"
                    key={c.code}
                    onClick={() => {
                      setTyped(c.code);
                      setCoupon(c.code);
                      setPromoMessage(okMsg(c.code));
                    }}
                  >
                    <b>{c.code}</b>
                    <span>-{c.pct}% · {t("YOURS", "របស់អ្នក")}</span>
                  </button>
                ))}
                <Link to="/favorites" style={{ alignSelf: "center", fontSize: 12, textDecoration: "underline" }}>
                  {myCodes.length
                    ? t("Get more with points", "ទទួលបានបន្ថែមដោយពិន្ទុ")
                    : t("Spend your points on a discount code", "ប្រើពិន្ទុរបស់អ្នកដើម្បីទទួលកូដបញ្ចុះតម្លៃ")}
                </Link>
              </div>
            )}
            {chips.length > 0 && (
              <div className="bk-promo-chips" aria-label={t("Available offers", "ការផ្តល់ជូន")}>
                {chips.map((p) => (
                  <button
                    type="button"
                    key={p.code}
                    onClick={() => {
                      setTyped(p.code);
                      setCoupon(p.code);
                      setPromoMessage(okMsg(p.code));
                    }}
                  >
                    <b>{p.code}</b>
                    <span>-{p.pct}%</span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <div className="bk-due">
        <span><ShieldCheck size={16} /> {t("Total due", "ចំនួនត្រូវបង់")}</span>
        <b>${estTotal.toFixed(2)}</b>
      </div>
    </section>
  );
}
