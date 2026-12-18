import * as db from './db.js';
import { uid, today, ymd, monthOf } from './util.js';

export const state = { wallets: [], categories: [], transactions: [], goals: [], recurring: [], settings: {} };

const defaultSettings = { id: 'settings', theme: 'dark', lock: null, lastBackup: null, nudgeHiddenOn: null, created: null };

const seedWallets = [
  ['Cash', '💵', '#34d399'], ['GCash', '📱', '#60a5fa'], ['Maya', '💳', '#4ade80'], ['Bank', '🏦', '#a78bfa'],
];

const seedExpense = [
  ['Food', '🍔', '#f59e0b'], ['Transport', '🚌', '#fbbf24'], ['Groceries', '🛒', '#34d399'],
  ['Bills', '🧾', '#60a5fa'], ['Load / Internet', '📶', '#38bdf8'], ['School', '📚', '#a78bfa'],
  ['Shopping', '🛍️', '#f472b6'], ['Health', '💊', '#f87171'], ['Fun', '🎮', '#fb923c'], ['Other', '📦', '#94a3b8'],
];
const seedIncome = [['Allowance', '💰', '#34d399'], ['Freelance / Projects', '💻', '#38bdf8'], ['Gifts / Other', '🎁', '#f472b6']];

export async function load() {
  await db.init();
  const data = await db.loadAll();
  Object.assign(state, data);
  state.settings = { ...defaultSettings, ...(data.settings[0] || {}) };

  if (!state.wallets.length && !state.categories.length) await seed();
  if (!state.settings.created) {
    state.settings.created = new Date().toISOString();
    await saveSettings();
  }
}

async function seed() {
  for (const [name, icon, color] of seedWallets) await save('wallets', { name, icon, color, start: 0 });
  for (const [name, icon, color] of seedExpense) await save('categories', { name, icon, color, kind: 'expense', limit: 0 });
  for (const [name, icon, color] of seedIncome) await save('categories', { name, icon, color, kind: 'income', limit: 0 });
}

export async function eraseAll() {
  const tables = ['wallets', 'categories', 'transactions', 'goals', 'recurring'];
  await db.replaceAll({}, tables);
  for (const t of tables) state[t] = [];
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

// used by import and erase. data = parsed backup `data` object
export async function importData(data, mode) {
  const tables = ['wallets', 'categories', 'transactions', 'goals', 'recurring'];
  if (mode === 'overwrite') {
    await db.replaceAll(data, tables);
    for (const t of tables) state[t] = data[t] || [];
    if (data.settings && data.settings[0]) {
      state.settings = { ...state.settings, theme: data.settings[0].theme || state.settings.theme };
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
}

export const hasData = () => state.transactions.length > 0;
