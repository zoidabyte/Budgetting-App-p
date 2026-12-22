import { load, runRecurring } from './store.js';
import { lockEnabled, showLock, watchVisibility } from './lock.js';
import { $, toast } from './util.js';
import * as nav from './nav.js';
import { isNative, plugin } from './native.js';
import { svg, applyTheme } from './ui.js';
import { home } from './screens/home.js';
import { activity } from './screens/activity.js';
import { stats } from './screens/stats.js';
import { budgets } from './screens/budgets.js';
import { edit } from './screens/edit.js';
import { settings } from './screens/settings.js';
import { wallets, categories, recurring } from './screens/manage.js';

import { calendar } from './screens/calendar.js';
import { syncReminders } from './due.js';
import { refreshRate } from './rate.js';

const routes = { calendar, dues: calendar, home, activity, stats, budgets, edit, settings, wallets, categories, recurring };
const tabs = [['home', 'home', 'Home'], ['activity', 'list', 'Activity'], null, ['budgets', 'pie', 'Budgets'], ['stats', 'bars', 'Stats']];

function renderNav(current) {
  $('#nav').innerHTML = tabs.map(t => t === null
    ? `<a class="fab" href="#/edit" aria-label="Add transaction">${svg('plus', 24)}</a>`
    : `<a href="#/${t[0]}" data-tab="${t[0]}" class="${t[0] === current ? 'on' : ''}">${svg(t[1], 22)}<span>${t[2]}</span></a>`).join('');
}

function render() {
  const [, name = 'home', arg] = nav.current().split('/');
  const route = routes[name] ? name : 'home';
  const view = $('#view');
  view.onclick = view.oninput = view.onchange = null;
  $('#nav').hidden = route === 'edit';
  renderNav(route);
  routes[route](view, arg);
  window.scrollTo(0, 0);
}

async function openShortcut() {
  if (!isNative()) return;
  try {
    const { route } = await plugin('PbBack').takeShortcut();
    if (route) nav.go(route);
  } catch {}
}

async function goOnline() {
  if (await refreshRate() && (nav.current().split('/')[1] || 'home') === 'activity') render();
}

// recurring payments fill in on open; daily income waits for you on Home
async function checkRecurring() {
  const n = await runRecurring();
  if (n) toast(`${n} ${n === 1 ? 'entry' : 'entries'} added automatically`);
  // redraw Home too, so a new day shows up after the app was left open overnight
  const name = nav.current().split('/')[1] || 'home';
  if (n || name === 'home') render();
}

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// wait for the full skeleton glide (and a brief shimmer) before swapping in the real screen
function introRemaining() {
  try {
    const items = document.querySelectorAll('.skel > .g');
    const last = items[items.length - 1]?.getAnimations()[0];
    if (last && Number.isFinite(last.currentTime)) {
      return (last.effect.getComputedTiming().endTime - last.currentTime) + 100;
    }
    const rule = $('.rule')?.getAnimations()[0];
    if (rule && Number.isFinite(rule.currentTime)) {
      return (rule.effect.getComputedTiming().endTime - rule.currentTime) + 450;
    }
  } catch {}
  return Math.max(0, 2550 - performance.now());
}

function endIntro() {
  const el = $('#intro');
  if (!el) return;
  el.classList.add('out');
  setTimeout(() => el.remove(), 370);
}

async function start() {
  await load();
  applyTheme();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

  const wait = introRemaining();
  if (!reduceMotion && wait > 0) await new Promise(r => setTimeout(r, wait));

  if (lockEnabled()) await showLock();

  const view = $('#view');
  if (!reduceMotion) {
    view.classList.add('enter');
    setTimeout(() => view.classList.remove('enter'), 550);
  }

  watchVisibility();

  // bottom nav goes through the back stack instead of changing the hash directly
  $('#nav').addEventListener('click', e => {
    const a = e.target.closest('a');
    if (!a) return;
    e.preventDefault();
    if (a.dataset.tab) nav.tab(a.dataset.tab); else nav.go(a.getAttribute('href'));
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    nav.sync();   // native turns its callback off after a fallback exit, so re-send the state on resume
    checkRecurring();
    openShortcut();
    goOnline();
  });

  // tells the Android side whether Back is ours right now (see MainActivity)
  const androidBack = isNative() ? plugin('PbBack') : null;
  nav.init(render, on => { if (androidBack) androidBack.setEnabled({ enabled: on }).catch(() => {}); });
  render();
  nav.sync();
  endIntro();
  await checkRecurring();
  openShortcut();
  goOnline();
  syncReminders();
}

start().catch(err => {
  $('#view').innerHTML = `<div class="empty">Something went wrong starting the app.<br><small>${String(err?.message || err)}</small></div>`;
});
