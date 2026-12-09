const express = require('express');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { q } = require('./db');

const app = express();
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const bad = (res, msg) => res.status(400).json({ error: msg });

/* ---------- Auth ---------- */
function secret() {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET belum diatur');
  return process.env.JWT_SECRET;
}
function startSession(res, id) {
  res.cookie('sk_token', jwt.sign({ uid: id }, secret(), { expiresIn: '30d' }), {
    httpOnly: true, sameSite: 'lax', path: '/',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 30 * 24 * 3600 * 1000,
  });
}
const auth = (req, res, next) => {
  try { req.uid = jwt.verify(req.cookies.sk_token || '', secret()).uid; next(); }
  catch { res.status(401).json({ error: 'Silakan masuk terlebih dahulu' }); }
};

app.post('/api/auth/register', ah(async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!String(name || '').trim() || !/^\S+@\S+\.\S+$/.test(email || '') || (password || '').length < 8)
    return bad(res, 'Nama, email valid, dan kata sandi minimal 8 karakter wajib diisi');
  try {
    const [u] = await q(
      'insert into users(name,email,password_hash) values($1,$2,$3) returning id,name,email',
      [String(name).trim().slice(0, 60), email.toLowerCase(), await bcrypt.hash(password, 10)]);
    startSession(res, u.id);
    res.json(u);
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Email sudah terdaftar' });
    throw e;
  }
}));

app.post('/api/auth/login', ah(async (req, res) => {
  const { email, password } = req.body || {};
  const [u] = await q('select * from users where email=$1', [String(email || '').toLowerCase()]);
  if (!u || !(await bcrypt.compare(password || '', u.password_hash)))
    return res.status(401).json({ error: 'Email atau kata sandi salah' });
  startSession(res, u.id);
  res.json({ id: u.id, name: u.name, email: u.email });
}));

app.post('/api/auth/logout', (req, res) => { res.clearCookie('sk_token', { path: '/' }); res.json({ ok: true }); });

app.get('/api/auth/me', auth, ah(async (req, res) => {
  const [u] = await q('select id,name,email from users where id=$1', [req.uid]);
  if (!u) return res.status(401).json({ error: 'Sesi tidak valid' });
  res.json(u);
}));

/* ---------- Kategori (bisa ditambah & diubah pengguna) ---------- */
const DEFAULT_CATS = {
  income: ['Gaji', 'Bonus', 'Investasi', 'Lainnya'],
  expense: ['Kebutuhan', 'Makanan', 'Transportasi', 'Utilitas', 'Hiburan', 'Belanja', 'Kesehatan', 'Pendidikan', 'Lainnya'],
};
// Tabel dibuat otomatis saat pertama dipakai, jadi tidak perlu migrasi manual di Neon.
let catsReady;
const ensureCats = () => (catsReady ||= q(`create table if not exists categories (id serial primary key, user_id int not null references users(id) on delete cascade, type text not null check (type in ('income','expense')), name text not null, created_at timestamptz not null default now())`)
  .then(() => q('create unique index if not exists uq_cat_user_type_name on categories (user_id, type, lower(name))'))
  .catch((e) => { catsReady = null; throw e; }));
const SEL_CATS = 'select id,type,name from categories where user_id=$1 order by id';
async function userCats(uid) {
  await ensureCats();
  let rows = await q(SEL_CATS, [uid]);
  if (!rows.length) { // pertama kali: isi bawaan + kategori yang sudah dipakai di transaksi lama
    const used = await q('select distinct type, category name from transactions where user_id=$1 order by 1,2', [uid]);
    const all = [...['income', 'expense'].flatMap((t) => DEFAULT_CATS[t].map((name) => ({ type: t, name }))), ...used];
    await q('insert into categories(user_id,type,name) select $1, t, n from unnest($2::text[], $3::text[]) as x(t, n) on conflict do nothing', [uid, all.map((c) => c.type), all.map((c) => c.name)]);
    rows = await q(SEL_CATS, [uid]);
  }
  return { income: rows.filter((r) => r.type === 'income'), expense: rows.filter((r) => r.type === 'expense') };
}
const catName = (v) => String(v || '').trim().replace(/\s+/g, ' ').slice(0, 40);
const dupMsg = (e, res) => (e.code === '23505' ? bad(res, 'Nama kategori sudah ada') : null);

app.get('/api/categories', auth, ah(async (req, res) => res.json(await userCats(req.uid))));

app.post('/api/categories', auth, ah(async (req, res) => {
  const { type } = req.body || {}, name = catName(req.body?.name);
  if (!['income', 'expense'].includes(type)) return bad(res, 'Jenis kategori tidak valid');
  if (!name) return bad(res, 'Nama kategori wajib diisi');
  await userCats(req.uid); // pastikan kategori bawaan sudah terisi sebelum menambah
  try { await q('insert into categories(user_id,type,name) values($1,$2,$3)', [req.uid, type, name]); }
  catch (e) { return dupMsg(e, res) || Promise.reject(e); }
  res.status(201).json(await userCats(req.uid));
}));

app.put('/api/categories/:id', auth, ah(async (req, res) => {
  const name = catName(req.body?.name);
  if (!name) return bad(res, 'Nama kategori wajib diisi');
  const [old] = await q('select id,type,name from categories where id=$1 and user_id=$2', [+req.params.id, req.uid]);
  if (!old) return res.status(404).json({ error: 'Kategori tidak ditemukan' });
  try { await q('update categories set name=$3 where id=$1 and user_id=$2', [old.id, req.uid, name]); }
  catch (e) { return dupMsg(e, res) || Promise.reject(e); }
  // transaksi lama ikut berganti nama agar riwayat & laporan tetap konsisten
  if (old.name !== name) await q('update transactions set category=$4 where user_id=$1 and type=$2 and category=$3', [req.uid, old.type, old.name, name]);
  res.json(await userCats(req.uid));
}));

app.delete('/api/categories/:id', auth, ah(async (req, res) => {
  await q('delete from categories where id=$1 and user_id=$2', [+req.params.id, req.uid]);
  res.json(await userCats(req.uid));
}));

app.put('/api/settings', auth, ah(async (req, res) => {
  const { name, currentPassword, newPassword } = req.body || {};
  if (name !== undefined) {
    if (!String(name).trim()) return bad(res, 'Nama wajib diisi');
    await q('update users set name=$2 where id=$1', [req.uid, String(name).trim().slice(0, 60)]);
  }
  if (newPassword) {
    if (newPassword.length < 8) return bad(res, 'Kata sandi baru minimal 8 karakter');
    const [u] = await q('select password_hash from users where id=$1', [req.uid]);
    if (!(await bcrypt.compare(currentPassword || '', u.password_hash))) return bad(res, 'Kata sandi saat ini salah');
    await q('update users set password_hash=$2 where id=$1', [req.uid, await bcrypt.hash(newPassword, 10)]);
  }
  const [u] = await q('select id,name,email from users where id=$1', [req.uid]);
  res.json(u);
}));

/* ---------- Transaksi ---------- */
function parseTx(b = {}) {
  const amount = Math.round(Number(b.amount));
  const category = String(b.category || '').trim().slice(0, 40);
  const note = String(b.note || '').trim().slice(0, 120);
  const date = String(b.date || '');
  if (!['income', 'expense'].includes(b.type)) return { error: 'Jenis transaksi tidak valid' };
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e13) return { error: 'Nominal harus lebih dari 0' };
  if (!category) return { error: 'Kategori wajib diisi' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(new Date(date))) return { error: 'Tanggal tidak valid' };
  return { v: [b.type, amount, category, note, date] };
}
const TX_COLS = `id,type,amount::float8 amount,category,note,to_char(date,'YYYY-MM-DD') date`;

app.get('/api/transactions', auth, ah(async (req, res) => {
  const p = [req.uid];
  let w = 'user_id=$1';
  const { q: term, type, month, category } = req.query;
  if (term) {
    p.push('%' + String(term).replace(/[%_\\]/g, '\\$&') + '%');
    w += ` and (note ilike $${p.length} or category ilike $${p.length})`;
  }
  if (['income', 'expense'].includes(type)) { p.push(type); w += ` and type=$${p.length}`; }
  if (/^\d{4}-\d{2}$/.test(month || '')) { p.push(month); w += ` and to_char(date,'YYYY-MM')=$${p.length}`; }
  if (category) { p.push(String(category).slice(0, 40)); w += ` and category=$${p.length}`; }
  // Rentang tanggal (dipakai tab Harian/Mingguan/Bulanan/Tahunan di mobile)
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !isNaN(new Date(s));
  if (isDate(req.query.from)) { p.push(req.query.from); w += ` and date>=$${p.length}`; }
  if (isDate(req.query.to)) { p.push(req.query.to); w += ` and date<=$${p.length}`; }
  const limit = Math.min(Math.max(+req.query.limit || 20, 1), 100);
  const offset = Math.max(+req.query.offset || 0, 0);
  const items = await q(`select ${TX_COLS} from transactions where ${w} order by date desc,id desc limit ${limit} offset ${offset}`, p);
  const [{ count }] = await q(`select count(*)::int count from transactions where ${w}`, p);
  const out = { items, total: count };
  if (req.query.groups === '1') { // ringkasan & total per hari untuk tampilan daftar bertanggal
    const sums = await q(`select type,sum(amount)::float8 s from transactions where ${w} group by type`, p);
    out.summary = { income: sums.find((r) => r.type === 'income')?.s || 0, expense: sums.find((r) => r.type === 'expense')?.s || 0 };
    out.days = {};
    if (items.length) {
      const dr = await q(`select to_char(date,'YYYY-MM-DD') d,type,sum(amount)::float8 s from transactions where ${w} and date>=$${p.length + 1} and date<=$${p.length + 2} group by 1,2`, [...p, items[items.length - 1].date, items[0].date]);
      for (const r of dr) (out.days[r.d] ||= { income: 0, expense: 0 })[r.type] = r.s;
    }
  }
  res.json(out);
}));

// Rekap per periode untuk tab mobile: mingguan (minggu dalam 1 bulan, Minggu–Sabtu), bulanan (12 bulan dalam 1 tahun), tahunan (semua tahun).
app.get('/api/periods', auth, ah(async (req, res) => {
  const mode = ['mingguan', 'bulanan', 'tahunan'].includes(req.query.mode) ? req.query.mode : 'bulanan';
  const today = todayWIB();
  const ym = /^\d{4}-\d{2}$/.test(req.query.ym || '') ? req.query.ym : today.slice(0, 7);
  const y = ym.slice(0, 4);
  const sumOf = (data, test) => data.reduce((a, r) => (test(r.k) ? (a[r.type] += r.s, a) : a), { income: 0, expense: 0 });
  let rows, from, to, fmt;
  if (mode === 'mingguan') { from = ym + '-01'; to = addDays(addMonths(ym, 1) + '-01', -1); fmt = 'YYYY-MM-DD'; }
  else if (mode === 'bulanan') { from = `${y}-01-01`; to = `${y}-12-31`; fmt = 'YYYY-MM'; }
  else { from = '0001-01-01'; to = '9999-12-31'; fmt = 'YYYY'; }
  const data = await q(`select to_char(date,'${fmt}') k,type,sum(amount)::float8 s from transactions where user_id=$1 and date>=$2 and date<=$3 group by 1,2`, [req.uid, from, to]);
  if (mode === 'mingguan') {
    rows = [];
    for (let ws = addDays(from, -new Date(from + 'T00:00:00Z').getUTCDay()); ws <= to; ws = addDays(ws, 7)) {
      const we = addDays(ws, 6), a = ws < from ? from : ws, b = we > to ? to : we;
      rows.push({ n: rows.length + 1, from: ws, to: we, ...sumOf(data, (k) => k >= a && k <= b), current: today >= ws && today <= we });
    }
  } else if (mode === 'bulanan') {
    const last = y < today.slice(0, 4) ? 12 : y === today.slice(0, 4) ? +today.slice(5, 7) : 0;
    rows = Array.from({ length: last }, (_, i) => { const key = `${y}-${pad(i + 1)}`; return { key, label: MON[i], ...sumOf(data, (k) => k === key), current: key === today.slice(0, 7) }; });
  } else {
    const first = Math.min(+today.slice(0, 4), ...data.map((r) => +r.k));
    rows = Array.from({ length: +today.slice(0, 4) - first + 1 }, (_, i) => { const key = String(+today.slice(0, 4) - i); return { key, label: key, ...sumOf(data, (k) => k === key), current: key === today.slice(0, 4) }; });
  }
  const total = sumOf(data, () => true);
  res.json({ mode, ym, income: total.income, expense: total.expense, rows: mode === 'mingguan' ? rows.reverse() : mode === 'bulanan' ? rows.reverse() : rows });
}));

app.post('/api/transactions', auth, ah(async (req, res) => {
  const { v, error } = parseTx(req.body);
  if (error) return bad(res, error);
  const [row] = await q(`insert into transactions(user_id,type,amount,category,note,date) values($1,$2,$3,$4,$5,$6) returning ${TX_COLS}`, [req.uid, ...v]);
  res.status(201).json(row);
}));

app.put('/api/transactions/:id', auth, ah(async (req, res) => {
  const { v, error } = parseTx(req.body);
  if (error) return bad(res, error);
  const [row] = await q(`update transactions set type=$3,amount=$4,category=$5,note=$6,date=$7 where id=$1 and user_id=$2 returning ${TX_COLS}`, [+req.params.id, req.uid, ...v]);
  row ? res.json(row) : res.status(404).json({ error: 'Transaksi tidak ditemukan' });
}));

app.delete('/api/transactions/:id', auth, ah(async (req, res) => {
  await q('delete from transactions where id=$1 and user_id=$2', [+req.params.id, req.uid]);
  res.json({ ok: true });
}));

/* ---------- Target tabungan ---------- */
function parseTarget(b = {}) {
  const name = String(b.name || '').trim().slice(0, 60);
  const target = Math.round(Number(b.target_amount));
  const saved = Math.round(Number(b.saved_amount || 0));
  const deadline = b.deadline ? String(b.deadline) : null;
  if (!name) return { error: 'Nama target wajib diisi' };
  if (!Number.isFinite(target) || target <= 0 || target > 1e13) return { error: 'Nominal target harus lebih dari 0' };
  if (!Number.isFinite(saved) || saved < 0) return { error: 'Dana terkumpul tidak valid' };
  if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return { error: 'Tenggat tidak valid' };
  return { v: [name, target, saved, deadline] };
}
const TG_COLS = `id,name,target_amount::float8 target_amount,saved_amount::float8 saved_amount,to_char(deadline,'YYYY-MM-DD') deadline`;

app.get('/api/targets', auth, ah(async (req, res) => {
  const limit = Math.min(Math.max(+req.query.limit || 100, 1), 100);
  res.json(await q(`select ${TG_COLS} from targets where user_id=$1 order by created_at desc limit ${limit}`, [req.uid]));
}));

app.post('/api/targets', auth, ah(async (req, res) => {
  const { v, error } = parseTarget(req.body);
  if (error) return bad(res, error);
  const [row] = await q(`insert into targets(user_id,name,target_amount,saved_amount,deadline) values($1,$2,$3,$4,$5) returning ${TG_COLS}`, [req.uid, ...v]);
  res.status(201).json(row);
}));

app.put('/api/targets/:id', auth, ah(async (req, res) => {
  const { v, error } = parseTarget(req.body);
  if (error) return bad(res, error);
  const [row] = await q(`update targets set name=$3,target_amount=$4,saved_amount=$5,deadline=$6 where id=$1 and user_id=$2 returning ${TG_COLS}`, [+req.params.id, req.uid, ...v]);
  row ? res.json(row) : res.status(404).json({ error: 'Target tidak ditemukan' });
}));

app.post('/api/targets/:id/deposit', auth, ah(async (req, res) => {
  const amount = Math.round(Number(req.body?.amount));
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e13) return bad(res, 'Nominal harus lebih dari 0');
  const [row] = await q(`update targets set saved_amount=saved_amount+$3 where id=$1 and user_id=$2 returning ${TG_COLS}`, [+req.params.id, req.uid, amount]);
  row ? res.json(row) : res.status(404).json({ error: 'Target tidak ditemukan' });
}));

app.delete('/api/targets/:id', auth, ah(async (req, res) => {
  await q('delete from targets where id=$1 and user_id=$2', [+req.params.id, req.uid]);
  res.json({ ok: true });
}));

/* ---------- Cicilan ---------- */
function parseInst(b = {}) {
  const name = String(b.name || '').trim().slice(0, 60);
  const type = String(b.type || 'Lainnya').trim().slice(0, 30) || 'Lainnya';
  const price = Math.round(Number(b.price));
  const rate = Number(b.interest_rate || 0);
  const tenor = Math.round(Number(b.tenor_months));
  const paid = Math.round(Number(b.paid_count || 0));
  const method = b.method === 'flat' ? 'flat' : 'anuitas';
  if (!name) return { error: 'Nama cicilan wajib diisi' };
  if (!Number.isFinite(price) || price <= 0 || price > 1e13) return { error: 'Harga harus lebih dari 0' };
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) return { error: 'Bunga per tahun harus antara 0 dan 100' };
  if (!Number.isFinite(tenor) || tenor < 1 || tenor > 600) return { error: 'Tenor harus 1–600 bulan' };
  if (!Number.isFinite(paid) || paid < 0 || paid > tenor) return { error: 'Angsuran ke- tidak boleh melebihi tenor' };
  return { v: [name, type, price, rate, tenor, paid, method] };
}
const IN_COLS = 'id,name,type,price::float8 price,interest_rate::float8 interest_rate,tenor_months,paid_count,method';

app.get('/api/installments', auth, ah(async (req, res) => {
  res.json(await q(`select ${IN_COLS} from installments where user_id=$1 order by created_at desc`, [req.uid]));
}));

app.post('/api/installments', auth, ah(async (req, res) => {
  const { v, error } = parseInst(req.body);
  if (error) return bad(res, error);
  const [row] = await q(`insert into installments(user_id,name,type,price,interest_rate,tenor_months,paid_count,method) values($1,$2,$3,$4,$5,$6,$7,$8) returning ${IN_COLS}`, [req.uid, ...v]);
  res.status(201).json(row);
}));

app.put('/api/installments/:id', auth, ah(async (req, res) => {
  const { v, error } = parseInst(req.body);
  if (error) return bad(res, error);
  const [row] = await q(`update installments set name=$3,type=$4,price=$5,interest_rate=$6,tenor_months=$7,paid_count=$8,method=$9 where id=$1 and user_id=$2 returning ${IN_COLS}`, [+req.params.id, req.uid, ...v]);
  row ? res.json(row) : res.status(404).json({ error: 'Cicilan tidak ditemukan' });
}));

app.post('/api/installments/:id/pay', auth, ah(async (req, res) => {
  const [row] = await q(`update installments set paid_count=least(paid_count+1,tenor_months) where id=$1 and user_id=$2 returning ${IN_COLS}`, [+req.params.id, req.uid]);
  row ? res.json(row) : res.status(404).json({ error: 'Cicilan tidak ditemukan' });
}));

app.delete('/api/installments/:id', auth, ah(async (req, res) => {
  await q('delete from installments where id=$1 and user_id=$2', [+req.params.id, req.uid]);
  res.json({ ok: true });
}));

/* ---------- Ringkasan & grafik ---------- */
const pad = (n) => String(n).padStart(2, '0');
const todayWIB = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
const addDays = (s, d) => { const t = new Date(s + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + d); return t.toISOString().slice(0, 10); };
const addMonths = (ym, d) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + d, 1)).toISOString().slice(0, 7); };
const pct = (a, b) => (b ? Math.round(((a - b) / Math.abs(b)) * 1000) / 10 : null);
const DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

app.get('/api/summary', auth, ah(async (req, res) => {
  const period = ['harian', 'bulanan', 'tahunan'].includes(req.query.period) ? req.query.period : 'bulanan';
  const today = todayWIB();
  const Y = +today.slice(0, 4);
  const cm = today.slice(0, 7), pm = addMonths(cm, -1), nm = addMonths(cm, 1);

  // KPI bulan ini vs bulan lalu
  const rows = await q(`select to_char(date,'YYYY-MM') k,type,sum(amount)::float8 s from transactions where user_id=$1 and date>=$2 and date<$3 group by 1,2`, [req.uid, pm + '-01', nm + '-01']);
  const g = (k, t) => rows.find((r) => r.k === k && r.type === t)?.s || 0;
  const cur = { income: g(cm, 'income'), expense: g(cm, 'expense') };
  const prev = { income: g(pm, 'income'), expense: g(pm, 'expense') };
  const [bal] = await q(`select coalesce(sum(case when type='income' then amount else -amount end),0)::float8 total,
    coalesce(sum(case when type='income' then amount else -amount end) filter (where date<$2),0)::float8 prev
    from transactions where user_id=$1`, [req.uid, cm + '-01']);
  const catRows = await q(`select category, sum(amount)::float8 s from transactions where user_id=$1 and type='expense' and date>=$2 and date<$3 group by 1 order by 2 desc`, [req.uid, cm + '-01', nm + '-01']);
  const ratio = (i, e) => (i > 0 ? Math.round(((i - e) / i) * 1000) / 10 : 0);
  const kpi = {
    balance: bal.total, balanceChange: pct(bal.total, bal.prev),
    income: cur.income, incomeChange: pct(cur.income, prev.income),
    expense: cur.expense, expenseChange: pct(cur.expense, prev.expense),
    savingsRatio: ratio(cur.income, cur.expense),
    savingsRatioChange: +(ratio(cur.income, cur.expense) - ratio(prev.income, prev.expense)).toFixed(1),
  };

  // Grafik cash flow
  let keys, fmt, from, to, barKeys, curKeys, prevKeys, title, label, activeKey;
  if (period === 'harian') {
    keys = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
    fmt = 'YYYY-MM-DD'; from = keys[0]; to = addDays(today, 1);
    barKeys = keys.slice(7); curKeys = barKeys; prevKeys = keys.slice(0, 7);
    title = '7 Hari Terakhir'; label = (k) => DAYS[new Date(k + 'T00:00:00Z').getUTCDay()];
    activeKey = today;
  } else if (period === 'bulanan') {
    keys = [`${Y - 1}-12`, ...Array.from({ length: 12 }, (_, i) => `${Y}-${pad(i + 1)}`)];
    fmt = 'YYYY-MM'; from = `${Y - 1}-12-01`; to = `${Y + 1}-01-01`;
    barKeys = keys.slice(1); curKeys = [cm]; prevKeys = [pm];
    title = `${MONTHS[+cm.slice(5) - 1]} ${Y}`; label = (k) => MON[+k.slice(5) - 1];
    activeKey = cm;
  } else {
    keys = Array.from({ length: 7 }, (_, i) => String(Y - 6 + i));
    fmt = 'YYYY'; from = `${Y - 6}-01-01`; to = `${Y + 1}-01-01`;
    barKeys = keys.slice(1); curKeys = [String(Y)]; prevKeys = [String(Y - 1)];
    title = `Tahun ${Y}`; label = (k) => k;
    activeKey = String(Y);
  }
  const data = await q(`select to_char(date,'${fmt}') k,type,sum(amount)::float8 s from transactions where user_id=$1 and date>=$2 and date<$3 group by 1,2`, [req.uid, from, to]);
  const val = (k, t) => data.find((r) => r.k === k && r.type === t)?.s || 0;
  const tot = (ks) => {
    const income = ks.reduce((a, k) => a + val(k, 'income'), 0);
    const expense = ks.reduce((a, k) => a + val(k, 'expense'), 0);
    return { income, expense, net: income - expense };
  };
  const current = tot(curKeys), previous = tot(prevKeys);
  res.json({
    kpi,
    categories: catRows.map((r) => ({ name: r.category, amount: r.s })),
    chart: {
      period, title, current, previous, change: pct(current.income, previous.income),
      bars: barKeys.map((k) => ({ label: label(k), income: val(k, 'income'), expense: val(k, 'expense'), active: k === activeKey })),
    },
  });
}));

/* ---------- Export CSV ---------- */
app.get('/api/export.csv', auth, ah(async (req, res) => {
  const rows = await q(`select ${TX_COLS} from transactions where user_id=$1 order by date desc,id desc`, [req.uid]);
  const cell = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const csv = ['Tanggal,Jenis,Kategori,Catatan,Nominal',
    ...rows.map((r) => [r.date, r.type === 'income' ? 'Pemasukan' : 'Pengeluaran', cell(r.category), cell(r.note), r.amount].join(','))].join('\n');
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="laporan-sakuku.csv"' });
  res.send('\ufeff' + csv);
}));

app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint tidak ditemukan' }));
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  console.error(err);
  res.status(500).json({ error: 'Terjadi kesalahan pada server' });
});

module.exports = app;
