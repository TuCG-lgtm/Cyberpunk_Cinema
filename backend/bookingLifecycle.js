/*
 * Booking lifecycle helpers: release a booking's seats, and expire bookings
 * that were never paid.
 *
 * A booking made while Bakong verification is on starts as PENDING and holds
 * its seats. If no payment is confirmed within the QR's lifetime (5 minutes,
 * plus a short grace for clock drift / a payment landing at the last second),
 * the booking is cancelled and the seats go back on sale.
 */

const HOLD_MS = 5 * 60 * 1000 + 30 * 1000;
const SWEEP_EVERY_MS = 30 * 1000;

// Frees the seats and cancels the booking. Order matters: free the show_seats
// first (it finds them through booking_seats), then delete booking_seats, which
// is UNIQUE per seat and would otherwise block anyone booking the seat again.
// Deleting booking_seats also removes the per-seat tickets (ON DELETE CASCADE),
// so a cancelled booking's QR codes stop working.
async function releaseBooking(db, bookingId, { paymentStatus } = {}) {
  await db.transaction(async () => {
    await db.prepare("UPDATE bookings SET status='CANCELLED' WHERE booking_id=?").run(bookingId);
    await db
      .prepare(
        `UPDATE show_seats SET status='AVAILABLE'
         WHERE show_seat_id IN (SELECT show_seat_id FROM booking_seats WHERE booking_id=?)`
      )
      .run(bookingId);
    await db.prepare('DELETE FROM booking_seats WHERE booking_id=?').run(bookingId);
    // a points-reward code used on this booking becomes usable again
    await db.prepare('UPDATE reward_codes SET booking_id=NULL WHERE booking_id=?').run(bookingId);
    if (paymentStatus) {
      await db
        .prepare('UPDATE payments SET payment_status=? WHERE booking_id=?')
        .run(paymentStatus, bookingId);
    }
  })();
}

// created_at is stored in UTC, either as 'YYYY-MM-DD HH:MM:SS' text or a Date.
function createdMs(v) {
  if (v instanceof Date) return v.getTime();
  const s = String(v || '').trim();
  if (!s) return NaN;
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s.replace(' ', 'T') + 'Z').getTime();
}

// Cancels every PENDING booking older than the hold window. Returns how many.
async function expireUnpaid(db, now = Date.now()) {
  const pending = await db
    .prepare("SELECT booking_id, created_at FROM bookings WHERE status='PENDING'")
    .all();
  let n = 0;
  for (const b of pending) {
    const t = createdMs(b.created_at);
    if (Number.isFinite(t) && now - t > HOLD_MS) {
      await releaseBooking(db, b.booking_id, { paymentStatus: 'EXPIRED' });
      n++;
    }
  }
  return n;
}

function startExpirySweeper(getDb) {
  const run = () =>
    expireUnpaid(getDb())
      .then((n) => n && console.log(`  released ${n} unpaid booking(s) after ${HOLD_MS / 60000} min`))
      .catch((e) => console.error('Expiry sweep failed:', e.message));
  run();
  const id = setInterval(run, SWEEP_EVERY_MS);
  id.unref?.();
  return id;
}

module.exports = { HOLD_MS, releaseBooking, expireUnpaid, startExpirySweeper };
