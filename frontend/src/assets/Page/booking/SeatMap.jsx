import React, { useMemo, useState } from "react";
import { Minus, Plus, Sparkles, Eraser, Armchair, Radio, Ticket, MousePointerClick } from "lucide-react";
import { groupSeatsByRow, hasSingleSeatGap, seatTypeOf } from "./seatUtils";
import { SeatMapFrame, SeatRow, Seat, Aisle, RowGap, ScreenCurve, SeatLegend, arcOffset } from "./SeatKit";

const KINDS = ["standard", "premium", "vip"];
const kindOf = (seat) => {
  const k = seatTypeOf(seat).toLowerCase();
  return KINDS.includes(k) ? k : "standard";
};
const TYPE_NAME = { standard: "Standard", premium: "Premium", vip: "VIP" };

export default function SeatMap({ t, seats, selected, onToggle, onClear, onBestAvailable, seatCount, setSeatCount, warning }) {
  const [zoom, setZoom] = useState(1);
  const rows = useMemo(() => groupSeatsByRow(seats), [seats]);
  const gapWarning = hasSingleSeatGap(seats, selected);

  const prices = useMemo(() => {
    const result = {};
    seats.forEach((seat) => {
      const type = seatTypeOf(seat);
      if (!result[type]) result[type] = Number(seat.price);
    });
    return result;
  }, [seats]);

  const stats = useMemo(() => {
    const total = seats.length;
    const free = seats.filter((s) => s.status === "AVAILABLE").length;
    const taken = total - free;
    return { total, free, taken, pct: total ? Math.round((taken / total) * 100) : 0 };
  }, [seats]);

  const picked = useMemo(
    () => seats.filter((s) => selected.includes(s.show_seat_id)),
    [seats, selected]
  );
  const pickedTotal = picked.reduce((sum, s) => sum + Number(s.price || 0), 0);
  const remaining = seatCount - picked.length;

  const hint =
    picked.length === 0
      ? t("Tap a seat, or let us pick the best ones", "ចុចលើកៅអី ឬអោយយើងជ្រើសរើសឱ្យ")
      : remaining > 0
        ? t(`Pick ${remaining} more`, `ជ្រើសបន្ថែម ${remaining}`)
        : t("Seats locked in — hit Continue", "កៅអីរួចរាល់ — ចុចបន្ត");

  return (
    <div className="bk-seat-step">
      {/* ── live HUD ─────────────────────────────────────────── */}
      <div className="bk-hud">
        <div className="bk-hud-tile">
          <Armchair size={16} />
          <div><small>{t("FREE", "ទំនេរ")}</small><b>{stats.free}<em>/{stats.total}</em></b></div>
        </div>
        <div className="bk-hud-tile bk-hud-red">
          <Ticket size={16} />
          <div><small>{t("SELECTED", "បានជ្រើស")}</small><b>{picked.length}<em>/{seatCount}</em></b></div>
        </div>
        <div className="bk-hud-tile bk-hud-yellow">
          <Radio size={16} />
          <div><small>{t("SUBTOTAL", "សរុបរង")}</small><b>${pickedTotal.toFixed(2)}</b></div>
        </div>
        <div className="bk-hud-occ" title={`${stats.taken} / ${stats.total}`}>
          <div className="bk-hud-occ-top"><small>{t("HALL OCCUPANCY", "អត្រាពេញបន្ទប់")}</small><b>{stats.pct}%</b></div>
          <div className="bk-hud-bar"><i style={{ "--w": `${stats.pct}%` }} /></div>
        </div>
      </div>

      {/* ── toolbar ─────────────────────────────────────────── */}
      <div className="bk-helper">
        <div>
          <p className="bk-mono">// {t("HOW MANY SEATS?", "ចំនួនកៅអី?")}</p>
          <div className="bk-stepper">
            <button type="button" onClick={() => setSeatCount(Math.max(1, seatCount - 1))} aria-label={t("Decrease seats", "បន្ថយកៅអី")}><Minus size={15} /></button>
            <b key={seatCount} className="bk-bump">{seatCount}</b>
            <button type="button" onClick={() => setSeatCount(Math.min(8, seatCount + 1))} aria-label={t("Increase seats", "បន្ថែមកៅអី")}><Plus size={15} /></button>
          </div>
        </div>
        <button type="button" className="bk-best" onClick={onBestAvailable}><Sparkles size={14} /> {t("Best available", "កៅអីល្អបំផុត")}</button>
        <button type="button" className="bk-clear" onClick={onClear} disabled={!picked.length}><Eraser size={14} /> {t("Clear", "សម្អាត")}</button>
        <div className="bk-zoom">
          <button type="button" onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.1).toFixed(2)))} aria-label={t("Zoom out", "បង្រួម")}><Minus size={14} /></button>
          <span>{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.1).toFixed(2)))} aria-label={t("Zoom in", "ពង្រីក")}><Plus size={14} /></button>
        </div>
      </div>

      {(warning || gapWarning) && (
        <p className="bk-warning" role="alert">{warning || t("One empty seat remains between your selected seats.", "នៅសល់កៅអីទទេមួយចន្លោះរវាងកៅអីដែលបានជ្រើស។")}</p>
      )}

      {/* ── screen ─────────────────────────────────────────── */}
      <ScreenCurve label={t("SCREEN", "អេក្រង់")} badge="" />

      {/* ── seats ─────────────────────────────────────────── */}
      <div className="bk-seat-zoom" style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }}>
        <SeatMapFrame>
          {rows.map(({ row, seats: rowSeats }, rowIndex) => {
            const midpoint = Math.ceil(rowSeats.length / 2);
            return (
              <React.Fragment key={row}>
                <SeatRow letter={row}>
                  {rowSeats.map((seat, index) => {
                    const kind = kindOf(seat);
                    const booked = seat.status !== "AVAILABLE";
                    const isSelected = selected.includes(seat.show_seat_id);
                    return (
                      <React.Fragment key={seat.show_seat_id}>
                        {rowSeats.length > 8 && index === midpoint && <Aisle />}
                        <Seat
                          label={String(seat.seat_col)}
                          kind={kind}
                          state={booked ? "booked" : isSelected ? "selected" : "available"}
                          arc={arcOffset(index, rowSeats.length)}
                          ariaLabel={`Row ${row} seat ${seat.seat_col}, ${TYPE_NAME[kind]}, $${Number(seat.price || 0).toFixed(2)}${booked ? ", booked" : ""}`}
                          onClick={() => onToggle(seat)}
                        />
                      </React.Fragment>
                    );
                  })}
                </SeatRow>
                {rows.length >= 6 && rowIndex === Math.floor(rows.length / 2) - 1 && <RowGap />}
              </React.Fragment>
            );
          })}
        </SeatMapFrame>
      </div>
      <p className="bk-swipe-hint">{t("Swipe sideways to see the whole hall", "អូសទៅឆ្វេងស្តាំដើម្បីមើលទាំងមូល")}</p>

      {/* ── legend ─────────────────────────────────────────── */}
      <SeatLegend
        labels={{
          standard: t("Standard", "ធម្មតា"),
          premium: t("Premium", "ព្រីមៀម"),
          vip: t("VIP", "VIP"),
          selected: t("Selected", "បានជ្រើស"),
          booked: t("Booked", "បានកក់"),
        }}
        prices={{
          ...(prices.STANDARD != null && { standard: prices.STANDARD }),
          ...(prices.PREMIUM != null && { premium: prices.PREMIUM }),
          ...(prices.VIP != null && { vip: prices.VIP }),
        }}
      />

      {/* ── your pick ─────────────────────────────────────── */}
      <div className={`bk-pick ${remaining <= 0 && picked.length ? "bk-pick-done" : ""}`}>
        <p className="bk-mono">// {t("YOUR PICK", "ជម្រើសរបស់អ្នក")}</p>
        <div className="bk-pick-body">
          {picked.length ? (
            picked.map((s) => (
              <button type="button" key={s.show_seat_id} className="bk-pick-chip" onClick={() => onToggle(s)} title={t("Remove seat", "ដកកៅអី")}>
                {s.seat_row}{s.seat_col}<small>${Number(s.price).toFixed(2)}</small>
              </button>
            ))
          ) : (
            <span className="bk-pick-empty"><MousePointerClick size={15} /></span>
          )}
          <span className="bk-pick-hint">{hint}</span>
        </div>
      </div>
    </div>
  );
}
