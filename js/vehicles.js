// ============================================================================
// Ridgefront 3D — js/vehicles.js (Part 4A of 4: Detailed Sculpted Vehicles,
// Bridge-Safe Driving, 4-Wheel Hill Pitch/Roll Physics, Zero-Gap Exact
// Collision, Vehicle-to-Vehicle Push & 8-9 Hit Massive Blast/Explosion!)
// ============================================================================
(function () {
  'use strict';

  const RF = window.RF = window.RF || {};
  const scene = RF.scene;
  RF.vehicles = [];
  RF.fxParticles = [];
  RF.screenShake = 0;

  function surfaceY(x, z) {
    return (RF.getSurfaceY ? RF.getSurfaceY(x, z) : (RF.baseTerrainY ? RF.baseTerrainY(x, z) : 0.6));
  }
  function clamp(v, a, b) {
    return v < a ? a : (v > b ? b : v);
  }
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // --------------------------------------------------------------------------
  // 1. PARTICLE FX SYSTEM (Sparks, Engine Smoke, Fire, Debris & Shockwave!)
  // --------------------------------------------------------------------------
  const sparkGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
  const debrisGeo = new THREE.BoxGeometry(0.45, 0.3, 0.45);
  const smokeGeo = new THREE.DodecahedronGeometry(0.55, 0);

  function spawnSparkBurst(x, y, z, count) {
    for (let i = 0; i < (count || 10); i++) {
      const m = new THREE.Mesh(
        sparkGeo,
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffd54f : 0xff6f00 })
      );
      m.position.set(x, y, z);
      scene.add(m);
      RF.fxParticles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 14,
        vy: 3 + Math.random() * 8,
        vz: (Math.random() - 0.5) * 14,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        grav: 22,
        scaleGrow: -0.8,
      });
    }
  }

  function spawnSmokePuff(x, y, z, dark, isFire) {
    const color = isFire
      ? (Math.random() > 0.4 ? 0xff6d00 : 0xffeb3b)
      : (dark ? 0x262626 : 0xb0b7be);
    const m = new THREE.Mesh(
      smokeGeo,
      new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: isFire ? 0.85 : 0.52 })
    );
    m.position.set(x + (Math.random() - 0.5) * 0.4, y, z + (Math.random() - 0.5) * 0.4);
    scene.add(m);
    RF.fxParticles.push({
      mesh: m,
      vx: (Math.random() - 0.5) * 1.6,
      vy: isFire ? 3.2 : 2.6 + Math.random() * 1.5,
      vz: (Math.random() - 0.5) * 1.6,
      life: isFire ? 0.35 : 0.95,
      maxLife: isFire ? 0.35 : 0.95,
      grav: -1.5,
      scaleGrow: isFire ? 0.8 : 1.8,
    });
  }

  function triggerExplosion(v) {
    const x = v.x;
    const y = v.y + 1.0;
    const z = v.z;

    RF.screenShake = Math.max(RF.screenShake || 0, 1.35);
    if (RF.sfx && RF.sfx.boom) RF.sfx.boom();

    // Expanding fireball core
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(1.4, 14, 12),
      new THREE.MeshBasicMaterial({ color: 0xff6d00, transparent: true, opacity: 0.95 })
    );
    ball.position.set(x, y, z);
    scene.add(ball);
    RF.fxParticles.push({
      mesh: ball,
      vx: 0, vy: 2.5, vz: 0,
      life: 0.72, maxLife: 0.72,
      grav: 0,
      scaleGrow: 8.5,
    });

    // Expanding shockwave ring on the road
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 1.5, 24),
      new THREE.MeshBasicMaterial({ color: 0xffe082, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, v.y + 0.25, z);
    scene.add(ring);
    RF.fxParticles.push({
      mesh: ring,
      vx: 0, vy: 0.2, vz: 0,
      life: 0.65, maxLife: 0.65,
      grav: 0,
      scaleGrow: 13.0,
    });

    // 22 flying fiery debris chunks
    for (let i = 0; i < 22; i++) {
      const m = new THREE.Mesh(
        debrisGeo,
        new THREE.MeshStandardMaterial({ color: i % 3 === 0 ? 0xff5722 : 0x212121, roughness: 0.8 })
      );
      m.position.set(x, y, z);
      scene.add(m);
      const ang = Math.random() * Math.PI * 2;
      const spd = 6 + Math.random() * 14;
      RF.fxParticles.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 8 + Math.random() * 12,
        vz: Math.sin(ang) * spd,
        life: 1.4 + Math.random() * 0.7,
        maxLife: 2.1,
        grav: 24,
        rotSpeed: 6,
      });
    }

    spawnSparkBurst(x, y, z, 20);
  }

  // --------------------------------------------------------------------------
  // 2. DETAILED SCULPTED VEHICLE MODELS (Car, Bike, Tank, Airplane)
  // --------------------------------------------------------------------------
  function makeWheel(radius, width) {
    const g = new THREE.Group();
    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, width, 14),
      new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.88 })
    );
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.03, 10),
      new THREE.MeshStandardMaterial({ color: 0xcbd4de, metalness: 0.82, roughness: 0.25 })
    );
    rim.rotation.z = Math.PI / 2;
    g.add(tire, rim);
    return g;
  }

  function createSportsCarModel(colorHex) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex || 0xd92626, roughness: 0.26, metalness: 0.58 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1b2b3b, roughness: 0.12, metalness: 0.85, transparent: true, opacity: 0.84 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1f242b, roughness: 0.5, metalness: 0.6 });

    // Lower sculpted chassis
    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.56, 4.4), bodyMat);
    lower.position.y = 0.62;
    lower.castShadow = true;
    g.add(lower);

    // Aerodynamic upper cabin
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.54, 2.05), bodyMat);
    cabin.position.set(0, 1.12, -0.2);
    cabin.castShadow = true;
    g.add(cabin);

    // Front windshield & rear window
    const windF = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.44, 0.08), glassMat);
    windF.position.set(0, 1.1, 0.84);
    windF.rotation.x = -0.32;
    const windB = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.42, 0.08), glassMat);
    windB.position.set(0, 1.1, -1.24);
    windB.rotation.x = 0.35;
    g.add(windF, windB);

    // Side mirrors
    [-1.08, 1.08].forEach(function (sx) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.18), trimMat);
      m.position.set(sx, 0.96, 0.58);
      g.add(m);
    });

    // Rear GT spoiler wing
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.1, 0.42), trimMat);
    wing.position.set(0, 1.16, -2.02);
    [-0.65, 0.65].forEach(function (sx) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.22), trimMat);
      st.position.set(sx, 1.0, -1.96);
      g.add(st);
    });
    g.add(wing);

    // Glowing headlights & taillights
    [-0.68, 0.68].forEach(function (sx) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.08), new THREE.MeshBasicMaterial({ color: 0xfff8d6 }));
      hl.position.set(sx, 0.66, 2.21);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), new THREE.MeshBasicMaterial({ color: 0xff2626 }));
      tl.position.set(sx, 0.68, -2.21);
      g.add(hl, tl);
    });

    // 4 wheels
    const wheels = [];
    [[-1.02, 1.38], [1.02, 1.38], [-1.02, -1.38], [1.02, -1.38]].forEach(function (p) {
      const w = makeWheel(0.38, 0.3);
      w.position.set(p[0], 0.38, p[1]);
      g.add(w);
      wheels.push(w);
    });

    return { group: g, wheels: wheels, bodyMat: bodyMat, baseColor: colorHex || 0xd92626 };
  }

  function createStreetBikeModel(colorHex) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex || 0x1e88e5, roughness: 0.3, metalness: 0.6 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x22272e, roughness: 0.5, metalness: 0.7 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 1.45), bodyMat);
    body.position.set(0, 0.78, 0.0);
    body.castShadow = true;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.75), frameMat);
    seat.position.set(0, 1.0, -0.35);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.08), frameMat);
    bar.position.set(0, 1.15, 0.58);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfff8d6 }));
    hl.position.set(0, 0.98, 0.85);
    g.add(body, seat, bar, hl);

    const wF = makeWheel(0.35, 0.18); wF.position.set(0, 0.35, 0.86);
    const wB = makeWheel(0.35, 0.2); wB.position.set(0, 0.35, -0.82);
    g.add(wF, wB);
    return { group: g, wheels: [wF, wB], bodyMat: bodyMat, baseColor: colorHex || 0x1e88e5 };
  }

  function createTankModel() {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x4b5d40, roughness: 0.78, metalness: 0.3 });
    const treadMat = new THREE.MeshStandardMaterial({ color: 0x202421, roughness: 0.9 });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.1, 4.8), bodyMat);
    hull.position.y = 0.88;
    hull.castShadow = true;
    const tL = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.92, 4.9), treadMat);
    tL.position.set(-1.35, 0.46, 0);
    const tR = tL.clone(); tR.position.x = 1.35;
    const turret = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.78, 2.2), bodyMat);
    turret.position.set(0, 1.75, -0.1);
    turret.castShadow = true;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.6, 10), treadMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 1.78, 2.25);
    g.add(hull, tL, tR, turret, barrel);
    return { group: g, wheels: [], bodyMat: bodyMat, baseColor: 0x4b5d40 };
  }

  function createAirplaneModel() {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.35, metalness: 0.4 });
    const wingMat = new THREE.MeshStandardMaterial({ color: 0x1f6feb, roughness: 0.4, metalness: 0.3 });

    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.42, 6.4, 12), bodyMat);
    fuse.rotation.x = Math.PI / 2;
    fuse.position.y = 1.2;
    fuse.castShadow = true;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.18, 1.65), wingMat);
    wing.position.set(0, 1.48, 0.3);
    wing.castShadow = true;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 0.9), wingMat);
    tail.position.set(0, 1.35, -2.85);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 1.1), wingMat);
    fin.position.set(0, 2.0, -2.75);
    const prop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.08), new THREE.MeshStandardMaterial({ color: 0x222 }));
    prop.position.set(0, 1.2, 3.3);
    g.add(fuse, wing, tail, fin, prop);
    return { group: g, wheels: [], prop: prop, bodyMat: bodyMat, baseColor: 0xf4f7fb };
  }

  // --------------------------------------------------------------------------
  // 3. SPAWN FLEET (Exact tight collision radii — NO phantom gap!)
  // --------------------------------------------------------------------------
  function addVehicle(def) {
    let model;
    if (def.type === 'bike') model = createStreetBikeModel(def.color);
    else if (def.type === 'tank') model = createTankModel();
    else if (def.type === 'plane') model = createAirplaneModel();
    else model = createSportsCarModel(def.color);

    const y = surfaceY(def.x, def.z);
    model.group.position.set(def.x, y, def.z);
    model.group.rotation.y = def.yaw || 0;
    scene.add(model.group);

    const v = {
      name: def.name,
      type: def.type,
      x: def.x,
      y: y,
      z: def.z,
      spawnX: def.x,
      spawnZ: def.z,
      spawnYaw: def.yaw || 0,
      yaw: def.yaw || 0,
      pitch: 0,
      roll: 0,
      speed: 0,
      maxSpeed: def.maxSpeed || 36,
      accel: def.accel || 24,
      radius: def.radius || 1.15,      // EXACT tight half-width radius (zero phantom gap!)
      wheelBase: def.wheelBase || 1.45,
      trackWidth: def.trackWidth || 0.92,
      hits: 0,
      maxHits: 9,                      // Blasts on hit #9 (8-9 hits!)
      hitCooldown: 0,
      destroyed: false,
      respawnTimer: 0,
      smokeTimer: 0,
      mesh: model.group,
      wheels: model.wheels,
      prop: model.prop,
      bodyMat: model.bodyMat,
      baseColor: model.baseColor,
    };
    RF.vehicles.push(v);
    return v;
  }

  // Spawn right near the player on the main road!
  addVehicle({ name: 'Sports Car', type: 'car', x: -102, z: 3, yaw: Math.PI * 0.5, color: 0xd92626, maxSpeed: 38, accel: 26, radius: 1.02 });
  addVehicle({ name: 'Street Bike', type: 'bike', x: -112, z: -4, yaw: Math.PI * 0.5, color: 0x1e88e5, maxSpeed: 42, accel: 32, radius: 0.48, wheelBase: 0.85, trackWidth: 0.3 });
  addVehicle({ name: 'Metro Coupe', type: 'car', x: -162, z: 4, yaw: -Math.PI * 0.5, color: 0xf59e0b, maxSpeed: 36, accel: 24, radius: 1.02 });
  addVehicle({ name: 'Harbor GT', type: 'car', x: 146, z: 3, yaw: -Math.PI * 0.5, color: 0x10b981, maxSpeed: 38, accel: 25, radius: 1.02 });
  addVehicle({ name: 'Crestview EV', type: 'car', x: -158, z: -222, yaw: Math.PI * 0.5, color: 0x2dd4bf, maxSpeed: 40, accel: 28, radius: 1.02 });
  addVehicle({ name: 'Armored Tank', type: 'tank', x: 248, z: 162, yaw: -Math.PI * 0.5, maxSpeed: 18, accel: 12, radius: 1.45, wheelBase: 1.8, trackWidth: 1.15 });
  addVehicle({ name: 'SkyProp Plane', type: 'plane', x: 285, z: 185, yaw: 0, maxSpeed: 54, accel: 26, radius: 1.4 });

  // --------------------------------------------------------------------------
  // 4. REPAIR / RESPAWN HELPER
  // --------------------------------------------------------------------------
  RF.repairVehicle = function (v) {
    if (!v) return;
    v.hits = 0;
    v.destroyed = false;
    v.respawnTimer = 0;
    v.speed = 0;
    v.bodyMat.color.setHex(v.baseColor);
    v.x = v.spawnX;
    v.z = v.spawnZ;
    v.yaw = v.spawnYaw;
    v.y = surfaceY(v.x, v.z);
    v.pitch = 0;
    v.roll = 0;
    v.mesh.visible = true;
    v.mesh.position.set(v.x, v.y, v.z);
    v.mesh.rotation.set(0, v.yaw, 0);
  };

  function registerImpact(v, impactSpeed) {
    if (v.hitCooldown > 0 || v.destroyed || impactSpeed < 4.5) return;
    v.hitCooldown = 0.45;
    v.hits = Math.min(v.maxHits, v.hits + 1);
    RF.screenShake = Math.max(RF.screenShake || 0, Math.min(0.65, impactSpeed * 0.025));
    if (RF.sfx && RF.sfx.thud) RF.sfx.thud(impactSpeed / 22);
    spawnSparkBurst(v.x, v.y + 0.9, v.z, 8 + Math.min(12, Math.floor(impactSpeed * 0.4)));

    // Scorch tint as damage builds up
    const ratio = v.hits / v.maxHits;
    const base = new THREE.Color(v.baseColor);
    const scorch = new THREE.Color(0x2a2422);
    v.bodyMat.color.copy(base).lerp(scorch, ratio * 0.55);

    if (v.hits >= v.maxHits) {
      v.destroyed = true;
      v.speed = 0;
      v.respawnTimer = 3.2;
      v.mesh.visible = false;
      triggerExplosion(v);
    }
  }

  // --------------------------------------------------------------------------
  // 5. MAIN VEHICLE PHYSICS UPDATE (4-WHEEL HILL PITCH/ROLL + BRIDGE SAFE!)
  // --------------------------------------------------------------------------
  RF.updateVehicles = function (dt, activeVehicle, keys) {
    const d = Math.min(0.05, dt || 0.016);

    for (let i = 0; i < RF.vehicles.length; i++) {
      const v = RF.vehicles[i];

      if (v.hitCooldown > 0) v.hitCooldown -= d;

      // Handle destroyed blast respawn countdown
      if (v.destroyed) {
        v.respawnTimer -= d;
        if (Math.random() < 0.35) spawnSmokePuff(v.x, v.y + 0.4, v.z, true, Math.random() < 0.45);
        if (v.respawnTimer <= 0) RF.repairVehicle(v);
        continue;
      }

      const isDriven = (v === activeVehicle);
      const cosY = Math.cos(v.yaw);
      const sinY = Math.sin(v.yaw);

      // Compute slope gravity along vehicle forward axis (REAL hill feel!)
      const fAhead = surfaceY(v.x + sinY * 1.6, v.z + cosY * 1.6);
      const bBehind = surfaceY(v.x - sinY * 1.6, v.z - cosY * 1.6);
      const slopeSin = clamp((fAhead - bBehind) / 3.2, -0.55, 0.55);

      if (isDriven && keys) {
        const fwd = (keys['KeyW'] || keys['ArrowUp']) ? 1 : 0;
        const back = (keys['KeyS'] || keys['ArrowDown']) ? 1 : 0;
        const left = (keys['KeyA'] || keys['ArrowLeft']) ? 1 : 0;
        const right = (keys['KeyD'] || keys['ArrowRight']) ? 1 : 0;
        const brake = keys['Space'] ? 1 : 0;
        const boost = (keys['ShiftLeft'] || keys['ShiftRight']) ? 1.32 : 1.0;

        if (fwd) v.speed += v.accel * boost * d;
        if (back) v.speed -= v.accel * 0.78 * d;
        if (brake) v.speed *= Math.max(0, 1 - 6.5 * d);

        // Apply natural hill gravity (slower uphill, faster downhill!)
        if (v.type !== 'plane') {
          v.speed -= slopeSin * 16.5 * d;
        }

        v.speed *= Math.max(0, 1 - 0.65 * d);
        v.speed = clamp(v.speed, -v.maxSpeed * 0.45, v.maxSpeed * boost);

        const steerDir = v.speed >= -0.2 ? 1 : -1;
        const steerRate = v.type === 'bike' ? 2.55 : (v.type === 'tank' ? 1.55 : 2.15);
        const speedFactor = v.type === 'tank' ? 1.0 : clamp(Math.abs(v.speed) / 4.5, 0.15, 1.0);
        if (left) v.yaw += steerRate * speedFactor * steerDir * d;
        if (right) v.yaw -= steerRate * speedFactor * steerDir * d;
      } else {
        // Gentle rolling stop when unoccupied
        v.speed *= Math.max(0, 1 - 2.6 * d);
      }

      // Advance position
      const nx = v.x + Math.sin(v.yaw) * v.speed * d;
      const nz = v.z + Math.cos(v.yaw) * v.speed * d;

      // Keep inside world bounds
      const bound = (RF.WORLD_SIZE ? RF.WORLD_SIZE * 0.5 - 12 : 660);
      const tx = clamp(nx, -bound, bound);
      const tz = clamp(nz, -bound, bound);

      // EXACT tight collision check against buildings, walls, trees, poles, rails!
      const isAirborne = (v.type === 'plane' && v.y > surfaceY(tx, tz) + 2.5);
      if (!isAirborne && RF.resolveCircle) {
        const hit = RF.resolveCircle(tx, tz, v.radius, v.y, 1.7);
        if (hit) {
          const impactSpd = Math.abs(v.speed);
          v.x = tx + hit.nx * hit.pen;
          v.z = tz + hit.nz * hit.pen;
          v.speed *= -0.28;
          if (impactSpd > 5.0) registerImpact(v, impactSpd);
        } else {
          v.x = tx;
          v.z = tz;
        }
      } else {
        v.x = tx;
        v.z = tz;
      }

      // Vehicle-to-vehicle tight collision push & bounce
      for (let j = i + 1; j < RF.vehicles.length; j++) {
        const o = RF.vehicles[j];
        if (o.destroyed) continue;
        const dx = v.x - o.x;
        const dz = v.z - o.z;
        const dist = Math.hypot(dx, dz) || 0.001;
        const minDist = v.radius + o.radius;
        if (dist < minDist) {
          const nx2 = dx / dist;
          const nz2 = dz / dist;
          const overlap = (minDist - dist) * 0.5;
          v.x += nx2 * overlap; v.z += nz2 * overlap;
          o.x -= nx2 * overlap; o.z -= nz2 * overlap;
          const relSpd = Math.abs(v.speed) + Math.abs(o.speed);
          if (relSpd > 5.5) {
            registerImpact(v, relSpd * 0.7);
            registerImpact(o, relSpd * 0.7);
          }
          v.speed *= -0.25;
          o.speed *= -0.25;
        }
      }

      // Bridge-safe ground elevation & 4-WHEEL HILL PITCH + ROLL!
      const cX = Math.cos(v.yaw);
      const sX = Math.sin(v.yaw);
      const fl = surfaceY(v.x + sX * v.wheelBase + cX * v.trackWidth, v.z + cX * v.wheelBase - sX * v.trackWidth);
      const fr = surfaceY(v.x + sX * v.wheelBase - cX * v.trackWidth, v.z + cX * v.wheelBase + sX * v.trackWidth);
      const bl = surfaceY(v.x - sX * v.wheelBase + cX * v.trackWidth, v.z - cX * v.wheelBase - sX * v.trackWidth);
      const br = surfaceY(v.x - sX * v.wheelBase - cX * v.trackWidth, v.z - cX * v.wheelBase + sX * v.trackWidth);

      const frontY = (fl + fr) * 0.5;
      const backY = (bl + br) * 0.5;
      const leftY = (fl + bl) * 0.5;
      const rightY = (fr + br) * 0.5;
      const avgY = (frontY + backY) * 0.5;

      // Airplane smooth takeoff when fast enough!
      if (v.type === 'plane' && isDriven && Math.abs(v.speed) > 22) {
        const climb = (keys && keys['Space']) ? 12 : 4;
        v.y = Math.min(95, v.y + climb * d);
      } else if (v.type === 'plane' && v.y > avgY + 0.15) {
        v.y = Math.max(avgY, v.y - 6.5 * d);
      } else {
        v.y = lerp(v.y, avgY, Math.min(1, d * 16));
      }

      const targetPitch = -Math.atan2(frontY - backY, v.wheelBase * 2);
      const targetRoll = Math.atan2(leftY - rightY, v.trackWidth * 2);
      v.pitch = lerp(v.pitch, clamp(targetPitch, -0.42, 0.42), Math.min(1, d * 12));
      v.roll = lerp(v.roll, clamp(targetRoll, -0.32, 0.32), Math.min(1, d * 12));

      v.mesh.position.set(v.x, v.y, v.z);
      v.mesh.rotation.order = 'YXZ';
      v.mesh.rotation.y = v.yaw;
      v.mesh.rotation.x = v.pitch;
      v.mesh.rotation.z = v.roll;

      // Spin wheels / propeller
      if (v.wheels && v.wheels.length) {
        for (let w = 0; w < v.wheels.length; w++) {
          v.wheels[w].rotation.x += v.speed * d * 2.4;
        }
      }
      if (v.prop) {
        v.prop.rotation.z += (Math.abs(v.speed) + (isDriven ? 18 : 1)) * d * 1.4;
      }

      // Progressive engine smoke & flame warning (hits 3..8!)
      if (v.hits >= 3) {
        v.smokeTimer -= d;
        if (v.smokeTimer <= 0) {
          v.smokeTimer = v.hits >= 6 ? 0.08 : 0.22;
          const hoodX = v.x + sX * 1.4;
          const hoodZ = v.z + cX * 1.4;
          spawnSmokePuff(hoodX, v.y + 1.15, hoodZ, v.hits >= 5, v.hits >= 7 && Math.random() < 0.55);
        }
      }
    }

    // Update active particles (sparks, smoke, fire, debris, shockwave)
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
      if (p.rotSpeed) {
        p.mesh.rotation.x += p.rotSpeed * d;
        p.mesh.rotation.y += p.rotSpeed * 0.7 * d;
      }
      if (p.scaleGrow) {
        const s = Math.max(0.05, p.mesh.scale.x + p.scaleGrow * d);
        p.mesh.scale.set(s, s, s);
      }
      if (p.mesh.material && p.mesh.material.transparent) {
        p.mesh.material.opacity = clamp(p.life / p.maxLife, 0, 1);
      }
    }

    if (RF.screenShake > 0) {
      RF.screenShake = Math.max(0, RF.screenShake - d * 2.2);
    }
  };

  console.log('[Ridgefront 3D] Part 4A vehicles.js loaded — vehicles:', RF.vehicles.length);
})();