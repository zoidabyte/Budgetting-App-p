const TAU = Math.PI * 2;

// items: [{ value, color }]
export function donut(items, centerTop, centerBottom) {
  const r = 38, C = TAU * r;
  const total = items.reduce((s, i) => s + i.value, 0);
  let offset = 0;
  const arcs = total ? items.map(i => {
    const len = (i.value / total) * C;
    const seg = `<circle r="${r}" cx="50" cy="50" fill="none" stroke="${i.color}" stroke-width="13"
      stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 50 50)"/>`;
    offset += len;
    return seg;
  }).join('') : `<circle r="${r}" cx="50" cy="50" fill="none" stroke="var(--line)" stroke-width="13"/>`;
  return `<svg viewBox="0 0 100 100" class="donut">${arcs}
    <text x="50" y="47" text-anchor="middle" class="d-sub">${centerTop}</text>
    <text x="50" y="59" text-anchor="middle" class="d-total">${centerBottom}</text></svg>`;
}

// half-circle gauge, pct can go past 100 (the arc just caps out)
export function gauge(pct, label, sub, warn = false) {
  const shown = Math.min(pct, 100);
  const color = warn ? (pct >= 100 ? 'var(--bad)' : pct >= 80 ? 'var(--warn)' : 'var(--accent)') : 'var(--accent)';
  return `<div class="gauge">
    <svg viewBox="0 0 100 58">
      <path d="M 10 50 A 40 40 0 0 1 90 50" pathLength="100" fill="none" stroke="var(--line)" stroke-width="9" stroke-linecap="round"/>
      <path d="M 10 50 A 40 40 0 0 1 90 50" pathLength="100" fill="none" stroke="${color}" stroke-width="9" stroke-linecap="round"
        stroke-dasharray="${shown} 100"/>
      <text x="50" y="46" text-anchor="middle" class="g-num">${pct}%</text>
    </svg>
    <div class="g-label">${label}</div><div class="g-sub">${sub}</div></div>`;
}
