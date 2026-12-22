import { loadSite, saveSite, admin, isLocal } from './api.js';
import { money, sizeLabel, esc, uid, digits, local, plural, niceDate, UNITS, TAGS, DAYS, MODES, STATUS } from './core.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], app = $('#app');
const clone = (v) => JSON.parse(JSON.stringify(v));
let data, orders = [], tab = 'orders', view = 'active', known = null, timer, sound = true;

const toast = (t, bad) => { const e = $('#toast'); e.textContent = t; try { e.hidePopover(); e.showPopover(); } catch {} e.className = 'toast'; e.offsetWidth; e.className = `toast on ${bad ? 'bad' : ''}`; clearTimeout(toast.t); toast.t = setTimeout(() => { e.className = 'toast'; }, bad ? 5000 : 2200); };
const sw = (name, label, on, r) => `<label class="sw ${r ? 'r' : ''}">${r ? `<span>${label}</span>` : ''}<input type="checkbox" name="${name}" ${on ? 'checked' : ''}>${r ? '' : `<span>${label}</span>`}</label>`;
const f = (name, label, v, attr = '', hint = '') => `<label class="f"><span>${label}</span><input name="${name}" value="${esc(v)}" ${attr}>${hint ? `<small>${hint}</small>` : ''}</label>`;
const area = (name, label, v, hint = '') => `<label class="f"><span>${label}</span><textarea name="${name}">${esc(v)}</textarea>${hint ? `<small>${hint}</small>` : ''}</label>`;
const plate = (src) => `<span class="plate">${src ? `<img src="${esc(src)}" alt="" loading="lazy">` : ''}</span>`;

async function commit(next, msg = 'Сохранено') {
  try { data = await saveSite(next); toast(msg); return true; }
  catch (e) { if (e.status === 401) { toast('Войдите ещё раз', true); start(); } else toast(e.message, true); return false; }
}

start();
async function start() {
  clearInterval(timer);
  try { data = await loadSite(); const st = await admin.state(); if (!st.authed) return login(!st.configured); } catch (e) { app.innerHTML = `<p class="wait">${esc(e.message)}</p>`; return; }
  shell();
}
function login(first) {
  app.innerHTML = `<div class="login"><form><h1>${esc(data.settings.name)}</h1><p>${first ? 'Первый вход. Придумайте пароль, с ним вы будете заходить в админку.' : 'Введите пароль от админки.'}</p><label class="f"><span>Пароль</span><input type="password" name="p" minlength="${first ? 8 : 1}" required autocomplete="${first ? 'new-password' : 'current-password'}">${first ? '<small style="color:#d9def7">Не короче 8 символов</small>' : ''}</label>${first ? '<label class="f"><span>Ещё раз</span><input type="password" name="p2" required autocomplete="new-password"></label>' : ''}<p class="err" role="alert"></p><button class="btn">${first ? 'Сохранить и войти' : 'Войти'}</button></form></div>`;
  $('form').onsubmit = async (e) => { e.preventDefault(); const v = new FormData(e.target), er = $('.err'), b = $('.btn'); er.textContent = '';
    if (first && v.get('p') !== v.get('p2')) { er.textContent = 'Пароли не совпадают.'; return; }
    b.disabled = true; try { await (first ? admin.setup : admin.login)(v.get('p')); shell(); } catch (x) { er.textContent = x.message; b.disabled = false; } };
}
function shell() {
  app.innerHTML = `<header class="head"><h1>${esc(data.settings.name)}</h1><a href="./" target="_blank" rel="noopener">Открыть сайт</a></header>
    ${isLocal ? '<div class="demo">Пробный режим: всё, что вы меняете, видно только в этом браузере. <button id="reset">Вернуть как было</button></div>' : ''}
    <nav class="tabs" aria-label="Разделы админки"><button data-t="orders">Заказы<em hidden></em></button><button data-t="menu">Меню</button><button data-t="cafe">Кафе</button></nav><main></main><dialog id="dlg"></dialog>`;
  $$('[data-t]').forEach((b) => { b.onclick = () => { tab = b.dataset.t; draw(); scrollTo(0, 0); }; });
  if ($('#reset')) $('#reset').onclick = () => { admin.reset(); location.reload(); };
  known = null; draw(); pull(); clearInterval(timer); timer = setInterval(() => { if (!document.hidden) pull(); }, isLocal ? 4000 : 20000);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && $('main')) pull(); });
function draw() { $$('[data-t]').forEach((b) => b.classList.toggle('on', b.dataset.t === tab)); ({ orders: drawOrders, menu: drawMenu, cafe: drawCafe })[tab](); }

/* ——— заказы ——— */
async function pull() {
  try { orders = await admin.orders(); } catch (e) { if (e.status === 401) { clearInterval(timer); start(); } return; }
  const fresh = known && orders.filter((o) => o.status === 'new' && !known.has(o.id)); known = new Set(orders.map((o) => o.id));
  if (fresh?.length) { ding(); toast(fresh.length > 1 ? `Новых заказов: ${fresh.length}` : `Новый ${fresh[0].type === 'booking' ? 'стол' : 'заказ'} № ${fresh[0].num}`); }
  const n = orders.filter((o) => o.status === 'new').length, em = $('.tabs em'); if (em) { em.hidden = !n; em.textContent = n; } document.title = n ? `(${n}) Админка кафе` : 'Админка кафе';
  if (tab === 'orders') drawOrders(fresh?.map((o) => o.id));
}
let ac; addEventListener('pointerdown', () => { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.(); }, { passive: true });
function ding() { if (!sound || !ac) return; [0, 0.18, 0.5, 0.68].forEach((t, i) => { const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t; o.frequency.value = i % 2 ? 1175 : 880; o.connect(g).connect(ac.destination); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.35, s + 0.01); g.gain.exponentialRampToValueAtTime(0.001, s + 0.5); o.start(s); o.stop(s + 0.55); }); }

const isLive = (o) => !['done', 'cancel'].includes(o.status);
const nextStep = (o) => (o.type === 'booking' ? { new: ['ready', 'Подтвердить бронь'], ready: ['done', 'Гости пришли'] } : { new: ['cooking', 'Взять в работу'], cooking: o.mode === 'delivery' ? ['road', 'Передать курьеру'] : ['ready', 'Заказ готов'], road: ['done', 'Доставлен'], ready: ['done', 'Выдан'] })[o.status];
const stName = (o) => (o.type === 'booking' && o.status === 'ready' ? 'Подтверждена' : o.type === 'booking' && o.status === 'new' ? 'Новая' : STATUS[o.status]);
const waTo = (p) => { let d = digits(p); if (d.length === 10 && d[0] === '0') d = `996${d.slice(1)}`; else if (d.length === 9) d = `996${d}`; return `https://wa.me/${d}`; };
function drawOrders(fresh = []) {
  const day = local().date, today = orders.filter((o) => o.type === 'order' && o.status !== 'cancel' && local(o.ts).date === day), list = orders.filter((o) => view === 'all' || isLive(o));
  $('main').innerHTML = `<div class="bar">${sw('open', data.settings.paused ? 'Заказы на паузе' : 'Принимаем заказы', !data.settings.paused)}<div class="seg"><button data-v="active" class="${view === 'active' ? 'on' : ''}">Активные</button><button data-v="all" class="${view === 'all' ? 'on' : ''}">Все</button></div></div>
    <div class="stat"><div><b>${today.length}</b><span class="muted">${plural(today.length, 'заказ', 'заказа', 'заказов')} сегодня</span></div><div><b>${money(today.reduce((a, o) => a + o.total, 0))}</b><span class="muted">сумма за день</span></div></div>
    ${list.length ? list.map((o) => card(o, fresh.includes(o.id))).join('') : `<div class="empty"><h3>${view === 'active' ? 'Активных заказов нет' : 'Заказов пока не было'}</h3><p class="muted">Новый заказ появится здесь сам, со звуком.</p><a class="btn ghost" href="./" target="_blank" rel="noopener">Сделать пробный заказ</a></div>`}
    ${sw('sound', 'Звук при новом заказе', sound)}`;
  $('[name=open]').onchange = async (e) => { const d = clone(data); d.settings.paused = !e.target.checked; await commit(d, e.target.checked ? 'Снова принимаем заказы' : 'Заказы на паузе'); drawOrders(); };
  $('[name=sound]').onchange = (e) => { sound = e.target.checked; if (sound) ding(); };
  $$('[data-v]').forEach((b) => { b.onclick = () => { view = b.dataset.v; drawOrders(); }; });
  $$('[data-s]').forEach((b) => { b.onclick = async () => { b.disabled = true; try { await admin.setStatus(b.dataset.o, b.dataset.s); const o = orders.find((x) => x.id === b.dataset.o); o.status = b.dataset.s; toast(`№ ${o.num}: ${stName(o).toLowerCase()}`); } catch (e) { toast(e.message, true); } pull(); }; });
}
function card(o, fresh) {
  const t = local(o.ts), n = nextStep(o), when = `${t.date === local().date ? '' : `${niceDate(t.date)}, `}${t.time}`;
  const head = `<div class="ord-h"><h3>№ ${o.num}</h3><span class="st ${o.status}">${stName(o)}</span><time>${when}</time></div>`;
  const body = o.type === 'booking' ? `<div class="who"><b>Бронь стола: ${niceDate(o.date)}, ${esc(o.time)}</b><span>Гостей: ${o.guests}</span><span class="muted">${esc(o.branch)}</span></div>`
    : `<div><b>${MODES[o.mode]}, ${esc(o.when.toLowerCase())}</b></div><ul>${o.lines.map((l) => `<li><b>${l.qty} ×</b><span>${esc(l.name)} <small>${esc(l.size)}${l.extras.length ? `, ${esc(l.extras.map((e) => e.name).join(', '))}` : ''}</small></span></li>`).join('')}</ul><div><b>${money(o.total)}</b> <span class="muted">${esc(o.pay)}${o.fee ? `, доставка ${money(o.fee)}` : ''}</span></div>`;
  return `<article class="ord ${fresh ? 'new' : ''}">${head}${body}<div class="who"><span>${esc(o.name)}, ${esc(o.phone)}</span>${o.address ? `<span>${esc(o.address)}</span>` : o.type === 'order' && data.settings.addresses.length > 1 ? `<span class="muted">${esc(o.branch)}</span>` : ''}${o.comment ? `<span><b>Комментарий:</b> ${esc(o.comment)}</span>` : ''}</div>
    <div class="acts">${n ? `<button class="btn main-b sm" data-o="${o.id}" data-s="${n[0]}">${n[1]}</button>` : ''}<a class="btn ghost sm" href="tel:${esc(o.phone.replace(/[^\d+]/g, ''))}">Позвонить</a><a class="btn ghost sm" href="${waTo(o.phone)}" target="_blank" rel="noopener">WhatsApp</a>${isLive(o) ? `<button class="btn danger sm" data-o="${o.id}" data-s="cancel">Отменить</button>` : ''}</div></article>`;
}

/* ——— меню ——— */
const upI = '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M12 18V6m-5.5 5.5L12 6l5.5 5.5"/></svg>', dnI = '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M12 6v12m-5.5-5.5L12 18l5.5-5.5"/></svg>';
function drawMenu() {
  $('main').innerHTML = `<div class="bar"><h2>Меню</h2><div class="row"><button class="btn ghost" id="cats">Разделы</button><button class="btn main-b" id="add">Добавить блюдо</button></div></div>
    ${data.categories.map((c) => { const l = data.items.filter((i) => i.cat === c.id); return `<div class="cat-h"><h3>${esc(c.name)}${c.hidden ? ' <small class="muted">(скрыт)</small>' : ''}</h3><button class="btn ghost sm" data-add="${c.id}" aria-label="Добавить в раздел ${esc(c.name)}">Добавить</button></div><div class="items">${l.map((i) => `<div class="it ${i.stop || i.hidden ? 'off' : ''}"><button data-e="${i.id}" aria-label="Изменить: ${esc(i.name)}">${plate(i.photo)}<span><b>${esc(i.name)}</b><small>${i.hidden ? 'Скрыто с сайта. ' : ''}${i.sizes.map((s) => `${esc(sizeLabel(s))}${sizeLabel(s) ? ': ' : ''}${money(s.price)}`).join('; ')}</small></span></button><label class="av"><input type="checkbox" data-stop="${i.id}" ${i.stop ? '' : 'checked'}>${i.stop ? 'Нет' : 'Есть'}</label></div>`).join('') || '<p class="muted" style="padding:10px 0">В разделе пока пусто.</p>'}</div>`; }).join('')}`;
  $('#cats').onclick = editCats; $('#add').onclick = () => editItem(null, data.categories[0]?.id);
  $$('[data-add]').forEach((b) => { b.onclick = () => editItem(null, b.dataset.add); }); $$('[data-e]').forEach((b) => { b.onclick = () => editItem(b.dataset.e); });
  $$('[data-stop]').forEach((c) => { c.onchange = async () => { const d = clone(data), i = d.items.find((x) => x.id === c.dataset.stop); i.stop = !c.checked; await commit(d, i.stop ? `${i.name}: закончилось` : `${i.name}: снова есть`); drawMenu(); }; });
}
function dialog(title, body, foot) {
  const d = $('#dlg'); d.innerHTML = `<form novalidate><div class="dh"><h2>${title}</h2><button type="button" class="btn ghost sm" data-x>Закрыть</button></div><div class="db">${body}</div><div class="df"><p class="err" role="alert"></p>${foot}</div></form>`;
  if (!d.open) d.showModal(); d.scrollTop = 0; $('[data-x]', d).onclick = () => d.close(); return d;
}
const szRow = (s = {}) => `<div class="sz"><label class="f nm"><span>Подпись, если нужна</span><input data-k="name" value="${esc(s.name)}" placeholder="Большая, Чайник, 1 шт"></label><label class="f"><span>Сколько</span><input data-k="amount" value="${esc(s.amount)}" inputmode="decimal" placeholder="0,5"></label><label class="f"><span>В чём</span><select data-k="unit">${UNITS.map((u) => `<option ${u === (s.unit || 'г') ? 'selected' : ''}>${u}</option>`).join('')}</select></label><label class="f"><span>Цена, сом</span><input data-k="price" value="${s.price ?? ''}" inputmode="numeric"></label><button type="button" class="del" aria-label="Убрать порцию">×</button><input type="hidden" data-k="id" value="${esc(s.id || uid())}"></div>`;
const exRow = (e = {}) => `<div class="ex"><input data-k="name" value="${esc(e.name)}" placeholder="Лимон, 10 г" aria-label="Что добавить"><input data-k="price" value="${e.price ?? ''}" inputmode="numeric" placeholder="Цена" aria-label="Цена добавки, сом"><button type="button" class="del" aria-label="Убрать добавку">×</button><input type="hidden" data-k="id" value="${esc(e.id || uid())}"></div>`;
const readRows = (box) => $$(':scope > div', box).map((r) => Object.fromEntries($$('[data-k]', r).map((i) => [i.dataset.k, i.value.trim()])));
const rows = (box, tpl, add) => { const wire = () => $$('.del', box).forEach((b) => { b.onclick = () => b.parentElement.remove(); }); wire(); add.onclick = () => { box.insertAdjacentHTML('beforeend', tpl()); wire(); $('input', box.lastElementChild).focus(); }; };

function editItem(id, cat) {
  const cur = id && data.items.find((i) => i.id === id), it = cur ? clone(cur) : { id: uid() + uid(), cat, name: '', desc: '', photo: '', tag: '', sizes: [{ unit: 'г' }], extras: [], kcal: 0 };
  if (!data.categories.length) { toast('Сначала добавьте раздел', true); return editCats(); }
  const d = dialog(cur ? 'Изменить блюдо' : 'Новое блюдо', `
    <div class="pic"><div id="pv">${plate(it.photo)}</div><div class="row"><label class="btn ghost"><span>${it.photo ? 'Заменить фото' : 'Добавить фото'}</span><input type="file" accept="image/*"></label></div></div>
    ${f('name', 'Название', it.name, 'placeholder="Например: Чай с лимоном"')}
    <label class="f"><span>Раздел</span><select name="cat">${data.categories.map((c) => `<option value="${c.id}" ${c.id === it.cat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    ${area('desc', 'Состав и описание', it.desc)}
    <fieldset><legend>Объём, вес и цена</legend><div id="sz" style="display:grid;gap:14px">${it.sizes.map(szRow).join('')}</div><button type="button" class="btn ghost" id="addSz">Добавить ещё порцию</button></fieldset>
    <fieldset><legend>Добавки за доплату</legend><div id="ex" style="display:grid;gap:8px">${(it.extras || []).map(exRow).join('')}</div><button type="button" class="btn ghost" id="addEx">Добавить добавку</button></fieldset>
    <div class="two"><label class="f"><span>Метка</span><select name="tag">${TAGS.map((t) => `<option value="${t}" ${t === (it.tag || '') ? 'selected' : ''}>${t || 'Без метки'}</option>`).join('')}</select></label>${f('kcal', 'Калории, ккал', it.kcal || '', 'inputmode="numeric" placeholder="Можно не писать"')}</div>
    <div>${sw('stop', 'Закончилось', it.stop, 1)}${sw('hidden', 'Скрыть с сайта', it.hidden, 1)}</div>
    ${cur ? `<div class="row"><button type="button" class="btn ghost sm" data-mv="-1">Поднять выше</button><button type="button" class="btn ghost sm" data-mv="1">Опустить ниже</button><button type="button" class="btn danger sm" id="rm">Удалить блюдо</button></div>` : ''}`,
  `<button class="btn main-b wide">Сохранить</button>`);
  rows($('#sz'), szRow, $('#addSz')); rows($('#ex'), exRow, $('#addEx'));
  photoInput(d, 800, 800, (url) => { it.photo = url; $('#pv').innerHTML = plate(url); });
  $$('[data-mv]', d).forEach((b) => { b.onclick = async () => { const n = clone(data), same = n.items.filter((x) => x.cat === cur.cat), k = same.findIndex((x) => x.id === id), o = same[k + +b.dataset.mv]; if (!o) return toast('Дальше некуда'); const a = n.items.findIndex((x) => x.id === id), c = n.items.findIndex((x) => x.id === o.id); [n.items[a], n.items[c]] = [n.items[c], n.items[a]]; if (await commit(n, 'Порядок изменён')) drawMenu(); }; });
  const rm = $('#rm', d); if (rm) rm.onclick = async () => { if (!rm.dataset.sure) { rm.dataset.sure = 1; rm.textContent = 'Точно удалить?'; return; } const n = clone(data); n.items = n.items.filter((x) => x.id !== id); if (await commit(n, 'Удалено')) { d.close(); drawMenu(); } };
  $('form', d).onsubmit = async (e) => {
    e.preventDefault(); const v = new FormData(e.target), er = $('.err', d), sizes = readRows($('#sz')); er.textContent = '';
    if (!v.get('name').trim()) { er.textContent = 'Напишите название.'; $('[name=name]', d).focus(); return; }
    if (!sizes.length || sizes.some((s) => !digits(s.price))) { er.textContent = 'Укажите цену для каждой порции.'; return; }
    Object.assign(it, { name: v.get('name'), cat: v.get('cat'), desc: v.get('desc'), tag: v.get('tag'), kcal: digits(v.get('kcal')), stop: v.has('stop'), hidden: v.has('hidden'), sizes, extras: readRows($('#ex')).filter((x) => x.name) });
    const n = clone(data), k = n.items.findIndex((x) => x.id === it.id); k < 0 ? n.items.push(it) : (n.items[k] = it);
    const b = $('.df .btn', d); b.disabled = true; if (await commit(n, cur ? 'Сохранено' : 'Блюдо добавлено')) { d.close(); drawMenu(); } else b.disabled = false;
  };
}
function photoInput(root, W, H, done) {
  const inp = $('input[type=file]', root), lab = inp.previousElementSibling;
  inp.onchange = async () => {
    const file = inp.files[0]; if (!file) return; const was = lab.textContent; lab.textContent = 'Загружаем фото';
    try {
      const im = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.max(W / im.width, H / im.height), c = Object.assign(document.createElement('canvas'), { width: W, height: H });
      c.getContext('2d').drawImage(im, (W - im.width * k) / 2, (H - im.height * k) / 2, im.width * k, im.height * k);
      const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', isLocal ? 0.7 : 0.84)); done(await admin.photo(blob)); lab.textContent = 'Заменить фото';
    } catch (e) { lab.textContent = was; toast(e.status ? e.message : 'Это фото не открывается. Выберите другое.', true); } inp.value = '';
  };
}
function editCats() {
  let list = clone(data.categories);
  const d = dialog('Разделы меню', '<div id="cl"></div><button type="button" class="btn ghost" id="ac">Добавить раздел</button>', '<button class="btn main-b wide">Сохранить</button>');
  const read = () => { $$('.ct', d).forEach((r, i) => { list[i].name = $('input', r).value; list[i].hidden = $('[type=checkbox]', r).checked; }); };
  const paint = () => {
    $('#cl').innerHTML = list.map((c, i) => `<div class="ct"><input value="${esc(c.name)}" aria-label="Название раздела"><button type="button" class="ic" data-m="${i},-1" ${i ? '' : 'disabled'} aria-label="Выше">${upI}</button><button type="button" class="ic" data-m="${i},1" ${i < list.length - 1 ? '' : 'disabled'} aria-label="Ниже">${dnI}</button><button type="button" class="del" data-r="${i}" aria-label="Удалить раздел">×</button>${sw('h', 'Скрыть с сайта', c.hidden)}</div>`).join('');
    $$('[data-m]', d).forEach((b) => { b.onclick = () => { read(); const [i, s] = b.dataset.m.split(',').map(Number); [list[i], list[i + s]] = [list[i + s], list[i]]; paint(); }; });
    $$('[data-r]', d).forEach((b) => { b.onclick = () => { read(); const c = list[b.dataset.r], n = data.items.filter((x) => x.cat === c.id).length; if (n) { $('.err', d).textContent = `В разделе «${c.name}» ещё ${n} ${plural(n, 'блюдо', 'блюда', 'блюд')}. Сначала перенесите или удалите их.`; return; } list.splice(b.dataset.r, 1); paint(); }; });
  };
  paint(); $('#ac').onclick = () => { read(); list.push({ id: uid() + uid(), name: '', hidden: false }); paint(); $$('.ct input:not([type])', d).at(-1)?.focus(); };
  $('form', d).onsubmit = async (e) => { e.preventDefault(); read(); if (list.some((c) => !c.name.trim())) { $('.err', d).textContent = 'У раздела нет названия.'; return; } const n = clone(data); n.categories = list; if (await commit(n)) { d.close(); drawMenu(); } };
}

/* ——— кафе ——— */
const adRow = (a = {}) => `<div class="ad"><label class="f"><span>Название точки</span><input data-k="title" value="${esc(a.title)}" placeholder="Кафе в центре"></label><label class="f"><span>Адрес</span><input data-k="address" value="${esc(a.address)}" placeholder="г. Кара-Балта, улица, дом"></label><label class="f"><span>Ссылка на карту 2ГИС</span><input data-k="map" value="${esc(a.map)}" inputmode="url" placeholder="Можно не писать"></label><input type="hidden" data-k="id" value="${esc(a.id || uid())}"><button type="button" class="btn danger sm del-a" style="justify-self:start">Убрать адрес</button></div>`;
function drawCafe() {
  const s = clone(data.settings), box = (t, b, open) => `<details ${open ? 'open' : ''}><summary>${t}</summary><div class="in">${b}</div></details>`;
  $('main').innerHTML = `<form id="cf" novalidate><h2 style="margin-bottom:6px">Кафе</h2>
    ${box('Название и главный экран', f('name', 'Название', s.name) + f('answer', 'Ответ под названием', s.answer, '', 'Появляется, когда пиала наливается') + area('intro', 'Коротко о кафе', s.intro) + sw('noticeOn', 'Объявление вверху сайта', s.notice.on) + f('noticeText', 'Текст объявления', s.notice.text), 1)}
    ${box('Контакты', f('phone', 'Телефон', s.phone, 'type="tel"') + f('whatsapp', 'WhatsApp', s.whatsapp, 'type="tel"', 'С кодом страны: 996700123456. Сюда приходят заказы') + f('instagram', 'Instagram', s.instagram, 'autocapitalize="none"', 'Имя аккаунта или ссылка. Пустое поле уберёт кнопку'))}
    ${box('Адреса', `<div id="ads" style="display:grid;gap:18px">${s.addresses.map(adRow).join('')}</div><button type="button" class="btn ghost" id="addAd">Добавить адрес</button>`)}
    ${box('Часы работы', s.hours.map((h, i) => `<div class="hr ${h.off ? 'off' : ''}">${sw(`w${i}`, DAYS[i], !h.off, 1)}<input type="time" name="o${i}" value="${h.open}" aria-label="${DAYS[i]}, открытие"><input type="time" name="c${i}" value="${h.close}" aria-label="${DAYS[i]}, закрытие"></div>`).join('') + '<button type="button" class="btn ghost" id="same">Сделать все дни как понедельник</button>')}
    ${box('Доставка', sw('dOn', 'Доставка работает', s.delivery.on) + `<div class="two">${f('dPrice', 'Цена, сом', s.delivery.price, 'inputmode="numeric"')}${f('dFree', 'Бесплатно от, сом', s.delivery.freeFrom, 'inputmode="numeric"')}</div><div class="two">${f('dMin', 'Минимальный заказ', s.delivery.min, 'inputmode="numeric"')}${f('dTime', 'Время', s.delivery.time)}</div>` + area('dArea', 'Куда возите', s.delivery.area))}
    ${box('Самовывоз, зал и бронь', sw('pOn', 'Самовывоз', s.pickup.on) + f('pTime', 'Время готовки', s.pickup.time) + sw('hOn', 'Заказ в зал', s.hall.on) + sw('bOn', 'Бронь столов', s.booking.on) + f('bMax', 'Гостей в одной брони, не больше', s.booking.maxGuests, 'inputmode="numeric"'))}
    ${box('Оплата', area('pay', 'Способы оплаты', s.payments.join('\n'), 'Каждый способ с новой строки'))}
    ${box('Акция на сайте', sw('aOn', 'Показывать акцию', s.promo.on) + `<div class="pic w"><img id="pim" src="${esc(s.promo.photo)}" alt="" ${s.promo.photo ? '' : 'hidden'}><label class="btn ghost"><span>${s.promo.photo ? 'Заменить фото' : 'Добавить фото'}</span><input type="file" accept="image/*"></label></div>` + f('aTitle', 'Заголовок', s.promo.title) + area('aText', 'Текст', s.promo.text) + `<label class="f"><span>Кнопка ведёт на блюдо</span><select name="aItem"><option value="">Без кнопки</option>${data.items.map((i) => `<option value="${i.id}" ${i.id === s.promo.itemId ? 'selected' : ''}>${esc(i.name)}</option>`).join('')}</select></label>`)}
    <div class="savebar"><button class="btn main-b wide">Сохранить</button></div></form>
    ${isLocal ? '' : `<form id="pf">${box('Пароль', '<label class="f"><span>Старый пароль</span><input type="password" name="c" required autocomplete="current-password"></label><label class="f"><span>Новый пароль</span><input type="password" name="p" minlength="8" required autocomplete="new-password"></label><p class="err" role="alert"></p><button class="btn ghost">Сменить пароль</button>')}</form><button class="btn ghost" id="out" style="margin-top:20px">Выйти</button>`}`;
  const F = $('#cf'), ads = $('#ads'), wire = () => $$('.del-a', ads).forEach((b) => { b.onclick = () => b.parentElement.remove(); }); wire();
  $('#addAd').onclick = () => { ads.insertAdjacentHTML('beforeend', adRow()); wire(); };
  DAYS.forEach((_, i) => { $(`[name=w${i}]`).onchange = (e) => e.target.closest('.hr').classList.toggle('off', !e.target.checked); });
  $('#same').onclick = () => { for (let i = 1; i < 7; i++) { F[`o${i}`].value = F.o0.value; F[`c${i}`].value = F.c0.value; F[`w${i}`].checked = F.w0.checked; F[`w${i}`].onchange({ target: F[`w${i}`] }); } };
  photoInput($('.pic.w'), 1200, 800, (u) => { s.promo.photo = u; const im = $('#pim'); im.src = u; im.hidden = false; });
  F.onsubmit = async (e) => {
    e.preventDefault(); const g = (k) => F[k].value.trim(), on = (k) => F[k].checked, n = clone(data);
    Object.assign(n.settings, { name: g('name'), answer: g('answer'), intro: g('intro'), notice: { on: on('noticeOn'), text: g('noticeText') }, phone: g('phone'), whatsapp: g('whatsapp'), instagram: g('instagram').replace(/\/?(\?.*)?$/, ''), addresses: readRows(ads), hours: DAYS.map((_, i) => ({ open: g(`o${i}`), close: g(`c${i}`), off: !on(`w${i}`) })),
      delivery: { on: on('dOn'), price: g('dPrice'), freeFrom: g('dFree'), min: g('dMin'), time: g('dTime'), area: g('dArea') }, pickup: { on: on('pOn'), time: g('pTime') }, hall: { on: on('hOn') }, booking: { on: on('bOn'), maxGuests: g('bMax') }, payments: g('pay').split('\n'), promo: { on: on('aOn'), title: g('aTitle'), text: g('aText'), itemId: g('aItem'), photo: s.promo.photo } });
    const b = $('.savebar .btn'); b.disabled = true; await commit(n); b.disabled = false; $('.head h1').textContent = data.settings.name;
  };
  if ($('#out')) $('#out').onclick = async () => { await admin.logout().catch(() => {}); start(); };
  if ($('#pf')) $('#pf').onsubmit = async (e) => { e.preventDefault(); const v = new FormData(e.target), er = $('.err', e.target); er.textContent = ''; try { await admin.password(v.get('c'), v.get('p')); e.target.reset(); toast('Пароль изменён'); } catch (x) { er.textContent = x.message; } };
}
