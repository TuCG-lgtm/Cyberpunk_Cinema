// GET /api/notifications — the bell's feed, built from existing tables (no new tables).
//   customer: orders (their bookings), messages (support replies), announcements (live offers)
//   manager : messages (customers contacting them), orders (new bookings)
const express = require('express');
const { getDb, USE_ORACLE } = require('../db');
const { auth } = require('../config/auth');

const router = express.Router();
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const CUSTOMER_ROLE = USE_ORACLE ? "N'CUSTOMER'" : "'CUSTOMER'";
const MANAGER_ROLE = USE_ORACLE ? "N'MANAGER'" : "'MANAGER'";

function iso(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const text = String(value).trim();
  if (!text) return null;
  if (text.includes('T') && (text.endsWith('Z') || /[+-]\d\d:\d\d$/.test(text))) {
    const d = new Date(text);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  const d = new Date(text.includes(' ') ? text.replace(' ', 'T') + 'Z' : text);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
const snippet = (s, n = 90) => {
  const t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n - 1) + '…' : t;
};
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Bounded scans: only look at the newest rows, whatever the database.
const RECENT_MSG = '(SELECT MAX(message_id) FROM messages) - 300';
const RECENT_BOOK = '(SELECT MAX(booking_id) FROM bookings) - 150';

router.get('/', auth, ah(async (req, res) => {
  const db = getDb();
  const isManager = req.user.role === 'MANAGER';
  const items = [];

  if (isManager) {
    const msgs = await db
      .prepare(
        `SELECT m.message_id, m.body, m.created_at, m.read_at, u.username
         FROM messages m
         JOIN conversations c ON c.conversation_id = m.conversation_id
         JOIN users u ON u.user_id = c.customer_id
         WHERE m.sender_role = ${CUSTOMER_ROLE} AND m.message_id > ${RECENT_MSG}
         ORDER BY m.message_id DESC`
      )
      .all();
    for (const r of msgs.slice(0, 20))
      items.push({
        id: `m${r.message_id}`, type: 'message', read: !!r.read_at,
        title: r.username, body: snippet(r.body), at: iso(r.created_at),
        link: '/manager?tab=messages',
      });

    const books = await db
      .prepare(
        `SELECT b.booking_id, b.booking_ref, b.total_price, b.status, b.created_at,
                u.username, mo.title
         FROM bookings b
         JOIN users u ON u.user_id = b.user_id
         JOIN showtimes st ON st.showtime_id = b.showtime_id
         JOIN movies mo ON mo.movie_id = st.movie_id
         WHERE b.booking_id > ${RECENT_BOOK}
         ORDER BY b.booking_id DESC`
      )
      .all();
    for (const r of books.slice(0, 15))
      items.push({
        id: `b${r.booking_id}`, type: 'order', read: false, status: r.status,
        title: r.username, body: `${r.title} · $${Number(r.total_price).toFixed(2)}`,
        at: iso(r.created_at), link: '/manager?tab=bookings',
      });
  } else {
    const books = await db
      .prepare(
        `SELECT b.booking_id, b.status, b.created_at, b.total_price,
                mo.title, st.show_date, st.start_time
         FROM bookings b
         JOIN showtimes st ON st.showtime_id = b.showtime_id
         JOIN movies mo ON mo.movie_id = st.movie_id
         WHERE b.user_id = ?
         ORDER BY b.booking_id DESC`
      )
      .all(req.user.id);
    for (const r of books.slice(0, 15))
      items.push({
        id: `b${r.booking_id}`, type: 'order', read: false, status: r.status,
        title: r.title, body: `${r.show_date} · ${r.start_time} · $${Number(r.total_price).toFixed(2)}`,
        at: iso(r.created_at),
        link: r.status === 'CANCELLED' ? '/profile?tab=tickets' : `/ticket/${r.booking_id}`,
      });

    const replies = await db
      .prepare(
        `SELECT m.message_id, m.body, m.created_at, m.read_at
         FROM messages m JOIN conversations c ON c.conversation_id = m.conversation_id
         WHERE c.customer_id = ? AND m.sender_role = ${MANAGER_ROLE}
         ORDER BY m.message_id DESC`
      )
      .all(req.user.id);
    for (const r of replies.slice(0, 10))
      items.push({
        id: `m${r.message_id}`, type: 'message', read: !!r.read_at,
        title: 'Support', body: snippet(r.body), at: iso(r.created_at), link: '/contact',
      });

    const t = today();
    const offers = await db.prepare('SELECT * FROM offers ORDER BY sort_order, offer_id').all();
    let n = 0;
    for (const r of offers) {
      if (Number(r.enabled) === 0) continue;
      if (r.starts_on && r.starts_on > t) continue;
      if (r.ends_on && r.ends_on < t) continue;
      items.push({
        id: `o${r.offer_id}`, type: 'announcement', read: true,
        title: r.title_en || '', titleKm: r.title_km || '',
        body: snippet(r.text_en), bodyKm: snippet(r.text_km),
        big: r.big_text || '', at: iso(r.starts_on), link: '/offers',
      });
      if (++n >= 8) break;
    }
  }

  items.sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  res.json({ role: isManager ? 'MANAGER' : 'CUSTOMER', items });
}));

module.exports = router;
