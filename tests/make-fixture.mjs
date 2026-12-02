// SYNTHETIC test data in the shape scripts/sync.mjs writes. Never deployed: the app only reads data/timetable.json.
import { writeFile } from 'node:fs/promises';
const pad = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const every = (from, to, step) => { const a = []; for (let m = from; m <= to; m += step) a.push(pad(m)); return a; };
const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
const tra = {};
for (let i = 0; i < 3; i++) {
  const d = new Date(Date.parse(today) + i * 86400e3).toISOString().slice(0, 10);
  const mk = (start) => every(start, 23 * 60, 20).map((t, k) => ({ no: String(3100 + k * 2), type: k % 4 ? '區間車' : '自強', dep: t, arr: pad(toM(t) + (k % 4 ? 24 : 19)) }));
  tra[d] = { out: mk(5 * 60 + 40), back: mk(5 * 60 + 50) };
}
function toM(t) { const [h, m] = t.split(':').map(Number); return h * 60 + m; }
const all = [0, 1, 2, 3, 4, 5, 6];
const freq = (line) => [{ days: all, start: '06:00', end: '23:59', headways: [{ from: '06:00', to: '23:59', min: 6, max: 8 }] }];
const mrt = {
  'o-orange': { run: 7, timetable: [], firstLast: [{ days: all, first: '06:00', last: '23:30' }], frequency: freq('O') },
  'o-red': { run: 2, timetable: [], firstLast: [{ days: all, first: '06:00', last: '23:40' }], frequency: freq('R') },
  'b-red': { run: 2, timetable: [], firstLast: [{ days: all, first: '06:00', last: '23:40' }], frequency: freq('R') },
  'b-orange': { run: 7, timetable: [], firstLast: [{ days: all, first: '06:00', last: '23:30' }], frequency: freq('O') },
};
const routes = ['8202', '8203', '8208'];
const bus = {
  out: every(6 * 60 + 10, 21 * 60, 35).map((t, k) => ({ route: routes[k % 3], dep: t, arr: null, days: all })),
  back: every(5 * 60 + 50, 20 * 60, 40).map((t, k) => ({ route: routes[k % 3], dep: t, arr: null, days: all })),
  homeStops: ['復興村'],
};
await writeFile(process.argv[2] || 'tests/fixture.json', JSON.stringify({ generatedAt: new Date().toISOString(), source: 'SYNTHETIC FIXTURE', tra, mrt, bus }));
