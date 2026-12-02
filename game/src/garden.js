// Dawnbeds rules: beds, soil moisture that carries between days, crop growth,
// pests, weather, the market and the win/lose checks. No DOM here, so the same
// code runs in the browser, in the headless tests and in the screenshot scenes.

import { CROPS, SEASON, WEATHER, WISH_MULTIPLIER, cropById, weekOfDay } from './config.js';
import { pickWeighted } from './random.js';

export const STAGE_SEED = 0;
export const STAGE_SPROUT = 1;
export const STAGE_GROWING = 2;
export const STAGE_RIPE = 3;

export const RESULT_PLAYING = 'playing';
export const RESULT_WON = 'won';
export const RESULT_LOST = 'lost';

function weatherWeightsForDay(day) {
  if (day <= 7) return [{ value: 'sunny', weight: 5 }, { value: 'cloudy', weight: 3 }, { value: 'rain', weight: 2 }];
  if (day <= 14) return [{ value: 'rain', weight: 5 }, { value: 'cloudy', weight: 3 }, { value: 'sunny', weight: 2 }];
  if (day <= 21) return [{ value: 'sunny', weight: 5 }, { value: 'cloudy', weight: 3 }, { value: 'rain', weight: 1 }, { value: 'drought', weight: 1 }];
  return [{ value: 'sunny', weight: 4 }, { value: 'cloudy', weight: 2 }, { value: 'rain', weight: 2 }, { value: 'drought', weight: 2 }];
}

export function createGarden(random) {
  const beds = [];
  for (let i = 0; i < SEASON.cols * SEASON.rows; i += 1) {
    beds.push({
      cropId: null,
      growth: 0,
      moisture: SEASON.startMoisture,
      fertilized: false,
      pest: false,
      pestDays: 0,
      wiltDays: 0,
      ripeDays: 0,
      dead: false,
      plantedDay: 0,
    });
  }
  const weather = [];
  for (let day = 1; day <= SEASON.days + 1; day += 1) weather.push(pickWeighted(random, weatherWeightsForDay(day)));

  const state = {
    day: 1,
    coins: SEASON.startCoins,
    beds,
    weather,
    seeds: { radish: 4, tomato: 1, starbloom: 0, pumpkin: 0 },
    basket: { radish: 0, tomato: 0, starbloom: 0, pumpkin: 0 },
    canWater: SEASON.canCapacity,
    spray: SEASON.sprayStart,
    compost: SEASON.compostStart,
    harvests: 0,
    sold: 0,
    pestsSeen: 0,
    result: RESULT_PLAYING,
    loseReason: '',
    log: ['Day 1: plant your first seeds, then end the day.'],
  };

  function log(message) {
    state.log.push(message);
    if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
  }

  function todayWeather() {
    return state.weather[state.day - 1] ?? 'sunny';
  }

  function tomorrowWeather() {
    return state.weather[state.day] ?? 'sunny';
  }

  function stageOf(bed) {
    if (!bed.cropId || bed.dead) return -1;
    const crop = cropById(bed.cropId);
    if (bed.growth >= crop.growDays) return STAGE_RIPE;
    const ratio = bed.growth / crop.growDays;
    if (ratio < 0.34) return STAGE_SEED;
    if (ratio < 0.67) return STAGE_SPROUT;
    return STAGE_GROWING;
  }

  function isRipe(bed) {
    return stageOf(bed) === STAGE_RIPE;
  }

  function sellPrice(cropId) {
    const crop = cropById(cropId);
    const wished = weekOfDay(state.day).wish === cropId;
    return wished ? Math.round(crop.sellPrice * WISH_MULTIPLIER) : crop.sellPrice;
  }

  function basketValue() {
    let total = 0;
    for (const crop of CROPS) total += state.basket[crop.id] * sellPrice(crop.id);
    return total;
  }

  function basketCount() {
    let total = 0;
    for (const crop of CROPS) total += state.basket[crop.id];
    return total;
  }

  function livingCrops() {
    return state.beds.filter((bed) => bed.cropId && !bed.dead).length;
  }

  function checkEnd() {
    if (state.result !== RESULT_PLAYING) return;
    if (state.coins >= SEASON.goalCoins) {
      state.result = RESULT_WON;
      log(`Goal reached: ${state.coins} coins on day ${state.day}. Season Master!`);
      return;
    }
    const cheapest = Math.min(...CROPS.map((crop) => crop.seedCost));
    const seedTotal = CROPS.reduce((sum, crop) => sum + state.seeds[crop.id], 0);
    if (state.day <= SEASON.days && state.coins < cheapest && seedTotal === 0 && livingCrops() === 0 && basketCount() === 0) {
      state.result = RESULT_LOST;
      state.loseReason = 'Bankrupt: no coins, no seeds and nothing growing.';
      log(state.loseReason);
    }
  }

  function buySeed(cropId) {
    const crop = cropById(cropId);
    if (state.result !== RESULT_PLAYING || state.coins < crop.seedCost) return false;
    state.coins -= crop.seedCost;
    state.seeds[cropId] += 1;
    log(`Bought 1 ${crop.name} seed for ${crop.seedCost}c.`);
    return true;
  }

  function plant(index, cropId) {
    const bed = state.beds[index];
    if (state.result !== RESULT_PLAYING || !bed || bed.cropId || state.seeds[cropId] <= 0) return false;
    state.seeds[cropId] -= 1;
    bed.cropId = cropId;
    bed.growth = 0;
    bed.pest = false;
    bed.pestDays = 0;
    bed.wiltDays = 0;
    bed.ripeDays = 0;
    bed.dead = false;
    bed.plantedDay = state.day;
    log(`Planted ${cropById(cropId).name} in bed ${index + 1}.`);
    return true;
  }

  function waterBed(index) {
    const bed = state.beds[index];
    if (state.result !== RESULT_PLAYING || !bed || state.canWater <= 0) return false;
    state.canWater -= 1;
    bed.moisture = Math.min(100, bed.moisture + SEASON.waterAmount);
    return true;
  }

  function refillCan() {
    if (state.canWater >= SEASON.canCapacity) return false;
    state.canWater = SEASON.canCapacity;
    log('Watering can refilled at the well.');
    return true;
  }

  function harvestBed(index) {
    const bed = state.beds[index];
    if (state.result !== RESULT_PLAYING || !bed || !isRipe(bed)) return false;
    const crop = cropById(bed.cropId);
    state.basket[bed.cropId] += 1;
    state.harvests += 1;
    bed.cropId = null;
    bed.growth = 0;
    bed.fertilized = false;
    bed.pest = false;
    bed.pestDays = 0;
    bed.wiltDays = 0;
    bed.ripeDays = 0;
    log(`Harvested ${crop.name}. Basket: ${basketCount()}.`);
    return true;
  }

  function sprayBed(index) {
    const bed = state.beds[index];
    if (state.result !== RESULT_PLAYING || !bed || !bed.pest || state.spray <= 0) return false;
    state.spray -= 1;
    bed.pest = false;
    bed.pestDays = 0;
    log(`Sprayed the pests off bed ${index + 1}.`);
    return true;
  }

  function buySpray() {
    if (state.result !== RESULT_PLAYING || state.coins < SEASON.sprayBuyCost) return false;
    state.coins -= SEASON.sprayBuyCost;
    state.spray += SEASON.sprayBuyCharges;
    log(`Bought ${SEASON.sprayBuyCharges} pest spray for ${SEASON.sprayBuyCost}c.`);
    return true;
  }

  function applyCompost(index) {
    const bed = state.beds[index];
    if (state.result !== RESULT_PLAYING || !bed || !bed.cropId || bed.dead || bed.fertilized || state.compost <= 0) return false;
    state.compost -= 1;
    bed.fertilized = true;
    log(`Compost worked into bed ${index + 1}: faster growth.`);
    return true;
  }

  function clearBed(index) {
    const bed = state.beds[index];
    if (state.result !== RESULT_PLAYING || !bed || !bed.cropId || !bed.dead) return false;
    bed.cropId = null;
    bed.growth = 0;
    bed.dead = false;
    bed.pest = false;
    bed.pestDays = 0;
    bed.wiltDays = 0;
    bed.fertilized = false;
    state.compost += 1;
    log(`Cleared bed ${index + 1} into compost.`);
    return true;
  }

  function sellBasket() {
    if (state.result !== RESULT_PLAYING || basketCount() === 0) return 0;
    const earned = basketValue();
    const count = basketCount();
    for (const crop of CROPS) state.basket[crop.id] = 0;
    state.coins += earned;
    state.sold += count;
    log(`Sold ${count} harvest for ${earned}c. Coins: ${state.coins}.`);
    checkEnd();
    return earned;
  }

  function endDay() {
    if (state.result !== RESULT_PLAYING) return null;
    const weatherKey = todayWeather();
    const weather = WEATHER[weatherKey];
    let grew = 0;
    let ripened = 0;
    let newPests = 0;
    let died = 0;

    for (const bed of state.beds) {
      if (weather.rain > 0) bed.moisture = Math.min(100, bed.moisture + weather.rain);
      else bed.moisture = Math.max(0, bed.moisture - weather.dry);
      if (!bed.cropId || bed.dead) continue;
      const crop = cropById(bed.cropId);
      const wasRipe = bed.growth >= crop.growDays;
      if (bed.moisture >= SEASON.growMoisture) {
        let gain = bed.fertilized ? 1.5 : 1;
        if (bed.pest) gain *= 0.5;
        bed.growth = Math.min(crop.growDays, bed.growth + gain);
        bed.wiltDays = 0;
        if (!wasRipe) {
          grew += 1;
          if (bed.growth >= crop.growDays) ripened += 1;
        }
      } else if (!wasRipe) {
        bed.wiltDays += 1;
        if (bed.wiltDays >= SEASON.wiltKillDays) {
          bed.dead = true;
          died += 1;
        }
      }
      if (wasRipe && !bed.dead) {
        bed.ripeDays += 1;
        if (bed.ripeDays >= SEASON.ripeRotDays) {
          bed.dead = true;
          died += 1;
        }
      }
      if (bed.pest && !bed.dead) {
        bed.pestDays += 1;
        if (bed.pestDays >= SEASON.pestKillDays) {
          bed.dead = true;
          died += 1;
        }
      }
    }

    const infested = state.beds.filter((bed) => bed.pest && bed.cropId && !bed.dead).length;
    if (state.day >= SEASON.pestFromDay && infested < SEASON.pestMax) {
      for (const bed of state.beds) {
        if (newPests + infested >= SEASON.pestMax) break;
        if (!bed.cropId || bed.dead || bed.pest || isRipe(bed)) continue;
        if (random() < SEASON.pestChance) {
          bed.pest = true;
          bed.pestDays = 0;
          newPests += 1;
          state.pestsSeen += 1;
        }
      }
    }

    const summary = { day: state.day, weather: weatherKey, grew, ripened, newPests, died };
    const parts = [`${grew} grew`];
    if (ripened > 0) parts.push(`${ripened} ripened`);
    if (newPests > 0) parts.push(`${newPests} pest${newPests > 1 ? 's' : ''} arrived`);
    if (died > 0) parts.push(`${died} died`);
    log(`Day ${state.day} (${weather.label}): ${parts.join(', ')}.`);

    state.day += 1;
    if (state.day > SEASON.days) {
      if (state.coins >= SEASON.goalCoins) {
        state.result = RESULT_WON;
        log(`Season complete: ${state.coins} coins. Season Master!`);
      } else {
        state.result = RESULT_LOST;
        state.loseReason = `Season over with ${state.coins} of ${SEASON.goalCoins} coins.`;
        log(state.loseReason);
      }
    } else {
      checkEnd();
    }
    return summary;
  }

  function score() {
    return state.coins + basketValue();
  }

  return {
    state,
    todayWeather,
    tomorrowWeather,
    stageOf,
    isRipe,
    sellPrice,
    basketValue,
    basketCount,
    livingCrops,
    buySeed,
    plant,
    waterBed,
    refillCan,
    harvestBed,
    sprayBed,
    buySpray,
    applyCompost,
    clearBed,
    sellBasket,
    endDay,
    score,
  };
}
