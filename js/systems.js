import {
  G, player, ZONES, STATES, EMPLOYEE_SPAWNS,
  employees, customers, bikes, floaters,
  upgrades, costOf, pathGrid, camera, cv,
  MAP_WX, MAP_WY, spawnTimer, bikeSpawnTimer, incCustomerId,
  findFreeChair, buildPathGrid
} from './state.js';
import { playSFX } from './audio.js';
import { findPath } from './pathfinder.js';

function isNearAnyInteraction(entity, zone) {
  const ex = entity.visualX !== undefined ? entity.visualX : entity.wx;
  const ey = entity.visualY !== undefined ? entity.visualY : entity.wy;
  for (const ip of zone.interactPoints) {
    if (Math.hypot(ex - ip.wx, ey - ip.wy) < zone.interactRadius) return true;
  }
  return false;
}

function closestInteractionPoint(entity, zone) {
  const ex = entity.visualX !== undefined ? entity.visualX : entity.wx;
  const ey = entity.visualY !== undefined ? entity.visualY : entity.wy;
  let best = null, bestDist = Infinity;
  for (const ip of zone.interactPoints) {
    const d = Math.hypot(ex - ip.wx, ey - ip.wy);
    if (d < bestDist) { bestDist = d; best = ip; }
  }
  return best;
}

function checkCollision(wx, wy, radius = 0.3) {
  for (const c of window._colliders || []) {
    const closestX = Math.max(c.wx, Math.min(wx, c.wx + c.ww));
    const closestY = Math.max(c.wy, Math.min(wy, c.wy + c.wh));
    const dx = wx - closestX;
    const dy = wy - closestY;
    if (dx * dx + dy * dy < radius * radius) return c;
  }
  return null;
}

function tryMove(entity, newWx, newWy, radius = 0.3) {
  const canX = !checkCollision(newWx, entity.wy, radius);
  const canY = !checkCollision(entity.wx, newWy, radius);
  if (canX) entity.wx = newWx;
  if (canY) entity.wy = newWy;
  entity.wx = Math.max(0.5, Math.min(MAP_WX - 0.5, entity.wx));
  entity.wy = Math.max(0.5, Math.min(MAP_WY - 0.5, entity.wy));
  entity.visualX = entity.wx;
  entity.visualY = entity.wy;
}

function updateGridMovement(entity, dt) {
  if (!entity.path || entity.path.length === 0) {
    entity.moving = false;
    return false;
  }

  entity.moving = true;
  const [nextX, nextY] = entity.path[0];

  entity.moveProgress += entity.moveSpeed * dt;

  if (entity.moveProgress >= 1) {
    entity.tileX = nextX;
    entity.tileY = nextY;
    entity.visualX = nextX + 0.5;
    entity.visualY = nextY + 0.5;
    entity.moveProgress = 0;
    entity.path.shift();

    if (entity.frameTimer !== undefined) {
      entity.frameTimer++;
      if (entity.frameTimer > 5) {
        entity.frame = (entity.frame + 1) % 8;
        entity.frameTimer = 0;
      }
    }

    return entity.path.length === 0;
  } else {
    const startX = entity.tileX + 0.5;
    const startY = entity.tileY + 0.5;
    const endX = nextX + 0.5;
    const endY = nextY + 0.5;
    entity.visualX = startX + (endX - startX) * entity.moveProgress;
    entity.visualY = startY + (endY - startY) * entity.moveProgress;

    const dx = endX - startX;
    if (dx > 0.01) entity.facing = 1;
    else if (dx < -0.01) entity.facing = -1;

    return false;
  }
}

function setEmployeePath(e, targetTileX, targetTileY) {
  const reserved = new Set();
  for (const other of employees) {
    if (other === e) continue;
    if (other.path) {
      for (const [px, py] of other.path) reserved.add(`${px},${py}`);
    }
    reserved.add(`${other.tileX},${other.tileY}`);
  }
  for (const c of customers) {
    if (c.state === 'WALKING_IN' || c.state === 'WALKING_OUT') {
      reserved.add(`${c.tileX},${c.tileY}`);
    }
  }

  const path = findPath(pathGrid, e.tileX, e.tileY, targetTileX, targetTileY, reserved);
  if (path && path.length > 1) {
    e.path = path.slice(1);
    e.moveProgress = 0;
    return true;
  }
  return false;
}

function updateCamera() {
  const ps = rawWorldToScreen(player.visualX, player.visualY);
  if (cv) {
    camera.x = cv.width / 2 - ps.x;
    camera.y = cv.height / 2 - ps.y;
  }
}

function rawWorldToScreen(wx, wy, wz = 0) {
  return {
    x: (wx - wy) * 24,
    y: (wx + wy) * 12 - wz
  };
}

// --- PLAYER ---

function updatePlayerMovement(dt) {
  let sx = 0, sy = 0;
  if (window._inputAxis) {
    sx = window._inputAxis.sx || 0;
    sy = window._inputAxis.sy || 0;
  }

  let speedMult = 1;
  if (G.boosters.speed > 0) { speedMult = 2; G.boosters.speed--; }

  if (sx !== 0 || sy !== 0) {
    if (player.pathMode) {
      player.pathMode = false;
      player.path = null;
      player.wx = player.visualX;
      player.wy = player.visualY;
    }

    const dwx = sx + sy;
    const dwy = -sx + sy;
    const m = Math.hypot(dwx, dwy);
    if (m > 0.01) {
      const newWx = player.wx + (dwx / m) * player.speed * speedMult;
      const newWy = player.wy + (dwy / m) * player.speed * speedMult;
      tryMove(player, newWx, newWy, player.r);
    }
    player.moving = true;
    player.frameTimer++;
    if (player.frameTimer > 5) { player.frame = (player.frame + 1) % 8; player.frameTimer = 0; }
    if (sx > 0.1) player.facing = 1;
    else if (sx < -0.1) player.facing = -1;
  } else if (player.pathMode && player.path && player.path.length > 0) {
    const arrived = updateGridMovement(player, dt);
    player.moving = true;
    if (arrived) {
      player.pathMode = false;
      player.path = null;
      player.wx = player.visualX;
      player.wy = player.visualY;
    }
  } else {
    player.moving = false;
    if (!player.pathMode) player.frame = 0;
  }
}

// --- ZONE ACTIONS ---

function playerZoneAction() {
  if (isNearAnyInteraction(player, ZONES.oven)) {
    if (ZONES.oven.stack > 0 && player.carrying < player.cap) {
      const take = Math.min(player.cap - player.carrying, ZONES.oven.stack);
      player.carrying += take;
      ZONES.oven.stack -= take;
      addFloat(player.visualX, player.visualY, `+${take} 🍕`, '#ffc840');
      playSFX('pickup');
      return;
    }
  }
  if (isNearAnyInteraction(player, ZONES.counter)) {
    if (player.carrying > 0) {
      ZONES.counter.stock += player.carrying;
      addFloat(player.visualX, player.visualY, `+${player.carrying} mostrador`, '#ffd700');
      player.carrying = 0;
      playSFX('drop');
      return;
    }
  }
  if (G.drUnlocked && isNearAnyInteraction(player, ZONES.drZone)) {
    if (player.carrying > 0) {
      ZONES.drZone.stock = (ZONES.drZone.stock || 0) + player.carrying;
      addFloat(player.visualX, player.visualY, `+${player.carrying} delivery`, '#44dd66');
      player.carrying = 0;
      playSFX('drop');
      return;
    }
  }
  for (const t of ZONES.tables) {
    for (const chair of t.chairs) {
      if (chair.occupied && chair.occupied.state === 'SEATED_WAITING') {
        const d = Math.hypot(player.visualX - chair.wx, player.visualY - chair.wy);
        if (d < 1.8 && ZONES.counter.stock > 0) {
          ZONES.counter.stock--;
          chair.occupied.state = 'EATING';
          chair.occupied.eatTimer = 480;
          addFloat(chair.wx, chair.wy, '¡Servido!', '#44dd66');
          playSFX('serve');
          return;
        }
      }
    }
    if (t.dirtyPlates > 0) {
      const center = { wx: t.collider.wx + 1, wy: t.collider.wy + 1 };
      const d = Math.hypot(player.visualX - center.wx, player.visualY - center.wy);
      if (d < 2.0) {
        const mult = G.event && G.event.type === 'premium_customers' ? 2 : 1;
        const earn = player.pizzaPrice * t.dirtyPlates * STATES[G.stateIdx].mult * G.prestige * mult;
        G.money += earn;
        G.totalEarned += earn;
        G.served += t.dirtyPlates;
        addFloat(center.wx, center.wy, `+$${earn.toFixed(0)}`, '#44dd66');
        playSFX('cash');
        t.dirtyPlates = 0;
        return;
      }
    }
  }
}

// --- OVEN ---

function updateOvenProduction() {
  let nearOven = isNearAnyInteraction(player, ZONES.oven);
  if (!nearOven) {
    for (const e of employees) {
      if (e.type === 'cook' && isNearAnyInteraction(e, ZONES.oven)) {
        nearOven = true;
        break;
      }
    }
  }
  if (!nearOven) return;

  G.ovenProdTimer++;
  const rate = G.event && G.event.type === 'oven_boost' ? Math.floor(G.ovenProdRate * 0.5) : G.ovenProdRate;
  if (G.ovenProdTimer >= rate) {
    G.ovenProdTimer = 0;
    ZONES.oven.stack = Math.min(ZONES.oven.stack + 1, 12);
    playSFX('oven');
  }
}

// --- CUSTOMERS ---

let _customerIdCounter = 0;

function spawnCustomer() {
  const freeChair = findFreeChair();
  if (!freeChair) return;

  freeChair.chair.occupied = 'reserved';

  const spawnY = Math.floor(Math.random() * (MAP_WY - 2)) + 1;
  const spawnX = 1;
  const targetTileX = Math.floor(freeChair.chair.wx);
  const targetTileY = Math.floor(freeChair.chair.wy);

  const reservedForThis = new Set();
  for (const e of customers) {
    if (e.path) {
      for (const [px, py] of e.path) reservedForThis.add(`${px},${py}`);
    }
    reservedForThis.add(`${e.tileX},${e.tileY}`);
  }

  const path = findPath(pathGrid, spawnX, spawnY, targetTileX, targetTileY, reservedForThis);
  if (!path || path.length < 2) {
    freeChair.chair.occupied = null;
    return;
  }

  const c = {
    id: _customerIdCounter++,
    tileX: spawnX,
    tileY: spawnY,
    visualX: spawnX + 0.5,
    visualY: spawnY + 0.5,
    path: path.slice(1),
    moveProgress: 0,
    moveSpeed: 2.5,
    state: 'WALKING_IN',
    targetChair: freeChair.chair,
    targetTable: freeChair.table,
    variant: Math.floor(Math.random() * 3),
    eatTimer: 0,
    animTimer: 0,
    frame: 0,
    frameTimer: 0,
    facing: 1,
    moving: false,
  };
  customers.push(c);
}

function updateCustomer(c, dt) {
  switch (c.state) {
    case 'WALKING_IN':
      if (updateGridMovement(c, dt)) {
        c.state = 'SITTING_DOWN';
        c.animTimer = 30;
        c.targetChair.occupied = c;
        playSFX('sit');
      }
      break;

    case 'SITTING_DOWN':
      c.animTimer--;
      if (c.animTimer <= 0) c.state = 'SEATED_WAITING';
      break;

    case 'SEATED_WAITING':
      break;

    case 'EATING':
      c.eatTimer--;
      if (c.eatTimer <= 0) {
        c.state = 'STANDING_UP';
        c.animTimer = 30;
        c.targetTable.dirtyPlates++;
      }
      break;

    case 'STANDING_UP':
      c.animTimer--;
      if (c.animTimer <= 0) {
        c.state = 'WALKING_OUT';
        c.targetChair.occupied = null;
        const reserved = new Set();
        for (const other of customers) {
          if (other === c) continue;
          if (other.path) {
            for (const [px, py] of other.path) reserved.add(`${px},${py}`);
          }
          reserved.add(`${other.tileX},${other.tileY}`);
        }
        const exitPath = findPath(pathGrid, c.tileX, c.tileY, 1, c.tileY, reserved);
        if (exitPath && exitPath.length > 1) {
          c.path = exitPath.slice(1);
          c.moveProgress = 0;
        } else {
          c.state = 'GONE';
        }
      }
      break;

    case 'WALKING_OUT':
      if (updateGridMovement(c, dt) || c.tileX <= 1) {
        c.state = 'GONE';
      }
      break;
  }
}

// --- BIKES ---

function spawnBike() {
  if (!G.drUnlocked || bikes.length >= 3) return;
  const ip = ZONES.drZone.interactPoints[0];
  const idx = bikes.length;
  const baseWy = 27.0;
  bikes.push({
    wx: ip.wx + 5,
    wy: baseWy + idx * 1.5,
    frame: 0,
    frameTimer: 0,
    state: 'arriving',
    orderTimer: 1800,
    served: false,
    beingServed: false,
    targetX: ip.wx,
    targetY: baseWy + idx * 1.5,
  });
}

function updateBikes() {
  for (let i = bikes.length - 1; i >= 0; i--) {
    const b = bikes[i];

    if (b.state === 'arriving') {
      b.wx -= 0.04;
      if (b.wy > b.targetY) b.wy -= 0.02;
      if (b.wx <= b.targetX && Math.abs(b.wy - b.targetY) < 0.1) {
        b.state = 'waiting';
        b.orderTimer = 1800;
        playSFX('horn');
      }
    } else if (b.state === 'waiting') {
      b.orderTimer--;
      if (b.orderTimer <= 0 && !b.served) {
        b.state = 'leaving';
        addFloat(b.wx, b.wy, '¡Se fue!', '#ff4050');
      }
    } else if (b.state === 'leaving') {
      b.wx -= 0.1;
      if (b.wx < -2) {
        for (const e of employees) {
          if (e.targetBike === b) {
            e.targetBike = null;
            if (e.state === 'toBike') { e.state = 'idle'; e.cooldown = 20; }
          }
        }
        bikes.splice(i, 1);
        // Advance remaining bikes in queue
        const ip = ZONES.drZone.interactPoints[0];
        const baseWy = 27.0;
        for (let j = 0; j < bikes.length; j++) {
          const b2 = bikes[j];
          const newTargetX = ip.wx;
          const newTargetY = baseWy + j * 1.5;
          if (newTargetY < b2.targetY) {
            b2.targetX = newTargetX;
            b2.targetY = newTargetY;
            if (b2.state === 'waiting') {
              b2.state = 'arriving';
            }
          }
        }
      }
    }
  }
}

// --- EMPLOYEES ---

function updateEmployee(e, dt) {
  if (e.cooldown > 0) { e.cooldown--; return; }

  if (e.path && e.path.length > 0) {
    updateGridMovement(e, dt);
  }

  if (e.type === 'cook') {
    updateCook(e);
  } else if (e.type === 'cashier') {
    updateCashier(e);
  } else if (e.type === 'cleaner') {
    updateCleaner(e);
  } else if (e.type === 'driver') {
    updateDriver(e);
  }

  if (e.path && e.path.length > 0 && e.state !== 'idle' && !e.moving) {
    e.stuckTimer = (e.stuckTimer || 0) + 1;
    if (e.stuckTimer > 60) {
      handleStuckEmployee(e);
      e.stuckTimer = 0;
    }
  } else {
    e.stuckTimer = 0;
  }
}

function updateCook(e) {
  if (e.state === 'idle') {
    const near = isNearAnyInteraction(e, ZONES.oven);
    if (near) {
      e.state = 'toStack';
    } else {
      const target = ZONES.oven.stackPos;
      if (setEmployeePath(e, Math.floor(target.wx), Math.floor(target.wy))) {
        e.state = 'toStack';
      }
    }
  } else if (e.state === 'toStack') {
    if (!e.path || e.path.length === 0) {
      if (ZONES.oven.stack > 0) {
        e.waitTimer = (e.waitTimer || 0) + 1;
      } else {
        e.waitTimer = 0;
      }
      if (ZONES.oven.stack >= 3 || e.waitTimer > 300) {
        const take = Math.min(3, ZONES.oven.stack);
        if (take > 0) {
          ZONES.oven.stack -= take;
          e.carrying = take;
          e.waitTimer = 0;
          e.cooldown = 20;
          const ip = closestInteractionPoint(e, ZONES.counter);
          if (setEmployeePath(e, Math.floor(ip.wx), Math.floor(ip.wy))) {
            e.state = 'toCounter';
          } else {
            e.state = 'idle';
          }
        }
      }
    }
  } else if (e.state === 'toCounter') {
    if (!e.path || e.path.length === 0) {
      ZONES.counter.stock += e.carrying;
      e.carrying = 0;
      e.cooldown = 20;
      e.state = 'idle';
    }
  }
}

function updateCashier(e) {
  if (e.state === 'idle') {
    if (ZONES.counter.stock > 0) {
      let target = null;
      for (const t of ZONES.tables) {
        for (const chair of t.chairs) {
          if (chair.occupied && chair.occupied !== 'reserved' && chair.occupied.state === 'SEATED_WAITING') {
            target = chair;
            break;
          }
        }
        if (target) break;
      }
      if (target) {
        const ip = closestInteractionPoint(e, ZONES.counter);
        if (setEmployeePath(e, Math.floor(ip.wx), Math.floor(ip.wy))) {
          e.state = 'toCounter';
          e.targetChair = target;
        }
      }
    }
  } else if (e.state === 'toCounter') {
    if (!e.path || e.path.length === 0) {
      if (ZONES.counter.stock > 0) {
        const take = Math.min(3, ZONES.counter.stock);
        ZONES.counter.stock -= take;
        e.carrying = take;
        if (setEmployeePath(e, Math.floor(e.targetChair.wx), Math.floor(e.targetChair.wy))) {
          e.state = 'toChair';
        } else {
          ZONES.counter.stock += take;
          e.carrying = 0;
          e.state = 'idle';
        }
      } else {
        e.state = 'idle';
      }
    }
  } else if (e.state === 'toChair') {
    if (!e.path || e.path.length === 0) {
      if (e.targetChair && e.targetChair.occupied && e.targetChair.occupied !== 'reserved' &&
        e.targetChair.occupied.state === 'SEATED_WAITING' && e.carrying > 0) {
        e.targetChair.occupied.state = 'EATING';
        e.targetChair.occupied.eatTimer = 480;
        e.carrying--;
        playSFX('serve');
      }
      if (e.carrying > 0) {
        let next = null;
        for (const t of ZONES.tables) {
          for (const chair of t.chairs) {
            if (chair.occupied && chair.occupied !== 'reserved' && chair.occupied.state === 'SEATED_WAITING') {
              next = chair; break;
            }
          }
          if (next) break;
        }
        if (next) {
          e.targetChair = next;
          if (setEmployeePath(e, Math.floor(next.wx), Math.floor(next.wy))) {
            return;
          }
        }
      }
      e.cooldown = 30;
      e.state = 'idle';
    }
  }
}

function updateCleaner(e) {
  if (e.state === 'idle') {
    let targetTable = null;
    for (const t of ZONES.tables) {
      if (t.dirtyPlates > 0) { targetTable = t; break; }
    }
    if (targetTable) {
      const cx = Math.floor(targetTable.collider.wx + 1);
      const cy = Math.floor(targetTable.collider.wy + 1);
      if (setEmployeePath(e, cx, cy)) {
        e.state = 'toDirty';
        e.targetTable = targetTable;
      }
    }
  } else if (e.state === 'toDirty') {
    if (!e.path || e.path.length === 0) {
      if (e.targetTable && e.targetTable.dirtyPlates > 0) {
        const mult = G.event && G.event.type === 'premium_customers' ? 2 : 1;
        const earn = player.pizzaPrice * e.targetTable.dirtyPlates * STATES[G.stateIdx].mult * G.prestige * mult;
        G.money += earn;
        G.totalEarned += earn;
        G.served += e.targetTable.dirtyPlates;
        addFloat(e.targetTable.collider.wx + 1, e.targetTable.collider.wy + 1, `+$${earn.toFixed(0)}`, '#44dd66');
        playSFX('cash');
        e.targetTable.dirtyPlates = 0;
      }
      e.cooldown = 40;
      e.state = 'idle';
    }
  }
}

function updateDriver(e) {
  if (e.state === 'idle') {
    const waitingBike = bikes.find(b => b.state === 'waiting' && !b.beingServed);
    if (waitingBike) {
      if (ZONES.counter.stock > 0) {
        const ip = closestInteractionPoint(e, ZONES.counter);
        if (setEmployeePath(e, Math.floor(ip.wx), Math.floor(ip.wy))) {
          e.state = 'toCounter';
          e.targetBike = waitingBike;
          waitingBike.beingServed = true;
        }
      } else if (ZONES.oven.stack > 0) {
        if (setEmployeePath(e, Math.floor(ZONES.oven.stackPos.wx), Math.floor(ZONES.oven.stackPos.wy))) {
          e.state = 'toStack';
          e.targetBike = waitingBike;
          waitingBike.beingServed = true;
        }
      }
    }
  } else if (e.state === 'toCounter') {
    if (!e.path || e.path.length === 0) {
      if (ZONES.counter.stock > 0) {
        const take = Math.min(3, ZONES.counter.stock);
        ZONES.counter.stock -= take;
        e.carrying = take;
        if (setEmployeePath(e, Math.floor(e.targetBike.wx), Math.floor(e.targetBike.wy))) {
          e.state = 'toBike';
        } else {
          ZONES.counter.stock += take;
          e.carrying = 0;
          e.state = 'idle';
        }
      } else {
        if (e.targetBike) e.targetBike.beingServed = false;
        e.targetBike = null;
        e.state = 'idle';
      }
    }
  } else if (e.state === 'toStack') {
    if (!e.path || e.path.length === 0) {
      const take = Math.min(3, ZONES.oven.stack);
      if (take > 0) {
        ZONES.oven.stack -= take;
        e.carrying = take;
        if (setEmployeePath(e, Math.floor(e.targetBike.wx), Math.floor(e.targetBike.wy))) {
          e.state = 'toBike';
        } else {
          ZONES.oven.stack += take;
          e.carrying = 0;
          e.state = 'idle';
        }
      } else {
        if (e.targetBike) e.targetBike.beingServed = false;
        e.targetBike = null;
        e.state = 'idle';
      }
    }
  } else if (e.state === 'toBike') {
    if (!e.path || e.path.length === 0) {
      if (e.targetBike && e.carrying > 0 && e.targetBike.state === 'waiting') {
        const earn = player.pizzaPrice * e.carrying * STATES[G.stateIdx].mult * G.prestige;
        G.money += earn;
        G.totalEarned += earn;
        G.served += e.carrying;
        addFloat(e.targetBike.wx, e.targetBike.wy, `+$${earn.toFixed(0)}`, '#44dd66');
        playSFX('cash');
        e.targetBike.state = 'leaving';
        e.targetBike.served = true;
        e.carrying = 0;
      } else if (e.targetBike) {
        e.targetBike.beingServed = false;
      }
      e.targetBike = null;
      e.cooldown = 30;
      e.state = 'idle';
    }
  }
}

function handleStuckEmployee(e) {
  let targetTileX, targetTileY;
  if (e.state === 'toStack') {
    targetTileX = Math.floor(ZONES.oven.stackPos.wx);
    targetTileY = Math.floor(ZONES.oven.stackPos.wy);
  } else if (e.state === 'toCounter') {
    const ip = closestInteractionPoint(e, ZONES.counter);
    targetTileX = Math.floor(ip.wx);
    targetTileY = Math.floor(ip.wy);
  } else if (e.state === 'toChair' && e.targetChair) {
    targetTileX = Math.floor(e.targetChair.wx);
    targetTileY = Math.floor(e.targetChair.wy);
  } else if (e.state === 'toDirty' && e.targetTable) {
    targetTileX = Math.floor(e.targetTable.collider.wx + 1);
    targetTileY = Math.floor(e.targetTable.collider.wy + 1);
  } else if (e.state === 'toBike' && e.targetBike) {
    targetTileX = Math.floor(e.targetBike.wx);
    targetTileY = Math.floor(e.targetBike.wy);
  }
  if (targetTileX !== undefined) {
    setEmployeePath(e, targetTileX, targetTileY);
  }
}

// --- FLOATERS ---

function addFloat(wx, wy, text, color) {
  floaters.push({ wx, wy, text, color, life: 60 });
}

function updateFloaters() {
  for (const f of floaters) f.life--;
  while (floaters.length && floaters[0].life <= 0) floaters.shift();
}

// --- EVENTS ---

function triggerEvent() {
  const types = ['rush_hour', 'premium_customers', 'oven_boost'];
  const type = types[Math.floor(Math.random() * types.length)];
  G.event = {
    type: type,
    duration: 1800,
    timer: 1800,
  };
  addFloat(MAP_WX / 2, MAP_WY / 2,
    type === 'rush_hour' ? '🔥 RUSH HOUR!' :
    type === 'premium_customers' ? '⭐ CLIENTES PREMIUM!' : '⚡ HORNO ACELERADO!',
    '#ffd700');
}

function updateEvents() {
  if (G.prestige < 2) return;
  if (G.event) {
    G.event.timer--;
    if (G.event.timer <= 0) {
      G.event = null;
      G.eventTimer = 3600 + Math.floor(Math.random() * 1800);
    }
  } else {
    G.eventTimer--;
    if (G.eventTimer <= 0) {
      triggerEvent();
    }
  }
}

// --- SHARED TIMERS ---
let _spawnTimer = 0;
let _bikeSpawnTimer = 0;

// --- MAIN UPDATE ---
export function update(dt) {
  updatePlayerMovement(dt);
  playerZoneAction();
  updateOvenProduction();
  updateEvents();
  updateCamera();

  _spawnTimer++;
  const spawnRate = G.event && G.event.type === 'rush_hour' ? 90 : 240;
  if (_spawnTimer > spawnRate) {
    if (findFreeChair() && customers.length < 15) spawnCustomer();
    _spawnTimer = 0;
  }
  _bikeSpawnTimer++;
  if (_bikeSpawnTimer > 320) { spawnBike(); _bikeSpawnTimer = 0; }

  for (let i = customers.length - 1; i >= 0; i--) {
    const c = customers[i];
    updateCustomer(c, dt);
    if (c.state === 'GONE') {
      if (c.targetChair && c.targetChair.occupied === c) {
        c.targetChair.occupied = null;
      }
      customers.splice(i, 1);
    }
  }

  updateBikes();

  for (const e of employees) updateEmployee(e, dt);

  updateFloaters();
}
