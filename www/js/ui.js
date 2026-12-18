import { esc, peso, relDate } from './util.js';
import { category, wallet, state } from './store.js';

export const icons = {
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  list: '<path d="M5 7h14M5 12h14M5 17h9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  pie: '<path d="M12 3v9h9A9 9 0 1 1 12 3z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
  bars: '<path d="M6 20V10M12 20V4M18 20v-7"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
};

export const svg = (name, size = 22) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;

export const catIcons = ['🍔', '☕', '🍜', '🛒', '🚌', '⛽', '🚕', '🧾', '📶', '📱', '💡', '🏠', '📚', '🎓', '🛍️', '👕', '💊', '🏥', '🎮', '🎬',
  '🎵', '🏋️', '🐶', '🎁', '✈️', '💰', '💻', '💵', '📈', '🧴', '🔧', '🍺', '🍰', '👶', '💇', '📦'];

export const palette = ['#34d399', '#60a5fa', '#a78bfa', '#f472b6', '#f87171', '#fb923c', '#fbbf24', '#38bdf8', '#94a3b8'];

export const iconBubble = (icon, color) =>
  `<span class="bubble" style="background:${color}26;color:${color}">${esc(icon)}</span>`;

export function txRow(t) {
  const c = category(t.categoryId);
  const w = wallet(t.walletId);
  let icon, color, title, sub, amt, cls;
  if (t.type === 'transfer') {
    icon = '🔁'; color = '#94a3b8';
    title = t.note || 'Transfer';
    sub = `${w?.name || '?'} → ${wallet(t.toWalletId)?.name || '?'}`;
    amt = peso(t.amount); cls = '';
  } else {
    icon = c?.icon || '❔'; color = c?.color || '#94a3b8';
    title = t.note || c?.name || 'Uncategorized';
    sub = `${c?.name || 'Uncategorized'} · ${w?.name || '?'}`;
    amt = peso(t.type === 'expense' ? -t.amount : t.amount, true);
    cls = t.type === 'income' ? 'pos' : '';
  }
  return `<div class="row-item" data-go="#/edit/${t.id}">
    ${iconBubble(icon, color)}
    <div class="grow"><div class="r-title">${esc(title)}</div><div class="r-sub">${esc(sub)} · ${relDate(t.date)}</div></div>
    <div class="amt ${cls}">${amt}</div></div>`;
}

// shared click handler: anything with data-go navigates
export function goClick(e) {
  const g = e.target.closest('[data-go]');
  if (g) { location.hash = g.dataset.go; return true; }
  return false;
}

export function applyTheme() {
  const t = state.settings.theme;
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

// wires up icon/color pickers inside a sheet; `sel` gets updated in place
export function bindPickers(root, sel) {
  root.addEventListener('click', e => {
    const i = e.target.closest('[data-icon]'), c = e.target.closest('[data-color]');
    if (i) { sel.icon = i.dataset.icon; root.querySelectorAll('[data-icon]').forEach(b => b.classList.toggle('sel', b === i)); }
    if (c) { sel.color = c.dataset.color; root.querySelectorAll('[data-color]').forEach(b => b.classList.toggle('sel', b === c)); }
  });
}

export const pickerHtml = sel => `
  <div class="icon-grid">${catIcons.map(i => `<button type="button" class="${i === sel.icon ? 'sel' : ''}" data-icon="${i}">${i}</button>`).join('')}</div>
  <div class="color-row">${palette.map(c => `<button type="button" class="${c === sel.color ? 'sel' : ''}" data-color="${c}" style="background:${c}"></button>`).join('')}</div>`;
