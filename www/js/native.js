// no bundler here, so plugins have to be registered by name before use
const cache = {};

export const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());

export function plugin(name) {
  if (!cache[name]) cache[name] = window.Capacitor.registerPlugin(name);
  return cache[name];
}
