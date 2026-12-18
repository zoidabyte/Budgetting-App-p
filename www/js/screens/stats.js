import { byCategory, category } from '../store.js';
import { peso, today, monthOf, monthLabel, shiftMonth, esc } from '../util.js';
import { svg, iconBubble } from '../ui.js';
import { donut } from '../charts.js';

let month = monthOf(today());
let kind = 'expense';
const fallback = { name: 'Uncategorized', icon: '❔', color: '#94a3b8' };

export function stats(el) {
  const rows = Object.entries(byCategory(month, kind))
    .map(([id, v]) => ({ c: category(id) || fallback, v }))
    .sort((a, b) => b.v - a.v);
  const total = rows.reduce((s, r) => s + r.v, 0);

  el.innerHTML = `
    <header class="top"><h1>Stats</h1></header>
    <div class="seg"><button class="${kind === 'expense' ? 'on' : ''}" data-kind="expense">Expenses</button>
      <button class="${kind === 'income' ? 'on' : ''}" data-kind="income">Income</button></div>
    <div class="month-switch">
      <button class="icon-btn" data-m="-1" aria-label="Previous month">${svg('left')}</button>
      <b>${monthLabel(month)}</b>
      <button class="icon-btn" data-m="1" aria-label="Next month">${svg('right')}</button>
    </div>
    <section class="card chart">
      ${donut(rows.map(r => ({ value: r.v, color: r.c.color })), kind === 'expense' ? 'Spent' : 'Earned', peso(total).replace('.00', ''))}
    </section>
    <section class="card list">
      ${rows.length ? rows.map(({ c, v }) => {
        const pct = Math.round((v / total) * 100);
        const lim = kind === 'expense' && c.limit ? Math.round((v / c.limit) * 100) : null;
        return `<div class="row-item">${iconBubble(c.icon, c.color)}
          <div class="grow"><div class="r-title">${esc(c.name)}</div>
          <div class="r-sub">${pct}% of total${lim !== null ? ` · ${lim}% of ${peso(c.limit)} limit` : ''}</div>
          ${lim !== null ? `<div class="bar thin ${lim >= 100 ? 'bad' : lim >= 80 ? 'warn' : ''}"><i style="width:${Math.min(lim, 100)}%"></i></div>` : ''}</div>
          <div class="amt">${peso(v)}</div></div>`;
      }).join('') : '<div class="empty">Nothing logged for this month.</div>'}
    </section>`;

  el.onclick = e => {
    const m = e.target.closest('[data-m]'), k = e.target.closest('[data-kind]');
    if (m) month = shiftMonth(month, +m.dataset.m);
    if (k) kind = k.dataset.kind;
    if (m || k) stats(el);
  };
}
