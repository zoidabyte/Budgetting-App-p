import { state, totalBalance, balanceOf, monthTotals, budgetUsage, goalProgress, sortedTxns, category, saveSettings, hasData } from '../store.js';
import { peso, today, monthOf, monthLabel, nextLabel, daysSince, esc } from '../util.js';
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
      <span class="label">${monthLabel(key)}</span>
      <button class="icon-btn" data-go="#/settings" aria-label="Settings">${svg('gear')}</button>
    </header>

    ${showNudge ? `<div class="nudge"><span>It's been a while since your last backup.</span>
      <button class="link" data-go="#/settings">Back up</button><button class="link muted" data-hide>Dismiss</button></div>` : ''}

    <section class="hero">
      <div class="label">Total balance</div>
      <div class="hero-num">${peso(totalBalance())}</div>
      <div class="split">
        <div><div class="label">Income</div><div class="mid pos">${peso(income)}</div></div>
        <div><div class="label">Spent</div><div class="mid">${peso(expense)}</div></div>
      </div>
      <div class="bar"><i style="width:${spentPct}%"></i></div>
      <div class="r-sub">${income ? `${spentPct}% of this month's income spent` : 'No income logged this month'}</div>
    </section>

    <section class="gauges">
      ${gauge(bu.pct, 'Budget used', bu.limit ? `${peso(bu.used)} of ${peso(bu.limit)}` : 'Set limits in Budgets', true)}
      ${gauge(gp.pct, 'Savings goals', gp.target ? `${peso(gp.saved)} of ${peso(gp.target)}` : 'No goals yet')}
    </section>

    <section class="wallets">
      ${state.wallets.filter(w => !w.archived).map(w =>
        `<div><div class="label">${esc(w.name)}</div><div class="mid">${peso(balanceOf(w.id))}</div></div>`).join('')}
    </section>

    <div class="sec-head"><h2 class="label">Recent transactions</h2><button class="link" data-go="#/activity">See all</button></div>
    <section class="list">
      ${recent.length ? recent.map(txRow).join('') : '<div class="empty">Nothing yet. Tap + to log your first one.</div>'}
    </section>

    <div class="sec-head"><h2 class="label">Recurring payments</h2><button class="link" data-go="#/recurring">See all</button></div>
    <section class="list">
      ${rules.length ? rules.map(r => {
        const c = category(r.categoryId);
        return `<div class="row-item" data-go="#/recurring">${iconBubble(c?.icon || 'repeat')}
          <div class="grow"><div class="r-title">${esc(r.note || c?.name || 'Recurring')}</div>
          <div class="r-sub">${r.freq === 'weekly' ? 'Weekly' : 'Monthly'} · Next ${nextLabel(r.next)}</div></div>
          <div class="amt ${r.type === 'income' ? 'pos' : ''}">${peso(r.type === 'income' ? r.amount : -r.amount, true)}</div></div>`;
      }).join('') : '<div class="empty">No recurring payments. Set one up with Repeat when adding a transaction.</div>'}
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
