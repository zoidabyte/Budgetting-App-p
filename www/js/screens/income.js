import { state, save, saveSettings, category } from '../store.js';
import { peso, toCents, pesoInput, sheet, toast, today, ymd } from '../util.js';

const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const amountOn = (s, date) => s?.over?.[date] ?? s?.amounts?.[toDate(date).getDay()] ?? 0;
const dayLabel = d => d === today() ? 'Today' : toDate(d).toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' });

// scheduled days up to today that you haven't answered yet, oldest first
export function pending() {
  const s = state.settings.incomeSchedule;
  if (!s?.on || !s.last) return [];
  const out = [], d = toDate(s.last);
  for (let i = 0; i < 2000; i++) {
    d.setDate(d.getDate() + 1);
    const date = ymd(d);
    if (date > today()) break;
    const amount = amountOn(s, date);
    if (amount > 0 && !s.done?.includes(date)) out.push({ date, amount });
  }
  return out;
}

// amount 0 means "didn't get it"
export async function answer(date, amount) {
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
    if (day >= today() || !(s.done.includes(day) || !amountOn(s, day))) break;
    s.last = day;
  }
  s.done = s.done.filter(x => x > s.last);
  await saveSettings();
}

export function incomeCard() {
  const s = state.settings.incomeSchedule;
  const list = s?.on ? pending() : [];
  const rows = list.slice(0, 5).map(p => `
    <div class="day-row"><div class="grow"><div class="r-title">${dayLabel(p.date)}</div><div class="r-sub">${peso(p.amount)}</div></div>
      <button class="btn small primary" data-inc="got" data-date="${p.date}">Got it</button>
      <button class="btn small" data-inc="edit" data-date="${p.date}">Edit</button>
      <button class="btn small ghost" data-inc="none" data-date="${p.date}">None</button></div>`).join('');
  return `<div class="sec-head" style="margin-top:0"><h2 class="label">Income and due dates</h2><button class="link" data-go="#/calendar">Open calendar</button></div>
    <section style="margin-bottom:18px">${rows || `<div class="r-sub">${s?.on ? 'All caught up.' : 'Set your daily income on the calendar.'}</div>`}
    ${list.length > 1 ? `<button class="btn block" data-inc="all">Got all ${list.length} (${peso(list.reduce((a, p) => a + p.amount, 0))})</button>` : ''}</section>`;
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
  if (inc === 'edit' && p) editSheet(p, redraw);
  else if (inc === 'all') (async () => { for (const x of pending()) await answer(x.date, x.amount); redraw(); })();
  else if (p) answer(p.date, inc === 'got' ? p.amount : 0).then(redraw);
  return true;
}
