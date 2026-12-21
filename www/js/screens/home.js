import { state, totalBalance, balanceOf, monthTotals, budgetUsage, goalProgress, sortedTxns, category, saveSettings, hasData } from '../store.js';
import { peso, today, monthOf, monthLabel, nextLabel, daysSince, esc } from '../util.js';
import { svg, txRow, iconBubble, goClick } from '../ui.js';
import { gauge } from '../charts.js';
import { rateCard, rateClick } from '../rate.js';
import { incomeCard, incomeClick } from './income.js';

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
  const head = (title, go, link) => `<div class="sec-head"><h2 class="label">${title}</h2><button class="link" data-go="${go}">${link}</button></div>`;

  el.innerHTML = `
    <header class="top"><div><div class="label">${monthLabel(key)}</div><h1>Overview</h1></div>
      <button class="icon-btn" data-go="#/settings" aria-label="Settings">${svg('gear')}</button></header>
    ${showNudge ? `<div class="nudge"><span>It's been a while since your last backup.</span>
      <button class="link" data-go="#/settings">Back up</button><button class="link muted" data-hide>Dismiss</button></div>` : ''}
    <section class="hero">
      <div class="label">Total balance</div><div class="hero-num">${peso(totalBalance())}</div>
      <div class="split">
        <div class="split-card"><div class="label"><i class="split-dot in"></i>Income</div><div class="mid pos">${peso(income)}</div></div>
        <div class="split-card"><div class="label"><i class="split-dot out"></i>Spent</div><div class="mid">${peso(expense)}</div></div>
      </div>
      <div class="bar"><i style="width:${spentPct}%"></i></div>
      <div class="r-sub">${income ? `${spentPct}% of this month's income spent` : 'No income logged this month'}</div>
    </section>
    ${incomeCard()}
    ${rateCard()}
    <section class="list"><div class="row-item" data-go="#/dues"><div class="grow r-title">Due dates</div>
      <div class="r-sub">${state.dues.filter(d => !d.paid).map(d => d.date).sort()[0] || 'None set'}</div></div></section>
    <section class="gauges">
      ${gauge(bu.pct, 'Budget used', bu.limit ? `${peso(bu.used)} of ${peso(bu.limit)}` : 'Set limits in Budgets', true)}
      ${gauge(gp.pct, 'Savings goals', gp.target ? `${peso(gp.saved)} of ${peso(gp.target)}` : 'No goals yet')}
    </section>
    ${head('Wallets', '#/wallets', 'Manage')}
    <section class="wallets">${state.wallets.filter(w => !w.archived).map(w => `
      <div class="wallet-card" data-go="#/wallets"><div class="label">${esc(w.name)}</div><div class="mid">${peso(balanceOf(w.id))}</div></div>`).join('')}
    </section>
    ${head('Recent transactions', '#/activity', 'See all')}
    ${recent.length ? `<section class="list">${recent.map(txRow).join('')}</section>`
      : `<div class="empty-card"><span>No transactions logged yet.</span><button class="btn small primary" data-go="#/edit">Log first transaction</button></div>`}
    ${head('Recurring payments', '#/recurring', 'See all')}
    ${rules.length ? `<section class="list">${rules.map(r => {
        const c = category(r.categoryId);
        return `<div class="row-item" data-go="#/recurring">${iconBubble(c?.icon || 'repeat')}
          <div class="grow"><div class="r-title">${esc(r.note || c?.name || 'Recurring')}</div>
          <div class="r-sub">${r.freq === 'weekly' ? 'Weekly' : 'Monthly'}, next ${nextLabel(r.next)}</div></div>
          <div class="amt ${r.type === 'income' ? 'pos' : ''}">${peso(r.type === 'income' ? r.amount : -r.amount, true)}</div></div>`;
      }).join('')}</section>`
      : `<div class="empty-compact"><span>No recurring payments set up.</span><button class="link" data-go="#/edit">Add</button></div>`}`;

  el.onclick = async e => {
    if (incomeClick(e, () => home(el))) return;
    if (e.target.closest('[data-hide]')) {
      state.settings.nudgeHiddenOn = today();
      await saveSettings();
      return home(el);
    }
    if (rateClick(e, () => home(el))) return;
    goClick(e);
  };
}
