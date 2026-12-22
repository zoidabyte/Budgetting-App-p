import { state, sortedTxns, category, wallet } from '../store.js';
import { esc } from '../util.js';
import { rateCard, rateClick } from '../rate.js';
import { txRow, goClick } from '../ui.js';
import { calendar } from './calendar.js';

// filters survive tab switches
const f = { q: '', wallet: '', category: '' };

function listHtml() {
  const q = f.q.trim().toLowerCase();
  const rows = sortedTxns().filter(t => {
    if (f.wallet && t.walletId !== f.wallet && t.toWalletId !== f.wallet) return false;
    if (f.category && t.categoryId !== f.category) return false;
    if (!q) return true;
    const hay = [t.note, category(t.categoryId)?.name, wallet(t.walletId)?.name, wallet(t.toWalletId)?.name, t.type].join(' ').toLowerCase();
    return hay.includes(q);
  });
  if (!rows.length) return '<div class="empty">No transactions match.</div>';
  const shown = rows.slice(0, 300);
  return shown.map(txRow).join('') + (rows.length > shown.length ? `<div class="empty">Showing the latest 300 of ${rows.length}. Use search to narrow down.</div>` : '');
}

export function activity(el) {
  el.innerHTML = `
    <header class="top"><h1>Activity</h1></header>
    <div id="calbox"></div>
    ${rateCard()}
    <input id="q" class="field" type="search" placeholder="Search notes, categories, wallets" value="${esc(f.q)}">
    <div class="filters">
      <select id="fw" class="field"><option value="">All wallets</option>
        ${state.wallets.map(w => `<option value="${w.id}" ${f.wallet === w.id ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}</select>
      <select id="fc" class="field"><option value="">All categories</option>
        ${state.categories.map(c => `<option value="${c.id}" ${f.category === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
    </div>
    <section class="list" id="list">${listHtml()}</section>`;

  calendar(el.querySelector('#calbox'), () => activity(el));

  // only the list gets redrawn so the keyboard stays open while typing
  el.oninput = e => {
    if (e.target.id === 'q') f.q = e.target.value;
    if (e.target.id === 'fw') f.wallet = e.target.value;
    if (e.target.id === 'fc') f.category = e.target.value;
    el.querySelector('#list').innerHTML = listHtml();
  };
  el.onclick = e => {
    if (!rateClick(e, () => activity(el))) goClick(e);
  };
}
