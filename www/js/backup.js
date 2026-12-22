import { state, wallet, category, importData } from './store.js';
import { saveSettings } from './store.js';
import { toast, sheet, esc } from './util.js';
import { skipNextLock } from './lock.js';
import { isNative, plugin } from './native.js';
import { syncReminders } from './due.js';

const stamp = () => new Date().toISOString().slice(0, 10);

function buildBackup() {
  // PIN stays on the device it was set on, so it's not part of the backup
  const { theme, created, incomeSchedule } = state.settings;
  return {
    app: 'pocket-budget',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      wallets: state.wallets,
      categories: state.categories,
      transactions: state.transactions,
      goals: state.goals,
      recurring: state.recurring,
      dues: state.dues,
      settings: [{ id: 'settings', theme, created, incomeSchedule }],
    },
  };
}

const csvCell = v => `"${String(v ?? '').replace(/"/g, '""')}"`;

function buildCsv() {
  const rows = [['date', 'type', 'wallet', 'to_wallet', 'category', 'amount', 'note']];
  const sorted = [...state.transactions].sort((a, b) => a.date.localeCompare(b.date));
  for (const t of sorted) {
    rows.push([
      t.date, t.type, wallet(t.walletId)?.name || '', wallet(t.toWalletId)?.name || '',
      category(t.categoryId)?.name || '', (t.amount / 100).toFixed(2), t.note || '',
    ]);
  }
  // BOM so excel opens it as utf-8
  return '\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\n');
}

async function deliver(filename, text, mime) {
  if (isNative()) {
    skipNextLock();
    const { uri } = await plugin('Filesystem').writeFile({ path: filename, data: text, directory: 'CACHE', encoding: 'utf8' });
    await plugin('Share').share({ title: filename, files: [uri], dialogTitle: 'Save backup' });
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: mime }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export async function exportJson() {
  try {
    await deliver(`pocket-budget-${stamp()}.json`, JSON.stringify(buildBackup(), null, 2), 'application/json');
    state.settings.lastBackup = new Date().toISOString();
    await saveSettings();
    toast('Backup exported');
  } catch (e) {
    // closing the share sheet throws on some phones, not a real error
    if (!/cancel|dismiss/i.test(String(e?.message))) toast('Export failed');
  }
}

export async function exportCsv() {
  try {
    await deliver(`pocket-budget-${stamp()}.csv`, buildCsv(), 'text/csv');
  } catch (e) {
    if (!/cancel|dismiss/i.test(String(e?.message))) toast('Export failed');
  }
}

const isObj = x => x && typeof x === 'object' && !Array.isArray(x);

// returns an error string, or null if the file looks like one of our backups
function validate(b) {
  if (!isObj(b) || b.app !== 'pocket-budget' || !isObj(b.data)) return "This doesn't look like a Pocket Budget backup.";
  for (const t of ['wallets', 'categories', 'transactions', 'goals', 'recurring']) {
    const rows = b.data[t];
    if (!Array.isArray(rows)) return `Backup is missing "${t}".`;
    if (!rows.every(r => isObj(r) && typeof r.id === 'string')) return `Bad rows in "${t}".`;
  }
  const okTx = b.data.transactions.every(t => Number.isInteger(t.amount) && /^\d{4}-\d{2}-\d{2}$/.test(t.date));
  if (!okTx) return 'Some transactions in the backup are damaged.';
  return null;
}

export function pickAndImport(onDone) {
  const input = document.createElement('input');
  input.type = 'file';
  // android greys out .json files if we filter by extension, so accept everything and validate after
  input.accept = '*/*';
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      return toast("Couldn't read that file as JSON");
    }
    const err = validate(parsed);
    if (err) return toast(err);

    const d = parsed.data;
    const s = sheet(`
      <h3>Import backup</h3>
      <p class="sheet-text">${esc(file.name)}<br>${d.transactions.length} transactions, ${d.wallets.length} wallets, ${d.categories.length} categories</p>
      <button class="btn danger block" data-mode="overwrite">Overwrite everything on this phone</button>
      <button class="btn block" data-mode="merge">Merge (add what's missing)</button>
      <button class="btn ghost block" data-mode="">Cancel</button>`);
    s.el.onclick = async e => {
      const b = e.target.closest('[data-mode]');
      if (!b) return;
      s.close();
      if (!b.dataset.mode) return;
      await importData(d, b.dataset.mode);
      syncReminders();
      toast('Backup imported');
      onDone();
    };
  };
  skipNextLock();
  input.click();
}
