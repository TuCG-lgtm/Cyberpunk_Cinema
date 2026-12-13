// src/assets/Detailpage/MovieDetail.jsx
// Redesigned movie page: showtime picker, cleaner hero, trailer pop-up, section tabs,
// review summary and "More like this". Same API calls as before.
// Self-contained styles (prefix `md-`).

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useParams, Link, useNavigate } from "react-router-dom";
import { Play, Heart, Star, Clock, Loader2, Ticket, X } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { MoviesAPI, FavoritesAPI } from "../../api/client";

const pad2 = (n) => String(n).padStart(2, "0");
const isoOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const money = (n) => `$${Number(n || 0).toFixed(2)}`;

// morning / afternoon / evening / night
const bandOf = (time) => {
  const h = Number(String(time).slice(0, 2));
  if (h < 5) return "night";
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  if (h < 21) return "evening";
  return "night";
};

// seats left -> colour. These numbers are fixed because the server does not send hall capacity.
const seatTone = (n) => (n <= 0 ? "out" : n <= 10 ? "low" : n <= 29 ? "mid" : "ok");

const scrollToId = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

function Head({ tag, title }) {
  return (
    <div className="md-head">
      <p className="md-eyebrow"><i />{"// "}{tag}</p>
      <h2 className="md-title">{title}</h2>
      <span className="md-rule" />
    </div>
  );
}

function Chips({ label, options, value, onChange }) {
  return (
    <div className="md-chiprow">
      <span className="md-chiplbl">{label}</span>
      <div className="md-chips">
        {options.map(([k, text]) => (
          <button key={k} type="button" className={value === k ? "md-chip-on" : ""} onClick={() => onChange(k)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

function MovieDetail() {
  const { id } = useParams();
  const { t, isKhmer } = useLanguage();
  const { user, isManager } = useAuth();
  const navigate = useNavigate();

  const [m, setM] = useState(null);
  const [error, setError] = useState("");
  const [isFavorite, setIsFavorite] = useState(false);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [reviewMsg, setReviewMsg] = useState("");
  const [related, setRelated] = useState([]);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [dateSel, setDateSel] = useState(null);
  const [fFormat, setFFormat] = useState("ALL");
  const [fCinema, setFCinema] = useState("ALL");
  const [fTime, setFTime] = useState("ALL");
  const [picked, setPicked] = useState(null);

  const load = () =>
    MoviesAPI.get(id)
      .then(setM)
      .catch((e) => setError(e.message));

  // new movie: reset the picker and load it
  useEffect(() => {
    setError("");
    setDateSel(null);
    setFFormat("ALL");
    setFCinema("ALL");
    setFTime("ALL");
    setPicked(null);
    setTrailerOpen(false);
    setStars(0);
    setComment("");
    setReviewMsg("");
    window.scrollTo(0, 0);
    load();
  }, [id]);

  // is this movie already a favorite?
  useEffect(() => {
    if (!user) {
      setIsFavorite(false);
      return;
    }
    FavoritesAPI.list()
      .then((favs) => setIsFavorite(favs.some((f) => f.id === parseInt(id))))
      .catch(() => {});
  }, [user, id]);

  // "More like this": same first genre, now showing
  useEffect(() => {
    if (!m || !m.genres || !m.genres.length) {
      setRelated([]);
      return;
    }
    let alive = true;
    MoviesAPI.list({ genre: m.genres[0], status: "NOW_SHOWING" })
      .then((list) => {
        if (alive) setRelated(list.filter((x) => x.id !== m.id && x.poster).slice(0, 6));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [m && m.id]);

  // trailer pop-up: Esc closes, page behind stops scrolling
  useEffect(() => {
    if (!trailerOpen) return;
    const onKey = (e) => e.key === "Escape" && setTrailerOpen(false);
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [trailerOpen]);

  const toggleFavorite = async () => {
    if (!user) return navigate("/Login");
    try {
      if (isFavorite) await FavoritesAPI.remove(m.id);
      else await FavoritesAPI.add(m.id);
      setIsFavorite(!isFavorite);
      window.dispatchEvent(new Event("favorites-change"));
    } catch (e) {
      alert(e.message);
    }
  };

  const submitReview = async () => {
    if (!user) return navigate("/Login");
    if (!stars) return setReviewMsg(t("Pick a star rating", "សូមជ្រើសពិន្ទុ"));
    try {
      await MoviesAPI.addReview(m.id, stars, comment);
      setReviewMsg(t("Thanks for your review!", "អរគុណសម្រាប់មតិ!"));
      setComment("");
      load();
    } catch (e) {
      setReviewMsg(e.message);
    }
  };

  /* ----- showtimes: only upcoming, sorted ----- */
  const upcoming = useMemo(() => {
    const list = (m && m.showtimes) || [];
    const now = new Date();
    const today = isoOf(now);
    const hm = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
    return list
      .map((s) => ({ ...s, _date: String(s.show_date).slice(0, 10), _time: String(s.start_time).slice(0, 5) }))
      .filter((s) => s._date > today || (s._date === today && s._time > hm))
      .sort((a, b) => (a._date + a._time).localeCompare(b._date + b._time));
  }, [m]);

  const dates = useMemo(() => [...new Set(upcoming.map((s) => s._date))].sort(), [upcoming]);
  const activeDate = dates.includes(dateSel) ? dateSel : dates[0] || null;
  const formats = useMemo(() => [...new Set(upcoming.map((s) => s.screen_type || "2D"))], [upcoming]);
  const cinemas = useMemo(() => [...new Set(upcoming.map((s) => s.cinema))], [upcoming]);

  const shown = useMemo(
    () =>
      upcoming.filter(
        (s) =>
          s._date === activeDate &&
          (fFormat === "ALL" || (s.screen_type || "2D") === fFormat) &&
          (fCinema === "ALL" || s.cinema === fCinema) &&
          (fTime === "ALL" || bandOf(s._time) === fTime)
      ),
    [upcoming, activeDate, fFormat, fCinema, fTime]
  );

  const groups = useMemo(() => {
    const map = new Map();
    shown.forEach((s) => {
      if (!map.has(s.cinema)) map.set(s.cinema, { cinema: s.cinema, city: s.city, list: [] });
      map.get(s.cinema).list.push(s);
    });
    return [...map.values()];
  }, [shown]);

  const pickedShow = shown.find((s) => s.showtime_id === picked) || null;
  const nextShow = upcoming[0] || null;
  const hasFilters = fFormat !== "ALL" || fCinema !== "ALL" || fTime !== "ALL";
  const clearFilters = () => {
    setFFormat("ALL");
    setFCinema("ALL");
    setFTime("ALL");
  };

  /* ----- date helpers ----- */
  const loc = isKhmer ? "km-KH" : "en-US";
  const todayISO = isoOf(new Date());
  const tomorrowISO = isoOf(new Date(Date.now() + 86400000));
  const dayShort = (iso) => {
    const [y, mo, d] = iso.split("-").map(Number);
    const dt = new Date(y, mo - 1, d);
    return {
      dow: dt.toLocaleDateString(loc, { weekday: "short" }),
      day: d,
      mon: dt.toLocaleDateString(loc, { month: "short" }),
    };
  };
  const dayWord = (iso) =>
    iso === todayISO ? t("Today", "ថ្ងៃនេះ") : iso === tomorrowISO ? t("Tomorrow", "ថ្ងៃស្អែក") : null;
  const dayLong = (iso) => {
    const w = dayWord(iso);
    if (w) return w;
    const x = dayShort(iso);
    return `${x.dow}, ${x.mon} ${x.day}`;
  };

  const jumpToNext = () => {
    if (!nextShow) return;
    setDateSel(nextShow._date);
    clearFilters();
    setPicked(nextShow.showtime_id);
    scrollToId("showtimes");
  };

  /* ----- render ----- */
  if (error)
    return <h1 className="text-white text-center mt-32">{t("Movie not found!", "រកមិនឃើញភាពយន្ត!")}</h1>;
  if (!m)
    return (
      <div className="md">
        <style>{css}</style>
        <div className="md-spin"><Loader2 className="md-spinner" /></div>
      </div>
    );

  const title = isKhmer && m.titleKm ? m.titleKm : m.title;
  const genreList = (isKhmer && m.genresKm?.filter(Boolean).length ? m.genresKm : m.genres) || [];
  const trailerSrc = m.trailer ? m.trailer + (m.trailer.includes("?") ? "&" : "?") + "autoplay=1" : "";
  const hasRating = m.rating != null && m.rating !== "";
  const tabs = [
    ["showtimes", t("Showtimes", "ម៉ោងចាក់")],
    ["about", t("About", "អំពី")],
    m.trailer ? ["trailer", t("Trailer", "វីដេអូ")] : null,
    ["reviews", t("Reviews", "មតិយោបល់")],
  ].filter(Boolean);

  return (
    <div className={`md ${pickedShow ? "md-has-bar" : ""}`}>
      <style>{css}</style>

      <div className="md-wrap">
        {/* breadcrumb */}
        <div className="md-bread">
          <Link to="/">{t("Home", "ទំព័រដើម")}</Link> <span>&gt;</span>{" "}
          <Link to="/">{t("Movies", "ភាពយន្ត")}</Link> <span>&gt;</span>{" "}
          <b>{title}</b>
        </div>

        {/* ===== hero ===== */}
        <section className="md-frame md-hero">
          <div className="md-hero-in" style={m.banner ? { backgroundImage: `url(${m.banner})` } : undefined}>
            <div className="md-hero-shade" />
            <div className="md-hero-body">
              <img className="md-poster" src={m.poster} alt={title} />

              <div className="md-hero-text">
                {m.status && (
                  <span className={`md-status md-st-${m.status}`}>
                    {m.status === "NOW_SHOWING"
                      ? t("NOW SHOWING", "កំពុងចាក់បញ្ចាំង")
                      : m.status === "COMING_SOON"
                      ? t("COMING SOON", "នឹងមកដល់ឆាប់ៗ")
                      : t("ARCHIVED", "ប័ណ្ណសារ")}
                  </span>
                )}

                <h1>{title}</h1>
                {isKhmer && m.titleKm && <p className="md-alt">{m.title}</p>}
                {m.tagline && <p className="md-tagline">“{m.tagline}”</p>}

                <div className="md-meta">
                  {m.releaseYear && <span>{m.releaseYear}</span>}
                  {m.runtime && (
                    <span>
                      <Clock size={14} /> {m.runtime}
                    </span>
                  )}
                  {m.language && <span>{m.language}</span>}
                </div>

                {genreList.length > 0 && (
                  <div className="md-genres">
                    {genreList.map((g) => (
                      <span key={g}>{g}</span>
                    ))}
                  </div>
                )}

                <div className="md-ratings">
                  {hasRating && (
                    <span className="md-rate">
                      <Star size={16} className="md-sf" /> <b>{m.rating}</b>/10 <i>{t("Movie rating", "ពិន្ទុភាពយន្ត")}</i>
                    </span>
                  )}
                  <span className="md-rate">
                    {m.avgStars ? (
                      <>
                        <Star size={16} className="md-sf" /> <b>{m.avgStars}</b>/5{" "}
                        <i>
                          {m.reviewCount} {t("customer reviews", "មតិអតិថិជន")}
                        </i>
                      </>
                    ) : (
                      <i>{t("No customer reviews yet", "មិនទាន់មានមតិអតិថិជន")}</i>
                    )}
                  </span>
                </div>

                <div className="md-btns">
                  {upcoming.length > 0 ? (
                    <button className="md-primary" onClick={() => scrollToId("showtimes")}>
                      <Ticket size={18} /> {t("Book Tickets", "កក់សំបុត្រ")}
                    </button>
                  ) : (
                    <span className="md-primary md-primary-off">
                      {m.status === "COMING_SOON" ? t("Coming soon", "នឹងមកដល់ឆាប់ៗ") : t("No showtimes yet", "មិនទាន់មានម៉ោងចាក់")}
                    </span>
                  )}

                  {m.trailer && (
                    <button className="md-ghost" onClick={() => setTrailerOpen(true)}>
                      <Play size={16} /> {t("Watch Trailer", "មើលវីដេអូ")}
                    </button>
                  )}

                  <button
                    className={`md-fav ${isFavorite ? "md-fav-on" : ""}`}
                    onClick={toggleFavorite}
                    aria-label={isFavorite ? t("Remove from favorites", "ដកចេញពីចំណូលចិត្ត") : t("Add to favorites", "បន្ថែមទៅចំណូលចិត្ត")}
                    title={isFavorite ? t("Favorited", "បានចូលចិត្ត") : t("Favorite", "ចូលចិត្ត")}
                  >
                    <Heart size={18} fill={isFavorite ? "currentColor" : "none"} />
                    <span>{isFavorite ? t("Favorited", "បានចូលចិត្ត") : t("Favorite", "ចូលចិត្ត")}</span>
                  </button>
                </div>

                {nextShow && (
                  <button className="md-next" onClick={jumpToNext}>
                    <i />
                    <span>
                      {t("Next show", "ម៉ោងបន្ទាប់")}: <b>{dayLong(nextShow._date)} {nextShow._time}</b> · {nextShow.cinema} ·{" "}
                      {t("from", "ចាប់ពី")} {money(nextShow.base_price)}
                    </span>
                    <em>→</em>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* section tabs */}
        <nav className="md-tabs">
          {tabs.map(([k, label]) => (
            <button key={k} onClick={() => scrollToId(k)}>
              {label}
            </button>
          ))}
        </nav>

        {/* ===== showtimes ===== */}
        <section id="showtimes" className="md-sec">
          <Head tag={t("SHOWTIMES", "ម៉ោងចាក់")} title={t("Pick a showtime", "ជ្រើសរើសម៉ោងចាក់")} />

          {(m.showtimes || []).length === 0 ? (
            <div className="md-empty">
              <p>{t("No showtimes scheduled yet.", "មិនទាន់មានម៉ោងចាក់ទេ។")}</p>
              <span>{t("Check back soon, or add this movie to your favorites.", "សូមត្រឡប់មកវិញឆាប់ៗ ឬបន្ថែមទៅចំណូលចិត្ត។")}</span>
            </div>
          ) : upcoming.length === 0 ? (
            <div className="md-empty">
              <p>{t("No upcoming showtimes.", "មិនមានម៉ោងចាក់ខាងមុខទេ។")}</p>
              <span>{t("All scheduled showtimes have already passed.", "ម៉ោងចាក់ទាំងអស់បានកន្លងផុតហើយ។")}</span>
            </div>
          ) : (
            <>
              {/* date chips */}
              <div className="md-dates">
                {dates.map((d) => {
                  const x = dayShort(d);
                  const w = dayWord(d);
                  return (
                    <button key={d} className={`md-date ${d === activeDate ? "md-date-on" : ""}`} onClick={() => setDateSel(d)}>
                      <small>{w || x.dow}</small>
                      <b>{x.day}</b>
                      <small>{x.mon}</small>
                    </button>
                  );
                })}
              </div>

              {/* filters */}
              <div className="md-filters">
                {formats.length > 1 && (
                  <Chips
                    label={t("Format", "ទ្រង់ទ្រាយ")}
                    value={fFormat}
                    onChange={setFFormat}
                    options={[["ALL", t("All", "ទាំងអស់")], ...formats.map((f) => [f, f])]}
                  />
                )}
                {cinemas.length > 1 && (
                  <Chips
                    label={t("Cinema", "រោងកុន")}
                    value={fCinema}
                    onChange={setFCinema}
                    options={[["ALL", t("All", "ទាំងអស់")], ...cinemas.map((c) => [c, c])]}
                  />
                )}
                <Chips
                  label={t("Time", "ពេលវេលា")}
                  value={fTime}
                  onChange={setFTime}
                  options={[
                    ["ALL", t("Any", "ណាក៏បាន")],
                    ["morning", t("Morning", "ព្រឹក")],
                    ["afternoon", t("Afternoon", "រសៀល")],
                    ["evening", t("Evening", "ល្ងាច")],
                    ["night", t("Night", "យប់")],
                  ]}
                />
                {hasFilters && (
                  <button className="md-clear" onClick={clearFilters}>
                    {t("Clear filters", "លុបតម្រង")}
                  </button>
                )}
              </div>

              {/* groups by cinema */}
              {groups.length === 0 ? (
                <div className="md-empty">
                  <p>{t("No showtimes match these filters.", "គ្មានម៉ោងចាក់ត្រូវនឹងតម្រងទេ។")}</p>
                  {hasFilters && (
                    <button className="md-ghost" onClick={clearFilters}>
                      {t("Clear filters", "លុបតម្រង")}
                    </button>
                  )}
                </div>
              ) : (
                <div className="md-groups">
                  {groups.map((g) => (
                    <div key={g.cinema} className="md-group md-frame">
                      <div className="md-group-in md-frame-in">
                        <div className="md-grouph">
                          <b>{g.cinema}</b>
                          <span>{g.city}</span>
                        </div>
                        <div className="md-times">
                          {g.list.map((s) => {
                            const n = Number(s.seats_left);
                            const tone = seatTone(n);
                            const fmt = s.screen_type || "2D";
                            return (
                              <button
                                key={s.showtime_id}
                                type="button"
                                disabled={tone === "out"}
                                aria-pressed={picked === s.showtime_id}
                                onClick={() => setPicked(s.showtime_id)}
                                className={`md-time md-${tone} ${picked === s.showtime_id ? "md-time-on" : ""}`}
                              >
                                <b>{s._time}</b>
                                <span className={`md-fmt md-fmt-${fmt}`}>{fmt}</span>
                                <small>
                                  {tone === "out"
                                    ? t("Sold out", "អស់ហើយ")
                                    : tone === "low"
                                    ? `${n} ${t("left · almost full", "នៅសល់ · ជិតពេញ")}`
                                    : `${n} ${t("left", "នៅសល់")}`}
                                </small>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </section>

        {/* ===== about ===== */}
        <section id="about" className="md-sec">
          <Head tag={t("ABOUT", "អំពី")} title={t("Overview", "សេចក្តីសង្ខេប")} />
          <p className="md-overview">{m.overview}</p>
          <div className="md-details">
            {m.language && (
              <p><b>{t("Language", "ភាសា")}</b><span>{m.language}</span></p>
            )}
            {m.releaseDate && (
              <p><b>{t("Release Date", "ថ្ងៃចេញ")}</b><span>{String(m.releaseDate).replace(/^(\d{4}-\d{2}-\d{2})T.*$/, "$1")}</span></p>
            )}
            {m.production && (
              <p><b>{t("Production", "ផលិតកម្ម")}</b><span>{m.production}</span></p>
            )}
            {m.basePrice != null && (
              <p><b>{t("Ticket from", "តម្លៃសំបុត្រ")}</b><span>{money(m.basePrice)}</span></p>
            )}
          </div>
        </section>

        {/* ===== trailer ===== */}
        {m.trailer && (
          <section id="trailer" className="md-sec">
            <Head tag={t("TRAILER", "វីដេអូ")} title={t("Watch the trailer", "មើលវីដេអូខ្លី")} />
            <button className="md-tcard md-frame" onClick={() => setTrailerOpen(true)} aria-label={t("Watch Trailer", "មើលវីដេអូ")}>
              <span className="md-frame-in md-tcard-in" style={m.banner || m.poster ? { backgroundImage: `url(${m.banner || m.poster})` } : undefined}>
                <span className="md-tshade" />
                <span className="md-tplay"><Play size={30} /></span>
              </span>
            </button>
          </section>
        )}

        {/* ===== reviews ===== */}
        <section id="reviews" className="md-sec">
          <Head tag={t("REVIEWS", "មតិយោបល់")} title={`${t("Reviews", "មតិយោបល់")}${m.reviewCount > 0 ? ` (${m.reviewCount})` : ""}`} />

          <div className="md-rvgrid">
            <div className="md-rvleft">
              <div className="md-rvsum">
                <strong>{m.avgStars || "–"}</strong>
                <div>
                  <div className="md-stars">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star key={n} size={16} className={n <= Math.round(m.avgStars || 0) ? "md-sf" : "md-se"} />
                    ))}
                  </div>
                  <span>
                    {m.reviewCount || 0} {t("customer reviews", "មតិអតិថិជន")}
                  </span>
                </div>
              </div>

              <div className="md-form">
                <p className="md-formh">{t("Write a review", "សរសេរមតិ")}</p>
                <div className="md-pick">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" onClick={() => setStars(n)} aria-label={`${n} stars`}>
                      <Star size={26} className={n <= stars ? "md-sf" : "md-se"} />
                    </button>
                  ))}
                </div>
                <textarea
                  className="md-input"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={t("Share what you thought…", "សរសេរមតិរបស់អ្នក…")}
                  rows={3}
                />
                <div className="md-formrow">
                  <button className="md-primary" onClick={submitReview}>
                    {t("Post review", "ផ្ញើមតិ")}
                  </button>
                  {reviewMsg && <span>{reviewMsg}</span>}
                </div>
              </div>
            </div>

            <div className="md-rvlist">
              {m.reviews.length === 0 && (
                <p className="md-muted">{t("No reviews yet — be the first.", "មិនទាន់មានមតិ — សរសេរមុនគេ។")}</p>
              )}
              {m.reviews.map((r, i) => (
                <div key={i} className="md-review">
                  <div className="md-reviewh">
                    <b>{r.username}</b>
                    <span>
                      {r.stars} <Star size={12} className="md-sf" />
                    </span>
                  </div>
                  {r.comment && <p>{r.comment}</p>}
                  {r.created_at && <small>{String(r.created_at).slice(0, 10)}</small>}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ===== more like this ===== */}
        {related.length > 0 && (
          <section className="md-sec">
            <Head tag={t("MORE LIKE THIS", "ស្រដៀងគ្នា")} title={t("You might also like", "អ្នកប្រហែលចូលចិត្ត")} />
            <div className="md-rel">
              {related.map((r) => (
                <Link key={r.id} to={`/Detail/${r.id}`} className="md-relcard md-frame">
                  <span className="md-frame-in">
                    <img src={r.poster} alt={r.title} loading="lazy" />
                    <span className="md-relinfo">
                      <b>{isKhmer && r.titleKm ? r.titleKm : r.title}</b>
                      {r.rating != null && r.rating !== "" && (
                        <small>
                          <Star size={12} className="md-sf" /> {r.rating}
                        </small>
                      )}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* ===== selected showtime bar ===== */}
      {pickedShow && (
        <div className="md-bar">
          <div className="md-bar-info">
            <b>
              {pickedShow._time} · {dayLong(pickedShow._date)}
            </b>
            <span>
              {pickedShow.cinema} · {pickedShow.hall_name} · {t("Floor", "ជាន់")} {pickedShow.floor} · {pickedShow.screen_type || "2D"} ·{" "}
              {t("from", "ចាប់ពី")} {money(pickedShow.base_price)} · {pickedShow.seats_left} {t("seats left", "កៅអីនៅសល់")}
            </span>
          </div>
          <button className="md-bar-x" onClick={() => setPicked(null)} aria-label={t("Clear", "លុប")}>
            <X size={16} />
          </button>
          {isManager ? (
            <span className="md-primary" style={{ opacity: 0.55, cursor: "not-allowed" }} title={t("Managers can't book tickets", "អ្នកគ្រប់គ្រងមិនអាចកក់សំបុត្របានទេ")}>
              {t("Customers only", "សម្រាប់អតិថិជន")}
            </span>
          ) : (
            <Link className="md-primary" to={`/booking/${pickedShow.showtime_id}`}>
              {t("Choose seats", "ជ្រើសកៅអី")} →
            </Link>
          )}
        </div>
      )}

      {/* ===== trailer pop-up (drawn on document.body so it sits above the navbar) ===== */}
      {trailerOpen &&
        m.trailer &&
        createPortal(
          <div className="md-modal" onMouseDown={(e) => e.target === e.currentTarget && setTrailerOpen(false)}>
            <button className="md-modal-x" onClick={() => setTrailerOpen(false)} aria-label={t("Close", "បិទ")}>
              <X size={22} />
            </button>
            <div className="md-modal-box" role="dialog" aria-modal="true">
              <div className="md-video">
                <iframe src={trailerSrc} title="Trailer" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

export default MovieDetail;

/* ============================================================
   Styles
   ============================================================ */
const css = `
.md { --cyan:#00f0ff; --red:#ff003c; --yellow:#fde047; --purple:#a21cf5; --line:#2a1f4d; --muted:#a7a3c9;
  position:relative; isolation:isolate; min-height:100vh; color:#fff; font-family:inherit; background:#05030a; overflow-x:clip;
  padding:84px 16px 64px; }
@media (min-width:768px) { .md { padding:152px 24px 72px; } }
.md-has-bar { padding-bottom:130px; }
.md *, .md *::before, .md *::after { box-sizing:border-box; }
.md h1, .md h2, .md p { margin:0; }
.md button { font-family:inherit; cursor:pointer; }
.md::before { content:""; position:absolute; inset:0; z-index:-1; pointer-events:none;
  background:
    radial-gradient(800px 460px at 12% 0%, rgba(0,240,255,.11), transparent 62%),
    radial-gradient(900px 520px at 92% 18%, rgba(255,0,60,.16), transparent 62%),
    linear-gradient(rgba(255,0,60,.06) 1px, transparent 1px) 0 0/50px 50px,
    linear-gradient(90deg, rgba(0,240,255,.05) 1px, transparent 1px) 0 0/50px 50px; }
.md-wrap { max-width:1340px; margin:0 auto; }
.md-spin { display:flex; justify-content:center; padding:120px 0; }
.md-spinner { animation:md-spin 1s linear infinite; color:var(--red); width:32px; height:32px; }
@keyframes md-spin { to { transform:rotate(360deg); } }
.md-muted { color:var(--muted); font-size:.9rem; }
.md-sf { color:var(--yellow); fill:var(--yellow); }
.md-se { color:#4b4670; }

/* breadcrumb */
.md-bread { font-size:.8rem; color:var(--muted); margin-bottom:14px; }
.md-bread a { color:var(--muted); text-decoration:none; }
.md-bread a:hover { color:#fff; }
.md-bread b { color:#fff; font-weight:600; }

/* gradient frame */
.md-frame { --cut:14px; position:relative; padding:1px; background:linear-gradient(135deg, rgba(0,240,255,.75), rgba(255,0,60,.75));
  clip-path:polygon(0 0,calc(100% - var(--cut)) 0,100% var(--cut),100% 100%,var(--cut) 100%,0 calc(100% - var(--cut))); }
.md-frame-in { display:block; height:100%; background:linear-gradient(160deg,#0a0712,#12091f);
  clip-path:polygon(0 0,calc(100% - var(--cut)) 0,100% var(--cut),100% 100%,var(--cut) 100%,0 calc(100% - var(--cut))); }

/* hero */
.md-hero { --cut:28px; }
.md-hero-in { position:relative; min-height:440px; display:flex; align-items:flex-end; overflow:hidden; background-color:#0a0712; background-size:cover; background-position:right center;
  clip-path:polygon(0 0,calc(100% - var(--cut)) 0,100% var(--cut),100% 100%,var(--cut) 100%,0 calc(100% - var(--cut))); }
.md-hero-shade { position:absolute; inset:0; background:linear-gradient(90deg,rgba(5,3,10,.97) 0%,rgba(5,3,10,.82) 42%,rgba(5,3,10,.25) 78%,transparent 100%), linear-gradient(to top,rgba(5,3,10,.9),transparent 55%); }
.md-hero-body { position:relative; width:100%; display:flex; align-items:flex-end; gap:28px; padding:36px; }
.md-poster { flex:none; width:190px; aspect-ratio:2/3; object-fit:cover; background:#150d2a; box-shadow:0 12px 40px rgba(0,0,0,.6), 0 0 0 1px rgba(0,240,255,.5); }
.md-hero-text { min-width:0; max-width:680px; display:flex; flex-direction:column; align-items:flex-start; gap:10px; }
.md-hero-text h1 { font-size:clamp(1.8rem,4vw,3rem); font-weight:800; line-height:1.1; }
.md-alt { color:var(--muted); font-size:.9rem; }
.md-tagline { color:#d6d2ef; font-style:italic; font-size:.95rem; }
.md-status { font-family:ui-monospace,Menlo,monospace; font-size:.66rem; letter-spacing:.2em; font-weight:700; padding:4px 10px; clip-path:polygon(0 0,100% 0,calc(100% - 7px) 100%,0 100%); }
.md-st-NOW_SHOWING { background:var(--red); }
.md-st-COMING_SOON { background:var(--purple); }
.md-st-ARCHIVED { background:#4b4670; }
.md-meta { display:flex; flex-wrap:wrap; align-items:center; gap:4px 10px; color:#d6d2ef; font-size:.92rem; }
.md-meta span { display:inline-flex; align-items:center; gap:5px; }
.md-meta span + span::before { content:"•"; color:#6b6690; margin-right:6px; }
.md-genres { display:flex; flex-wrap:wrap; gap:6px; }
.md-genres span { font-size:.74rem; padding:3px 10px; border:1px solid rgba(0,240,255,.45); color:#a5f3fc; background:rgba(0,240,255,.07); }
.md-ratings { display:flex; flex-wrap:wrap; gap:6px 18px; font-size:.9rem; }
.md-rate { display:inline-flex; align-items:center; gap:5px; }
.md-rate b { font-size:1rem; }
.md-rate i { color:var(--muted); font-style:normal; font-size:.78rem; margin-left:2px; }

/* buttons */
.md-btns { display:flex; flex-wrap:wrap; align-items:center; gap:10px; margin-top:6px; }
.md-primary { display:inline-flex; align-items:center; justify-content:center; gap:8px; background:var(--red); color:#fff; border:0; font-weight:800; font-size:.92rem; padding:12px 24px; text-decoration:none; transition:background .15s, color .15s, transform .15s;
  clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,10px 100%,0 calc(100% - 10px)); }
.md-primary:hover:not(.md-primary-off) { background:var(--cyan); color:#06040c; transform:translateY(-2px); }
.md-primary-off { background:#2a2547; color:#b9b5d6; cursor:default; }
.md-ghost { display:inline-flex; align-items:center; gap:8px; background:rgba(0,240,255,.1); color:#a5f3fc; border:1px solid rgba(0,240,255,.6); font-weight:700; font-size:.88rem; padding:11px 18px; transition:all .15s; }
.md-ghost:hover { background:rgba(0,240,255,.2); color:#fff; }
.md-fav { display:inline-flex; align-items:center; gap:8px; background:rgba(255,255,255,.06); color:#e6e3ff; border:1px solid var(--line); font-weight:700; font-size:.85rem; padding:11px 14px; transition:all .15s; }
.md-fav:hover { border-color:var(--red); color:#fff; }
.md-fav-on { background:rgba(255,0,60,.18); border-color:var(--red); color:#ff6b81; }
.md-next { display:flex; align-items:center; gap:10px; margin-top:6px; padding:9px 14px; background:rgba(255,255,255,.05); border:1px solid var(--line); color:#d6d2ef; font-size:.82rem; text-align:left; transition:all .15s; }
.md-next:hover { border-color:var(--cyan); color:#fff; }
.md-next i { width:8px; height:8px; background:#34d399; flex:none; box-shadow:0 0 8px #34d399; }
.md-next b { color:#fff; }
.md-next em { font-style:normal; color:var(--cyan); }

/* tabs */
.md-tabs { display:flex; flex-wrap:wrap; gap:8px; margin:18px 0 6px; }
.md-tabs button { background:rgba(255,255,255,.04); color:#cfcbea; border:1px solid var(--line); padding:8px 16px; font-size:.8rem; font-weight:700; letter-spacing:.04em; text-transform:uppercase; transition:all .15s; }
.md-tabs button:hover { border-color:var(--cyan); color:#fff; }

/* sections */
.md-sec { margin-top:48px; scroll-margin-top:84px; }
@media (min-width:768px) { .md-sec { scroll-margin-top:152px; } }
.md-head { margin-bottom:22px; }
.md-eyebrow { display:flex; align-items:center; gap:8px; font-family:ui-monospace,Menlo,monospace; font-size:11px; letter-spacing:.25em; color:#67e8f9; margin-bottom:6px; }
.md-eyebrow i { width:8px; height:8px; background:var(--red); display:inline-block; animation:md-blink 1.2s steps(2) infinite; }
@keyframes md-blink { 50% { opacity:.25; } }
.md-title { font-size:clamp(1.4rem,3vw,2rem); font-weight:800; line-height:1.15; }
.md-rule { display:block; width:72px; height:3px; margin-top:10px; background:linear-gradient(90deg,var(--cyan),var(--red)); box-shadow:0 0 12px rgba(0,240,255,.6); }

/* empty */
.md-empty { text-align:center; padding:36px 16px; border:1px dashed #4b3d85; background:rgba(255,255,255,.02); display:flex; flex-direction:column; align-items:center; gap:10px; }
.md-empty p { font-weight:700; }
.md-empty span { color:var(--muted); font-size:.86rem; }

/* date chips */
.md-dates { display:flex; gap:10px; overflow-x:auto; padding:2px 2px 12px; scrollbar-width:thin; }
.md-date { flex:none; min-width:76px; display:flex; flex-direction:column; align-items:center; gap:1px; padding:9px 12px; background:rgba(255,255,255,.04); color:#cfcbea; border:1px solid var(--line); transition:all .15s;
  clip-path:polygon(0 0,calc(100% - 8px) 0,100% 8px,100% 100%,8px 100%,0 calc(100% - 8px)); }
.md-date small { font-size:.66rem; letter-spacing:.12em; text-transform:uppercase; font-family:ui-monospace,Menlo,monospace; color:var(--muted); }
.md-date b { font-size:1.45rem; line-height:1.1; }
.md-date:hover { border-color:var(--cyan); }
.md-date-on { background:rgba(255,0,60,.2); border-color:var(--red); color:#fff; box-shadow:0 0 16px rgba(255,0,60,.35); }
.md-date-on small { color:#ffd4dc; }

/* filters */
.md-filters { display:flex; flex-direction:column; gap:10px; margin:6px 0 18px; }
.md-chiprow { display:flex; flex-wrap:wrap; align-items:center; gap:8px 12px; }
.md-chiplbl { width:64px; font-size:.7rem; letter-spacing:.14em; text-transform:uppercase; color:#8f8ab8; font-family:ui-monospace,Menlo,monospace; }
.md-chips { display:flex; flex-wrap:wrap; gap:6px; }
.md-chips button { background:rgba(255,255,255,.04); color:#cfcbea; border:1px solid var(--line); padding:6px 12px; font-size:.78rem; font-weight:700; transition:all .15s; }
.md-chips button:hover { border-color:var(--cyan); color:#fff; }
.md-chips .md-chip-on { background:rgba(0,240,255,.14); border-color:var(--cyan); color:#fff; }
.md-clear { align-self:flex-start; background:none; border:0; padding:0; color:var(--cyan); font-size:.78rem; font-weight:700; }
.md-clear:hover { color:#fff; }

/* cinema groups + times */
.md-groups { display:flex; flex-direction:column; gap:14px; }
.md-group { --cut:14px; }
.md-group-in { padding:16px 18px 18px; }
.md-grouph { display:flex; flex-wrap:wrap; align-items:baseline; gap:4px 12px; margin-bottom:12px; }
.md-grouph b { font-size:1.02rem; }
.md-grouph span { color:var(--muted); font-size:.8rem; }
.md-times { display:flex; flex-wrap:wrap; gap:10px; }
.md-time { display:flex; flex-direction:column; align-items:flex-start; gap:5px; min-width:132px; padding:10px 14px; background:rgba(255,255,255,.04); color:#fff; border:1px solid var(--line); text-align:left; transition:all .15s;
  clip-path:polygon(0 0,calc(100% - 8px) 0,100% 8px,100% 100%,8px 100%,0 calc(100% - 8px)); }
.md-time b { font-size:1.15rem; line-height:1; }
.md-time small { font-size:.7rem; }
.md-ok small { color:#34d399; }
.md-mid small { color:var(--yellow); }
.md-low small { color:#ff6b81; }
.md-out { opacity:.45; cursor:not-allowed; }
.md-time:hover:not(:disabled) { border-color:var(--cyan); transform:translateY(-2px); }
.md-time-on { background:rgba(0,240,255,.16); border-color:var(--cyan); box-shadow:0 0 18px rgba(0,240,255,.35); }
.md-fmt { font-size:.62rem; font-weight:800; letter-spacing:.08em; padding:2px 7px; color:#fff; background:#4b4670; }
.md-fmt-IMAX { background:#2563eb; }
.md-fmt-3D { background:#9333ea; }
.md-fmt-4DX { background:#ea580c; }
.md-fmt-VIP { background:#eab308; color:#111; }

/* about */
.md-overview { color:#d6d2ef; line-height:1.75; max-width:880px; margin-bottom:18px; }
.md-details { display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:10px; max-width:880px; }
.md-details p { display:flex; flex-direction:column; gap:3px; padding:12px 14px; border:1px solid var(--line); background:rgba(255,255,255,.03); }
.md-details b { font-size:.7rem; letter-spacing:.14em; text-transform:uppercase; color:#8f8ab8; font-family:ui-monospace,Menlo,monospace; }

/* trailer */
.md-tcard { display:block; width:min(560px,100%); border:0; cursor:pointer; --cut:20px; }
.md-tcard-in { position:relative; display:block; aspect-ratio:16/9; background-size:cover; background-position:center; background-color:#0a0712; }
.md-tshade { position:absolute; inset:0; background:linear-gradient(to top,rgba(5,3,10,.75),rgba(5,3,10,.15)); }
.md-tplay { position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); width:72px; height:72px; display:grid; place-items:center; background:var(--red); color:#fff; box-shadow:0 0 28px rgba(255,0,60,.7); transition:transform .2s, background .2s; }
.md-tcard:hover .md-tplay { transform:translate(-50%,-50%) scale(1.1); background:var(--cyan); color:#06040c; }
.md-modal { --cyan:#00f0ff; --red:#ff003c; --line:#2a1f4d; position:fixed; inset:0; z-index:2147483000; background:rgba(3,2,8,.92); backdrop-filter:blur(4px); display:grid; place-items:center; padding:64px 16px 24px; animation:md-fade .2s ease; }
.md-modal *, .md-modal *::before, .md-modal *::after { box-sizing:border-box; }
@keyframes md-fade { from { opacity:0; } }
.md-modal-box { width:min(1000px,100%,calc((100vh - 96px) * 1.7778)); }
.md-modal-x { position:absolute; right:16px; top:16px; z-index:1; width:42px; height:42px; display:grid; place-items:center; background:rgba(255,255,255,.1); border:1px solid var(--line); color:#fff; cursor:pointer; transition:all .15s; }
.md-modal-x:hover { background:var(--red); border-color:var(--red); }
.md-video { width:100%; aspect-ratio:16/9; border:1px solid var(--cyan); box-shadow:0 0 40px rgba(0,240,255,.25); background:#000; }
.md-video iframe { width:100%; height:100%; border:0; display:block; }

/* reviews */
.md-rvgrid { display:grid; grid-template-columns:minmax(280px,420px) 1fr; gap:24px; align-items:start; }
.md-rvsum { display:flex; align-items:center; gap:16px; margin-bottom:16px; }
.md-rvsum strong { font-size:3rem; line-height:1; color:var(--yellow); }
.md-rvsum span { font-size:.8rem; color:var(--muted); }
.md-stars { display:flex; gap:2px; margin-bottom:4px; }
.md-form { padding:16px; border:1px solid var(--line); background:linear-gradient(160deg,rgba(10,7,18,.92),rgba(18,9,31,.92)); }
.md-formh { font-weight:700; margin-bottom:10px !important; }
.md-pick { display:flex; gap:4px; margin-bottom:12px; }
.md-pick button { background:none; border:0; padding:2px; }
.md-input { width:100%; background:rgba(8,6,16,.85); color:#fff; font:inherit; font-size:.88rem; border:1px solid var(--line); padding:10px 12px; outline:none; resize:vertical; margin-bottom:12px; }
.md-input:focus { border-color:var(--cyan); box-shadow:0 0 0 1px rgba(0,240,255,.3); }
.md-formrow { display:flex; align-items:center; flex-wrap:wrap; gap:12px; }
.md-formrow span { font-size:.8rem; color:var(--muted); }
.md-rvlist { display:flex; flex-direction:column; gap:10px; }
.md-review { padding:12px 14px; border:1px solid var(--line); background:rgba(255,255,255,.03); }
.md-reviewh { display:flex; justify-content:space-between; align-items:center; margin-bottom:4px; }
.md-reviewh span { display:inline-flex; align-items:center; gap:3px; color:var(--yellow); font-size:.8rem; }
.md-review p { color:#d6d2ef; font-size:.88rem; line-height:1.55; }
.md-review small { display:block; margin-top:6px; color:#6b6690; font-size:.7rem; }

/* more like this */
.md-rel { display:grid; grid-template-columns:repeat(auto-fill,minmax(150px,1fr)); gap:16px; }
.md-relcard { --cut:12px; display:block; color:#fff; text-decoration:none; transition:transform .2s; }
.md-relcard:hover { transform:translateY(-6px); }
.md-relcard img { width:100%; aspect-ratio:2/3; object-fit:cover; display:block; }
.md-relinfo { display:flex; flex-direction:column; gap:3px; padding:9px 10px 11px; }
.md-relinfo b { font-size:.82rem; line-height:1.25; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
.md-relinfo small { display:inline-flex; align-items:center; gap:4px; color:var(--yellow); font-size:.74rem; }

/* selected showtime bar */
.md-bar { position:fixed; left:0; right:0; bottom:0; z-index:60; display:flex; align-items:center; flex-wrap:wrap; gap:10px 14px; padding:12px 24px calc(12px + env(safe-area-inset-bottom, 0px)); background:rgba(8,6,16,.96); border-top:1px solid var(--cyan); box-shadow:0 -10px 40px rgba(0,0,0,.6), 0 -2px 24px rgba(0,240,255,.15); backdrop-filter:blur(6px); animation:md-barup .25s ease; }
@keyframes md-barup { from { transform:translateY(100%); } }
.md-bar-info { flex:1; min-width:220px; display:flex; flex-direction:column; gap:3px; }
.md-bar-info b { font-size:1rem; }
.md-bar-info span { font-size:.76rem; color:var(--muted); line-height:1.4; }
.md-bar-x { width:36px; height:36px; display:grid; place-items:center; background:rgba(255,255,255,.06); border:1px solid var(--line); color:#fff; }
.md-bar-x:hover { background:var(--red); border-color:var(--red); }

/* responsive */
@media (max-width:900px) { .md-rvgrid { grid-template-columns:1fr; } }
@media (max-width:700px) {
  .md-hero-in { min-height:0; }
  .md-hero-body { flex-direction:column; align-items:flex-start; padding:22px 18px; gap:18px; }
  .md-poster { width:130px; }
  .md-hero-shade { background:linear-gradient(to top,rgba(5,3,10,.97) 25%,rgba(5,3,10,.55)); }
  .md-chiplbl { width:100%; }
  .md-time { min-width:calc(50% - 5px); flex:1; }
  .md-bar { padding-left:16px; padding-right:16px; }
  .md-bar .md-primary { flex:1; }
}
@media (prefers-reduced-motion: reduce) { .md-eyebrow i, .md-modal, .md-bar, .md-spinner { animation:none !important; } .md * { transition:none !important; } }
`;
