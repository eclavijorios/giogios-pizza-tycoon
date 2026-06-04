import {
  G, player, ZONES, STATES, employees, customers, bikes, floaters,
  camera, pathGrid, COLLIDERS, ctx, cv,
  TILE_W, TILE_H, MAP_WX, MAP_WY
} from './state.js';

const COL = {
  player: '#ffd700',
  cook: '#d4162e', cashier: '#ffd700', cleaner: '#44dd66', driver: '#ff6600',
  cust: ['#aa44cc', '#3355cc', '#228844'],
  oven: '#d4162e', ovenDark: '#8a0a1a',
  counter: '#ffd700', counterDark: '#8b7a1c',
  table: '#8b5a2b', tableDark: '#5a3a1a',
  bike: '#44dd66', pizza: '#ffc840',
};

const MAX_RENDERABLES = 256;
const renderPool = new Array(MAX_RENDERABLES);
let renderCount = 0;

function rAdd(depth, fn) {
  if (renderCount < MAX_RENDERABLES) {
    renderPool[renderCount++] = { depth, fn };
  }
}

function rFlush() {
  renderPool.length = renderCount;
  renderPool.sort((a, b) => a.depth - b.depth);
  for (let i = 0; i < renderCount; i++) renderPool[i].fn();
  renderCount = 0;
}

export function rawWorldToScreen(wx, wy, wz = 0) {
  return {
    x: (wx - wy) * TILE_W / 2,
    y: (wx + wy) * TILE_H / 2 - wz
  };
}

export function worldToScreen(wx, wy, wz = 0) {
  const r = rawWorldToScreen(wx, wy, wz);
  return { x: r.x + camera.x, y: r.y + camera.y };
}

export function screenToWorld(sx, sy) {
  const relX = sx - camera.x;
  const relY = sy - camera.y;
  return {
    wx: (relX / (TILE_W / 2) + relY / (TILE_H / 2)) / 2,
    wy: (relY / (TILE_H / 2) - relX / (TILE_W / 2)) / 2
  };
}

function getDepth(wx, wy) { return wx + wy; }

function isVisible(wx, wy, margin = 2) {
  const s = worldToScreen(wx, wy);
  return s.x > -TILE_W * margin &&
    s.x < cv.width + TILE_W * margin &&
    s.y > -TILE_H * margin &&
    s.y < cv.height + TILE_H * margin;
}

function drawTile(ctx, wx, wy, color, borderColor) {
  const { x, y } = worldToScreen(wx, wy);
  if (x < -TILE_W || x > cv.width + TILE_W || y < -TILE_H * 2 || y > cv.height + TILE_H) return;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + TILE_W / 2, y + TILE_H / 2);
  ctx.lineTo(x, y + TILE_H);
  ctx.lineTo(x - TILE_W / 2, y + TILE_H / 2);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (borderColor) {
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawFloor(ctx) {
  const st = STATES[G.stateIdx];
  const minX = -3, maxX = MAP_WX + 3;
  const minY = -3, maxY = MAP_WY + 3;

  ctx.fillStyle = '#1a0a0a';
  ctx.fillRect(0, 0, cv.width, cv.height);

  for (let wy = minY; wy < maxY; wy++) {
    for (let wx = minX; wx < maxX; wx++) {
      if (!isVisible(wx, wy, 3)) continue;
      const alt = (Math.abs(wx) + Math.abs(wy)) % 2 === 0;
      if (wx >= 0 && wx < MAP_WX && wy >= 0 && wy < MAP_WY) {
        drawTile(ctx, wx, wy, alt ? st.tile.h1 : st.tile.h2, 'rgba(0,0,0,0.15)');
      } else {
        drawTile(ctx, wx, wy, alt ? '#3a2a18' : '#2a1a08', 'rgba(0,0,0,0.3)');
      }
    }
  }

  ctx.strokeStyle = '#d4162e';
  ctx.lineWidth = 4;
  const corners = [
    worldToScreen(0, 0),
    worldToScreen(MAP_WX, 0),
    worldToScreen(MAP_WX, MAP_WY),
    worldToScreen(0, MAP_WY),
  ];
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
  ctx.closePath();
  ctx.stroke();
}

function drawZoneMarker(ctx, zone) {
  const pulse = Math.sin(Date.now() * 0.005) * 0.3 + 0.6;
  for (const ip of zone.interactPoints) {
    if (!isVisible(ip.wx, ip.wy, 5)) continue;
    const { x, y } = worldToScreen(ip.wx, ip.wy);
    const r = zone.interactRadius * TILE_W * 0.3;
    ctx.globalAlpha = pulse * 0.35;
    ctx.strokeStyle = zone.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = zone.color;
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = zone.color;
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(zone.label, x, y - r - 4);
    ctx.globalAlpha = 1;
  }
}

function drawColliderRect(ctx, collider, fill, stroke) {
  const corners = [
    worldToScreen(collider.wx, collider.wy),
    worldToScreen(collider.wx + collider.ww, collider.wy),
    worldToScreen(collider.wx + collider.ww, collider.wy + collider.wh),
    worldToScreen(collider.wx, collider.wy + collider.wh),
  ];
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawCharacter(ctx, wx, wy, color, facing = 1, bob = 0, label = '') {
  if (!isVisible(wx, wy, 4)) return;
  const { x, y } = worldToScreen(wx, wy);
  const bobY = bob ? (bob % 2 === 1 ? -2 : 0) : 0;

  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  const bw = 10, bh = 12;
  const bx = x - bw / 2, by = y - bh + bobY;

  ctx.fillStyle = color;
  ctx.fillRect(bx, by, bw, bh);

  ctx.fillStyle = '#fff';
  ctx.fillRect(bx + (facing > 0 ? bw - 3 : 1), by + 3, 3, 3);

  if (label) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, x, by - 4);
  }
}

function drawOven(ctx) {
  const z = ZONES.oven;
  const c = z.collider;
  if (!isVisible(c.wx + c.ww / 2, c.wy + c.wh / 2, 4)) return;
  drawColliderRect(ctx, c, COL.ovenDark, COL.oven);

  const ip = z.interactPoints[0];
  if (z.stack > 0) {
    const { x, y } = worldToScreen(ip.wx, ip.wy);
    ctx.fillStyle = '#ffc840';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`🍕x${z.stack}`, x, y - 20);
  }
}

function drawPizzaStack(ctx) {
  const z = ZONES.oven;
  const c = z.collider;
  if (!isVisible(c.wx + c.ww / 2, c.wy + c.wh / 2, 5)) return;
  const count = Math.min(z.stack, 6);
  for (let i = 0; i < count; i++) {
    const ox = c.wx + 0.3 + (i % 2) * 0.6;
    const oy = c.wy + c.wh + 0.2 + Math.floor(i / 2) * 0.4;
    const { x, y } = worldToScreen(ox, oy);
    ctx.fillStyle = COL.pizza;
    ctx.fillRect(x - 5, y - 4, 10, 8);
    ctx.strokeStyle = '#884400';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 5, y - 4, 10, 8);
  }
}

function drawCounter(ctx) {
  const z = ZONES.counter;
  const c = z.collider;
  if (!isVisible(c.wx + c.ww / 2, c.wy + c.wh / 2, 4)) return;
  drawColliderRect(ctx, c, COL.counterDark, COL.counter);

  if (z.stock > 0) {
    const ip = z.interactPoints[0];
    const { x, y } = worldToScreen(ip.wx, ip.wy);
    ctx.fillStyle = '#ffd700';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`📦x${z.stock}`, x, y - 12);
  }
}

function drawTableBox(ctx, t) {
  const cx = t.collider.wx + 1;
  const cy = t.collider.wy + 1;
  if (!isVisible(cx, cy, 4)) return;
  const { x, y } = worldToScreen(cx, cy);
  ctx.fillStyle = COL.table;
  ctx.fillRect(x - 8, y - 6, 16, 12);
  ctx.strokeStyle = COL.tableDark;
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 8, y - 6, 16, 12);
}

function drawBikeRect(ctx, b) {
  if (!isVisible(b.wx, b.wy, 5)) return;
  const { x, y } = worldToScreen(b.wx, b.wy);

  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(x, y + 5, 14, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COL.bike;
  ctx.fillRect(x - 8, y - 6, 16, 12);

  if (b.state === 'waiting') {
    const pct = b.orderTimer / 600;
    ctx.fillStyle = '#000';
    ctx.fillRect(x - 18, y - 30, 36, 5);
    ctx.fillStyle = pct > 0.4 ? '#44dd66' : pct > 0.15 ? '#ffc840' : '#ff4050';
    ctx.fillRect(x - 18, y - 30, 36 * pct, 5);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('DELIVERY', x, y - 34);
    if (b.beingServed) {
      ctx.fillStyle = '#44dd66';
      ctx.fillText('⚡', x, y - 42);
    }
  }
}

function drawCustomerBox(ctx, c) {
  if (!isVisible(c.visualX, c.visualY, 4)) return;
  const { x, y } = worldToScreen(c.visualX, c.visualY);
  const color = COL.cust[c.variant % COL.cust.length];

  if (c.state === 'WALKING_IN' || c.state === 'WALKING_OUT') {
    const bob = (c.frame % 2 === 1) ? -2 : 0;
    drawCharacter(ctx, c.visualX, c.visualY, color, c.facing, c.frame);
  } else if (c.state === 'SITTING_DOWN' || c.state === 'SEATED_WAITING' || c.state === 'STANDING_UP') {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(x, y + 3, 8, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillRect(x - 8, y - 12, 16, 12);
    if (c.state === 'SEATED_WAITING') {
      const pulse = Math.sin(Date.now() * 0.008) * 0.3 + 0.7;
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('🍕!', x, y - 18);
      ctx.globalAlpha = 1;
    }
  } else if (c.state === 'EATING') {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(x, y + 3, 8, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillRect(x - 8, y - 12, 16, 12);
  }

  if (G.debugMode) {
    ctx.fillStyle = '#44dd66';
    ctx.font = '8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(c.state, x, y + 20);
  }
}

function drawPlayer(ctx) {
  const bob = player.moving ? player.frame : 0;
  drawCharacter(ctx, player.visualX, player.visualY, COL.player, player.facing, bob);
  for (let i = 0; i < player.carrying; i++) {
    const { x, y } = worldToScreen(player.visualX, player.visualY);
    ctx.fillStyle = COL.pizza;
    ctx.fillRect(x - 5 + i * 3, y - 24, 6, 5);
  }
}

function drawEmployeeBox(ctx, e) {
  const color = COL[e.type] || COL.cook;
  drawCharacter(ctx, e.visualX, e.visualY, color, e.facing || 1, e.frame, e.carrying > 0 ? `${e.carrying}` : '');
  if (G.debugMode) {
    const { x, y } = worldToScreen(e.visualX, e.visualY);
    ctx.fillStyle = '#44dd66';
    ctx.font = '8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(e.type + '/' + e.state, x, y + 25);
    if (e.path && e.path.length > 0) {
      ctx.strokeStyle = '#44dd66';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (const [px, py] of e.path) {
        const s = worldToScreen(px + 0.5, py + 0.5);
        ctx.lineTo(s.x, s.y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}

function drawPlayerPath(ctx) {
  if (!player.pathMode || !player.path || player.path.length === 0) return;
  const { x, y } = worldToScreen(player.visualX, player.visualY);
  ctx.strokeStyle = '#ffd700';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (const [px, py] of player.path) {
    const s = worldToScreen(px + 0.5, py + 0.5);
    ctx.lineTo(s.x, s.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  if (player.path.length > 0) {
    const [lx, ly] = player.path[player.path.length - 1];
    const ls = worldToScreen(lx + 0.5, ly + 0.5);
    ctx.fillStyle = '#ffd700';
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.arc(ls.x, ls.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawArrowToTarget(ctx) {
  let target = null, label = '';
  if (player.carrying < player.cap && ZONES.oven.stack > 0) {
    target = ZONES.oven.interactPoints[0];
    label = 'HORNO';
  } else if (player.carrying > 0) {
    target = ZONES.counter.interactPoints[0];
    label = 'MOSTRADOR';
  } else {
    let foundChair = null;
    for (const t of ZONES.tables) {
      for (const chair of t.chairs) {
        if (chair.occupied && chair.occupied !== 'reserved' && chair.occupied.state === 'SEATED_WAITING') {
          foundChair = chair;
          break;
        }
      }
      if (foundChair) break;
    }
    if (foundChair && ZONES.counter.stock > 0) {
      target = foundChair;
      label = 'SERVIR';
    } else {
      for (const t of ZONES.tables) {
        if (t.dirtyPlates > 0) {
          target = { wx: t.collider.wx + 1, wy: t.collider.wy + 1 };
          label = 'LIMPIAR';
          break;
        }
      }
    }
  }
  if (!target) return;

  const dx = target.wx - player.visualX, dy = target.wy - player.visualY;
  const d = Math.hypot(dx, dy);
  if (d < 1.8) return;

  const ang = Math.atan2(dy, dx);
  const arrWx = player.visualX + Math.cos(ang) * 0.8;
  const arrWy = player.visualY + Math.sin(ang) * 0.8;
  const s = worldToScreen(arrWx, arrWy);

  ctx.save();
  ctx.translate(s.x, s.y);
  const isoAng = Math.atan2(
    (Math.sin(ang) + Math.cos(ang)) * TILE_H / 2,
    (Math.cos(ang) - Math.sin(ang)) * TILE_W / 2
  );
  ctx.rotate(isoAng);
  ctx.fillStyle = '#ffd700';
  ctx.strokeStyle = '#d4162e';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -5);
  ctx.lineTo(14, 0);
  ctx.lineTo(0, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#ffd700';
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, s.x + 12, s.y - 5);
}

function drawFloaters(ctx) {
  for (const f of floaters) {
    if (!isVisible(f.wx, f.wy, 5)) continue;
    const s = worldToScreen(f.wx, f.wy);
    const yOff = (60 - f.life) * 0.8;
    ctx.globalAlpha = Math.min(1, f.life / 30);
    ctx.fillStyle = f.color;
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(f.text, s.x, s.y - 40 - yOff);
    ctx.globalAlpha = 1;
  }
}

function drawDebugOverlay(ctx) {
  if (!G.debugMode) return;

  for (let y = 0; y < MAP_WY; y++) {
    for (let x = 0; x < MAP_WX; x++) {
      if (pathGrid[y][x] === 1) {
        const corners = [
          worldToScreen(x, y),
          worldToScreen(x + 1, y),
          worldToScreen(x + 1, y + 1),
          worldToScreen(x, y + 1),
        ];
        ctx.fillStyle = 'rgba(255, 0, 0, 0.15)';
        ctx.beginPath();
        ctx.moveTo(corners[0].x, corners[0].y);
        for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  ctx.strokeStyle = '#ff0000';
  ctx.lineWidth = 2;
  for (const c of COLLIDERS) {
    const corners = [
      worldToScreen(c.wx, c.wy),
      worldToScreen(c.wx + c.ww, c.wy),
      worldToScreen(c.wx + c.ww, c.wy + c.wh),
      worldToScreen(c.wx, c.wy + c.wh),
    ];
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
    ctx.closePath();
    ctx.stroke();
  }
}

function drawMinimap(ctx) {
  const mw = 180, mh = 135;
  const mx = cv.width - mw - 10;
  const my = cv.height - mh - 10;

  ctx.fillStyle = 'rgba(0,0,0,0.85)';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = '#d4162e';
  ctx.lineWidth = 2;
  ctx.strokeRect(mx, my, mw, mh);

  const sx = mw / MAP_WX, sy = mh / MAP_WY;
  ctx.fillStyle = 'rgba(212,22,46,0.5)';
  for (const c of COLLIDERS) {
    if (c.ww > 1 || c.wh > 1) {
      ctx.fillRect(mx + c.wx * sx, my + c.wy * sy, c.ww * sx, c.wh * sy);
    }
  }

  ctx.fillStyle = '#ffd700';
  ctx.beginPath();
  ctx.arc(mx + player.visualX * sx, my + player.visualY * sy, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#44dd66';
  for (const e of employees) {
    ctx.fillRect(mx + e.visualX * sx - 1, my + e.visualY * sy - 1, 2, 2);
  }

  ctx.fillStyle = '#aa44cc';
  for (const c of customers) {
    ctx.fillRect(mx + c.visualX * sx - 1, my + c.visualY * sy - 1, 2, 2);
  }
}

function drawBoosters(ctx) {
  if (G.boosters.speed > 0) {
    ctx.fillStyle = '#ffd700';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`⚡ VEL x2 (${Math.ceil(G.boosters.speed / 60)}s)`, 10, cv.height - 15);
  }
  if (G.debugMode) {
    ctx.fillStyle = '#44dd66';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('🔧 DEBUG MODE (F3)', 10, cv.height - 35);
  }
}

export function draw() {
  ctx.fillStyle = '#0a0a1a';
  ctx.fillRect(0, 0, cv.width, cv.height);

  drawFloor(ctx);
  drawDebugOverlay(ctx);

  drawOven(ctx);
  drawPizzaStack(ctx);
  drawCounter(ctx);
  if (G.drUnlocked) drawZoneMarker(ctx, ZONES.drZone);

  for (const t of ZONES.tables) {
    rAdd(getDepth(t.collider.wx + 1, t.collider.wy + 1), () => drawTableBox(ctx, t));
  }

  for (const c of customers) {
    rAdd(getDepth(c.visualX, c.visualY), () => drawCustomerBox(ctx, c));
  }

  rAdd(getDepth(player.visualX, player.visualY), () => drawPlayer(ctx));

  for (const e of employees) {
    rAdd(getDepth(e.visualX, e.visualY), () => drawEmployeeBox(ctx, e));
  }

  for (const b of bikes) {
    rAdd(getDepth(b.wx, b.wy), () => drawBikeRect(ctx, b));
  }

  rFlush();

  drawPlayerPath(ctx);
  drawArrowToTarget(ctx);
  drawFloaters(ctx);
  drawMinimap(ctx);
  drawBoosters(ctx);
}
