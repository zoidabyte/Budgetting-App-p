import { overlay } from './nav.js';

export const $ = (sel, el = document) => el.querySelector(sel);

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// money is stored as integer centavos so we never deal with float drift
export const toCents = str => Math.round(parseFloat(String(str).replace(/,/g, '')) * 100) || 0;

export function peso(cents, withSign = false) {
  const abs = Math.abs(cents) / 100;
  const txt = '₱' + abs.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (!withSign || cents === 0) return cents < 0 ? '-' + txt : txt;
  return (cents < 0 ? '-' : '+') + txt;
}

export const pesoInput = cents => (cents / 100).toFixed(2);

export function ymd(d) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export const today = () => ymd(new Date());
export const monthOf = date => date.slice(0, 7);

export function parseDate(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleString('en-PH', { month: 'long', year: 'numeric' });
}

export function shiftMonth(key, n) {
  const [y, m] = key.split('-').map(Number);
  return monthOf(ymd(new Date(y, m - 1 + n, 1)));
}

export function relDate(str) {
  const diff = Math.round((parseDate(today()) - parseDate(str)) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff > 1 && diff < 7) return diff + 'd ago';
  if (diff < 0 && diff > -7) return 'In ' + (-diff) + 'd';
  return parseDate(str).toLocaleString('en-PH', { month: 'short', day: 'numeric' });
}

// "Next in 6d", "Next today", "Next Jun 15"
export function nextLabel(str) {
  const r = relDate(str);
  return /^(In |Today|Yesterday)/.test(r) ? r[0].toLowerCase() + r.slice(1) : r;
}

export function daysSince(iso) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
}

let toastTimer;
export function toast(msg) {
  let el = $('#toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

// bottom sheet used for small forms and confirms. registers with the back stack so Back closes it first
export function sheet(html, onClose) {
  const bg = document.createElement('div');
  bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet">${html}</div>`;
  document.body.appendChild(bg);
  let open = true;
  let release = () => {};
  const close = () => {
    if (!open) return;
    open = false;
    bg.remove();
    release();
    if (onClose) onClose();
  };
  release = overlay(close);
  bg.addEventListener('click', e => { if (e.target === bg) close(); });
  return { el: bg.firstChild, close };
}

export function confirmSheet(text, okLabel = 'Delete') {
  return new Promise(resolve => {
    // dismissing any other way (backdrop, Back) counts as "no"
    const s = sheet(`<p class="sheet-text">${esc(text)}</p>
      <div class="row"><button class="btn" data-no>Cancel</button><button class="btn danger" data-yes>${esc(okLabel)}</button></div>`, () => resolve(false));
    s.el.onclick = e => {
      if (e.target.closest('[data-yes]')) { resolve(true); s.close(); }
      if (e.target.closest('[data-no]')) s.close();
    };
  });
}
