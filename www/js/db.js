// Thin storage layer. On the phone it's real SQLite; in a desktop browser
// (for testing) it falls back to localStorage so you can poke at it in Chrome.
import { isNative, plugin } from './native.js';

const TABLES = ['wallets', 'categories', 'transactions', 'goals', 'recurring', 'dues', 'settings'];
const DB = 'pocketbudget';
const native = isNative();
const sqlite = () => plugin('CapacitorSQLite');

let mem = null; // web fallback copy

export async function init() {
  if (!native) return;
  const p = sqlite();
  try {
    await p.createConnection({ database: DB, version: 1, encrypted: false, mode: 'no-encryption', readonly: false });
  } catch {
    // already created (webview reloaded), that's fine. open() will complain if it's something else
  }
  const { result: isOpen } = await p.isDBOpen({ database: DB });
  if (!isOpen) await p.open({ database: DB, readonly: false });
  const statements = TABLES.map(t => `CREATE TABLE IF NOT EXISTS ${t} (id TEXT PRIMARY KEY, data TEXT NOT NULL);`).join('\n');
  await p.execute({ database: DB, statements });
}

export async function loadAll() {
  const out = {};
  if (!native) {
    mem = JSON.parse(localStorage.getItem('pocketbudget') || '{}');
    for (const t of TABLES) out[t] = mem[t] = mem[t] || [];
    return out;
  }
  for (const t of TABLES) {
    const res = await sqlite().query({ database: DB, statement: `SELECT data FROM ${t}`, values: [] });
    out[t] = (res.values || []).map(r => JSON.parse(r.data));
  }
  return out;
}

const flushWeb = () => localStorage.setItem('pocketbudget', JSON.stringify(mem));

export async function put(table, obj) {
  if (!native) {
    const i = mem[table].findIndex(x => x.id === obj.id);
    if (i >= 0) mem[table][i] = obj; else mem[table].push(obj);
    return flushWeb();
  }
  await sqlite().run({
    database: DB,
    statement: `INSERT OR REPLACE INTO ${table} (id, data) VALUES (?, ?)`,
    values: [obj.id, JSON.stringify(obj)],
  });
}

export async function del(table, id) {
  if (!native) {
    mem[table] = mem[table].filter(x => x.id !== id);
    return flushWeb();
  }
  await sqlite().run({ database: DB, statement: `DELETE FROM ${table} WHERE id = ?`, values: [id] });
}

// wipes the given tables and writes data in one go (used by import + erase)
export async function replaceAll(data, tables = TABLES) {
  if (!native) {
    for (const t of tables) mem[t] = data[t] || [];
    return flushWeb();
  }
  const set = [];
  for (const t of tables) {
    set.push({ statement: `DELETE FROM ${t}`, values: [] });
    for (const row of data[t] || []) {
      set.push({ statement: `INSERT INTO ${t} (id, data) VALUES (?, ?)`, values: [row.id, JSON.stringify(row)] });
    }
  }
  await sqlite().executeSet({ database: DB, set });
}
