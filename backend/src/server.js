const express = require('express');
const path = require('node:path');
const cors = require('cors');
const { pool } = require('./config/db');
const { router, wrap } = require('./routes/library');
const reminders = require('./reminders');
const { coverPrefix, coverFolder, coverName } = require('./utils/book-covers');
const { successResponse, errorResponse } = require('./utils/response');
const app = express();
app.disable('x-powered-by');
// Behind Vercel the client address arrives in X-Forwarded-For; req.ip needs this to read it.
app.set('trust proxy', 1);
app.use(require('./utils/security-headers'));
app.use(cors({ origin: /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/ }));
app.use(express.json({ limit: '64kb' }));
app.get(
  '/api/health',
  wrap(async (req, res) => {
    await pool.query('SELECT 1 FROM sessions LIMIT 1');
    return successResponse(res, 'MySQL terhubung', {
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  }),
);
reminders.routes(router);
// Vercel Cron calls this once a day (between 09.00 and 09.59 WITA) with the CRON_SECRET bearer token.
app.get(
  '/api/cron/reminders',
  wrap(async (req, res) => {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.get('authorization') !== 'Bearer ' + secret)
      return errorResponse(res, 'Tidak diizinkan.', 401);
    return successResponse(res, 'Pengingat diproses.', (await reminders.tick()) || null);
  }),
);
app.use('/api', router);
app.use('/api', (req, res) => errorResponse(res, 'Rute tidak ditemukan.', 404));
app.get(coverPrefix + ':name', (req, res, next) => {
  if (!coverName.test(req.params.name)) return res.sendStatus(404);
  res.set('X-Content-Type-Options', 'nosniff');
  res.sendFile(req.params.name, { root: coverFolder, immutable: true, maxAge: '1y' }, (error) => {
    if (error) next(error);
  });
});
const dist = path.resolve(__dirname, '../../frontend/dist');
app.use(express.static(dist));
app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
app.use((error, req, res, next) => {
  if (error.code === 'ER_DUP_ENTRY')
    return errorResponse(res, 'Kode sudah dipakai. Periksa kembali data.', 409);
  if (!error.status) console.error(error.code || error.name);
  return errorResponse(
    res,
    error.status ? error.message : 'Layanan belum siap. Periksa koneksi MySQL.',
    error.status || 500,
  );
});
if (require.main === module) {
  const port = Number(process.env.PORT || 5000);
  app.listen(port, '127.0.0.1', () =>
    console.log('SIPUS berjalan di http://127.0.0.1:' + port),
  );
  let busy = false;
  async function run() {
    if (busy) return;
    busy = true;
    try {
      await reminders.tick();
    } catch (e) {
      console.error('Pengingat:', e.code || e.name);
    } finally {
      busy = false;
    }
  }
  run();
  setInterval(run, 60000).unref();
}
module.exports = app;
