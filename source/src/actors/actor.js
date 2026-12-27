// Protagonist actor + local player controller + camera rig.
import * as THREE from 'three';
import { G } from '../core/ctx.js';
import { Input } from '../core/input.js';
import { Audio } from '../core/audio.js';
import { clamp, lerp, angDiff } from '../core/util.js';
import { Human } from './human.js';
import { RealHuman, realHumansReady } from './realhuman.js';
import { CHAR, OUTFITS } from './characters.js';
import { labelSprite } from '../world/textures.js';
import { Combat } from '../game/combat.js';
import { Interact } from '../game/interaction.js';

export class Actor {
  constructor(id, scene) {
    this.id = id; this.def = CHAR[id];
    this.pos = new THREE.Vector3(); this.yaw = 0; this.vy = 0; this.onGround = true;
    this.vel = new THREE.Vector3(); this.speed = 0; this.state = 'idle';
    this.control = 'ai'; this.vehicle = null; this.seat = -1; this.crouch = false; this.landK = 0;
    this.task = null; this.netT = null; this.playerName = null; this.interacting = 0; this.talking = false; this.photo = false;
    this.buildModel(scene);
    this.tag = labelSprite(this.def.short, this.def.color, 0.45); this.tag.position.y = 2.3; this.model.root.add(this.tag);
  }
  buildModel(scene) {
    // remote players tell us what they wear (outfitIdx); our own characters use the save
    const o = OUTFITS[this.outfitIdx ?? G.profile?.chars?.[this.id]?.outfit ?? 0] || OUTFITS[0];
    const look = { ...this.def.look, outfit: o.outfit || this.def.look.outfit, ...(o.coat ? { outfitCoat: o.coat } : {}) };
    if (this.model) scene.remove(this.model.root);
    this.model = realHumansReady() && G.settings.realChars !== false ? new RealHuman(look) : new Human(look, 'high'); scene.add(this.model.root);
    if (this.tag) this.model.root.add(this.tag);
  }
  setTag(text) { const t = labelSprite(text, this.def.color, 0.45); t.position.y = 2.3; this.model.root.remove(this.tag); this.tag = t; this.model.root.add(t); }
  get x() { return this.pos.x; } get z() { return this.pos.z; }
  place(x, z, yaw = 0) { this.pos.set(x, G.world.height(x, z), z); this.yaw = yaw; this.vy = 0; }

  // movement step shared by player & AI. dir: desired world dir (x,z), mag 0..1, mode walk/run/sprint
  move(dt, dx, dz, mode = 'walk') {
    const base = this.crouch ? 1.6 : mode === 'sprint' ? 7.2 : mode === 'run' ? 5.0 : 1.9;
    const tgt = Math.hypot(dx, dz) > 0.05 ? base : 0;
    this.speed = lerp(this.speed, tgt, Math.min(1, dt * 8));
    if (tgt > 0) { const want = Math.atan2(dx, dz); this.yaw += angDiff(this.yaw, want) * Math.min(1, dt * 12); }
    const l = Math.hypot(dx, dz) || 1;
    this.pos.x += (dx / l) * this.speed * dt; this.pos.z += (dz / l) * this.speed * dt;
    const bx = this.pos.x, bz = this.pos.z;
    G.world.collide(this.pos, 0.35, this.pos.y + 0.3);
    // trying to walk but pinned (corner / inside a collider): pop out to the nearest free spot
    if (tgt > 0 && Math.hypot(this.pos.x - bx, this.pos.z - bz) > (this.speed * dt) * 0.85) this.pinT = (this.pinT || 0) + dt; else this.pinT = Math.max(0, (this.pinT || 0) - dt);
    if (this.pinT > 1.2) { this.pinT = 0; const f = G.world.freeSpot(this.pos.x, this.pos.z, 0.45); this.pos.x = f.x; this.pos.z = f.z; }
    // gravity / ground
    const gy = G.world.height(this.pos.x, this.pos.z);
    this.vy -= 22 * dt; this.pos.y += this.vy * dt;
    if (this.pos.y <= gy) { if (!this.onGround && this.vy < -6) { this.landK = 1; Audio.step(1); } this.pos.y = gy; this.vy = 0; this.onGround = true; } else if (this.pos.y > gy + 0.25) this.onGround = false;
    if (this.pos.y < gy - 0.5) this.pos.y = gy;
    this.airT = this.onGround ? 0 : (this.airT || 0) + dt; // short hops off kerbs/slopes don't count as a jump
    this.state = this.airT > 0.15 ? 'air' : this.crouch ? 'crouch' : this.speed > 6 ? 'sprint' : this.speed > 3.2 ? 'run' : this.speed > 0.15 ? 'walk' : 'idle';
    // footstep audio for the local player only
    if (this === G.actors[G.localId] && this.onGround && this.speed > 1) { this.stepT = (this.stepT || 0) + dt * this.speed; if (this.stepT > 1.6) { this.stepT = 0; Audio.step(); } }
  }
  jump() { if (this.onGround && !this.crouch) { this.vy = 7; this.onGround = false; this.airT = 1; } }

  syncModel(dt) {
    const m = this.model.root;
    if (this.vehicle) {
      const v = this.vehicle, sp = v.seatPos(this.seat);
      m.position.copy(sp); m.rotation.y = v.yaw;
      this.pos.copy(sp); this.state = this.seat === 0 ? 'drive' : 'sit';
    } else if (this.activity) { m.position.set(this.activity.x, this.pos.y, this.activity.z); m.rotation.y = this.activity.yaw; this.state = this.activity.type; }
    else { m.position.copy(this.pos); m.rotation.y = this.yaw; }
    if (this.downT > 0 && !this.vehicle) { this.state = 'down'; this.speed = 0; }
    this.landK = Math.max(0, this.landK - dt * 4);
    const fid = (this.control === 'ai' && this.state === 'idle' && !this.task) ? this.def.idle : null;
    if (this.model.hat) this.model.hat.visible = !(this.vehicle && this.vehicle.def.kind === 'car' && this.vehicle.def.hgt < 1.6); // a tall topi would poke through a low roof
    this.model.animate(dt, this.interacting > 0 ? 'interact' : this.state, this.vehicle ? 0 : this.speed, { pose: this.pose, gesture: (this.gestureT = Math.max(0, (this.gestureT || 0) - dt)) > 0 ? this.gesture : null, ground: !this.vehicle && G.actors?.[G.localId] && G.actors[G.localId].pos.distanceToSquared(this.pos) < 2000 ? G.world.height : null, steer: this.vehicle?.steer, landK: this.landK, fidget: fid, talk: this.talking, photo: this.photo, headPitch: this.headPitch, aim: (this.aimK || 0) > 0.25 && !this.vehicle && !(this.downT > 0), gun: this.weapon, firing: (this.shootT || 0) > 0, reload: this === G.actors[G.localId] && Combat.reloading === this.weapon && this.reloadT > 0, melee: this.slapT > 0 && /fists|lathi/.test(this.weapon || 'fists') ? 1 : 0, meleeAlt: (this.meleeN || 0) % 2, revive: this.reviving, aimPitch: this === G.actors[G.localId] ? -Cam.pitch * 0.9 + 0.05 : (this.aimPitch || 0), slap: this.slapT > 0 ? 1 - this.slapT / 0.45 : 0, hit: this.hitT > 0 ? 1 - this.hitT / 0.5 : 0 });
    this.shootT = Math.max(0, (this.shootT || 0) - dt); this.slapT = Math.max(0, (this.slapT || 0) - dt); this.hitT = Math.max(0, (this.hitT || 0) - dt);
    this.interacting = Math.max(0, this.interacting - dt);
    this.tag.visible = !G.cinematic && this !== G.actors[G.localId] && G.camera.position.distanceTo(this.pos) > 5;
  }
}

// ---------------------------------------------------------------------------
export const Cam = {
  yaw: 0, pitch: 0.12, mode: 'third', dist: null, cur: new THREE.Vector3(), look: new THREE.Vector3(), cine: null, shake: 0, init: false,
  update(dt, a) {
    const cam = G.camera, s = G.settings;
    if (this.dist == null) this.dist = s.camDist ?? 3.8;
    const m = Input.mouse(), sens = 0.0022 * s.mouseSens, p = Input.pad;
    if (!G.uiBlocking) {
      this.yaw -= m.dx * sens; this.pitch += m.dy * sens * (s.invertY ? -1 : 1);
      if (p) { if (Math.abs(p.rx) > 0.15) this.yaw -= p.rx * dt * 2.6 * s.padSens; if (Math.abs(p.ry) > 0.15) this.pitch += p.ry * dt * 2 * s.padSens * (s.invertY ? -1 : 1); }
      this.dist = clamp(this.dist + m.wheel * 0.5, 2.2, 10);
    }
    this.pitch = clamp(this.pitch, -1.2, 1.25);
    if (this.cine) { // dialogue / cinematic framing: hard cut at the start of a shot, then a slow dolly
      const c = this.cine;
      if (c.exact) { cam.position.copy(c.pos); this.look.copy(c.look); }
      else if (c.cut) { c.cut = false; c.t = 0; cam.position.copy(c.pos); this.look.copy(c.look); }
      else if (c.drift) { c.t += dt; cam.position.copy(c.pos).addScaledVector(c.drift, Math.min(c.t, 8)); this.look.lerp(c.look, Math.min(1, dt * 4)); }
      else { cam.position.lerp(c.pos, Math.min(1, dt * 3)); this.look.lerp(c.look, Math.min(1, dt * 4)); }
      if (c.fov && Math.abs(cam.fov - c.fov) > 0.05) { cam.fov = c.fov; cam.updateProjectionMatrix(); }
      cam.lookAt(this.look); this.init = false; return;
    }
    const fp = this.mode === 'first';
    a.model.setHeadVisible(!fp);
    let target, dist = this.dist, h = 1.52;   // GTA V style: shoulder-height pivot, character left of centre
    this.aimK = lerp(this.aimK || 0, Combat.aiming && !a.vehicle ? 1 : 0, Math.min(1, dt * 10));
    const wz = Combat.aiming && Combat.weaponDef?.(a)?.zoom; const vk = a.vehicle ? Math.min(1, Math.abs(a.vehicle.speed) / a.vehicle.def.max) : 0, run = !a.vehicle && a.state === 'sprint' ? 1 : 0;
    this.runK = lerp(this.runK || 0, run, Math.min(1, dt * 3));
    const fovW = wz ? wz : s.fov - this.aimK * 16 + vk * 10 + this.runK * 5; if (Math.abs(cam.fov - fovW) > 0.05) { cam.fov = lerp(cam.fov, fovW, Math.min(1, dt * 12)); cam.updateProjectionMatrix(); }
    dist = lerp(dist, 1.7, this.aimK);
    if (a.vehicle) {
      const v = a.vehicle; target = v.pos.clone(); target.y += v.def.camH * 0.82;
      dist = v.def.camD * 0.88 + vk * 1.4;   // pulls back a little with speed
      // auto-recentre behind vehicle when moving and mouse idle
      if (Math.abs(m.dx) < 1 && Math.abs(v.speed) > 3 && !(p && Math.abs(p.rx) > 0.15)) this.yaw += angDiff(this.yaw, v.yaw + Math.PI) * Math.min(1, dt * 2);
      if (fp) { const sp = v.seatPos(a.seat); target = sp.clone(); target.y += 1.15; }
    } else { target = a.pos.clone(); target.y += a.crouch ? 1.1 : h; }
    if (fp) {
      cam.position.copy(target).addScaledVector(new THREE.Vector3(Math.sin(this.yaw + Math.PI), 0, Math.cos(this.yaw + Math.PI)), 0.18);
      const dir = new THREE.Vector3(Math.sin(this.yaw + Math.PI) * Math.cos(this.pitch), -Math.sin(this.pitch), Math.cos(this.yaw + Math.PI) * Math.cos(this.pitch));
      if (!s.reduceMotion && a.speed > 1 && !a.vehicle) cam.position.y += Math.sin(a.model.phase * 2) * 0.03;
      this.look.copy(cam.position).add(dir); cam.lookAt(this.look);
      if (!a.vehicle) a.yaw = this.yaw + Math.PI;
      a.headPitch = this.pitch; return;
    }
    a.headPitch = null;
    const off = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    // over-the-shoulder offset on foot
    const side = a.vehicle ? 0 : 0.58 + (this.aimK || 0) * 0.12, right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const pivot = target.clone().addScaledVector(right, -side);
    let d = G.world.raycast(pivot, off, dist); d = Math.max(0.6, d - 0.3);
    const want = pivot.clone().addScaledVector(off, d);
    const gy = G.world.height(want.x, want.z) + 0.4; if (want.y < gy) want.y = gy;
    if (!this.init) { this.cur.copy(want); this.init = true; }
    this.cur.lerp(want, Math.min(1, dt * (a.vehicle ? 7 : 10)));
    if (this.cur.distanceTo(want) > 30) this.cur.copy(want);
    cam.position.copy(this.cur);
    if (this.shake > 0 && !s.reduceMotion) { cam.position.x += (Math.random() - 0.5) * this.shake; cam.position.y += (Math.random() - 0.5) * this.shake; this.shake *= 0.9; }
    this.look.copy(pivot); cam.lookAt(this.look);
  },
  forward() { return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); },
};

export const Player = {
  update(dt, a) {
    Combat.promptClick = !!Interact.current;
    if (a.downT > 0) { a.speed = 0; return; } // down: wait for a teammate to revive you
    Combat.playerInput(dt, a);
    if (a.vehicle) {
      if (a.seat === 0) a.vehicle.drive(dt, Input);
      if (a.vehicle.wrecked && a.seat === 0) a.vehicle.input = { thr: 0, st: 0, hb: true };
      // E / F (pad X / Y) leaves the vehicle; consume the press so the same frame cannot re-enter
      if ((Input.pressed('interact') || Input.pressed('vehicle')) && !G.uiBlocking && !G.dialogueActive) { Input.consume('interact'); Input.consume('vehicle'); G.events.emit('exitVehicle', a); }
      return;
    }
    if (G.uiBlocking || a.talking) { a.move(dt, 0, 0, 'walk'); return; }
    if (Input.pressed('vehicle')) { Input.consume('vehicle'); G.events.emit('enterNearestVehicle', a); }
    if (Input.pressed('action') && a.id === 'krish') G.events.emit('slap', a.id); // only Krish can do the playful slap
    const ax = Input.axis();
    // activities (drinking tea, sitting on a bench…) continue until the player moves
    if (a.activity) { if (Math.hypot(ax.x, ax.y) > 0.2 || Input.pressed('jump')) G.endActivity(a); else { a.speed = 0; return; } }
    const f = Cam.forward(), r = new THREE.Vector3(-f.z, 0, f.x);
    let dx = f.x * ax.y + r.x * ax.x, dz = f.z * ax.y + r.z * ax.x;
    if (Input.pressed('crouch')) a.crouch = !a.crouch;
    const mag = Math.hypot(ax.x, ax.y);
    let mode = Input.key('run') ? (a.crouch ? 'walk' : 'sprint') : Input.key('walk') ? 'walk' : mag > 0.6 ? 'run' : 'walk';
    if (Combat.aiming && mode === 'sprint') mode = 'run';
    if (Input.key('run') && a.crouch) a.crouch = false;
    a.move(dt, dx, dz, mode);
    if (Combat.aiming || Combat.fireHold > 0) a.yaw = Cam.yaw + Math.PI;
    if (Input.pressed('jump')) a.jump();
    if (Cam.mode === 'first' && mag < 0.05) a.yaw = Cam.yaw + Math.PI;
  },
};
