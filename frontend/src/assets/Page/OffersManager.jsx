import React, { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Plus, Copy, Pencil, Trash2, Eye, EyeOff, Search, X, ImagePlus } from "lucide-react";
import { OffersAPI, MoviesAPI } from "../../api/client";
import { THEMES } from "./offerThemes";

const STATUS = ["ALL", "LIVE", "SCHEDULED", "EXPIRED", "HIDDEN"];
const KINDS = ["TICKETS", "FOOD", "MEMBER"];

const blank = () => ({
  kind: "TICKETS", tagEn: "", tagKm: "", titleEn: "", titleKm: "",
  textEn: "", textKm: "", bigText: "", code: "", discountPct: "",
  codeActive: true, startsOn: "", endsOn: "", link: "/", theme: "cyan-red",
  termsEn: "", termsKm: "", imageUrl: "", featured: false, enabled: true, sortOrder: 0,
});

function fromOffer(o) {
  return {
    kind: o.kind || "TICKETS",
    tagEn: o.tag?.[0] || "", tagKm: o.tag?.[1] || "",
    titleEn: o.title?.[0] || "", titleKm: o.title?.[1] || "",
    textEn: o.text?.[0] || "", textKm: o.text?.[1] || "",
    bigText: o.big || "", code: o.code || "",
    discountPct: o.discountPct ?? o.couponPct ?? "",
    codeActive: o.couponActive !== false,
    startsOn: o.startsOn || "", endsOn: o.endsOn || "",
    link: o.link || "/", theme: o.theme || "cyan-red",
    termsEn: o.termsEn || "", termsKm: o.termsKm || "",
    imageUrl: o.imageUrl || o.image || "", featured: !!o.featured,
    enabled: o.enabled !== false, sortOrder: o.sortOrder ?? 0,
  };
}

export default function OffersManager({ t }) {
  const [offers, setOffers] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const load = () => {
    setError("");
    OffersAPI.adminList().then(setOffers).catch((e) => setError(e.message));
  };
  useEffect(load, []);

  const rows = useMemo(() => {
    if (!offers) return [];
    const needle = query.trim().toLowerCase();
    return offers.filter((o) => {
      if (filter !== "ALL" && o.status !== filter) return false;
      if (!needle) return true;
      return [o.title?.[0], o.title?.[1], o.code, o.tag?.[0], o.tag?.[1]]
        .some((v) => (v || "").toLowerCase().includes(needle));
    });
  }, [offers, filter, query]);

  const toggle = async (o) => {
    try {
      await OffersAPI.update(o.id, { ...fromOffer(o), enabled: !o.enabled });
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const remove = async (o) => {
    try {
      await OffersAPI.remove(o.id);
      setConfirmDelete(null);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  if (!offers) {
    return (
      <div className="flex justify-center py-16">
        {error ? <p className="text-sm text-red-400">{error}</p> : <Loader2 className="animate-spin text-cyan-300" />}
      </div>
    );
  }

  return (
    <div className="om">
      <style>{css}</style>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap gap-2">
          {STATUS.map((s) => (
            <button key={s} type="button" onClick={() => setFilter(s)}
              className={`cp-clip-xs border px-3 py-2 text-xs font-bold ${filter === s ? "border-cyan-300 bg-cyan-400/15 text-white" : "border-gray-700 bg-white/5 text-gray-400"}`}>
              {s === "ALL" ? t("All", "ទាំងអស់") : s}
            </button>
          ))}
        </div>
        <label className="relative block w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-cyan-300" size={15} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} className="om-input pl-9" placeholder={t("Search offers…", "ស្វែងរកការផ្តល់ជូន…")} />
        </label>
      </div>

      {error && <p className="mb-3 text-sm text-red-400">{error}</p>}

      <div className="om-list">
        {rows.map((o) => (
          <article key={o.id} className="om-row cp-card-frame">
            <div className="om-swatch" style={{ backgroundImage: `linear-gradient(135deg, var(--tw-gradient-from), var(--tw-gradient-to))` }}>
              <span className={`bg-gradient-to-br ${THEMES[o.theme] || THEMES["cyan-red"]}`} />
              <b>{o.big}</b>
            </div>
            <div className="om-row-main">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`om-status om-${o.status.toLowerCase()}`}>{o.status}</span>
                {o.code && <span className="om-code">{o.code}{o.discountPct != null ? ` · ${o.discountPct}%` : ""}</span>}
              </div>
              <b className="mt-2 block text-sm">{o.title?.[0] || t("Untitled offer", "ការផ្តល់ជូនគ្មានចំណងជើង")}</b>
              <p className="mt-1 text-xs text-gray-500">
                {o.startsOn || t("Ongoing", "កំពុងដំណើរការ")} — {o.endsOn || t("No end", "គ្មានថ្ងៃបញ្ចប់")} · {o.kind}
              </p>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => setEditing({ id: o.id, initial: fromOffer(o) })} className="om-icon" title={t("Edit", "កែ")}><Pencil size={14} /></button>
              <button type="button" onClick={() => setEditing({ id: undefined, initial: { ...fromOffer(o), titleEn: `${o.title?.[0] || ""} (copy)`, titleKm: o.title?.[1] ? `${o.title[1]} (ចម្លង)` : "" } })} className="om-icon" title={t("Duplicate", "ចម្លង")}><Copy size={14} /></button>
              <button type="button" onClick={() => toggle(o)} className="om-icon" title={o.enabled ? t("Hide", "លាក់") : t("Show", "បង្ហាញ")}>
                {o.enabled ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
              <button type="button" onClick={() => setConfirmDelete(o)} className="om-icon om-delete" title={t("Delete", "លុប")}><Trash2 size={14} /></button>
            </div>
          </article>
        ))}
        {rows.length === 0 && <p className="py-12 text-center text-sm text-gray-500">{t("No offers match.", "រកមិនឃើញការផ្តល់ជូនទេ។")}</p>}
      </div>

      <button type="button" className="cp-btn cp-btn-red mt-5" onClick={() => setEditing({ id: null, initial: blank() })}>
        <span className="cp-btn-face bg-red-600 px-4 py-2 text-sm font-bold text-white"><Plus size={15} className="mr-1 inline" />{t("Add offer", "បន្ថែមការផ្តល់ជូន")}</span>
      </button>

      {editing && (
        <OfferForm t={t} editing={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
      )}
      {confirmDelete && (
        <div className="om-overlay" onMouseDown={(e) => e.target === e.currentTarget && setConfirmDelete(null)}>
          <div className="om-modal">
            <b>{t("Delete this offer?", "លុបការផ្តល់ជូននេះ?")}</b>
            <p>{t("The coupon code will not be deleted.", "កូដបញ្ចុះតម្លៃនឹងមិនត្រូវបានលុបទេ។")}</p>
            <div className="mt-4 flex justify-end gap-2">
              <button className="om-ghost" onClick={() => setConfirmDelete(null)}>{t("Cancel", "បោះបង់")}</button>
              <button className="om-danger" onClick={() => remove(confirmDelete)}>{t("Delete", "លុប")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function OfferForm({ t, editing, onClose, onSaved }) {
  const [form, setForm] = useState(editing.initial);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const inputRef = useRef(null);
  const set = (key) => (e) => setForm((cur) => ({ ...cur, [key]: e.target.value }));
  const put = (key, value) => setForm((cur) => ({ ...cur, [key]: value }));

  useEffect(() => {
    const key = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  const upload = async (file) => {
    if (!file) return;
    setUploadError("");
    setBusy(true);
    try {
      const r = await MoviesAPI.upload(file);
      put("imageUrl", r.url);
    } catch (e) {
      setUploadError(e.message);
    }
    setBusy(false);
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const body = {
        ...form,
        discountPct: form.code ? Number(form.discountPct) : null,
        sortOrder: Number(form.sortOrder) || 0,
      };
      if (editing.id) await OffersAPI.update(editing.id, body);
      else await OffersAPI.create(body);
      onSaved();
    } catch (e) {
      setError(e.message);
      setSaving(false);
    }
  };

  const grad = THEMES[form.theme] || THEMES["cyan-red"];
  return (
    <div className="om-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="om-panel" role="dialog" aria-modal="true">
        <header className="om-panel-h">
          <p className="font-mono text-[10px] tracking-[0.25em] text-cyan-300">{editing.id ? "// EDIT OFFER" : "// NEW OFFER"}</p>
          <h2>{editing.id ? t("Edit offer", "កែការផ្តល់ជូន") : t("Add offer", "បន្ថែមការផ្តល់ជូន")}</h2>
          <button className="om-close" onClick={onClose} aria-label={t("Close", "បិទ")}><X size={18} /></button>
        </header>
        <div className="om-panel-body">
          {error && <p className="om-error">{error}</p>}
          <div className="om-form-grid">
            <div className="om-fields">
              <label className="om-field"><span>{t("Kind", "ប្រភេទ")}</span>
                <select className="om-input" value={form.kind} onChange={set("kind")}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select>
              </label>
              <div className="om-two">
                <label className="om-field"><span>{t("English tag", "ស្លាកអង់គ្លេស")}</span><input className="om-input" value={form.tagEn} onChange={set("tagEn")} /></label>
                <label className="om-field"><span>{t("Khmer tag", "ស្លាកខ្មែរ")}</span><input className="om-input" value={form.tagKm} onChange={set("tagKm")} /></label>
              </div>
              <div className="om-two">
                <label className="om-field"><span>{t("English title *", "ចំណងជើងអង់គ្លេស *")}</span><input className="om-input" value={form.titleEn} onChange={set("titleEn")} /></label>
                <label className="om-field"><span>{t("Khmer title", "ចំណងជើងខ្មែរ")}</span><input className="om-input" value={form.titleKm} onChange={set("titleKm")} /></label>
              </div>
              <div className="om-two">
                <label className="om-field"><span>{t("English text", "អត្ថបទអង់គ្លេស")}</span><textarea className="om-input" rows="3" value={form.textEn} onChange={set("textEn")} /></label>
                <label className="om-field"><span>{t("Khmer text", "អត្ថបទខ្មែរ")}</span><textarea className="om-input" rows="3" value={form.textKm} onChange={set("textKm")} /></label>
              </div>
              <label className="om-field"><span>{t("Big text *", "អត្ថបទធំ *")}</span><input className="om-input" maxLength="12" value={form.bigText} onChange={set("bigText")} /></label>

              <div className="om-two">
                <label className="om-field"><span>{t("Coupon code", "កូដបញ្ចុះតម្លៃ")}</span><input className="om-input" value={form.code} onChange={(e) => put("code", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} /></label>
                <label className="om-field"><span>{t("Discount %", "បញ្ចុះតម្លៃ %")}</span><input type="number" min="1" max="90" className="om-input" value={form.discountPct} disabled={!form.code} onChange={set("discountPct")} /></label>
              </div>
              {form.code && <p className="om-hint">{t("Changing this percentage affects everyone using this code.", "ការផ្លាស់ប្តូរភាគរយនេះប៉ះពាល់ដល់អ្នកទាំងអស់ដែលប្រើកូដនេះ។")}</p>}
              <button type="button" className={`om-switch ${form.codeActive ? "om-on" : ""}`} onClick={() => put("codeActive", !form.codeActive)}>
                <i /> {t("Code works at checkout", "កូដដំណើរការនៅពេលទូទាត់")}
              </button>

              <div className="om-two">
                <label className="om-field"><span>{t("Start date", "ថ្ងៃចាប់ផ្តើម")}</span><input type="date" className="om-input" value={form.startsOn} onChange={set("startsOn")} /></label>
                <label className="om-field"><span>{t("End date / Ongoing", "ថ្ងៃបញ្ចប់ / កំពុងដំណើរការ")}</span><input type="date" className="om-input" value={form.endsOn} onChange={set("endsOn")} /></label>
              </div>
              <label className="om-field"><span>{t("Link", "តំណ")}</span>
                <div className="flex gap-2 mb-2">
                  <button type="button" className="om-ghost" onClick={() => put("link", "/")}>{t("Home", "ទំព័រដើម")}</button>
                  <button type="button" className="om-ghost" onClick={() => put("link", "/products")}>{t("Products", "ផលិតផល")}</button>
                </div>
                <input className="om-input" value={form.link} onChange={set("link")} />
              </label>
              <label className="om-field"><span>{t("Theme", "ពណ៌")}</span>
                <div className="om-themes">
                  {Object.entries(THEMES).map(([key, grad]) => (
                    <button type="button" key={key} onClick={() => put("theme", key)} className={`om-theme ${form.theme === key ? "om-theme-on" : ""}`}>
                      <i className={`bg-gradient-to-br ${grad}`} />
                      <span>{key}</span>
                    </button>
                  ))}
                </div>
              </label>
              <div className="om-two">
                <label className="om-field"><span>{t("English terms (one per line)", "លក្ខខណ្ឌអង់គ្លេស (មួយជួរម្តង)")}</span><textarea className="om-input" rows="4" value={form.termsEn} onChange={set("termsEn")} /></label>
                <label className="om-field"><span>{t("Khmer terms (one per line)", "លក្ខខណ្ឌខ្មែរ (មួយជួរម្តង)")}</span><textarea className="om-input" rows="4" value={form.termsKm} onChange={set("termsKm")} /></label>
              </div>
              <label className="om-field"><span>{t("Sort order", "លំដាប់")}</span><input type="number" className="om-input" value={form.sortOrder} onChange={set("sortOrder")} /></label>
              <div className="flex flex-wrap gap-5">
                <button type="button" className={`om-switch ${form.featured ? "om-on" : ""}`} onClick={() => put("featured", !form.featured)}><i /> {t("Featured", "ពិសេស")}</button>
                <button type="button" className={`om-switch ${form.enabled ? "om-on" : ""}`} onClick={() => put("enabled", !form.enabled)}><i /> {t("Enabled", "ដំណើរការ")}</button>
              </div>
              <div className="om-field">
                <span>{t("Image", "រូបភាព")}</span>
                <div className="om-upload">
                  <button type="button" onClick={() => inputRef.current?.click()}>{busy ? <Loader2 className="animate-spin" /> : <ImagePlus size={18} />}{t("Upload image", "ផ្ទុករូបឡើង")}</button>
                  {form.imageUrl && <img src={form.imageUrl} alt="" />}
                </div>
                {uploadError && <p className="om-error">{uploadError}</p>}
                <input ref={inputRef} type="file" accept="image/*" hidden onChange={(e) => upload(e.target.files?.[0])} />
              </div>
            </div>

            <div className="om-preview">
              <p className="om-label">// {t("LIVE PREVIEW", "មើលជាមុន")}</p>
              <div className={`om-card bg-gradient-to-br ${grad}`}>
                {form.imageUrl && <img className="om-card-image" src={form.imageUrl} alt="" />}
                <div className="om-overlay-dark" />
                <span className="om-preview-tag">{form.tagEn || t("TAG", "ស្លាក")}</span>
                <b className="om-preview-big">{form.bigText || "BIG"}</b>
                <h3>{form.titleEn || t("Offer title", "ចំណងជើង")}</h3>
                <p>{form.textEn || t("Offer description", "ការពិពណ៌នា")}</p>
                {form.code && <span className="om-code">{form.code}{form.discountPct ? ` · ${form.discountPct}%` : ""}</span>}
              </div>
            </div>
          </div>
        </div>
        <footer className="om-footer">
          <button className="om-ghost" onClick={onClose}>{t("Cancel", "បោះបង់")}</button>
          <button className="om-save" onClick={save} disabled={saving}>{saving && <Loader2 size={15} className="animate-spin" />}{t("Save", "រក្សាទុក")}</button>
        </footer>
      </aside>
      <style>{css}</style>
    </div>
  );
}

const css = `
.om { font-family:inherit; }
.om-list { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; }
.om-row { display:flex; align-items:center; gap:12px; min-width:0; border:1px solid rgba(0,240,255,.18); background:linear-gradient(160deg,#0a0712,#12091f); padding:10px; }
.om-swatch { position:relative; flex:none; width:72px; height:72px; overflow:hidden; display:grid; place-items:center; }
.om-swatch > span { position:absolute; inset:0; }
.om-swatch b { position:relative; z-index:1; font-size:1.15rem; }
.om-row-main { flex:1; min-width:0; }
.om-status,.om-code { display:inline-block; border:1px solid rgba(255,255,255,.16); padding:3px 7px; font:700 10px ui-monospace,monospace; letter-spacing:.08em; }
.om-live { color:#34d399; border-color:rgba(52,211,153,.4); }
.om-scheduled { color:#fde047; border-color:rgba(253,224,71,.4); }
.om-expired { color:#ff6b81; border-color:rgba(255,107,129,.4); }
.om-hidden { color:#a7a3c9; }
.om-code { color:#fde047; }
.om-icon { width:32px; height:32px; display:grid; place-items:center; border:1px solid rgba(255,255,255,.12); background:rgba(255,255,255,.05); color:#ddd; }
.om-icon:hover { border-color:#00f0ff; color:#fff; }
.om-delete:hover { background:#ff003c; border-color:#ff003c; }
.om-input { width:100%; background:#07050d; color:#fff; border:1px solid rgba(0,240,255,.25); padding:9px 10px; outline:none; }
.om-input:focus { border-color:#00f0ff; box-shadow:0 0 0 1px #00f0ff; }
.om-overlay { position:fixed; inset:0; z-index:80; display:flex; justify-content:flex-end; background:rgba(3,2,8,.78); backdrop-filter:blur(3px); }
.om-panel { width:min(920px,100vw); height:100%; display:flex; flex-direction:column; background:linear-gradient(160deg,#0a0712,#130a22); border-left:1px solid #00f0ff; box-shadow:-20px 0 60px rgba(0,0,0,.6); }
.om-panel-h { position:relative; padding:18px 24px 14px; border-bottom:1px solid rgba(0,240,255,.16); }
.om-panel-h h2 { margin:4px 0 0; font-size:1.35rem; }
.om-close { position:absolute; right:18px; top:18px; width:36px; height:36px; display:grid; place-items:center; border:1px solid rgba(255,255,255,.12); background:rgba(255,255,255,.05); }
.om-panel-body { flex:1; overflow-y:auto; padding:18px 24px; }
.om-form-grid { display:grid; grid-template-columns:minmax(0,1fr) 280px; gap:18px; }
.om-fields { display:flex; flex-direction:column; gap:12px; }
.om-field { display:flex; flex-direction:column; gap:5px; min-width:0; color:#a7a3c9; font-size:.76rem; }
.om-two { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
.om-error { color:#ff6b81; border:1px solid rgba(255,0,60,.45); background:rgba(255,0,60,.08); padding:8px 10px; font-size:.8rem; }
.om-hint { color:#a7a3c9; font-size:.72rem; }
.om-switch { display:inline-flex; align-items:center; gap:8px; width:max-content; border:0; background:none; color:#a7a3c9; }
.om-switch i { width:34px; height:18px; border:1px solid #2a1f4d; background:#2a2547; position:relative; }
.om-switch i:after { content:""; position:absolute; width:12px; height:12px; left:2px; top:2px; background:#8f8ab8; transition:.15s; }
.om-switch.om-on { color:#34d399; }
.om-switch.om-on i { border-color:#34d399; background:rgba(52,211,153,.15); }
.om-switch.om-on i:after { left:18px; background:#34d399; }
.om-themes { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:6px; }
.om-theme { border:1px solid rgba(255,255,255,.12); background:none; color:#a7a3c9; padding:5px; font-size:.62rem; }
.om-theme i { display:block; height:28px; margin-bottom:4px; }
.om-theme-on { border-color:#00f0ff; color:#fff; }
.om-upload { display:flex; gap:8px; align-items:center; }
.om-upload button { display:flex; align-items:center; gap:6px; border:1px dashed #4b3d85; background:rgba(255,255,255,.03); color:#67e8f9; padding:8px 10px; }
.om-upload img { width:68px; height:68px; object-fit:cover; }
.om-preview { position:sticky; top:0; align-self:start; }
.om-label { font:700 10px ui-monospace,monospace; color:#67e8f9; letter-spacing:.2em; margin-bottom:8px; }
.om-card { position:relative; min-height:300px; overflow:hidden; border:1px solid rgba(255,0,60,.5); padding:18px; display:flex; flex-direction:column; justify-content:flex-end; }
.om-card-image { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
.om-overlay-dark { position:absolute; inset:0; background:linear-gradient(to top,rgba(0,0,0,.9),transparent 70%); }
.om-preview-tag,.om-preview-big,.om-card h3,.om-card p,.om-card .om-code { position:relative; z-index:1; }
.om-preview-tag { align-self:flex-start; border:1px solid rgba(0,240,255,.4); color:#67e8f9; padding:3px 7px; font:700 9px ui-monospace,monospace; }
.om-preview-big { margin:10px 0 4px; font-size:2.6rem; color:#fde047; }
.om-card h3 { font-size:1.1rem; }
.om-card p { color:#d1d5db; font-size:.76rem; line-height:1.4; }
.om-card .om-code { align-self:flex-start; margin-top:8px; }
.om-footer { display:flex; justify-content:flex-end; gap:8px; padding:12px 24px; border-top:1px solid rgba(0,240,255,.16); }
.om-ghost,.om-save,.om-danger,.om-modal button { border:1px solid rgba(255,255,255,.12); background:rgba(255,255,255,.05); color:#fff; padding:8px 14px; }
.om-save { display:inline-flex; align-items:center; gap:6px; border:0; background:#ff003c; font-weight:800; }
.om-danger { background:#ff003c; border-color:#ff003c; }
.om-modal { width:min(420px,calc(100vw - 32px)); border:1px solid #00f0ff; background:#0a0712; padding:18px; }
.om-modal p { color:#a7a3c9; margin-top:8px; font-size:.82rem; }
@media(max-width:900px){ .om-list{grid-template-columns:1fr}.om-form-grid{grid-template-columns:1fr}.om-preview{position:static}.om-themes{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:520px){ .om-two{grid-template-columns:1fr}.om-row{align-items:flex-start}.om-swatch{width:58px;height:58px}}
@media(prefers-reduced-motion:reduce){ .om *{transition:none!important}.om-switch i:after{transition:none!important}}
`;
