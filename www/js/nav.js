// The app's own back stack. No imports on purpose, so anything can use it without circular trouble.
// The WebView history never grows (we use replaceState), so Android's back button is fully ours to handle.
const HOME = '#/home';
let stack = [HOME];
const overlays = [];   // close functions for open sheets / dialogs, last one is on top
let locked = false;
let render = () => {};
let notify = () => {};

const norm = r => (typeof r === 'string' && r.startsWith('#/') ? r : HOME);

export const current = () => stack[stack.length - 1];

// native only intercepts back while there's something to close or a screen to return to.
// on Home with nothing open it stays off, so Android exits with its own back-to-home animation
export const canGoBack = () => overlays.length > 0 || (!locked && stack.length > 1);

export const sync = () => notify(canGoBack());

function apply() {
  try { history.replaceState(null, '', current()); } catch { /* not a real url, fine */ }
  render();
  sync();
}

export function init(renderFn, notifyFn) {
  render = renderFn;
  notify = notifyFn;
  const start = norm(location.hash);
  stack = start === HOME ? [HOME] : [HOME, start];
  // only fires if someone edits the hash by hand (desktop testing), our own moves use replaceState
  window.addEventListener('hashchange', () => go(location.hash));
}

export function go(route) {
  route = norm(route);
  if (route === current()) return;
  stack.push(route);
  apply();
}

// bottom-nav tabs: Home is the root, any other tab sits one step above it
export function tab(name) {
  const route = '#/' + name;
  const next = name === 'home' ? [HOME] : [HOME, route];
  if (next.length === stack.length && current() === route) return;
  stack = next;
  apply();
}

// returns true if it handled the press, false if the app should exit
export function back() {
  if (overlays.length) {
    overlays.pop()();
    return true;
  }
  if (locked || stack.length < 2) return false;
  stack.pop();
  apply();
  return true;
}

export function overlay(close) {
  overlays.push(close);
  sync();
  return () => {
    const i = overlays.indexOf(close);
    if (i >= 0) overlays.splice(i, 1);
    sync();
  };
}

export function setLocked(value) {
  locked = value;
  sync();
}

// the native back callback calls this
window.__pbBack = back;
