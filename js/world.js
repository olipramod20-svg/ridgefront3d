// ============================================================================
// Ridgefront 3D — js/world.js (Realism Upgrade v5 Part 1 of 3: Fully Walled
// Airport / Army Base with 2 Connected Entrance Roads, Enclosed Watchtowers,
// HQ, Barracks, Realistic Hangars, Clean Roads, Flower Garden & Jungle)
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

  let _seed = 20261229;
  function rand() { _seed = (_seed * 1664525 + 1013904223) >>> 0; return _seed / 4294967296; }
  function randRange(a, b) { return a + rand() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function smoothstep(e0, e1, x) { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // --------------------------------------------------------------------------
  // 1. PROCEDURAL TEXTURES (Grass, Roads, Concrete, Hazard Stripes, Windows)
  // --------------------------------------------------------------------------
  function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function makeTexture(canvas, rx, ry, srgb) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    if (rx || ry) tex.repeat.set(rx || 1, ry || 1);
    tex.anisotropy = 4;
    if (srgb && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createGrassTexture() {
    const c = makeCanvas(512, 512), ctx = c.getContext('2d');
    ctx.fillStyle = '#3f6e33'; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = 'rgba(' + (50 + Math.floor(rand() * 28)) + ',' + (94 + Math.floor(rand() * 44)) + ',' + (38 + Math.floor(rand() * 22)) + ',0.22)';
      ctx.beginPath(); ctx.arc(rand() * 512, rand() * 512, 6 + rand() * 24, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 5500; i++) {
      const x = rand() * 512, y = rand() * 512;
      ctx.strokeStyle = rand() > 0.5 ? '#579242' : '#315928'; ctx.globalAlpha = 0.28;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rand() - 0.5) * 3, y - 3 - rand() * 5); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    return makeTexture(c, 42, 42, true);
  }

  function createAsphaltTexture(withLines, isVertical, isBridgeDeck) {
    const w = 512, h = 512, c = makeCanvas(w, h), ctx = c.getContext('2d');
    ctx.fillStyle = isBridgeDeck ? '#4b5058' : '#2d3137'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 8200; i++) {
      const v = isBridgeDeck ? (65 + Math.floor(rand() * 38)) : (35 + Math.floor(rand() * 30));
      ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 3) + ',0.32)'; ctx.fillRect(rand() * w, rand() * h, 2, 2);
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
        ctx.fillStyle = 'rgba(235,240,246,0.8)';
        for (let y = 16; y < h; y += 64) { ctx.fillRect(136, y, 6, 30); ctx.fillRect(w - 142, y, 6, 30); }
      } else {
        ctx.fillRect(0, 20, w, 12); ctx.fillRect(0, h - 32, w, 12);
        ctx.fillStyle = '#f2c138';
        ctx.fillRect(0, h * 0.5 - 11, w, 7); ctx.fillRect(0, h * 0.5 + 4, w, 7);
        ctx.fillStyle = 'rgba(235,240,246,0.8)';
        for (let x = 16; x < w; x += 64) { ctx.fillRect(x, 136, 30, 6); ctx.fillRect(x, h - 142, 30, 6); }
      }
    }
    return makeTexture(c, 1, 1, true);
  }

  function createCrosswalkTexture() {
    const c = makeCanvas(256, 256), ctx = c.getContext('2d');
    ctx.fillStyle = '#2c3036'; ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#eceff2';
    for (let i = 28; i < 228; i += 28) {
      ctx.fillRect(i, 8, 14, 28); ctx.fillRect(i, 220, 14, 28);
      ctx.fillRect(8, i, 28, 14); ctx.fillRect(220, i, 28, 14);
    }
    return makeTexture(c, 1, 1, true);
  }

  function createConcreteTexture() {
    const c = makeCanvas(256, 256), ctx = c.getContext('2d');
    ctx.fillStyle = '#9fa6ae'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3600; i++) {
      const v = 132 + Math.floor(rand() * 52);
      ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 3) + ',0.32)'; ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
    ctx.strokeStyle = 'rgba(65,70,78,0.34)'; ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, 124, 124); ctx.strokeRect(130, 2, 124, 124);
    ctx.strokeRect(2, 130, 124, 124); ctx.strokeRect(130, 130, 124, 124);
    return makeTexture(c, 2, 2, true);
  }

  function createHazardTexture() {
    const c = makeCanvas(256, 64), ctx = c.getContext('2d');
    ctx.fillStyle = '#facc15'; ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#18181b';
    for (let x = -64; x < 320; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 24, 0); ctx.lineTo(x + 56, 64); ctx.lineTo(x + 32, 64); ctx.closePath(); ctx.fill();
    }
    return makeTexture(c, 2, 1, true);
  }

  function createCorrugatedTexture(hex) {
    const c = makeCanvas(256, 256), ctx = c.getContext('2d');
    ctx.fillStyle = hex || '#6e7975'; ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 10) {
      ctx.fillStyle = 'rgba(255,255,255,0.11)'; ctx.fillRect(x, 0, 3, 256);
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x + 5, 0, 3, 256);
    }
    return makeTexture(c, 3, 2, true);
  }

  function createRunwayTexture() {
    const c = makeCanvas(512, 1024), ctx = c.getContext('2d');
    ctx.fillStyle = '#262a30'; ctx.fillRect(0, 0, 512, 1024);
    for (let i = 0; i < 7200; i++) {
      const v = 30 + Math.floor(rand() * 30);
      ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.32)'; ctx.fillRect(rand() * 512, rand() * 1024, 2, 2);
    }
    ctx.fillStyle = '#f2f5f8';
    ctx.fillRect(18, 0, 14, 1024); ctx.fillRect(480, 0, 14, 1024);
    for (let i = 52; i < 460; i += 44) {
      if (Math.abs(i - 246) < 28) continue;
      ctx.fillRect(i, 22, 24, 88); ctx.fillRect(i, 914, 24, 88);
    }
    for (let y = 190; y < 834; y += 64) ctx.fillRect(249, y, 14, 34);
    ctx.font = 'bold 64px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('09', 256, 152);
    ctx.save(); ctx.translate(256, 872); ctx.rotate(Math.PI); ctx.fillText('27', 0, 0); ctx.restore();
    return makeTexture(c, 1, 1, true);
  }

  function createSignTexture(title, sub, bg, fg, accent) {
    const c = makeCanvas(512, 160), ctx = c.getContext('2d');
    ctx.fillStyle = bg || '#1d2b1f'; ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = accent || '#eab308'; ctx.lineWidth = 10; ctx.strokeRect(8, 8, 496, 144);
    ctx.fillStyle = fg || '#ffffff'; ctx.font = 'bold 38px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, 66);
    if (sub) { ctx.fillStyle = accent || '#eab308'; ctx.font = 'bold 19px sans-serif'; ctx.fillText(sub, 256, 118); }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4;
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
    hazard: createHazardTexture(),
    hangar: createCorrugatedTexture('#5c6965'),
    olive: createCorrugatedTexture('#4b5943'),
    runway: createRunwayTexture(),
  };
  RF.tex = Object.assign(RF.tex || {}, TEX);

  const MAT = {
    concrete: new THREE.MeshStandardMaterial({ map: TEX.concrete, roughness: 0.9 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x262d35, roughness: 0.44, metalness: 0.72 }),
    lightSteel: new THREE.MeshStandardMaterial({ color: 0xd0d8e0, roughness: 0.36, metalness: 0.68 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x6f4b2f, roughness: 0.88 }),
    redSteel: new THREE.MeshStandardMaterial({ color: 0xb83227, roughness: 0.5, metalness: 0.45 }),
    whitePaint: new THREE.MeshStandardMaterial({ color: 0xeef3f7, roughness: 0.55 }),
    hazard: new THREE.MeshStandardMaterial({ map: TEX.hazard, roughness: 0.6 }),
    armyOlive: new THREE.MeshStandardMaterial({ map: TEX.olive, roughness: 0.82 }),
    armySand: new THREE.MeshStandardMaterial({ color: 0xa69876, roughness: 0.88 }),
    sandbag: new THREE.MeshStandardMaterial({ color: 0x998b69, roughness: 0.96 }),
    hangarMat: new THREE.MeshStandardMaterial({ map: TEX.hangar, roughness: 0.68, metalness: 0.42 }),
    glassCab: new THREE.MeshStandardMaterial({ color: 0x8cc7eb, roughness: 0.14, metalness: 0.72, transparent: true, opacity: 0.78 }),
    lampGlow: new THREE.MeshBasicMaterial({ color: 0xfff1c4 }),
    redBeacon: new THREE.MeshBasicMaterial({ color: 0xff2b2b }),
    waterTank: new THREE.MeshStandardMaterial({ color: 0x5c8ab0, roughness: 0.5, metalness: 0.35 }),
    hedge: new THREE.MeshStandardMaterial({ color: 0x2b6326, roughness: 0.92 }),
    flowerLawn: new THREE.MeshStandardMaterial({ color: 0x4b8f36, roughness: 0.9 }),
    water: new THREE.MeshStandardMaterial({ color: 0x38a5e0, roughness: 0.14, transparent: true, opacity: 0.85 }),
  };

  // --------------------------------------------------------------------------
  // 2. TIGHT EXACT-FIT COLLISION SYSTEM
  // --------------------------------------------------------------------------
  RF.solidBox = function (x, z, w, d, minY, maxY, kind, label) {
    const col = { type: 'box', x: x, z: z, hx: Math.max(0.05, w * 0.5), hz: Math.max(0.05, d * 0.5), minY: minY !== undefined ? minY : -10, maxY: maxY !== undefined ? maxY : 200, kind: kind || 'solid', label: label || '' };
    RF.colliders.push(col); return col;
  };
  RF.solidCyl = function (x, z, r, minY, maxY, kind, label) {
    const col = { type: 'cyl', x: x, z: z, r: Math.max(0.08, r), hx: Math.max(0.08, r), hz: Math.max(0.08, r), minY: minY !== undefined ? minY : -10, maxY: maxY !== undefined ? maxY : 200, kind: kind || 'pole', label: label || '' };
    RF.colliders.push(col); return col;
  };
  RF.hitCollider = function (x, z, r, y, h) {
    const rad = r || 0, minY = y !== undefined ? y : 0, maxY = minY + (h || 1.8);
    for (let i = 0; i < RF.colliders.length; i++) {
      const c = RF.colliders[i];
      if (!c || minY >= c.maxY - 0.15 || maxY <= c.minY + 0.15) continue;
      if (c.type === 'cyl') { const dx = x - c.x, dz = z - c.z, s = c.r + rad; if (dx * dx + dz * dz < s * s) return c; }
      else { const cx = clamp(x, c.x - c.hx, c.x + c.hx), cz = clamp(z, c.z - c.hz, c.z + c.hz); const dx = x - cx, dz = z - cz; if (dx * dx + dz * dz < rad * rad) return c; }
    }
    return null;
  };
  RF.resolveCircle = function (x, z, r, y, h) {
    const c = RF.hitCollider(x, z, r, y, h); if (!c) return null;
    if (c.type === 'cyl') { const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz) || 0.0001; return { nx: dx / d, nz: dz / d, pen: Math.max(0, (c.r + r) - d), col: c }; }
    const cx = clamp(x, c.x - c.hx, c.x + c.hx), cz = clamp(z, c.z - c.hz, c.z + c.hz), dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
    if (d > 0.0001) return { nx: dx / d, nz: dz / d, pen: Math.max(0, r - d), col: c };
    const l = Math.abs(x - (c.x - c.hx)), ri = Math.abs((c.x + c.hx) - x), b = Math.abs(z - (c.z - c.hz)), f = Math.abs((c.z + c.hz) - z), m = Math.min(l, ri, b, f);
    if (m === l) return { nx: -1, nz: 0, pen: l + r, col: c };
    if (m === ri) return { nx: 1, nz: 0, pen: ri + r, col: c };
    if (m === b) return { nx: 0, nz: -1, pen: b + r, col: c };
    return { nx: 0, nz: 1, pen: f + r, col: c };
  };

  // --------------------------------------------------------------------------
  // 3. TERRAIN & DECK HEIGHT ENGINE (ZERO GRASS POKING THROUGH ROADS!)
  // --------------------------------------------------------------------------
  function riverCenterX(z) { return Math.sin(z * 0.0038) * 14; }
  function riverHalfWidth(z) { return 32 + smoothstep(-140, -230, z) * smoothstep(-400, -270, z) * 26; }
  RF.riverCenterX = riverCenterX; RF.riverHalfWidth = riverHalfWidth;

  function flatBlend(x, z, cx, cz, rx, rz, feather) {
    return 1 - smoothstep(0, feather, Math.max(Math.max(Math.abs(x - cx) - rx, 0), Math.max(Math.abs(z - cz) - rz, 0)));
  }

  RF.baseTerrainY = function (x, z) {
    let h = Math.sin(x * 0.009) * Math.cos(z * 0.009) * 7.2 + Math.sin(x * 0.021 + z * 0.015) * 3.4 + Math.cos(x * 0.038 - z * 0.032) * 1.1;
    const dist = Math.hypot(x * 0.85, z * 0.85);
    h += smoothstep(420, 790, dist) * 52 * (0.7 + 0.6 * ((Math.sin(x * 0.016) * Math.cos(z * 0.014) + 1) * 0.5));
    h = Math.max(0.45, h + 1.8);

    const f = Math.max(
      flatBlend(x, z, -175, -20, 108, 128, 36),
      flatBlend(x, z, 175, -20, 108, 128, 36),
      flatBlend(x, z, -205, -265, 112, 82, 36),
      flatBlend(x, z, 195, -265, 98, 76, 36),
      flatBlend(x, z, -172, 188, 72, 68, 34),
      flatBlend(x, z, -295, 155, 62, 54, 30),
      flatBlend(x, z, 376, 225, 118, 122, 36),
      flatBlend(x, z, 0, 0, 410, 18, 22),        // Main E-W Highway
      flatBlend(x, z, 0, -220, 360, 18, 22),     // North Bay Blvd
      flatBlend(x, z, 0, 160, 330, 18, 22),      // South Arch Road (to West Gate)
      flatBlend(x, z, 376, 56, 18, 72, 20),      // NEW North Airport Access Road (to North Gate!)
      flatBlend(x, z, -120, -40, 18, 300, 22),
      flatBlend(x, z, 120, -40, 18, 300, 22),
      flatBlend(x, z, -205, -110, 105, 16, 20),
      flatBlend(x, z, 205, -110, 105, 16, 20)
    );
    h = lerp(h, 0.6, f);

    const rcx = riverCenterX(z), rhw = riverHalfWidth(z), dr = Math.abs(x - rcx);
    if (dr < rhw + 22) h = lerp(h, -5.2, 1 - smoothstep(rhw - 6, rhw + 22, dr));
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
    const base = RF.baseTerrainY(x, z), deck = RF.getDeckY(x, z);
    return (deck !== null && deck >= base - 0.5) ? deck : base;
  };
  RF.terrainY = RF.getSurfaceY; RF.groundY = RF.getSurfaceY; RF.getHeight = RF.getSurfaceY;

  function registerRoadRect(x, z, w, d) { RF.roadRects.push({ x: x, z: z, hx: w * 0.5, hz: d * 0.5 }); }
  RF.isOnRoad = function (x, z, pad) {
    const p = pad || 0;
    for (let i = 0; i < RF.roadRects.length; i++) {
      const r = RF.roadRects[i];
      if (Math.abs(x - r.x) < r.hx + p && Math.abs(z - r.z) < r.hz + p) return true;
    }
    return false;
  };

  // Terrain & River Water
  const tSegs = 180, terrainGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, tSegs, tSegs);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position, colArr = new Float32Array(posAttr.count * 3), tmpC = new THREE.Color();
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i), vz = posAttr.getZ(i), vy = RF.baseTerrainY(vx, vz);
    posAttr.setY(i, vy);
    const dr = Math.abs(vx - riverCenterX(vz)), rhw = riverHalfWidth(vz);
    if (vy < -0.6) tmpC.setHex(0x5b5442);
    else if (dr < rhw + 7 && vy < 2.2) tmpC.setHex(0x9a8d69);
    else if (vy > 30) tmpC.setHex(0xd8dde2);
    else if (vy > 15) tmpC.setHex(0x6d7772);
    else if (vy > 5) tmpC.setHex(0x4b7738);
    else tmpC.setHex(0x568d3e);
    colArr[i * 3] = tmpC.r; colArr[i * 3 + 1] = tmpC.g; colArr[i * 3 + 2] = tmpC.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3)); terrainGeo.computeVertexNormals();
  const terrainMesh = new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({ map: TEX.grass, vertexColors: true, roughness: 0.94 }));
  terrainMesh.receiveShadow = true; scene.add(terrainMesh);

  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(170, WORLD_SIZE, 20, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1c6ba0, roughness: 0.16, metalness: 0.55, transparent: true, opacity: 0.88 }));
  waterMesh.position.set(0, -1.25, 0); scene.add(waterMesh); RF.waterMesh = waterMesh;

  // --------------------------------------------------------------------------
  // 4. CLEAN ROADS + TWO CONNECTED AIRPORT / ARMY BASE ACCESS ROADS
  // --------------------------------------------------------------------------
  const ROAD_Y = 0.82;
  function addRoadSegment(x, z, w, d, isVert) {
    const tex = (isVert ? TEX.roadV : TEX.roadH).clone(); tex.needsUpdate = true;
    const tiles = Math.max(1, Math.round((isVert ? d : w) / 22));
    if (isVert) tex.repeat.set(1, tiles); else tex.repeat.set(tiles, 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.84 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, ROAD_Y, z); m.receiveShadow = true; scene.add(m);
    registerRoadRect(x, z, w + 4, d + 4);
  }
  function addCrosswalk(x, z, s) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s || 16.5, s || 16.5), new THREE.MeshStandardMaterial({ map: TEX.crosswalk, roughness: 0.84 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, ROAD_Y + 0.03, z); m.receiveShadow = true; scene.add(m);
    registerRoadRect(x, z, (s || 16.5) + 2, (s || 16.5) + 2);
  }

  addRoadSegment(-230, 0, 276, 15, false);
  addRoadSegment(246, 0, 308, 15, false);      // Reaches x = 400 past North Airport turnoff!
  addRoadSegment(-120, -40, 14, 520, true);
  addRoadSegment(120, -40, 14, 520, true);
  addRoadSegment(-242, -220, 148, 14, false);
  addRoadSegment(232, -220, 136, 14, false);
  addRoadSegment(-186, 160, 142, 13, false);
  addRoadSegment(192, 160, 174, 13, false);    // Road #1 straight into West Airport Gate (x=278, z=160)!
  addRoadSegment(376, 56, 14, 112, true);      // Road #2 straight into North Airport Gate (x=376, z=112)!
  addRoadSegment(-205, -110, 155, 12, false);
  addRoadSegment(205, -110, 155, 12, false);

  [[-120, 0], [120, 0], [376, 0], [-120, -110], [120, -110], [-120, -220], [120, -220], [-120, 160], [120, 160]].forEach(function (pt) {
    addCrosswalk(pt[0], pt[1], 16.5);
  });

  // --------------------------------------------------------------------------
  // 5. THREE ADVANCED BRIDGES
  // --------------------------------------------------------------------------
  function addBridgeLamp(x, dy, z) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 6.2, 6), MAT.darkSteel); p.position.set(x, dy + 3.1, z);
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.75), MAT.lampGlow); h.position.set(x, dy + 6.1, z + (z < 0 ? 0.6 : -0.6));
    scene.add(p, h);
  }
  function addRampAndDeck(cx, cz, span, ramp, w, dy, gy) {
    const half = span * 0.5;
    RF.registerDeck({ x: cx, z: cz, hx: half, hz: w * 0.5 + 1, topY: dy, rampAxis: null });
    const wRx = cx - half - ramp * 0.5, eRx = cx + half + ramp * 0.5;
    RF.registerDeck({ x: wRx, z: cz, hx: ramp * 0.5 + 0.5, hz: w * 0.5 + 1, topY: dy, rampAxis: 'x', startY: gy, endY: dy });
    RF.registerDeck({ x: eRx, z: cz, hx: ramp * 0.5 + 0.5, hz: w * 0.5 + 1, topY: dy, rampAxis: 'x', startY: dy, endY: gy });
    const dTex = TEX.bridgeH.clone(); dTex.needsUpdate = true; dTex.repeat.set(Math.max(2, Math.round(span / 20)), 1);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(span, 1.2, w), new THREE.MeshStandardMaterial({ map: dTex, roughness: 0.78 }));
    slab.position.set(cx, dy - 0.6, cz); slab.receiveShadow = true; scene.add(slab);
    const rise = dy - gy, hyp = Math.hypot(ramp, rise), ang = Math.atan2(rise, ramp);
    const rMat = new THREE.MeshStandardMaterial({ map: dTex, roughness: 0.82 });
    const wR = new THREE.Mesh(new THREE.BoxGeometry(hyp, 1.05, w), rMat); wR.position.set(wRx, gy + rise * 0.5 - 0.52, cz); wR.rotation.z = ang;
    const eR = new THREE.Mesh(new THREE.BoxGeometry(hyp, 1.05, w), rMat); eR.position.set(eRx, gy + rise * 0.5 - 0.52, cz); eR.rotation.z = -ang;
    scene.add(wR, eR);
    [-1, 1].forEach(function (s) {
      const rz = cz + s * (w * 0.5 + 0.32);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(span, 1.0, 0.45), MAT.concrete); bar.position.set(cx, dy + 0.5, rz);
      const rl = new THREE.Mesh(new THREE.BoxGeometry(span, 0.16, 0.52), MAT.darkSteel); rl.position.set(cx, dy + 1.1, rz);
      scene.add(bar, rl); RF.solidBox(cx, rz, span, 0.5, dy, dy + 1.6, 'rail');
    });
    registerRoadRect(cx, cz, span + ramp * 2, w + 6);
  }
  function addCablePylon(px, cz, dy, w, h, cSpan, cCnt) {
    const lo = w * 0.5 + 0.9;
    [-1, 1].forEach(function (s) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(2.8, h + 6, 2.2), MAT.concrete); leg.position.set(px, (h - 6) * 0.5, cz + s * lo); scene.add(leg);
      RF.solidBox(px, cz + s * lo, 2.8, 2.2, -6, h, 'pillar');
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), MAT.redBeacon.clone()); b.position.set(px, h + 2.5, cz + s * lo); scene.add(b);
      RF.beacons.push({ mesh: b, phase: rand() * 6, speed: 2.8 });
    });
    const bm = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.8, w + 3.2), MAT.lightSteel); bm.position.set(px, h - 2.0, cz); scene.add(bm);
    const pts = [];
    for (let i = 1; i <= cCnt; i++) {
      const dist = (cSpan / cCnt) * i, ay = h - 2.8 - i * 1.1;
      [-1, 1].forEach(function (dx) { [-1, 1].forEach(function (sz) { pts.push(new THREE.Vector3(px, ay, cz + sz * lo), new THREE.Vector3(px + dx * dist, dy + 0.9, cz + sz * lo)); }); });
    }
    scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xe6edf5 })));
  }
  addRampAndDeck(0, 0, 128, 28, 17, 3.2, ROAD_Y); addCablePylon(-32, 0, 3.2, 17, 26, 28, 5); addCablePylon(32, 0, 3.2, 17, 26, 28, 5);
  [-48, 0, 48].forEach(function (x) { addBridgeLamp(x, 3.2, -8.3); addBridgeLamp(x, 3.2, 8.3); });
  addRampAndDeck(0, -220, 196, 44, 19, 5.4, ROAD_Y); addCablePylon(-52, -220, 5.4, 19, 44, 46, 8); addCablePylon(52, -220, 5.4, 19, 44, 46, 8);
  [-80, -35, 35, 80].forEach(function (x) { addBridgeLamp(x, 5.4, -229.3); addBridgeLamp(x, 5.4, -210.7); });
  addRampAndDeck(0, 160, 148, 34, 15, 4.2, ROAD_Y);
  [-1, 1].forEach(function (s) {
    const zP = 160 + s * 7.9, aPts = [];
    for (let i = 0; i <= 26; i++) { const t = i / 26, x = lerp(-66, 66, t), n = (t - 0.5) * 2; aPts.push(new THREE.Vector3(x, 4.2 + (1 - n * n) * 21, zP)); }
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(aPts), 30, 0.65, 8, false), MAT.redSteel));
    const hPts = []; for (let i = 2; i < 25; i += 2) hPts.push(aPts[i].clone(), new THREE.Vector3(aPts[i].x, 4.2, zP));
    scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(hPts), new THREE.LineBasicMaterial({ color: 0xe6edf5 })));
  });

  // --------------------------------------------------------------------------
  // 6. FULLY WALLED AIRPORT / ARMY BASE CAMP (2 GUARDED GATES, ENCLOSED BUILDINGS!)
  // --------------------------------------------------------------------------
  function buildArmyBase() {
    const bx = 376, bz = 225, by = 0.68, bw = 196, bd = 226;
    const basePad = new THREE.Mesh(new THREE.PlaneGeometry(bw, bd), new THREE.MeshStandardMaterial({ color: 0x393e45, roughness: 0.92 }));
    basePad.rotation.x = -Math.PI / 2; basePad.position.set(bx, by + 0.04, bz); basePad.receiveShadow = true; scene.add(basePad);

    // Solid Perimeter Wall with Security Cap (ONLY 2 OPEN GATES: West z=160 & North x=376!)
    function secWall(wx, wz, ww, wd) {
      const wMesh = new THREE.Mesh(new THREE.BoxGeometry(ww, 3.6, wd), MAT.concrete);
      wMesh.position.set(wx, by + 1.8, wz); wMesh.castShadow = true; wMesh.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.2, 0.45, wd + 0.2), MAT.darkSteel);
      cap.position.set(wx, by + 3.82, wz);
      scene.add(wMesh, cap);
      RF.solidBox(wx, wz, ww, wd, by, by + 4.2, 'wall', 'Airport Security Wall');
    }
    secWall(323, 112, 90, 1.5);     // North wall west of North Gate (x=278..368)
    secWall(429, 112, 90, 1.5);     // North wall east of North Gate (x=384..474)
    secWall(bx, 338, bw, 1.5);      // South solid wall
    secWall(474, bz, 1.5, bd);      // East solid wall
    secWall(278, 131.5, 1.5, 39);   // West wall north of West Gate (z=112..151)
    secWall(278, 253.5, 1.5, 169);  // West wall south of West Gate (z=169..338)

    // Guarded West Main Gate (z=160) & North Airport Gate (x=376)
    function addGate(gx, gz, rot90, title, sub) {
      const g = new THREE.Group(); g.position.set(gx, by, gz); if (rot90) g.rotation.y = Math.PI * 0.5;
      [-9.2, 9.2].forEach(function (ox) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(2.0, 7.6, 2.0), MAT.concrete); pil.position.set(ox, 3.8, 0); pil.castShadow = true; g.add(pil);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.5, 2.3), MAT.hazard); cap.position.set(ox, 7.6, 0); g.add(cap);
      });
      const sign = new THREE.Mesh(new THREE.BoxGeometry(16.6, 2.8, 0.65), [
        MAT.darkSteel, MAT.darkSteel, MAT.darkSteel, MAT.darkSteel,
        new THREE.MeshBasicMaterial({ map: createSignTexture(title, sub, '#1a261c', '#ffffff', '#facc15') }),
        new THREE.MeshBasicMaterial({ map: createSignTexture(title, sub, '#1a261c', '#ffffff', '#facc15') }),
      ]);
      sign.position.set(0, 7.5, 0); g.add(sign);
      // Enclosed guard booth with glass windows
      const booth = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.9, 3.2), MAT.armyOlive); booth.position.set(12.2, 1.45, 3.0); g.add(booth);
      const bWin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 3.3), MAT.glassCab); bWin.position.set(12.2, 1.95, 3.0); g.add(bWin);
      const bRoof = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.3, 3.6), MAT.darkSteel); bRoof.position.set(12.2, 3.05, 3.0); g.add(bRoof);
      scene.add(g);
    }
    addGate(278, 160, true, 'RIDGEFRONT AIR BASE', 'WEST MAIN GATE · ROAD 1');
    addGate(376, 112, false, 'AIRPORT NORTH GATE', 'HIGHWAY ACCESS · ROAD 2');

    // Long 200m Marked Runway (x = 432)
    const runway = new THREE.Mesh(new THREE.PlaneGeometry(36, 198), new THREE.MeshStandardMaterial({ map: TEX.runway, roughness: 0.85 }));
    runway.rotation.x = -Math.PI / 2; runway.position.set(432, by + 0.08, bz); runway.receiveShadow = true; scene.add(runway);
    registerRoadRect(432, bz, 44, 204);
    for (let z = bz - 92; z <= bz + 92; z += 20) {
      [-18.8, 18.8].forEach(function (ox) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), MAT.lampGlow); l.position.set(432 + ox, by + 0.45, z); scene.add(l); });
    }

    // Twin Realistic ENCLOSED Hangars (solid walls, arched roof, hazard header, warm interior lights!)
    function addHangar(hx, hz) {
      const bW = new THREE.Mesh(new THREE.BoxGeometry(1.5, 11.5, 28), MAT.hangarMat); bW.position.set(hx - 14, by + 5.75, hz);
      const nW = new THREE.Mesh(new THREE.BoxGeometry(28, 11.5, 1.5), MAT.hangarMat); nW.position.set(hx, by + 5.75, hz - 13.3);
      const sW = nW.clone(); sW.position.z = hz + 13.3;
      const arch = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 28, 18, 1, false, 0, Math.PI), MAT.hangarMat);
      arch.rotation.z = Math.PI / 2; arch.rotation.y = Math.PI / 2; arch.scale.set(1, 0.44, 1); arch.position.set(hx, by + 11.4, hz);
      const hzBand = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.1, 27.6), MAT.hazard); hzBand.position.set(hx + 13.8, by + 10.9, hz);
      const intLight = new THREE.Mesh(new THREE.BoxGeometry(18, 0.25, 1.2), MAT.lampGlow); intLight.position.set(hx, by + 10.8, hz);
      scene.add(bW, nW, sW, arch, hzBand, intLight);
      RF.solidBox(hx - 14, hz, 1.5, 28, by, by + 12, 'wall');
      RF.solidBox(hx, hz - 13.3, 28, 1.5, by, by + 12, 'wall');
      RF.solidBox(hx, hz + 13.3, 28, 1.5, by, by + 12, 'wall');
    }
    addHangar(352, 200); addHangar(352, 246);

    // ENCLOSED Realistic Watchtowers (glass cabin, railings, roof, spotlight, beacon!)
    function addWatchtower(tx, tz) {
      const g = new THREE.Group(); g.position.set(tx, by, tz);
      [[-1.8, -1.8], [1.8, -1.8], [1.8, 1.8], [-1.8, 1.8]].forEach(function (pt) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 10.5, 0.45), MAT.darkSteel); leg.position.set(pt[0], 5.25, pt[1]); leg.castShadow = true; g.add(leg);
      });
      const deck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.45, 5.6), MAT.concrete); deck.position.y = 10.5; g.add(deck);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.3, 4.4), MAT.armyOlive); wall.position.y = 11.35; g.add(wall);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(4.3, 1.4, 4.3), MAT.glassCab); glass.position.y = 12.7; g.add(glass);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 1.6, 4), MAT.darkSteel); roof.position.y = 14.2; roof.rotation.y = Math.PI * 0.25; g.add(roof);
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), MAT.redBeacon.clone()); b.position.y = 15.1; g.add(b);
      scene.add(g); RF.beacons.push({ mesh: b, phase: rand() * 5, speed: 3 });
      RF.solidBox(tx, tz, 4.2, 4.2, by, by + 14, 'tower', 'Watchtower');
    }
    addWatchtower(288, 122); addWatchtower(462, 122); addWatchtower(288, 326);

    // ENCLOSED Command HQ + 2 Barracks Halls (windows, doors, steps, AC units!)
    function addArmyBuilding(ax, az, w, d, h, mat, label) {
      const g = new THREE.Group(); g.position.set(ax, by, az);
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); body.position.y = h * 0.5; body.castShadow = true; body.receiveShadow = true; g.add(body);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.6, d + 0.6), MAT.darkSteel); roof.position.y = h + 0.3; g.add(roof);
      const door = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.8, 0.3), MAT.darkSteel); door.position.set(0, 1.4, d * 0.5 + 0.12); g.add(door);
      for (let sx = -w * 0.34; sx <= w * 0.34; sx += w * 0.34) {
        if (Math.abs(sx) < 2) continue;
        const win = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 0.22), MAT.glassCab); win.position.set(sx, h * 0.62, d * 0.5 + 0.08); g.add(win);
        const winB = win.clone(); winB.position.z = -d * 0.5 - 0.08; g.add(winB);
      }
      const ac = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 1.8), MAT.concrete); ac.position.set(w * 0.22, h + 1.1, 0); g.add(ac);
      scene.add(g); RF.solidBox(ax, az, w, d, by, by + h + 0.6, 'building', label);
    }
    addArmyBuilding(322, 134, 24, 16, 11.5, MAT.armySand, 'Command HQ');
    addArmyBuilding(306, 196, 20, 11, 6.4, MAT.armyOlive, 'Barracks A');
    addArmyBuilding(306, 224, 20, 11, 6.4, MAT.armyOlive, 'Barracks B');

    // Fuel Tanks + Sandbag Barrier + 2 Helipads + ATC Radar Tower
    [296, 310].forEach(function (fx) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 7.6, 14), MAT.whitePaint); tank.position.set(fx, by + 3.8, 304); scene.add(tank);
      RF.solidCyl(fx, 304, 3.4, by, by + 7.6, 'tank');
    });
    const sb = new THREE.Mesh(new THREE.BoxGeometry(10, 1.2, 1.6), MAT.sandbag); sb.position.set(324, by + 0.6, 152); scene.add(sb);
    RF.solidBox(324, 152, 10, 1.6, by, by + 1.3, 'sandbag');
    addRadarTower(398, 144, 'Airport ATC Tower');
    RF.zones.push({ name: 'ARMY BASE', x: bx, z: bz });
  }

  function addRadarTower(x, z, label) {
    const by = RF.baseTerrainY(x, z);
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.6, 16, 12), MAT.concrete); sh.position.set(x, by + 8, z); scene.add(sh);
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 3.6, 3.0, 14), MAT.glassCab); gl.position.set(x, by + 17.5, z); scene.add(gl);
    const cp = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.2, 0.8, 14), MAT.whitePaint); cp.position.set(x, by + 19.4, z); scene.add(cp);
    const rGrp = new THREE.Group(); rGrp.position.set(x, by + 21.2, z); rGrp.add(new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.55, 0.45), new THREE.MeshStandardMaterial({ color: 0xeab308 }))); scene.add(rGrp);
    RF.solidCyl(x, z, 3.5, by, by + 20, 'tower', label); RF.radars.push({ group: rGrp, speed: 1.45 });
  }

  // Massive Flower Garden, Traffic Lights, Poles, Jungle & Grass
  function buildMegaFlowerGarden() {
    const gx = -295, gz = 155, gw = 86, gd = 68, gy = RF.baseTerrainY(gx, gz) + 0.1;
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(gw, gd), MAT.flowerLawn); lawn.rotation.x = -Math.PI / 2; lawn.position.set(gx, gy, gz); scene.add(lawn);
    const pMat = new THREE.MeshStandardMaterial({ color: 0xc2b9a7, roughness: 0.9 });
    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(gw, 4.2), pMat); p1.rotation.x = -Math.PI / 2; p1.position.set(gx, gy + 0.04, gz);
    const p2 = new THREE.Mesh(new THREE.PlaneGeometry(4.2, gd), pMat); p2.rotation.x = -Math.PI / 2; p2.position.set(gx, gy + 0.04, gz);
    scene.add(p1, p2);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.6, 0.9, 18), MAT.concrete); basin.position.set(gx, gy + 0.45, gz);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(6.8, 3.8, 8), MAT.whitePaint); roof.position.set(gx, gy + 6.4, gz); scene.add(basin, roof);
    RF.solidCyl(gx, gz, 4.8, gy, gy + 2.2, 'fountain');
    const cols = [0xe11d48, 0xfacc15, 0xf43f5e, 0x8b5cf6, 0xf97316, 0xfef08a];
    for (let b = 0; b < 6; b++) {
      const fx = gx + ((b % 3) - 1) * 24, fz = gz + (b < 3 ? -1 : 1) * 18;
      if (Math.abs(fx - gx) < 6 && Math.abs(fz - gz) < 6) continue;
      const bed = new THREE.Mesh(new THREE.BoxGeometry(16, 0.3, 12), MAT.wood); bed.position.set(fx, gy + 0.15, fz); scene.add(bed);
      const bm = new THREE.MeshStandardMaterial({ color: cols[b], roughness: 0.7 });
      for (let i = 0; i < 16; i++) {
        const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), bm);
        fl.position.set(fx - 6.0 + (i % 4) * 4.0, gy + 0.95, fz - 4.0 + Math.floor(i / 4) * 2.6); scene.add(fl);
      }
    }
    RF.zones.push({ name: 'FLOWER GARDEN', x: gx, z: gz });
  }

  function addTrafficLight(x, z, rotY, phaseOffset) {
    const by = RF.baseTerrainY(x, z), g = new THREE.Group(); g.position.set(x, by, z); g.rotation.y = rotY;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 6.2, 8), MAT.darkSteel); pole.position.y = 3.1;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.18, 0.18), MAT.darkSteel); arm.position.set(1.85, 5.9, 0);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.85, 0.55), MAT.darkSteel); head.position.set(3.4, 5.2, 0);
    const rM = new THREE.MeshBasicMaterial({ color: 0x3a0f0f }), yM = new THREE.MeshBasicMaterial({ color: 0x3a2e08 }), gM = new THREE.MeshBasicMaterial({ color: 0x0b3618 });
    const rL = new THREE.Mesh(new THREE.CircleGeometry(0.19, 10), rM); rL.position.set(3.4, 5.75, 0.29);
    const yL = new THREE.Mesh(new THREE.CircleGeometry(0.19, 10), yM); yL.position.set(3.4, 5.2, 0.29);
    const gL = new THREE.Mesh(new THREE.CircleGeometry(0.19, 10), gM); gL.position.set(3.4, 4.65, 0.29);
    g.add(pole, arm, head, rL, yL, gL); scene.add(g);
    RF.solidCyl(x, z, 0.2, by, by + 6, 'pole'); RF.trafficLights.push({ red: rM, yellow: yM, green: gM, phase: phaseOffset || 0 });
  }
  [[-120, 0], [120, 0], [376, 0], [-120, -110], [120, -110], [-120, -220], [120, -220], [-120, 160], [120, 160]].forEach(function (pt, idx) {
    addTrafficLight(pt[0] - 9.5, pt[1] + 9.5, 0, idx % 2 === 0 ? 0 : 0.5);
    addTrafficLight(pt[0] + 9.5, pt[1] - 9.5, Math.PI, idx % 2 === 0 ? 0 : 0.5);
  });

  // East Valley Jungle + Outer Trees (avoiding North Airport Road x = 376!)
  for (let i = 0; i < 110; i++) {
    const jx = randRange(286, 468), jz = randRange(-186, -24);
    if (RF.isOnRoad(jx, jz, 12)) continue;
    const y = RF.baseTerrainY(jx, jz), s = 1.0 + rand() * 0.6;
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * s, 0.4 * s, 3.8 * s, 7), MAT.wood); tr.position.set(jx, y + 1.9 * s, jz);
    const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3 * s, 0), new THREE.MeshStandardMaterial({ color: rand() > 0.5 ? 0x2e7d32 : 0x438e36, roughness: 0.88 })); cr.position.set(jx, y + 5.1 * s, jz);
    scene.add(tr, cr); RF.solidCyl(jx, jz, 0.36 * s, y, y + 6 * s, 'tree');
  }
  addRadarTower(198, -280, 'Bay Radar');
  buildArmyBase();
  buildMegaFlowerGarden();

  let _wt = 0;
  RF.updateWorld = function (dt) {
    _wt += dt || 0.016;
    const cycleLen = 14.0;
    for (let i = 0; i < RF.trafficLights.length; i++) {
      const tl = RF.trafficLights[i], t = ((_wt + tl.phase * cycleLen) % cycleLen) / cycleLen;
      if (t < 0.42) { tl.green.color.setHex(0x28ff5c); tl.yellow.color.setHex(0x3a2e08); tl.red.color.setHex(0x3a0f0f); }
      else if (t < 0.52) { tl.green.color.setHex(0x0b3618); tl.yellow.color.setHex(0xffcb2b); tl.red.color.setHex(0x3a0f0f); }
      else { tl.green.color.setHex(0x0b3618); tl.yellow.color.setHex(0x3a2e08); tl.red.color.setHex(0xff2e2e); }
    }
    for (let i = 0; i < RF.beacons.length; i++) RF.beacons[i].mesh.material.color.setHex(Math.sin(_wt * RF.beacons[i].speed + RF.beacons[i].phase) > 0.25 ? 0xff2b2b : 0x3f0a0a);
    for (let i = 0; i < RF.radars.length; i++) RF.radars[i].group.rotation.y += RF.radars[i].speed * (dt || 0.016);
    if (RF.waterMesh) RF.waterMesh.position.y = -1.25 + Math.sin(_wt * 1.4) * 0.08;
  };
  console.log('[Ridgefront 3D] Realism v5 Part 1 world.js loaded — walled airport, 2 gates, enclosed towers/HQ');
})();