#!/usr/bin/env node
// Pulls real timetables from the MOTC TDX API and writes data/timetable.json.
// Runs in GitHub Actions with TDX_CLIENT_ID / TDX_CLIENT_SECRET as repository secrets,
// so the key never reaches the browser.
//
//   TDX_CLIENT_ID=... TDX_CLIENT_SECRET=... node scripts/sync.mjs [--days 8] [--out data/timetable.json]

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { ROUTE } from '../js/route.js';

const BASE = 'https://tdx.transportdata.tw/api/basic';
const TOKEN_URL = 'https://tdx.transportdata.tw/auth/realms/TDXConnect/protocol/openid-connect/token';

const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const DAYS = Number(arg('--days', 8));
const OUT = arg('--out', 'data/timetable.json');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function token() {
  const id = process.env.TDX_CLIENT_ID, secret = process.env.TDX_CLIENT_SECRET;
  if (!id || !secret) throw new Error('TDX_CLIENT_ID / TDX_CLIENT_SECRET are not set');
  const r = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: id, client_secret: secret }),
  });
  if (!r.ok) throw new Error(`token request failed: ${r.status} ${await r.text()}`);
  return (await r.json()).access_token;
}

let TOKEN = '';
async function get(path, { optional = false } = {}) {
  const url = BASE + path + (path.includes('?') ? '&' : '?') + '%24format=JSON';
  for (let attempt = 0; attempt < 7; attempt++) {
    const r = await fetch(url, { headers: { authorization: `Bearer ${TOKEN}`, 'accept-encoding': 'gzip' } });
    if (r.status === 429) {
      const wait = Number(r.headers.get('retry-after')) * 1000 || 3000 * 2 ** attempt;
      console.warn(`  429 on ${path}, waiting ${Math.round(wait / 1000)}s`);
      await sleep(wait); continue;
    }
    if (!r.ok) {
      if (optional) { console.warn(`  skip ${path}: ${r.status}`); return null; }
      throw new Error(`${path}: ${r.status} ${(await r.text()).slice(0, 200)}`);
    }
    await sleep(700); // stay under the per-second limit
    return r.json();
  }
  throw new Error(`${path}: rate limited`);
}

const zh = (n) => (n && n.Zh_tw) || '';
const hhmm = (t) => (t || '').slice(0, 5);
const ymd = (d) => d.toISOString().slice(0, 10);
const DAY_KEYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const daysOf = (sd) => DAY_KEYS.map((k, i) => (sd && sd[k] ? i : -1)).filter((i) => i >= 0);

// ---------- Taiwan Railway: daily OD timetables, one call per date and direction
async function tra() {
  const st = await get('/v3/Rail/TRA/Station');
  const stations = st.Stations || st;
  const find = (name) => {
    const s = stations.find((x) => zh(x.StationName) === name);
    if (!s) throw new Error(`TRA station not found: ${name}`);
    return s.StationID;
  };
  const ks = find(ROUTE.tra.a), pt = find(ROUTE.tra.b);
  const out = {};
  const now = new Date(Date.now() + 8 * 3600e3); // Taipei date
  for (let i = 0; i < DAYS; i++) {
    const date = ymd(new Date(now.getTime() + i * 86400e3));
    const pair = async (o, d) => {
      const j = await get(`/v3/Rail/TRA/DailyTrainTimetable/OD/${o}/to/${d}/${date}`, { optional: true });
      const list = (j && (j.TrainTimetables || j)) || [];
      return list.map((t) => {
        const a = t.StopTimes.find((s) => s.StationID === o), b = t.StopTimes.find((s) => s.StationID === d);
        return { no: t.TrainInfo.TrainNo, type: zh(t.TrainInfo.TrainTypeName).replace(/\(.*\)/, ''), dep: hhmm(a.DepartureTime), arr: hhmm(b.ArrivalTime) };
      }).sort((x, y) => x.dep.localeCompare(y.dep));
    };
    out[date] = { out: await pair(ks, pt), back: await pair(pt, ks) };
    console.log(`  TRA ${date}: ${out[date].out.length} out, ${out[date].back.length} back`);
  }
  return out;
}

// ---------- Kaohsiung MRT: station timetables when published, headways otherwise
async function mrt() {
  const s2s = await get('/v2/Rail/Metro/S2STravelTime/KRTC');
  const runBetween = (from, to) => {
    for (const line of s2s) {
      const tt = line.TravelTimes || [];
      // walk the line in whichever direction connects the two stations
      for (const dir of [tt, [...tt].reverse()]) {
        let on = false, sec = 0;
        for (const seg of dir) {
          const [f, t] = dir === tt ? [seg.FromStationID, seg.ToStationID] : [seg.ToStationID, seg.FromStationID];
          if (f === from) on = true;
          if (on) sec += (seg.RunTime || 0) + (t === to ? 0 : seg.StopTime || 0);
          if (on && t === to) return Math.round(sec / 60);
        }
      }
    }
    return null;
  };

  const tables = await get('/v2/Rail/Metro/StationTimeTable/KRTC', { optional: true }) || [];
  const freq = await get('/v2/Rail/Metro/Frequency/KRTC', { optional: true }) || [];
  const firstLast = await get('/v2/Rail/Metro/FirstLastTimetable/KRTC', { optional: true }) || [];

  const legs = {};
  for (const leg of ROUTE.mrt) {
    const run = runBetween(leg.from, leg.to);
    // a timetable at the boarding station heading the right way: its destination lies beyond the alight station
    const rows = tables.filter((t) => t.StationID === leg.from && leg.towards.includes(t.DestinationStaionID || t.DestinationStationID));
    const deps = rows.map((t) => ({ days: daysOf(t.ServiceDay), times: (t.Timetables || []).map((x) => hhmm(x.DepartureTime || x.ArrivalTime)).filter(Boolean).sort() }))
      .filter((r) => r.times.length);
    const fl = firstLast.filter((t) => t.StationID === leg.from && leg.towards.includes(t.DestinationStationID))
      .map((t) => ({ days: daysOf(t.TrainDate || t.ServiceDay), first: hhmm(t.FirstTrainTime), last: hhmm(t.LastTrainTime) }));
    const hw = freq.filter((f) => f.LineID === leg.line).map((f) => ({
      days: daysOf(f.ServiceDay),
      start: hhmm(f.OperationTime?.StartTime), end: hhmm(f.OperationTime?.EndTime),
      headways: (f.Headways || []).map((h) => ({ from: hhmm(h.StartTime), to: hhmm(h.EndTime), min: h.MinHeadwayMins, max: h.MaxHeadwayMins })),
    }));
    legs[leg.id] = { run, timetable: deps, firstLast: fl, frequency: hw };
    console.log(`  MRT ${leg.id}: run ${run} min, ${deps.length} timetables, ${hw.length} frequency rows`);
  }
  return legs;
}

// ---------- Pingtung bus: intercity schedules for each route, filtered to our two stops
async function bus() {
  const trips = { out: [], back: [] };
  const stopsSeen = {};
  for (const route of ROUTE.bus.routes) {
    let kind = 'InterCity';
    let sched = await get(`/v2/Bus/Schedule/InterCity/${encodeURIComponent(route)}`, { optional: true });
    if (!sched || !sched.length) { kind = 'City/PingtungCounty'; sched = await get(`/v2/Bus/Schedule/City/PingtungCounty/${encodeURIComponent(route)}`, { optional: true }); }
    if (!sched || !sched.length) { console.warn(`  bus ${route}: no schedule`); continue; }
    const stopsOfRoute = await get(`/v2/Bus/StopOfRoute/${kind}/${encodeURIComponent(route)}`, { optional: true }) || [];
    for (const sr of stopsOfRoute) for (const s of sr.Stops || []) stopsSeen[zh(s.StopName)] = true;

    for (const sub of sched) {
      if (zh(sub.RouteName) !== route && !zh(sub.SubRouteName).startsWith(route)) continue;
      for (const tt of sub.Timetables || []) {
        const st = tt.StopTimes || [];
        const at = (names) => st.find((s) => names.includes(zh(s.StopName)));
        const hub = at(ROUTE.bus.hub), home = at(ROUTE.bus.home);
        const days = daysOf(tt.ServiceDay);
        const time = (s) => s && hhmm(s.DepartureTime || s.ArrivalTime);
        if (hub && (!home || hub.StopSequence < home.StopSequence)) {
          trips.out.push({ route, dep: time(hub), arr: home ? time(home) : null, days, via: zh(sub.SubRouteName) || route });
        } else if (home && (!hub || home.StopSequence < hub.StopSequence)) {
          trips.back.push({ route, dep: time(home), arr: hub ? time(hub) : null, days, via: zh(sub.SubRouteName) || route });
        } else if (st.length === 1 && hub) {
          // timetable only lists the origin stop: trust direction 0 = from the hub
          (sub.Direction === 1 ? trips.back : trips.out).push({ route, dep: time(hub), arr: null, days, via: zh(sub.SubRouteName) || route });
        }
      }
    }
    console.log(`  bus ${route} (${kind}): ${trips.out.length} out / ${trips.back.length} back so far`);
  }
  for (const k of ['out', 'back']) trips[k].sort((a, b) => a.dep.localeCompare(b.dep));
  const homeMatches = Object.keys(stopsSeen).filter((n) => ROUTE.bus.home.includes(n));
  return { ...trips, homeStops: homeMatches };
}

TOKEN = await token();
console.log('TDX token ok');
const data = {
  generatedAt: new Date().toISOString(),
  source: 'MOTC TDX',
  tra: await tra(),
  mrt: await mrt(),
  bus: await bus(),
};
await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify(data));
console.log(`wrote ${OUT}`);
