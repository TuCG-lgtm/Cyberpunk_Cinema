// backend/routes/home-locations.js
//   GET /api/home-locations  public  -> the homepage location cards, or { cards: null } if never edited
//   PUT /api/home-locations  manager -> save the cards ({ cards: null } goes back to the built-in ones)
// Only the homepage section uses this. The Locations page has its own data.
// Stored in site_settings. A photo chosen from the computer is shrunk by the browser and
// saved here as text, so it survives redeploys (files on the server disk may not).

const express = require('express');
const { getDb } = require('../db');
const { auth, managerOnly } = require('../config/auth');

const router = express.Router();
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const PREFIX = 'home_loc.';
const COUNT_KEY = PREFIX + 'count';
const MAX_CARDS = 6;
const LIMITS = { nameEn: 120, nameKm: 120, address: 200, hours: 60, map: 500, photo: 600000 };
const FIELDS = Object.keys(LIMITS);
const PHOTO_RE = /^(\/(?!\/)|https?:\/\/|data:image\/(jpeg|png|webp);base64,)/;
const USE_ORACLE = process.env.USE_ORACLE === 'true';

const keysFor = (i) => FIELDS.map((f) => `${PREFIX}${i}.${f}`);

router.get('/', ah(async (req, res) => {
  const db = getDb();
  const read = db.prepare('SELECT setting_value FROM site_settings WHERE setting_key = ?');
  const count = Number((await read.get(COUNT_KEY))?.setting_value) || 0;
  if (!count) return res.json({ cards: null });
  const keys = Array.from({ length: count }, (_, i) => keysFor(i)).flat();
  const rows = await db
    .prepare(`SELECT setting_key, setting_value FROM site_settings WHERE setting_key IN (${keys.map(() => '?').join(',')})`)
    .all(...keys);
  const map = new Map(rows.map((r) => [r.setting_key, r.setting_value || '']));
  res.json({
    cards: Array.from({ length: count }, (_, i) =>
      Object.fromEntries(FIELDS.map((f) => [f, map.get(`${PREFIX}${i}.${f}`) || '']))
    ),
  });
}));

// checks the list sent by the editor; returns { cards } or { error }
function clean(list) {
  if (!Array.isArray(list) || !list.length || list.length > MAX_CARDS)
    return { error: `Keep between 1 and ${MAX_CARDS} location cards` };
  const cards = [];
  for (const [i, item] of list.entries()) {
    const card = {};
    for (const f of FIELDS) {
      card[f] = String(item?.[f] ?? '').trim();
      if (card[f].length > LIMITS[f])
        return { error: f === 'photo' ? `Card ${i + 1}: the photo is too large` : `Card ${i + 1}: ${f} is too long` };
    }
    if (!card.nameEn) return { error: `Card ${i + 1}: give it a name` };
    if (card.map && !/^https?:\/\//.test(card.map)) return { error: `Card ${i + 1}: the map link must start with https://` };
    if (card.photo && !PHOTO_RE.test(card.photo)) return { error: `Card ${i + 1}: the photo link must start with / or https://` };
    if (USE_ORACLE && card.photo.length > 1000) return { error: `Card ${i + 1}: use a photo link (uploads need Postgres or SQLite)` };
    cards.push(card);
  }
  return { cards };
}

router.put('/', auth, managerOnly, ah(async (req, res) => {
  const reset = req.body?.cards === null;
  const { cards, error } = reset ? { cards: [] } : clean(req.body?.cards);
  if (error) return res.status(400).json({ error });

  const db = getDb();
  await db.prepare('DELETE FROM site_settings WHERE setting_key LIKE ?').run(PREFIX + '%');
  if (!cards.length) return res.json({ ok: true });
  const rows = cards.flatMap((card, i) => FIELDS.filter((f) => card[f]).map((f) => [`${PREFIX}${i}.${f}`, card[f]]));
  rows.push([COUNT_KEY, String(cards.length)]);
  // one statement, so the cards are saved all together or not at all
  // (Oracle has no multi-row VALUES, so it gets one insert per row, the count last)
  const size = USE_ORACLE ? 1 : rows.length;
  for (let at = 0; at < rows.length; at += size) {
    const part = rows.slice(at, at + size);
    await db
      .prepare(`INSERT INTO site_settings (setting_key, setting_value) VALUES ${part.map(() => '(?,?)').join(',')}`)
      .run(...part.flat());
  }
  res.json({ ok: true });
}));

// eslint-disable-next-line no-unused-vars
router.use((err, req, res, next) => {
  console.error('[home-locations route]', err);
  res.status(500).json({ error: 'Something went wrong', detail: err.message });
});

module.exports = router;
