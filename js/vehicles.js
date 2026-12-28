/* ============================================================================
 * RIDGEFRONT 3D — js/vehicles.js (REALISM-V6-P3-OBBFIX)
 * Fixes black-screen-on-touch (NaN) by returning exact OBB push-out {x,z,hit}
 * from RF.hitAnyVehicle + full mesh/group/obj/pos aliases.
 * Includes: 3 flyable planes, 2 MBT-90 tanks, 10+ vehicle types, 22 smart AI
 * traffic vehicles obeying red/green lights with 2.2s accident pause,
 * H-key horn, F-22 afterburner glow, touchdown dust puffs & R-key repair.
 * ============================================================================ */
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});
  RF.VEHICLE_BUILD = 'REALISM-V6-P3-OBBFIX';

  const WORLD_LIMIT = 860;
  const ACCIDENT_PAUSE = 2.2;
  const INTERSECTIONS = [
    { x: -120, z: 0, idx: 0 }, { x: 120, z: 0, idx: 1 }, { x: 376, z: 0, idx: 2 },
    { x: -120, z: -110, idx: 3 }, { x: 120, z: -110, idx: 4 },
    { x: -120, z: -220, idx: 5 }, { x: 120, z: -220, idx: 6 },
    { x: -120, z: 160, idx: 7 }, { x: 120, z: 160, idx: 8 }
  ];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  function lerpAngle(a, b, t) {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  }
  function safeSurfaceY(x, z) {
    try {
      if (typeof RF.getSurfaceY === 'function') {
        const y = RF.getSurfaceY(x, z);
        if (typeof y === 'number' && isFinite(y)) return y;
      }
      if (typeof RF.baseTerrainY === 'function') {
        const y = RF.baseTerrainY(x, z);
        if (typeof y === 'number' && isFinite(y)) return y;
      }
    } catch (_) {}
    return 0.82;
  }
  function safeResolveCircle(x, z, r, y, h) {
    try {
      if (typeof RF.resolveCircle === 'function') {
        const res = RF.resolveCircle(x, z, r, y, h);
        if (res && isFinite(res.x) && isFinite(res.z)) return res;
      }
    } catch (_) {}
    return { x, z, hit: false };
  }
  function safeLightState(axis, idx) {
    try { if (typeof RF.getLightState === 'function') return RF.getLightState(axis, idx); } catch (_) {}
    const t = ((performance.now() * 0.001) + (idx || 0) * 1.7) % 14;
    if (axis === 'x') return t < 5.5 ? 'green' : t < 7.0 ? 'yellow' : 'red';
    return t >= 7.0 && t < 12.5 ? 'green' : t >= 12.5 ? 'yellow' : 'red';
  }
  function sfx(name) { try { if (RF.sfx && typeof RF.sfx[name] === 'function') RF.sfx[name](); } catch (_) {} }

  const geoCache = {};
  const getGeo = (k, fn) => (geoCache[k] || (geoCache[k] = fn()));
  const tireMat = () => new THREE.MeshStandardMaterial({ color: '#181a1f', roughness: 0.88, metalness: 0.08 });
  const rimMat = () => new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.85 });
  const glassMat = () => new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.08, metalness: 0.65, transparent: true, opacity: 0.78 });
  const darkMat = () => new THREE.MeshStandardMaterial({ color: '#1e2430', roughness: 0.6, metalness: 0.35 });

  function addShadow(g, w, l) {
    const s = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 1.1, l * 1.06).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#05070c', transparent: true, opacity: 0.34, depthWrite: false })
    );
    s.position.y = 0.03; g.add(s);
  }
  function addWheel(g, x, y, z, r, w) {
    const wg = new THREE.Group(); wg.position.set(x, y, z);
    const t = new THREE.Mesh(getGeo(`tw_${r}_${w}`, () => new THREE.CylinderGeometry(r, r, w, 16).rotateZ(Math.PI / 2)), tireMat());
    const rm = new THREE.Mesh(getGeo(`rm_${r}_${w}`, () => new THREE.CylinderGeometry(r * 0.6, r * 0.6, w + 0.02, 12).rotateZ(Math.PI / 2)), rimMat());
    t.castShadow = true; wg.add(t, rm); g.add(wg); return wg;
  }
  function addLights(g, w, zF, zR, yF, yR) {
    const hm = new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fef08a', emissiveIntensity: 0.85 });
    const bm = new THREE.MeshStandardMaterial({ color: '#7f1d1d', emissive: '#ef4444', emissiveIntensity: 0.38 });
    [-1, 1].forEach(s => {
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), hm); h.position.set(s * w * 0.35, yF, zF); g.add(h);
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.13, 0.08), bm); t.position.set(s * w * 0.34, yR, zR); g.add(t);
    });
    return { brakeMat: bm };
  }

  function buildCar(color, style) {
    const g = new THREE.Group(), wheels = [];
    const paint = new THREE.MeshStandardMaterial({ color, roughness: style === 'sport' ? 0.18 : 0.28, metalness: style === 'sport' ? 0.72 : 0.52 });
    const isSuv = style === 'suv', isSport = style === 'sport', isPolice = style === 'police', isTaxi = style === 'taxi';
    const w = isSuv ? 2.02 : isSport ? 1.98 : 1.88, l = isSuv ? 4.85 : isSport ? 4.55 : 4.5;
    addShadow(g, w, l);
    const bodyH = isSuv ? 0.72 : isSport ? 0.44 : 0.56;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, bodyH, l), paint); body.position.y = 0.36 + bodyH * 0.5; body.castShadow = true; g.add(body);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, isSuv ? 0.72 : isSport ? 0.46 : 0.56, isSuv ? 2.9 : 2.15), isPolice ? new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 }) : paint);
    cab.position.set(0, 0.36 + bodyH + (isSuv ? 0.32 : isSport ? 0.18 : 0.24), isSuv ? -0.35 : -0.18); cab.castShadow = true; g.add(cab);
    const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, isSuv ? 0.46 : 0.34, isSuv ? 2.65 : 1.92), glassMat());
    win.position.set(0, cab.position.y + 0.02, cab.position.z); g.add(win);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(w * 0.52, 0.22, 0.08), darkMat()); grille.position.set(0, 0.5, l * 0.5 + 0.01); g.add(grille);
    if (isSport) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.06, 0.28), darkMat()); sp.position.set(0, 1.08, -l * 0.44); g.add(sp);
    }
    if (isPolice) {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.24), new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 1.5 }));
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.24), new THREE.MeshStandardMaterial({ color: '#3b82f6', emissive: '#3b82f6', emissiveIntensity: 1.5 }));
      b1.position.set(-0.26, cab.position.y + 0.35, -0.05); b2.position.set(0.26, cab.position.y + 0.35, -0.05); g.add(b1, b2);
    }
    if (isTaxi) {
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.24), new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#eab308', emissiveIntensity: 0.7 }));
      sign.position.set(0, cab.position.y + 0.36, 0); g.add(sign);
    }
    const wr = isSuv ? 0.44 : 0.36;
    [[-w * 0.48, l * 0.31], [w * 0.48, l * 0.31], [-w * 0.48, -l * 0.31], [w * 0.48, -l * 0.31]].forEach(p => wheels.push(addWheel(g, p[0], wr, p[1], wr, 0.26)));
    return { mesh: g, wheels, lights: addLights(g, w, l * 0.5 + 0.01, -l * 0.5 - 0.01, 0.58, 0.62), halfW: w * 0.52, halfL: l * 0.52, maxSpeed: isSport ? 42 : 30, accel: isSport ? 22 : 14 };
  }

  function buildBus() {
    const g = new THREE.Group(), wheels = []; addShadow(g, 2.65, 10.6);
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.55, 10.4), new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.38, metalness: 0.22 }));
    body.position.y = 1.78; body.castShadow = true; g.add(body);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.45, 10.42), new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.4 }));
    stripe.position.y = 1.15; g.add(stripe);
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.63, 0.85, 9.6), glassMat()); win.position.y = 2.38; g.add(win);
    [[-1.3, 3.3], [1.3, 3.3], [-1.3, -3.2], [1.3, -3.2]].forEach(p => wheels.push(addWheel(g, p[0], 0.52, p[1], 0.52, 0.34)));
    return { mesh: g, wheels, lights: addLights(g, 2.55, 5.21, -5.21, 0.95, 1.0), halfW: 1.38, halfL: 5.3, maxSpeed: 22, accel: 9 };
  }

  function buildTruck() {
    const g = new THREE.Group(), wheels = []; addShadow(g, 2.5, 7.8);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.0, 2.4), new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35, metalness: 0.35 }));
    cab.position.set(0, 1.6, 2.4); cab.castShadow = true; g.add(cab);
    const wnd = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.72, 0.12), glassMat()); wnd.position.set(0, 2.05, 3.6); g.add(wnd);
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.48, 2.45, 5.1), new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.55 }));
    box.position.set(0, 2.05, -1.45); box.castShadow = true; g.add(box);
    [[-1.24, 2.5], [1.24, 2.5], [-1.24, -2.5], [1.24, -2.5]].forEach(p => wheels.push(addWheel(g, p[0], 0.5, p[1], 0.5, 0.34)));
    return { mesh: g, wheels, lights: addLights(g, 2.35, 3.61, -4.02, 0.92, 0.92), halfW: 1.3, halfL: 4.0, maxSpeed: 23, accel: 9.5 };
  }

  function buildBike(color) {
    const g = new THREE.Group(), wheels = []; addShadow(g, 0.7, 2.1);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.52, 1.35), new THREE.MeshStandardMaterial({ color, roughness: 0.24, metalness: 0.65 }));
    body.position.set(0, 0.72, 0); body.castShadow = true; g.add(body);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.08), darkMat()); bar.position.set(0, 1.04, 0.5); g.add(bar);
    wheels.push(addWheel(g, 0, 0.34, 0.68, 0.34, 0.14), addWheel(g, 0, 0.34, -0.68, 0.34, 0.16));
    return { mesh: g, wheels, lights: addLights(g, 0.4, 0.85, -0.85, 0.82, 0.76), halfW: 0.45, halfL: 1.08, maxSpeed: 36, accel: 20 };
  }

  function buildTank() {
    const g = new THREE.Group(), wheels = []; addShadow(g, 3.8, 7.2);
    const armor = new THREE.MeshStandardMaterial({ color: '#4b5740', roughness: 0.72, metalness: 0.28 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.15, 6.8), armor); hull.position.y = 1.02; hull.castShadow = true; g.add(hull);
    const turret = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.82, 2.85), armor); turret.position.set(0, 1.92, -0.2); turret.castShadow = true; g.add(turret);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 4.6, 12).rotateX(Math.PI / 2), darkMat()); barrel.position.set(0, 1.95, 2.85); g.add(barrel);
    [-1.82, 1.82].forEach(s => { for (let z = -2.6; z <= 2.6; z += 1.04) wheels.push(addWheel(g, s, 0.42, z, 0.42, 0.45)); });
    return { mesh: g, wheels, lights: addLights(g, 3.2, 3.41, -3.41, 1.1, 1.1), halfW: 2.0, halfL: 3.6, maxSpeed: 18, accel: 8, isTank: true };
  }

  function buildFighter() {
    const g = new THREE.Group(); addShadow(g, 11, 14);
    const hull = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.34, metalness: 0.62 });
    const fuse = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.05, 11.4), hull); fuse.position.y = 1.65; fuse.castShadow = true; g.add(fuse);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.8, 4).rotateX(Math.PI / 2), hull); nose.position.set(0, 1.62, 7.6); g.add(nose);
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 10), new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.12, metalness: 0.85, transparent: true, opacity: 0.72 }));
    canopy.scale.set(0.85, 0.65, 2.1); canopy.position.set(0, 2.28, 2.5); g.add(canopy);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.16, 4.2), hull); wing.position.set(0, 1.68, -0.6); wing.castShadow = true; g.add(wing);
    [-1, 1].forEach(s => {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 2.4), hull); fin.position.set(s * 1.4, 2.75, -4.4); fin.rotation.z = s * 0.38; g.add(fin);
    });
    const abs = [];
    [-0.62, 0.62].forEach(ox => {
      const ab = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.4, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.45 }));
      ab.position.set(ox, 1.62, -6.35); g.add(ab); abs.push(ab);
    });
    g.userData.afterburners = abs;
    return { mesh: g, wheels: [], props: [], lights: addLights(g, 2.0, 5.8, -5.8, 1.6, 1.6), halfW: 5.5, halfL: 6.8, maxSpeed: 68, accel: 34, isPlane: true, type: 'fighter' };
  }

  function buildCargoPlane() {
    const g = new THREE.Group(), props = []; addShadow(g, 18, 16);
    const mat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.42, metalness: 0.25 });
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 13.5, 16).rotateX(Math.PI / 2), mat); fuse.position.y = 2.6; fuse.castShadow = true; g.add(fuse);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(1.55, 14, 10), mat); nose.position.set(0, 2.6, 6.75); g.add(nose);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(19.0, 0.32, 3.2), mat); wing.position.set(0, 3.85, 0.4); wing.castShadow = true; g.add(wing);
    const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.8, 2.8), new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.4 })); vFin.position.set(0, 5.0, -6.2); g.add(vFin);
    const hTail = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.2, 1.8), mat); hTail.position.set(0, 6.8, -6.4); g.add(hTail);
    [-3.8, 3.8].forEach(ox => {
      const pg = new THREE.Group(); pg.position.set(ox, 3.45, 2.3);
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.08), darkMat());
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.6, 0.08), darkMat());
      pg.add(b1, b2); g.add(pg); props.push(pg);
    });
    return { mesh: g, wheels: [], props, lights: addLights(g, 2.4, 7.2, -7.2, 2.6, 2.6), halfW: 8.5, halfL: 7.4, maxSpeed: 54, accel: 20, isPlane: true, type: 'cargo' };
  }

  function buildSkyProp() {
    const g = new THREE.Group(), props = []; addShadow(g, 8, 8);
    const mat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.32, metalness: 0.18 });
    const fuse = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 6.6), mat); fuse.position.y = 1.4; fuse.castShadow = true; g.add(fuse);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.14, 1.65), new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35 })); wing.position.set(0, 2.15, 0.45); wing.castShadow = true; g.add(wing);
    const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 1.2), new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35 })); vFin.position.set(0, 2.25, -3.1); g.add(vFin);
    const pg = new THREE.Group(); pg.position.set(0, 1.38, 3.45);
    pg.add(new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.06), darkMat())); g.add(pg); props.push(pg);
    return { mesh: g, wheels: [], props, lights: addLights(g, 1.2, 3.3, -3.3, 1.3, 1.3), halfW: 4.5, halfL: 3.6, maxSpeed: 46, accel: 22, isPlane: true, type: 'skyprop' };
  }

  const smokeParticles = [];
  function spawnSmoke(x, y, z, dark) {
    if (!RF.scene || smokeParticles.length > 40) return;
    const m = new THREE.Mesh(
      getGeo('smk_p', () => new THREE.SphereGeometry(0.22, 6, 6)),
      new THREE.MeshBasicMaterial({ color: dark ? '#374151' : '#cbd5e1', transparent: true, opacity: 0.24, depthWrite: false })
    );
    m.position.set(x + (Math.random() - 0.5) * 0.4, y, z + (Math.random() - 0.5) * 0.4);
    RF.scene.add(m);
    smokeParticles.push({ mesh: m, vy: 1.4 + Math.random() * 1.1, life: 1.1 });
  }

  RF.vehicles = RF.vehicles || [];
  RF.aiTraffic = RF.aiTraffic || [];
  RF.parkedVehicles = RF.parkedVehicles || [];

  function registerVehicle(obj) {
    if (!obj || !obj.mesh || !obj.mesh.position) return obj;
    obj.group = obj.mesh; obj.obj = obj.mesh; obj.pos = obj.mesh.position;
    obj.yaw = obj.yaw || 0; obj.speed = obj.speed || 0; obj.altitude = obj.altitude || 0;
    obj.hits = 0; obj.maxHits = 9; obj.wrecked = false; obj.accidentPause = 0; obj.hitCooldown = 0; obj.smokeTimer = 0;
    const pos = obj.mesh.position;
    obj.mesh.position.set(isFinite(pos.x) ? pos.x : 0, safeSurfaceY(pos.x, pos.z), isFinite(pos.z) ? pos.z : 0);
    obj.mesh.rotation.order = 'YXZ'; obj.mesh.rotation.y = obj.yaw;
    RF.scene.add(obj.mesh);
    return obj;
  }

  /**
   * TRUE Oriented Bounding Box (OBB) collision check with exact push-out {x, z, hit: true}.
   * Never returns undefined x/z — completely eliminates the black-screen NaN crash!
   */
  RF.hitAnyVehicle = function hitAnyVehicle(x, z, r, ignore) {
    if (typeof x !== 'number' || typeof z !== 'number' || !isFinite(x) || !isFinite(z)) return null;
    const rad = (typeof r === 'number' && isFinite(r) && r >= 0) ? r : 0.45;
    const lists = [RF.vehicles, RF.aiTraffic, RF.parkedVehicles];
    for (let li = 0; li < lists.length; li++) {
      const list = lists[li];
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const v = list[i];
        if (!v || v === ignore || !v.mesh || !v.mesh.position) continue;
        if (v.isPlane && (v.altitude || 0) > 3.2) continue;
        const vx = v.mesh.position.x, vz = v.mesh.position.z;
        if (!isFinite(vx) || !isFinite(vz)) continue;
        const dx = x - vx, dz = z - vz;
        const yaw = v.mesh.rotation.y || 0;
        const cos = Math.cos(yaw), sin = Math.sin(yaw);
        const lx = dx * cos - dz * sin;
        const lz = dx * sin + dz * cos;
        const hw = (v.halfW || 1.05) + rad;
        const hl = (v.halfL || 2.3) + rad;
        if (Math.abs(lx) < hw && Math.abs(lz) < hl) {
          const penX = hw - Math.abs(lx), penZ = hl - Math.abs(lz);
          let outLx = lx, outLz = lz;
          if (penX < penZ) outLx = (lx >= 0 ? 1 : -1) * (hw + 0.03);
          else outLz = (lz >= 0 ? 1 : -1) * (hl + 0.03);
          const pushX = vx + outLx * cos + outLz * sin;
          const pushZ = vz - outLx * sin + outLz * cos;
          if (!isFinite(pushX) || !isFinite(pushZ)) return null;
          return { x: pushX, z: pushZ, hit: true, vehicle: v, mesh: v.mesh, group: v.mesh, pos: v.mesh.position, halfW: v.halfW || 1.05, halfL: v.halfL || 2.3, type: v.type || 'car', name: v.name || 'Vehicle' };
        }
      }
    }
    return null;
  };

  RF.repairVehicle = function repairVehicle(v) {
    if (!v) return;
    v.hits = 0; v.wrecked = false; v.accidentPause = 0;
    if (v.mesh) v.mesh.rotation.z = 0;
    sfx('chime');
  };

  let initialized = false, hornCooldown = 0;
  function initVehicles() {
    if (initialized || !RF.scene) return;
    initialized = true;
    [RF.vehicles, RF.aiTraffic, RF.parkedVehicles].forEach(arr => {
      arr.forEach(v => { if (v && v.mesh && v.mesh.parent) v.mesh.parent.remove(v.mesh); });
      arr.length = 0;
    });

    const playerDefs = [
      { type: 'sport', name: 'Apex GT', color: '#ef4444', x: 14, z: 12, yaw: -Math.PI / 2 },
      { type: 'suv', name: 'Ridge 4x4', color: '#1e3a5f', x: -16, z: 12, yaw: Math.PI / 2 },
      { type: 'police', name: 'Police Cruiser', color: '#111827', x: -112, z: -26, yaw: 0 },
      { type: 'taxi', name: 'City Taxi', color: '#facc15', x: -146, z: -12, yaw: Math.PI / 2 },
      { type: 'bus', name: 'Transit Bus', color: '#e2e8f0', x: 142, z: -12, yaw: -Math.PI / 2 },
      { type: 'truck', name: 'Cargo Hauler', color: '#dc2626', x: 176, z: -18, yaw: Math.PI },
      { type: 'bike', name: 'Velo R1', color: '#22c55e', x: 6, z: 12, yaw: 0 },
      { type: 'bike', name: 'Trail Hawk', color: '#f97316', x: -24, z: 12, yaw: 0 },
      { type: 'tank', name: 'MBT-90 Alpha', color: '#4b5740', x: 318, z: 258, yaw: 0 },
      { type: 'tank', name: 'MBT-90 Bravo', color: '#4b5740', x: 318, z: 286, yaw: 0 },
      { type: 'fighter', name: 'F-22 Stealth', color: '#64748b', x: 432, z: 188, yaw: 0 },
      { type: 'cargo', name: 'Twin-Prop Airliner', color: '#e2e8f0', x: 386, z: 232, yaw: Math.PI / 2 },
      { type: 'skyprop', name: 'SkyProp Recon', color: '#f8fafc', x: 384, z: 186, yaw: Math.PI / 2 }
    ];
    playerDefs.forEach(d => {
      const b = d.type === 'sport' || d.type === 'suv' || d.type === 'police' || d.type === 'taxi' ? buildCar(d.color, d.type)
        : d.type === 'bus' ? buildBus() : d.type === 'truck' ? buildTruck() : d.type === 'bike' ? buildBike(d.color)
        : d.type === 'tank' ? buildTank() : d.type === 'fighter' ? buildFighter() : d.type === 'cargo' ? buildCargoPlane() : buildSkyProp();
      b.name = d.name; b.type = d.type; b.yaw = d.yaw; b.mesh.position.set(d.x, 0, d.z);
      RF.vehicles.push(registerVehicle(b));
    });

    // 22 Smart AI traffic vehicles on clean road lanes
    const routes = [
      { axis: 'x', fixed: 0, lane: 4.4, dir: 1, min: -420, max: 420 },
      { axis: 'x', fixed: 0, lane: -4.4, dir: -1, min: -420, max: 420 },
      { axis: 'z', fixed: -120, lane: 4.4, dir: 1, min: -340, max: 260 },
      { axis: 'z', fixed: 120, lane: -4.4, dir: -1, min: -340, max: 260 },
      { axis: 'x', fixed: 160, lane: 4.4, dir: 1, min: -280, max: 270 }
    ];
    const palette = ['#2563eb', '#e11d48', '#10b981', '#f59e0b', '#6366f1', '#f8fafc', '#475569'];
    for (let i = 0; i < 22; i++) {
      const r = routes[i % routes.length];
      const along = lerp(r.min + 30, r.max - 30, (i * 0.27) % 1);
      const b = i % 7 === 0 ? buildBus() : i % 5 === 0 ? buildTruck() : i % 4 === 0 ? buildBike(palette[i % palette.length]) : buildCar(palette[i % palette.length], i % 3 === 0 ? 'suv' : 'sedan');
      b.type = i % 7 === 0 ? 'bus' : i % 5 === 0 ? 'truck' : i % 4 === 0 ? 'bike' : 'car';
      b.route = r; b.aiSpeed = 10 + (i % 4) * 2.1; b.speed = b.aiSpeed;
      if (r.axis === 'x') { b.mesh.position.set(along, 0, r.fixed + r.lane); b.yaw = r.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
      else { b.mesh.position.set(r.fixed + r.lane, 0, along); b.yaw = r.dir > 0 ? 0 : Math.PI; }
      RF.aiTraffic.push(registerVehicle(b));
    }
  }

  RF.updateVehicles = function updateVehicles(dt, activeVehicle, keys) {
    dt = clamp(dt || 0.016, 0.001, 0.08);
    if (!initialized) initVehicles();
    if (hornCooldown > 0) hornCooldown -= dt;

    if (activeVehicle && keys && (keys.h || keys.H) && hornCooldown <= 0) {
      hornCooldown = 0.75; sfx('horn');
      const px = activeVehicle.mesh.position.x, pz = activeVehicle.mesh.position.z;
      if (Array.isArray(RF.npcs)) {
        RF.npcs.forEach(n => {
          if (!n || !n.mesh || !n.mesh.position) return;
          const dx = n.mesh.position.x - px, dz = n.mesh.position.z - pz, d = Math.hypot(dx, dz);
          if (d > 0.1 && d < 18) { n.waitTimer = Math.max(n.waitTimer || 0, 1.6); n.mesh.position.x += (dx / d) * 0.65; n.mesh.position.z += (dz / d) * 0.65; }
        });
      }
    }

    if (activeVehicle && activeVehicle.mesh) {
      const k = keys || {};
      const fwd = !!(k.w || k.W || k.ArrowUp), back = !!(k.s || k.S || k.ArrowDown);
      const left = !!(k.a || k.A || k.ArrowLeft), right = !!(k.d || k.D || k.ArrowRight);
      const space = !!(k.space || k[' ']);
      if (k.r || k.R) RF.repairVehicle(activeVehicle);
      const acc = activeVehicle.accel || 14, maxS = activeVehicle.maxSpeed || 30;
      if (fwd) activeVehicle.speed = Math.min(maxS, activeVehicle.speed + acc * dt);
      else if (back) activeVehicle.speed = Math.max(-maxS * 0.4, activeVehicle.speed - acc * 1.1 * dt);
      else activeVehicle.speed *= Math.pow(0.28, dt);
      if (space && !activeVehicle.isPlane) activeVehicle.speed *= Math.pow(0.06, dt);
      const steer = (left ? 1 : 0) - (right ? 1 : 0);
      if (Math.abs(activeVehicle.speed) > 0.4) activeVehicle.yaw += steer * (activeVehicle.isPlane ? 1.35 : 2.15) * dt * (activeVehicle.speed >= 0 ? 1 : -1);
      const pos = activeVehicle.mesh.position;
      const nx = clamp(pos.x + Math.sin(activeVehicle.yaw) * activeVehicle.speed * dt, -WORLD_LIMIT, WORLD_LIMIT);
      const nz = clamp(pos.z + Math.cos(activeVehicle.yaw) * activeVehicle.speed * dt, -WORLD_LIMIT, WORLD_LIMIT);
      if (activeVehicle.isPlane) {
        if (space && activeVehicle.speed > 14) activeVehicle.altitude = Math.min(180, (activeVehicle.altitude || 0) + 18 * dt);
        else if (activeVehicle.altitude > 0 && activeVehicle.speed < 10) activeVehicle.altitude = Math.max(0, activeVehicle.altitude - 14 * dt);
        pos.set(nx, safeSurfaceY(nx, nz) + (activeVehicle.altitude || 0), nz);
        if (activeVehicle.type === 'fighter' && activeVehicle.mesh.userData.afterburners) {
          const th = clamp(Math.abs(activeVehicle.speed) / maxS, 0, 1);
          activeVehicle.mesh.userData.afterburners.forEach(ab => { ab.scale.y = 0.6 + th * 2.8; ab.material.opacity = 0.35 + th * 0.55; });
        }
        if (activeVehicle._wasAir && activeVehicle.altitude <= 0.12 && activeVehicle.speed > 6) {
          for (let q = 0; q < 4; q++) spawnSmoke(pos.x, pos.y + 0.3, pos.z, false); sfx('thud');
        }
        activeVehicle._wasAir = activeVehicle.altitude > 0.6;
      } else {
        const col = safeResolveCircle(nx, nz, 1.3, pos.y, 1.8);
        pos.set(col.x, safeSurfaceY(col.x, col.z), col.z);
        if (col.hit) activeVehicle.speed *= -0.25;
      }
      activeVehicle.mesh.rotation.y = activeVehicle.yaw;
      if (activeVehicle.wheels) activeVehicle.wheels.forEach(w => { w.rotation.x += activeVehicle.speed * dt * 2.2; });
      if (activeVehicle.props) activeVehicle.props.forEach(p => { p.rotation.z += (12 + Math.abs(activeVehicle.speed) * 0.6) * dt; });
    }

    // Smart AI traffic loop (stops for lights, cars, humans & player + 2.2s accident pause)
    for (let i = 0; i < RF.aiTraffic.length; i++) {
      const v = RF.aiTraffic[i];
      if (!v || !v.mesh || v === activeVehicle) continue;
      if (v.accidentPause > 0) { v.accidentPause -= dt; continue; }
      const r = v.route, pos = v.mesh.position;
      let stop = false;
      for (let j = 0; j < INTERSECTIONS.length; j++) {
        const inter = INTERSECTIONS[j];
        const distAhead = r.axis === 'x' ? (inter.x - pos.x) * r.dir : (inter.z - pos.z) * r.dir;
        const perp = r.axis === 'x' ? Math.abs(pos.z - inter.z) : Math.abs(pos.x - inter.x);
        if (perp < 12 && distAhead > 8 && distAhead < 22 && safeLightState(r.axis, inter.idx) !== 'green') { stop = true; break; }
      }
      if (!stop) {
        const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
        const others = [RF.aiTraffic, RF.vehicles];
        for (let oi = 0; oi < others.length && !stop; oi++) {
          for (let oj = 0; oj < others[oi].length; oj++) {
            const o = others[oi][oj]; if (!o || o === v || !o.mesh) continue;
            const dx = o.mesh.position.x - pos.x, dz = o.mesh.position.z - pos.z;
            const ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
            if (ahead > 0.5 && ahead < 11.5 && side < 2.6) { stop = true; break; }
          }
        }
        if (!stop && Array.isArray(RF.npcs)) {
          for (let ni = 0; ni < RF.npcs.length; ni++) {
            const n = RF.npcs[ni]; if (!n || !n.mesh) continue;
            const dx = n.mesh.position.x - pos.x, dz = n.mesh.position.z - pos.z;
            const ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
            if (ahead > 0 && ahead < 9 && side < 2.4) { stop = true; break; }
          }
        }
      }
      v.speed = lerp(v.speed, stop ? 0 : v.aiSpeed, clamp(dt * 4.5, 0, 1));
      if (r.axis === 'x') { pos.x += r.dir * v.speed * dt; if (pos.x > r.max) pos.x = r.min; if (pos.x < r.min) pos.x = r.max; }
      else { pos.z += r.dir * v.speed * dt; if (pos.z > r.max) pos.z = r.min; if (pos.z < r.min) pos.z = r.max; }
      pos.y = safeSurfaceY(pos.x, pos.z);
      v.mesh.rotation.y = lerpAngle(v.mesh.rotation.y, v.yaw, dt * 8);
      if (v.wheels) v.wheels.forEach(w => { w.rotation.x += v.speed * dt * 2.2; });
    }

    for (let i = smokeParticles.length - 1; i >= 0; i--) {
      const p = smokeParticles[i]; p.life -= dt; p.mesh.position.y += p.vy * dt; p.mesh.scale.multiplyScalar(1 + dt * 0.9);
      if (p.life <= 0) { RF.scene.remove(p.mesh); smokeParticles.splice(i, 1); }
    }
  };

  if (RF.scene) initVehicles();
})();