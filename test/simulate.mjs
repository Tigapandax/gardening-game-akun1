// Headless Dawnbeds tests: the autopilot must win, idle play must lose, and the
// screenshot scenes must show several growth stages, a pest and real progress.
// Run: node test/simulate.mjs

import { createRandom } from '../game/src/random.js';
import { createGarden } from '../game/src/garden.js';
import { describeResult, runAutopilot, runIdle } from '../game/src/autopilot.js';
import { stageShot } from '../game/src/shots.js';

let failures = 0;
function check(label, condition, detail) {
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${label}  ${detail ?? ''}`);
  if (!condition) failures += 1;
}

for (const seed of [7, 1, 42, 123, 2026]) {
  const garden = createGarden(createRandom(seed));
  runAutopilot(garden);
  const r = describeResult(garden);
  console.log(`autopilot seed=${seed}:`, JSON.stringify(r));
  check(`autopilot wins seed ${seed}`, r.result === 'won', `coins=${r.coins} day=${r.day} harvests=${r.harvests}`);
  check(`autopilot harvests often seed ${seed}`, r.harvests >= 20, `harvests=${r.harvests}`);
}

for (const seed of [7, 1, 42]) {
  const garden = createGarden(createRandom(seed));
  runIdle(garden);
  const r = describeResult(garden);
  console.log(`idle seed=${seed}:`, JSON.stringify(r));
  check(`idle loses seed ${seed}`, r.result === 'lost', `coins=${r.coins} living=${r.livingCrops} reason=${r.loseReason}`);
  check(`idle crops die seed ${seed}`, r.livingCrops === 0, `living=${r.livingCrops}`);
}

{
  const garden = createGarden(createRandom(7));
  const staged = stageShot('cover', garden);
  const stages = new Set(garden.state.beds.filter((b) => b.cropId && !b.dead).map((b) => garden.stageOf(b)));
  const pests = garden.state.beds.filter((b) => b.pest).length;
  const ripe = garden.state.beds.filter((b) => garden.isRipe(b)).length;
  const cropKinds = new Set(garden.state.beds.filter((b) => b.cropId).map((b) => b.cropId));
  console.log(`cover scene: day=${garden.state.day} coins=${garden.state.coins} stages=${[...stages].join(',')} pests=${pests} ripe=${ripe} basket=${garden.basketCount()} crops=${[...cropKinds].join('+')} screen=${staged.screen}`);
  check('cover shows 3+ growth stages', stages.size >= 3, `stages=${[...stages].join(',')}`);
  check('cover shows a ripe crop', ripe >= 1, `ripe=${ripe}`);
  check('cover shows pests', pests >= 1, `pests=${pests}`);
  check('cover shows 3+ crop kinds', cropKinds.size >= 3, `crops=${[...cropKinds].join('+')}`);
  check('cover shows progress', garden.state.harvests >= 3 || garden.state.coins > 30, `harvests=${garden.state.harvests} coins=${garden.state.coins}`);
}

{
  const garden = createGarden(createRandom(7));
  stageShot('growth', garden);
  const young = garden.state.beds.filter((b) => b.cropId && !b.dead).length;
  const stages = new Set(garden.state.beds.filter((b) => b.cropId && !b.dead).map((b) => garden.stageOf(b)));
  const ripe = garden.state.beds.filter((b) => garden.isRipe(b)).length;
  console.log(`growth scene: day=${garden.state.day} crops=${young} coins=${garden.state.coins} stages=${[...stages].join(',')} ripe=${ripe}`);
  check('growth scene is early', garden.state.day <= 6 && young >= 6, `day=${garden.state.day} crops=${young}`);
  check('growth scene shows 3+ stages', stages.size >= 3, `stages=${[...stages].join(',')}`);
  check('growth scene shows a ripe crop', ripe >= 1, `ripe=${ripe}`);
}

{
  const garden = createGarden(createRandom(7));
  stageShot('harvest', garden);
  const ripe = garden.state.beds.filter((b) => garden.isRipe(b)).length;
  console.log(`harvest scene: day=${garden.state.day} coins=${garden.state.coins} ripe=${ripe} basket=${garden.basketCount()} harvests=${garden.state.harvests}`);
  check('harvest scene is late and rich', garden.state.day >= 19 && garden.state.harvests >= 15, `day=${garden.state.day} harvests=${garden.state.harvests}`);
  check('harvest scene shows ripe crops', ripe >= 2, `ripe=${ripe}`);
  check('harvest scene shows a filled basket', garden.basketCount() >= 1, `basket=${garden.basketCount()}`);
}

{
  const garden = createGarden(createRandom(7));
  const staged = stageShot('win', garden);
  const r = describeResult(garden);
  console.log('win scene:', JSON.stringify(r), `screen=${staged.screen}`);
  check('win scene wins', r.result === 'won' && staged.screen === 'won', `coins=${r.coins}`);
}

console.log(failures === 0 ? '\nALL TESTS PASSED' : `\n${failures} TEST(S) FAILED`);
process.exitCode = failures === 0 ? 0 : 1;
