import React, { useEffect, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import { ManagerAPI } from "../../api/client";
import { Spin } from "./ManagerTheme";

const PAGE = 25;
const COLS = "md:grid-cols-[minmax(0,1.5fr)_minmax(0,1.1fr)_minmax(0,1fr)_120px_20px]";

const num = (v) => Number(v) || 0;
const money = (v) => `$${num(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// created_at is stored in UTC as "YYYY-MM-DD HH:MM:SS"; show it in the manager's own time
const bookedAt = (v) => new Date(/Z|[+-]\d\d:?\d\d$/.test(v) ? v : `${String(v).replace(" ", "T")}Z`);
const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const clock = (d) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const dayName = (d, locale) => d.toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const showDay = (v, locale) => {
  const [y, m, d] = String(v).slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" });
};

export default function BookingsPage({ t }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("ALL");
  const [days, setDays] = useState(0); // 0 = all time
  const [open, setOpen] = useState(null);
  const [limit, setLimit] = useState(PAGE);

  useEffect(() => {
    ManagerAPI.bookings().then(setRows).catch((e) => setError(e.message));
  }, []);

  if (error) return <p role="alert" className="text-sm text-red-300">{t(error, error)}</p>;
  if (!rows) return <Spin />;

  const locale = t("en-GB", "km-KH");
  const today = dayStart(new Date());
  const since = days ? today - (days - 1) * 86400000 : 0;

  // the period drives the figures on top; status and search only narrow the list
  const inPeriod = rows.filter((b) => bookedAt(b.created_at).getTime() >= since);
  const confirmed = inPeriod.filter((b) => b.status === "CONFIRMED");
  const count = (s) => (s === "ALL" ? inPeriod.length : inPeriod.filter((b) => b.status === s).length);

  const needle = q.trim().toLowerCase();
  const found = inPeriod.filter(
    (b) =>
      (status === "ALL" || b.status === status) &&
      (!needle || `${b.booking_ref} ${b.username} ${b.email} ${b.title}`.toLowerCase().includes(needle))
  );

  // newest first, under one heading per day
  const groups = [];
  for (const b of found.slice(0, limit)) {
    const at = bookedAt(b.created_at);
    const key = dayStart(at);
    if (groups.at(-1)?.key !== key) {
      const label =
        key === today ? t("Today", "ថ្ងៃនេះ") : key === today - 86400000 ? t("Yesterday", "ម្សិលមិញ") : dayName(at, locale);
      groups.push({ key, label, list: [] });
    }
    groups.at(-1).list.push(b);
  }

  const reset = (set) => (value) => {
    set(value);
    setLimit(PAGE);
    setOpen(null);
  };

  const STATUSES = [
    ["ALL", t("All", "ទាំងអស់")],
    ["CONFIRMED", t("Confirmed", "បានបញ្ជាក់")],
    ["PENDING", t("Waiting to pay", "រង់ចាំការទូទាត់")],
    ["CANCELLED", t("Cancelled", "បានលុបចោល")],
  ].filter(([key]) => key !== "PENDING" || count("PENDING") > 0 || status === "PENDING");

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Figure label={t("Money received", "ប្រាក់ទទួលបាន")} value={money(confirmed.reduce((a, b) => a + num(b.total_price), 0))} />
        <Figure label={t("Confirmed bookings", "ការកក់បានបញ្ជាក់")} value={confirmed.length.toLocaleString()} />
        <Figure label={t("Tickets sold", "សំបុត្រលក់បាន")} value={confirmed.reduce((a, b) => a + num(b.seats), 0).toLocaleString()} />
        <Figure label={t("Cancelled", "បានលុបចោល")} value={count("CANCELLED").toLocaleString()} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-gray-500" />
          <input
            value={q}
            onChange={(e) => reset(setQ)(e.target.value)}
            placeholder={t("Search name, movie or ref…", "ស្វែងរក…")}
            aria-label={t("Search bookings", "ស្វែងរកការកក់")}
            className="w-full border border-white/10 bg-gray-900 py-2.5 pl-9 pr-3 text-sm focus:border-cyan-300 focus:outline-none"
          />
        </label>
        <select
          value={days}
          onChange={(e) => reset(setDays)(Number(e.target.value))}
          aria-label={t("Booked in", "កក់ក្នុង")}
          className="border border-white/10 bg-gray-900 px-3 py-2.5 text-sm"
        >
          <option value={0}>{t("All time", "គ្រប់ពេល")}</option>
          <option value={1}>{t("Booked today", "កក់ថ្ងៃនេះ")}</option>
          <option value={7}>{t("Last 7 days", "៧ ថ្ងៃចុងក្រោយ")}</option>
          <option value={30}>{t("Last 30 days", "៣០ ថ្ងៃចុងក្រោយ")}</option>
        </select>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {STATUSES.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={status === key}
            onClick={() => reset(setStatus)(key)}
            className={`border bg-gray-900 px-4 py-2 text-sm font-bold transition ${
              status === key ? "border-cyan-300 text-cyan-300" : "border-white/10 text-gray-400 hover:text-white"
            }`}
          >
            {label} <span className="ml-1 text-xs font-medium tabular-nums">{count(key)}</span>
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-gray-800 bg-gray-900 p-2 sm:p-4">
        {found.length > 0 && (
          <div className={`hidden gap-4 px-3 pb-1 font-mono text-[10px] uppercase tracking-widest text-cyan-300 md:grid ${COLS}`}>
            <span>{t("Movie & customer", "ភាពយន្ត និងអតិថិជន")}</span>
            <span>{t("Screening", "ការបញ្ចាំង")}</span>
            <span>{t("Seats & food", "កៅអី និងអាហារ")}</span>
            <span className="text-right">{t("Total", "សរុប")}</span>
          </div>
        )}

        {groups.map((g) => (
          <section key={g.key}>
            <h3 className="border-b border-white/10 px-3 pb-2 pt-4 text-xs font-bold text-gray-400">{g.label}</h3>
            {g.list.map((b) => (
              <Booking key={b.booking_id} b={b} open={open === b.booking_id} onToggle={() => setOpen(open === b.booking_id ? null : b.booking_id)} t={t} locale={locale} />
            ))}
          </section>
        ))}

        {found.length === 0 && <p className="py-10 text-center text-sm text-gray-500">{t("No bookings match.", "រកមិនឃើញការកក់។")}</p>}

        {found.length > limit && (
          <button type="button" onClick={() => setLimit(limit + PAGE)} className="mt-3 w-full py-2 text-sm font-bold text-cyan-300 underline">
            {t("Show more", "បង្ហាញបន្ថែម")} ({found.length - limit})
          </button>
        )}
      </div>
    </div>
  );
}

function Booking({ b, open, onToggle, t, locale }) {
  const cancelled = b.status === "CANCELLED";
  const at = bookedAt(b.created_at);
  const foodCount = num(b.food_items);

  return (
    <div className="border-b border-white/5">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className={`grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-3 py-3 text-left transition hover:bg-white/5 ${COLS}`}
      >
        <span className={`min-w-0 ${cancelled ? "opacity-70" : ""}`}>
          <span className="block truncate text-sm font-bold text-white">{b.title}</span>
          <span className="block truncate text-xs text-gray-400">{b.username} · {clock(at)}</span>
        </span>

        <span className={`col-start-1 text-sm md:col-start-auto ${cancelled ? "opacity-70" : ""}`}>
          <span className="block">{showDay(b.show_date, locale)} · {String(b.start_time).slice(0, 5)}</span>
          <span className="block text-xs text-gray-500">{b.hall_name}{String(b.hall_name).includes(b.screen_type) ? "" : ` · ${b.screen_type}`}</span>
        </span>

        <span className={`col-start-1 min-w-0 text-sm md:col-start-auto ${cancelled ? "opacity-70" : ""}`}>
          <span className="block truncate">{cancelled ? t("Seats released", "បានដោះលែងកៅអី") : b.seat_labels.join(", ") || "—"}</span>
          {foodCount > 0 && <span className="block text-xs text-gray-500">+ {foodCount} {t("food & drink", "អាហារ")}</span>}
        </span>

        <span className="col-start-2 row-start-1 text-right md:col-start-auto md:row-start-auto">
          <span className={`block text-sm font-extrabold tabular-nums ${cancelled ? "text-gray-500 line-through" : "text-white"}`}>{money(b.total_price)}</span>
          <Status value={b.status} t={t} />
        </span>

        <ChevronDown className={`hidden h-4 w-4 text-gray-500 transition md:block ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="grid gap-5 bg-white/5 px-4 py-4 text-sm sm:grid-cols-2">
          <dl className="space-y-1.5">
            <Line label={t("Ref", "លេខ")} value={<span className="font-mono">{b.booking_ref}</span>} />
            <Line label={t("Email", "អ៊ីមែល")} value={<span className="block max-w-[200px] break-all">{b.email}</span>} />
            <Line label={t("Booked", "បានកក់")} value={`${dayName(at, locale)} · ${clock(at)}`} />
            <Line label={t("Paid with", "ទូទាត់ដោយ")} value={b.method || "—"} />
            {!cancelled && <Line label={t("Seats", "កៅអី")} value={b.seat_labels.join(", ") || "—"} />}
          </dl>
          <dl className="space-y-1.5">
            {!cancelled && <Line label={t("Tickets", "សំបុត្រ")} value={money(num(b.subtotal) - b.food.reduce((a, f) => a + num(f.quantity) * num(f.unit_price), 0))} />}
            {b.food.map((f, i) => (
              <Line key={i} label={`${f.quantity} × ${f.name}${f.size && !f.name.includes("(") ? ` (${f.size})` : ""}`} value={money(num(f.quantity) * num(f.unit_price))} />
            ))}
            <Line label={t("Before discount", "មុនបញ្ចុះតម្លៃ")} value={money(b.subtotal)} />
            {num(b.discount) > 0 && <Line label={t("Discount", "បញ្ចុះតម្លៃ")} value={`−${money(b.discount)}`} />}
            <Line label={<b>{t("Total", "សរុប")}</b>} value={<b>{money(b.total_price)}</b>} />
          </dl>
        </div>
      )}
    </div>
  );
}

const Status = ({ value, t }) => {
  const look = {
    CONFIRMED: ["text-green-400", t("Confirmed", "បានបញ្ជាក់")],
    PENDING: ["text-yellow-400", t("Waiting to pay", "រង់ចាំការទូទាត់")],
    CANCELLED: ["text-gray-500", t("Cancelled", "បានលុបចោល")],
  }[value] || ["text-gray-500", value];
  return <span className={`block text-[11px] font-bold ${look[0]}`}>{look[1]}</span>;
};

const Figure = ({ label, value }) => (
  <div className="rounded-2xl border border-gray-800 bg-gray-900 p-4">
    <p className="text-xs text-gray-400">{label}</p>
    <p className="mt-1 text-2xl font-extrabold tabular-nums text-white">{value}</p>
  </div>
);

const Line = ({ label, value }) => (
  <div className="flex justify-between gap-4">
    <dt className="min-w-0 text-gray-400">{label}</dt>
    <dd className="flex-none text-right">{value}</dd>
  </div>
);
