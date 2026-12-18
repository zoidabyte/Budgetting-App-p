import { state, totalBalance, balanceOf, monthTotals, budgetUsage, goalProgress, sortedTxns, category, saveSettings, hasData } from '../store.js';
import { peso, today, monthOf, monthLabel, relDate, daysSince, esc } from '../util.js';
import { svg, txRow, iconBubble, goClick } from '../ui.js';
import { gauge } from '../charts.js';

export function home(el) {
  const key = monthOf(today());
  const { income, expense } = monthTotals(key);
  const bu = budgetUsage(key);
  const gp = goalProgress();
  const recent = sortedTxns().slice(0, 5);
  const rules = state.recurring.filter(r => !r.paused).sort((a, b) => a.next.localeCompare(b.next)).slice(0, 3);

  const lastBackup = state.settings.lastBackup || state.settings.created;
  const showNudge = hasData() && daysSince(lastBackup) >= 7 && state.settings.nudgeHiddenOn !== today();
  const spentPct = income ? Math.min(100, Math.round((expense / income) * 100)) : (expense ? 100 : 0);

  el.innerHTML = `
    <header class="top">
      <div><div class="muted small">${monthLabel(key)}</div><h1>Home</h1></div>
      <button class="icon-btn" data-go="#/settings" aria-label="Settings">${svg('gear')}</button>
    </header>

    ${showNudge ? `<div class="nudge"><span>It's been a while since your last backup.</span>
      <button class="link" data-go="#/settings">Back up</button><button class="link muted" data-hide>✕</button></div>` : ''}

    <section class="card summary">
      <div class="cols">
        <div><div class="muted small">Balance</div><div class="big">${peso(totalBalance())}</div></div>
        <div><div class="muted small">Income</div><div class="mid pos">${peso(income)}</div></div>
        <div><div class="muted small">Expenses</div><div class="mid neg">${peso(expense)}</div></div>
      </div>
      <div class="bar"><i style="width:${spentPct}%"></i></div>
      <div class="muted small">${income ? `${spentPct}% of this month's income spent` : 'No income logged this month'}</div>
    </section>

    <section class="gauges">
      ${gauge(bu.pct, 'Budget used', bu.limit ? `${peso(bu.used)} of ${peso(bu.limit)}` : 'Set limits in Budgets', true)}
      ${gauge(gp.pct, 'Savings goals', gp.target ? `${peso(gp.saved)} of ${peso(gp.target)}` : 'No goals yet')}
    </section>

    <div class="chips">
      ${state.wallets.filter(w => !w.archived).map(w =>
        `<div class="chip">${esc(w.icon)} <span>${esc(w.name)}</span> <b>${peso(balanceOf(w.id))}</b></div>`).join('')}
    </div>

    <div class="sec-head"><h2>Recent Transactions</h2><button class="link" data-go="#/activity">See All</button></div>
    <section class="card list">
      ${recent.length ? recent.map(txRow).join('') : '<div class="empty">Nothing yet. Tap + to log your first one.</div>'}
    </section>

    <div class="sec-head"><h2>Recurring Payments</h2><button class="link" data-go="#/recurring">See All</button></div>
    <section class="card list">
      ${rules.length ? rules.map(r => {
        const c = category(r.categoryId);
        return `<div class="row-item" data-go="#/recurring">${iconBubble(c?.icon || '🔁', c?.color || '#94a3b8')}
          <div class="grow"><div class="r-title">${esc(r.note || c?.name || 'Recurring')}</div>
          <div class="r-sub">${r.freq === 'weekly' ? 'Weekly' : 'Monthly'} · Next ${relDate(r.next)}</div></div>
          <div class="amt ${r.type === 'income' ? 'pos' : ''}">${peso(r.type === 'income' ? r.amount : -r.amount, true)}</div></div>`;
      }).join('') : '<div class="empty">No recurring payments. You can set one up when adding a transaction.</div>'}
    </section>`;

  el.onclick = async e => {
    if (e.target.closest('[data-hide]')) {
      state.settings.nudgeHiddenOn = today();
      await saveSettings();
      return home(el);
    }
    goClick(e);
  };
}
