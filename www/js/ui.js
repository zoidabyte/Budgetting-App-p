import { esc, peso, relDate } from './util.js';
import { category, wallet, state } from './store.js';
import { glyph, pickable } from './icons.js';
import { go, back } from './nav.js';

export { glyph, glyph as svg };

export const iconBubble = icon => `<span class="ico">${glyph(icon, 20)}</span>`;

export function txRow(t) {
  const c = category(t.categoryId);
  const w = wallet(t.walletId);
  let icon, title, sub, amt, cls = '';
  if (t.type === 'transfer') {
    icon = 'repeat';
    title = t.note || 'Transfer';
    sub = `${w?.name || '?'} → ${wallet(t.toWalletId)?.name || '?'}`;
    amt = peso(t.amount);
  } else {
    icon = c?.icon || 'tag';
    title = t.note || c?.name || 'Uncategorized';
    sub = `${c?.name || 'Uncategorized'} · ${w?.name || '?'}`;
    amt = peso(t.type === 'expense' ? -t.amount : t.amount, true);
    if (t.type === 'income') cls = 'pos';
  }
  return `<div class="row-item" data-go="#/edit/${t.id}">
    ${iconBubble(icon)}
    <div class="grow"><div class="r-title">${esc(title)}</div><div class="r-sub">${esc(sub)} · ${relDate(t.date)}</div></div>
    <div class="amt ${cls}">${amt}</div></div>`;
}

// shared click handler: data-go opens a screen, data-back goes up one level (same as the system Back)
export function goClick(e) {
  if (e.target.closest('[data-back]')) { back(); return true; }
  const g = e.target.closest('[data-go]');
  if (g) { go(g.dataset.go); return true; }
  return false;
}

export function applyTheme() {
  const t = state.settings.theme;
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  // the inline script in index.html reads this so the first paint already has the right colors
  try { localStorage.setItem('pb-theme', t); } catch { /* private mode etc, not a big deal */ }
}

// icon picker inside a sheet; `sel.icon` is updated in place
export function bindPickers(root, sel) {
  root.addEventListener('click', e => {
    const i = e.target.closest('[data-icon]');
    if (!i) return;
    sel.icon = i.dataset.icon;
    root.querySelectorAll('[data-icon]').forEach(b => b.classList.toggle('sel', b === i));
  });
}

export const pickerHtml = sel => `<div class="icon-grid">${pickable.map(i =>
  `<button type="button" class="${i === sel.icon ? 'sel' : ''}" data-icon="${i}" aria-label="${i}">${glyph(i, 22)}</button>`).join('')}</div>`;
