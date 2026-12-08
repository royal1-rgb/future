const fs = require('fs');
const path = require('path');
const { q } = require('../src/db');

(async () => {
  const sql = fs.readFileSync(path.join(__dirname, '../db/schema.sql'), 'utf8');
  for (const stmt of sql.split(';').map((s) => s.trim()).filter(Boolean)) await q(stmt);
  console.log('Migrasi selesai.');
})().catch((e) => { console.error(e); process.exit(1); });
