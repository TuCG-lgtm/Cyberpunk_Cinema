const express = require('express');
const { getDb } = require('../db');
const { auth, managerOnly } = require('../config/auth');

const router = express.Router();
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const URL_RE = /^https:\/\//;

const num = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

const mapRow = (r) => ({
  id: r.location_id,
  name: [r.name_en || '', r.name_km || ''],
  city: r.city || '',
  address: [r.address_en || '', r.address_km || ''],
  phone: r.phone || '',
  hours: r.hours || '',
  lat: num(r.lat),
  lng: num(r.lng),
  halls: Number(r.halls) || 0,
  features: (r.features || '').split(',').map((s) => s.trim()).filter(Boolean),
  mapUrl: r.map_url || '',
  imageUrl: r.image_url || '',
  enabled: r.enabled == null ? true : Number(r.enabled) !== 0,
  sortOrder: Number(r.sort_order) || 0,
});

function clean(body) {
  const b = body || {};
  const text = (v) => (v == null ? '' : String(v).trim());
  const nameEn = text(b.nameEn);
  if (!nameEn) return { error: 'English name is required' };
  const limits = [
    ['nameEn', 200, 'English name'], ['nameKm', 200, 'Khmer name'], ['city', 80, 'City'],
    ['addressEn', 400, 'English address'], ['addressKm', 400, 'Khmer address'],
    ['phone', 40, 'Phone'], ['hours', 80, 'Opening hours'], ['features', 400, 'Features'],
    ['mapUrl', 1000, 'Map link'], ['imageUrl', 1000, 'Image address'],
  ];
  for (const [k, max, label] of limits) if (text(b[k]).length > max) return { error: `${label} is too long (max ${max} characters)` };
  const latRaw = text(b.lat), lngRaw = text(b.lng);
  let lat = null, lng = null;
  if (latRaw || lngRaw) {
    lat = num(latRaw); lng = num(lngRaw);
    if (lat == null || lng == null) return { error: 'Latitude and longitude must both be numbers' };
    if (lat < -90 || lat > 90) return { error: 'Latitude must be between -90 and 90' };
    if (lng < -180 || lng > 180) return { error: 'Longitude must be between -180 and 180' };
  }
  const mapUrl = text(b.mapUrl);
  if (mapUrl && !URL_RE.test(mapUrl)) return { error: 'Map link must start with https://' };
  if (lat == null && !mapUrl && !text(b.addressEn)) return { error: 'Give an address, coordinates or a map link so customers can find it' };
  const halls = Math.max(0, Math.min(99, parseInt(b.halls, 10) || 0));
  const features = text(b.features).split(',').map((s) => s.trim()).filter(Boolean).join(',');
  return {
    value: {
      nameEn, nameKm: text(b.nameKm), city: text(b.city), addressEn: text(b.addressEn), addressKm: text(b.addressKm),
      phone: text(b.phone), hours: text(b.hours), lat, lng, halls, features,
      mapUrl: mapUrl || null, imageUrl: text(b.imageUrl) || null,
      enabled: b.enabled === false ? 0 : 1,
      sortOrder: Number.isInteger(Number(b.sortOrder)) ? Number(b.sortOrder) : 0,
    },
  };
}

const COLS = 'name_en,name_km,city,address_en,address_km,phone,hours,lat,lng,halls,features,map_url,image_url,enabled,sort_order';
const args = (v) => [v.nameEn, v.nameKm, v.city, v.addressEn, v.addressKm, v.phone, v.hours, v.lat, v.lng,
  v.halls, v.features, v.mapUrl, v.imageUrl, v.enabled, v.sortOrder];

router.get('/', ah(async (req, res) => {
  const rows = await getDb().prepare('SELECT * FROM locations ORDER BY sort_order, location_id').all();
  res.json(rows.filter((r) => Number(r.enabled) !== 0).map(mapRow));
}));

router.get('/admin', auth, managerOnly, ah(async (req, res) => {
  const rows = await getDb().prepare('SELECT * FROM locations ORDER BY sort_order, location_id').all();
  res.json(rows.map(mapRow));
}));

router.post('/', auth, managerOnly, ah(async (req, res) => {
  const c = clean(req.body);
  if (c.error) return res.status(400).json({ error: c.error });
  await getDb().prepare(`INSERT INTO locations (${COLS}) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(...args(c.value));
  res.json({ ok: true });
}));

router.put('/:id', auth, managerOnly, ah(async (req, res) => {
  const c = clean(req.body);
  if (c.error) return res.status(400).json({ error: c.error });
  await getDb().prepare(
    `UPDATE locations SET ${COLS.split(',').map((k) => `${k}=?`).join(',')} WHERE location_id=?`
  ).run(...args(c.value), req.params.id);
  res.json({ ok: true });
}));

router.delete('/:id', auth, managerOnly, ah(async (req, res) => {
  await getDb().prepare('DELETE FROM locations WHERE location_id = ?').run(req.params.id);
  res.json({ ok: true });
}));

router.use((err, req, res, next) => {
  console.error('[locations route]', err);
  res.status(500).json({ error: 'Something went wrong', detail: err.message });
});

module.exports = router;
