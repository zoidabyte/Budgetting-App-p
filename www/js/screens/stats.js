import { byCategory, category, state } from '../store.js';
import { peso, today, monthOf, monthLabel, shiftMonth, esc } from '../util.js';
import { svg } from '../ui.js';
import { donut, shade } from '../charts.js';
import { lineChart, barChart, MONTHS } from '../trendchart.js';

let month = monthOf(today());
let year = today().slice(0, 4);
let kind = 'expense';   // expense, income or trends
let span = 'day';       // day, month or year (trends only)
const fallback = { name: 'Uncategorized' };

const sum = a => a.reduce((s, v) => s + v, 0);

function dailyData(key) {
  const [y, m] = key.split('-').map(Number);
  const n = new Date(y, m, 0).getDate();
  const inc = Array(n).fill(0), exp = Array(n).fill(0);
  for (const t of state.transactions) {
    if (monthOf(t.date) !== key) continue;
    const i = +t.date.slice(8, 10) - 1;
    if (t.type === 'income') inc[i] += t.amount;
    else if (t.type === 'expense') exp[i] += t.amount;
  }
  return { inc, exp };
}

function monthlyData(yr) {
  const items = MONTHS.map(label => ({ label, inc: 0, exp: 0 }));
  for (const t of state.transactions) {
    if (t.date.slice(0, 4) !== yr) continue;
    const it = items[+t.date.slice(5, 7) - 1];
    if (t.type === 'income') it.inc += t.amount;
    else if (t.type === 'expense') it.exp += t.amount;
  }
  return items;
}

function yearlyData() {
  const map = {};
  map[today().slice(0, 4)] = { inc: 0, exp: 0 };
  for (const t of state.transactions) {
    const y = t.date.slice(0, 4);
    if (!map[y]) map[y] = { inc: 0, exp: 0 };
    if (t.type === 'income') map[y].inc += t.amount;
    else if (t.type === 'expense') map[y].exp += t.amount;
  }
  return Object.keys(map).sort().slice(-6).map(label => ({ label, ...map[label] }));
}

const switcher = (label, attr, prev, next) => `
  <div class="month-switch">
    <button class="icon-btn" data-${attr}="-1" aria-label="${prev}">${svg('left')}</button>
    <b>${label}</b>
    <button class="icon-btn" data-${attr}="1" aria-label="${next}">${svg('right')}</button>
  </div>`;

const sumRow = (label, value, cls = '') =>
  `<div class="row-item static"><div class="grow r-title">${label}</div><div class="amt ${cls}">${value}</div></div>`;

function breakdownHtml() {
  const rows = Object.entries(byCategory(month, kind))
    .map(([id, v]) => ({ c: category(id) || fallback, v }))
    .sort((a, b) => b.v - a.v);
  const total = rows.reduce((s, r) => s + r.v, 0);

  return `
    ${switcher(monthLabel(month), 'm', 'Previous month', 'Next month')}
    <section class="chart">
      ${donut(rows.map(r => r.v), kind === 'expense' ? 'Spent' : 'Earned', peso(total).replace('.00', ''))}
    </section>
    <section class="list">
      ${rows.length ? rows.map(({ c, v }, i) => {
        const pct = Math.round((v / total) * 100);
        const lim = kind === 'expense' && c.limit ? Math.round((v / c.limit) * 100) : null;
        return `<div class="row-item"><i class="sw" style="opacity:${shade(i)}"></i>
          <div class="grow"><div class="r-title">${esc(c.name)}</div>
          <div class="r-sub">${pct}% of total${lim !== null ? ` · ${lim}% of ${peso(c.limit)} limit` : ''}</div>
          ${lim !== null ? `<div class="bar thin ${lim >= 100 ? 'bad' : lim >= 80 ? 'warn' : ''}"><i style="width:${Math.min(lim, 100)}%"></i></div>` : ''}</div>
          <div class="amt">${peso(v)}</div></div>`;
      }).join('') : '<div class="empty">Nothing logged for this month.</div>'}
    </section>`;
}

function trendsHtml() {
  const now = today();
  let nav = '', chart = '', inc = 0, exp = 0, avg = null;

  if (span === 'day') {
    const d = dailyData(month);
    inc = sum(d.inc); exp = sum(d.exp);
    const days = month === monthOf(now) ? +now.slice(8, 10) : d.inc.length;
    avg = ['Average spent per day', Math.round(exp / days)];
    nav = switcher(monthLabel(month), 'm', 'Previous month', 'Next month');
    chart = lineChart(d.inc, d.exp);
  } else if (span === 'month') {
    const items = monthlyData(year);
    inc = sum(items.map(i => i.inc)); exp = sum(items.map(i => i.exp));
    const months = year === now.slice(0, 4) ? +now.slice(5, 7) : 12;
    avg = ['Average spent per month', Math.round(exp / months)];
    nav = switcher(year, 'y', 'Previous year', 'Next year');
    chart = barChart(items);
  } else {
    const items = yearlyData();
    inc = sum(items.map(i => i.inc)); exp = sum(items.map(i => i.exp));
    chart = barChart(items);
  }

  const net = inc - exp;
  return `
    <div class="seg">${[['day', 'Day'], ['month', 'Month'], ['year', 'Year']].map(([k, label]) =>
      `<button class="${span === k ? 'on' : ''}" data-span="${k}">${label}</button>`).join('')}</div>
    ${nav}
    <div class="legend"><span><i class="in"></i>Income</span><span><i class="out"></i>Spent</span></div>
    <section class="trend-box">${chart || '<div class="empty">Nothing logged for this period.</div>'}</section>
    <section class="list">
      ${sumRow('Income', peso(inc), inc ? 'pos' : '')}
      ${sumRow('Spent', peso(exp))}
      ${sumRow('Net', peso(net, true), net < 0 ? 'neg' : net > 0 ? 'pos' : '')}
      ${avg ? sumRow(avg[0], peso(avg[1])) : ''}
    </section>`;
}

export function stats(el) {
  el.innerHTML = `
    <header class="top"><h1>Stats</h1></header>
    <div class="seg">
      <button class="${kind === 'expense' ? 'on' : ''}" data-kind="expense">Expenses</button>
      <button class="${kind === 'income' ? 'on' : ''}" data-kind="income">Income</button>
      <button class="${kind === 'trends' ? 'on' : ''}" data-kind="trends">Trends</button>
    </div>
    ${kind === 'trends' ? trendsHtml() : breakdownHtml()}`;

  el.onclick = e => {
    const m = e.target.closest('[data-m]'), y = e.target.closest('[data-y]');
    const k = e.target.closest('[data-kind]'), s = e.target.closest('[data-span]');
    if (m) month = shiftMonth(month, +m.dataset.m);
    if (y) year = String(+year + +y.dataset.y);
    if (k) kind = k.dataset.kind;
    if (s) span = s.dataset.span;
    if (m || y || k || s) stats(el);
  };
}
