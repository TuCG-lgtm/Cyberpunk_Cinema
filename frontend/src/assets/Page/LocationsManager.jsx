import React, { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Plus, Copy, Pencil, Trash2, Eye, EyeOff, Search, X, ImagePlus, MapPin, ExternalLink } from "lucide-react";
import { LocationsAPI, MoviesAPI } from "../../api/client";
import { embedUrl, openUrl } from "./mapLinks";

const blank = () => ({
  nameEn: "", nameKm: "", city: "", addressEn: "", addressKm: "", phone: "", hours: "09:00 – 23:00",
  lat: "", lng: "", halls: 1, features: "", mapUrl: "", imageUrl: "", enabled: true, sortOrder: 0,
});

const fromLoc = (l) => ({
  nameEn: l.name?.[0] || "", nameKm: l.name?.[1] || "", city: l.city || "",
  addressEn: l.address?.[0] || "", addressKm: l.address?.[1] || "",
  phone: l.phone || "", hours: l.hours || "",
  lat: l.lat ?? "", lng: l.lng ?? "", halls: l.halls || 0,
  features: (l.features || []).join(", "), mapUrl: l.mapUrl || "", imageUrl: l.imageUrl || "",
  enabled: l.enabled !== false, sortOrder: l.sortOrder || 0,
});

// Accepts "11.5564, 104.9282" pasted straight from Google Maps (right-click > first line).
const parsePair = (v) => {
  const m = String(v).match(/^\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*$/);
  return m ? { lat: m[1], lng: m[2] } : null;
};

export default function LocationsManager({ t }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const load = () => {
    setError("");
    LocationsAPI.adminList().then(setItems).catch((e) => setError(e.message));
  };
  useEffect(load, []);

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (items || []).filter((l) => !needle || [...l.name, ...l.address, l.city].some((v) => (v || "").toLowerCase().includes(needle)));
  }, [items, query]);

  const toggle = async (l) => {
    try { await LocationsAPI.update(l.id, { ...fromLoc(l), enabled: !l.enabled }); load(); } catch (e) { setError(e.message); }
  };
  const remove = async (l) => {
    try { await LocationsAPI.remove(l.id); setConfirmDelete(null); load(); } catch (e) { setError(e.message); }
  };

  if (!items) {
    return (
      <div className="flex justify-center py-16">
        {error ? <p className="text-sm text-red-400">{error}</p> : <Loader2 className="animate-spin text-cyan-300" />}
      </div>
    );
  }

  return (
    <div className="lm">
      <style>{css}</style>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-[11px] tracking-[0.25em] text-cyan-300">
          // {items.length} {t("BRANCHES", "សាខា")} · {items.filter((l) => l.enabled).length} {t("VISIBLE", "បង្ហាញ")}
        </p>
        <label className="relative block w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-cyan-300" size={15} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} className="lm-input pl-9" placeholder={t("Search locations…", "ស្វែងរកទីតាំង…")} />
        </label>
      </div>

      {error && <p className="mb-3 text-sm text-red-400">{error}</p>}

      <div className="lm-list">
        {rows.map((l) => (
          <article key={l.id} className={`lm-row cp-card-frame ${l.enabled ? "" : "lm-off"}`}>
            <div className="lm-thumb">{l.imageUrl ? <img src={l.imageUrl} alt="" /> : <MapPin size={22} />}</div>
            <div className="lm-main">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`lm-badge ${l.enabled ? "lm-live" : "lm-hidden"}`}>{l.enabled ? t("VISIBLE", "បង្ហាញ") : t("HIDDEN", "លាក់")}</span>
                {l.city && <span className="lm-badge">{l.city}</span>}
                <span className="lm-badge">{l.halls} {t("halls", "ឡាល្ង")}</span>
              </div>
              <b className="mt-2 block text-sm">{l.name[0]}</b>
              <p className="mt-1 truncate text-xs text-gray-500">{l.address[0] || t("No address", "គ្មានអាសយដ្ឋាន")}</p>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <a href={openUrl(l)} target="_blank" rel="noreferrer" className="lm-icon" title={t("Open map", "បើកផែនទី")}><ExternalLink size={14} /></a>
              <button type="button" onClick={() => setEditing({ id: l.id, initial: fromLoc(l) })} className="lm-icon" title={t("Edit", "កែ")}><Pencil size={14} /></button>
              <button type="button" onClick={() => setEditing({ id: null, initial: { ...fromLoc(l), nameEn: `${l.name[0]} (copy)`, nameKm: l.name[1] ? `${l.name[1]} (ចម្លង)` : "" } })} className="lm-icon" title={t("Duplicate", "ចម្លង")}><Copy size={14} /></button>
              <button type="button" onClick={() => toggle(l)} className="lm-icon" title={l.enabled ? t("Hide", "លាក់") : t("Show", "បង្ហាញ")}>{l.enabled ? <EyeOff size={14} /> : <Eye size={14} />}</button>
              <button type="button" onClick={() => setConfirmDelete(l)} className="lm-icon lm-delete" title={t("Delete", "លុប")}><Trash2 size={14} /></button>
            </div>
          </article>
        ))}
        {rows.length === 0 && <p className="col-span-full py-12 text-center text-sm text-gray-500">{t("No locations yet.", "មិនទាន់មានទីតាំងទេ។")}</p>}
      </div>

      <button type="button" className="cp-btn cp-btn-red mt-5" onClick={() => setEditing({ id: null, initial: blank() })}>
        <span className="cp-btn-face bg-red-600 px-4 py-2 text-sm font-bold text-white"><Plus size={15} className="mr-1 inline" />{t("Add location", "បន្ថែមទីតាំង")}</span>
      </button>

      {editing && <LocationForm t={t} editing={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
      {confirmDelete && (
        <div className="lm-overlay" onMouseDown={(e) => e.target === e.currentTarget && setConfirmDelete(null)}>
          <div className="lm-modal">
            <b>{t("Delete this location?", "លុបទីតាំងនេះ?")}</b>
            <p>{confirmDelete.name[0]} — {t("Customers will no longer see it. To keep it, hide it instead.", "អតិថិជននឹងលែងឃើញវា។ ប្រសិនបើចង់រក្សា សូមលាក់វាជំនួស។")}</p>
            <div className="mt-4 flex justify-end gap-2">
              <button className="lm-ghost" onClick={() => setConfirmDelete(null)}>{t("Cancel", "បោះបង់")}</button>
              <button className="lm-danger" onClick={() => remove(confirmDelete)}>{t("Delete", "លុប")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function LocationForm({ t, editing, onClose, onSaved }) {
  const [form, setForm] = useState(editing.initial);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [pasteNote, setPasteNote] = useState("");
  const inputRef = useRef(null);
  const set = (k) => (e) => setForm((c) => ({ ...c, [k]: e.target.value }));
  const put = (k, v) => setForm((c) => ({ ...c, [k]: v }));

  useEffect(() => {
    const key = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  const upload = async (file) => {
    if (!file) return;
    setUploadError(""); setBusy(true);
    try { put("imageUrl", (await MoviesAPI.upload(file)).url); } catch (e) { setUploadError(e.message); }
    setBusy(false);
  };

  const onPasteCoords = (e) => {
    const p = parsePair(e.clipboardData.getData("text"));
    if (p) { e.preventDefault(); setForm((c) => ({ ...c, ...p })); setPasteNote(t("Latitude and longitude filled in.", "បានបំពេញរយៈទទឹង និងរយៈបណ្តោយ។")); }
  };

  const save = async () => {
    setSaving(true); setError("");
    try {
      const body = { ...form, halls: Number(form.halls) || 0, sortOrder: Number(form.sortOrder) || 0 };
      if (editing.id) await LocationsAPI.update(editing.id, body); else await LocationsAPI.create(body);
      onSaved();
    } catch (e) { setError(e.message); setSaving(false); }
  };

  const preview = {
    name: [form.nameEn], address: [form.addressEn], city: form.city, mapUrl: form.mapUrl,
    lat: form.lat === "" ? null : Number(form.lat), lng: form.lng === "" ? null : Number(form.lng),
  };
  const canPreview = (preview.lat != null && preview.lng != null && !Number.isNaN(preview.lat + preview.lng)) || form.addressEn.trim();

  return (
    <div className="lm-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="lm-panel" role="dialog" aria-modal="true">
        <header className="lm-panel-h">
          <p className="font-mono text-[10px] tracking-[0.25em] text-cyan-300">{editing.id ? "// EDIT LOCATION" : "// NEW LOCATION"}</p>
          <h2>{editing.id ? t("Edit location", "កែទីតាំង") : t("Add location", "បន្ថែមទីតាំង")}</h2>
          <button className="lm-close" onClick={onClose} aria-label={t("Close", "បិទ")}><X size={18} /></button>
        </header>
        <div className="lm-panel-body">
          {error && <p className="lm-error">{error}</p>}
          <div className="lm-form-grid">
            <div className="lm-fields">
              <div className="lm-two">
                <label className="lm-field"><span>{t("English name *", "ឈ្មោះអង់គ្លេស *")}</span><input className="lm-input" value={form.nameEn} onChange={set("nameEn")} /></label>
                <label className="lm-field"><span>{t("Khmer name", "ឈ្មោះខ្មែរ")}</span><input className="lm-input" value={form.nameKm} onChange={set("nameKm")} /></label>
              </div>
              <label className="lm-field"><span>{t("City", "ទីក្រុង")}</span><input className="lm-input" value={form.city} onChange={set("city")} placeholder="Phnom Penh" /></label>
              <div className="lm-two">
                <label className="lm-field"><span>{t("English address", "អាសយដ្ឋានអង់គ្លេស")}</span><textarea rows="2" className="lm-input" value={form.addressEn} onChange={set("addressEn")} /></label>
                <label className="lm-field"><span>{t("Khmer address", "អាសយដ្ឋានខ្មែរ")}</span><textarea rows="2" className="lm-input" value={form.addressKm} onChange={set("addressKm")} /></label>
              </div>
              <div className="lm-two">
                <label className="lm-field"><span>{t("Phone", "ទូរស័ព្ទ")}</span><input className="lm-input" value={form.phone} onChange={set("phone")} /></label>
                <label className="lm-field"><span>{t("Opening hours", "ម៉ោងបើក")}</span><input className="lm-input" value={form.hours} onChange={set("hours")} /></label>
              </div>

              <p className="lm-section">// {t("MAP", "ផែនទី")}</p>
              <div className="lm-two">
                <label className="lm-field"><span>{t("Latitude", "រយៈទទឹង")}</span><input className="lm-input" inputMode="decimal" value={form.lat} onChange={set("lat")} onPaste={onPasteCoords} placeholder="11.5564" /></label>
                <label className="lm-field"><span>{t("Longitude", "រយៈបណ្តោយ")}</span><input className="lm-input" inputMode="decimal" value={form.lng} onChange={set("lng")} onPaste={onPasteCoords} placeholder="104.9282" /></label>
              </div>
              <p className="lm-hint">{pasteNote || t("Tip: in Google Maps, right-click the spot, click the numbers to copy them, then paste into either box.", "គន្លឹះ៖ ក្នុង Google Maps ចុចខាងស្តាំលើទីតាំង ចុចលើលេខដើម្បីចម្លង រួចបិទភ្ជាប់ក្នុងប្រអប់ណាមួយ។")}</p>
              <label className="lm-field"><span>{t("Google Maps link (optional, overrides the Open button)", "តំណ Google Maps (ជាជម្រើស)")}</span><input className="lm-input" value={form.mapUrl} onChange={set("mapUrl")} placeholder="https://maps.app.goo.gl/…" /></label>

              <div className="lm-two">
                <label className="lm-field"><span>{t("Number of halls", "ចំនួនឡាល្ង")}</span><input type="number" min="0" max="99" className="lm-input" value={form.halls} onChange={set("halls")} /></label>
                <label className="lm-field"><span>{t("Sort order", "លំដាប់")}</span><input type="number" className="lm-input" value={form.sortOrder} onChange={set("sortOrder")} /></label>
              </div>
              <label className="lm-field"><span>{t("Features (comma separated)", "លក្ខណៈពិសេស (បំបែកដោយក្បៀស)")}</span><input className="lm-input" value={form.features} onChange={set("features")} placeholder="IMAX, Dolby Atmos, VIP, Parking" /></label>
              <button type="button" className={`lm-switch ${form.enabled ? "lm-on" : ""}`} onClick={() => put("enabled", !form.enabled)}><i /> {t("Visible to customers", "បង្ហាញដល់អតិថិជន")}</button>

              <div className="lm-field">
                <span>{t("Photo", "រូបថត")}</span>
                <div className="lm-upload">
                  <button type="button" onClick={() => inputRef.current?.click()}>{busy ? <Loader2 className="animate-spin" size={18} /> : <ImagePlus size={18} />}{t("Upload photo", "ផ្ទុករូបឡើង")}</button>
                  {form.imageUrl && <><img src={form.imageUrl} alt="" /><button type="button" className="lm-ghost" onClick={() => put("imageUrl", "")}>{t("Remove", "ដកចេញ")}</button></>}
                </div>
                {uploadError && <p className="lm-error">{uploadError}</p>}
                <input ref={inputRef} type="file" accept="image/*" hidden onChange={(e) => upload(e.target.files?.[0])} />
              </div>
            </div>

            <div className="lm-preview">
              <p className="lm-label">// {t("LIVE PREVIEW", "មើលជាមុន")}</p>
              <div className="lm-prev-map">
                {canPreview ? <iframe title="preview" src={embedUrl(preview)} loading="lazy" /> : <span>{t("Add an address or coordinates to preview the map.", "បន្ថែមអាសយដ្ឋាន ឬកូអរដោនេដើម្បីមើលផែនទី។")}</span>}
              </div>
              <div className="lm-prev-card">
                <b>{form.nameEn || t("Branch name", "ឈ្មោះសាខា")}</b>
                <p>{form.addressEn || t("Address", "អាសយដ្ឋាន")}</p>
                <small>{form.hours}{form.phone ? ` · ${form.phone}` : ""}</small>
              </div>
            </div>
          </div>
        </div>
        <footer className="lm-footer">
          <button className="lm-ghost" onClick={onClose}>{t("Cancel", "បោះបង់")}</button>
          <button className="lm-save" onClick={save} disabled={saving}>{saving && <Loader2 size={15} className="animate-spin" />}{t("Save", "រក្សាទុក")}</button>
        </footer>
      </aside>
    </div>
  );
}

const css = `
.lm-list { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; }
.lm-row { display:flex; align-items:center; gap:12px; min-width:0; border:1px solid rgba(0,240,255,.18); background:linear-gradient(160deg,#0a0712,#12091f); padding:10px; }
.lm-off { opacity:.6; }
.lm-thumb { flex:none; width:68px; height:68px; overflow:hidden; display:grid; place-items:center; color:#67e8f9; background:rgba(0,240,255,.08); border:1px solid rgba(0,240,255,.2); }
.lm-thumb img { width:100%; height:100%; object-fit:cover; }
.lm-main { flex:1; min-width:0; }
.lm-badge { display:inline-block; border:1px solid rgba(255,255,255,.16); padding:3px 7px; font:700 10px ui-monospace,monospace; letter-spacing:.08em; color:#a7a3c9; }
.lm-live { color:#34d399; border-color:rgba(52,211,153,.4); }
.lm-hidden { color:#fde047; border-color:rgba(253,224,71,.4); }
.lm-icon { width:32px; height:32px; display:grid; place-items:center; border:1px solid rgba(255,255,255,.12); background:rgba(255,255,255,.05); color:#ddd; }
.lm-icon:hover { border-color:#00f0ff; color:#fff; }
.lm-delete:hover { background:#ff003c; border-color:#ff003c; }
.lm-input { width:100%; background:#07050d; color:#fff; border:1px solid rgba(0,240,255,.25); padding:9px 10px; outline:none; }
.lm-input:focus { border-color:#00f0ff; box-shadow:0 0 0 1px #00f0ff; }
.lm-overlay { position:fixed; inset:0; z-index:80; display:flex; justify-content:flex-end; background:rgba(3,2,8,.78); backdrop-filter:blur(3px); }
.lm-panel { width:min(920px,100vw); height:100%; display:flex; flex-direction:column; background:linear-gradient(160deg,#0a0712,#130a22); border-left:1px solid #00f0ff; box-shadow:-20px 0 60px rgba(0,0,0,.6); }
.lm-panel-h { position:relative; padding:18px 24px 14px; border-bottom:1px solid rgba(0,240,255,.16); }
.lm-panel-h h2 { margin:4px 0 0; font-size:1.35rem; }
.lm-close { position:absolute; right:18px; top:18px; width:36px; height:36px; display:grid; place-items:center; border:1px solid rgba(255,255,255,.12); background:rgba(255,255,255,.05); }
.lm-panel-body { flex:1; overflow-y:auto; padding:18px 24px; }
.lm-form-grid { display:grid; grid-template-columns:minmax(0,1fr) 300px; gap:18px; }
.lm-fields { display:flex; flex-direction:column; gap:12px; }
.lm-field { display:flex; flex-direction:column; gap:5px; min-width:0; color:#a7a3c9; font-size:.76rem; }
.lm-two { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
.lm-section { font:700 10px ui-monospace,monospace; color:#67e8f9; letter-spacing:.25em; margin-top:6px; }
.lm-error { color:#ff6b81; border:1px solid rgba(255,0,60,.45); background:rgba(255,0,60,.08); padding:8px 10px; font-size:.8rem; }
.lm-hint { color:#a7a3c9; font-size:.72rem; margin-top:-6px; }
.lm-switch { display:inline-flex; align-items:center; gap:8px; width:max-content; border:0; background:none; color:#a7a3c9; }
.lm-switch i { width:34px; height:18px; border:1px solid #2a1f4d; background:#2a2547; position:relative; }
.lm-switch i:after { content:""; position:absolute; width:12px; height:12px; left:2px; top:2px; background:#8f8ab8; transition:.15s; }
.lm-on { color:#34d399; }
.lm-on i { border-color:#34d399; background:rgba(52,211,153,.15); }
.lm-on i:after { left:18px; background:#34d399; }
.lm-upload { display:flex; gap:8px; align-items:center; flex-wrap:wrap; }
.lm-upload > button:first-child { display:flex; align-items:center; gap:6px; border:1px dashed #4b3d85; background:rgba(255,255,255,.03); color:#67e8f9; padding:8px 10px; }
.lm-upload img { width:68px; height:68px; object-fit:cover; }
.lm-preview { position:sticky; top:0; align-self:start; }
.lm-label { font:700 10px ui-monospace,monospace; color:#67e8f9; letter-spacing:.2em; margin-bottom:8px; }
.lm-prev-map { position:relative; height:220px; border:1px solid rgba(255,0,60,.5); background:#050309; display:grid; place-items:center; color:#6b6790; font-size:.75rem; text-align:center; padding:12px; overflow:hidden; }
.lm-prev-map iframe { position:absolute; inset:0; width:100%; height:100%; border:0; filter:invert(.92) hue-rotate(180deg) saturate(.8); }
.lm-prev-card { border:1px solid rgba(0,240,255,.25); border-top:0; padding:12px; background:#07050d; }
.lm-prev-card p { color:#a7a3c9; font-size:.76rem; margin-top:4px; }
.lm-prev-card small { color:#67e8f9; font-size:.7rem; }
.lm-footer { display:flex; justify-content:flex-end; gap:8px; padding:12px 24px; border-top:1px solid rgba(0,240,255,.16); }
.lm-ghost,.lm-save,.lm-danger,.lm-modal button { border:1px solid rgba(255,255,255,.12); background:rgba(255,255,255,.05); color:#fff; padding:8px 14px; }
.lm-save { display:inline-flex; align-items:center; gap:6px; border:0; background:#ff003c; font-weight:800; }
.lm-danger { background:#ff003c; border-color:#ff003c; }
.lm-modal { width:min(420px,calc(100vw - 32px)); align-self:center; margin:auto; border:1px solid #00f0ff; background:#0a0712; padding:18px; }
.lm-modal p { color:#a7a3c9; margin-top:8px; font-size:.82rem; }
@media(max-width:900px){ .lm-list{grid-template-columns:1fr}.lm-form-grid{grid-template-columns:1fr}.lm-preview{position:static} }
@media(max-width:520px){ .lm-two{grid-template-columns:1fr} }
`;
