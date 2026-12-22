import { state, saveSettings } from './store.js';
import { $, sheet } from './util.js';
import { isNative, plugin } from './native.js';
import { setLocked } from './nav.js';
import { glyph } from './icons.js';

const enc = new TextEncoder();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const bio = () => (isNative() ? plugin('BiometricAuthNative') : null);

async function hashPin(pin, salt) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' }, key, 256);
  return hex(bits);
}

export const lockEnabled = () => !!state.settings.lock;

function syncPrivacy() {
  if (isNative()) plugin('PbBack').setPrivate({ on: lockEnabled() }).catch(() => {});
}

export async function setPin(pin) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  const old = state.settings.lock;
  state.settings.lock = { salt, hash: await hashPin(pin, salt), len: pin.length, bio: old ? old.bio : false };
  await saveSettings();
  syncPrivacy();
}

export async function clearPin() {
  state.settings.lock = null;
  await saveSettings();
  syncPrivacy();
}

export async function checkPin(pin) {
  const l = state.settings.lock;
  return !!l && (await hashPin(pin, l.salt)) === l.hash;
}

export async function biometricAvailable() {
  try { return !!bio() && (await bio().checkBiometry()).isAvailable; } catch { return false; }
}

export async function setBio(on) {
  state.settings.lock.bio = on;
  await saveSettings();
}

let skip = false;
// call right before opening a system picker/share sheet so we don't lock when the app comes back
export const skipNextLock = () => { skip = true; };

let showing = null;

export function showLock() {
  syncPrivacy();
  if (showing) return showing;
  showing = new Promise(resolve => {
    const lock = state.settings.lock;
    const el = document.createElement('div');
    el.className = lock.bio ? 'lock bio-first' : 'lock';
    const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, lock.bio ? 'bio' : '', 0, 'del'];
    el.innerHTML = `
      <div class="lock-title">Pocket Budget</div>
      ${lock.bio ? `<div class="bio-view"><button class="bio-btn" data-k="bio" aria-label="Unlock with fingerprint">${glyph('fingerprint', 56)}</button>
        <div class="lock-msg" id="bmsg">Tap to unlock</div><button class="link" data-k="pin">Use PIN instead</button></div>` : ''}
      <div class="dots" id="dots"></div>
      <div class="lock-msg" id="msg">Enter your PIN</div>
      <div class="keypad">
        ${keys.map(k => k === '' ? '<span></span>'
          : `<button data-k="${k}" aria-label="${k}">${k === 'del' ? glyph('backspace', 22) : k === 'bio' ? glyph('fingerprint', 24) : k}</button>`).join('')}
      </div>
      <button class="link muted" id="forgot">Forgot PIN?</button>`;
    document.body.appendChild(el);
    setLocked(true);

    let entered = '';
    const draw = () => {
      $('#dots', el).innerHTML = Array.from({ length: lock.len }, (_, i) => `<i class="${i < entered.length ? 'on' : ''}"></i>`).join('');
    };
    draw();

    const unlock = () => { el.remove(); showing = null; setLocked(false); resolve(); };

    async function tryBio() {
      if (!state.settings.lock?.bio || !bio()) return;
      skip = true;
      try {
        await bio().internalAuthenticate({ reason: 'Unlock Pocket Budget', androidTitle: 'Pocket Budget', androidSubtitle: 'Touch the sensor', cancelTitle: 'Use PIN' });
        unlock();
      } catch { $('#bmsg', el).textContent = 'Not recognized. Try again or use your PIN'; }
      // the prompt may or may not fire a visibility change, so never leave the skip armed
      setTimeout(() => { skip = false; }, 800);
    }

    async function submit() {
      if (await checkPin(entered)) return unlock();
      entered = '';
      draw();
      $('#msg', el).textContent = 'Wrong PIN, try again';
      el.classList.add('shake');
      setTimeout(() => el.classList.remove('shake'), 400);
    }

    el.onclick = async e => {
      if (e.target.id === 'forgot') {
        const s = sheet(`<h3>Forgot your PIN?</h3>
          <p class="sheet-text">There's no recovery, everything stays on this phone. To get back in, clear the app's storage in Android Settings > Apps > Pocket Budget. That wipes the data, then you import your latest backup file.</p>
          <button class="btn block" id="ok">Got it</button>`);
        s.el.onclick = ev => { if (ev.target.id === 'ok') s.close(); };
        return;
      }
      const k = e.target.closest('[data-k]')?.dataset.k;
      if (k === undefined) return;
      if (k === 'bio') return tryBio();
      if (k === 'pin') return el.classList.remove('bio-first');
      if (k === 'del') entered = entered.slice(0, -1);
      else if (entered.length < lock.len) entered += k;
      draw();
      if (k !== 'del' && entered.length === lock.len) submit();
    };

  });
  return showing;
}

// lock again whenever the app goes to the background
export function watchVisibility() {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') return;
    if (skip) { skip = false; return; }
    if (lockEnabled()) showLock();
  });
}
