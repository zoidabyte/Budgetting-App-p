import { state, save, remove } from '../store.js';
import { peso, toCents, pesoInput, today, monthOf, monthLabel, shiftMonth, parseDate, sheet, toast, confirmSheet, esc } from '../util.js';
import { svg, goClick } from '../ui.js';
import { syncReminders, monthlySaving } from '../due.js';

let month = null;

export function dues(el) {
  month = month || monthOf(today());
  const all = [...state.dues].sort((a, b) => a.date.localeCompare(b.date));
  const marked = new Set(all.filter(d => !d.paid).map(d => d.date));
  const first = parseDate(month + '-01');
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => `<span class="label">${d}</span>`);
  for (let i = 0; i < first.getDay(); i++) cells.push('<span></span>');
  for (let n = 1; n <= days; n++) {
    const date = `${month}-${String(n).padStart(2, '0')}`;
    cells.push(`<button data-day="${date}" class="${date === today() ? 'now' : ''} ${marked.has(date) ? 'due' : ''}">${n}</button>`);
  }
  const need = all.reduce((s, d) => s + monthlySaving(d), 0);
  const row = d => `<div class="row-item ${d.paid ? 'dim' : ''}" data-due="${d.id}"><div class="grow">
    <div class="r-title">${esc(d.name)}</div>
    <div class="r-sub">${d.date}${d.paid ? ' · paid' : d.date < today() ? ' · <span class="neg">overdue</span>' : ` · save ${peso(monthlySaving(d))}/month`}</div></div>
    <div class="amt">${peso(d.amount)}</div></div>`;

  el.innerHTML = `
    <header class="top"><button class="icon-btn" data-back aria-label="Back">${svg('back')}</button><h1>Due dates</h1><button class="link" data-new>Add</button></header>
    <div class="sec-head"><button class="link" data-shift="-1">Prev</button><h2 class="label">${monthLabel(month)}</h2><button class="link" data-shift="1">Next</button></div>
    <div class="cal">${cells.join('')}</div>
    ${need ? `<p class="r-sub">Set aside ${peso(need)} per month to cover upcoming dues.</p>` : ''}
    <section class="list">${all.length ? all.map(row).join('') : '<div class="empty">Tap a date to add a due.</div>'}</section>`;

  const done = async () => { dues(el); await syncReminders(true); };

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
        await save('dues', { ...d, paid: !d.paid });
      } else if (e.target.closest('[data-ok]')) {
        const name = v('#n').trim(), amount = toCents(v('#a'));
        if (!name || !v('#d') || amount <= 0) return toast('Needs a name, date and amount');
        await save('dues', { ...d, name, date: v('#d'), amount, saved: toCents(v('#s')) });
      } else return;
      s.close();
      done();
    };
  }

  el.onclick = e => {
    if (goClick(e)) return;
    const shift = e.target.closest('[data-shift]'), day = e.target.closest('[data-day]'), item = e.target.closest('[data-due]');
    if (shift) { month = shiftMonth(month, Number(shift.dataset.shift)); dues(el); }
    else if (day) form(null, day.dataset.day);
    else if (item) form(state.dues.find(x => x.id === item.dataset.due));
    else if (e.target.closest('[data-new]')) form();
  };
}
