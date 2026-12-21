import { state, saveSettings, eraseAll, setIncomeSchedule, runIncomeSchedule } from '../store.js';
import { daysSince, sheet, toast, confirmSheet, toCents, pesoInput, peso, esc } from '../util.js';
import { svg, goClick, applyTheme } from '../ui.js';
import { exportJson, exportCsv, pickAndImport } from '../backup.js';
import { lockEnabled, setPin, clearPin, biometricAvailable, setBio } from '../lock.js';
import { VERSION } from '../version.js';

const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const dayOrder = [1, 2, 3, 4, 5, 6, 0]; // week starts on Monday

function pinSheet(title, onDone) {
  const s = sheet(`<h3>${title}</h3>
    <div class="label">PIN (4 to 6 digits)</div>
    <input id="p1" class="field" type="password" inputmode="numeric" maxlength="6" autocomplete="off">
    <div class="label">Repeat PIN</div>
    <input id="p2" class="field" type="password" inputmode="numeric" maxlength="6" autocomplete="off">
    <p class="sheet-text small">Heads up: there's no cloud and no recovery. If you forget this PIN the only way back in is clearing the app's data in Android settings, which wipes everything. Keep your backup file somewhere safe.</p>
    <button class="btn primary block" data-ok>Save PIN</button>`);
  s.el.onclick = async e => {
    if (!e.target.closest('[data-ok]')) return;
    const a = s.el.querySelector('#p1').value, b = s.el.querySelector('#p2').value;
    if (!/^\d{4,6}$/.test(a)) return toast('PIN must be 4 to 6 digits');
    if (a !== b) return toast("PINs don't match");
    await setPin(a);
    s.close();
    toast('PIN saved');
    onDone();
  };
}

function scheduleSummary() {
  const s = state.settings.incomeSchedule;
  if (!s || !s.on) return 'Off';
  const a = s.amounts;
  const weekdays = a.slice(1, 6);
  if (weekdays[0] > 0 && weekdays.every(v => v === weekdays[0]) && !a[0] && !a[6]) return `Mon to Fri · ${peso(weekdays[0])}`;
  const days = a.filter(v => v > 0).length;
  return `${days} ${days === 1 ? 'day' : 'days'} a week`;
}

function incomeSheet(onDone) {
  const cur = state.settings.incomeSchedule || { on: false, walletId: '', categoryId: '', amounts: [0, 0, 0, 0, 0, 0, 0] };
  const wallets = state.wallets.filter(w => !w.archived);
  const cats = state.categories.filter(c => c.kind === 'income' && !c.archived);
  const walletId = wallets.some(w => w.id === cur.walletId) ? cur.walletId : wallets[0]?.id || '';
  const categoryId = cats.some(c => c.id === cur.categoryId) ? cur.categoryId : cats[0]?.id || '';
  const opts = (list, sel) => list.map(x => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>${esc(x.name)}</option>`).join('');

  const s = sheet(`<h3>Daily income</h3>
    <p class="sheet-text small">Set what you usually earn on each day. The app adds it when you open it, including days you didn't open it. If you didn't earn on a day, delete that day's entry and it stays gone.</p>
    <label class="check"><input type="checkbox" id="on" ${cur.on ? 'checked' : ''}>Add income automatically</label>
    <div class="label">Amount per day</div>
    ${dayOrder.map(d => `<div class="day-row"><span>${dayNames[d]}</span>
      <div class="day-amt"><span>₱</span><input class="field" data-day="${d}" inputmode="decimal" placeholder="0" value="${cur.amounts[d] ? pesoInput(cur.amounts[d]) : ''}"></div></div>`).join('')}
    <button class="link fill" data-fill>Copy Monday to Tuesday through Friday</button>
    <div class="label">Wallet</div>
    <select id="w" class="field">${opts(wallets, walletId)}</select>
    <div class="label">Category</div>
    <select id="c" class="field">${opts(cats, categoryId)}</select>
    <button class="btn primary block" data-ok>Save</button>`);

  const input = d => s.el.querySelector(`[data-day="${d}"]`);

  s.el.onclick = async e => {
    if (e.target.closest('[data-fill]')) {
      for (const d of [2, 3, 4, 5]) input(d).value = input(1).value;
      return;
    }
    if (!e.target.closest('[data-ok]')) return;

    const on = s.el.querySelector('#on').checked;
    const amounts = [0, 1, 2, 3, 4, 5, 6].map(d => Math.max(0, toCents(input(d).value.trim() || '0') || 0));
    const wId = s.el.querySelector('#w').value, cId = s.el.querySelector('#c').value;
    if (on && !amounts.some(v => v > 0)) return toast('Enter an amount for at least one day');
    if (on && (!wId || !cId)) return toast('Pick a wallet and an income category');

    await setIncomeSchedule({ on, walletId: wId, categoryId: cId, amounts });
    await runIncomeSchedule();
    s.close();
    toast(on ? 'Daily income saved' : 'Daily income is off');
    onDone();
  };
}

export async function settings(el) {
  const bioOk = lockEnabled() && (await biometricAvailable());
  const last = state.settings.lastBackup;
  const theme = state.settings.theme;
  const redraw = () => settings(el);

  el.innerHTML = `
    <header class="top"><button class="icon-btn" data-back aria-label="Back">${svg('back')}</button><h1>Settings</h1><span class="icon-btn"></span></header>

    <div class="sec-head"><h2 class="label">Appearance</h2></div>
    <div class="seg">${['dark', 'light', 'system'].map(t =>
      `<button class="${theme === t ? 'on' : ''}" data-pick-theme="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>

    <div class="sec-head"><h2 class="label">Backup</h2></div>
    <section class="list">
      <div class="row-item" data-act="json"><div class="grow"><div class="r-title">Export backup (.json)</div>
        <div class="r-sub">${last ? `Last backup ${daysSince(last) === 0 ? 'today' : daysSince(last) + ' days ago'}` : 'Never backed up'}</div></div></div>
      <div class="row-item" data-act="csv"><div class="grow"><div class="r-title">Export for spreadsheet (.csv)</div></div></div>
      <div class="row-item" data-act="import"><div class="grow"><div class="r-title">Import backup</div>
        <div class="r-sub">Asks whether to overwrite or merge</div></div></div>
    </section>

    <div class="sec-head"><h2 class="label">Manage</h2></div>
    <section class="list">
      <div class="row-item" data-go="#/wallets"><div class="grow r-title">Wallets</div>${svg('right', 18)}</div>
      <div class="row-item" data-go="#/categories"><div class="grow r-title">Categories</div>${svg('right', 18)}</div>
      <div class="row-item" data-go="#/recurring"><div class="grow r-title">Recurring payments</div>${svg('right', 18)}</div>
      <div class="row-item" data-act="income"><div class="grow"><div class="r-title">Daily income</div>
        <div class="r-sub">${scheduleSummary()}</div></div>${svg('right', 18)}</div>
    </section>

    <div class="sec-head"><h2 class="label">Security</h2></div>
    <section class="list">
      ${lockEnabled() ? `
        <div class="row-item" data-act="change-pin"><div class="grow r-title">Change PIN</div></div>
        ${bioOk ? `<label class="row-item"><div class="grow r-title">Fingerprint unlock</div>
          <input type="checkbox" data-act="bio" ${state.settings.lock.bio ? 'checked' : ''}></label>` : ''}
        <div class="row-item" data-act="pin-off"><div class="grow r-title">Turn off PIN</div></div>`
      : `<div class="row-item" data-act="pin-on"><div class="grow"><div class="r-title">Set up PIN lock</div>
          <div class="r-sub">Locks the app each time you leave it</div></div></div>`}
    </section>

    <section class="list">
      <div class="row-item" data-act="erase"><div class="grow r-title neg">Erase all data</div></div>
    </section>
    <p class="muted small center credit">Pocket Budget · version ${VERSION}<br>Developed by @zoidabyte<br>Everything stays on this phone</p>`;

  el.onclick = async e => {
    if (goClick(e)) return;
    const t = e.target.closest('[data-pick-theme]');
    if (t) {
      state.settings.theme = t.dataset.pickTheme;
      await saveSettings();
      applyTheme();
      return redraw();
    }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'json') await exportJson().then(redraw);
    else if (act === 'csv') exportCsv();
    else if (act === 'import') pickAndImport(redraw);
    else if (act === 'income') incomeSheet(redraw);
    else if (act === 'pin-on') pinSheet('Set up PIN', redraw);
    else if (act === 'change-pin') pinSheet('Change PIN', redraw);
    else if (act === 'pin-off') {
      if (await confirmSheet('Turn off the PIN lock?', 'Turn off')) { await clearPin(); redraw(); }
    } else if (act === 'erase') {
      if (await confirmSheet('Erase every transaction, wallet and goal on this phone? Export a backup first if you might want them back.', 'Erase')) {
        await eraseAll();
        toast('All data erased');
        redraw();
      }
    }
  };

  el.onchange = async e => {
    if (e.target.dataset.act === 'bio') await setBio(e.target.checked);
  };
}
