const TAU = Math.PI * 2;

// one neutral ramp for the donut and its legend: biggest slice is full strength, the rest fade
export const shade = i => Math.max(0.14, 1 - i * 0.15).toFixed(2);

export function donut(values, centerTop, centerBottom) {
  const r = 40, C = TAU * r;
  const total = values.reduce((s, v) => s + v, 0);
  const gap = values.filter(v => v > 0).length > 1 ? 1.2 : 0;
  let offset = 0;
  const arcs = total ? values.map((v, i) => {
    const slice = (v / total) * C;
    const len = Math.max(0, slice - gap);
    const seg = `<circle r="${r}" cx="50" cy="50" fill="none" stroke="var(--text)" stroke-opacity="${shade(i)}" stroke-width="6"
      stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 50 50)"/>`;
    offset += slice;
    return seg;
  }).join('') : `<circle r="${r}" cx="50" cy="50" fill="none" stroke="var(--line)" stroke-width="6"/>`;
  return `<svg viewBox="0 0 100 100" class="donut">${arcs}
    <text x="50" y="46" text-anchor="middle" class="d-sub">${centerTop}</text>
    <text x="50" y="58" text-anchor="middle" class="d-total">${centerBottom}</text></svg>`;
}

// half-circle gauge. warn=true turns amber at 80% and red at 100% (budgets), otherwise green (goals)
export function gauge(pct, label, sub, warn = false) {
  const shown = Math.min(pct, 100);
  const color = warn ? (pct >= 100 ? 'var(--bad)' : pct >= 80 ? 'var(--warn)' : 'var(--text)') : 'var(--accent)';
  return `<div class="gauge">
    <svg viewBox="0 0 100 56">
      <path d="M 10 50 A 40 40 0 0 1 90 50" pathLength="100" fill="none" stroke="var(--line)" stroke-width="4" stroke-linecap="round"/>
      <path d="M 10 50 A 40 40 0 0 1 90 50" pathLength="100" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round"
        stroke-dasharray="${shown} 100"/>
      <text x="50" y="46" text-anchor="middle" class="g-num">${pct}%</text>
    </svg>
    <div class="g-label">${label}</div><div class="g-sub">${sub}</div></div>`;
}
