// ============================================================================
// Ridgefront 3D — js/vehicles.js (Mega Upgrade Part 3A of 3: TRUE Oriented-Box
// OBB Collision, Army Base Tanks & Planes, 20 Live AI Traffic Obeying Lights,
// Tiny Non-Blocking Smoke, 4-Wheel Hill Pitch/Roll & 9-Hit Blast!)
// ============================================================================
(function () {
  'use strict';

  const RF = window.RF = window.RF || {};
  const scene = RF.scene;
  RF.vehicles = [];
  RF.aiVehicles = [];
  RF.parkedVehicles = [];
  RF.parkingLots = [];
  RF.fxParticles = [];
  RF.screenShake = 0;

  function surfaceY(x, z) { return (RF.getSurfaceY ? RF.getSurfaceY(x, z) : (RF.baseTerrainY ? RF.baseTerrainY(x, z) : 0.6)); }
  function baseY(x, z) { return (RF.baseTerrainY ? RF.baseTerrainY(x, z) : 0.6); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // --------------------------------------------------------------------------
  // 1. TRAFFIC LIGHT CYCLE HELPER
  // --------------------------------------------------------------------------
  let _sigTime = 0;
  RF.getLightState = function (axis, idx) {
    const cycleLen = 14.0;
    const phase = ((idx || 0) % 2 === 0) ? 0 : 0.5;
    const t = ((_sigTime + phase * cycleLen) % cycleLen) / cycleLen;
    if (axis === 'x') return t < 0.42 ? 'GREEN' : (t < 0.52 ? 'YELLOW' : 'RED');
    return (t >= 0.54 && t < 0.92) ? 'GREEN' : (t >= 0.92 ? 'YELLOW' : 'RED');
  };

  const INTERSECTIONS = [
    { x: -120, z: 0, idx: 0 }, { x: 120, z: 0, idx: 1 },
    { x: -120, z: -110, idx: 2 }, { x: 120, z: -110, idx: 3 },
    { x: -120, z: -220, idx: 4 }, { x: 120, z: -220, idx: 5 },
    { x: -120, z: 160, idx: 6 }, { x: 120, z: 160, idx: 7 },
  ];

  // --------------------------------------------------------------------------
  // 2. TINY NON-BLOCKING SMOKE, SPARKS & 9-HIT BLAST FX
  // --------------------------------------------------------------------------
  const sparkGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
  const debrisGeo = new THREE.BoxGeometry(0.3, 0.22, 0.3);
  const tinySmokeGeo = new THREE.DodecahedronGeometry(0.2, 0);
  const blastBallGeo = new THREE.SphereGeometry(1.1, 14, 12);

  function spawnSparkBurst(x, y, z, count) {
    const n = Math.min(10, count || 6);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffd54f : 0xff7043 }));
      m.position.set(x, y, z); scene.add(m);
      RF.fxParticles.push({
        mesh: m, vx: (Math.random() - 0.5) * 10, vy: 2.2 + Math.random() * 5, vz: (Math.random() - 0.5) * 10,
        life: 0.28 + Math.random() * 0.2, maxLife: 0.48, grav: 20, scaleGrow: -0.9
      });
    }
  }
  function spawnSmokeWisp(x, y, z, dark, isFire) {
    if (RF.fxParticles.length > 65) return;
    const m = new THREE.Mesh(tinySmokeGeo, new THREE.MeshBasicMaterial({
      color: isFire ? (Math.random() > 0.45 ? 0xff6d00 : 0xffca28) : (dark ? 0x3b3f44 : 0xc2c8ce),
      transparent: true, opacity: isFire ? 0.6 : 0.22, depthWrite: false
    }));
    m.position.set(x + (Math.random() - 0.5) * 0.2, y, z + (Math.random() - 0.5) * 0.2); scene.add(m);
    RF.fxParticles.push({
      mesh: m, vx: (Math.random() - 0.5) * 0.8, vy: isFire ? 2.2 : 1.9, vz: (Math.random() - 0.5) * 0.8,
      life: isFire ? 0.24 : 0.6, maxLife: isFire ? 0.24 : 0.6, grav: -0.7, scaleGrow: 0.45, baseOpacity: isFire ? 0.6 : 0.22
    });
  }
  function triggerExplosion(v) {
    RF.screenShake = Math.max(RF.screenShake || 0, 1.05);
    if (RF.sfx && RF.sfx.boom) RF.sfx.boom();
    const ball = new THREE.Mesh(blastBallGeo, new THREE.MeshBasicMaterial({ color: 0xff6d00, transparent: true, opacity: 0.9, depthWrite: false }));
    ball.position.set(v.x, v.y + 0.9, v.z); scene.add(ball);
    RF.fxParticles.push({ mesh: ball, vx: 0, vy: 1.8, vz: 0, life: 0.55, maxLife: 0.55, grav: 0, scaleGrow: 5.5, baseOpacity: 0.9 });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.2, 22), new THREE.MeshBasicMaterial({ color: 0xffe082, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(v.x, v.y + 0.25, v.z); scene.add(ring);
    RF.fxParticles.push({ mesh: ring, vx: 0, vy: 0.15, vz: 0, life: 0.52, maxLife: 0.52, grav: 0, scaleGrow: 9.5, baseOpacity: 0.85 });
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(debrisGeo, new THREE.MeshStandardMaterial({ color: i % 3 === 0 ? 0xff5722 : 0x262626 }));
      m.position.set(v.x, v.y + 0.9, v.z); scene.add(m);
      const a = Math.random() * Math.PI * 2, s = 5 + Math.random() * 11;
      RF.fxParticles.push({ mesh: m, vx: Math.cos(a) * s, vy: 6 + Math.random() * 9, vz: Math.sin(a) * s, life: 1.2, maxLife: 1.2, grav: 24, rotSpeed: 6 });
    }
    spawnSparkBurst(v.x, v.y + 0.9, v.z, 10);
  }

  // --------------------------------------------------------------------------
  // 3. 9 SCULPTED VEHICLE MODELS
  // --------------------------------------------------------------------------
  const G = new THREE.MeshStandardMaterial({ color: 0x1a2a38, roughness: 0.14, metalness: 0.82, transparent: true, opacity: 0.84 });
  const T = new THREE.MeshStandardMaterial({ color: 0x1f242b, roughness: 0.52, metalness: 0.55 });
  const TR = new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.9 });
  const RM = new THREE.MeshStandardMaterial({ color: 0xd0d7df, metalness: 0.82, roughness: 0.25 });
  const HL = new THREE.MeshBasicMaterial({ color: 0xfff8d6 });
  const TL = new THREE.MeshBasicMaterial({ color: 0xff2626 });

  function makeWheel(r, w) {
    const g = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 12), TR); tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.03, 8), RM); rim.rotation.z = Math.PI / 2;
    g.add(tire, rim); return g;
  }

  function buildModel(type, color) {
    const g = new THREE.Group(), wheels = [];
    let bodyMat = new THREE.MeshStandardMaterial({ color: color || 0xd92626, roughness: 0.3, metalness: 0.5 });
    let prop = null, hw = 1.0, hl = 2.15;

    if (type === 'bike') {
      hw = 0.45; hl = 1.05;
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 1.45), bodyMat); b.position.y = 0.78; b.castShadow = true;
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.72), T); s.position.set(0, 0.99, -0.34);
      const hb = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.08, 0.08), T); hb.position.set(0, 1.15, 0.56);
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), HL); h.position.set(0, 0.98, 0.82);
      const wf = makeWheel(0.35, 0.18); wf.position.set(0, 0.35, 0.84);
      const wb = makeWheel(0.35, 0.2); wb.position.set(0, 0.35, -0.8);
      g.add(b, s, hb, h, wf, wb); wheels.push(wf, wb);
    } else if (type === 'cycle') {
      hw = 0.38; hl = 0.82;
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 1.05), bodyMat); f.position.y = 0.62;
      const hb = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.06), T); hb.position.set(0, 0.96, 0.44);
      const wf = makeWheel(0.32, 0.07); wf.position.set(0, 0.32, 0.55);
      const wb = makeWheel(0.32, 0.07); wb.position.set(0, 0.32, -0.55);
      g.add(f, hb, wf, wb); wheels.push(wf, wb);
    } else if (type === 'tank') {
      hw = 1.48; hl = 2.55;
      bodyMat = new THREE.MeshStandardMaterial({ color: color || 0x4b5d40, roughness: 0.78, metalness: 0.3 });
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.1, 4.8), bodyMat); hull.position.y = 0.88; hull.castShadow = true;
      const tL = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.92, 4.9), T); tL.position.set(-1.35, 0.46, 0);
      const tR = tL.clone(); tR.position.x = 1.35;
      const tur = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.78, 2.2), bodyMat); tur.position.set(0, 1.75, -0.1);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.8, 10), T); bar.rotation.x = Math.PI / 2; bar.position.set(0, 1.78, 2.35);
      g.add(hull, tL, tR, tur, bar);
    } else if (type === 'plane') {
      hw = 1.6; hl = 3.2;
      bodyMat = new THREE.MeshStandardMaterial({ color: color || 0xf1f5f9, roughness: 0.35, metalness: 0.4 });
      const wingM = new THREE.MeshStandardMaterial({ color: 0x3f5d47, roughness: 0.45 });
      const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.42, 6.6, 12), bodyMat); fuse.rotation.x = Math.PI / 2; fuse.position.y = 1.25;
      const wing = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.18, 1.75), wingM); wing.position.set(0, 1.52, 0.3);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 0.9), wingM); tail.position.set(0, 1.38, -2.95);
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.55, 1.1), wingM); fin.position.set(0, 2.05, -2.85);
      prop = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.18, 0.08), T); prop.position.set(0, 1.25, 3.4);
      g.add(fuse, wing, tail, fin, prop);
    } else if (type === 'bus') {
      hw = 1.26; hl = 4.15;
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.42, 2.35, 8.2), bodyMat); b.position.y = 1.65; b.castShadow = true;
      const st = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.34, 8.22), new THREE.MeshStandardMaterial({ color: 0xf4c430 })); st.position.y = 1.1;
      const gl = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.85, 7.6), G); gl.position.y = 2.05;
      g.add(b, st, gl);
      [[-1.18, 2.5], [1.18, 2.5], [-1.18, -2.5], [1.18, -2.5]].forEach(function (p) { const w = makeWheel(0.48, 0.34); w.position.set(p[0], 0.48, p[1]); g.add(w); wheels.push(w); });
    } else if (type === 'truck') {
      hw = 1.2; hl = 3.2;
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.75, 1.9), bodyMat); cab.position.set(0, 1.38, 1.95); cab.castShadow = true;
      const crg = new THREE.Mesh(new THREE.BoxGeometry(2.32, 2.25, 4.3), new THREE.MeshStandardMaterial({ color: 0xf1f5f9 })); crg.position.set(0, 1.72, -1.18); crg.castShadow = true;
      g.add(cab, crg);
      [[-1.06, 2.05], [1.06, 2.05], [-1.06, -1.75], [1.06, -1.75]].forEach(function (p) { const w = makeWheel(0.46, 0.34); w.position.set(p[0], 0.46, p[1]); g.add(w); wheels.push(w); });
    } else if (type === 'suv') {
      hw = 1.1; hl = 2.38;
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.78, 4.65), bodyMat); b.position.y = 0.78; b.castShadow = true;
      const cb = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.74, 3.05), bodyMat); cb.position.set(0, 1.5, -0.36);
      const gl = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.5, 2.86), G); gl.position.set(0, 1.48, -0.36);
      g.add(b, cb, gl);
      [[-1.04, 1.44], [1.04, 1.44], [-1.04, -1.44], [1.04, -1.44]].forEach(function (p) { const w = makeWheel(0.44, 0.32); w.position.set(p[0], 0.44, p[1]); g.add(w); wheels.push(w); });
    } else {
      hw = 1.02; hl = 2.2;
      if (type === 'taxi') bodyMat.color.setHex(0xf5c41f);
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.58, 4.35), bodyMat); b.position.y = 0.62; b.castShadow = true;
      const cb = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.56, 2.05), bodyMat); cb.position.set(0, 1.14, -0.15);
      const gl = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.4, 1.92), G); gl.position.set(0, 1.14, -0.15);
      g.add(b, cb, gl);
      if (type === 'taxi') {
        const sg = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.26), new THREE.MeshBasicMaterial({ color: 0xfff59d }));
        sg.position.set(0, 1.54, 0.05); g.add(sg);
      }
      [-0.66, 0.66].forEach(function (sx) {
        const h = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), HL); h.position.set(sx, 0.64, 2.18);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.13, 0.08), TL); tl.position.set(sx, 0.66, -2.18);
        g.add(h, tl);
      });
      [[-1.0, 1.35], [1.0, 1.35], [-1.0, -1.35], [1.0, -1.35]].forEach(function (p) { const w = makeWheel(0.37, 0.28); w.position.set(p[0], 0.37, p[1]); g.add(w); wheels.push(w); });
    }
    return { group: g, wheels: wheels, prop: prop, bodyMat: bodyMat, baseColor: bodyMat.color.getHex(), hw: hw, hl: hl };
  }

  // --------------------------------------------------------------------------
  // 4. TRUE ORIENTED-BOX (OBB) PLAYER-VS-VEHICLE COLLISION (100% SOLID!)
  // --------------------------------------------------------------------------
  function obbPushOut(px, pz, pr, v) {
    const dx = px - v.x;
    const dz = pz - v.z;
    const cos = Math.cos(v.yaw || 0);
    const sin = Math.sin(v.yaw || 0);
    // Transform into vehicle local space (forward = +Z, right = +X)
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    const hx = (v.hw || v.radius || 1.0);
    const hz = (v.hl || v.halfLen || 2.1);

    const cx = clamp(lx, -hx, hx);
    const cz = clamp(lz, -hz, hz);
    const ex = lx - cx;
    const ez = lz - cz;
    const distSq = ex * ex + ez * ez;
    if (distSq >= pr * pr) return null;

    let nxL = 0, nzL = 0, pen = 0;
    const dist = Math.sqrt(distSq);
    if (dist > 0.0001) {
      nxL = ex / dist; nzL = ez / dist; pen = pr - dist;
    } else {
      const dl = Math.abs(lx + hx), dr = Math.abs(hx - lx);
      const db = Math.abs(lz + hz), df = Math.abs(hz - lz);
      const m = Math.min(dl, dr, db, df);
      if (m === dl) { nxL = -1; pen = dl + pr; }
      else if (m === dr) { nxL = 1; pen = dr + pr; }
      else if (m === db) { nzL = -1; pen = db + pr; }
      else { nzL = 1; pen = df + pr; }
    }
    // Rotate normal back to world space
    return {
      nx: nxL * cos + nzL * sin,
      nz: -nxL * sin + nzL * cos,
      pen: pen + 0.02,
      vehicle: v,
    };
  }

  RF.hitAnyVehicle = function (x, z, r, ignore) {
    const rad = r || 0.36;
    const lists = [RF.vehicles, RF.parkedVehicles, RF.aiVehicles];
    for (let li = 0; li < lists.length; li++) {
      const list = lists[li];
      for (let i = 0; i < list.length; i++) {
        const v = list[i];
        if (!v || v === ignore || v.destroyed) continue;
        const hit = obbPushOut(x, z, rad, v);
        if (hit) return hit;
      }
    }
    return null;
  };

  // --------------------------------------------------------------------------
  // 5. PARKING AREAS, DRIVEABLE FLEET & FULL ARMY BASE TANKS + PLANES!
  // --------------------------------------------------------------------------
  function makeParkingTex() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#363b42'; ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#f2f5f8'; ctx.lineWidth = 6; ctx.strokeRect(8, 8, 496, 240);
    for (let i = 1; i < 5; i++) { const lx = 8 + i * (496 / 5); ctx.beginPath(); ctx.moveTo(lx, 12); ctx.lineTo(lx, 165); ctx.stroke(); }
    ctx.fillStyle = '#f2c138'; ctx.font = 'bold 42px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('P', 256, 224);
    return new THREE.CanvasTexture(c);
  }
  function addParkingLot(cx, cz, w, d, name, specs) {
    const y = baseY(cx, cz) + 0.14;
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: makeParkingTex(), roughness: 0.88 }));
    pad.rotation.x = -Math.PI / 2; pad.position.set(cx, y, cz); scene.add(pad);
    RF.parkingLots.push({ name: name, x: cx, z: cz, w: w, d: d });
    specs.forEach(function (sp, idx) {
      const ox = cx - w * 0.38 + idx * (w * 0.19), oz = cz - d * 0.14;
      const m = buildModel(sp.type, sp.color);
      const py = surfaceY(ox, oz);
      m.group.position.set(ox, py, oz); m.group.rotation.y = sp.yaw || 0; scene.add(m.group);
      RF.parkedVehicles.push({ name: sp.type, type: sp.type, x: ox, y: py, z: oz, yaw: sp.yaw || 0, hw: m.hw, hl: m.hl, mesh: m.group });
    });
  }
  addParkingLot(-164, 18, 26, 12, 'Metro Parking', [{ type: 'sedan', color: 0x3b82f6 }, { type: 'suv', color: 0x2f5d50 }, { type: 'taxi' }, { type: 'bike', color: 0xe11d48 }, { type: 'cycle', color: 0x22c55e }]);
  addParkingLot(166, 18, 26, 12, 'Harbor Parking', [{ type: 'suv', color: 0x475569 }, { type: 'sedan', color: 0xe11d48 }, { type: 'car', color: 0x0ea5e9 }, { type: 'bike', color: 0xf59e0b }, { type: 'cycle', color: 0x38bdf8 }]);
  addParkingLot(-212, -238, 26, 12, 'Crestview Parking', [{ type: 'sedan', color: 0x14b8a6 }, { type: 'taxi' }, { type: 'suv', color: 0xf97316 }, { type: 'bike', color: 0x6366f1 }, { type: 'cycle', color: 0xeab308 }]);

  function addDriveable(def) {
    const m = buildModel(def.type, def.color);
    const y = surfaceY(def.x, def.z);
    m.group.position.set(def.x, y, def.z); m.group.rotation.y = def.yaw || 0; scene.add(m.group);
    const v = {
      name: def.name, type: def.type,
      x: def.x, y: y, z: def.z, spawnX: def.x, spawnZ: def.z, spawnYaw: def.yaw || 0,
      yaw: def.yaw || 0, pitch: 0, roll: 0, speed: 0,
      maxSpeed: def.maxSpeed || 34, accel: def.accel || 22,
      hw: m.hw, hl: m.hl, radius: Math.max(m.hw, 0.45),
      wheelBase: def.wheelBase || 1.45, trackWidth: def.trackWidth || 0.92,
      hits: 0, maxHits: 9, hitCooldown: 0, destroyed: false, respawnTimer: 0, smokeTimer: 0,
      mesh: m.group, wheels: m.wheels, prop: m.prop, bodyMat: m.bodyMat, baseColor: m.baseColor,
    };
    RF.vehicles.push(v); return v;
  }

  // City & Road fleet
  addDriveable({ name: 'Sports Car', type: 'car', x: -100, z: 3.5, yaw: Math.PI * 0.5, color: 0xd92626, maxSpeed: 38, accel: 26 });
  addDriveable({ name: 'Street Bike', type: 'bike', x: -146, z: -4.2, yaw: Math.PI * 0.5, color: 0x1e88e5, maxSpeed: 40, accel: 30, wheelBase: 0.85, trackWidth: 0.28 });
  addDriveable({ name: 'City Taxi', type: 'taxi', x: -182, z: 3.5, yaw: Math.PI * 0.5, maxSpeed: 34, accel: 22 });
  addDriveable({ name: 'City SUV', type: 'suv', x: 152, z: -3.5, yaw: -Math.PI * 0.5, color: 0x10b981, maxSpeed: 32, accel: 20 });
  addDriveable({ name: 'Crestview EV', type: 'car', x: -158, z: -223.5, yaw: Math.PI * 0.5, color: 0x2dd4bf, maxSpeed: 40, accel: 28 });
  addDriveable({ name: 'City Cycle', type: 'cycle', x: -162, z: 164, yaw: Math.PI * 0.5, color: 0x22c55e, maxSpeed: 15, accel: 12, wheelBase: 0.55, trackWidth: 0.2 });

  // FULL ARMY BASE CAMP FLEET (2 War Tanks + 2 Flyable Aeroplanes!)
  addDriveable({ name: 'War Tank Alpha', type: 'tank', x: 334, z: 198, yaw: -Math.PI * 0.5, color: 0x4b5d40, maxSpeed: 20, accel: 14, wheelBase: 1.8, trackWidth: 1.15 });
  addDriveable({ name: 'War Tank Bravo', type: 'tank', x: 334, z: 232, yaw: -Math.PI * 0.5, color: 0x5c5340, maxSpeed: 20, accel: 14, wheelBase: 1.8, trackWidth: 1.15 });
  addDriveable({ name: 'Army Fighter Jet', type: 'plane', x: 428, z: 285, yaw: Math.PI, color: 0xe2e8f0, maxSpeed: 58, accel: 28 });
  addDriveable({ name: 'SkyProp Recon', type: 'plane', x: 382, z: 202, yaw: Math.PI * 0.5, color: 0xfef3c7, maxSpeed: 52, accel: 26 });

  // --------------------------------------------------------------------------
  // 6. 20 LIVE AI TRAFFIC VEHICLES (ONLY ON ROADS, OBEYING TRAFFIC LIGHTS!)
  // --------------------------------------------------------------------------
  const aiSpecs = [
    { type: 'sedan', color: 0x3b82f6, axis: 'x', dir: 1, lane: 3.6, pos: -220, speed: 11.2 },
    { type: 'taxi', axis: 'x', dir: 1, lane: 3.6, pos: -160, speed: 10.5 },
    { type: 'bus', color: 0x1e6091, axis: 'x', dir: 1, lane: 3.6, pos: -40, speed: 9.0 },
    { type: 'suv', color: 0x16a34a, axis: 'x', dir: 1, lane: 3.6, pos: 150, speed: 11.0 },
    { type: 'truck', color: 0xc23b2b, axis: 'x', dir: -1, lane: -3.6, pos: 240, speed: 8.8 },
    { type: 'car', color: 0xe11d48, axis: 'x', dir: -1, lane: -3.6, pos: 60, speed: 12.0 },
    { type: 'bike', color: 0x0ea5e9, axis: 'x', dir: -1, lane: -3.6, pos: -45, speed: 12.4 },
    { type: 'cycle', color: 0x22c55e, axis: 'x', dir: 1, lane: 5.5, pos: -200, speed: 5.4 },
    { type: 'sedan', color: 0x94a3b8, axis: 'x', dir: 1, lane: -216.4, pos: -250, speed: 11.0 },
    { type: 'suv', color: 0xd97706, axis: 'x', dir: 1, lane: -216.4, pos: -70, speed: 11.4 },
    { type: 'bus', color: 0x0f766e, axis: 'x', dir: -1, lane: -223.6, pos: 170, speed: 9.2 },
    { type: 'taxi', axis: 'x', dir: -1, lane: -223.6, pos: -20, speed: 10.6 },
    { type: 'truck', color: 0xb91c1c, axis: 'x', dir: 1, lane: 163.4, pos: -180, speed: 8.5 },
    { type: 'sedan', color: 0x6366f1, axis: 'x', dir: -1, lane: 156.6, pos: 180, speed: 10.6 },
    { type: 'cycle', color: 0xf43f5e, axis: 'x', dir: 1, lane: 165.0, pos: -90, speed: 5.2 },
    { type: 'car', color: 0xec4899, axis: 'z', dir: 1, lane: -123.5, pos: -180, speed: 10.4 },
    { type: 'taxi', axis: 'z', dir: -1, lane: -116.5, pos: 120, speed: 10.2 },
    { type: 'bike', color: 0x22d3ee, axis: 'z', dir: 1, lane: -123.5, pos: 30, speed: 11.2 },
    { type: 'suv', color: 0x1e293b, axis: 'z', dir: 1, lane: 116.5, pos: -160, speed: 10.6 },
    { type: 'sedan', color: 0x10b981, axis: 'z', dir: -1, lane: 123.5, pos: 110, speed: 10.4 },
  ];
  aiSpecs.forEach(function (sp) {
    const m = buildModel(sp.type, sp.color);
    const x = sp.axis === 'x' ? sp.pos : sp.lane, z = sp.axis === 'x' ? sp.lane : sp.pos;
    const yaw = sp.axis === 'x' ? (sp.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5) : (sp.dir > 0 ? 0 : Math.PI);
    const y = surfaceY(x, z);
    m.group.position.set(x, y, z); m.group.rotation.y = yaw; scene.add(m.group);
    RF.aiVehicles.push({
      type: sp.type, axis: sp.axis, dir: sp.dir, lane: sp.lane, pos: sp.pos,
      x: x, y: y, z: z, yaw: yaw, cruiseSpeed: sp.speed, speed: sp.speed,
      hw: m.hw, hl: m.hl, radius: Math.max(m.hw, 0.45), halfLen: m.hl,
      minBound: sp.axis === 'x' ? -270 : -245, maxBound: sp.axis === 'x' ? 268 : 205,
      mesh: m.group, wheels: m.wheels,
    });
  });

  RF.repairVehicle = function (v) {
    if (!v) return;
    v.hits = 0; v.destroyed = false; v.respawnTimer = 0; v.speed = 0;
    v.bodyMat.color.setHex(v.baseColor);
    v.x = v.spawnX; v.z = v.spawnZ; v.yaw = v.spawnYaw; v.y = surfaceY(v.x, v.z);
    v.pitch = 0; v.roll = 0; v.mesh.visible = true;
    v.mesh.position.set(v.x, v.y, v.z); v.mesh.rotation.set(0, v.yaw, 0);
  };

  function registerImpact(v, spd) {
    if (v.hitCooldown > 0 || v.destroyed || spd < 4.5) return;
    v.hitCooldown = 0.45; v.hits = Math.min(v.maxHits, v.hits + 1);
    RF.screenShake = Math.max(RF.screenShake || 0, Math.min(0.55, spd * 0.02));
    if (RF.sfx && RF.sfx.thud) RF.sfx.thud(spd / 22);
    spawnSparkBurst(v.x, v.y + 0.8, v.z, 6);
    v.bodyMat.color.copy(new THREE.Color(v.baseColor)).lerp(new THREE.Color(0x2a2422), (v.hits / v.maxHits) * 0.5);
    if (v.hits >= v.maxHits) {
      v.destroyed = true; v.speed = 0; v.respawnTimer = 3.2; v.mesh.visible = false;
      triggerExplosion(v);
    }
  }

  RF.updateVehicles = function (dt, activeVehicle, keys) {
    const d = Math.min(0.05, dt || 0.016); _sigTime += d;

    // Update AI Traffic obeying traffic lights
    for (let i = 0; i < RF.aiVehicles.length; i++) {
      const a = RF.aiVehicles[i]; let target = a.cruiseSpeed;
      for (let k = 0; k < INTERSECTIONS.length; k++) {
        const it = INTERSECTIONS[k];
        if (a.axis === 'x' && Math.abs(a.lane - it.z) < 8) {
          const da = (it.x - a.pos) * a.dir;
          if (da > 10 && da < 22 && RF.getLightState('x', it.idx) !== 'GREEN') target = 0;
        } else if (a.axis === 'z' && Math.abs(a.lane - it.x) < 8) {
          const da = (it.z - a.pos) * a.dir;
          if (da > 10 && da < 22 && RF.getLightState('z', it.idx) !== 'GREEN') target = 0;
        }
      }
      for (let j = 0; j < RF.aiVehicles.length; j++) {
        if (i === j) continue; const b = RF.aiVehicles[j];
        if (b.axis !== a.axis || b.dir !== a.dir || Math.abs(b.lane - a.lane) > 2.2) continue;
        const gap = (b.pos - a.pos) * a.dir;
        if (gap > 0 && gap < a.hl + b.hl + 5.5) target = Math.min(target, gap < a.hl + b.hl + 2.5 ? 0 : b.speed * 0.85);
      }
      a.speed = lerp(a.speed, target, Math.min(1, d * (target < a.speed ? 12 : 5.5)));
      a.pos += a.dir * a.speed * d;
      if (a.pos > a.maxBound) a.pos = a.minBound; if (a.pos < a.minBound) a.pos = a.maxBound;
      a.x = a.axis === 'x' ? a.pos : a.lane; a.z = a.axis === 'x' ? a.lane : a.pos;
      const yf = a.axis === 'x' ? surfaceY(a.x + a.dir * 1.4, a.z) : surfaceY(a.x, a.z + a.dir * 1.4);
      const yb = a.axis === 'x' ? surfaceY(a.x - a.dir * 1.4, a.z) : surfaceY(a.x, a.z - a.dir * 1.4);
      a.y = (yf + yb) * 0.5;
      a.mesh.position.set(a.x, a.y, a.z); a.mesh.rotation.order = 'YXZ';
      a.mesh.rotation.y = a.yaw; a.mesh.rotation.x = clamp(-Math.atan2(yf - yb, 2.8), -0.35, 0.35);
      for (let w = 0; w < a.wheels.length; w++) a.wheels[w].rotation.x += a.speed * d * 2.2;
    }

    // Update Driveable Vehicles
    for (let i = 0; i < RF.vehicles.length; i++) {
      const v = RF.vehicles[i]; if (v.hitCooldown > 0) v.hitCooldown -= d;
      if (v.destroyed) {
        v.respawnTimer -= d; if (Math.random() < 0.2) spawnSmokeWisp(v.x, v.y + 0.4, v.z, true, Math.random() < 0.35);
        if (v.respawnTimer <= 0) RF.repairVehicle(v); continue;
      }
      const isDriven = (v === activeVehicle), cosY = Math.cos(v.yaw), sinY = Math.sin(v.yaw);
      const fAhead = surfaceY(v.x + sinY * 1.6, v.z + cosY * 1.6), bBehind = surfaceY(v.x - sinY * 1.6, v.z - cosY * 1.6);
      const slopeSin = clamp((fAhead - bBehind) / 3.2, -0.55, 0.55);

      if (isDriven && keys) {
        const boost = (keys['ShiftLeft'] || keys['ShiftRight']) ? 1.3 : 1.0;
        if (keys['KeyW'] || keys['ArrowUp']) v.speed += v.accel * boost * d;
        if (keys['KeyS'] || keys['ArrowDown']) v.speed -= v.accel * 0.78 * d;
        if (keys['Space'] && v.type !== 'plane') v.speed *= Math.max(0, 1 - 6.5 * d);
        if (v.type !== 'plane') v.speed -= slopeSin * 16.5 * d;
        v.speed *= Math.max(0, 1 - 0.65 * d);
        v.speed = clamp(v.speed, -v.maxSpeed * 0.45, v.maxSpeed * boost);
        const sd = v.speed >= -0.2 ? 1 : -1;
        const sr = (v.type === 'bike' || v.type === 'cycle') ? 2.55 : (v.type === 'tank' ? 1.55 : 2.15);
        const sf = v.type === 'tank' ? 1.0 : clamp(Math.abs(v.speed) / 4.5, 0.15, 1.0);
        if (keys['KeyA'] || keys['ArrowLeft']) v.yaw += sr * sf * sd * d;
        if (keys['KeyD'] || keys['ArrowRight']) v.yaw -= sr * sf * sd * d;
      } else {
        v.speed *= Math.max(0, 1 - 2.6 * d);
      }

      const tx = clamp(v.x + Math.sin(v.yaw) * v.speed * d, -850, 850);
      const tz = clamp(v.z + Math.cos(v.yaw) * v.speed * d, -850, 850);
      const air = (v.type === 'plane' && v.y > surfaceY(tx, tz) + 2.2);
      if (!air && RF.resolveCircle) {
        const hit = RF.resolveCircle(tx, tz, v.hw, v.y, 1.7);
        if (hit) { v.x = tx + hit.nx * hit.pen; v.z = tz + hit.nz * hit.pen; if (Math.abs(v.speed) > 5) registerImpact(v, Math.abs(v.speed)); v.speed *= -0.26; }
        else { v.x = tx; v.z = tz; }
      } else { v.x = tx; v.z = tz; }

      if (!air) {
        const vh = RF.hitAnyVehicle(v.x, v.z, v.hw, v);
        if (vh) { v.x += vh.nx * vh.pen; v.z += vh.nz * vh.pen; if (Math.abs(v.speed) > 5) registerImpact(v, Math.abs(v.speed)); v.speed *= -0.24; }
      }

      const fl = surfaceY(v.x + sinY * v.wheelBase + cosY * v.trackWidth, v.z + cosY * v.wheelBase - sinY * v.trackWidth);
      const fr = surfaceY(v.x + sinY * v.wheelBase - cosY * v.trackWidth, v.z + cosY * v.wheelBase + sinY * v.trackWidth);
      const bl = surfaceY(v.x - sinY * v.wheelBase + cosY * v.trackWidth, v.z - cosY * v.wheelBase - sinY * v.trackWidth);
      const br = surfaceY(v.x - sinY * v.wheelBase - cosY * v.trackWidth, v.z - cosY * v.wheelBase + sinY * v.trackWidth);
      const fy = (fl + fr) * 0.5, by = (bl + br) * 0.5, avg = (fy + by) * 0.5;
      if (v.type === 'plane' && isDriven && Math.abs(v.speed) > 19) v.y = Math.min(120, v.y + ((keys && keys['Space']) ? 16 : 6) * d);
      else if (v.type === 'plane' && v.y > avg + 0.15) v.y = Math.max(avg, v.y - 6.5 * d);
      else v.y = lerp(v.y, avg, Math.min(1, d * 16));
      v.pitch = lerp(v.pitch, clamp(-Math.atan2(fy - by, v.wheelBase * 2), -0.42, 0.42), Math.min(1, d * 12));
      v.roll = lerp(v.roll, clamp(Math.atan2((fl + bl) * 0.5 - (fr + br) * 0.5, v.trackWidth * 2), -0.32, 0.32), Math.min(1, d * 12));
      v.mesh.position.set(v.x, v.y, v.z); v.mesh.rotation.order = 'YXZ';
      v.mesh.rotation.y = v.yaw; v.mesh.rotation.x = v.pitch; v.mesh.rotation.z = v.roll;
      for (let w = 0; w < v.wheels.length; w++) v.wheels[w].rotation.x += v.speed * d * 2.4;
      if (v.prop) v.prop.rotation.z += (Math.abs(v.speed) + (isDriven ? 22 : 1)) * d * 1.4;
      if (v.hits >= 4) { v.smokeTimer -= d; if (v.smokeTimer <= 0) { v.smokeTimer = v.hits >= 7 ? 0.16 : 0.36; spawnSmokeWisp(v.x + sinY * 1.2, v.y + 1.0, v.z + cosY * 1.2, v.hits >= 6, v.hits >= 7 && Math.random() < 0.4); } }
    }

    for (let i = RF.fxParticles.length - 1; i >= 0; i--) {
      const p = RF.fxParticles[i]; p.life -= d;
      if (p.life <= 0) { scene.remove(p.mesh); RF.fxParticles.splice(i, 1); continue; }
      p.vy -= (p.grav || 0) * d;
      p.mesh.position.x += p.vx * d; p.mesh.position.y += p.vy * d; p.mesh.position.z += p.vz * d;
      if (p.rotSpeed) { p.mesh.rotation.x += p.rotSpeed * d; p.mesh.rotation.y += p.rotSpeed * 0.7 * d; }
      if (p.scaleGrow) { const s = Math.max(0.05, p.mesh.scale.x + p.scaleGrow * d); p.mesh.scale.set(s, s, s); }
      if (p.mesh.material && p.mesh.material.transparent) p.mesh.material.opacity = clamp((p.life / p.maxLife) * (p.baseOpacity || 1), 0, 1);
    }
    if (RF.screenShake > 0) RF.screenShake = Math.max(0, RF.screenShake - d * 2.2);
  };
  console.log('[Ridgefront 3D] Mega v3 Part 3A vehicles.js loaded — OBB collision, Army Base tanks & planes');
})();