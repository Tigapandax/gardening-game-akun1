// Screenshot scenes: each one plays the real rules forward with the autopilot,
// and a small planting director reserves a few beds and staggers crops across
// days so several growth stages share the frame. Every action goes through the
// garden rules, so each frame is a true moment of a real game and the same
// seed repeats it exactly.

import { RESULT_WON } from './garden.js';
import { autopilotDay } from './autopilot.js';
import { SCREEN_PLAY, SCREEN_WON } from './render.js';

const COVER_RESERVED = [0, 1, 2, 6, 7, 8];
const COVER_SCHEDULE = [
  { day: 8, bed: 7, crop: 'starbloom' },
  { day: 9, bed: 6, crop: 'tomato' },
  { day: 10, bed: 0, crop: 'radish' },
  { day: 11, bed: 2, crop: 'tomato' },
  { day: 13, bed: 1, crop: 'radish' },
  { day: 13, bed: 8, crop: 'pumpkin' },
];

function fundDirector(garden, needed) {
  if (garden.state.coins < needed && garden.basketCount() > 0) garden.sellBasket();
}

function directorTend(garden, reserved) {
  const { state } = garden;
  for (const index of reserved) {
    const bed = state.beds[index];
    if (!bed.cropId || bed.dead) continue;
    if (bed.pest) {
      if (state.spray === 0) {
        fundDirector(garden, 6);
        garden.buySpray();
      }
      garden.sprayBed(index);
    }
    if (bed.moisture < 55) {
      if (state.canWater === 0) garden.refillCan();
      garden.waterBed(index);
    }
  }
}

const SEED_COSTS = { radish: 4, tomato: 9, starbloom: 14, pumpkin: 16 };

function scheduleReserve(schedule, day) {
  let reserve = 0;
  for (const item of schedule) {
    if (item.day >= day && item.day <= day + 2) reserve += SEED_COSTS[item.crop];
  }
  return Math.min(22, reserve);
}

function directorPlant(garden, index, cropId) {
  const { state } = garden;
  const bed = state.beds[index];
  if (bed.cropId) return false;
  if (state.seeds[cropId] === 0) {
    fundDirector(garden, SEED_COSTS[cropId]);
    if (!garden.buySeed(cropId)) return false;
  }
  return garden.plant(index, cropId);
}

function playCoverScene(garden) {
  let guard = 0;
  while (garden.state.day < 14 && garden.state.result === 'playing' && guard < 40) {
    const day = garden.state.day;
    for (const item of COVER_SCHEDULE.filter((entry) => entry.day === day)) {
      directorPlant(garden, item.bed, item.crop);
    }
    directorTend(garden, COVER_RESERVED);
    autopilotDay(garden, {
      reservedBeds: COVER_RESERVED,
      skipHarvestBeds: COVER_RESERVED,
      skipSpray: day >= 12,
      skipSell: day >= 14,
      coinReserve: scheduleReserve(COVER_SCHEDULE, day),
    });
    garden.endDay();
    guard += 1;
  }
  directorTend(garden, COVER_RESERVED);
  garden.sellBasket();
  autopilotDay(garden, {
    reservedBeds: COVER_RESERVED,
    skipHarvestBeds: COVER_RESERVED,
    skipSpray: true,
    skipSell: true,
  });
}

function playToDay(garden, targetDay) {
  let guard = 0;
  while (garden.state.day < targetDay && garden.state.result === 'playing' && guard < 40) {
    autopilotDay(garden);
    garden.endDay();
    guard += 1;
  }
}

const GROWTH_RESERVED = [0, 1, 2, 6, 7, 8];
const GROWTH_SCHEDULE = [
  { day: 1, bed: 6, crop: 'tomato' },
  { day: 2, bed: 0, crop: 'radish' },
  { day: 2, bed: 7, crop: 'tomato' },
  { day: 3, bed: 2, crop: 'radish' },
  { day: 4, bed: 1, crop: 'radish' },
  { day: 5, bed: 8, crop: 'radish' },
];

function playGrowthScene(garden) {
  let guard = 0;
  while (garden.state.day < 5 && garden.state.result === 'playing' && guard < 10) {
    const day = garden.state.day;
    for (const item of GROWTH_SCHEDULE.filter((entry) => entry.day === day)) {
      directorPlant(garden, item.bed, item.crop);
    }
    directorTend(garden, GROWTH_RESERVED);
    autopilotDay(garden, { reservedBeds: GROWTH_RESERVED, skipHarvestBeds: GROWTH_RESERVED, coinReserve: scheduleReserve(GROWTH_SCHEDULE, day), skipSell: day >= 4 });
    garden.endDay();
    guard += 1;
  }
  for (const item of GROWTH_SCHEDULE.filter((entry) => entry.day === 5)) {
    directorPlant(garden, item.bed, item.crop);
  }
  directorTend(garden, GROWTH_RESERVED);
  garden.sellBasket();
  autopilotDay(garden, { reservedBeds: GROWTH_RESERVED, skipHarvestBeds: GROWTH_RESERVED, skipSell: true });
}

function ensureSeedStock(garden, buys) {
  for (const cropId of buys) garden.buySeed(cropId);
}

const HARVEST_RESERVED = [0, 1, 2, 3];
const HARVEST_SCHEDULE = [
  { day: 12, bed: 2, crop: 'starbloom' },
  { day: 14, bed: 0, crop: 'tomato' },
  { day: 17, bed: 1, crop: 'radish' },
  { day: 17, bed: 3, crop: 'radish' },
];

function playHarvestScene(garden) {
  let guard = 0;
  while (garden.state.day < 20 && garden.state.result === 'playing' && guard < 40) {
    const day = garden.state.day;
    for (const item of HARVEST_SCHEDULE.filter((entry) => entry.day === day)) {
      directorPlant(garden, item.bed, item.crop);
    }
    directorTend(garden, HARVEST_RESERVED);
    autopilotDay(garden, {
      reservedBeds: HARVEST_RESERVED,
      skipHarvestBeds: HARVEST_RESERVED,
      skipSell: day >= 19,
      coinReserve: scheduleReserve(HARVEST_SCHEDULE, day),
    });
    garden.endDay();
    guard += 1;
  }
  directorTend(garden, HARVEST_RESERVED);
  autopilotDay(garden, {
    reservedBeds: HARVEST_RESERVED,
    skipHarvestBeds: [1, 3],
    skipSell: true,
  });
}

function ensureFreshSeedling(garden) {
  const { state } = garden;
  const empty = state.beds.findIndex((bed) => !bed.cropId);
  if (empty < 0) return;
  if (state.seeds.radish === 0) garden.buySeed('radish');
  garden.plant(empty, 'radish');
}

export function stageShot(name, garden) {
  if (name === 'growth') {
    playGrowthScene(garden);
    ensureSeedStock(garden, ['radish', 'radish', 'tomato']);
    return { screen: SCREEN_PLAY, tool: 'water', banner: 'Day 5 — Sprout Week: radishes pay x1.5' };
  }
  if (name === 'harvest') {
    playHarvestScene(garden);
    ensureFreshSeedling(garden);
    ensureSeedStock(garden, ['radish', 'radish', 'pumpkin']);
    return { screen: SCREEN_PLAY, tool: 'harvest', banner: 'Day 20 — Bloom Week: Star Blooms pay x1.5' };
  }
  if (name === 'win') {
    let guard = 0;
    while (garden.state.result === 'playing' && guard < 40) {
      autopilotDay(garden);
      garden.endDay();
      guard += 1;
    }
    if (garden.state.result === 'playing') garden.sellBasket();
    return { screen: garden.state.result === RESULT_WON ? SCREEN_WON : SCREEN_PLAY, tool: 'water', banner: null };
  }
  playCoverScene(garden);
  ensureSeedStock(garden, ['radish', 'radish', 'tomato']);
  return { screen: SCREEN_PLAY, tool: 'water', banner: 'Day 14 — Rain Week: tomatoes pay x1.5' };
}

export const SHOT_NAMES = ['cover', 'growth', 'harvest', 'win'];
