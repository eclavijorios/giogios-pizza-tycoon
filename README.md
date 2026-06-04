# 🍕 GioGio's Pizza Tycoon

Isometric HTML5 tycoon game — manage a pizza restaurant, hire employees, expand locations.

Built with vanilla Canvas 2D + ESM modules. No frameworks, no build step.

## Play

Open `index.html` in a browser, or run the dev server:

```bash
npm install
npx browser-sync start --server --files "." --no-notify
```

## Controls

| Key | Action |
|-----|--------|
| WASD / Arrows | Free movement |
| Click | Pathfinding (grid) |
| F3 | Debug overlay |

## Features

- Isometric tile map with viewport culling
- Cook, cashier, cleaner, and driver NPCs with AI
- A\* pathfinding with employee collision avoidance
- Oven production, counter stock, table service
- Delivery bike queue with tip earnings
- Prestige system with map expansion
- Random events (rush hour, premium customers, oven boost)
- Save/load via localStorage (auto-save every 30s)
- Progressive unlock: deeper upgrades appear at prestige 2+

## Project Structure

```
index.html        — HTML shell + HUD + modals
style.css         — All styles
js/
  main.js         — Entry point, game loop, button bindings
  state.js        — Central game state + zone definitions
  systems.js      — All update logic (NPC AI, oven, events)
  renderer.js     — Canvas drawing + render pool + minimap
  pathfinder.js   — A* pathfinding (pure function)
  save.js         — localStorage persistence
  input.js        — Keyboard + click + joystick input
  audio.js        — Web Audio API SFX
  hud.js          — DOM HUD updates + toasts
  sprites.js      — Placeholder sprite stub
```
