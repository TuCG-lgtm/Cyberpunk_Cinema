// BannerManager.jsx  (src/assets/Page/)
// Manager page for the homepage banner:
//  - drag (or use arrows) to reorder slides, hide / remove them
//  - live preview of the hero (desktop + mobile)
//  - per slide: image (movie banner / poster / your own upload), custom text, button, schedule
//  - edits save automatically as a DRAFT; the homepage only changes when you press Publish
// Self-contained styles (prefix `bn-`).

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Loader2, Search, X, Plus, ArrowUp, ArrowDown, Eye, EyeOff, GripVertical,
  ImagePlus, Monitor, Smartphone, ExternalLink, Undo2,
} from "lucide-react";
import { BannerAPI, MoviesAPI } from "../../api/client";

const MAX_MB = 5;

const iso = (d) =>
  d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");

// what the server needs for each slide (no movie details)
const strip = (s) => ({
  movieId: s.movieId,
  imageMode: s.imageMode,
  imageUrl: s.imageUrl,
  headline: s.headline,
  subline: s.subline,
  buttonLabel: s.buttonLabel,
  buttonLink: s.buttonLink,
  startDate: s.startDate,
  endDate: s.endDate,
  enabled: s.enabled,
});

const blankSlide = (m) => ({
  movieId: m.id, imageMode: "banner", imageUrl: "", headline: "", subline: "",
  buttonLabel: "", buttonLink: "", startDate: "", endDate: "", enabled: true, movie: m,
});

const imageOf = (s) => {
  const m = s.movie || {};
  if (s.imageMode === "custom" && s.imageUrl) return s.imageUrl;
  if (s.imageMode === "poster") return m.poster || m.banner || "";
  return m.banner || m.poster || "";
};

const stateOf = (s, today) => {
  if (!s.enabled) return "hidden";
  if (s.startDate && s.startDate > today) return "scheduled";
  if (s.endDate && s.endDate < today) return "ended";
  return "showing";
};

/* ============================================================
   Main page
   ============================================================ */
export default function BannerManager({ t }) {
  const [loaded, setLoaded] = useState(false);
  const [err, setErr] = useState("");
  const [slides, setSlides] = useState([]);
  const [movies, setMovies] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [status, setStatus] = useState({ dirty: false, hasLive: false, max: 10 });
  const [saveState, setSaveState] = useState("idle"); // idle | pending | saving | saved | error
  const [saveErr, setSaveErr] = useState("");
  const [picker, setPicker] = useState(null); // null | { mode: "add" } | { mode: "replace", id }
  const [device, setDevice] = useState("desktop");
  const [toast, setToast] = useState(null);
  const [dragIdx, setDragIdx] = useState(null);
  const [overIdx, setOverIdx] = useState(null);
  const [confirmRevert, setConfirmRevert] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const lastSaved = useRef("[]");
  const slidesRef = useRef(slides);
  slidesRef.current = slides;
  const toastTimer = useRef(null);

  const today = iso(new Date());

  const flash = (msg, bad = false, undo = null) => {
    clearTimeout(toastTimer.current);
    setToast({ msg, bad, undo });
    toastTimer.current = setTimeout(() => setToast(null), 6000);
  };

  /* ----- load ----- */
  const load = async () => {
    try {
      const [d, ms] = await Promise.all([BannerAPI.draft(), MoviesAPI.list()]);
      setMovies(ms);
      setSlides(d.slides);
      lastSaved.current = JSON.stringify(d.slides.map(strip));
      setStatus({ dirty: d.dirty, hasLive: d.hasLive, max: d.maxSlides || 10 });
      setSelectedId((cur) => (d.slides.some((s) => s.movieId === cur) ? cur : d.slides[0]?.movieId ?? null));
      setSaveState("idle");
      setErr("");
      setLoaded(true);
    } catch (e) {
      setErr(e.message);
    }
  };
  useEffect(() => {
    load();
  }, []);

  /* ----- autosave the draft ----- */
  const saveNow = async (list) => {
    const body = list.map(strip);
    const payload = JSON.stringify(body);
    if (payload === lastSaved.current) return true;
    setSaveState("saving");
    setSaveErr("");
    try {
      await BannerAPI.saveDraft(body);
      lastSaved.current = payload;
      const d = await BannerAPI.draft();
      setStatus((s) => ({ ...s, dirty: d.dirty, hasLive: d.hasLive }));
      setSaveState("saved");
      return true;
    } catch (e) {
      setSaveState("error");
      setSaveErr(e.message);
      return false;
    }
  };

  useEffect(() => {
    if (!loaded) return;
    if (JSON.stringify(slides.map(strip)) === lastSaved.current) return;
    setSaveState("pending");
    const id = setTimeout(() => saveNow(slides), 700);
    return () => clearTimeout(id);
  }, [slides, loaded]);

  /* ----- slide actions ----- */
  const patch = (id, p) => setSlides((cur) => cur.map((s) => (s.movieId === id ? { ...s, ...p } : s)));

  const addMovie = (m) => {
    setSlides((cur) => [...cur, blankSlide(m)]);
    setSelectedId(m.id);
    setPicker(null);
  };

  const replaceMovie = (oldId, m) => {
    setSlides((cur) => cur.map((s) => (s.movieId === oldId ? { ...s, movieId: m.id, movie: m } : s)));
    setSelectedId(m.id);
    setPicker(null);
  };

  const removeSlide = (i) => {
    const s = slides[i];
    setSlides((cur) => cur.filter((_, idx) => idx !== i));
    if (selectedId === s.movieId) {
      const next = slides[i + 1] || slides[i - 1];
      setSelectedId(next ? next.movieId : null);
    }
    flash(t("Slide removed", "បានដកស្លាយ"), false, () => {
      setSlides((cur) => {
        const a = [...cur];
        a.splice(Math.min(i, a.length), 0, s);
        return a;
      });
      setSelectedId(s.movieId);
      setToast(null);
    });
  };

  const reorder = (from, to) => {
    if (from === to || from == null || to == null) return;
    setSlides((cur) => {
      const a = [...cur];
      const [x] = a.splice(from, 1);
      a.splice(to, 0, x);
      return a;
    });
  };

  const autoFill = () => {
    const picks = movies
      .filter((m) => m.status === "NOW_SHOWING" && m.banner)
      .sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0))
      .slice(0, 5);
    if (!picks.length) return flash(t("No Now Showing movies with a banner image.", "គ្មានភាពយន្តដែលមានរូបផ្ទាំង។"), true);
    setSlides(picks.map(blankSlide));
    setSelectedId(picks[0].id);
  };

  /* ----- publish / revert ----- */
  const publish = async () => {
    setPublishing(true);
    const ok = await saveNow(slidesRef.current);
    if (ok) {
      try {
        await BannerAPI.publish();
        const d = await BannerAPI.draft();
        setStatus((s) => ({ ...s, dirty: d.dirty, hasLive: d.hasLive }));
        flash(t("Published! The homepage now shows this banner.", "បានផ្សព្វផ្សាយ! ទំព័រដើមបង្ហាញផ្ទាំងនេះហើយ។"));
      } catch (e) {
        flash(e.message, true);
      }
    }
    setPublishing(false);
  };

  const revert = async () => {
    setConfirmRevert(false);
    setLoaded(false); // also cancels any pending autosave
    try {
      await BannerAPI.revert();
      await load();
      flash(t("Changes discarded. Back to what is live.", "បានលុបការកែប្រែ។"));
    } catch (e) {
      await load();
      flash(e.message, true);
    }
  };

  /* ----- render ----- */
  if (err && !loaded)
    return (
      <div className="bn">
        <style>{css}</style>
        <p className="bn-error">{err}</p>
        <p className="bn-hint">
          {t(
            "If this says the page can't be found, restart the backend server and try again.",
            "ប្រសិនបើរកមិនឃើញទំព័រ សូមចាប់ផ្តើមម៉ាស៊ីនបម្រើឡើងវិញ។"
          )}
        </p>
        <button className="bn-ghost" onClick={load}>{t("Try again", "ព្យាយាមម្តងទៀត")}</button>
      </div>
    );

  if (!loaded)
    return (
      <div className="bn">
        <style>{css}</style>
        <div className="bn-spin"><Loader2 className="bn-spinner" /></div>
      </div>
    );

  const selected = slides.find((s) => s.movieId === selectedId) || null;
  const atMax = slides.length >= status.max;
  const canPublish = (status.dirty || saveState === "pending" || saveState === "saving") && !publishing && saveState !== "error";

  const saveText =
    saveState === "pending" ? t("Unsaved…", "មិនទាន់រក្សាទុក…")
    : saveState === "saving" ? t("Saving…", "កំពុងរក្សាទុក…")
    : saveState === "saved" ? t("Draft saved ✓", "បានរក្សាទុកសេចក្តីព្រាង ✓")
    : saveState === "error" ? saveErr
    : "";

  return (
    <div className="bn">
      <style>{css}</style>

      {/* ----- top bar ----- */}
      <div className="bn-top">
        <div>
          <p className="bn-eyebrow"><i />{"// "}{t("HOMEPAGE BANNER", "ផ្ទាំងទំព័រដើម")}</p>
          <h2>
            {t("Homepage banner", "ផ្ទាំងទំព័រដើម")} <span>({slides.length}/{status.max})</span>
          </h2>
          <p className="bn-sub">
            {t(
              "Drag slides to reorder. Your edits save automatically as a draft. The homepage only changes when you press Publish.",
              "អូសស្លាយដើម្បីតម្រៀប។ ការកែប្រែរក្សាទុកដោយស្វ័យប្រវត្តិជាសេចក្តីព្រាង។ ទំព័រដើមផ្លាស់ប្តូរលុះត្រាតែអ្នកចុចផ្សព្វផ្សាយ។"
            )}
          </p>
        </div>

        <div className="bn-actions">
          {saveText && <span className={`bn-savetxt ${saveState === "error" ? "bn-savetxt-bad" : ""}`}>{saveText}</span>}

          {confirmRevert ? (
            <>
              <span className="bn-ask">{t("Discard all unpublished changes?", "លុបការកែប្រែដែលមិនទាន់ផ្សព្វផ្សាយ?")}</span>
              <button className="bn-ghost" onClick={() => setConfirmRevert(false)}>{t("No", "ទេ")}</button>
              <button className="bn-danger" onClick={revert}>{t("Yes, discard", "បាទ លុប")}</button>
            </>
          ) : (
            <>
              {status.dirty && (
                <button className="bn-ghost" onClick={() => setConfirmRevert(true)}>
                  <Undo2 size={14} /> {t("Revert", "ត្រឡប់")}
                </button>
              )}
              <a className="bn-ghost" href="/" target="_blank" rel="noreferrer">
                <ExternalLink size={14} /> {t("View homepage", "មើលទំព័រដើម")}
              </a>
              <button className="bn-publish" onClick={publish} disabled={!canPublish}>
                {publishing ? <Loader2 size={15} className="bn-spinner" /> : null}
                {t("Publish", "ផ្សព្វផ្សាយ")}
              </button>
            </>
          )}
        </div>
      </div>

      <div className={`bn-state ${status.dirty ? "bn-state-dirty" : "bn-state-ok"}`}>
        <i />
        {status.dirty
          ? t("You have changes that are not live yet. Press Publish when you're happy.", "អ្នកមានការកែប្រែដែលមិនទាន់ផ្សព្វផ្សាយ។")
          : status.hasLive
          ? t("Live: the homepage shows exactly this banner.", "កំពុងបង្ហាញ៖ ទំព័រដើមបង្ហាញផ្ទាំងនេះ។")
          : t("Nothing published yet: the homepage automatically shows your Now Showing movies.", "មិនទាន់ផ្សព្វផ្សាយ៖ ទំព័រដើមបង្ហាញភាពយន្តកំពុងបញ្ចាំងដោយស្វ័យប្រវត្តិ។")}
      </div>

      <div className="bn-grid">
        {/* ===== left: slide list ===== */}
        <div className="bn-left">
          {slides.length === 0 ? (
            <div className="bn-empty">
              <p>{t("No slides yet.", "មិនទាន់មានស្លាយ។")}</p>
              <p className="bn-hint">
                {t("Add the movies you want on the homepage, in the order you want them.", "បន្ថែមភាពយន្តដែលចង់បង្ហាញលើទំព័រដើម។")}
              </p>
              <div className="bn-empty-btns">
                <button className="bn-publish" onClick={() => setPicker({ mode: "add" })}>
                  <Plus size={15} /> {t("Add a movie", "បន្ថែមភាពយន្ត")}
                </button>
                <button className="bn-ghost" onClick={autoFill}>{t("Fill with top Now Showing", "បំពេញដោយភាពយន្តកំពូល")}</button>
              </div>
            </div>
          ) : (
            <>
              <div className="bn-list">
                {slides.map((s, i) => {
                  const st = stateOf(s, today);
                  const img = imageOf(s);
                  return (
                    <div
                      key={s.movieId}
                      className={`bn-card ${s.movieId === selectedId ? "bn-card-on" : ""} ${overIdx === i && dragIdx !== null && dragIdx !== i ? "bn-card-over" : ""} ${!s.enabled ? "bn-card-off" : ""}`}
                      draggable
                      onClick={() => setSelectedId(s.movieId)}
                      onDragStart={(e) => {
                        setDragIdx(i);
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", String(i));
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setOverIdx(i);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        reorder(dragIdx, i);
                        setDragIdx(null);
                        setOverIdx(null);
                      }}
                      onDragEnd={() => {
                        setDragIdx(null);
                        setOverIdx(null);
                      }}
                    >
                      <span className="bn-grip" title={t("Drag to reorder", "អូសដើម្បីតម្រៀប")}><GripVertical size={16} /></span>
                      <span className="bn-num">{i + 1}</span>
                      <div className="bn-thumb">{img ? <img src={img} alt="" draggable={false} /> : <span>{t("No image", "គ្មានរូប")}</span>}</div>
                      <div className="bn-info">
                        <b>{s.headline || s.movie?.title || t("Movie removed", "ភាពយន្តត្រូវបានលុប")}</b>
                        <span className={`bn-badge bn-b-${st}`}>
                          {st === "showing" && t("Showing", "កំពុងបង្ហាញ")}
                          {st === "hidden" && t("Hidden", "លាក់")}
                          {st === "scheduled" && `${t("Starts", "ចាប់ផ្តើម")} ${s.startDate}`}
                          {st === "ended" && t("Ended", "ផុតកំណត់")}
                        </span>
                      </div>
                      <div className="bn-ctl" onClick={(e) => e.stopPropagation()}>
                        <button disabled={i === 0} onClick={() => reorder(i, i - 1)} aria-label="Move up"><ArrowUp size={14} /></button>
                        <button disabled={i === slides.length - 1} onClick={() => reorder(i, i + 1)} aria-label="Move down"><ArrowDown size={14} /></button>
                        <button onClick={() => patch(s.movieId, { enabled: !s.enabled })} aria-label="Show or hide" title={s.enabled ? t("Hide this slide", "លាក់ស្លាយនេះ") : t("Show this slide", "បង្ហាញស្លាយនេះ")}>
                          {s.enabled ? <Eye size={14} /> : <EyeOff size={14} />}
                        </button>
                        <button className="bn-x" onClick={() => removeSlide(i)} aria-label="Remove"><X size={14} /></button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button className="bn-addbtn" onClick={() => setPicker({ mode: "add" })} disabled={atMax}>
                <Plus size={16} />
                {atMax ? t(`Maximum ${status.max} slides`, `អតិបរមា ${status.max} ស្លាយ`) : t("Add a movie", "បន្ថែមភាពយន្ត")}
              </button>
            </>
          )}
        </div>

        {/* ===== right: preview + editor ===== */}
        <div className="bn-right">
          <div className="bn-box">
            <div className="bn-box-h">
              <b>{t("Preview", "មើលជាមុន")}</b>
              <div className="bn-seg">
                <button className={device === "desktop" ? "bn-seg-on" : ""} onClick={() => setDevice("desktop")}><Monitor size={14} /> {t("Desktop", "កុំព្យូទ័រ")}</button>
                <button className={device === "mobile" ? "bn-seg-on" : ""} onClick={() => setDevice("mobile")}><Smartphone size={14} /> {t("Mobile", "ទូរស័ព្ទ")}</button>
              </div>
            </div>
            <Preview t={t} slide={selected} device={device} />
          </div>

          {selected && (
            <SlideEditor
              t={t}
              slide={selected}
              onChange={(p) => patch(selected.movieId, p)}
              onChangeMovie={() => setPicker({ mode: "replace", id: selected.movieId })}
            />
          )}
        </div>
      </div>

      {picker && (
        <MoviePicker
          t={t}
          movies={movies}
          taken={slides.map((s) => s.movieId)}
          onPick={(m) => (picker.mode === "add" ? addMovie(m) : replaceMovie(picker.id, m))}
          onClose={() => setPicker(null)}
        />
      )}

      {toast && (
        <div className={`bn-toast ${toast.bad ? "bn-toast-bad" : ""}`}>
          <span>{toast.msg}</span>
          {toast.undo && <button onClick={toast.undo}>{t("Undo", "ត្រឡប់")}</button>}
          <button className="bn-toast-x" onClick={() => setToast(null)} aria-label="Close"><X size={14} /></button>
        </div>
      )}
    </div>
  );
}

/* ============================================================
   Preview of the real hero
   ============================================================ */
function Preview({ t, slide, device }) {
  if (!slide)
    return (
      <div className="bn-pv-empty">
        {t("Add a movie to see the preview.", "បន្ថែមភាពយន្តដើម្បីមើលជាមុន។")}
      </div>
    );
  const img = imageOf(slide);
  const m = slide.movie || {};
  return (
    <div className="bn-pv-wrap">
      <div className={`bn-pv bn-pv-${device}`}>
        {img && device === "mobile" && <img className="bn-pv-blur" src={img} alt="" />}
        {img ? <img className="bn-pv-img" src={img} alt="" /> : <div className="bn-pv-noimg">{t("No image for this slide", "គ្មានរូបសម្រាប់ស្លាយនេះ")}</div>}
        <div className="bn-pv-shade" />
        <div className="bn-pv-text">
          <p className="bn-pv-tag">{"// "}{t("NOW SHOWING", "កំពុងចាក់បញ្ចាំង")}</p>
          <h3>{slide.headline || m.title || "—"}</h3>
          <p className="bn-pv-ov">{slide.subline || m.overview || ""}</p>
          <div className="bn-pv-btns">
            <span className="bn-pv-b1">{slide.buttonLabel || t("Book Now", "កក់ឥឡូវ")}</span>
            <span className="bn-pv-b2">{t("More Info", "ព័ត៌មានបន្ថែម")}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   Editor for the selected slide
   ============================================================ */
function SlideEditor({ t, slide, onChange, onChangeMovie }) {
  const m = slide.movie || {};
  const modes = [
    ["banner", t("Movie banner", "រូបផ្ទាំង")],
    ["poster", t("Movie poster", "រូបផូស្ទ័រ")],
    ["custom", t("My own image", "រូបរបស់ខ្ញុំ")],
  ];
  const noImage = !imageOf(slide);

  return (
    <div className="bn-box">
      <div className="bn-box-h">
        <b>{t("Edit this slide", "កែស្លាយនេះ")}: <span className="bn-mt">{m.title || "—"}</span></b>
        <button className="bn-ghost" onClick={onChangeMovie}>{t("Change movie", "ប្តូរភាពយន្ត")}</button>
      </div>

      <div className="bn-sec">
        <p className="bn-lbl">{t("Image", "រូបភាព")}</p>
        <div className="bn-segline">
          {modes.map(([k, label]) => (
            <button key={k} className={slide.imageMode === k ? "bn-seg-on" : ""} onClick={() => onChange({ imageMode: k })}>
              {label}
            </button>
          ))}
        </div>
        {slide.imageMode === "custom" && (
          <ImageUpload t={t} value={slide.imageUrl} onChange={(v) => onChange({ imageUrl: v })} />
        )}
        {noImage && (
          <p className="bn-warn">
            {slide.imageMode === "custom"
              ? t("Upload an image, or pick the movie banner or poster.", "ផ្ទុករូបឡើង ឬជ្រើសរូបភាពយន្ត។")
              : t("This movie has no image. Choose another option or upload your own.", "ភាពយន្តនេះគ្មានរូប។ ជ្រើសជម្រើសផ្សេង ឬផ្ទុករូបឡើង។")}
          </p>
        )}
      </div>

      <div className="bn-sec">
        <p className="bn-lbl">{t("Text (optional, leave empty to use the movie's own)", "អត្ថបទ (ស្រេចចិត្ត)")}</p>
        <label className="bn-fld">
          <span>{t("Headline", "ចំណងជើង")}</span>
          <input className="bn-input" value={slide.headline} maxLength={120} onChange={(e) => onChange({ headline: e.target.value })} placeholder={m.title || ""} />
        </label>
        <label className="bn-fld">
          <span>{t("Short text", "អត្ថបទខ្លី")}</span>
          <textarea className="bn-input bn-ta" rows={3} maxLength={400} value={slide.subline} onChange={(e) => onChange({ subline: e.target.value })} placeholder={(m.overview || "").slice(0, 110)} />
        </label>
        <div className="bn-two">
          <label className="bn-fld">
            <span>{t("Button label", "ឈ្មោះប៊ូតុង")}</span>
            <input className="bn-input" value={slide.buttonLabel} maxLength={40} onChange={(e) => onChange({ buttonLabel: e.target.value })} placeholder={t("Book Now", "កក់ឥឡូវ")} />
          </label>
          <label className="bn-fld">
            <span>{t("Button goes to", "ប៊ូតុងទៅកាន់")}</span>
            <input className="bn-input" value={slide.buttonLink} maxLength={300} onChange={(e) => onChange({ buttonLink: e.target.value })} placeholder={`/Detail/${slide.movieId}`} />
          </label>
        </div>
        <p className="bn-hint">{t("The button goes to a page on your site, like /Movie or /products. Empty = this movie's page.", "ប៊ូតុងទៅកាន់ទំព័រលើគេហទំព័ររបស់អ្នក ដូចជា /Movie។ ទទេ = ទំព័រភាពយន្តនេះ។")}</p>
      </div>

      <div className="bn-sec">
        <p className="bn-lbl">{t("Schedule (optional)", "កាលវិភាគ (ស្រេចចិត្ត)")}</p>
        <div className="bn-two">
          <label className="bn-fld">
            <span>{t("Show from", "បង្ហាញពី")}</span>
            <input type="date" className="bn-input" value={slide.startDate} max={slide.endDate || undefined} onChange={(e) => onChange({ startDate: e.target.value })} />
          </label>
          <label className="bn-fld">
            <span>{t("Until", "រហូតដល់")}</span>
            <input type="date" className="bn-input" value={slide.endDate} min={slide.startDate || undefined} onChange={(e) => onChange({ endDate: e.target.value })} />
          </label>
        </div>
        <p className="bn-hint">
          {t("The slide appears and disappears on these dates by itself. Leave empty to always show it.", "ស្លាយបង្ហាញ និងបាត់ដោយខ្លួនឯងតាមកាលបរិច្ឆេទ។ ទទេ = បង្ហាញជានិច្ច។")}
          {(slide.startDate || slide.endDate) && (
            <button className="bn-link" onClick={() => onChange({ startDate: "", endDate: "" })}>{t("Clear dates", "លុបកាលបរិច្ឆេទ")}</button>
          )}
        </p>
      </div>
    </div>
  );
}

/* ============================================================
   Small image uploader (drag & drop / click / paste a URL)
   ============================================================ */
function ImageUpload({ t, value, onChange }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [over, setOver] = useState(false);
  const [showUrl, setShowUrl] = useState(false);
  const inputRef = useRef(null);

  const upload = async (file) => {
    if (!file) return;
    setErr("");
    if (!file.type.startsWith("image/")) return setErr(t("Please choose an image file.", "សូមជ្រើសរើសឯកសាររូបភាព។"));
    if (file.size > MAX_MB * 1024 * 1024) return setErr(t(`Image is over ${MAX_MB} MB.`, `រូបភាពធំជាង ${MAX_MB} MB។`));
    setBusy(true);
    try {
      const r = await MoviesAPI.upload(file);
      onChange(r.url);
    } catch (e) {
      setErr(`${t("Upload failed", "ផ្ទុកឡើងមិនបាន")}: ${e.message}`);
      setShowUrl(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bn-up">
      <div
        className={`bn-drop ${over ? "bn-over" : ""}`}
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), inputRef.current?.click())}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); upload(e.dataTransfer.files?.[0]); }}
      >
        {value ? <img src={value} alt="" /> : (
          <span><ImagePlus size={20} /> {t("Drop an image here or click to upload (wide images work best)", "អូសរូបភាពមកទីនេះ ឬចុចដើម្បីផ្ទុកឡើង")}</span>
        )}
        {busy && <div className="bn-busy"><Loader2 className="bn-spinner" /></div>}
      </div>
      <input ref={inputRef} type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
      {err && <p className="bn-error">{err}</p>}
      <button className="bn-link" onClick={() => setShowUrl((s) => !s)}>{showUrl ? t("Hide URL", "លាក់ URL") : t("Or paste an image URL", "ឬបិទភ្ជាប់ URL រូបភាព")}</button>
      {showUrl && <input className="bn-input" value={value} onChange={(e) => onChange(e.target.value)} placeholder="https://…" />}
    </div>
  );
}

/* ============================================================
   Movie picker (used to add a slide or change its movie)
   ============================================================ */
function MoviePicker({ t, movies, taken, onPick, onClose }) {
  const [q, setQ] = useState("");

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    const r = movies.filter((m) =>
      n ? (m.title || "").toLowerCase().includes(n) || (m.titleKm || "").toLowerCase().includes(n) : m.status !== "ARCHIVED"
    );
    const rank = (m) => (m.status === "NOW_SHOWING" ? 0 : m.status === "COMING_SOON" ? 1 : 2);
    return [...r].sort((a, b) => rank(a) - rank(b) || (a.title || "").localeCompare(b.title || ""));
  }, [q, movies]);

  return (
    <div className="bn-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bn-modal" role="dialog" aria-modal="true">
        <div className="bn-modal-h">
          <b>{t("Choose a movie", "ជ្រើសរើសភាពយន្ត")}</b>
          <button className="bn-xbtn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <label className="bn-search">
          <Search size={16} />
          <input autoFocus className="bn-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search movies…", "ស្វែងរកភាពយន្ត…")} />
        </label>
        <div className="bn-pick-grid">
          {list.map((m) => {
            const isTaken = taken.includes(m.id);
            return (
              <button key={m.id} className="bn-pick" disabled={isTaken} onClick={() => onPick(m)}>
                <div className="bn-pick-img">
                  {m.poster || m.banner ? <img src={m.poster || m.banner} alt="" loading="lazy" /> : <span>{t("No image", "គ្មានរូប")}</span>}
                </div>
                <b>{m.title}</b>
                <span>{isTaken ? t("Already added", "បានបន្ថែមរួច") : m.status === "NOW_SHOWING" ? t("Now Showing", "កំពុងបញ្ចាំង") : m.status === "COMING_SOON" ? t("Coming Soon", "នឹងមកដល់") : t("Archived", "ប័ណ្ណសារ")}</span>
              </button>
            );
          })}
          {list.length === 0 && <p className="bn-hint">{t("No movie matches.", "រកមិនឃើញ។")}</p>}
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   Styles
   ============================================================ */
const css = `
.bn { --cyan:#00f0ff; --red:#ff003c; --yellow:#fde047; --purple:#a21cf5; --line:#2a1f4d; --muted:#a7a3c9; color:#fff; font-family:inherit; }
.bn *, .bn *::before, .bn *::after { box-sizing:border-box; }
.bn button { font-family:inherit; cursor:pointer; }
.bn h2, .bn h3, .bn p { margin:0; }
.bn-spin { display:flex; justify-content:center; padding:48px 0; }
.bn-spinner { animation:bn-spin 1s linear infinite; }
@keyframes bn-spin { to { transform:rotate(360deg); } }
.bn-error { color:#ff6b81; font-size:.86rem; margin:8px 0; }
.bn-hint { color:var(--muted); font-size:.78rem; line-height:1.5; margin-top:6px; }
.bn-warn { color:var(--yellow); font-size:.8rem; margin-top:8px; }

/* header */
.bn-top { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-end; gap:14px; margin-bottom:12px; }
.bn-eyebrow { display:flex; align-items:center; gap:8px; font-family:ui-monospace,Menlo,monospace; font-size:11px; letter-spacing:.25em; color:#67e8f9; margin-bottom:6px; }
.bn-eyebrow i, .bn-state i { width:8px; height:8px; background:var(--red); display:inline-block; }
.bn-eyebrow i { animation:bn-blink 1.2s steps(2) infinite; }
@keyframes bn-blink { 50% { opacity:.25; } }
.bn-top h2 { font-size:1.6rem; font-weight:800; }
.bn-top h2 span { color:var(--muted); font-weight:600; font-size:1.1rem; }
.bn-sub { color:var(--muted); font-size:.84rem; max-width:560px; margin-top:6px; line-height:1.5; }
.bn-actions { display:flex; flex-wrap:wrap; align-items:center; gap:8px; }
.bn-savetxt { font-size:.78rem; color:#67e8f9; margin-right:4px; max-width:260px; }
.bn-savetxt-bad { color:#ff6b81; }
.bn-ask { font-size:.84rem; color:#ffd4dc; }

.bn-ghost, .bn-danger, .bn-publish {
  display:inline-flex; align-items:center; gap:6px; font-size:.8rem; font-weight:700; padding:9px 14px; text-decoration:none; transition:all .15s;
}
.bn-ghost { background:rgba(255,255,255,.05); color:#e6e3ff; border:1px solid var(--line); }
.bn-ghost:hover { border-color:var(--cyan); color:#fff; background:rgba(0,240,255,.08); }
.bn-danger { background:var(--red); color:#fff; border:1px solid var(--red); }
.bn-publish {
  background:var(--red); color:#fff; border:0; padding:11px 24px; font-size:.9rem; font-weight:800;
  clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,10px 100%,0 calc(100% - 10px));
}
.bn-publish:hover:not(:disabled) { background:var(--cyan); color:#06040c; }
.bn-publish:disabled { opacity:.4; cursor:default; }

.bn-state { display:flex; align-items:center; gap:10px; padding:10px 14px; margin-bottom:16px; font-size:.82rem; border:1px solid var(--line); background:rgba(255,255,255,.03); }
.bn-state-dirty { border-color:rgba(253,224,71,.5); color:#fff3b0; }
.bn-state-dirty i { background:var(--yellow); }
.bn-state-ok i { background:#34d399; }

/* layout */
.bn-grid { display:grid; grid-template-columns:minmax(300px,400px) 1fr; gap:20px; align-items:start; }
.bn-left { min-width:0; }
.bn-right { min-width:0; display:flex; flex-direction:column; gap:16px; }

/* slide list */
.bn-list { display:flex; flex-direction:column; gap:8px; }
.bn-card {
  display:flex; align-items:center; gap:10px; padding:8px 10px 8px 6px; cursor:pointer;
  background:linear-gradient(160deg,rgba(10,7,18,.92),rgba(18,9,31,.92)); border:1px solid var(--line); transition:border-color .15s, transform .15s, opacity .15s;
}
.bn-card:hover { border-color:#4b3d85; }
.bn-card-on { border-color:var(--cyan); box-shadow:0 0 0 1px rgba(0,240,255,.3), 0 0 18px rgba(0,240,255,.12); }
.bn-card-over { border-color:var(--red); transform:translateY(2px); }
.bn-card-off { opacity:.55; }
.bn-grip { color:#6b6690; cursor:grab; display:grid; place-items:center; padding:4px 0; }
.bn-num { font-family:ui-monospace,Menlo,monospace; color:var(--red); font-weight:700; font-size:.85rem; width:14px; text-align:center; }
.bn-thumb { flex:none; width:92px; height:52px; background:linear-gradient(120deg,#1d1040,#0b3a4a); overflow:hidden; display:grid; place-items:center; color:#8f8ab8; font-size:.65rem; }
.bn-thumb img { width:100%; height:100%; object-fit:cover; display:block; }
.bn-info { flex:1; min-width:0; display:flex; flex-direction:column; gap:5px; }
.bn-info b { font-size:.86rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.bn-badge { align-self:flex-start; font-size:.64rem; font-weight:700; letter-spacing:.06em; text-transform:uppercase; padding:2px 7px; border:1px solid var(--line); }
.bn-b-showing { color:#34d399; border-color:rgba(52,211,153,.4); }
.bn-b-hidden { color:#8f8ab8; }
.bn-b-scheduled { color:var(--yellow); border-color:rgba(253,224,71,.4); }
.bn-b-ended { color:#ff6b81; border-color:rgba(255,107,129,.4); }
.bn-ctl { display:flex; gap:3px; flex:none; }
.bn-ctl button { width:26px; height:26px; display:grid; place-items:center; background:rgba(255,255,255,.05); border:1px solid var(--line); color:#cfcbea; transition:all .15s; }
.bn-ctl button:hover:not(:disabled) { border-color:var(--cyan); color:#fff; }
.bn-ctl button:disabled { opacity:.3; cursor:default; }
.bn-ctl .bn-x:hover { background:var(--red); border-color:var(--red); }
.bn-addbtn {
  width:100%; margin-top:10px; display:flex; align-items:center; justify-content:center; gap:8px; padding:14px;
  background:none; border:1px dashed #4b3d85; color:#67e8f9; font-weight:700; font-size:.86rem; transition:all .15s;
}
.bn-addbtn:hover:not(:disabled) { border-color:var(--cyan); background:rgba(0,240,255,.06); }
.bn-addbtn:disabled { opacity:.5; cursor:default; }
.bn-empty { text-align:center; padding:36px 18px; border:1px dashed #4b3d85; background:rgba(255,255,255,.02); }
.bn-empty p:first-child { font-weight:700; font-size:1rem; }
.bn-empty-btns { display:flex; flex-wrap:wrap; gap:10px; justify-content:center; margin-top:16px; }

/* boxes */
.bn-box { border:1px solid var(--line); background:linear-gradient(160deg,rgba(10,7,18,.92),rgba(18,9,31,.92)); padding:16px; }
.bn-box-h { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px; margin-bottom:14px; }
.bn-box-h b { font-size:.92rem; }
.bn-mt { color:var(--cyan); }
.bn-seg { display:flex; border:1px solid var(--line); }
.bn-seg button, .bn-segline button { display:inline-flex; align-items:center; gap:6px; background:rgba(255,255,255,.04); color:#cfcbea; border:0; padding:7px 12px; font-size:.78rem; font-weight:700; transition:all .15s; }
.bn-seg-on { background:rgba(0,240,255,.14) !important; color:#fff !important; box-shadow:inset 0 -2px 0 var(--cyan); }
.bn-segline { display:flex; flex-wrap:wrap; border:1px solid var(--line); width:fit-content; max-width:100%; }

/* preview */
.bn-pv-wrap { display:flex; justify-content:center; }
.bn-pv { position:relative; overflow:hidden; background:#05030a; border:1px solid var(--cyan); box-shadow:0 0 24px rgba(0,240,255,.14); width:100%; aspect-ratio:16/7; }
.bn-pv-mobile { width:300px; max-width:100%; aspect-ratio:358/480; }
.bn-pv-img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
.bn-pv-mobile .bn-pv-img { object-fit:contain; object-position:top; }
.bn-pv-blur { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; filter:blur(24px); transform:scale(1.25); opacity:.5; }
.bn-pv-noimg { position:absolute; inset:0; display:grid; place-items:center; color:#8f8ab8; font-size:.8rem; background:linear-gradient(120deg,#1d1040,#0b3a4a); }
.bn-pv-shade { position:absolute; inset:0; background:linear-gradient(to right,rgba(0,0,0,.9),rgba(0,0,0,.4),transparent), linear-gradient(to top,rgba(0,0,0,.8),transparent 60%); }
.bn-pv-mobile .bn-pv-shade { background:linear-gradient(to top,rgba(0,0,0,.8),transparent 60%); }
.bn-pv-text { position:absolute; left:0; bottom:0; padding:5% 6%; max-width:70%; }
.bn-pv-mobile .bn-pv-text { max-width:100%; padding:7%; }
.bn-pv-tag { font-family:ui-monospace,Menlo,monospace; font-size:.62rem; letter-spacing:.25em; color:#67e8f9; margin-bottom:6px; }
.bn-pv h3 { font-size:clamp(1rem,2.4vw,1.7rem); font-weight:800; line-height:1.15; margin-bottom:6px; }
.bn-pv-mobile h3 { font-size:1.25rem; }
.bn-pv-ov { color:#d6d2ef; font-size:.72rem; line-height:1.45; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; margin-bottom:10px; }
.bn-pv-btns { display:flex; gap:8px; flex-wrap:wrap; }
.bn-pv-b1 { background:var(--red); color:#fff; font-size:.66rem; font-weight:800; padding:6px 12px; }
.bn-pv-b2 { background:rgba(0,240,255,.14); color:#a5f3fc; border:1px solid rgba(0,240,255,.6); font-size:.66rem; font-weight:800; padding:5px 12px; }
.bn-pv-empty { text-align:center; color:var(--muted); padding:40px 10px; font-size:.86rem; }

/* editor */
.bn-sec { padding:14px 0; border-top:1px solid rgba(42,31,77,.7); }
.bn-sec:first-of-type { border-top:0; padding-top:0; }
.bn-lbl { font-size:.74rem; letter-spacing:.06em; color:#67e8f9; font-weight:700; text-transform:uppercase; margin-bottom:10px; }
.bn-fld { display:flex; flex-direction:column; gap:5px; margin-bottom:10px; min-width:0; }
.bn-fld > span { font-size:.74rem; color:var(--muted); font-weight:600; }
.bn-two { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
.bn-input { width:100%; background:rgba(8,6,16,.85); color:#fff; font:inherit; font-size:.88rem; border:1px solid var(--line); padding:9px 11px; outline:none; transition:border-color .15s; }
.bn-input:focus { border-color:var(--cyan); box-shadow:0 0 0 1px rgba(0,240,255,.3); }
.bn-input::placeholder { color:#5f5a85; }
.bn-ta { resize:vertical; line-height:1.5; }
.bn-link { background:none; border:0; padding:0; margin-left:8px; color:var(--cyan); font-size:.76rem; font-weight:700; }
.bn-link:hover { color:#fff; }
.bn-up { margin-top:12px; display:flex; flex-direction:column; gap:8px; align-items:flex-start; }
.bn-up .bn-link { margin-left:0; }
.bn-up .bn-input { width:100%; }
.bn-drop { position:relative; width:100%; aspect-ratio:16/6; display:grid; place-items:center; overflow:hidden; cursor:pointer; background:rgba(8,6,16,.85); border:1px dashed #4b3d85; color:#8f8ab8; font-size:.8rem; text-align:center; padding:8px; outline:none; }
.bn-drop:hover, .bn-drop:focus-visible, .bn-over { border-color:var(--cyan); background:rgba(0,240,255,.06); }
.bn-drop span { display:inline-flex; align-items:center; gap:8px; }
.bn-drop img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
.bn-busy { position:absolute; inset:0; display:grid; place-items:center; background:rgba(3,2,8,.7); color:var(--cyan); }

/* picker modal */
.bn-overlay { position:fixed; inset:0; z-index:90; background:rgba(3,2,8,.76); backdrop-filter:blur(3px); display:grid; place-items:center; padding:16px; }
.bn-modal { width:min(820px,100%); max-height:88vh; display:flex; flex-direction:column; gap:12px; padding:18px; background:linear-gradient(160deg,#0a0712,#130a22); border:1px solid var(--cyan); box-shadow:0 20px 60px rgba(0,0,0,.6); }
.bn-modal-h { display:flex; justify-content:space-between; align-items:center; }
.bn-modal-h b { font-size:1.05rem; }
.bn-xbtn { width:36px; height:36px; display:grid; place-items:center; background:rgba(255,255,255,.05); border:1px solid var(--line); color:#fff; }
.bn-xbtn:hover { background:var(--red); border-color:var(--red); }
.bn-search { position:relative; display:block; }
.bn-search svg { position:absolute; left:11px; top:50%; transform:translateY(-50%); color:#67e8f9; pointer-events:none; }
.bn-search .bn-input { padding-left:34px; }
.bn-pick-grid { overflow-y:auto; display:grid; grid-template-columns:repeat(auto-fill,minmax(120px,1fr)); gap:12px; padding:2px; }
.bn-pick { background:none; border:1px solid var(--line); padding:8px; text-align:left; color:#fff; display:flex; flex-direction:column; gap:5px; transition:all .15s; }
.bn-pick:hover:not(:disabled) { border-color:var(--cyan); transform:translateY(-3px); }
.bn-pick:disabled { opacity:.4; cursor:default; }
.bn-pick-img { aspect-ratio:2/3; background:linear-gradient(120deg,#1d1040,#0b3a4a); display:grid; place-items:center; color:#8f8ab8; font-size:.7rem; overflow:hidden; }
.bn-pick-img img { width:100%; height:100%; object-fit:cover; }
.bn-pick b { font-size:.78rem; line-height:1.25; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
.bn-pick span { font-size:.66rem; color:var(--muted); }

/* toast */
.bn-toast { position:fixed; left:50%; bottom:28px; transform:translateX(-50%); z-index:95; display:flex; align-items:center; gap:14px; background:#0f0a1d; border:1px solid var(--cyan); padding:11px 14px 11px 18px; font-size:.86rem; max-width:calc(100vw - 32px); box-shadow:0 10px 40px rgba(0,0,0,.6), 0 0 18px rgba(0,240,255,.25); animation:bn-up .25s ease; }
.bn-toast-bad { border-color:var(--red); box-shadow:0 10px 40px rgba(0,0,0,.6), 0 0 18px rgba(255,0,60,.35); }
.bn-toast button { background:none; border:0; color:var(--cyan); font-weight:800; font-size:.82rem; text-transform:uppercase; letter-spacing:.05em; }
.bn-toast .bn-toast-x { color:var(--muted); padding:2px; display:grid; place-items:center; }
@keyframes bn-up { from { opacity:0; transform:translate(-50%,14px); } }

@media (max-width:980px) { .bn-grid { grid-template-columns:1fr; } }
@media (max-width:520px) { .bn-two { grid-template-columns:1fr; } .bn-thumb { width:72px; height:42px; } }
@media (prefers-reduced-motion: reduce) { .bn-eyebrow i, .bn-toast, .bn-spinner { animation:none !important; } .bn * { transition:none !important; } }
`;