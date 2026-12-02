// Dawnbeds boot: wires the garden rules, renderer, input and sound together,
// runs the animation loop, and stages the ?shot= scenes and the ?auto=1 demo.

import { CROPS, SEASON, VIEW, bedRect } from './config.js';
import { createRandom } from './random.js';
import { RESULT_LOST, RESULT_WON, createGarden } from './garden.js';
import { SCREEN_HELP, SCREEN_LOST, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON, createRenderer } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { autopilotDay } from './autopilot.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const autoMode = params.get('auto') === '1';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const renderer = createRenderer(canvas);
const audio = createAudio();
let garden = createGarden(createRandom(seed));

const ui = {
  screen: SCREEN_TITLE,
  tool: 'seed',
  selectedSeed: 'radish',
  cursorBed: 0,
  mouse: null,
  banner: null,
  bannerUntil: 0,
  particles: [],
  floaters: [],
  watering: 0,
  muted: false,
  canRatio: 1,
};

let startTime = performance.now();

function announce(text) {
  status.textContent = text;
}

function showBanner(text, seconds = 2.4) {
  ui.banner = text;
  ui.bannerUntil = performance.now() / 1000 + seconds;
}

function burst(x, y, color, count = 10, speed = 70) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    ui.particles.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 30,
      life: 0.9,
      size: 2 + Math.random() * 3,
      color,
    });
  }
}

function floatText(x, y, text, color = '#fff7e0') {
  ui.floaters.push({ x, y, text, color, life: 1.4 });
}

function bedCenter(index) {
  const rect = bedRect(index);
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
}

function syncScreen() {
  if (garden.state.result === RESULT_WON) ui.screen = SCREEN_WON;
  else if (garden.state.result === RESULT_LOST) ui.screen = SCREEN_LOST;
  ui.canRatio = garden.state.canWater / SEASON.canCapacity;
}

function useToolOnBed(index) {
  const { state } = garden;
  const bed = state.beds[index];
  const center = bedCenter(index);
  if (bed.dead) {
    if (garden.clearBed(index)) {
      burst(center.x, center.y, '#b98a5a', 8);
      floatText(center.x, center.y - 20, '+1 compost');
      audio.plant();
      announce(`Bed ${index + 1} cleared into compost.`);
    }
    return;
  }
  if (ui.tool === 'seed') {
    if (!bed.cropId) {
      if (garden.plant(index, ui.selectedSeed)) {
        burst(center.x, center.y + 10, '#7dd87d', 8);
        audio.plant();
        announce(`Planted in bed ${index + 1}.`);
      } else {
        audio.error();
        showBanner('No seeds of that kind — click its card to buy one.', 2);
      }
    }
    return;
  }
  if (ui.tool === 'water') {
    if (garden.waterBed(index)) {
      ui.watering = 0.45;
      burst(center.x, center.y - 6, '#5ec2ee', 14, 55);
      audio.water();
      announce(`Watered bed ${index + 1}. Can: ${state.canWater} left.`);
    } else {
      audio.error();
      showBanner('The can is empty — refill it at the well (free).', 2);
    }
    return;
  }
  if (ui.tool === 'harvest') {
    if (garden.harvestBed(index)) {
      burst(center.x, center.y, '#f2b63c', 12);
      floatText(center.x, center.y - 22, 'harvested!');
      audio.harvest();
      announce(`Harvested bed ${index + 1}. Basket holds ${garden.basketCount()}.`);
    } else {
      audio.error();
      showBanner('That crop is not ripe yet — look for RIPE and the gold !', 2);
    }
    return;
  }
  if (ui.tool === 'spray') {
    if (garden.sprayBed(index)) {
      burst(center.x, center.y, '#e8b13c', 10);
      audio.spray();
      announce(`Pests sprayed off bed ${index + 1}.`);
    } else {
      audio.error();
      showBanner(bed.pest ? 'Out of spray — buy more in the right panel.' : 'No pests on that bed.', 2);
    }
    return;
  }
  if (ui.tool === 'compost') {
    if (garden.applyCompost(index)) {
      burst(center.x, center.y, '#ffe27a', 10);
      audio.plant();
      announce(`Compost worked into bed ${index + 1}.`);
    } else {
      audio.error();
      showBanner('Compost needs a living, uncomposted crop.', 2);
    }
  }
}

function endDayAction() {
  const summary = garden.endDay();
  if (!summary) return;
  audio.day();
  if (summary.newPests > 0) audio.pest();
  const week = garden.state.day <= SEASON.days ? '' : '';
  void week;
  const parts = [`${summary.grew} grew`];
  if (summary.ripened > 0) parts.push(`${summary.ripened} RIPE`);
  if (summary.newPests > 0) parts.push(`${summary.newPests} pests!`);
  if (summary.died > 0) parts.push(`${summary.died} died`);
  showBanner(`Day ${summary.day} done: ${parts.join(' • ')}`, 2.6);
  announce(`Day ${summary.day} ended. ${parts.join(', ')}. Now day ${Math.min(garden.state.day, SEASON.days)}, ${garden.state.coins} coins.`);
  syncScreen();
  if (garden.state.result === RESULT_WON) audio.win();
  if (garden.state.result === RESULT_LOST) audio.lose();
}

function handleClick(id, point) {
  audio.unlock();
  if (ui.screen === SCREEN_TITLE) {
    if (id === 'start') {
      ui.screen = SCREEN_PLAY;
      announce('Season started. Plant seeds, water them, end the day.');
    }
    return;
  }
  if (ui.screen === SCREEN_HELP) {
    if (id === 'closeHelp') ui.screen = SCREEN_PLAY;
    return;
  }
  if (ui.screen === SCREEN_WON || ui.screen === SCREEN_LOST) {
    if (id === 'again') restart();
    return;
  }
  if (!id) return;
  if (id.startsWith('tool:')) {
    ui.tool = id.slice(5);
    return;
  }
  if (id.startsWith('seed:')) {
    const cropId = id.slice(5);
    ui.tool = 'seed';
    ui.selectedSeed = cropId;
    if (garden.state.seeds[cropId] === 0) {
      if (garden.buySeed(cropId)) {
        audio.sell();
        floatText(point.x, point.y - 14, '+1 seed');
      } else {
        audio.error();
        showBanner('Not enough coins for that seed.', 2);
      }
    }
    return;
  }
  if (id.startsWith('bed:')) {
    const index = Number.parseInt(id.slice(4), 10);
    ui.cursorBed = index;
    useToolOnBed(index);
    syncScreen();
    return;
  }
  if (id === 'refill') {
    if (garden.refillCan()) {
      audio.water();
      showBanner('Watering can refilled at the well.', 1.6);
    }
    return;
  }
  if (id === 'sell') {
    const earned = garden.sellBasket();
    if (earned > 0) {
      audio.sell();
      floatText(1164, 384, `+${earned}c`, '#ffe27a');
      announce(`Sold the harvest for ${earned} coins. Coins: ${garden.state.coins}.`);
      syncScreen();
      if (garden.state.result === RESULT_WON) audio.win();
    } else {
      audio.error();
      showBanner('The basket is empty — harvest ripe crops first.', 2);
    }
    return;
  }
  if (id === 'buySpray') {
    if (garden.buySpray()) audio.sell();
    else {
      audio.error();
      showBanner('Not enough coins for spray.', 2);
    }
    return;
  }
  if (id === 'endDay') endDayAction();
  else if (id === 'help') ui.screen = SCREEN_HELP;
  else if (id === 'sound') {
    ui.muted = !ui.muted;
    audio.setMuted(ui.muted);
  } else if (id === 'restart') restart();
}

function restart() {
  garden = createGarden(createRandom(Math.floor(Math.random() * 4294967296)));
  ui.screen = SCREEN_PLAY;
  ui.tool = 'seed';
  ui.selectedSeed = 'radish';
  ui.cursorBed = 0;
  ui.particles = [];
  ui.floaters = [];
  ui.banner = null;
  syncScreen();
  announce('New season started.');
}

function handleKey(code) {
  audio.unlock();
  if (ui.screen === SCREEN_TITLE) {
    if (code === 'Space' || code === 'Enter') ui.screen = SCREEN_PLAY;
    return;
  }
  if (ui.screen === SCREEN_WON || ui.screen === SCREEN_LOST) {
    if (code === 'Space' || code === 'Enter' || code === 'KeyR') restart();
    return;
  }
  if (code === 'KeyP' || code === 'Slash') {
    ui.screen = ui.screen === SCREEN_HELP ? SCREEN_PLAY : SCREEN_HELP;
    return;
  }
  if (ui.screen === SCREEN_HELP) {
    if (code === 'Escape' || code === 'Enter') ui.screen = SCREEN_PLAY;
    return;
  }
  const seedKeys = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 };
  if (code in seedKeys) {
    ui.tool = 'seed';
    ui.selectedSeed = CROPS[seedKeys[code]].id;
    return;
  }
  if (code === 'KeyW') ui.tool = 'water';
  else if (code === 'KeyH') ui.tool = 'harvest';
  else if (code === 'KeyX') ui.tool = 'spray';
  else if (code === 'KeyC') ui.tool = 'compost';
  else if (code === 'ArrowLeft' || code === 'KeyA') ui.cursorBed = input.moveCursor(-1, 0, ui.cursorBed);
  else if (code === 'ArrowRight' || code === 'KeyD') ui.cursorBed = input.moveCursor(1, 0, ui.cursorBed);
  else if (code === 'ArrowUp') ui.cursorBed = input.moveCursor(0, -1, ui.cursorBed);
  else if (code === 'ArrowDown' || code === 'KeyS') ui.cursorBed = input.moveCursor(0, 1, ui.cursorBed);
  else if (code === 'Space' || code === 'Enter') {
    useToolOnBed(ui.cursorBed);
    syncScreen();
  } else if (code === 'KeyN') endDayAction();
  else if (code === 'KeyR') {
    if (garden.refillCan()) audio.water();
  } else if (code === 'KeyB') {
    const earned = garden.sellBasket();
    if (earned > 0) {
      audio.sell();
      syncScreen();
    }
  }
}

const input = createInput(canvas, VIEW, {
  move(point) {
    ui.mouse = point;
  },
  click: handleClick,
  key: handleKey,
});

function stepEffects(dt) {
  ui.watering = Math.max(0, ui.watering - dt);
  for (const p of ui.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 160 * dt;
    p.life -= dt * 1.1;
  }
  ui.particles = ui.particles.filter((p) => p.life > 0);
  for (const f of ui.floaters) {
    f.y -= 26 * dt;
    f.life -= dt * 0.7;
  }
  ui.floaters = ui.floaters.filter((f) => f.life > 0);
  if (ui.banner && performance.now() / 1000 > ui.bannerUntil) ui.banner = null;
}

function frame(now) {
  const dt = Math.min(0.05, (now - startTime) / 1000 || 0.016);
  startTime = now;
  stepEffects(dt);
  syncScreen();
  renderer.draw({ garden, ui, time: now / 1000 });
  requestAnimationFrame(frame);
}

if (shotName) {
  const staged = stageShot(shotName, garden);
  ui.screen = staged.screen;
  ui.tool = staged.tool;
  ui.banner = staged.banner;
  ui.bannerUntil = Number.POSITIVE_INFINITY;
  ui.cursorBed = 7;
  ui.mouse = { x: 588, y: 306 };
  syncScreen();
  renderer.draw({ garden, ui, time: 2.5 });
  window.__dawnbedsShot = { name: shotName, seed, day: garden.state.day, coins: garden.state.coins, result: garden.state.result };
  announce(`Screenshot scene ${shotName} staged on day ${garden.state.day}.`);
} else {
  if (autoMode) {
    ui.screen = SCREEN_PLAY;
    setInterval(() => {
      if (ui.screen !== SCREEN_PLAY) return;
      autopilotDay(garden);
      endDayAction();
    }, 900);
  }
  syncScreen();
  announce(`Dawnbeds: reach ${SEASON.goalCoins} coins in ${SEASON.days} days. Press Start gardening.`);
  requestAnimationFrame(frame);
}
