const W = 320, H = 170, L = 6, R = 6, T = 16, B = 22;
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function short(cents) {
  const p = cents / 100;
  const trim = n => n.toFixed(1).replace(/\.0$/, '');
  if (p >= 1e6) return `₱${trim(p / 1e6)}M`;
  if (p >= 1e3) return `₱${trim(p / 1e3)}k`;
  return `₱${Math.round(p)}`;
}

function frame(max, inner, label, defs = '') {
  return `<svg class="trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">
    <defs>${defs}</defs>
    <line class="t-grid" x1="${L}" x2="${W - R}" y1="${T + (H - B - T) * 0.5}" y2="${T + (H - B - T) * 0.5}"/>
    <line class="t-grid" x1="${L}" x2="${W - R}" y1="${T}" y2="${T}"/>
    <line class="t-axis" x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}"/>
    <text class="t-lab" x="${L}" y="${T - 5}">${short(max)}</text>
    ${inner}
  </svg>`;
}

export function lineChart(inc, exp) {
  const n = inc.length;
  const max = Math.max(...inc, ...exp);
  if (!max) return '';
  const x = i => L + (i * (W - L - R)) / (n - 1);
  const y = v => H - B - (v / max) * (H - B - T);
  const pts = a => a.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const area = a => `${pts(a)} ${x(n - 1).toFixed(1)},${H - B} ${L},${H - B}`;
  const days = [1, 8, 15, 22, n];
  const ticks = days.map((d, k) =>
    `<text class="t-lab" x="${x(d - 1).toFixed(1)}" y="${H - 6}" text-anchor="${k === 0 ? 'start' : k === days.length - 1 ? 'end' : 'middle'}">${d}</text>`).join('');
  const defs = `
    <linearGradient id="pbLineIn" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="var(--accent)" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="pbLineOut" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--text)" stop-opacity="0.10"/>
      <stop offset="100%" stop-color="var(--text)" stop-opacity="0"/>
    </linearGradient>`;
  return frame(max, `
    <polygon fill="url(#pbLineOut)" points="${area(exp)}"/>
    <polygon fill="url(#pbLineIn)" points="${area(inc)}"/>
    <polyline class="t-exp" points="${pts(exp)}"/>
    <polyline class="t-inc" points="${pts(inc)}"/>
    ${ticks}`, 'Income and spending by day', defs);
}

export function barChart(items) {
  const n = items.length;
  const max = Math.max(...items.flatMap(i => [i.inc, i.exp]));
  if (!max) return '';
  const slot = (W - L - R) / n;
  const bw = Math.min(16, slot * 0.34);
  const plot = H - B - T;
  const bar = (cx, v, cls) => {
    if (!v) return '';
    const h = Math.max(2, (v / max) * plot);
    return `<rect class="${cls}" x="${cx.toFixed(1)}" y="${(H - B - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="2.5"/>`;
  };
  const defs = `
    <linearGradient id="pbBarIn" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.5"/>
    </linearGradient>`;
  const inner = items.map((it, i) => {
    const mid = L + slot * i + slot / 2;
    return bar(mid - bw - 1.5, it.inc, 't-bar-inc') + bar(mid + 1.5, it.exp, 't-bar-exp') +
      `<text class="t-lab" x="${mid.toFixed(1)}" y="${H - 6}" text-anchor="middle">${it.label}</text>`;
  }).join('');
  return frame(max, inner, 'Income and spending', defs);
}
