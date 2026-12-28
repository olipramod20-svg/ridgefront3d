/* ============================================================================
 * RIDGEFRONT 3D — js/world.js
 * Realism v6 — Part 2 of 3
 * ============================================================================ */

(function () {
  'use strict';

  const RF = (window.RF = window.RF || {});
  RF.WORLD_BUILD = 'REALISM-V6-P2';
  RF.WORLD_SIZE = 1800;

  const ROAD_Y = 0.82;
  const RIVER_HALF_W = 36;
  const BASE = { minX: 278, maxX: 474, minZ: 112, maxZ: 338, cx: 376, cz: 225 };

  function createRng(seed) {
    let s = (seed >>> 0) || 4242;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v, min, max) { return v < min ? min : v > max ? max : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sfxPlay(name) { try { if (RF.sfx && typeof RF.sfx[name] === 'function') RF.sfx[name](); } catch (_) {} }
  function getPlayerPos() {
    if (RF.player && RF.player.position) return RF.player.position;
    if (RF.player && RF.player.mesh && RF.player.mesh.position) return RF.player.mesh.position;
    if (RF.camera && RF.camera.position) return RF.camera.position;
    return null;
  }

  const decks = [], colliders = [];
  RF.registerDeck = function registerDeck(def) {
    if (!def) return;
    decks.push({
      minX: Math.min(def.minX, def.maxX), maxX: Math.max(def.minX, def.maxX),
      minZ: Math.min(def.minZ, def.maxZ), maxZ: Math.max(def.minZ, def.maxZ),
      y: typeof def.y === 'number' ? def.y : ROAD_Y, label: def.label || 'deck'
    });
  };
  RF.getDeckY = function getDeckY(x, z) {
    let best = -Infinity;
    for (let i = 0; i < decks.length; i++) {
      const d = decks[i];
      if (x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ && d.y > best) best = d.y;
    }
    return best === -Infinity ? null : best;
  };

  function inRoadCorridor(x, z, pad) {
    const p = pad || 0;
    if (Math.abs(z) <= 10.5 + p && Math.abs(x) <= 460 + p) return true;
    if (Math.abs(z + 220) <= 9.5 + p && Math.abs(x) <= 385 + p) return true;
    if (Math.abs(z - 160) <= 9.5 + p && x >= -360 - p && x <= 290 + p) return true;
    if (Math.abs(x + 120) <= 9.5 + p && z >= -335 - p && z <= 275 + p) return true;
    if (Math.abs(x - 120) <= 9.5 + p && z >= -335 - p && z <= 275 + p) return true;
    if (Math.abs(z + 110) <= 8.5 + p && ((x >= -265 - p && x <= -110 + p) || (x >= 110 - p && x <= 265 + p))) return true;
    if (Math.abs(x - 376) <= 8.5 + p && z >= -10 - p && z <= 122 + p) return true;
    return false;
  }
  function inAirportBase(x, z, pad) { const p = pad || 0; return x >= BASE.minX - p && x <= BASE.maxX + p && z >= BASE.minZ - p && z <= BASE.maxZ + p; }
  function inFlowerGarden(x, z, pad) { const p = pad || 0; return Math.abs(x + 295) <= 43 + p && Math.abs(z - 155) <= 34 + p; }
  function inFlatDistrict(x, z) {
    if (inRoadCorridor(x, z, 10) || inAirportBase(x, z, 16) || inFlowerGarden(x, z, 12)) return true;
    if (x >= -265 && x <= -118 && z >= -128 && z <= 14) return true;
    if (x >= 118 && x <= 265 && z >= -128 && z <= 14) return true;
    if (x >= -268 && x <= -122 && z >= -316 && z <= -214) return true;
    if (x >= -245 && x <= -126 && z >= 134 && z <= 258) return true;
    return false;
  }

  RF.baseTerrainY = function baseTerrainY(x, z) {
    const absX = Math.abs(x);
    if (absX < RIVER_HALF_W + 18) {
      if (absX <= RIVER_HALF_W) return -4.2;
      const t = clamp((absX - RIVER_HALF_W) / 18, 0, 1);
      return lerp(-4.2, 0.0, t * t);
    }
    if (inFlatDistrict(x, z)) return 0.0;
    const dCenter = Math.hypot(x, z);
    const hillMask = clamp((dCenter - 190) / 180, 0, 1);
    const h1 = Math.sin(x * 0.011) * Math.cos(z * 0.011) * 7.5;
    const h2 = Math.sin(x * 0.023 + 1.4) * Math.sin(z * 0.019 - 0.8) * 3.2;
    const outerRim = dCenter > 470 ? Math.pow((dCenter - 470) / 210, 1.55) * 42 : 0;
    return Math.max(0, (h1 + h2 + 4.5) * hillMask * 0.45 + outerRim);
  };

  RF.getSurfaceY = function getSurfaceY(x, z) {
    const deck = RF.getDeckY(x, z), base = RF.baseTerrainY(x, z);
    if (deck !== null) return Math.max(deck, base);
    if (inRoadCorridor(x, z, 0.2) && Math.abs(x) >= RIVER_HALF_W - 2) return Math.max(base, ROAD_Y);
    return base;
  };
  RF.terrainY = RF.getSurfaceY; RF.groundY = RF.getSurfaceY; RF.getHeight = RF.getSurfaceY;

  RF.solidBox = function solidBox(x, z, w, d, minY, maxY, kind, label) {
    colliders.push({ type: 'box', x, z, hw: w * 0.5, hd: d * 0.5, minY: minY !== undefined ? minY : -10, maxY: maxY !== undefined ? maxY : 50, kind: kind || 'wall', label: label || '' });
  };
  RF.solidCyl = function solidCyl(x, z, r, minY, maxY, kind, label) {
    colliders.push({ type: 'cyl', x, z, r, minY: minY !== undefined ? minY : -10, maxY: maxY !== undefined ? maxY : 50, kind: kind || 'pillar', label: label || '' });
  };
  RF.hitCollider = function hitCollider(x, z, r, y, h) {
    const rad = r || 0.4, py = y || 0, ph = h || 1.7;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (py + ph <= c.minY || py >= c.maxY) continue;
      if (c.type === 'cyl') { if (Math.hypot(x - c.x, z - c.z) < c.r + rad) return c; }
      else if (Math.abs(x - c.x) < c.hw + rad && Math.abs(z - c.z) < c.hd + rad) return c;
    }
    return null;
  };
  RF.resolveCircle = function resolveCircle(x, z, r, y, h) {
    let cx = x, cz = z, hit = false;
    const rad = r || 0.4, py = y || 0, ph = h || 1.7;
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        if (py + ph <= c.minY || py >= c.maxY) continue;
        if (c.type === 'cyl') {
          const dx = cx - c.x, dz = cz - c.z, dist = Math.hypot(dx, dz) || 0.0001, minD = c.r + rad;
          if (dist < minD) { const push = minD - dist; cx += (dx / dist) * push; cz += (dz / dist) * push; hit = true; }
        } else {
          const dx = cx - c.x, dz = cz - c.z, ox = c.hw + rad - Math.abs(dx), oz = c.hd + rad - Math.abs(dz);
          if (ox > 0 && oz > 0) { hit = true; if (ox < oz) cx += dx >= 0 ? ox : -ox; else cz += dz >= 0 ? oz : -oz; }
        }
      }
    }
    return { x: cx, z: cz, hit };
  };

  const INTERSECTIONS = [
    { x: -120, z: 0, idx: 0 }, { x: 120, z: 0, idx: 1 }, { x: 376, z: 0, idx: 2 },
    { x: -120, z: -110, idx: 3 }, { x: 120, z: -110, idx: 4 }, { x: -120, z: -220, idx: 5 },
    { x: 120, z: -220, idx: 6 }, { x: -120, z: 160, idx: 7 }, { x: 120, z: 160, idx: 8 }
  ];
  const signalRefs = [], gateBarriers = [], beacons = [], approachLights = [];
  let radarDish = null, fountainSpray = null, waterMesh = null, windsockMesh = null, worldBuilt = false;

  RF.getLightState = function getLightState(axis, idx) {
    const t = ((performance.now() * 0.001) + (idx || 0) * 1.7) % 14;
    if (axis === 'x') return t < 5.5 ? 'green' : t < 7.0 ? 'yellow' : 'red';
    return (t >= 7.0 && t < 12.5) ? 'green' : t >= 12.5 ? 'yellow' : 'red';
  };

  const matCache = {};
  function getMat(key, factory) { if (!matCache[key]) matCache[key] = factory(); return matCache[key]; }

  function makeAsphaltTex(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#252932'; ctx.fillRect(0, 0, w, h);
    const rng = createRng(88);
    for (let i = 0; i < 600; i++) { const g = Math.floor(28 + rng() * 30); ctx.fillStyle = `rgb(${g},${g + 2},${g + 6})`; ctx.fillRect(rng() * w, rng() * h, 2, 2); }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; return tex;
  }

  function buildTerrainAndWater() {
    const size = 1400, segs = 112;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, colors = new Float32Array(pos.count * 3), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vz = pos.getZ(i), vy = RF.baseTerrainY(vx, vz); pos.setY(i, vy);
      if (vy < -0.5) c.setHex(0x3a4942); else if (Math.abs(vx) < RIVER_HALF_W + 10) c.setHex(0x6e6550);
      else if (vy > 18) c.setHex(0x4b5563); else if (vy > 7) c.setHex(0x3f6234); else c.setHex(0x2d5a27);
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3)); geo.computeVertexNormals();
    const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.02 }));
    terrain.receiveShadow = true; RF.scene.add(terrain);

    const waterGeo = new THREE.PlaneGeometry(RIVER_HALF_W * 2 + 12, size, 8, 24); waterGeo.rotateX(-Math.PI / 2);
    waterMesh = new THREE.Mesh(waterGeo, new THREE.MeshStandardMaterial({ color: '#1e6091', roughness: 0.16, metalness: 0.62, transparent: true, opacity: 0.86 }));
    waterMesh.position.y = -0.85; RF.scene.add(waterMesh);
  }

  function addRoadStrip(x1, z1, x2, z2, width, hasCenterDouble) {
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz), cx = (x1 + x2) * 0.5, cz = (z1 + z2) * 0.5;
    const isEW = Math.abs(dx) >= Math.abs(dz), w = isEW ? len : width, d = isEW ? width : len;
    const road = new THREE.Mesh(new THREE.BoxGeometry(w, 0.36, d), getMat('asphalt', () => new THREE.MeshStandardMaterial({ map: makeAsphaltTex(128, 128), roughness: 0.88, metalness: 0.05 })));
    road.position.set(cx, ROAD_Y - 0.18, cz); road.receiveShadow = true; RF.scene.add(road);

    const lineMat = getMat('white_line', () => new THREE.MeshBasicMaterial({ color: '#e2e8f0' }));
    const yellowMat = getMat('yellow_line', () => new THREE.MeshBasicMaterial({ color: '#facc15' }));
    for (const s of [-1, 1]) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(isEW ? len : 0.24, 0.02, isEW ? 0.24 : len), lineMat);
      sh.position.set(isEW ? cx : cx + s * (width * 0.5 - 0.65), ROAD_Y + 0.015, isEW ? cz + s * (width * 0.5 - 0.65) : cz);
      RF.scene.add(sh);
    }
    if (hasCenterDouble) {
      for (const s of [-0.26, 0.26]) {
        const yLine = new THREE.Mesh(new THREE.BoxGeometry(isEW ? len : 0.18, 0.02, isEW ? 0.18 : len), yellowMat);
        yLine.position.set(isEW ? cx : cx + s, ROAD_Y + 0.018, isEW ? cz + s : cz); RF.scene.add(yLine);
      }
    } else {
      const dashCount = Math.floor(len / 9);
      for (let i = 0; i < dashCount; i++) {
        const t = (i + 0.5) / dashCount;
        const dm = new THREE.Mesh(new THREE.BoxGeometry(isEW ? 4.2 : 0.2, 0.02, isEW ? 0.2 : 4.2), yellowMat);
        dm.position.set(lerp(x1, x2, t), ROAD_Y + 0.018, lerp(z1, z2, t)); RF.scene.add(dm);
      }
    }
    RF.registerDeck({ minX: cx - w * 0.5, maxX: cx + w * 0.5, minZ: cz - d * 0.5, maxZ: cz + d * 0.5, y: ROAD_Y });
  }

  function buildRoadsAndIntersections() {
    addRoadStrip(-460, 0, 460, 0, 18, true);
    addRoadStrip(-380, -220, 380, -220, 16, true);
    addRoadStrip(-350, 160, 286, 160, 16, true);
    addRoadStrip(-120, -330, -120, 270, 16, true);
    addRoadStrip(120, -330, 120, 270, 16, true);
    addRoadStrip(-260, -110, -120, -110, 14, false);
    addRoadStrip(120, -110, 260, -110, 14, false);
    addRoadStrip(376, 0, 376, 118, 14, true);

    const lotMat = getMat('lot_mat', () => new THREE.MeshStandardMaterial({ color: '#323844', roughness: 0.9 }));
    const whiteMat = getMat('white_line', () => new THREE.MeshBasicMaterial({ color: '#e2e8f0' }));
    [{ x: -201, z: -24, w: 28, d: 18 }, { x: 201, z: -24, w: 28, d: 18 }, { x: -201, z: -238, w: 28, d: 16 }].forEach(l => {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(l.w, 0.2, l.d), lotMat); pad.position.set(l.x, ROAD_Y - 0.12, l.z); pad.receiveShadow = true; RF.scene.add(pad);
      for (let ox = -l.w * 0.4; ox <= l.w * 0.4; ox += 5) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 5.2), whiteMat); stripe.position.set(l.x + ox, ROAD_Y + 0.015, l.z); RF.scene.add(stripe);
      }
    });

    const poleMat = getMat('pole_dark', () => new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.7 }));
    const housingGeo = new THREE.BoxGeometry(0.72, 1.85, 0.62);
    INTERSECTIONS.forEach(inter => {
      for (let k = -6; k <= 6; k += 2.2) {
        const z1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.02, 0.72), whiteMat); z1.position.set(inter.x + 10.5, ROAD_Y + 0.02, inter.z + k);
        const z2 = z1.clone(); z2.position.x = inter.x - 10.5;
        const z3 = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.02, 3.2), whiteMat); z3.position.set(inter.x + k, ROAD_Y + 0.02, inter.z + 10.5);
        const z4 = z3.clone(); z4.position.z = inter.z - 10.5;
        RF.scene.add(z1, z2, z3, z4);
      }
      [{ cx: inter.x + 11.2, cz: inter.z + 11.2, axis: 'x' }, { cx: inter.x - 11.2, cz: inter.z - 11.2, axis: 'z' }].forEach(c => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 7.2, 8), poleMat); pole.position.set(c.cx, ROAD_Y + 3.6, c.cz); RF.scene.add(pole);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(c.axis === 'x' ? 4.8 : 0.22, 0.22, c.axis === 'x' ? 0.22 : 4.8), poleMat);
        arm.position.set(c.cx + (c.axis === 'x' ? -2.2 : 0), ROAD_Y + 6.9, c.cz + (c.axis === 'z' ? 2.2 : 0)); RF.scene.add(arm);
        const box = new THREE.Mesh(housingGeo, poleMat); box.position.set(c.cx + (c.axis === 'x' ? -4.2 : 0), ROAD_Y + 6.0, c.cz + (c.axis === 'z' ? 4.2 : 0)); RF.scene.add(box);
        const redM = new THREE.MeshBasicMaterial({ color: '#ef4444' }), yelM = new THREE.MeshBasicMaterial({ color: '#facc15' }), grnM = new THREE.MeshBasicMaterial({ color: '#22c55e' });
        [0.54, 0, -0.54].forEach((oy, li) => {
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), [redM, yelM, grnM][li]);
          bulb.position.set(box.position.x + (c.axis === 'z' ? 0.32 : 0), box.position.y + oy, box.position.z + (c.axis === 'x' ? 0.32 : 0)); RF.scene.add(bulb);
        });
        signalRefs.push({ idx: inter.idx, axis: c.axis, redM, yelM, grnM });
      });
    });
  }

  function buildBridges() {
    const steelMat = getMat('bridge_steel', () => new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.38, metalness: 0.58 }));
    const cableMat = getMat('bridge_cable', () => new THREE.MeshBasicMaterial({ color: '#f1f5f9' }));
    const redArchMat = getMat('bridge_arch', () => new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.36, metalness: 0.45 }));

    [-26, 26].forEach(px => {
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 34, 2.8), steelMat); p1.position.set(px, 14, -9.8);
      const p2 = p1.clone(); p2.position.z = 9.8;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 22), steelMat); beam.position.set(px, 28, 0);
      RF.scene.add(p1, p2, beam);
      for (let i = 1; i <= 5; i++) for (const s of [-1, 1]) for (const sz of [-9.4, 9.4]) {
        RF.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(px, 26 - i * 1.4, sz), new THREE.Vector3(px + s * i * 5.2, ROAD_Y + 0.5, sz)]), cableMat));
      }
    });
    [-30, 30].forEach(px => {
      for (const sz of [-8.8, 8.8]) { const p = new THREE.Mesh(new THREE.BoxGeometry(2.6, 38, 2.6), steelMat); p.position.set(px, 16, -220 + sz); RF.scene.add(p); }
      const cr = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 20), steelMat); cr.position.set(px, 31, -220); RF.scene.add(cr);
    });
    for (const sz of [-8.6, 8.6]) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(42, 1.35, 10, 32, Math.PI), redArchMat);
      arch.position.set(0, ROAD_Y - 10, 160 + sz); RF.scene.add(arch);
    }
  }

  function buildAutomatedGate(x, z, isWestGate) {
    const postMat = getMat('gate_post', () => new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.45, metalness: 0.65 }));
    const boothMat = getMat('booth', () => new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.55 }));
    const armMat = getMat('arm_red', () => new THREE.MeshStandardMaterial({ color: '#dc2626', emissive: '#7f1d1d', emissiveIntensity: 0.3 }));
    const bx = isWestGate ? x + 5.5 : x + 10.5, bz = isWestGate ? z - 11.2 : z + 5.2;
    const booth = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.6, 4.2), boothMat); booth.position.set(bx, ROAD_Y + 1.8, bz); booth.castShadow = true; RF.scene.add(booth);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.38, 5.0), postMat); roof.position.set(bx, ROAD_Y + 3.7, bz); RF.scene.add(roof);
    RF.solidBox(bx, bz, 4.2, 4.2, 0, 5, 'building', 'Guard Booth');

    const pivot = new THREE.Group();
    pivot.position.set(isWestGate ? x + 0.5 : x - 6.8, ROAD_Y + 1.25, isWestGate ? z - 6.8 : z + 0.5);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.5, 0.65), postMat); post.position.set(pivot.position.x, ROAD_Y + 0.75, pivot.position.z); RF.scene.add(post);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(isWestGate ? 0.22 : 12.2, 0.22, isWestGate ? 12.2 : 0.22), armMat);
    arm.position.set(isWestGate ? 0 : 6.1, 0, isWestGate ? 6.1 : 0); pivot.add(arm); RF.scene.add(pivot);
    gateBarriers.push({ x, z, pivot, isWestGate, angle: 0, wasOpen: false });
  }

  function buildAirportArmyBase() {
    const concrete = getMat('base_conc', () => new THREE.MeshStandardMaterial({ color: '#8f969e', roughness: 0.88 }));
    const wallMat = getMat('base_wall', () => new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.82 }));
    const capMat = getMat('wall_cap', () => new THREE.MeshStandardMaterial({ color: '#27303f', roughness: 0.55, metalness: 0.5 }));
    const armyMat = getMat('army_bldg', () => new THREE.MeshStandardMaterial({ color: '#586248', roughness: 0.82 }));
    const hangarMat = getMat('hangar', () => new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.55, metalness: 0.45 }));
    const glassMat = getMat('b_glass', () => new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.14, metalness: 0.82 }));
    const hazardMat = getMat('hazard', () => new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.5 }));
    const runwayMat = getMat('runway', () => new THREE.MeshStandardMaterial({ color: '#1e242c', roughness: 0.9 }));
    const whiteMat = getMat('white_line', () => new THREE.MeshBasicMaterial({ color: '#e2e8f0' }));

    const apron = new THREE.Mesh(new THREE.BoxGeometry(BASE.maxX - BASE.minX, 0.3, BASE.maxZ - BASE.minZ), concrete);
    apron.position.set(BASE.cx, ROAD_Y - 0.15, BASE.cz); apron.receiveShadow = true; RF.scene.add(apron);
    RF.registerDeck({ minX: BASE.minX, maxX: BASE.maxX, minZ: BASE.minZ, maxZ: BASE.maxZ, y: ROAD_Y, label: 'Airport Apron' });

    const wallH = 5.4;
    function addWallSeg(x1, z1, x2, z2) {
      const dx = x2 - x1, dz = z2 - z1, w = Math.abs(dx) >= Math.abs(dz) ? Math.abs(dx) : 1.4, d = Math.abs(dx) >= Math.abs(dz) ? 1.4 : Math.abs(dz);
      const cx = (x1 + x2) * 0.5, cz = (z1 + z2) * 0.5;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), wallMat); m.position.set(cx, ROAD_Y + wallH * 0.5, cz); m.castShadow = true; RF.scene.add(m);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.5, d + 0.2), capMat); cap.position.set(cx, ROAD_Y + wallH + 0.2, cz); RF.scene.add(cap);
      RF.solidBox(cx, cz, w, d, 0, wallH + 2, 'wall', 'Airport Perimeter Wall');
    }
    addWallSeg(BASE.minX, BASE.minZ, BASE.minX, 148); addWallSeg(BASE.minX, 172, BASE.minX, BASE.maxZ);
    addWallSeg(BASE.minX, BASE.minZ, 364, BASE.minZ); addWallSeg(388, BASE.minZ, BASE.maxX, BASE.minZ);
    addWallSeg(BASE.maxX, BASE.minZ, BASE.maxX, BASE.maxZ); addWallSeg(BASE.minX, BASE.maxZ, BASE.maxX, BASE.maxZ);

    buildAutomatedGate(BASE.minX, 160, true);
    buildAutomatedGate(376, BASE.minZ, false);

    [[BASE.minX + 6, BASE.minZ + 6], [BASE.maxX - 6, BASE.minZ + 6], [BASE.minX + 6, BASE.maxZ - 6], [BASE.maxX - 6, BASE.maxZ - 6]].forEach(([tx, tz]) => {
      const legs = new THREE.Mesh(new THREE.BoxGeometry(4.6, 10, 4.6), capMat); legs.position.set(tx, ROAD_Y + 5, tz); RF.scene.add(legs);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(6.2, 3.6, 6.2), glassMat); cab.position.set(tx, ROAD_Y + 11.8, tz); RF.scene.add(cab);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.65, 7.2), capMat); roof.position.set(tx, ROAD_Y + 13.8, tz); RF.scene.add(roof);
      const bMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), bMat); bulb.position.set(tx, ROAD_Y + 14.5, tz); RF.scene.add(bulb);
      beacons.push(bMat); RF.solidBox(tx, tz, 5.2, 5.2, 0, 15, 'tower', 'Watchtower');
    });

    [{ x: 322, z: 134, w: 30, d: 18, h: 11.5, name: 'Command HQ' }, { x: 306, z: 196, w: 22, d: 12, h: 6.5, name: 'Barracks A' }, { x: 306, z: 224, w: 22, d: 12, h: 6.5, name: 'Barracks B' }].forEach(b => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), armyMat); mesh.position.set(b.x, ROAD_Y + b.h * 0.5, b.z); mesh.castShadow = true; RF.scene.add(mesh);
      const winBand = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.25, 2.2, b.d * 0.72), glassMat); winBand.position.set(b.x, ROAD_Y + b.h * 0.62, b.z); RF.scene.add(winBand);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.6, 0.6, b.d + 0.6), capMat); roof.position.set(b.x, ROAD_Y + b.h + 0.3, b.z); RF.scene.add(roof);
      RF.solidBox(b.x, b.z, b.w, b.d, 0, b.h + 2, 'building', b.name);
    });

    [200, 246].forEach((hz, idx) => {
      const body = new THREE.Mesh(new THREE.BoxGeometry(28, 12.5, 28), hangarMat); body.position.set(352, ROAD_Y + 6.25, hz); body.castShadow = true; RF.scene.add(body);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.4, 26), hazardMat); stripe.position.set(366.12, ROAD_Y + 11.3, hz); RF.scene.add(stripe);
      RF.solidBox(352, hz, 28, 28, 0, 13.5, 'building', `Hangar ${idx + 1}`);
    });

    const atcShaft = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.4, 22, 12), concrete); atcShaft.position.set(398, ROAD_Y + 11, 144); RF.scene.add(atcShaft);
    const atcCab = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 5.2, 5.2, 12), glassMat); atcCab.position.set(398, ROAD_Y + 24.4, 144); RF.scene.add(atcCab);
    const atcRoof = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 0.9, 12), capMat); atcRoof.position.set(398, ROAD_Y + 27.2, 144); RF.scene.add(atcRoof);
    RF.solidCyl(398, 144, 4.8, 0, 28, 'tower', 'ATC Radar Tower');
    radarDish = new THREE.Group(); radarDish.position.set(398, ROAD_Y + 29.8, 144);
    radarDish.add(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 3.2, 8), capMat));
    const rBar = new THREE.Mesh(new THREE.BoxGeometry(8.6, 1.15, 0.45), hazardMat); rBar.position.y = 1.6; radarDish.add(rBar);
    RF.scene.add(radarDish);

    [304, 316].forEach(fx => {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 6.2, 16), concrete); tank.position.set(fx, ROAD_Y + 3.1, 312); RF.scene.add(tank);
      RF.solidCyl(fx, 312, 4.4, 0, 7, 'tank', 'Fuel Tank');
    });

    const runway = new THREE.Mesh(new THREE.BoxGeometry(36, 0.14, 198), runwayMat); runway.position.set(432, ROAD_Y + 0.08, 225); runway.receiveShadow = true; RF.scene.add(runway);
    for (let z = 136; z <= 314; z += 18) { const dash = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.02, 8.5), whiteMat); dash.position.set(432, ROAD_Y + 0.17, z); RF.scene.add(dash); }
    const edgeMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
    for (let z = 128; z <= 322; z += 16) for (const s of [-17.5, 17.5]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6), edgeMat); l.position.set(432 + s, ROAD_Y + 0.35, z); RF.scene.add(l); }
    for (let i = 0; i < 6; i++) {
      const aMat = new THREE.MeshBasicMaterial({ color: i < 2 ? '#22c55e' : '#f59e0b' });
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), aMat); b.position.set(432, ROAD_Y + 0.45, 326 + i * 2.1); RF.scene.add(b); approachLights.push(aMat);
    }
  }

  function buildFlowerGarden() {
    const cx = -295, cz = 155;
    const turf = new THREE.Mesh(new THREE.BoxGeometry(86, 0.16, 68), new THREE.MeshStandardMaterial({ color: '#3b7a33', roughness: 0.92 }));
    turf.position.set(cx, 0.08, cz); turf.receiveShadow = true; RF.scene.add(turf);
    const stoneMat = getMat('stone_path', () => new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.85 }));
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(84, 0.22, 5.2), stoneMat); p1.position.set(cx, 0.12, cz);
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.22, 66), stoneMat); p2.position.set(cx, 0.12, cz);
    RF.scene.add(p1, p2);

    const fBase = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.2, 1.1, 20), stoneMat); fBase.position.set(cx, 0.65, cz); RF.scene.add(fBase);
    const fWater = new THREE.Mesh(new THREE.CylinderGeometry(5.9, 5.9, 0.9, 20), new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.1, metalness: 0.65, transparent: true, opacity: 0.85 }));
    fWater.position.set(cx, 0.86, cz); RF.scene.add(fWater);
    const fSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.35, 3.6, 12), stoneMat); fSpire.position.set(cx, 2.3, cz); RF.scene.add(fSpire);
    RF.solidCyl(cx, cz, 7.0, 0, 4, 'fountain', 'Garden Fountain');

    const spPos = new Float32Array(48 * 3);
    for (let i = 0; i < 48; i++) { const ang = (i / 48) * Math.PI * 2; spPos[i * 3] = cx + Math.cos(ang) * 1.4; spPos[i * 3 + 1] = 2.6 + (i % 4) * 0.45; spPos[i * 3 + 2] = cz + Math.sin(ang) * 1.4; }
    const spGeo = new THREE.BufferGeometry(); spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
    fountainSpray = new THREE.Points(spGeo, new THREE.PointsMaterial({ color: '#e0f2fe', size: 0.36, transparent: true, opacity: 0.8 })); RF.scene.add(fountainSpray);

    const woodMat = getMat('pergola_wood', () => new THREE.MeshStandardMaterial({ color: '#784c2c', roughness: 0.88 }));
    [cx + 16, cx + 26, cx - 16, cx - 26].forEach(ax => {
      for (const sz of [-3.4, 3.4]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.4, 0.42), woodMat); p.position.set(ax, 2.2, cz + sz); RF.scene.add(p); }
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.42, 7.6), woodMat); top.position.set(ax, 4.45, cz); RF.scene.add(top);
    });

    const rng = createRng(7711), fGeo = new THREE.DodecahedronGeometry(0.55, 0);
    [0xfacc15, 0xf43f5e, 0xa855f7, 0xf97316, 0xec4899, 0x38bdf8].forEach(hex => {
      const inst = new THREE.InstancedMesh(fGeo, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.65 }), 55), m = new THREE.Matrix4();
      for (let i = 0; i < 55; i++) {
        let fx, fz; do { fx = cx + (rng() - 0.5) * 78; fz = cz + (rng() - 0.5) * 60; } while (Math.abs(fx - cx) < 4.5 || Math.abs(fz - cz) < 4.5);
        m.makeTranslation(fx, 0.62 + rng() * 0.35, fz); inst.setMatrixAt(i, m);
      }
      inst.instanceMatrix.needsUpdate = true; RF.scene.add(inst);
    });
  }

  function buildEastValleyJungle() {
    const rng = createRng(3033), count = 115;
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.68, 7.2, 7), new THREE.MeshStandardMaterial({ color: '#4d3524', roughness: 0.92 }), count);
    const crowns = new THREE.InstancedMesh(new THREE.ConeGeometry(3.8, 9.5, 8), new THREE.MeshStandardMaterial({ color: '#1f5b2c', roughness: 0.85 }), count);
    const m = new THREE.Matrix4(); let placed = 0;
    while (placed < count) {
      const x = 286 + rng() * 182, z = -186 + rng() * 162; if (Math.abs(x - 376) < 16) continue;
      const y = RF.baseTerrainY(x, z), sc = 0.8 + rng() * 0.65;
      m.makeTranslation(x, y + 3.4 * sc, z); m.scale(new THREE.Vector3(sc, sc, sc)); trunks.setMatrixAt(placed, m);
      m.makeTranslation(x, y + 8.6 * sc, z); m.scale(new THREE.Vector3(sc, sc, sc)); crowns.setMatrixAt(placed, m); placed++;
    }
    trunks.instanceMatrix.needsUpdate = true; crowns.instanceMatrix.needsUpdate = true; RF.scene.add(trunks, crowns);
  }

  function buildGrassTufts() {
    const count = 2600, rng = createRng(5151);
    const mesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.18, 0.85, 3), new THREE.MeshBasicMaterial({ color: '#3b7d31' }), count);
    const m = new THREE.Matrix4(); let idx = 0, tries = 0;
    while (idx < count && tries < count * 8) {
      tries++;
      const x = (rng() - 0.5) * 860, z = (rng() - 0.5) * 760;
      if (Math.abs(x) < RIVER_HALF_W + 6 || inRoadCorridor(x, z, 2.2) || inAirportBase(x, z, 3) || inFlowerGarden(x, z, 2)) continue;
      const y = RF.baseTerrainY(x, z), sc = 0.7 + rng() * 0.75;
      m.makeTranslation(x, y + 0.32 * sc, z); m.scale(new THREE.Vector3(sc, sc, sc)); mesh.setMatrixAt(idx++, m);
    }
    mesh.count = idx; mesh.instanceMatrix.needsUpdate = true; RF.scene.add(mesh);
  }

  function buildAirportWindsockAndLamps() {
    const poleMat = getMat('pole_dark', () => new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.7 }));
    const lampMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
    const wsPole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 8.2, 8), poleMat); wsPole.position.set(406, ROAD_Y + 4.1, 186); RF.scene.add(wsPole);
    windsockMesh = new THREE.Mesh(new THREE.ConeGeometry(0.85, 3.8, 8, 1, true), new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.65, side: THREE.DoubleSide }));
    windsockMesh.rotation.z = Math.PI / 2; windsockMesh.position.set(408.1, ROAD_Y + 7.9, 186); RF.scene.add(windsockMesh);

    for (let x = -380; x <= 380; x += 64) {
      if (Math.abs(x) < 42) continue;
      for (const sz of [-11.5, 11.5]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 6.8, 6), poleMat); pole.position.set(x, ROAD_Y + 3.4, sz);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 2.2), poleMat); arm.position.set(x, ROAD_Y + 6.7, sz - Math.sign(sz) * 1.0);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 6, 6), lampMat); bulb.position.set(x, ROAD_Y + 6.55, sz - Math.sign(sz) * 1.9);
        RF.scene.add(pole, arm, bulb);
      }
    }
    [[292, 126], [460, 126], [292, 324], [460, 324], [292, 160], [376, 126]].forEach(([fx, fz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 8.8, 6), poleMat); pole.position.set(fx, ROAD_Y + 4.4, fz);
      const head = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 0.4), lampMat); head.position.set(fx, ROAD_Y + 8.8, fz);
      RF.scene.add(pole, head);
    });
  }

  function buildWorld() {
    if (worldBuilt || !RF.scene) return;
    worldBuilt = true;
    buildTerrainAndWater(); buildRoadsAndIntersections(); buildBridges();
    buildAirportArmyBase(); buildFlowerGarden(); buildEastValleyJungle();
    buildGrassTufts(); buildAirportWindsockAndLamps();
  }

  RF.updateWorld = function updateWorld(dt) {
    dt = clamp(dt || 0.016, 0.001, 0.08);
    if (!worldBuilt) buildWorld();
    const t = performance.now() * 0.001;

    for (let i = 0; i < signalRefs.length; i++) {
      const s = signalRefs[i], st = RF.getLightState(s.axis, s.idx);
      s.redM.color.setHex(st === 'red' ? 0xff3b30 : 0x3b1111);
      s.yelM.color.setHex(st === 'yellow' ? 0xffd60a : 0x3d3309);
      s.grnM.color.setHex(st === 'green' ? 0x30d158 : 0x0e3819);
    }
    if (radarDish) radarDish.rotation.y += dt * 1.35;
    const blinkOn = Math.floor(t * 2) % 2 === 0;
    for (let i = 0; i < beacons.length; i++) beacons[i].color.setHex(blinkOn ? 0xff3b30 : 0x5c1111);
    const pulseIdx = Math.floor(t * 6) % Math.max(1, approachLights.length);
    for (let i = 0; i < approachLights.length; i++) approachLights[i].color.setHex(i === pulseIdx ? 0xffffff : (i < 2 ? 0x22c55e : 0xf59e0b));

    const pPos = getPlayerPos();
    for (let i = 0; i < gateBarriers.length; i++) {
      const g = gateBarriers[i];
      let shouldOpen = !!(pPos && Math.hypot(pPos.x - g.x, pPos.z - g.z) < 18);
      if (!shouldOpen && Array.isArray(RF.aiTraffic)) {
        for (let j = 0; j < RF.aiTraffic.length; j++) {
          const v = RF.aiTraffic[j];
          if (v && v.mesh && Math.hypot(v.mesh.position.x - g.x, v.mesh.position.z - g.z) < 18) { shouldOpen = true; break; }
        }
      }
      if (shouldOpen && !g.wasOpen) sfxPlay('gateBeep');
      g.wasOpen = shouldOpen;
      g.angle = lerp(g.angle, shouldOpen ? (g.isWestGate ? 1.42 : -1.42) : 0, dt * 4.5);
      if (g.isWestGate) g.pivot.rotation.x = -g.angle; else g.pivot.rotation.z = -g.angle;
    }

    if (fountainSpray) { fountainSpray.rotation.y += dt * 0.9; fountainSpray.position.y = Math.sin(t * 4.0) * 0.28; }
    if (windsockMesh) { windsockMesh.rotation.y = Math.sin(t * 1.2) * 0.18; windsockMesh.rotation.z = Math.PI / 2 - 0.08 + Math.sin(t * 3.4) * 0.06; }
    if (waterMesh) waterMesh.position.y = -0.85 + Math.sin(t * 1.1) * 0.08;
  };

  if (RF.scene) buildWorld();
})();