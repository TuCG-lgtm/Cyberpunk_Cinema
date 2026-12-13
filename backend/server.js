require('dotenv').config({ quiet: true });   // loads backend/.env if present

const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDb, getDb, USE_ORACLE, USE_POSTGRES } = require('./db');
const { ensureBannerTable } = require('./db/banner-table');
const { ensureSiteSettingsTable } = require('./db/site-settings-table');
const { ensureOffersTable } = require('./db/offers-table');
const { ensureRewardsTable } = require('./db/rewards-table');
const { ensureLocationsTable } = require('./db/locations-table');

const app = express();
app.use(cors());
// this one route takes photos as text, so it needs a bigger limit (must come before the general parser)
app.use('/api/home-locations', express.json({ limit: '4mb' }));
app.use(express.json());

// API routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/movies', require('./routes/movies'));
app.use('/api/showtimes', require('./routes/showtimes'));
app.use('/api/bookings', require('./routes/bookings'));
app.use('/api/favorites', require('./routes/favorites'));
app.use('/api/concessions', require('./routes/concessions'));
app.use('/api/acleda', require('./routes/acleda'));
app.use('/api/bakong', require('./routes/bakong-route'));
app.use('/api/manager', require('./routes/manager'));
app.use('/api/banner', require('./routes/banner'));
app.use('/api/popup', require('./routes/popup'));
app.use('/api/home-locations', require('./routes/home-locations'));
app.use('/api/uploads', require('./routes/uploads'));
app.use('/api/home-combos', require('./routes/home-combos'));
app.use('/api/offers', require('./routes/offers'));
app.use('/api/collection', require('./routes/collection'));
app.use('/api/messages', require('./routes/messages'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/locations', require('./routes/locations'));

// One label used everywhere — health check, startup banner, error hints —
// so all three always agree instead of drifting out of sync.
const mode = USE_ORACLE ? 'oracle' : USE_POSTGRES ? 'postgres' : 'sqlite-demo';
const modeLabel = USE_ORACLE ? 'ORACLE' : USE_POSTGRES ? 'POSTGRES (persistent)' : 'SQLite demo';

app.get('/api/health', (req, res) => res.json({ ok: true, mode }));

// Serve the built React app if present (after `npm run build` in ../frontend)
const dist = path.join(__dirname, '..', 'frontend', 'dist');
app.use(express.static(dist));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(dist, 'index.html'), (err) => {
    if (err) res.status(200).send('CyberpunkCinema API is running. Build the React app (npm run build in /frontend) to serve the UI here, or run the frontend dev server on :5173.');
  });
});

const PORT = process.env.PORT || 4000;

// Connect (and seed, in demo/Postgres-first-boot mode) BEFORE accepting requests.
initDb()
  .then(async () => {
    await ensureBannerTable(getDb());
    await ensureSiteSettingsTable(getDb());
    await ensureOffersTable(getDb());
    await ensureRewardsTable(getDb());
    await ensureLocationsTable(getDb());
    require('./bookingLifecycle').startExpirySweeper(getDb);
    app.listen(PORT, () => {
      console.log(`\n🪷  CyberpunkCinema API  →  http://localhost:${PORT}   [${modeLabel}]`);
      console.log(`\n   Manager login:   manager@lotus.com  /  manager123`);
      console.log(`   Customer login:  sophea@mail.com    /  user123\n`);
    });
  })
  .catch((e) => {
    console.error('\n❌  Could not start:', e.message);
    if (USE_ORACLE) {
      console.error('    Check ORA_USER / ORA_PASSWORD / ORA_CONNECT, and that Oracle is running.');
      console.error('    Tip: unset USE_ORACLE to fall back to the SQLite demo.\n');
    } else if (USE_POSTGRES) {
      console.error('    Check DATABASE_URL is set correctly (your Neon connection string).');
      console.error('    Tip: unset USE_POSTGRES to fall back to the SQLite demo.\n');
    }
    process.exit(1);
  });
  
process.on('unhandledRejection', (err) => console.error('Unhandled rejection:', err));
process.on('uncaughtException', (err) => console.error('Uncaught exception:', err));