// Связь с сервером. Если сервера нет (просто открытые файлы), всё хранится в этом браузере.
import { seed } from './seed.js';
import { buildOrder, buildBooking, cleanData, uid } from './core.js';

const KEY = 'chaiyn-data', ORD = 'chaiyn-orders';
const ls = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } } };
const clone = (v) => JSON.parse(JSON.stringify(v));
let memory = null, memOrders = null;
export let isLocal = false;

async function call(path, opt = {}) {
  const r = await fetch(path, { credentials: 'same-origin', ...opt, headers: opt.body && !(opt.body instanceof Blob) ? { 'content-type': 'application/json' } : opt.headers });
  if (!(r.headers.get('content-type') || '').includes('application/json')) throw Object.assign(new Error('Сервер не отвечает. Попробуйте ещё раз.'), { status: r.status, offline: true });
  const j = await r.json();
  if (!r.ok) throw Object.assign(new Error(j.error || 'Что-то пошло не так. Попробуйте ещё раз.'), { status: r.status, field: j.field });
  return j;
}
const send = (method, path, body) => call(path, { method, body: JSON.stringify(body) });

const localData = () => (memory ||= ls.get(KEY) || clone(seed));
const localOrders = () => (memOrders ||= ls.get(ORD) || []);

export async function loadSite() {
  try { return await call('/api/site'); }
  catch (e) {
    if (e.status >= 500 && !e.offline) throw e;
    isLocal = true; return localData();
  }
}
export async function saveSite(data) {
  if (!isLocal) return send('PUT', '/api/site', data);
  const d = cleanData(data); d.rev++;
  memory = d; if (!ls.set(KEY, d)) throw new Error('В браузере не хватает места. Удалите лишние фото.');
  return d;
}
async function place(build, path, input) {
  if (!isLocal) return (await send('POST', path, input)).order;
  const r = build(localData(), input);
  if (!r.ok) throw Object.assign(new Error(r.error), { field: r.field });
  const o = { id: `${r.order.ts}-${uid()}`, ...r.order };
  memOrders = [o, ...localOrders()].slice(0, 200); ls.set(ORD, memOrders); return o;
}
export const placeOrder = (i) => place(buildOrder, '/api/order', i);
export const placeBooking = (i) => place(buildBooking, '/api/booking', i);

export const admin = {
  state: () => (isLocal ? Promise.resolve({ configured: true, authed: true }) : call('/api/auth/state')),
  setup: (password) => send('POST', '/api/auth/setup', { password }),
  login: (password) => send('POST', '/api/auth/login', { password }),
  logout: () => send('POST', '/api/auth/logout', {}),
  password: (current, password) => send('POST', '/api/auth/password', { current, password }),
  async orders() { if (!isLocal) return (await call('/api/orders')).orders; memOrders = null; return localOrders(); },
  async setStatus(id, status) { if (!isLocal) return send('PATCH', `/api/orders/${id}`, { status }); localOrders().find((o) => o.id === id).status = status; ls.set(ORD, memOrders); },
  async removeOrder(id) { if (!isLocal) return call(`/api/orders/${id}`, { method: 'DELETE' }); memOrders = localOrders().filter((o) => o.id !== id); ls.set(ORD, memOrders); },
  async photo(blob) {
    if (!isLocal) return (await call('/api/photo', { method: 'POST', body: blob, headers: { 'content-type': blob.type } })).url;
    return new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
  },
  reset() { memory = memOrders = null; try { localStorage.removeItem(KEY); localStorage.removeItem(ORD); } catch {} },
};
