// Dawnbeds tuning: the season, the crops, the weather and every number the rules use.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window.

export const VIEW = { width: 1280, height: 720 };

export const SEASON = {
  days: 28,
  startCoins: 30,
  goalCoins: 1000,
  cols: 6,
  rows: 4,
  canCapacity: 8,
  waterAmount: 52,
  startMoisture: 55,
  growMoisture: 25,
  sprayStart: 4,
  sprayBuyCharges: 3,
  sprayBuyCost: 6,
  compostStart: 1,
  pestFromDay: 4,
  pestChance: 0.07,
  pestMax: 3,
  pestKillDays: 3,
  wiltKillDays: 2,
  ripeRotDays: 4,
};

export const CROPS = [
  { id: 'radish', name: 'Pip Radish', growDays: 3, seedCost: 4, sellPrice: 9, leaf: '#3fae5a', fruit: '#e5484d', hint: 'Fast cash' },
  { id: 'tomato', name: 'Sun Tomato', growDays: 6, seedCost: 9, sellPrice: 23, leaf: '#2e8b57', fruit: '#f04e30', hint: 'Steady earner' },
  { id: 'starbloom', name: 'Star Bloom', growDays: 8, seedCost: 14, sellPrice: 40, leaf: '#4a7fb5', fruit: '#9b6dd6', hint: 'Bloom Week star' },
  { id: 'pumpkin', name: 'Moon Pumpkin', growDays: 10, seedCost: 16, sellPrice: 48, leaf: '#5a9e3d', fruit: '#f59e0b', hint: 'Slow, rich' },
];

export const WEEKS = [
  { name: 'Sprout Week', wish: 'radish', blurb: 'Radish x1.5' },
  { name: 'Rain Week', wish: 'tomato', blurb: 'Tomato x1.5' },
  { name: 'Bloom Week', wish: 'starbloom', blurb: 'Bloom x1.5' },
  { name: 'Harvest Week', wish: 'pumpkin', blurb: 'Pumpkin x1.5' },
];

export const WEATHER = {
  sunny: { label: 'Sunny', dry: 22, rain: 0 },
  cloudy: { label: 'Cloudy', dry: 13, rain: 0 },
  rain: { label: 'Rain', dry: 0, rain: 36 },
  drought: { label: 'Drought', dry: 38, rain: 0 },
};

export const WISH_MULTIPLIER = 1.5;

export const TOOLS = [
  { id: 'water', name: 'Watering Can', key: 'W' },
  { id: 'harvest', name: 'Harvest Basket', key: 'H' },
  { id: 'spray', name: 'Pest Spray', key: 'X' },
  { id: 'compost', name: 'Compost', key: 'C' },
];

export const PALETTE = {
  skyTop: '#173f35',
  skyBottom: '#1d5c46',
  panel: '#f7ecd2',
  panelEdge: '#d9c48f',
  ink: '#26331f',
  muted: '#6b7256',
  soilDry: '#b98a5a',
  soilWet: '#6e4a2f',
  bedEdge: '#8a5a33',
  bedEdgeDark: '#6f4525',
  grass: '#2f7d4f',
  grassDark: '#256b41',
  gold: '#f2b63c',
  goldDark: '#c98a1b',
  cream: '#fff7e0',
  danger: '#d93b3b',
  water: '#3fa7d6',
  waterDark: '#2b7fb8',
  leaf: '#3fae5a',
  leafDark: '#2c7d43',
  white: '#ffffff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const LAYOUT = {
  topBar: { x: 0, y: 0, w: 1280, h: 66 },
  leftPanel: { x: 14, y: 78, w: 204, h: 556 },
  rightPanel: { x: 1062, y: 78, w: 204, h: 556 },
  beds: { x: 232, y: 92, w: 672, h: 470, gap: 12 },
  bottomBar: { x: 0, y: 646, w: 1280, h: 74 },
  endDayButton: { x: 1062, y: 646, w: 204, h: 58 },
};

export function bedRect(index) {
  const { cols } = SEASON;
  const b = LAYOUT.beds;
  const cellW = (b.w - b.gap * (cols - 1)) / cols;
  const cellH = (b.h - b.gap * (SEASON.rows - 1)) / SEASON.rows;
  const col = index % cols;
  const row = Math.floor(index / cols);
  return { x: b.x + col * (cellW + b.gap), y: b.y + row * (cellH + b.gap), w: cellW, h: cellH, col, row };
}

export function cropById(id) {
  return CROPS.find((crop) => crop.id === id) ?? CROPS[0];
}

export function weekOfDay(day) {
  return WEEKS[Math.min(WEEKS.length - 1, Math.floor((day - 1) / 7))];
}
