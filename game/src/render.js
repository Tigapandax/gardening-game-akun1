// Dawnbeds renderer: draws the whole garden on one canvas — HUD, tools with the
// watering can in hand, the beds with crops at every growth stage, the seed and
// harvest inventory and the season calendar. Layout regions live here too, so
// drawing and clicking can never disagree.

import { CROPS, FONT, LAYOUT, PALETTE, SEASON, TOOLS, VIEW, WEATHER, WEEKS, bedRect, cropById, weekOfDay } from './config.js';
import { STAGE_GROWING, STAGE_RIPE, STAGE_SEED, STAGE_SPROUT } from './garden.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_HELP = 'help';
export const SCREEN_WON = 'won';
export const SCREEN_LOST = 'lost';

const TOOL_Y = 112;
const TOOL_H = 48;
const SEED_Y = 392;
const SEED_H = 54;

export function hitRegions() {
  const regions = [];
  TOOLS.forEach((tool, i) => {
    regions.push({ id: `tool:${tool.id}`, x: 24, y: TOOL_Y + i * (TOOL_H + 6), w: 184, h: TOOL_H });
  });
  regions.push({ id: 'refill', x: 24, y: 334, w: 184, h: 30 });
  CROPS.forEach((crop, i) => {
    regions.push({ id: `seed:${crop.id}`, x: 24, y: SEED_Y + i * (SEED_H + 5), w: 184, h: SEED_H });
  });
  regions.push({ id: 'sell', x: 1072, y: 412, w: 184, h: 40 });
  regions.push({ id: 'buySpray', x: 1072, y: 460, w: 184, h: 32 });
  regions.push({ id: 'endDay', ...LAYOUT.endDayButton });
  regions.push({ id: 'help', x: 24, y: 656, w: 92, h: 40 });
  regions.push({ id: 'sound', x: 124, y: 656, w: 92, h: 40 });
  regions.push({ id: 'restart', x: 224, y: 656, w: 104, h: 40 });
  regions.push({ id: 'start', x: 490, y: 512, w: 300, h: 56 });
  regions.push({ id: 'again', x: 490, y: 470, w: 300, h: 56 });
  regions.push({ id: 'closeHelp', x: 490, y: 560, w: 300, h: 48 });
  for (let i = 0; i < SEASON.cols * SEASON.rows; i += 1) {
    regions.push({ id: `bed:${i}`, ...bedRect(i) });
  }
  return regions;
}

export function regionAt(regions, x, y) {
  for (let i = regions.length - 1; i >= 0; i -= 1) {
    const r = regions[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r;
  }
  return null;
}

function roundRect(ctx, x, y, w, h, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function mixColor(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const mixed = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${mixed[0]},${mixed[1]},${mixed[2]})`;
}

function drawLeaf(ctx, x, y, size, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(size * 0.5, 0, size * 0.55, size * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWateringCan(ctx, x, y, scale, tilt, waterRatio) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);
  ctx.fillStyle = PALETTE.waterDark;
  ctx.beginPath();
  ctx.moveTo(-16, -4);
  ctx.lineTo(-34, -16);
  ctx.lineTo(-30, -8);
  ctx.lineTo(-16, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.water;
  roundRect(ctx, -16, -12, 34, 26, 5);
  ctx.fill();
  ctx.strokeStyle = PALETTE.waterDark;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(8, -14, 10, Math.PI, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(18, -4);
  ctx.lineTo(30, 2);
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#bfe6f7';
  ctx.fillRect(-13, 14 - 22 * waterRatio, 28, 22 * waterRatio - 2);
  ctx.restore();
}

function drawBasket(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = '#8a5a33';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -4, 15, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#c98a4b';
  ctx.beginPath();
  ctx.moveTo(-19, -4);
  ctx.lineTo(19, -4);
  ctx.lineTo(14, 15);
  ctx.lineTo(-14, 15);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a5a33';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-17, 3);
  ctx.lineTo(17, 3);
  ctx.moveTo(-15, 10);
  ctx.lineTo(15, 10);
  ctx.stroke();
  ctx.restore();
}

function drawSpray(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#e8b13c';
  roundRect(ctx, -8, -2, 16, 18, 3);
  ctx.fill();
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(-3, -10, 6, 8);
  ctx.beginPath();
  ctx.moveTo(3, -9);
  ctx.lineTo(14, -13);
  ctx.lineTo(14, -8);
  ctx.lineTo(3, -5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#9fd8f0';
  for (const [dx, dy] of [[18, -14], [22, -10], [18, -6]]) {
    ctx.beginPath();
    ctx.arc(dx, dy, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCompost(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#5d4326';
  ctx.beginPath();
  ctx.ellipse(0, 8, 18, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  drawLeaf(ctx, -6, 2, 14, -0.5, PALETTE.leaf);
  drawLeaf(ctx, 4, 0, 16, 0.4, PALETTE.leafDark);
  ctx.restore();
}

function drawCropIcon(ctx, crop, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (crop.id === 'radish') {
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.arc(0, 6, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(-3, 13);
    ctx.lineTo(3, 13);
    ctx.lineTo(0, 19);
    ctx.closePath();
    ctx.fill();
    drawLeaf(ctx, -2, -4, 16, -0.9, crop.leaf);
    drawLeaf(ctx, 2, -5, 16, -0.2, crop.leaf);
  } else if (crop.id === 'tomato') {
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.quadraticCurveTo(2, 0, 0, -12);
    ctx.stroke();
    drawLeaf(ctx, -2, -2, 15, -0.7, crop.leaf);
    drawLeaf(ctx, 2, 2, 15, 0.6, crop.leaf);
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.arc(-6, 6, 6, 0, Math.PI * 2);
    ctx.arc(7, 9, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (crop.id === 'starbloom') {
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(0, -4);
    ctx.stroke();
    drawLeaf(ctx, -2, 4, 14, -0.6, crop.leaf);
    ctx.fillStyle = crop.fruit;
    for (let i = 0; i < 5; i += 1) {
      const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.ellipse(Math.cos(angle) * 7, -8 + Math.sin(angle) * 7, 6, 3.4, angle, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(0, -8, 3.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.ellipse(0, 6, 14, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c77414';
    ctx.lineWidth = 2;
    for (const dx of [-7, 0, 7]) {
      ctx.beginPath();
      ctx.ellipse(dx, 6, 5, 9.4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.quadraticCurveTo(6, -10, 11, -6);
    ctx.stroke();
  }
  ctx.restore();
}

const SHORT_NAMES = { radish: 'Radish', tomato: 'Tomato', starbloom: 'Bloom', pumpkin: 'Pumpkin' };

function drawPlantCluster(ctx, crop, cx, baseY, stage, sway, seedOffset) {
  if (stage === STAGE_SEED) {
    ctx.fillStyle = '#4e3820';
    ctx.beginPath();
    ctx.ellipse(cx, baseY - 2, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2e6c8';
    for (const dx of [-7, 0, 7]) {
      ctx.beginPath();
      ctx.arc(cx + dx, baseY - 6, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    drawLeaf(ctx, cx - 3, baseY - 9, 15, -0.8, crop.leaf);
    drawLeaf(ctx, cx + 3, baseY - 9, 15, 0.15, PALETTE.leafDark);
    return;
  }
  const height = stage === STAGE_SPROUT ? 32 : stage === STAGE_GROWING ? 54 : 62;
  ctx.strokeStyle = crop.leaf;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(cx, baseY);
  ctx.quadraticCurveTo(cx + sway * 0.4, baseY - height * 0.6, cx + sway, baseY - height);
  ctx.stroke();
  const leaves = stage === STAGE_SPROUT ? 4 : 7;
  for (let i = 0; i < leaves; i += 1) {
    const ly = baseY - 9 - (i / leaves) * (height - 14);
    const side = (i + seedOffset) % 2 === 0 ? -1 : 1;
    drawLeaf(ctx, cx + sway * (i / leaves), ly, stage === STAGE_SPROUT ? 20 : 28, side < 0 ? Math.PI + 0.45 : -0.35, i % 2 ? crop.leaf : PALETTE.leafDark);
  }
  if (stage === STAGE_GROWING) {
    ctx.fillStyle = crop.fruit;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.arc(cx - 11, baseY - height + 13, 6.5, 0, Math.PI * 2);
    ctx.arc(cx + 11, baseY - height + 18, 5.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawPlant(ctx, bed, rect, stage, time, index) {
  const crop = cropById(bed.cropId);
  const cx = rect.x + rect.w / 2;
  const baseY = rect.y + rect.h - 30;
  const sway = Math.sin(time * 1.6 + index * 1.7) * 2.2;
  if (bed.dead) {
    ctx.strokeStyle = '#7a6a4a';
    ctx.lineWidth = 3.5;
    for (const dx of [-24, 0, 24]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx, baseY + 8);
      ctx.quadraticCurveTo(cx + dx - 6, baseY - 10, cx + dx - 13, baseY - 16);
      ctx.moveTo(cx + dx, baseY + 8);
      ctx.quadraticCurveTo(cx + dx + 5, baseY - 8, cx + dx + 12, baseY - 13);
      ctx.stroke();
    }
    ctx.fillStyle = '#3d2c14';
    roundRect(ctx, cx - 38, rect.y + 6, 76, 18, 6);
    ctx.fill();
    ctx.fillStyle = '#f2e6c8';
    ctx.font = `bold 11.5px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('DEAD — clear', cx, rect.y + 19);
    ctx.textAlign = 'left';
    return;
  }
  drawPlantCluster(ctx, crop, cx - 27, baseY + 6, stage, sway * 0.7, 1);
  drawPlantCluster(ctx, crop, cx + 27, baseY + 6, stage, sway * 0.8, 2);
  drawPlantCluster(ctx, crop, cx, baseY, stage, sway, 0);
  if (stage === STAGE_RIPE) {
    drawCropIcon(ctx, crop, cx - 27, baseY - 34, 1.25);
    drawCropIcon(ctx, crop, cx + 27, baseY - 30, 1.1);
    drawCropIcon(ctx, crop, cx, baseY - 48, 1.4);
    const pulse = 0.75 + Math.sin(time * 4 + index) * 0.25;
    ctx.fillStyle = PALETTE.gold;
    ctx.globalAlpha = pulse;
    ctx.font = `bold 22px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('!', cx + rect.w / 2 - 13, rect.y + 24);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }
  if (bed.pest) {
    const topY = baseY - (stage === STAGE_SPROUT ? 30 : 52);
    for (let i = 0; i < 3; i += 1) {
      const bx = cx - 20 + i * 19 + Math.sin(time * 6 + i * 2 + index) * 2.5;
      const by = topY + 10 + (i % 2) * 12;
      ctx.fillStyle = PALETTE.danger;
      ctx.beginPath();
      ctx.arc(bx, by, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7a1616';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx - 6, by - 4);
      ctx.lineTo(bx - 11, by - 9);
      ctx.moveTo(bx + 6, by - 4);
      ctx.lineTo(bx + 11, by - 9);
      ctx.moveTo(bx - 6, by + 4);
      ctx.lineTo(bx - 11, by + 8);
      ctx.moveTo(bx + 6, by + 4);
      ctx.lineTo(bx + 11, by + 8);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(bx - 2, by - 1.5, 1.6, 0, Math.PI * 2);
      ctx.arc(bx + 2.5, by - 1.5, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.danger;
    roundRect(ctx, cx - 30, rect.y + 5, 60, 18, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('PESTS!', cx, rect.y + 18);
    ctx.textAlign = 'left';
  }
}

function drawWeatherIcon(ctx, key, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (key === 'sunny' || key === 'drought') {
    ctx.strokeStyle = key === 'drought' ? '#e06a2c' : PALETTE.gold;
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 9);
      ctx.lineTo(Math.cos(a) * 13, Math.sin(a) * 13);
      ctx.stroke();
    }
    ctx.fillStyle = key === 'drought' ? '#f08c3c' : PALETTE.gold;
    ctx.beginPath();
    ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (key === 'cloudy') {
    ctx.fillStyle = '#cfd6dd';
    ctx.beginPath();
    ctx.arc(-6, 2, 7, 0, Math.PI * 2);
    ctx.arc(2, -2, 9, 0, Math.PI * 2);
    ctx.arc(9, 3, 6.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#aeb9c4';
    ctx.beginPath();
    ctx.arc(-6, -2, 7, 0, Math.PI * 2);
    ctx.arc(2, -5, 9, 0, Math.PI * 2);
    ctx.arc(9, -1, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.water;
    ctx.lineWidth = 2.2;
    for (const dx of [-7, 0, 7]) {
      ctx.beginPath();
      ctx.moveTo(dx, 5);
      ctx.lineTo(dx - 2, 12);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function button(ctx, rect, label, fill, textColor, fontSize = 16) {
  ctx.fillStyle = fill;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = textColor;
  ctx.font = `bold ${fontSize}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawTopBar(garden) {
    const { state } = garden;
    const week = weekOfDay(Math.min(state.day, SEASON.days));
    ctx.fillStyle = 'rgba(10, 32, 24, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, LAYOUT.topBar.h);
    drawLeaf(ctx, 22, 30, 30, -0.5, '#7dd87d');
    ctx.fillStyle = PALETTE.cream;
    ctx.font = `bold 27px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('DAWNBEDS', 58, 41);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = '#cfe8c8';
    ctx.fillText('a 28-day garden', 60, 58);

    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.cream;
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText(`Day ${Math.min(state.day, SEASON.days)} / ${SEASON.days}`, 430, 32);
    ctx.font = `14px ${FONT}`;
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(week.name, 430, 54);

    drawWeatherIcon(ctx, garden.todayWeather(), 560, 26, 1);
    ctx.fillStyle = PALETTE.cream;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`Today: ${WEATHER[garden.todayWeather()].label}`, 578, 31);
    drawWeatherIcon(ctx, garden.tomorrowWeather(), 560, 50, 0.75);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = '#cfe8c8';
    ctx.fillText(`Tomorrow: ${WEATHER[garden.tomorrowWeather()].label}`, 578, 55);

    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(842, 30, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.goldDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.cream;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText(`${state.coins} coins`, 862, 39);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = '#cfe8c8';
    ctx.fillText(`Goal: ${SEASON.goalCoins} by day ${SEASON.days}`, 862, 58);
    const ratio = Math.min(1, state.coins / SEASON.goalCoins);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    roundRect(ctx, 1050, 22, 210, 16, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    if (ratio > 0) {
      roundRect(ctx, 1050, 22, Math.max(14, 210 * ratio), 16, 8);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.cream;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(ratio * 100)}% to goal`, 1155, 55);
  }

  function drawLeftPanel(garden, ui) {
    const { state } = garden;
    panel(ctx, LAYOUT.leftPanel.x, LAYOUT.leftPanel.y, LAYOUT.leftPanel.w, LAYOUT.leftPanel.h);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('TOOLS IN HAND', 24, 104);
    const counts = {
      water: `${state.canWater}/${SEASON.canCapacity} water`,
      harvest: `${garden.basketCount()} in basket`,
      spray: `${state.spray} sprays`,
      compost: `${state.compost} compost`,
    };
    TOOLS.forEach((tool, i) => {
      const y = TOOL_Y + i * (TOOL_H + 6);
      const selected = ui.tool === tool.id;
      ctx.fillStyle = selected ? '#ffe9a8' : '#fffdf4';
      roundRect(ctx, 24, y, 184, TOOL_H, 9);
      ctx.fill();
      ctx.strokeStyle = selected ? PALETTE.goldDark : PALETTE.panelEdge;
      ctx.lineWidth = selected ? 3 : 1.5;
      ctx.stroke();
      if (tool.id === 'water') drawWateringCan(ctx, 58, y + 24, 1.1, ui.watering > 0 ? -0.35 : 0, state.canWater / SEASON.canCapacity);
      else if (tool.id === 'harvest') drawBasket(ctx, 58, y + 24, 1.1);
      else if (tool.id === 'spray') drawSpray(ctx, 58, y + 24, 1.1);
      else drawCompost(ctx, 58, y + 24, 1.1);
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `bold 14px ${FONT}`;
      ctx.fillText(tool.name, 92, y + 21);
      ctx.font = `12px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`${counts[tool.id]}  [${tool.key}]`, 92, y + 38);
    });
    button(ctx, { x: 24, y: 334, w: 184, h: 30 }, 'Refill can at well', state.canWater === 0 ? PALETTE.water : '#e8e2cc', state.canWater === 0 ? '#fff' : PALETTE.ink, 13);

    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText('SEEDS — buy, then plant', 24, 384);
    CROPS.forEach((crop, i) => {
      const y = SEED_Y + i * (SEED_H + 5);
      const selected = ui.tool === 'seed' && ui.selectedSeed === crop.id;
      const wished = weekOfDay(Math.min(state.day, SEASON.days)).wish === crop.id;
      ctx.fillStyle = selected ? '#d9f2c2' : '#fffdf4';
      roundRect(ctx, 24, y, 184, SEED_H, 9);
      ctx.fill();
      ctx.strokeStyle = selected ? PALETTE.leafDark : PALETTE.panelEdge;
      ctx.lineWidth = selected ? 3 : 1.5;
      ctx.stroke();
      drawCropIcon(ctx, crop, 48, y + 27, 1.05);
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `bold 13.5px ${FONT}`;
      ctx.fillText(crop.name, 74, y + 18);
      ctx.font = `12px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`${crop.growDays}d • ${crop.seedCost}c → ${garden.sellPrice(crop.id)}c${wished ? ' x1.5!' : ''}`, 74, y + 34);
      ctx.fillStyle = state.seeds[crop.id] > 0 ? PALETTE.leafDark : PALETTE.danger;
      ctx.font = `bold 12.5px ${FONT}`;
      ctx.fillText(`Seeds owned: ${state.seeds[crop.id]}`, 74, y + 49);
    });
  }

  function drawBeds(garden, ui, time) {
    const { state } = garden;
    ctx.fillStyle = PALETTE.grass;
    roundRect(ctx, 232, 78, 816, 556, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.grassDark;
    for (let i = 0; i < 40; i += 1) {
      const gx = 250 + ((i * 197) % 780);
      const gy = 96 + ((i * 89) % 520);
      ctx.fillRect(gx, gy, 3, 8);
    }
    state.beds.forEach((bed, index) => {
      const rect = bedRect(index);
      const moistureRatio = bed.moisture / 100;
      ctx.fillStyle = mixColor(PALETTE.soilDry, PALETTE.soilWet, moistureRatio);
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
      ctx.fill();
      ctx.strokeStyle = PALETTE.bedEdgeDark;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.16)';
      ctx.lineWidth = 2;
      for (let r = 1; r < 3; r += 1) {
        ctx.beginPath();
        ctx.moveTo(rect.x + 8, rect.y + (rect.h / 3) * r);
        ctx.lineTo(rect.x + rect.w - 8, rect.y + (rect.h / 3) * r);
        ctx.stroke();
      }
      if (bed.fertilized && bed.cropId && !bed.dead) {
        ctx.fillStyle = '#ffe27a';
        for (const [dx, dy] of [[16, 14], [rect.w - 18, 20], [24, rect.h - 14]]) {
          ctx.beginPath();
          ctx.arc(rect.x + dx, rect.y + dy, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (bed.cropId) {
        drawPlant(ctx, bed, rect, garden.stageOf(bed), time, index);
        const crop = cropById(bed.cropId);
        ctx.fillStyle = 'rgba(255,247,224,0.92)';
        roundRect(ctx, rect.x + 6, rect.y + rect.h - 24, rect.w - 12, 18, 6);
        ctx.fill();
        ctx.fillStyle = PALETTE.ink;
        ctx.font = `bold 11px ${FONT}`;
        ctx.textAlign = 'center';
        const stageLabel = bed.dead ? 'dead' : garden.isRipe(bed) ? 'RIPE!' : `${Math.floor(bed.growth)}/${crop.growDays}d`;
        ctx.fillText(`${SHORT_NAMES[crop.id]} ${stageLabel}`, rect.x + rect.w / 2, rect.y + rect.h - 11);
        ctx.textAlign = 'left';
      } else {
        ctx.fillStyle = 'rgba(255,247,224,0.75)';
        ctx.font = `12px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('empty bed', rect.x + rect.w / 2, rect.y + rect.h / 2 + 4);
      }
      if (bed.moisture < SEASON.growMoisture && bed.cropId && !bed.dead && !garden.isRipe(bed)) {
        ctx.fillStyle = PALETTE.danger;
        roundRect(ctx, rect.x + 6, rect.y + rect.h - 46, 58, 17, 5);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold 11px ${FONT}`;
        ctx.textAlign = 'left';
        ctx.fillText('THIRSTY', rect.x + 11, rect.y + rect.h - 34);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      roundRect(ctx, rect.x + 6, rect.y + 6, 34, 6, 3);
      ctx.fill();
      ctx.fillStyle = PALETTE.water;
      if (moistureRatio > 0) {
        roundRect(ctx, rect.x + 6, rect.y + 6, Math.max(5, 34 * moistureRatio), 6, 3);
        ctx.fill();
      }
      if (ui.cursorBed === index) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 5]);
        roundRect(ctx, rect.x - 3, rect.y - 3, rect.w + 6, rect.h + 6, 12);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    });

    const cursor = state.beds[ui.cursorBed];
    ctx.fillStyle = 'rgba(10, 32, 24, 0.5)';
    roundRect(ctx, 248, 578, 784, 44, 9);
    ctx.fill();
    if (!ui.banner) {
      ctx.fillStyle = PALETTE.cream;
      ctx.font = `14px ${FONT}`;
      ctx.textAlign = 'left';
      let info = `Bed ${ui.cursorBed + 1}: empty soil, moisture ${Math.round(cursor.moisture)}% (soil keeps its water overnight).`;
      if (cursor.cropId) {
        const crop = cropById(cursor.cropId);
        info = cursor.dead
          ? `Bed ${ui.cursorBed + 1}: dead ${crop.name}. Click with any tool to clear it into compost.`
          : `Bed ${ui.cursorBed + 1}: ${crop.name}, ${garden.isRipe(cursor) ? 'ripe and ready' : `grown ${Math.floor(cursor.growth)} of ${crop.growDays} days`}, moisture ${Math.round(cursor.moisture)}%${cursor.pest ? ', PESTS eating it' : ''}${cursor.fertilized ? ', composted' : ''}.`;
      }
      ctx.fillText(info, 262, 606);
    }
  }

  function drawRightPanel(garden, ui) {
    const { state } = garden;
    panel(ctx, LAYOUT.rightPanel.x, LAYOUT.rightPanel.y, LAYOUT.rightPanel.w, LAYOUT.rightPanel.h);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('SEASON CALENDAR', 1072, 104);
    const weekColors = ['#bfe3a8', '#a8d3e8', '#e3c2ec', '#f6cf8b'];
    for (let day = 1; day <= SEASON.days; day += 1) {
      const col = (day - 1) % 7;
      const row = Math.floor((day - 1) / 7);
      const x = 1072 + col * 26;
      const y = 114 + row * 26;
      ctx.fillStyle = weekColors[row];
      roundRect(ctx, x, y, 23, 23, 5);
      ctx.fill();
      const w = state.weather[day - 1];
      ctx.fillStyle = w === 'rain' ? PALETTE.waterDark : w === 'drought' ? '#e06a2c' : w === 'sunny' ? PALETTE.goldDark : '#7d8791';
      ctx.beginPath();
      ctx.arc(x + 11.5, y + 17, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `bold 10px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(String(day), x + 11.5, y + 12);
      if (day === Math.min(state.day, SEASON.days)) {
        ctx.strokeStyle = PALETTE.danger;
        ctx.lineWidth = 2.5;
        roundRect(ctx, x - 1.5, y - 1.5, 26, 26, 6);
        ctx.stroke();
      }
      if (day < state.day) {
        ctx.fillStyle = 'rgba(38,51,31,0.28)';
        roundRect(ctx, x, y, 23, 23, 5);
        ctx.fill();
      }
    }
    ctx.textAlign = 'left';
    WEEKS.forEach((week, i) => {
      ctx.fillStyle = weekColors[i];
      ctx.fillRect(1072, 222 + i * 15, 10, 10);
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `11.5px ${FONT}`;
      ctx.fillText(`${week.name}: ${week.blurb}`, 1087, 231 + i * 15);
    });

    const wishCrop = cropById(weekOfDay(Math.min(state.day, SEASON.days)).wish);
    ctx.fillStyle = '#fff3c4';
    roundRect(ctx, 1072, 288, 184, 54, 9);
    ctx.fill();
    ctx.strokeStyle = PALETTE.goldDark;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    drawCropIcon(ctx, wishCrop, 1096, 315, 1);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('Market wish x1.5', 1120, 310);
    ctx.font = `13px ${FONT}`;
    ctx.fillText(wishCrop.name, 1120, 328);

    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText('HARVEST BASKET', 1072, 364);
    const basketY = 372;
    CROPS.forEach((crop, i) => {
      const x = 1072 + (i % 2) * 94;
      const y = basketY + Math.floor(i / 2) * 19;
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `12.5px ${FONT}`;
      ctx.fillText(`${crop.name.split(' ')[1] ?? crop.name}: ${state.basket[crop.id]}`, x + 20, y + 12);
      drawCropIcon(ctx, crop, x + 9, y + 7, 0.55);
    });
    button(ctx, { x: 1072, y: 412, w: 184, h: 40 }, `Sell harvest: ${garden.basketValue()}c`, garden.basketCount() > 0 ? PALETTE.gold : '#e8e2cc', PALETTE.ink, 15);
    button(ctx, { x: 1072, y: 460, w: 184, h: 32 }, `Buy spray +${SEASON.sprayBuyCharges} (${SEASON.sprayBuyCost}c)`, '#fffdf4', PALETTE.ink, 12.5);

    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('GARDEN LOG', 1072, 516);
    ctx.font = `11px ${FONT}`;
    ctx.fillStyle = '#4c5540';
    const lines = state.log.slice(-6);
    lines.forEach((line, i) => {
      const text = line.length > 32 ? `${line.slice(0, 31)}…` : line;
      ctx.fillText(text, 1072, 534 + i * 15);
    });
    void ui;
  }

  function drawBottomBar(garden, ui) {
    ctx.fillStyle = 'rgba(10, 32, 24, 0.55)';
    ctx.fillRect(0, LAYOUT.bottomBar.y, VIEW.width, LAYOUT.bottomBar.h);
    button(ctx, { x: 24, y: 656, w: 92, h: 40 }, 'Help [?]', '#fffdf4', PALETTE.ink, 14);
    button(ctx, { x: 124, y: 656, w: 92, h: 40 }, ui.muted ? 'Sound off' : 'Sound on', '#fffdf4', PALETTE.ink, 14);
    button(ctx, { x: 224, y: 656, w: 104, h: 40 }, 'Restart', '#fffdf4', PALETTE.ink, 14);
    const hints = {
      water: 'Watering can in hand: click a bed to water it. Dry soil pauses growth.',
      harvest: 'Basket in hand: click a RIPE crop to harvest it, then sell from the basket.',
      spray: 'Spray in hand: click a bed with red PESTS before they eat the crop (3 days).',
      compost: 'Compost in hand: click a growing crop to feed it (faster growth).',
      seed: 'Seeds in hand: click an empty bed to plant. Click a seed card to buy more.',
    };
    ctx.fillStyle = PALETTE.cream;
    ctx.font = `14.5px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(hints[ui.tool] ?? hints.water, 344, 672);
    ctx.font = `12.5px ${FONT}`;
    ctx.fillStyle = '#cfe8c8';
    ctx.fillText('Keys: 1-4 seeds • W water • H harvest • X spray • C compost • Arrows move • Space use • N end day', 344, 692);
    button(ctx, LAYOUT.endDayButton, `End Day ${Math.min(garden.state.day, SEASON.days)}  →`, PALETTE.gold, PALETTE.ink, 19);
  }

  function drawBanner(ui) {
    if (!ui.banner) return;
    ctx.fillStyle = 'rgba(255, 243, 196, 0.97)';
    roundRect(ctx, 248, 578, 784, 44, 9);
    ctx.fill();
    ctx.strokeStyle = PALETTE.goldDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(ui.banner, 640, 606);
    ctx.textAlign = 'left';
  }

  function drawCursorTool(ui) {
    if (!ui.mouse || ui.screen !== SCREEN_PLAY) return;
    const { x, y } = ui.mouse;
    if (ui.tool === 'water') drawWateringCan(ctx, x + 16, y + 14, 1.25, ui.watering > 0 ? -0.5 : -0.12, ui.canRatio ?? 1);
    else if (ui.tool === 'harvest') drawBasket(ctx, x + 14, y + 14, 1.1);
    else if (ui.tool === 'spray') drawSpray(ctx, x + 12, y + 12, 1.1);
    else if (ui.tool === 'compost') drawCompost(ctx, x + 14, y + 14, 1.1);
    else if (ui.tool === 'seed' && ui.selectedSeed) drawCropIcon(ctx, cropById(ui.selectedSeed), x + 14, y + 14, 1);
  }

  function drawParticles(ui) {
    for (const p of ui.particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const f of ui.floaters) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      ctx.fillStyle = f.color;
      ctx.font = `bold 17px ${FONT}`;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawTitle(garden) {
    ctx.fillStyle = 'rgba(10, 32, 24, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(ctx, 330, 96, 620, 490);
    drawLeaf(ctx, 560, 150, 44, -0.5, PALETTE.leaf);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 46px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('DAWNBEDS', 640, 168);
    ctx.font = `17px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('A 28-day garden: plant, water, harvest, sell.', 640, 196);
    ctx.font = `bold 19px ${FONT}`;
    ctx.fillStyle = PALETTE.goldDark;
    ctx.fillText(`Reach ${SEASON.goalCoins} coins before day ${SEASON.days} ends!`, 640, 230);
    ctx.textAlign = 'left';
    ctx.font = `15.5px ${FONT}`;
    ctx.fillStyle = PALETTE.ink;
    const lines = [
      '1. Buy seeds, click an empty bed to plant. Crops grow on different schedules.',
      '2. Keep the watering can in hand: moist soil grows, dry soil wilts. Soil',
      '    remembers its water overnight — rain and drought matter.',
      '3. Red pests eat crops in 3 days: spray them. Compost speeds growth.',
      '4. Harvest RIPE crops, then sell. Each week the market wishes for one',
      '    crop at x1.5 — plant now for what the season will reward.',
      '5. End the day when ready. Watch the calendar: 4 weeks, 28 days.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 380, 268 + i * 24));
    CROPS.forEach((crop, i) => {
      const x = 430 + i * 140;
      drawCropIcon(ctx, crop, x, 458, 1.3);
      ctx.textAlign = 'center';
      ctx.font = `bold 12px ${FONT}`;
      ctx.fillStyle = PALETTE.ink;
      ctx.fillText(crop.name, x, 488);
      ctx.font = `11px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`${crop.growDays}d • ${crop.seedCost}c→${crop.sellPrice}c`, x, 504);
      ctx.textAlign = 'left';
    });
    button(ctx, { x: 490, y: 512, w: 300, h: 56 }, 'Start gardening', PALETTE.leaf, '#ffffff', 20);
    void garden;
  }

  function drawEndScreen(garden, won) {
    const { state } = garden;
    ctx.fillStyle = 'rgba(10, 32, 24, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(ctx, 360, 150, 560, 380);
    ctx.textAlign = 'center';
    ctx.fillStyle = won ? PALETTE.leafDark : PALETTE.danger;
    ctx.font = `bold 40px ${FONT}`;
    ctx.fillText(won ? 'SEASON MASTER!' : 'SEASON OVER', 640, 222);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `17px ${FONT}`;
    ctx.fillText(won ? `You reached ${state.coins} coins on day ${Math.min(state.day, SEASON.days)}.` : state.loseReason || 'The season ended.', 640, 254);
    ctx.font = `15.5px ${FONT}`;
    const stats = [
      `Coins: ${state.coins} / ${SEASON.goalCoins}`,
      `Harvests gathered: ${state.harvests}   •   Sold: ${state.sold}`,
      `Pest outbreaks survived: ${state.pestsSeen}`,
      `Final score (coins + basket): ${garden.score()}`,
    ];
    stats.forEach((line, i) => ctx.fillText(line, 640, 296 + i * 28));
    CROPS.forEach((crop, i) => drawCropIcon(ctx, crop, 520 + i * 80, 428, 1.2));
    button(ctx, { x: 490, y: 470, w: 300, h: 56 }, 'Play again', won ? PALETTE.leaf : PALETTE.gold, won ? '#ffffff' : PALETTE.ink, 20);
  }

  function drawHelp() {
    ctx.fillStyle = 'rgba(10, 32, 24, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(ctx, 330, 86, 620, 540);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 28px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('How to garden', 640, 132);
    ctx.textAlign = 'left';
    ctx.font = `15px ${FONT}`;
    const lines = [
      `Goal: reach ${SEASON.goalCoins} coins by the end of day ${SEASON.days}. Selling is how coins arrive.`,
      '',
      'Plant: click a seed card to buy seeds (or press 1-4 to choose), then',
      'click an empty bed. Pip Radish 3d, Sun Tomato 6d, Star Bloom 8d,',
      'Moon Pumpkin 10d. Later weeks pay x1.5 for one wished crop.',
      '',
      'Water: the can holds 8 waterings; refill free at the well button.',
      'Soil moisture carries overnight. Below 25% growth pauses; two dry',
      'days wilt a crop to death. Rain waters everything; drought dries fast.',
      '',
      'Pests: red bugs appear from day 4 and kill in 3 days. Spray them.',
      'Compost (from cleared dead crops) makes a crop grow half again faster.',
      '',
      'Harvest RIPE crops into the basket, sell when the wish matches.',
      'Keyboard: arrows/WASD move the bed cursor, Space uses the tool,',
      'N ends the day, P or ? opens this help.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 370, 168 + i * 21));
    button(ctx, { x: 490, y: 560, w: 300, h: 48 }, 'Back to the garden', PALETTE.leaf, '#ffffff', 17);
  }

  function draw(view) {
    const { garden, ui, time } = view;
    const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    drawTopBar(garden);
    drawLeftPanel(garden, ui);
    drawBeds(garden, ui, time);
    drawRightPanel(garden, ui);
    drawBottomBar(garden, ui);
    drawBanner(ui);
    drawParticles(ui);
    drawCursorTool(ui);
    if (ui.screen === SCREEN_TITLE) drawTitle(garden);
    else if (ui.screen === SCREEN_HELP) drawHelp();
    else if (ui.screen === SCREEN_WON) drawEndScreen(garden, true);
    else if (ui.screen === SCREEN_LOST) drawEndScreen(garden, false);
  }

  return { draw };
}
