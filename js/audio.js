const AC = window.AudioContext || window.webkitAudioContext;
let actx = null;

function createNode(type, freq, duration, volume = 0.1) {
  if (!actx) actx = new AC();
  if (actx.state === 'suspended') return null;
  try {
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.connect(g);
    g.connect(actx.destination);
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, actx.currentTime);
    g.gain.setValueAtTime(volume, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + duration);
    o.start(actx.currentTime);
    o.stop(actx.currentTime + duration);
    return { osc: o, gain: g };
  } catch (e) {
    return null;
  }
}

export function unlockAudio() {
  try {
    if (!actx) actx = new AC();
    if (actx.state === 'suspended') actx.resume();
  } catch (e) { /* ignore */ }
}

export function playSFX(type) {
  try {
    if (!actx) actx = new AC();
    if (actx.state === 'suspended') return;
    const t = actx.currentTime;

    switch (type) {
      case 'pickup':
        createNode('sine', 880, 0.1, 0.1);
        break;
      case 'drop':
        createNode('sine', 440, 0.1, 0.1);
        break;
      case 'serve': {
        const osc = actx.createOscillator();
        const gain = actx.createGain();
        osc.connect(gain);
        gain.connect(actx.destination);
        osc.frequency.setValueAtTime(660, t);
        osc.frequency.setValueAtTime(880, t + 0.05);
        osc.frequency.setValueAtTime(1100, t + 0.1);
        gain.gain.setValueAtTime(0.12, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
        osc.start(t);
        osc.stop(t + 0.2);
        break;
      }
      case 'cash': {
        const osc = actx.createOscillator();
        const gain = actx.createGain();
        osc.connect(gain);
        gain.connect(actx.destination);
        osc.type = 'square';
        osc.frequency.setValueAtTime(1200, t);
        gain.gain.setValueAtTime(0.08, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        osc.start(t);
        osc.stop(t + 0.15);
        break;
      }
      case 'error': {
        const osc = actx.createOscillator();
        const gain = actx.createGain();
        osc.connect(gain);
        gain.connect(actx.destination);
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(180, t);
        gain.gain.setValueAtTime(0.1, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        osc.start(t);
        osc.stop(t + 0.3);
        break;
      }
      case 'unlock': {
        const osc = actx.createOscillator();
        const gain = actx.createGain();
        osc.connect(gain);
        gain.connect(actx.destination);
        osc.frequency.setValueAtTime(523, t);
        osc.frequency.setValueAtTime(659, t + 0.1);
        osc.frequency.setValueAtTime(784, t + 0.2);
        gain.gain.setValueAtTime(0.15, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
        osc.start(t);
        osc.stop(t + 0.5);
        break;
      }
      case 'oven':
        createNode('sawtooth', 120, 0.2, 0.04);
        break;
      case 'horn': {
        const osc = actx.createOscillator();
        const gain = actx.createGain();
        osc.connect(gain);
        gain.connect(actx.destination);
        osc.type = 'square';
        osc.frequency.setValueAtTime(440, t);
        osc.frequency.setValueAtTime(330, t + 0.1);
        gain.gain.setValueAtTime(0.06, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        osc.start(t);
        osc.stop(t + 0.25);
        break;
      }
      case 'sit':
        createNode('sine', 600, 0.15, 0.08);
        break;
    }
  } catch (e) { /* ignore audio errors */ }
}
