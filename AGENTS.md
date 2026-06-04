# Agent Instructions — GioGio's Pizza Tycoon

## Architecture

- **Pure ESM** — all JS files are ES modules loaded via `<script type="module">`. No bundler, no TypeScript, no build step.
- **Vanilla Canvas 2D** — no frameworks, no game engines.
- **Live-reload** — browser-sync watches the project directory. Any file change triggers auto-reload.

## Core Patterns

### Game Loop (`main.js`)
Fixed timestep at 1/60s logic, uncapped rAF for rendering. Uses accumulator pattern — logic runs in discrete 1/60s steps even if the frame delta is larger.

### Central State (`state.js`)
All mutable game state lives in module-scoped variables or the `G` object. `ZONES` (oven, counter, tables, delivery) are also module-level. Dynamic values like `MAP_WX`/`MAP_WY` can change via `expandMap()`.

### NPC AI (`systems.js`)
State-machine per employee type (`idle` → `toStack` → `toCounter` → `idle` for cooks, etc.). Employees are iterated in a `for` loop; order matters for deterministic behavior. Each frame, all employee AI runs, then customer/bike/event logic.

### Rendering (`renderer.js`)
Uses a render pool (reusable array, truncated by `.length`). Viewport culling skips off-screen tiles/entities. Minimap drawn to a small separate canvas in the corner.

### Pathfinding (`pathfinder.js`)
Pure function `findPath(grid, sx, sy, ex, ey)` — A\* with 4-directional movement. Grid includes wall colliders and zone colliders. Booked tiles (other employees' positions + path reservations) are passed as a `Set` of `"x,y"` strings.

### Save/Load (`save.js`)
Raw JSON in localStorage key `giogios-pizza-tycoon-save`. Serializes G, player, upgrades, zones. Auto-save every 30s via `setInterval`. Loading restores state and rebuilds colliders/pathgrid.

## Employee AI Details

### Cook
- Idle cooks always path to the oven and enter `toStack`.
- In `toStack`: waits at oven until stack ≥ 3 or waitTimer > 300 frames (~5s). Takes up to 3 pizzas, paths to counter, enters `toCounter`.
- In `toCounter`: drops all carried pizzas into `ZONES.counter.stock`, goes idle.
- No guard prevents multiple cooks from being at the oven simultaneously.

### Cashier
- Checks for counter stock + seated waiting customers. Paths to counter, takes up to 3 pizzas, serves one `SEATED_WAITING` customer at a time. If carrying > 1 after serving one, looks for next waiting customer.
- Carries up to 3 pizzas at once.

### Driver
- Paths to counter or oven (whichever has stock), takes up to 3 pizzas, delivers to delivery zone.

### Cleaner
- Finds first table with `dirtyPlates > 0`, paths to it, cleans one plate per visit.

## Important Rules

1. **No build step** — never add TypeScript, bundlers, or npm build scripts.
2. **No new dependencies** — everything must run in the browser with zero downloads.
3. **Keep Canvas 2D** — no WebGL, no Three.js, no PixiJS.
4. **Sprites are placeholders** — all entities are colored rectangles. A `drawSprite()` stub exists in `sprites.js` for when real sprites are added later.
5. **Early game stays simple** — events start at prestige 2+, map expansion at prestige 3+.
6. **All employee maxes scale with prestige** — `getEmpMax(type)` = base max + prestige - 1.
7. **Employee spawn positions** — must be outside any zone collider. Defined in `EMPLOYEE_SPAWNS` in `state.js`.

## Buttons & Upgrades

Defined in `upgrades` object in `state.js`. Each upgrade has name, base cost, current tier, max tier, stat key. Progressive unlock: `ovenSpeed`/`empSpeed` at prestige 2+, `pizzaPrice` at prestige 3+. Display controlled by CSS `display` toggle in `updateHUD`.

## Prestige

`prestigeAction()` in `main.js`: resets G (money, customers, employees, upgrades, zones), increments prestige tier, shows modal with unlock info. Map expands 5 tiles in each direction starting at prestige 3.
