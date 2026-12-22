import { state, totalBalance, balanceOf, monthTotals, budgetUsage, goalProgress, sortedTxns, category, saveSettings, hasData } from '../store.js';
import { peso, today, monthOf, monthLabel, daysSince, esc, parseDate, ymd } from '../util.js';
import { svg, txRow, goClick } from '../ui.js';
import { gauge } from '../charts.js';
import { payDue } from '../due.js';
import { incomeCard, incomeClick } from './income.js';

// balance minus everything still owed before the month ends (overdue dues included)
function committed() {
  const now = parseDate(today());
  const end = ymd(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  let sum = state.dues.filter(d => !d.paid && d.date <= end).reduce((a, d) => a + d.amount, 0);
  for (const r of state.recurring.filter(x => !x.paused && x.type === 'expense')) {
    const at = parseDate(r.next);
    while (ymd(at) <= end) {
      sum += r.amount;
      if (r.freq !== 'weekly') break;
      at.setDate(at.getDate() + 7);
    }
  }
  return sum;
}

// dues and recurring payments landing in the next 5 days, plus unpaid overdue dues
function soonHtml() {
  const limit = parseDate(today());
  limit.setDate(limit.getDate() + 5);
  const end = ymd(limit);
  const items = [
    ...state.dues.filter(d => !d.paid && d.date <= end).map(d => ({ date: d.date, id: d.id, name: d.name, amount: d.amount, pay: true })),
    ...state.recurring.filter(r => !r.paused && r.next <= end).map(r => ({
      date: r.next, name: r.note || category(r.categoryId)?.name || 'Recurring', amount: r.amount, pay: r.type !== 'income' })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  if (!items.length) return '';
  const when = date => {
    const n = Math.round((parseDate(date) - parseDate(today())) / 86400000);
    return n < 0 ? 'Overdue' : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`;
  };
  return `<div class="sec-head" style="margin-top:0"><h2 class="label">Coming up</h2><button class="link" data-go="#/activity">Calendar</button></div>
    <section class="list" style="margin-bottom:18px">${items.map(x => `<div class="row-item" data-go="#/activity"><div class="grow"><div class="r-title">${esc(x.name)}</div>
      <div class="r-sub ${x.date < today() ? 'neg' : ''}">${when(x.date)}, ${x.pay ? 'to pay' : 'incoming'}</div></div>
      <div class="amt ${x.pay ? '' : 'pos'}">${peso(x.amount)}</div>${x.id ? `<button class="btn small" data-pay="${x.id}">Paid</button>` : ''}</div>`).join('')}</section>`;
}

export function home(el) {
  const key = monthOf(today());
  const { income, expense } = monthTotals(key);
  const bu = budgetUsage(key);
  const gp = goalProgress();
  const recent = sortedTxns().slice(0, 5);
  const lastBackup = state.settings.lastBackup || state.settings.created;
  const showNudge = hasData() && daysSince(lastBackup) >= 7 && state.settings.nudgeHiddenOn !== today();
  const spentPct = income ? Math.min(100, Math.round((expense / income) * 100)) : (expense ? 100 : 0);
  const owed = committed(), total = totalBalance(), safe = total - owed;
  const head = (title, go, link) => `<div class="sec-head"><h2 class="label">${title}</h2><button class="link" data-go="${go}">${link}</button></div>`;

  el.innerHTML = `
    <header class="top"><div class="brand">
      <svg viewBox="14 26 72 60" aria-hidden="true"><path class="pb-tab" d="M24,56V38Q24,30 32,30H68Q76,30 76,38V56Z"/><path class="pb-body" d="M16,52Q16,49 19,49H36Q39,49 39,52Q39,55 42,55H58Q61,55 61,52Q61,49 64,49H81Q84,49 84,52V72Q84,82 74,82H26Q16,82 16,72Z"/></svg>
      <div><div class="label">Pocket Budget</div><h1>Overview</h1></div></div>
      <button class="icon-btn" data-go="#/settings" aria-label="Settings">${svg('gear')}</button></header>
    ${showNudge ? `<div class="nudge"><span>It's been a while since your last backup.</span>
      <button class="link" data-go="#/settings">Back up</button><button class="link muted" data-hide>Dismiss</button></div>` : ''}
    <section class="hero">
      <div class="label">Total money</div><div class="hero-num">${peso(total)}</div>
      <div class="hero-safe"><div><div class="label">Safe to spend</div><div class="mid">${peso(safe)}</div></div>
        <div class="r-sub">${owed ? `${peso(owed)} still to pay this month` : 'Nothing left to pay this month'}</div></div>
    </section>
    ${incomeCard()}
    ${soonHtml()}
    <div class="split">
      <div class="split-card"><div class="label"><i class="split-dot in"></i>Income</div><div class="mid pos">${peso(income)}</div></div>
      <div class="split-card"><div class="label"><i class="split-dot out"></i>Spent</div><div class="mid">${peso(expense)}</div></div>
    </div>
    <div class="bar"><i style="width:${spentPct}%"></i></div>
    <div class="r-sub">${income ? `${spentPct}% of this month's income spent` : 'No income logged this month'}</div>
    ${head('Wallets', '#/wallets', 'Manage')}
    <section class="wallets">${state.wallets.filter(w => !w.archived).map(w => `
      <div class="wallet-card" data-go="#/wallets"><div class="label">${esc(w.name)}</div><div class="mid">${peso(balanceOf(w.id))}</div></div>`).join('')}
    </section>
    ${head('Recent transactions', '#/activity', 'See all')}
    ${recent.length ? `<section class="list">${recent.map(txRow).join('')}</section>`
      : `<div class="empty-card"><span>No transactions logged yet.</span><button class="btn small primary" data-go="#/edit">Log first transaction</button></div>`}
    <div style="height:28px"></div>
    <section class="gauges">
      ${gauge(bu.pct, 'Budget used', bu.limit ? `${peso(bu.used)} of ${peso(bu.limit)}` : 'Set limits in Budgets', true)}
      ${gauge(gp.pct, 'Savings goals', gp.target ? `${peso(gp.saved)} of ${peso(gp.target)}` : 'No goals yet')}
    </section>`;

  el.onclick = async e => {
    if (incomeClick(e, () => home(el))) return;
    const paid = e.target.closest('[data-pay]');
    if (paid) return payDue(state.dues.find(d => d.id === paid.dataset.pay), () => home(el));
    if (e.target.closest('[data-hide]')) {
      state.settings.nudgeHiddenOn = today();
      await saveSettings();
      return home(el);
    }
    goClick(e);
  };
}
