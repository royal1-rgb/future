const { neon } = require('@neondatabase/serverless');

let sql;
// Neon HTTP driver: cocok untuk serverless (Vercel), tanpa koneksi persisten.
function q(text, params = []) {
  if (!sql) {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL belum diatur');
    sql = neon(process.env.DATABASE_URL);
  }
  return sql.query(text, params);
}

module.exports = { q };
