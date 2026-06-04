const heuristics = (ax, ay, bx, by) => {
  const dx = Math.abs(ax - bx);
  const dy = Math.abs(ay - by);
  return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
};

const DIRS_DIAG = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];

export function findPath(grid, sx, sy, ex, ey, reserved = null) {
  const W = grid[0].length;
  const H = grid.length;

  sx = Math.max(0, Math.min(W - 1, Math.floor(sx)));
  sy = Math.max(0, Math.min(H - 1, Math.floor(sy)));
  ex = Math.max(0, Math.min(W - 1, Math.floor(ex)));
  ey = Math.max(0, Math.min(H - 1, Math.floor(ey)));

  const isBlocked = (x, y) => {
    if (x < 0 || x >= W || y < 0 || y >= H) return true;
    if (grid[y][x] !== 0) return true;
    if (reserved && reserved.has(`${x},${y}`)) return true;
    return false;
  };

  if (isBlocked(ex, ey)) {
    let found = false;
    for (let r = 1; r < 5 && !found; r++) {
      for (let dx = -r; dx <= r && !found; dx++) {
        for (let dy = -r; dy <= r && !found; dy++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          const nx = ex + dx, ny = ey + dy;
          if (!isBlocked(nx, ny)) {
            ex = nx;
            ey = ny;
            found = true;
          }
        }
      }
    }
    if (!found) return null;
  }

  if (grid[sy][sx] !== 0) return null;
  if (sx === ex && sy === ey) return [[sx, sy]];

  const open = [{ x: sx, y: sy, f: heuristics(sx, sy, ex, ey) }];
  const closed = new Set();
  const cameFrom = new Map();
  const gScore = new Map();
  const key = (x, y) => y * W + x;

  gScore.set(key(sx, sy), 0);
  let iterations = 0;
  const MAX_ITER = 3000;

  while (open.length > 0 && iterations < MAX_ITER) {
    iterations++;
    open.sort((a, b) => a.f - b.f);
    const current = open.shift();
    const ck = key(current.x, current.y);

    if (current.x === ex && current.y === ey) {
      const path = [];
      let cur = ck;
      while (cur !== undefined) {
        path.unshift([cur % W, Math.floor(cur / W)]);
        cur = cameFrom.get(cur);
      }
      return path;
    }

    closed.add(ck);

    for (const [dx, dy] of DIRS_DIAG) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue;
      if (grid[ny][nx] !== 0) continue;

      const nk = key(nx, ny);
      if (closed.has(nk)) continue;

      if (dx !== 0 && dy !== 0) {
        if (grid[current.y][current.x + dx] !== 0 && grid[current.y + dy][current.x] !== 0) continue;
      }

      const cost = (dx !== 0 && dy !== 0) ? Math.SQRT2 : 1;
      const tentativeG = (gScore.get(ck) || 0) + cost;

      if (tentativeG < (gScore.get(nk) ?? Infinity)) {
        cameFrom.set(nk, ck);
        gScore.set(nk, tentativeG);
        const f = tentativeG + heuristics(nx, ny, ex, ey);
        const existing = open.find(n => n.x === nx && n.y === ny);
        if (!existing) {
          open.push({ x: nx, y: ny, f });
        } else {
          existing.f = f;
        }
      }
    }
  }

  return null;
}
