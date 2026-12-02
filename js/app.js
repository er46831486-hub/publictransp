import { plan, fmt, taipeiNow } from './planner.js';
import { DEFAULTS, ROUTE } from './route.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const WEEK = '日一二三四五六';
const n = (v) => `<span class="num">${v}</span>`;

// ---------- settings, per phone
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: keep in memory */ } },
};
let settings = { ...DEFAULTS, ...store.get('settings', {}) };

const params = new URLSearchParams(location.search);
const DATA_URL = params.get('data') || 'data/timetable.json';
const state = { data: null, status: 'loading', error: '', dir: params.get('dir') === 'back' ? 'back' : 'out', chosen: null, at: null };

// The moment plans count from: now, or the time the rider picked (today, Taipei).
const whenDate = () => (state.at ? new Date(`${taipeiNow().date}T${state.at}:00+08:00`) : new Date());

// ---------- data: network first, the service worker keeps the last good copy
async function load() {
  try {
    const r = await fetch(DATA_URL, { cache: 'no-cache' });
    if (r.status === 404) { state.status = 'empty'; return render(); }
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    state.data = await r.json();
    state.status = 'ready';
  } catch (e) {
    if (!state.data) { state.status = 'error'; state.error = e.message; }
  }
  render();
}

// ---------- one colour block per service
function service(l) {
  if (l.kind === 'mrt') return l.line === 'O' ? { label: '橘線', c: '--c-coral' } : { label: '紅線', c: '--c-pink' };
  if (l.kind === 'bus') return { label: l.route || '客運', c: '--c-mint' };
  if (l.kind === 'tra') {
    const label = (l.type || '台鐵').replace(/號$/, '');
    if (/區間快/.test(label)) return { label, c: '--c-tra-fast' };
    if (/區間/.test(label)) return { label, c: '--c-tra-local' };
    if (/自強|普悠瑪|太魯閣/.test(label)) return { label, c: '--c-tra-express', ink: '--c-canvas' };
    return { label, c: '--c-lilac' };
  }
  return { label: '步行', c: '--c-cream' };
}
const look = (s) => `--c: var(${s.c})${s.ink ? `; --ci: var(${s.ink})` : ''}`;
const pill = (l) => { const s = service(l); return `<span class="pill" style="${look(s)}">${esc(s.label)}</span>`; };

// ---------- render
const panel = $('#panel');

function render() {
  const now = taipeiNow();
  $('#clock').innerHTML = `週${WEEK[now.weekday]} ${n(fmt(now.min))}`;
  for (const b of document.querySelectorAll('.tabbar button')) {
    const on = b.dataset.dir === state.dir;
    b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1;
    if (on) panel.setAttribute('aria-labelledby', b.id);
  }
  renderAbout();
  if (state.status === 'loading') return (panel.innerHTML = `<section class="skel" aria-busy="true"><i></i><i></i><i></i><span class="visually-hidden">讀取時刻表</span></section>`);
  if (state.status === 'empty') return (panel.innerHTML = emptyState());
  if (state.status === 'error') return (panel.innerHTML = msg('讀不到時刻表', `<p>網路斷了，而且手機裡還沒有存過時刻表。連上網路後再開一次。</p><p>錯誤：${esc(state.error)}</p>`));

  const res = plan(state.data, state.dir, whenDate(), settings);
  if (res.error === 'no-tra-date') return (panel.innerHTML = msg('時刻表過期了', `<p>裡面沒有今天的台鐵班次。自動同步可能停了：到 GitHub 的 Actions 頁面重新執行「同步時刻表並部署」。</p>`));
  if (!res.plans.length) return (panel.innerHTML = msg('排不出完整行程', `<p>今天和明天都找不到可以接上的班次。到設定檢查勾選的公車路線，或台鐵是否只選了區間車。</p>`));

  let chosen = res.plans.find((p) => p.anchor === state.chosen) || res.plans[0];
  state.chosen = chosen.anchor;
  panel.innerHTML = staleNote() + board(chosen, res, now) + departures(res, chosen) + legs(chosen);
}

const msg = (head, body) => `<section class="state"><h1>${head}</h1>${body}</section>`;

function emptyState() {
  return msg('還沒有時刻表', `
    <p>網站已經上線，只差交通部 TDX 的金鑰。設定一次之後，每天清晨會自動更新班次。</p>
    <ol>
      <li>到 <a href="https://tdx.transportdata.tw/" rel="noopener">tdx.transportdata.tw</a> 註冊會員，取得 Client Id 和 Client Secret。</li>
      <li>在 GitHub repo 的 Settings，Secrets and variables，Actions 新增 <code>TDX_CLIENT_ID</code> 與 <code>TDX_CLIENT_SECRET</code>。</li>
      <li>到 Actions 頁面執行「同步時刻表並部署」。</li>
    </ol>`);
}

function staleNote() {
  const days = (Date.now() - Date.parse(state.data.generatedAt)) / 86400e3;
  return days > 2 ? `<p class="notice">時刻表已經 ${Math.floor(days)} 天沒更新，班次可能有異動。</p>` : '';
}

const anchorLeg = (p) => (state.dir === 'out' ? p.legs.find((l) => l.kind === 'tra') : p.legs.find((l) => l.kind === 'bus'));

// The hero colour block: door time in light display type, the journey as pills beneath.
function board(p, res, now) {
  const a = anchorLeg(p);
  const from = state.dir === 'out' ? '哈瑪星' : ROUTE.bus.homeName;
  const to = state.dir === 'out' ? ROUTE.bus.homeName : '哈瑪星';
  const left = p.leave - now.min;
  let due;
  if (state.at) due = `<p class="hero__due">${res.day === 'tomorrow' ? '當天已無班次，明天' : n(state.at) + ' 之後'}最早的一班</p>`;
  else if (res.day === 'tomorrow') due = `<p class="hero__due">今天已無班次，明天最早</p>`;
  else if (left < 1) due = `<p class="hero__due is-now">現在出門</p>`;
  else if (left < 100) due = `<p class="hero__due${left < 3 ? ' is-now' : ''}">還有 ${n(Math.floor(left))} 分鐘出門</p>`;
  else due = `<p class="hero__due">還有 ${n(`${Math.floor(left / 60)} 小時 ${Math.floor(left % 60)}`)} 分出門</p>`;
  const where = state.dir === 'out' ? `高雄 ${fmt(a.dep)} 開` : `${ROUTE.bus.homeName} ${fmt(a.dep)} 開`;
  return `<section class="hero" aria-label="出門時間">
    ${due}
    <h1 class="hero__door num">${fmt(p.leave)}</h1>
    <p class="hero__line">搭 <b>${esc(a.title.replace('屏東客運 ', '客運 '))}</b>，${where}</p>
    ${trip(p, from, to)}
  </section>`;
}

function trip(p, from, to) {
  const segs = []; let t = p.leave;
  for (const l of p.legs) {
    if (l.dep == null || l.none) continue;
    if (l.kind === 'walk') { segs.push({ w: l.arr - l.dep, gap: true }); t = l.arr; continue; }
    if (l.dep - t > 0.5) segs.push({ w: l.dep - t, gap: true });
    const s = service(l.kind === 'tra' ? { ...l, type: l.title.split(' ')[0] } : l.kind === 'bus' ? { ...l, route: l.title.replace('屏東客運 ', '') } : l); segs.push({ w: l.arr - l.dep, c: s.c, label: s.label });
    t = l.arr;
  }
  if (p.arrive != null && p.arrive - t > 0.5) segs.push({ w: p.arrive - t, gap: true });
  const total = p.arrive == null ? null : Math.round(p.arrive - p.leave);
  const bar = segs.map((s) => `<span class="trip__seg${s.gap ? ' trip__seg--gap' : ''}" style="--w: ${s.w.toFixed(1)}${s.c ? `; --c: var(${s.c})` : ''}" title="${esc(s.label || '步行與等車')}"></span>`).join('');
  return `<div class="trip">
    <div class="trip__bar" role="img" aria-label="全程${total == null ? '' : ` ${total} 分`}，淡色段為步行、轉乘與候車">${bar}</div>
    <div class="trip__ends"><span>${esc(from)}${n(fmt(p.leave))}</span><span>${esc(to)}${p.arrive == null ? '<span class="num">查無接駁</span>' : n(fmt(p.arrive))}</span></div>
  </div>`;
}

// The legs: each ride a colour block, transfers between as plain lines.
function legs(p) {
  const rows = [];
  for (const l of p.legs) {
    if (l.kind === 'walk') { rows.push(step(`${l.title}`, `<b>${l.mins}</b> 分`)); continue; }
    if (l.kind === 'xfer') {
      const w = l.wait == null ? null : Math.max(0, Math.round(l.wait));
      rows.push(step(`${l.title} ${l.mins} 分`, w ? `<span class="${w >= 15 ? 'long' : ''}">再等 <b>${w}</b> 分</span>` : '銜接剛好'));
      continue;
    }
    const leg = { ...l, route: l.kind === 'bus' ? l.title.replace('屏東客運 ', '') : undefined, type: l.kind === 'tra' ? l.title.split(' ')[0] : undefined };
    const s = service(leg);
    if (l.none) { rows.push(`<li class="ride ride--none"><div><p class="ride__name">${esc(s.label)}</p><p class="ride__route">${esc(l.from)} 到 ${esc(l.to)}，今天已無班次</p></div></li>`); continue; }
    const name = l.kind === 'tra' ? `${esc(s.label)} ${esc(l.title.split(' ')[1] || '')}` : l.kind === 'bus' ? `客運 ${esc(leg.route)}` : `捷運${esc(s.label)}`;
    const note = l.kind === 'mrt' && !l.exact ? `，班距約 ${l.wait} 分` : '';
    rows.push(`<li class="ride" style="${look(s)}"><div><p class="ride__name">${name}</p><p class="ride__route">${esc(l.from)} 到 ${esc(l.to)}${note}</p></div>
      <p class="ride__times">${n(fmt(l.dep))}到 ${fmt(l.arr)}</p></li>`);
  }
  return `<section class="section" aria-labelledby="legs-h"><h2 id="legs-h">乘車順序</h2><ol class="legs">${rows.join('')}</ol></section>`;
}
const step = (left, right) => `<li class="step"><span>${left}</span><span>${right}</span></li>`;

// Departures: the next four as a list, every one of today's in a dropdown.
function departures(res, chosen) {
  const all = res.plans;
  const idx = all.indexOf(chosen);
  const shown = idx < 4 ? all.slice(0, 4) : [...all.slice(0, 3), chosen];
  const rows = shown.map((p) => {
    const a = anchorLeg(p);
    const leg = a.kind === 'tra' ? { kind: 'tra', type: a.title.split(' ')[0] } : { kind: 'bus', route: a.title.replace('屏東客運 ', '') };
    return `<li><button class="dep" type="button" data-anchor="${esc(p.anchor)}" aria-pressed="${p === chosen}">
      <span class="dep__door num">${fmt(p.leave)}</span>
      <span class="dep__what">${pill(leg)}<span class="num">${fmt(a.dep)}</span> 開</span>
      <span class="dep__arr">${p.arrive == null ? '<span class="num">查無</span>' : n(fmt(p.arrive))}抵達</span>
    </button></li>`;
  }).join('');
  const opts = all.map((p) => {
    const a = anchorLeg(p);
    return `<option value="${esc(p.anchor)}"${p === chosen ? ' selected' : ''}>${fmt(p.leave)} 出門，${esc(a.title.replace('屏東客運 ', ''))}，${p.arrive == null ? '查無接駁' : `${fmt(p.arrive)} 抵達`}</option>`;
  }).join('');
  const head = res.day === 'tomorrow' ? '明天的出門時間' : '出門時間';
  return `<section class="section" aria-labelledby="deps-h">
    <div class="section__head"><h2 id="deps-h">${head}</h2>
      <div class="section__tools">
      <label class="picker picker--time${state.at ? ' is-set' : ''}"><span class="visually-hidden">自訂出發時間</span><input type="time" id="pick-time" value="${state.at || fmt(taipeiNow().min)}"><span class="picker__label"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>${state.at ? state.at : '現在'}</span></label>
      ${state.at ? '<button class="reset-time" type="button" id="reset-time" aria-label="改回現在">×</button>' : ''}
      <label class="picker"><span class="visually-hidden">選擇其他班次</span><select id="pick-dep">${opts}</select><span class="picker__label">全部 ${all.length} 班</span></label>
      </div>
    </div>
    <ol class="deps">${rows}</ol></section>`;
}

function renderAbout() {
  const d = state.data;
  const when = d ? new Date(d.generatedAt).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) : null;
  $('#about').innerHTML = `<h3>資料</h3>${when ? `<p>時刻表更新於 ${when}，每天清晨自動更新。</p>` : ''}<p>來源：<a href="https://tdx.transportdata.tw/" rel="noopener">交通部 TDX 運輸資料流通服務</a>。實際發車以現場公告為準。</p>`;
}

// ---------- interaction
const tabbar = $('.tabbar');
function setDir(dir) { state.dir = dir; state.chosen = null; render(); window.scrollTo(0, 0); }
tabbar.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-dir]'); if (!b) return;
  setDir(b.dataset.dir); b.focus();
});
tabbar.addEventListener('keydown', (e) => {
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  setDir(state.dir === 'out' ? 'back' : 'out');
  $(`.tabbar button[data-dir="${state.dir}"]`).focus();
});
const choose = (anchor) => { state.chosen = anchor; render(); window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
panel.addEventListener('click', (e) => { const b = e.target.closest('.dep'); if (b) choose(b.dataset.anchor); });
panel.addEventListener('change', (e) => {
  if (e.target.id === 'pick-dep') choose(e.target.value);
});
// The time picker applies only when it closes (完成 on iPhone, OK on Android, or focus leaving it).
// iOS fires change on every wheel stop, so applying on change would close the picker mid-scroll.
panel.addEventListener('focusout', (e) => {
  if (e.target.id !== 'pick-time') return;
  const v = e.target.value.slice(0, 5);
  if (v && v !== state.at) { state.at = v; state.chosen = null; render(); }
});
panel.addEventListener('click', (e) => { if (e.target.closest('#reset-time')) { state.at = null; state.chosen = null; render(); } });

// side drawer: settings and data notes
const drawer = $('#menu'), form = $('#settings-form');
const KEYS = ['walkHomeMrt', 'xferMrt', 'xferTra', 'xferBus', 'walkHomeBus'];
for (const sel of form.querySelectorAll('select[data-range]')) {
  const [lo, hi] = sel.dataset.range.split(',').map(Number);
  for (let v = lo; v <= hi; v++) sel.add(new Option(`${v} 分鐘`, v));
}
function fillForm() {
  for (const k of KEYS) form.elements[k].value = settings[k];
  form.elements.trainTypes.value = settings.trainTypes;
  for (const c of form.querySelectorAll('input[name="routes"]')) c.checked = settings.routes.includes(c.value);
}
$('#open-menu').addEventListener('click', () => { fillForm(); drawer.showModal(); });
$('#close-menu').addEventListener('click', () => drawer.close());
drawer.addEventListener('click', (e) => { if (e.target === drawer) drawer.close(); });
$('#reset-settings').addEventListener('click', () => { settings = { ...DEFAULTS }; fillForm(); });
form.addEventListener('submit', () => {
  const next = { ...settings };
  for (const k of KEYS) next[k] = Number(form.elements[k].value);
  next.trainTypes = form.elements.trainTypes.value;
  next.routes = [...form.querySelectorAll('input[name="routes"]:checked')].map((c) => c.value);
  if (!next.routes.length) next.routes = [...ROUTE.bus.routes];
  settings = next; store.set('settings', settings); state.chosen = null; render();
});

// fixed scale: no pinch or double-tap zoom, as the rider asked
document.addEventListener('gesturestart', (e) => e.preventDefault());
let lastTouch = 0;
document.addEventListener('touchend', (e) => { const t = Date.now(); if (t - lastTouch < 320) e.preventDefault(); lastTouch = t; }, { passive: false });

// tick: the countdown moves, and a door time that has passed drops off
setInterval(() => { if (!drawer.open && !['pick-dep', 'pick-time'].includes(document.activeElement?.id)) render(); }, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  // a new version took over: reload once so the new icon, styles and code show at once
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js').then((reg) => reg.update()).catch(() => {});
}

render();
load();
