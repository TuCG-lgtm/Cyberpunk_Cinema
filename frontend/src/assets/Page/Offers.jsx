// src/assets/Page/Offers.jsx
// Offers page: a featured banner + a grid of offers, with a details popup and copy-code buttons.
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Ticket, Popcorn, Crown, Copy, Check, X, ArrowRight } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { OffersAPI } from "../../api/client";
import { THEMES } from "./offerThemes";

/* ============ EDIT ME: these are sample offers. Replace them with your real ones. ============
   kind:  TICKETS | FOOD | MEMBER   (used by the filter tabs and the icon)
   big:   the big neon text on the card
   code:  a promo code, or null     (WELCOME10, STUDENT20 and LOTUS15 match the Booking page)
   until: text like "31 Dec 2026", or null for "Ongoing"
   link:  where the button goes     (/Movie for tickets, /products for food)
================================================================================================ */
const FALLBACK_OFFERS = [
  {
    id: "xmas",
    kind: "TICKETS",
    tag: ["CHRISTMAS", "បុណ្យណូអែល"],
    title: ["Christmas special: 25% off tickets", "ពិសេសបុណ្យណូអែល៖ បញ្ចុះតម្លៃ ២៥% លើសំបុត្រ"],
    text: ["Celebrate the holidays at the movies with 25% off.", "អបអរបុណ្យណូអែលនៅរោងកុន ជាមួយការបញ្ចុះតម្លៃ ២៥%។"],
    big: "25%",
    code: "XMAS25",
    until: "31 Dec 2026",
    link: "/",
    grad: "from-red-700/50 via-black to-green-800/40",
    terms: [
      ["Enter the code at checkout.", "បញ្ចូលកូដនៅពេលទូទាត់។"],
      ["Valid for bookings until 31 Dec 2026.", "ប្រើបានសម្រាប់ការកក់ដល់ថ្ងៃទី ៣១ ធ្នូ ២០២៦។"],
      ["Cannot be combined with other codes.", "មិនអាចប្រើរួមជាមួយកូដផ្សេងទៀតបានទេ។"],
    ],
  },
  {
    id: "welcome",
    kind: "MEMBER",
    tag: ["NEW MEMBER", "សមាជិកថ្មី"],
    title: ["10% off your first booking", "បញ្ចុះតម្លៃ ១០% លើការកក់លើកដំបូង"],
    text: ["Join CyberpunkCinema and save on your first tickets.", "ចូលរួម CyberpunkCinema ហើយសន្សំលើសំបុត្រដំបូងរបស់អ្នក។"],
    big: "10%",
    code: "WELCOME10",
    until: "31 Dec 2026",
    link: "/",
    grad: "from-cyan-800/50 via-black to-red-800/40",
    terms: [
      ["Enter the code at checkout.", "បញ្ចូលកូដនៅពេលទូទាត់។"],
      ["One use per account.", "ប្រើបានម្តងក្នុងមួយគណនី។"],
    ],
  },
  {
    id: "student",
    kind: "MEMBER",
    tag: ["STUDENT", "និស្សិត"],
    title: ["20% off for students", "បញ្ចុះតម្លៃ ២០% សម្រាប់និស្សិត"],
    text: ["Show your student ID at the cinema.", "បង្ហាញអត្តសញ្ញាណប័ណ្ណនិស្សិតនៅរោងកុន។"],
    big: "20%",
    code: "STUDENT20",
    until: null,
    link: "/",
    grad: "from-red-700/50 via-black to-cyan-900/40",
    terms: [
      ["Enter the code at checkout.", "បញ្ចូលកូដនៅពេលទូទាត់។"],
      ["Bring a valid student ID.", "យកអត្តសញ្ញាណប័ណ្ណនិស្សិតដែលមានសុពលភាព។"],
    ],
  },
  {
    id: "tickets15",
    kind: "TICKETS",
    tag: ["TICKETS", "សំបុត្រ"],
    title: ["15% off your tickets", "បញ្ចុះតម្លៃ ១៥% លើសំបុត្រ"],
    text: ["Use this code when you book your seats.", "ប្រើកូដនេះនៅពេលអ្នកកក់កៅអី។"],
    big: "15%",
    code: "LOTUS15",
    until: "31 Dec 2026",
    link: "/",
    grad: "from-yellow-700/40 via-black to-red-800/50",
    terms: [
      ["Enter the code at checkout.", "បញ្ចូលកូដនៅពេលទូទាត់។"],
      ["Cannot be combined with other codes.", "មិនអាចប្រើរួមជាមួយកូដផ្សេងទៀតបានទេ។"],
    ],
  },
  {
    id: "couple",
    kind: "FOOD",
    tag: ["COMBO", "កុំបូ"],
    title: ["Couple Combo for $7.50", "កុំបូគូស្នេហ៍ត្រឹម $7.50"],
    text: ["1 large popcorn + 2 regular drinks.", "ពោតលីងធំ ១ + ភេសជ្ជៈធម្មតា ២។"],
    big: "$7.50",
    code: null,
    until: null,
    link: "/products",
    grad: "from-red-700/50 via-black to-yellow-800/30",
    terms: [
      ["Add it to your booking at checkout.", "បន្ថែមវាទៅក្នុងការកក់នៅពេលទូទាត់។"],
      ["While stocks last.", "ដរាបណាស្តុកនៅមាន។"],
    ],
  },
  {
    id: "family",
    kind: "FOOD",
    tag: ["COMBO", "កុំបូ"],
    title: ["Family Combo for $13.00", "កុំបូគ្រួសារត្រឹម $13.00"],
    text: ["1 large popcorn + 4 drinks + nachos.", "ពោតលីងធំ ១ + ភេសជ្ជៈ ៤ + ណាឆូស។"],
    big: "$13",
    code: null,
    until: null,
    link: "/products",
    grad: "from-cyan-800/40 via-black to-red-800/50",
    terms: [
      ["Add it to your booking at checkout.", "បន្ថែមវាទៅក្នុងការកក់នៅពេលទូទាត់។"],
      ["While stocks last.", "ដរាបណាស្តុកនៅមាន។"],
    ],
  },
  {
    id: "vip",
    kind: "TICKETS",
    tag: ["VIP", "VIP"],
    title: ["Upgrade to VIP seats", "ដំឡើងទៅកៅអី VIP"],
    text: ["Rows G–H are VIP seats, from +$4 per seat.", "ជួរ G–H ជាកៅអី VIP ចាប់ពី +$4 ក្នុងមួយកៅអី។"],
    big: "VIP",
    code: null,
    until: null,
    link: "/",
    grad: "from-yellow-700/40 via-black to-cyan-900/40",
    terms: [
      ["Seat prices show on the seat map.", "តម្លៃកៅអីបង្ហាញលើផែនទីកៅអី។"],
      ["Pick your seats first, then pay.", "ជ្រើសរើសកៅអីជាមុន ហើយទូទាត់។"],
    ],
  },
];
/* ============================================================================================== */

const FILTERS = [
  ["ALL", "All", "ទាំងអស់"],
  ["TICKETS", "Tickets", "សំបុត្រ"],
  ["FOOD", "Food", "អាហារ"],
  ["MEMBER", "Members", "សមាជិក"],
];
const ICONS = { TICKETS: Ticket, FOOD: Popcorn, MEMBER: Crown };
const STEPS = [
  ["Pick your seats", "ជ្រើសរើសកៅអី"],
  ["Enter the code", "បញ្ចូលកូដ"],
  ["Pay and enjoy", "ទូទាត់ ហើយរីករាយ"],
];

const formatUntil = (value) => {
  if (!value) return null;
  const [year, month, day] = value.split("-");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${Number(day)} ${months[Number(month) - 1]} ${year}`;
};

const bigText =
  "bg-gradient-to-br from-cyan-300 via-white to-red-500 bg-clip-text font-extrabold leading-none text-transparent drop-shadow-[0_0_24px_rgba(255,0,60,0.55)]";

/* ---------- copy-code button ---------- */
function CodeChip({ code, t }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard
      ?.writeText(code)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => {});
  };
  return (
    <button
      onClick={copy}
      aria-label={`Copy code ${code}`}
      className="cp-clip-xs flex items-center gap-2 border border-yellow-300/50 bg-black/60 px-3 py-2 font-mono text-xs font-bold tracking-widest text-yellow-300 transition hover:bg-yellow-300/10 active:scale-95"
    >
      {code}
      {copied ? <Check size={14} className="text-green-400" /> : <Copy size={14} />}
      <span className="text-[10px] font-normal text-gray-400">{copied ? t("COPIED", "បានចម្លង") : t("COPY", "ចម្លង")}</span>
    </button>
  );
}

/* ---------- featured banner ---------- */
function Hero({ offers, t, onOpen }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setTimeout(() => setI((n) => (n + 1) % offers.length), 6000);
    return () => clearTimeout(id);
  }, [i, offers.length]);

  const o = offers[i];
  const pick = (pair) => t(pair[0], pair[1]);

  return (
    <div className="cp-glow mb-14">
      <div className="cp-clip cp-frame p-[2px]">
        <div className="cp-clip relative overflow-hidden bg-gray-950">
          <div className={`absolute inset-0 bg-gradient-to-br ${o.grad}`} />
          <div className="cp-scan pointer-events-none absolute inset-0" />
          <div className="cp-beam pointer-events-none absolute inset-x-0 top-0" />

          <div key={i} className="relative grid items-center gap-6 px-6 py-10 sm:px-12 sm:py-14 md:grid-cols-[1.2fr_1fr]">
            <div>
              <p className="mb-3 flex items-center gap-2 font-mono text-[11px] tracking-[0.3em] text-cyan-300">
                <span className="cp-blink h-2 w-2 bg-red-500" />
                {"// "}
                {t("FEATURED OFFER", "ការផ្តល់ជូនពិសេស")}
                <span className="cp-clip-xs ml-2 bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white">{pick(o.tag)}</span>
              </p>
              <h2 className="text-3xl font-extrabold sm:text-5xl">{pick(o.title)}</h2>
              <p className="mt-4 max-w-lg text-gray-300">{pick(o.text)}</p>

              <div className="mt-7 flex flex-wrap items-center gap-4">
                {o.code && <CodeChip code={o.code} t={t} />}
                <Link to={o.link} className="cp-btn cp-btn-red">
                  <span className="cp-btn-face bg-red-600 text-sm text-white">
                    <Ticket size={16} className="cp-ico" /> {t("Book now", "កក់ឥឡូវ")}
                  </span>
                </Link>
                <button onClick={() => onOpen(o)} className="cp-btn cp-btn-cyan">
                  <span className="cp-btn-face bg-cyan-400/15 text-sm text-cyan-200 shadow-[inset_0_0_0_1px_rgba(0,240,255,0.7)]">
                    {t("Details", "ព័ត៌មានលម្អិត")} <ArrowRight size={16} className="cp-ico" />
                  </span>
                </button>
              </div>
            </div>

            <p className={`cp-glitch-hover select-none text-center text-7xl sm:text-9xl md:text-right ${bigText}`}>{o.big}</p>
          </div>

          <div className="absolute bottom-4 right-6 flex items-center gap-1.5">
            {offers.map((x, n) => (
              <button
                key={x.id}
                onClick={() => setI(n)}
                aria-label={`Offer ${n + 1}`}
                className={`h-1.5 transition-all duration-300 ${
                  n === i ? "w-8 bg-red-600 shadow-[0_0_10px_rgba(255,0,60,0.9)]" : "w-4 bg-white/30 hover:bg-cyan-300"
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- page ---------- */
export default function Offers() {
  const { t } = useLanguage();
  const [tab, setTab] = useState("ALL");
  const [open, setOpen] = useState(null); // the offer shown in the popup
  const [offers, setOffers] = useState(null);
  const [loadingOffers, setLoadingOffers] = useState(true);

  useEffect(() => {
    OffersAPI.list()
      .then((rows) => {
        setOffers(rows.map((r) => {
          const termsEn = (r.termsEn || "").split("\n").filter(Boolean);
          const termsKm = (r.termsKm || "").split("\n").filter(Boolean);
          const pairCount = Math.max(termsEn.length, termsKm.length);
          return {
            id: r.id,
            kind: r.kind,
            tag: r.tag,
            title: r.title,
            text: r.text,
            big: r.big,
            code: r.code,
            until: formatUntil(r.endsOn),
            link: r.link,
            grad: THEMES[r.theme] || THEMES["cyan-red"],
            terms: Array.from({ length: pairCount }, (_, i) => [termsEn[i] || "", termsKm[i] || termsEn[i] || ""]),
            featured: !!r.featured,
            image: r.imageUrl || r.image || "",
          };
        }));
      })
      .catch(() => setOffers(FALLBACK_OFFERS))
      .finally(() => setLoadingOffers(false));
  }, []);

  const pick = (pair) => t(pair[0], pair[1]);
  const baseOffers = offers && offers.length ? offers : FALLBACK_OFFERS;
  const list = tab === "ALL" ? baseOffers : baseOffers.filter((o) => o.kind === tab);
  const featured = baseOffers.filter((o) => o.featured);
  const heroOffers = featured.length ? featured : baseOffers.slice(0, 3);

  // close the popup with the Escape key
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const tabClass = (active) =>
    `cp-glitch-hover relative pb-2 text-sm font-bold uppercase tracking-widest transition sm:text-base ${
      active ? "text-white" : "text-gray-500 hover:text-cyan-300"
    }`;

  return (
    <div className="relative min-h-screen bg-black pb-20 pt-40 text-white md:pt-56">
      {/* neon glow + grid background */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[560px] bg-[radial-gradient(ellipse_at_15%_0%,rgba(0,240,255,0.12),transparent_55%),radial-gradient(ellipse_at_85%_0%,rgba(255,0,60,0.22),transparent_60%)]" />
      <div className="cp-grid pointer-events-none absolute inset-x-0 top-0 h-[560px]" />

      <div className="relative mx-auto max-w-[1340px] px-4 sm:px-6">
        {/* featured banner */}
        {loadingOffers ? (
          <p className="mb-14 text-center font-mono text-xs tracking-widest text-cyan-300">{t("LOADING OFFERS…", "កំពុងផ្ទុកការផ្តល់ជូន…")}</p>
        ) : (
          <Hero offers={heroOffers} t={t} onOpen={setOpen} />
        )}

        {/* heading */}
        <div className="on-white mb-8 text-center">
          <p className="mb-3 flex items-center justify-center gap-2 font-mono text-[11px] tracking-[0.3em] text-cyan-300">
            <span className="cp-blink h-2 w-2 bg-red-500" />
            {"// "}
            {t("OFFERS", "ការផ្តល់ជូន")}
          </p>
          <h1 className="cp-glitch-hover inline-block text-3xl font-extrabold sm:text-5xl">{t("Offers & Promotions", "ការផ្តល់ជូន និងប្រូម៉ូសិន")}</h1>
          <div className="mx-auto mt-3 h-[3px] w-24 bg-gradient-to-r from-cyan-400 to-red-600 shadow-[0_0_10px_rgba(255,0,60,0.8)]" />
        </div>

        {/* filter tabs */}
        <div className="on-white mb-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
          {FILTERS.map(([key, en, km]) => (
            <button key={key} onClick={() => setTab(key)} className={tabClass(tab === key)}>
              {t(en, km)}
              {tab === key && (
                <span className="absolute bottom-0 left-0 h-[3px] w-full bg-gradient-to-r from-cyan-400 to-red-600 shadow-[0_0_10px_rgba(255,0,60,0.8)]" />
              )}
            </button>
          ))}
        </div>

        {/* offer cards */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 lg:gap-[30px]">
          {list.map((o) => {
            const Icon = ICONS[o.kind] || Ticket;
            return (
              <div key={o.id} className="cp-card group">
                <div className="cp-clip-sm cp-card-frame h-full p-[1.5px]">
                  <div className="cp-clip-sm flex h-full flex-col bg-gray-950">
                    <button
                      onClick={() => setOpen(o)}
                      aria-label={pick(o.title)}
                      className="relative block h-44 w-full overflow-hidden text-left"
                    >
                      <div className={`absolute inset-0 bg-gradient-to-br ${o.grad}`} />
                      {o.image && <img src={o.image} alt="" className="absolute inset-0 h-full w-full object-cover" />}
                      {o.image && <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/30 to-black/40" />}
                      <div className="cp-scan pointer-events-none absolute inset-0 opacity-60" />
                      <span className="cp-clip-xs absolute left-3 top-3 bg-black/80 px-2 py-1 font-mono text-[10px] tracking-widest text-cyan-300">
                        {pick(o.tag)}
                      </span>
                      <Icon size={22} className="absolute right-4 top-3 text-white/60" />
                      <span className={`absolute inset-0 flex items-center justify-center text-6xl transition-transform duration-500 group-hover:scale-110 ${bigText}`}>
                        {o.big}
                      </span>
                    </button>

                    <div className="flex flex-1 flex-col p-5">
                      <h3 className="line-clamp-2 text-lg font-bold transition group-hover:text-cyan-300">{pick(o.title)}</h3>
                      <p className="mt-1 line-clamp-2 text-sm text-gray-400">{pick(o.text)}</p>
                      <p className="mt-3 font-mono text-[11px] tracking-widest text-gray-500">
                        {o.until ? `${t("VALID UNTIL", "មានសុពលភាពដល់")} ${o.until}` : t("ONGOING", "កំពុងដំណើរការ")}
                      </p>

                      <div className="mt-auto flex flex-wrap items-center gap-3 pt-5">
                        {o.code && <CodeChip code={o.code} t={t} />}
                        <button
                          onClick={() => setOpen(o)}
                          className="ml-auto flex items-center gap-1 font-mono text-xs tracking-widest text-cyan-300 transition hover:text-white"
                        >
                          {t("DETAILS", "លម្អិត")} <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* how to use a code */}
        <div className="cp-clip mt-16 bg-gradient-to-r from-cyan-400/30 via-red-600/40 to-yellow-300/30 p-[1.5px]">
          <div className="cp-clip bg-gray-950 px-6 py-8 sm:px-10">
            <p className="mb-5 font-mono text-[11px] tracking-[0.3em] text-cyan-300">
              {"// "}
              {t("HOW TO USE A CODE", "របៀបប្រើកូដ")}
            </p>
            <div className="grid gap-6 sm:grid-cols-3">
              {STEPS.map((s, n) => (
                <div key={s[0]} className="flex items-center gap-4">
                  <span className="font-mono text-4xl font-extrabold text-red-500">{String(n + 1).padStart(2, "0")}</span>
                  <span className="text-lg font-bold">{pick(s)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* details popup */}
      {open && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div onClick={() => setOpen(null)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div role="dialog" aria-modal="true" className="cp-glow relative w-full max-w-lg">
            <div className="cp-clip cp-frame p-[1.5px]">
              <div className="cp-clip max-h-[85vh] overflow-y-auto bg-gray-950">
                <div className={`relative flex h-40 items-center justify-center overflow-hidden bg-gradient-to-br ${open.grad}`}>
                  {open.image && <img src={open.image} alt="" className="absolute inset-0 h-full w-full object-cover" />}
                  {open.image && <div className="absolute inset-0 bg-black/55" />}
                  <div className="cp-scan pointer-events-none absolute inset-0 opacity-60" />
                  <span className={`text-7xl ${bigText}`}>{open.big}</span>
                  <button
                    onClick={() => setOpen(null)}
                    aria-label={t("Close", "បិទ")}
                    className="absolute right-4 top-4 p-1 text-gray-300 transition hover:text-red-500"
                  >
                    <X size={22} />
                  </button>
                </div>

                <div className="p-6">
                  <p className="font-mono text-[11px] tracking-[0.3em] text-cyan-300">
                    {"// "}
                    {pick(open.tag)}
                  </p>
                  <h2 className="mt-2 text-2xl font-extrabold">{pick(open.title)}</h2>
                  <p className="mt-2 text-gray-300">{pick(open.text)}</p>
                  <p className="mt-3 font-mono text-[11px] tracking-widest text-gray-500">
                    {open.until ? `${t("VALID UNTIL", "មានសុពលភាពដល់")} ${open.until}` : t("ONGOING", "កំពុងដំណើរការ")}
                  </p>

                  <p className="mb-2 mt-6 font-mono text-[11px] tracking-[0.3em] text-yellow-300">{t("TERMS", "លក្ខខណ្ឌ")}</p>
                  <ul className="space-y-1.5 text-sm text-gray-400">
                    {open.terms.map((term) => (
                      <li key={term[0]} className="flex gap-2">
                        <span className="mt-2 h-1.5 w-1.5 flex-none bg-red-500" />
                        {pick(term)}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-7 flex flex-wrap items-center gap-4">
                    {open.code && <CodeChip code={open.code} t={t} />}
                    <Link to={open.link} onClick={() => setOpen(null)} className="cp-btn cp-btn-red">
                      <span className="cp-btn-face bg-red-600 text-sm text-white">
                        <Ticket size={16} className="cp-ico" /> {t("Use this offer", "ប្រើការផ្តល់ជូននេះ")}
                      </span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}