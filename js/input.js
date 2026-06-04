import { player, G, pathGrid } from './state.js';
import { unlockAudio } from './audio.js';
import { screenToWorld } from './renderer.js';
import { findPath } from './pathfinder.js';

const keys = {};
const justPressed = {};
let prevKeys = {};
let cvRef = null;

export const joy = { active: false, dx: 0, dy: 0 };

function handleKey(e, pressed) {
  const key = e.key.toLowerCase();
  if (!keys[key] && pressed) {
    justPressed[key] = true;
  }
  keys[key] = pressed;

  if (key === 'f3') {
    e.preventDefault();
    G.debugMode = !G.debugMode;
    const el = document.getElementById('debug');
    if (el) el.classList.toggle('active', G.debugMode);
  }

  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
    e.preventDefault();
  }
}

export function initInput() {
  addEventListener('keydown', e => {
    handleKey(e, true);
    unlockAudio();
  });
  addEventListener('keyup', e => handleKey(e, false));

  const cv = document.getElementById('game');
  cvRef = cv;
  if (cv) {
    cv.addEventListener('click', e => {
      unlockAudio();
      handleClick(e);
    });
  }

  initJoystick();
}

export function getAxis() {
  let sx = 0, sy = 0;
  if (keys['w'] || keys['arrowup']) sy -= 1;
  if (keys['s'] || keys['arrowdown']) sy += 1;
  if (keys['a'] || keys['arrowleft']) sx -= 1;
  if (keys['d'] || keys['arrowright']) sx += 1;
  if (joy.active) { sx += joy.dx; sy += joy.dy; }
  return { sx, sy };
}

export function isKeyDown(key) {
  return !!keys[key.toLowerCase()];
}

export function wasKeyPressed(key) {
  return !!justPressed[key.toLowerCase()];
}

export function clearFrameInput() {
  for (const k of Object.keys(justPressed)) {
    justPressed[k] = false;
  }
}

function handleClick(e) {
  if (!cvRef) return;
  const rect = cvRef.getBoundingClientRect();
  const screenX = e.clientX - rect.left;
  const screenY = e.clientY - rect.top;
  const { wx, wy } = screenToWorld(screenX, screenY);

  // Sync wx/wy con posición visual actual antes de nuevo path
  player.wx = player.visualX;
  player.wy = player.visualY;

  player.pathMode = true;
  player.tileX = Math.floor(player.visualX);
  player.tileY = Math.floor(player.visualY);
  player.moveProgress = 0;
  player.moveSpeed = 4.0;

  const path = findPath(pathGrid, player.tileX, player.tileY, Math.floor(wx), Math.floor(wy));
  if (path && path.length > 1) {
    player.path = path.slice(1);
  } else {
    player.path = null;
  }
}

function initJoystick() {
  const joystick = document.getElementById('joystick');
  const stick = document.getElementById('stick');
  if (!joystick || !stick) return;

  function joyStart(e) {
    joy.active = true;
    joyMove(e);
    e.preventDefault();
  }

  function joyMove(e) {
    if (!joy.active) return;
    const rect = joystick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const p = e.touches ? e.touches[0] : e;
    let dx = p.clientX - cx, dy = p.clientY - cy;
    const max = 40, d = Math.hypot(dx, dy);
    if (d > max) { dx = dx / d * max; dy = dy / d * max; }
    stick.style.left = (35 + dx) + 'px';
    stick.style.top = (35 + dy) + 'px';
    joy.dx = dx / max;
    joy.dy = dy / max;
    e.preventDefault();
  }

  function joyEnd() {
    joy.active = false;
    joy.dx = 0;
    joy.dy = 0;
    stick.style.left = '35px';
    stick.style.top = '35px';
  }

  joystick.addEventListener('touchstart', joyStart);
  joystick.addEventListener('touchmove', joyMove);
  joystick.addEventListener('touchend', joyEnd);
  joystick.addEventListener('mousedown', joyStart);
  addEventListener('mousemove', e => { if (joy.active) joyMove(e); });
  addEventListener('mouseup', joyEnd);
}
