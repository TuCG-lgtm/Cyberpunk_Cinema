// FoodManager.jsx  (src/assets/Page/)
// Manager "Food" page: category tabs + search, On-sale switch with undo, click-to-edit price,
// duplicate, and a slide-in Add/Edit panel (image upload, live preview, X, Cancel, guarded Delete).
// Self-contained styles (prefix `fd-`).

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Search, X, Plus, Minus, Copy, ImagePlus, Trash2, Crop } from "lucide-react";
import { ConcessionsAPI, MoviesAPI } from "../../api/client";

const MAX_MB = 5;
const CATS = ["POPCORN", "DRINK", "SNACK", "COMBO"];
const CAT = {
  POPCORN: { en: "Popcorn", km: "ពោតលីង" },
  DRINK: { en: "Drinks", km: "ភេសជ្ជៈ" },
  SNACK: { en: "Snacks", km: "អាហារសម្រន់" },
  COMBO: { en: "Combos", km: "កុំបូ" },
};
const SIZES = [
  ["", { en: "None", km: "គ្មាន" }],
  ["SMALL", { en: "Small", km: "តូច" }],
  ["MEDIUM", { en: "Medium", km: "មធ្យម" }],
  ["LARGE", { en: "Large", km: "ធំ" }],
];

const money = (n) => `$${Number(n || 0).toFixed(2)}`;

/* ============================================================
   Main page
   ============================================================ */
export default function FoodManager({ t }) {
  const [items, setItems] = useState(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState("ALL");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState(null); // null | {} (new) | item | duplicate
  const [toast, setToast] = useState(null);
  const [priceEdit, setPriceEdit] = useState(null); // { id, value }
  const toastTimer = useRef(null);
  const cancelPrice = useRef(false);

  const load = () =>
    ConcessionsAPI.listAll()
      .then((r) => {
        setErr("");
        setItems(r);
      })
      .catch((e) => setErr(e.message));
  useEffect(() => {
    load();
  }, []);

  const flash = (msg, undo = null, bad = false) => {
    clearTimeout(toastTimer.current);
    setToast({ msg, undo, bad });
    toastTimer.current = setTimeout(() => setToast(null), 6500);
  };

  const needle = q.trim().toLowerCase();

  const counts = useMemo(() => {
    const c = { ALL: 0, POPCORN: 0, DRINK: 0, SNACK: 0, COMBO: 0 };
    (items || []).forEach((i) => {
      c.ALL++;
      if (c[i.category] != null) c[i.category]++;
    });
    return c;
  }, [items]);

  const rows = useMemo(() => {
    if (!items) return [];
    return items.filter((i) => {
      if (needle) return [i.name, i.nameKm, i.description].some((v) => (v || "").toLowerCase().includes(needle));
      return tab === "ALL" || i.category === tab;
    });
  }, [items, needle, tab]);

  const groups = useMemo(() => {
    if (tab !== "ALL" && !needle) return [[tab, rows]];
    const g = CATS.map((c) => [c, rows.filter((i) => i.category === c)]).filter(([, r]) => r.length);
    const other = rows.filter((i) => !CATS.includes(i.category));
    if (other.length) g.push(["OTHER", other]);
    return g;
  }, [rows, tab, needle]);

  /* ----- changes ----- */
  const updateItem = (item, patch) => ConcessionsAPI.update(item.id, { ...item, ...patch });

  const toggle = async (item) => {
    const next = !item.available;
    try {
      await updateItem(item, { available: next });
      await load();
      flash(
        next
          ? t(`“${item.name}” is on sale`, `“${item.name}” កំពុងលក់`)
          : t(`“${item.name}” is hidden from the menu`, `“${item.name}” ត្រូវបានលាក់`),
        async () => {
          try {
            await updateItem({ ...item, available: next }, { available: !next });
            await load();
            setToast(null);
          } catch (e) {
            flash(e.message, null, true);
          }
        }
      );
    } catch (e) {
      flash(e.message, null, true);
    }
  };

  const commitPrice = async (item) => {
    if (cancelPrice.current) {
      cancelPrice.current = false;
      setPriceEdit(null);
      return;
    }
    const v = priceEdit ? priceEdit.value : "";
    setPriceEdit(null);
    const n = Number(v);
    if (v === "" || isNaN(n) || n < 0 || n > 999) return flash(t("Enter a valid price", "បញ្ចូលតម្លៃត្រឹមត្រូវ"), null, true);
    if (n === Number(item.price)) return;
    const old = item.price;
    try {
      await updateItem(item, { price: n });
      await load();
      flash(t(`“${item.name}” is now ${money(n)}`, `“${item.name}” ឥឡូវ ${money(n)}`), async () => {
        try {
          await updateItem({ ...item, price: n }, { price: old });
          await load();
          setToast(null);
        } catch (e) {
          flash(e.message, null, true);
        }
      });
    } catch (e) {
      flash(e.message, null, true);
    }
  };

  const duplicate = (item) =>
    setEditing({ ...item, id: undefined, name: `${item.name} (copy)`, nameKm: item.nameKm ? `${item.nameKm} (ចម្លង)` : "" });

  /* ----- render ----- */
  if (err && !items)
    return (
      <div className="fd">
        <style>{css}</style>
        <p className="fd-error">{err}</p>
        <button className="fd-ghost" onClick={load}>{t("Try again", "ព្យាយាមម្តងទៀត")}</button>
      </div>
    );
  if (!items)
    return (
      <div className="fd">
        <style>{css}</style>
        <div className="fd-spin"><Loader2 className="fd-spinner" /></div>
      </div>
    );

  const onSale = items.filter((i) => i.available).length;

  return (
    <div className="fd">
      <style>{css}</style>

      <div className="fd-bar">
        <p className="fd-count">
          <b>{onSale}</b> {t("on sale", "កំពុងលក់")} / {items.length} {t("items", "មុខ")}
        </p>
        <label className="fd-search">
          <Search size={16} />
          <input
            className="fd-input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("Search food and drinks…", "ស្វែងរកអាហារ និងភេសជ្ជៈ…")}
          />
          {q && (
            <button className="fd-clear" onClick={() => setQ("")} aria-label="Clear"><X size={14} /></button>
          )}
        </label>
        <button className="fd-add" onClick={() => setEditing({})}>
          <Plus size={16} /> {t("Add item", "បន្ថែមមុខម្ហូប")}
        </button>
      </div>

      <div className="fd-tabs">
        {["ALL", ...CATS].map((c) => (
          <button
            key={c}
            className={`fd-tab ${!needle && tab === c ? "fd-tab-on" : ""}`}
            onClick={() => {
              setTab(c);
              setQ("");
            }}
          >
            {c === "ALL" ? t("All", "ទាំងអស់") : t(CAT[c].en, CAT[c].km)}
            <b>{counts[c]}</b>
          </button>
        ))}
      </div>

      {needle && (
        <p className="fd-note">{t(`Searching everything · ${rows.length} found`, `កំពុងស្វែងរកទាំងអស់ · រកឃើញ ${rows.length}`)}</p>
      )}

      {groups.length === 0 && <p className="fd-empty">{t("No items match.", "រកមិនឃើញមុខម្ហូបទេ។")}</p>}

      {groups.map(([cat, list]) => (
        <section key={cat} className="fd-group">
          {(tab === "ALL" || needle) && (
            <h3 className="fd-gh">
              {CAT[cat] ? t(CAT[cat].en, CAT[cat].km) : cat} <b>({list.length})</b>
            </h3>
          )}
          <div className="fd-grid">
            {list.map((i) => (
              <article key={i.id} className={`fd-card ${i.available ? "" : "fd-off"}`}>
                <div className="fd-img">
                  {i.image ? (
                    <img src={i.image} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.display = "none")} />
                  ) : (
                    <span>{t("No photo", "គ្មានរូប")}</span>
                  )}
                </div>

                <div className="fd-body">
                  <button className="fd-name" onClick={() => setEditing(i)}>{i.name}</button>
                  {i.nameKm && <span className="fd-km">{i.nameKm}</span>}

                  <div className="fd-priceRow">
                    {priceEdit && priceEdit.id === i.id ? (
                      <span className="fd-pedit">
                        $
                        <input
                          autoFocus
                          inputMode="decimal"
                          value={priceEdit.value}
                          onChange={(e) => setPriceEdit({ id: i.id, value: e.target.value })}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") e.currentTarget.blur();
                            if (e.key === "Escape") {
                              cancelPrice.current = true;
                              e.currentTarget.blur();
                            }
                          }}
                          onBlur={() => commitPrice(i)}
                        />
                      </span>
                    ) : (
                      <button
                        className="fd-price"
                        title={t("Click to change the price", "ចុចដើម្បីប្តូរតម្លៃ")}
                        onClick={() => setPriceEdit({ id: i.id, value: String(Number(i.price)) })}
                      >
                        {money(i.price)}
                      </button>
                    )}
                    {i.size && <span className="fd-size">{i.size}</span>}
                  </div>
                </div>

                <div className="fd-side">
                  <button
                    className={`fd-switch ${i.available ? "fd-switch-on" : ""}`}
                    role="switch"
                    aria-checked={i.available}
                    onClick={() => toggle(i)}
                    title={i.available ? t("On sale. Click to hide.", "កំពុងលក់។ ចុចដើម្បីលាក់។") : t("Hidden. Click to put on sale.", "លាក់។ ចុចដើម្បីលក់។")}
                  >
                    <i />
                  </button>
                  <span className="fd-sw-l">{i.available ? t("On sale", "លក់") : t("Hidden", "លាក់")}</span>
                  <div className="fd-btns">
                    <button className="fd-ghost" onClick={() => setEditing(i)}>{t("Edit", "កែ")}</button>
                    <button className="fd-ghost fd-icon" onClick={() => duplicate(i)} title={t("Duplicate", "ចម្លង")} aria-label="Duplicate">
                      <Copy size={14} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}

      {editing && (
        <FoodEditor
          t={t}
          item={editing}
          onClose={() => setEditing(null)}
          onSaved={(kind, name) => {
            setEditing(null);
            load();
            if (kind === "deleted") flash(t(`Deleted “${name}”`, `បានលុប “${name}”`));
            else if (kind === "hidden") flash(t(`“${name}” is now hidden`, `“${name}” ត្រូវបានលាក់`));
            else flash(t(`Saved “${name}”`, `បានរក្សាទុក “${name}”`));
          }}
        />
      )}

      {toast && (
        <div className={`fd-toast ${toast.bad ? "fd-toast-bad" : ""}`}>
          <span>{toast.msg}</span>
          {toast.undo && <button onClick={toast.undo}>{t("Undo", "ត្រឡប់")}</button>}
          <button className="fd-toast-x" onClick={() => setToast(null)} aria-label="Close"><X size={14} /></button>
        </div>
      )}
    </div>
  );
}

/* ============================================================
   Slide-over editor
   ============================================================ */
function FoodEditor({ t, item, onClose, onSaved }) {
  const isNew = !item.id;

  const [initial] = useState(() => ({
    name: item.name || "",
    nameKm: item.nameKm || "",
    category: item.category || "POPCORN",
    size: item.size || "",
    price: item.price ?? "",
    image: item.image || "",
    description: item.description || "",
    available: item.available !== false,
  }));

  const [f, setF] = useState(initial);
  const [errs, setErrs] = useState({});
  const [formErr, setFormErr] = useState("");
  const [saving, setSaving] = useState(false);
  const [askDiscard, setAskDiscard] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  const [blocked, setBlocked] = useState(false);

  const dirty = JSON.stringify(f) !== JSON.stringify(initial);
  const set = (k) => (e) => setF((cur) => ({ ...cur, [k]: e.target.value }));
  const put = (k, v) => setF((cur) => ({ ...cur, [k]: v }));

  // price + / - buttons and arrow keys
  const stepPrice = (dir, big) => {
    const cur = Number(f.price);
    const base = f.price === "" || isNaN(cur) ? 0 : cur;
    const next = Math.min(999, Math.max(0, Math.round((base + dir * (big ? 1 : 0.25)) * 100) / 100));
    put("price", next.toFixed(2));
  };

  const tryClose = () => {
    if (saving) return;
    if (dirty) setAskDiscard(true);
    else onClose();
  };

  const closeRef = useRef(tryClose);
  closeRef.current = tryClose;
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, []);

  const validate = () => {
    const e = {};
    if (!f.name.trim()) e.name = t("Name is required", "តម្រូវឲ្យមានឈ្មោះ");
    const p = Number(f.price);
    if (f.price === "" || isNaN(p) || p < 0 || p > 999) e.price = t("Enter a price like 2.50", "បញ្ចូលតម្លៃ ដូចជា 2.50");
    return e;
  };

  const save = async () => {
    const e = validate();
    setErrs(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    setFormErr("");
    try {
      const payload = {
        name: f.name.trim(),
        nameKm: f.nameKm.trim(),
        category: f.category,
        size: f.size || null,
        price: Number(f.price),
        image: f.image.trim(),
        description: f.description.trim(),
        available: f.available,
      };
      if (isNew) await ConcessionsAPI.create(payload);
      else await ConcessionsAPI.update(item.id, payload);
      onSaved("saved", payload.name);
    } catch (er) {
      setFormErr(er.message);
      setSaving(false);
    }
  };

  const remove = async () => {
    setSaving(true);
    setFormErr("");
    setBlocked(false);
    try {
      await ConcessionsAPI.destroy(item.id);
      onSaved("deleted", item.name);
    } catch (er) {
      setFormErr(er.message);
      setBlocked(/ordered/i.test(er.message));
      setSaving(false);
      setAskDelete(false);
    }
  };

  const hideInstead = async () => {
    setSaving(true);
    try {
      await ConcessionsAPI.update(item.id, { ...item, available: false });
      onSaved("hidden", item.name);
    } catch (er) {
      setFormErr(er.message);
      setSaving(false);
    }
  };

  return (
    <div className="fd-overlay" onMouseDown={(e) => e.target === e.currentTarget && tryClose()}>
      <aside className="fd-panel" role="dialog" aria-modal="true">
        <header className="fd-ph">
          <div>
            <p className="fd-eyebrow"><i />{"// "}{isNew ? t("NEW ITEM", "មុខម្ហូបថ្មី") : t("EDIT ITEM", "កែមុខម្ហូប")}</p>
            <h2>{isNew ? t("Add item", "បន្ថែមមុខម្ហូប") : initial.name || item.name}</h2>
          </div>
          <button className="fd-x" onClick={tryClose} aria-label={t("Close", "បិទ")}>
            <X size={20} />
          </button>
        </header>

        <div className="fd-pb">
          {formErr && (
            <div className="fd-errbox">
              <p>{formErr}</p>
              {blocked && (
                <button className="fd-ghost" onClick={hideInstead} disabled={saving}>
                  {t("Hide it instead", "លាក់វាជំនួស")}
                </button>
              )}
            </div>
          )}

          <div className="fd-two">
            {/* left: photo + live preview */}
            <div className="fd-left">
              <ImageField t={t} value={f.image} onChange={(v) => put("image", v)} />

              <div>
                <p className="fd-lbl">{t("How customers will see it", "របៀបដែលអតិថិជនឃើញ")}</p>
                <div className="fd-pv">
                  <div className="fd-pv-img">
                    {f.image ? <img src={f.image} alt="" /> : <span>{t("No photo", "គ្មានរូប")}</span>}
                    {f.size && <em>{f.size}</em>}
                  </div>
                  <div className="fd-pv-body">
                    <b>{f.name || t("Item name", "ឈ្មោះមុខម្ហូប")}</b>
                    {f.nameKm && <span>{f.nameKm}</span>}
                    {f.description && <p>{f.description}</p>}
                    <div className="fd-pv-row">
                      <strong>{money(f.price)}</strong>
                      <span className="fd-pv-btn">+ {t("Add", "បន្ថែម")}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* right: fields */}
            <div className="fd-fields">
              <label className="fd-fld">
                <span className="fd-lbl">{t("Name", "ឈ្មោះ")} <b>*</b></span>
                <input className="fd-input" value={f.name} onChange={set("name")} autoFocus={isNew} />
                {errs.name && <span className="fd-ferr">{errs.name}</span>}
              </label>

              <label className="fd-fld">
                <span className="fd-lbl">{t("Khmer name", "ឈ្មោះខ្មែរ")}</span>
                <input className="fd-input" value={f.nameKm} onChange={set("nameKm")} />
              </label>

              <div className="fd-fld">
                <span className="fd-lbl">{t("Category", "ប្រភេទ")}</span>
                <div className="fd-segline">
                  {CATS.map((c) => (
                    <button key={c} type="button" className={f.category === c ? "fd-seg-on" : ""} onClick={() => put("category", c)}>
                      {t(CAT[c].en, CAT[c].km)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="fd-fld">
                <span className="fd-lbl">{t("Size", "ទំហំ")}</span>
                <div className="fd-segline">
                  {SIZES.map(([k, label]) => (
                    <button key={k || "none"} type="button" className={f.size === k ? "fd-seg-on" : ""} onClick={() => put("size", k)}>
                      {t(label.en, label.km)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="fd-fld">
                <span className="fd-lbl">{t("Price", "តម្លៃ")} <b>*</b></span>
                <div className="fd-stepper">
                  <button type="button" className="fd-step" onClick={() => stepPrice(-1, false)} aria-label="Decrease price">
                    <Minus size={16} />
                  </button>
                  <span className="fd-money fd-money-in">
                    <i>$</i>
                    <input
                      className="fd-input"
                      value={f.price}
                      onChange={set("price")}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                          e.preventDefault();
                          stepPrice(e.key === "ArrowUp" ? 1 : -1, e.shiftKey);
                        }
                      }}
                      inputMode="decimal"
                      placeholder="0.00"
                    />
                  </span>
                  <button type="button" className="fd-step" onClick={() => stepPrice(1, false)} aria-label="Increase price">
                    <Plus size={16} />
                  </button>
                </div>
                <span className="fd-hint">
                  {t(
                    "Type a price, or use − and + (steps of 0.25). Arrow keys work too; hold Shift for 1.00.",
                    "វាយតម្លៃ ឬប្រើ − និង + (ម្តង 0.25)។ ក្តារចុចព្រួញក៏បាន ចុច Shift សម្រាប់ 1.00។"
                  )}
                </span>
                {errs.price && <span className="fd-ferr">{errs.price}</span>}
              </div>

              <label className="fd-fld">
                <span className="fd-lbl">{t("Description", "ការពិពណ៌នា")}</span>
                <textarea className="fd-input fd-ta" rows={3} value={f.description} onChange={set("description")} />
              </label>

              <div className="fd-fld fd-sale">
                <span className="fd-lbl">{t("On sale", "កំពុងលក់")}</span>
                <button
                  type="button"
                  className={`fd-switch ${f.available ? "fd-switch-on" : ""}`}
                  role="switch"
                  aria-checked={f.available}
                  onClick={() => put("available", !f.available)}
                >
                  <i />
                </button>
                <span className="fd-sw-l">
                  {f.available ? t("Customers can order it", "អតិថិជនអាចកុម្ម៉ង់បាន") : t("Hidden from the menu", "លាក់ពីម៉ឺនុយ")}
                </span>
              </div>
            </div>
          </div>
        </div>

        <footer className="fd-pf">
          {askDiscard ? (
            <>
              <span className="fd-ask">{t("Discard your changes?", "បោះបង់ការផ្លាស់ប្តូរ?")}</span>
              <span className="fd-fgap" />
              <button className="fd-ghost" onClick={() => setAskDiscard(false)}>{t("Keep editing", "កែបន្ត")}</button>
              <button className="fd-danger" onClick={onClose}>{t("Discard", "បោះបង់")}</button>
            </>
          ) : askDelete ? (
            <>
              <span className="fd-ask">{t("Delete permanently? This can't be undone.", "លុបជារៀងរហូត? មិនអាចត្រឡប់វិញបានទេ។")}</span>
              <span className="fd-fgap" />
              <button className="fd-ghost" onClick={() => setAskDelete(false)} disabled={saving}>{t("No", "ទេ")}</button>
              <button className="fd-danger" onClick={remove} disabled={saving}>
                {saving ? <Loader2 size={14} className="fd-spinner" /> : <Trash2 size={14} />} {t("Yes, delete", "បាទ លុប")}
              </button>
            </>
          ) : (
            <>
              {!isNew && (
                <button className="fd-danger-o" onClick={() => setAskDelete(true)}>
                  <Trash2 size={14} /> {t("Delete", "លុប")}
                </button>
              )}
              <span className="fd-fgap" />
              <button className="fd-ghost" onClick={tryClose}>{t("Cancel", "បោះបង់")}</button>
              <button className="fd-save" onClick={save} disabled={saving}>
                {saving ? <Loader2 size={15} className="fd-spinner" /> : null}
                {isNew ? t("Add item", "បន្ថែមមុខម្ហូប") : t("Save changes", "រក្សាទុក")}
              </button>
            </>
          )}
        </footer>
      </aside>
    </div>
  );
}

/* ============================================================
   Photo upload (drag & drop / click) with a "paste a URL" option
   ============================================================ */
const VIEW = 320; // size of the crop square on screen
const OUT = 800; // size of the saved picture (pixels)

function ImageField({ t, value, onChange }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [over, setOver] = useState(false);
  const [showUrl, setShowUrl] = useState(false);
  const [broken, setBroken] = useState(false);
  const [crop, setCrop] = useState(null); // null | { src, file }
  const inputRef = useRef(null);

  useEffect(() => setBroken(false), [value]);

  const uploadFile = async (file) => {
    setBusy(true);
    try {
      const r = await MoviesAPI.upload(file);
      onChange(r.url);
    } catch (e) {
      setErr(`${t("Upload failed", "ផ្ទុកឡើងមិនបាន")}: ${e.message}. ${t("You can paste a URL instead.", "អាចបិទភ្ជាប់ URL ជំនួស។")}`);
      setShowUrl(true);
    } finally {
      setBusy(false);
    }
  };

  // a file was chosen: check it, then open the crop window
  const pick = (file) => {
    if (!file) return;
    setErr("");
    if (!file.type.startsWith("image/")) return setErr(t("Please choose an image file.", "សូមជ្រើសរើសឯកសាររូបភាព។"));
    if (file.size > MAX_MB * 1024 * 1024) return setErr(t(`Image is over ${MAX_MB} MB.`, `រូបភាពធំជាង ${MAX_MB} MB។`));
    setCrop({ src: URL.createObjectURL(file), file });
  };

  const closeCrop = () => {
    if (crop && crop.file) URL.revokeObjectURL(crop.src);
    setCrop(null);
  };

  const open = () => inputRef.current?.click();
  const hasImg = value && !broken;

  return (
    <div className="fd-imgf">
      <p className="fd-lbl">{t("Photo", "រូបភាព")}</p>
      <div
        className={`fd-drop ${over ? "fd-over" : ""}`}
        role="button"
        tabIndex={0}
        onClick={open}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            open();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          pick(e.dataTransfer.files?.[0]);
        }}
      >
        {hasImg ? (
          <img src={value} alt="" onError={() => setBroken(true)} />
        ) : (
          <div className="fd-drop-empty">
            <ImagePlus size={26} />
            <p>{broken ? t("Image can't be loaded", "មិនអាចផ្ទុករូបភាព") : t("Drop a photo or click to upload", "អូសរូបភាព ឬចុចដើម្បីផ្ទុកឡើង")}</p>
          </div>
        )}
        {hasImg && (
          <div className="fd-drop-bar" onClick={(e) => e.stopPropagation()}>
            <button onClick={open}>{t("Replace", "ប្តូរ")}</button>
            <button onClick={() => setCrop({ src: value, file: null })}>
              <Crop size={12} /> {t("Crop", "កាត់")}
            </button>
            <button onClick={() => onChange("")}>{t("Remove", "ដក")}</button>
          </div>
        )}
        {busy && (
          <div className="fd-busy"><Loader2 className="fd-spinner" /></div>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {err && <p className="fd-ferr">{err}</p>}
      <button type="button" className="fd-link" onClick={() => setShowUrl((s) => !s)}>
        {showUrl ? t("Hide URL", "លាក់ URL") : t("Or paste an image URL", "ឬបិទភ្ជាប់ URL រូបភាព")}
      </button>
      {showUrl && (
        <input className="fd-input" value={value} onChange={(e) => onChange(e.target.value)} placeholder="https://…" />
      )}

      {crop && (
        <CropModal
          t={t}
          src={crop.src}
          isFile={!!crop.file}
          fileType={crop.file ? crop.file.type : ""}
          onCancel={closeCrop}
          onSkip={() => {
            const f = crop.file;
            closeCrop();
            uploadFile(f);
          }}
          onDone={(blob, name) => {
            const f = new File([blob], name, { type: blob.type });
            closeCrop();
            uploadFile(f);
          }}
        />
      )}
    </div>
  );
}

/* ---------- crop window: drag to move, slider / wheel to zoom ---------- */
function CropModal({ t, src, isFile, fileType, onCancel, onDone, onSkip }) {
  const [img, setImg] = useState(null);
  const [loadErr, setLoadErr] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [working, setWorking] = useState(false);
  const drag = useRef(null);

  useEffect(() => {
    const im = new Image();
    if (!isFile) im.crossOrigin = "anonymous";
    im.onload = () => {
      const b = Math.max(VIEW / im.naturalWidth, VIEW / im.naturalHeight);
      setPos({ x: (VIEW - im.naturalWidth * b) / 2, y: (VIEW - im.naturalHeight * b) / 2 });
      setImg(im);
    };
    im.onerror = () => setLoadErr(true);
    im.src = src;
  }, [src]);

  // Esc closes only this window (not the editor behind it)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  const base = img ? Math.max(VIEW / img.naturalWidth, VIEW / img.naturalHeight) : 1;
  const s = base * zoom;
  const w = img ? img.naturalWidth * s : VIEW;
  const h = img ? img.naturalHeight * s : VIEW;
  const clamp = (p, ww = w, hh = h) => ({
    x: Math.min(0, Math.max(VIEW - ww, p.x)),
    y: Math.min(0, Math.max(VIEW - hh, p.y)),
  });

  const changeZoom = (z) => {
    if (!img) return;
    const nz = Math.min(4, Math.max(1, z));
    const newS = base * nz;
    const cx = (VIEW / 2 - pos.x) / s;
    const cy = (VIEW / 2 - pos.y) / s;
    setZoom(nz);
    setPos(clamp({ x: VIEW / 2 - cx * newS, y: VIEW / 2 - cy * newS }, img.naturalWidth * newS, img.naturalHeight * newS));
  };

  const apply = () => {
    if (!img) return;
    setWorking(true);
    try {
      const c = document.createElement("canvas");
      c.width = OUT;
      c.height = OUT;
      const ctx = c.getContext("2d");
      const png = fileType === "image/png";
      if (!png) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, OUT, OUT);
      }
      const side = VIEW / s;
      ctx.drawImage(img, -pos.x / s, -pos.y / s, side, side, 0, 0, OUT, OUT);
      c.toBlob(
        (blob) => {
          if (!blob) {
            setWorking(false);
            setLoadErr(true);
            return;
          }
          onDone(blob, png ? "photo.png" : "photo.jpg");
        },
        png ? "image/png" : "image/jpeg",
        0.9
      );
    } catch {
      setWorking(false);
      setLoadErr(true);
    }
  };

  return (
    <div className="fd-cwrap" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="fd-cmodal" role="dialog" aria-modal="true">
        <div className="fd-chead">
          <b>{t("Crop photo", "កាត់រូបភាព")}</b>
          <button className="fd-cx" onClick={onCancel} aria-label={t("Close", "បិទ")}>
            <X size={18} />
          </button>
        </div>

        {loadErr ? (
          <>
            <p className="fd-ferr">
              {t(
                "This picture can't be cropped here because the website it comes from doesn't allow it. Save it to your computer, then upload it.",
                "មិនអាចកាត់រូបភាពនេះបានទេ ព្រោះគេហទំព័រដើមមិនអនុញ្ញាត។ រក្សាទុកវាក្នុងកុំព្យូទ័រ រួចផ្ទុកឡើង។"
              )}
            </p>
            <div className="fd-cbtns">
              <button className="fd-ghost" onClick={onCancel}>{t("Close", "បិទ")}</button>
            </div>
          </>
        ) : (
          <>
            <div
              className="fd-cframe"
              onPointerDown={(e) => {
                if (!img) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current = { sx: e.clientX, sy: e.clientY, px: pos.x, py: pos.y };
              }}
              onPointerMove={(e) => {
                if (!drag.current) return;
                setPos(clamp({ x: drag.current.px + e.clientX - drag.current.sx, y: drag.current.py + e.clientY - drag.current.sy }));
              }}
              onPointerUp={() => (drag.current = null)}
              onPointerCancel={() => (drag.current = null)}
              onWheel={(e) => changeZoom(zoom + (e.deltaY < 0 ? 0.1 : -0.1))}
            >
              {img ? (
                <img src={src} alt="" draggable={false} style={{ width: w, height: h, transform: `translate(${pos.x}px, ${pos.y}px)` }} />
              ) : (
                <div className="fd-cload"><Loader2 className="fd-spinner" /></div>
              )}
            </div>

            <div className="fd-czoom">
              <button onClick={() => changeZoom(zoom - 0.2)} aria-label="Zoom out"><Minus size={14} /></button>
              <input type="range" min="1" max="4" step="0.01" value={zoom} onChange={(e) => changeZoom(Number(e.target.value))} />
              <button onClick={() => changeZoom(zoom + 0.2)} aria-label="Zoom in"><Plus size={14} /></button>
            </div>

            <p className="fd-hint">
              {t(
                "Drag the photo to move it. Zoom with the slider or mouse wheel. The square is what customers will see.",
                "អូសរូបភាពដើម្បីរំកិល។ ពង្រីកដោយរមូរ ឬរបាស្លាយ។ ការ៉េគឺជាអ្វីដែលអតិថិជនឃើញ។"
              )}
            </p>

            <div className="fd-cbtns">
              <button className="fd-ghost" onClick={onCancel}>{t("Cancel", "បោះបង់")}</button>
              {isFile && (
                <button className="fd-ghost" onClick={onSkip}>{t("Use original", "ប្រើរូបដើម")}</button>
              )}
              <button className="fd-save" onClick={apply} disabled={!img || working}>
                {working ? <Loader2 size={15} className="fd-spinner" /> : null}
                {t("Crop & use", "កាត់ ហើយប្រើ")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ============================================================
   Styles
   ============================================================ */
const css = `
.fd { --cyan:#00f0ff; --red:#ff003c; --yellow:#fde047; --purple:#a21cf5; --line:#2a1f4d; --muted:#a7a3c9; color:#fff; font-family:inherit; }
.fd *, .fd *::before, .fd *::after { box-sizing:border-box; }
.fd button { font-family:inherit; cursor:pointer; }
.fd h2, .fd h3, .fd p { margin:0; }
.fd-spin { display:flex; justify-content:center; padding:48px 0; }
.fd-spinner { animation:fd-spin 1s linear infinite; }
@keyframes fd-spin { to { transform:rotate(360deg); } }
.fd-error { color:#ff6b81; font-size:.86rem; margin:8px 0; }

/* toolbar */
.fd-bar { display:flex; flex-wrap:wrap; align-items:center; gap:10px; margin-bottom:14px; }
.fd-count { color:var(--muted); font-size:.9rem; margin-right:auto; }
.fd-count b { color:#34d399; }
.fd-search { position:relative; display:block; flex:0 1 340px; min-width:200px; }
.fd-search svg { position:absolute; left:11px; top:50%; transform:translateY(-50%); color:#67e8f9; pointer-events:none; }
.fd-search .fd-input { padding-left:34px; padding-right:32px; }
.fd-clear { position:absolute; right:8px; top:50%; transform:translateY(-50%); background:none; border:0; color:var(--muted); padding:4px; display:grid; place-items:center; }
.fd-clear:hover { color:#fff; }
.fd-input { width:100%; background:rgba(8,6,16,.85); color:#fff; font:inherit; font-size:.9rem; border:1px solid var(--line); padding:10px 12px; outline:none; transition:border-color .15s, box-shadow .15s; }
.fd-input:focus { border-color:var(--cyan); box-shadow:0 0 0 1px rgba(0,240,255,.35); }
.fd-input::placeholder { color:#6b6690; }
.fd-ta { resize:vertical; line-height:1.5; }
.fd-add {
  display:inline-flex; align-items:center; gap:6px; background:var(--red); color:#fff; border:0; font-weight:700; font-size:.88rem; padding:10px 18px;
  clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,10px 100%,0 calc(100% - 10px)); transition:background .15s, color .15s, transform .15s;
}
.fd-add:hover { background:var(--cyan); color:#06040c; transform:translateY(-1px); }

/* tabs */
.fd-tabs { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:16px; }
.fd-tab { display:inline-flex; align-items:center; gap:8px; background:rgba(255,255,255,.04); color:#b9b5d6; border:1px solid var(--line); padding:7px 14px; font-size:.78rem; font-weight:700; letter-spacing:.04em; text-transform:uppercase; transition:all .15s; }
.fd-tab b { font-weight:600; opacity:.6; font-size:.75rem; }
.fd-tab:hover { border-color:var(--cyan); color:#fff; }
.fd-tab-on { background:var(--red); border-color:var(--red); color:#fff; }
.fd-note { color:#67e8f9; font-size:.8rem; margin:-4px 0 12px; font-family:ui-monospace,Menlo,monospace; letter-spacing:.08em; }
.fd-empty { text-align:center; color:var(--muted); padding:40px 0; }

/* groups + cards */
.fd-group { margin-bottom:22px; }
.fd-gh { font-size:.74rem; letter-spacing:.2em; text-transform:uppercase; color:#8f8ab8; font-family:ui-monospace,Menlo,monospace; margin-bottom:10px; }
.fd-gh b { font-weight:600; opacity:.7; }
.fd-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(310px,1fr)); gap:12px; }
.fd-card {
  display:flex; align-items:center; gap:12px; padding:10px; background:linear-gradient(160deg,rgba(10,7,18,.92),rgba(18,9,31,.92)); border:1px solid var(--line);
  transition:border-color .15s, transform .15s, opacity .15s;
}
.fd-card:hover { border-color:#4b3d85; transform:translateY(-2px); }
.fd-off { opacity:.55; }
.fd-img { flex:none; width:78px; height:78px; background:linear-gradient(120deg,#1d1040,#0b3a4a); overflow:hidden; display:grid; place-items:center; color:#8f8ab8; font-size:.65rem; text-align:center; }
.fd-img img { width:100%; height:100%; object-fit:cover; display:block; }
.fd-body { flex:1; min-width:0; display:flex; flex-direction:column; gap:3px; }
.fd-name { background:none; border:0; padding:0; text-align:left; color:#fff; font-weight:700; font-size:.92rem; line-height:1.25; transition:color .15s; }
.fd-name:hover { color:var(--cyan); }
.fd-km { color:var(--muted); font-size:.76rem; }
.fd-priceRow { display:flex; align-items:center; gap:8px; margin-top:4px; }
.fd-price { background:none; border:1px dashed transparent; padding:1px 6px; margin-left:-6px; color:var(--yellow); font-family:ui-monospace,Menlo,monospace; font-weight:700; font-size:1.05rem; transition:all .15s; }
.fd-price:hover { border-color:var(--yellow); background:rgba(253,224,71,.08); }
.fd-pedit { display:inline-flex; align-items:center; gap:4px; color:var(--yellow); font-family:ui-monospace,Menlo,monospace; font-weight:700; }
.fd-pedit input { width:76px; background:rgba(8,6,16,.95); color:var(--yellow); border:1px solid var(--yellow); padding:3px 6px; font:inherit; outline:none; }
.fd-size { font-size:.62rem; letter-spacing:.1em; color:#8f8ab8; border:1px solid var(--line); padding:2px 6px; }
.fd-side { flex:none; display:flex; flex-direction:column; align-items:flex-end; gap:6px; }
.fd-sw-l { font-size:.66rem; color:var(--muted); }
.fd-btns { display:flex; gap:5px; }

/* switch */
.fd-switch { position:relative; width:42px; height:22px; background:#2a2547; border:1px solid var(--line); padding:0; transition:all .2s; flex:none; }
.fd-switch i { position:absolute; top:2px; left:2px; width:16px; height:16px; background:#8f8ab8; transition:all .2s; }
.fd-switch-on { background:rgba(52,211,153,.2); border-color:#34d399; }
.fd-switch-on i { left:22px; background:#34d399; box-shadow:0 0 10px #34d399; }

/* buttons */
.fd-ghost, .fd-danger, .fd-danger-o, .fd-save { display:inline-flex; align-items:center; gap:6px; font-size:.78rem; font-weight:700; padding:7px 12px; transition:all .15s; }
.fd-ghost { background:rgba(255,255,255,.05); color:#e6e3ff; border:1px solid var(--line); }
.fd-ghost:hover:not(:disabled) { border-color:var(--cyan); color:#fff; background:rgba(0,240,255,.08); }
.fd-ghost:disabled { opacity:.5; cursor:default; }
.fd-icon { padding:7px 9px; }
.fd-danger { background:var(--red); border:1px solid var(--red); color:#fff; padding:9px 16px; }
.fd-danger:hover:not(:disabled) { background:#ff2a58; }
.fd-danger-o { background:none; border:1px solid rgba(255,0,60,.5); color:#ff6b81; padding:9px 16px; }
.fd-danger-o:hover { background:rgba(255,0,60,.12); border-color:var(--red); }
.fd-save { background:var(--red); color:#fff; border:0; font-weight:800; font-size:.88rem; padding:11px 24px; clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,10px 100%,0 calc(100% - 10px)); }
.fd-save:hover:not(:disabled) { background:var(--cyan); color:#06040c; }
.fd-save:disabled { opacity:.6; cursor:default; }

/* toast */
.fd-toast { position:fixed; left:50%; bottom:28px; transform:translateX(-50%); z-index:95; display:flex; align-items:center; gap:14px; background:#0f0a1d; border:1px solid var(--cyan); padding:11px 14px 11px 18px; font-size:.86rem; max-width:calc(100vw - 32px); box-shadow:0 10px 40px rgba(0,0,0,.6), 0 0 18px rgba(0,240,255,.25); animation:fd-up .25s ease; }
.fd-toast-bad { border-color:var(--red); box-shadow:0 10px 40px rgba(0,0,0,.6), 0 0 18px rgba(255,0,60,.35); }
.fd-toast button { background:none; border:0; color:var(--cyan); font-weight:800; font-size:.82rem; text-transform:uppercase; letter-spacing:.05em; }
.fd-toast .fd-toast-x { color:var(--muted); padding:2px; display:grid; place-items:center; }
@keyframes fd-up { from { opacity:0; transform:translate(-50%,14px); } }

/* slide-over */
.fd-overlay { position:fixed; inset:0; z-index:80; background:rgba(3,2,8,.74); backdrop-filter:blur(3px); display:flex; justify-content:flex-end; animation:fd-fade .2s ease; }
@keyframes fd-fade { from { opacity:0; } }
.fd-panel { width:min(820px,100vw); height:100%; display:flex; flex-direction:column; background:linear-gradient(160deg,#0a0712,#130a22); border-left:1px solid var(--cyan); box-shadow:-20px 0 60px rgba(0,0,0,.6), -2px 0 24px rgba(0,240,255,.15); animation:fd-slide .28s cubic-bezier(.2,.8,.2,1); }
@keyframes fd-slide { from { transform:translateX(40px); opacity:0; } }
.fd-ph { display:flex; justify-content:space-between; align-items:flex-start; gap:16px; padding:22px 26px 16px; border-bottom:1px solid var(--line); }
.fd-ph h2 { font-size:1.5rem; font-weight:800; line-height:1.2; margin-top:6px; }
.fd-eyebrow { display:flex; align-items:center; gap:8px; font-family:ui-monospace,Menlo,monospace; font-size:11px; letter-spacing:.25em; color:#67e8f9; }
.fd-eyebrow i { width:8px; height:8px; background:var(--red); display:inline-block; animation:fd-blink 1.2s steps(2) infinite; }
@keyframes fd-blink { 50% { opacity:.25; } }
.fd-x { flex:none; width:40px; height:40px; display:grid; place-items:center; background:rgba(255,255,255,.05); border:1px solid var(--line); color:#fff; transition:all .15s; clip-path:polygon(0 0,calc(100% - 8px) 0,100% 8px,100% 100%,8px 100%,0 calc(100% - 8px)); }
.fd-x:hover { background:var(--red); border-color:var(--red); transform:rotate(90deg); }
.fd-pb { flex:1; overflow-y:auto; padding:22px 26px; }
.fd-two { display:grid; grid-template-columns:260px 1fr; gap:26px; }
.fd-left { display:flex; flex-direction:column; gap:22px; }
.fd-fields { display:flex; flex-direction:column; gap:16px; min-width:0; }
.fd-fld { display:flex; flex-direction:column; gap:6px; min-width:0; }
.fd-lbl { font-size:.74rem; color:var(--muted); letter-spacing:.05em; font-weight:600; }
.fd-lbl b { color:var(--red); }
.fd-ferr { color:#ff6b81; font-size:.76rem; }
.fd-errbox { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; padding:10px 12px; margin-bottom:16px; border:1px solid rgba(255,0,60,.5); background:rgba(255,0,60,.08); color:#ffd4dc; font-size:.84rem; }
.fd-money { position:relative; display:block; }
.fd-money i { position:absolute; left:12px; top:50%; transform:translateY(-50%); color:var(--yellow); font-style:normal; font-weight:700; }
.fd-money .fd-input { padding-left:26px; }
.fd-segline { display:flex; flex-wrap:wrap; gap:8px; }
.fd-segline button { background:rgba(255,255,255,.04); color:#cfcbea; border:1px solid var(--line); padding:8px 14px; font-size:.8rem; font-weight:700; transition:all .15s; }
.fd-segline button:hover { border-color:var(--cyan); }
.fd-segline .fd-seg-on { color:#fff; background:rgba(0,240,255,.1); border-color:var(--cyan); box-shadow:0 0 14px rgba(0,240,255,.25); }
.fd-sale { flex-direction:row; align-items:center; gap:12px; }
.fd-sale .fd-lbl { margin-right:4px; }

/* upload */
.fd-imgf { display:flex; flex-direction:column; gap:8px; }
.fd-drop { position:relative; width:100%; aspect-ratio:1/1; overflow:hidden; display:grid; place-items:center; cursor:pointer; outline:none; background:rgba(8,6,16,.85); border:1px dashed #4b3d85; transition:border-color .15s, background .15s; }
.fd-drop:hover, .fd-drop:focus-visible { border-color:var(--cyan); }
.fd-over { border-color:var(--cyan); background:rgba(0,240,255,.08); border-style:solid; }
.fd-drop img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
.fd-drop-empty { text-align:center; color:#8f8ab8; padding:10px; display:flex; flex-direction:column; align-items:center; gap:8px; }
.fd-drop-empty p { font-size:.78rem; line-height:1.4; }
.fd-drop-bar { position:absolute; left:0; right:0; bottom:0; display:flex; gap:6px; padding:8px; background:linear-gradient(to top,rgba(0,0,0,.85),transparent); opacity:0; transition:opacity .2s; }
.fd-drop:hover .fd-drop-bar, .fd-drop:focus-within .fd-drop-bar { opacity:1; }
.fd-drop-bar button { flex:1; background:rgba(0,0,0,.7); border:1px solid rgba(255,255,255,.25); color:#fff; font-size:.72rem; font-weight:700; padding:6px; }
.fd-drop-bar button:hover { background:var(--red); border-color:var(--red); }
.fd-busy { position:absolute; inset:0; display:grid; place-items:center; background:rgba(3,2,8,.7); color:var(--cyan); }
.fd-link { align-self:flex-start; background:none; border:0; padding:0; color:var(--cyan); font-size:.76rem; font-weight:700; }
.fd-link:hover { color:#fff; }

/* live preview */
.fd-pv { margin-top:8px; border:1px solid var(--line); background:linear-gradient(160deg,#0a0712,#12091f); overflow:hidden; }
.fd-pv-img { position:relative; aspect-ratio:16/10; background:linear-gradient(120deg,#1d1040,#0b3a4a); display:grid; place-items:center; color:#8f8ab8; font-size:.7rem; overflow:hidden; }
.fd-pv-img img { width:100%; height:100%; object-fit:cover; }
.fd-pv-img em { position:absolute; left:8px; top:8px; font-style:normal; font-family:ui-monospace,Menlo,monospace; font-size:.6rem; letter-spacing:.12em; background:var(--purple); padding:2px 7px; }
.fd-pv-body { padding:10px 12px 12px; display:flex; flex-direction:column; gap:3px; }
.fd-pv-body b { font-size:.9rem; }
.fd-pv-body > span { color:var(--muted); font-size:.74rem; }
.fd-pv-body p { color:#b9b5d6; font-size:.72rem; line-height:1.4; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
.fd-pv-row { display:flex; justify-content:space-between; align-items:center; margin-top:8px; }
.fd-pv-row strong { color:var(--yellow); font-family:ui-monospace,Menlo,monospace; }
.fd-pv-btn { background:var(--red); font-size:.68rem; font-weight:800; padding:4px 10px; }

/* footer */
.fd-pf { display:flex; align-items:center; gap:10px; padding:14px 26px; border-top:1px solid var(--line); background:rgba(8,6,16,.95); }
.fd-fgap { flex:1; }
.fd-ask { font-size:.84rem; color:#ffd4dc; }

/* price stepper */
.fd-stepper { display:flex; align-items:stretch; gap:8px; }
.fd-money-in { flex:1; min-width:0; }
.fd-step { width:46px; flex:none; display:grid; place-items:center; background:rgba(255,255,255,.05); border:1px solid var(--line); color:#fff; transition:all .15s; }
.fd-step:hover { border-color:var(--cyan); background:rgba(0,240,255,.1); }
.fd-step:active { transform:scale(.92); }
.fd-hint { color:var(--muted); font-size:.74rem; line-height:1.4; }

/* crop window */
.fd-cwrap { position:fixed; inset:0; z-index:100; background:rgba(3,2,8,.82); backdrop-filter:blur(3px); display:grid; place-items:center; padding:16px; }
.fd-cmodal { width:min(392px,100%); display:flex; flex-direction:column; gap:12px; padding:18px; background:linear-gradient(160deg,#0a0712,#130a22); border:1px solid var(--cyan); box-shadow:0 20px 60px rgba(0,0,0,.7); }
.fd-chead { display:flex; justify-content:space-between; align-items:center; }
.fd-chead b { font-size:1.05rem; }
.fd-cx { width:34px; height:34px; display:grid; place-items:center; background:rgba(255,255,255,.05); border:1px solid var(--line); color:#fff; }
.fd-cx:hover { background:var(--red); border-color:var(--red); }
.fd-cframe { position:relative; width:320px; height:320px; max-width:100%; margin:0 auto; overflow:hidden; background:#05030a; border:1px solid var(--cyan); cursor:grab; touch-action:none; user-select:none; }
.fd-cframe:active { cursor:grabbing; }
.fd-cframe img { position:absolute; left:0; top:0; max-width:none; transform-origin:0 0; pointer-events:none; }
.fd-cframe::after { content:""; position:absolute; inset:0; pointer-events:none; background-image:linear-gradient(rgba(255,255,255,.18) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.18) 1px, transparent 1px); background-size:33.333% 33.333%; }
.fd-cload { position:absolute; inset:0; display:grid; place-items:center; color:var(--cyan); }
.fd-czoom { display:flex; align-items:center; gap:10px; }
.fd-czoom input[type=range] { flex:1; accent-color:#00f0ff; }
.fd-czoom button { width:30px; height:30px; display:grid; place-items:center; background:rgba(255,255,255,.05); border:1px solid var(--line); color:#fff; }
.fd-czoom button:hover { border-color:var(--cyan); }
.fd-cbtns { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:8px; }

@media (max-width:760px) {
  .fd-two { grid-template-columns:1fr; }
  .fd-ph, .fd-pb, .fd-pf { padding-left:16px; padding-right:16px; }
  .fd-grid { grid-template-columns:1fr; }
}
@media (prefers-reduced-motion: reduce) { .fd-panel, .fd-overlay, .fd-toast, .fd-eyebrow i, .fd-spinner { animation:none !important; } .fd * { transition:none !important; } }
`;
