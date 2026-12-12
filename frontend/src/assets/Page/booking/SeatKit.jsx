// frontend/src/assets/Page/booking/SeatKit.jsx
// Visual building blocks for the seat map. These only draw things: they hold no booking logic.
import React from "react";
import "./seatKit.css";

// Curve helper: seats at the edge of a row sit a little closer to the screen.
// index = seat position in the row (0-based), count = number of seats in the row.
export const arcOffset = (index, count, max = 6) => {
  const d = index - (count - 1) / 2;
  return Math.min(max, d * d * 0.1);
};

// kind: "standard" | "premium" | "vip"   state: "available" | "selected" | "booked"
export function SeatShape({ kind = "standard", state = "available", label = "" }) {
  return (
    <svg
      className={`sk-shape sk-${kind} is-${state}`}
      viewBox="0 0 32 30"
      aria-hidden="true"
      focusable="false"
    >
      <rect className="sk-arm" x="1" y="11" width="6" height="15" rx="3" />
      <rect className="sk-arm" x="25" y="11" width="6" height="15" rx="3" />
      <rect className="sk-back" x="6" y="2" width="20" height="17" rx="5" />
      <rect className="sk-cush" x="6" y="18" width="20" height="9" rx="3" />
      {state === "selected" ? (
        <path className="sk-mark" d="M11.5 10.5 L15 14 L21 7.5" />
      ) : state === "booked" ? (
        <path className="sk-x" d="M12 6.5 L20 14.5 M20 6.5 L12 14.5" />
      ) : label !== "" ? (
        <text className="sk-num" x="16" y="14.2" textAnchor="middle">
          {label}
        </text>
      ) : null}
    </svg>
  );
}

// One clickable seat. Pass your existing onClick; a booked seat is disabled.
export function Seat({ label, kind = "standard", state = "available", arc = 0, ariaLabel, onClick }) {
  return (
    <button
      type="button"
      className="sk-seat"
      style={{ "--arc": arc }}
      disabled={state === "booked"}
      aria-pressed={state === "selected"}
      aria-label={ariaLabel}
      title={ariaLabel}
      onClick={onClick}
    >
      <SeatShape kind={kind} state={state} label={label} />
    </button>
  );
}

// A row with the letter on both sides.
export function SeatRow({ letter, groupLabel, children }) {
  return (
    <div className="sk-row" role="group" aria-label={groupLabel || `Row ${letter}`}>
      <span className="sk-row-label" aria-hidden="true">{letter}</span>
      <div className="sk-seats">{children}</div>
      <span className="sk-row-label" aria-hidden="true">{letter}</span>
    </div>
  );
}

export const Aisle = () => <span className="sk-aisle" aria-hidden="true" />;
export const RowGap = () => <div className="sk-rowgap" aria-hidden="true" />;

export function SeatMapFrame({ children }) {
  return <div className="sk-map">{children}</div>;
}

// Curved neon screen with a light cone and an optional format badge (2D, IMAX...).
export function ScreenCurve({ label = "SCREEN", badge = "" }) {
  return (
    <div className="sk-screen">
      <svg className="sk-screen-svg" viewBox="0 0 640 74" role="img" aria-label={label}>
        <defs>
          <linearGradient id="sk-line" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#ff003c" stopOpacity="0" />
            <stop offset="0.15" stopColor="#ff003c" />
            <stop offset="0.5" stopColor="#ff6b8a" />
            <stop offset="0.85" stopColor="#ff003c" />
            <stop offset="1" stopColor="#ff003c" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="sk-cone" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ff003c" stopOpacity="0.22" />
            <stop offset="1" stopColor="#ff003c" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M10 46 Q320 -2 630 46 L540 74 L100 74 Z" fill="url(#sk-cone)" />
        <path d="M10 46 Q320 -2 630 46" fill="none" stroke="url(#sk-line)" strokeWidth="10" strokeLinecap="round" opacity="0.22" />
        <path d="M10 46 Q320 -2 630 46" fill="none" stroke="url(#sk-line)" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <p className="sk-screen-label">{label}</p>
      {badge ? <span className="sk-screen-badge">{badge}</span> : null}
    </div>
  );
}

// labels = { standard, premium, vip, selected, booked }   prices = { standard, premium, vip } (numbers, optional)
export function SeatLegend({ labels, prices = {} }) {
  const money = (v) => (v == null || v === "" ? "" : ` $${Number(v).toFixed(2)}`);
  const items = [
    { kind: "standard", state: "available", text: `${labels.standard}${money(prices.standard)}` },
    { kind: "premium", state: "available", text: `${labels.premium}${money(prices.premium)}` },
    { kind: "vip", state: "available", text: `${labels.vip}${money(prices.vip)}` },
    { kind: "standard", state: "selected", text: labels.selected },
    { kind: "standard", state: "booked", text: labels.booked },
  ];
  return (
    <ul className="sk-legend">
      {items.map((i) => (
        <li key={`${i.kind}-${i.state}`}>
          <SeatShape kind={i.kind} state={i.state} />
          <span>{i.text}</span>
        </li>
      ))}
    </ul>
  );
}
