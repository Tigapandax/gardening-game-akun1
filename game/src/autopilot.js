// A greedy gardener that plays Dawnbeds by the real rules: spray pests, harvest
// ripe crops, water dry beds, plant what the season rewards and sell on the
// market wish. The headless tests and the screenshot scenes drive it, and the
// ?auto=1 demo lets a human watch it play.

import { CROPS, SEASON, cropById, weekOfDay } from './config.js';
import { RESULT_PLAYING } from './garden.js';

function profitPerDay(crop, day) {
  const wished = weekOfDay(day).wish === crop.id;
  const price = wished ? Math.round(crop.sellPrice * 1.5) : crop.sellPrice;
  return (price - crop.seedCost) / crop.growDays;
}

export function rankedCropsForDay(garden) {
  const { state } = garden;
  const daysLeft = SEASON.days - state.day + 1;
  return CROPS
    .filter((crop) => crop.growDays <= daysLeft)
    .map((crop) => {
      let value = profitPerDay(crop, state.day);
      const harvestDay = Math.min(SEASON.days, state.day + crop.growDays);
      if (weekOfDay(harvestDay).wish === crop.id) value *= 1.35;
      if (state.seeds[crop.id] > 0) value *= 1.08;
      return { crop, value };
    })
    .sort((a, b) => b.value - a.value)
    .map((entry) => entry.crop);
}

export function plantingCandidates(garden) {
  const ranked = rankedCropsForDay(garden);
  if (ranked.length === 0) return ranked;
  const bestValue = profitPerDay(ranked[0], garden.state.day);
  const nearBest = ranked.filter((crop) => profitPerDay(crop, garden.state.day) >= bestValue * 0.9);
  return nearBest.length > 0 ? nearBest : ranked;
}

export function bestCropForDay(garden) {
  return rankedCropsForDay(garden)[0] ?? null;
}

export function autopilotDay(garden, options = {}) {
  const { state } = garden;
  if (state.result !== RESULT_PLAYING) return;
  const actions = { sprayed: 0, harvested: 0, watered: 0, planted: 0, sold: 0 };

  for (let i = 0; i < state.beds.length; i += 1) {
    const bed = state.beds[i];
    if (bed.dead) garden.clearBed(i);
  }

  const pestBeds = state.beds.map((bed, i) => (bed.pest && bed.cropId && !bed.dead ? i : -1)).filter((i) => i >= 0);
  if (!options.skipSpray) {
    if (pestBeds.length > 0 && state.spray === 0 && state.coins >= SEASON.sprayBuyCost + 4) garden.buySpray();
    for (const i of pestBeds) if (garden.sprayBed(i)) actions.sprayed += 1;
  }

  const skipHarvest = new Set(options.skipHarvestBeds ?? []);
  for (let i = 0; i < state.beds.length; i += 1) {
    if (skipHarvest.has(i)) continue;
    if (garden.harvestBed(i)) actions.harvested += 1;
  }

  const wish = weekOfDay(state.day).wish;
  const wishInBasket = state.basket[wish] > 0;
  if (!options.skipSell && garden.basketCount() > 0 && (wishInBasket || state.day >= 25 || garden.basketCount() >= 10)) {
    actions.sold = garden.sellBasket();
  }

  const dryBeds = state.beds
    .map((bed, i) => ({ bed, i }))
    .filter(({ bed }) => bed.cropId && !bed.dead && bed.moisture < 45)
    .sort((a, b) => a.bed.moisture - b.bed.moisture);
  for (const { i } of dryBeds) {
    if (state.canWater === 0) garden.refillCan();
    if (garden.waterBed(i)) actions.watered += 1;
  }

  const reserved = new Set(options.reservedBeds ?? []);
  for (let i = 0; i < state.beds.length; i += 1) {
    const bed = state.beds[i];
    if (reserved.has(i)) continue;
    if (!bed.cropId || bed.dead || bed.fertilized) continue;
    if ((bed.cropId === 'pumpkin' || bed.cropId === 'starbloom') && state.compost > 0) garden.applyCompost(i);
  }

  for (let i = 0; i < state.beds.length; i += 1) {
    const bed = state.beds[i];
    if (reserved.has(i)) continue;
    if (bed.cropId) continue;
    const candidates = plantingCandidates(garden);
    if (candidates.length === 0) break;
    let crop = candidates[(i + state.day) % candidates.length];
    if (state.seeds[crop.id] === 0 && state.coins < crop.seedCost * 2) {
      const affordable = candidates.find((c) => state.seeds[c.id] > 0 || state.coins >= c.seedCost * 2);
      if (affordable) crop = affordable;
    }
    const reserve = options.coinReserve ?? 0;
    if (state.seeds[crop.id] === 0 && state.coins - crop.seedCost < reserve) {
      const owned = CROPS.find((c) => state.seeds[c.id] > 0 && c.growDays <= SEASON.days - state.day + 1);
      if (!owned) continue;
      if (garden.plant(i, owned.id)) actions.planted += 1;
      continue;
    }
    if (state.seeds[crop.id] === 0 && !garden.buySeed(crop.id)) {
      const owned = CROPS.find((c) => state.seeds[c.id] > 0 && c.growDays <= SEASON.days - state.day + 1);
      if (!owned) break;
      if (garden.plant(i, owned.id)) actions.planted += 1;
      continue;
    }
    if (garden.plant(i, crop.id)) actions.planted += 1;
  }

  for (let i = 0; i < state.beds.length; i += 1) {
    const bed = state.beds[i];
    if (!bed.cropId || bed.dead || bed.moisture >= 45) continue;
    if (state.canWater === 0) garden.refillCan();
    if (garden.waterBed(i)) actions.watered += 1;
  }

  if (!options.skipSell && garden.basketCount() > 0 && state.day >= SEASON.days) actions.sold = garden.sellBasket();
  return actions;
}

export function runAutopilot(garden, maxDays = SEASON.days) {
  let guard = 0;
  while (garden.state.result === RESULT_PLAYING && guard < maxDays + 2) {
    autopilotDay(garden);
    garden.endDay();
    guard += 1;
  }
  if (garden.state.result === RESULT_PLAYING && garden.basketCount() > 0) garden.sellBasket();
  return garden.state;
}

export function runIdle(garden) {
  const { state } = garden;
  const starters = ['radish', 'radish', 'radish', 'radish', 'tomato'];
  starters.forEach((cropId, i) => garden.plant(i, cropId));
  let guard = 0;
  while (state.result === RESULT_PLAYING && guard < SEASON.days + 2) {
    garden.endDay();
    guard += 1;
  }
  return state;
}

export function describeResult(garden) {
  const { state } = garden;
  return {
    result: state.result,
    day: Math.min(state.day, SEASON.days),
    coins: state.coins,
    goal: SEASON.goalCoins,
    harvests: state.harvests,
    sold: state.sold,
    pestsSeen: state.pestsSeen,
    livingCrops: garden.livingCrops(),
    basket: garden.basketCount(),
    score: garden.score(),
    loseReason: state.loseReason,
  };
}
