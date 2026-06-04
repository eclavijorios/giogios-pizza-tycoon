export const TILE_W = 48;
export const TILE_H = 24;
export let MAP_WX = 40;
export let MAP_WY = 30;

export function expandMap() {
  if (G.prestige < 3) { MAP_WX = 40; MAP_WY = 30; return; }
  MAP_WX = 40 + (G.prestige - 3) * 5;
  MAP_WY = 30 + (G.prestige - 3) * 5;
}

export const STATES = [
  { name: 'SANTIAGO',     mult: 1,   unlockCost: 0,      tile: { h1: '#c4a878', h2: '#8b7a50' } },
  { name: 'VALPARAÍSO',   mult: 1.5, unlockCost: 5000,   tile: { h1: '#b89968', h2: '#857545' } },
  { name: 'CONCEPCIÓN',   mult: 2.2, unlockCost: 15000,  tile: { h1: '#a88858', h2: '#756538' } },
  { name: 'VIÑA DEL MAR', mult: 3,   unlockCost: 50000,  tile: { h1: '#d4b888', h2: '#a48858' } },
  { name: 'PUERTO MONTT', mult: 4,   unlockCost: 150000, tile: { h1: '#988868', h2: '#685840' } },
  { name: 'PUNTA ARENAS', mult: 6,   unlockCost: 500000, tile: { h1: '#b89868', h2: '#887848' } },
];

export const EMPLOYEE_SPAWNS = {
  cook:    { x: 7, y: 4 },
  cashier: { x: 22, y: 5 },
  cleaner: { x: 10, y: 16 },
  driver:  { x: 31, y: 26 },
};

export const G = {
  money: 0,
  served: 0,
  totalEarned: 0,
  stateIdx: 0,
  prestige: 1,
  ovenProdRate: 90,
  ovenProdTimer: 0,
  boosters: { speed: 0, money: 0 },
  drUnlocked: false,
  debugMode: false,
  event: null,
  eventTimer: 3600,
};

export const player = {
  wx: 20,
  wy: 15,
  visualX: 20,
  visualY: 15,
  tileX: 20,
  tileY: 15,
  speed: 0.10,
  cap: 3,
  carrying: 0,
  pizzaPrice: 5,
  frame: 0,
  frameTimer: 0,
  facing: 1,
  moving: false,
  r: 0.3,
  path: null,
  pathMode: false,
  moveProgress: 0,
  moveSpeed: 4.0,
};

export const ZONES = {
  oven: {
    collider: { wx: 2, wy: 1, ww: 6, wh: 3 },
    interactPoints: [
      { wx: 5.0, wy: 5.5 },
    ],
    interactRadius: 3.5,
    stack: 0,
    stackPos: { wx: 5.0, wy: 5.5 },
    label: 'HORNO',
    color: '#d4162e',
  },
  counter: {
    collider: { wx: 14, wy: 2, ww: 8, wh: 3 },
    interactPoints: [
      { wx: 18.0, wy: 5.5 },
    ],
    interactRadius: 3.0,
    stock: 0,
    label: 'MOSTRADOR',
    color: '#ffd700',
  },
  drZone: {
    collider: { wx: 32, wy: 24, ww: 4, wh: 3 },
    interactPoints: [
      { wx: 34.0, wy: 25.5 },
    ],
    interactRadius: 3.5,
    label: 'DELIVERY',
    color: '#44dd66',
  },
  tables: [],
};

export const upgrades = {
  cap:    { base: 20,   cur: 0, max: 99 },
  speed:  { base: 30,   cur: 0, max: 99 },
  oven:   { base: 80,   cur: 0, max: 99 },
  cook:   { base: 300,  cur: 0, max: 5 },
  cashier: { base: 500,  cur: 0, max: 5 },
  cleaner: { base: 400,  cur: 0, max: 5 },
  driver: { base: 800,  cur: 0, max: 5 },
  ovenSpeed: { base: 200, cur: 0, max: 10 },
  empSpeed: { base: 150, cur: 0, max: 10 },
  pizzaPrice: { base: 300, cur: 0, max: 10 },
};

export const costOf = k => Math.floor(upgrades[k].base * Math.pow(1.55, upgrades[k].cur));

export function getMaxForType(type) {
  return upgrades[type].max + G.prestige - 1;
}

export const getEmpMax = getMaxForType;

export const employees = [];
export const customers = [];
export const bikes = [];
export const floaters = [];
export const particles = [];
export const reservedTiles = new Map();
export const COLLIDERS = [];
export let pathGrid = [];
export let camera = { x: 0, y: 0 };
export let spawnTimer = 0;
export let bikeSpawnTimer = 0;
export let customerIdCounter = 0;

export let cv = null;
export let ctx = null;

export function setCanvas(canvas) {
  cv = canvas;
  ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
}

export function resizeCanvas() {
  if (!cv) return;
  cv.width = window.innerWidth;
  cv.height = window.innerHeight;
  if (ctx) ctx.imageSmoothingEnabled = false;
}

export function generateTables() {
  ZONES.tables = [];
  const tablePositions = [
    [8, 10], [13, 10], [18, 10], [23, 10], [28, 10],
    [8, 17], [13, 17], [18, 17], [23, 17], [28, 17],
  ];
  for (const [x, y] of tablePositions) {
    ZONES.tables.push({
      collider: { wx: x, wy: y, ww: 2, wh: 2 },
      chairs: [
        { wx: x + 1.0, wy: y - 0.6, side: 'north' },
        { wx: x + 1.0, wy: y + 2.6, side: 'south' },
      ],
      dirtyPlates: 0,
    });
  }
}

export function initChairs() {
  for (const t of ZONES.tables) {
    for (const c of t.chairs) {
      c.occupied = null;
    }
  }
}

export function buildColliders() {
  COLLIDERS.length = 0;
  COLLIDERS.push(ZONES.oven.collider);
  COLLIDERS.push(ZONES.counter.collider);
  COLLIDERS.push(ZONES.drZone.collider);
  for (const t of ZONES.tables) COLLIDERS.push(t.collider);
  COLLIDERS.push({ wx: 0, wy: 0, ww: 0.2, wh: MAP_WY });
  COLLIDERS.push({ wx: MAP_WX - 0.2, wy: 0, ww: 0.2, wh: MAP_WY });
  COLLIDERS.push({ wx: 0, wy: 0, ww: MAP_WX, wh: 0.2 });
  COLLIDERS.push({ wx: 0, wy: MAP_WY - 0.2, ww: MAP_WX, wh: 0.2 });
}

export function buildPathGrid() {
  pathGrid = Array(MAP_WY).fill(0).map(() => Array(MAP_WX).fill(0));
  for (const c of COLLIDERS) {
    const x0 = Math.floor(c.wx);
    const y0 = Math.floor(c.wy);
    const x1 = Math.ceil(c.wx + c.ww);
    const y1 = Math.ceil(c.wy + c.wh);
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (x >= 0 && x < MAP_WX && y >= 0 && y < MAP_WY) {
          pathGrid[y][x] = 1;
        }
      }
    }
  }
}

export function findFreeChair() {
  for (const t of ZONES.tables) {
    for (const c of t.chairs) {
      if (!c.occupied) return { table: t, chair: c };
    }
  }
  return null;
}

export function incCustomerId() {
  return customerIdCounter++;
}
