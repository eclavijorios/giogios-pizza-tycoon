import { G, player, ZONES, upgrades } from './state.js';

const SAVE_KEY = 'giogios_pizza_tycoon';

export function saveGame() {
  const data = {
    G: {
      money: G.money, served: G.served, totalEarned: G.totalEarned,
      stateIdx: G.stateIdx, prestige: G.prestige, drUnlocked: G.drUnlocked,
    },
    player: { wx: player.wx, wy: player.wy, carrying: player.carrying, cap: player.cap, pizzaPrice: player.pizzaPrice, speed: player.speed },
    upgrades: {},
    ZONES: {
      oven: { stack: ZONES.oven.stack },
      counter: { stock: ZONES.counter.stock },
      tables: ZONES.tables.map(t => ({ dirtyPlates: t.dirtyPlates, chairs: t.chairs.map(c => ({ occupied: c.occupied ? 'reserved' : null })) })),
    },
    timestamp: Date.now(),
  };
  for (const [k, v] of Object.entries(upgrades)) {
    data.upgrades[k] = { cur: v.cur };
  }
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch (e) {
    console.warn('Save failed:', e);
    return false;
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    Object.assign(G, data.G);
    Object.assign(player, data.player);
    if (data.upgrades) {
      for (const [k, v] of Object.entries(data.upgrades)) {
        if (upgrades[k]) upgrades[k].cur = v.cur;
      }
    }
    if (data.ZONES) {
      ZONES.oven.stack = data.ZONES.oven.stack || 0;
      ZONES.counter.stock = data.ZONES.counter.stock || 0;
      if (data.ZONES.tables) {
        for (let i = 0; i < ZONES.tables.length && i < data.ZONES.tables.length; i++) {
          ZONES.tables[i].dirtyPlates = data.ZONES.tables[i].dirtyPlates || 0;
          if (data.ZONES.tables[i].chairs) {
            for (let j = 0; j < ZONES.tables[i].chairs.length && j < data.ZONES.tables[i].chairs.length; j++) {
              ZONES.tables[i].chairs[j].occupied = data.ZONES.tables[i].chairs[j].occupied || null;
            }
          }
        }
      }
    }
    return true;
  } catch (e) {
    console.warn('Load failed:', e);
    return false;
  }
}

export function deleteSave() {
  localStorage.removeItem(SAVE_KEY);
}

export function hasSave() {
  return localStorage.getItem(SAVE_KEY) !== null;
}
