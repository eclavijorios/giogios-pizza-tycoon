import {
  G, player, ZONES, STATES, employees, customers, bikes,
  upgrades, costOf, COLLIDERS, floaters, EMPLOYEE_SPAWNS,
  setCanvas, resizeCanvas, generateTables, initChairs,
  buildColliders, buildPathGrid, findFreeChair, getEmpMax, expandMap
} from './state.js';
import { initInput, getAxis, clearFrameInput } from './input.js';
import { playSFX, unlockAudio } from './audio.js';
import { draw } from './renderer.js';
import { update } from './systems.js';
import {
  updateHUD, updateChairsHUD, updateDebug, showToast, shakeButtons
} from './hud.js';
import { saveGame, loadGame, hasSave, deleteSave } from './save.js';

// --- RUNTIME BINDINGS ---
// For systems that need runtime-only references (avoid circular imports)
window._colliders = COLLIDERS;

// --- BUTTON HANDLERS ---
function tryUpgrade(key, apply) {
  const c = costOf(key);
  if (upgrades[key].max && upgrades[key].cur >= upgrades[key].max) {
    showToast('¡Máximo alcanzado!');
    return;
  }
  if (G.money < c) {
    showToast(`¡Sin fondos! $${c}`);
    playSFX('error');
    shakeButtons();
    return;
  }
  G.money -= c;
  upgrades[key].cur++;
  apply();
  updateHUD();
  playSFX('pickup');
  showToast('¡Mejora comprada!', '#44dd66');
}

function hireEmployee(type) {
  if (upgrades[type].cur >= getEmpMax(type)) {
    showToast('¡Máximo alcanzado!');
    return;
  }
  const c = costOf(type);
  if (G.money < c) {
    showToast(`Necesitas $${c}`);
    playSFX('error');
    shakeButtons();
    return;
  }
  G.money -= c;
  upgrades[type].cur++;

  const spawnBase = EMPLOYEE_SPAWNS[type];
  const e = {
    id: `emp_${Date.now()}_${type}`,
    type,
    tileX: spawnBase.x,
    tileY: spawnBase.y,
    visualX: spawnBase.x + 0.5,
    visualY: spawnBase.y + 0.5,
    path: null,
    moveProgress: 0,
    moveSpeed: 3.0 + upgrades.speed.cur * 0.3,
    frame: 0, frameTimer: 0, facing: 1,
    state: 'idle', target: null, carrying: 0, cooldown: 0,
    targetBike: null, targetChair: null, targetTable: null,
    moving: false,
  };
  employees.push(e);
  playSFX('unlock');
  showToast(`¡${type.toUpperCase()} contratado!`, '#44dd66');
  updateHUD();
}

function prestigeAction() {
  if (G.stateIdx >= STATES.length - 1) {
    showToast('¡Ya tienes todas las sucursales!');
    return;
  }
  if (G.totalEarned < STATES[G.stateIdx + 1].unlockCost) {
    showToast(`Gana $${STATES[G.stateIdx + 1].unlockCost} totales para ${STATES[G.stateIdx + 1].name}`);
    playSFX('error');
    return;
  }
  const next = STATES[G.stateIdx + 1];
  document.getElementById('modal-title').textContent = `🌟 ¡${next.name}!`;
  document.getElementById('modal-text').innerHTML =
    `Nueva sucursal de GioGio's.<br>Multiplicador: <b>x${next.mult}</b><br>
     Dinero reinicia pero conservas habilidades.`;
  document.getElementById('prestige-modal').style.display = 'flex';
  G.stateIdx++;
  G.prestige++;
  if (G.prestige >= 3) expandMap();
  G.money = 0;
  G.totalEarned = 0;
  G.served = 0;
  player.carrying = 0;
  player.wx = 20;
  player.wy = 15;
  player.visualX = 20;
  player.visualY = 15;
  player.tileX = 20;
  player.tileY = 15;
  player.path = null;
  player.pathMode = false;
  ZONES.counter.stock = 0;
  ZONES.oven.stack = 0;
  for (const t of ZONES.tables) t.dirtyPlates = 0;
  for (const t of ZONES.tables) {
    for (const c of t.chairs) c.occupied = null;
  }
  employees.length = 0;
  customers.length = 0;
  bikes.length = 0;
  upgrades.cook.cur = 0;
  upgrades.cashier.cur = 0;
  upgrades.cleaner.cur = 0;
  upgrades.driver.cur = 0;
  G.drUnlocked = false;
  buildPathGrid();
  updateUpgradeVisibility();
  saveGame();
  playSFX('unlock');
  updateHUD();
}

function bindButtons() {
  document.getElementById('up-cap').onclick = () => tryUpgrade('cap', () => player.cap++);
  document.getElementById('up-speed').onclick = () => tryUpgrade('speed', () => {
    player.speed *= 1.1;
    for (const e of employees) e.moveSpeed *= 1.1;
  });
  document.getElementById('up-oven').onclick = () => tryUpgrade('oven', () => G.ovenProdRate = Math.max(20, G.ovenProdRate * 0.8));
  document.getElementById('up-oven-speed').onclick = () => tryUpgrade('ovenSpeed', () => G.ovenProdRate = Math.max(15, 90 * Math.pow(0.85, upgrades.ovenSpeed.cur)));
  document.getElementById('up-emp-speed').onclick = () => tryUpgrade('empSpeed', () => {
    for (const e of employees) e.moveSpeed *= 1.12;
  });
  document.getElementById('up-price').onclick = () => tryUpgrade('pizzaPrice', () => {
    player.pizzaPrice = Math.floor(5 * Math.pow(1.25, upgrades.pizzaPrice.cur));
  });
  document.getElementById('hire-cook').onclick = () => hireEmployee('cook');
  document.getElementById('hire-cashier').onclick = () => hireEmployee('cashier');
  document.getElementById('hire-cleaner').onclick = () => hireEmployee('cleaner');
  document.getElementById('hire-driver').onclick = () => hireEmployee('driver');

  document.getElementById('opendr').onclick = () => {
    if (G.drUnlocked) return;
    if (G.money < 1500) { showToast('Necesitas $1500'); playSFX('error'); shakeButtons(); return; }
    G.money -= 1500;
    G.drUnlocked = true;
    playSFX('unlock');
    showToast('¡Zona Delivery desbloqueada!', '#44dd66');
    updateHUD();
  };

  document.getElementById('ad-speed').onclick = () => {
    G.boosters.speed = 600;
    playSFX('unlock');
    showToast('📺 Velocidad x2 por 10s', '#44dd66');
  };

  document.getElementById('ad-money').onclick = () => {
    const bonus = 500 * G.prestige * STATES[G.stateIdx].mult;
    G.money += bonus;
    G.totalEarned += bonus;
    playSFX('cash');
    showToast(`📺 +$${bonus.toFixed(0)}`, '#44dd66');
    updateHUD();
  };

  document.getElementById('prestige-btn').onclick = prestigeAction;
  document.getElementById('reset-btn').onclick = resetGame;
}

function resetGame() {
  document.getElementById('reset-modal').style.display = 'flex';
}

function doReset() {
  document.getElementById('reset-modal').style.display = 'none';
  deleteSave();
  location.reload();
}

function updateUpgradeVisibility() {
  document.getElementById('up-oven-speed').style.display = G.prestige >= 2 ? 'inline-block' : 'none';
  document.getElementById('up-emp-speed').style.display = G.prestige >= 2 ? 'inline-block' : 'none';
  document.getElementById('up-price').style.display = G.prestige >= 3 ? 'inline-block' : 'none';
}

// --- FIXED TIMESTEP GAME LOOP ---
const TICK_RATE = 1 / 60;
const MAX_FRAME = 0.1;

let accumulator = 0;
let lastTime = 0;
let tickAccum = 0;

function gameLoop(timestamp) {
  try {
    if (lastTime === 0) lastTime = timestamp;

  const frameTime = Math.min((timestamp - lastTime) / 1000, MAX_FRAME);
  lastTime = timestamp;
  accumulator += frameTime;
  tickAccum++;

  // Fixed timestep: only update modal is closed
  const modalOpen = document.getElementById('prestige-modal').style.display === 'flex';
  if (!modalOpen) {
    while (accumulator >= TICK_RATE) {
      window._inputAxis = getAxis();
      update(TICK_RATE);
      accumulator -= TICK_RATE;
    }
  } else {
    accumulator = 0; // prevent spiral when modal closes
  }

  // Render always at full framerate (decoupled from logic)
  draw();

  // Debug HUD every 30 frames
  if (tickAccum % 30 === 0) {
    updateDebug();
    updateChairsHUD();
  }

  clearFrameInput();
    } catch (e) {
      console.error('Game loop error:', e);
    }
    requestAnimationFrame(gameLoop);
  }

// --- HUD POLLING (decoupled from game loop) ---
setInterval(updateHUD, 250);

// --- RESIZE ---
window.addEventListener('resize', resizeCanvas);

// --- INIT ---
function init() {
  try {
    const canvas = document.getElementById('game');
    setCanvas(canvas);
    resizeCanvas();

    generateTables();
    initChairs();
    buildColliders();
    buildPathGrid();
    updateHUD();

    if (hasSave()) {
      loadGame();
      expandMap();
      buildColliders();
      buildPathGrid();
      initChairs();
      updateHUD();
    }
    updateUpgradeVisibility();

    // Init input
    initInput();

    // Unlock audio on any user gesture
    const unlock = () => {
      unlockAudio();
      document.removeEventListener('click', unlock);
    };
    document.addEventListener('click', unlock);

    bindButtons();

    setInterval(saveGame, 30000);

    // Modal close button
    document.querySelector('#prestige-modal button').onclick = () => {
      document.getElementById('prestige-modal').style.display = 'none';
    };
    document.getElementById('reset-confirm').onclick = doReset;
    document.getElementById('reset-cancel').onclick = () => {
      document.getElementById('reset-modal').style.display = 'none';
    };

    // Start loop
    requestAnimationFrame(gameLoop);
  } catch (e) {
    console.error('Init error:', e);
    showToast('Error: ' + e.message, '#c0392b');
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
