import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { plan, fmt } from '../js/planner.js';
import { DEFAULTS } from '../js/route.js';
const data = JSON.parse(readFileSync(new URL('./fixture.json', import.meta.url)));
const at = (hhmm) => { const d = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); return new Date(`${d}T${hhmm}:00+08:00`); };
for (const [dir, t] of [['out', '07:00'], ['back', '17:30'], ['out', '23:55']]) {
  const r = plan(data, dir, at(t), DEFAULTS);
  assert.ok(r.plans.length, `${dir} ${t} has plans`);
  const p = r.plans[0];
  for (let i = 1; i < p.legs.length; i++) {
    const a = p.legs[i - 1], b = p.legs[i];
    if (a.arr != null && b.dep != null && !b.none) assert.ok(b.dep >= a.arr - 0.01, `${dir}: leg ${i} leaves before previous arrives`);
  }
  console.log(dir, t, r.day, 'leave', fmt(p.leave), 'arrive', p.arrive == null ? '-' : fmt(p.arrive), p.legs.filter((l) => l.dep != null).map((l) => `${l.title} ${fmt(l.dep)}-${fmt(l.arr)}`).join(' | '));
}
// bus legs always take exactly 13 minutes
for (const dir of ['out', 'back']) {
  const r = plan(data, dir, at('09:00'), DEFAULTS);
  const bus = r.plans[0].legs.find((l) => l.kind === 'bus' && !l.none);
  assert.equal(bus.arr - bus.dep, 13, `${dir}: bus ride is 13 min`);
}
console.log('ok');
