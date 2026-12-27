// ============================================================================
// Ridgefront 3D — js/world.js (Mega Upgrade Part 1 of 3: 1800x1800 World,
// Zero-Hidden-Road Terrain, Full Big Army Base Camp, Massive Flower Garden,
// Dense 3D Jungle, 3 Advanced Bridges, Traffic Lights, Poles & Exact Colliders)
// ============================================================================
(function () {
  'use strict';

  const RF = window.RF = window.RF || {};
  const scene = RF.scene;
  const WORLD_SIZE = 1800;
  RF.WORLD_SIZE = WORLD_SIZE;

  RF.colliders = [];
  RF.houses = [];
  RF.decks = [];
  RF.trafficLights = [];
  RF.beacons = [];
  RF.radars = [];
  RF.roadRects = [];
  RF.zones = [];

  let _seed = 20261228;
  function rand() {
    _seed = (_seed * 1664525 + 1013904223) >>> 0;
    return _seed / 4294967296;
  }
  function randRange(a, b) { return a + rand() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // --------------------------------------------------------------------------
  // 1. PROCEDURAL CANVAS TEXTURES
  // --------------------------------------------------------------------------
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function makeTexture(canvas, rx, ry, srgb) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (rx || ry) tex.repeat.set(rx || 1, ry || 1);
    tex.anisotropy = 4;
    if (srgb && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createGrassTexture() {
    const c = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#3f6e33';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = 'rgba(' + (50 + Math.floor(rand() * 28)) + ',' + (94 + Math.floor(rand() * 44)) + ',' + (38 + Math.floor(rand() * 22)) + ',0.22)';
      ctx.beginPath();
      ctx.arc(rand() * 512, rand() * 512, 6 + rand() * 24, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 6000; i++) {
      const x = rand() * 512, y = rand() * 512;
      ctx.strokeStyle = rand() > 0.5 ? '#579242' : '#315928';
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x + (rand() - 0.5) * 3, y - 3 - rand() * 5);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    return makeTexture(c, 42, 42, true);
  }

  function createAsphaltTexture(withLines, isVertical, isBridgeDeck) {
    const w = 512, h = 512;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = isBridgeDeck ? '#4b5058' : '#2e3238';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 8500; i++) {
      const v = isBridgeDeck ? (65 + Math.floor(rand() * 38)) : (36 + Math.floor(rand() * 32));
      ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 3) + ',0.32)';
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }
    if (isBridgeDeck) {
      ctx.strokeStyle = 'rgba(20,24,28,0.55)'; ctx.lineWidth = 4;
      ctx.beginPath();
      if (isVertical) { ctx.moveTo(0, 128); ctx.lineTo(w, 128); ctx.moveTo(0, 384); ctx.lineTo(w, 384); }
      else { ctx.moveTo(128, 0); ctx.lineTo(128, h); ctx.moveTo(384, 0); ctx.lineTo(384, h); }
      ctx.stroke();
    }
    if (withLines) {
      ctx.fillStyle = '#eceff4';
      if (isVertical) {
        ctx.fillRect(20, 0, 12, h); ctx.fillRect(w - 32, 0, 12, h);
        ctx.fillStyle = '#f2c138';
        ctx.fillRect(w * 0.5 - 11, 0, 7, h); ctx.fillRect(w * 0.5 + 4, 0, 7, h);
        ctx.fillStyle = 'rgba(235,240,246,0.78)';
        for (let y = 16; y < h; y += 64) { ctx.fillRect(136, y, 6, 30); ctx.fillRect(w - 142, y, 6, 30); }
      } else {
        ctx.fillRect(0, 20, w, 12); ctx.fillRect(0, h - 32, w, 12);
        ctx.fillStyle = '#f2c138';
        ctx.fillRect(0, h * 0.5 - 11, w, 7); ctx.fillRect(0, h * 0.5 + 4, w, 7);
        ctx.fillStyle = 'rgba(235,240,246,0.78)';
        for (let x = 16; x < w; x += 64) { ctx.fillRect(x, 136, 30, 6); ctx.fillRect(x, h - 142, 30, 6); }
      }
    }
    return makeTexture(c, 1, 1, true);
  }

  function createCrosswalkTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2d3137';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#eceff2';
    for (let i = 28; i < 228; i += 28) {
      ctx.fillRect(i, 8, 14, 28); ctx.fillRect(i, 220, 14, 28);
      ctx.fillRect(8, i, 28, 14); ctx.fillRect(220, i, 28, 14);
    }
    return makeTexture(c, 1, 1, true);
  }

  function createConcreteTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#a5acb4';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3800; i++) {
      const v = 138 + Math.floor(rand() * 52);
      ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 3) + ',0.32)';
      ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
    ctx.strokeStyle = 'rgba(70,76,84,0.32)'; ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, 124, 124); ctx.strokeRect(130, 2, 124, 124);
    ctx.strokeRect(2, 130, 124, 124); ctx.strokeRect(130, 130, 124, 124);
    return makeTexture(c, 2, 2, true);
  }

  function createWoodTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#735032';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 3) {
      const sh = Math.floor((rand() - 0.5) * 26);
      ctx.fillStyle = 'rgba(' + (115 + sh) + ',' + (80 + sh) + ',' + (48 + sh) + ',0.6)';
      ctx.fillRect(0, y, 256, 2 + rand() * 2);
    }
    return makeTexture(c, 1, 2, true);
  }

  function createRunwayTexture() {
    const c = makeCanvas(512, 1024);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#292d33';
    ctx.fillRect(0, 0, 512, 1024);
    for (let i = 0; i < 7500; i++) {
      const v = 32 + Math.floor(rand() * 32);
      ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.32)';
      ctx.fillRect(rand() * 512, rand() * 1024, 2, 2);
    }
    ctx.fillStyle = '#f2f5f8';
    ctx.fillRect(18, 0, 14, 1024); ctx.fillRect(480, 0, 14, 1024);
    for (let i = 52; i < 460; i += 44) {
      if (Math.abs(i - 246) < 28) continue;
      ctx.fillRect(i, 22, 24, 88); ctx.fillRect(i, 914, 24, 88);
    }
    for (let y = 190; y < 834; y += 64) ctx.fillRect(249, y, 14, 34);
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('09', 256, 152);
    ctx.save(); ctx.translate(256, 872); ctx.rotate(Math.PI); ctx.fillText('27', 0, 0); ctx.restore();
    return makeTexture(c, 1, 1, true);
  }

  function createCorrugatedTexture(hex) {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = hex || '#737f8c';
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 10) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x, 0, 3, 256);
      ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(x + 5, 0, 3, 256);
    }
    return makeTexture(c, 3, 2, true);
  }

  function createRockTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6f7478'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 600; i++) {
      const v = 82 + Math.floor(rand() * 62);
      ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 2) + ',0.28)';
      ctx.beginPath(); ctx.arc(rand() * 256, rand() * 256, 4 + rand() * 18, 0, Math.PI * 2); ctx.fill();
    }
    return makeTexture(c, 2, 2, true);
  }

  function createSignTexture(title, sub, bg, fg, accent) {
    const c = makeCanvas(512, 160);
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg || '#1d2b1f';
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = accent || '#eab308';
    ctx.lineWidth = 10; ctx.strokeRect(8, 8, 496, 144);
    ctx.fillStyle = fg || '#ffffff';
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, 68);
    if (sub) {
      ctx.fillStyle = accent || '#eab308';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(sub, 256, 118);
    }
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  const TEX = {
    grass: createGrassTexture(),
    roadH: createAsphaltTexture(true, false, false),
    roadV: createAsphaltTexture(true, true, false),
    bridgeH: createAsphaltTexture(true, false, true),
    crosswalk: createCrosswalkTexture(),
    concrete: createConcreteTexture(),
    wood: createWoodTexture(),
    runway: createRunwayTexture(),
    hangar: createCorrugatedTexture('#63706a'),
    olive: createCorrugatedTexture('#4f5d47'),
    rock: createRockTexture(),
  };
  RF.tex = Object.assign(RF.tex || {}, TEX);

  const MAT = {
    concrete: new THREE.MeshStandardMaterial({ map: TEX.concrete, roughness: 0.9 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x262d35, roughness: 0.45, metalness: 0.72 }),
    lightSteel: new THREE.MeshStandardMaterial({ color: 0xd0d8e0, roughness: 0.36, metalness: 0.68 }),
    wood: new THREE.MeshStandardMaterial({ map: TEX.wood, roughness: 0.88 }),
    rock: new THREE.MeshStandardMaterial({ map: TEX.rock, roughness: 0.94 }),
    redSteel: new THREE.MeshStandardMaterial({ color: 0xb83227, roughness: 0.5, metalness: 0.45 }),
    whitePaint: new THREE.MeshStandardMaterial({ color: 0xeef3f7, roughness: 0.55 }),
    yellowMetal: new THREE.MeshStandardMaterial({ color: 0xe5b126, roughness: 0.45 }),
    armyOlive: new THREE.MeshStandardMaterial({ map: TEX.olive, roughness: 0.82 }),
    armySand: new THREE.MeshStandardMaterial({ color: 0xa89b78, roughness: 0.88 }),
    hangarMat: new THREE.MeshStandardMaterial({ map: TEX.hangar, roughness: 0.68, metalness: 0.42 }),
    curb: new THREE.MeshStandardMaterial({ color: 0x8e959c, roughness: 0.88 }),
    lampGlow: new THREE.MeshBasicMaterial({ color: 0xfff1c4 }),
    redBeacon: new THREE.MeshBasicMaterial({ color: 0xff2b2b }),
    waterTank: new THREE.MeshStandardMaterial({ color: 0x5c8ab0, roughness: 0.5, metalness: 0.35 }),
    hedge: new THREE.MeshStandardMaterial({ color: 0x2b6326, roughness: 0.92 }),
    flowerLawn: new THREE.MeshStandardMaterial({ color: 0x4b8f36, roughness: 0.9 }),
    water: new THREE.MeshStandardMaterial({ color: 0x38a5e0, roughness: 0.14, metalness: 0.45, transparent: true, opacity: 0.85 }),
  };

  // --------------------------------------------------------------------------
  // 2. TIGHT EXACT-FIT COLLISION SYSTEM (ZERO PHANTOM GAP!)
  // --------------------------------------------------------------------------
  RF.solidBox = function (x, z, w, d, minY, maxY, kind, label) {
    const col = {
      type: 'box', x: x, z: z,
      hx: Math.max(0.05, w * 0.5), hz: Math.max(0.05, d * 0.5),
      minY: (minY !== undefined) ? minY : -10,
      maxY: (maxY !== undefined) ? maxY : 200,
      kind: kind || 'solid', label: label || '',
    };
    RF.colliders.push(col);
    return col;
  };
  RF.solidCyl = function (x, z, radius, minY, maxY, kind, label) {
    const col = {
      type: 'cyl', x: x, z: z, r: Math.max(0.08, radius),
      hx: Math.max(0.08, radius), hz: Math.max(0.08, radius),
      minY: (minY !== undefined) ? minY : -10,
      maxY: (maxY !== undefined) ? maxY : 200,
      kind: kind || 'pole', label: label || '',
    };
    RF.colliders.push(col);
    return col;
  };
  RF.hitCollider = function (x, z, r, y, height) {
    const rad = r || 0;
    const minY = (y !== undefined) ? y : 0;
    const maxY = minY + (height || 1.8);
    for (let i = 0; i < RF.colliders.length; i++) {
      const c = RF.colliders[i];
      if (!c || minY >= c.maxY - 0.15 || maxY <= c.minY + 0.15) continue;
      if (c.type === 'cyl') {
        const dx = x - c.x, dz = z - c.z, sum = c.r + rad;
        if (dx * dx + dz * dz < sum * sum) return c;
      } else {
        const cx = clamp(x, c.x - c.hx, c.x + c.hx);
        const cz = clamp(z, c.z - c.hz, c.z + c.hz);
        const dx = x - cx, dz = z - cz;
        if (dx * dx + dz * dz < rad * rad) return c;
      }
    }
    return null;
  };
  RF.resolveCircle = function (x, z, r, y, height) {
    const c = RF.hitCollider(x, z, r, y, height);
    if (!c) return null;
    if (c.type === 'cyl') {
      const dx = x - c.x, dz = z - c.z;
      const dist = Math.hypot(dx, dz) || 0.0001;
      return { nx: dx / dist, nz: dz / dist, pen: Math.max(0, (c.r + r) - dist), col: c };
    }
    const cx = clamp(x, c.x - c.hx, c.x + c.hx);
    const cz = clamp(z, c.z - c.hz, c.z + c.hz);
    const dx = x - cx, dz = z - cz;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.0001) return { nx: dx / dist, nz: dz / dist, pen: Math.max(0, r - dist), col: c };
    const l = Math.abs(x - (c.x - c.hx)), ri = Math.abs((c.x + c.hx) - x);
    const b = Math.abs(z - (c.z - c.hz)), f = Math.abs((c.z + c.hz) - z);
    const m = Math.min(l, ri, b, f);
    if (m === l) return { nx: -1, nz: 0, pen: l + r, col: c };
    if (m === ri) return { nx: 1, nz: 0, pen: ri + r, col: c };
    if (m === b) return { nx: 0, nz: -1, pen: b + r, col: c };
    return { nx: 0, nz: 1, pen: f + r, col: c };
  };

  // --------------------------------------------------------------------------
  // 3. TERRAIN ENGINE — 100% FLAT UNDER EVERY ROAD, CITY, ARMY BASE & GARDEN!
  // --------------------------------------------------------------------------
  function riverCenterX(z) { return Math.sin(z * 0.0038) * 14; }
  function riverHalfWidth(z) {
    return 32 + smoothstep(-140, -230, z) * smoothstep(-400, -270, z) * 26;
  }
  RF.riverCenterX = riverCenterX;
  RF.riverHalfWidth = riverHalfWidth;

  function flatBlend(x, z, cx, cz, rx, rz, feather) {
    const dx = Math.max(Math.abs(x - cx) - rx, 0);
    const dz = Math.max(Math.abs(z - cz) - rz, 0);
    return 1 - smoothstep(0, feather, Math.max(dx, dz));
  }

  RF.baseTerrainY = function (x, z) {
    let h = Math.sin(x * 0.009) * Math.cos(z * 0.009) * 7.2;
    h += Math.sin(x * 0.021 + z * 0.015) * 3.4;
    h += Math.cos(x * 0.038 - z * 0.032) * 1.1;

    const dist = Math.hypot(x * 0.85, z * 0.85);
    const rim = smoothstep(420, 790, dist) * 52;
    h += rim * (0.7 + 0.6 * ((Math.sin(x * 0.016) * Math.cos(z * 0.014) + 1) * 0.5));
    h = Math.max(0.45, h + 1.8);

    // STRICT flat zones so NO grass hill ever buries a road, city, garden, or army base!
    const f = Math.max(
      flatBlend(x, z, -175, -20, 108, 128, 36),   // Metro City
      flatBlend(x, z, 175, -20, 108, 128, 36),    // Harbor City
      flatBlend(x, z, -205, -265, 112, 82, 36),   // Crestview Bay (3rd City)
      flatBlend(x, z, 195, -265, 98, 76, 36),     // Crestview East
      flatBlend(x, z, -172, 188, 72, 68, 34),     // Heritage Village
      flatBlend(x, z, -295, 155, 62, 54, 30),     // MASSIVE Flower Garden
      flatBlend(x, z, 375, 225, 118, 122, 36),    // FULL BIG ARMY BASE CAMP
      // Road corridors (generous width + feather so roads are 100% visible!)
      flatBlend(x, z, 0, 0, 380, 18, 22),         // Main E-W Highway
      flatBlend(x, z, 0, -220, 360, 18, 22),      // North Bay Long Bridge Blvd
      flatBlend(x, z, 0, 160, 330, 18, 22),       // South Arch Bridge Road (leads cleanly to Army Gate!)
      flatBlend(x, z, -120, -40, 18, 300, 22),    // West Riverside Ave
      flatBlend(x, z, 120, -40, 18, 300, 22),     // East Riverside Ave
      flatBlend(x, z, -205, -110, 105, 16, 20),   // Metro cross ave
      flatBlend(x, z, 205, -110, 105, 16, 20)     // Harbor cross ave
    );

    h = lerp(h, 0.6, f);

    // River channel
    const rcx = riverCenterX(z);
    const rhw = riverHalfWidth(z);
    const dr = Math.abs(x - rcx);
    if (dr < rhw + 22) {
      const bank = 1 - smoothstep(rhw - 6, rhw + 22, dr);
      h = lerp(h, -5.2, bank);
    }
    return h;
  };

  RF.registerDeck = function (def) { RF.decks.push(def); return def; };
  RF.getDeckY = function (x, z) {
    let best = null;
    for (let i = 0; i < RF.decks.length; i++) {
      const d = RF.decks[i];
      if (Math.abs(x - d.x) <= d.hx && Math.abs(z - d.z) <= d.hz) {
        let y = d.topY;
        if (d.rampAxis === 'x') y = lerp(d.startY, d.endY, clamp((x - (d.x - d.hx)) / (d.hx * 2), 0, 1));
        else if (d.rampAxis === 'z') y = lerp(d.startY, d.endY, clamp((z - (d.z - d.hz)) / (d.hz * 2), 0, 1));
        if (best === null || y > best) best = y;
      }
    }
    return best;
  };
  RF.getSurfaceY = function (x, z) {
    const base = RF.baseTerrainY(x, z);
    const deck = RF.getDeckY(x, z);
    return (deck !== null && deck >= base - 0.5) ? deck : base;
  };
  RF.terrainY = RF.getSurfaceY;
  RF.groundY = RF.getSurfaceY;
  RF.getHeight = RF.getSurfaceY;

  function registerRoadRect(x, z, w, d) {
    RF.roadRects.push({ x: x, z: z, hx: w * 0.5, hz: d * 0.5 });
  }
  RF.isOnRoad = function (x, z, pad) {
    const p = pad || 0;
    for (let i = 0; i < RF.roadRects.length; i++) {
      const r = RF.roadRects[i];
      if (Math.abs(x - r.x) < r.hx + p && Math.abs(z - r.z) < r.hz + p) return true;
    }
    return false;
  };

  // --------------------------------------------------------------------------
  // 4. TERRAIN MESH & RIVER WATER
  // --------------------------------------------------------------------------
  const tSegs = 180;
  const terrainGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, tSegs, tSegs);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  const colArr = new Float32Array(posAttr.count * 3);
  const tmpC = new THREE.Color();
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i), vz = posAttr.getZ(i);
    const vy = RF.baseTerrainY(vx, vz);
    posAttr.setY(i, vy);
    const dr = Math.abs(vx - riverCenterX(vz));
    const rhw = riverHalfWidth(vz);
    if (vy < -0.6) tmpC.setHex(0x5b5442);
    else if (dr < rhw + 7 && vy < 2.2) tmpC.setHex(0x9a8d69);
    else if (vy > 30) tmpC.setHex(0xd8dde2);
    else if (vy > 15) tmpC.setHex(0x6d7772);
    else if (vy > 5) tmpC.setHex(0x4b7738);
    else tmpC.setHex(0x568d3e);
    colArr[i * 3] = tmpC.r; colArr[i * 3 + 1] = tmpC.g; colArr[i * 3 + 2] = tmpC.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  terrainGeo.computeVertexNormals();
  const terrainMesh = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({ map: TEX.grass, vertexColors: true, roughness: 0.94 })
  );
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  const waterGeo = new THREE.PlaneGeometry(170, WORLD_SIZE, 20, 60);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(
    waterGeo,
    new THREE.MeshStandardMaterial({ color: 0x1c6ba0, roughness: 0.16, metalness: 0.55, transparent: true, opacity: 0.88 })
  );
  waterMesh.position.set(0, -1.25, 0);
  scene.add(waterMesh);
  RF.waterMesh = waterMesh;

  // --------------------------------------------------------------------------
  // 5. CLEAN ELEVATED ROADS (NO CURBS CUTTING THROUGH INTERSECTIONS!)
  // --------------------------------------------------------------------------
  const ROAD_Y = 0.82;
  function addRoadSegment(x, z, w, d, isVertical) {
    const tex = (isVertical ? TEX.roadV : TEX.roadH).clone();
    tex.needsUpdate = true;
    const tiles = Math.max(1, Math.round((isVertical ? d : w) / 22));
    if (isVertical) tex.repeat.set(1, tiles); else tex.repeat.set(tiles, 1);

    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.84 })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, ROAD_Y, z);
    mesh.receiveShadow = true;
    scene.add(mesh);
    registerRoadRect(x, z, w + 4, d + 4);
  }
  function addCrosswalk(x, z, size) {
    const s = size || 16.5;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(s, s),
      new THREE.MeshStandardMaterial({ map: TEX.crosswalk, roughness: 0.84 })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, ROAD_Y + 0.03, z);
    m.receiveShadow = true;
    scene.add(m);
    registerRoadRect(x, z, s + 2, s + 2);
  }

  // Main E-W Highway (stops cleanly at bridge ramps x = -92 and +92)
  addRoadSegment(-230, 0, 276, 15, false);
  addRoadSegment(230, 0, 276, 15, false);
  // N-S Riverside Avenues
  addRoadSegment(-120, -40, 14, 520, true);
  addRoadSegment(120, -40, 14, 520, true);
  // North Bay Long Bridge Blvd
  addRoadSegment(-242, -220, 148, 14, false);
  addRoadSegment(232, -220, 136, 14, false);
  // South Arch Bridge Road (connects Flower Garden -> Village -> South Arch Bridge -> Army Base Gate!)
  addRoadSegment(-186, 160, 142, 13, false);
  addRoadSegment(192, 160, 168, 13, false); // Stops cleanly right at Army Base Gate x = 276!
  // Cross city avenues
  addRoadSegment(-205, -110, 155, 12, false);
  addRoadSegment(205, -110, 155, 12, false);

  // Clean Crosswalks (ZERO grey curb bars cutting across!)
  [[-120, 0], [120, 0], [-120, -110], [120, -110], [-120, -220], [120, -220], [-120, 160], [120, 160]].forEach(function (pt) {
    addCrosswalk(pt[0], pt[1], 16.5);
  });

  // --------------------------------------------------------------------------
  // 6. THREE ADVANCED BRIDGES (EXACT DECK HEIGHTS + SMOOTH RAMPS)
  // --------------------------------------------------------------------------
  function addBridgeLamp(x, deckY, z) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 6.2, 6), MAT.darkSteel);
    pole.position.set(x, deckY + 3.1, z);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.75), MAT.lampGlow);
    head.position.set(x, deckY + 6.1, z + (z < 0 ? 0.6 : -0.6));
    scene.add(pole, head);
  }
  function addRampAndDeck(cx, cz, spanLen, rampLen, width, deckY, groundYVal) {
    const half = spanLen * 0.5;
    RF.registerDeck({ x: cx, z: cz, hx: half, hz: width * 0.5 + 1.0, topY: deckY, rampAxis: null });
    const wRx = cx - half - rampLen * 0.5;
    const eRx = cx + half + rampLen * 0.5;
    RF.registerDeck({ x: wRx, z: cz, hx: rampLen * 0.5 + 0.5, hz: width * 0.5 + 1.0, topY: deckY, rampAxis: 'x', startY: groundYVal, endY: deckY });
    RF.registerDeck({ x: eRx, z: cz, hx: rampLen * 0.5 + 0.5, hz: width * 0.5 + 1.0, topY: deckY, rampAxis: 'x', startY: deckY, endY: groundYVal });

    const dTex = TEX.bridgeH.clone(); dTex.needsUpdate = true; dTex.repeat.set(Math.max(2, Math.round(spanLen / 20)), 1);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(spanLen, 1.2, width), new THREE.MeshStandardMaterial({ map: dTex, roughness: 0.78 }));
    slab.position.set(cx, deckY - 0.6, cz); slab.receiveShadow = true; slab.castShadow = true;
    scene.add(slab);

    const rise = deckY - groundYVal, hyp = Math.hypot(rampLen, rise), ang = Math.atan2(rise, rampLen);
    const rTex = TEX.bridgeH.clone(); rTex.needsUpdate = true; rTex.repeat.set(2, 1);
    const rMat = new THREE.MeshStandardMaterial({ map: rTex, roughness: 0.82 });
    const wR = new THREE.Mesh(new THREE.BoxGeometry(hyp, 1.05, width), rMat);
    wR.position.set(wRx, groundYVal + rise * 0.5 - 0.52, cz); wR.rotation.z = ang;
    const eR = new THREE.Mesh(new THREE.BoxGeometry(hyp, 1.05, width), rMat);
    eR.position.set(eRx, groundYVal + rise * 0.5 - 0.52, cz); eR.rotation.z = -ang;
    scene.add(wR, eR);

    [-1, 1].forEach(function (side) {
      const rz = cz + side * (width * 0.5 + 0.32);
      const barrier = new THREE.Mesh(new THREE.BoxGeometry(spanLen, 1.0, 0.45), MAT.concrete);
      barrier.position.set(cx, deckY + 0.5, rz); scene.add(barrier);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(spanLen, 0.16, 0.52), MAT.darkSteel);
      rail.position.set(cx, deckY + 1.1, rz); scene.add(rail);
      RF.solidBox(cx, rz, spanLen, 0.5, deckY, deckY + 1.6, 'rail', 'Bridge Rail');
    });
    registerRoadRect(cx, cz, spanLen + rampLen * 2, width + 6);
  }
  function addCablePylon(px, cz, deckY, width, height, cableSpan, cableCount) {
    const legOff = width * 0.5 + 0.9;
    [-1, 1].forEach(function (s) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(2.8, height + 6, 2.2), MAT.concrete);
      leg.position.set(px, (height - 6) * 0.5, cz + s * legOff); leg.castShadow = true;
      scene.add(leg);
      RF.solidBox(px, cz + s * legOff, 2.8, 2.2, -6, height, 'pillar', 'Bridge Pylon');
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), MAT.redBeacon.clone());
      b.position.set(px, height + 2.5, cz + s * legOff); scene.add(b);
      RF.beacons.push({ mesh: b, phase: rand() * 6, speed: 2.8 });
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.8, width + 3.2), MAT.lightSteel);
    beam.position.set(px, height - 2.0, cz); scene.add(beam);
    const pts = [];
    for (let i = 1; i <= cableCount; i++) {
      const dist = (cableSpan / cableCount) * i, ay = height - 2.8 - i * 1.1;
      [-1, 1].forEach(function (dx) {
        [-1, 1].forEach(function (sz) {
          pts.push(new THREE.Vector3(px, ay, cz + sz * legOff));
          pts.push(new THREE.Vector3(px + dx * dist, deckY + 0.9, cz + sz * legOff));
        });
      });
    }
    scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xe6edf5 })));
  }

  addRampAndDeck(0, 0, 128, 28, 17, 3.2, ROAD_Y);
  addCablePylon(-32, 0, 3.2, 17, 26, 28, 5);
  addCablePylon(32, 0, 3.2, 17, 26, 28, 5);
  [-48, 0, 48].forEach(function (lx) { addBridgeLamp(lx, 3.2, -8.3); addBridgeLamp(lx, 3.2, 8.3); });

  addRampAndDeck(0, -220, 196, 44, 19, 5.4, ROAD_Y);
  addCablePylon(-52, -220, 5.4, 19, 44, 46, 8);
  addCablePylon(52, -220, 5.4, 19, 44, 46, 8);
  [-80, -35, 35, 80].forEach(function (lx) { addBridgeLamp(lx, 5.4, -229.3); addBridgeLamp(lx, 5.4, -210.7); });

  addRampAndDeck(0, 160, 148, 34, 15, 4.2, ROAD_Y);
  [-1, 1].forEach(function (side) {
    const zP = 160 + side * 7.9, aPts = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26, x = lerp(-66, 66, t), n = (t - 0.5) * 2;
      aPts.push(new THREE.Vector3(x, 4.2 + (1 - n * n) * 21, zP));
    }
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(aPts), 30, 0.65, 8, false), MAT.redSteel));
    const hPts = [];
    for (let i = 2; i < 25; i += 2) {
      hPts.push(aPts[i].clone()); hPts.push(new THREE.Vector3(aPts[i].x, 4.2, zP));
    }
    scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(hPts), new THREE.LineBasicMaterial({ color: 0xe6edf5 })));
  });

  // --------------------------------------------------------------------------
  // 7. FULL BIG ARMY BASE CAMP (COMPLETELY CLEAR OF EVERY ROAD!)
  // Located East of South Arch Bridge: x = 278..474, z = 112..338
  // Gate centered right on z = 160 facing the South Arch Bridge Road!
  // --------------------------------------------------------------------------
  function buildArmyBase() {
    const bx = 376, bz = 225, by = 0.68;
    const bw = 196, bd = 226;

    // Concrete tarmac ground apron inside the base
    const basePad = new THREE.Mesh(
      new THREE.PlaneGeometry(bw, bd),
      new THREE.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.92 })
    );
    basePad.rotation.x = -Math.PI / 2;
    basePad.position.set(bx, by + 0.04, bz);
    basePad.receiveShadow = true;
    scene.add(basePad);

    // Base Signboard above Main Gate (x = 278, z = 160)
    const gateSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 3.2, 16),
      [
        new THREE.MeshBasicMaterial({ map: createSignTexture('RIDGEFRONT ARMY BASE', 'RESTRICTED AIR & TANK COMMAND', '#1e2b1d', '#f5f5f5', '#eab308') }),
        new THREE.MeshBasicMaterial({ map: createSignTexture('RIDGEFRONT ARMY BASE', 'RESTRICTED AIR & TANK COMMAND', '#1e2b1d', '#f5f5f5', '#eab308') }),
        MAT.darkSteel, MAT.darkSteel, MAT.darkSteel, MAT.darkSteel,
      ]
    );
    gateSign.position.set(278, by + 7.4, 160);
    scene.add(gateSign);

    // Twin gate pillars + open entrance wide enough for tanks & trucks (16m wide!)
    [-9.2, 9.2].forEach(function (oz) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(1.8, 7.6, 1.8), MAT.concrete);
      pil.position.set(278, by + 3.8, 160 + oz); pil.castShadow = true;
      scene.add(pil);
      RF.solidBox(278, 160 + oz, 1.8, 1.8, by, by + 7.6, 'pillar', 'Gate Pillar');
    });
    // Sentry booth beside gate
    const booth = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.0, 2.8), MAT.armyOlive);
    booth.position.set(282, by + 1.5, 149);
    scene.add(booth);
    RF.solidBox(282, 149, 2.8, 2.8, by, by + 3.2, 'building', 'Guard Booth');

    // Perimeter concrete security walls (with open gate at x = 278, z = 151..169)
    function wall(wx, wz, ww, wd) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, 3.2, wd), MAT.concrete);
      m.position.set(wx, by + 1.6, wz); m.castShadow = true;
      scene.add(m);
      RF.solidBox(wx, wz, ww, wd, by, by + 3.4, 'wall', 'Base Wall');
    }
    wall(bx, bz - bd * 0.5, bw, 1.4);         // North wall
    wall(bx, bz + bd * 0.5, bw, 1.4);         // South wall
    wall(bx + bw * 0.5, bz, 1.4, bd);         // East wall
    wall(278, 131, 1.4, 38);                  // West wall north of gate
    wall(278, 253, 1.4, 168);                 // West wall south of gate

    // Long 200m Military Runway (09/27) on East half of base (x = 428)
    const runway = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 198),
      new THREE.MeshStandardMaterial({ map: TEX.runway, roughness: 0.85 })
    );
    runway.rotation.x = -Math.PI / 2;
    runway.position.set(428, by + 0.08, bz);
    runway.receiveShadow = true;
    scene.add(runway);
    registerRoadRect(428, bz, 42, 206);

    for (let z = bz - 92; z <= bz + 92; z += 20) {
      [-18, 18].forEach(function (ox) {
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), MAT.lampGlow);
        l.position.set(428 + ox, by + 0.45, z); scene.add(l);
      });
    }

    // Twin Realistic Arched Aircraft Hangars (facing runway at x = 352)
    function addArmyHangar(hx, hz) {
      const bW = new THREE.Mesh(new THREE.BoxGeometry(1.4, 11, 28), MAT.hangarMat);
      bW.position.set(hx - 14, by + 5.5, hz);
      const nW = new THREE.Mesh(new THREE.BoxGeometry(28, 11, 1.4), MAT.hangarMat);
      nW.position.set(hx, by + 5.5, hz - 13.3);
      const sW = nW.clone(); sW.position.z = hz + 13.3;
      const arch = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 28, 18, 1, false, 0, Math.PI), MAT.hangarMat);
      arch.rotation.z = Math.PI / 2; arch.rotation.y = Math.PI / 2;
      arch.scale.set(1, 0.46, 1); arch.position.set(hx, by + 11, hz);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.0, 27), MAT.yellowMetal);
      stripe.position.set(hx + 13.8, by + 10.6, hz);
      scene.add(bW, nW, sW, arch, stripe);
      RF.solidBox(hx - 14, hz, 1.4, 28, by, by + 12, 'wall');
      RF.solidBox(hx, hz - 13.3, 28, 1.4, by, by + 12, 'wall');
      RF.solidBox(hx, hz + 13.3, 28, 1.4, by, by + 12, 'wall');
    }
    addArmyHangar(352, 200);
    addArmyHangar(352, 246);

    // Command HQ Hall (2-story military headquarters) + 2 Barracks Halls
    const hq = new THREE.Mesh(new THREE.BoxGeometry(26, 12.5, 18), MAT.armySand);
    hq.position.set(324, by + 6.25, 134); hq.castShadow = true;
    const hqRoof = new THREE.Mesh(new THREE.BoxGeometry(27, 0.8, 19), MAT.darkSteel);
    hqRoof.position.set(324, by + 12.7, 134);
    scene.add(hq, hqRoof);
    RF.solidBox(324, 134, 26, 18, by, by + 13, 'building', 'Army HQ');

    [194, 224].forEach(function (bz2) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(20, 6.2, 11), MAT.armyOlive);
      bar.position.set(306, by + 3.1, bz2); bar.castShadow = true;
      const rf = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.6, 11.6), MAT.darkSteel);
      rf.position.set(306, by + 6.4, bz2);
      scene.add(bar, rf);
      RF.solidBox(306, bz2, 20, 11, by, by + 6.5, 'building', 'Barracks');
    });

    // 3 Corner Guard Watchtowers
    [[286, 122], [462, 122], [286, 326]].forEach(function (pt) {
      const legs = new THREE.Mesh(new THREE.BoxGeometry(4.2, 10, 4.2), MAT.darkSteel);
      legs.position.set(pt[0], by + 5, pt[1]);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.0, 5.6), MAT.armyOlive);
      cab.position.set(pt[0], by + 11.2, pt[1]);
      scene.add(legs, cab);
      RF.solidBox(pt[0], pt[1], 4.2, 4.2, by, by + 13, 'tower', 'Watchtower');
    });

    // Fuel Tank Depot
    [296, 310].forEach(function (fx) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 7.6, 14), MAT.whitePaint);
      tank.position.set(fx, by + 3.8, 304); tank.castShadow = true;
      scene.add(tank);
      RF.solidCyl(fx, 304, 3.4, by, by + 7.6, 'tank', 'Army Fuel Tank');
    });

    // 2 Painted Military Helipads
    [292, 320].forEach(function (hz2) {
      const pc = makeCanvas(256, 256);
      const pctx = pc.getContext('2d');
      pctx.fillStyle = '#333840'; pctx.fillRect(0, 0, 256, 256);
      pctx.strokeStyle = '#facc15'; pctx.lineWidth = 14;
      pctx.beginPath(); pctx.arc(128, 128, 98, 0, Math.PI * 2); pctx.stroke();
      pctx.fillStyle = '#facc15';
      pctx.fillRect(88, 68, 18, 120); pctx.fillRect(150, 68, 18, 120); pctx.fillRect(88, 118, 80, 18);
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(pc) }));
      pad.rotation.x = -Math.PI / 2; pad.position.set(358, by + 0.08, hz2);
      scene.add(pad);
    });

    // ATC Radar Tower (animated rotating dish!)
    addRadarTower(392, 144, 'Army ATC Tower');
    RF.zones.push({ name: 'ARMY BASE', x: bx, z: bz });
  }

  // --------------------------------------------------------------------------
  // 8. MASSIVE 3D FLOWER GARDEN (86m x 68m — ROSES, TULIPS, SUNFLOWERS, LAVENDER!)
  // --------------------------------------------------------------------------
  function buildMegaFlowerGarden() {
    const gx = -295, gz = 155, gw = 86, gd = 68;
    const gy = RF.baseTerrainY(gx, gz) + 0.1;

    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(gw, gd), MAT.flowerLawn);
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(gx, gy, gz); lawn.receiveShadow = true;
    scene.add(lawn);

    // Cross cobblestone walkways
    const pathMat = new THREE.MeshStandardMaterial({ color: 0xc2b9a7, roughness: 0.9 });
    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(gw, 4.2), pathMat);
    p1.rotation.x = -Math.PI / 2; p1.position.set(gx, gy + 0.04, gz);
    const p2 = new THREE.Mesh(new THREE.PlaneGeometry(4.2, gd), pathMat);
    p2.rotation.x = -Math.PI / 2; p2.position.set(gx, gy + 0.04, gz);
    scene.add(p1, p2);

    // Central White Gazebo & Fountain
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.6, 0.9, 20), MAT.concrete);
    basin.position.set(gx, gy + 0.45, gz);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.65, 20), MAT.water);
    water.position.set(gx, gy + 0.65, gz);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(6.8, 3.8, 8), MAT.whitePaint);
    roof.position.set(gx, gy + 6.4, gz);
    scene.add(basin, water, roof);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.8, 8), MAT.whitePaint);
      post.position.set(gx + Math.cos(ang) * 5.2, gy + 2.4, gz + Math.sin(ang) * 5.2);
      scene.add(post);
    }
    RF.solidCyl(gx, gz, 4.8, gy, gy + 2.2, 'fountain', 'Garden Fountain');

    // 6 Huge Multi-Species Flower Beds (Roses, Sunflowers, Tulips, Lavender, Marigolds, Daisies)
    const palette = [
      { col: 0xe11d48, h: 0.72 }, // Roses
      { col: 0xfacc15, h: 1.25 }, // Sunflowers
      { col: 0xf43f5e, h: 0.65 }, // Tulips
      { col: 0x8b5cf6, h: 0.8 },  // Lavender
      { col: 0xf97316, h: 0.7 },  // Marigolds
      { col: 0xfef08a, h: 0.58 }, // Daisies
    ];
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x2d7a2b, roughness: 0.9 });
    const stemGeo = new THREE.CylinderGeometry(0.05, 0.06, 1, 5);
    const bloomGeo = new THREE.DodecahedronGeometry(0.38, 0);

    for (let b = 0; b < 6; b++) {
      const row = b < 3 ? -1 : 1;
      const col = (b % 3) - 1;
      const fx = gx + col * 24;
      const fz = gz + row * 18;
      if (Math.abs(fx - gx) < 6 && Math.abs(fz - gz) < 6) continue;

      const sp = palette[b];
      const bed = new THREE.Mesh(new THREE.BoxGeometry(16, 0.3, 12), MAT.wood);
      bed.position.set(fx, gy + 0.15, fz); scene.add(bed);
      const bMat = new THREE.MeshStandardMaterial({ color: sp.col, roughness: 0.7 });

      for (let i = 0; i < 20; i++) {
        const px = fx - 6.6 + (i % 5) * 3.3 + (rand() - 0.5) * 0.7;
        const pz = fz - 4.4 + Math.floor(i / 5) * 2.9 + (rand() - 0.5) * 0.7;
        const stem = new THREE.Mesh(stemGeo, stemMat);
        stem.scale.y = sp.h; stem.position.set(px, gy + 0.3 + sp.h * 0.5, pz);
        const bloom = new THREE.Mesh(bloomGeo, bMat);
        bloom.position.set(px, gy + 0.3 + sp.h, pz);
        scene.add(stem, bloom);
      }
    }

    // Perimeter low decorative hedges
    [-1, 1].forEach(function (side) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(gw, 1.0, 1.1), MAT.hedge);
      h.position.set(gx, gy + 0.5, gz + side * (gd * 0.5));
      scene.add(h);
      RF.solidBox(gx, gz + side * (gd * 0.5), gw, 1.1, gy, gy + 1.2, 'hedge');
    });

    RF.zones.push({ name: 'FLOWER GARDEN', x: gx, z: gz });
  }

  // --------------------------------------------------------------------------
  // 9. TRAFFIC LIGHTS, ELECTRICITY POLES & 4 TOWER TYPES
  // --------------------------------------------------------------------------
  function addTrafficLight(x, z, rotY, phaseOffset) {
    const baseY = RF.baseTerrainY(x, z);
    const g = new THREE.Group(); g.position.set(x, baseY, z); g.rotation.y = rotY;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 6.2, 8), MAT.darkSteel);
    pole.position.y = 3.1; g.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.18, 0.18), MAT.darkSteel);
    arm.position.set(1.85, 5.9, 0); g.add(arm);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.85, 0.55), MAT.darkSteel);
    head.position.set(3.4, 5.2, 0); g.add(head);
    const rM = new THREE.MeshBasicMaterial({ color: 0x3a0f0f });
    const yM = new THREE.MeshBasicMaterial({ color: 0x3a2e08 });
    const gM = new THREE.MeshBasicMaterial({ color: 0x0b3618 });
    const rL = new THREE.Mesh(new THREE.CircleGeometry(0.19, 10), rM); rL.position.set(3.4, 5.75, 0.29);
    const yL = new THREE.Mesh(new THREE.CircleGeometry(0.19, 10), yM); yL.position.set(3.4, 5.2, 0.29);
    const gL = new THREE.Mesh(new THREE.CircleGeometry(0.19, 10), gM); gL.position.set(3.4, 4.65, 0.29);
    const rB = rL.clone(); rB.position.z = -0.29; rB.rotation.y = Math.PI;
    const yB = yL.clone(); yB.position.z = -0.29; yB.rotation.y = Math.PI;
    const gB = gL.clone(); gB.position.z = -0.29; gB.rotation.y = Math.PI;
    g.add(rL, yL, gL, rB, yB, gB); scene.add(g);
    RF.solidCyl(x, z, 0.2, baseY, baseY + 6, 'pole', 'Traffic Light');
    RF.trafficLights.push({ red: rM, yellow: yM, green: gM, phase: phaseOffset || 0 });
  }
  [[-120, 0], [120, 0], [-120, -110], [120, -110], [-120, -220], [120, -220], [-120, 160], [120, 160]].forEach(function (pt, idx) {
    addTrafficLight(pt[0] - 9.5, pt[1] + 9.5, 0, idx % 2 === 0 ? 0 : 0.5);
    addTrafficLight(pt[0] + 9.5, pt[1] - 9.5, Math.PI, idx % 2 === 0 ? 0 : 0.5);
  });

  function buildPowerLineRun(pts) {
    const tops = [];
    for (let i = 0; i < pts.length; i++) {
      const px = pts[i][0], pz = pts[i][1], py = RF.baseTerrainY(px, pz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 10.6, 8), MAT.wood);
      pole.position.set(px, py + 5.3, pz); scene.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 0.2), MAT.wood);
      arm.position.set(px, py + 9.6, pz); scene.add(arm);
      RF.solidCyl(px, pz, 0.22, py, py + 10, 'pole', 'Utility Pole');
      tops.push(new THREE.Vector3(px, py + 9.9, pz));
    }
    const wMat = new THREE.LineBasicMaterial({ color: 0x1b1f24, transparent: true, opacity: 0.7 });
    [-1.2, 0, 1.2].forEach(function (ox) {
      for (let i = 0; i < tops.length - 1; i++) {
        const a = tops[i], b = tops[i + 1];
        const mid = new THREE.Vector3((a.x + b.x) * 0.5 + ox, (a.y + b.y) * 0.5 - 1.3, (a.z + b.z) * 0.5);
        scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(
          new THREE.QuadraticBezierCurve3(new THREE.Vector3(a.x + ox, a.y, a.z), mid, new THREE.Vector3(b.x + ox, b.y, b.z)).getPoints(10)
        ), wMat));
      }
    });
  }
  buildPowerLineRun([[-345, -12], [-290, -12], [-235, -12], [-180, -12], [-136, -12]]);
  buildPowerLineRun([[136, -12], [190, -12], [245, -12], [300, -12], [355, -12]]);

  function addRadarTower(x, z, label) {
    const by = RF.baseTerrainY(x, z);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.6, 16, 12), MAT.concrete);
    shaft.position.set(x, by + 8, z); scene.add(shaft);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 3.6, 3.0, 14), new THREE.MeshStandardMaterial({ color: 0x7ec0e6, transparent: true, opacity: 0.78 }));
    glass.position.set(x, by + 17.5, z); scene.add(glass);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.2, 0.8, 14), MAT.whitePaint);
    cap.position.set(x, by + 19.4, z); scene.add(cap);
    const rGrp = new THREE.Group(); rGrp.position.set(x, by + 21.2, z);
    rGrp.add(new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.55, 0.45), MAT.yellowMetal));
    scene.add(rGrp);
    RF.solidCyl(x, z, 3.5, by, by + 20, 'tower', label || 'Radar Tower');
    RF.radars.push({ group: rGrp, speed: 1.45 });
  }
  function addWaterTower(x, z) {
    const by = RF.baseTerrainY(x, z);
    [[-2.2, -2.2], [2.2, -2.2], [2.2, 2.2], [-2.2, 2.2]].forEach(function (pt) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 14, 8), MAT.darkSteel);
      leg.position.set(x + pt[0], by + 7, z + pt[1]); scene.add(leg);
      RF.solidCyl(x + pt[0], z + pt[1], 0.42, by, by + 14, 'pillar');
    });
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 6.2, 16), MAT.waterTank);
    tank.position.set(x, by + 17.2, z); scene.add(tank);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.5, 2.8, 16), MAT.lightSteel);
    roof.position.set(x, by + 21.7, z); scene.add(roof);
  }
  function addTelecomTower(x, z, h) {
    const by = RF.baseTerrainY(x, z);
    for (let t = 0; t < 5; t++) {
      const y0 = by + t * (h / 5);
      const w = lerp(4.6, 1.2, t / 5);
      const m = t % 2 === 0 ? MAT.redSteel : MAT.whitePaint;
      const ring = new THREE.Mesh(new THREE.BoxGeometry(w, 0.25, w), m);
      ring.position.set(x, y0 + h / 10, z); scene.add(ring);
    }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.45, h, 8), MAT.redSteel);
    mast.position.set(x, by + h * 0.5, z); scene.add(mast);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), MAT.redBeacon.clone());
    b.position.set(x, by + h + 0.6, z); scene.add(b);
    RF.beacons.push({ mesh: b, phase: 0.4, speed: 3.1 });
    RF.solidBox(x, z, 3.6, 3.6, by, by + h, 'tower', 'Telecom Tower');
  }

  addTelecomTower(-360, 40, 44);
  addWaterTower(-250, 120);
  addWaterTower(255, -155);
  addRadarTower(198, -280, 'Bay Radar');

  // --------------------------------------------------------------------------
  // 10. DENSE 3D JUNGLE RESERVE + VALLEY TREES + INSTANCED GREEN GRASS
  // --------------------------------------------------------------------------
  function addPineTree(x, z, scale) {
    const y = RF.baseTerrainY(x, z), s = scale || (0.85 + rand() * 0.55);
    const g = new THREE.Group(); g.position.set(x, y, z);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * s, 0.34 * s, 3.2 * s, 7), MAT.wood);
    tr.position.y = 1.6 * s; g.add(tr);
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(
        new THREE.ConeGeometry((2.4 - i * 0.55) * s, (3.4 - i * 0.4) * s, 7),
        new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x224f27 : 0x2d6431, roughness: 0.9 })
      );
      c.position.y = (4.0 + i * 1.9) * s; g.add(c);
    }
    scene.add(g);
    RF.solidCyl(x, z, 0.34 * s, y, y + 6 * s, 'tree', 'Pine');
  }
  function addBroadleafTree(x, z, scale) {
    const y = RF.baseTerrainY(x, z), s = scale || (0.9 + rand() * 0.55);
    const g = new THREE.Group(); g.position.set(x, y, z);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * s, 0.42 * s, 4.0 * s, 7), MAT.wood);
    tr.position.y = 2.0 * s; g.add(tr);
    const lm = new THREE.MeshStandardMaterial({ color: rand() > 0.5 ? 0x2e7d32 : 0x438e36, roughness: 0.88 });
    const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.5 * s, 0), lm); c1.position.y = 5.4 * s;
    const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.7 * s, 0), lm); c2.position.set(1.3 * s, 4.6 * s, 0.7 * s);
    g.add(c1, c2); scene.add(g);
    RF.solidCyl(x, z, 0.38 * s, y, y + 6 * s, 'tree', 'Jungle Tree');
  }

  // Dense East Valley JUNGLE (x = 278..470, z = -190..-14)
  for (let i = 0; i < 120; i++) {
    const jx = randRange(286, 468), jz = randRange(-186, -24);
    if (RF.isOnRoad(jx, jz, 12)) continue;
    if (rand() > 0.35) addBroadleafTree(jx, jz, 1.0 + rand() * 0.65);
    else addPineTree(jx, jz, 1.0 + rand() * 0.55);
  }
  RF.zones.push({ name: 'JUNGLE', x: 378, z: -102 });

  // Outer valley trees
  for (let i = 0; i < 140; i++) {
    const tx = randRange(-480, 480), tz = randRange(-480, 480);
    if (Math.abs(tx - riverCenterX(tz)) < riverHalfWidth(tz) + 10) continue;
    if (RF.isOnRoad(tx, tz, 11)) continue;
    if (Math.abs(tx + 175) < 105 && Math.abs(tz + 20) < 125) continue;
    if (Math.abs(tx - 175) < 105 && Math.abs(tz + 20) < 125) continue;
    if (Math.abs(tx + 172) < 68 && Math.abs(tz - 188) < 62) continue;
    if (Math.abs(tx + 295) < 50 && Math.abs(tz - 155) < 42) continue;
    if (Math.abs(tx - 376) < 110 && Math.abs(tz - 225) < 122) continue;
    if (Math.abs(tx + 205) < 100 && Math.abs(tz + 265) < 72) continue;
    addPineTree(tx, tz);
  }

  // 4,500 Instanced 3D Green Grass Tufts (1 draw call — 60 FPS!)
  (function () {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
      -0.28, 0, 0, 0.28, 0, 0, 0, 0.92, 0.08,
      0, 0, -0.28, 0, 0, 0.28, 0.08, 0.92, 0,
    ]), 3));
    geo.computeVertexNormals();
    const inst = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x5da13d, roughness: 0.9, side: THREE.DoubleSide }), 4500);
    const dummy = new THREE.Object3D(), tint = new THREE.Color();
    let placed = 0;
    for (let i = 0; i < 12000 && placed < 4500; i++) {
      const gx = randRange(-490, 490), gz = randRange(-490, 490);
      if (Math.abs(gx - riverCenterX(gz)) < riverHalfWidth(gz) + 5) continue;
      if (RF.isOnRoad(gx, gz, 6)) continue;
      if (Math.abs(gx + 175) < 88 && Math.abs(gz + 20) < 112) continue;
      if (Math.abs(gx - 175) < 88 && Math.abs(gz + 20) < 112) continue;
      if (Math.abs(gx - 376) < 104 && Math.abs(gz - 225) < 118) continue;
      const gy = RF.baseTerrainY(gx, gz);
      if (gy < 0.1 || gy > 24) continue;
      dummy.position.set(gx, gy - 0.04, gz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      const s = 0.75 + rand() * 1.1; dummy.scale.set(s, s, s); dummy.updateMatrix();
      inst.setMatrixAt(placed, dummy.matrix);
      tint.setHSL(0.25 + rand() * 0.06, 0.45 + rand() * 0.18, 0.34 + rand() * 0.16);
      inst.setColorAt(placed, tint);
      placed++;
    }
    inst.count = placed;
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    scene.add(inst);
  })();

  buildArmyBase();
  buildMegaFlowerGarden();

  // Per-frame world animation hook
  let _wt = 0;
  RF.updateWorld = function (dt) {
    _wt += dt || 0.016;
    const cycleLen = 14.0;
    for (let i = 0; i < RF.trafficLights.length; i++) {
      const tl = RF.trafficLights[i];
      const t = ((_wt + tl.phase * cycleLen) % cycleLen) / cycleLen;
      if (t < 0.42) { tl.green.color.setHex(0x28ff5c); tl.yellow.color.setHex(0x3a2e08); tl.red.color.setHex(0x3a0f0f); }
      else if (t < 0.52) { tl.green.color.setHex(0x0b3618); tl.yellow.color.setHex(0xffcb2b); tl.red.color.setHex(0x3a0f0f); }
      else { tl.green.color.setHex(0x0b3618); tl.yellow.color.setHex(0x3a2e08); tl.red.color.setHex(0xff2e2e); }
    }
    for (let i = 0; i < RF.beacons.length; i++) {
      const b = RF.beacons[i];
      b.mesh.material.color.setHex(Math.sin(_wt * b.speed + b.phase) > 0.25 ? 0xff2b2b : 0x3f0a0a);
    }
    for (let i = 0; i < RF.radars.length; i++) RF.radars[i].group.rotation.y += RF.radars[i].speed * (dt || 0.016);
    if (RF.waterMesh) RF.waterMesh.position.y = -1.25 + Math.sin(_wt * 1.4) * 0.08;
  };

  console.log('[Ridgefront 3D] Mega v3 Part 1 world.js loaded — Army Base, Flower Garden, Jungle, 1800x1800 world');
})();