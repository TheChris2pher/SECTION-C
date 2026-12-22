// Central input manager: keyboard (rebindable), mouse look, gamepad.
// Gameplay asks for *actions*, never raw keys.
import { G } from './ctx.js';

const down = new Set(), pressed = new Set();
let mdx = 0, mdy = 0, wheel = 0, mouseL = false, mouseR = false, mouseLPressed = false;
let rebindCb = null;
const vheld = new Set(); let stickX = 0, stickY = 0;

export const Input = {
  locked: false,
  init(canvas) {
    addEventListener('keydown', e => {
      Input.lastDevice = 'keyboard';
      if (rebindCb) { e.preventDefault(); const cb = rebindCb; rebindCb = null; cb(e.code); return; }
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.code === 'Tab' || e.code === 'Space' || e.code === 'AltLeft' || e.code === 'AltRight') e.preventDefault();
      if (!down.has(e.code)) pressed.add(e.code);
      down.add(e.code);
    });
    addEventListener('keyup', e => down.delete(e.code));
    addEventListener('blur', () => down.clear());
    canvas.addEventListener('mousedown', e => {
      if (e.button === 0) { mouseL = true; mouseLPressed = true; }
      if (e.button === 2) mouseR = true;
      if (!G.inMenu && !G.paused && !document.pointerLockElement && !G.uiBlocking) canvas.requestPointerLock?.();
    });
    addEventListener('mouseup', e => { if (e.button === 0) mouseL = false; if (e.button === 2) mouseR = false; });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('mousemove', e => { if (document.pointerLockElement) { mdx += e.movementX; mdy += e.movementY; } else if (mouseR) { mdx += e.movementX; mdy += e.movementY; } });
    addEventListener('wheel', e => { wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { Input.locked = !!document.pointerLockElement; });
    // touch-free fallback: drag look handled by mouseR
  },
  key(action) { const c = G.settings.binds[action]; return down.has(c) || vheld.has(action) || (action === 'run' && down.has('ShiftRight')); },
  // touch / virtual controls
  isTouch: ('ontouchstart' in window) || navigator.maxTouchPoints > 0,
  lastDevice: 'keyboard',
  setStick(x, y) { stickX = x; stickY = y; Input.lastDevice = 'touch'; },
  look(dx, dy) { mdx += dx; mdy += dy; },
  vKey(action, isDown) { if (isDown) { if (!vheld.has(action)) pressed.add(G.settings.binds[action]); vheld.add(action); } else vheld.delete(action); Input.lastDevice = 'touch'; },
  vTap(action) { pressed.add(G.settings.binds[action]); Input.lastDevice = 'touch'; },
  pressed(action) { const c = G.settings.binds[action]; return pressed.has(c); },
  raw(code) { return down.has(code); },
  mouse() { const r = { dx: mdx, dy: mdy, wheel }; return r; },
  get mouseL() { return mouseL; }, get mouseR() { return mouseR; },
  clickL() { return mouseLPressed; },
  axis() {
    let x = (Input.key('right') ? 1 : 0) - (Input.key('left') ? 1 : 0);
    let y = (Input.key('forward') ? 1 : 0) - (Input.key('back') ? 1 : 0);
    x += stickX; y += stickY;
    const p = Input.pad;
    if (p) { if (Math.abs(p.lx) > 0.15) x += p.lx; if (Math.abs(p.ly) > 0.15) y -= p.ly; }
    return { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) };
  },
  pad: null, padPressed: new Set(), _padPrev: [],
  pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = pads && [...pads].find(Boolean);
    Input.padPressed.clear();
    if (!gp) { Input.pad = null; return; }
    if (gp.buttons.some(b => b.pressed) || gp.axes.some(a => Math.abs(a) > 0.3)) Input.lastDevice = 'pad';
    const b = gp.buttons.map(x => x.pressed);
    b.forEach((v, i) => { if (v && !Input._padPrev[i]) Input.padPressed.add(i); });
    Input._padPrev = b;
    Input.pad = { lx: gp.axes[0] || 0, ly: gp.axes[1] || 0, rx: gp.axes[2] || 0, ry: gp.axes[3] || 0, rt: gp.buttons[7]?.value || 0, lt: gp.buttons[6]?.value || 0, b };
    // Map buttons to actions: A=jump, X=interact, Y=camera, B=crouch, Start=pause, Back=map
    const map = { 0: 'jump', 2: 'interact', 3: 'vehicle', 11: 'camera', 1: 'crouch', 9: 'pause', 8: 'map', 15: 'garage', 12: 'phone' } // D-pad down / left = reload (handled in combat);
    for (const [i, a] of Object.entries(map)) if (Input.padPressed.has(+i)) pressed.add(G.settings.binds[a]);
    // held buttons go through the virtual set so they release properly
    if (b[10]) vheld.add('run'); else if (Input.lastDevice === 'pad') vheld.delete('run');
    if (b[4] || b[5]) vheld.add('handbrake'); else if (Input.lastDevice === 'pad') vheld.delete('handbrake');
  },
  consume(action) { pressed.delete(G.settings.binds[action]); },
  endFrame() { pressed.clear(); mdx = 0; mdy = 0; wheel = 0; mouseLPressed = false; },
  rebind(cb) { rebindCb = cb; },
  release() { document.exitPointerLock?.(); },
};
