const express = require('express');
const { getDb } = require('../db');
const { auth } = require('../config/auth');

const router = express.Router();
// Express 4 doesn't catch rejected promises, so a DB error used to leave the request hanging.
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// GET /api/favorites  -> the customer's favorite movies (full movie cards)
// (plain column names, mapped in JS: Oracle upper/lower-cases aliases like titleKm)
router.get('/', auth, ah(async (req, res) => {
  const db = getDb();
  const rows = await db
    .prepare(
      `SELECT m.movie_id, m.title, m.title_km, m.poster_url, m.rating, m.release_year
       FROM favorites f JOIN movies m ON m.movie_id = f.movie_id
       WHERE f.user_id = ?
       ORDER BY f.added_at DESC`
    )
    .all(req.user.id);
  res.json(rows.map((r) => ({
    id: Number(r.movie_id), title: r.title, titleKm: r.title_km || '',
    poster: r.poster_url, rating: r.rating, releaseYear: r.release_year,
  })));
}));

// POST /api/favorites/:movieId  (add)
// "Check, then insert" works on SQLite, Postgres AND Oracle
// (INSERT OR IGNORE / ON CONFLICT DO NOTHING each fail on one of them).
router.post('/:movieId', auth, ah(async (req, res) => {
  const db = getDb();
  const movieId = Number(req.params.movieId);
  if (!Number.isInteger(movieId)) return res.status(400).json({ error: 'Bad movie id' });
  const movie = await db.prepare('SELECT movie_id FROM movies WHERE movie_id = ?').get(movieId);
  if (!movie) return res.status(404).json({ error: 'Movie not found' });
  // only movies the customer has unlocked (a CONFIRMED booking for any showing) can be favorited
  const owned = await db
    .prepare(
      `SELECT COUNT(*) AS n FROM bookings b JOIN showtimes st ON st.showtime_id = b.showtime_id
       WHERE b.user_id = ? AND st.movie_id = ? AND b.status = 'CONFIRMED'`
    )
    .get(req.user.id, movieId);
  if (Number(owned.n ?? owned.N ?? 0) === 0)
    return res.status(403).json({ error: 'Locked: buy a ticket for this movie to unlock it, then you can favorite it.' });
  const has = await db.prepare('SELECT movie_id FROM favorites WHERE user_id = ? AND movie_id = ?').get(req.user.id, movieId);
  if (!has) await db.prepare('INSERT INTO favorites (user_id, movie_id) VALUES (?,?)').run(req.user.id, movieId);
  res.json({ ok: true });
}));

// DELETE /api/favorites/:movieId  (remove)
router.delete('/:movieId', auth, ah(async (req, res) => {
  await getDb()
    .prepare('DELETE FROM favorites WHERE user_id=? AND movie_id=?')
    .run(req.user.id, req.params.movieId);
  res.json({ ok: true });
}));

module.exports = router;
