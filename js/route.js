// The one commute this app knows. Station IDs follow TDX (KRTC / TRA).
// Station order on a KRTC line: R4A sits between R4 and R5, RK1 lies beyond R24, OT1 beyond O14.
export const stationOrder = (id) => {
  const m = /^([A-Z]+)(\d+)(A?)$/.exec(id || '');
  if (!m) return NaN;
  const [, p, n, a] = m;
  if (p === 'RK') return 24 + Number(n);
  if (p === 'OT') return 14 + Number(n);
  return Number(n) + (a ? 0.5 : 0);
};

export const ROUTE = {
  mrt: [
    // outbound
    { id: 'o-orange', line: 'O', from: 'O1', to: 'O5', fromName: '哈瑪星', toName: '美麗島', lineName: '橘線', dir: +1 },
    { id: 'o-red', line: 'R', from: 'R10', to: 'R11', fromName: '美麗島', toName: '高雄車站', lineName: '紅線', dir: +1 },
    // return
    { id: 'b-red', line: 'R', from: 'R11', to: 'R10', fromName: '高雄車站', toName: '美麗島', lineName: '紅線', dir: -1 },
    { id: 'b-orange', line: 'O', from: 'O5', to: 'O1', fromName: '美麗島', toName: '哈瑪星', lineName: '橘線', dir: -1 },
  ],
  tra: { a: '高雄', b: '屏東' },
  bus: { routes: ['8202', '8203', '8208'], hub: ['屏東轉運站'], home: ['復興新村'], hubName: '屏東轉運站', homeName: '復興新村' },
};

// A train runs our way when its destination lies past the alight station.
for (const leg of ROUTE.mrt) {
  const to = stationOrder(leg.to);
  leg.towards = { includes: (dest) => typeof dest === 'string' && dest[0] === leg.line && (leg.dir > 0 ? stationOrder(dest) >= to : stationOrder(dest) <= to) };
}

// Minutes the planner adds between legs. Estimates the rider tunes in settings.
// Pingtung bus ride between 屏東轉運站 and 復興新村, fixed by the rider.
export const BUS_RIDE_MIN = 13;

export const DEFAULTS = {
  walkHomeMrt: 5,   // 住處 → 哈瑪星站月台
  xferMrt: 4,       // 美麗島 橘線 ↔ 紅線
  xferTra: 6,       // 捷運高雄車站 ↔ 台鐵月台
  xferBus: 5,       // 屏東車站 ↔ 屏東轉運站
  walkHomeBus: 5,   // 復興新村站牌 ↔ 住處
  routes: ['8202', '8203', '8208'],
  trainTypes: 'all',
};
