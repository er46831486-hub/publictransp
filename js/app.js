import { plan, fmt, taipeiNow, defaultDirection } from './planner.js';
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
const state = { data: null, status: 'loading', error: '', dir: params.get('dir') || defaultDirection(), chosen: null, showAll: false };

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

// ---------- service colours: TRA train types, KRTC lines, the bus
function service(l) {
  if (l.kind === 'mrt') return { label: l.line === 'O' ? '橘線' : '紅線', c: l.line === 'O' ? '--c-krtc-o' : '--c-krtc-r', light: l.line === 'O' };
  if (l.kind === 'bus') return { label: l.route || '客運', c: '--c-bus' };
  if (l.kind === 'tra') {
    const t = l.type || '';
    if (/區間快/.test(t)) return { label: '區間快', c: '--c-localx' };
    if (/區間/.test(t)) return { label: '區間', c: '--c-local' };
    if (/莒光/.test(t)) return { label: '莒光', c: '--c-chu', light: true };
    return { label: t.replace(/號$/, '') || '自強', c: '--c-tze' };
  }
  return { label: '步行', c: '--c-walk', light: true };
}
const chip = (l) => { const s = service(l); return `<span class="chip${s.light ? ' chip--light' : ''}" style="--c: var(${s.c})">${esc(s.label)}</span>`; };

// ---------- render
const panel = $('#panel');

function render() {
  const now = taipeiNow();
  $('#clock').innerHTML = `週${WEEK[now.weekday]} ${n(fmt(now.min))}`;
  for (const b of document.querySelectorAll('.seg button')) {
    const on = b.dataset.dir === state.dir;
    b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1;
    if (on) panel.setAttribute('aria-labelledby', b.id);
  }
  renderFoot();
  if (state.status === 'loading') return (panel.innerHTML = `<section class="panel skel" aria-busy="true"><i></i><i></i><i></i><span class="visually-hidden">讀取時刻表</span></section>`);
  if (state.status === 'empty') return (panel.innerHTML = emptyState());
  if (state.status === 'error') return (panel.innerHTML = msg('讀不到時刻表', `<p>網路斷了，而且手機裡還沒有存過時刻表。連上網路後再開一次。</p><p>錯誤：${esc(state.error)}</p>`));

  const res = plan(state.data, state.dir, new Date(), settings);
  if (res.error === 'no-tra-date') return (panel.innerHTML = msg('時刻表過期了', `<p>裡面沒有今天的台鐵班次。自動同步可能停了：到 GitHub 的 Actions 頁面重新執行「同步時刻表並部署」。</p>`));
  if (!res.plans.length) return (panel.innerHTML = msg('排不出完整行程', `<p>今天和明天都找不到可以接上的班次。到設定檢查勾選的公車路線，或台鐵是否只選了區間車。</p>`));

  let chosen = res.plans.find((p) => p.anchor === state.chosen) || res.plans[0];
  state.chosen = chosen.anchor;
  panel.innerHTML = staleNote() + board(chosen, res, now) + departures(res, chosen) + legs(chosen);
}

const msg = (head, body) => `<section class="panel state"><h1>${head}</h1>${body}</section>`;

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

// The station-name board: the door time is the station, the journey is the line band beneath it.
function board(p, res, now) {
  const a = anchorLeg(p);
  const from = state.dir === 'out' ? '哈瑪星' : ROUTE.bus.homeName;
  const to = state.dir === 'out' ? ROUTE.bus.homeName : '哈瑪星';
  const left = p.leave - now.min;
  let due;
  if (res.day === 'tomorrow') due = `<p class="due">今天已無班次，明天最早</p>`;
  else if (left < 1) due = `<p class="due is-now">現在出門</p>`;
  else if (left < 100) due = `<p class="due${left < 3 ? ' is-now' : ''}">還有 ${n(Math.floor(left))} 分出門</p>`;
  else due = `<p class="due">還有 ${n(`${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`)} 出門</p>`;
  const where = state.dir === 'out' ? `高雄 ${fmt(a.dep)} 開` : `${ROUTE.bus.homeName} ${fmt(a.dep)} 開`;
  return `<section class="panel board" aria-label="出門時間">
    <div class="board__top">${due}</div>
    <div class="board__door">${n(fmt(p.leave))}<p>出門，搭 <b>${esc(a.title.replace('屏東客運 ', '客運 '))}</b>，${where}</p></div>
    ${band(p, from, to)}
    <div class="board__rule" aria-hidden="true"></div>
  </section>`;
}

function band(p, from, to) {
  const segs = []; let t = p.leave;
  for (const l of p.legs) {
    if (l.dep == null || l.none) continue;
    if (l.kind === 'walk') { segs.push({ w: l.arr - l.dep, c: '--c-walk', title: l.title }); t = l.arr; continue; }
    if (l.dep - t > 0.5) segs.push({ w: l.dep - t, wait: true, title: '轉乘與候車' });
    const s = service(l); segs.push({ w: l.arr - l.dep, c: s.c, title: `${s.label} ${fmt(l.dep)} 到 ${fmt(l.arr)}` });
    t = l.arr;
  }
  if (p.arrive != null && p.arrive - t > 0.5) segs.push({ w: p.arrive - t, c: '--c-walk', title: '步行' });
  const total = p.arrive == null ? null : Math.round(p.arrive - p.leave);
  const bar = segs.map((s) => `<span class="band__seg${s.wait ? ' band__seg--wait' : ''}" style="--w: ${s.w.toFixed(1)}${s.c ? `; --c: var(${s.c})` : ''}" title="${esc(s.title)}"></span>`).join('');
  return `<div class="band">
    <div class="band__bar" role="img" aria-label="全程${total == null ? '' : ` ${total} 分`}，灰色為轉乘與候車">${bar}</div>
    <div class="band__ends"><span>${esc(from)}<br>${n(fmt(p.leave))}</span><span>${esc(to)}<br>${p.arrive == null ? '查無接駁' : n(fmt(p.arrive))}</span></div>
  </div>`;
}

// The legs, in a timetable's column rhythm; transfers sit between them as thin rows.
function legs(p) {
  const rows = [];
  for (const l of p.legs) {
    if (l.kind === 'walk') { rows.push(gap(`步行 ${l.mins} 分`, l.title.replace('走到', '到'))); continue; }
    if (l.kind === 'xfer') {
      const w = l.wait == null ? null : Math.max(0, Math.round(l.wait));
      rows.push(gap(`轉乘 ${l.mins} 分`, w ? `<span class="${w >= 15 ? 'long' : ''}">再等 <b>${w}</b> 分</span>` : '銜接剛好'));
      continue;
    }
    if (l.none) { rows.push(`<li class="leg leg--none">${chip(l)}<span class="leg__route">${esc(l.from)} 到 ${esc(l.to)}<small>今天已無班次</small></span><span></span></li>`); continue; }
    const leg = { ...l, route: l.kind === 'bus' ? l.title.replace('屏東客運 ', '') : undefined, type: l.kind === 'tra' ? l.title.split(' ')[0] : undefined };
    const note = l.kind === 'tra' ? `車次 ${esc(l.title.split(' ')[1] || '')}`
      : l.kind === 'mrt' && !l.exact ? `班距約 ${l.wait} 分，已含候車`
      : l.arrEstimated ? `到站依設定車程 ${settings.busRide} 分預估` : '';
    rows.push(`<li class="leg">${chip(leg)}<span class="leg__route">${esc(l.from)} 到 ${esc(l.to)}${note ? `<small>${note}</small>` : ''}</span>
      <span class="leg__times">${n(fmt(l.dep))}<br>到 ${fmt(l.arr)}</span></li>`);
  }
  return `<section class="panel" aria-labelledby="legs-h"><div class="panel__head"><h2 id="legs-h">乘車順序</h2><p>開車時間</p></div><ol class="legs">${rows.join('')}</ol></section>`;
}
const gap = (left, right) => `<li class="leg leg--gap"><span>${left}</span><span>${right}</span></li>`;

// The departure board: later door times, tap to switch.
function departures(res, chosen) {
  const all = res.plans;
  const shown = state.showAll ? all : all.slice(0, 4);
  const rows = shown.map((p) => {
    const a = anchorLeg(p);
    const leg = a.kind === 'tra' ? { kind: 'tra', type: a.title.split(' ')[0] } : { kind: 'bus', route: a.title.replace('屏東客運 ', '') };
    return `<li><button class="dep" type="button" data-anchor="${esc(p.anchor)}" aria-pressed="${p === chosen}">
      <span class="dep__door num">${fmt(p.leave)}</span>
      <span class="dep__what">${chip(leg)}${n(fmt(a.dep))} 開</span>
      <span class="dep__arr num">${p.arrive == null ? '查無' : fmt(p.arrive)}</span>
    </button></li>`;
  }).join('');
  const more = all.length > 4 ? `<button class="more" type="button" data-more>${state.showAll ? '只看接下來 4 班' : `顯示全部 ${all.length} 班`}</button>` : '';
  const head = res.day === 'tomorrow' ? '明天的出門時間' : '出門時間';
  return `<section class="panel" aria-labelledby="deps-h"><div class="panel__head"><h2 id="deps-h">${head}</h2><p>點選切換</p></div>
    <div class="dep dep--head" aria-hidden="true"><span>出門</span><span>${state.dir === 'out' ? '台鐵' : '客運'}</span><span>抵達</span></div>
    <ol class="deps">${rows}</ol>${more}</section>`;
}

function renderFoot() {
  const d = state.data;
  const when = d ? new Date(d.generatedAt).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) : null;
  $('#foot').innerHTML = `${when ? `<p>時刻表更新於 ${when}</p>` : ''}<p>資料來源：<a href="https://tdx.transportdata.tw/" rel="noopener">交通部 TDX 運輸資料流通服務</a>。實際發車以現場公告為準。</p>`;
}

// ---------- interaction
const seg = $('.seg');
function setDir(dir) { state.dir = dir; state.chosen = null; state.showAll = false; render(); }
seg.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-dir]'); if (!b) return;
  setDir(b.dataset.dir); b.focus();
});
seg.addEventListener('keydown', (e) => {
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  setDir(state.dir === 'out' ? 'back' : 'out');
  $(`.seg button[data-dir="${state.dir}"]`).focus();
});
panel.addEventListener('click', (e) => {
  if (e.target.closest('[data-more]')) { state.showAll = !state.showAll; render(); $('[data-more]')?.focus(); return; }
  const b = e.target.closest('.dep'); if (!b) return;
  state.chosen = b.dataset.anchor; render();
  window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
});

// settings sheet
const dlg = $('#settings'), form = $('#settings-form');
const KEYS = ['walkHomeMrt', 'xferMrt', 'xferTra', 'xferBus', 'walkHomeBus', 'busRide'];
function fillForm() {
  for (const k of KEYS) form.elements[k].value = settings[k];
  for (const c of form.querySelectorAll('input[name="routes"]')) c.checked = settings.routes.includes(c.value);
  for (const r of form.querySelectorAll('input[name="trainTypes"]')) r.checked = r.value === settings.trainTypes;
}
$('#open-settings').addEventListener('click', () => { fillForm(); dlg.showModal(); });
$('#close-settings').addEventListener('click', () => dlg.close());
$('#reset-settings').addEventListener('click', () => { settings = { ...DEFAULTS }; fillForm(); });
form.addEventListener('submit', (e) => {
  if (!form.checkValidity()) { e.preventDefault(); form.reportValidity(); return; }
  const next = { ...settings };
  for (const k of KEYS) next[k] = Number(form.elements[k].value);
  next.routes = [...form.querySelectorAll('input[name="routes"]:checked')].map((c) => c.value);
  if (!next.routes.length) next.routes = [...ROUTE.bus.routes];
  next.trainTypes = form.querySelector('input[name="trainTypes"]:checked')?.value || 'all';
  settings = next; store.set('settings', settings); state.chosen = null; render();
});

// tick: the countdown moves, and a door time that has passed drops off
setInterval(() => { if (!dlg.open) render(); }, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');

render();
load();
