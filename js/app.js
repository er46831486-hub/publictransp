import { plan, fmt, taipeiNow, defaultDirection } from './planner.js';
import { DEFAULTS, ROUTE } from './route.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const WEEK = '日一二三四五六';

// ---------- settings, per phone
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: keep in memory */ } },
};
let settings = { ...DEFAULTS, ...store.get('settings', {}) };

const params = new URLSearchParams(location.search);
const DATA_URL = params.get('data') || 'data/timetable.json';
const state = { data: null, status: 'loading', error: '', dir: params.get('dir') || defaultDirection(), chosen: null };

// ---------- data: network first, the service worker keeps the last good copy for the tunnel
async function load() {
  try {
    const r = await fetch(DATA_URL, { cache: 'no-cache' });
    if (r.status === 404) { state.status = 'empty'; return render(); }
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    state.data = await r.json();
    state.status = 'ready';
  } catch (e) {
    state.status = 'error'; state.error = e.message;
  }
  render();
}

// ---------- render
const panel = $('#panel');

function render() {
  const now = taipeiNow();
  $('#clock').textContent = `週${WEEK[now.weekday]} ${fmt(now.min)}`;
  for (const b of document.querySelectorAll('.dir button')) {
    const on = b.dataset.dir === state.dir;
    b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1;
    if (on) panel.setAttribute('aria-labelledby', b.id);
  }
  renderFoot();
  if (state.status === 'loading') return (panel.innerHTML = `<section class="ticket ticket--state" aria-busy="true"><div class="skel"><i></i><i></i><i></i></div><p class="visually-hidden">讀取時刻表</p></section>`);
  if (state.status === 'empty') return (panel.innerHTML = emptyState());
  if (state.status === 'error') return (panel.innerHTML = slip('讀不到時刻表', `<p class="state-body">網路斷了，而且手機裡還沒有存過時刻表。連上網路後再開一次。</p><p class="state-body">錯誤：${esc(state.error)}</p>`));

  const res = plan(state.data, state.dir, new Date(), settings);
  if (res.error === 'no-tra-date') return (panel.innerHTML = slip('時刻表過期了', `<p class="state-body">裡面沒有今天的台鐵班次。自動同步可能停了，到 GitHub 的 Actions 頁面重新執行「同步時刻表並部署」。</p>`));
  if (!res.plans.length) return (panel.innerHTML = slip('找不到可搭的組合', `<p class="state-body">今天和明天都排不出完整行程。檢查設定裡勾選的公車路線，或台鐵車種是否只選了區間車。</p>`));

  let chosen = res.plans.find((p) => p.anchor === state.chosen) || res.plans[0];
  if (res.day === 'today' && chosen.leave < now.min - 0.5) chosen = res.plans[0];
  state.chosen = chosen.anchor;

  const stale = staleNote();
  panel.innerHTML = `${stale}${ticket(chosen, res, now)}${line(chosen)}${later(res.plans, chosen)}`;
}

function slip(head, body) {
  return `<div class="ticket-wrap"><section class="ticket ticket--state"><h1 class="state-head">${head}</h1>${body}</section></div>`;
}

function emptyState() {
  return slip('還沒有時刻表', `
    <p class="state-body">網站已經上線，只差交通部 TDX 的金鑰。設定一次之後，每天清晨會自動更新班次。</p>
    <ol>
      <li>到 <a href="https://tdx.transportdata.tw/" rel="noopener">tdx.transportdata.tw</a> 註冊會員，在「資料服務」取得 Client Id 和 Client Secret。</li>
      <li>在 GitHub repo 的 Settings，Secrets and variables，Actions 裡新增 <code>TDX_CLIENT_ID</code> 和 <code>TDX_CLIENT_SECRET</code>。</li>
      <li>到 Actions 頁面執行「同步時刻表並部署」。</li>
    </ol>`);
}

function staleNote() {
  const at = Date.parse(state.data.generatedAt);
  const days = (Date.now() - at) / 86400e3;
  return days > 2 ? `<p class="notice">時刻表已經 ${Math.floor(days)} 天沒更新，班次可能有異動。</p>` : '';
}

function countdown(mins) {
  if (mins < 1) return { n: '0', u: '分', lead: '現在就出門' };
  if (mins < 100) return { n: String(Math.floor(mins)), u: '分', lead: '距離出門還有' };
  const h = Math.floor(mins / 60), m = Math.floor(mins % 60);
  return { n: `${h}:${String(m).padStart(2, '0')}`, u: '小時', lead: '距離出門還有' };
}

function ticket(p, res, now) {
  const anchorLeg = state.dir === 'out' ? p.legs.find((l) => l.kind === 'tra') : p.legs.find((l) => l.kind === 'bus');
  const where = state.dir === 'out' ? `${anchorLeg.title}，${fmt(anchorLeg.dep)} 高雄開` : `${anchorLeg.title}，${fmt(anchorLeg.dep)} 復興新村開`;
  const dest = state.dir === 'out' ? '到住處' : '到哈瑪星站';
  const arrive = p.arrive == null ? '<dd>查無<span class="sub">接駁班次</span></dd>' : `<dd>${fmt(p.arrive)}<span class="sub">${dest}${p.legs.some((l) => l.arrEstimated) ? '，公車車程為預估' : ''}</span></dd>`;
  if (res.day === 'tomorrow') {
    return `<div class="ticket-wrap"><section class="ticket ticket--state">
      <p class="ticket__lead">今天的車已經沒了</p>
      <h1 class="state-head">明天 ${fmt(p.leave)} 出門</h1>
      <p class="ticket__line">${esc(where)}</p>
      <dl class="ticket__meta"><div><dt>出門</dt><dd>${fmt(p.leave)}<span class="sub">明天</span></dd></div><div><dt>抵達</dt>${arrive}</div></dl>
    </section></div>`;
  }
  const c = countdown(p.leave - now.min);
  const urgent = p.leave - now.min < 3;
  return `<div class="ticket-wrap"><section class="ticket${urgent ? ' is-urgent' : ''}" aria-label="下一趟">
    <p class="ticket__lead">${c.lead}</p>
    <h1 class="count"><span class="count__n">${c.n}</span><span class="count__u">${c.u}</span></h1>
    <p class="ticket__line">${esc(where)}</p>
    <dl class="ticket__meta"><div><dt>出門</dt><dd>${fmt(p.leave)}<span class="sub">${state.dir === 'out' ? '從住處' : '從住處走到站牌'}</span></dd></div><div><dt>抵達</dt>${arrive}</div></dl>
  </section></div>`;
}

function waitChip(w) {
  if (w == null) return '';
  const m = Math.max(0, Math.round(w));
  if (!m) return '';
  return `<span class="wait${m >= 15 ? ' wait--long' : ''}">等 ${m} 分</span>`;
}

function line(p) {
  const rows = p.legs.map((l) => {
    if (l.kind === 'walk') return row('walk', fmt(l.dep), l.title, `${l.mins} 分`);
    if (l.kind === 'xfer') return row('xfer', '', `${l.title} ${l.mins} 分 ${waitChip(l.wait)}`, '');
    if (l.none) return row(`${l.kind}${l.line ? '-' + l.line : ''} leg--none`, '', `${l.title} 今天已無班次`, `${l.from} 到 ${l.to}`);
    const kind = l.kind === 'mrt' ? `mrt-${l.line}` : l.kind;
    let sub = `${l.from} <b>${fmt(l.dep)}</b> 到 ${l.to} <b>${fmt(l.arr)}</b>`;
    if (l.kind === 'mrt' && !l.exact) sub += `<br>班距約 ${l.wait} 分，時間已含候車`;
    if (l.arrEstimated) sub += `<br>到站時間依設定的車程 ${settings.busRide} 分預估`;
    return row(kind, fmt(l.dep), l.title, sub);
  });
  const endName = state.dir === 'out' ? '到家' : '哈瑪星站';
  rows.push(row('end', p.arrive == null ? '' : fmt(p.arrive), endName, ''));
  return `<section class="line" aria-labelledby="line-h"><h2 id="line-h">每一段</h2><ol class="legs">${rows.join('')}</ol></section>`;
}

function row(kind, time, title, sub) {
  return `<li class="leg leg--${kind}"><span class="leg__t">${time}</span><span class="leg__rail" aria-hidden="true"></span><div class="leg__body"><p class="leg__title">${title}</p>${sub ? `<p class="leg__sub">${sub}</p>` : ''}</div></li>`;
}

function later(plans, chosen) {
  const list = plans.slice(0, 8).map((p) => {
    const a = state.dir === 'out' ? p.legs.find((l) => l.kind === 'tra') : p.legs.find((l) => l.kind === 'bus');
    return `<li><button class="pick" type="button" data-anchor="${esc(p.anchor)}" aria-pressed="${p === chosen}">
      <span class="pick__leave">${fmt(p.leave)}</span>
      <span class="pick__what">${esc(a.title)}<br>${fmt(a.dep)} 開</span>
      <span class="pick__arr"><b>${p.arrive == null ? '查無' : fmt(p.arrive)}</b>抵達</span>
    </button></li>`;
  }).join('');
  return `<section class="later" aria-labelledby="later-h"><h2 id="later-h">出門時間</h2><ol>${list}</ol></section>`;
}

function renderFoot() {
  const d = state.data;
  const when = d ? new Date(d.generatedAt).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) : null;
  $('#foot').innerHTML = `${when ? `<p>時刻表更新於 ${when}</p>` : ''}<p>資料來源：<a href="https://tdx.transportdata.tw/" rel="noopener">交通部 TDX 運輸資料流通服務</a>。實際發車以現場公告為準。</p>`;
}

// ---------- interaction
document.querySelector('.dir').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-dir]'); if (!b) return;
  state.dir = b.dataset.dir; state.chosen = null; render(); b.focus();
});
document.querySelector('.dir').addEventListener('keydown', (e) => {
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  state.dir = state.dir === 'out' ? 'back' : 'out'; state.chosen = null; render();
  $(`.dir button[data-dir="${state.dir}"]`).focus();
});
panel.addEventListener('click', (e) => {
  const b = e.target.closest('.pick'); if (!b) return;
  state.chosen = b.dataset.anchor; render();
  $('.ticket-wrap')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
});

// settings sheet
const dlg = $('#settings'), form = $('#settings-form');
function fillForm() {
  for (const k of ['walkHomeMrt', 'xferMrt', 'xferTra', 'xferBus', 'walkHomeBus', 'busRide']) form.elements[k].value = settings[k];
  for (const c of form.querySelectorAll('input[name="routes"]')) c.checked = settings.routes.includes(c.value);
  for (const r of form.querySelectorAll('input[name="trainTypes"]')) r.checked = r.value === settings.trainTypes;
}
$('#open-settings').addEventListener('click', () => { fillForm(); dlg.showModal(); });
$('#reset-settings').addEventListener('click', () => { settings = { ...DEFAULTS }; fillForm(); });
form.addEventListener('submit', (e) => {
  if (!form.checkValidity()) { e.preventDefault(); form.reportValidity(); return; }
  const next = { ...settings };
  for (const k of ['walkHomeMrt', 'xferMrt', 'xferTra', 'xferBus', 'walkHomeBus', 'busRide']) next[k] = Number(form.elements[k].value);
  next.routes = [...form.querySelectorAll('input[name="routes"]:checked')].map((c) => c.value);
  if (!next.routes.length) next.routes = [...ROUTE.bus.routes];
  next.trainTypes = form.querySelector('input[name="trainTypes"]:checked')?.value || 'all';
  settings = next; store.set('settings', settings); state.chosen = null; render();
});

// tick: the countdown moves, and a plan whose door time has passed drops off
setInterval(render, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');

render();
load();
