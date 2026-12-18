// small line-icon set (24px grid, drawn to match each other). no emojis anywhere in the app.
const P = {
  // app chrome
  home: '<path d="M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6"/>',
  list: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  pie: '<path d="M12 3v9h9A9 9 0 1 1 12 3z"/><path d="M15.5 3.5A9 9 0 0 1 20.5 8.5H15.5z"/>',
  bars: '<path d="M6 20V10M12 20V4M18 20v-7"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  fingerprint: '<path d="M12 11a3 3 0 0 0-3 3c0 2-.5 4-1.5 6M12 7a7 7 0 0 0-7 7c0 1.5-.2 3-.5 4M12 3a11 11 0 0 1 8 3M12 7a7 7 0 0 1 7 7c0 3-.5 5-1.5 7M12 11a3 3 0 0 1 3 3c0 3-.5 5-1.5 7"/>',
  backspace: '<path d="M21 5H9l-6 7 6 7h12zM13 9l5 6M18 9l-5 6"/>',
  // pickable category / wallet icons
  utensils: '<path d="M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10"/><path d="M17 21V3c-2.5 1.5-4 4.5-4 8h4"/>',
  coffee: '<path d="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 9h2a2.5 2.5 0 0 1 0 5h-2M8 3v2M12 3v2"/>',
  cart: '<circle cx="9" cy="20" r="1.3"/><circle cx="18" cy="20" r="1.3"/><path d="M2 3h3l2.5 12h11l2-8H6"/>',
  bag: '<path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2"/>',
  bus: '<rect x="4" y="3" width="16" height="14" rx="2"/><path d="M4 11h16M8 21v-4M16 21v-4"/>',
  fuel: '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M14 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3M7 8h4"/>',
  car: '<path d="M5 16l1.5-5.5A2 2 0 0 1 8.4 9h7.2a2 2 0 0 1 1.9 1.5L19 16M3 16h18v3H3z"/>',
  receipt: '<path d="M5 3h14v18l-2.5-1.5L14 21l-2-1.5L10 21l-2.5-1.5L5 21z"/><path d="M9 8h6M9 12h6"/>',
  wifi: '<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><path d="M12 19.5h.01"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  zap: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  house: '<path d="M3 11l9-8 9 8M5 10v10h14V10"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM6.5 17a2.5 2.5 0 0 0 0 4H20v-4"/>',
  cap: '<path d="M2 9l10-5 10 5-10 5zM6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5"/>',
  shirt: '<path d="M8 3L3 6l2 4 3-1v12h8V9l3 1 2-4-5-3a4 4 0 0 1-8 0z"/>',
  pill: '<path d="M10.5 20.5a5 5 0 0 1-7-7l10-10a5 5 0 0 1 7 7zM8.5 8.5l7 7"/>',
  heart: '<path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z"/>',
  gamepad: '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10v5M4.5 12.5h5M16 11h.01M18 14h.01"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  dumbbell: '<path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12"/>',
  paw: '<circle cx="6" cy="11" r="1.6"/><circle cx="10" cy="6.5" r="1.6"/><circle cx="14" cy="6.5" r="1.6"/><circle cx="18" cy="11" r="1.6"/><path d="M12 12c-3 0-5 3-5 5 0 2 2 2.5 5 1.5 3 1 5 .5 5-1.5 0-2-2-5-5-5z"/>',
  gift: '<rect x="3" y="9" width="18" height="4"/><path d="M5 13v8h14v-8M12 9v12M12 9c-1.500-4-6-3.500-4.500-1 .8 1.300 3 1 4.500 1zM12 9c1.500-4 6-3.500 4.500-1-.8 1.300-3 1-4.500 1z"/>',
  plane: '<path d="M21 3L3 10l7 3 3 7z"/><path d="M10 13l11-10"/>',
  wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v3M3 7v11a2 2 0 0 0 2 2h15V8H5a2 2 0 0 1-2-1z"/><path d="M16.500 14h.01"/>',
  laptop: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 20h20"/>',
  banknote: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.500"/><path d="M6 12h.01M18 12h.01"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
  wrench: '<path d="M15 5a4 4 0 0 0-5 5L3 17l4 4 7-7a4 4 0 0 0 5-5l-3 3-3-1-1-3z"/>',
  beer: '<path d="M6 7h10v13H6zM16 10h2.500a1.500 1.500 0 0 1 1.500 1.500v4a1.500 1.500 0 0 1-1.500 1.500H16M9 11v6M13 11v6M6 7a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3"/>',
  cake: '<path d="M4 20v-7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v7zM4 16c2 1.500 3 1.500 4 0s3-1.500 4 0 3 1.500 4 0 2-1.500 4 0M12 11V8M12 4v1"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M9 10h.01M15 10h.01M9 15c1 1 2 1.500 3 1.500s2-.500 3-1.500"/>',
  scissors: '<circle cx="6" cy="6" r="2.500"/><circle cx="6" cy="18" r="2.500"/><path d="M8 7.500L20 18M8 16.500L20 6"/>',
  package: '<path d="M12 3l9 4.500v9L12 21l-9-4.500v-9zM3 7.500l9 4.500 9-4.500M12 12v9"/>',
  tag: '<path d="M3 12V3h9l9 9-9 9z"/><path d="M7.500 7.500h.01"/>',
  repeat: '<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>',
  bank: '<path d="M3 10l9-6 9 6M5 10v8M9.500 10v8M14.500 10v8M19 10v8M3 21h18"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
};

export const pickable = ['utensils', 'coffee', 'cart', 'bag', 'bus', 'fuel', 'car', 'receipt', 'wifi', 'phone', 'zap', 'house', 'book', 'cap',
  'shirt', 'pill', 'heart', 'gamepad', 'film', 'music', 'dumbbell', 'paw', 'gift', 'plane', 'wallet', 'laptop', 'banknote', 'trend',
  'wrench', 'beer', 'cake', 'smile', 'scissors', 'package', 'card', 'bank'];

export function glyph(name, size = 20) {
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || P.tag}</svg>`;
}

// the first build saved emojis as icons, this maps them to the line icons
const emojiMap = {
  '🍔': 'utensils', '🍜': 'utensils', '☕': 'coffee', '🛒': 'cart', '🛍️': 'bag', '🛍': 'bag', '🚌': 'bus', '⛽': 'fuel', '🚕': 'car',
  '🧾': 'receipt', '📶': 'wifi', '📱': 'phone', '💡': 'zap', '🏠': 'house', '📚': 'book', '🎓': 'cap', '👕': 'shirt', '💊': 'pill',
  '🏥': 'heart', '🎮': 'gamepad', '🎬': 'film', '🎵': 'music', '🏋️': 'dumbbell', '🏋': 'dumbbell', '🐶': 'paw', '🎁': 'gift',
  '✈️': 'plane', '✈': 'plane', '💰': 'wallet', '💻': 'laptop', '💵': 'banknote', '📈': 'trend', '🔧': 'wrench', '🍺': 'beer',
  '🍰': 'cake', '👶': 'smile', '💇': 'scissors', '📦': 'package', '💳': 'card', '🏦': 'bank', '🔁': 'repeat',
};

export function normalizeIcon(v, fallback = 'tag') {
  if (P[v]) return v;
  return emojiMap[v] || fallback;
}
