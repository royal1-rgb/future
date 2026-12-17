(() => {
'use strict';

/* ---------- Util ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rp = (n) => 'Rp ' + Math.abs(Math.round(n || 0)).toLocaleString('id-ID');
const rpc = (n) => 'Rp' + Math.abs(Math.round(n || 0)).toLocaleString('id-ID');
const rp2 = (n) => 'Rp ' + Math.abs(n || 0).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const r2 = (x) => Math.round(x * 100) / 100;
const num = (s) => +String(s || '').replace(/\D/g, '');
const pc = (v) => (v == null ? '–' : (v > 0 ? '+' : '') + String(v).replace('.', ',') + '%');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const fdate = (s) => { const [y, m, d] = s.split('-'); return `${d} ${MON[+m - 1]} ${y}`; };
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
const debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const ico = (n, s = 20, fill) => `<span class="material-symbols-outlined" aria-hidden="true" style="font-size:${s}px${fill ? ";font-variation-settings:'FILL' 1" : ''}">${n}</span>`;

const CATS = {
  income: ['Gaji', 'Bonus', 'Investasi', 'Lainnya'],
  expense: ['Kebutuhan', 'Makanan', 'Transportasi', 'Utilitas', 'Hiburan', 'Belanja', 'Kesehatan', 'Pendidikan', 'Lainnya'],
};
const CAT_ICON = { Gaji: 'payments', Bonus: 'redeem', Investasi: 'trending_up', Kebutuhan: 'shopping_bag', Makanan: 'restaurant', Transportasi: 'directions_car', Utilitas: 'bolt', Hiburan: 'movie', Belanja: 'shopping_cart', Kesehatan: 'favorite', Pendidikan: 'school', Lainnya: 'category' };

const INP = 'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary';
const BTN = 'inline-flex items-center justify-center gap-gutter-sm px-4 py-2.5 rounded font-label text-label-lg transition-colors duration-state-change ease-state-change disabled:opacity-60';
const BTN_P = `${BTN} bg-light-primary-container text-light-on-primary hover:bg-light-primary`;
const BTN_S = `${BTN} bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low`;
const CARD = 'bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md';
const ICON_BTN = 'inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface transition-colors duration-state-change';

const state = { user: null, period: 'bulanan' };

// Privasi: saldo & pemasukan disamarkan secara default.
const hidden = () => { try { return sessionStorage.getItem('sk_show') !== '1'; } catch { return true; } };
const sec = (t, mask = 'Rp ******') => `<span data-secret="${esc(t)}" data-mask="${esc(mask)}">${hidden() ? esc(mask) : esc(t)}</span>`;
const eyeLabel = () => (hidden() ? 'Tampilkan saldo dan pemasukan' : 'Sembunyikan saldo dan pemasukan');
const eyeBtn = (cls = ICON_BTN) => `<button type="button" data-eye aria-pressed="${!hidden()}" aria-label="${eyeLabel()}" title="${eyeLabel()}" class="${cls} shrink-0">${ico(hidden() ? 'visibility' : 'visibility_off', 20)}</button>`;

async function api(path, opts = {}) {
  const r = await fetch('/api' + path, {
    credentials: 'same-origin', ...opts,
    headers: { 'Content-Type': 'application/json' },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (r.status === 401 && state.user) { state.user = null; route(); }
    const e = new Error(j.error || 'Terjadi kesalahan'); e.status = r.status; throw e;
  }
  return j;
}

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded bg-light-inverse-surface text-light-inverse-on-surface text-body-md shadow-lg';
  t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
}

/* ---------- Komponen kecil ---------- */
const chip = (v, good = 'up') => {
  if (v == null) return '';
  const ok = good === 'up' ? v >= 0 : v <= 0;
  return `<span class="font-label text-label-sm px-2 py-0.5 rounded-sm tabular-nums ${ok ? 'bg-success-container text-on-success-container' : 'bg-light-error-container text-light-on-error-container'}">${pc(v)}</span>`;
};
const empty = (msg) => `<li class="list-none text-center text-body-md text-light-on-surface-variant py-gutter-xl">${msg}</li>`;
const field = (label, name, attrs = '', val = '') => `<label class="flex flex-col gap-1.5"><span class="font-label text-label-md text-light-on-surface-variant">${label}</span><input name="${name}" value="${esc(val)}" ${attrs} class="${INP}"></label>`;
const brand = (sm) => `<div class="flex items-center gap-gutter-sm"><div class="${sm ? 'w-6 h-6' : 'w-8 h-8'} rounded bg-light-primary-container text-light-on-primary flex items-center justify-center shrink-0">${ico('account_balance_wallet', sm ? 14 : 18, 1)}</div><span class="font-headline ${sm ? 'text-title-md' : 'text-headline-sm'}">Future Money Project</span></div>`;

function modal(title, body) {
  const el = document.createElement('div');
  el.className = 'fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 sm:p-4';
  el.innerHTML = `<div role="dialog" aria-modal="true" aria-label="${esc(title)}" class="w-full sm:max-w-md bg-light-surface-container-lowest rounded-t-lg sm:rounded-lg border border-light-outline-variant p-gutter-lg max-h-[90vh] overflow-y-auto shadow-xl"><div class="flex items-center justify-between mb-gutter-md"><h2 class="font-headline text-headline-sm">${esc(title)}</h2><button type="button" data-close aria-label="Tutup" class="${ICON_BTN}">${ico('close')}</button></div>${body}</div>`;
  const onKey = (e) => e.key === 'Escape' && close();
  const close = () => { el.remove(); document.removeEventListener('keydown', onKey); };
  el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('[data-close]')) close(); });
  el.querySelectorAll('[data-money]').forEach((i) => i.addEventListener('input', () => { const d = i.value.replace(/\D/g, ''); i.value = d ? (+d).toLocaleString('id-ID') : ''; }));
  document.addEventListener('keydown', onKey);
  document.body.appendChild(el);
  el.querySelector('input:not([type=radio]),select')?.focus();
  return { el, close };
}

function formModal(title, fields, submit, onSubmit) {
  const m = modal(title, `<form class="flex flex-col gap-gutter-md" novalidate>${fields}<p data-err class="text-body-sm text-light-error hidden"></p><div class="flex justify-end gap-gutter-sm pt-1"><button type="button" data-close class="${BTN_S}">Batal</button><button class="${BTN_P}">${submit}</button></div></form>`);
  const f = m.el.querySelector('form');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = f.querySelector('[data-err]'), b = f.querySelector('button:not([type])');
    err.classList.add('hidden'); b.disabled = true;
    try { await onSubmit(Object.fromEntries(new FormData(f)), m.close); }
    catch (x) { err.textContent = x.message; err.classList.remove('hidden'); }
    b.disabled = false;
  });
  return m;
}

/* ---------- Kategori ---------- */
async function loadCats() {
  state.cats = await api('/categories');
  CATS.income = state.cats.income.map((c) => c.name); CATS.expense = state.cats.expense.map((c) => c.name);
  ALL_CATS = [...new Set([...CATS.income, ...CATS.expense])];
}

function catModal() {
  const m = modal('Kelola Kategori', '<div data-body class="flex flex-col gap-gutter-md"></div>');
  const body = m.el.querySelector('[data-body]');
  let editing = null, err = '';
  const draw = () => {
    body.innerHTML = [['expense', 'Pengeluaran'], ['income', 'Pemasukan']].map(([t, l]) => `<section class="flex flex-col gap-gutter-sm"><h3 class="font-title text-title-sm">${l}</h3>
      <ul class="flex flex-col rounded border border-light-outline-variant overflow-hidden">${state.cats[t].map((c) => (editing === c.id
        ? `<li class="p-2 border-b border-light-outline-variant last:border-b-0"><form data-save="${c.id}" class="flex items-center gap-2"><input name="name" value="${esc(c.name)}" maxlength="40" aria-label="Nama kategori" class="${INP} !py-1.5"><button class="${BTN_P} !px-3 !py-1.5 shrink-0">Simpan</button><button type="button" data-cancel class="${BTN_S} !px-3 !py-1.5 shrink-0">Batal</button></form></li>`
        : `<li class="flex items-center justify-between gap-2 pl-3 pr-1 py-1.5 border-b border-light-outline-variant last:border-b-0"><span class="font-body text-body-md min-w-0 break-words">${esc(c.name)}</span><span class="flex shrink-0"><button type="button" data-edit="${c.id}" aria-label="Ubah ${esc(c.name)}" class="${ICON_BTN}">${ico('edit', 18)}</button><button type="button" data-del="${c.id}" aria-label="Hapus ${esc(c.name)}" class="${ICON_BTN}">${ico('delete', 18)}</button></span></li>`)).join('') || '<li class="px-3 py-2 text-body-sm text-light-on-surface-variant">Belum ada kategori.</li>'}</ul>
      <form data-add="${t}" class="flex gap-2"><input name="name" maxlength="40" placeholder="Kategori ${l.toLowerCase()} baru" aria-label="Kategori ${l.toLowerCase()} baru" autocomplete="off" class="${INP}"><button class="${BTN_P} shrink-0">${ico('add', 18)}Tambah</button></form></section>`).join('')
      + `<p class="text-body-sm text-light-error ${err ? '' : 'hidden'}">${esc(err)}</p><p class="text-body-sm text-light-on-surface-variant">Mengubah nama kategori ikut mengubah nama di transaksi yang sudah ada.</p>`;
    body.querySelector('[data-save] input')?.focus();
  };
  const run = async (fn, okMsg) => {
    err = '';
    try { state.cats = await fn(); await loadCats(); editing = null; if (okMsg) toast(okMsg); }
    catch (x) { err = x.message; }
    draw();
  };
  body.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.edit) { editing = +b.dataset.edit; err = ''; draw(); }
    else if (b.dataset.cancel !== undefined) { editing = null; err = ''; draw(); }
    else if (b.dataset.del) {
      const c = [...state.cats.income, ...state.cats.expense].find((x) => x.id === +b.dataset.del);
      if (confirm(`Hapus kategori "${c.name}"?\nTransaksi lama tetap tersimpan dengan nama ini.`)) run(() => api('/categories/' + c.id, { method: 'DELETE' }), 'Kategori dihapus');
    }
  });
  body.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = new FormData(e.target).get('name');
    if (e.target.dataset.add) run(() => api('/categories', { method: 'POST', body: { type: e.target.dataset.add, name } }), 'Kategori ditambah');
    else if (e.target.dataset.save) run(() => api('/categories/' + e.target.dataset.save, { method: 'PUT', body: { name } }), 'Kategori diubah');
  });
  draw();
}

/* ---------- Modal transaksi & target ---------- */
function txModal(tx = {}) {
  const t0 = tx.type || 'expense';
  // kategori transaksi lama yang sudah dihapus dari daftar tetap ditampilkan agar tidak berubah diam-diam
  const opts = (t) => (tx.category && t === t0 && !CATS[t].includes(tx.category) ? [...CATS[t], tx.category] : CATS[t]).map((c) => `<option ${tx.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('');
  const seg = ['expense', 'income'].map((t) => `<label class="cursor-pointer"><input type="radio" name="type" value="${t}" class="peer sr-only" ${t === t0 ? 'checked' : ''}><span class="flex items-center justify-center px-3 py-2.5 rounded border border-light-outline-variant font-label text-label-lg text-light-on-surface-variant peer-checked:bg-light-secondary-container peer-checked:text-light-on-secondary-container peer-checked:border-light-primary peer-focus-visible:ring-2 peer-focus-visible:ring-light-primary">${t === 'income' ? 'Pemasukan' : 'Pengeluaran'}</span></label>`).join('');
  const m = formModal(tx.id ? 'Ubah Transaksi' : 'Catat Transaksi', `
    <div class="grid grid-cols-2 gap-gutter-sm">${seg}</div>
    ${field('Nominal (Rp)', 'amount', 'inputmode="numeric" data-money placeholder="0" autocomplete="off"', tx.amount ? tx.amount.toLocaleString('id-ID') : '')}
    <label class="flex flex-col gap-1.5"><span class="font-label text-label-md text-light-on-surface-variant">Kategori</span><select name="category" class="${INP}">${opts(t0)}</select></label>
    ${field('Tanggal', 'date', 'type="date"', tx.date || today())}
    ${field('Catatan', 'note', 'maxlength="120" placeholder="Opsional, mis. Belanja bulanan"', tx.note || '')}
    ${tx.id ? `<button type="button" data-del-tx class="self-start inline-flex items-center gap-1 text-light-error font-label text-label-md hover:underline">${ico('delete', 16)}Hapus transaksi</button>` : ''}`,
  'Simpan', async (d, close) => {
    await api(tx.id ? `/transactions/${tx.id}` : '/transactions', { method: tx.id ? 'PUT' : 'POST', body: { ...d, amount: num(d.amount) } });
    close(); toast('Transaksi disimpan'); state.keepTf = true; route();
  });
  m.el.querySelector('[data-del-tx]')?.addEventListener('click', async () => {
    if (!confirm('Hapus transaksi ini?')) return;
    try { await api('/transactions/' + tx.id, { method: 'DELETE' }); m.close(); toast('Transaksi dihapus'); state.keepTf = true; route(); }
    catch (x) { toast(x.message); }
  });
  m.el.querySelectorAll('[name=type]').forEach((r) => r.addEventListener('change', () => {
    m.el.querySelector('[name=category]').innerHTML = CATS[r.value].map((c) => `<option>${esc(c)}</option>`).join('');
  }));
}

function targetModal(t = {}) {
  formModal(t.id ? 'Ubah Target' : 'Atur Target Baru', `
    ${field('Nama target', 'name', 'maxlength="60" placeholder="mis. Dana Darurat 6 Bulan"', t.name || '')}
    ${field('Nominal target (Rp)', 'target_amount', 'inputmode="numeric" data-money placeholder="0"', t.target_amount ? t.target_amount.toLocaleString('id-ID') : '')}
    ${field('Dana terkumpul (Rp)', 'saved_amount', 'inputmode="numeric" data-money placeholder="0"', t.saved_amount ? t.saved_amount.toLocaleString('id-ID') : '')}
    ${field('Tenggat (opsional)', 'deadline', 'type="date"', t.deadline || '')}`,
  'Simpan', async (d, close) => {
    await api(t.id ? `/targets/${t.id}` : '/targets', { method: t.id ? 'PUT' : 'POST', body: { ...d, target_amount: num(d.target_amount), saved_amount: num(d.saved_amount) } });
    close(); toast('Target disimpan'); route();
  });
}

function depositModal(t) {
  formModal(`Tambah dana — ${t.name}`, field('Nominal (Rp)', 'amount', 'inputmode="numeric" data-money placeholder="0"'), 'Tambah Dana', async (d, close) => {
    await api(`/targets/${t.id}/deposit`, { method: 'POST', body: { amount: num(d.amount) } });
    close(); toast('Dana ditambahkan'); route();
  });
}

/* ---------- Item daftar ---------- */
function txItem(t, actions) {
  const inc = t.type === 'income';
  return `<li class="flex items-center justify-between gap-gutter-md p-2.5 lg:p-3 rounded-md bg-light-surface-container-low/60 border border-light-outline-variant">
    <div class="flex items-center gap-gutter-sm min-w-0">
      <div class="w-9 h-9 lg:w-10 lg:h-10 rounded flex items-center justify-center shrink-0 ${inc ? 'bg-success-container text-on-success-container' : 'bg-light-error-container text-light-on-error-container'}">${ico(CAT_ICON[t.category] || 'category')}</div>
      <div class="min-w-0"><p class="font-title text-title-sm truncate">${esc(t.note || t.category)}</p><p class="font-body text-body-sm text-light-on-surface-variant tabular-nums">${fdate(t.date)} • ${esc(t.category)}</p></div>
    </div>
    <div class="flex items-center gap-1 shrink-0">
      <span class="font-title text-title-sm tabular-nums ${inc ? 'text-success' : 'text-light-error'}">${inc ? '+' : '-'}${rp(t.amount)}</span>
      ${actions ? `<button type="button" data-edit="${t.id}" aria-label="Ubah transaksi" class="${ICON_BTN}">${ico('edit', 18)}</button><button type="button" data-del="${t.id}" aria-label="Hapus transaksi" class="${ICON_BTN}">${ico('delete', 18)}</button>` : ''}
    </div></li>`;
}

const tgStatus = (p) => (p >= 100 ? ['Tercapai', 'bg-success-container text-on-success-container'] : p >= 50 ? ['Berjalan', 'bg-warning-container text-on-warning-container'] : ['Aktif', 'bg-light-secondary-container text-light-on-secondary-container']);

function targetItem(t, actions, slide) {
  const p = Math.min(100, Math.round((t.saved_amount / t.target_amount) * 100));
  const [label, cls] = tgStatus(p);
  return `<div class="target-item ${slide ? 'snap-start shrink-0 w-[88%]' : ''} bg-light-surface-container-low/60 border border-light-outline-variant rounded-md p-3 flex items-center gap-gutter-md">
    <div class="w-12 h-12 lg:w-16 lg:h-16 rounded bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center shrink-0">${ico('savings', 28, 1)}</div>
    <div class="flex-1 min-w-0 flex flex-col gap-1.5">
      <div class="flex items-center justify-between gap-gutter-sm"><h3 class="font-title text-title-sm truncate">${esc(t.name)}</h3><span role="status" class="font-label text-label-sm px-2 py-0.5 rounded-sm shrink-0 tabular-nums ${cls}">${p}% ${label === 'Aktif' ? '' : label}</span></div>
      <div class="w-full h-2 rounded-full bg-light-surface-container overflow-hidden" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><div class="h-full rounded-full bg-light-primary-container" style="width:${p}%"></div></div>
      <div class="flex items-center justify-between gap-gutter-sm flex-wrap"><span class="font-body text-body-sm text-light-on-surface-variant tabular-nums">Terkumpul ${rp(t.saved_amount)}</span><span class="font-label text-label-md tabular-nums">Target ${rp(t.target_amount)}</span></div>
      ${t.deadline ? `<span class="font-body text-body-sm text-light-on-surface-variant">Tenggat ${fdate(t.deadline)}</span>` : ''}
      ${actions ? `<div class="flex items-center gap-1 -ml-1 pt-1"><button type="button" data-dep="${t.id}" class="${BTN_S} !py-1.5 !px-3 !text-label-md">${ico('add', 16)}Tambah dana</button><button type="button" data-edit="${t.id}" aria-label="Ubah target" class="${ICON_BTN}">${ico('edit', 18)}</button><button type="button" data-del="${t.id}" aria-label="Hapus target" class="${ICON_BTN}">${ico('delete', 18)}</button></div>` : ''}
    </div></div>`;
}

/* ---------- Shell ---------- */
const NAV = [['dashboard', 'Dashboard', 'dashboard'], ['transactions', 'Transactions', 'receipt_long'], ['target', 'Target', 'track_changes'], ['calendar', 'Calendar', 'calendar_month']];
const navLink = (k, l, i, on) => `<a href="#${k}" ${on ? 'aria-current="page"' : ''} class="flex items-center gap-gutter-sm px-3 py-2.5 rounded transition-colors duration-state-change ease-state-change ${on ? 'bg-light-secondary-container text-light-on-secondary-container font-label text-label-lg' : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface font-body text-body-md'}">${ico(i, 20, on)}<span>${l}</span></a>`;

// Menu bawah "Magnetic Dock": kotak putih meluncur (melar) mengikuti menu aktif, item aktif terangkat.
const NAV_SLOT = { dashboard: 0, transactions: 1, target: 3, pengaturan: 4 }; // slot 2 = tombol tambah
const NAV_LIFT = 14;
let navPrev = null;
const bottomNav = (active, fixedBar = true) => `<nav aria-label="Navigasi bawah" class="lg:hidden ${fixedBar ? 'fixed bottom-0 left-0 right-0' : 'relative shrink-0'} z-20 bg-light-surface-container-low border-t border-light-outline-variant px-2 py-2 grid grid-cols-5">
  <div id="nav-track" class="absolute inset-x-2 inset-y-2 pointer-events-none" aria-hidden="true"><span id="nav-puck" class="absolute left-0 top-0 h-full w-1/5 will-change-transform"><span class="block h-full mx-1 rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-[0_8px_18px_-6px_rgba(83,0,183,0.35)]"></span></span></div>
  ${[...NAV.slice(0, 2), null, NAV[2], ['pengaturan', 'Akun', 'person']].map((x) => {
  if (!x) return `<div class="relative z-10 flex justify-center"><button type="button" id="add-fab" aria-label="Catat transaksi" class="-mt-8 w-14 h-14 rounded-full bg-light-primary text-light-on-primary border-4 border-light-surface flex items-center justify-center shadow-lg active:scale-90 transition-transform duration-state-change">${ico('add', 28)}</button></div>`;
  const [k, l, i] = x, on = k === active;
  return `<a href="#${k}" ${on ? 'aria-current="page"' : ''} class="relative z-10 flex items-center justify-center py-1 ${on ? 'text-light-primary' : 'text-light-on-surface-variant'}"><span class="nav-in flex flex-col items-center gap-0.5 transition-transform duration-state-change active:scale-90" ${on ? `data-nav-on style="transform:translateY(-${NAV_LIFT}px)"` : ''}>${ico(i, 20, on)}<span class="font-label text-label-sm">${l}</span></span></a>`; }).join('')}</nav>`;

function animateNav(active) {
  const puck = $('#nav-puck'); if (!puck) return;
  const to = NAV_SLOT[active] ?? 0, from = navPrev ?? to;
  navPrev = to;
  const at = (n, y = NAV_LIFT, sx = 1, sy = 1) => `translate(${n * 100}%, -${y}px) scale(${sx}, ${sy})`;
  puck.style.transform = at(to);
  if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // 1) kotak melar saat meluncur lalu mengerut dengan sedikit memantul
  puck.animate([
    { transform: at(from), easing: 'cubic-bezier(0.4, 0, 0.2, 1)' },
    { transform: at((from + to) / 2, NAV_LIFT - 6, 1.35, 0.92), offset: 0.4, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
    { transform: at(to) },
  ], { duration: 560 });
  // 2) ikon + label menu aktif "terangkat" menyusul kotak
  const on = $('[data-nav-on]');
  if (on) on.animate([{ transform: 'translateY(0) scale(0.85)' }, { transform: `translateY(-${NAV_LIFT}px) scale(1)` }], { duration: 460, delay: 140, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)', fill: 'backwards' });
  // 3) percikan kecil ketika kotak tiba
  const track = $('#nav-track'); if (!track) return;
  const cols = ['#6D28D9', '#D3BBFF', '#FFB68B', '#15803D', '#5300B7'];
  setTimeout(() => {
    for (let n = 0; n < 9; n++) {
      const d = document.createElement('span'), a = (-Math.PI * (0.1 + 0.8 * Math.random())), r = 18 + Math.random() * 20, sz = 3 + Math.random() * 3;
      d.style.cssText = `position:absolute;left:${to * 20 + 10}%;top:-${NAV_LIFT}px;width:${sz}px;height:${sz}px;border-radius:9999px;background:${cols[n % cols.length]}`;
      track.appendChild(d);
      d.animate([{ transform: 'translate(-50%,0) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * r}px), ${Math.sin(a) * r}px) scale(0.3)`, opacity: 0 }], { duration: 550 + Math.random() * 200, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' }).onfinish = () => d.remove();
    }
  }, 300);
}

function shell(active) {
  const u = state.user || {};
  const ini = esc((u.name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase());
  const BANNER = { dashboard: '', transactions: 'Transaksi', target: 'Target' };
  const hasBanner = active in BANNER;
  const banner = !hasBanner ? '' : `<header class="lg:hidden relative shrink-0 h-[124px] overflow-hidden flex flex-col ${active === 'dashboard' ? 'justify-between' : 'justify-end'} px-gutter-md pt-3 pb-8 text-light-on-primary">
    <img src="/assets/hero.jpg" alt="" aria-hidden="true" class="absolute inset-0 w-full h-full object-cover" style="object-position:center 70%">
    <div class="absolute inset-0 bg-gradient-to-b from-hero-start/55 via-light-primary-container/30 to-hero-start/75" aria-hidden="true"></div>
    <svg class="absolute inset-x-0 bottom-0 w-full h-16 opacity-25" viewBox="0 0 360 64" preserveAspectRatio="none" aria-hidden="true"><path d="M0 34C60 8 120 8 180 30S300 56 360 24V64H0Z" fill="#fff"/></svg>
    ${active === 'dashboard' ? `<div class="relative flex items-center justify-between"><span class="w-9 h-9 rounded-xl bg-white/90 text-light-primary flex items-center justify-center font-label text-label-md">${ini}</span><a href="#pengaturan" aria-label="Pengaturan" class="w-9 h-9 rounded-xl bg-white/90 text-light-primary inline-flex items-center justify-center">${ico('settings', 20)}</a></div>` : ''}
    <div class="relative min-w-0">${active === 'dashboard' ? `<p class="font-body text-body-sm text-white/80">Selamat Datang,</p><h1 class="font-headline text-headline-sm truncate">${esc(u.name)}</h1>` : `<h1 class="font-headline text-headline-md">${BANNER[active]}</h1>`}</div>
  </header>`;
  const fit = ['dashboard', 'transactions', 'target', 'pengaturan'].includes(active); // mobile: tinggi dikunci setinggi layar (dashboard muat satu layar; transaksi: hanya daftar yang bergulir)
  $('#app').innerHTML = `<div class="zoomed fit-h mx-auto w-full max-w-[1480px] ${fit ? 'max-lg:min-h-0 max-lg:h-[100dvh] max-lg:overflow-hidden' : ''} min-h-screen lg:min-h-0 lg:overflow-hidden flex flex-col lg:flex-row lg:border-x lg:border-light-outline-variant bg-light-surface">
    ${banner}
    <aside id="sidebar" class="hidden lg:flex w-60 shrink-0 bg-light-surface-container-lowest border-r border-light-outline-variant flex-col justify-between p-gutter-lg gap-gutter-lg overflow-y-auto">
      <div class="flex flex-col gap-gutter-lg">
        <div class="hidden lg:block">${brand()}</div>
        <nav aria-label="Navigasi utama" class="flex flex-col gap-gutter-lg">
          <div class="flex flex-col gap-gutter-xs"><span class="font-label text-label-md text-light-on-surface-variant px-3 pb-1">Menu</span>${NAV.map(([k, l, i]) => navLink(k, l, i, k === active)).join('')}</div>
          <div class="flex flex-col gap-gutter-xs"><span class="font-label text-label-md text-light-on-surface-variant px-3 pb-1">Lainnya</span>${navLink('pengaturan', 'Pengaturan', 'settings', active === 'pengaturan')}</div>
        </nav>
      </div>
      <div class="promo bg-light-surface-container-low border border-light-outline-variant rounded-lg p-gutter-md flex flex-col items-center text-center gap-gutter-sm">
        <img src="/assets/saku.webp" alt="Ilustrasi brankas tabungan SakuKu" width="96" height="96" class="promo-img w-24 h-24 object-cover rounded-md">
        <p class="font-body text-body-sm text-light-on-surface-variant text-pretty">Pantau progres tabungan dan capai target finansialmu lebih cepat.</p>
        <a href="#target?new=1" class="w-full inline-flex items-center justify-center px-3 py-2 rounded bg-hero-start text-light-on-primary hover:bg-hero-end transition-colors duration-state-change font-label text-label-md">Atur Target Baru</a>
      </div>
    </aside>
    <main class="${hasBanner ? 'max-lg:-mt-5 max-lg:rounded-t-3xl max-lg:relative max-lg:z-10 max-lg:bg-light-surface ' + 'max-lg:!pt-2 max-lg:!px-1.5' : ''} flex-1 min-w-0 ${fit ? (active === 'dashboard' ? 'mfit ' : '') + 'min-h-0 overflow-hidden p-3 gap-2' : 'p-gutter-md pb-24 gap-gutter-md'} lg:p-gutter-lg lg:gap-gutter-md flex flex-col lg:overflow-y-auto">
      <section aria-label="Pencarian dan aksi cepat" class="relative rounded-lg overflow-hidden border border-light-outline-variant min-h-[112px] lg:min-h-[150px] lg:aspect-[4/1] lg:max-h-[320px] shrink-0 hidden ${active === 'calendar' ? '' : 'lg:flex'} flex-col justify-end p-3 lg:p-gutter-md bg-light-surface-container-low">
        <img src="/assets/hero.jpg" alt="Ilustrasi keluarga di depan rumah impian" class="absolute inset-0 w-full h-full object-cover" style="object-position:center 70%">
        <div class="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" aria-hidden="true"></div>
        <div class="relative z-10 flex flex-col gap-gutter-sm lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:gap-gutter-md">
          <label class="flex items-center gap-gutter-sm px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant focus-within:border-light-primary w-full lg:w-80">
            ${ico('search', 18)}<input id="global-search" type="search" placeholder="Cari transaksi atau target..." class="w-full border-0 bg-transparent p-0 text-body-sm lg:text-body-md placeholder:text-light-on-surface-variant focus:ring-0">
            <span class="hidden lg:inline font-mono text-mono-sm text-light-on-surface-variant shrink-0">⌘ K</span>
          </label>
          <div class="flex items-center gap-gutter-sm lg:flex-wrap">
            <a href="/api/export.csv" class="${BTN_S} flex-1 lg:flex-none !px-3 !py-2 lg:!px-4 lg:!py-2.5 !text-label-md lg:!text-label-lg">${ico('download', 18)}Export Laporan</a>
            <button type="button" id="add-tx" class="${BTN_P} flex-1 lg:flex-none !px-3 !py-2 lg:!px-4 lg:!py-2.5 !text-label-md lg:!text-label-lg">${ico('add', 18)}Catat Transaksi</button>
          </div>
        </div>
      </section>
      <div id="view" class="flex flex-col ${fit ? 'flex-1 min-h-0 gap-2' : 'gap-gutter-md'} lg:gap-gutter-md lg:flex-1 lg:min-h-0"></div>
    </main>${bottomNav(active, !fit)}</div>`;
  $('#add-tx').onclick = () => txModal();
  $('#add-fab').onclick = () => txModal();
  animateNav(active);
  $('#global-search').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.value.trim()) location.hash = '#transactions?q=' + encodeURIComponent(e.target.value.trim()); });
  $('#view').innerHTML = `<p class="text-body-md text-light-on-surface-variant py-gutter-xl text-center">Memuat…</p>`;
}

/* ---------- Dashboard ---------- */
const legend = (cls) => `<div class="${cls} items-center gap-gutter-md"><span class="inline-flex items-center gap-1.5"><span class="w-2 h-2 lg:w-2.5 lg:h-2.5 rounded-full bg-light-primary-container"></span><span class="font-body text-body-sm text-light-on-surface-variant">Pemasukan</span></span><span class="inline-flex items-center gap-1.5"><span class="w-2 h-2 lg:w-2.5 lg:h-2.5 rounded-full bg-light-secondary-container"></span><span class="font-body text-body-sm text-light-on-surface-variant">Pengeluaran</span></span></div>`;

const barsGrid = (bars) => {
  const max = Math.max(1, ...bars.flatMap((b) => [b.income, b.expense]));
  const h = (v) => (v ? Math.max(4, Math.round((v / max) * 100)) : 0);
  return `<div class="grid gap-gutter-sm h-full min-h-[72px] lg:min-h-[120px]" style="grid-template-columns:repeat(${bars.length},minmax(0,1fr))">` + bars.map((b) => `
    <div class="flex flex-col items-center gap-2 h-full min-h-0" title="${esc(b.label)} — masuk ${rp(b.income)}, keluar ${rp(b.expense)}">
      <div class="relative w-full max-w-[44px] flex-1 min-h-0"><div class="absolute inset-0 flex items-end justify-center gap-1">
        <div class="flex-1 rounded-t-md transition-colors duration-state-change ${b.active ? 'bg-gradient-to-t from-light-primary-container via-light-primary to-light-primary-container' : 'bg-light-primary-container/40 hover:bg-light-primary-container/70'}" style="height:${h(b.income)}%"></div>
        <div class="flex-1 rounded-t-md bg-light-secondary-container" style="height:${h(b.expense)}%"></div>
      </div></div>
      <span class="font-label text-label-sm tabular-nums ${b.active ? 'text-light-on-surface' : 'text-light-on-surface-variant'}">${esc(b.label)}</span>
    </div>`).join('') + '</div>';
};

// Mobile: grafik bulanan menampilkan 6 bulan terakhir (sampai bulan berjalan); desktop menampilkan semua.
const barsHtml = (bars) => {
  let win = bars;
  if (bars.length > 7) { const i = Math.max(0, bars.findIndex((b) => b.active)); const end = Math.max(i + 1, 6); win = bars.slice(end - 6, end); }
  return `<div class="h-full lg:hidden">${barsGrid(win)}</div><div class="h-full hidden lg:block">${barsGrid(bars)}</div>`;
};

const tabsHtml = () => ['harian', 'bulanan', 'tahunan'].map((p) => `<button type="button" role="tab" data-period="${p}" aria-selected="${p === state.period}" class="px-2.5 lg:px-3 py-1 rounded-sm font-label text-label-sm lg:text-label-md transition-colors duration-state-change ${p === state.period ? 'bg-light-surface-container-lowest text-light-primary shadow-sm' : 'text-light-on-surface-variant hover:text-light-on-surface'}">${p[0].toUpperCase() + p.slice(1)}</button>`).join('');

function sumHtml(c) {
  const m = Math.max(1, c.current.income, c.current.expense);
  const row = (l, v, cls, neg, secret) => `<div class="flex flex-col gap-2"><div class="flex items-center justify-between gap-gutter-sm"><span class="font-body text-body-md text-light-on-surface-variant">${l}</span><span class="font-title text-title-sm tabular-nums">${secret ? sec((neg ? '-' : '') + rp(v)) : (neg ? '-' : '') + rp(v)}</span></div><div class="w-full h-3 rounded-full bg-light-surface-container-low overflow-hidden"><div class="h-full rounded-full ${cls}" style="width:${Math.min(100, Math.round((Math.abs(v) / m) * 100))}%"></div></div></div>`;
  return `<header class="flex items-center justify-between gap-gutter-sm"><h2 class="font-headline text-headline-sm">${esc(c.title)}</h2>${c.change == null ? '' : `<div class="flex items-center gap-1.5">${chip(c.change)}<span class="font-body text-body-sm text-light-on-surface-variant">vs lalu</span></div>`}</header>
    <div class="flex flex-col gap-gutter-md">${row('Pemasukan', c.current.income, 'bg-light-primary-container', false, true)}${row('Pengeluaran', c.current.expense, 'bg-light-secondary-container')}${row('Selisih Bersih', c.current.net, 'bg-light-primary', c.current.net < 0, true)}</div>`;
}

function sumMobile(c) {
  return `<div class="flex items-center justify-between gap-gutter-sm"><span class="font-title text-title-sm">${esc(c.title)}</span>${c.change == null ? '' : `<span class="font-label text-label-sm px-2 py-0.5 rounded-sm tabular-nums ${c.change >= 0 ? 'bg-success-container text-on-success-container' : 'bg-light-error-container text-light-on-error-container'}">${pc(c.change)} vs lalu</span>`}</div><div class="flex items-center justify-between gap-gutter-sm"><span class="font-body text-body-sm text-light-on-surface-variant">Selisih Bersih</span><span class="font-title text-title-sm text-light-primary tabular-nums">${sec((c.current.net < 0 ? '-' : '') + rp(c.current.net))}</span></div>`;
}

async function viewDashboard() {
  shell('dashboard');
  const [s, tx, tg] = await Promise.all([api('/summary?period=' + state.period), api('/transactions?limit=5'), api('/targets?limit=6')]);
  const k = s.kpi;
  const kpi = (title, icon, iconCls, value, foot, eye, cls = '') => `<article class="h-full ${CARD} max-lg:!p-3 flex flex-col justify-between gap-2 lg:gap-gutter-sm ${cls}"><header class="flex items-center justify-between gap-gutter-sm"><h2 class="font-label text-label-md lg:font-title lg:text-title-sm text-light-on-surface-variant">${title}</h2><span class="${iconCls}">${ico(icon)}</span></header><div class="flex items-center justify-between gap-gutter-sm min-w-0"><p class="font-title text-title-md lg:font-headline lg:text-[24px] lg:leading-8 lg:font-bold tabular-nums truncate min-w-0">${value}</p>${eye ? eyeBtn() : ''}</div><div class="flex items-center gap-gutter-sm">${foot}</div></article>`;
  const foot = (c, t) => `${c}<span class="font-body text-body-sm text-light-on-surface-variant">${t}</span>`;
  const rasioStrip = `<article class="col-span-2 lg:hidden bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-3 flex items-center justify-between gap-gutter-sm"><div class="flex items-center gap-gutter-sm min-w-0"><div class="w-9 h-9 rounded bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center shrink-0">${ico('savings', 18)}</div><div class="min-w-0"><h2 class="font-title text-title-sm">Rasio Tabungan</h2><p class="font-body text-body-sm text-light-on-surface-variant">Dari total pemasukan</p></div></div><div class="flex items-center gap-gutter-sm shrink-0"><span class="font-headline text-headline-sm tabular-nums">${Math.max(0, k.savingsRatio).toString().replace('.', ',')}%</span><span class="font-label text-label-sm px-2 py-0.5 rounded-sm tabular-nums bg-light-secondary-container text-light-on-secondary-container">${pc(k.savingsRatioChange)}</span></div></article>`;
  // Grafik donat pengeluaran per kategori (bulan berjalan) - hanya mobile
  const catStrip = (() => {
    const all = (s.categories || []).filter((c) => c.amount > 0), total = all.reduce((a, c) => a + c.amount, 0);
    const wrap = (inner) => `<article class="col-span-2 lg:hidden ${CARD} !p-3 flex items-center gap-3 min-h-[104px]" aria-label="Pengeluaran per kategori bulan ini">${inner}</article>`;
    if (!total) return wrap('<p class="w-full text-center font-body text-body-sm text-light-on-surface-variant">Belum ada pengeluaran bulan ini.</p>');
    const items = all; // semua kategori
    const PAL = ['#5300B7', '#8B5CF6', '#C4B5FD', '#FFB68B', '#15803D', '#F59E0B', '#0EA5E9', '#EC4899', '#64748B', '#B45309', '#14B8A6', '#BA1A1A'];
    const COLORS = items.map((_, i) => PAL[i % PAL.length]);
    const pages = []; items.forEach((c, i) => { if (i % 4 === 0) pages.push([]); pages[pages.length - 1].push({ c, i }); });
    let off = 0;
    const arcs = items.map((c, i) => { const p = (c.amount / total) * 100, el = `<circle cx="18" cy="18" r="15.9155" fill="none" stroke="${COLORS[i]}" stroke-width="4.5" stroke-dasharray="${Math.max(0, p - (items.length > 1 ? 0.8 : 0)).toFixed(2)} ${(100 - p + (items.length > 1 ? 0.8 : 0)).toFixed(2)}" stroke-dashoffset="${(25 - off).toFixed(2)}"/>`; off += p; return el; }).join('');
    const short = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '').replace('.', ',') + ' jt' : n >= 1e3 ? Math.round(n / 1e3) + ' rb' : String(Math.round(n)));
    const pct = (v) => { const x = (v / total) * 100; return x > 0 && x < 1 ? '<1%' : Math.round(x) + '%'; };
    return wrap(`<div class="relative w-20 h-20 shrink-0"><svg viewBox="0 0 36 36" class="w-full h-full -rotate-0" role="img" aria-label="Diagram donat pengeluaran per kategori"><circle cx="18" cy="18" r="15.9155" fill="none" stroke="#EDE7F6" stroke-width="4.5"/>${arcs}</svg><div class="absolute inset-0 flex flex-col items-center justify-center leading-tight"><span class="font-body text-[9px] text-light-on-surface-variant">Total</span><span class="font-title text-[12px] font-semibold tabular-nums">${short(total)}</span></div></div>
      <div class="flex-1 min-w-0 flex flex-col gap-1"><h2 class="font-title text-label-md text-light-on-surface-variant">Pengeluaran per Kategori</h2><div id="cat-slide" class="flex overflow-x-auto snap-x snap-mandatory overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">${pages.map((pg) => `<ul class="snap-start shrink-0 w-full flex flex-col gap-0.5">${pg.map(({ c, i }) => `<li class="flex items-center gap-1.5 min-w-0"><span class="w-2 h-2 rounded-full shrink-0" style="background:${COLORS[i]}"></span><span class="flex-1 min-w-0 truncate font-body text-body-sm">${esc(c.name)}</span><span class="font-label text-label-md tabular-nums">${pct(c.amount)}</span></li>`).join('')}</ul>`).join('')}</div>${pages.length > 1 ? `<div id="cat-dots" class="flex justify-center gap-1 pt-0.5" aria-hidden="true">${pages.map((_, n) => `<span class="h-1 rounded-full transition-all ${n ? 'w-1 bg-light-outline-variant' : 'w-3 bg-light-primary'}"></span>`).join('')}</div>` : ''}</div>`);
  })();
  $('#view').innerHTML = `
  <section aria-label="Ringkasan saldo dan arus kas" class="shrink-0 grid grid-cols-2 lg:grid-cols-4 gap-gutter-sm lg:gap-gutter-md items-stretch">
    <article class="lg:hidden col-span-2 bg-gradient-to-br from-hero-start to-hero-end text-light-on-primary rounded-xl p-4 flex flex-col gap-1.5">
      <div class="flex items-center justify-between gap-gutter-sm"><span class="font-body text-body-md text-light-on-primary-container">Saldo Anda</span>${k.balanceChange == null ? '' : `<span class="font-label text-label-sm px-2 py-0.5 rounded-sm tabular-nums ${k.balanceChange >= 0 ? 'bg-success-container text-on-success-container' : 'bg-light-error-container text-light-on-error-container'}">${pc(k.balanceChange)}</span>`}</div>
      <div class="flex items-center justify-between gap-gutter-sm min-w-0"><p class="font-headline text-headline-lg tabular-nums truncate min-w-0">${sec((k.balance < 0 ? '-' : '') + rp(k.balance))}</p>${eyeBtn('inline-flex items-center justify-center w-8 h-8 rounded-full text-light-on-primary-container hover:bg-white/10 transition-colors duration-state-change')}</div>
      <div class="grid grid-cols-2 gap-gutter-sm pt-2 mt-0.5 border-t border-white/15">
        <div class="min-w-0"><p class="font-label text-label-sm text-light-on-primary-container inline-flex items-center gap-1"><span class="text-green-300">${ico('arrow_downward', 14)}</span>Pemasukan</p><p class="font-title text-title-sm tabular-nums truncate">${sec(rp(k.income))}</p></div>
        <div class="min-w-0"><p class="font-label text-label-sm text-light-on-primary-container inline-flex items-center gap-1"><span class="text-red-300">${ico('arrow_upward', 14)}</span>Pengeluaran</p><p class="font-title text-title-sm tabular-nums truncate">${rp(k.expense)}</p></div>
      </div>
    </article>
    <article class="h-full bg-gradient-to-br from-hero-start to-hero-end text-light-on-primary rounded-lg p-gutter-lg hidden lg:flex lg:col-span-1 flex-col justify-between gap-gutter-sm">
      <header class="flex items-center justify-between gap-gutter-sm"><h2 class="font-title text-title-sm text-light-on-primary-container">Total Sisa Saldo</h2><span class="text-light-on-primary-container">${ico('account_balance_wallet')}</span></header>
      <div class="flex items-center justify-between gap-gutter-sm min-w-0"><p class="font-headline text-headline-lg lg:text-[24px] tabular-nums truncate min-w-0">${sec((k.balance < 0 ? '-' : '') + rp(k.balance))}</p>${eyeBtn('inline-flex items-center justify-center w-8 h-8 rounded text-light-on-primary-container hover:bg-white/10 transition-colors duration-state-change')}</div>
      <div class="flex items-center gap-gutter-sm">${k.balanceChange == null ? '' : `<span class="font-label text-label-sm px-2 py-0.5 rounded-sm tabular-nums ${k.balanceChange >= 0 ? 'bg-success-container text-on-success-container' : 'bg-light-error-container text-light-on-error-container'}">${pc(k.balanceChange)}</span>`}<span class="font-body text-body-sm text-light-on-primary-container">dari bulan lalu</span></div>
    </article>
    ${kpi('Pemasukan', 'trending_up', 'text-success', sec(rp(k.income)), foot(chip(k.incomeChange), 'Bulan ini'), true, 'hidden lg:flex')}
    ${kpi('Pengeluaran', 'trending_down', 'text-light-error', rp(k.expense), foot(chip(k.expenseChange, 'down'), k.expenseChange != null && k.expenseChange > 0 ? 'Lebih boros' : 'Lebih hemat'), false, 'hidden lg:flex')}
    ${kpi('Rasio Tabungan', 'savings', 'text-light-primary-container', Math.max(0, k.savingsRatio).toString().replace('.', ',') + '%', foot(`<span class="font-label text-label-sm px-2 py-0.5 rounded-sm tabular-nums bg-light-secondary-container text-light-on-secondary-container">${pc(k.savingsRatioChange)}</span>`, 'Dari pemasukan'), false, 'hidden lg:flex')}
    ${rasioStrip}
    ${catStrip}
  </section>

  <section aria-label="Grafik arus kas dan ringkasan periode" class="grid grid-cols-1 lg:grid-cols-12 grid-rows-[minmax(0,1fr)] gap-gutter-md items-stretch flex-1 min-h-0 lg:min-h-[220px]">
    <article class="lg:col-span-8 h-full min-h-0 ${CARD} max-lg:!p-3 flex flex-col justify-between gap-2 lg:gap-gutter-md">
      <header class="flex items-center justify-between gap-gutter-sm lg:flex-wrap lg:gap-gutter-md">
        <div class="flex items-center gap-gutter-lg"><h2 class="font-headline text-headline-sm">Cash Flow</h2>${legend('hidden lg:flex')}</div>
        <div id="tabs" role="tablist" aria-label="Rentang waktu grafik cash flow" class="inline-flex items-center p-0.5 lg:p-1 rounded bg-light-surface-container-low border border-light-outline-variant gap-0.5 lg:gap-1">${tabsHtml()}</div>
      </header>
      ${legend('flex lg:hidden')}
      <div id="cf-bars" class="flex-1 min-h-[72px] lg:min-h-0" aria-live="polite">${barsHtml(s.chart.bars)}</div>
      <div id="cf-sum-m" class="lg:hidden pt-2 border-t border-light-outline-variant flex flex-col gap-2">${sumMobile(s.chart)}</div>
    </article>
    <article id="cf-sum" class="hidden lg:col-span-4 h-full min-h-0 ${CARD} lg:flex flex-col justify-between gap-gutter-md">${sumHtml(s.chart)}</article>
  </section>

  <section aria-label="Transaksi terakhir dan target keuangan" class="hidden lg:grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch lg:flex-1 lg:min-h-[220px] lg:grid-rows-[minmax(0,1fr)]">
    <article class="lg:col-span-6 h-full min-h-0 ${CARD} flex flex-col gap-gutter-md">
      <header class="flex items-center justify-between gap-gutter-sm"><h2 class="font-headline text-headline-sm">Transaksi Terakhir</h2><a href="#transactions" class="text-light-primary hover:underline font-label text-label-md">Lihat Semua</a></header>
      <label class="hidden lg:flex items-center gap-gutter-sm px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant">${ico('search', 18)}<input id="tx-search" type="search" placeholder="Cari catatan transaksi..." class="w-full border-0 bg-transparent p-0 text-body-sm placeholder:text-light-on-surface-variant focus:ring-0"></label>
      <ul id="tx-list" class="flex flex-col gap-gutter-sm lg:flex-1 lg:min-h-0 lg:overflow-y-auto">${tx.items.length ? tx.items.map((t) => txItem(t)).join('') : empty('Belum ada transaksi. Klik “Catat Transaksi” untuk memulai.')}</ul>
    </article>
    <article class="lg:col-span-6 h-full min-h-0 ${CARD} flex flex-col gap-gutter-md">
      <header class="flex items-center justify-between gap-gutter-sm"><h2 class="font-headline text-headline-sm">Your Recent Target</h2><div class="flex items-center gap-1">${tg.length > 1 ? `<button type="button" id="tg-prev" aria-label="Target sebelumnya" class="${ICON_BTN}">${ico('chevron_left', 22)}</button><button type="button" id="tg-next" aria-label="Target berikutnya" class="${ICON_BTN}">${ico('chevron_right', 22)}</button>` : ''}<a href="#target" class="ml-1 text-light-primary hover:underline font-label text-label-md">Kelola Target</a></div></header>
      <label class="hidden lg:flex items-center gap-gutter-sm px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant">${ico('search', 18)}<input id="target-search" type="search" placeholder="Cari target tabungan..." class="w-full border-0 bg-transparent p-0 text-body-sm placeholder:text-light-on-surface-variant focus:ring-0"></label>
      <div id="target-list" class="flex flex-row items-center gap-gutter-sm overflow-x-auto snap-x snap-mandatory scroll-smooth lg:flex-1 lg:min-h-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">${tg.length ? tg.map((t) => targetItem(t, false, true)).join('') : '<p class="text-center text-body-md text-light-on-surface-variant py-gutter-xl">Belum ada target. Buat target tabungan pertamamu.</p>'}</div>
    </article>
  </section>`;

  $('#tabs').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-period]'); if (!b) return;
    state.period = b.dataset.period; $('#tabs').innerHTML = tabsHtml();
    const r = await api('/summary?period=' + state.period);
    $('#cf-bars').innerHTML = barsHtml(r.chart.bars); $('#cf-sum').innerHTML = sumHtml(r.chart); $('#cf-sum-m').innerHTML = sumMobile(r.chart);
  });
  $('#tx-search').addEventListener('input', debounce(async (e) => {
    const r = await api('/transactions?limit=5&q=' + encodeURIComponent(e.target.value));
    $('#tx-list').innerHTML = r.items.length ? r.items.map((t) => txItem(t)).join('') : empty('Tidak ada transaksi yang cocok.');
  }));
  const cs = $('#cat-slide'), cd = $('#cat-dots');
  if (cs && cd) cs.addEventListener('scroll', () => { const n = Math.round(cs.scrollLeft / cs.clientWidth); [...cd.children].forEach((d, k) => { d.className = 'h-1 rounded-full transition-all ' + (k === n ? 'w-3 bg-light-primary' : 'w-1 bg-light-outline-variant'); }); }, { passive: true });
  const tl = $('#target-list');
  const slideBy = (d) => tl.scrollBy({ left: d * tl.clientWidth * 0.9, behavior: 'smooth' });
  if ($('#tg-prev')) { $('#tg-prev').onclick = () => slideBy(-1); $('#tg-next').onclick = () => slideBy(1); }
  $('#target-search').addEventListener('input', (e) => {
    const t = e.target.value.toLowerCase();
    document.querySelectorAll('.target-item').forEach((el) => { el.style.display = el.textContent.toLowerCase().includes(t) ? '' : 'none'; });
  });
}

/* ---------- Transactions ---------- */
const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
let ALL_CATS = [...new Set([...CATS.income, ...CATS.expense])];

// Satu grid per tanggal: 4 kolom (Kategori | Catatan | Pemasukan | Pengeluaran). Lebar kolom dipakai
// bersama (subgrid) oleh header tanggal & semua barisnya agar angka sejajar di bawah keterangan kolom.
// Di mobile awalan "Rp" disembunyikan supaya kolom muat; keterangan kolom sudah jelas di header.
const num0 = (n) => Math.round(Math.abs(n || 0)).toLocaleString('id-ID');
const RP = '<span class="max-lg:hidden">Rp</span>';
const AMT = 'text-right whitespace-nowrap font-title text-[13px] leading-5 lg:text-title-sm font-semibold tabular-nums';

const txRow = (t) => {
  const inc = t.type === 'income';
  return `<button type="button" data-edit="${t.id}" aria-label="Ubah transaksi ${esc(t.category)}" class="col-span-4 grid [grid-template-columns:subgrid] items-start px-2.5 py-1.5 lg:py-2.5 lg:px-3 text-left border-b border-light-outline-variant last:border-b-0 hover:bg-light-surface-container-low/60 transition-colors duration-state-change">
    <span class="min-w-0 font-body text-[10px] leading-4 lg:leading-5 lg:text-body-md text-light-on-surface-variant break-words">${esc(t.category)}</span>
    <span class="min-w-0 font-body text-[11px] leading-4 lg:leading-5 lg:text-body-md text-light-on-surface break-words">${esc(t.note)}</span>
    <span class="${AMT} max-lg:!text-[11px] max-lg:!leading-4 text-success">${inc ? `<span class="sr-only">Pemasukan </span>${RP}${sec(num0(t.amount), '***')}` : ''}</span>
    <span class="${AMT} max-lg:!text-[11px] max-lg:!leading-4 text-light-error">${inc ? '' : `<span class="sr-only">Pengeluaran </span>${RP}${num0(t.amount)}`}</span></button>`;
};

const dayGroup = (date, rows, tot) => {
  const [y, m, d] = date.split('-');
  const dow = DAYS_ID[new Date(date + 'T00:00:00Z').getUTCDay()];
  const lbl = 'font-label text-[9px] leading-3 lg:leading-4 lg:text-label-md text-light-on-surface-variant';
  return `<section aria-label="Transaksi ${d}.${m}.${y}" class="shrink-0 grid grid-cols-[fit-content(8.5rem)_minmax(0,1fr)_auto_auto] lg:grid-cols-[200px_minmax(0,1fr)_auto_auto] gap-x-1.5 lg:gap-x-4 rounded-md border border-light-outline-variant overflow-hidden bg-light-surface-container-lowest">
    <header class="col-span-4 grid [grid-template-columns:subgrid] items-center px-2.5 py-1 lg:px-3 lg:py-2 bg-light-surface-container-low border-b border-light-outline-variant">
      <div class="col-span-2 min-w-0 flex items-center gap-gutter-sm"><span class="font-headline text-[15px] lg:text-headline-md tabular-nums leading-none">${d}</span><div class="flex flex-col items-start gap-0.5 lg:gap-1"><span class="font-body text-[9px] lg:text-body-sm text-light-on-surface-variant tabular-nums leading-none">${m}.${y}</span><span class="font-label text-[9px] lg:text-label-sm px-1 py-px lg:px-1.5 lg:py-0.5 rounded-sm bg-light-surface-container-highest text-light-on-surface-variant leading-none">${dow}</span></div></div>
      <div class="text-right"><p class="${lbl}">Pemasukan</p><p class="${AMT} max-lg:!text-[11px] max-lg:!leading-4 text-success">${RP}${sec(num0(tot.income), '***')}</p></div>
      <div class="text-right"><p class="${lbl}">Pengeluaran</p><p class="${AMT} max-lg:!text-[11px] max-lg:!leading-4 text-light-error">${RP}${num0(tot.expense)}</p></div>
    </header>${rows.map(txRow).join('')}</section>`;
};

/* Tab periode (mobile): Harian / Mingguan / Bulanan / Tahunan.
   Harian = daftar transaksi per hari dalam 1 bulan; Mingguan = rekap minggu (Minggu–Sabtu) dalam 1 bulan;
   Bulanan = rekap 12 bulan dalam 1 tahun; Tahunan = rekap semua tahun. Tanggal berupa string YYYY-MM-DD (WIB). */
const PERIODS = [['harian', 'Harian'], ['mingguan', 'Mingguan'], ['bulanan', 'Bulanan'], ['tahunan', 'Tahunan']];
const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const MQ = window.matchMedia('(max-width:1023px)');
const ymd = (d) => d.toISOString().slice(0, 10);
const shiftYM = (ym, n) => ymd(new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1))).slice(0, 7);
const monthEnd = (ym) => ymd(new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)));
const dm = (s) => `${s.slice(8, 10)}.${s.slice(5, 7)}`;
const periodNav = (f) => (f.period === 'bulanan' ? f.ym.slice(0, 4) : `${MONTHS_ID[+f.ym.slice(5, 7) - 1]} ${f.ym.slice(0, 4)}`);

const periodRow = (chip, top, inc, exp, cur, drill) => `<button type="button" data-drill="${drill}" class="col-span-3 grid [grid-template-columns:subgrid] items-center px-2.5 py-3 text-left border-b border-light-outline-variant last:border-b-0 hover:bg-light-surface-container-low/60 transition-colors duration-state-change">
  <span class="flex flex-col items-center gap-0.5">${top ? `<span class="font-body text-[12px] leading-4 text-light-on-surface-variant">${top}</span>` : ''}<span class="w-full whitespace-nowrap text-center px-2 py-1 rounded font-label text-[13px] leading-5 text-white tabular-nums ${cur ? 'bg-[#F5A94E]' : 'bg-light-outline'}">${chip}</span></span>
  <span class="${AMT} text-success">Rp${sec(num0(inc), '***')}</span><span class="${AMT} text-light-error">Rp${num0(exp)}</span></button>`;

async function viewTransactions(p) {
  shell('transactions');
  const keep = state.keepTf;
  if (!keep || !state.tf) state.tf = { q: '', type: '', category: '', month: '', period: 'harian', ym: today().slice(0, 7) };
  const f = state.tf;
  if (p.get('q') !== null) { f.q = p.get('q') || ''; history.replaceState(null, '', '#transactions'); }
  let items = [], days = {}, total = 0, seq = 0, busy = false;
  const mHead = () => `<div class="grid grid-cols-4 rounded-md overflow-hidden bg-light-primary-container text-light-on-primary" role="tablist" aria-label="Periode transaksi">${PERIODS.map(([k, l]) => `<button type="button" role="tab" data-period="${k}" aria-selected="${k === f.period}" class="py-1.5 font-label text-label-md border-b-[3px] transition-colors duration-state-change ${k === f.period ? 'border-white' : 'border-transparent opacity-90 hover:bg-white/10'}">${l}</button>`).join('')}</div>`;
  const navHtml = () => (f.period === 'tahunan' ? '' : `<div class="inline-flex items-center gap-0.5 -ml-1.5"><button type="button" data-shift="-1" aria-label="Sebelumnya" class="${ICON_BTN} !w-7 !h-7">${ico('chevron_left', 22)}</button><span class="font-title text-title-sm tabular-nums">${periodNav(f)}</span><button type="button" data-shift="1" aria-label="Berikutnya" class="${ICON_BTN} !w-7 !h-7">${ico('chevron_right', 22)}</button></div>`);
  $('#view').innerHTML = `<article class="${CARD} max-lg:!p-2.5 flex flex-col gap-gutter-md max-lg:gap-1.5 flex-1 min-h-0">
    <header class="flex items-center justify-between gap-gutter-sm shrink-0"><h1 class="font-headline text-headline-md max-lg:sr-only">Transactions</h1><div id="m-nav" class="lg:hidden">${navHtml()}</div><div class="flex items-center gap-gutter-sm max-lg:ml-auto"><span id="count" class="font-body text-body-sm text-light-on-surface-variant tabular-nums"></span>${eyeBtn()}</div></header>
    <div id="m-head" class="lg:hidden shrink-0 flex flex-col gap-1.5">${mHead()}</div>
    <div id="filters" class="shrink-0 flex flex-col gap-1.5 lg:gap-gutter-sm lg:flex-row lg:flex-wrap ${f.period === 'harian' ? '' : 'max-lg:hidden'}">
      <label class="flex-1 min-w-[200px] flex items-center gap-gutter-sm px-3 py-2 max-lg:py-1 rounded bg-light-surface-container-low border border-light-outline-variant">${ico('search', 18)}<input id="f-q" type="search" value="${esc(f.q)}" placeholder="Cari catatan atau kategori..." class="w-full border-0 bg-transparent p-0 text-body-md placeholder:text-light-on-surface-variant focus:ring-0"></label>
      <div class="grid grid-cols-2 gap-1.5 lg:gap-gutter-sm lg:flex">
        <select id="f-type" aria-label="Filter jenis" class="${INP} max-lg:!py-1.5 lg:w-44"><option value="">Semua jenis</option><option value="income" ${f.type === 'income' ? 'selected' : ''}>Pemasukan</option><option value="expense" ${f.type === 'expense' ? 'selected' : ''}>Pengeluaran</option></select>
        <select id="f-cat" aria-label="Filter kategori" class="${INP} max-lg:!py-1.5 lg:w-44"><option value="">Semua kategori</option>${ALL_CATS.map((c) => `<option ${f.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
      </div>
      <label class="max-lg:hidden flex flex-col gap-1"><span class="font-label text-label-md text-light-on-surface-variant lg:sr-only">Bulan</span><input id="f-month" type="month" value="${esc(f.month)}" class="${INP} lg:w-44"></label>
    </div>
    <div id="tx-scroll" class="flex-1 min-h-0 overflow-y-auto overscroll-contain max-lg:pt-1.5"><div id="tx-list" class="flex flex-col gap-3 lg:gap-gutter-sm"></div><div id="more" class="text-center py-3"></div></div></article>`;

  const setSum = (inc, exp) => {
    if (!$('#sum-in')) return;
    $('#sum-in').innerHTML = sec(num0(inc)); $('#sum-out').textContent = num0(exp);
    $('#sum-bal').innerHTML = sec((inc - exp < 0 ? '-' : '') + num0(inc - exp));
  };
  const repaint = () => {
    $('#m-head').innerHTML = mHead();
    $('#m-nav').innerHTML = navHtml();
    $('#filters').classList.toggle('max-lg:hidden', f.period !== 'harian');
  };

  // Mobile & tab selain Harian: rekap per minggu / bulan / tahun
  const loadPeriods = async () => {
    const tok = ++seq;
    const r = await api(`/periods?mode=${f.period}&ym=${f.ym}`);
    if (tok !== seq) return;
    items = []; total = 0;
    setSum(r.income, r.expense);
    $('#count').textContent = ''; $('#more').innerHTML = '';
    const rows = r.rows.map((x) => (f.period === 'mingguan'
      ? periodRow(`${dm(x.from)} ~ ${dm(x.to)}`, `Minggu ${x.n}`, x.income, x.expense, x.current, 'harian')
      : periodRow(x.label, '', x.income, x.expense, x.current, x.key)));
    $('#tx-list').innerHTML = rows.length
      ? `<section class="shrink-0 grid grid-cols-[8.25rem_1fr_1fr] gap-x-2 rounded-md border border-light-outline-variant overflow-hidden bg-light-surface-container-lowest">${rows.join('')}</section>`
      : '<p class="text-center text-body-md text-light-on-surface-variant py-gutter-xl">Belum ada data.</p>';
  };

  const load = async (reset) => {
    if (MQ.matches && f.period !== 'harian') { $('#tx-scroll').scrollTop = 0; return loadPeriods(); }
    if (!reset && busy) return;
    const tok = ++seq; busy = true;
    if (reset) { items = []; days = {}; $('#tx-scroll').scrollTop = 0; }
    try {
      const qs = new URLSearchParams({ limit: 50, offset: items.length, groups: 1 });
      for (const k of ['q', 'type', 'category']) if (f[k]) qs.set(k, f[k]);
      if (MQ.matches) { qs.set('from', f.ym + '-01'); qs.set('to', monthEnd(f.ym)); } // mobile: tab Harian = 1 bulan penuh
      else if (f.month) qs.set('month', f.month);
      const r = await api('/transactions?' + qs);
      if (tok !== seq) return; // jawaban lama (filter sudah berubah)
      items = items.concat(r.items); Object.assign(days, r.days); total = r.total;
      const groups = [];
      for (const t of items) { const g = groups[groups.length - 1]; if (g && g.date === t.date) g.rows.push(t); else groups.push({ date: t.date, rows: [t] }); }
      $('#tx-list').innerHTML = groups.length ? groups.map((g) => dayGroup(g.date, g.rows, days[g.date] || { income: 0, expense: 0 })).join('') : '<p class="text-center text-body-md text-light-on-surface-variant py-gutter-xl">Tidak ada transaksi ditemukan.</p>';
      $('#count').textContent = r.total + ' transaksi';
      if ($('#sum-in')) setSum(r.summary.income, r.summary.expense);
      $('#more').innerHTML = items.length < r.total ? `<button type="button" class="${BTN_S}">Muat lebih banyak</button>` : '';
    } finally { if (tok === seq) busy = false; }
  };
  $('#tx-scroll').addEventListener('scroll', (e) => {
    const el = e.currentTarget;
    if (items.length < total && el.scrollTop + el.clientHeight >= el.scrollHeight - 240) load();
  }, { passive: true });
  $('#f-q').addEventListener('input', debounce((e) => { f.q = e.target.value; load(true); }));
  $('#f-type').onchange = (e) => { f.type = e.target.value; load(true); };
  $('#f-cat').onchange = (e) => { f.category = e.target.value; load(true); };
  $('#f-month').onchange = (e) => { f.month = e.target.value; load(true); };
  $('#more').onclick = () => load();
  ['#m-head', '#m-nav'].forEach((sel) => $(sel).addEventListener('click', (e) => {
    const t = e.target.closest('[data-period]'), s = e.target.closest('[data-shift]');
    if (t) f.period = t.dataset.period;
    else if (s) f.ym = shiftYM(f.ym, (+s.dataset.shift) * (f.period === 'bulanan' ? 12 : 1));
    else return;
    repaint(); load(true);
  }));
  $('#tx-list').addEventListener('click', (e) => {
    const d = e.target.closest('[data-drill]');
    if (d) { // ketuk baris rekap: masuk ke rincian periode tersebut
      const k = d.dataset.drill;
      if (k === 'harian') f.period = 'harian';
      else if (/^\d{4}-\d{2}$/.test(k)) { f.period = 'harian'; f.ym = k; }
      else { f.period = 'bulanan'; f.ym = k + '-' + f.ym.slice(5, 7); }
      repaint(); load(true); return;
    }
    const b = e.target.closest('[data-edit]');
    if (b) txModal(items.find((t) => t.id === +b.dataset.edit));
  });
  if (state.mqh) MQ.removeEventListener('change', state.mqh);
  state.mqh = () => { if ($('#m-head')) { repaint(); load(true); } };
  MQ.addEventListener('change', state.mqh);
  await load(true);
}

/* ---------- Cicilan ---------- */
const INST_TYPES = ['KPR', 'Kartu Kredit', 'Kendaraan', 'Paylater', 'KTA', 'Elektronik', 'Lainnya'];
const INST_ICON = { KPR: 'home', 'Kartu Kredit': 'credit_card', Kendaraan: 'directions_car', Paylater: 'shopping_cart', KTA: 'account_balance', Elektronik: 'devices' };
const rateNum = (v) => parseFloat(String(v).replace(',', '.')) || 0;

// Hitung cicilan: anuitas (efektif) atau flat. Cicilan bulanan dibulatkan 2 desimal,
// total & bunga = cicilan x tenor (sama dengan kalkulator pinjaman pada umumnya).
function calc(it) {
  const P = +it.price || 0, n = +it.tenor_months || 0, rate = +it.interest_rate || 0;
  const paid = Math.min(+it.paid_count || 0, n);
  let m = 0;
  if (P && n) {
    if (it.method === 'flat') m = (P + P * (rate / 100) * (n / 12)) / n;
    else { const r = rate / 1200; m = r ? (P * r) / (1 - Math.pow(1 + r, -n)) : P / n; }
  }
  m = r2(m);
  const left = Math.max(n - paid, 0), total = r2(m * n);
  return { monthly: m, paid, left, remaining: r2(m * left), total, interest: r2(total - P) };
}

function instModal(it = {}) {
  const opts = INST_TYPES.map((o) => `<option ${it.type === o ? 'selected' : ''}>${o}</option>`).join('');
  const m = formModal(it.id ? 'Ubah Cicilan' : 'Tambah Cicilan', `
    ${field('Nama cicilan', 'name', 'maxlength="60" placeholder="mis. KPR Rumah Cluster Anggrek"', it.name || '')}
    <label class="flex flex-col gap-1.5"><span class="font-label text-label-md text-light-on-surface-variant">Jenis</span><select name="type" class="${INP}">${opts}</select></label>
    ${field('Harga / pokok pinjaman (Rp)', 'price', 'inputmode="numeric" data-money placeholder="0"', it.price ? it.price.toLocaleString('id-ID') : '')}
    <div class="grid grid-cols-2 gap-gutter-sm">
      ${field('Bunga per tahun (%)', 'interest_rate', 'inputmode="decimal" placeholder="0"', it.interest_rate != null ? String(it.interest_rate).replace('.', ',') : '')}
      ${field('Tenor (bulan)', 'tenor_months', 'inputmode="numeric" placeholder="mis. 60"', it.tenor_months || '')}
    </div>
    ${field('Angsuran ke- (sudah dibayar)', 'paid_count', 'inputmode="numeric" placeholder="0"', it.paid_count ?? 0)}
    <label class="flex flex-col gap-1.5"><span class="font-label text-label-md text-light-on-surface-variant">Metode bunga</span><select name="method" class="${INP}"><option value="anuitas" ${it.method !== 'flat' ? 'selected' : ''}>Anuitas / efektif (umumnya KPR)</option><option value="flat" ${it.method === 'flat' ? 'selected' : ''}>Flat (umumnya kendaraan, kartu kredit)</option></select></label>
    <div data-preview aria-live="polite" class="rounded px-3 py-2.5 bg-light-secondary-container/60 text-light-on-secondary-container text-body-sm"></div>`,
  'Simpan', async (d, close) => {
    await api(it.id ? `/installments/${it.id}` : '/installments', { method: it.id ? 'PUT' : 'POST', body: { name: d.name, type: d.type, price: num(d.price), interest_rate: rateNum(d.interest_rate), tenor_months: num(d.tenor_months), paid_count: num(d.paid_count), method: d.method } });
    close(); toast('Cicilan disimpan'); route();
  });
  const f = m.el.querySelector('form'), pv = m.el.querySelector('[data-preview]'), E = f.elements;
  const upd = () => {
    const v = { price: num(E.price.value), interest_rate: rateNum(E.interest_rate.value), tenor_months: num(E.tenor_months.value), paid_count: num(E.paid_count.value), method: E.method.value };
    if (!v.price || !v.tenor_months) { pv.textContent = 'Isi harga dan tenor untuk melihat hitungan cicilan.'; return; }
    const c = calc(v);
    pv.innerHTML = `Cicilan per bulan <b>${rp2(c.monthly)}</b> • Sisa <b>${c.left}</b> angsuran (${rp2(c.remaining)})`;
  };
  f.addEventListener('input', upd); upd();
}

function instItem(it) {
  const c = calc(it), done = c.left === 0;
  const pctPaid = Math.min(100, Math.round((c.paid / it.tenor_months) * 100));
  const stat = (l, v, big) => `<div class="flex flex-col min-w-0"><span class="font-body text-body-sm text-light-on-surface-variant">${l}</span><span class="font-title ${big ? 'text-headline-sm text-light-primary' : 'text-title-sm'} tabular-nums truncate">${v}</span></div>`;
  return `<div data-id="${it.id}" class="bg-light-surface-container-low/60 border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-md">
    <div class="flex items-start justify-between gap-gutter-sm">
      <div class="flex items-center gap-gutter-sm min-w-0">
        <div class="w-12 h-12 rounded bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center shrink-0">${ico(INST_ICON[it.type] || 'receipt_long', 24, 1)}</div>
        <div class="min-w-0"><h3 class="font-title text-title-sm truncate">${esc(it.name)}</h3><p class="font-body text-body-sm text-light-on-surface-variant">${esc(it.type)} • Bunga ${String(it.interest_rate).replace('.', ',')}%/thn ${it.method === 'flat' ? '(flat)' : '(anuitas)'}</p></div>
      </div>
      <span role="status" class="font-label text-label-sm px-2 py-0.5 rounded-sm shrink-0 tabular-nums ${done ? 'bg-success-container text-on-success-container' : 'bg-light-secondary-container text-light-on-secondary-container'}">${done ? 'Lunas' : `Angsuran ${c.paid}/${it.tenor_months}`}</span>
    </div>
    <div class="w-full h-2 rounded-full bg-light-surface-container overflow-hidden" role="progressbar" aria-valuenow="${pctPaid}" aria-valuemin="0" aria-valuemax="100" aria-label="Progres pembayaran cicilan"><div class="h-full rounded-full bg-light-primary-container" style="width:${pctPaid}%"></div></div>
    <div class="grid grid-cols-2 gap-gutter-md">${stat('Cicilan per bulan', rp2(c.monthly), true)}${stat('Sisa angsuran', done ? '0 bulan' : `${c.left} bulan`)}${stat('Sisa tagihan', rp2(c.remaining))}${stat('Harga', rp(it.price))}</div>
    <p class="font-body text-body-sm text-light-on-surface-variant tabular-nums">Tenor ${it.tenor_months} bulan • Total bunga ${rp2(Math.max(c.interest, 0))} • Total bayar ${rp2(c.total)}</p>
    <div class="flex items-center gap-1 -ml-1"><button type="button" data-pay ${done ? 'disabled' : ''} class="${BTN_S} !py-1.5 !px-3 !text-label-md">${ico('check_circle', 16)}Bayar angsuran</button><button type="button" data-edit aria-label="Ubah cicilan" class="${ICON_BTN}">${ico('edit', 18)}</button><button type="button" data-del aria-label="Hapus cicilan" class="${ICON_BTN}">${ico('delete', 18)}</button></div>
  </div>`;
}

/* ---------- Target ---------- */
async function viewTarget(p) {
  shell('target');
  const isC = p.get('tab') === 'cicilan';
  const list = await api(isC ? '/installments' : '/targets');
  const tab = (k, l, on) => `<a href="#target${k === 'cicilan' ? '?tab=cicilan' : ''}" role="tab" aria-selected="${on}" class="px-3 py-1.5 rounded-sm font-label text-label-md transition-colors duration-state-change ${on ? 'bg-light-surface-container-lowest text-light-primary shadow-sm' : 'text-light-on-surface-variant hover:text-light-on-surface'}">${l}</a>`;
  let body;
  if (isC) {
    const t = list.reduce((a, i) => { const c = calc(i); if (c.left > 0) { a.m = r2(a.m + c.monthly); a.n++; } a.r = r2(a.r + c.remaining); return a; }, { m: 0, r: 0, n: 0 });
    const box = (l, v) => `<div class="rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-3"><p class="font-body text-body-sm text-light-on-surface-variant">${l}</p><p class="font-headline text-headline-sm tabular-nums truncate">${v}</p></div>`;
    body = `<div class="max-lg:hidden grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm shrink-0">${box('Total cicilan per bulan', rp2(t.m))}${box('Total sisa tagihan', rp2(t.r))}${box('Cicilan berjalan', t.n)}</div>
      <div id="ci" class="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md content-start max-lg:flex-1 max-lg:min-h-0 max-lg:overflow-y-auto lg:flex-1 lg:min-h-0 lg:overflow-y-auto">${list.length ? list.map(instItem).join('') : '<p class="col-span-full text-center text-body-md text-light-on-surface-variant py-gutter-xl">Belum ada cicilan. Klik “Tambah Cicilan” untuk mencatat KPR, kartu kredit, dan lainnya.</p>'}</div>`;
  } else {
    body = `<div id="tg" class="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md content-start max-lg:flex-1 max-lg:min-h-0 max-lg:overflow-y-auto lg:flex-1 lg:min-h-0 lg:overflow-y-auto">${list.length ? list.map((t) => `<div data-id="${t.id}">${targetItem(t, true)}</div>`).join('') : '<p class="col-span-full text-center text-body-md text-light-on-surface-variant py-gutter-xl">Belum ada target. Mulai dengan “Atur Target Baru”.</p>'}</div>`;
  }
  $('#view').innerHTML = `<article class="${CARD} max-lg:!p-2.5 flex flex-col gap-gutter-md max-lg:gap-2 max-lg:flex-1 max-lg:min-h-0 lg:flex-1 lg:min-h-0">
    <header class="flex flex-wrap items-center justify-between gap-gutter-sm shrink-0"><h1 class="font-headline text-headline-md max-lg:sr-only">Target</h1>
      <div role="tablist" aria-label="Jenis target" class="inline-flex items-center p-1 rounded bg-light-surface-container-low border border-light-outline-variant gap-1">${tab('tabungan', 'Target Tabungan', !isC)}${tab('cicilan', 'Cicilan', isC)}</div>
      <button type="button" id="new-item" class="${BTN_P}">${ico('add', 18)}${isC ? 'Tambah Cicilan' : 'Atur Target Baru'}</button></header>${body}</article>`;
  $('#new-item').onclick = () => (isC ? instModal() : targetModal());
  if (isC) {
    $('#ci').addEventListener('click', async (e) => {
      const wrap = e.target.closest('[data-id]'); if (!wrap) return;
      const it = list.find((x) => x.id === +wrap.dataset.id);
      if (e.target.closest('[data-pay]')) { await api(`/installments/${it.id}/pay`, { method: 'POST' }); toast('Angsuran dicatat'); route(); }
      else if (e.target.closest('[data-edit]')) instModal(it);
      else if (e.target.closest('[data-del]') && confirm(`Hapus cicilan “${it.name}”?`)) { await api('/installments/' + it.id, { method: 'DELETE' }); toast('Cicilan dihapus'); route(); }
    });
    return;
  }
  $('#tg').addEventListener('click', async (e) => {
    const wrap = e.target.closest('[data-id]'); if (!wrap) return;
    const t = list.find((x) => x.id === +wrap.dataset.id);
    if (e.target.closest('[data-dep]')) depositModal(t);
    else if (e.target.closest('[data-edit]')) targetModal(t);
    else if (e.target.closest('[data-del]') && confirm(`Hapus target “${t.name}”?`)) { await api('/targets/' + t.id, { method: 'DELETE' }); toast('Target dihapus'); route(); }
  });
  if (p.get('new')) { history.replaceState(null, '', '#target'); targetModal(); }
}

/* ---------- Pengaturan ---------- */
async function viewSettings() {
  shell('pengaturan');
  const u = state.user;
  const ini = esc((u.name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase());
  const row = (id, icon, label, cls = '', ic = 'text-light-primary') => `<button type="button" id="${id}" class="w-full flex items-center gap-gutter-md px-gutter-md py-3.5 text-left border-b border-light-outline-variant last:border-b-0 hover:bg-light-surface-container-low/60 transition-colors duration-state-change ${cls}"><span class="${ic}">${ico(icon, 22)}</span><span class="flex-1 font-title text-title-sm">${label}</span><span class="${ic}">${ico('arrow_forward', 20)}</span></button>`;
  const mobile = `<div class="lg:hidden flex flex-col gap-gutter-md flex-1 min-h-0 overflow-y-auto">
    <div class="relative rounded-lg overflow-hidden border border-light-outline-variant h-32 bg-light-surface-container-low"><img src="/assets/hero.jpg" alt="Ilustrasi keluarga di depan rumah impian" class="absolute inset-0 w-full h-full object-cover" style="object-position:center 70%"></div>
    <div class="flex flex-col items-center text-center gap-1.5 -mt-14 relative z-10">
      <div class="relative"><div class="w-24 h-24 rounded-full bg-light-primary-container text-light-on-primary border-4 border-light-surface flex items-center justify-center font-headline text-headline-lg shadow-sm">${ini}</div>
        <button type="button" id="m-edit-av" aria-label="Ubah profil" class="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-light-primary text-light-on-primary border-2 border-light-surface flex items-center justify-center">${ico('edit', 16)}</button></div>
      <h1 class="font-headline text-headline-md mt-1">${esc(u.name)}</h1>
      <span class="font-body text-body-sm px-3 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container max-w-full truncate">${esc(u.email)}</span>
    </div>
    <div class="${CARD} !p-0 overflow-hidden">${row('m-edit', 'edit', 'Ubah Profil')}${row('m-cat', 'category', 'Kelola Kategori')}${row('m-pass', 'lock', 'Ubah Kata Sandi')}${row('m-out', 'logout', 'Keluar', 'text-light-error', 'text-light-error')}</div>
  </div>`;
  $('#view').innerHTML = `${mobile}<div class="hidden lg:grid grid-cols-1 lg:grid-cols-2 gap-gutter-md items-start">
    <form id="f-profile" class="${CARD} flex flex-col gap-gutter-md" novalidate><h1 class="font-headline text-headline-sm">Profil</h1>
      ${field('Nama', 'name', 'required maxlength="60"', u.name)}
      <label class="flex flex-col gap-1.5"><span class="font-label text-label-md text-light-on-surface-variant">Email</span><input value="${esc(u.email)}" disabled class="${INP} opacity-70"></label>
      <p data-msg class="text-body-sm hidden"></p><div><button class="${BTN_P}">Simpan Profil</button></div></form>
    <form id="f-pass" class="${CARD} flex flex-col gap-gutter-md" novalidate><h2 class="font-headline text-headline-sm">Ubah Kata Sandi</h2>
      ${field('Kata sandi saat ini', 'currentPassword', 'type="password" autocomplete="current-password"')}
      ${field('Kata sandi baru (min. 8 karakter)', 'newPassword', 'type="password" autocomplete="new-password"')}
      <p data-msg class="text-body-sm hidden"></p><div><button class="${BTN_P}">Ubah Kata Sandi</button></div></form>
    <div class="${CARD} lg:col-span-2 flex flex-wrap items-center justify-between gap-gutter-md"><div><h2 class="font-headline text-headline-sm">Kategori</h2><p class="font-body text-body-sm text-light-on-surface-variant">Tambah atau ubah nama kategori yang muncul saat mencatat transaksi.</p></div><button type="button" id="d-cat" class="${BTN_S}">${ico('category', 18)}Kelola Kategori</button></div>
    <div class="${CARD} lg:col-span-2 flex flex-wrap items-center justify-between gap-gutter-md"><div><h2 class="font-headline text-headline-sm">Keluar</h2><p class="font-body text-body-sm text-light-on-surface-variant">Akhiri sesi di perangkat ini.</p></div><button type="button" id="logout" class="${BTN_S}">${ico('logout', 18)}Keluar</button></div></div>`;
  const wire = (id, done) => $(id).addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('[data-msg]', e.target); msg.classList.remove('hidden');
    try { const r = await api('/settings', { method: 'PUT', body: Object.fromEntries(new FormData(e.target)) }); done(r); msg.className = 'text-body-sm text-success'; msg.textContent = 'Tersimpan.'; }
    catch (x) { msg.className = 'text-body-sm text-light-error'; msg.textContent = x.message; }
  });
  wire('#f-profile', (r) => { state.user = r; });
  wire('#f-pass', () => $('#f-pass').reset());
  $('#logout').onclick = async () => { await api('/auth/logout', { method: 'POST' }); state.user = null; state.catsFor = null; route(); };
  const logout = async () => { await api('/auth/logout', { method: 'POST' }); state.user = null; state.catsFor = null; route(); };
  const editProfile = () => formModal('Ubah Profil', field('Nama', 'name', 'required maxlength="60"', state.user.name), 'Simpan', async (d, close) => {
    state.user = await api('/settings', { method: 'PUT', body: { name: d.name } }); close(); toast('Profil disimpan'); route();
  });
  $('#m-edit').onclick = editProfile; $('#m-edit-av').onclick = editProfile;
  $('#m-pass').onclick = () => formModal('Ubah Kata Sandi', `${field('Kata sandi saat ini', 'currentPassword', 'type="password" autocomplete="current-password"')}${field('Kata sandi baru (min. 8 karakter)', 'newPassword', 'type="password" autocomplete="new-password"')}`, 'Ubah Kata Sandi', async (d, close) => {
    await api('/settings', { method: 'PUT', body: d }); close(); toast('Kata sandi diubah');
  });
  $('#m-cat').onclick = catModal; $('#d-cat').onclick = catModal;
  $('#m-out').onclick = logout;
}

/* ---------- Auth ---------- */
function viewAuth(mode = 'login') {
  const reg = mode === 'register';
  $('#app').innerHTML = `<div class="min-h-screen flex items-center justify-center p-gutter-md bg-gradient-to-br from-light-secondary-container/50 via-light-surface to-light-surface">
    <div class="w-full max-w-sm ${CARD} flex flex-col gap-gutter-lg shadow-sm">
      <div class="flex flex-col items-center gap-gutter-sm text-center">${brand()}<p class="font-body text-body-md text-light-on-surface-variant">${reg ? 'Buat akun untuk mulai mencatat keuanganmu.' : 'Masuk untuk melihat catatan keuanganmu.'}</p></div>
      <form class="flex flex-col gap-gutter-md" novalidate>
        ${reg ? field('Nama', 'name', 'autocomplete="name" maxlength="60"') : ''}
        ${field('Email', 'email', 'type="email" autocomplete="email"')}
        ${field(reg ? 'Kata sandi (min. 8 karakter)' : 'Kata sandi', 'password', `type="password" autocomplete="${reg ? 'new-password' : 'current-password'}"`)}
        <p data-err class="text-body-sm text-light-error hidden"></p>
        <button class="${BTN_P} w-full">${reg ? 'Daftar' : 'Masuk'}</button>
      </form>
      <button type="button" id="switch" class="text-light-primary hover:underline font-label text-label-md">${reg ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar'}</button>
    </div></div>`;
  $('#switch').onclick = () => viewAuth(reg ? 'login' : 'register');
  $('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('[data-err]'), b = $('form button'); err.classList.add('hidden'); b.disabled = true;
    try { state.user = await api(reg ? '/auth/register' : '/auth/login', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); route(); }
    catch (x) { err.textContent = x.message; err.classList.remove('hidden'); b.disabled = false; }
  });
}

/* ---------- Calendar ---------- */
const CAL_YEAR = 2027;
const CAL_MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

async function viewCalendar() {
  shell('calendar');
  const N = CAL_MONTHS.length;
  let i = state.calIdx ?? (new Date().getFullYear() === CAL_YEAR ? new Date().getMonth() : 0); // bulan berjalan bila tahunnya sama
  const src = (n) => `/assets/calendar/${String(n + 1).padStart(2, '0')}.webp`;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Setiap bulan = satu lembar; lembar berengsel di sisi kiri dan dibalik seperti halaman buku
  const slides = CAL_MONTHS.map((m, n) => `<div data-page role="group" aria-roledescription="slide" aria-label="${m} ${CAL_YEAR}, ${n + 1} dari ${N}" style="z-index:${N - n};transform-origin:left center;transform-style:preserve-3d;will-change:transform" class="absolute inset-0">
    <div class="absolute inset-0 bg-white flex items-center justify-center p-2 lg:p-3" style="backface-visibility:hidden;-webkit-backface-visibility:hidden">
      <img src="${src(n)}" alt="Kalender ${m} ${CAL_YEAR}" width="1863" height="1329" ${Math.abs(n - i) > 1 ? 'loading="lazy"' : ''} draggable="false" class="max-w-full max-h-full object-contain">
      <div class="un absolute inset-0 bg-black pointer-events-none" style="opacity:0"></div>
      <div class="sh absolute inset-0 pointer-events-none" style="opacity:0;background:linear-gradient(to right,rgba(0,0,0,.45),rgba(0,0,0,0) 70%)"></div>
    </div>
    <div class="absolute inset-0 overflow-hidden" style="backface-visibility:hidden;-webkit-backface-visibility:hidden;transform:rotateY(180deg);background:linear-gradient(to left,#f3eee3,#e4ddcc)">
      <img src="${src(n)}" alt="" aria-hidden="true" draggable="false" class="absolute inset-0 w-full h-full object-contain p-2 lg:p-3 pointer-events-none" style="transform:scaleX(-1);opacity:.1">
    </div></div>`).join('');
  const navBtn = (id, side, label, icon) => `<button type="button" id="${id}" aria-label="${label}" class="absolute ${side}-2 top-1/2 -translate-y-1/2 z-[100] w-10 h-10 rounded-full bg-white/90 border border-light-outline-variant shadow-sm flex items-center justify-center text-light-on-surface hover:bg-light-secondary-container disabled:opacity-0 disabled:pointer-events-none transition-colors duration-state-change">${ico(icon, 24)}</button>`;
  $('#view').innerHTML = `<article class="${CARD} flex flex-col gap-gutter-md flex-1 min-h-0">
    <header class="flex items-center justify-between gap-gutter-sm shrink-0">
      <div class="min-w-0"><h1 class="font-headline text-headline-md">Calendar ${CAL_YEAR}</h1><p id="cal-label" aria-live="polite" class="font-body text-body-sm text-light-on-surface-variant tabular-nums"></p></div>
      <button type="button" id="cal-zoom" class="${BTN_S} !py-1.5 !px-3 !text-label-md">${ico('zoom_in', 18)}Perbesar</button>
    </header>
    <div id="cal-stage" tabindex="0" role="region" aria-roledescription="carousel" aria-label="Kalender ${CAL_YEAR}" style="touch-action:pan-y" class="relative flex-1 min-h-0 max-lg:flex-none max-lg:aspect-[1863/1329] rounded-md bg-white border border-light-outline-variant overflow-hidden select-none cursor-grab active:cursor-grabbing outline-none focus-visible:ring-2 focus-visible:ring-light-primary">
      <div id="cal-track" class="absolute inset-0" style="perspective:2200px">${slides}</div>
      <div aria-hidden="true" class="absolute inset-y-0 left-0 w-3 z-[90] pointer-events-none" style="background:linear-gradient(to right,rgba(0,0,0,.14),rgba(0,0,0,0))"></div>
      ${navBtn('cal-prev', 'left', 'Bulan sebelumnya', 'chevron_left')}${navBtn('cal-next', 'right', 'Bulan berikutnya', 'chevron_right')}
    </div>
    <div id="cal-chips" role="tablist" aria-label="Pilih bulan" class="shrink-0 flex flex-wrap items-center justify-center gap-1"></div></article>`;

  const stage = $('#cal-stage'), track = $('#cal-track');
  const pg = [...track.children];
  const chips = () => CAL_MONTHS.map((m, n) => `<button type="button" role="tab" aria-selected="${n === i}" data-go="${n}" class="px-2.5 py-1 rounded font-label text-label-md transition-colors duration-state-change ${n === i ? 'bg-light-primary-container text-light-on-primary' : 'bg-light-surface-container-low text-light-on-surface-variant hover:bg-light-secondary-container'}">${m.slice(0, 3)}</button>`).join('');
  const ui = () => {
    $('#cal-label').textContent = `${CAL_MONTHS[i]} ${CAL_YEAR} • ${i + 1}/${N}`;
    $('#cal-prev').disabled = i === 0; $('#cal-next').disabled = i === N - 1;
    $('#cal-chips').innerHTML = chips();
    pg.forEach((sl, n) => sl.setAttribute('aria-hidden', String(n !== i)));
    state.calIdx = i;
  };

  // Sudut lembar: 0 = terbuka rata, -180 = sudah dibalik ke kiri
  const ang = pg.map((_, n) => (n < i ? -180 : 0));
  const paint = (n, d) => {
    ang[n] = d;
    const el = pg[n];
    el.style.transform = `rotateY(${d}deg)`;
    el.querySelector('.sh').style.opacity = Math.max(0, Math.sin(-d * Math.PI / 180)) * 0.6; // bayangan lipatan
    if (pg[n + 1]) pg[n + 1].querySelector('.un').style.opacity = 0.3 * (1 + d / 180);        // lembar di bawah ikut menggelap
  };
  const tween = (n, from, to, ms) => new Promise((res) => {
    if (still || ms <= 0) { paint(n, to); return res(); }
    const t0 = performance.now();
    const f = (t) => {
      const p = Math.min(1, (t - t0) / ms), e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      paint(n, from + (to - from) * e);
      p < 1 ? requestAnimationFrame(f) : res();
    };
    requestAnimationFrame(f);
  });
  pg.forEach((_, n) => paint(n, ang[n]));
  ui();

  let busy = false, target = i;
  const run = async () => {
    if (busy) return; busy = true;
    while (i !== target) {
      const ms = Math.abs(target - i) > 1 ? 260 : 850; // lompat jauh: lembar dibalik beruntun dengan cepat
      if (target > i) { const k = i++; ui(); await tween(k, ang[k], -180, ms); }
      else { const k = --i; ui(); await tween(k, ang[k], 0, ms); }
    }
    busy = false;
  };
  const go = (n) => { target = Math.max(0, Math.min(N - 1, n)); run(); };

  // Tarik lembar dengan jari / mouse
  let x0 = null, dx = 0;
  stage.addEventListener('pointerdown', (e) => { if (busy || e.target.closest('button')) return; x0 = e.clientX; dx = 0; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', (e) => {
    if (x0 == null) return;
    dx = e.clientX - x0;
    const w = stage.clientWidth, a = Math.max(-180, Math.min(180, dx / w * 180));
    if (i < N - 1) paint(i, a < 0 ? a : 0);
    if (i > 0) paint(i - 1, a > 0 ? a - 180 : -180);
  });
  const end = async () => {
    if (x0 == null) return;
    const w = stage.clientWidth, d = dx; x0 = null; dx = 0;
    busy = true;
    if (d < -w * 0.15 && i < N - 1) { const k = i++; ui(); await tween(k, ang[k], -180, 450); }
    else if (d > w * 0.15 && i > 0) { const k = --i; ui(); await tween(k, ang[k], 0, 450); }
    else { // batal: kembalikan lembar
      if (i < N - 1) await tween(i, ang[i], 0, 300);
      if (i > 0) await tween(i - 1, ang[i - 1], -180, 300);
    }
    busy = false; target = i;
  };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);

  $('#cal-prev').onclick = () => go(i - 1);
  $('#cal-next').onclick = () => go(i + 1);
  $('#cal-chips').addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) go(+b.dataset.go); });
  const onKey = (e) => { // panah kiri/kanan; berhenti sendiri saat halaman berganti
    if (!document.body.contains(stage)) { document.removeEventListener('keydown', onKey); return; }
    if (e.target.matches?.('input, textarea, select') || e.metaKey || e.ctrlKey) return;
    if (e.key === 'ArrowLeft') go(i - 1); else if (e.key === 'ArrowRight') go(i + 1);
  };
  document.addEventListener('keydown', onKey);

  // Perbesar (layar penuh)
  $('#cal-zoom').onclick = () => {
    const el = document.createElement('div');
    el.className = 'fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 sm:p-6';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', `Kalender ${CAL_MONTHS[i]} ${CAL_YEAR}`);
    el.innerHTML = `<img src="${src(i)}" alt="Kalender ${CAL_MONTHS[i]} ${CAL_YEAR}" class="max-w-full max-h-full object-contain rounded bg-white"><button type="button" aria-label="Tutup" class="absolute top-3 right-3 w-10 h-10 rounded-full bg-white/90 text-light-on-surface flex items-center justify-center">${ico('close', 22)}</button>`;
    const close = () => { el.remove(); document.removeEventListener('keydown', onEsc); };
    const onEsc = (e) => e.key === 'Escape' && close();
    el.addEventListener('click', close); document.addEventListener('keydown', onEsc);
    document.body.appendChild(el); el.querySelector('button').focus();
  };
}

/* ---------- Router ---------- */
const VIEWS = { dashboard: viewDashboard, transactions: viewTransactions, target: viewTarget, calendar: viewCalendar, pengaturan: viewSettings };
async function route() {
  if (!state.user) return viewAuth();
  const [name, qs] = location.hash.slice(1).split('?');
  const key = VIEWS[name] ? name : 'dashboard';
  if (state.catsFor !== state.user.id) { try { await loadCats(); state.catsFor = state.user.id; } catch { /* pakai kategori bawaan */ } }
  try { await VIEWS[key](new URLSearchParams(qs || '')); state.keepTf = false; }
  catch (e) { const v = $('#view'); if (v) v.innerHTML = `<p class="text-center text-light-error py-gutter-xl">${esc(e.message)}</p>`; }
}

// Skala otomatis: desain dasar 1280 x 960 px, dikecilkan/dibesarkan mengikuti jendela (hanya desktop).
function fit() {
  const w = innerWidth, h = innerHeight;
  const z = w >= 1024 ? Math.max(0.5, Math.min(h / 960, w / 1280, 1.3)) : 1;
  document.documentElement.style.setProperty('--z', z.toFixed(3));
  // Mobile: konten dashboard (di antara header & navigasi bawah, ±166px) diskalakan bila layar pendek.
  const zm = w < 1024 ? Math.max(0.7, Math.min(1, (h - 166) / 600)) : 1;
  document.documentElement.style.setProperty('--zm', zm.toFixed(3));
}
fit(); window.addEventListener('resize', fit);

document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-eye]')) return;
  try { sessionStorage.setItem('sk_show', hidden() ? '1' : '0'); } catch { /* abaikan */ }
  document.querySelectorAll('[data-secret]').forEach((el) => { el.textContent = hidden() ? (el.dataset.mask || 'Rp ******') : el.dataset.secret; });
  document.querySelectorAll('[data-eye]').forEach((el) => {
    el.setAttribute('aria-pressed', String(!hidden())); el.setAttribute('aria-label', eyeLabel()); el.title = eyeLabel();
    el.innerHTML = ico(hidden() ? 'visibility' : 'visibility_off', 20);
  });
});

window.addEventListener('hashchange', route);
document.addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { const s = $('#global-search'); if (s) { e.preventDefault(); s.focus(); } } });
(async () => { try { state.user = await api('/auth/me'); } catch { state.user = null; } route(); })();
})();
