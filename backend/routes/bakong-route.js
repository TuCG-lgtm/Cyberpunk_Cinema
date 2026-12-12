const express = require('express');
const { getDb } = require('../db');
const { auth } = require('../config/auth');
const bakong = require('../bakong');

const router = express.Router();

// GET /api/bakong/status
router.get('/status', (req, res) => {
  res.json({
    enabled: bakong.enabled(),
    env: (process.env.BAKONG_ENV || 'sandbox'),
    baseUrl: bakong.enabled() ? bakong.baseUrl() : null,
  });
});

// GET /api/bakong/check/:bookingId
// Asks Bakong's real API: has a payment matching this booking's KHQR
// actually arrived? Returns { paid: true/false }.
router.get('/check/:bookingId', auth, async (req, res) => {
  if (!bakong.enabled())
    return res.status(400).json({ error: 'Bakong is not configured on this server.' });

  const db = getDb();
  const p = await db
    .prepare(
      `SELECT p.khqr_string, p.payment_status, b.booking_id, b.status AS booking_status
       FROM payments p JOIN bookings b ON b.booking_id = p.booking_id
       WHERE p.booking_id = ? AND b.user_id = ?`
    )
    .get(req.params.bookingId, req.user.id);

  if (!p) return res.status(404).json({ error: 'Payment not found for this booking.' });
  // A cancelled booking has released its seats. Never bring it back to life,
  // even if money arrives later: the seat may already belong to someone else.
  if (p.booking_status === 'CANCELLED')
    return res.json({ paid: false, cancelled: true });
  if (!p.khqr_string)
    return res.status(400).json({ error: 'This booking has no KHQR string stored.' });

  try {
    const result = await bakong.checkTransactionByMd5(p.khqr_string);

    if (result.paid && p.payment_status !== 'PAID') {
      await db
        .prepare("UPDATE payments SET payment_status = 'PAID' WHERE booking_id = ?")
        .run(p.booking_id);
      await db
        .prepare("UPDATE bookings SET status = 'CONFIRMED' WHERE booking_id = ?")
        .run(p.booking_id);
    }

    res.json({ paid: result.paid, md5: result.md5 });
  } catch (e) {
    console.error('Bakong check failed:', e.message);
    res.status(502).json({ error: e.message });
  }
});

module.exports = router;