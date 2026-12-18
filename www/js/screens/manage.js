import { state, save, remove, balanceOf, category } from '../store.js';
import { peso, toCents, pesoInput, sheet, toast, confirmSheet, esc, relDate } from '../util.js';
import { svg, iconBubble, bindPickers, pickerHtml, goClick } from '../ui.js';

const header = title => `<header class="top"><button class="icon-btn" data-go="#/settings" aria-label="Back">${svg('back')}</button>
  <h1>${title}</h1><span></span></header>`;

export function wallets(el) {
  el.innerHTML = `${header('Wallets')}
    <section class="card list">${state.wallets.map(w => `
      <div class="row-item ${w.archived ? 'dim' : ''}" data-id="${w.id}">${iconBubble(w.icon, w.color)}
        <div class="grow"><div class="r-title">${esc(w.name)}${w.archived ? ' (archived)' : ''}</div></div>
        <div class="amt">${peso(balanceOf(w.id))}</div></div>`).join('')}
    </section>
    <button class="btn primary block" data-id="">+ Add wallet</button>`;

  function form(id) {
    const w = id ? state.wallets.find(x => x.id === id) : null;
    const sel = { icon: w?.icon || '💵', color: w?.color || '#34d399' };
    const s = sheet(`<h3>${w ? 'Edit wallet' : 'New wallet'}</h3>
      <div class="label">Name</div><input id="n" class="field" value="${esc(w?.name || '')}">
      <div class="label">Starting balance</div><div class="amount-box"><span>₱</span><input id="b" inputmode="decimal" value="${w ? pesoInput(w.start) : ''}" placeholder="0.00"></div>
      ${pickerHtml(sel)}
      <div class="row spaced">${w ? `<button class="btn" data-arch>${w.archived ? 'Restore' : 'Archive'}</button>` : ''}<button class="btn primary grow" data-ok>Save</button></div>`);
    bindPickers(s.el, sel);
    s.el.addEventListener('click', async e => {
      if (e.target.closest('[data-arch]')) {
        w.archived = !w.archived;
        await save('wallets', w); s.close(); wallets(el);
      } else if (e.target.closest('[data-ok]')) {
        const name = s.el.querySelector('#n').value.trim();
        if (!name) return toast('Give it a name');
        await save('wallets', { ...w, name, icon: sel.icon, color: sel.color, start: toCents(s.el.querySelector('#b').value) });
        s.close(); wallets(el);
      }
    });
  }

  el.onclick = e => {
    if (goClick(e)) return;
    const r = e.target.closest('[data-id]');
    if (r) form(r.dataset.id);
  };
}

export function categories(el) {
  el.innerHTML = `${header('Categories')}
    ${['expense', 'income'].map(kind => `
      <div class="sec-head"><h2>${kind === 'expense' ? 'Expenses' : 'Income'}</h2></div>
      <section class="card list">${state.categories.filter(c => c.kind === kind).map(c => `
        <div class="row-item ${c.archived ? 'dim' : ''}" data-id="${c.id}">${iconBubble(c.icon, c.color)}
          <div class="grow"><div class="r-title">${esc(c.name)}${c.archived ? ' (archived)' : ''}</div></div></div>`).join('')}
      </section>`).join('')}
    <button class="btn primary block" data-id="">+ Add category</button>`;

  function form(id) {
    const c = id ? state.categories.find(x => x.id === id) : null;
    const sel = { icon: c?.icon || '📦', color: c?.color || '#94a3b8' };
    const s = sheet(`<h3>${c ? 'Edit category' : 'New category'}</h3>
      <div class="label">Name</div><input id="n" class="field" value="${esc(c?.name || '')}">
      ${c ? '' : `<div class="label">Type</div><select id="k" class="field"><option value="expense">Expense</option><option value="income">Income</option></select>`}
      ${pickerHtml(sel)}
      <div class="row spaced">${c ? `<button class="btn" data-arch>${c.archived ? 'Restore' : 'Archive'}</button>` : ''}<button class="btn primary grow" data-ok>Save</button></div>`);
    bindPickers(s.el, sel);
    s.el.addEventListener('click', async e => {
      if (e.target.closest('[data-arch]')) {
        c.archived = !c.archived;
        await save('categories', c); s.close(); categories(el);
      } else if (e.target.closest('[data-ok]')) {
        const name = s.el.querySelector('#n').value.trim();
        if (!name) return toast('Give it a name');
        await save('categories', {
          limit: 0, ...c, name, icon: sel.icon, color: sel.color,
          kind: c ? c.kind : s.el.querySelector('#k').value,
        });
        s.close(); categories(el);
      }
    });
  }

  el.onclick = e => {
    if (goClick(e)) return;
    const r = e.target.closest('[data-id]');
    if (r) form(r.dataset.id);
  };
}

export function recurring(el) {
  const rules = [...state.recurring].sort((a, b) => a.next.localeCompare(b.next));
  el.innerHTML = `${header('Recurring')}
    <section class="card list">${rules.length ? rules.map(r => {
      const c = category(r.categoryId);
      return `<div class="row-item ${r.paused ? 'dim' : ''}" data-id="${r.id}">${iconBubble(c?.icon || '🔁', c?.color || '#94a3b8')}
        <div class="grow"><div class="r-title">${esc(r.note || c?.name || 'Recurring')}</div>
        <div class="r-sub">${r.freq === 'weekly' ? 'Weekly' : 'Monthly'} · ${r.paused ? 'Paused' : 'Next ' + relDate(r.next)}</div></div>
        <div class="amt ${r.type === 'income' ? 'pos' : ''}">${peso(r.amount)}</div></div>`;
    }).join('') : '<div class="empty">Nothing recurring yet.</div>'}</section>
    <button class="btn primary block" data-go="#/edit">+ New (choose Repeat when saving)</button>`;

  function form(id) {
    const r = state.recurring.find(x => x.id === id);
    const s = sheet(`<h3>Edit recurring</h3>
      <div class="label">Amount</div><div class="amount-box"><span>₱</span><input id="a" inputmode="decimal" value="${pesoInput(r.amount)}"></div>
      <div class="label">Note</div><input id="n" class="field" value="${esc(r.note || '')}">
      <div class="label">Next date</div><input id="d" class="field" type="date" value="${r.next}">
      <div class="label">Repeats</div><select id="f" class="field">
        <option value="weekly" ${r.freq === 'weekly' ? 'selected' : ''}>Every week</option>
        <option value="monthly" ${r.freq === 'monthly' ? 'selected' : ''}>Every month</option></select>
      <label class="check"><input id="p" type="checkbox" ${r.paused ? 'checked' : ''}> Paused</label>
      <div class="row spaced"><button class="btn danger" data-del>Delete</button><button class="btn primary grow" data-ok>Save</button></div>`);
    s.el.addEventListener('click', async e => {
      if (e.target.closest('[data-del]')) {
        if (await confirmSheet('Delete this recurring rule? Past entries stay.')) { await remove('recurring', r.id); s.close(); recurring(el); }
      } else if (e.target.closest('[data-ok]')) {
        const amount = toCents(s.el.querySelector('#a').value);
        const next = s.el.querySelector('#d').value;
        if (amount <= 0 || !next) return toast('Needs an amount and a date');
        const dayChanged = next !== r.next;
        await save('recurring', {
          ...r, amount, note: s.el.querySelector('#n').value.trim(), next,
          freq: s.el.querySelector('#f').value, paused: s.el.querySelector('#p').checked,
          day: dayChanged ? Number(next.slice(8)) : r.day,
        });
        s.close(); recurring(el);
      }
    });
  }

  el.onclick = e => {
    if (goClick(e)) return;
    const row = e.target.closest('[data-id]');
    if (row) form(row.dataset.id);
  };
}
