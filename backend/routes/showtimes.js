const express = require('express');
const { getDb, createShowtime } = require('../db');
const { auth, managerOnly } = require('../config/auth');

const router = express.Router();
const SCREEN_TYPES = ['2D', '3D', 'IMAX', '4DX', 'VIP'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_SLOTS = 300;

function localISO(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function validDate(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function runtimeMinutes(value) {
  const fallback = 150;
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
  if (typeof value !== 'string') return fallback;

  const text = value.trim().toLowerCase();
  let match = /^(\d+)$/.exec(text);
  if (match) return Number(match[1]) || fallback;
  match = /^(\d+)\s*(?:min|mins|minute|minutes)$/.exec(text);
  if (match) return Number(match[1]) || fallback;
  match = /^(\d{1,2}):([0-5]\d)$/.exec(text);
  if (match) return Number(match[1]) * 60 + Number(match[2]) || fallback;
  match = /^(\d+)\s*h(?:ours?)?(?:\s*(\d+)\s*m(?:in(?:utes?)?)?)?$/.exec(text);
  if (match) return Number(match[1]) * 60 + Number(match[2] || 0) || fallback;
  return fallback;
}

function timeMinutes(value) {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

function overlaps(a, b) {
  return a.start < b.end && b.start < a.end;
}

function makeInterval(slot, runtime) {
  const start = timeMinutes(slot.time);
  return { start, end: start + runtime + 15 };
}

// Register before parameterized routes so "bulk" is not mistaken for an ID.
router.post('/bulk', auth, managerOnly, createBulkShowtimes);

// GET /api/showtimes/:id/seats  -> full seat map for a showtime
router.get('/:id/seats', async (req, res) => {
  const db = getDb();
  const showtime = await db
    .prepare(
      `SELECT st.*, m.title, m.title_km, m.poster_url, m.banner_url, m.runtime, m.rating,
              h.hall_name, h.hall_type, h.floor, h.capacity,
              c.name AS cinema, ci.city_name AS city
       FROM showtimes st
       JOIN movies m ON m.movie_id = st.movie_id
       JOIN halls h ON h.hall_id = st.hall_id
       JOIN cinemas c ON c.cinema_id = h.cinema_id
       JOIN cities ci ON ci.city_id = c.city_id
       WHERE st.showtime_id = ?`
    )
    .get(req.params.id);
  if (!showtime) return res.status(404).json({ error: 'Showtime not found' });

  const seats = await db
    .prepare(
      `SELECT ss.show_seat_id, ss.status, ss.price,
              s.seat_row, s.seat_col, s.seat_type
       FROM show_seats ss JOIN seats s ON s.seat_id = ss.seat_id
       WHERE ss.showtime_id = ?
       ORDER BY s.seat_row, s.seat_col`
    )
    .all(req.params.id);

  res.json({ showtime, seats });
});

// GET /api/showtimes/meta/halls  (for manager showtime form)
router.get('/meta/halls', auth, managerOnly, async (req, res) => {
  const db = getDb();
  const rows = await db
    .prepare(
      `SELECT h.hall_id, h.hall_name, h.hall_type, h.floor, h.capacity, c.name AS cinema
       FROM halls h JOIN cinemas c ON c.cinema_id = h.cinema_id
       ORDER BY h.floor, c.name, h.hall_name`
    )
    .all();
  res.json(rows);
});

// GET /api/showtimes/by-date/:date   -> movies playing on a given day (YYYY-MM-DD)
// Public: powers the "Now Showing" date strip on the homepage.
router.get('/by-date/:date', async (req, res) => {
  const db = getDb();
  const rows = await db
    .prepare(
      // Aliases are lower_snake_case on purpose: the Oracle adapter
      // lower-cases every returned column, so mixed-case aliases like
      // "titleKm" would arrive as "titlekm" and silently be undefined.
      // ARCHIVED films are excluded, but COMING_SOON ones still show —
      // if a manager scheduled it, customers should be able to see it.
      `SELECT m.movie_id AS id, m.title, m.title_km, m.poster_url,
              m.rating, m.runtime, m.release_year, m.status,
              COUNT(st.showtime_id) AS show_count,
              MIN(st.base_price) AS from_price
       FROM movies m
       JOIN showtimes st ON st.movie_id = m.movie_id
       WHERE st.show_date = ? AND m.status <> 'ARCHIVED'
       GROUP BY m.movie_id, m.title, m.title_km, m.poster_url, m.rating,
                m.runtime, m.release_year, m.status
       ORDER BY m.title`
    )
    .all(req.params.date);

  res.json(
    rows.map((r) => ({
      id: r.id,
      title: r.title,
      titleKm: r.title_km,
      poster: r.poster_url,
      rating: r.rating,
      runtime: r.runtime,
      releaseYear: r.release_year,
      status: r.status,
      showCount: r.show_count,
      fromPrice: r.from_price,
    }))
  );
});

// GET /api/showtimes/calendar/:from/:to  -> showtimes grouped for the manager calendar
router.get('/calendar/:from/:to', auth, managerOnly, async (req, res) => {
  const db = getDb();
  const rows = await db
    .prepare(
      `SELECT st.showtime_id, st.show_date, st.start_time, st.base_price, st.screen_type,
              m.movie_id, m.title, m.status, m.runtime,
              h.hall_id, h.hall_name, h.floor, h.capacity,
              (SELECT COUNT(*) FROM show_seats ss
                WHERE ss.showtime_id = st.showtime_id AND ss.status='BOOKED') AS sold
       FROM showtimes st
       JOIN movies m ON m.movie_id = st.movie_id
       JOIN halls  h ON h.hall_id  = st.hall_id
       WHERE st.show_date >= ? AND st.show_date <= ?
       ORDER BY st.show_date, st.start_time`
    )
    .all(req.params.from, req.params.to);
  res.json(rows);
});

// POST /api/showtimes/bulk  (manager creates multiple showtimes + seat maps)
async function createBulkShowtimes(req, res) {
  const slots = req.body && req.body.slots;
  if (!Array.isArray(slots))
    return res.status(400).json({ error: 'slots must be a list' });
  if (slots.length > MAX_SLOTS)
    return res.status(400).json({ error: `At most ${MAX_SLOTS} showtimes` });

  const db = getDb();
  const today = localISO(new Date());
  const movieCache = new Map();
  const hallCache = new Map();
  const existingCache = new Map();
  const planned = new Map();
  const results = [];
  let created = 0;
  let skipped = 0;
  let failed = 0;

  for (let index = 0; index < slots.length; index++) {
    const raw = slots[index] || {};
    const movieId = Number(raw.movieId);
    const hallId = Number(raw.hallId);
    const date = raw.date;
    const time = raw.time;
    const basePrice = Number(raw.basePrice);
    const screenType = raw.screenType;

    let error = '';
    if (!Number.isInteger(movieId) || movieId <= 0) error = 'Movie ID must be a positive integer';
    else if (!Number.isInteger(hallId) || hallId <= 0) error = 'Hall ID must be a positive integer';
    else if (!validDate(date)) error = 'Date must be a valid YYYY-MM-DD date';
    else if (date < today) error = 'Date is in the past';
    else if (typeof time !== 'string' || !TIME_RE.test(time)) error = 'Time must be in HH:MM 24-hour format';
    else if (!Number.isFinite(basePrice) || basePrice <= 0) error = 'Price must be a number greater than 0';
    else if (!SCREEN_TYPES.includes(screenType)) error = 'Screen type is not allowed';

    if (error) {
      skipped++;
      results.push({ index, ok: false, error });
      continue;
    }

    const scheduleKey = `${hallId}|${date}`;
    try {
      if (!movieCache.has(movieId)) {
        movieCache.set(movieId, await db
          .prepare('SELECT movie_id, runtime FROM movies WHERE movie_id = ?')
          .get(movieId));
      }
      const movie = movieCache.get(movieId);
      if (!movie) {
        skipped++;
        results.push({ index, ok: false, error: 'Movie not found' });
        continue;
      }

      if (!hallCache.has(hallId)) {
        hallCache.set(hallId, await db
          .prepare('SELECT hall_id FROM halls WHERE hall_id = ?')
          .get(hallId));
      }
      if (!hallCache.get(hallId)) {
        skipped++;
        results.push({ index, ok: false, error: 'Hall not found' });
        continue;
      }

      if (!existingCache.has(scheduleKey)) {
        existingCache.set(scheduleKey, await db
          .prepare(
            `SELECT st.showtime_id, st.movie_id, st.start_time, m.runtime
             FROM showtimes st JOIN movies m ON m.movie_id = st.movie_id
             WHERE st.hall_id = ? AND st.show_date = ?`
          )
          .all(hallId, date));
      }

      const current = {
        movieId,
        hallId,
        date,
        time,
        ...makeInterval({ time }, runtimeMinutes(movie.runtime)),
      };
      const existing = existingCache.get(scheduleKey).map((row) => {
        const rowTime = String(row.start_time).slice(0, 5);
        return {
          movieId: Number(row.movie_id),
          time: rowTime,
          ...makeInterval({ time: rowTime }, runtimeMinutes(row.runtime)),
        };
      });
      const requestSlots = planned.get(scheduleKey) || [];
      const allPrior = [...existing, ...requestSlots];
      const duplicate = allPrior.some((prior) =>
        prior.movieId === current.movieId && prior.time === current.time
      );
      if (duplicate) {
        skipped++;
        results.push({ index, ok: false, error: 'Duplicate showtime already exists' });
        continue;
      }

      const conflict = allPrior.some((prior) => overlaps(current, prior));
      if (conflict) {
        skipped++;
        results.push({ index, ok: false, error: 'Overlaps another showtime in this hall' });
        continue;
      }

      requestSlots.push(current);
      planned.set(scheduleKey, requestSlots);
      try {
        const showtimeId = await createShowtime(movieId, hallId, date, time, basePrice, screenType);
        created++;
        results.push({ index, ok: true, showtimeId });
      } catch (e) {
        failed++;
        results.push({ index, ok: false, error: e.message || 'Could not create showtime' });
      }
    } catch (e) {
      failed++;
      results.push({ index, ok: false, error: e.message || 'Could not validate showtime' });
    }
  }

  res.json({ created, skipped, failed, results });
}

// GET /api/showtimes  -> all showtimes (manager list, newest first)
router.get('/', auth, managerOnly, async (req, res) => {
  const db = getDb();
  const rows = await db
    .prepare(
      `SELECT st.showtime_id, st.show_date, st.start_time, st.base_price, st.screen_type,
              m.title, m.movie_id,
              h.hall_name, h.floor, h.capacity,
              c.name AS cinema,
              (SELECT COUNT(*) FROM show_seats ss
                WHERE ss.showtime_id = st.showtime_id AND ss.status = 'BOOKED') AS sold
       FROM showtimes st
       JOIN movies m ON m.movie_id = st.movie_id
       JOIN halls h ON h.hall_id = st.hall_id
       JOIN cinemas c ON c.cinema_id = h.cinema_id
       ORDER BY st.show_date DESC, st.start_time`
    )
    .all();
  res.json(rows);
});

// DELETE /api/showtimes/:id  -> remove a showtime (only if nothing sold)
router.delete('/:id', auth, managerOnly, async (req, res) => {
  const db = getDb();
  const sold = await db
    .prepare(
      `SELECT COUNT(*) AS n FROM show_seats
       WHERE showtime_id = ? AND status = 'BOOKED'`
    )
    .get(req.params.id);
  if (sold.n > 0)
    return res
      .status(409)
      .json({ error: `Cannot delete — ${sold.n} seat(s) already booked. Cancel those bookings first.` });

  await db.prepare('DELETE FROM show_seats WHERE showtime_id = ?').run(req.params.id);
  await db.prepare('DELETE FROM showtimes WHERE showtime_id = ?').run(req.params.id);
  res.json({ ok: true });
});

// PUT /api/showtimes/:id  -> edit time / price / screen type (not the hall)
router.put('/:id', auth, managerOnly, async (req, res) => {
  const { date, time, basePrice, screenType } = req.body || {};
  const db = getDb();
  await db
    .prepare(
      `UPDATE showtimes SET show_date = ?, start_time = ?, base_price = ?, screen_type = ?
       WHERE showtime_id = ?`
    )
    .run(date, time, Number(basePrice) || 6, screenType || '2D', req.params.id);
  res.json({ ok: true });
});

// POST /api/showtimes  (manager creates a showtime + seat map)
router.post('/', auth, managerOnly, async (req, res) => {
  const { movieId, hallId, date, time, basePrice, screenType } = req.body || {};
  if (!movieId || !hallId || !date || !time)
    return res.status(400).json({ error: 'movieId, hallId, date and time are required' });
  const id = await createShowtime(movieId, hallId, date, time, Number(basePrice) || 6, screenType || '2D');
  res.json({ showtimeId: id });
});

module.exports = router;