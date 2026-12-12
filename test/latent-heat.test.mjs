import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import L from '../lib.js';

const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const libSource = readFileSync(new URL('../lib.js', import.meta.url), 'utf8');

function close(actual, expected, tolerance, what) {
  assert.ok(Math.abs(actual - expected) <= Math.abs(expected) * tolerance,
    `${what}: expected about ${expected}, got ${actual}`);
}

test('melting, boiling and plain warming', () => {
  assert.equal(L.meltEnergy(0.5), 167000);
  assert.equal(L.meltEnergy(2), 668000);
  assert.equal(L.boilEnergy(0.5), 1130000);
  assert.equal(L.heatEnergy(0.5, 4186, 60), 125580);
  assert.equal(L.heatEnergy(1, 2100, -10), -21000, 'a fall in temperature gives out heat, so the sign follows');
  assert.equal(L.LF, 334000);
  assert.equal(L.LV, 2260000);
});

test('the whole curve from ice to steam, stage by stage', () => {
  const c = L.curve({ massKg: 0.2, startC: -10 });
  assert.equal(c.stages.length, 4);
  assert.equal(c.stages[0].name, 'تسخين الجليد');
  assert.equal(c.stages[0].energyJ, 4200);
  assert.equal(c.stages[1].energyJ, 66800);
  assert.equal(c.stages[2].energyJ, 83720);
  assert.equal(c.stages[3].energyJ, 452000);
  assert.equal(c.totalJ, 606720);
  const fromZero = L.curve({ massKg: 0.2, startC: 0 });
  assert.equal(fromZero.stages.length, 3, 'no ice warming stage when it starts at zero');
  assert.equal(fromZero.totalJ, 602520);
});

test('ice in water: the case where all of it melts', () => {
  const m = L.mixture({ waterMassKg: 0.2, waterTempC: 80, iceMassKg: 0.05, iceTempC: 0 });
  assert.equal(m.allMelted, true);
  assert.equal(m.heatAvailableJ, 66976);
  assert.equal(m.heatToMeltAllJ, 16700);
  close(m.finalC, 48.04, 1e-3, 'where the mixture settles');
  assert.equal(m.iceLeftKg, 0);
  assert.match(m.message, /الجليد كله ينصهر/);
});

test('ice in water: the case where it does not all melt, and the case where nothing melts', () => {
  const m = L.mixture({ waterMassKg: 0.1, waterTempC: 20, iceMassKg: 0.2, iceTempC: 0 });
  assert.equal(m.allMelted, false);
  assert.equal(m.finalC, 0);
  close(m.meltedKg, 0.02507, 1e-3, 'how much of it melts');
  close(m.iceLeftKg, 0.17493, 1e-3, 'how much is left');
  assert.match(m.message, /يتبقى/);
  const cold = L.mixture({ waterMassKg: 0.01, waterTempC: 5, iceMassKg: 0.5, iceTempC: -20 });
  assert.equal(cold.allMelted, false);
  assert.equal(cold.meltedKg, 0);
  assert.equal(cold.iceLeftKg, 0.5);
  assert.match(cold.message, /مش كفاية/);
});

test('the latent heat a heater implies', () => {
  const r = L.latentFromHeater({ powerW: 100, timeS: 300, massKg: 0.088 });
  assert.equal(r.energyJ, 30000);
  close(r.latent, 340909, 1e-4, 'the latent heat');
  assert.equal(r.withLosses, false);
  const lossy = L.latentFromHeater({ powerW: 100, timeS: 300, massKg: 0.088, lossPowerW: 20 });
  assert.equal(lossy.energyJ, 24000);
  close(lossy.latent, 272727, 1e-4, 'the latent heat once the losses are taken off');
  assert.equal(lossy.withLosses, true);
});

test('the latent heat a mixture implies', () => {
  const r = L.latentFromMixture({ waterMassKg: 0.2, waterTempC: 40, iceMassKg: 0.05, finalTempC: 12 });
  close(r.heatFromWaterJ, 23441.6, 1e-4, 'heat the water gave up');
  close(r.heatToWarmMeltJ, 2511.6, 1e-4, 'heat the melt water took');
  close(r.latent, 418600, 1e-3, 'the latent heat');
  assert.equal(r.latentKj, 418.6);
});

test('what the tool refuses instead of guessing', () => {
  assert.throws(() => L.meltEnergy(0), /أكبر من صفر/);
  assert.throws(() => L.meltEnergy(-1), /أكبر من صفر/);
  assert.throws(() => L.heatEnergy('abc', 4186, 10), /لازم يكون رقم/);
  assert.throws(() => L.curve({ massKg: 0.1, startC: 150 }), /100 أو أقل/);
  assert.throws(() => L.mixture({ waterMassKg: 0.1, waterTempC: 20, iceMassKg: 0.1, iceTempC: 5 }), /صفر أو أقل/);
  assert.throws(() => L.mixture({ waterMassKg: 0.1, waterTempC: -5, iceMassKg: 0.1, iceTempC: 0 }), /صفر أو أعلى/);
  assert.throws(() => L.latentFromHeater({ powerW: 100, timeS: 300, massKg: 0.1, lossPowerW: 150 }), /الفقد في القدرة/);
  assert.throws(() => L.latentFromMixture({ waterMassKg: 0.2, waterTempC: 40, iceMassKg: 0.05, finalTempC: 0 }), /أعلى من صفر/);
  assert.throws(() => L.latentFromMixture({ waterMassKg: 0.2, waterTempC: 40, iceMassKg: 0.05, finalTempC: 45 }), /أقل من درجة حرارة الماء/);
});

test('the library on its own with no module around it, and the page wired to it', () => {
  const sandbox = {};
  vm.runInNewContext(libSource, sandbox);
  assert.ok(sandbox.LatentHeat, 'the global was not defined in a bare context');
  const bare = sandbox.LatentHeat;
  assert.equal(bare.meltEnergy(0.5), 167000);
  assert.equal(bare.curve({ massKg: 0.2, startC: -10 }).totalJ, 606720);
  assert.equal(bare.LF, L.LF);

  assert.match(page, /src="lib\.js"/);
  assert.match(page, /Amer Karim/);
  assert.match(page, /window\.LatentHeat/);
  assert.match(page, /class="ltr"/);
  assert.match(page, /unicode-bidi/);
  assert.match(page, /dir="rtl"/);
  const used = new Set();
  for (const m of page.matchAll(/\bL\.([A-Za-z]+)\(/g)) used.add(m[1]);
  assert.ok(used.size >= 4, 'the page barely calls the library');
  for (const name of used) {
    assert.equal(typeof L[name], 'function', `the page calls L.${name} and the library has no such function`);
  }
  for (const id of ['curveout', 'mixout', 'heaterout', 'mixlatout']) {
    assert.match(page, new RegExp('id="' + id + '"'), `the page has no ${id} box`);
  }
});