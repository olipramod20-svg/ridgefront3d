// ============================================================================
// Ridgefront 3D — js/vehicles.js (Upgrade Part 1 of 2: 8 Vehicle Types,
// Live AI Road Traffic Obeying Traffic Lights, Painted Parking Lots, Tiny
// Non-Blocking Smoke FX, 4-Wheel Hill Pitch/Roll & 9-Hit Blast!)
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

  function surfaceY(x, z) {
    return (RF.getSurfaceY ? RF.getSurfaceY(x, z) : (RF.baseTerrainY ? RF.baseTerrainY(x, z) : 0.6));
  }
  function baseY(x, z) {
    return (RF.baseTerrainY ? RF.baseTerrainY(x, z) : 0.6);
  }
  function clamp(v, a, b) {
    return v < a ? a : (v > b ? b : v);
  }
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // --------------------------------------------------------------------------
  // 1. TRAFFIC LIGHT SIGNAL HELPER (Matches world.js 14-second cycle!)
  // --------------------------------------------------------------------------
  let _sigTime = 0;
  RF.getLightState = function (axis, intersectionIdx) {
    // Returns 'GREEN', 'YELLOW', or 'RED' for vehicles moving along 'x' (E-W) or 'z' (N-S)
    const cycleLen = 14.0;
    const phase = ((intersectionIdx || 0) % 2 === 0) ? 0 : 0.5;
    const t = ((_sigTime + phase * cycleLen) % cycleLen) / cycleLen;
    if (axis === 'x') {
      if (t < 0.42) return 'GREEN';
      if (t < 0.52) return 'YELLOW';
      return 'RED';
    } else {
      if (t >= 0.54 && t < 0.92) return 'GREEN';
      if (t >= 0.92) return 'YELLOW';
      return 'RED';
    }
  };

  // Signalized intersection centers + phase index matching world.js
  const INTERSECTIONS = [
    { x: -120, z: 0, idx: 0 },
    { x: 120, z: 0, idx: 1 },
    { x: -120, z: -110, idx: 2 },
    { x: 120, z: -110, idx: 3 },
    { x: -120, z: -220, idx: 4 },
    { x: 120, z: -220, idx: 5 },
    { x: -120, z: 160, idx: 6 },
    { x: 120, z: 160, idx: 7 },
  ];

  // --------------------------------------------------------------------------
  // 2. SMALL, CLEAN, NON-BLOCKING PARTICLE FX (Smoke never covers screen!)
  // --------------------------------------------------------------------------
  const sparkGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
  const debrisGeo = new THREE.BoxGeometry(0.32, 0.22, 0.32);
  const tinySmokeGeo = new THREE.DodecahedronGeometry(0.22, 0);
  const blastBallGeo = new THREE.SphereGeometry(1.1, 14, 12);

  function spawnSparkBurst(x, y, z, count) {
    const n = Math.min(10, count || 6);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(
        sparkGeo,
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffd54f : 0xff7043 })
      );
      m.position.set(x, y, z);
      scene.add(m);
      RF.fxParticles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 10,
        vy: 2.2 + Math.random() * 5.2,
        vz: (Math.random() - 0.5) * 10,
        life: 0.28 + Math.random() * 0.2,
        maxLife: 0.48,
        grav: 20,
        scaleGrow: -0.9,
      });
    }
  }

  // Tiny subtle wisps — stays small & transparent so view is always clear!
  function spawnSmokeWisp(x, y, z, dark, isFire) {
    if (RF.fxParticles.length > 75) return; // Cap for clean view & 60 FPS
    const color = isFire
      ? (Math.random() > 0.45 ? 0xff6d00 : 0xffca28)
      : (dark ? 0x3b3f44 : 0xc2c8ce);
    const m = new THREE.Mesh(
      tinySmokeGeo,
      new THREE.MeshBasicMaterial({
        color: color,
        transparent: true,
        opacity: isFire ? 0.65 : 0.26,
        depthWrite: false,
      })
    );
    m.position.set(x + (Math.random() - 0.5) * 0.25, y, z + (Math.random() - 0.5) * 0.25);
    scene.add(m);
    RF.fxParticles.push({
      mesh: m,
      vx: (Math.random() - 0.5) * 0.9,
      vy: isFire ? 2.4 : 2.1 + Math.random() * 1.1,
      vz: (Math.random() - 0.5) * 0.9,
      life: isFire ? 0.26 : 0.68,
      maxLife: isFire ? 0.26 : 0.68,
      grav: -0.8,
      scaleGrow: isFire ? 0.25 : 0.55,
      baseOpacity: isFire ? 0.65 : 0.26,
    });
  }

  function triggerExplosion(v) {
    const x = v.x;
    const y = v.y + 0.9;
    const z = v.z;

    RF.screenShake = Math.max(RF.screenShake || 0, 1.05);
    if (RF.sfx && RF.sfx.boom) RF.sfx.boom();

    const ball = new THREE.Mesh(
      blastBallGeo,
      new THREE.MeshBasicMaterial({ color: 0xff6d00, transparent: true, opacity: 0.9, depthWrite: false })
    );
    ball.position.set(x, y, z);
    scene.add(ball);
    RF.fxParticles.push({
      mesh: ball, vx: 0, vy: 1.8, vz: 0,
      life: 0.55, maxLife: 0.55, grav: 0, scaleGrow: 5.5, baseOpacity: 0.9,
    });

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 1.2, 22),
      new THREE.MeshBasicMaterial({ color: 0xffe082, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, v.y + 0.25, z);
    scene.add(ring);
    RF.fxParticles.push({
      mesh: ring, vx: 0, vy: 0.15, vz: 0,
      life: 0.52, maxLife: 0.52, grav: 0, scaleGrow: 9.5, baseOpacity: 0.85,
    });

    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(
        debrisGeo,
        new THREE.MeshStandardMaterial({ color: i % 3 === 0 ? 0xff5722 : 0x262626, roughness: 0.8 })
      );
      m.position.set(x, y, z);
      scene.add(m);
      const ang = Math.random() * Math.PI * 2;
      const spd = 5 + Math.random() * 11;
      RF.fxParticles.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 6.5 + Math.random() * 9.5,
        vz: Math.sin(ang) * spd,
        life: 1.1 + Math.random() * 0.5,
        maxLife: 1.6,
        grav: 24,
        rotSpeed: 6,
      });
    }
    spawnSparkBurst(x, y, z, 10);
  }

  // --------------------------------------------------------------------------
  // 3. 8 SCULPTED REALISTIC VEHICLE MODELS
  // --------------------------------------------------------------------------
  const SHARED_GLASS = new THREE.MeshStandardMaterial({ color: 0x1a2a38, roughness: 0.14, metalness: 0.82, transparent: true, opacity: 0.84 });
  const SHARED_TRIM = new THREE.MeshStandardMaterial({ color: 0x1f242b, roughness: 0.52, metalness: 0.55 });
  const SHARED_TIRE = new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.9 });
  const SHARED_RIM = new THREE.MeshStandardMaterial({ color: 0xd0d7df, metalness: 0.82, roughness: 0.25 });
  const SHARED_HL = new THREE.MeshBasicMaterial({ color: 0xfff8d6 });
  const SHARED_TL = new THREE.MeshBasicMaterial({ color: 0xff2626 });

  function makeWheel(r, w) {
    const g = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 12), SHARED_TIRE);
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.03, 8), SHARED_RIM);
    rim.rotation.z = Math.PI / 2;
    g.add(tire, rim);
    return g;
  }

  function createSportsCarModel(colorHex) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex || 0xd92626, roughness: 0.26, metalness: 0.58 });
    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.54, 4.35), bodyMat);
    lower.position.y = 0.6; lower.castShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.52, 2.0), bodyMat);
    cabin.position.set(0, 1.08, -0.2); cabin.castShadow = true;
    const wf = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.42, 0.08), SHARED_GLASS);
    wf.position.set(0, 1.08, 0.82); wf.rotation.x = -0.32;
    const wb = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.4, 0.08), SHARED_GLASS);
    wb.position.set(0, 1.08, -1.2); wb.rotation.x = 0.34;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.09, 0.38), SHARED_TRIM);
    wing.position.set(0, 1.12, -1.98);
    g.add(lower, cabin, wf, wb, wing);

    [-0.66, 0.66].forEach(function (sx) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), SHARED_HL);
      hl.position.set(sx, 0.64, 2.18);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.13, 0.08), SHARED_TL);
      tl.position.set(sx, 0.66, -2.18);
      g.add(hl, tl);
    });

    const wheels = [];
    [[-1.0, 1.36], [1.0, 1.36], [-1.0, -1.36], [1.0, -1.36]].forEach(function (p) {
      const w = makeWheel(0.37, 0.28); w.position.set(p[0], 0.37, p[1]);
      g.add(w); wheels.push(w);
    });
    return { group: g, wheels: wheels, bodyMat: bodyMat, baseColor: colorHex || 0xd92626 };
  }

  function createSedanModel(colorHex, isTaxi) {
    const g = new THREE.Group();
    const col = isTaxi ? 0xf5c41f : (colorHex || 0x4b749f);
    const bodyMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.34, metalness: 0.48 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.62, 4.3), bodyMat);
    base.position.y = 0.64; base.castShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.62, 2.25), bodyMat);
    cabin.position.set(0, 1.24, -0.1); cabin.castShadow = true;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.44, 2.1), SHARED_GLASS);
    glass.position.set(0, 1.22, -0.1);
    g.add(base, cabin, glass);

    if (isTaxi) {
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.26), new THREE.MeshBasicMaterial({ color: 0xfff59d }));
      sign.position.set(0, 1.66, 0.05);
      g.add(sign);
    }

    [-0.64, 0.64].forEach(function (sx) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.08), SHARED_HL);
      hl.position.set(sx, 0.68, 2.16);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.15, 0.08), SHARED_TL);
      tl.position.set(sx, 0.68, -2.16);
      g.add(hl, tl);
    });

    const wheels = [];
    [[-0.96, 1.32], [0.96, 1.32], [-0.96, -1.32], [0.96, -1.32]].forEach(function (p) {
      const w = makeWheel(0.36, 0.26); w.position.set(p[0], 0.36, p[1]);
      g.add(w); wheels.push(w);
    });
    return { group: g, wheels: wheels, bodyMat: bodyMat, baseColor: col };
  }

  function createSUVModel(colorHex) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex || 0x2f5d50, roughness: 0.38, metalness: 0.45 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.78, 4.65), bodyMat);
    base.position.y = 0.78; base.castShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.74, 3.05), bodyMat);
    cabin.position.set(0, 1.5, -0.36); cabin.castShadow = true;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.5, 2.86), SHARED_GLASS);
    glass.position.set(0, 1.48, -0.36);
    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 2.2), SHARED_TRIM);
    rack.position.set(0, 1.92, -0.4);
    g.add(base, cabin, glass, rack);

    const wheels = [];
    [[-1.04, 1.44], [1.04, 1.44], [-1.04, -1.44], [1.04, -1.44]].forEach(function (p) {
      const w = makeWheel(0.44, 0.32); w.position.set(p[0], 0.44, p[1]);
      g.add(w); wheels.push(w);
    });
    return { group: g, wheels: wheels, bodyMat: bodyMat, baseColor: colorHex || 0x2f5d50 };
  }

  function createTruckModel(cargoColor) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xc23b2b, roughness: 0.42, metalness: 0.4 });
    const cargoMat = new THREE.MeshStandardMaterial({ color: cargoColor || 0xeef2f6, roughness: 0.65 });
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.75, 1.9), bodyMat);
    cab.position.set(0, 1.38, 1.95); cab.castShadow = true;
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.65, 0.08), SHARED_GLASS);
    wind.position.set(0, 1.72, 2.91);
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.32, 2.25, 4.3), cargoMat);
    cargo.position.set(0, 1.72, -1.18); cargo.castShadow = true;
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.32, 6.2), SHARED_TRIM);
    chassis.position.set(0, 0.56, -0.1);
    g.add(cab, wind, cargo, chassis);

    const wheels = [];
    [[-1.06, 2.05], [1.06, 2.05], [-1.06, -1.75], [1.06, -1.75]].forEach(function (p) {
      const w = makeWheel(0.46, 0.34); w.position.set(p[0], 0.46, p[1]);
      g.add(w); wheels.push(w);
    });
    return { group: g, wheels: wheels, bodyMat: bodyMat, baseColor: 0xc23b2b };
  }

  function createBusModel(colorHex) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex || 0x1e6091, roughness: 0.4, metalness: 0.35 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.42, 2.35, 8.2), bodyMat);
    body.position.y = 1.65; body.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.35, 8.22), new THREE.MeshStandardMaterial({ color: 0xf4c430 }));
    stripe.position.y = 1.1;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.85, 7.6), SHARED_GLASS);
    glass.position.y = 2.05;
    g.add(body, stripe, glass);

    const wheels = [];
    [[-1.18, 2.5], [1.18, 2.5], [-1.18, -2.5], [1.18, -2.5]].forEach(function (p) {
      const w = makeWheel(0.48, 0.34); w.position.set(p[0], 0.48, p[1]);
      g.add(w); wheels.push(w);
    });
    return { group: g, wheels: wheels, bodyMat: bodyMat, baseColor: colorHex || 0x1e6091 };
  }

  function createStreetBikeModel(colorHex) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex || 0x1e88e5, roughness: 0.3, metalness: 0.6 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.46, 1.42), bodyMat);
    body.position.y = 0.78; body.castShadow = true;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.72), SHARED_TRIM);
    seat.position.set(0, 0.99, -0.34);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.08, 0.08), SHARED_TRIM);
    bar.position.set(0, 1.15, 0.56);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), SHARED_HL);
    hl.position.set(0, 0.98, 0.82);
    g.add(body, seat, bar, hl);

    const wF = makeWheel(0.35, 0.18); wF.position.set(0, 0.35, 0.84);
    const wB = makeWheel(0.35, 0.2); wB.position.set(0, 0.35, -0.8);
    g.add(wF, wB);
    return { group: g, wheels: [wF, wB], bodyMat: bodyMat, baseColor: colorHex || 0x1e88e5 };
  }

  function createCycleModel(colorHex) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex || 0x2ecc71, roughness: 0.45, metalness: 0.45 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 1.05), bodyMat);
    frame.position.set(0, 0.62, 0);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.06), SHARED_TRIM);
    bar.position.set(0, 0.96, 0.44);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.26), SHARED_TRIM);
    seat.position.set(0, 0.92, -0.32);
    g.add(frame, bar, seat);

    const wF = makeWheel(0.32, 0.07); wF.position.set(0, 0.32, 0.55);
    const wB = makeWheel(0.32, 0.07); wB.position.set(0, 0.32, -0.55);
    g.add(wF, wB);
    return { group: g, wheels: [wF, wB], bodyMat: bodyMat, baseColor: colorHex || 0x2ecc71 };
  }

  function createTankModel() {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x4b5d40, roughness: 0.78, metalness: 0.3 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.1, 4.8), bodyMat);
    hull.position.y = 0.88; hull.castShadow = true;
    const tL = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.92, 4.9), SHARED_TRIM); tL.position.set(-1.35, 0.46, 0);
    const tR = tL.clone(); tR.position.x = 1.35;
    const turret = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.78, 2.2), bodyMat); turret.position.set(0, 1.75, -0.1);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.6, 10), SHARED_TRIM);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 1.78, 2.25);
    g.add(hull, tL, tR, turret, barrel);
    return { group: g, wheels: [], bodyMat: bodyMat, baseColor: 0x4b5d40 };
  }

  function createAirplaneModel() {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.35, metalness: 0.4 });
    const wingMat = new THREE.MeshStandardMaterial({ color: 0x1f6feb, roughness: 0.4, metalness: 0.3 });
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.42, 6.4, 12), bodyMat);
    fuse.rotation.x = Math.PI / 2; fuse.position.y = 1.2;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.18, 1.65), wingMat); wing.position.set(0, 1.48, 0.3);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 0.9), wingMat); tail.position.set(0, 1.35, -2.85);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 1.1), wingMat); fin.position.set(0, 2.0, -2.75);
    const prop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.08), SHARED_TRIM); prop.position.set(0, 1.2, 3.3);
    g.add(fuse, wing, tail, fin, prop);
    return { group: g, wheels: [], prop: prop, bodyMat: bodyMat, baseColor: 0xf4f7fb };
  }

  function buildModel(type, color) {
    if (type === 'sedan') return createSedanModel(color, false);
    if (type === 'taxi') return createSedanModel(color, true);
    if (type === 'suv') return createSUVModel(color);
    if (type === 'truck') return createTruckModel(color);
    if (type === 'bus') return createBusModel(color);
    if (type === 'bike') return createStreetBikeModel(color);
    if (type === 'cycle') return createCycleModel(color);
    if (type === 'tank') return createTankModel();
    if (type === 'plane') return createAirplaneModel();
    return createSportsCarModel(color);
  }

  // --------------------------------------------------------------------------
  // 4. DEDICATED PAINTED PARKING AREAS (WITH NEATLY PARKED VEHICLES!)
  // --------------------------------------------------------------------------
  function makeParkingTexture(slots) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#363b42';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#f2f5f8';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 240);

    const step = 496 / slots;
    for (let i = 1; i < slots; i++) {
      const lx = 8 + i * step;
      ctx.beginPath(); ctx.moveTo(lx, 12); ctx.lineTo(lx, 165); ctx.stroke();
    }
    ctx.fillStyle = '#f2c138';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('P', 256, 224);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    return t;
  }

  function addParkingLot(cx, cz, w, d, name, parkedSpecs) {
    const y = baseY(cx, cz) + 0.14;
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ map: makeParkingTexture(5), roughness: 0.88 })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(cx, y, cz);
    pad.receiveShadow = true;
    scene.add(pad);

    RF.parkingLots.push({ name: name, x: cx, z: cz, w: w, d: d });

    parkedSpecs.forEach(function (spec, idx) {
      const ox = cx - w * 0.38 + idx * (w * 0.19);
      const oz = cz - d * 0.14;
      const m = buildModel(spec.type, spec.color);
      const py = surfaceY(ox, oz);
      m.group.position.set(ox, py, oz);
      m.group.rotation.y = spec.yaw || 0;
      scene.add(m.group);

      RF.parkedVehicles.push({
        name: spec.name || spec.type,
        type: spec.type,
        x: ox, y: py, z: oz,
        radius: spec.type === 'cycle' ? 0.38 : (spec.type === 'bike' ? 0.48 : 1.05),
        halfLen: spec.type === 'bus' ? 3.9 : (spec.type === 'truck' ? 2.9 : 2.1),
        mesh: m.group,
      });
    });
  }

  // Metro City Parking Area (clear of all roads & crosswalks!)
  addParkingLot(-164, 16, 26, 12, 'Metro Parking', [
    { type: 'sedan', color: 0x3b82f6, name: 'Blue Sedan' },
    { type: 'suv', color: 0x2f5d50, name: 'Forest SUV' },
    { type: 'taxi', color: 0xf5c41f, name: 'City Taxi' },
    { type: 'bike', color: 0xe11d48, name: 'Red Bike' },
    { type: 'cycle', color: 0x22c55e, name: 'City Cycle' },
  ]);

  // Harbor City Parking Area
  addParkingLot(166, 16, 26, 12, 'Harbor Parking', [
    { type: 'suv', color: 0x475569, name: 'Slate SUV' },
    { type: 'sedan', color: 0xe11d48, name: 'Red Sedan' },
    { type: 'car', color: 0x0ea5e9, name: 'Harbor Coupe' },
    { type: 'bike', color: 0xf59e0b, name: 'Gold Bike' },
    { type: 'cycle', color: 0x38bdf8, name: 'Blue Cycle' },
  ]);

  // Crestview Bay (3rd City) Parking Area
  addParkingLot(-212, -238, 26, 12, 'Crestview Parking', [
    { type: 'sedan', color: 0x14b8a6, name: 'Teal Sedan' },
    { type: 'taxi', color: 0xf5c41f, name: 'North Taxi' },
    { type: 'suv', color: 0xf97316, name: 'Orange SUV' },
    { type: 'bike', color: 0x6366f1, name: 'Indigo Bike' },
    { type: 'cycle', color: 0xeab308, name: 'Yellow Cycle' },
  ]);

  // Heritage Village Roadside Bay
  addParkingLot(-144, 170, 22, 11, 'Village Parking', [
    { type: 'sedan', color: 0x78716c, name: 'Stone Sedan' },
    { type: 'suv', color: 0x3f6212, name: 'Olive SUV' },
    { type: 'cycle', color: 0xec4899, name: 'Village Cycle' },
  ]);

  // --------------------------------------------------------------------------
  // 5. PLAYER-DRIVEABLE FLEET (Parked cleanly in roadside bays — NOT crosswalks!)
  // --------------------------------------------------------------------------
  function addDriveable(def) {
    const m = buildModel(def.type, def.color);
    const y = surfaceY(def.x, def.z);
    m.group.position.set(def.x, y, def.z);
    m.group.rotation.y = def.yaw || 0;
    scene.add(m.group);

    const v = {
      name: def.name,
      type: def.type,
      x: def.x, y: y, z: def.z,
      spawnX: def.x, spawnZ: def.z, spawnYaw: def.yaw || 0,
      yaw: def.yaw || 0, pitch: 0, roll: 0,
      speed: 0,
      maxSpeed: def.maxSpeed || 34,
      accel: def.accel || 22,
      radius: def.radius || 1.02,
      wheelBase: def.wheelBase || 1.45,
      trackWidth: def.trackWidth || 0.92,
      hits: 0, maxHits: 9, hitCooldown: 0,
      destroyed: false, respawnTimer: 0, smokeTimer: 0,
      mesh: m.group, wheels: m.wheels, prop: m.prop,
      bodyMat: m.bodyMat, baseColor: m.baseColor,
    };
    RF.vehicles.push(v);
    return v;
  }

  // Safely parked along straight road shoulders (ZERO crosswalk blocking!)
  addDriveable({ name: 'Sports Car', type: 'car', x: -100, z: 3.5, yaw: Math.PI * 0.5, color: 0xd92626, maxSpeed: 38, accel: 26, radius: 1.0 });
  addDriveable({ name: 'Street Bike', type: 'bike', x: -146, z: -4.2, yaw: Math.PI * 0.5, color: 0x1e88e5, maxSpeed: 40, accel: 30, radius: 0.48, wheelBase: 0.85, trackWidth: 0.28 });
  addDriveable({ name: 'City Taxi', type: 'taxi', x: -182, z: 3.5, yaw: Math.PI * 0.5, color: 0xf5c41f, maxSpeed: 34, accel: 22, radius: 1.0 });
  addDriveable({ name: 'City SUV', type: 'suv', x: 152, z: -3.5, yaw: -Math.PI * 0.5, color: 0x10b981, maxSpeed: 32, accel: 20, radius: 1.12 });
  addDriveable({ name: 'Crestview EV', type: 'car', x: -158, z: -223.5, yaw: Math.PI * 0.5, color: 0x2dd4bf, maxSpeed: 40, accel: 28, radius: 1.0 });
  addDriveable({ name: 'City Cycle', type: 'cycle', x: -162, z: 164, yaw: Math.PI * 0.5, color: 0x22c55e, maxSpeed: 15, accel: 12, radius: 0.38, wheelBase: 0.55, trackWidth: 0.2 });
  addDriveable({ name: 'Armored Tank', type: 'tank', x: 248, z: 163, yaw: -Math.PI * 0.5, maxSpeed: 18, accel: 12, radius: 1.45, wheelBase: 1.8, trackWidth: 1.15 });
  addDriveable({ name: 'SkyProp Plane', type: 'plane', x: 285, z: 185, yaw: 0, maxSpeed: 54, accel: 26, radius: 1.4 });

  // --------------------------------------------------------------------------
  // 6. 20 LIVE AI TRAFFIC VEHICLES (ONLY ON ROADS, OBEYING TRAFFIC LIGHTS!)
  // --------------------------------------------------------------------------
  const aiSpecs = [
    // East-West Highway (z = 0, right-hand lanes: +3.6 eastbound, -3.6 westbound)
    { type: 'sedan', color: 0x3b82f6, axis: 'x', dir: 1, lane: 3.6, pos: -220, speed: 11.5 },
    { type: 'taxi', color: 0xf5c41f, axis: 'x', dir: 1, lane: 3.6, pos: -160, speed: 10.5 },
    { type: 'bus', color: 0x1e6091, axis: 'x', dir: 1, lane: 3.6, pos: -40, speed: 9.0 },
    { type: 'suv', color: 0x16a34a, axis: 'x', dir: 1, lane: 3.6, pos: 150, speed: 11.0 },
    { type: 'truck', color: 0xf1f5f9, axis: 'x', dir: -1, lane: -3.6, pos: 240, speed: 8.8 },
    { type: 'car', color: 0xe11d48, axis: 'x', dir: -1, lane: -3.6, pos: 60, speed: 12.2 },
    { type: 'bike', color: 0x0ea5e9, axis: 'x', dir: -1, lane: -3.6, pos: -45, speed: 12.8 },
    { type: 'cycle', color: 0x22c55e, axis: 'x', dir: 1, lane: 5.5, pos: -200, speed: 5.6 },

    // North Bay Long Cable-Stayed Bridge Route (z = -220)
    { type: 'sedan', color: 0x94a3b8, axis: 'x', dir: 1, lane: -216.4, pos: -250, speed: 11.0 },
    { type: 'suv', color: 0xd97706, axis: 'x', dir: 1, lane: -216.4, pos: -70, speed: 11.6 },
    { type: 'bus', color: 0x0f766e, axis: 'x', dir: -1, lane: -223.6, pos: 170, speed: 9.2 },
    { type: 'taxi', color: 0xf5c41f, axis: 'x', dir: -1, lane: -223.6, pos: -20, speed: 10.8 },

    // South Arch Bridge Route (z = +160)
    { type: 'truck', color: 0xfef3c7, axis: 'x', dir: 1, lane: 163.4, pos: -180, speed: 8.5 },
    { type: 'sedan', color: 0x6366f1, axis: 'x', dir: -1, lane: 156.6, pos: 180, speed: 10.6 },
    { type: 'cycle', color: 0xf43f5e, axis: 'x', dir: 1, lane: 165.0, pos: -90, speed: 5.2 },

    // West Riverside Avenue (x = -120)
    { type: 'car', color: 0xec4899, axis: 'z', dir: 1, lane: -123.5, pos: -180, speed: 10.4 },
    { type: 'taxi', color: 0xf5c41f, axis: 'z', dir: -1, lane: -116.5, pos: 120, speed: 10.2 },
    { type: 'bike', color: 0x22d3ee, axis: 'z', dir: 1, lane: -123.5, pos: 30, speed: 11.5 },

    // East Riverside Avenue (x = +120)
    { type: 'suv', color: 0x1e293b, axis: 'z', dir: 1, lane: 116.5, pos: -160, speed: 10.8 },
    { type: 'sedan', color: 0x10b981, axis: 'z', dir: -1, lane: 123.5, pos: 110, speed: 10.4 },
  ];

  aiSpecs.forEach(function (spec) {
    const m = buildModel(spec.type, spec.color);
    const x = spec.axis === 'x' ? spec.pos : spec.lane;
    const z = spec.axis === 'x' ? spec.lane : spec.pos;
    const yaw = spec.axis === 'x' ? (spec.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5) : (spec.dir > 0 ? 0 : Math.PI);
    const y = surfaceY(x, z);
    m.group.position.set(x, y, z);
    m.group.rotation.y = yaw;
    scene.add(m.group);

    RF.aiVehicles.push({
      type: spec.type,
      axis: spec.axis,
      dir: spec.dir,
      lane: spec.lane,
      pos: spec.pos,
      x: x, y: y, z: z,
      yaw: yaw,
      cruiseSpeed: spec.speed,
      speed: spec.speed,
      radius: spec.type === 'bus' ? 1.45 : (spec.type === 'truck' ? 1.35 : (spec.type === 'cycle' ? 0.4 : (spec.type === 'bike' ? 0.5 : 1.02))),
      halfLen: spec.type === 'bus' ? 4.1 : (spec.type === 'truck' ? 3.1 : 2.15),
      minBound: spec.axis === 'x' ? -275 : -245,
      maxBound: spec.axis === 'x' ? 275 : 205,
      mesh: m.group,
      wheels: m.wheels,
    });
  });

  // --------------------------------------------------------------------------
  // 7. SHARED EXACT SOLID CHECK AGAINST ALL VEHICLES (Used by Player in Part 2!)
  // --------------------------------------------------------------------------
  RF.hitAnyVehicle = function (x, z, r, ignoreVehicle) {
    const rad = r || 0.35;
    function checkList(list) {
      for (let i = 0; i < list.length; i++) {
        const v = list[i];
        if (!v || v === ignoreVehicle || v.destroyed) continue;
        const dx = x - v.x;
        const dz = z - v.z;
        const minDist = v.radius + rad;
        if (dx * dx + dz * dz < minDist * minDist) {
          const dist = Math.hypot(dx, dz) || 0.001;
          return { nx: dx / dist, nz: dz / dist, pen: minDist - dist, vehicle: v };
        }
      }
      return null;
    }
    return checkList(RF.vehicles) || checkList(RF.parkedVehicles) || checkList(RF.aiVehicles);
  };

  RF.repairVehicle = function (v) {
    if (!v) return;
    v.hits = 0; v.destroyed = false; v.respawnTimer = 0; v.speed = 0;
    v.bodyMat.color.setHex(v.baseColor);
    v.x = v.spawnX; v.z = v.spawnZ; v.yaw = v.spawnYaw;
    v.y = surfaceY(v.x, v.z); v.pitch = 0; v.roll = 0;
    v.mesh.visible = true;
    v.mesh.position.set(v.x, v.y, v.z);
    v.mesh.rotation.set(0, v.yaw, 0);
  };

  function registerImpact(v, impactSpeed) {
    if (v.hitCooldown > 0 || v.destroyed || impactSpeed < 4.5) return;
    v.hitCooldown = 0.45;
    v.hits = Math.min(v.maxHits, v.hits + 1);
    RF.screenShake = Math.max(RF.screenShake || 0, Math.min(0.55, impactSpeed * 0.02));
    if (RF.sfx && RF.sfx.thud) RF.sfx.thud(impactSpeed / 22);
    spawnSparkBurst(v.x, v.y + 0.8, v.z, 6);

    const ratio = v.hits / v.maxHits;
    const base = new THREE.Color(v.baseColor);
    const scorch = new THREE.Color(0x2a2422);
    v.bodyMat.color.copy(base).lerp(scorch, ratio * 0.5);

    if (v.hits >= v.maxHits) {
      v.destroyed = true;
      v.speed = 0;
      v.respawnTimer = 3.2;
      v.mesh.visible = false;
      triggerExplosion(v);
    }
  }

  // --------------------------------------------------------------------------
  // 8. UPDATE AI TRAFFIC (STOP AT RED LIGHTS, SAFE FOLLOWING, HILL PITCH!)
  // --------------------------------------------------------------------------
  function updateAITraffic(dt) {
    for (let i = 0; i < RF.aiVehicles.length; i++) {
      const a = RF.aiVehicles[i];
      let targetSpeed = a.cruiseSpeed;

      // 1. Check upcoming traffic lights on this lane
      for (let k = 0; k < INTERSECTIONS.length; k++) {
        const inter = INTERSECTIONS[k];
        if (a.axis === 'x' && Math.abs(a.lane - inter.z) < 8) {
          const distAhead = (inter.x - a.pos) * a.dir;
          if (distAhead > 10 && distAhead < 22) {
            const st = RF.getLightState('x', inter.idx);
            if (st === 'RED' || st === 'YELLOW') {
              targetSpeed = 0;
            }
          }
        } else if (a.axis === 'z' && Math.abs(a.lane - inter.x) < 8) {
          const distAhead = (inter.z - a.pos) * a.dir;
          if (distAhead > 10 && distAhead < 22) {
            const st = RF.getLightState('z', inter.idx);
            if (st === 'RED' || st === 'YELLOW') {
              targetSpeed = 0;
            }
          }
        }
      }

      // 2. Keep safe distance behind other AI vehicles in same lane
      for (let j = 0; j < RF.aiVehicles.length; j++) {
        if (i === j) continue;
        const b = RF.aiVehicles[j];
        if (b.axis !== a.axis || b.dir !== a.dir || Math.abs(b.lane - a.lane) > 2.2) continue;
        const gap = (b.pos - a.pos) * a.dir;
        if (gap > 0 && gap < (a.halfLen + b.halfLen + 5.5)) {
          targetSpeed = Math.min(targetSpeed, gap < (a.halfLen + b.halfLen + 2.5) ? 0 : b.speed * 0.85);
        }
      }

      // Smooth braking & acceleration
      const rate = targetSpeed < a.speed ? 12.0 : 5.5;
      a.speed = lerp(a.speed, targetSpeed, Math.min(1, dt * rate));
      a.pos += a.dir * a.speed * dt;

      // Wrap smoothly at ends of road
      if (a.pos > a.maxBound) a.pos = a.minBound;
      if (a.pos < a.minBound) a.pos = a.maxBound;

      a.x = a.axis === 'x' ? a.pos : a.lane;
      a.z = a.axis === 'x' ? a.lane : a.pos;

      // Sample ground/bridge height & gentle pitch tilt
      const fOff = a.dir * 1.4;
      const yF = a.axis === 'x' ? surfaceY(a.x + fOff, a.z) : surfaceY(a.x, a.z + fOff);
      const yB = a.axis === 'x' ? surfaceY(a.x - fOff, a.z) : surfaceY(a.x, a.z - fOff);
      a.y = (yF + yB) * 0.5;
      const pitch = -Math.atan2(yF - yB, 2.8);

      a.mesh.position.set(a.x, a.y, a.z);
      a.mesh.rotation.order = 'YXZ';
      a.mesh.rotation.y = a.yaw;
      a.mesh.rotation.x = clamp(pitch, -0.35, 0.35);

      for (let w = 0; w < a.wheels.length; w++) {
        a.wheels[w].rotation.x += a.speed * dt * 2.2;
      }
    }
  }

  // --------------------------------------------------------------------------
  // 9. MAIN VEHICLE UPDATE
  // --------------------------------------------------------------------------
  RF.updateVehicles = function (dt, activeVehicle, keys) {
    const d = Math.min(0.05, dt || 0.016);
    _sigTime += d;
    updateAITraffic(d);

    for (let i = 0; i < RF.vehicles.length; i++) {
      const v = RF.vehicles[i];
      if (v.hitCooldown > 0) v.hitCooldown -= d;

      if (v.destroyed) {
        v.respawnTimer -= d;
        if (Math.random() < 0.2) spawnSmokeWisp(v.x, v.y + 0.4, v.z, true, Math.random() < 0.35);
        if (v.respawnTimer <= 0) RF.repairVehicle(v);
        continue;
      }

      const isDriven = (v === activeVehicle);
      const cosY = Math.cos(v.yaw);
      const sinY = Math.sin(v.yaw);
      const fAhead = surfaceY(v.x + sinY * 1.6, v.z + cosY * 1.6);
      const bBehind = surfaceY(v.x - sinY * 1.6, v.z - cosY * 1.6);
      const slopeSin = clamp((fAhead - bBehind) / 3.2, -0.55, 0.55);

      if (isDriven && keys) {
        const fwd = (keys['KeyW'] || keys['ArrowUp']) ? 1 : 0;
        const back = (keys['KeyS'] || keys['ArrowDown']) ? 1 : 0;
        const left = (keys['KeyA'] || keys['ArrowLeft']) ? 1 : 0;
        const right = (keys['KeyD'] || keys['ArrowRight']) ? 1 : 0;
        const brake = keys['Space'] ? 1 : 0;
        const boost = (keys['ShiftLeft'] || keys['ShiftRight']) ? 1.3 : 1.0;

        if (fwd) v.speed += v.accel * boost * d;
        if (back) v.speed -= v.accel * 0.78 * d;
        if (brake) v.speed *= Math.max(0, 1 - 6.5 * d);
        if (v.type !== 'plane') v.speed -= slopeSin * 16.5 * d;

        v.speed *= Math.max(0, 1 - 0.65 * d);
        v.speed = clamp(v.speed, -v.maxSpeed * 0.45, v.maxSpeed * boost);

        const steerDir = v.speed >= -0.2 ? 1 : -1;
        const steerRate = (v.type === 'bike' || v.type === 'cycle') ? 2.55 : (v.type === 'tank' ? 1.55 : 2.15);
        const speedFactor = v.type === 'tank' ? 1.0 : clamp(Math.abs(v.speed) / 4.5, 0.15, 1.0);
        if (left) v.yaw += steerRate * speedFactor * steerDir * d;
        if (right) v.yaw -= steerRate * speedFactor * steerDir * d;
      } else {
        v.speed *= Math.max(0, 1 - 2.6 * d);
      }

      const tx = clamp(v.x + Math.sin(v.yaw) * v.speed * d, -660, 660);
      const tz = clamp(v.z + Math.cos(v.yaw) * v.speed * d, -660, 660);

      const isAirborne = (v.type === 'plane' && v.y > surfaceY(tx, tz) + 2.5);
      if (!isAirborne && RF.resolveCircle) {
        const hit = RF.resolveCircle(tx, tz, v.radius, v.y, 1.7);
        if (hit) {
          const imp = Math.abs(v.speed);
          v.x = tx + hit.nx * hit.pen;
          v.z = tz + hit.nz * hit.pen;
          v.speed *= -0.26;
          if (imp > 5.0) registerImpact(v, imp);
        } else {
          v.x = tx; v.z = tz;
        }
      } else {
        v.x = tx; v.z = tz;
      }

      // Check collision against ALL other driveable, parked, and AI traffic vehicles
      if (!isAirborne) {
        const vHit = RF.hitAnyVehicle(v.x, v.z, v.radius, v);
        if (vHit) {
          v.x += vHit.nx * vHit.pen;
          v.z += vHit.nz * vHit.pen;
          const imp = Math.abs(v.speed);
          if (imp > 5.0) registerImpact(v, imp);
          v.speed *= -0.25;
        }
      }

      // 4-wheel bridge-safe hill pitch & roll
      const cX = Math.cos(v.yaw), sX = Math.sin(v.yaw);
      const fl = surfaceY(v.x + sX * v.wheelBase + cX * v.trackWidth, v.z + cX * v.wheelBase - sX * v.trackWidth);
      const fr = surfaceY(v.x + sX * v.wheelBase - cX * v.trackWidth, v.z + cX * v.wheelBase + sX * v.trackWidth);
      const bl = surfaceY(v.x - sX * v.wheelBase + cX * v.trackWidth, v.z - cX * v.wheelBase - sX * v.trackWidth);
      const br = surfaceY(v.x - sX * v.wheelBase - cX * v.trackWidth, v.z - cX * v.wheelBase + sX * v.trackWidth);
      const frontY = (fl + fr) * 0.5, backY = (bl + br) * 0.5;
      const leftY = (fl + bl) * 0.5, rightY = (fr + br) * 0.5;
      const avgY = (frontY + backY) * 0.5;

      if (v.type === 'plane' && isDriven && Math.abs(v.speed) > 22) {
        v.y = Math.min(95, v.y + ((keys && keys['Space']) ? 12 : 4) * d);
      } else if (v.type === 'plane' && v.y > avgY + 0.15) {
        v.y = Math.max(avgY, v.y - 6.5 * d);
      } else {
        v.y = lerp(v.y, avgY, Math.min(1, d * 16));
      }

      v.pitch = lerp(v.pitch, clamp(-Math.atan2(frontY - backY, v.wheelBase * 2), -0.42, 0.42), Math.min(1, d * 12));
      v.roll = lerp(v.roll, clamp(Math.atan2(leftY - rightY, v.trackWidth * 2), -0.32, 0.32), Math.min(1, d * 12));

      v.mesh.position.set(v.x, v.y, v.z);
      v.mesh.rotation.order = 'YXZ';
      v.mesh.rotation.y = v.yaw;
      v.mesh.rotation.x = v.pitch;
      v.mesh.rotation.z = v.roll;

      for (let w = 0; w < v.wheels.length; w++) v.wheels[w].rotation.x += v.speed * d * 2.4;
      if (v.prop) v.prop.rotation.z += (Math.abs(v.speed) + (isDriven ? 18 : 1)) * d * 1.4;

      // Tiny wispy smoke warning (never blocks the camera!)
      if (v.hits >= 4) {
        v.smokeTimer -= d;
        if (v.smokeTimer <= 0) {
          v.smokeTimer = v.hits >= 7 ? 0.16 : 0.34;
          spawnSmokeWisp(v.x + sX * 1.3, v.y + 1.05, v.z + cX * 1.3, v.hits >= 6, v.hits >= 7 && Math.random() < 0.45);
        }
      }
    }

    // Update active particles
    for (let i = RF.fxParticles.length - 1; i >= 0; i--) {
      const p = RF.fxParticles[i];
      p.life -= d;
      if (p.life <= 0) {
        scene.remove(p.mesh);
        RF.fxParticles.splice(i, 1);
        continue;
      }
      p.vy -= (p.grav || 0) * d;
      p.mesh.position.x += p.vx * d;
      p.mesh.position.y += p.vy * d;
      p.mesh.position.z += p.vz * d;
      if (p.rotSpeed) { p.mesh.rotation.x += p.rotSpeed * d; p.mesh.rotation.y += p.rotSpeed * 0.7 * d; }
      if (p.scaleGrow) {
        const s = Math.max(0.05, p.mesh.scale.x + p.scaleGrow * d);
        p.mesh.scale.set(s, s, s);
      }
      if (p.mesh.material && p.mesh.material.transparent) {
        p.mesh.material.opacity = clamp((p.life / p.maxLife) * (p.baseOpacity || 1), 0, 1);
      }
    }

    if (RF.screenShake > 0) RF.screenShake = Math.max(0, RF.screenShake - d * 2.2);
  };

  console.log('[Ridgefront 3D] Traffic Upgrade Part 1 vehicles.js loaded — AI:', RF.aiVehicles.length, 'Parked:', RF.parkedVehicles.length);
})();