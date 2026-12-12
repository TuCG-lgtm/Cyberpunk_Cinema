// MoviesManager.jsx  (src/assets/Page/)
// Replacement for the old <Movies /> + <MovieForm /> in Manager.jsx.
// Search, sort, status chips with undo, slide-over editor, image upload, delete.
// Self-contained styles (prefix `mv-`), so it won't clash with the rest of the site.

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Search, X, Plus, ImagePlus, Trash2, RotateCcw, Archive, ChevronDown } from "lucide-react";
import { MoviesAPI } from "../../api/client";

const PAGE = 25;
const MAX_MB = 5;

const STATUS = {
  NOW_SHOWING: { en: "Now Showing", km: "កំពុងបញ្ចាំង", cls: "mv-s-now" },
  COMING_SOON: { en: "Coming Soon", km: "នឹងមកដល់", cls: "mv-s-soon" },
  ARCHIVED: { en: "Archived", km: "ប័ណ្ណសារ", cls: "mv-s-arch" },
};
const ORDER = ["NOW_SHOWING", "COMING_SOON", "ARCHIVED"];

/* ============================================================
   Main page
   ============================================================ */
export default function MoviesManager({ t }) {
  const [movies, setMovies] = useState(null);
  const [genres, setGenres] = useState(null);
  const [err, setErr] = useState("");
  const [editing, setEditing] = useState(null); // null | {} (new) | movie
  const [filter, setFilter] = useState("NOW_SHOWING");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("title");
  const [limit, setLimit] = useState(PAGE);
  const [toast, setToast] = useState(null); // { msg, undo, bad }
  const [menuFor, setMenuFor] = useState(null);
  const toastTimer = useRef(null);

  const load = () =>
    MoviesAPI.list()
      .then((m) => {
        setErr("");
        setMovies(m);
      })
      .catch((e) => setErr(e.message));

  useEffect(() => {
    load();
    MoviesAPI.genres().then(setGenres).catch((e) => setErr(e.message));
  }, []);

  useEffect(() => setLimit(PAGE), [filter, q, sort]);

  // close the little status menu when clicking anywhere else
  useEffect(() => {
    if (menuFor == null) return;
    const close = () => setMenuFor(null);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [menuFor]);

  const flash = (msg, undo = null, bad = false) => {
    clearTimeout(toastTimer.current);
    setToast({ msg, undo, bad });
    toastTimer.current = setTimeout(() => setToast(null), 6500);
  };

  const needle = q.trim().toLowerCase();

  const counts = useMemo(() => {
    const c = { ALL: 0, NOW_SHOWING: 0, COMING_SOON: 0, ARCHIVED: 0 };
    (movies || []).forEach((m) => {
      c.ALL++;
      if (c[m.status] != null) c[m.status]++;
    });
    return c;
  }, [movies]);

  const rows = useMemo(() => {
    if (!movies) return [];
    let r = movies.filter((m) => {
      if (needle) {
        // searching looks through every movie, whatever tab you are on
        return (m.title || "").toLowerCase().includes(needle) || (m.titleKm || "").toLowerCase().includes(needle);
      }
      return filter === "ALL" || m.status === filter;
    });
    r = [...r];
    if (sort === "title") r.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
    if (sort === "rating") r.sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0));
    if (sort === "year") r.sort((a, b) => (Number(b.releaseYear) || 0) - (Number(a.releaseYear) || 0));
    return r;
  }, [movies, needle, filter, sort]);

  /* ----- status change (with undo) ----- */
  const applyStatus = async (m, status) => {
    try {
      await MoviesAPI.setStatus(m.id, status);
    } catch {
      await MoviesAPI.update(m.id, { ...m, status });
    }
  };

  const changeStatus = async (m, status) => {
    const prev = m.status;
    if (prev === status) return;
    try {
      await applyStatus(m, status);
      await load();
      const label = t(STATUS[status].en, STATUS[status].km);
      flash(
        t(`“${m.title}” moved to ${STATUS[status].en}`, `“${m.title}” ប្តូរទៅ ${label}`),
        async () => {
          try {
            await applyStatus({ ...m, status }, prev);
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

  if (err && !movies)
    return (
      <div className="mv">
        <style>{css}</style>
        <p className="mv-error">{err}</p>
        <button className="mv-ghost" onClick={load}>{t("Try again", "ព្យាយាមម្តងទៀត")}</button>
      </div>
    );

  if (!movies || !genres)
    return (
      <div className="mv">
        <style>{css}</style>
        <div className="mv-spin"><Loader2 className="mv-spinner" /></div>
      </div>
    );

  const shown = rows.slice(0, limit);

  return (
    <div className="mv">
      <style>{css}</style>

      {/* ----- toolbar ----- */}
      <div className="mv-bar">
        <label className="mv-search">
          <Search className="mv-search-ico" />
          <input
            className="mv-input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("Search movies (English or Khmer)…", "ស្វែងរកភាពយន្ត…")}
          />
          {q && (
            <button className="mv-clear" onClick={() => setQ("")} aria-label="Clear">
              <X size={14} />
            </button>
          )}
        </label>

        <select className="mv-input mv-sort" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="title">{t("Sort: A → Z", "តម្រៀប៖ A → Z")}</option>
          <option value="rating">{t("Sort: Top rated", "តម្រៀប៖ ពិន្ទុខ្ពស់")}</option>
          <option value="year">{t("Sort: Newest", "តម្រៀប៖ ថ្មីបំផុត")}</option>
        </select>

        <button className="mv-add" onClick={() => setEditing({})}>
          <Plus size={16} /> {t("Add movie", "បន្ថែមភាពយន្ត")}
        </button>
      </div>

      {/* ----- status tabs ----- */}
      <div className="mv-tabs">
        {[...ORDER, "ALL"].map((f) => (
          <button
            key={f}
            onClick={() => {
              setFilter(f);
              setQ("");
            }}
            className={`mv-tab ${!needle && filter === f ? "mv-tab-on" : ""}`}
          >
            {f === "ALL" ? t("All", "ទាំងអស់") : t(STATUS[f].en, STATUS[f].km)}
            <b>{counts[f]}</b>
          </button>
        ))}
      </div>

      {needle && (
        <p className="mv-note">
          {t(`Searching all movies · ${rows.length} found`, `កំពុងស្វែងរកទាំងអស់ · រកឃើញ ${rows.length}`)}
        </p>
      )}

      {/* ----- list ----- */}
      <div className="mv-wrap">
        <table className="mv-table">
          <thead>
            <tr>
              <th>{t("Title", "ចំណងជើង")}</th>
              <th className="mv-hide-sm">{t("Genres", "ប្រភេទ")}</th>
              <th>{t("Status", "ស្ថានភាព")}</th>
              <th className="mv-hide-sm mv-num">{t("Rating", "ពិន្ទុ")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {shown.map((m) => {
              const st = STATUS[m.status] || STATUS.ARCHIVED;
              const gs = m.genres || [];
              return (
                <tr key={m.id}>
                  <td>
                    <button className="mv-name" onClick={() => setEditing(m)}>
                      {m.title}
                    </button>
                    {m.titleKm && <span className="mv-km">{m.titleKm}</span>}
                  </td>
                  <td className="mv-hide-sm">
                    <div className="mv-chips">
                      {gs.slice(0, 3).map((g) => (
                        <span key={g} className="mv-genre">{g}</span>
                      ))}
                      {gs.length > 3 && <span className="mv-genre mv-genre-more">+{gs.length - 3}</span>}
                    </div>
                  </td>
                  <td className="mv-pos">
                    <button
                      className={`mv-status ${st.cls}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuFor(menuFor === m.id ? null : m.id);
                      }}
                    >
                      <i /> {t(st.en, st.km)} <ChevronDown size={12} />
                    </button>
                    {menuFor === m.id && (
                      <div className="mv-menu" onClick={(e) => e.stopPropagation()}>
                        {ORDER.map((s) => (
                          <button
                            key={s}
                            className={m.status === s ? "mv-menu-on" : ""}
                            onClick={() => {
                              setMenuFor(null);
                              changeStatus(m, s);
                            }}
                          >
                            <i className={STATUS[s].cls} /> {t(STATUS[s].en, STATUS[s].km)}
                          </button>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="mv-hide-sm mv-num mv-rate">{m.rating != null && m.rating !== "" ? m.rating : "—"}</td>
                  <td className="mv-actions">
                    <button className="mv-ghost" onClick={() => setEditing(m)}>{t("Edit", "កែ")}</button>
                    {m.status === "ARCHIVED" ? (
                      <button className="mv-ghost" onClick={() => changeStatus(m, "NOW_SHOWING")}>
                        <RotateCcw size={13} /> {t("Restore", "ស្តារ")}
                      </button>
                    ) : (
                      <button className="mv-ghost" onClick={() => changeStatus(m, "ARCHIVED")}>
                        <Archive size={13} /> {t("Archive", "ទុក")}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="mv-empty">
                  {needle
                    ? t("No movie matches that search.", "រកមិនឃើញភាពយន្តនេះទេ។")
                    : t("Nothing here yet.", "មិនទាន់មានអ្វីទេ។")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {rows.length > limit && (
        <button className="mv-more" onClick={() => setLimit(limit + PAGE)}>
          {t(`Show more (${rows.length - limit} left)`, `បង្ហាញបន្ថែម (នៅសល់ ${rows.length - limit})`)}
        </button>
      )}

      {/* ----- editor ----- */}
      {editing && (
        <MovieEditor
          t={t}
          movie={editing}
          genres={genres}
          onClose={() => setEditing(null)}
          onSaved={(kind, title) => {
            setEditing(null);
            load();
            if (kind === "deleted") flash(t(`Deleted “${title}”`, `បានលុប “${title}”`));
            else flash(t(`Saved “${title}”`, `បានរក្សាទុក “${title}”`));
          }}
        />
      )}

      {/* ----- toast ----- */}
      {toast && (
        <div className={`mv-toast ${toast.bad ? "mv-toast-bad" : ""}`}>
          <span>{toast.msg}</span>
          {toast.undo && (
            <button onClick={toast.undo}>{t("Undo", "ត្រឡប់")}</button>
          )}
          <button className="mv-toast-x" onClick={() => setToast(null)} aria-label="Close">
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

/* ============================================================
   Slide-over editor
   ============================================================ */
function MovieEditor({ t, movie, genres, onClose, onSaved }) {
  const isNew = !movie.id;

  // computed once when the editor opens
  const [initial] = useState(() => ({
    title: movie.title || "",
    titleKm: movie.titleKm || "",
    overview: movie.overview || "",
    runtime: movie.runtime || "",
    rating: movie.rating ?? "",
    releaseYear: movie.releaseYear ?? "",
    poster: movie.poster || "",
    banner: movie.banner || "",
    trailer: movie.trailer || "",
    status: movie.status || "NOW_SHOWING",
    basePrice: movie.basePrice ?? 6,
    // keep the genres the movie already has (the old form wiped them)
    genreIds: genres.filter((g) => (movie.genres || []).includes(g.name)).map((g) => g.id),
  }));

  const [f, setF] = useState(initial);
  const [errs, setErrs] = useState({});
  const [formErr, setFormErr] = useState("");
  const [saving, setSaving] = useState(false);
  const [askDiscard, setAskDiscard] = useState(false);
  const [askDelete, setAskDelete] = useState(false);

  const dirty = JSON.stringify(f) !== JSON.stringify(initial);
  const set = (k) => (e) => setF((cur) => ({ ...cur, [k]: e.target.value }));
  const put = (k, v) => setF((cur) => ({ ...cur, [k]: v }));

  const toggleGenre = (id) =>
    setF((cur) => ({
      ...cur,
      genreIds: cur.genreIds.includes(id) ? cur.genreIds.filter((g) => g !== id) : [...cur.genreIds, id],
    }));

  const tryClose = () => {
    if (saving) return;
    if (dirty) setAskDiscard(true);
    else onClose();
  };

  // Esc closes, page behind stops scrolling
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
    if (!f.title.trim()) e.title = t("Title is required", "តម្រូវឲ្យមានចំណងជើង");
    if (f.rating !== "" && (isNaN(f.rating) || Number(f.rating) < 0 || Number(f.rating) > 10))
      e.rating = t("0 to 10", "0 ដល់ 10");
    if (f.releaseYear !== "" && (isNaN(f.releaseYear) || Number(f.releaseYear) < 1888 || Number(f.releaseYear) > 2100))
      e.releaseYear = t("Check the year", "ពិនិត្យឆ្នាំ");
    if (f.basePrice === "" || isNaN(f.basePrice) || Number(f.basePrice) < 0)
      e.basePrice = t("Enter a price", "បញ្ចូលតម្លៃ");
    return e;
  };

  const save = async () => {
    const e = validate();
    setErrs(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    setFormErr("");
    try {
      const payload = { ...f, title: f.title.trim(), titleKm: f.titleKm.trim() };
      if (isNew) await MoviesAPI.create(payload);
      else await MoviesAPI.update(movie.id, payload);
      onSaved("saved", payload.title);
    } catch (er) {
      setFormErr(er.message);
      setSaving(false);
    }
  };

  const remove = async () => {
    setSaving(true);
    setFormErr("");
    try {
      await MoviesAPI.destroy(movie.id);
      onSaved("deleted", movie.title);
    } catch (er) {
      setFormErr(er.message);
      setSaving(false);
      setAskDelete(false);
    }
  };

  return (
    <div
      className="mv-overlay"
      onMouseDown={(e) => e.target === e.currentTarget && tryClose()}
    >
      <aside className="mv-panel" role="dialog" aria-modal="true">
        {/* header */}
        <header className="mv-ph">
          <div>
            <p className="mv-eyebrow"><i />{"// "}{isNew ? t("NEW MOVIE", "ភាពយន្តថ្មី") : t("EDIT MOVIE", "កែភាពយន្ត")}</p>
            <h2>{isNew ? t("Add movie", "បន្ថែមភាពយន្ត") : initial.title || movie.title}</h2>
          </div>
          <button className="mv-x" onClick={tryClose} aria-label={t("Close", "បិទ")}>
            <X size={20} />
          </button>
        </header>

        {/* body */}
        <div className="mv-pb">
          {formErr && <p className="mv-error">{formErr}</p>}

          <div className="mv-grid">
            {/* media column */}
            <div className="mv-media">
              <ImageField
                t={t}
                label={t("Poster", "ផូស្ទ័រ")}
                hint="2 : 3"
                ratio="2 / 3"
                value={f.poster}
                onChange={(v) => put("poster", v)}
              />
              <ImageField
                t={t}
                label={t("Banner", "ផ្ទាំង")}
                hint="16 : 9"
                ratio="16 / 9"
                value={f.banner}
                onChange={(v) => put("banner", v)}
              />
            </div>

            {/* fields column */}
            <div className="mv-fields">
              <Fld label={t("Title", "ចំណងជើង")} error={errs.title} required>
                <input className="mv-input" value={f.title} onChange={set("title")} autoFocus={isNew} />
              </Fld>
              <Fld label={t("Khmer title", "ចំណងជើងខ្មែរ")}>
                <input className="mv-input" value={f.titleKm} onChange={set("titleKm")} />
              </Fld>
              <Fld label={t("Overview", "សេចក្តីសង្ខេប")}>
                <textarea className="mv-input mv-ta" rows={4} value={f.overview} onChange={set("overview")} />
              </Fld>

              <div className="mv-row4">
                <Fld label={t("Runtime", "រយៈពេល")}>
                  <input className="mv-input" value={f.runtime} onChange={set("runtime")} />
                </Fld>
                <Fld label={t("Rating", "ពិន្ទុ")} error={errs.rating}>
                  <input className="mv-input" value={f.rating} onChange={set("rating")} inputMode="decimal" />
                </Fld>
                <Fld label={t("Year", "ឆ្នាំ")} error={errs.releaseYear}>
                  <input className="mv-input" value={f.releaseYear} onChange={set("releaseYear")} inputMode="numeric" />
                </Fld>
                <Fld label={t("Base price ($)", "តម្លៃ ($)")} error={errs.basePrice}>
                  <input className="mv-input" value={f.basePrice} onChange={set("basePrice")} inputMode="decimal" />
                </Fld>
              </div>

              <Fld label={t("Trailer URL", "តំណវីដេអូ")}>
                <input className="mv-input" value={f.trailer} onChange={set("trailer")} placeholder="https://…" />
              </Fld>

              <Fld label={t("Status", "ស្ថានភាព")}>
                <div className="mv-seg">
                  {ORDER.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={`${STATUS[s].cls} ${f.status === s ? "mv-seg-on" : ""}`}
                      onClick={() => put("status", s)}
                    >
                      <i /> {t(STATUS[s].en, STATUS[s].km)}
                    </button>
                  ))}
                </div>
              </Fld>

              <Fld label={t("Genres", "ប្រភេទ")}>
                <div className="mv-chips mv-chips-lg">
                  {genres.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => toggleGenre(g.id)}
                      className={`mv-gbtn ${f.genreIds.includes(g.id) ? "mv-gbtn-on" : ""}`}
                    >
                      {g.name}
                    </button>
                  ))}
                </div>
              </Fld>
            </div>
          </div>
        </div>

        {/* sticky footer */}
        <footer className="mv-pf">
          {askDiscard ? (
            <>
              <span className="mv-ask">{t("Discard your changes?", "បោះបង់ការផ្លាស់ប្តូរ?")}</span>
              <span className="mv-fgap" />
              <button className="mv-ghost" onClick={() => setAskDiscard(false)}>{t("Keep editing", "កែបន្ត")}</button>
              <button className="mv-danger" onClick={onClose}>{t("Discard", "បោះបង់")}</button>
            </>
          ) : askDelete ? (
            <>
              <span className="mv-ask">
                {t("Delete permanently? This can't be undone.", "លុបជារៀងរហូត? មិនអាចត្រឡប់វិញបានទេ។")}
              </span>
              <span className="mv-fgap" />
              <button className="mv-ghost" onClick={() => setAskDelete(false)} disabled={saving}>{t("No", "ទេ")}</button>
              <button className="mv-danger" onClick={remove} disabled={saving}>
                {saving ? <Loader2 size={14} className="mv-spinner" /> : <Trash2 size={14} />} {t("Yes, delete", "បាទ លុប")}
              </button>
            </>
          ) : (
            <>
              {!isNew && (
                <button className="mv-danger-o" onClick={() => setAskDelete(true)}>
                  <Trash2 size={14} /> {t("Delete", "លុប")}
                </button>
              )}
              <span className="mv-fgap" />
              <button className="mv-ghost" onClick={tryClose}>{t("Cancel", "បោះបង់")}</button>
              <button className="mv-save" onClick={save} disabled={saving}>
                {saving ? <Loader2 size={15} className="mv-spinner" /> : null}
                {isNew ? t("Add movie", "បន្ថែមភាពយន្ត") : t("Save changes", "រក្សាទុក")}
              </button>
            </>
          )}
        </footer>
      </aside>
    </div>
  );
}

/* ============================================================
   Small pieces
   ============================================================ */
function Fld({ label, error, required, children }) {
  return (
    <label className="mv-fld">
      <span className="mv-lbl">
        {label}
        {required && <b> *</b>}
      </span>
      {children}
      {error && <span className="mv-ferr">{error}</span>}
    </label>
  );
}

// Drag & drop / click-to-upload image box, with a "paste a URL" fallback.
function ImageField({ t, label, hint, ratio, value, onChange }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [over, setOver] = useState(false);
  const [showUrl, setShowUrl] = useState(false);
  const [broken, setBroken] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => setBroken(false), [value]);

  const upload = async (file) => {
    if (!file) return;
    setErr("");
    if (!file.type.startsWith("image/"))
      return setErr(t("Please choose an image file.", "សូមជ្រើសរើសឯកសាររូបភាព។"));
    if (file.size > MAX_MB * 1024 * 1024)
      return setErr(t(`Image is over ${MAX_MB} MB.`, `រូបភាពធំជាង ${MAX_MB} MB។`));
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

  const open = () => inputRef.current?.click();
  const hasImg = value && !broken;

  return (
    <div className="mv-img">
      <div className="mv-img-top">
        <span className="mv-lbl">{label}</span>
        <span className="mv-hint">{hint}</span>
      </div>

      <div
        className={`mv-drop ${over ? "mv-over" : ""} ${hasImg ? "mv-has" : ""}`}
        style={{ aspectRatio: ratio }}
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
          upload(e.dataTransfer.files?.[0]);
        }}
      >
        {hasImg && <img src={value} alt="" onError={() => setBroken(true)} />}
        {!hasImg && (
          <div className="mv-drop-empty">
            <ImagePlus size={26} />
            <p>{broken ? t("Image can't be loaded", "មិនអាចផ្ទុករូបភាព") : t("Drop an image or click to upload", "អូសរូបភាព ឬចុចដើម្បីផ្ទុកឡើង")}</p>
          </div>
        )}
        {hasImg && (
          <div className="mv-drop-bar" onClick={(e) => e.stopPropagation()}>
            <button onClick={open}>{t("Replace", "ប្តូរ")}</button>
            <button onClick={() => onChange("")}>{t("Remove", "ដក")}</button>
          </div>
        )}
        {busy && (
          <div className="mv-busy">
            <Loader2 className="mv-spinner" />
          </div>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          upload(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {err && <p className="mv-ferr">{err}</p>}

      <button type="button" className="mv-link" onClick={() => setShowUrl((s) => !s)}>
        {showUrl ? t("Hide URL", "លាក់ URL") : t("Or paste an image URL", "ឬបិទភ្ជាប់ URL រូបភាព")}
      </button>
      {showUrl && (
        <input
          className="mv-input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://…"
        />
      )}
    </div>
  );
}

/* ============================================================
   Styles
   ============================================================ */
const css = `
.mv {
  --cyan: #00f0ff; --red: #ff003c; --purple: #a21cf5; --yellow: #fde047;
  --line: #2a1f4d; --muted: #a7a3c9; --panel: #0b0813;
  color: #fff; font-family: inherit;
}
.mv *, .mv *::before, .mv *::after { box-sizing: border-box; }
.mv button { font-family: inherit; cursor: pointer; }
.mv p, .mv h2 { margin: 0; }

.mv-spin { display: flex; justify-content: center; padding: 48px 0; }
.mv-spinner { animation: mv-spin 1s linear infinite; }
@keyframes mv-spin { to { transform: rotate(360deg); } }
.mv-error { color: #ff6b81; font-size: .88rem; margin-bottom: 12px; }

/* inputs */
.mv-input {
  width: 100%; background: rgba(8,6,16,.85); color: #fff; font: inherit; font-size: .9rem;
  border: 1px solid var(--line); padding: 10px 12px; outline: none; transition: border-color .15s, box-shadow .15s;
}
.mv-input:focus { border-color: var(--cyan); box-shadow: 0 0 0 1px rgba(0,240,255,.35); }
.mv-input::placeholder { color: #6b6690; }
.mv-ta { resize: vertical; line-height: 1.5; }

/* toolbar */
.mv-bar { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 14px; }
.mv-search { position: relative; flex: 1 1 260px; display: block; }
.mv-search .mv-input { padding-left: 38px; padding-right: 34px; }
.mv-search-ico { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); width: 16px; height: 16px; color: #67e8f9; pointer-events: none; }
.mv-clear { position: absolute; right: 8px; top: 50%; transform: translateY(-50%); background: none; border: 0; color: var(--muted); padding: 4px; display: grid; place-items: center; }
.mv-clear:hover { color: #fff; }
.mv-sort { width: auto; flex: 0 0 auto; cursor: pointer; }
.mv-add {
  display: inline-flex; align-items: center; gap: 6px; background: var(--red); color: #fff; border: 0;
  font-weight: 700; font-size: .88rem; padding: 10px 18px; letter-spacing: .02em;
  clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 10px 100%, 0 calc(100% - 10px));
  transition: background .15s, color .15s, transform .15s;
}
.mv-add:hover { background: var(--cyan); color: #06040c; transform: translateY(-1px); }

/* tabs */
.mv-tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
.mv-tab {
  display: inline-flex; align-items: center; gap: 8px; background: rgba(255,255,255,.04); color: #b9b5d6;
  border: 1px solid var(--line); padding: 7px 14px; font-size: .78rem; font-weight: 700; letter-spacing: .04em; text-transform: uppercase;
  transition: all .15s;
}
.mv-tab b { font-weight: 600; opacity: .6; font-size: .75rem; }
.mv-tab:hover { border-color: var(--cyan); color: #fff; }
.mv-tab-on { background: var(--red); border-color: var(--red); color: #fff; }
.mv-note { color: #67e8f9; font-size: .8rem; margin: -4px 0 12px; font-family: ui-monospace, Menlo, monospace; letter-spacing: .08em; }

/* table */
.mv-wrap { overflow-x: auto; border: 1px solid var(--line); background: linear-gradient(160deg, rgba(10,7,18,.9), rgba(18,9,31,.9)); }
.mv-table { width: 100%; border-collapse: collapse; font-size: .88rem; }
.mv-table th {
  text-align: left; padding: 12px 14px; color: #8f8ab8; font-size: .68rem; letter-spacing: .2em; text-transform: uppercase;
  font-family: ui-monospace, Menlo, monospace; border-bottom: 1px solid var(--line); white-space: nowrap;
}
.mv-table td { padding: 11px 14px; border-bottom: 1px solid rgba(42,31,77,.55); vertical-align: middle; }
.mv-table tbody tr { transition: background .15s; }
.mv-table tbody tr:hover { background: rgba(0,240,255,.05); }
.mv-num { text-align: right !important; }
.mv-rate { color: var(--yellow); font-family: ui-monospace, Menlo, monospace; }
.mv-name { background: none; border: 0; color: #fff; font-weight: 700; font-size: .92rem; padding: 0; text-align: left; transition: color .15s; }
.mv-name:hover { color: var(--cyan); }
.mv-km { display: block; color: var(--muted); font-size: .76rem; margin-top: 2px; }
.mv-empty { text-align: center; color: var(--muted); padding: 36px 14px !important; }
.mv-pos { position: relative; white-space: nowrap; }
.mv-actions { text-align: right; white-space: nowrap; }
.mv-actions .mv-ghost { margin-left: 6px; }

/* chips */
.mv-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.mv-genre { font-size: .7rem; padding: 3px 8px; border: 1px solid var(--line); color: #c9c5e6; background: rgba(255,255,255,.04); white-space: nowrap; }
.mv-genre-more { color: #67e8f9; }

/* status pill + menu */
.mv-status {
  display: inline-flex; align-items: center; gap: 7px; font-size: .72rem; font-weight: 700; padding: 5px 10px;
  background: rgba(255,255,255,.04); border: 1px solid var(--line); color: #fff; letter-spacing: .03em; transition: border-color .15s;
}
.mv-status:hover { border-color: var(--cyan); }
.mv-status i, .mv-menu i, .mv-seg i { width: 8px; height: 8px; display: inline-block; background: #777; }
.mv-s-now i, i.mv-s-now { background: var(--red); box-shadow: 0 0 8px var(--red); }
.mv-s-soon i, i.mv-s-soon { background: var(--purple); box-shadow: 0 0 8px var(--purple); }
.mv-s-arch i, i.mv-s-arch { background: #6b6690; }
.mv-menu {
  position: absolute; z-index: 20; top: calc(100% - 6px); left: 14px; min-width: 170px; background: #0f0a1d;
  border: 1px solid var(--cyan); box-shadow: 0 12px 30px rgba(0,0,0,.6); padding: 4px;
}
.mv-menu button { width: 100%; display: flex; align-items: center; gap: 9px; background: none; border: 0; color: #dcd8f5; font-size: .82rem; padding: 9px 10px; text-align: left; }
.mv-menu button:hover { background: rgba(0,240,255,.1); }
.mv-menu-on { color: #fff !important; font-weight: 700; }

/* buttons */
.mv-ghost {
  display: inline-flex; align-items: center; gap: 6px; background: rgba(255,255,255,.05); color: #e6e3ff;
  border: 1px solid var(--line); padding: 7px 12px; font-size: .78rem; font-weight: 600; transition: all .15s;
}
.mv-ghost:hover { border-color: var(--cyan); color: #fff; background: rgba(0,240,255,.08); }
.mv-ghost:disabled { opacity: .5; cursor: default; }
.mv-more { display: block; margin: 14px auto 0; background: none; border: 1px solid var(--line); color: #67e8f9; padding: 9px 20px; font-size: .82rem; font-weight: 600; }
.mv-more:hover { border-color: var(--cyan); }

/* toast */
.mv-toast {
  position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%); z-index: 90; display: flex; align-items: center; gap: 14px;
  background: #0f0a1d; border: 1px solid var(--cyan); padding: 11px 14px 11px 18px; font-size: .86rem; max-width: calc(100vw - 32px);
  box-shadow: 0 10px 40px rgba(0,0,0,.6), 0 0 18px rgba(0,240,255,.25); animation: mv-up .25s ease;
}
.mv-toast-bad { border-color: var(--red); box-shadow: 0 10px 40px rgba(0,0,0,.6), 0 0 18px rgba(255,0,60,.35); }
.mv-toast button { background: none; border: 0; color: var(--cyan); font-weight: 800; font-size: .82rem; letter-spacing: .05em; text-transform: uppercase; }
.mv-toast .mv-toast-x { color: var(--muted); padding: 2px; display: grid; place-items: center; }
@keyframes mv-up { from { opacity: 0; transform: translate(-50%, 14px); } }

/* ---------------- slide-over ---------------- */
.mv-overlay {
  position: fixed; inset: 0; z-index: 80; background: rgba(3,2,8,.74); backdrop-filter: blur(3px);
  display: flex; justify-content: flex-end; animation: mv-fade .2s ease;
}
@keyframes mv-fade { from { opacity: 0; } }
.mv-panel {
  width: min(860px, 100vw); height: 100%; display: flex; flex-direction: column;
  background: linear-gradient(160deg, #0a0712, #130a22); border-left: 1px solid var(--cyan);
  box-shadow: -20px 0 60px rgba(0,0,0,.6), -2px 0 24px rgba(0,240,255,.15); animation: mv-slide .28s cubic-bezier(.2,.8,.2,1);
}
@keyframes mv-slide { from { transform: translateX(40px); opacity: 0; } }
.mv-ph { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; padding: 22px 26px 16px; border-bottom: 1px solid var(--line); }
.mv-ph h2 { font-size: 1.5rem; font-weight: 800; line-height: 1.2; margin-top: 6px; }
.mv-eyebrow { display: flex; align-items: center; gap: 8px; font-family: ui-monospace, Menlo, monospace; font-size: 11px; letter-spacing: .25em; color: #67e8f9; }
.mv-eyebrow i { width: 8px; height: 8px; background: var(--red); display: inline-block; animation: mv-blink 1.2s steps(2) infinite; }
@keyframes mv-blink { 50% { opacity: .25; } }
.mv-x {
  flex: none; width: 40px; height: 40px; display: grid; place-items: center; background: rgba(255,255,255,.05);
  border: 1px solid var(--line); color: #fff; transition: all .15s;
  clip-path: polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 8px 100%, 0 calc(100% - 8px));
}
.mv-x:hover { background: var(--red); border-color: var(--red); transform: rotate(90deg); }

.mv-pb { flex: 1; overflow-y: auto; padding: 22px 26px; }
.mv-grid { display: grid; grid-template-columns: 240px 1fr; gap: 26px; }
.mv-media { display: flex; flex-direction: column; gap: 22px; }
.mv-fields { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.mv-row4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }

.mv-fld { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.mv-lbl { font-size: .74rem; color: var(--muted); letter-spacing: .05em; font-weight: 600; }
.mv-lbl b { color: var(--red); }
.mv-ferr { color: #ff6b81; font-size: .74rem; }

/* upload box */
.mv-img { display: flex; flex-direction: column; gap: 8px; }
.mv-img-top { display: flex; justify-content: space-between; align-items: baseline; }
.mv-hint { font-family: ui-monospace, Menlo, monospace; font-size: .66rem; color: #67e8f9; letter-spacing: .15em; }
.mv-drop {
  position: relative; width: 100%; overflow: hidden; display: grid; place-items: center; cursor: pointer; outline: none;
  background: rgba(8,6,16,.85); border: 1px dashed #4b3d85; transition: border-color .15s, background .15s;
}
.mv-drop:hover, .mv-drop:focus-visible { border-color: var(--cyan); }
.mv-over { border-color: var(--cyan); background: rgba(0,240,255,.08); border-style: solid; }
.mv-has { border-style: solid; border-color: var(--line); }
.mv-drop img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.mv-drop-empty { text-align: center; color: #8f8ab8; padding: 10px; display: flex; flex-direction: column; align-items: center; gap: 8px; }
.mv-drop-empty p { font-size: .76rem; line-height: 1.4; }
.mv-drop-bar { position: absolute; left: 0; right: 0; bottom: 0; display: flex; gap: 6px; padding: 8px; background: linear-gradient(to top, rgba(0,0,0,.85), transparent); opacity: 0; transition: opacity .2s; }
.mv-drop:hover .mv-drop-bar, .mv-drop:focus-within .mv-drop-bar { opacity: 1; }
.mv-drop-bar button { flex: 1; background: rgba(0,0,0,.7); border: 1px solid rgba(255,255,255,.25); color: #fff; font-size: .72rem; font-weight: 700; padding: 6px; }
.mv-drop-bar button:hover { background: var(--red); border-color: var(--red); }
.mv-busy { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(3,2,8,.7); color: var(--cyan); }
.mv-link { align-self: flex-start; background: none; border: 0; padding: 0; color: var(--cyan); font-size: .76rem; font-weight: 600; }
.mv-link:hover { color: #fff; }

/* status segmented + genres */
.mv-seg { display: flex; flex-wrap: wrap; gap: 8px; }
.mv-seg button {
  display: inline-flex; align-items: center; gap: 8px; background: rgba(255,255,255,.04); color: #cfcbea;
  border: 1px solid var(--line); padding: 9px 14px; font-size: .8rem; font-weight: 700; transition: all .15s;
}
.mv-seg button:hover { border-color: var(--cyan); }
.mv-seg button.mv-seg-on { color: #fff; background: rgba(0,240,255,.1); border-color: var(--cyan); box-shadow: 0 0 14px rgba(0,240,255,.25); }
.mv-chips-lg { gap: 8px; }
.mv-gbtn { background: rgba(255,255,255,.04); border: 1px solid var(--line); color: #c9c5e6; font-size: .78rem; padding: 6px 12px; transition: all .15s; }
.mv-gbtn:hover { border-color: var(--cyan); color: #fff; }
.mv-gbtn-on { background: var(--red); border-color: var(--red); color: #fff; }

/* footer */
.mv-pf {
  display: flex; align-items: center; gap: 10px; padding: 14px 26px; border-top: 1px solid var(--line);
  background: rgba(8,6,16,.95);
}
.mv-fgap { flex: 1; }
.mv-ask { font-size: .84rem; color: #ffd4dc; }
.mv-save {
  display: inline-flex; align-items: center; gap: 8px; background: var(--red); color: #fff; border: 0; font-weight: 800; font-size: .88rem; padding: 11px 24px;
  clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 10px 100%, 0 calc(100% - 10px)); transition: background .15s, color .15s;
}
.mv-save:hover { background: var(--cyan); color: #06040c; }
.mv-save:disabled { opacity: .6; cursor: default; }
.mv-danger, .mv-danger-o {
  display: inline-flex; align-items: center; gap: 6px; font-size: .8rem; font-weight: 700; padding: 9px 16px; transition: all .15s;
}
.mv-danger { background: var(--red); border: 1px solid var(--red); color: #fff; }
.mv-danger:hover { background: #ff2a58; }
.mv-danger-o { background: none; border: 1px solid rgba(255,0,60,.5); color: #ff6b81; }
.mv-danger-o:hover { background: rgba(255,0,60,.12); border-color: var(--red); }

/* responsive */
@media (max-width: 760px) {
  .mv-hide-sm { display: none; }
  .mv-grid { grid-template-columns: 1fr; }
  .mv-media { flex-direction: row; gap: 14px; }
  .mv-media .mv-img { flex: 1; }
  .mv-row4 { grid-template-columns: repeat(2, 1fr); }
  .mv-ph, .mv-pb, .mv-pf { padding-left: 16px; padding-right: 16px; }
}
@media (prefers-reduced-motion: reduce) {
  .mv-panel, .mv-overlay, .mv-toast, .mv-eyebrow i, .mv-spinner { animation: none !important; }
  .mv * { transition: none !important; }
}
`;