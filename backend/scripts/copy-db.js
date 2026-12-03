// One-off migration: copy the local SIPUS database into the hosted one (TiDB Cloud).
// Usage: TARGET_DATABASE_URL="mysql://user:pass@host:4000/perpusku_db" node scripts/copy-db.js
// Run `npm run setup` against the target first so every table exists.
const mysql = require('mysql2/promise');
const { config } = require('../src/config/db');

// Parents before children so foreign keys resolve; sessions and login failures stay local.
const tables = ['users', 'classes', 'members', 'categories', 'books', 'school_calendar',
  'borrowings', 'reminders', 'reminder_attempts', 'attendance'];

async function copy() {
  const url = process.env.TARGET_DATABASE_URL;
  if (!url) throw Error('Isi TARGET_DATABASE_URL dengan alamat database tujuan.');
  const target = new URL(url);
  if (target.hostname === config.host && target.pathname.slice(1) === config.database)
    throw Error('Database tujuan sama dengan sumber.');
  const source = await mysql.createConnection({ ...config, ssl: undefined });
  const dest = await mysql.createConnection({
    uri: url, dateStrings: true, timezone: '+00:00',
    // TARGET_SSL=false only for a local dry run; hosted databases require TLS.
    ssl: process.env.TARGET_SSL === 'false' ? undefined : { minVersion: 'TLSv1.2', rejectUnauthorized: true },
  });
  try {
    await dest.beginTransaction();
    await dest.query('SET FOREIGN_KEY_CHECKS=0');
    for (const table of tables) {
      const [data] = await source.query('SELECT * FROM ??', [table]);
      if (!data.length) {
        console.log(table + ': 0 baris');
        continue;
      }
      const columns = Object.keys(data[0]);
      const values = data.map((row) => columns.map((column) =>
        row[column] !== null && typeof row[column] === 'object' && !Buffer.isBuffer(row[column])
          ? JSON.stringify(row[column]) : row[column]));
      await dest.query('REPLACE INTO ?? (??) VALUES ?', [table, columns, values]);
      console.log(table + ': ' + data.length + ' baris');
    }
    await dest.query('SET FOREIGN_KEY_CHECKS=1');
    await dest.commit();
  } catch (error) {
    await dest.rollback();
    throw error;
  } finally {
    await source.end();
    await dest.end();
  }
}

copy().catch((error) => {
  console.error(error.code || error.message);
  process.exitCode = 1;
});
