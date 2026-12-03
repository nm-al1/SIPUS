const mysql = require('mysql2/promise');
require('dotenv').config({
  path: require('path').resolve(__dirname, '../../.env'),
});

const config = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  port: Number(process.env.DB_PORT || 3306),
  database: process.env.DB_NAME || 'perpusku_db',
  dateStrings: true,
  decimalNumbers: true,
  timezone: '+00:00',
  // Hosted MySQL (TiDB Cloud) only accepts TLS connections.
  ssl: process.env.DB_SSL === 'true' ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
};
const pool = mysql.createPool({ ...config, connectionLimit: Number(process.env.DB_POOL_SIZE || 10) });
// shortcut: TiDB rejects FOR SHARE unless noop functions are on; the shared lock then becomes a plain read.
// Fine for one school's traffic; switch to FOR UPDATE where it matters if concurrency grows.
if (process.env.DB_TIDB === 'true') {
  pool.on('connection', (connection) => connection.query('SET SESSION tidb_enable_noop_functions = ON'));
}
async function transaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const value = await fn(conn);
    await conn.commit();
    return value;
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}
module.exports = { pool, config, transaction };
