// backend/db/site-settings-table.js
// Creates the site_settings table (simple key/value text) if it doesn't exist yet.
// Works on SQLite (demo), Postgres (Neon) and Oracle. Safe to run on every start.

const USE_ORACLE = process.env.USE_ORACLE === 'true';

async function ensureSiteSettingsTable(db) {
  try {
    if (USE_ORACLE) {
      const row = await db
        .prepare("SELECT COUNT(*) AS n FROM user_tables WHERE table_name = 'SITE_SETTINGS'")
        .get();
      const n = Number(row.n ?? row.N ?? 0);
      if (n === 0) {
        // CHAR semantics so Khmer text (3 bytes per letter) fits
        await db
          .prepare(
            `CREATE TABLE site_settings (
               setting_key VARCHAR2(60 CHAR) PRIMARY KEY,
               setting_value VARCHAR2(1000 CHAR)
             )`
          )
          .run();
        console.log('  created table site_settings (Oracle)');
      }
      return;
    }

    // SQLite and Postgres accept the same statement
    await db.exec(
      `CREATE TABLE IF NOT EXISTS site_settings (
         setting_key TEXT PRIMARY KEY,
         setting_value TEXT
       )`
    );
  } catch (e) {
    // Never stop the whole server because of this; the feature just won't be available.
    console.error('[site_settings] could not create table:', e.message);
  }
}

module.exports = { ensureSiteSettingsTable };
