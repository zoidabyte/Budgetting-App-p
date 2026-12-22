import { state } from './store.js';
import { today, parseDate, peso } from './util.js';
import { isNative, plugin } from './native.js';

// what to put aside each month, counting the current month and the due month
export function monthlySaving(d) {
  const left = d.amount - (d.saved || 0);
  if (d.paid || left <= 0) return 0;
  const a = parseDate(today()), b = parseDate(d.date);
  const months = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() + 1;
  return Math.ceil(left / Math.max(1, months));
}

// clears and re-creates every reminder: 9 AM the day before and on the day
export async function syncReminders(ask = false) {
  if (!isNative()) return;
  try {
    const ln = plugin('LocalNotifications');
    let { display } = await ln.checkPermissions();
    if (display !== 'granted' && ask) ({ display } = await ln.requestPermissions());
    if (display !== 'granted') return;
    const { notifications: old } = await ln.getPending();
    if (old.length) await ln.cancel({ notifications: old.map(n => ({ id: n.id })) });
    const list = [];
    for (const d of state.dues.filter(x => !x.paid)) {
      for (const before of [1, 0]) {
        const at = parseDate(d.date);
        at.setDate(at.getDate() - before);
        at.setHours(9, 0, 0, 0);
        if (at > new Date()) list.push({
          id: list.length + 1, title: before ? 'Due tomorrow' : 'Due today',
          body: `${d.name}: ${peso(d.amount)}`, schedule: { at, allowWhileIdle: true },
        });
      }
    }
    if (list.length) await ln.schedule({ notifications: list });
  } catch (e) { console.warn('reminders', e); }
}
