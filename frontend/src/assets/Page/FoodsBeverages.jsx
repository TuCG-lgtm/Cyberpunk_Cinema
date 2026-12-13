// src/assets/Page/FoodsBeverages.jsx
// Foods & Beverages: menu from the database, with a quantity stepper, a cart and a promo banner.
import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Ticket, ShoppingCart, Plus, Minus, X, Trash2, Copy, Check } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { ConcessionsAPI } from "../../api/client";

/* ============ EDIT ME: replace these sample promotions with your real ones ============ */
const PROMOS = [
  {
    tag: ["COMBO DEAL", "កុំបូពិសេស"],
    title: ["Couple Combo for $7.50", "កុំបូគូស្នេហ៍ត្រឹម $7.50"],
    text: ["1 large popcorn + 2 regular drinks. Order together and save.", "ពោតលីងធំ ១ + ភេសជ្ជៈធម្មតា ២។ កម្ម៉ង់ជាមួយគ្នា ហើយសន្សំបាន។"],
    code: null,
    grad: "from-red-700/50 via-black to-cyan-900/40",
  },
  {
    tag: ["NEW MEMBER", "សមាជិកថ្មី"],
    title: ["10% off your first booking", "បញ្ចុះតម្លៃ ១០% លើការកក់លើកដំបូង"],
    text: ["Use this code when you book your tickets.", "ប្រើកូដនេះនៅពេលអ្នកកក់សំបុត្រ។"],
    code: "WELCOME10",
    grad: "from-cyan-800/50 via-black to-red-800/40",
  },
  {
    tag: ["MOVIE NIGHT", "យប់មើលកុន"],
    title: ["Add snacks to your tickets", "បន្ថែមអាហារទៅក្នុងសំបុត្ររបស់អ្នក"],
    text: ["Popcorn, drinks and snacks are paid together with your seats.", "ពោតលីង ភេសជ្ជៈ និងអាហារសម្រន់ បង់ប្រាក់រួមជាមួយកៅអី។"],
    code: null,
    grad: "from-yellow-700/40 via-black to-red-800/50",
  },
];
/* ===================================================================================== */

const CART_KEY = "lotus_food_cart"; // { itemId: quantity }
const MAX_QTY = 20;

const CAT_ORDER = ["POPCORN", "DRINK", "SNACK", "COMBO"];
const CAT_LABEL = {
  POPCORN: ["Popcorn", "ពោតលីង"],
  DRINK: ["Beverages", "ភេសជ្ជៈ"],
  SNACK: ["Snacks", "អាហារសម្រន់"],
  COMBO: ["Combos", "កញ្ចប់"],
};

const loadCart = () => {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY)) || {};
  } catch {
    return {};
  }
};

// accept either camelCase or snake_case field names from the API
const norm = (i) => ({
  id: i.id ?? i.itemId ?? i.item_id,
  name: i.name,
  nameKm: i.nameKm ?? i.name_km,
  image: i.image ?? i.imageUrl ?? i.image_url ?? i.img,
  price: Number(i.price),
  size: i.size,
  available: i.available !== false && i.available !== 0,
  category: String(i.category || "OTHER").toUpperCase(),
});

/* ---------- promo banner ---------- */
function PromoBanner({ t }) {
  const [i, setI] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setI((n) => (n + 1) % PROMOS.length), 5500);
    return () => clearTimeout(id);
  }, [i]);

  const p = PROMOS[i];
  const pick = (pair) => t(pair[0], pair[1]);

  const copy = () => {
    navigator.clipboard
      ?.writeText(p.code)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => {});
  };

  return (
    <div className="cp-clip mb-10 bg-gradient-to-r from-cyan-400 via-red-600 to-yellow-300 p-[1.5px] shadow-[0_0_30px_rgba(255,0,60,0.25)]">
      <div className={`cp-clip relative overflow-hidden bg-black bg-gradient-to-r ${p.grad}`}>
        <div className="cp-scan pointer-events-none absolute inset-0 opacity-60" />

        <div key={i} className="relative px-6 py-8 sm:px-10 sm:py-10">
          <p className="mb-3 flex items-center gap-2 font-mono text-[11px] tracking-[0.3em] text-cyan-300">
            <span className="cp-blink h-2 w-2 bg-red-500" />
            {"// "}
            {t("PROMOTION", "ប្រូម៉ូសិន")}
            <span className="cp-clip-xs ml-2 bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white">{pick(p.tag)}</span>
          </p>
          <h2 className="cp-title max-w-2xl text-2xl font-extrabold sm:text-4xl">{pick(p.title)}</h2>
          <p className="mt-3 max-w-xl text-sm text-gray-300 sm:text-base">{pick(p.text)}</p>

          <div className="mt-6 flex flex-wrap items-center gap-4">
            {p.code && (
              <button
                onClick={copy}
                className="cp-clip-xs flex items-center gap-3 border border-yellow-300/50 bg-black/60 px-4 py-2.5 font-mono text-sm font-bold tracking-widest text-yellow-300 transition hover:bg-yellow-300/10 active:scale-95"
                aria-label="Copy promo code"
              >
                {p.code}
                {copied ? <Check size={15} className="text-green-400" /> : <Copy size={15} />}
                <span className="text-[10px] font-normal text-gray-400">
                  {copied ? t("COPIED", "បានចម្លង") : t("COPY", "ចម្លង")}
                </span>
              </button>
            )}
            <Link to="/" className="cp-btn cp-btn-red">
              <span className="cp-btn-face bg-red-600 text-sm text-white">
                <Ticket size={16} className="cp-ico" /> {t("Book Tickets", "កក់សំបុត្រ")}
              </span>
            </Link>
          </div>
        </div>

        {/* dots */}
        <div className="absolute bottom-4 right-6 flex items-center gap-1.5">
          {PROMOS.map((_, n) => (
            <button
              key={n}
              onClick={() => setI(n)}
              aria-label={`Promotion ${n + 1}`}
              className={`h-1.5 transition-all duration-300 ${
                n === i ? "w-8 bg-red-600 shadow-[0_0_10px_rgba(255,0,60,0.9)]" : "w-4 bg-white/30 hover:bg-cyan-300"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------- page ---------- */
function Products() {
  const { t, isKhmer } = useLanguage();
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("ALL");
  const [cart, setCart] = useState(loadCart);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    ConcessionsAPI.list()
      .then((res) => {
        const list = Array.isArray(res) ? res : res.items || [];
        setItems(list.map(norm).filter((i) => i.available));
      })
      .catch((e) => setError(e.message));
  }, []);

  // save the cart whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      /* storage unavailable: the cart still works for this visit */
    }
    window.dispatchEvent(new Event("food-cart-change"));
  }, [cart]);

  const setQty = (id, q) =>
    setCart((c) => {
      const n = { ...c };
      if (q <= 0) delete n[id];
      else n[id] = Math.min(q, MAX_QTY);
      return n;
    });

  const lines = useMemo(
    () => (items || []).filter((i) => cart[i.id] > 0).map((i) => ({ ...i, qty: cart[i.id] })),
    [items, cart]
  );
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const total = lines.reduce((s, l) => s + l.qty * l.price, 0);

  const catLabel = (c) =>
    CAT_LABEL[c] ? t(CAT_LABEL[c][0], CAT_LABEL[c][1]) : c.charAt(0) + c.slice(1).toLowerCase();

  if (error)
    return (
      <div className="min-h-screen bg-black px-4 pt-32 text-center md:pt-44">
        <p className="font-mono text-sm tracking-[0.3em] text-red-500">{"// ERROR"}</p>
        <p className="mt-2 text-red-400">{error}</p>
      </div>
    );

  if (!items)
    return (
      <div className="flex min-h-screen items-center justify-center bg-black">
        <Loader2 className="h-8 w-8 animate-spin text-cyan-400" />
      </div>
    );

  const cats = [...new Set(items.map((i) => i.category))].sort((a, b) => {
    const ia = CAT_ORDER.indexOf(a);
    const ib = CAT_ORDER.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  const visible = tab === "ALL" ? cats : [tab];

  const tabClass = (active) =>
    `cp-glitch-hover relative pb-2 text-sm font-bold uppercase tracking-widest transition sm:text-base ${
      active ? "text-white" : "text-gray-500 hover:text-cyan-300"
    }`;

  const stepBtn =
    "flex h-9 w-9 items-center justify-center text-white transition hover:bg-red-600 active:scale-90";

  return (
    <div className="relative min-h-screen bg-black pb-28 pt-40 text-white md:pt-56">
      {/* neon glow + grid background */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[560px] bg-[radial-gradient(ellipse_at_15%_0%,rgba(0,240,255,0.12),transparent_55%),radial-gradient(ellipse_at_85%_0%,rgba(255,0,60,0.22),transparent_60%)]" />
      <div className="cp-grid pointer-events-none absolute inset-x-0 top-0 h-[560px]" />

      <div className="relative mx-auto max-w-[1340px] px-4 sm:px-6">
        {/* Promotion banner */}
        <PromoBanner t={t} />

        {/* Header */}
        <div className="on-white mb-10 text-center">
          <p className="mb-3 flex items-center justify-center gap-2 font-mono text-[11px] tracking-[0.3em] text-cyan-300">
            <span className="cp-blink h-2 w-2 bg-red-500" />
            {"// "}
            {t("CONCESSIONS", "អាហារ និងភេសជ្ជៈ")}
          </p>
          <h1 className="cp-glitch-hover inline-block text-3xl font-extrabold sm:text-5xl">
            {t("Foods & Beverages", "អាហារ និងភេសជ្ជៈ")}
          </h1>
          <div className="mx-auto mt-3 h-[3px] w-24 bg-gradient-to-r from-cyan-400 to-red-600 shadow-[0_0_10px_rgba(255,0,60,0.8)]" />
          <p className="mt-4 text-sm text-gray-400">
            {t(
              "Add snacks and drinks to your order when you book your tickets.",
              "បន្ថែមអាហារ និងភេសជ្ជៈនៅពេលអ្នកកក់សំបុត្រ។"
            )}
          </p>
        </div>

        {/* Category tabs */}
        <div className="on-white mb-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
          {["ALL", ...cats].map((c) => (
            <button key={c} onClick={() => setTab(c)} className={tabClass(tab === c)}>
              {c === "ALL" ? t("All", "ទាំងអស់") : catLabel(c)}
              {tab === c && (
                <span className="absolute bottom-0 left-0 h-[3px] w-full bg-gradient-to-r from-cyan-400 to-red-600 shadow-[0_0_10px_rgba(255,0,60,0.8)]" />
              )}
            </button>
          ))}
        </div>

        {/* Sections */}
        {items.length === 0 ? (
          <p className="py-16 text-center text-gray-400">
            {t("The menu is empty right now.", "មិនទាន់មានម្ហូបអាហារទេ។")}
          </p>
        ) : (
          visible.map((c) => (
            <section key={c} className="mb-14">
              <h2 className="on-white mb-6 flex items-center gap-3 text-xl font-extrabold sm:text-2xl">
                <span className="h-5 w-1 bg-red-600 shadow-[0_0_10px_rgba(255,0,60,0.9)]" />
                {catLabel(c)}
                <span className="font-mono text-xs font-normal tracking-widest text-cyan-300/70">
                  [{items.filter((i) => i.category === c).length}]
                </span>
              </h2>

              <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4 lg:gap-[30px]">
                {items
                  .filter((i) => i.category === c)
                  .map((item) => {
                    const qty = cart[item.id] || 0;
                    return (
                      <div key={item.id} className="cp-card group">
                        <div className="cp-clip-sm cp-card-frame p-[1.5px]">
                          <div className="cp-clip-sm bg-gray-950">
                            <div className="relative aspect-square overflow-hidden bg-gray-900">
                              {item.image ? (
                                <img
                                  src={item.image}
                                  alt={isKhmer && item.nameKm ? item.nameKm : item.name}
                                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                                />
                              ) : (
                                <div className="flex h-full items-center justify-center font-mono text-xs tracking-widest text-gray-600">
                                  NO IMG
                                </div>
                              )}
                              <div className="cp-scan pointer-events-none absolute inset-0 opacity-60" />
                              {item.size && (
                                <span className="cp-clip-xs absolute left-2 top-2 bg-black/80 px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-cyan-300">
                                  {item.size}
                                </span>
                              )}
                              {qty > 0 && (
                                <span className="cp-clip-xs absolute right-2 top-2 bg-red-600 px-2 py-1 font-mono text-[11px] font-bold">
                                  x{qty}
                                </span>
                              )}
                            </div>

                            <div className="p-4">
                              <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-bold transition group-hover:text-cyan-300 sm:text-base">
                                {isKhmer && item.nameKm ? item.nameKm : item.name}
                              </h3>
                              {!isKhmer && item.nameKm && (
                                <p className="mt-0.5 line-clamp-1 text-xs text-gray-500">{item.nameKm}</p>
                              )}
                              <p className="mt-2 font-mono text-lg font-bold text-yellow-300">
                                ${item.price.toFixed(2)}
                              </p>

                              {/* add / quantity */}
                              <div className="mt-4">
                                {qty === 0 ? (
                                  <button onClick={() => setQty(item.id, 1)} className="cp-btn cp-btn-red block w-full">
                                    <span className="cp-btn-face w-full bg-red-600 text-sm text-white">
                                      <Plus size={16} className="cp-ico" /> {t("Add", "បន្ថែម")}
                                    </span>
                                  </button>
                                ) : (
                                  <div className="cp-clip-xs flex items-center justify-between bg-white/10 p-1">
                                    <button
                                      onClick={() => setQty(item.id, qty - 1)}
                                      aria-label={t("Decrease quantity", "បន្ថយចំនួន")}
                                      className={stepBtn}
                                    >
                                      <Minus size={16} />
                                    </button>
                                    <span className="font-mono text-lg font-bold text-yellow-300">{qty}</span>
                                    <button
                                      onClick={() => setQty(item.id, qty + 1)}
                                      aria-label={t("Increase quantity", "បង្កើនចំនួន")}
                                      className={stepBtn}
                                    >
                                      <Plus size={16} />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </section>
          ))
        )}
      </div>

      {/* floating cart button */}
      <button
        onClick={() => setOpen(true)}
        aria-label={t("Open cart", "បើកកន្ត្រក")}
        className="cp-clip-sm fixed bottom-6 right-6 z-40 flex items-center gap-3 bg-red-600 px-5 py-3 font-bold text-white shadow-[0_0_24px_rgba(255,0,60,0.7)] transition hover:bg-red-500 active:scale-95"
      >
        <ShoppingCart size={20} />
        <span className="font-mono text-sm">{count}</span>
        {count > 0 && <span className="font-mono text-sm text-yellow-200">${total.toFixed(2)}</span>}
      </button>

      {/* cart panel */}
      {open && (
        <div onClick={() => setOpen(false)} className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm" />
      )}
      <aside
        className={`fixed right-0 top-0 z-[70] flex h-full w-full max-w-md flex-col border-l border-cyan-400/30 bg-gray-950 shadow-[-10px_0_40px_rgba(0,0,0,0.6)] transition-transform duration-300 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/10 p-5">
          <div>
            <p className="font-mono text-[11px] tracking-[0.3em] text-cyan-300">
              {"// "}
              {t("YOUR ORDER", "ការកម្ម៉ង់របស់អ្នក")}
            </p>
            <h2 className="text-xl font-extrabold">{t("Cart", "កន្ត្រក")}</h2>
          </div>
          <button
            onClick={() => setOpen(false)}
            aria-label={t("Close cart", "បិទកន្ត្រក")}
            className="p-2 text-gray-400 transition hover:text-red-500"
          >
            <X size={24} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {lines.length === 0 ? (
            <div className="py-16 text-center text-gray-500">
              <ShoppingCart className="mx-auto mb-3 h-10 w-10 opacity-40" />
              <p className="font-mono text-sm tracking-[0.25em] text-red-500">{t("EMPTY", "ទទេ")}</p>
              <p className="mt-2 text-sm">{t("Add something tasty from the menu.", "បន្ថែមអាហារពីម៉ឺនុយ។")}</p>
            </div>
          ) : (
            <ul className="space-y-4">
              {lines.map((l) => (
                <li key={l.id} className="cp-clip-sm bg-white/5 p-3">
                  <div className="flex gap-3">
                    <div className="h-16 w-16 flex-none overflow-hidden bg-gray-900">
                      {l.image && <img src={l.image} alt="" className="h-full w-full object-cover" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 text-sm font-bold">{isKhmer && l.nameKm ? l.nameKm : l.name}</p>
                      <p className="font-mono text-xs text-gray-400">${l.price.toFixed(2)}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <div className="cp-clip-xs flex items-center bg-white/10">
                          <button
                            onClick={() => setQty(l.id, l.qty - 1)}
                            aria-label={t("Decrease quantity", "បន្ថយចំនួន")}
                            className="flex h-8 w-8 items-center justify-center transition hover:bg-red-600"
                          >
                            <Minus size={14} />
                          </button>
                          <span className="w-7 text-center font-mono text-sm font-bold text-yellow-300">{l.qty}</span>
                          <button
                            onClick={() => setQty(l.id, l.qty + 1)}
                            aria-label={t("Increase quantity", "បង្កើនចំនួន")}
                            className="flex h-8 w-8 items-center justify-center transition hover:bg-red-600"
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                        <span className="font-mono text-sm font-bold text-yellow-300">
                          ${(l.qty * l.price).toFixed(2)}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => setQty(l.id, 0)}
                      aria-label={t("Remove item", "លុបចេញ")}
                      className="self-start p-1 text-gray-500 transition hover:text-red-500"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-4 border-t border-white/10 p-5">
          <div className="flex items-end justify-between">
            <span className="font-mono text-xs tracking-[0.25em] text-gray-400">{t("SUBTOTAL", "សរុប")}</span>
            <span className="font-mono text-2xl font-bold text-yellow-300">${total.toFixed(2)}</span>
          </div>
          <p className="text-xs text-gray-500">
            {t("Food is paid together with your tickets.", "អាហារត្រូវបង់ប្រាក់រួមជាមួយសំបុត្រ។")}
          </p>
          <Link to="/" onClick={() => setOpen(false)} className="cp-btn cp-btn-red block w-full">
            <span className="cp-btn-face w-full bg-red-600 text-sm text-white">
              <Ticket size={16} className="cp-ico" /> {t("Choose Tickets & Seats", "ជ្រើសរើសសំបុត្រ និងកៅអី")}
            </span>
          </Link>
          {lines.length > 0 && (
            <button
              onClick={() => setCart({})}
              className="w-full text-center text-xs text-gray-500 underline transition hover:text-red-500"
            >
              {t("Clear cart", "សម្អាតកន្ត្រក")}
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}

export default Products;