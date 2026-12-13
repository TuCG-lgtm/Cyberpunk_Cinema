// backend/routes/popup.js
//   GET /api/popup   public  -> the homepage popup: { enabled, image, link }
//   PUT /api/popup   manager -> save it (the homepage changes right away)
// Stored in the site_settings table, so no new table is needed.

const express = require('express');
const { getDb } = require('../db');
const { auth, managerOnly } = require('../config/auth');

const router = express.Router();
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const PREFIX = 'home_popup.';
const URL_RE = /^(\/(?!\/)|https?:\/\/)/;
const MAX_URL = 1000; // the settings column size on Oracle

// delete + insert works on every database (no portable "upsert")
async function saveKey(db, key, value) {
  await db.prepare('DELETE FROM site_settings WHERE setting_key = ?').run(key);
  if (value) {
    await db.prepare('INSERT INTO site_settings (setting_key, setting_value) VALUES (?,?)').run(key, value);
  }
}

router.get('/', ah(async (req, res) => {
  const rows = await getDb()
    .prepare('SELECT setting_key, setting_value FROM site_settings WHERE setting_key IN (?,?,?)')
    .all(PREFIX + 'enabled', PREFIX + 'image', PREFIX + 'link');
  const map = {};
  for (const r of rows) map[r.setting_key.slice(PREFIX.length)] = r.setting_value || '';
  res.json({ enabled: map.enabled === '1', image: map.image || '', link: map.link || '' });
}));

router.put('/', auth, managerOnly, ah(async (req, res) => {
  const b = req.body || {};
  const image = String(b.image || '').trim();
  const link = String(b.link || '').trim();
  const enabled = b.enabled === true;

  for (const [value, name] of [[image, 'image link'], [link, 'click link']]) {
    if (value.length > MAX_URL) return res.status(400).json({ error: `The ${name} is too long (max ${MAX_URL} characters)` });
    if (value && !URL_RE.test(value)) return res.status(400).json({ error: `The ${name} must start with / or https://` });
  }
  if (enabled && !image) return res.status(400).json({ error: 'Add an image link before turning the popup on' });

  const db = getDb();
  await saveKey(db, PREFIX + 'image', image);
  await saveKey(db, PREFIX + 'link', link);
  await saveKey(db, PREFIX + 'enabled', enabled ? '1' : '0');
  res.json({ ok: true });
}));

// eslint-disable-next-line no-unused-vars
router.use((err, req, res, next) => {
  console.error('[popup route]', err);
  res.status(500).json({ error: 'Something went wrong', detail: err.message });
});

module.exports = router;
