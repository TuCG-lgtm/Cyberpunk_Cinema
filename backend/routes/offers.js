const express = require('express');
const { getDb } = require('../db');
const { auth, optionalAuth, managerOnly } = require('../config/auth');

const router = express.Router();
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const TODAY = () => {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CODE_RE = /^[A-Z0-9]{3,20}$/;
const KINDS = ['TICKETS', 'FOOD', 'MEMBER'];
const URL_RE = /^\/(?!\/)|^https?:\/\//;

const mapOffer = (r) => ({
  id: r.offer_id,
  kind: r.kind,
  tag: [r.tag_en || '', r.tag_km || ''],
  title: [r.title_en || '', r.title_km || ''],
  text: [r.text_en || '', r.text_km || ''],
  big: r.big_text,
  code: r.coupon_code || null,
  until: r.ends_on || null,
  startsOn: r.starts_on || '',
  endsOn: r.ends_on || '',
  link: r.link || '/',
  grad: r.theme,
  theme: r.theme,
  terms: [
    ...(r.terms_en || '').split('\n').filter(Boolean).map((s, i) => [s, (r.terms_km || '').split('\n').filter(Boolean)[i] || s]),
  ],
  termsEn: r.terms_en || '',
  termsKm: r.terms_km || '',
  imageUrl: r.image_url || '',
  image: r.image_url || '',
  featured: Number(r.featured) !== 0,
  enabled: r.enabled == null ? true : Number(r.enabled) !== 0,
  sortOrder: Number(r.sort_order) || 0,
});

function statusOf(r, today) {
  if (Number(r.enabled) === 0) return 'HIDDEN';
  if (r.ends_on && r.ends_on < today) return 'EXPIRED';
  if (r.starts_on && r.starts_on > today) return 'SCHEDULED';
  return 'LIVE';
}

async function couponFor(db, code) {
  if (!code) return null;
  return db.prepare('SELECT coupon_id, code, discount_pct, active FROM coupons WHERE code = ?').get(code);
}

router.get('/', ah(async (req, res) => {
  const db = getDb();
  const today = TODAY();
  const rows = await db.prepare('SELECT * FROM offers ORDER BY sort_order, offer_id').all();
  const out = [];
  for (const r of rows) {
    if (Number(r.enabled) === 0) continue;
    if (r.starts_on && r.starts_on > today) continue;
    if (r.ends_on && r.ends_on < today) continue;
    let discountPct = null;
    if (r.coupon_code) {
      const coupon = await couponFor(db, r.coupon_code);
      if (!coupon || Number(coupon.active) !== 1) continue;
      discountPct = Number(coupon.discount_pct);
    }
    out.push({ ...mapOffer(r), discountPct });
  }
  res.json(out);
}));

router.get('/admin', auth, managerOnly, ah(async (req, res) => {
  const db = getDb();
  const today = TODAY();
  const rows = await db.prepare('SELECT * FROM offers ORDER BY sort_order, offer_id').all();
  const out = [];
  for (const r of rows) {
    const coupon = r.coupon_code ? await couponFor(db, r.coupon_code) : null;
    out.push({
      ...mapOffer(r),
      status: statusOf(r, today),
      discountPct: coupon ? Number(coupon.discount_pct) : null,
      couponPct: coupon ? Number(coupon.discount_pct) : null,
      couponActive: coupon ? Number(coupon.active) !== 0 : false,
    });
  }
  res.json(out);
}));

router.post('/check-code', optionalAuth, ah(async (req, res) => {
  const code = String((req.body && req.body.code) || '').trim().toUpperCase();
  if (!code) return res.json({ valid: false });
  const coupon = await couponFor(getDb(), code);
  if (coupon && Number(coupon.active) === 1) return res.json({ valid: true, pct: Number(coupon.discount_pct) });
  // personal code bought with collection points: only valid for its owner, once
  if (req.user) {
    const rc = await getDb()
      .prepare('SELECT discount_pct FROM reward_codes WHERE code = ? AND user_id = ? AND booking_id IS NULL')
      .get(code, req.user.id);
    if (rc) return res.json({ valid: true, pct: Number(rc.discount_pct) });
  }
  res.json({ valid: false });
}));

function cleanOffer(body) {
  const b = body || {};
  const text = (v) => (v == null ? '' : String(v).trim());
  const kind = text(b.kind).toUpperCase();
  if (!KINDS.includes(kind)) return { error: 'Kind must be TICKETS, FOOD or MEMBER' };
  const titleEn = text(b.titleEn);
  if (!titleEn) return { error: 'English title is required' };
  if (titleEn.length > 200) return { error: 'English title is too long (max 200 characters)' };
  const big = text(b.bigText);
  if (!big) return { error: 'Big text is required' };
  if (big.length > 12) return { error: 'Big text is too long (max 12 characters)' };
  const code = text(b.code).toUpperCase();
  if (code && !CODE_RE.test(code)) return { error: 'Code must be 3 to 20 characters using only A-Z and 0-9' };
  let pct = null;
  if (code) {
    pct = Number(b.discountPct);
    if (!Number.isFinite(pct) || pct < 1 || pct > 90) return { error: 'Discount percentage must be between 1 and 90' };
  }
  const startsOn = text(b.startsOn);
  const endsOn = text(b.endsOn);
  if (startsOn && !DATE_RE.test(startsOn)) return { error: 'Start date must look like 2026-12-31' };
  if (endsOn && !DATE_RE.test(endsOn)) return { error: 'End date must look like 2026-12-31' };
  if (startsOn && endsOn && endsOn < startsOn) return { error: 'End date cannot be before start date' };
  const link = text(b.link) || '/';
  if (!URL_RE.test(link)) return { error: 'Link must start with / or https:// and not //' };
  if (link.length > 400) return { error: 'Link is too long (max 400 characters)' };
  const fields = {
    titleKm: [text(b.titleKm), 200, 'Khmer title'], textEn: [text(b.textEn), 600, 'English text'],
    textKm: [text(b.textKm), 600, 'Khmer text'], tagEn: [text(b.tagEn), 60, 'English tag'],
    tagKm: [text(b.tagKm), 60, 'Khmer tag'], theme: [text(b.theme), 40, 'Theme'],
    termsEn: [text(b.termsEn), 1000, 'English terms'], termsKm: [text(b.termsKm), 1000, 'Khmer terms'],
    imageUrl: [text(b.imageUrl), 1000, 'Image address'],
  };
  for (const [key, [v, max, label]] of Object.entries(fields)) if (v.length > max) return { error: `${label} is too long (max ${max} characters)` };
  return {
    value: {
      kind, tagEn: fields.tagEn[0], tagKm: fields.tagKm[0], titleEn, titleKm: fields.titleKm[0],
      textEn: fields.textEn[0], textKm: fields.textKm[0], bigText: big, couponCode: code || null,
      startsOn, endsOn: endsOn || null, link, theme: fields.theme[0] || 'cyan-red',
      termsEn: fields.termsEn[0], termsKm: fields.termsKm[0], imageUrl: fields.imageUrl[0] || null,
      featured: b.featured === true ? 1 : 0, enabled: b.enabled === false ? 0 : 1,
      sortOrder: Number.isInteger(Number(b.sortOrder)) ? Number(b.sortOrder) : 0,
      codeActive: b.codeActive !== false, pct,
    },
  };
}

async function saveOfferCoupons(db, v, offerId) {
  if (!v.couponCode) return;
  if (offerId) {
    const conflict = await db.prepare('SELECT offer_id FROM offers WHERE coupon_code = ? AND offer_id != ?')
      .get(v.couponCode, offerId);
    if (conflict) throw new Error('This code is already used by another offer');
  } else {
    const conflict = await db.prepare('SELECT offer_id FROM offers WHERE coupon_code = ?').get(v.couponCode);
    if (conflict) throw new Error('This code is already used by another offer');
  }
  const existing = await couponFor(db, v.couponCode);
  if (existing) {
    if (Number(existing.discount_pct) !== v.pct || Number(existing.active) !== (v.codeActive ? 1 : 0)) {
      await db.prepare('UPDATE coupons SET discount_pct = ?, active = ? WHERE code = ?')
        .run(v.pct, v.codeActive ? 1 : 0, v.couponCode);
    }
  } else {
    await db.prepare('INSERT INTO coupons (code, discount_pct, active) VALUES (?,?,?)')
      .run(v.couponCode, v.pct, v.codeActive ? 1 : 0);
  }
}

router.post('/', auth, managerOnly, ah(async (req, res) => {
  const cleaned = cleanOffer(req.body);
  if (cleaned.error) return res.status(400).json({ error: cleaned.error });
  const db = getDb();
  const v = cleaned.value;
  await saveOfferCoupons(db, v, null);
  await db.prepare(
    `INSERT INTO offers
     (kind,tag_en,tag_km,title_en,title_km,text_en,text_km,big_text,coupon_code,starts_on,ends_on,link,theme,terms_en,terms_km,image_url,featured,enabled,sort_order)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
  ).run(
    v.kind, v.tagEn, v.tagKm, v.titleEn, v.titleKm, v.textEn, v.textKm, v.bigText, v.couponCode,
    v.startsOn || null, v.endsOn, v.link, v.theme, v.termsEn, v.termsKm, v.imageUrl,
    v.featured, v.enabled, v.sortOrder
  );
  res.json({ ok: true });
}));

router.put('/:id', auth, managerOnly, ah(async (req, res) => {
  const cleaned = cleanOffer(req.body);
  if (cleaned.error) return res.status(400).json({ error: cleaned.error });
  const db = getDb();
  const v = cleaned.value;
  await saveOfferCoupons(db, v, req.params.id);
  await db.prepare(
    `UPDATE offers SET kind=?,tag_en=?,tag_km=?,title_en=?,title_km=?,text_en=?,text_km=?,big_text=?,
     coupon_code=?,starts_on=?,ends_on=?,link=?,theme=?,terms_en=?,terms_km=?,image_url=?,
     featured=?,enabled=?,sort_order=? WHERE offer_id=?`
  ).run(
    v.kind, v.tagEn, v.tagKm, v.titleEn, v.titleKm, v.textEn, v.textKm, v.bigText, v.couponCode,
    v.startsOn || null, v.endsOn, v.link, v.theme, v.termsEn, v.termsKm, v.imageUrl,
    v.featured, v.enabled, v.sortOrder, req.params.id
  );
  res.json({ ok: true });
}));

router.delete('/:id', auth, managerOnly, ah(async (req, res) => {
  await getDb().prepare('DELETE FROM offers WHERE offer_id = ?').run(req.params.id);
  res.json({ ok: true });
}));

router.use((err, req, res, next) => {
  console.error('[offers route]', err);
  res.status(500).json({ error: 'Something went wrong', detail: err.message });
});

module.exports = router;
