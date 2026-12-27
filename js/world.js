// ============================================================================
// Ridgefront 3D — js/world.js (Part 1 of 4: World, Terrain, Bridges, Roads,
// Grass, Traffic Lights, Electricity Poles, Towers, Airfield & Exact Colliders)
// Optimized for smooth 60 FPS on integrated GPUs (Lenovo i5 / Edge).
// ============================================================================
(function () {
  'use strict';

  const RF = window.RF = window.RF || {};
  const scene = RF.scene;
  const WORLD_SIZE = 1400;
  const HALF_WORLD = WORLD_SIZE * 0.5;
  RF.WORLD_SIZE = WORLD_SIZE;

  // Preserve shared arrays so all modules stay compatible
  RF.colliders = RF.colliders || [];
  RF.houses = RF.houses || [];
  RF.decks = [];
  RF.trafficLights = [];
  RF.beacons = [];
  RF.radars = [];
  RF.windTargets = [];
  RF.roadRects = [];
  RF.worldObjects = [];

  // Deterministic pseudo-random generator for reproducible placement
  let _seed = 20261227;
  function rand() {
    _seed = (_seed * 1664525 + 1013904223) >>> 0;
    return _seed / 4294967296;
  }
  function randRange(a, b) {
    return a + rand() * (b - a);
  }
  function clamp(v, a, b) {
    return v < a ? a : (v > b ? b : v);
  }
  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // --------------------------------------------------------------------------
  // 1. PROCEDURAL CANVAS TEXTURES (Crisp, lightweight, zero external assets)
  // --------------------------------------------------------------------------
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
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

    // Subtle organic meadow mottling
    for (let i = 0; i < 650; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const r = 6 + rand() * 26;
      const g = Math.floor(92 + rand() * 44);
      const red = Math.floor(50 + rand() * 28);
      const b = Math.floor(38 + rand() * 22);
      ctx.fillStyle = 'rgba(' + red + ',' + g + ',' + b + ',0.22)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine grass blade strokes
    for (let i = 0; i < 6500; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const h = 2 + rand() * 6;
      const shade = rand() > 0.5 ? '#558c40' : '#315928';
      ctx.strokeStyle = shade;
      ctx.globalAlpha = 0.25 + rand() * 0.25;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 3, y - h);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    return makeTexture(c, 36, 36, true);
  }

  function createAsphaltTexture(withLines, isVertical, isBridgeDeck) {
    const w = 512;
    const h = 512;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');

    ctx.fillStyle = isBridgeDeck ? '#4b5058' : '#2f3339';
    ctx.fillRect(0, 0, w, h);

    // Aggregate mineral speckle
    for (let i = 0; i < 9000; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const v = isBridgeDeck ? (65 + Math.floor(rand() * 40)) : (35 + Math.floor(rand() * 36));
      ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 3) + ',0.35)';
      ctx.fillRect(x, y, 2, 2);
    }

    // Subtle tire wear bands
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    if (isVertical) {
      ctx.fillRect(105, 0, 56, h);
      ctx.fillRect(351, 0, 56, h);
    } else {
      ctx.fillRect(0, 105, w, 56);
      ctx.fillRect(0, 351, w, 56);
    }

    if (isBridgeDeck) {
      // Concrete expansion joints
      ctx.strokeStyle = 'rgba(20,24,28,0.55)';
      ctx.lineWidth = 4;
      if (isVertical) {
        ctx.beginPath();
        ctx.moveTo(0, 128); ctx.lineTo(w, 128);
        ctx.moveTo(0, 384); ctx.lineTo(w, 384);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(128, 0); ctx.lineTo(128, h);
        ctx.moveTo(384, 0); ctx.lineTo(384, h);
        ctx.stroke();
      }
    }

    if (withLines) {
      // Solid white edge shoulder lines
      ctx.fillStyle = '#e8edf2';
      if (isVertical) {
        ctx.fillRect(22, 0, 12, h);
        ctx.fillRect(w - 34, 0, 12, h);
        // Double yellow center lines
        ctx.fillStyle = '#f2c138';
        ctx.fillRect(w * 0.5 - 12, 0, 8, h);
        ctx.fillRect(w * 0.5 + 4, 0, 8, h);
        // Dashed inner lane dividers
        ctx.fillStyle = 'rgba(235,240,246,0.75)';
        for (let y = 16; y < h; y += 64) {
          ctx.fillRect(138, y, 6, 30);
          ctx.fillRect(w - 144, y, 6, 30);
        }
      } else {
        ctx.fillRect(0, 22, w, 12);
        ctx.fillRect(0, h - 34, w, 12);
        // Double yellow center lines
        ctx.fillStyle = '#f2c138';
        ctx.fillRect(0, h * 0.5 - 12, w, 8);
        ctx.fillRect(0, h * 0.5 + 4, w, 8);
        // Dashed inner lane dividers
        ctx.fillStyle = 'rgba(235,240,246,0.75)';
        for (let x = 16; x < w; x += 64) {
          ctx.fillRect(x, 138, 30, 6);
          ctx.fillRect(x, h - 144, 30, 6);
        }
      }
    }

    return makeTexture(c, 1, 1, true);
  }

  function createCrosswalkTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2d3137';
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 1600; i++) {
      const v = 35 + Math.floor(rand() * 28);
      ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.35)';
      ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
    }

    // Zebra stripes on all 4 edges of intersection box
    ctx.fillStyle = '#eceff2';
    for (let i = 28; i < 228; i += 28) {
      ctx.fillRect(i, 6, 15, 28);
      ctx.fillRect(i, 222, 15, 28);
      ctx.fillRect(6, i, 28, 15);
      ctx.fillRect(222, i, 28, 15);
    }
    return makeTexture(c, 1, 1, true);
  }

  function createConcreteTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#a4abb3';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4500; i++) {
      const v = 135 + Math.floor(rand() * 55);
      ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 3) + ',0.35)';
      ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
    // Panel seam lines
    ctx.strokeStyle = 'rgba(70,76,84,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, 124, 124);
    ctx.strokeRect(130, 2, 124, 124);
    ctx.strokeRect(2, 130, 124, 124);
    ctx.strokeRect(130, 130, 124, 124);
    return makeTexture(c, 2, 2, true);
  }

  function createWoodTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#735032';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 3) {
      const shade = Math.floor((rand() - 0.5) * 28);
      ctx.fillStyle = 'rgba(' + (115 + shade) + ',' + (80 + shade) + ',' + (48 + shade) + ',0.6)';
      ctx.fillRect(0, y, 256, 2 + rand() * 2);
    }
    ctx.strokeStyle = 'rgba(35,20,10,0.45)';
    ctx.lineWidth = 2;
    for (let x = 0; x < 256; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
    return makeTexture(c, 1, 2, true);
  }

  function createRunwayTexture() {
    const c = makeCanvas(512, 1024);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2b2f35';
    ctx.fillRect(0, 0, 512, 1024);

    for (let i = 0; i < 8000; i++) {
      const v = 32 + Math.floor(rand() * 34);
      ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.32)';
      ctx.fillRect(rand() * 512, rand() * 1024, 2, 2);
    }

    // White border lines
    ctx.fillStyle = '#f0f3f7';
    ctx.fillRect(20, 0, 14, 1024);
    ctx.fillRect(478, 0, 14, 1024);

    // Threshold piano keys (both ends)
    for (let i = 54; i < 458; i += 44) {
      if (Math.abs(i - 246) < 28) continue;
      ctx.fillRect(i, 24, 24, 88);
      ctx.fillRect(i, 912, 24, 88);
    }

    // Center dashed stripe
    for (let y = 200; y < 824; y += 64) {
      ctx.fillRect(249, y, 14, 34);
    }

    // Runway numbers
    ctx.fillStyle = '#f5f7fa';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('09', 256, 160);
    ctx.save();
    ctx.translate(256, 864);
    ctx.rotate(Math.PI);
    ctx.fillText('27', 0, 0);
    ctx.restore();

    return makeTexture(c, 1, 1, true);
  }

  function createCorrugatedTexture(hexColor) {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = hexColor || '#8c99a6';
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 8) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x, 0, 3, 256);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(x + 4, 0, 3, 256);
    }
    return makeTexture(c, 3, 2, true);
  }

  function createRockTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6f7478';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 650; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 4 + rand() * 18;
      const v = 80 + Math.floor(rand() * 65);
      ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 2) + ',0.28)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return makeTexture(c, 2, 2, true);
  }

  // Build shared textures & materials
  const TEX = {
    grass: createGrassTexture(),
    roadH: createAsphaltTexture(true, false, false),
    roadV: createAsphaltTexture(true, true, false),
    bridgeH: createAsphaltTexture(true, false, true),
    bridgeV: createAsphaltTexture(true, true, true),
    crosswalk: createCrosswalkTexture(),
    concrete: createConcreteTexture(),
    wood: createWoodTexture(),
    runway: createRunwayTexture(),
    hangar: createCorrugatedTexture('#6e7c8a'),
    depot: createCorrugatedTexture('#7e8479'),
    rock: createRockTexture(),
  };

  RF.tex = Object.assign(RF.tex || {}, TEX);

  const MAT = {
    concrete: new THREE.MeshStandardMaterial({ map: TEX.concrete, roughness: 0.9, metalness: 0.05 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x2a313a, roughness: 0.45, metalness: 0.72 }),
    lightSteel: new THREE.MeshStandardMaterial({ color: 0xcbd4de, roughness: 0.38, metalness: 0.68 }),
    cable: new THREE.MeshStandardMaterial({ color: 0xdce4ec, roughness: 0.35, metalness: 0.8 }),
    wood: new THREE.MeshStandardMaterial({ map: TEX.wood, roughness: 0.88, metalness: 0.04 }),
    rock: new THREE.MeshStandardMaterial({ map: TEX.rock, roughness: 0.94, metalness: 0.03 }),
    redSteel: new THREE.MeshStandardMaterial({ color: 0xb83227, roughness: 0.5, metalness: 0.45 }),
    whitePaint: new THREE.MeshStandardMaterial({ color: 0xeaf0f5, roughness: 0.55, metalness: 0.2 }),
    yellowMetal: new THREE.MeshStandardMaterial({ color: 0xe5b126, roughness: 0.45, metalness: 0.4 }),
    guardrail: new THREE.MeshStandardMaterial({ color: 0x9aa4af, roughness: 0.5, metalness: 0.6 }),
    curb: new THREE.MeshStandardMaterial({ color: 0x8e959c, roughness: 0.88 }),
    lampGlow: new THREE.MeshBasicMaterial({ color: 0xfff1c4 }),
    redBeacon: new THREE.MeshBasicMaterial({ color: 0xff2b2b }),
    waterTank: new THREE.MeshStandardMaterial({ color: 0x5c8ab0, roughness: 0.5, metalness: 0.35 }),
  };

  // --------------------------------------------------------------------------
  // 2. TIGHT EXACT-FIT COLLISION SYSTEM (ZERO INVISIBLE GAP!)
  // --------------------------------------------------------------------------
  /**
   * Registers an axis-aligned solid box collider using EXACT visible mesh dimensions.
   * No invisible padding is added so players/vehicles can pass close with a visible gap.
   */
  RF.solidBox = function (x, z, w, d, minY, maxY, kind, label, destructible) {
    const col = {
      type: 'box',
      x: x,
      z: z,
      hx: Math.max(0.05, w * 0.5),
      hz: Math.max(0.05, d * 0.5),
      minY: (minY !== undefined) ? minY : -10,
      maxY: (maxY !== undefined) ? maxY : 200,
      kind: kind || 'solid',
      label: label || '',
      destructible: Boolean(destructible),
    };
    RF.colliders.push(col);
    return col;
  };

  /**
   * Registers a tight cylinder collider (tree trunks, poles, pillars, hydrants).
   */
  RF.solidCyl = function (x, z, radius, minY, maxY, kind, label) {
    const col = {
      type: 'cyl',
      x: x,
      z: z,
      r: Math.max(0.08, radius),
      hx: Math.max(0.08, radius),
      hz: Math.max(0.08, radius),
      minY: (minY !== undefined) ? minY : -10,
      maxY: (maxY !== undefined) ? maxY : 200,
      kind: kind || 'pole',
      label: label || '',
      destructible: false,
    };
    RF.colliders.push(col);
    return col;
  };

  /**
   * Tests whether a circle at (x, z) with exact physical radius r and vertical
   * bottom/top (y, y + height) touches any registered solid collider.
   * Zero phantom buffer — returns null if there is any visible gap.
   */
  RF.hitCollider = function (x, z, r, y, height) {
    const radius = r || 0;
    const objMinY = (y !== undefined) ? y : 0;
    const objMaxY = objMinY + (height || 1.8);

    for (let i = 0; i < RF.colliders.length; i++) {
      const c = RF.colliders[i];
      if (!c) continue;
      // Ignore colliders well above or below (e.g., driving under an arch/bridge overhang)
      if (c.maxY !== undefined && objMinY >= c.maxY - 0.15) continue;
      if (c.minY !== undefined && objMaxY <= c.minY + 0.15) continue;

      if (c.type === 'cyl') {
        const dx = x - c.x;
        const dz = z - c.z;
        const sum = c.r + radius;
        if (dx * dx + dz * dz < sum * sum) {
          return c;
        }
      } else {
        // Exact closest-point circle vs AABB check (accurate around corners!)
        const cx = clamp(x, c.x - c.hx, c.x + c.hx);
        const cz = clamp(z, c.z - c.hz, c.z + c.hz);
        const dx = x - cx;
        const dz = z - cz;
        if (dx * dx + dz * dz < radius * radius) {
          return c;
        }
      }
    }
    return null;
  };

  /**
   * Computes push-out separation vector { nx, nz, pen, col } if circle touches a collider.
   */
  RF.resolveCircle = function (x, z, r, y, height) {
    const c = RF.hitCollider(x, z, r, y, height);
    if (!c) return null;

    if (c.type === 'cyl') {
      const dx = x - c.x;
      const dz = z - c.z;
      const dist = Math.hypot(dx, dz) || 0.0001;
      const pen = (c.r + r) - dist;
      return { nx: dx / dist, nz: dz / dist, pen: Math.max(0, pen), col: c };
    }

    const cx = clamp(x, c.x - c.hx, c.x + c.hx);
    const cz = clamp(z, c.z - c.hz, c.z + c.hz);
    const dx = x - cx;
    const dz = z - cz;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.0001) {
      return { nx: dx / dist, nz: dz / dist, pen: Math.max(0, r - dist), col: c };
    }

    // Center is inside box: push out through nearest face
    const left = Math.abs((x - (c.x - c.hx)));
    const right = Math.abs(((c.x + c.hx) - x));
    const back = Math.abs((z - (c.z - c.hz)));
    const front = Math.abs(((c.z + c.hz) - z));
    const m = Math.min(left, right, back, front);
    if (m === left) return { nx: -1, nz: 0, pen: left + r, col: c };
    if (m === right) return { nx: 1, nz: 0, pen: right + r, col: c };
    if (m === back) return { nx: 0, nz: -1, pen: back + r, col: c };
    return { nx: 0, nz: 1, pen: front + r, col: c };
  };

  // --------------------------------------------------------------------------
  // 3. UNIFIED TERRAIN, ROLLING HILLS & ELEVATED BRIDGE DECK HEIGHT ENGINE
  // --------------------------------------------------------------------------
  // Helper to check river center X as a smooth curve
  function riverCenterX(z) {
    return Math.sin(z * 0.0042) * 14;
  }
  function riverHalfWidth(z) {
    // Widens into a scenic northern bay near the North Bay Long Bridge (z = -220)
    const bayBoost = smoothstep(-140, -230, z) * smoothstep(-400, -270, z) * 28;
    return 32 + bayBoost;
  }
  RF.riverCenterX = riverCenterX;
  RF.riverHalfWidth = riverHalfWidth;

  // Flat plateau mask so cities, village, roads & airfield stay crisp and level
  function flatZoneBlend(x, z, cx, cz, rx, rz, feather) {
    const dx = Math.abs(x - cx) - rx;
    const dz = Math.abs(z - cz) - rz;
    const d = Math.max(dx, dz, 0);
    return 1 - smoothstep(0, feather, d);
  }

  /**
   * True underlying ground / riverbed height (does NOT include bridges).
   * Used for tree placement, bridge piers, grass tufts, and river channel.
   */
  RF.baseTerrainY = function (x, z) {
    // Rolling natural hills & undulations across the valley
    let h = 0;
    h += Math.sin(x * 0.011) * Math.cos(z * 0.010) * 6.8;
    h += Math.sin(x * 0.026 + z * 0.018) * 3.1;
    h += Math.cos(x * 0.045 - z * 0.037) * 1.15;

    // Dramatic Summit Ridge foothills around the northern & western rims
    const distFromCenter = Math.hypot(x * 0.85, z * 0.85);
    const rimRise = smoothstep(285, 580, distFromCenter) * 44;
    const ridgeNoise = (Math.sin(x * 0.019) * Math.cos(z * 0.017) + 1) * 0.5;
    h += rimRise * (0.65 + 0.7 * ridgeNoise);

    // Scenic hillocks in open countryside between zones
    const swHill = Math.exp(-((x + 310) ** 2 + (z - 60) ** 2) / 9000) * 18;
    const neHill = Math.exp(-((x - 320) ** 2 + (z + 60) ** 2) / 9500) * 16;
    const sHill = Math.exp(-((x - 190) ** 2 + (z - 280) ** 2) / 11000) * 15;
    const nPeak = Math.exp(-((x + 40) ** 2 + (z + 440) ** 2) / 14000) * 26;
    h += swHill + neHill + sHill + nPeak;

    // Keep height above 0.4 on open land before carving river
    h = Math.max(0.4, h + 1.8);

    // Flatten major developed hubs smoothly into terrain
    const metro = flatZoneBlend(x, z, -165, -20, 92, 130, 38);     // Metro City (West)
    const harbor = flatZoneBlend(x, z, 165, -20, 92, 130, 38);     // Harbor City (East)
    const village = flatZoneBlend(x, z, -170, 175, 72, 62, 34);    // Heritage Village (SW)
    const airfield = flatZoneBlend(x, z, 285, 195, 95, 115, 36);   // NE/SE Airfield
    const northCity = flatZoneBlend(x, z, -210, -255, 88, 72, 38); // New 3rd City: Crestview Bay (NW)
    const northEast = flatZoneBlend(x, z, 200, -265, 88, 70, 38);  // Crestview East approach & parks

    // Road corridor gentle flattening (keeps highway smooth while letting hills undulate nearby)
    const roadEW = flatZoneBlend(x, z, 0, 0, 290, 12, 18);
    const roadN = flatZoneBlend(x, z, 0, -220, 320, 12, 18);
    const roadS = flatZoneBlend(x, z, 0, 160, 240, 11, 16);
    const roadW = flatZoneBlend(x, z, -120, -40, 11, 250, 16);
    const roadE = flatZoneBlend(x, z, 120, -40, 11, 250, 16);

    const flatTarget = 0.6;
    const flatStrength = Math.max(metro, harbor, village, airfield, northCity, northEast, roadEW * 0.85, roadN * 0.85, roadS * 0.85, roadW * 0.85, roadE * 0.85);
    h = lerp(h, flatTarget, flatStrength);

    // Subtle rolling undulation ON outer countryside roads so driving hills feels REAL!
    const onCountryRoad = (Math.abs(x) > 250 || z < -280 || z > 220);
    if (onCountryRoad) {
      h += Math.sin(x * 0.032) * Math.cos(z * 0.029) * 2.2;
    }

    // Carve smooth river channel along x = riverCenterX(z)
    const rcx = riverCenterX(z);
    const rhw = riverHalfWidth(z);
    const distRiver = Math.abs(x - rcx);
    if (distRiver < rhw + 22) {
      const bank = 1 - smoothstep(rhw - 6, rhw + 22, distRiver);
      const riverBed = -5.2 + Math.sin(z * 0.05) * 0.35;
      h = lerp(h, riverBed, bank);
    }

    return h;
  };

  /**
   * Registers an elevated drivable surface (bridge deck or smooth approach ramp).
   * Prevents the infamous "car sinking inside bridge concrete" bug forever!
   */
  RF.registerDeck = function (def) {
    RF.decks.push(def);
    return def;
  };

  /**
   * Returns exact top surface Y of any bridge deck or approach ramp at (x, z),
   * or null if (x, z) is not over a bridge deck.
   */
  RF.getDeckY = function (x, z) {
    let best = null;
    for (let i = 0; i < RF.decks.length; i++) {
      const d = RF.decks[i];
      if (Math.abs(x - d.x) <= d.hx && Math.abs(z - d.z) <= d.hz) {
        let y = d.topY;
        if (d.rampAxis === 'x') {
          const t = clamp((x - (d.x - d.hx)) / (d.hx * 2), 0, 1);
          y = lerp(d.startY, d.endY, t);
        } else if (d.rampAxis === 'z') {
          const t = clamp((z - (d.z - d.hz)) / (d.hz * 2), 0, 1);
          y = lerp(d.startY, d.endY, t);
        }
        if (best === null || y > best) best = y;
      }
    }
    return best;
  };

  /**
   * Master surface height for vehicles, player, and grounded NPCs.
   * Automatically rides ON TOP of bridges and follows smooth hill slopes!
   */
  RF.getSurfaceY = function (x, z) {
    const base = RF.baseTerrainY(x, z);
    const deck = RF.getDeckY(x, z);
    if (deck !== null && deck >= base - 0.5) {
      return deck;
    }
    return base;
  };

  /**
   * Returns normalized surface normal { x, y, z } at (x, z) for realistic
   * vehicle hill pitch/roll orientation & uphill/downhill physics.
   */
  RF.getSurfaceNormal = function (x, z) {
    const eps = 1.2;
    const hL = RF.getSurfaceY(x - eps, z);
    const hR = RF.getSurfaceY(x + eps, z);
    const hB = RF.getSurfaceY(x, z - eps);
    const hF = RF.getSurfaceY(x, z + eps);
    const nx = hL - hR;
    const ny = 2 * eps;
    const nz = hB - hF;
    const len = Math.hypot(nx, ny, nz) || 1;
    return { x: nx / len, y: ny / len, z: nz / len };
  };

  // Override shared ground/terrain helpers so ALL existing modules immediately stay ON bridges!
  RF.terrainY = RF.getSurfaceY;
  RF.groundY = RF.getSurfaceY;
  RF.getHeight = RF.getSurfaceY;

  function registerRoadRect(x, z, w, d) {
    RF.roadRects.push({ x: x, z: z, hx: w * 0.5, hz: d * 0.5 });
  }
  function isOnRoad(x, z, pad) {
    const p = pad || 0;
    for (let i = 0; i < RF.roadRects.length; i++) {
      const r = RF.roadRects[i];
      if (Math.abs(x - r.x) < r.hx + p && Math.abs(z - r.z) < r.hz + p) return true;
    }
    return false;
  }
  RF.isOnRoad = isOnRoad;

  // --------------------------------------------------------------------------
  // 4. BUILD TERRAIN MESH & RIVER WATER
  // --------------------------------------------------------------------------
  const terrainSegs = 160;
  const terrainGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, terrainSegs, terrainSegs);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  const colorArr = new Float32Array(posAttr.count * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const vy = RF.baseTerrainY(vx, vz);
    posAttr.setY(i, vy);

    // Rich biome vertex tinting blended with procedural grass texture
    const distR = Math.abs(vx - riverCenterX(vz));
    const rhw = riverHalfWidth(vz);
    if (vy < -0.6) {
      tmpColor.setHex(0x5d5642); // Riverbed silt
    } else if (distR < rhw + 7 && vy < 2.2) {
      tmpColor.setHex(0x9b8e6b); // Sandy riverbank
    } else if (vy > 26) {
      tmpColor.setHex(0xd6dbe0); // High alpine crest
    } else if (vy > 14) {
      tmpColor.setHex(0x6c7571); // Rocky ridge slope
    } else if (vy > 5) {
      tmpColor.setHex(0x4b7738); // Lush upland hill
    } else {
      tmpColor.setHex(0x568d3e); // Rich valley meadow
    }
    colorArr[i * 3] = tmpColor.r;
    colorArr[i * 3 + 1] = tmpColor.g;
    colorArr[i * 3 + 2] = tmpColor.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colorArr, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: TEX.grass,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
  });

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);
  RF.terrainMesh = terrainMesh;

  // River water plane (animated lightly in RF.updateWorld if no custom shader overrides)
  const waterGeo = new THREE.PlaneGeometry(165, WORLD_SIZE, 24, 60);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x1c6ba0,
    roughness: 0.16,
    metalness: 0.55,
    transparent: true,
    opacity: 0.88,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(0, -1.25, 0);
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);
  RF.waterMesh = waterMesh;

  // --------------------------------------------------------------------------
  // 5. ROAD NETWORK WITH MARKINGS, CURBS & CROSSWALKS
  // --------------------------------------------------------------------------
  function addRoadSegment(x, z, w, d, isVertical, elevation) {
    const y = (elevation !== undefined) ? elevation : 0.72;
    const isLong = isVertical ? d : w;
    const tex = (isVertical ? TEX.roadV : TEX.roadH).clone();
    tex.needsUpdate = true;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    const tiles = Math.max(1, Math.round(isLong / 22));
    if (isVertical) tex.repeat.set(1, tiles);
    else tex.repeat.set(tiles, 1);

    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, metalness: 0.05 })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    scene.add(mesh);

    // Slim raised concrete sidewalks/curbs along straight segments
    const curbH = 0.24;
    const curbW = 1.6;
    if (isVertical) {
      const curbGeo = new THREE.BoxGeometry(curbW, curbH, d);
      const lCurb = new THREE.Mesh(curbGeo, MAT.curb);
      lCurb.position.set(x - w * 0.5 - curbW * 0.5, y + curbH * 0.4, z);
      const rCurb = new THREE.Mesh(curbGeo, MAT.curb);
      rCurb.position.set(x + w * 0.5 + curbW * 0.5, y + curbH * 0.4, z);
      lCurb.receiveShadow = true; rCurb.receiveShadow = true;
      scene.add(lCurb, rCurb);
    } else {
      const curbGeo = new THREE.BoxGeometry(w, curbH, curbW);
      const nCurb = new THREE.Mesh(curbGeo, MAT.curb);
      nCurb.position.set(x, y + curbH * 0.4, z - d * 0.5 - curbW * 0.5);
      const sCurb = new THREE.Mesh(curbGeo, MAT.curb);
      sCurb.position.set(x, y + curbH * 0.4, z + d * 0.5 + curbW * 0.5);
      nCurb.receiveShadow = true; sCurb.receiveShadow = true;
      scene.add(nCurb, sCurb);
    }

    registerRoadRect(x, z, w + 4, d + 4);
  }

  function addCrosswalk(x, z, size) {
    const s = size || 16;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(s, s),
      new THREE.MeshStandardMaterial({ map: TEX.crosswalk, roughness: 0.85 })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.74, z);
    m.receiveShadow = true;
    scene.add(m);
    registerRoadRect(x, z, s + 2, s + 2);
  }

  // Main East-West Highway (connects west hillside -> Metro -> Central Bridge -> Harbor -> East)
  addRoadSegment(-218, 0, 260, 15, false, 0.72);
  addRoadSegment(218, 0, 260, 15, false, 0.72);

  // North-South Riverside Avenues (West at x = -120, East at x = +120)
  addRoadSegment(-120, -40, 14, 520, true, 0.72);
  addRoadSegment(120, -40, 14, 520, true, 0.72);

  // Northern Bay Boulevard (leads into North Bay Long Cable-Stayed Bridge at z = -220)
  addRoadSegment(-235, -220, 145, 14, false, 0.72);
  addRoadSegment(225, -220, 140, 14, false, 0.72);

  // Southern Arch Bridge Road (connects Heritage Village -> South Arch Bridge -> Airfield)
  addRoadSegment(-178, 160, 130, 13, false, 0.72);
  addRoadSegment(195, 160, 165, 13, false, 0.72);

  // Mid-city cross avenues inside Metro (West) and Harbor (East)
  addRoadSegment(-205, -110, 155, 12, false, 0.72);
  addRoadSegment(205, -110, 155, 12, false, 0.72);

  // Painted Crosswalk Intersections
  [
    [-120, 0], [120, 0],
    [-120, -110], [120, -110],
    [-120, -220], [120, -220],
    [-120, 160], [120, 160],
  ].forEach(function (pt) {
    addCrosswalk(pt[0], pt[1], 16);
  });

  // --------------------------------------------------------------------------
  // 6. THREE ADVANCED BRIDGES (EXACT DECK HEIGHT REGISTRATION + RAMPS!)
  // --------------------------------------------------------------------------
  function addBridgeLamp(x, deckY, z) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 6.2, 8), MAT.darkSteel);
    pole.position.set(x, deckY + 3.1, z);
    pole.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 1.8), MAT.darkSteel);
    arm.position.set(x, deckY + 6.1, z + (z < 0 ? 0.8 : -0.8));
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.8), MAT.lampGlow);
    head.position.set(x, deckY + 5.95, z + (z < 0 ? 1.5 : -1.5));
    scene.add(pole, arm, head);
  }

  function addRampAndDeck(cx, cz, spanLen, rampLen, width, deckY, groundYVal, hasSidewalks) {
    const halfSpan = spanLen * 0.5;
    const fullLen = spanLen;

    // 1. Register flat main deck for EXACT surface snapping (cars drive ON TOP!)
    RF.registerDeck({
      x: cx,
      z: cz,
      hx: halfSpan,
      hz: width * 0.5 + 1.0,
      topY: deckY,
      rampAxis: null,
    });

    // 2. Register West approach ramp
    const wRampCx = cx - halfSpan - rampLen * 0.5;
    RF.registerDeck({
      x: wRampCx,
      z: cz,
      hx: rampLen * 0.5 + 0.5,
      hz: width * 0.5 + 1.0,
      topY: deckY,
      rampAxis: 'x',
      startY: groundYVal,
      endY: deckY,
    });

    // 3. Register East approach ramp
    const eRampCx = cx + halfSpan + rampLen * 0.5;
    RF.registerDeck({
      x: eRampCx,
      z: cz,
      hx: rampLen * 0.5 + 0.5,
      hz: width * 0.5 + 1.0,
      topY: deckY,
      rampAxis: 'x',
      startY: deckY,
      endY: groundYVal,
    });

    // Visual Deck slab (top face sits at EXACT deckY!)
    const deckTex = TEX.bridgeH.clone();
    deckTex.needsUpdate = true;
    deckTex.repeat.set(Math.max(2, Math.round(spanLen / 20)), 1);
    const slabH = 1.25;
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(fullLen, slabH, width),
      new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.78, metalness: 0.08 })
    );
    slab.position.set(cx, deckY - slabH * 0.5, cz);
    slab.receiveShadow = true;
    slab.castShadow = true;
    scene.add(slab);

    // Visual approach ramps (sloped wedges using tilted boxes)
    const rise = deckY - groundYVal;
    const hyp = Math.hypot(rampLen, rise);
    const angle = Math.atan2(rise, rampLen);
    const rampTex = TEX.bridgeH.clone();
    rampTex.needsUpdate = true;
    rampTex.repeat.set(2, 1);
    const rampMat = new THREE.MeshStandardMaterial({ map: rampTex, roughness: 0.82 });

    const wRamp = new THREE.Mesh(new THREE.BoxGeometry(hyp, 1.1, width), rampMat);
    wRamp.position.set(wRampCx, groundYVal + rise * 0.5 - 0.55, cz);
    wRamp.rotation.z = angle;
    wRamp.receiveShadow = true;
    scene.add(wRamp);

    const eRamp = new THREE.Mesh(new THREE.BoxGeometry(hyp, 1.1, width), rampMat);
    eRamp.position.set(eRampCx, groundYVal + rise * 0.5 - 0.55, cz);
    eRamp.rotation.z = -angle;
    eRamp.receiveShadow = true;
    scene.add(eRamp);

    // Concrete ramp retaining walls
    [-1, 1].forEach(function (side) {
      const zOff = cz + side * (width * 0.5 + 0.3);
      const wWall = new THREE.Mesh(new THREE.BoxGeometry(rampLen, rise + 2.0, 0.6), MAT.concrete);
      wWall.position.set(wRampCx, groundYVal + rise * 0.25 - 0.6, zOff);
      const eWall = new THREE.Mesh(new THREE.BoxGeometry(rampLen, rise + 2.0, 0.6), MAT.concrete);
      eWall.position.set(eRampCx, groundYVal + rise * 0.25 - 0.6, zOff);
      scene.add(wWall, eWall);
      RF.solidBox(wRampCx, zOff, rampLen, 0.6, groundYVal - 1, deckY + 1.2, 'rail');
      RF.solidBox(eRampCx, zOff, rampLen, 0.6, groundYVal - 1, deckY + 1.2, 'rail');
    });

    // Pedestrian sidewalks + outer slim guardrails (ZERO sightline blocking!)
    [-1, 1].forEach(function (side) {
      const railZ = cz + side * (width * 0.5 + 0.35);
      if (hasSidewalks) {
        const sw = new THREE.Mesh(new THREE.BoxGeometry(fullLen, 0.32, 1.6), MAT.concrete);
        sw.position.set(cx, deckY + 0.16, cz + side * (width * 0.5 - 0.8));
        sw.receiveShadow = true;
        scene.add(sw);
      }

      const barrier = new THREE.Mesh(new THREE.BoxGeometry(fullLen, 1.05, 0.45), MAT.concrete);
      barrier.position.set(cx, deckY + 0.525, railZ);
      barrier.castShadow = true;
      barrier.receiveShadow = true;
      scene.add(barrier);

      const topRail = new THREE.Mesh(new THREE.BoxGeometry(fullLen, 0.16, 0.55), MAT.darkSteel);
      topRail.position.set(cx, deckY + 1.15, railZ);
      scene.add(topRail);

      // EXACT tight guardrail collider (only 0.5m wide!)
      RF.solidBox(cx, railZ, fullLen, 0.5, deckY, deckY + 1.6, 'rail', 'Bridge Rail');
    });

    registerRoadRect(cx, cz, spanLen + rampLen * 2, width + 6);
  }

  function addCablePylon(px, cz, deckY, width, height, cableSpan, cableCount) {
    const legOff = width * 0.5 + 0.9;
    const baseY = -6.0;
    const totalH = height - baseY;

    // Two heavy tapered concrete pier columns seated deep in the riverbed
    [-1, 1].forEach(function (side) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(2.8, totalH, 2.2), MAT.concrete);
      leg.position.set(px, baseY + totalH * 0.5, cz + side * legOff);
      leg.castShadow = true;
      leg.receiveShadow = true;
      scene.add(leg);
      RF.solidBox(px, cz + side * legOff, 2.8, 2.2, baseY, height, 'pillar', 'Bridge Pylon');

      // Concrete caisson footing at water line
      const footing = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.2, 4.6), MAT.concrete);
      footing.position.set(px, -3.5, cz + side * legOff);
      scene.add(footing);
    });

    // Crossbeams high above road clearance (never hits tall vehicles!)
    const beam1 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, width + 3.2), MAT.lightSteel);
    beam1.position.set(px, deckY + 11.5, cz);
    const beam2 = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.0, width + 3.2), MAT.lightSteel);
    beam2.position.set(px, height - 2.0, cz);
    scene.add(beam1, beam2);

    // Blinking red aviation beacon on top of each pylon leg
    [-1, 1].forEach(function (side) {
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 4.0, 6), MAT.whitePaint);
      spire.position.set(px, height + 2.0, cz + side * legOff);
      const bMesh = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), MAT.redBeacon.clone());
      bMesh.position.set(px, height + 4.1, cz + side * legOff);
      scene.add(spire, bMesh);
      RF.beacons.push({ mesh: bMesh, phase: rand() * Math.PI * 2, speed: 2.8 });
    });

    // Diagonal stay cables radiating down to both sides of the bridge deck
    const cablePts = [];
    for (let i = 1; i <= cableCount; i++) {
      const dist = (cableSpan / cableCount) * i;
      const anchorY = height - 2.8 - i * 1.1;
      [-1, 1].forEach(function (dirX) {
        [-1, 1].forEach(function (sideZ) {
          const z = cz + sideZ * legOff;
          cablePts.push(new THREE.Vector3(px, anchorY, z));
          cablePts.push(new THREE.Vector3(px + dirX * dist, deckY + 0.9, z));
        });
      });
    }
    const cableGeo = new THREE.BufferGeometry().setFromPoints(cablePts);
    const cableLines = new THREE.LineSegments(
      cableGeo,
      new THREE.LineBasicMaterial({ color: 0xe6edf5, transparent: true, opacity: 0.9 })
    );
    scene.add(cableLines);
  }

  // --- BRIDGE 1: Central Grand Twin-Pylon Bridge (z = 0, span = 128m, deckY = 3.2) ---
  addRampAndDeck(0, 0, 128, 28, 17, 3.2, 0.72, true);
  addCablePylon(-32, 0, 3.2, 17, 26, 28, 5);
  addCablePylon(32, 0, 3.2, 17, 26, 28, 5);
  [-50, -18, 18, 50].forEach(function (lx) {
    addBridgeLamp(lx, 3.2, -8.3);
    addBridgeLamp(lx, 3.2, 8.3);
  });

  // --- BRIDGE 2: North Bay LONG Cable-Stayed Signature Bridge (z = -220, span = 196m, deckY = 5.4) ---
  addRampAndDeck(0, -220, 196, 44, 19, 5.4, 0.72, true);
  addCablePylon(-52, -220, 5.4, 19, 44, 46, 8);
  addCablePylon(52, -220, 5.4, 19, 44, 46, 8);
  [-84, -40, 0, 40, 84].forEach(function (lx) {
    addBridgeLamp(lx, 5.4, -229.3);
    addBridgeLamp(lx, 5.4, -210.7);
  });
  // Mid-river support piers
  [-24, 24].forEach(function (px) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(3.2, 11.5, 16), MAT.concrete);
    p.position.set(px, -0.8, -220);
    scene.add(p);
  });

  // --- BRIDGE 3: South Parabolic Steel Arch Viaduct (z = +160, span = 148m, deckY = 4.2) ---
  addRampAndDeck(0, 160, 148, 34, 15, 4.2, 0.72, true);
  [-1, 1].forEach(function (side) {
    const zPos = 160 + side * 7.9;
    const archPts = [];
    for (let i = 0; i <= 28; i++) {
      const t = i / 28;
      const x = lerp(-66, 66, t);
      const norm = (t - 0.5) * 2;
      const y = 4.2 + (1 - norm * norm) * 21.0;
      archPts.push(new THREE.Vector3(x, y, zPos));
    }
    const archCurve = new THREE.CatmullRomCurve3(archPts);
    const archMesh = new THREE.Mesh(
      new THREE.TubeGeometry(archCurve, 32, 0.65, 8, false),
      MAT.redSteel
    );
    archMesh.castShadow = true;
    scene.add(archMesh);

    // Vertical steel hangers connecting arch to deck
    const hangerPts = [];
    for (let i = 2; i < 27; i += 2) {
      const p = archPts[i];
      hangerPts.push(new THREE.Vector3(p.x, p.y, zPos));
      hangerPts.push(new THREE.Vector3(p.x, 4.2, zPos));
    }
    scene.add(new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(hangerPts),
      new THREE.LineBasicMaterial({ color: 0xe6edf5 })
    ));
  });
  [-56, -24, 24, 56].forEach(function (lx) {
    addBridgeLamp(lx, 4.2, 152.5);
    addBridgeLamp(lx, 4.2, 167.5);
  });

  // --------------------------------------------------------------------------
  // 7. ANIMATED TRAFFIC LIGHTS AT MAJOR INTERSECTIONS
  // --------------------------------------------------------------------------
  function addTrafficLight(x, z, rotY, phaseOffset) {
    const baseY = RF.baseTerrainY(x, z);
    const g = new THREE.Group();
    g.position.set(x, baseY, z);
    g.rotation.y = rotY;

    // Vertical steel pole
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 6.2, 8), MAT.darkSteel);
    pole.position.y = 3.1;
    pole.castShadow = true;
    g.add(pole);

    // Horizontal cantilever arm reaching slightly over edge of lane
    const arm = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.18, 0.18), MAT.darkSteel);
    arm.position.set(1.85, 5.9, 0);
    g.add(arm);

    // Signal head housing
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.85, 0.55), MAT.darkSteel);
    head.position.set(3.4, 5.2, 0);
    g.add(head);

    const redMat = new THREE.MeshBasicMaterial({ color: 0x3a0f0f });
    const yelMat = new THREE.MeshBasicMaterial({ color: 0x3a2e08 });
    const grnMat = new THREE.MeshBasicMaterial({ color: 0x0b3618 });

    const rLens = new THREE.Mesh(new THREE.CircleGeometry(0.19, 12), redMat);
    rLens.position.set(3.4, 5.75, 0.29);
    const yLens = new THREE.Mesh(new THREE.CircleGeometry(0.19, 12), yelMat);
    yLens.position.set(3.4, 5.2, 0.29);
    const gLens = new THREE.Mesh(new THREE.CircleGeometry(0.19, 12), grnMat);
    gLens.position.set(3.4, 4.65, 0.29);

    // Back-side lenses so both directions see them
    const rLensB = rLens.clone(); rLensB.position.z = -0.29; rLensB.rotation.y = Math.PI;
    const yLensB = yLens.clone(); yLensB.position.z = -0.29; yLensB.rotation.y = Math.PI;
    const gLensB = gLens.clone(); gLensB.position.z = -0.29; gLensB.rotation.y = Math.PI;

    g.add(rLens, yLens, gLens, rLensB, yLensB, gLensB);
    scene.add(g);

    // Tight pole-only collider (0.2m radius!)
    RF.solidCyl(x, z, 0.2, baseY, baseY + 6.0, 'pole', 'Traffic Light');
    RF.trafficLights.push({
      red: redMat,
      yellow: yelMat,
      green: grnMat,
      phase: phaseOffset || 0,
    });
  }

  // Place traffic lights at key city & bridge intersections
  const signalIntersections = [
    [-120, 0], [120, 0],
    [-120, -110], [120, -110],
    [-120, -220], [120, -220],
    [-120, 160], [120, 160],
  ];
  signalIntersections.forEach(function (pt, idx) {
    const ix = pt[0], iz = pt[1];
    addTrafficLight(ix - 9.5, iz + 9.5, 0, idx % 2 === 0 ? 0 : 0.5);
    addTrafficLight(ix + 9.5, iz - 9.5, Math.PI, idx % 2 === 0 ? 0 : 0.5);
  });

  // --------------------------------------------------------------------------
  // 8. ELECTRICITY POLES & SAGGING OVERHEAD POWER LINES
  // --------------------------------------------------------------------------
  function buildPowerLineRun(points) {
    const topPts = [];
    for (let i = 0; i < points.length; i++) {
      const px = points[i][0];
      const pz = points[i][1];
      const py = RF.baseTerrainY(px, pz);

      const g = new THREE.Group();
      g.position.set(px, py, pz);

      // Tapered utility pole
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 10.6, 8), MAT.wood);
      pole.position.y = 5.3;
      pole.castShadow = true;
      g.add(pole);

      // Cross-arm + ceramic insulators
      const arm = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 0.2), MAT.wood);
      arm.position.y = 9.6;
      g.add(arm);

      [-1.3, 0, 1.3].forEach(function (ox) {
        const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.34, 6), MAT.lightSteel);
        ins.position.set(ox, 9.85, 0);
        g.add(ins);
      });

      // Occasional pole-mounted distribution transformer drum
      if (i % 3 === 1) {
        const xf = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.0, 10), MAT.darkSteel);
        xf.position.set(0.42, 7.6, 0);
        g.add(xf);
      }

      scene.add(g);
      RF.solidCyl(px, pz, 0.22, py, py + 10.0, 'pole', 'Utility Pole');
      topPts.push(new THREE.Vector3(px, py + 9.95, pz));
    }

    // String 3 sagging catenary overhead wires between consecutive poles
    const wireMat = new THREE.LineBasicMaterial({ color: 0x1b1f24, transparent: true, opacity: 0.72 });
    [-1.3, 0, 1.3].forEach(function (ox) {
      for (let i = 0; i < topPts.length - 1; i++) {
        const a = topPts[i];
        const b = topPts[i + 1];
        const mid = new THREE.Vector3((a.x + b.x) * 0.5, (a.y + b.y) * 0.5 - 1.35, (a.z + b.z) * 0.5);
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(a.x + ox, a.y, a.z),
          new THREE.Vector3(mid.x + ox, mid.y, mid.z),
          new THREE.Vector3(b.x + ox, b.y, b.z)
        );
        const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(10));
        scene.add(new THREE.Line(geo, wireMat));
      }
    });
  }

  // West highway utility run
  buildPowerLineRun([
    [-335, -11], [-285, -11], [-235, -11], [-185, -11], [-135, -11],
  ]);
  // East highway utility run
  buildPowerLineRun([
    [135, -11], [185, -11], [235, -11], [285, -11], [335, -11],
  ]);
  // West avenue south towards Heritage Village
  buildPowerLineRun([
    [-131, 25], [-131, 70], [-131, 115], [-131, 160], [-131, 205],
  ]);
  // North avenue towards North Bay & Crestview City
  buildPowerLineRun([
    [-131, -135], [-131, -175], [-131, -210], [-131, -250],
  ]);

  // --------------------------------------------------------------------------
  // 9. FOUR DISTINCT REALISTIC TOWER TYPES
  // --------------------------------------------------------------------------
  // A) Tall Telecom / Radio Lattice Tower (with blinking aviation beacon)
  function addTelecomTower(x, z, height) {
    const baseY = RF.baseTerrainY(x, z);
    const g = new THREE.Group();
    g.position.set(x, baseY, z);

    const tiers = 5;
    const hStep = height / tiers;
    const baseW = 4.6;
    const topW = 1.2;

    for (let t = 0; t < tiers; t++) {
      const y0 = t * hStep;
      const y1 = (t + 1) * hStep;
      const w0 = lerp(baseW, topW, t / tiers);
      const w1 = lerp(baseW, topW, (t + 1) / tiers);
      const m = (t % 2 === 0) ? MAT.redSteel : MAT.whitePaint;

      // 4 tapered corner legs + horizontal ring
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) {
        const p0 = new THREE.Vector3(c[0] * w0 * 0.5, y0, c[1] * w0 * 0.5);
        const p1 = new THREE.Vector3(c[0] * w1 * 0.5, y1, c[1] * w1 * 0.5);
        const len = p0.distanceTo(p1);
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, len, 6), m);
        bar.position.copy(p0).add(p1).multiplyScalar(0.5);
        bar.lookAt(p1.clone().add(g.position));
        bar.rotateX(Math.PI / 2);
        g.add(bar);
      });

      const ring = new THREE.Mesh(new THREE.BoxGeometry(w1, 0.24, w1), m);
      ring.position.y = y1;
      // Wireframe look via hollow thin strips
      ring.visible = false;
      const stripGeo = new THREE.BoxGeometry(w1, 0.2, 0.2);
      const s1 = new THREE.Mesh(stripGeo, m); s1.position.set(0, y1, w1 * 0.5);
      const s2 = new THREE.Mesh(stripGeo, m); s2.position.set(0, y1, -w1 * 0.5);
      const s3 = new THREE.Mesh(stripGeo, m); s3.position.set(w1 * 0.5, y1, 0); s3.rotation.y = Math.PI / 2;
      const s4 = new THREE.Mesh(stripGeo, m); s4.position.set(-w1 * 0.5, y1, 0); s4.rotation.y = Math.PI / 2;
      g.add(s1, s2, s3, s4);
    }

    // Microwave dish drums
    const dish1 = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.45, 12), MAT.whitePaint);
    dish1.rotation.z = Math.PI / 2;
    dish1.position.set(1.2, height * 0.72, 0);
    const dish2 = dish1.clone();
    dish2.rotation.y = Math.PI / 2;
    dish2.position.set(0, height * 0.85, 1.1);
    g.add(dish1, dish2);

    // Antenna mast + blinking red beacon
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.24, 9, 8), MAT.whitePaint);
    mast.position.y = height + 4.5;
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), MAT.redBeacon.clone());
    beacon.position.y = height + 9.2;
    g.add(mast, beacon);

    scene.add(g);
    RF.solidBox(x, z, baseW, baseW, baseY, baseY + height, 'tower', 'Telecom Tower');
    RF.beacons.push({ mesh: beacon, phase: 0.4, speed: 3.1 });
  }

  // B) Municipal Water Tower
  function addWaterTower(x, z) {
    const baseY = RF.baseTerrainY(x, z);
    const g = new THREE.Group();
    g.position.set(x, baseY, z);

    // 4 braced steel legs
    [[-2.2, -2.2], [2.2, -2.2], [2.2, 2.2], [-2.2, 2.2]].forEach(function (pt) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 14, 8), MAT.darkSteel);
      leg.position.set(pt[0], 7, pt[1]);
      leg.castShadow = true;
      g.add(leg);
      RF.solidCyl(x + pt[0], z + pt[1], 0.42, baseY, baseY + 14, 'pillar', 'Water Tower Leg');
    });

    // Central riser pipe
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 14, 10), MAT.lightSteel);
    pipe.position.y = 7;
    g.add(pipe);
    RF.solidCyl(x, z, 0.7, baseY, baseY + 14, 'pillar');

    // Catwalk ring
    const cat = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.8, 0.35, 16), MAT.darkSteel);
    cat.position.y = 14.0;
    g.add(cat);

    // Main water drum & conical roof
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 6.2, 18), MAT.waterTank);
    tank.position.y = 17.2;
    tank.castShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.5, 2.8, 18), MAT.lightSteel);
    roof.position.y = 21.7;
    g.add(tank, roof);

    scene.add(g);
  }

  // C) Coastal / Airfield Radar Observation Tower (Animated rotating dish!)
  function addRadarTower(x, z, label) {
    const baseY = RF.baseTerrainY(x, z);
    const g = new THREE.Group();
    g.position.set(x, baseY, z);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.6, 16, 12), MAT.concrete);
    base.position.y = 8;
    base.castShadow = true;
    g.add(base);

    const deck = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 3.2, 2.4, 14), MAT.darkSteel);
    deck.position.y = 17.0;
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(4.0, 3.8, 2.6, 14),
      new THREE.MeshStandardMaterial({ color: 0x7ec0e6, roughness: 0.15, metalness: 0.7, transparent: true, opacity: 0.78 })
    );
    glass.position.y = 19.3;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.2, 0.8, 14), MAT.whitePaint);
    cap.position.y = 20.9;
    g.add(deck, glass, cap);

    // Spinning radar bar group
    const radarGroup = new THREE.Group();
    radarGroup.position.y = 22.8;
    const rPole = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 2.2, 8), MAT.lightSteel);
    rPole.position.y = -0.7;
    const rBar = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.55, 0.45), MAT.yellowMetal);
    radarGroup.add(rPole, rBar);
    g.add(radarGroup);

    scene.add(g);
    RF.solidCyl(x, z, 3.5, baseY, baseY + 21, 'tower', label || 'Radar Tower');
    RF.radars.push({ group: radarGroup, speed: 1.45 });
  }

  // D) Summit Ridge Wooden Lookout Fire Tower
  function addLookoutTower(x, z) {
    const baseY = RF.baseTerrainY(x, z);
    const g = new THREE.Group();
    g.position.set(x, baseY, z);

    [[-2.4, -2.4], [2.4, -2.4], [2.4, 2.4], [-2.4, 2.4]].forEach(function (pt) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 13, 0.5), MAT.wood);
      post.position.set(pt[0], 6.5, pt[1]);
      post.castShadow = true;
      g.add(post);
      RF.solidBox(x + pt[0], z + pt[1], 0.55, 0.55, baseY, baseY + 13, 'pillar');
    });

    const platform = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.5, 7.0), MAT.wood);
    platform.position.y = 13.0;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.2, 4.6), MAT.wood);
    cabin.position.y = 14.8;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.4, 4), MAT.redSteel);
    roof.position.y = 17.6;
    roof.rotation.y = Math.PI / 4;
    g.add(platform, cabin, roof);

    scene.add(g);
  }

  // Place varied towers across the valley skyline
  addTelecomTower(-310, 60, 42);        // West hill landmark
  addTelecomTower(320, -60, 38);        // East hill landmark
  addWaterTower(-248, 132);             // Heritage Village / Metro border
  addWaterTower(252, -162);             // Harbor East industrial sector
  addRadarTower(290, 145, 'ATC Tower'); // Airfield radar tower
  addRadarTower(198, -280, 'Bay Radar');// North Bay harbor radar
  addLookoutTower(-40, -440);           // Summit Ridge peak lookout

  // --------------------------------------------------------------------------
  // 10. LUSH 3D GREEN GRASS TUFTS (InstancedMesh — 4,200 tufts, 1 draw call!)
  // --------------------------------------------------------------------------
  function buildInstancedGrass() {
    // Two crossed tapered blades form one crisp 3D tuft
    const bladeGeo = new THREE.BufferGeometry();
    const verts = new Float32Array([
      -0.28, 0, 0,   0.28, 0, 0,   0.0, 0.92, 0.08,
      0, 0, -0.28,   0, 0, 0.28,   0.08, 0.92, 0.0,
    ]);
    bladeGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    bladeGeo.computeVertexNormals();

    const grassMat = new THREE.MeshStandardMaterial({
      color: 0x5da13d,
      roughness: 0.9,
      side: THREE.DoubleSide,
    });

    const maxTufts = 4200;
    const inst = new THREE.InstancedMesh(bladeGeo, grassMat, maxTufts);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    let placed = 0;

    for (let attempt = 0; attempt < maxTufts * 3 && placed < maxTufts; attempt++) {
      const gx = randRange(-440, 440);
      const gz = randRange(-440, 440);

      // Skip river water
      if (Math.abs(gx - riverCenterX(gz)) < riverHalfWidth(gz) + 5) continue;
      // Skip paved roads
      if (isOnRoad(gx, gz, 5)) continue;
      // Skip dense downtown centers & airfield runway
      if (Math.abs(gx + 165) < 75 && Math.abs(gz + 20) < 95) continue;
      if (Math.abs(gx - 165) < 75 && Math.abs(gz + 20) < 95) continue;
      if (Math.abs(gx - 285) < 82 && Math.abs(gz - 195) < 105) continue;
      if (Math.abs(gx + 210) < 68 && Math.abs(gz + 255) < 55) continue;

      const gy = RF.baseTerrainY(gx, gz);
      if (gy < 0.1 || gy > 22) continue;

      dummy.position.set(gx, gy - 0.04, gz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      const s = 0.75 + rand() * 1.15;
      dummy.scale.set(s, 0.7 + rand() * 1.1, s);
      dummy.updateMatrix();
      inst.setMatrixAt(placed, dummy.matrix);

      tint.setHSL(0.25 + rand() * 0.06, 0.45 + rand() * 0.18, 0.34 + rand() * 0.16);
      inst.setColorAt(placed, tint);
      placed++;
    }

    inst.count = placed;
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    scene.add(inst);
    RF.grassMesh = inst;
  }
  buildInstancedGrass();

  // --------------------------------------------------------------------------
  // 11. REALISTIC TREES (TIGHT TRUNK-ONLY COLLIDERS!) & ROCKS
  // --------------------------------------------------------------------------
  function addPineTree(x, z, scale) {
    const y = RF.baseTerrainY(x, z);
    const s = scale || (0.85 + rand() * 0.55);
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const trunkH = 3.2 * s;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24 * s, 0.34 * s, trunkH, 7),
      MAT.wood
    );
    trunk.position.y = trunkH * 0.5;
    trunk.castShadow = true;
    g.add(trunk);

    const pineMat1 = new THREE.MeshStandardMaterial({ color: 0x224f27, roughness: 0.9 });
    const pineMat2 = new THREE.MeshStandardMaterial({ color: 0x2d6431, roughness: 0.88 });
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry((2.4 - i * 0.55) * s, (3.4 - i * 0.4) * s, 7),
        i % 2 === 0 ? pineMat1 : pineMat2
      );
      cone.position.y = trunkH + i * 1.9 * s + 0.8 * s;
      cone.castShadow = true;
      g.add(cone);
    }

    scene.add(g);
    // EXACT trunk-only collider (zero phantom canopy collision!)
    RF.solidCyl(x, z, 0.34 * s, y, y + trunkH + 4 * s, 'tree', 'Pine Tree');
  }

  function addBroadleafTree(x, z, scale) {
    const y = RF.baseTerrainY(x, z);
    const s = scale || (0.85 + rand() * 0.45);
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * s, 0.4 * s, 3.8 * s, 7), MAT.wood);
    trunk.position.y = 1.9 * s;
    trunk.castShadow = true;
    g.add(trunk);

    const leafColors = [0x3c7a2d, 0x4b8f34, 0x5c9a36];
    const leafMat = new THREE.MeshStandardMaterial({
      color: leafColors[Math.floor(rand() * leafColors.length)],
      roughness: 0.88,
    });

    const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3 * s, 0), leafMat);
    crown1.position.set(0, 5.1 * s, 0);
    crown1.castShadow = true;
    const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6 * s, 0), leafMat);
    crown2.position.set(1.2 * s, 4.4 * s, 0.7 * s);
    const crown3 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5 * s, 0), leafMat);
    crown3.position.set(-1.1 * s, 4.6 * s, -0.8 * s);
    g.add(crown1, crown2, crown3);

    scene.add(g);
    RF.solidCyl(x, z, 0.38 * s, y, y + 6.0 * s, 'tree', 'Oak Tree');
  }

  function addBoulder(x, z, scale) {
    const y = RF.baseTerrainY(x, z);
    const s = scale || (0.9 + rand() * 1.4);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 * s, 0), MAT.rock);
    rock.position.set(x, y + 0.55 * s, z);
    rock.scale.set(1.2, 0.75, 1.0);
    rock.rotation.set(rand(), rand(), rand());
    rock.castShadow = true;
    rock.receiveShadow = true;
    scene.add(rock);
    RF.solidCyl(x, z, 1.15 * s, y, y + 1.5 * s, 'rock', 'Boulder');
  }

  // Scatter trees across forests, hills & valley edges (never blocking roads/buildings!)
  let treeCount = 0;
  for (let i = 0; i < 650 && treeCount < 210; i++) {
    const tx = randRange(-420, 420);
    const tz = randRange(-420, 420);
    if (Math.abs(tx - riverCenterX(tz)) < riverHalfWidth(tz) + 9) continue;
    if (isOnRoad(tx, tz, 9)) continue;
    if (Math.abs(tx + 165) < 88 && Math.abs(tz + 20) < 120) continue; // Metro
    if (Math.abs(tx - 165) < 88 && Math.abs(tz + 20) < 120) continue; // Harbor
    if (Math.abs(tx + 170) < 62 && Math.abs(tz - 175) < 52) continue; // Village
    if (Math.abs(tx - 285) < 92 && Math.abs(tz - 195) < 114) continue;// Airfield
    if (Math.abs(tx + 210) < 82 && Math.abs(tz + 255) < 66) continue; // New 3rd City

    const ty = RF.baseTerrainY(tx, tz);
    if (ty < 0.25 || ty > 28) continue;

    if (ty > 7 || rand() > 0.42) addPineTree(tx, tz);
    else addBroadleafTree(tx, tz);
    treeCount++;
  }

  // Scatter boulders along hills & riverbanks
  for (let i = 0; i < 55; i++) {
    const rx = randRange(-390, 390);
    const rz = randRange(-390, 390);
    if (isOnRoad(rx, rz, 10)) continue;
    if (Math.abs(rx - riverCenterX(rz)) < riverHalfWidth(rz) + 2) continue;
    if (Math.abs(rx + 165) < 95 && Math.abs(rz + 20) < 125) continue;
    if (Math.abs(rx - 165) < 95 && Math.abs(rz + 20) < 125) continue;
    if (Math.abs(rx - 285) < 95 && Math.abs(rz - 195) < 115) continue;
    addBoulder(rx, rz, 0.75 + rand() * 1.15);
  }

  // --------------------------------------------------------------------------
  // 12. NORTH-EAST / SOUTH-EAST AIRFIELD & MILITARY OUTPOST
  // --------------------------------------------------------------------------
  function buildAirfield() {
    const ax = 285;
    const az = 195;
    const ay = 0.68;

    // Paved runway (North-South oriented, 09 / 27)
    const runway = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 185),
      new THREE.MeshStandardMaterial({ map: TEX.runway, roughness: 0.86 })
    );
    runway.rotation.x = -Math.PI / 2;
    runway.position.set(ax, ay + 0.05, az);
    runway.receiveShadow = true;
    scene.add(runway);
    registerRoadRect(ax, az, 40, 190);

    // Taxiway apron connecting road to hangar
    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(58, 70),
      new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.9 })
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(ax - 44, ay + 0.04, az - 10);
    apron.receiveShadow = true;
    scene.add(apron);

    // Glowing edge lights along both sides of runway
    for (let z = az - 86; z <= az + 86; z += 18) {
      [-17.8, 17.8].forEach(function (ox) {
        const light = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), MAT.lampGlow);
        light.position.set(ax + ox, ay + 0.45, z);
        scene.add(light);
      });
    }

    // Vaulted Aircraft Hangar (open bay facing runway!)
    const hx = ax - 54;
    const hz = az - 20;
    const hangarMat = new THREE.MeshStandardMaterial({ map: TEX.hangar, roughness: 0.72, metalness: 0.4 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 11, 28), hangarMat);
    backWall.position.set(hx - 14, ay + 5.5, hz);
    const sideN = new THREE.Mesh(new THREE.BoxGeometry(28, 11, 1.4), hangarMat);
    sideN.position.set(hx, ay + 5.5, hz - 13.3);
    const sideS = new THREE.Mesh(new THREE.BoxGeometry(28, 11, 1.4), hangarMat);
    sideS.position.set(hx, ay + 5.5, hz + 13.3);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 28, 16, 1, false, 0, Math.PI), hangarMat);
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.scale.set(1, 0.42, 1);
    roof.position.set(hx, ay + 11.0, hz);
    scene.add(backWall, sideN, sideS, roof);

    // Exact wall colliders ONLY (so player/plane can park INSIDE the hangar!)
    RF.solidBox(hx - 14, hz, 1.4, 28, ay, ay + 12, 'wall', 'Hangar Back');
    RF.solidBox(hx, hz - 13.3, 28, 1.4, ay, ay + 12, 'wall', 'Hangar North');
    RF.solidBox(hx, hz + 13.3, 28, 1.4, ay, ay + 12, 'wall', 'Hangar South');

    // Fuel depot cylindrical tanks
    [0, 8].forEach(function (oz) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 7.5, 16), MAT.whitePaint);
      tank.position.set(ax - 54, ay + 3.75, hz + 28 + oz);
      tank.castShadow = true;
      scene.add(tank);
      RF.solidCyl(ax - 54, hz + 28 + oz, 3.2, ay, ay + 7.5, 'tank', 'Fuel Tank');
    });

    // Painted Helipad H circle near hangar
    const padC = makeCanvas(256, 256);
    const pctx = padC.getContext('2d');
    pctx.fillStyle = '#383d44';
    pctx.fillRect(0, 0, 256, 256);
    pctx.strokeStyle = '#f2c138';
    pctx.lineWidth = 14;
    pctx.beginPath();
    pctx.arc(128, 128, 102, 0, Math.PI * 2);
    pctx.stroke();
    pctx.fillStyle = '#ffffff';
    pctx.fillRect(84, 68, 20, 120);
    pctx.fillRect(152, 68, 20, 120);
    pctx.fillRect(84, 118, 88, 20);
    const hPad = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(padC), roughness: 0.9 })
    );
    hPad.rotation.x = -Math.PI / 2;
    hPad.position.set(ax - 38, ay + 0.06, az + 32);
    scene.add(hPad);
  }
  buildAirfield();

  // --------------------------------------------------------------------------
  // 13. PER-FRAME WORLD ANIMATION HOOK (Traffic lights, beacons, radar, water)
  // --------------------------------------------------------------------------
  let _worldTime = 0;
  RF.updateWorld = function (dt) {
    _worldTime += dt || 0.016;

    // 1. Cycle Traffic Lights (14-second realistic loop)
    const cycleLen = 14.0;
    for (let i = 0; i < RF.trafficLights.length; i++) {
      const tl = RF.trafficLights[i];
      const t = ((_worldTime + tl.phase * cycleLen) % cycleLen) / cycleLen;
      if (t < 0.42) {
        tl.green.color.setHex(0x28ff5c);
        tl.yellow.color.setHex(0x3a2e08);
        tl.red.color.setHex(0x3a0f0f);
      } else if (t < 0.52) {
        tl.green.color.setHex(0x0b3618);
        tl.yellow.color.setHex(0xffcb2b);
        tl.red.color.setHex(0x3a0f0f);
      } else {
        tl.green.color.setHex(0x0b3618);
        tl.yellow.color.setHex(0x3a2e08);
        tl.red.color.setHex(0xff2e2e);
      }
    }

    // 2. Blink aviation beacons on bridge pylons & telecom tower
    for (let i = 0; i < RF.beacons.length; i++) {
      const b = RF.beacons[i];
      const pulse = Math.sin(_worldTime * b.speed + b.phase);
      b.mesh.material.color.setHex(pulse > 0.25 ? 0xff2b2b : 0x3f0a0a);
    }

    // 3. Spin radar dishes
    for (let i = 0; i < RF.radars.length; i++) {
      RF.radars[i].group.rotation.y += RF.radars[i].speed * (dt || 0.016);
    }

    // 4. Gentle river surface ripple
    if (RF.waterMesh) {
      RF.waterMesh.position.y = -1.25 + Math.sin(_worldTime * 1.4) * 0.08;
    }
  };

  console.log('[Ridgefront 3D] Part 1 world.js loaded — decks:', RF.decks.length, 'colliders:', RF.colliders.length);
})();