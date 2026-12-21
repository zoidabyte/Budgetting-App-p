import { byCategory, category, state } from '../store.js';
import { peso, today, monthOf, monthLabel, shiftMonth, esc } from '../util.js';
import { svg } from '../ui.js';
import { lineChart, barChart, MONTHS } from '../trendchart.js';

let month = monthOf(today());
let year = today().slice(0, 4);
let span = 'day';
let range = '30d';
const hidden = new Set();

const SPEND = ['#5b8def', '#e59a4c', '#b07cd8', '#d9678a', '#4bb3c4', '#b5a24a'];
const EARN = ['#3ecf8e', '#7cc7a0', '#2f7d63', '#a8d8bd'];

const sum = a => a.reduce((s, v) => s + v, 0);
const whole = v => peso(v).replace('.00', '');
const nameOf = id => esc((category(id) || { name: 'Uncategorized' }).name);
const catOf = t => String(t.categoryId ?? t.category);
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function colorMap() {
  const totals = {};
  for (const t of state.transactions)
    if (t.type === 'expense') totals[catOf(t)] = (totals[catOf(t)] || 0) + t.amount;
  const ids = Object.keys(totals).sort((a, b) => totals[b] - totals[a]);
  return Object.fromEntries(ids.map((id, i) => [id, SPEND[i % SPEND.length]]));
}

function monthRows(kind, colors) {
  return Object.entries(byCategory(month, kind))
    .sort((a, b) => b[1] - a[1])
    .map(([id, v], i) => ({ id, v, color: kind === 'income' ? EARN[i % EARN.length] : colors[id] || SPEND[i % SPEND.length] }));
}

function list(title, rows, kind) {
  const total = sum(rows.map(r => r.v));
  const body = rows.map(r => {
    const share = total ? Math.round((r.v / total) * 100) : 0;
    const limit = kind === 'expense' && category(r.id)?.limit;
    const used = limit ? Math.round((r.v / limit) * 100) : null;
    return `<div class="row-item static">
      <i class="st-tick" style="background:${r.color}"></i>
      <div class="grow">
        <div class="r-title">${nameOf(r.id)}</div>
        ${used !== null ? `<div class="r-sub">${used}% of ${whole(limit)} limit</div>
        <div class="bar thin ${used >= 100 ? 'bad' : used >= 80 ? 'warn' : ''}"><i style="width:${Math.min(used, 100)}%"></i></div>` : ''}
      </div>
      <span class="st-share">${share}%</span>
      <div class="amt">${peso(r.v)}</div>
    </div>`;
  }).join('');
  return `<h2 class="st-h">${title}<span>${rows.length ? whole(total) : ''}</span></h2>
    <section class="list">${body || '<div class="empty">Nothing logged this month.</div>'}</section>`;
}

function categoryTrend(colors) {
  const now = new Date(), byMonth = range === '6m' || range === '1y';
  const n = { '7d': 7, '30d': 30, '6m': 6, '1y': 12 }[range];
  const keys = Array.from({ length: n }, (_, i) => {
    const back = n - 1 - i;
    return byMonth
      ? iso(new Date(now.getFullYear(), now.getMonth() - back, 1)).slice(0, 7)
      : iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - back));
  });
  const data = {};
  for (const t of state.transactions) {
    const i = keys.indexOf(byMonth ? t.date.slice(0, 7) : t.date.slice(0, 10));
    if (t.type !== 'expense' || i < 0) continue;
    (data[catOf(t)] ||= Array(n).fill(0))[i] += t.amount;
  }
  const series = Object.entries(data).map(([id, a]) => {
    let run = 0;
    const points = a.map(v => (run += v));
    return { id, points, total: run };
  }).sort((a, b) => b.total - a.total).slice(0, 4);

  const shown = series.filter(s => !hidden.has(s.id));
  const max = Math.max(1, ...shown.map(s => s.total));
  const x = i => 6 + (i * 308) / (n - 1), y = v => 140 - (v / max) * 122;
  const label = k => byMonth ? MONTHS[+k.slice(5, 7) - 1] : `${MONTHS[+k.slice(5, 7) - 1]} ${+k.slice(8)}`;
  const chart = shown.length ? `<svg class="trend" viewBox="0 0 320 160" role="img" aria-label="Spending by category">
    <defs>${shown.map((s, idx) => `<linearGradient id="catGrad${idx}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${colors[s.id]}" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="${colors[s.id]}" stop-opacity="0"/>
    </linearGradient>`).join('')}</defs>
    <line class="t-grid" x1="6" x2="314" y1="18" y2="18"/><line class="t-grid" x1="6" x2="314" y1="79" y2="79"/>
    <line class="t-axis" x1="6" x2="314" y1="140" y2="140"/>
    <text class="t-lab" x="6" y="12">${whole(max)}</text>
    ${shown.map((s, idx) => {
      const coords = s.points.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
      const area = `${coords.join(' ')} ${x(n - 1).toFixed(1)},140 6,140`;
      return `<polygon fill="url(#catGrad${idx})" points="${area}"/>
        <polyline fill="none" stroke="${colors[s.id]}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="${coords.join(' ')}"/>`;
    }).join('')}
    <text class="t-lab" x="6" y="154">${label(keys[0])}</text>
    <text class="t-lab" x="314" y="154" text-anchor="end">${label(keys[n - 1])}</text></svg>` : '';

  return `<h2 class="st-h">Spending by category<span>Cumulative</span></h2>
    <div class="st-rail">${['7d', '30d', '6m', '1y'].map(k => `<button class="${range === k ? 'on' : ''}" data-range="${k}">${k.toUpperCase()}</button>`).join('')}</div>
    ${chart || '<div class="empty">No lines to show for this range.</div>'}
    <section class="list">${series.map(s => `<div class="row-item ${hidden.has(s.id) ? 'st-off' : ''}" data-line="${esc(s.id)}">
      <i class="st-tick" style="background:${colors[s.id]}"></i><div class="grow r-title">${nameOf(s.id)}</div>
      <div class="amt">${peso(s.total)}</div></div>`).join('')}</section>`;
}

const switcher = (label, attr) => `
  <div class="month-switch">
    <button class="icon-btn" data-${attr}="-1" aria-label="Previous">${svg('left')}</button>
    <b>${label}</b>
    <button class="icon-btn" data-${attr}="1" aria-label="Next">${svg('right')}</button>
  </div>`;

function cashFlow() {
  let chart, extra = '';
  if (span === 'day') {
    const [y, m] = month.split('-').map(Number);
    const n = new Date(y, m, 0).getDate();
    const inc = Array(n).fill(0), exp = Array(n).fill(0);
    for (const t of state.transactions) {
      if (monthOf(t.date) !== month) continue;
      const i = +t.date.slice(8, 10) - 1;
      if (t.type === 'income') inc[i] += t.amount;
      else if (t.type === 'expense') exp[i] += t.amount;
    }
    chart = lineChart(inc, exp);
  } else {
    const map = {};
    if (span === 'month') MONTHS.forEach((_, i) => (map[i] = { label: MONTHS[i], inc: 0, exp: 0 }));
    for (const t of state.transactions) {
      if (t.type !== 'income' && t.type !== 'expense') continue;
      const y = t.date.slice(0, 4);
      if (span === 'month' && y !== year) continue;
      const k = span === 'month' ? +t.date.slice(5, 7) - 1 : y;
      map[k] ||= { label: y, inc: 0, exp: 0 };
      map[k][t.type === 'income' ? 'inc' : 'exp'] += t.amount;
    }
    chart = barChart(Object.values(map).slice(span === 'year' ? -6 : 0));
    if (span === 'month') extra = switcher(year, 'y');
  }
  return `<h2 class="st-h">Income vs spent</h2>
    <div class="st-rail">${['day', 'month', 'year'].map(k => `<button class="${span === k ? 'on' : ''}" data-span="${k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div>
    ${extra}
    <div class="legend"><span><i class="in"></i>Income</span><span><i class="out"></i>Spent</span></div>
    <section class="trend-box">${chart || '<div class="empty">Nothing logged for this period.</div>'}</section>`;
}

export function stats(el) {
  const colors = colorMap();
  const out = monthRows('expense', colors), inn = monthRows('income', colors);
  const spent = sum(out.map(r => r.v));
  const earned = sum(inn.map(r => r.v));
  const net = earned - spent;
  const totalVol = earned + spent;
  const inPct = totalVol ? Math.round((earned / totalVol) * 100) : 0;
  const outPct = totalVol ? 100 - inPct : 0;

  el.innerHTML = `
    <header class="top"><h1>Stats</h1></header>
    ${switcher(monthLabel(month), 'm')}
    <section class="st-hero">
      <div class="st-hero-label">Monthly net</div>
      <div class="st-hero-num ${net < 0 ? 'neg' : net > 0 ? 'pos' : ''}">${peso(net, true)}</div>
      <div class="st-ratio" aria-label="Earned ${inPct}%, Spent ${outPct}%">
        ${earned ? `<i class="in" style="width:${inPct}%"></i>` : ''}
        ${spent ? `<i class="out" style="width:${outPct}%"></i>` : ''}
      </div>
      <div class="st-kv">
        <div><span class="k"><i class="in"></i>Earned</span><span class="v">${peso(earned)}</span></div>
        <div class="right"><span class="k">Spent<i class="out"></i></span><span class="v">${peso(spent)}</span></div>
      </div>
    </section>
    ${list('Expenses', out, 'expense')}
    ${list('Income', inn, 'income')}
    ${categoryTrend(colors)}
    ${cashFlow()}`;

  el.onclick = e => {
    const hit = e.target.closest('[data-m],[data-y],[data-span],[data-range],[data-line]');
    if (!hit) return;
    const d = hit.dataset;
    if (d.m) month = shiftMonth(month, +d.m);
    if (d.y) year = String(+year + +d.y);
    if (d.span) span = d.span;
    if (d.range) range = d.range;
    if (d.line) hidden.has(d.line) ? hidden.delete(d.line) : hidden.add(d.line);
    stats(el);
  };
}
