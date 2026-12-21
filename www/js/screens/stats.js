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
const EARN = ['#22b57a', '#7cc7a0', '#2f7d63', '#a8d8bd'];

const css = `
.st-duo{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:8px 0 10px;text-align:center}
.st-duo svg{width:100%;max-width:170px}
.st-duo text{text-anchor:middle;fill:var(--text)}
.st-duo .s{font-size:8px;fill:var(--muted)}
.st-duo .v{font-size:11px;font-weight:600}
.st-net{text-align:center;color:var(--muted);margin-bottom:8px}
.st-h{font-size:15px;font-weight:600;margin:30px 0 10px}
.st-sw{width:10px;height:10px;border-radius:3px;flex:none}
.st-chips{display:flex;gap:6px;margin-bottom:10px}
.st-chips button{flex:1;padding:7px 0;border-radius:8px;color:var(--muted);font-size:13px}
.st-chips button.on{background:var(--surface);color:var(--text);font-weight:600}
.st-off{opacity:.4}`;

const sum = a => a.reduce((s, v) => s + v, 0);
const whole = v => peso(v).replace('.00', '');
const nameOf = id => esc((category(id) || { name: 'Uncategorized' }).name);
const catOf = t => String(t.categoryId ?? t.category);
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// same category keeps the same color in the donut, list and graph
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

function ring(rows, label) {
  const C = 2 * Math.PI * 42, total = sum(rows.map(r => r.v));
  let off = 0;
  const arcs = rows.map(r => {
    const len = (r.v / total) * C;
    const arc = `<circle cx="50" cy="50" r="42" fill="none" stroke="${r.color}" stroke-width="5"
      stroke-dasharray="${Math.max(0, len - (rows.length > 1 ? 1.5 : 0))} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 50 50)"/>`;
    off += len;
    return arc;
  }).join('');
  return `<svg viewBox="0 0 100 100" role="img" aria-label="${label} ${whole(total)}">
    <circle cx="50" cy="50" r="42" fill="none" stroke="var(--line)" stroke-width="5"/>${arcs}
    <text x="50" y="45" class="s">${label}</text><text x="50" y="60" class="v">${whole(total)}</text></svg>`;
}

function list(title, rows, kind) {
  const total = sum(rows.map(r => r.v));
  const body = rows.map(r => {
    const limit = kind === 'expense' && category(r.id)?.limit;
    const used = limit ? Math.round((r.v / limit) * 100) : null;
    return `<div class="row-item static"><i class="st-sw" style="background:${r.color}"></i>
      <div class="grow"><div class="r-title">${nameOf(r.id)}</div>
      <div class="r-sub">${Math.round((r.v / total) * 100)}% of total${used !== null ? `, ${used}% of ${whole(limit)} limit` : ''}</div>
      ${used !== null ? `<div class="bar thin ${used >= 100 ? 'bad' : used >= 80 ? 'warn' : ''}"><i style="width:${Math.min(used, 100)}%"></i></div>` : ''}</div>
      <div class="amt">${peso(r.v)}</div></div>`;
  }).join('');
  return `<h2 class="st-h">${title}</h2><section class="list">${body || '<div class="empty">Nothing logged this month.</div>'}</section>`;
}

// running total per category over the chosen range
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
    <line class="t-grid" x1="6" x2="314" y1="18" y2="18"/><line class="t-grid" x1="6" x2="314" y1="79" y2="79"/>
    <line class="t-axis" x1="6" x2="314" y1="140" y2="140"/>
    <text class="t-lab" x="6" y="12">${whole(max)}</text>
    ${shown.map(s => `<polyline fill="none" stroke="${colors[s.id]}" stroke-width="2" stroke-linejoin="round" points="${s.points.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}"/>`).join('')}
    <text class="t-lab" x="6" y="154">${label(keys[0])}</text>
    <text class="t-lab" x="314" y="154" text-anchor="end">${label(keys[n - 1])}</text></svg>` : '';

  return `<h2 class="st-h">Spending by category</h2>
    <div class="st-chips">${['7d', '30d', '6m', '1y'].map(k => `<button class="${range === k ? 'on' : ''}" data-range="${k}">${k.toUpperCase()}</button>`).join('')}</div>
    ${chart || '<div class="empty">No lines to show for this range.</div>'}
    <section class="list">${series.map(s => `<div class="row-item ${hidden.has(s.id) ? 'st-off' : ''}" data-line="${esc(s.id)}">
      <i class="st-sw" style="background:${colors[s.id]}"></i><div class="grow r-title">${nameOf(s.id)}</div>
      <div class="amt">${peso(s.total)}</div></div>`).join('')}</section>`;
}

const switcher = (label, attr) => `
  <div class="month-switch">
    <button class="icon-btn" data-${attr}="-1" aria-label="Previous">${svg('left')}</button>
    <b>${label}</b>
    <button class="icon-btn" data-${attr}="1" aria-label="Next">${svg('right')}</button>
  </div>`;

// income vs spent; the Day view follows the month picked at the top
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
    <div class="st-chips">${['day', 'month', 'year'].map(k => `<button class="${span === k ? 'on' : ''}" data-span="${k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div>
    ${extra}
    <div class="legend"><span><i class="in"></i>Income</span><span><i class="out"></i>Spent</span></div>
    <section class="trend-box">${chart || '<div class="empty">Nothing logged for this period.</div>'}</section>`;
}

export function stats(el) {
  const colors = colorMap();
  const out = monthRows('expense', colors), inn = monthRows('income', colors);
  const net = sum(inn.map(r => r.v)) - sum(out.map(r => r.v));

  el.innerHTML = `<style>${css}</style>
    <header class="top"><h1>Stats</h1></header>
    ${switcher(monthLabel(month), 'm')}
    <section class="st-duo">${ring(out, 'Spent')}${ring(inn, 'Earned')}</section>
    <div class="st-net">Net <b class="${net < 0 ? 'neg' : net > 0 ? 'pos' : ''}">${peso(net, true)}</b></div>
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
