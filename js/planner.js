// Journey planner. Pure functions over data/timetable.json; no DOM.
import { ROUTE } from './route.js';

export const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
export const fmt = (min) => {
  const d = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(d / 60)).padStart(2, '0')}:${String(d % 60).padStart(2, '0')}`;
};

// Taipei wall clock, whatever the phone's zone.
export function taipeiNow(date = new Date()) {
  const t = new Date(date.getTime() + 8 * 3600e3);
  return { date: t.toISOString().slice(0, 10), weekday: t.getUTCDay(), min: t.getUTCHours() * 60 + t.getUTCMinutes() + t.getUTCSeconds() / 60 };
}
export const addDays = (ymd, n) => new Date(Date.parse(ymd + 'T00:00:00Z') + n * 86400e3).toISOString().slice(0, 10);

const legById = (id) => ROUTE.mrt.find((l) => l.id === id);

// ---- MRT: departures from a station timetable, or a headway window when only frequencies are published
function mrtService(data, legId, weekday) {
  const d = data.mrt?.[legId];
  if (!d) return null;
  const tt = (d.timetable || []).find((t) => t.days.includes(weekday));
  const fl = (d.firstLast || []).find((t) => t.days.includes(weekday)) || (d.firstLast || [])[0];
  const fq = (d.frequency || []).find((f) => f.days.includes(weekday)) || (d.frequency || [])[0];
  return {
    run: d.run ?? null,
    times: tt ? [...new Set(tt.times)].map(toMin).sort((a, b) => a - b) : null,
    first: fl?.first ? toMin(fl.first) : fq?.start ? toMin(fq.start) : null,
    last: fl?.last ? toMin(fl.last) : fq?.end ? toMin(fq.end) : null,
    headwayAt(min) {
      if (!fq) return null;
      const h = (fq.headways || []).find((x) => toMin(x.from) <= min && min < (toMin(x.to) || 1440));
      return h ? (h.max || h.min) : Math.max(...(fq.headways || []).map((x) => x.max || x.min || 0)) || null;
    },
  };
}

// Leaving the platform no earlier than `t`: the train taken and when it arrives.
function mrtForward(svc, t) {
  if (!svc || svc.run == null) return null;
  if (svc.times) {
    const dep = svc.times.find((x) => x >= t);
    return dep == null ? null : { dep, arr: dep + svc.run, exact: true };
  }
  if (svc.first != null && t < svc.first) t = svc.first;
  if (svc.last != null && t > svc.last) return null;
  const hw = svc.headwayAt(t) ?? 0;
  return { dep: t, arr: t + hw + svc.run, wait: hw, exact: false };
}

// Arriving at the far platform no later than `t`: the latest train that does it.
function mrtBackward(svc, t) {
  if (!svc || svc.run == null) return null;
  if (svc.times) {
    const deps = svc.times.filter((x) => x + svc.run <= t);
    if (!deps.length) return null;
    const dep = deps[deps.length - 1];
    return { dep, arr: dep + svc.run, exact: true };
  }
  // on the platform `dep`, worst case a full headway before the train comes
  const hw = svc.headwayAt(t - svc.run) ?? 0;
  const dep = t - svc.run - hw;
  if (svc.first != null && dep + hw < svc.first) return null;
  if (svc.last != null && dep > svc.last) return null;
  return { dep, arr: t, wait: hw, exact: false };
}

function traTrains(data, date, dir, settings) {
  const day = data.tra?.[date];
  if (!day) return null;
  let list = day[dir] || [];
  if (settings.trainTypes === 'local') list = list.filter((t) => /區間/.test(t.type));
  return list.map((t) => {
    const dep = toMin(t.dep); let arr = toMin(t.arr);
    if (arr < dep) arr += 1440;
    return { ...t, depMin: dep, arrMin: arr };
  });
}

function busTrips(data, dir, weekday, settings) {
  return (data.bus?.[dir] || [])
    .filter((b) => settings.routes.includes(b.route) && (!b.days?.length || b.days.includes(weekday)))
    .map((b) => {
      const dep = toMin(b.dep);
      const arr = b.arr ? toMin(b.arr) : dep + settings.busRide;
      return { ...b, depMin: dep, arrMin: arr, arrEstimated: !b.arr };
    })
    .sort((a, b) => a.depMin - b.depMin);
}

const mrtLeg = (id, r) => ({ kind: 'mrt', line: legById(id).line, title: legById(id).lineName, from: legById(id).fromName, to: legById(id).toName, dep: r.dep, arr: r.arr, exact: r.exact, wait: r.wait });

// ---- Outbound: anchored on each train from Kaohsiung. Work back to the front door, forward to the bus.
function planOut(data, now, s) {
  const trains = traTrains(data, now.date, 'out', s);
  if (!trains) return { error: 'no-tra-date' };
  const red = mrtService(data, 'o-red', now.weekday), orange = mrtService(data, 'o-orange', now.weekday);
  const buses = busTrips(data, 'out', now.weekday, s);
  const plans = [];
  for (const tr of trains) {
    const r = mrtBackward(red, tr.depMin - s.xferTra); if (!r) continue;
    const o = mrtBackward(orange, r.dep - s.xferMrt); if (!o) continue;
    const leave = o.dep - s.walkHomeMrt;
    const atHub = tr.arrMin + s.xferBus;
    const bus = buses.find((b) => b.depMin >= atHub) || null;
    plans.push({
      leave, anchor: tr.no,
      arrive: bus ? bus.arrMin + s.walkHomeBus : null,
      legs: [
        { kind: 'walk', title: '走到哈瑪星站', dep: leave, arr: o.dep, mins: s.walkHomeMrt },
        mrtLeg('o-orange', o),
        { kind: 'xfer', title: '美麗島轉紅線', mins: s.xferMrt, wait: r.dep - o.arr - s.xferMrt },
        mrtLeg('o-red', r),
        { kind: 'xfer', title: '轉乘台鐵', mins: s.xferTra, wait: tr.depMin - r.arr - s.xferTra },
        { kind: 'tra', title: `${tr.type} ${tr.no}`, from: ROUTE.tra.a, to: ROUTE.tra.b, dep: tr.depMin, arr: tr.arrMin, exact: true },
        { kind: 'xfer', title: '走到屏東轉運站', mins: s.xferBus, wait: bus ? bus.depMin - tr.arrMin - s.xferBus : null },
        bus
          ? { kind: 'bus', title: `屏東客運 ${bus.route}`, from: ROUTE.bus.hubName, to: ROUTE.bus.homeName, dep: bus.depMin, arr: bus.arrMin, exact: !bus.arrEstimated, arrEstimated: bus.arrEstimated }
          : { kind: 'bus', title: '屏東客運', from: ROUTE.bus.hubName, to: ROUTE.bus.homeName, none: true },
      ],
    });
  }
  return { plans };
}

// ---- Return: anchored on each bus from the village. Forward through the train and both MRT lines.
function planBack(data, now, s) {
  const trains = traTrains(data, now.date, 'back', s);
  if (!trains) return { error: 'no-tra-date' };
  const red = mrtService(data, 'b-red', now.weekday), orange = mrtService(data, 'b-orange', now.weekday);
  const buses = busTrips(data, 'back', now.weekday, s);
  const plans = [];
  for (const bus of buses) {
    const leave = bus.depMin - s.walkHomeBus;
    const tr = trains.find((t) => t.depMin >= bus.arrMin + s.xferBus);
    if (!tr) continue;
    const r = mrtForward(red, tr.arrMin + s.xferTra);
    const o = r && mrtForward(orange, r.arr + s.xferMrt);
    plans.push({
      leave, anchor: bus.route + '@' + bus.dep,
      arrive: o ? o.arr : null,
      legs: [
        { kind: 'walk', title: '走到復興新村站牌', dep: leave, arr: bus.depMin, mins: s.walkHomeBus },
        { kind: 'bus', title: `屏東客運 ${bus.route}`, from: ROUTE.bus.homeName, to: ROUTE.bus.hubName, dep: bus.depMin, arr: bus.arrMin, exact: !bus.arrEstimated, arrEstimated: bus.arrEstimated },
        { kind: 'xfer', title: '走到屏東車站', mins: s.xferBus, wait: tr.depMin - bus.arrMin - s.xferBus },
        { kind: 'tra', title: `${tr.type} ${tr.no}`, from: ROUTE.tra.b, to: ROUTE.tra.a, dep: tr.depMin, arr: tr.arrMin, exact: true },
        { kind: 'xfer', title: '轉乘捷運紅線', mins: s.xferTra, wait: r ? r.dep - tr.arrMin - s.xferTra : null },
        r ? mrtLeg('b-red', r) : { kind: 'mrt', line: 'R', title: '紅線', from: '高雄車站', to: '美麗島', none: true },
        { kind: 'xfer', title: '美麗島轉橘線', mins: s.xferMrt, wait: o && r ? o.dep - r.arr - s.xferMrt : null },
        o ? mrtLeg('b-orange', o) : { kind: 'mrt', line: 'O', title: '橘線', from: '美麗島', to: '哈瑪星', none: true },
      ],
    });
  }
  return { plans };
}

export function plan(data, direction, at, settings) {
  const now = taipeiNow(at);
  const run = direction === 'out' ? planOut : planBack;
  const res = run(data, now, settings);
  if (res.error) return { ...res, now };
  const upcoming = keepLatest(res.plans.filter((p) => p.leave >= now.min - 0.5));
  if (upcoming.length) return { now, plans: upcoming, day: 'today' };
  // nothing left today: tomorrow's first few
  const t = { date: addDays(now.date, 1), weekday: (now.weekday + 1) % 7, min: 0 };
  const res2 = run(data, t, settings);
  return { now, plans: keepLatest(res2.plans || []), day: 'tomorrow', error: res2.error };
}

// Leaving earlier only to land at the same time is no use: keep the latest door time for each arrival.
function keepLatest(plans) {
  const sorted = [...plans].sort((a, b) => a.leave - b.leave);
  return sorted.filter((p, i) => p.arrive == null || !sorted.slice(i + 1).some((q) => q.arrive != null && q.arrive <= p.arrive));
}

// The commute most people are on at this hour.
export const defaultDirection = (at) => (taipeiNow(at).min < 14 * 60 ? 'out' : 'back');
