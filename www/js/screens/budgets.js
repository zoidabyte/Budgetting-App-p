import { state, save, remove, byCategory, budgetUsage, pace } from '../store.js';
import { peso, toCents, pesoInput, today, monthOf, monthLabel, sheet, toast, confirmSheet, esc } from '../util.js';
import { iconBubble } from '../ui.js';
import { gauge } from '../charts.js';

const barClass = pct => (pct >= 100 ? 'bad' : pct >= 80 ? 'warn' : '');

export function budgets(el) {
  const key = monthOf(today());
  const spent = byCategory(key, 'expense');
  const cats = state.categories.filter(c => c.kind === 'expense' && !c.archived);
  const bu = budgetUsage(key);

  el.innerHTML = `
    <header class="top"><div><div class="label">${monthLabel(key)}</div><h1>Budgets</h1></div></header>
    ${bu.limit ? `<section class="gauges one">${gauge(bu.pct, 'Overall budget used', `${peso(bu.used)} of ${peso(bu.limit)}`, true)}</section>` : ''}
    <section class="list">
      ${cats.map(c => {
        const s = spent[c.id] || 0;
        const pct = c.limit ? Math.round((s / c.limit) * 100) : 0;
        const p = c.limit && s < c.limit ? pace(c.id) : 0;
        return `<div class="row-item" data-limit="${c.id}">${iconBubble(c.icon)}
          <div class="grow"><div class="r-title">${esc(c.name)}</div>
          <div class="r-sub">${c.limit ? `${peso(s)} of ${peso(c.limit)}` : `${peso(s)} spent · tap to set a limit`}</div>
          ${p > c.limit ? `<div class="r-sub neg">On pace for ${peso(p)}</div>` : ''}
          ${c.limit ? `<div class="bar thin ${barClass(pct)}"><i style="width:${Math.min(pct, 100)}%"></i></div>` : ''}</div>
          ${c.limit ? `<div class="amt ${pct >= 100 ? 'neg' : ''}">${pct}%</div>` : ''}</div>`;
      }).join('')}
    </section>

    <div class="sec-head"><h2 class="label">Savings goals</h2><button class="link" data-goal="">New goal</button></div>
    <section class="list">
      ${state.goals.length ? state.goals.map(g => {
        const pct = Math.min(100, Math.round((g.saved / g.target) * 100));
        return `<div class="goal"><div class="row-item no-tap"><div class="grow"><div class="r-title">${esc(g.name)}</div>
          <div class="r-sub">${peso(g.saved)} of ${peso(g.target)}</div></div><div class="amt pos">${pct}%</div></div>
          <div class="bar thin good"><i style="width:${pct}%"></i></div>
          <div class="row"><button class="btn small primary" data-add="${g.id}">Add money</button>
          <button class="btn small" data-goal="${g.id}">Edit</button></div></div>`;
      }).join('') : '<div class="empty">No goals yet. Add something you\'re saving for.</div>'}
    </section>`;

  function limitSheet(id) {
    const c = state.categories.find(x => x.id === id);
    const s = sheet(`<h3>${esc(c.name)}</h3><div class="label">Monthly limit</div>
      <div class="amount-box"><span>₱</span><input id="v" inputmode="decimal" placeholder="0.00" value="${c.limit ? pesoInput(c.limit) : ''}"></div>
      <p class="sheet-text small">Leave empty to remove the limit.</p>
      <button class="btn primary block" data-ok>Save</button>`);
    s.el.onclick = async e => {
      if (!e.target.closest('[data-ok]')) return;
      c.limit = toCents(s.el.querySelector('#v').value);
      await save('categories', c);
      s.close();
      budgets(el);
    };
  }

  function goalSheet(id) {
    const g = id ? state.goals.find(x => x.id === id) : null;
    const s = sheet(`<h3>${g ? 'Edit goal' : 'New goal'}</h3>
      <div class="label">Name</div><input id="n" class="field" value="${esc(g?.name || '')}" placeholder="e.g. New laptop">
      <div class="label">Target</div><div class="amount-box"><span>₱</span><input id="t" inputmode="decimal" value="${g ? pesoInput(g.target) : ''}" placeholder="0.00"></div>
      ${g ? `<div class="label">Saved so far</div><div class="amount-box"><span>₱</span><input id="s" inputmode="decimal" value="${pesoInput(g.saved)}"></div>` : ''}
      <div class="row spaced">${g ? '<button class="btn danger" data-del>Delete</button>' : ''}<button class="btn primary grow" data-ok>Save</button></div>`);
    s.el.onclick = async e => {
      if (e.target.closest('[data-del]')) {
        if (await confirmSheet(`Delete "${g.name}"?`)) { await remove('goals', g.id); s.close(); budgets(el); }
        return;
      }
      if (!e.target.closest('[data-ok]')) return;
      const name = s.el.querySelector('#n').value.trim();
      const target = toCents(s.el.querySelector('#t').value);
      if (!name || target <= 0) return toast('Needs a name and a target');
      await save('goals', { ...g, name, target, saved: g ? toCents(s.el.querySelector('#s').value) : 0 });
      s.close();
      budgets(el);
    };
  }

  function addSheet(id) {
    const g = state.goals.find(x => x.id === id);
    const s = sheet(`<h3>Add to ${esc(g.name)}</h3>
      <div class="amount-box"><span>₱</span><input id="v" inputmode="decimal" placeholder="0.00"></div>
      <button class="btn primary block" data-ok>Add</button>`);
    s.el.onclick = async e => {
      if (!e.target.closest('[data-ok]')) return;
      const v = toCents(s.el.querySelector('#v').value);
      if (v <= 0) return toast('Enter an amount');
      g.saved += v;
      await save('goals', g);
      s.close();
      budgets(el);
    };
  }

  el.onclick = e => {
    const l = e.target.closest('[data-limit]'), g = e.target.closest('[data-goal]'), a = e.target.closest('[data-add]');
    if (l) limitSheet(l.dataset.limit);
    else if (g) goalSheet(g.dataset.goal);
    else if (a) addSheet(a.dataset.add);
  };
}
