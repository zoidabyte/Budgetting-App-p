import { state, save, remove } from './store.js';
import { today, parseDate, peso, sheet, toast, esc } from './util.js';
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

// marks a due paid and logs the expense. asks which wallet only if there's more than one
export function payDue(d, after) {
  const wallets = state.wallets.filter(w => !w.archived);
  const cats = state.categories.filter(c => c.kind === 'expense' && !c.archived);
  const cat = cats.find(c => c.name === 'Bills') || cats[0];
  if (!wallets.length || !cat) return toast('Add a wallet and an expense category first');
  let busy = false;
  const pay = async walletId => {
    if (busy) return;
    busy = true;
    const t = await save('transactions', { type: 'expense', amount: d.amount, date: today(), walletId, categoryId: cat.id, note: d.name, created: new Date().toISOString() });
    await save('dues', { ...d, paid: true, txId: t.id });
    await syncReminders();
    toast(`${d.name} paid, ${peso(d.amount)} logged`);
    after();
  };
  if (wallets.length === 1) return pay(wallets[0].id);
  const sh = sheet(`<h3>Pay ${peso(d.amount)} from</h3>${wallets.map(w => `<button class="btn block" data-w="${w.id}">${esc(w.name)}</button>`).join('')}`);
  sh.el.onclick = async e => {
    const b = e.target.closest('[data-w]');
    if (!b) return;
    sh.close();
    await pay(b.dataset.w);
  };
}

// undo: also takes back the expense that paying created
export async function unpayDue(d) {
  if (d.txId) await remove('transactions', d.txId);
  await save('dues', { ...d, paid: false, txId: null });
}
