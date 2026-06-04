import {
  G, player, ZONES, STATES, employees, customers, bikes, upgrades, costOf, getEmpMax
} from './state.js';

export function updateHUD() {
  const mEl = document.getElementById('money');
  const cEl = document.getElementById('carry');
  const capEl = document.getElementById('cap');
  const sEl = document.getElementById('state');
  const pEl = document.getElementById('prestige');
  const eEl = document.getElementById('employees');
  if (mEl) mEl.textContent = Math.floor(G.money);
  if (cEl) cEl.textContent = player.carrying;
  if (capEl) capEl.textContent = player.cap;
  if (sEl) sEl.textContent = STATES[G.stateIdx].name;
  if (pEl) pEl.textContent = G.prestige;
  if (eEl) eEl.textContent = employees.length;

  for (const type of ['cook', 'cashier', 'cleaner', 'driver']) {
    const cur = employees.filter(e => e.type === type).length;
    const max = getEmpMax(type);
    const curEl = document.getElementById('emp-' + type);
    const maxEl = document.getElementById('max-' + type);
    if (curEl) curEl.textContent = cur;
    if (maxEl) maxEl.textContent = max;
  }

  for (const k of ['cap', 'speed', 'oven', 'cook', 'cashier', 'cleaner', 'driver']) {
    const el = document.getElementById('cost-' + k);
    if (el) el.textContent = costOf(k);
  }

  const drCostEl = document.getElementById('cost-dr');
  if (drCostEl) drCostEl.textContent = G.drUnlocked ? '—' : '1500';
  const opendrEl = document.getElementById('opendr');
  if (opendrEl) opendrEl.disabled = G.drUnlocked;
}

export function updateChairsHUD() {
  let occupied = 0, total = 0;
  for (const t of ZONES.tables) {
    for (const c of t.chairs) {
      total++;
      if (c.occupied && c.occupied !== 'reserved') occupied++;
    }
  }
  const chairsEl = document.getElementById('chairs');
  const totalEl = document.getElementById('totalChairs');
  if (chairsEl) chairsEl.textContent = occupied;
  if (totalEl) totalEl.textContent = total;
}

export function updateDebug() {
  if (!G.debugMode) return;
  const dbg = document.getElementById('debug');
  if (!dbg) return;
  const waiting = customers.filter(c => c.state === 'SEATED_WAITING').length;
  dbg.innerHTML =
    `<b>DEBUG MODE (F3)</b><br>` +
    `Mapa: 40x30<br>` +
    `pos: ${player.visualX.toFixed(1)}, ${player.visualY.toFixed(1)}<br>` +
    `tile: ${player.tileX}, ${player.tileY}<br>` +
    `modo: ${player.pathMode ? 'PATH' : 'LIBRE'}<br>` +
    `clientes: ${customers.length} (${waiting} esperando)<br>` +
    `empleados: ${employees.length}<br>` +
    `motos: ${bikes.length}`;
}

export function showToast(msg, col = '#d4162e') {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.style.background = col;
  t.style.opacity = 1;
  clearTimeout(t._to);
  t._to = setTimeout(() => t.style.opacity = 0, 1500);
}

export function shakeButtons() {
  document.querySelectorAll('#controls button').forEach(b => {
    b.animate([
      { transform: 'translateX(-3px)' },
      { transform: 'translateX(3px)' },
      { transform: 'translateX(0)' },
    ], { duration: 200 });
  });
}
