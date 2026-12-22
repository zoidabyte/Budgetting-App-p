import { state, save, remove, nextDue } from '../store.js';
import { peso, toCents, pesoInput, today, parseDate, toast, confirmSheet, esc } from '../util.js';
import { svg, iconBubble } from '../ui.js';
import { back } from '../nav.js';

let lastWallet = '';

const goBack = () => back();

export function edit(el, id) {
  const existing = id ? state.transactions.find(t => t.id === id) : null;
  const activeWallets = state.wallets.filter(w => !w.archived);
  const draft = existing
    ? { ...existing, amountStr: pesoInput(existing.amount), note: existing.note || '', repeat: '' }
    : {
        type: 'expense', amountStr: '', date: today(), note: '', repeat: '', categoryId: '', toWalletId: '',
        walletId: activeWallets.some(w => w.id === lastWallet) ? lastWallet : activeWallets[0]?.id || '',
      };

  const walletOpts = sel => state.wallets
    .filter(w => !w.archived || w.id === sel)
    .map(w => `<option value="${w.id}" ${w.id === sel ? 'selected' : ''}>${esc(w.name)}</option>`).join('');

  function draw() {
    const cats = state.categories.filter(c => c.kind === draft.type && (!c.archived || c.id === draft.categoryId));
    const isTransfer = draft.type === 'transfer';
    el.innerHTML = `
      <header class="top"><button class="icon-btn" data-back aria-label="Back">${svg('back')}</button>
        <h1>${existing ? 'Edit' : 'Add'} transaction</h1><span class="icon-btn"></span></header>
      <div class="seg">${['expense', 'income', 'transfer'].map(t =>
        `<button class="${draft.type === t ? 'on' : ''}" data-type="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>
      <div class="amount-box"><span>₱</span><input id="amount" inputmode="decimal" placeholder="0.00" value="${esc(draft.amountStr)}"></div>
      ${isTransfer ? '' : `<div class="label">Category</div>
        <div class="cat-grid">${cats.map(c => `<button class="cat ${c.id === draft.categoryId ? 'sel' : ''}" data-cat="${c.id}">
          ${iconBubble(c.icon)}<span>${esc(c.name)}</span></button>`).join('')}</div>`}
      <div class="label">${isTransfer ? 'From wallet' : 'Wallet'}</div>
      <select id="wallet" class="field">${walletOpts(draft.walletId)}</select>
      ${isTransfer ? `<div class="label">To wallet</div>
        <select id="to" class="field"><option value="">Choose…</option>${walletOpts(draft.toWalletId)}</select>` : ''}
      <div class="label">Date</div>
      <input id="date" class="field" type="date" value="${draft.date}">
      <div class="label">Note</div>
      <input id="note" class="field" placeholder="Optional" value="${esc(draft.note)}">
      ${!existing && !isTransfer ? `<div class="label">Repeat</div>
        <select id="repeat" class="field">
          <option value="" ${!draft.repeat ? 'selected' : ''}>Doesn't repeat</option>
          <option value="weekly" ${draft.repeat === 'weekly' ? 'selected' : ''}>Every week</option>
          <option value="monthly" ${draft.repeat === 'monthly' ? 'selected' : ''}>Every month</option></select>` : ''}
      <div class="row spaced">
        ${existing ? '<button class="btn danger" data-del>Delete</button>' : ''}
        <button class="btn primary grow" data-save>Save</button>
      </div>`;
  }

  async function submit() {
    const amount = toCents(draft.amountStr);
    if (amount <= 0) return toast('Enter an amount');
    const transfer = draft.type === 'transfer';
    if (transfer && (!draft.toWalletId || draft.toWalletId === draft.walletId)) return toast('Pick two different wallets');
    if (!transfer && !draft.categoryId) return toast('Pick a category');

    const tx = {
      ...existing,
      type: draft.type, amount, date: draft.date || today(), walletId: draft.walletId,
      toWalletId: transfer ? draft.toWalletId : undefined,
      categoryId: transfer ? undefined : draft.categoryId,
      note: draft.note.trim(),
      created: existing?.created || new Date().toISOString(),
    };
    if (draft.repeat && !transfer) {
      const day = parseDate(tx.date).getDate();
      const rule = await save('recurring', {
        type: tx.type, amount, walletId: tx.walletId, categoryId: tx.categoryId, note: tx.note,
        freq: draft.repeat, day, next: nextDue(tx.date, draft.repeat, day),
      });
      tx.recurringId = rule.id;
    }
    await save('transactions', tx);
    lastWallet = tx.walletId;
    toast(existing ? 'Updated' : `Saved ${peso(amount)}`);
    goBack();
  }

  draw();

  el.oninput = e => {
    const map = { amount: 'amountStr', wallet: 'walletId', to: 'toWalletId', date: 'date', note: 'note', repeat: 'repeat' };
    if (map[e.target.id]) draft[map[e.target.id]] = e.target.value;
  };

  el.onclick = async e => {
    const t = e.target.closest('[data-type]'), c = e.target.closest('[data-cat]');
    if (t) { draft.type = t.dataset.type; draft.categoryId = ''; if (draft.type === 'transfer') draft.repeat = ''; draw(); }
    else if (c) { draft.categoryId = c.dataset.cat; draw(); }
    else if (e.target.closest('[data-back]')) goBack();
    else if (e.target.closest('[data-save]')) submit();
    else if (e.target.closest('[data-del]')) {
      if (await confirmSheet('Delete this transaction?')) {
        await remove('transactions', existing.id);
        toast('Deleted');
        goBack();
      }
    }
  };
}
