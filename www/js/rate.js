import { state, saveSettings } from './store.js';
import { today, esc } from './util.js';

// inbound only: nothing about your money is sent
export async function refreshRate() {
  const s = state.settings;
  if (!s.rateOn || s.rate?.fetched === today()) return false;
  try {
    const res = await fetch('https://api.frankfurter.dev/v2/rate/usd/php', { signal: AbortSignal.timeout(8000) });
    const data = await res.json();
    if (!(data.rate > 0)) return false;
    s.rate = { value: data.rate, date: data.date, fetched: today() };
    await saveSettings();
    return true;
  } catch { return false; } // offline: keep the cached rate
}

let flipped = false;

export function rateCard() {
  const s = state.settings;
  if (!s.rateOn) return '';
  const r = s.rate;
  const text = !r ? 'No rate yet. Connect once to load it.'
    : flipped ? `₱1 = $${(1 / r.value).toFixed(4)}` : `$1 = ₱${r.value.toFixed(2)}`;
  return `<section class="list"><div class="row-item" data-flip><div class="grow"><div class="label">Reference rate · tap to flip</div>
    <div class="mid">${text}</div>${r ? `<div class="r-sub">Last updated ${esc(r.date)}</div>` : ''}</div></div></section>`;
}

export function rateClick(e, redraw) {
  if (!e.target.closest('[data-flip]')) return false;
  flipped = !flipped;
  redraw();
  return true;
}
