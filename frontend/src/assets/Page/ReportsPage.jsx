import React, { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { ManagerAPI } from "../../api/client";
import { Spin } from "./ManagerTheme";

// One topic on screen at a time; printing puts the ticked topics on paper together.
const TOPICS = [
  { key: "sales", en: "Sales", km: "ការលក់" },
  { key: "movies", en: "Movies", km: "ភាពយន្ត" },
  { key: "food", en: "Food & drink", km: "អាហារ" },
  { key: "customers", en: "Customers", km: "អតិថិជន" },
];

const num = (v) => Number(v) || 0;
const money = (v) => `$${num(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const percent = (part, whole) => (num(whole) ? Math.round((num(part) / num(whole)) * 100) : 0);

export default function ReportsPage({ t }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [topic, setTopic] = useState("sales");
  const [picking, setPicking] = useState(false);
  const [printed, setPrinted] = useState({ sales: true, movies: true, food: true, customers: true });

  useEffect(() => {
    Promise.all([ManagerAPI.reports(), ManagerAPI.occupancy()])
      .then(([report, screenings]) => setData({ report, screenings }))
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <p role="alert" className="text-sm text-red-300">{t(error, error)}</p>;
  if (!data) return <Spin />;

  const { report, screenings } = data;
  const tickets = num(report.split.ticketRevenue);
  const food = num(report.split.foodRevenue);
  const discounts = num(report.split.discounts);
  const sold = report.byHall.reduce((a, h) => a + num(h.seats_sold), 0);
  const offered = report.byHall.reduce((a, h) => a + num(h.seats_offered), 0);
  const printedOn = new Date().toLocaleString();

  // each topic is shown on screen when picked, and on paper when ticked
  const show = (key) => `${topic === key ? "block" : "hidden"} ${printed[key] ? "print:block" : "print:hidden"} space-y-4`;

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="tablist">
          {TOPICS.map((x) => (
            <button
              key={x.key}
              role="tab"
              aria-selected={topic === x.key}
              onClick={() => setTopic(x.key)}
              className={`border px-4 py-2 text-sm font-bold transition ${
                topic === x.key ? "border-cyan-300 bg-gray-900 text-cyan-300" : "border-white/10 bg-gray-900 text-gray-400 hover:text-white"
              }`}
            >
              {t(x.en, x.km)}
            </button>
          ))}
        </div>

        <div className="flex items-start gap-2">
          <div className="relative text-xs">
            <button type="button" aria-expanded={picking} onClick={() => setPicking(!picking)} className="border border-white/10 bg-gray-900 px-3 py-2.5 text-gray-300 hover:text-white">
              {t("What to print", "អ្វីត្រូវបោះពុម្ព")} ▾
            </button>
            {picking && <div className="absolute right-0 z-20 mt-1 w-44 space-y-2 border border-cyan-400/40 bg-gray-900 p-3">
              {TOPICS.map((x) => (
                <label key={x.key} className="flex items-center gap-2">
                  <input type="checkbox" checked={printed[x.key]} onChange={(e) => setPrinted({ ...printed, [x.key]: e.target.checked })} />
                  {t(x.en, x.km)}
                </label>
              ))}
            </div>}
          </div>
          <button onClick={() => window.print()} className="flex items-center gap-2 bg-red-600 px-4 py-2.5 text-xs font-bold text-white">
            <Printer className="h-3.5 w-3.5" />
            {t("Print / Save PDF", "បោះពុម្ព / រក្សាទុក PDF")}
          </button>
        </div>
      </div>

      <div className="print-area space-y-5">
        <div className="print-header" style={{ borderBottom: "2px solid #000", paddingBottom: "3mm" }}>
          <h1 style={{ fontSize: "20pt", fontWeight: 800, margin: 0 }}>CyberpunkCinema</h1>
          <p style={{ fontSize: "10pt", margin: "2px 0 0" }}>Management Report · របាយការណ៍គ្រប់គ្រង · {printedOn}</p>
        </div>

        {/* the four numbers that matter, always on top */}
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Figure label={t("Total income", "ចំណូលសរុប")} value={money(tickets + food - discounts)} note={discounts > 0 ? `${t("after discounts of", "ក្រោយបញ្ចុះតម្លៃ")} ${money(discounts)}` : ""} />
          <Figure label={t("From tickets", "ពីសំបុត្រ")} value={money(tickets)} note={`${percent(tickets, tickets + food)}%`} />
          <Figure label={t("From food & drink", "ពីអាហារ")} value={money(food)} note={`${percent(food, tickets + food)}%`} />
          <Figure label={t("Seats filled", "កៅអីពេញ")} value={`${percent(sold, offered)}%`} note={`${sold.toLocaleString()} / ${offered.toLocaleString()}`} />
        </div>

        <section className={show("sales")}>
          <PrintTitle>{t("Sales", "ការលក់")}</PrintTitle>
          <Box title={t("Halls", "សាល")}>
            <Bars
              rows={report.byHall.map((h) => ({
                key: h.hall_id,
                label: `${h.hall_name} · ${t("Floor", "ជាន់")} ${h.floor}`,
                value: num(h.revenue),
                note: `${num(h.seats_sold)} ${t("seats sold", "កៅអីលក់")}`,
              }))}
              t={t}
            />
          </Box>
          <div className="grid gap-4 lg:grid-cols-2 print:block">
            <Box title={t("Seat types", "ប្រភេទកៅអី")}>
              <Bars rows={report.bySeatType.map((s) => ({ key: s.seat_type, label: s.seat_type, value: num(s.revenue), note: `${num(s.sold)} ${t("sold", "លក់")}` }))} t={t} />
            </Box>
            <Box title={t("Screen formats", "ប្រភេទអេក្រង់")}>
              <Bars rows={report.byScreen.map((s) => ({ key: s.screen_type, label: s.screen_type, value: num(s.revenue), note: `${num(s.sold)} ${t("sold", "លក់")}` }))} t={t} />
            </Box>
          </div>
        </section>

        <section className={show("movies")}>
          <PrintTitle>{t("Movies", "ភាពយន្ត")}</PrintTitle>
          <Movies screenings={screenings} t={t} />
        </section>

        <section className={show("food")}>
          <PrintTitle>{t("Food & drink", "អាហារ")}</PrintTitle>
          <Food items={report.food} t={t} />
        </section>

        <section className={show("customers")}>
          <PrintTitle>{t("Customers", "អតិថិជន")}</PrintTitle>
          <Box title={t("Top 10 customers", "អតិថិជនកំពូល ១០")}>
            <Table
              text={2}
              head={["#", t("Customer", "អតិថិជន"), t("Bookings", "ការកក់"), t("Spent", "ចំណាយ")]}
              rows={report.topCustomers.slice(0, 10).map((c, i) => ({
                key: c.email,
                cells: [i + 1, <Name key="n" main={c.username} sub={c.email} />, num(c.bookings), money(c.spent)],
              }))}
              empty={t("No sales yet.", "មិនទាន់មានការលក់។")}
            />
          </Box>
        </section>

        <p className="text-[11px] text-gray-500">
          {t(
            "Figures count confirmed bookings. Total income is what customers paid; ticket, food, hall, seat, screen and movie figures are list prices, before discounts.",
            "រាប់តែការកក់ដែលបានបញ្ជាក់។ ចំណូលសរុបជាប្រាក់ដែលអតិថិជនបានបង់ ចំណែកតួលេខផ្សេងទៀតគិតតាមតម្លៃមុនបញ្ចុះតម្លៃ។"
          )}
        </p>
      </div>
    </div>
  );
}

function Movies({ screenings, t }) {
  const [all, setAll] = useState(false);
  const [allMovies, setAllMovies] = useState(false);

  const byTitle = new Map();
  for (const s of screenings) {
    const title = String(s.title).trim();
    const m = byTitle.get(title) || { title, screenings: 0, sold: 0, total: 0, revenue: 0 };
    m.screenings += 1;
    m.sold += num(s.sold);
    m.total += num(s.total);
    m.revenue += num(s.revenue);
    byTitle.set(title, m);
  }
  const movies = [...byTitle.values()].sort((a, b) => b.revenue - a.revenue || b.sold - a.sold);
  const selling = movies.filter((m) => m.sold > 0);
  const busy = screenings.filter((s) => num(s.sold) > 0);
  const listed = all ? screenings : busy;

  return (
    <>
      <Box
        title={t("Best selling movies", "ភាពយន្តលក់ដាច់")}
        action={<Toggle on={allMovies} set={setAllMovies} more={`${t("Show all", "បង្ហាញទាំងអស់")} (${movies.length})`} less={t("Only with sales", "តែមានការលក់")} />}
      >
        <Table
          head={[t("Movie", "ភាពយន្ត"), t("Screenings", "ការបញ្ចាំង"), t("Seats sold", "កៅអីលក់"), t("Filled", "ពេញ"), t("Income", "ចំណូល")]}
          rows={(allMovies ? movies : selling).map((m) => ({ key: m.title, cells: [m.title, m.screenings, m.sold, `${percent(m.sold, m.total)}%`, money(m.revenue)] }))}
          empty={t("No sales yet.", "មិនទាន់មានការលក់។")}
        />
      </Box>
      <Box
        title={all ? t("All screenings", "ការបញ្ចាំងទាំងអស់") : t("Screenings with sales", "ការបញ្ចាំងដែលមានការលក់")}
        action={<Toggle on={all} set={setAll} more={`${t("Show all", "បង្ហាញទាំងអស់")} (${screenings.length})`} less={t("Only with sales", "តែមានការលក់")} />}
      >
        <div className="max-h-96 overflow-y-auto">
          <Table
            text={4}
            head={[t("Date", "ថ្ងៃ"), t("Time", "ម៉ោង"), t("Movie", "ភាពយន្ត"), t("Hall", "សាល"), t("Seats sold", "កៅអីលក់")]}
            rows={listed.map((s) => ({
              key: s.showtime_id,
              cells: [String(s.show_date).slice(0, 10), String(s.start_time).slice(0, 5), s.title, s.hall_name, `${num(s.sold)} / ${num(s.total)}`],
            }))}
            empty={t("No sales yet.", "មិនទាន់មានការលក់។")}
          />
        </div>
      </Box>
    </>
  );
}

function Food({ items, t }) {
  const [all, setAll] = useState(false);
  const sold = items.filter((f) => num(f.units_sold) > 0);
  const listed = all ? items : sold;

  return (
    <Box
      title={all ? t("All items", "មុខម្ហូបទាំងអស់") : t("Items sold", "មុខលក់បាន")}
      action={<Toggle on={all} set={setAll} more={`${t("Show all", "បង្ហាញទាំងអស់")} (${items.length})`} less={t("Only sold", "តែលក់បាន")} />}
    >
      <Table
        head={[t("Item", "មុខម្ហូប"), t("Price", "តម្លៃ"), t("Sold", "លក់"), t("Income", "ចំណូល")]}
        rows={listed.map((f) => ({
          key: f.item_id,
          cells: [
            <Name key="n" main={f.name} sub={[f.item_size, f.category, f.available ? "" : t("hidden", "លាក់")].filter(Boolean).join(" · ")} />,
            money(f.price),
            num(f.units_sold),
            money(f.revenue),
          ],
        }))}
        empty={t("No food sold yet.", "មិនទាន់មានការលក់អាហារ។")}
      />
    </Box>
  );
}

const Figure = ({ label, value, note }) => (
  <div className="rounded-2xl border border-gray-800 bg-gray-900 p-4">
    <p className="text-xs text-gray-400">{label}</p>
    <p className="mt-1 text-2xl font-extrabold tabular-nums text-white">{value}</p>
    <p className="mt-0.5 h-4 text-[11px] text-gray-500">{note}</p>
  </div>
);

const Box = ({ title, action, children }) => (
  <div className="rounded-2xl border border-gray-800 bg-gray-900 p-5">
    <div className="mb-3 flex items-center justify-between gap-3">
      <h3 className="text-sm font-bold">{title}</h3>
      {action && <div className="no-print">{action}</div>}
    </div>
    {children}
  </div>
);

const PrintTitle = ({ children }) => (
  <h2 className="hidden print:block" style={{ fontSize: "13pt", fontWeight: 800 }}>{children}</h2>
);

const Toggle = ({ on, set, more, less }) => (
  <button type="button" onClick={() => set(!on)} className="text-xs text-cyan-300 underline">
    {on ? less : more}
  </button>
);

const Name = ({ main, sub }) => (
  <span>
    {main}
    {sub && <span className="block text-[11px] text-gray-500">{sub}</span>}
  </span>
);

// one bar per row, longest = most money
function Bars({ rows, t }) {
  if (!rows.length) return <p className="py-4 text-center text-sm text-gray-500">{t("No data yet.", "មិនទាន់មានទិន្នន័យ។")}</p>;
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <div key={r.key}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">
              {r.label} <span className="text-[11px] text-gray-500">{r.note}</span>
            </span>
            <span className="flex-none font-mono tabular-nums">{money(r.value)}</span>
          </div>
          <div className="rp-track h-1.5 bg-white/10">
            <div className="rp-bar h-full bg-cyan-400" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

// the first `text` columns are left aligned, numbers line up on the right
function Table({ head, rows, empty, text = 1 }) {
  if (!rows.length) return <p className="py-4 text-center text-sm text-gray-500">{empty}</p>;
  const align = (i) => (i < text ? "text-left" : "text-right");
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-800">
            {head.map((h, i) => <th key={h} className={`px-2 py-2 font-medium ${align(i)}`}>{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="border-b border-gray-900/60">
              {row.cells.map((c, i) => <td key={i} className={`px-2 py-2 align-top tabular-nums ${align(i)}`}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
