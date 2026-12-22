// Общая логика: одинаковая на сайте, в админке и на сервере.
export const UNITS = ['мл', 'л', 'мг', 'г', 'кг', 'шт', 'порц.'];
export const TAGS = ['', 'хит', 'новинка', 'острое', 'без мяса'];
export const DAYS = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
export const MODES = { delivery: 'Доставка', pickup: 'Самовывоз', hall: 'В зале' };
export const STATUS = { new: 'Новый', cooking: 'Готовится', ready: 'Готов', road: 'В пути', done: 'Выполнен', cancel: 'Отменён' };

export const money = (n) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u00a0')}\u00a0сом`;
export const plural = (n, a, b, c) => { const d = n % 10, h = n % 100; return d === 1 && h !== 11 ? a : d > 1 && d < 5 && (h < 12 || h > 14) ? b : c; };
export const sizeLabel = (s) => [s.name, s.amount ? `${s.amount}\u00a0${s.unit}` : ''].filter(Boolean).join(', ');
export const digits = (v) => String(v ?? '').replace(/\D/g, '');
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const uid = () => Math.random().toString(36).slice(2, 8);

/** Местное время кафе (Кыргызстан, UTC+6). */
export function local(ts = Date.now()) {
  const d = new Date(ts + 6 * 3600e3);
  return { day: (d.getUTCDay() + 6) % 7, min: d.getUTCHours() * 60 + d.getUTCMinutes(), date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 16) };
}
const toMin = (t) => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + m; };

export function openState(hours, ts = Date.now()) {
  const { day, min } = local(ts);
  const span = (h) => { const a = toMin(h.open); let b = toMin(h.close); if (b <= a) b += 1440; return [a, b]; };
  const y = hours[(day + 6) % 7];
  if (!y.off && span(y)[1] > 1440 && min < span(y)[1] - 1440) return { open: true, text: `Открыто до ${y.close}` };
  const t = hours[day];
  if (!t.off) {
    const [a, b] = span(t);
    if (min >= a && min < b) return { open: true, text: `Открыто до ${t.close}` };
    if (min < a) return { open: false, text: `Закрыто, откроемся в ${t.open}`, next: `в ${t.open}` };
  }
  for (let i = 1; i <= 7; i++) {
    const h = hours[(day + i) % 7];
    if (h.off) continue;
    const when = i === 1 ? 'завтра' : ['в понедельник', 'во вторник', 'в среду', 'в четверг', 'в пятницу', 'в субботу', 'в воскресенье'][(day + i) % 7];
    return { open: false, text: `Закрыто, откроемся ${when} в ${h.open}`, next: `${when} в ${h.open}` };
  }
  return { open: false, text: 'Закрыто', next: '' };
}

const cut = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, n);
const num = (v, max = 1e6) => { const n = Math.round(Number(String(v ?? '').replace(',', '.'))); return Number.isFinite(n) ? Math.min(Math.max(n, 0), max) : 0; };
const linePrice = (l) => (l.price + l.extras.reduce((a, e) => a + e.price, 0)) * l.qty;

/** Пересчитывает заказ по меню. Цены из браузера не берём. */
export function buildOrder(data, input, ts = Date.now()) {
  const st = data.settings, fail = (error, field) => ({ ok: false, error, field });
  if (st.paused) return fail('Сейчас не принимаем заказы на сайте. Позвоните нам.');
  const mode = input.mode;
  if (!MODES[mode] || !st[mode]?.on) return fail('Выберите, как получить заказ.');
  const lines = [];
  for (const l of (Array.isArray(input.items) ? input.items : []).slice(0, 60)) {
    const item = data.items.find((i) => i.id === l.id && !i.hidden);
    const size = item?.sizes.find((s) => s.id === l.size);
    if (!item || !size) return fail('Меню обновилось. Проверьте корзину ещё раз.');
    if (item.stop) return fail(`«${item.name}» закончилось. Уберите из корзины.`);
    const extras = (item.extras || []).filter((e) => (l.extras || []).includes(e.id)).map((e) => ({ name: e.name, price: e.price }));
    lines.push({ name: item.name, size: sizeLabel(size), price: size.price, qty: Math.min(Math.max(num(l.qty), 1), 50), extras });
  }
  if (!lines.length) return fail('Корзина пустая.');
  const sum = lines.reduce((a, l) => a + linePrice(l), 0);
  const d = st.delivery;
  if (mode === 'delivery' && sum < d.min) return fail(`Доставка от ${money(d.min)}. Добавьте ещё на ${money(d.min - sum)}.`);
  const fee = mode === 'delivery' && !(d.freeFrom && sum >= d.freeFrom) ? d.price : 0;
  const name = cut(input.name, 60), phone = cut(input.phone, 24), address = cut(input.address, 200);
  if (mode === 'delivery' && address.length < 4) return fail('Напишите адрес доставки.', 'address');
  if (!name) return fail('Напишите имя.', 'name');
  if (digits(phone).length < 9) return fail('Проверьте номер телефона.', 'phone');
  const branch = st.addresses.find((a) => a.id === input.branch) || st.addresses[0];
  return { ok: true, order: {
    type: 'order', ts, num: 1000 + Math.floor(ts / 1000) % 9000, status: 'new', mode, lines, sum, fee, total: sum + fee,
    name, phone, address: mode === 'delivery' ? address : '', branch: branch?.address || '',
    when: cut(input.when, 40) || 'Поскорее', pay: st.payments.includes(input.pay) ? input.pay : st.payments[0] || '', comment: cut(input.comment, 300),
  } };
}

export function buildBooking(data, input, ts = Date.now()) {
  const fail = (error, field) => ({ ok: false, error, field }), b = data.settings.booking;
  if (!b?.on) return fail('Бронь на сайте выключена. Позвоните нам.');
  const name = cut(input.name, 60), phone = cut(input.phone, 24), date = cut(input.date, 10), time = cut(input.time, 5), guests = num(input.guests, 500);
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || date < local(ts).date) return fail('Выберите дату.', 'date');
  if (!/^\d\d:\d\d$/.test(time)) return fail('Выберите время.', 'time');
  if (!guests || guests > b.maxGuests) return fail(`Бронируем от 1 до ${b.maxGuests} гостей. Если вас больше, позвоните.`, 'guests');
  if (!name) return fail('Напишите имя.', 'name');
  if (digits(phone).length < 9) return fail('Проверьте номер телефона.', 'phone');
  const branch = data.settings.addresses.find((a) => a.id === input.branch) || data.settings.addresses[0];
  return { ok: true, order: { type: 'booking', ts, num: 1000 + Math.floor(ts / 1000) % 9000, status: 'new', name, phone, date, time, guests, branch: branch?.address || '', comment: cut(input.comment, 300) } };
}

export const niceDate = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'][m - 1]}`; };

export function waText(o) {
  if (o.type === 'booking') return [`Бронь стола № ${o.num}`, `${niceDate(o.date)}, ${o.time}`, `Гостей: ${o.guests}`, o.branch, '', `${o.name}, ${o.phone}`, o.comment].filter((x, i) => x || i === 4).join('\n').trim();
  return [
    `Заказ № ${o.num}`, `${MODES[o.mode]}, ${o.when.toLowerCase()}`, '',
    ...o.lines.map((l) => `${l.qty} × ${l.name} (${l.size})${l.extras.length ? ` + ${l.extras.map((e) => e.name).join(', ')}` : ''}: ${money(linePrice(l))}`),
    '', o.mode === 'delivery' ? `Доставка: ${o.fee ? money(o.fee) : 'бесплатно'}` : null, `Итого: ${money(o.total)}`, `Оплата: ${o.pay}`, '',
    `${o.name}, ${o.phone}`, o.address ? `Адрес: ${o.address}` : `Забрать: ${o.branch}`, o.comment ? `Комментарий: ${o.comment}` : null,
  ].filter((x) => x !== null).join('\n');
}

/** Проверка данных из админки перед записью. */
export function cleanData(d) {
  const s = d.settings || {}, on = (v) => v === true, time = (t, f) => (/^\d\d:\d\d$/.test(t) ? t : f);
  const id = (v) => (/^[\w-]{1,40}$/.test(v) ? v : uid());
  const url = (v) => { v = cut(v, 400); return /^https:\/\//.test(v) ? v : ''; };
  const photo = (v) => { v = String(v || ''); return /^(assets\/img\/[\w-]+\.webp|\/api\/photo\/[\w-]+|data:image\/(jpeg|webp);base64,[\w+/=]+)$/.test(v) ? v : ''; };
  const cats = (d.categories || []).slice(0, 40).map((c) => ({ id: id(c.id), name: cut(c.name, 40) || 'Раздел', hidden: on(c.hidden) }));
  const items = (d.items || []).slice(0, 400).filter((i) => cats.some((c) => c.id === i.cat)).map((i) => {
    const seen = new Set();
    const uniq = (x) => { let k = String(x || '').replace(/[^\wа-яёөүңА-ЯЁ-]/gi, '').slice(0, 40) || uid(); while (seen.has(k)) k = uid(); seen.add(k); return k; };
    const sizes = (i.sizes || []).slice(0, 8).map((z) => ({ id: uniq(z.id), name: cut(z.name, 30), amount: cut(z.amount, 8).replace('.', ','), unit: UNITS.includes(z.unit) ? z.unit : 'г', price: num(z.price) }));
    seen.clear();
    return {
      id: id(i.id), cat: i.cat, name: cut(i.name, 60) || 'Без названия', desc: cut(i.desc, 300), photo: photo(i.photo), tag: TAGS.includes(i.tag) ? i.tag : '',
      kcal: num(i.kcal, 5000), stop: on(i.stop), hidden: on(i.hidden), sizes: sizes.length ? sizes : [{ id: uid(), name: '', amount: '', unit: 'г', price: 0 }],
      extras: (i.extras || []).slice(0, 12).filter((e) => cut(e.name, 40)).map((e) => ({ id: uniq(e.id), name: cut(e.name, 40), price: num(e.price) })),
    };
  });
  const dl = s.delivery || {}, pr = s.promo || {};
  return {
    rev: num(d.rev, 1e9),
    settings: {
      name: cut(s.name, 40) || 'Кафе', answer: cut(s.answer, 24), intro: cut(s.intro, 240), notice: { on: on(s.notice?.on), text: cut(s.notice?.text, 140) },
      phone: cut(s.phone, 24), whatsapp: digits(s.whatsapp).slice(0, 15), instagram: cut(s.instagram, 60).replace(/^.*instagram\.com\//, '').replace(/[^\w.]/g, ''),
      addresses: (s.addresses || []).slice(0, 10).map((a) => ({ id: id(a.id), title: cut(a.title, 40), address: cut(a.address, 120), map: url(a.map) })).filter((a) => a.address),
      hours: DAYS.map((_, i) => { const h = s.hours?.[i] || {}; return { open: time(h.open, '09:00'), close: time(h.close, '22:00'), off: on(h.off) }; }),
      delivery: { on: on(dl.on), price: num(dl.price), freeFrom: num(dl.freeFrom), min: num(dl.min), time: cut(dl.time, 30), area: cut(dl.area, 160) },
      pickup: { on: on(s.pickup?.on), time: cut(s.pickup?.time, 30) }, hall: { on: on(s.hall?.on) },
      booking: { on: on(s.booking?.on), maxGuests: num(s.booking?.maxGuests, 500) || 20 },
      payments: (s.payments || []).map((x) => cut(x, 40)).filter(Boolean).slice(0, 6), paused: on(s.paused),
      promo: { on: on(pr.on), title: cut(pr.title, 60), text: cut(pr.text, 240), itemId: cut(pr.itemId, 40), photo: photo(pr.photo) },
    },
    categories: cats, items,
  };
}
