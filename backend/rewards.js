// Movie collection + points.
// A movie is UNLOCKED once the customer has a CONFIRMED booking for any showing of it.
// Every unlocked movie is worth POINTS_PER_MOVIE points. Points are spent on personal,
// single-use discount codes (see REWARDS). Everything is calculated on the server.

const POINTS_PER_MOVIE = 100;

// Edit these to change the shop. cost = points, pct = % off a booking.
const REWARDS = [
  { key: 'R10', pct: 10, cost: 200 },
  { key: 'R20', pct: 20, cost: 500 },
  { key: 'R30', pct: 30, cost: 900 },
];

const num = (v) => Number(v ?? 0);

async function getCollection(db, userId) {
  const unlockedRows = await db
    .prepare(
      `SELECT st.movie_id AS movie_id, MIN(b.created_at) AS unlocked_at
       FROM bookings b JOIN showtimes st ON st.showtime_id = b.showtime_id
       WHERE b.user_id = ? AND b.status = 'CONFIRMED'
       GROUP BY st.movie_id`
    )
    .all(userId);
  const unlocked = new Map(unlockedRows.map((r) => [num(r.movie_id), r.unlocked_at]));

  const movies = await db
    .prepare("SELECT movie_id, title, title_km, poster_url, rating, release_year, status FROM movies ORDER BY movie_id")
    .all();
  const list = movies
    .filter((m) => m.status !== 'ARCHIVED' || unlocked.has(num(m.movie_id)))
    .map((m) => ({
      id: num(m.movie_id),
      title: m.title,
      titleKm: m.title_km || '',
      poster: m.poster_url || '',
      rating: m.rating,
      releaseYear: m.release_year,
      unlocked: unlocked.has(num(m.movie_id)),
    }));

  const codes = await db
    .prepare('SELECT code, reward_key, discount_pct, points_cost, booking_id, created_at FROM reward_codes WHERE user_id = ? ORDER BY code_id DESC')
    .all(userId);
  const spent = codes.reduce((a, c) => a + num(c.points_cost), 0);
  const earned = list.filter((m) => m.unlocked).length * POINTS_PER_MOVIE;

  return {
    movies: list,
    unlockedCount: list.filter((m) => m.unlocked).length,
    total: list.length,
    pointsPerMovie: POINTS_PER_MOVIE,
    earned,
    spent,
    balance: earned - spent,
    rewards: REWARDS,
    codes: codes.map((c) => ({
      code: c.code,
      pct: num(c.discount_pct),
      cost: num(c.points_cost),
      used: c.booking_id != null,
    })),
  };
}

module.exports = { POINTS_PER_MOVIE, REWARDS, getCollection };
