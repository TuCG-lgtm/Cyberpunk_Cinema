// HomeCombosManager.jsx  (src/assets/Page/)
// Manager tab "Home Combos": choose (up to 3) Food items for the homepage "Snacks & Combos"
// section, reorder them, and edit that section's heading, text and button.
// Nothing chosen / nothing typed = the homepage keeps its built-in defaults.
// Self-contained styles (prefix `hc-`).

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, X, Plus, ArrowUp, ArrowDown, Search, RotateCcw, ExternalLink } from "lucide-react";
import { HomeCombosAPI, ConcessionsAPI } from "../../api/client";

const MAX_CARDS = 3;

// what the homepage shows when a field is left empty
const DEFAULTS = {
  titleEn: "Make Movie Night",
  titleKm: "ធ្វើឱ្យយប់មើលកុន",
  highlightEn: "Better",
  highlightKm: "កាន់តែល្អ",
  textEn: "Popcorn, drinks and combos. Add them to your booking and pay together with your ticket.",
  textKm: "ពោតលីង ភេសជ្ជៈ និងកុំបូ។ បន្ថែមទៅក្នុងការកក់របស់អ្នក ហើយបង់ប្រាក់រួមជាមួយសំបុត្រ។",
  buttonEn: "Explore snacks",
  buttonKm: "មើលអាហារសម្រន់",
  buttonLink: "/products",
};
const KEYS = Object.keys(DEFAULTS);
const EMPTY = Object.fromEntries(KEYS.map((k) => [k, ""]));
const LIMIT = { title: 120, highlight: 60, text: 400, button: 40 };

const FIELDS = [
  { base: "title", label: ["Heading", "ចំណងជើង"] },
  { base: "highlight", label: ["Highlighted word (shown in colour)", "ពាក្យពណ៌"] },
  { base: "text", label: ["Description", "ការពិពណ៌នា"], textarea: true },
  { base: "button", label: ["Button label", "ឈ្មោះប៊ូតុង"] },
];

const money = (n) => `$${Number(n || 0).toFixed(2)}`;
const sigOf = (s, ids) => JSON.stringify({ s: KEYS.map((k) => (s[k] || "").trim()), ids });

/* ============================================================
   Main page
   ============================================================ */
export default function HomeCombosManager({ t }) {
  const [loaded, setLoaded] = useState(false);
  const [err, setErr] = useState("");
  const [food, setFood] = useState([]);
  const [settings, setSettings] = useState(EMPTY);
  const [itemIds, setItemIds] = useState([]);
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState("");
  const [picker, setPicker] = useState(false);
  const [lang, setLang] = useState("en");
  const [toast, setToast] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const savedSig = useRef("");
  const toastTimer = useRef(null);

  const flash = (msg, bad = false) => {
    clearTimeout(toastTimer.current);
    setToast({ msg, bad });
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  };

  const load = async () => {
    try {
      const [d, items] = await Promise.all([HomeCombosAPI.get(), ConcessionsAPI.listAll()]);
      const s = { ...EMPTY, ...(d.settings || {}) };
      const ids = d.itemIds || [];
      setSettings(s);
      setItemIds(ids);
      setFood(items);
      savedSig.current = sigOf(s, ids);
      setErr("");
      setLoaded(true);
    } catch (e) {
      setErr(e.message);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const setField = (k) => (e) => setSettings((cur) => ({ ...cur, [k]: e.target.value }));

  const move = (i, d) =>
    setItemIds((cur) => {
      const a = [...cur];
      const j = i + d;
      if (j < 0 || j >= a.length) return a;
      [a[i], a[j]] = [a[j], a[i]];
      return a;
    });
  const removeAt = (i) => setItemIds((cur) => cur.filter((_, idx) => idx !== i));
  const add = (id) => {
    setItemIds((cur) => (cur.length < MAX_CARDS && !cur.includes(id) ? [...cur, id] : cur));
    setPicker(false);
  };

  const save = async () => {
    setFormErr("");
    const link = settings.buttonLink.trim();
    if (link && !link.startsWith("/"))
      return setFormErr(
        t(
          "The button link must be a page on your site and start with /, for example /products",
          "តំណប៊ូតុងត្រូវតែជាទំព័រលើគេហទំព័ររបស់អ្នក ហើយចាប់ផ្តើមដោយ / ឧទាហរណ៍ /products"
        )
      );
    setSaving(true);
    try {
      await HomeCombosAPI.save({ settings, itemIds });
      await load();
      flash(t("Saved! The homepage now shows this.", "បានរក្សាទុក! ទំព័រដើមបង្ហាញរួចហើយ។"));
    } catch (e) {
      setFormErr(e.message);
    }
    setSaving(false);
  };

  const revert = async () => {
    setFormErr("");
    await load();
    flash(t("Unsaved changes discarded.", "បានលុបការកែប្រែដែលមិនទាន់រក្សាទុក។"));
  };

  const resetAll = () => {
    setSettings(EMPTY);
    setItemIds([]);
    setConfirmReset(false);
  };

  const rows = useMemo(
    () => itemIds.map((id) => ({ id, item: food.find((f) => f.id === id) || null })),
    [itemIds, food]
  );

  /* ----- render ----- */
  if (err && !loaded)
    return (
      <div className="hc">
        <style>{css}</style>
        <p className="hc-error">{err}</p>
        <p className="hc-hint">
          {t(
            "If this says the page can't be found, restart the backend server and try again.",
            "ប្រសិនបើរកមិនឃើញទំព័រ សូមចាប់ផ្តើមម៉ាស៊ីនបម្រើឡើងវិញ។"
          )}
        </p>
        <button className="hc-ghost" onClick={load}>{t("Try again", "ព្យាយាមម្តងទៀត")}</button>
      </div>
    );
  if (!loaded)
    return (
      <div className="hc">
        <style>{css}</style>
        <div className="hc-spin"><Loader2 className="hc-spinner" /></div>
      </div>
    );

  const dirty = sigOf(settings, itemIds) !== savedSig.current;
  const savedEmpty = savedSig.current === sigOf(EMPTY, []);

  const L = lang === "en" ? "En" : "Km";
  const shown = (base) => (settings[base + L] || "").trim() || DEFAULTS[base + L];
  const previewCards = rows.filter((r) => r.item && r.item.available).map((r) => r.item);

  return (
    <div className="hc">
      <style>{css}</style>

      {/* ----- top bar ----- */}
      <div className="hc-top">
        <div>
          <p className="hc-eyebrow"><i />{"// "}{t("HOME COMBOS", "កុំបូទំព័រដើម")}</p>
          <h2>{t("Homepage Snacks & Combos", "អាហារសម្រន់ និងកុំបូលើទំព័រដើម")}</h2>
          <p className="hc-sub">
            {t(
              "Choose up to 3 Food items to show on the homepage and edit the text around them. Press Save to make it live.",
              "ជ្រើសរើសមុខម្ហូបរហូតដល់ 3 ដើម្បីបង្ហាញលើទំព័រដើម ហើយកែអត្ថបទជុំវិញ។ ចុចរក្សាទុកដើម្បីបង្ហាញ។"
            )}
          </p>
        </div>

        <div className="hc-actions">
          {confirmReset ? (
            <>
              <span className="hc-ask">{t("Clear everything back to the original homepage?", "លុបអ្វីៗទាំងអស់ត្រឡប់ទៅដើម?")}</span>
              <button className="hc-ghost" onClick={() => setConfirmReset(false)}>{t("No", "ទេ")}</button>
              <button className="hc-danger" onClick={resetAll}>{t("Yes, reset", "បាទ កំណត់ឡើងវិញ")}</button>
            </>
          ) : (
            <>
              <button className="hc-ghost" onClick={() => setConfirmReset(true)}>
                <RotateCcw size={14} /> {t("Reset to original", "ត្រឡប់ទៅដើម")}
              </button>
              {dirty && (
                <button className="hc-ghost" onClick={revert}>{t("Revert", "ត្រឡប់")}</button>
              )}
              <a className="hc-ghost" href="/" target="_blank" rel="noreferrer">
                <ExternalLink size={14} /> {t("View homepage", "មើលទំព័រដើម")}
              </a>
              <button className="hc-save" onClick={save} disabled={!dirty || saving}>
                {saving ? <Loader2 size={15} className="hc-spinner" /> : null}
                {t("Save changes", "រក្សាទុក")}
              </button>
            </>
          )}
        </div>
      </div>

      <div className={`hc-state ${dirty ? "hc-state-dirty" : "hc-state-ok"}`}>
        <i />
        {dirty
          ? t("You have changes that are not saved yet. Press Save changes to put them on the homepage.", "អ្នកមានការកែប្រែដែលមិនទាន់រក្សាទុក។")
          : savedEmpty
          ? t("Nothing set yet: the homepage shows its built-in combos and text.", "មិនទាន់កំណត់៖ ទំព័រដើមបង្ហាញកុំបូ និងអត្ថបទដើម។")
          : t("Saved: the homepage shows exactly this.", "បានរក្សាទុក៖ ទំព័រដើមបង្ហាញដូចនេះ។")}
      </div>

      {formErr && <p className="hc-error">{formErr}</p>}

      <div className="hc-grid">
        {/* ===== left ===== */}
        <div className="hc-left">
          <div className="hc-box">
            <div className="hc-box-h">
              <b>{t("Cards on the homepage", "កាតលើទំព័រដើម")} <span>({itemIds.length}/{MAX_CARDS})</span></b>
            </div>

            {rows.length === 0 ? (
              <p className="hc-hint">
                {t(
                  "No cards chosen. The homepage shows its 3 built-in combos. Add Food items to replace them.",
                  "មិនទាន់ជ្រើសកាត។ ទំព័រដើមបង្ហាញកុំបូទាំង 3 ដើម។ បន្ថែមមុខម្ហូបដើម្បីជំនួស។"
                )}
              </p>
            ) : (
              <div className="hc-list">
                {rows.map(({ id, item }, i) => (
                  <div key={id} className={`hc-row ${item && item.available ? "" : "hc-row-bad"}`}>
                    <span className="hc-num">{i + 1}</span>
                    <div className="hc-thumb">
                      {item && item.image ? <img src={item.image} alt="" /> : <span>{t("No photo", "គ្មានរូប")}</span>}
                    </div>
                    <div className="hc-info">
                      <b>{item ? item.name : t("Item removed", "មុខម្ហូបត្រូវបានលុប")}</b>
                      <span>
                        {item ? `${money(item.price)} · ${item.category}` : ""}
                        {item && !item.available && ` · ${t("Hidden in Food, will not show", "លាក់ក្នុងអាហារ នឹងមិនបង្ហាញ")}`}
                      </span>
                    </div>
                    <div className="hc-ctl">
                      <button disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp size={14} /></button>
                      <button disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown size={14} /></button>
                      <button className="hc-x" onClick={() => removeAt(i)} aria-label="Remove"><X size={14} /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button className="hc-addbtn" onClick={() => setPicker(true)} disabled={itemIds.length >= MAX_CARDS}>
              <Plus size={16} />
              {itemIds.length >= MAX_CARDS
                ? t(`Maximum ${MAX_CARDS} cards`, `អតិបរមា ${MAX_CARDS} កាត`)
                : t("Add a Food item", "បន្ថែមមុខម្ហូប")}
            </button>
            <p className="hc-hint">
              {t(
                "Name, photo and price come from the Food tab. To change them, edit the item there.",
                "ឈ្មោះ រូប និងតម្លៃមកពីផ្ទាំងអាហារ។ ដើម្បីកែ សូមកែនៅទីនោះ។"
              )}
            </p>
          </div>

          <div className="hc-box">
            <div className="hc-box-h"><b>{t("Text", "អត្ថបទ")}</b></div>
            <p className="hc-hint hc-first">
              {t("Leave a box empty to keep the original wording (shown greyed inside the box).", "ទុកប្រអប់ទទេដើម្បីរក្សាអត្ថបទដើម។")}
            </p>

            {FIELDS.map((f) => (
              <div key={f.base} className="hc-fgroup">
                <p className="hc-lbl">{t(f.label[0], f.label[1])}</p>
                <div className="hc-two">
                  {["En", "Km"].map((Lg) => {
                    const k = f.base + Lg;
                    return (
                      <label key={k} className="hc-fld">
                        <span>{Lg === "En" ? "English" : "ខ្មែរ"}</span>
                        {f.textarea ? (
                          <textarea className="hc-input hc-ta" rows={3} maxLength={LIMIT[f.base]} value={settings[k]} onChange={setField(k)} placeholder={DEFAULTS[k]} />
                        ) : (
                          <input className="hc-input" maxLength={LIMIT[f.base]} value={settings[k]} onChange={setField(k)} placeholder={DEFAULTS[k]} />
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="hc-fgroup">
              <p className="hc-lbl">{t("Button goes to", "ប៊ូតុងទៅកាន់")}</p>
              <input className="hc-input" maxLength={300} value={settings.buttonLink} onChange={setField("buttonLink")} placeholder={DEFAULTS.buttonLink} />
              <p className="hc-hint">
                {t("A page on your site, starting with /, for example /products", "ទំព័រលើគេហទំព័រ ចាប់ផ្តើមដោយ / ឧទាហរណ៍ /products")}
              </p>
            </div>
          </div>
        </div>

        {/* ===== right: preview ===== */}
        <div className="hc-right">
          <div className="hc-box">
            <div className="hc-box-h">
              <b>{t("Preview", "មើលជាមុន")}</b>
              <div className="hc-seg">
                <button className={lang === "en" ? "hc-seg-on" : ""} onClick={() => setLang("en")}>EN</button>
                <button className={lang === "km" ? "hc-seg-on" : ""} onClick={() => setLang("km")}>KM</button>
              </div>
            </div>

            <div className="hc-pv">
              <p className="hc-pv-tag">{"// "}{t("SNACKS & COMBOS", "អាហារសម្រន់ និងកុំបូ")}</p>
              <h3>
                {shown("title")} <span>{shown("highlight")}</span>
              </h3>
              <p className="hc-pv-text">{shown("text")}</p>
              <span className="hc-pv-btn">{shown("button")} //</span>

              {previewCards.length === 0 ? (
                <p className="hc-pv-note">
                  {t("No cards chosen: the homepage shows its 3 built-in combos.", "មិនទាន់ជ្រើសកាត៖ ទំព័រដើមបង្ហាញកុំបូទាំង 3 ដើម។")}
                </p>
              ) : (
                <div className="hc-pcards">
                  {previewCards.map((it) => (
                    <div key={it.id} className="hc-pcard">
                      <div className="hc-pimg">
                        {it.image ? <img src={it.image} alt="" /> : <span>{it.name}</span>}
                        <b className="hc-pbadge">{t("COMBO", "កុំបូ")}</b>
                        <b className="hc-pchip">{money(it.price)}</b>
                      </div>
                      <div className="hc-pbody">
                        <b>{lang === "km" && it.nameKm ? it.nameKm : it.name}</b>
                        {it.description && <p>{it.description}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {picker && (
        <FoodPicker t={t} food={food} taken={itemIds} onPick={add} onClose={() => setPicker(false)} />
      )}

      {toast && (
        <div className={`hc-toast ${toast.bad ? "hc-toast-bad" : ""}`}>
          <span>{toast.msg}</span>
          <button className="hc-toast-x" onClick={() => setToast(null)} aria-label="Close"><X size={14} /></button>
        </div>
      )}
    </div>
  );
}

/* ============================================================
   Food picker
   ============================================================ */
function FoodPicker({ t, food, taken, onPick, onClose }) {
  const [q, setQ] = useState("");

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    const rank = (i) => (i.category === "COMBO" ? 0 : 1);
    return food
      .filter(
        (i) =>
          !taken.includes(i.id) &&
          (!n || (i.name || "").toLowerCase().includes(n) || (i.nameKm || "").toLowerCase().includes(n))
      )
      .sort(
        (a, b) =>
          rank(a) - rank(b) ||
          (a.category || "").localeCompare(b.category || "") ||
          (a.name || "").localeCompare(b.name || "")
      );
  }, [q, food, taken]);

  return (
    <div className="hc-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="hc-modal" role="dialog" aria-modal="true">
        <div className="hc-modal-h">
          <b>{t("Choose a Food item", "ជ្រើសរើសមុខម្ហូប")}</b>
          <button className="hc-xbtn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <label className="hc-search">
          <Search size={16} />
          <input autoFocus className="hc-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search food and drinks…", "ស្វែងរកអាហារ និងភេសជ្ជៈ…")} />
        </label>
        <div className="hc-picklist">
          {list.map((i) => (
            <button key={i.id} className="hc-pick" disabled={!i.available} onClick={() => onPick(i.id)}>
              <div className="hc-pick-img">
                {i.image ? <img src={i.image} alt="" loading="lazy" /> : <span>{t("No photo", "គ្មានរូប")}</span>}
              </div>
              <div className="hc-pick-info">
                <b>{i.name}</b>
                <span>
                  {i.category} · {money(i.price)}
                  {!i.available && ` · ${t("Hidden in Food", "លាក់ក្នុងអាហារ")}`}
                </span>
              </div>
            </button>
          ))}
          {list.length === 0 && <p className="hc-hint">{t("No items match.", "រកមិនឃើញ។")}</p>}
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   Styles
   ============================================================ */
const css = `
.hc { --cyan:#00f0ff; --red:#ff003c; --yellow:#fde047; --purple:#a21cf5; --line:#2a1f4d; --muted:#a7a3c9; color:#fff; font-family:inherit; }
.hc *, .hc *::before, .hc *::after { box-sizing:border-box; }
.hc button { font-family:inherit; cursor:pointer; }
.hc h2, .hc h3, .hc p { margin:0; }
.hc-spin { display:flex; justify-content:center; padding:48px 0; }
.hc-spinner { animation:hc-spin 1s linear infinite; }
@keyframes hc-spin { to { transform:rotate(360deg); } }
.hc-error { color:#ff6b81; font-size:.86rem; margin:8px 0 12px; }
.hc-hint { color:var(--muted); font-size:.78rem; line-height:1.5; margin-top:8px; }
.hc-first { margin:0 0 12px; }

.hc-top { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-end; gap:14px; margin-bottom:12px; }
.hc-eyebrow { display:flex; align-items:center; gap:8px; font-family:ui-monospace,Menlo,monospace; font-size:11px; letter-spacing:.25em; color:#67e8f9; margin-bottom:6px; }
.hc-eyebrow i, .hc-state i { width:8px; height:8px; background:var(--red); display:inline-block; }
.hc-eyebrow i { animation:hc-blink 1.2s steps(2) infinite; }
@keyframes hc-blink { 50% { opacity:.25; } }
.hc-top h2 { font-size:1.5rem; font-weight:800; }
.hc-sub { color:var(--muted); font-size:.84rem; max-width:560px; margin-top:6px; line-height:1.5; }
.hc-actions { display:flex; flex-wrap:wrap; align-items:center; gap:8px; }
.hc-ask { font-size:.84rem; color:#ffd4dc; }

.hc-ghost, .hc-danger, .hc-save { display:inline-flex; align-items:center; gap:6px; font-size:.8rem; font-weight:700; padding:9px 14px; text-decoration:none; transition:all .15s; }
.hc-ghost { background:rgba(255,255,255,.05); color:#e6e3ff; border:1px solid var(--line); }
.hc-ghost:hover { border-color:var(--cyan); color:#fff; background:rgba(0,240,255,.08); }
.hc-danger { background:var(--red); color:#fff; border:1px solid var(--red); }
.hc-save { background:var(--red); color:#fff; border:0; padding:11px 24px; font-size:.9rem; font-weight:800; clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,10px 100%,0 calc(100% - 10px)); }
.hc-save:hover:not(:disabled) { background:var(--cyan); color:#06040c; }
.hc-save:disabled { opacity:.4; cursor:default; }

.hc-state { display:flex; align-items:center; gap:10px; padding:10px 14px; margin-bottom:16px; font-size:.82rem; border:1px solid var(--line); background:rgba(255,255,255,.03); }
.hc-state-dirty { border-color:rgba(253,224,71,.5); color:#fff3b0; }
.hc-state-dirty i { background:var(--yellow); }
.hc-state-ok i { background:#34d399; }

.hc-grid { display:grid; grid-template-columns:minmax(320px,1fr) minmax(320px,1fr); gap:20px; align-items:start; }
.hc-left, .hc-right { min-width:0; display:flex; flex-direction:column; gap:16px; }
.hc-box { border:1px solid var(--line); background:linear-gradient(160deg,rgba(10,7,18,.92),rgba(18,9,31,.92)); padding:16px; }
.hc-box-h { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px; margin-bottom:14px; }
.hc-box-h b { font-size:.92rem; }
.hc-box-h b span { color:var(--muted); font-weight:600; }

.hc-list { display:flex; flex-direction:column; gap:8px; }
.hc-row { display:flex; align-items:center; gap:10px; padding:8px 10px 8px 8px; background:rgba(255,255,255,.03); border:1px solid var(--line); }
.hc-row-bad { border-color:rgba(255,107,129,.5); }
.hc-num { font-family:ui-monospace,Menlo,monospace; color:var(--red); font-weight:700; font-size:.85rem; width:14px; text-align:center; }
.hc-thumb { flex:none; width:54px; height:54px; background:linear-gradient(120deg,#1d1040,#0b3a4a); overflow:hidden; display:grid; place-items:center; color:#8f8ab8; font-size:.6rem; text-align:center; }
.hc-thumb img { width:100%; height:100%; object-fit:cover; display:block; }
.hc-info { flex:1; min-width:0; display:flex; flex-direction:column; gap:3px; }
.hc-info b { font-size:.88rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.hc-info span { font-size:.72rem; color:var(--muted); }
.hc-ctl { display:flex; gap:3px; flex:none; }
.hc-ctl button { width:28px; height:28px; display:grid; place-items:center; background:rgba(255,255,255,.05); border:1px solid var(--line); color:#cfcbea; transition:all .15s; }
.hc-ctl button:hover:not(:disabled) { border-color:var(--cyan); color:#fff; }
.hc-ctl button:disabled { opacity:.3; cursor:default; }
.hc-ctl .hc-x:hover { background:var(--red); border-color:var(--red); }
.hc-addbtn { width:100%; margin-top:10px; display:flex; align-items:center; justify-content:center; gap:8px; padding:13px; background:none; border:1px dashed #4b3d85; color:#67e8f9; font-weight:700; font-size:.86rem; transition:all .15s; }
.hc-addbtn:hover:not(:disabled) { border-color:var(--cyan); background:rgba(0,240,255,.06); }
.hc-addbtn:disabled { opacity:.5; cursor:default; }

.hc-fgroup { margin-bottom:14px; }
.hc-lbl { font-size:.74rem; letter-spacing:.06em; color:#67e8f9; font-weight:700; text-transform:uppercase; margin-bottom:8px; }
.hc-two { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
.hc-fld { display:flex; flex-direction:column; gap:5px; min-width:0; }
.hc-fld > span { font-size:.72rem; color:var(--muted); font-weight:600; }
.hc-input { width:100%; background:rgba(8,6,16,.85); color:#fff; font:inherit; font-size:.86rem; border:1px solid var(--line); padding:9px 11px; outline:none; transition:border-color .15s; }
.hc-input:focus { border-color:var(--cyan); box-shadow:0 0 0 1px rgba(0,240,255,.3); }
.hc-input::placeholder { color:#5f5a85; }
.hc-ta { resize:vertical; line-height:1.5; }

.hc-seg { display:flex; border:1px solid var(--line); }
.hc-seg button { background:rgba(255,255,255,.04); color:#cfcbea; border:0; padding:6px 14px; font-size:.78rem; font-weight:700; }
.hc-seg-on { background:rgba(0,240,255,.14) !important; color:#fff !important; box-shadow:inset 0 -2px 0 var(--cyan); }

.hc-pv { padding:18px; border:1px solid var(--red); background:linear-gradient(135deg,rgba(255,0,60,.16),rgba(0,240,255,.07) 55%,transparent),#0a0712; box-shadow:0 0 22px rgba(255,0,60,.2); }
.hc-pv-tag { font-family:ui-monospace,Menlo,monospace; font-size:.6rem; letter-spacing:.22em; color:#67e8f9; margin-bottom:8px; }
.hc-pv h3 { font-size:1.5rem; font-weight:800; line-height:1.2; margin-bottom:8px; }
.hc-pv h3 span { background:linear-gradient(90deg,var(--cyan),var(--red)); -webkit-background-clip:text; background-clip:text; color:transparent; -webkit-text-fill-color:transparent; }
.hc-pv-text { color:var(--muted); font-size:.78rem; line-height:1.6; margin-bottom:12px; }
.hc-pv-btn { display:inline-block; background:var(--red); color:#fff; font-weight:800; font-size:.74rem; padding:8px 16px; margin-bottom:16px; }
.hc-pv-note { color:var(--yellow); font-size:.78rem; }
.hc-pcards { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; }
.hc-pcard { border:1px solid var(--line); background:#08060f; overflow:hidden; min-width:0; }
.hc-pimg { position:relative; aspect-ratio:16/11; background:linear-gradient(120deg,#1d1040,#0b3a4a); display:grid; place-items:center; color:#67e8f9; font-size:.62rem; font-weight:700; text-align:center; overflow:hidden; }
.hc-pimg img { width:100%; height:100%; object-fit:cover; }
.hc-pbadge { position:absolute; left:5px; top:5px; background:var(--purple); font-family:ui-monospace,Menlo,monospace; font-size:.5rem; letter-spacing:.1em; padding:2px 5px; }
.hc-pchip { position:absolute; right:5px; top:5px; background:rgba(0,0,0,.78); color:var(--yellow); font-size:.62rem; padding:2px 6px; border:1px solid rgba(253,224,71,.35); }
.hc-pbody { padding:7px 8px 9px; }
.hc-pbody b { font-size:.72rem; display:block; line-height:1.25; }
.hc-pbody p { color:var(--muted); font-size:.62rem; line-height:1.35; margin-top:3px; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }

.hc-overlay { position:fixed; inset:0; z-index:90; background:rgba(3,2,8,.76); backdrop-filter:blur(3px); display:grid; place-items:center; padding:16px; }
.hc-modal { width:min(560px,100%); max-height:86vh; display:flex; flex-direction:column; gap:12px; padding:18px; background:linear-gradient(160deg,#0a0712,#130a22); border:1px solid var(--cyan); box-shadow:0 20px 60px rgba(0,0,0,.6); }
.hc-modal-h { display:flex; justify-content:space-between; align-items:center; }
.hc-modal-h b { font-size:1.05rem; }
.hc-xbtn { width:36px; height:36px; display:grid; place-items:center; background:rgba(255,255,255,.05); border:1px solid var(--line); color:#fff; }
.hc-xbtn:hover { background:var(--red); border-color:var(--red); }
.hc-search { position:relative; display:block; }
.hc-search svg { position:absolute; left:11px; top:50%; transform:translateY(-50%); color:#67e8f9; pointer-events:none; }
.hc-search .hc-input { padding-left:34px; }
.hc-picklist { overflow-y:auto; display:flex; flex-direction:column; gap:8px; padding:2px; }
.hc-pick { display:flex; align-items:center; gap:12px; text-align:left; color:#fff; background:none; border:1px solid var(--line); padding:8px; transition:all .15s; }
.hc-pick:hover:not(:disabled) { border-color:var(--cyan); background:rgba(0,240,255,.06); }
.hc-pick:disabled { opacity:.4; cursor:default; }
.hc-pick-img { flex:none; width:52px; height:52px; background:linear-gradient(120deg,#1d1040,#0b3a4a); overflow:hidden; display:grid; place-items:center; color:#8f8ab8; font-size:.6rem; }
.hc-pick-img img { width:100%; height:100%; object-fit:cover; }
.hc-pick-info { display:flex; flex-direction:column; gap:3px; min-width:0; }
.hc-pick-info b { font-size:.88rem; }
.hc-pick-info span { font-size:.72rem; color:var(--muted); }

.hc-toast { position:fixed; left:50%; bottom:28px; transform:translateX(-50%); z-index:95; display:flex; align-items:center; gap:14px; background:#0f0a1d; border:1px solid var(--cyan); padding:11px 14px 11px 18px; font-size:.86rem; max-width:calc(100vw - 32px); box-shadow:0 10px 40px rgba(0,0,0,.6), 0 0 18px rgba(0,240,255,.25); animation:hc-up .25s ease; }
.hc-toast-bad { border-color:var(--red); }
.hc-toast button { background:none; border:0; color:var(--muted); padding:2px; display:grid; place-items:center; }
@keyframes hc-up { from { opacity:0; transform:translate(-50%,14px); } }

@media (max-width:1100px) { .hc-grid { grid-template-columns:1fr; } }
@media (max-width:520px) { .hc-two { grid-template-columns:1fr; } .hc-pcards { grid-template-columns:1fr; } }
@media (prefers-reduced-motion: reduce) { .hc-eyebrow i, .hc-toast, .hc-spinner { animation:none !important; } .hc * { transition:none !important; } }
`;
