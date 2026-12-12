// backend/routes/home-combos.js
//   GET /api/home-combos   public  -> the homepage "Snacks & Combos" settings + the chosen Food items
//   PUT /api/home-combos   manager -> save the texts and the chosen items (max 3, in order)

const express = require('express');
const { getDb } = require('../db');
const { auth, managerOnly } = require('../config/auth');

const router = express.Router();
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const MAX_CARDS = 3;
const LIMITS = {
  titleEn: 120, titleKm: 120,
  highlightEn: 60, highlightKm: 60,
  textEn: 400, textKm: 400,
  buttonEn: 40, buttonKm: 40,
  buttonLink: 300,
};
const KEYS = Object.keys(LIMITS);
const PREFIX = 'home_combos.';
const IDS_KEY = PREFIX + 'items';
const ALL_KEYS = [...KEYS.map((k) => PREFIX + k), IDS_KEY];

async function readSettings(db) {
  const rows = await db
    .prepare(
      `SELECT setting_key, setting_value FROM site_settings
       WHERE setting_key IN (${ALL_KEYS.map(() => '?').join(',')})`
    )
    .all(...ALL_KEYS);
  const map = {};
  for (const r of rows) map[r.setting_key] = r.setting_value || '';
  const settings = {};
  for (const k of KEYS) settings[k] = map[PREFIX + k] || '';
  const itemIds = (map[IDS_KEY] || '')
    .split(',')
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, MAX_CARDS);
  return { settings, itemIds };
}

// delete + insert works on every database (no portable "upsert")
async function saveKey(db, key, value) {
  await db.prepare('DELETE FROM site_settings WHERE setting_key = ?').run(key);
  if (value) {
    await db.prepare('INSERT INTO site_settings (setting_key, setting_value) VALUES (?,?)').run(key, value);
  }
}

// PUBLIC
router.get('/', ah(async (req, res) => {
  const db = getDb();
  const { settings, itemIds } = await readSettings(db);

  let items = [];
  if (itemIds.length) {
    const rows = await db
      .prepare(
        `SELECT * FROM concessions
         WHERE item_id IN (${itemIds.map(() => '?').join(',')}) AND available = 1`
      )
      .all(...itemIds);
    const byId = new Map(rows.map((r) => [Number(r.item_id), r]));
    items = itemIds
      .map((id) => byId.get(id))
      .filter(Boolean)
      .map((r) => ({
        id: r.item_id,
        name: r.name,
        nameKm: r.name_km,
        size: r.item_size,
        price: r.price,
        image: r.image_url,
        description: r.description,
      }));
  }

  res.json({ configured: itemIds.length > 0, settings, itemIds, items });
}));

// MANAGER
router.put('/', auth, managerOnly, ah(async (req, res) => {
  const b = req.body || {};
  const s = b.settings || {};

  const clean = {};
  for (const k of KEYS) {
    const v = s[k] == null ? '' : String(s[k]).trim();
    if (v.length > LIMITS[k])
      return res.status(400).json({ error: `${k} is too long (max ${LIMITS[k]} characters)` });
    clean[k] = v;
  }
  if (clean.buttonLink && !clean.buttonLink.startsWith('/'))
    return res.status(400).json({ error: 'The button link must be a page on your site and start with /' });

  const ids = Array.isArray(b.itemIds) ? b.itemIds.map(Number) : [];
  if (ids.length > MAX_CARDS)
    return res.status(400).json({ error: `At most ${MAX_CARDS} cards` });
  if (ids.some((n) => !Number.isInteger(n) || n <= 0))
    return res.status(400).json({ error: 'Invalid item' });
  if (new Set(ids).size !== ids.length)
    return res.status(400).json({ error: 'An item can only be added once' });

  const db = getDb();
  for (const k of KEYS) await saveKey(db, PREFIX + k, clean[k]);
  await saveKey(db, IDS_KEY, ids.join(','));
  res.json({ ok: true });
}));

// eslint-disable-next-line no-unused-vars
router.use((err, req, res, next) => {
  console.error('[home-combos route]', err);
  res.status(500).json({ error: 'Something went wrong', detail: err.message });
});

module.exports = router;
