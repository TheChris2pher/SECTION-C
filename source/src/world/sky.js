// Shared world clock, day/night lighting, weather (rain, fog, clouds).
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { G } from '../core/ctx.js';
import { clamp, smooth, lerp } from '../core/util.js';
import { Audio } from '../core/audio.js';

export const WEATHERS = ['clear', 'cloudy', 'rain', 'fog'];

export class SkySystem {
  constructor(scene) {
    this.scene = scene;
    this.sky = new Sky(); this.sky.scale.setScalar(20000); scene.add(this.sky);
    const u = this.sky.material.uniforms; u.turbidity.value = 6; u.rayleigh.value = 1.6; u.mieCoefficient.value = 0.005; u.mieDirectionalG.value = 0.8;
    this.sun = new THREE.DirectionalLight(0xfff2dd, 2.2); this.sun.castShadow = true;
    this.sun.shadow.camera.left = -70; this.sun.shadow.camera.right = 70; this.sun.shadow.camera.top = 70; this.sun.shadow.camera.bottom = -70;
    this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 500; this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.05;
    scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xbfd8ff, 0x5a4a3a, 0.8); scene.add(this.hemi);
    this.fog = new THREE.Fog(0xc8d4dc, 100, 900); scene.fog = this.fog;
    this.interiorLight = new THREE.PointLight(0xffe6c0, 0, 30, 1.4); scene.add(this.interiorLight);
    this.flash = new THREE.SpotLight(0xffffff, 0, 40, 0.5, 0.5, 1.2); scene.add(this.flash, this.flash.target);
    // rain particles around the camera
    const n = 4000, g = new THREE.BufferGeometry(), p = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) { const x = (Math.random() - 0.5) * 80, y = Math.random() * 40, z = (Math.random() - 0.5) * 80; p.set([x, y, z, x + 0.05, y - 0.7, z], i * 6); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xaabbcc, transparent: true, opacity: 0.45 }));
    this.rain.frustumCulled = false; this.rain.visible = false; scene.add(this.rain);
    this.weather = 'clear'; this.wet = 0; this.fogK = 0; this.cloud = 0; this.weatherTimer = 0; this.lockWeather = false; this.lockTime = false;
    this.sunVec = new THREE.Vector3();
  }
  // minutes since midnight, held in campaign so it is saved & synced
  get time() { return G.campaign ? G.campaign.time : 720; }
  set time(v) { if (G.campaign) { G.campaign.time = ((v % 1440) + 1440) % 1440; } }
  setTime(min) { this.time = min; }
  setWeather(w, lock = false) { this.weather = w; this.lockWeather = lock; this.weatherTimer = 0; }
  // calendar: a week of named days; seasons change every 7 game days (a game day is 24 real minutes)
  dayName() { const d = G.campaign?.day || 1; return ['Aaitabar (Sun)', 'Sombar (Mon)', 'Mangalbar (Tue)', 'Budhabar (Wed)', 'Bihibar (Thu)', 'Shukrabar (Fri)', 'Sanibar (Sat)'][(d - 1) % 7]; }
  season() { const d = G.campaign?.day || 1, S = [{ id: 'spring', name: 'Basanta (spring)', icon: '🌸' }, { id: 'monsoon', name: 'Barkha (monsoon)', icon: '🌧' }, { id: 'autumn', name: 'Sharad (autumn)', icon: '🍂' }, { id: 'winter', name: 'Hiunde (winter)', icon: '❄' }]; return S[Math.floor((d - 1) / 7) % 4]; }
  dayFactor() { const h = this.time / 60; return smooth(5, 7.5, h) * (1 - smooth(17.5, 19.5, h)); }
  clockString() { const t = Math.floor(this.time); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); }

  update(dt, focus) {
    // 1 real second = 1 game minute (24 min day). Host advances; clients get it via snapshot.
    if (G.isHost && !this.lockTime && !G.paused) { const prev = this.time; this.time = this.time + dt; if (this.time < prev && G.campaign) G.campaign.day++; }
    if (G.isHost && !this.lockWeather) {
      this.weatherTimer += dt;
      if (this.weatherTimer > 240) { this.weatherTimer = 0; const r = Math.random(), se = this.season().id;
        // weather by season: monsoon rains, winter mornings fog, autumn is clear and crisp
        const W = { spring: [0.55, 0.78, 0.92], monsoon: [0.22, 0.42, 0.92], autumn: [0.72, 0.9, 0.97], winter: [0.5, 0.72, 0.78] }[se] || [0.55, 0.75, 0.9];
        this.weather = r < W[0] ? 'clear' : r < W[1] ? 'cloudy' : r < W[2] ? 'rain' : 'fog'; if (se === 'winter' && this.time < 9 * 60 && Math.random() < 0.5) this.weather = 'fog'; }
    }
    const tgtRain = this.weather === 'rain' ? 1 : 0, tgtFog = this.weather === 'fog' ? 1 : this.weather === 'rain' ? 0.4 : 0, tgtCloud = this.weather === 'clear' ? 0 : 1;
    const k = Math.min(1, dt * 0.3);
    this.wet = lerp(this.wet, tgtRain, k * 0.5); this.fogK = lerp(this.fogK, tgtFog, k); this.cloud = lerp(this.cloud, tgtCloud, k);
    const h = this.time / 60, ang = (h - 6) / 12 * Math.PI; // 6:00 sunrise, 18:00 sunset
    if (G.world?.leafMat && (this._seasonT = (this._seasonT || 0) - dt) <= 0) { this._seasonT = 2;
      const tint = { spring: '#f4ffe8', monsoon: '#d8ffd0', autumn: '#ffb060', winter: '#c8c0a8' }[this.season().id] || '#ffffff';
      G.world.leafMat.color.lerp(new THREE.Color(tint), 0.35); }
    const elev = Math.sin(ang), day = this.dayFactor();
    this.sunVec.set(Math.cos(ang) * 0.8, Math.max(elev, -0.3), 0.45).normalize();
    const u = this.sky.material.uniforms; u.sunPosition.value.copy(this.sunVec);
    u.rayleigh.value = lerp(1.6, 4, this.cloud * 0.5); u.turbidity.value = lerp(5, 18, this.cloud);
    const night = 1 - day;
    // the sun light doubles as moonlight at night (cool and dim)
    const lightDir = elev > -0.05 ? this.sunVec : new THREE.Vector3(-this.sunVec.x, 0.6, 0.3).normalize();
    this.sun.position.copy(focus).addScaledVector(lightDir, 200); this.sun.target.position.copy(focus);
    const sunset = smooth(0.0, 0.25, elev) * (1 - smooth(0.25, 0.6, elev));
    this.sun.color.setRGB(1, lerp(0.95, 0.6, sunset), lerp(0.88, 0.4, sunset)).lerp(new THREE.Color(0x8aa0ff), night);
    this.sun.intensity = lerp(0.6, 2.6, day) * lerp(1, 0.35, this.cloud);
    this.hemi.intensity = lerp(0.75, 1.25, day) * lerp(1, 0.85, this.cloud);
    this.hemi.color.setRGB(lerp(0.3, 0.75, day), lerp(0.35, 0.85, day), lerp(0.55, 1, day));
    const fogCol = new THREE.Color().setRGB(lerp(0.05, 0.78, day), lerp(0.06, 0.82, day), lerp(0.1, 0.86, day)).lerp(new THREE.Color(0.6, 0.62, 0.64), this.cloud * 0.4 * day);
    this.fog.color.copy(fogCol);
    const vd = G.settings.viewDist;
    this.fog.far = lerp(vd * (G.inMenu ? 1.6 : 1), 160, this.fogK); this.fog.near = lerp(vd * 0.4, 10, this.fogK);
    if (G.mapCam) { this.fog.near = 2500; this.fog.far = 6000; }
    this.sky.visible = true; this.sky.material.uniforms.mieCoefficient.value = lerp(0.005, 0.02, this.cloud);
    if (G.renderer) G.renderer.toneMappingExposure = lerp(1.0, 0.95, day) * lerp(1, 0.85, this.cloud);
    G.world?.setNight(night);
    if (G.Realism) { G.Realism.update(this.time, day, this.cloud); this.hemi.intensity *= 0.55; }
    // rain follows the camera
    this.rain.visible = this.wet > 0.05; this.rain.material.opacity = 0.45 * this.wet;
    if (this.rain.visible) {
      const cam = G.camera.position; this.rain.position.set(cam.x, 0, cam.z);
      const P = this.rain.geometry.attributes.position, a = P.array;
      for (let i = 0; i < a.length; i += 6) { a[i + 1] -= dt * 30; a[i + 4] -= dt * 30; if (a[i + 1] < cam.y - 15) { const y = cam.y + 25 + Math.random() * 10; a[i + 1] = y; a[i + 4] = y - 0.7; } }
      P.needsUpdate = true;
    }
    if (G.world) { G.world.mats.road.roughness = lerp(0.92, 0.25, this.wet); G.world.mats.road.metalness = lerp(0, 0.3, this.wet); }
    Audio.setWeather(this.wet, 0.03 + this.cloud * 0.04);
  }
}
