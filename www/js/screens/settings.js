import { state, saveSettings, eraseAll } from '../store.js';
import { daysSince, sheet, toast, confirmSheet } from '../util.js';
import { svg, goClick, applyTheme } from '../ui.js';
import { exportJson, exportCsv, pickAndImport } from '../backup.js';
import { lockEnabled, setPin, clearPin, biometricAvailable, setBio } from '../lock.js';
import { refreshRate } from '../rate.js';
import { VERSION } from '../version.js';
import { syncReminders } from '../due.js';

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

export async function settings(el) {
  const bioOk = lockEnabled() && (await biometricAvailable());
  const last = state.settings.lastBackup;
  const theme = state.settings.theme;
  const redraw = () => settings(el);
  const link = (go, title) => `<div class="row-item" data-go="${go}"><div class="grow r-title">${title}</div>${svg('right', 18)}</div>`;

  el.innerHTML = `
    <header class="top"><button class="icon-btn" data-back aria-label="Back">${svg('back')}</button><h1>Settings</h1><span class="icon-btn"></span></header>

    <div class="sec-head"><h2 class="label">Appearance</h2></div>
    <div class="seg">${['dark', 'light', 'system'].map(t =>
      `<button class="${theme === t ? 'on' : ''}" data-pick-theme="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>

    <div class="sec-head"><h2 class="label">Online</h2></div>
    <section class="list"><label class="row-item"><div class="grow"><div class="r-title">USD ↔ PHP rate card</div>
      <div class="r-sub">Downloads a reference rate once a day</div></div>
      <input type="checkbox" data-act="rate" ${state.settings.rateOn ? 'checked' : ''}></label></section>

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
      ${link('#/wallets', 'Wallets')}${link('#/categories', 'Categories')}${link('#/recurring', 'Recurring payments')}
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
    <p class="muted small center credit">Pocket Budget · version ${VERSION}<br>Developed by @zoidabyte<br>Your data stays on this phone</p>`;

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
    else if (act === 'pin-on') pinSheet('Set up PIN', redraw);
    else if (act === 'change-pin') pinSheet('Change PIN', redraw);
    else if (act === 'pin-off') {
      if (await confirmSheet('Turn off the PIN lock?', 'Turn off')) { await clearPin(); redraw(); }
    } else if (act === 'erase') {
      if (await confirmSheet('Erase every transaction, wallet and goal on this phone? Export a backup first if you might want them back.', 'Erase')) {
        await eraseAll();
        syncReminders();
        toast('All data erased');
        redraw();
      }
    }
  };

  el.onchange = async e => {
    if (e.target.dataset.act === 'rate') {
      state.settings.rateOn = e.target.checked;
      await saveSettings();
      await refreshRate();
    }
    if (e.target.dataset.act === 'bio') await setBio(e.target.checked);
  };
}
