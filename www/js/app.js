import { load, runRecurring } from './store.js';
import { lockEnabled, showLock, watchVisibility } from './lock.js';
import { $, toast } from './util.js';
import { svg, applyTheme } from './ui.js';
import { home } from './screens/home.js';
import { activity } from './screens/activity.js';
import { stats } from './screens/stats.js';
import { budgets } from './screens/budgets.js';
import { edit } from './screens/edit.js';
import { settings } from './screens/settings.js';
import { wallets, categories, recurring } from './screens/manage.js';

const routes = { home, activity, stats, budgets, edit, settings, wallets, categories, recurring };
const tabs = [['home', 'home', 'Home'], ['activity', 'list', 'Activity'], null, ['budgets', 'pie', 'Budgets'], ['stats', 'bars', 'Stats']];

function renderNav(current) {
  $('#nav').innerHTML = tabs.map(t => t === null
    ? `<a class="fab" href="#/edit" aria-label="Add transaction">${svg('plus', 24)}</a>`
    : `<a href="#/${t[0]}" class="${t[0] === current ? 'on' : ''}">${svg(t[1], 22)}<span>${t[2]}</span></a>`).join('');
}

function render() {
  const [, name = 'home', arg] = location.hash.split('/');
  const route = routes[name] ? name : 'home';
  const view = $('#view');
  view.onclick = view.oninput = view.onchange = null;
  $('#nav').hidden = route === 'edit';
  renderNav(route);
  routes[route](view, arg);
  window.scrollTo(0, 0);
}

async function checkRecurring() {
  const n = await runRecurring();
  if (n) {
    render();
    toast(`${n} recurring ${n === 1 ? 'entry' : 'entries'} added`);
  }
}

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// the opening animation is pure CSS and starts at first paint, so ask it how much is left
function introRemaining() {
  try {
    const a = $('.rule').getAnimations()[0];
    return a.effect.getComputedTiming().endTime - a.currentTime;
  } catch {
    return Math.max(0, 1080 - performance.now());
  }
}

function endIntro() {
  const el = $('#intro');
  if (!el) return;
  el.classList.add('out');
  setTimeout(() => el.remove(), 260);
}

async function start() {
  await load();
  applyTheme();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

  // let the animation reach the skeleton frame before swapping in the real screen
  const wait = introRemaining();
  if (!reduceMotion && wait > 0) await new Promise(r => setTimeout(r, wait));

  if (lockEnabled()) await showLock();

  const view = $('#view');
  if (!reduceMotion) {
    view.classList.add('enter');
    setTimeout(() => view.classList.remove('enter'), 1100);
  }

  watchVisibility();
  window.addEventListener('hashchange', render);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkRecurring();
  });
  render();
  endIntro();
  checkRecurring();
}

start().catch(err => {
  $('#view').innerHTML = `<div class="empty">Something went wrong starting the app.<br><small>${String(err?.message || err)}</small></div>`;
});
