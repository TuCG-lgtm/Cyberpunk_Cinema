import React, { useState } from "react";
import { ChevronUp, ChevronDown, X, Lock, Loader2 } from "lucide-react";

export default function OrderPanel({
  t, isKhmer, st, poster, selectedSeats, foodLines, subtotal, estDiscount, discountPct, estTotal,
  promo, step, busy, canContinue, disabledReason, onRemoveSeat, onBack, onContinue, onPay,
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <aside className="bk-order">
        <div className="bk-order-card">
          <div className="bk-order-head">
            {poster && <div className="bk-poster-frame"><img src={poster} alt="" /></div>}
            <div>
              <p className="bk-mono">// {t("YOUR ORDER", "ការកម្មង់")}</p>
              <b>{isKhmer && st.title_km ? st.title_km : st.title}</b>
              <span>{String(st.show_date).slice(0, 10)} · {String(st.start_time).slice(0, 5)}</span>
              <span>{st.cinema} · {t("Floor", "ជាន់")} {st.floor}</span>
            </div>
          </div>
          {selectedSeats.length ? (
            <div className="bk-seat-chips">
              {selectedSeats.map((seat) => (
                <button type="button" key={seat.show_seat_id} onClick={() => onRemoveSeat(seat)} title={t("Remove seat", "ដកកៅអី")}>
                  {seat.seat_row}{seat.seat_col} · {seat.seat_type} · ${Number(seat.price).toFixed(2)} <X size={12} />
                </button>
              ))}
            </div>
          ) : <p className="bk-no-seats">{t("Select at least 1 seat", "ជ្រើសកៅអីយ៉ាងតិច 1")}</p>}
          {foodLines.length > 0 && (
            <div className="bk-order-lines">
              {foodLines.map((line) => (
                <div key={line.item.id}>
                  <span>{line.qty}× {isKhmer && line.item.nameKm ? line.item.nameKm : line.item.name}</span>
                  <b>${(line.item.price * line.qty).toFixed(2)}</b>
                </div>
              ))}
            </div>
          )}
          <div className="bk-totals">
            <div><span>{t("Subtotal", "សរុបរង")}</span><b>${subtotal.toFixed(2)}</b></div>
            {estDiscount > 0 && <div className="bk-discount"><span>{t("Discount", "បញ្ចុះតម្លៃ")} ({discountPct}%)</span><b>−${estDiscount.toFixed(2)}</b></div>}
            <div className="bk-total"><span>{t("Total", "សរុប")}</span><b>${estTotal.toFixed(2)}</b></div>
          </div>
          {disabledReason && <p className="bk-disabled">{disabledReason}</p>}
          <div className="bk-order-actions">
            {step > 1 && <button type="button" className="bk-back" onClick={onBack}>{t("Back", "ថយក្រោយ")}</button>}
            {step < 3 ? (
              <button type="button" className="bk-continue" disabled={!canContinue} onClick={onContinue}>{t("Continue", "បន្ត")}</button>
            ) : (
              <button type="button" className="bk-pay-btn" disabled={busy || !canContinue} onClick={onPay}>
                {busy ? <Loader2 size={16} className="bk-spin" /> : <Lock size={16} />}
                {busy ? t("Processing…", "កំពុងដំណើរការ…") : t(`Pay $${estTotal.toFixed(2)}`, `ទូទាត់ $${estTotal.toFixed(2)}`)}
              </button>
            )}
          </div>
        </div>
      </aside>

      <div className={`bk-mobile-order ${expanded ? "bk-mobile-open" : ""}`}>
        {expanded && (
          <div className="bk-mobile-details">
            <b>{selectedSeats.length} {t("seats", "កៅអី")}</b>
            {selectedSeats.map((seat) => (
              <button type="button" key={seat.show_seat_id} onClick={() => onRemoveSeat(seat)}>
                {seat.seat_row}{seat.seat_col} · ${Number(seat.price).toFixed(2)} <X size={12} />
              </button>
            ))}
            {estDiscount > 0 && <p>{t("Discount", "បញ្ចុះតម្លៃ")} −${estDiscount.toFixed(2)}</p>}
          </div>
        )}
        <button type="button" className="bk-mobile-expand" onClick={() => setExpanded((v) => !v)}>
          <span>{selectedSeats.length} {t("seats", "កៅអី")} · ${estTotal.toFixed(2)}</span>
          {expanded ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
        </button>
        {step < 3 ? (
          <button type="button" className="bk-mobile-action" disabled={!canContinue} onClick={onContinue}>{t("Continue", "បន្ត")}</button>
        ) : (
          <button type="button" className="bk-mobile-action" disabled={busy || !canContinue} onClick={onPay}>
            {busy ? t("Processing…", "កំពុងដំណើរការ…") : t(`Pay $${estTotal.toFixed(2)}`, `ទូទាត់ $${estTotal.toFixed(2)}`)}
          </button>
        )}
      </div>
    </>
  );
}
