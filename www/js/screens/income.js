import { state, save, saveSettings, setIncomeSchedule, category } from '../store.js';
import { peso, toCents, pesoInput, sheet, toast, today, ymd, esc } from '../util.js';

const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const dayLabel = d => d === today() ? 'Today' : toDate(d).toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' });

// scheduled days up to today that you haven't answered yet, oldest first
function pending() {
  const s = state.settings.incomeSchedule;
  if (!s?.on || !s.last) return [];
  const out = [], d = toDate(s.last);
  for (let i = 0; i < 2000; i++) {
    d.setDate(d.getDate() + 1);
    const date = ymd(d);
    if (date > today()) break;
    const amount = s.amounts[d.getDay()] || 0;
    if (amount > 0 && !s.done?.includes(date)) out.push({ date, amount });
  }
  return out;
}

// amount 0 means "didn't get it"
async function answer(date, amount) {
  const s = state.settings.incomeSchedule;
  if (s.done?.includes(date)) return; // double tap
  s.done = [...(s.done || []), date].slice(-400);
  if (amount > 0) {
    const w = state.wallets.find(x => x.id === s.walletId && !x.archived) || state.wallets.find(x => !x.archived);
    const c = category(s.categoryId) || state.categories.find(x => x.kind === 'income' && !x.archived);
    if (!w || !c) { s.done.pop(); return toast('Add a wallet and an income category first'); }
    await save('transactions', { type: 'income', amount, date, walletId: w.id, categoryId: c.id,
      note: 'Daily income', created: new Date().toISOString() });
  }
  // move `last` past days that are settled, so the scan never outgrows its cap
  const d = toDate(s.last);
  for (let i = 0; i < 2000; i++) {
    d.setDate(d.getDate() + 1);
    const day = ymd(d);
    if (day >= today() || !(s.done.includes(day) || !s.amounts[d.getDay()])) break;
    s.last = day;
  }
  s.done = s.done.filter(x => x > s.last);
  await saveSettings();
}

export function incomeCard() {
  const s = state.settings.incomeSchedule;
  if (!s?.on) return `<div class="empty-compact" style="margin-bottom:18px"><span>Get allowance or daily pay?</span>
    <button class="link" data-inc="setup">Set up daily income</button></div>`;
  const list = pending();
  const rows = list.slice(0, 5).map(p => `
    <div class="day-row"><div class="grow"><div class="r-title">${dayLabel(p.date)}</div><div class="r-sub">${peso(p.amount)}</div></div>
      <button class="btn small primary" data-inc="got" data-date="${p.date}">Got it</button>
      <button class="btn small" data-inc="edit" data-date="${p.date}">Edit</button>
      <button class="btn small ghost" data-inc="none" data-date="${p.date}">None</button></div>`).join('');
  return `<div class="sec-head" style="margin-top:0"><h2 class="label">Daily income</h2><button class="link" data-inc="setup">Schedule</button></div>
    <section style="margin-bottom:18px">${rows || '<div class="r-sub">All caught up.</div>'}
    ${list.length > 1 ? `<button class="btn block" data-inc="all">Got all ${list.length} (${peso(list.reduce((a, p) => a + p.amount, 0))})</button>` : ''}</section>`;
}

function setupSheet(redraw) {
  const cur = state.settings.incomeSchedule || { on: false, amounts: [0, 0, 0, 0, 0, 0, 0] };
  const opts = (list, sel) => list.filter(x => !x.archived).map(x => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
  const s = sheet(`<h3>Daily income</h3>
    <p class="sheet-text small">Set your usual amount per day. Home asks you to confirm before anything is added.</p>
    <label class="check"><input type="checkbox" id="on" ${cur.on ? 'checked' : ''}>Ask me on these days</label>
    ${[1, 2, 3, 4, 5, 6, 0].map(d => `<div class="day-row"><span>${dayNames[d]}</span><div class="day-amt"><span>₱</span>
      <input class="field" data-day="${d}" inputmode="decimal" placeholder="0" value="${cur.amounts[d] ? pesoInput(cur.amounts[d]) : ''}"></div></div>`).join('')}
    <button class="link" data-fill>Copy Monday to Tuesday through Friday</button>
    <div class="label">Wallet</div><select id="w" class="field">${opts(state.wallets, cur.walletId)}</select>
    <div class="label">Category</div><select id="c" class="field">${opts(state.categories.filter(c => c.kind === 'income'), cur.categoryId)}</select>
    <button class="btn primary block" data-ok>Save</button>`);
  const q = sel => s.el.querySelector(sel);
  s.el.onclick = async e => {
    if (e.target.closest('[data-fill]')) {
      for (const d of [2, 3, 4, 5]) q(`[data-day="${d}"]`).value = q('[data-day="1"]').value;
      return;
    }
    if (!e.target.closest('[data-ok]')) return;
    const on = q('#on').checked;
    const amounts = [0, 1, 2, 3, 4, 5, 6].map(d => Math.max(0, toCents(q(`[data-day="${d}"]`).value.trim() || '0') || 0));
    if (on && !amounts.some(v => v > 0)) return toast('Enter an amount for at least one day');
    await setIncomeSchedule({ on, walletId: q('#w').value, categoryId: q('#c').value, amounts, done: cur.done || [] });
    s.close(); redraw();
  };
}

function editSheet(p, redraw) {
  const s = sheet(`<h3>${dayLabel(p.date)}</h3>
    <div class="amount-box"><span>₱</span><input id="a" inputmode="decimal" value="${pesoInput(p.amount)}"></div>
    <button class="btn primary block" data-ok>Add income</button>`);
  s.el.onclick = async e => {
    if (!e.target.closest('[data-ok]')) return;
    const amount = toCents(s.el.querySelector('#a').value);
    if (!(amount > 0)) return toast('Enter an amount');
    await answer(p.date, amount);
    s.close(); redraw();
  };
}

// returns true if the tap belonged to the income card
export function incomeClick(e, redraw) {
  const b = e.target.closest('[data-inc]');
  if (!b) return false;
  const { inc, date } = b.dataset;
  const p = pending().find(x => x.date === date);
  if (inc === 'setup') setupSheet(redraw);
  else if (inc === 'edit' && p) editSheet(p, redraw);
  else if (inc === 'all') (async () => { for (const x of pending()) await answer(x.date, x.amount); redraw(); })();
  else if (p) answer(p.date, inc === 'got' ? p.amount : 0).then(redraw);
  return true;
}
