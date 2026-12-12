// backend/routes/banner.js
//   GET  /api/banner            public  -> slides the homepage should show right now
//   GET  /api/banner/draft      manager -> the slides being edited
//   PUT  /api/banner/draft      manager -> save the edited list (does NOT change the homepage)
//   POST /api/banner/publish    manager -> copy draft -> live (homepage changes now)
//   POST /api/banner/revert     manager -> copy live -> draft (throw away edits)

const express = require('express');
const { getDb } = require('../db');
const { auth, managerOnly } = require('../config/auth');

const router = express.Router();
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const MAX_SLIDES = 10;
const MODES = ['banner', 'poster', 'custom'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const URL_RE = /^(\/|https?:\/\/)/;

const localISO = (d) =>
  d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

/* ---------- reading ---------- */
async function readSet(db, set) {
  return db
    .prepare(
      `SELECT s.slide_id, s.sort_order, s.movie_id, s.image_mode, s.image_url, s.headline, s.subline,
              s.button_label, s.button_link, s.start_date, s.end_date, s.enabled,
              m.title, m.title_km, m.overview, m.poster_url, m.banner_url, m.status
       FROM banner_slides s LEFT JOIN movies m ON m.movie_id = s.movie_id
       WHERE s.slide_set = ?
       ORDER BY s.sort_order`
    )
    .all(set);
}

function resolveImage(r) {
  if (r.image_mode === 'custom' && r.image_url) return r.image_url;
  if (r.image_mode === 'poster') return r.poster_url || r.banner_url || '';
  return r.banner_url || r.poster_url || '';
}

// shape for the manager's editor
function toManager(r) {
  return {
    movieId: r.movie_id,
    imageMode: r.image_mode || 'banner',
    imageUrl: r.image_url || '',
    headline: r.headline || '',
    subline: r.subline || '',
    buttonLabel: r.button_label || '',
    buttonLink: r.button_link || '',
    startDate: r.start_date || '',
    endDate: r.end_date || '',
    enabled: r.enabled == null ? true : Number(r.enabled) !== 0,
    movie: r.title
      ? { id: r.movie_id, title: r.title, titleKm: r.title_km, status: r.status, poster: r.poster_url, banner: r.banner_url, overview: r.overview }
      : null,
  };
}

// shape for the homepage hero: looks like a movie so the existing slider code keeps working
function toPublic(r) {
  const img = resolveImage(r);
  return {
    id: r.movie_id,
    title: r.headline || r.title,
    titleKm: r.headline ? null : r.title_km,
    overview: r.subline || r.overview,
    banner: img,
    poster: img,
    buttonLabel: r.button_label || null,
    link: r.button_link || null,
  };
}

const sig = (rows) =>
  JSON.stringify(
    rows.map((r) => [
      r.movie_id, r.image_mode, r.image_url || '', r.headline || '', r.subline || '',
      r.button_label || '', r.button_link || '', r.start_date || '', r.end_date || '',
      r.enabled == null ? 1 : Number(r.enabled),
    ])
  );

/* ---------- writing ---------- */
async function insertSlide(db, set, order, v) {
  await db
    .prepare(
      `INSERT INTO banner_slides
       (slide_set, sort_order, movie_id, image_mode, image_url, headline, subline, button_label, button_link, start_date, end_date, enabled)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`
    )
    .run(set, order, v.movie_id, v.image_mode, v.image_url, v.headline, v.subline, v.button_label, v.button_link, v.start_date, v.end_date, v.enabled);
}

async function copySet(db, from, to) {
  const rows = await db
    .prepare(
      `SELECT sort_order, movie_id, image_mode, image_url, headline, subline, button_label, button_link, start_date, end_date, enabled
       FROM banner_slides WHERE slide_set = ? ORDER BY sort_order`
    )
    .all(from);
  await db.prepare('DELETE FROM banner_slides WHERE slide_set = ?').run(to);
  let i = 0;
  for (const r of rows) {
    await insertSlide(db, to, i++, {
      movie_id: r.movie_id, image_mode: r.image_mode, image_url: r.image_url || null,
      headline: r.headline || null, subline: r.subline || null, button_label: r.button_label || null,
      button_link: r.button_link || null, start_date: r.start_date || null, end_date: r.end_date || null,
      enabled: r.enabled == null ? 1 : Number(r.enabled),
    });
  }
}

// checks one slide sent by the editor; returns { value } or { error }
function clean(s, i) {
  const n = i + 1;
  const movieId = Number(s && s.movieId);
  if (!Number.isInteger(movieId) || movieId <= 0) return { error: `Slide ${n}: pick a movie` };
  try {
    const str = (val, max, name) => {
      const x = (val == null ? '' : String(val)).trim();
      if (x.length > max) throw new Error(`Slide ${n}: ${name} is too long (max ${max} characters)`);
      return x || null;
    };
    const v = {
      movie_id: movieId,
      image_mode: MODES.includes(s.imageMode) ? s.imageMode : 'banner',
      image_url: str(s.imageUrl, 1000, 'image address'),
      headline: str(s.headline, 120, 'headline'),
      subline: str(s.subline, 400, 'text'),
      button_label: str(s.buttonLabel, 40, 'button label'),
      button_link: str(s.buttonLink, 300, 'button link'),
      start_date: str(s.startDate, 10, 'start date'),
      end_date: str(s.endDate, 10, 'end date'),
      enabled: s.enabled === false ? 0 : 1,
    };
    if (v.image_mode === 'custom' && !v.image_url) v.image_mode = 'banner';
    if (v.image_url && !URL_RE.test(v.image_url)) throw new Error(`Slide ${n}: the image address must start with / or https://`);
    if (v.button_link && !URL_RE.test(v.button_link)) throw new Error(`Slide ${n}: the button link must start with / or https://`);
    for (const k of ['start_date', 'end_date'])
      if (v[k] && !DATE_RE.test(v[k])) throw new Error(`Slide ${n}: dates must look like 2026-12-31`);
    if (v.start_date && v.end_date && v.start_date > v.end_date)
      throw new Error(`Slide ${n}: the end date is before the start date`);
    return { value: v };
  } catch (e) {
    return { error: e.message };
  }
}

/* ---------- routes ---------- */

// PUBLIC: what the homepage should show right now
router.get('/', ah(async (req, res) => {
  const db = getDb();
  const rows = await readSet(db, 'LIVE');
  const today = localISO(new Date());
  const slides = rows
    .filter(
      (r) =>
        r.title != null &&
        r.status !== 'ARCHIVED' &&
        (r.enabled == null || Number(r.enabled) !== 0) &&
        (!r.start_date || r.start_date <= today) &&
        (!r.end_date || r.end_date >= today)
    )
    .map(toPublic)
    .filter((s) => s.banner);
  res.json({ hasLive: rows.length > 0, slides });
}));

// MANAGER: the draft being edited
router.get('/draft', auth, managerOnly, ah(async (req, res) => {
  const db = getDb();
  const draft = await readSet(db, 'DRAFT');
  const live = await readSet(db, 'LIVE');
  res.json({
    slides: draft.map(toManager),
    hasLive: live.length > 0,
    dirty: sig(draft) !== sig(live),
    maxSlides: MAX_SLIDES,
  });
}));

// MANAGER: save the draft (the homepage does not change)
router.put('/draft', auth, managerOnly, ah(async (req, res) => {
  const list = req.body && req.body.slides;
  if (!Array.isArray(list)) return res.status(400).json({ error: 'slides must be a list' });
  if (list.length > MAX_SLIDES) return res.status(400).json({ error: `At most ${MAX_SLIDES} slides` });

  const cleaned = [];
  const seen = new Set();
  for (let i = 0; i < list.length; i++) {
    const r = clean(list[i], i);
    if (r.error) return res.status(400).json({ error: r.error });
    if (seen.has(r.value.movie_id))
      return res.status(400).json({ error: `Slide ${i + 1}: this movie is already in the banner` });
    seen.add(r.value.movie_id);
    cleaned.push(r.value);
  }

  const db = getDb();
  await db.prepare("DELETE FROM banner_slides WHERE slide_set = 'DRAFT'").run();
  for (let i = 0; i < cleaned.length; i++) await insertSlide(db, 'DRAFT', i, cleaned[i]);
  res.json({ ok: true });
}));

// MANAGER: make the draft live
router.post('/publish', auth, managerOnly, ah(async (req, res) => {
  await copySet(getDb(), 'DRAFT', 'LIVE');
  res.json({ ok: true });
}));

// MANAGER: throw away edits, go back to what is live
router.post('/revert', auth, managerOnly, ah(async (req, res) => {
  await copySet(getDb(), 'LIVE', 'DRAFT');
  res.json({ ok: true });
}));

// eslint-disable-next-line no-unused-vars
router.use((err, req, res, next) => {
  console.error('[banner route]', err);
  res.status(500).json({ error: 'Something went wrong', detail: err.message });
});

module.exports = router;
