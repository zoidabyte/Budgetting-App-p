import * as db from './db.js';
import { uid, today, ymd, monthOf } from './util.js';
import { normalizeIcon } from './icons.js';

export const state = { wallets: [], categories: [], transactions: [], goals: [], recurring: [], dues: [], settings: {} };

const defaultSettings = { id: 'settings', theme: 'dark', lock: null, lastBackup: null, nudgeHiddenOn: null, created: null, incomeSchedule: null };

const seedWallets = [['Cash', 'banknote'], ['GCash', 'phone'], ['Maya', 'card'], ['Bank', 'bank']];

const seedExpense = [
  ['Food', 'utensils'], ['Transport', 'bus'], ['Groceries', 'cart'], ['Bills', 'receipt'], ['Load / Internet', 'wifi'],
  ['School', 'book'], ['Shopping', 'bag'], ['Health', 'pill'], ['Fun', 'gamepad'], ['Other', 'package'],
];
const seedIncome = [['Allowance', 'wallet'], ['Freelance / Projects', 'laptop'], ['Gifts / Other', 'gift']];

export async function load() {
  await db.init();
  const data = await db.loadAll();
  Object.assign(state, data);
  state.settings = { ...defaultSettings, ...(data.settings[0] || {}) };

  if (!state.wallets.length && !state.categories.length) await seed();
  await migrateIcons();
  if (!state.settings.created) {
    state.settings.created = new Date().toISOString();
    await saveSettings();
  }
}

// first build stored emojis as icons, swap them for the line icon keys (also covers imported old backups)
async function migrateIcons() {
  for (const w of state.wallets) {
    const icon = normalizeIcon(w.icon, 'wallet');
    if (icon !== w.icon) await save('wallets', { ...w, icon });
  }
  for (const c of state.categories) {
    const icon = normalizeIcon(c.icon, 'tag');
    if (icon !== c.icon) await save('categories', { ...c, icon });
  }
}

async function seed() {
  for (const [name, icon] of seedWallets) await save('wallets', { name, icon, start: 0 });
  for (const [name, icon] of seedExpense) await save('categories', { name, icon, kind: 'expense', limit: 0 });
  for (const [name, icon] of seedIncome) await save('categories', { name, icon, kind: 'income', limit: 0 });
}

export async function eraseAll() {
  const tables = ['wallets', 'categories', 'transactions', 'goals', 'recurring', 'dues'];
  await db.replaceAll({}, tables);
  for (const t of tables) state[t] = [];
  state.settings.incomeSchedule = null;
  await saveSettings();
  await seed();
}

export async function save(table, obj) {
  if (!obj.id) obj.id = uid();
  const list = state[table];
  const i = list.findIndex(x => x.id === obj.id);
  if (i >= 0) list[i] = obj; else list.push(obj);
  await db.put(table, obj);
  return obj;
}

export async function remove(table, id) {
  state[table] = state[table].filter(x => x.id !== id);
  await db.del(table, id);
}

export const saveSettings = () => db.put('settings', state.settings);

export const wallet = id => state.wallets.find(w => w.id === id);
export const category = id => state.categories.find(c => c.id === id);

export function balanceOf(walletId) {
  const w = wallet(walletId);
  let bal = w ? w.start : 0;
  for (const t of state.transactions) {
    if (t.type === 'income' && t.walletId === walletId) bal += t.amount;
    else if (t.type === 'expense' && t.walletId === walletId) bal -= t.amount;
    else if (t.type === 'transfer') {
      if (t.walletId === walletId) bal -= t.amount;
      if (t.toWalletId === walletId) bal += t.amount;
    }
  }
  return bal;
}

export const totalBalance = () => state.wallets.filter(w => !w.archived).reduce((s, w) => s + balanceOf(w.id), 0);

export const sortedTxns = () => [...state.transactions].sort((a, b) =>
  b.date.localeCompare(a.date) || (b.created || '').localeCompare(a.created || ''));

export function monthTotals(key) {
  let income = 0, expense = 0;
  for (const t of state.transactions) {
    if (monthOf(t.date) !== key) continue;
    if (t.type === 'income') income += t.amount;
    if (t.type === 'expense') expense += t.amount;
  }
  return { income, expense };
}

// { categoryId: cents } for one month and one kind
export function byCategory(key, kind) {
  const out = {};
  for (const t of state.transactions) {
    if (t.type !== kind || monthOf(t.date) !== key) continue;
    out[t.categoryId] = (out[t.categoryId] || 0) + t.amount;
  }
  return out;
}

// only counts categories that actually have a limit set
export function budgetUsage(key) {
  const spent = byCategory(key, 'expense');
  let used = 0, limit = 0;
  for (const c of state.categories) {
    if (c.kind !== 'expense' || !c.limit) continue;
    limit += c.limit;
    used += spent[c.id] || 0;
  }
  return { used, limit, pct: limit ? Math.round((used / limit) * 100) : 0 };
}

// projected month-end spend for one category. recurring bills are added once, not multiplied by pace
export function pace(categoryId) {
  const now = today(), key = monthOf(now), day = Number(now.slice(8));
  if (day < 5) return 0;
  const [y, m] = key.split('-').map(Number);
  let daily = 0, fixed = 0;
  for (const t of state.transactions) {
    if (t.type !== 'expense' || t.categoryId !== categoryId || monthOf(t.date) !== key || t.date > now) continue;
    if (t.recurringId) fixed += t.amount; else daily += t.amount;
  }
  for (const r of state.recurring) {
    if (r.paused || r.type !== 'expense' || r.categoryId !== categoryId) continue;
    for (let d = r.next, i = 0; monthOf(d) <= key && i < 6; d = nextDue(d, r.freq, r.day), i++) if (d > now) fixed += r.amount;
  }
  return Math.round((daily / day) * new Date(y, m, 0).getDate()) + fixed;
}

export function goalProgress() {
  const target = state.goals.reduce((s, g) => s + g.target, 0);
  const saved = state.goals.reduce((s, g) => s + Math.min(g.saved, g.target), 0);
  return { target, saved, pct: target ? Math.round((saved / target) * 100) : 0 };
}

export function nextDue(date, freq, day) {
  const [y, m, d] = date.split('-').map(Number);
  if (freq === 'weekly') return ymd(new Date(y, m - 1, d + 7));
  const lastDay = new Date(y, m + 1, 0).getDate(); // days in the *next* month
  return ymd(new Date(y, m, Math.min(day, lastDay)));
}

// runs on app open: adds any entries that came due while the app was closed
export async function runRecurring() {
  const t = today();
  let made = 0;
  for (const r of state.recurring) {
    if (r.paused) continue;
    let moved = false, guard = 0;
    while (r.next <= t && guard++ < 100) {
      await save('transactions', {
        type: r.type, amount: r.amount, date: r.next, walletId: r.walletId,
        categoryId: r.categoryId, note: r.note, recurringId: r.id, created: new Date().toISOString(),
      });
      r.next = nextDue(r.next, r.freq, r.day);
      made++; moved = true;
    }
    if (moved) await save('recurring', r);
  }
  return made;
}

// weekday income: amounts[0] is Sunday ... amounts[6] is Saturday
export async function setIncomeSchedule(next) {
  const prev = state.settings.incomeSchedule;
  const s = { ...next, last: prev?.last || '' };
  // turning it on starts from today, days that already passed never get filled in
  if (s.on && !prev?.on) {
    const y = new Date();
    y.setDate(y.getDate() - 1);
    s.last = ymd(y);
  }
  state.settings.incomeSchedule = s;
  await saveSettings();
}

// runs on app open: adds each day's income since the last run, up to today.
// last only moves forward, so deleting a day's entry doesn't bring it back
export async function runIncomeSchedule() {
  const s = state.settings.incomeSchedule;
  const t = today();
  if (!s || !s.on || !s.last || s.last >= t) return 0;
  const w = state.wallets.find(x => x.id === s.walletId && !x.archived) || state.wallets.find(x => !x.archived);
  const c = category(s.categoryId) || state.categories.find(x => x.kind === 'income' && !x.archived);
  if (!w || !c) return 0;

  const [y, m, dd] = s.last.split('-').map(Number);
  const d = new Date(y, m - 1, dd);
  let made = 0;
  for (let guard = 0; guard < 400; guard++) {
    d.setDate(d.getDate() + 1);
    const day = ymd(d);
    if (day > t) break;
    const amount = s.amounts[d.getDay()] || 0;
    if (amount > 0) {
      await save('transactions', {
        type: 'income', amount, date: day, walletId: w.id, categoryId: c.id,
        note: 'Daily income', created: new Date().toISOString(),
      });
      made++;
    }
    s.last = day;
  }
  await saveSettings();
  return made;
}

// used by import and erase. data = parsed backup `data` object
export async function importData(data, mode) {
  const tables = ['wallets', 'categories', 'transactions', 'goals', 'recurring', 'dues'];
  if (mode === 'overwrite') {
    await db.replaceAll(data, tables);
    for (const t of tables) state[t] = data[t] || [];
    await migrateIcons();
    if (data.settings && data.settings[0]) {
      state.settings = {
        ...state.settings,
        theme: data.settings[0].theme || state.settings.theme,
        incomeSchedule: data.settings[0].incomeSchedule || state.settings.incomeSchedule,
      };
      await saveSettings();
    }
    return;
  }
  for (const t of tables) {
    const have = new Set(state[t].map(x => x.id));
    for (const row of data[t] || []) {
      if (!have.has(row.id)) await save(t, row);
    }
  }
  await migrateIcons();
}

export const hasData = () => state.transactions.length > 0;
