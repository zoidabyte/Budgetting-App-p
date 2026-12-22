import { state, save, saveSettings, remove, setIncomeSchedule } from '../store.js';
import { peso, toCents, pesoInput, today, ymd, monthOf, monthLabel, shiftMonth, parseDate, sheet, toast, confirmSheet, esc } from '../util.js';
import { syncReminders, monthlySaving, payDue, unpayDue } from '../due.js';
import { amountOn, answer, pending } from './income.js';

const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
let month = null;

const schedule = () => state.settings.incomeSchedule || { on: false, amounts: [0, 0, 0, 0, 0, 0, 0], over: {}, done: [] };
const short = c => c >= 100000 ? +(c / 100000).toFixed(1) + 'k' : String(Math.round(c / 100));
const received = date => state.transactions.filter(t => t.type === 'income' && t.date === date).reduce((a, t) => a + t.amount, 0);
const centsIn = v => Math.max(0, toCents(v.trim() || '0'));

// every: change that weekday from `date` on. otherwise just that one date
async function setAmount(date, cents, every, extra = {}) {
  const s = schedule(), over = { ...s.over }, amounts = [...s.amounts];
  const dow = parseDate(date).getDay();
  if (every) {
    // days still waiting before this one keep their old amount
    for (const p of s.on ? pending() : []) if (p.date < date) over[p.date] = p.amount;
    for (const k of Object.keys(over)) if (k >= date && parseDate(k).getDay() === dow) delete over[k];
    amounts[dow] = cents;
  } else over[date] = cents;
  const on = amounts.some(v => v > 0) || Object.values(over).some(v => v > 0);
  await setIncomeSchedule({ ...s, ...extra, on, amounts, over, done: s.done || [] });
}

// lives inside Activity; refresh redraws the whole tab so the transaction list stays current
export function calendar(el, refresh) {
  month = month || monthOf(today());
  const s = schedule();
  const open = state.dues.filter(d => !d.paid).sort((a, b) => a.date.localeCompare(b.date));
  const first = parseDate(month + '-01');
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => `<span class="label">${d}</span>`);
  for (let i = 0; i < first.getDay(); i++) cells.push('<span></span>');
  for (let n = 1; n <= days; n++) {
    const date = `${month}-${String(n).padStart(2, '0')}`;
    const got = received(date);
    const plan = s.on && date >= today() && !s.done?.includes(date) ? amountOn(s, date) : 0;
    const waiting = s.on && date < today() && date > s.last && !s.done?.includes(date) ? amountOn(s, date) : 0;
    const amt = got || plan || waiting;
    cells.push(`<button data-day="${date}" class="${date === today() ? 'now' : ''} ${open.some(d => d.date === date) ? 'due' : ''}">
      ${n}<small class="${got ? 'pos' : 'muted'}">${amt ? short(amt) : '&nbsp;'}</small></button>`);
  }
  const need = state.dues.reduce((a, d) => a + monthlySaving(d), 0);
  const list = state.dues.filter(d => !d.paid || monthOf(d.date) === month).sort((a, b) => a.date.localeCompare(b.date));
  const dueRow = d => `<div class="row-item ${d.paid ? 'dim' : ''}" data-due="${d.id}"><div class="grow"><div class="r-title">${esc(d.name)}</div>
    <div class="r-sub">${d.date}${d.paid ? ', paid' : d.date < today() ? ', <span class="neg">overdue</span>' : `, save ${peso(monthlySaving(d))} a month`}</div></div>
    <div class="amt">${peso(d.amount)}</div></div>`;

  el.innerHTML = `
    <div class="sec-head"><h2 class="label">Calendar</h2><span><button class="link" data-go="#/recurring">Recurring</button> <button class="link" data-new>Add due</button></span></div>
    <div class="label">Usual income per day (tap to set)</div>
    <div class="week">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button data-dow="${d}">${names[d].slice(0, 3)}<small>${s.amounts[d] ? short(s.amounts[d]) : '0'}</small></button>`).join('')}</div>
    <div class="sec-head"><button class="link" data-shift="-1">Prev</button><h2 class="label">${monthLabel(month)}</h2><button class="link" data-shift="1">Next</button></div>
    <div class="cal">${cells.join('')}</div>
    <p class="r-sub">Green is received, grey is expected, an amber line is a due date.${need ? ` Set aside ${peso(need)} a month for dues.` : ''}</p>
    <section class="list">${list.length ? list.map(dueRow).join('') : '<div class="empty">No due dates yet.</div>'}</section>`;

  const redraw = refresh;
  const done = async () => { redraw(); await syncReminders(true); };

  function form(d, date = today()) {
    const s = sheet(`<h3>${d ? 'Edit due' : 'New due'}</h3>
      <div class="label">Name</div><input id="n" class="field" value="${esc(d?.name || '')}">
      <div class="label">Due date</div><input id="d" class="field" type="date" value="${d?.date || date}">
      <div class="label">Amount</div><input id="a" class="field" inputmode="decimal" value="${d ? pesoInput(d.amount) : ''}">
      <div class="label">Already saved</div><input id="s" class="field" inputmode="decimal" value="${d ? pesoInput(d.saved) : ''}">
      <button class="btn primary block" data-ok>Save</button>
      ${d ? `<button class="btn block" data-paid>${d.paid ? 'Mark unpaid' : 'Mark paid'}</button><button class="btn danger block" data-del>Delete</button>` : ''}`);
    const v = id => s.el.querySelector(id).value;
    s.el.onclick = async e => {
      if (e.target.closest('[data-del]')) {
        if (!(await confirmSheet(`Delete "${d.name}"?`))) return;
        await remove('dues', d.id);
      } else if (e.target.closest('[data-paid]')) {
        if (!d.paid) { s.close(); return payDue(d, redraw); }
        await unpayDue(d);
      } else if (e.target.closest('[data-ok]')) {
        const name = v('#n').trim(), amount = toCents(v('#a'));
        if (!name || !v('#d') || amount <= 0) return toast('Needs a name, date and amount');
        await save('dues', { ...d, name, date: v('#d'), amount, saved: toCents(v('#s')) });
      } else return;
      s.close();
      done();
    };
  }


  const opts = (list, sel) => list.filter(x => !x.archived).map(x => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>${esc(x.name)}</option>`).join('');

  function weekdayForm(dow) {
    const sh = sheet(`<h3>Every ${names[dow]}</h3>
      <div class="amount-box"><span>₱</span><input id="a" inputmode="decimal" placeholder="0" value="${s.amounts[dow] ? pesoInput(s.amounts[dow]) : ''}"></div>
      <label class="check"><input type="checkbox" id="wk">Use this for Monday to Friday</label>
      <div class="label">Wallet</div><select id="w" class="field">${opts(state.wallets, s.walletId)}</select>
      <div class="label">Category</div><select id="c" class="field">${opts(state.categories.filter(c => c.kind === 'income'), s.categoryId)}</select>
      <button class="btn primary block" data-ok>Save</button>`);
    const q = x => sh.el.querySelector(x);
    sh.el.onclick = async e => {
      if (!e.target.closest('[data-ok]')) return;
      const cents = centsIn(q('#a').value), extra = { walletId: q('#w').value, categoryId: q('#c').value };
      for (const d of q('#wk').checked ? [1, 2, 3, 4, 5] : [dow]) {
        const from = parseDate(today());
        from.setDate(from.getDate() + (d - from.getDay() + 7) % 7);
        await setAmount(ymd(from), cents, true, extra);
      }
      sh.close(); redraw();
    };
  }

  function dayForm(date) {
    const dow = parseDate(date).getDay(), got = received(date);
    const cur = amountOn(schedule(), date);
    const dues = state.dues.filter(d => d.date === date);
    const sh = sheet(`<h3>${parseDate(date).toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric' })}</h3>
      ${got ? `<p class="sheet-text">Already received ${peso(got)}.</p>` : ''}
      ${dues.map(d => `<div class="row-item" data-due="${d.id}"><div class="grow r-title">${esc(d.name)}${d.paid ? ' (paid)' : ''}</div><div class="amt">${peso(d.amount)}</div></div>`).join('')}
      <div class="amount-box"><span>₱</span><input id="a" inputmode="decimal" placeholder="0" value="${cur ? pesoInput(cur) : ''}"></div>
      <button class="btn primary block" data-set="one">Set for this day only</button>
      <button class="btn block" data-set="every">Set for every ${names[dow]} from here</button>
      ${date <= today() ? '<button class="btn block" data-log>Log as received now</button>' : ''}
      <button class="link" data-adddue>Add a due date here</button>`);
    sh.el.onclick = async e => {
      const item = e.target.closest('[data-due]'), set = e.target.closest('[data-set]');
      if (item) { sh.close(); return form(state.dues.find(x => x.id === item.dataset.due)); }
      if (e.target.closest('[data-adddue]')) { sh.close(); return form(null, date); }
      const cents = centsIn(sh.el.querySelector('#a').value);
      if (set) {
        if (date < today() && date <= (schedule().last || today())) return toast('For past days, use Log as received');
        await setAmount(date, cents, set.dataset.set === 'every');
      } else if (e.target.closest('[data-log]')) {
        if (!cents) return toast('Enter an amount');
        const w = state.wallets.find(x => x.id === s.walletId && !x.archived) || state.wallets.find(x => !x.archived);
        const c = state.categories.find(x => x.id === s.categoryId) || state.categories.find(x => x.kind === 'income' && !x.archived);
        if (pending().some(p => p.date === date)) await answer(date, cents);
        else if (w && c) {
          await save('transactions', { type: 'income', amount: cents, date, walletId: w.id, categoryId: c.id, note: 'Daily income', created: new Date().toISOString() });
          // so Home doesn't ask about today again
          if (date === today() && s.on) { s.done = [...(s.done || []), date]; await saveSettings(); }
        } else return toast('Add a wallet and an income category first');
      } else return;
      sh.close(); redraw();
    };
  }

  el.onclick = e => {
    const hit = k => e.target.closest(`[data-${k}]`);
    if (hit('shift')) { month = shiftMonth(month, Number(hit('shift').dataset.shift)); redraw(); }
    else if (hit('dow')) weekdayForm(Number(hit('dow').dataset.dow));
    else if (hit('day')) dayForm(hit('day').dataset.day);
    else if (hit('due')) form(state.dues.find(x => x.id === hit('due').dataset.due));
    else if (hit('new')) form();
  };
}
