import React, { useMemo, useState } from "react";
import { Plus, Minus, Popcorn, ShoppingBag, ArrowRight } from "lucide-react";

export default function SnackStep({ t, isKhmer, menu, cart, addItem, removeItem, onSkip }) {
  const categories = [
    ["POPCORN", "Popcorn", "ពោតលីង"],
    ["DRINK", "Drinks", "ភេសជ្ជៈ"],
    ["SNACK", "Snacks", "អាហារសម្រន់"],
    ["COMBO", "Combos", "កញ្ចប់"],
  ];
  const availableCategories = useMemo(
    () => categories.filter(([key]) => menu.some((item) => item.category === key)),
    [menu]
  );
  const [tab, setTab] = useState(availableCategories[0]?.[0] || "POPCORN");
  const rows = menu.filter((item) => item.category === tab);
  const countIn = (key) => menu.filter((i) => i.category === key).reduce((n, i) => n + (cart[i.id] || 0), 0);
  const totalQty = menu.reduce((n, i) => n + (cart[i.id] || 0), 0);
  const totalCost = menu.reduce((n, i) => n + (cart[i.id] || 0) * Number(i.price || 0), 0);

  return (
    <section className="bk-snacks">
      <div className="bk-heading">
        <p className="bk-mono">// {t("SNACKS", "អាហារសម្រន់")}</p>
        <h2>{t("Add snacks & drinks", "បន្ថែមអាហារ និងភេសជ្ជៈ")}</h2>
      </div>
      <div className="bk-category-tabs">
        {availableCategories.map(([key, en, km]) => (
          <button key={key} type="button" className={tab === key ? "bk-tab-on" : ""} onClick={() => setTab(key)}>
            {t(en, km)}
            {countIn(key) > 0 && <em key={countIn(key)} className="bk-tab-count">{countIn(key)}</em>}
          </button>
        ))}
      </div>
      <div className="bk-snack-grid">
        {rows.map((item, i) => {
          const qty = cart[item.id] || 0;
          return (
            <article key={item.id} className={`bk-snack-card ${qty ? "bk-snack-selected" : ""}`} style={{ "--i": i }}>
              <div className="bk-snack-image">
                {item.image ? <img src={item.image} alt="" /> : <Popcorn size={26} />}
              </div>
              <div className="bk-snack-info">
                <b>{isKhmer && item.nameKm ? item.nameKm : item.name}</b>
                {item.description && <p>{item.description}</p>}
                <strong>${Number(item.price).toFixed(2)}</strong>
              </div>
              {qty === 0 ? (
                <button type="button" className="bk-add" onClick={() => addItem(item.id)} aria-label={t("Add", "បន្ថែម")}>
                  <Plus size={15} /> {t("Add", "បន្ថែម")}
                </button>
              ) : (
                <div className="bk-qty">
                  <button type="button" onClick={() => removeItem(item.id)} aria-label={t("Remove one", "ដកមួយ")}><Minus size={14} /></button>
                  <b>{qty}</b>
                  <button type="button" onClick={() => addItem(item.id)} aria-label={t("Add one", "បន្ថែមមួយ")}><Plus size={14} /></button>
                </div>
              )}
            </article>
          );
        })}
      </div>
      {rows.length === 0 && (
        <p className="bk-empty">{t("No items in this category.", "មិនមានមុខម្ហូបក្នុងប្រភេទនេះទេ។")}</p>
      )}
      <div className="bk-snack-foot">
        <div className="bk-snack-sum">
          <ShoppingBag size={16} />
          {totalQty > 0
            ? <span><b key={totalQty}>{totalQty}</b> {t("items", "មុខ")} · <b>${totalCost.toFixed(2)}</b></span>
            : <span>{t("Nothing added yet", "មិនទាន់បន្ថែមអ្វីទេ")}</span>}
        </div>
        <button type="button" className="bk-ghost" onClick={onSkip}>
          {totalQty > 0 ? t("Go to payment", "ទៅទូទាត់") : t("Skip snacks", "រំលងអាហារសម្រន់")} <ArrowRight size={14} />
        </button>
      </div>
    </section>
  );
}
