import { loadSite, placeOrder, placeBooking, isLocal } from './api.js';
import { money, sizeLabel, openState, local, plural, esc, digits, waText, niceDate, DAYS, MODES } from './core.js';
import { mountPiala } from './piala.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mem = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const icon = (n) => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;

let data, S, mode, cart = mem.get('chaiyn-cart', []), me = mem.get('chaiyn-me', {});
const item = (id) => data.items.find((i) => i.id === id && !i.hidden);
const lineSum = (l) => { const it = item(l.id), z = it?.sizes.find((s) => s.id === l.size); return z ? (z.price + (it.extras || []).filter((e) => l.extras.includes(e.id)).reduce((a, e) => a + e.price, 0)) * l.qty : 0; };
const cartSum = () => cart.reduce((a, l) => a + lineSum(l), 0);
const cartQty = () => cart.reduce((a, l) => a + l.qty, 0);
const waLink = (text) => `https://wa.me/${digits(S.whatsapp)}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
const mapLink = (a) => a.map || `https://2gis.kg/search/${encodeURIComponent(a.address)}`;
const plate = (it, extra = '') => `<span class="plate ${it.photo ? '' : 'none'}" ${extra}>${it.photo ? `<img src="${esc(it.photo)}" alt="" width="320" height="320" loading="lazy" decoding="async">` : ''}</span>`;

/* пиала не ждёт меню */
mountPiala($('#piala'), { onReady() { $('#answer').classList.add('on'); setTimeout(() => $('#hint').classList.add('on'), 1600); } });
$('#piala').addEventListener('stirred', () => { $('#hint').classList.add('off'); }, { once: true });

boot();
async function boot() {
  try { data = await loadSite(); }
  catch { $('#list').innerHTML = '<div class="loading"><p>Меню не загрузилось. Проверьте интернет.</p><button class="btn ghost" id="again" style="margin-top:14px">Загрузить ещё раз</button></div>'; $('#again').onclick = boot; return; }
  S = data.settings;
  cart = cart.filter((l) => { const it = item(l.id); return it && !it.stop && it.sizes.some((s) => s.id === l.size); });
  const on = Object.keys(MODES).filter((m) => S[m]?.on);
  mode = on.includes(me.mode) ? me.mode : on[0];
  head(); modes(); menu(); promo(); ways(); where(); bar();
}

function head() {
  $$('[data-name]').forEach((e) => { e.textContent = S.name; });
  document.title = `${S.name} Кафе с доставкой и самовывозом`;
  $('#answer').innerHTML = [...S.answer].map((c, i) => `<span style="--i:${i}">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('');
  $('#answer').setAttribute('aria-label', S.answer); $('#intro').textContent = S.intro;
  $('#notice').hidden = !(S.notice.on && S.notice.text); $('#notice').textContent = S.notice.text;
  const st = openState(S.hours); $('#state').textContent = st.text; $('#state').classList.toggle('open', st.open);
  $('#heroWa').hidden = !S.whatsapp; if (S.whatsapp) $('#heroWa').href = waLink('Здравствуйте! Хочу сделать заказ.');
  const ig = S.instagram && `https://www.instagram.com/${S.instagram}`, tel = S.phone && `tel:+${digits(S.phone)}`;
  $('#toplinks').innerHTML = [ig && ['ig', ig, 'Instagram'], S.whatsapp && ['wa', waLink(), 'WhatsApp'], tel && ['tel', tel, 'Позвонить']].filter(Boolean).map(([i, h, t]) => `<a href="${h}" ${i === 'tel' ? '' : 'target="_blank" rel="noopener"'} aria-label="${t}">${icon(i)}</a>`).join('');
  $('#links').innerHTML = [tel && ['tel', tel, S.phone], S.whatsapp && ['wa', waLink(), 'WhatsApp'], ig && ['ig', ig, 'Instagram']].filter(Boolean).map(([i, h, t]) => `<a href="${h}" ${i === 'tel' ? '' : 'target="_blank" rel="noopener"'}>${icon(i)}<span>${esc(t)}</span></a>`).join('');
}

function modeSwitch(box, onPick) {
  const on = Object.keys(MODES).filter((m) => S[m]?.on);
  box.style.setProperty('--n', on.length); box.style.setProperty('--k', Math.max(on.indexOf(mode), 0));
  if (!box.children.length) box.innerHTML = `<i></i>${on.map((m) => `<button type="button" role="radio" data-m="${m}">${MODES[m]}</button>`).join('')}`;
  $$('button', box).forEach((b) => { b.setAttribute('aria-checked', b.dataset.m === mode); b.onclick = () => { mode = b.dataset.m; me.mode = mode; mem.set('chaiyn-me', me); onPick(); }; });
}
function modeText() {
  const d = S.delivery, a = S.addresses[0]?.address || '';
  if (mode === 'delivery') return `Привезём за ${d.time}. Доставка ${d.price ? money(d.price) : 'бесплатная'}${d.price && d.freeFrom ? `, а от ${money(d.freeFrom)} бесплатно` : ''}.`;
  if (mode === 'pickup') return `Соберём за ${S.pickup.time}. ${S.addresses.length > 1 ? 'Адрес выберете в корзине.' : a}`;
  return 'Закажите заранее, и еда будет готова к вашему приходу.';
}
function modes() { modeSwitch($('#modes'), modes); $('#modeNote').textContent = S.paused ? 'Сейчас не принимаем заказы на сайте. Позвоните нам, подскажем.' : modeText(); if ($('#cart').open) renderCart(); }

function menu() {
  const cats = data.categories.filter((c) => !c.hidden && data.items.some((i) => i.cat === c.id && !i.hidden));
  $('#catsIn').innerHTML = cats.map((c) => `<a href="#cat-${c.id}">${esc(c.name)}</a>`).join('') + '<span class="bar"></span>';
  $('#list').innerHTML = cats.length ? cats.map((c) => `<section class="cat" id="cat-${c.id}"><h3>${esc(c.name)}</h3><div class="rows">${data.items.filter((i) => i.cat === c.id && !i.hidden).map(row).join('')}</div></section>`).join('') : '<p class="loading">Меню скоро появится.</p>';
  $$('.dish').forEach((el) => {
    const it = item(el.dataset.id);
    $('.d-name', el).onclick = () => openDish(it, $('.plate', el));
    const add = $('.add', el); if (add) add.onclick = () => (it.sizes.length > 1 || cart.some((l) => l.id === it.id) ? openDish(it, $('.plate', el)) : (put(it, it.sizes[0].id, [], 1), fly($('.plate img', el))));
  });
  counts(); spy(cats);
}
const sizesShort = (z) => { const u = z[0].unit; return z.every((s) => s.amount && s.unit === u) ? `${z.map((s) => esc(s.amount)).join('/')}&nbsp;${esc(u)}` : z.map((s) => (s.amount ? `${esc(s.amount)}&nbsp;${esc(s.unit)}` : esc(s.name))).join(' / '); };
function row(i) {
  const z = i.sizes[0], many = i.sizes.length > 1;
  return `<article class="dish ${i.stop ? 'stop' : ''}" data-id="${i.id}">${plate(i)}<div><div class="d-top"><button class="d-name">${esc(i.name)}</button>${i.tag ? `<span class="tag">${esc(i.tag)}</span>` : ''}</div><p class="d-desc">${esc(i.desc)}</p><div class="d-foot"><span class="d-price">${many ? 'от ' : ''}${money(Math.min(...i.sizes.map((s) => s.price)))}</span><span class="d-size">${many ? sizesShort(i.sizes) : esc(sizeLabel(z))}</span>${i.stop ? '<span class="stopnote">Закончилось</span>' : `<button class="add" aria-label="Добавить: ${esc(i.name)}">${icon('plus')}</button>`}</div></div></article>`;
}
function counts() {
  $$('.dish').forEach((el) => { const n = cart.filter((l) => l.id === el.dataset.id).reduce((a, l) => a + l.qty, 0), b = $('.add', el); if (!b) return; b.classList.toggle('has', n > 0); b.innerHTML = n ? n : icon('plus'); });
}
function spy(cats) {
  const box = $('#catsIn'), bar = $('.bar', box), links = $$('a', box); let cur = -1;
  const set = (k) => { if (k === cur || !links[k]) return; cur = k; links.forEach((a, i) => a.classList.toggle('on', i === k)); const a = links[k]; bar.style.transform = `translateX(${a.offsetLeft}px) scaleX(${a.offsetWidth})`; box.scrollTo({ left: a.offsetLeft - box.clientWidth / 2 + a.offsetWidth / 2, behavior: calm ? 'auto' : 'smooth' }); };
  const calc = () => { let k = 0; cats.forEach((c, i) => { if ($(`#cat-${c.id}`)?.getBoundingClientRect().top < innerHeight * 0.38) k = i; }); set(k); };
  let t; addEventListener('scroll', () => { t ||= requestAnimationFrame(() => { t = 0; calc(); }); }, { passive: true });
  calc(); document.fonts?.ready.then(() => { cur = -1; calc(); });
}

function promo() {
  const p = S.promo, it = item(p.itemId), el = $('#promo'); el.hidden = !(p.on && p.title); if (el.hidden) return;
  el.innerHTML = `${p.photo ? `<figure><img src="${esc(p.photo)}" alt="" loading="lazy"></figure>` : ''}<div class="promo-t"><h2>${esc(p.title)}</h2><p>${esc(p.text)}</p>${it && !it.stop ? `<button class="btn white">${esc(it.name)}, ${it.sizes.length > 1 ? 'от ' : ''}${money(Math.min(...it.sizes.map((s) => s.price)))}</button>` : ''}</div>`;
  const b = $('.btn', el); if (b) b.onclick = () => openDish(it);
}
function ways() {
  const d = S.delivery, out = [];
  if (d.on) out.push(`<div class="way"><h3>Доставка</h3><dl><dt>Время</dt><dd>${esc(d.time)}</dd><dt>Цена</dt><dd>${d.price ? money(d.price) : 'Бесплатно'}</dd>${d.price && d.freeFrom ? `<dt>Бесплатно</dt><dd>от ${money(d.freeFrom)}</dd>` : ''}${d.min ? `<dt>Минимум</dt><dd>${money(d.min)}</dd>` : ''}</dl><p>${esc(d.area)}</p></div>`);
  if (S.pickup.on) out.push(`<div class="way"><h3>Самовывоз</h3><dl><dt>Готовим</dt><dd>${esc(S.pickup.time)}</dd></dl><p>Закажите на сайте, приезжайте к готовому. Ждать в очереди не нужно.</p>${S.addresses[0] ? `<a class="btn ghost" href="${esc(mapLink(S.addresses[0]))}" target="_blank" rel="noopener">${icon('pin')}Маршрут</a>` : ''}</div>`);
  if (S.booking.on) out.push('<div class="way"><h3>Стол в кафе</h3><p>Забронируйте время, а еду можно выбрать на месте или заказать заранее.</p><button class="btn ghost" id="bookBtn">Забронировать стол</button></div>');
  $('#receive').hidden = !out.length; $('#ways').style.setProperty('--n', out.length); $('#ways').innerHTML = out.join(''); if ($('#bookBtn')) $('#bookBtn').onclick = openBook;
}
function where() {
  $('#places').innerHTML = S.addresses.map((a) => `<div class="place"><b>${esc(a.title || a.address)}</b>${a.title ? `<p>${esc(a.address)}</p>` : ''}<div class="maps"><a href="${esc(mapLink(a))}" target="_blank" rel="noopener">${a.map ? 'Открыть карту' : '2ГИС'}</a><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a.address)}" target="_blank" rel="noopener">Google Карты</a></div></div>`).join('');
  const t = local().day; $('#hours tbody').innerHTML = S.hours.map((h, i) => `<tr class="${i === t ? 'now' : ''}"><th scope="row">${DAYS[i]}</th><td>${h.off ? 'Выходной' : `${h.open}–${h.close}`}</td></tr>`).join('');
}

/* корзина */
function save() { mem.set('chaiyn-cart', cart); counts(); bar(); }
function put(it, size, extras, qty) {
  const key = [...extras].sort().join(), l = cart.find((x) => x.id === it.id && x.size === size && [...x.extras].sort().join() === key);
  if (l) l.qty = Math.min(l.qty + qty, 50); else cart.push({ id: it.id, size, extras, qty }); save();
}
let shown = 0, tick;
function bar() {
  const b = $('#cartbar'), n = cartQty(), to = cartSum(); b.hidden = !n; if (!n) { shown = 0; return; }
  if (+$('#cbN').textContent !== n && !calm) $('#cbN').animate([{ scale: 1 }, { scale: 1.35 }, { scale: 1 }], { duration: 380, delay: 260, easing: 'ease-out' });
  $('#cbN').textContent = n; b.setAttribute('aria-label', `Корзина: ${n} ${plural(n, 'позиция', 'позиции', 'позиций')}, ${money(to)}`);
  cancelAnimationFrame(tick); const from = shown, t0 = performance.now(); shown = to;
  const step = (t) => { const k = calm ? 1 : Math.min((t - t0) / 420, 1); $('#cbS').textContent = money(from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1) tick = requestAnimationFrame(step); }; step(t0);
}
$('#cartbar').onclick = () => { renderCart(); openSheet($('#cart')); };

function fly(img) {
  if (!img || calm) return; const a = img.getBoundingClientRect(), b = $('#cbN').getBoundingClientRect(), c = img.cloneNode(); c.className = 'fly'; c.removeAttribute('loading');
  const s = Math.min(a.width, 150); Object.assign(c.style, { left: `${a.left + (a.width - s) / 2}px`, top: `${a.top + (a.height - s) / 2}px`, width: `${s}px`, height: `${s}px` });
  ($('dialog[open]') || document.body).append(c); if (c.parentNode !== document.body) document.body.append(c);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = Math.min(b.top, innerHeight - 40) + b.height / 2 - (a.top + a.height / 2);
  c.animate([{ transform: 'none' }, { transform: `translate(${dx * 0.35}px,${Math.min(dy * 0.1, 0) - 70}px) rotate(120deg) scale(.8)`, offset: 0.4 }, { transform: `translate(${dx}px,${dy}px) rotate(330deg) scale(.16)`, opacity: 0.9 }], { duration: 640, easing: 'cubic-bezier(.45,.1,.6,1)' }).onfinish = () => c.remove();
}

/* шторки: кнопка «назад» на телефоне закрывает шторку, а не сайт */
function openSheet(d) { if (!d.open) { d.showModal(); d.scrollTop = 0; document.documentElement.style.overflow = 'hidden'; try { history.pushState({ sheet: 1 }, ''); } catch {} } }
function closeSheet(d, back = true) { if (!d.open) return; d.close(); document.documentElement.style.overflow = ''; if (back && history.state?.sheet) try { history.back(); } catch {} }
addEventListener('popstate', () => $$('dialog[open]').forEach((d) => closeSheet(d, false)));
$$('dialog').forEach((d) => { d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) closeSheet(d); }); d.addEventListener('cancel', (e) => { e.preventDefault(); closeSheet(d); }); });
const xBtn = `<div class="x"><button data-close aria-label="Закрыть">${icon('x')}</button></div>`;

function openDish(it, from) {
  const d = $('#sheet'); let size = it.sizes[0].id, qty = 1; const ex = new Set();
  d.setAttribute('aria-label', it.name);
  d.innerHTML = `${xBtn}<div class="sh-top">${plate(it)}</div><div class="sh-body"><h2>${esc(it.name)}</h2>${it.tag ? `<span class="tag" style="margin:8px 0 0">${esc(it.tag)}</span>` : ''}<p class="desc">${esc(it.desc)}</p>${it.kcal ? `<p class="kcal">${it.kcal} ккал в порции</p>` : ''}
    <fieldset class="opts"><legend>${it.sizes.length > 1 ? 'Выберите объём' : 'Порция'}</legend>${it.sizes.map((s, i) => `<label class="opt"><input type="radio" name="size" value="${esc(s.id)}" ${i ? '' : 'checked'}>${esc(sizeLabel(s)) || 'Обычная'}<b>${money(s.price)}</b></label>`).join('')}</fieldset>
    ${it.extras?.length ? `<fieldset class="opts"><legend>Добавить</legend>${it.extras.map((e) => `<label class="opt"><input type="checkbox" value="${esc(e.id)}">${esc(e.name)}<b>+${money(e.price)}</b></label>`).join('')}</fieldset>` : ''}</div>
    <div class="buy">${it.stop ? '<button class="btn main" disabled style="justify-content:center">Закончилось</button>' : `<div class="qty"><button data-q="-1" aria-label="Меньше">${icon('minus')}</button><span aria-live="polite">1</span><button data-q="1" aria-label="Больше">${icon('plus')}</button></div><button class="btn main" id="put"><span>В корзину</span><span id="putS"></span></button>`}</div>`;
  if (/[а-я]/i.test(it.sizes[0].unit) && !/л$/.test(it.sizes[0].unit) && it.sizes.length > 1) $('legend', d).textContent = 'Выберите порцию';
  const upd = () => { const p = $('#putS'); if (!p) return; const z = it.sizes.find((s) => s.id === size); p.textContent = money((z.price + (it.extras || []).filter((e) => ex.has(e.id)).reduce((a, e) => a + e.price, 0)) * qty); $('.qty span', d).textContent = qty; };
  $$('input', d).forEach((i) => { i.onchange = () => { if (i.type === 'radio') size = i.value; else i.checked ? ex.add(i.value) : ex.delete(i.value); upd(); }; });
  $$('[data-q]', d).forEach((b) => { b.onclick = () => { qty = Math.min(Math.max(qty + +b.dataset.q, 1), 50); upd(); }; });
  if ($('#put')) $('#put').onclick = () => { const im = $('.sh-top img', d); put(it, size, [...ex], qty); closeSheet(d); requestAnimationFrame(() => fly(im)); };
  upd();
  const big = $('.sh-top .plate', d);
  if (from && document.startViewTransition && !calm) { from.style.viewTransitionName = 'plate'; const vt = document.startViewTransition(() => { from.style.viewTransitionName = ''; openSheet(d); big.style.viewTransitionName = 'plate'; }), end = () => { big.style.viewTransitionName = ''; }; vt.ready.catch(() => {}); vt.finished.then(end, end); }
  else openSheet(d);
}

function renderCart() {
  const d = $('#cart');
  if (!cart.length) { d.innerHTML = `${xBtn}<div class="pad"><h2>Корзина пустая</h2><p class="muted" style="margin:10px 0 20px">Выберите что-нибудь из меню, и заказ соберётся здесь.</p><button class="btn main wide" data-close>Открыть меню</button></div>`; return; }
  const st = openState(S.hours), sum = cartSum(), dl = S.delivery, fee = mode === 'delivery' && !(dl.freeFrom && sum >= dl.freeFrom) ? dl.price : 0, lack = mode === 'delivery' ? dl.min - sum : 0, old = $('form', d) && Object.fromEntries(new FormData($('form', d)));
  Object.assign(me, old || {}); const v = (k) => esc(me[k] ?? ''), top = d.scrollTop;
  d.innerHTML = `${xBtn}<div class="pad"><h2>Корзина</h2>
    <div id="lines">${cart.map((l, i) => { const it = item(l.id), z = it.sizes.find((s) => s.id === l.size), e = it.extras.filter((x) => l.extras.includes(x.id)).map((x) => x.name); return `<div class="ln">${plate(it)}<div><b>${esc(it.name)}</b><small>${esc([sizeLabel(z), ...e].filter(Boolean).join(' + '))}</small><div class="ln-f"><div class="qty sm"><button data-i="${i}" data-d="-1" aria-label="Меньше: ${esc(it.name)}">${icon('minus')}</button><span>${l.qty}</span><button data-i="${i}" data-d="1" aria-label="Больше: ${esc(it.name)}">${icon('plus')}</button></div><span>${money(lineSum(l))}</span></div></div></div>`; }).join('')}</div>
    <form class="form" novalidate><div class="modes" role="radiogroup" aria-label="Как получить заказ"></div><p class="muted">${esc(modeText())}</p>
      ${mode === 'delivery' ? `<label class="f"><span>Адрес</span><input name="address" value="${v('address')}" autocomplete="street-address" placeholder="Улица, дом, квартира"></label>` : S.addresses.length > 1 ? `<label class="f"><span>Где забрать</span><select name="branch">${S.addresses.map((a) => `<option value="${a.id}" ${me.branch === a.id ? 'selected' : ''}>${esc(a.address)}</option>`).join('')}</select></label>` : ''}
      <div class="two"><label class="f"><span>Имя</span><input name="name" value="${v('name')}" autocomplete="given-name"></label><label class="f"><span>Телефон</span><input name="phone" type="tel" inputmode="tel" value="${v('phone')}" autocomplete="tel" placeholder="0700 123 456"></label></div>
      <div class="two"><label class="f"><span>Когда</span><select name="when">${times(st).map((t) => `<option ${me.when === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label class="f"><span>Оплата</span><select name="pay">${S.payments.map((p) => `<option ${me.pay === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></label></div>
      <label class="f"><span>Комментарий</span><textarea name="comment" placeholder="Например: без лука, домофон не работает">${v('comment')}</textarea></label>
      <div class="sum"><span>Еда</span><span>${money(sum)}</span>${mode === 'delivery' ? `<span>Доставка</span><span>${fee ? money(fee) : 'Бесплатно'}</span>` : ''}<span class="t">Итого</span><span class="t">${money(sum + fee)}</span></div>
      ${!st.open ? `<p class="muted">Сейчас закрыто. Заказ примем и начнём готовить после открытия ${st.next}.</p>` : ''}
      <p class="err" role="alert">${lack > 0 ? `Доставка от ${money(dl.min)}. Добавьте ещё на ${money(lack)}.` : ''}</p>
      <button class="btn main wide" ${lack > 0 || S.paused ? 'disabled' : ''}>${S.paused ? 'Заказы на паузе' : 'Оформить заказ'}</button></form></div>`;
  d.scrollTop = top; modeSwitch($('.modes', d), modes);
  $$('[data-i]', d).forEach((b) => { b.onclick = () => { const l = cart[b.dataset.i]; l.qty += +b.dataset.d; if (l.qty < 1) cart.splice(b.dataset.i, 1); save(); renderCart(); }; });
  $('form', d).onsubmit = (e) => { e.preventDefault(); submit(d, e.target, (f) => placeOrder({ ...f, mode, items: cart }), (o) => { cart = []; save(); done(d, o, isLocal ? `Заказ № ${o.num} собран` : `Заказ № ${o.num} принят`, isLocal ? 'Отправьте его в WhatsApp, чтобы кафе начало готовить.' : 'Кафе уже видит его. Отправьте заказ в WhatsApp, чтобы быстрее подтвердили.'); }); };
}
function times(st) {
  const out = [st.open ? 'Поскорее' : 'К открытию'], { min, day } = local(), h = S.hours[day]; if (h.off) return out;
  const m = (t) => +t.slice(0, 2) * 60 + +t.slice(3); let end = m(h.close); if (end <= m(h.open)) end += 1440;
  for (let t = Math.ceil((Math.max(min, m(h.open)) + 40) / 30) * 30; t <= end - 30 && out.length < 24; t += 30) out.push(`К ${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`); return out;
}
async function submit(d, form, run, ok) {
  const f = Object.fromEntries(new FormData(form)), btn = $('button.wide', form), err = $('.err', form), label = btn.textContent;
  $$('.bad', form).forEach((x) => x.classList.remove('bad')); err.textContent = ''; btn.disabled = true; btn.textContent = 'Отправляем';
  for (const k of ['name', 'phone', 'address', 'pay', 'branch']) if (f[k] !== undefined) me[k] = f[k]; mem.set('chaiyn-me', me);
  try { ok(await run(f)); } catch (e) { btn.disabled = false; btn.textContent = label; err.textContent = e.message; const x = e.field && $(`[name=${e.field}]`, form); if (x) { x.closest('.f').classList.add('bad'); x.focus(); } else err.scrollIntoView({ block: 'center' }); }
}
function done(d, o, title, text) {
  d.innerHTML = `${xBtn}<div class="done"><svg class="big" viewBox="0 0 120 60" aria-hidden="true"><path class="o1" d="M60 52c17 2 31-12 26-26-4-10-19-9-20 1-.5 7 8 9 10 3 4 9-6 16-16 22Zm0 0c-17 2-31-12-26-26 4-10 19-9 20 1 .5 7-8 9-10 3-4 9 6 16 16 22Z"/></svg><h2>${title}</h2><p>${S.whatsapp ? text : 'Кафе уже видит его и скоро перезвонит.'}</p>${S.whatsapp ? `<a class="btn wa wide" href="${waLink(waText(o))}" target="_blank" rel="noopener">${icon('wa')}Отправить в WhatsApp</a>` : ''}<button class="btn ghost wide" data-close>Готово</button></div>`; d.scrollTop = 0;
}
function openBook() {
  const d = $('#book'), t = local();
  d.innerHTML = `${xBtn}<div class="pad"><h2>Забронировать стол</h2><form class="form" novalidate>${S.addresses.length > 1 ? `<label class="f"><span>Кафе</span><select name="branch">${S.addresses.map((a) => `<option value="${a.id}">${esc(a.address)}</option>`).join('')}</select></label>` : ''}
    <div class="two"><label class="f"><span>Дата</span><input type="date" name="date" min="${t.date}" value="${t.date}"></label><label class="f"><span>Время</span><input type="time" name="time" value="19:00" step="900"></label></div>
    <label class="f"><span>Сколько гостей</span><input type="number" inputmode="numeric" name="guests" min="1" max="${S.booking.maxGuests}" value="2"></label>
    <div class="two"><label class="f"><span>Имя</span><input name="name" value="${esc(me.name ?? '')}" autocomplete="given-name"></label><label class="f"><span>Телефон</span><input name="phone" type="tel" inputmode="tel" value="${esc(me.phone ?? '')}" autocomplete="tel" placeholder="0700 123 456"></label></div>
    <label class="f"><span>Пожелания</span><textarea name="comment" placeholder="Например: детский стул, у окна"></textarea></label><p class="err" role="alert"></p><button class="btn main wide">Забронировать</button></form></div>`;
  $('form', d).onsubmit = (e) => { e.preventDefault(); submit(d, e.target, placeBooking, (o) => done(d, o, isLocal ? 'Заявка готова' : 'Заявка отправлена', `${niceDate(o.date)}, ${o.time}, гостей: ${o.guests}. Напишите в WhatsApp, чтобы кафе подтвердило бронь.`)); };
  openSheet(d);
}
