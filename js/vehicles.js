/* ============================================================================
 * RIDGEFRONT 3D — js/vehicles.js
 * Realism v5 — Part 3 of 3
 * ----------------------------------------------------------------------------
 * Features:
 *  1. 3 Distinct Realistic Flyable Aircraft at the Walled Airport / Army Base:
 *     - Stealth Fighter Jet (F-22 Raptor style swept delta wings, twin angled
 *       tail fins, tinted bubble canopy, twin afterburners, nav/strobe lights)
 *     - Twin-Prop Cargo Airliner (wide fuselage, passenger/cargo windows,
 *       twin turboprop engines with spinning 4-blade props, T-tail, cargo ramp)
 *     - SkyProp Recon (high-wing bush plane, braced struts, wraparound cabin,
 *       spinning nose propeller, tricycle gear, crisp navy/cream/red livery)
 *  2. 2 Realistic War Tanks (MBT-90 style reactive armor, road wheels,
 *     track skirts, rotating turret, rifled cannon, cupola & whip antenna)
 *  3. Upgraded Sculpted Realistic Ground Vehicles (10+ types):
 *     - Sports Car, Sedan, Taxi (rooftop sign), SUV, City Bus, Cargo Truck,
 *       Pickup Truck, Sport Motorcycle, Police Cruiser (flashing lightbar),
 *       Parked Bicycle (cleanly off-road!)
 *     - Shared Canvas textures (license plates, grilles, windows, taxi stripes,
 *       airliner windows), glowing brake lights & headlights
 *  4. Smart AI Traffic (22 live vehicles) & Zero-Accident Collision System:
 *     - Right-hand lane following on ALL roads incl. North Airport Access Road
 *     - Obeys red/yellow/green lights at all 9 intersections incl. (376, 0)
 *     - Forward look-ahead sensor scans other cars, parked cars, RF.npcs &
 *       RF.player; brakes smoothly with glowing red brake lights
 *     - If an accidental bump occurs, stops for 2.2 seconds before resuming
 *  5. True Oriented-Box (OBB) Collision (RF.hitAnyVehicle) so characters never
 *     walk inside any vehicle, bike, tank, or aircraft
 *  6. 4-Point Hill/Bridge Pitch & Roll, Smooth Flight Physics, Tiny Non-Blocking
 *     Smoke Puffs, 9-Hit Blast/Explosion & Instant R-Key Repair
 * ============================================================================ */

(function () {
  'use strict';

  const RF = (window.RF = window.RF || {});
  RF.VEHICLE_BUILD = 'REALISM-V5-P3';

  const WORLD_LIMIT = 860;
  const ACCIDENT_PAUSE_SECONDS = 2.2;
  const MAX_SMOKE_PARTICLES = 44;

  // All 9 signalized intersections (incl. new North Airport Access junction!)
  const INTERSECTIONS = [
    { x: -120, z: 0, idx: 0 },
    { x: 120, z: 0, idx: 1 },
    { x: 376, z: 0, idx: 2 },
    { x: -120, z: -110, idx: 3 },
    { x: 120, z: -110, idx: 4 },
    { x: -120, z: -220, idx: 5 },
    { x: 120, z: -220, idx: 6 },
    { x: -120, z: 160, idx: 7 },
    { x: 120, z: 160, idx: 8 }
  ];

  function clamp(v, min, max) { return v < min ? min : v > max ? max : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function safeSurfaceY(x, z) {
    try {
      if (typeof RF.getSurfaceY === 'function') return RF.getSurfaceY(x, z);
      if (typeof RF.terrainY === 'function') return RF.terrainY(x, z);
      if (typeof RF.groundY === 'function') return RF.groundY(x, z);
      if (typeof RF.getHeight === 'function') return RF.getHeight(x, z);
    } catch (_) {}
    return 0;
  }

  function safeResolveCircle(x, z, r, y, h) {
    try {
      if (typeof RF.resolveCircle === 'function') {
        const res = RF.resolveCircle(x, z, r, y, h);
        if (res && typeof res.x === 'number' && typeof res.z === 'number') return res;
      }
    } catch (_) {}
    return { x, z, hit: false };
  }

  function safeLightState(axis, idx) {
    try {
      if (typeof RF.getLightState === 'function') return RF.getLightState(axis, idx);
    } catch (_) {}
    const t = ((performance.now() * 0.001) + (idx || 0) * 1.7) % 14;
    if (axis === 'x') return t < 5.5 ? 'green' : t < 7.0 ? 'yellow' : 'red';
    return (t >= 7.0 && t < 12.5) ? 'green' : t >= 12.5 ? 'yellow' : 'red';
  }

  function getPlayerPos() {
    if (RF.player && RF.player.position) return RF.player.position;
    if (RF.player && RF.player.mesh && RF.player.mesh.position) return RF.player.mesh.position;
    return null;
  }

  function sfxPlay(name) {
    try { if (RF.sfx && typeof RF.sfx[name] === 'function') RF.sfx[name](); } catch (_) {}
  }

  // --------------------------------------------------------------------------
  // SHARED GEOMETRY, MATERIAL & PROCEDURAL TEXTURE CACHE
  // --------------------------------------------------------------------------
  const geoCache = {};
  const texCache = {};

  function getGeo(key, factory) {
    if (!geoCache[key]) geoCache[key] = factory();
    return geoCache[key];
  }

  function makeCanvasTex(key, w, h, drawFn) {
    if (texCache[key]) return texCache[key];
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    drawFn(c.getContext('2d'), w, h);
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    texCache[key] = tex;
    return tex;
  }

  function getPlateTex(text, bg) {
    return makeCanvasTex(`plate_${text}_${bg || 'w'}`, 128, 36, (ctx, w, h) => {
      ctx.fillStyle = bg || '#f8fafc';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(4, 4, 14, h - 8);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 18px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text || 'RF-3D', w * 0.54, h * 0.54);
    });
  }

  function getTaxiStripeTex() {
    return makeCanvasTex('taxi_stripe', 128, 24, (ctx, w, h) => {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 0, w, h);
      const sz = 12;
      for (let y = 0; y < h; y += sz) {
        for (let x = 0; x < w; x += sz) {
          if (((x / sz) + (y / sz)) % 2 === 0) {
            ctx.fillStyle = '#111827';
            ctx.fillRect(x, y, sz, sz);
          }
        }
      }
    });
  }

  function getBusSignTex(routeText) {
    return makeCanvasTex(`bus_${routeText}`, 256, 48, (ctx, w, h) => {
      ctx.fillStyle = '#0a0e14';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 26px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(routeText, w / 2, h / 2 + 1);
    });
  }

  function getGrilleTex() {
    return makeCanvasTex('grille', 128, 48, (ctx, w, h) => {
      ctx.fillStyle = '#151921';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      for (let y = 6; y < h; y += 8) {
        ctx.beginPath(); ctx.moveTo(4, y); ctx.lineTo(w - 4, y); ctx.stroke();
      }
      for (let x = 8; x < w; x += 14) {
        ctx.beginPath(); ctx.moveTo(x, 4); ctx.lineTo(x, h - 4); ctx.stroke();
      }
    });
  }

  function getAirlinerWindowTex() {
    return makeCanvasTex('airliner_win', 256, 64, (ctx, w, h) => {
      ctx.fillStyle = '#eef2f6';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(0, 42, w, 10);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, 52, w, 5);
      for (let x = 14; x < w - 12; x += 18) {
        ctx.fillStyle = '#1e293b';
        if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, 18, 9, 15, 4); ctx.fill(); }
        else ctx.fillRect(x, 18, 9, 15);
        ctx.fillStyle = '#60a5fa';
        ctx.fillRect(x + 2, 20, 3, 6);
      }
    });
  }

  function getShadowMat() {
    const tex = makeCanvasTex('veh_shadow', 128, 128, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 8, w / 2, h / 2, 58);
      g.addColorStop(0, 'rgba(0,0,0,0.48)');
      g.addColorStop(0.6, 'rgba(0,0,0,0.2)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    return new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.85 });
  }

  const MATS = {
    tire: () => new THREE.MeshStandardMaterial({ color: '#17191d', roughness: 0.88, metalness: 0.06 }),
    rim: () => new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.86 }),
    darkMetal: () => new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.42, metalness: 0.72 }),
    chrome: () => new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.16, metalness: 0.94 }),
    glass: () => new THREE.MeshStandardMaterial({ color: '#1b2838', roughness: 0.08, metalness: 0.86, transparent: true, opacity: 0.82 }),
    canopy: () => new THREE.MeshStandardMaterial({ color: '#3b4a54', roughness: 0.06, metalness: 0.9, transparent: true, opacity: 0.78 }),
    headlight: () => new THREE.MeshStandardMaterial({ color: '#fffde7', emissive: '#fef9c3', emissiveIntensity: 1.4, roughness: 0.15 }),
    grille: () => new THREE.MeshStandardMaterial({ map: getGrilleTex(), roughness: 0.55, metalness: 0.6 }),
    army: () => new THREE.MeshStandardMaterial({ color: '#4b563c', roughness: 0.72, metalness: 0.16 }),
    armyDark: () => new THREE.MeshStandardMaterial({ color: '#353d2c', roughness: 0.78, metalness: 0.2 }),
    stealth: () => new THREE.MeshStandardMaterial({ color: '#4a525c', roughness: 0.46, metalness: 0.52 }),
    stealthDark: () => new THREE.MeshStandardMaterial({ color: '#2b3036', roughness: 0.48, metalness: 0.6 })
  };

  function makeWheel(radius, width) {
    const g = new THREE.Group();
    const tire = new THREE.Mesh(
      getGeo(`tire_${radius}_${width}`, () => { const geo = new THREE.CylinderGeometry(radius, radius, width, 16); geo.rotateZ(Math.PI / 2); return geo; }),
      MATS.tire()
    );
    tire.castShadow = true;
    const rim = new THREE.Mesh(
      getGeo(`rim_${radius}_${width}`, () => { const geo = new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width + 0.015, 12); geo.rotateZ(Math.PI / 2); return geo; }),
      MATS.rim()
    );
    const hub = new THREE.Mesh(
      getGeo(`hub_${radius}_${width}`, () => { const geo = new THREE.CylinderGeometry(radius * 0.18, radius * 0.18, width + 0.03, 8); geo.rotateZ(Math.PI / 2); return geo; }),
      MATS.darkMetal()
    );
    g.add(tire, rim, hub);
    return g;
  }

  function addContactShadow(group, w, l) {
    const s = new THREE.Mesh(getGeo('v_shadow_plane', () => new THREE.PlaneGeometry(1, 1)), getShadowMat());
    s.scale.set(w * 1.25, l * 1.15, 1);
    s.rotation.x = -Math.PI / 2;
    s.position.y = 0.04;
    group.add(s);
  }

  function addPlate(group, z, y, text, flipY) {
    const p = new THREE.Mesh(
      getGeo('license_plate', () => new THREE.PlaneGeometry(0.52, 0.14)),
      new THREE.MeshBasicMaterial({ map: getPlateTex(text) })
    );
    p.position.set(0, y, z);
    if (flipY) p.rotation.y = Math.PI;
    group.add(p);
  }

  function buildCarLights(group, w, zFront, zRear, yHead, yTail) {
    const hlMat = MATS.headlight();
    const blMat = new THREE.MeshStandardMaterial({ color: '#7f1d1d', emissive: '#ef4444', emissiveIntensity: 0.35, roughness: 0.25 });
    for (const s of [-1, 1]) {
      const hl = new THREE.Mesh(getGeo('hl_box', () => new THREE.BoxGeometry(0.32, 0.13, 0.08)), hlMat);
      hl.position.set(s * (w * 0.34), yHead, zFront);
      const tl = new THREE.Mesh(getGeo('tl_box', () => new THREE.BoxGeometry(0.36, 0.12, 0.08)), blMat);
      tl.position.set(s * (w * 0.33), yTail, zRear);
      group.add(hl, tl);
    }
    return { brakeMat: blMat };
  }

  // --------------------------------------------------------------------------
  // SCULPTED REALISTIC GROUND VEHICLES
  // --------------------------------------------------------------------------
  function buildSportsCar(colorHex, plateText) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.22, metalness: 0.58 });
    const glassMat = MATS.glass();
    const darkMat = MATS.darkMetal();

    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.44, 4.48), bodyMat);
    lower.position.y = 0.52; lower.castShadow = true; g.add(lower);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.3, 1.35), bodyMat);
    nose.position.set(0, 0.54, 1.62); nose.rotation.x = 0.14; nose.castShadow = true; g.add(nose);
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.07, 0.38), darkMat);
    splitter.position.set(0, 0.28, 2.22); g.add(splitter);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.18, 0.08), MATS.grille());
    grille.position.set(0, 0.42, 2.25); g.add(grille);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.52, 1.95), bodyMat);
    cabin.position.set(0, 0.96, -0.18); cabin.castShadow = true; g.add(cabin);
    const windF = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.44, 0.06), glassMat);
    windF.position.set(0, 0.96, 0.8); windF.rotation.x = -0.35; g.add(windF);
    const windR = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.42, 0.06), glassMat);
    windR.position.set(0, 0.96, -1.16); windR.rotation.x = 0.38; g.add(windR);

    for (const s of [-1, 1]) {
      const sideG = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 1.48), glassMat);
      sideG.position.set(s * 0.79, 0.98, -0.18); g.add(sideG);
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.12), bodyMat);
      mirror.position.set(s * 0.98, 0.84, 0.58); g.add(mirror);
    }

    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.06, 0.36), darkMat);
    wing.position.set(0, 1.12, -2.06); wing.castShadow = true; g.add(wing);
    for (const s of [-0.55, 0.55]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.38, 0.2), darkMat);
      strut.position.set(s, 0.92, -2.06); g.add(strut);
      const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.24, 10), MATS.chrome());
      ex.rotation.x = Math.PI / 2; ex.position.set(s * 0.85, 0.36, -2.26); g.add(ex);
    }

    const wheels = [];
    for (const [wx, wz] of [[-0.96, 1.42], [0.96, 1.42], [-0.96, -1.36], [0.96, -1.36]]) {
      const w = makeWheel(0.36, 0.28); w.position.set(wx, 0.36, wz); g.add(w); wheels.push(w);
    }
    const lights = buildCarLights(g, 1.94, 2.26, -2.26, 0.54, 0.62);
    addPlate(g, -2.255, 0.44, plateText || 'RF-GT1', true);
    addPlate(g, 2.255, 0.38, plateText || 'RF-GT1', false);
    addContactShadow(g, 2.1, 4.6);
    return { mesh: g, wheels, lights, halfW: 1.02, halfL: 2.3 };
  }

  function buildSedan(colorHex, kind, plateText) {
    const g = new THREE.Group();
    const isTaxi = kind === 'taxi';
    const isPolice = kind === 'police';
    const mainColor = isTaxi ? '#facc15' : isPolice ? '#f8fafc' : colorHex;
    const bodyMat = new THREE.MeshStandardMaterial({ color: mainColor, roughness: 0.32, metalness: 0.36 });
    const darkMat = MATS.darkMetal();

    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.54, 4.68), bodyMat);
    lower.position.y = 0.6; lower.castShadow = true; g.add(lower);
    if (isPolice) {
      const doors = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.52, 1.92), new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35 }));
      doors.position.set(0, 0.6, -0.05); g.add(doors);
    }
    if (isTaxi) {
      const stripeMat = new THREE.MeshBasicMaterial({ map: getTaxiStripeTex() });
      for (const s of [-1, 1]) {
        const st = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.14), stripeMat);
        st.position.set(s * 0.968, 0.62, 0); st.rotation.y = s * Math.PI / 2; g.add(st);
      }
    }

    const bF = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.18, 0.18), darkMat);
    bF.position.set(0, 0.38, 2.32);
    const bR = bF.clone(); bR.position.z = -2.32; g.add(bF, bR);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.22, 0.08), MATS.grille());
    grille.position.set(0, 0.58, 2.34); g.add(grille);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.62, 2.28), bodyMat);
    cabin.position.set(0, 1.16, -0.14); cabin.castShadow = true; g.add(cabin);
    const glassBand = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.42, 2.02), MATS.glass());
    glassBand.position.set(0, 1.18, -0.14); g.add(glassBand);
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.1), darkMat);
      m.position.set(s * 0.99, 0.94, 0.66); g.add(m);
    }

    if (isTaxi) {
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.22), new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#facc15', emissiveIntensity: 0.7 }));
      sign.position.set(0, 1.56, 0.05); g.add(sign);
    }

    let policeBar = null;
    if (isPolice) {
      const redMat = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 1.5 });
      const blueMat = new THREE.MeshStandardMaterial({ color: '#3b82f6', emissive: '#3b82f6', emissiveIntensity: 0.2 });
      const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.07, 0.22), darkMat);
      barBase.position.set(0, 1.5, 0.05);
      const lR = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.18), redMat); lR.position.set(-0.28, 1.57, 0.05);
      const lB = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.18), blueMat); lB.position.set(0.28, 1.57, 0.05);
      g.add(barBase, lR, lB);
      policeBar = { redMat, blueMat };
    }

    const wheels = [];
    for (const [wx, wz] of [[-0.95, 1.44], [0.95, 1.44], [-0.95, -1.44], [0.95, -1.44]]) {
      const w = makeWheel(0.36, 0.25); w.position.set(wx, 0.36, wz); g.add(w); wheels.push(w);
    }
    const lights = buildCarLights(g, 1.92, 2.35, -2.35, 0.62, 0.68);
    if (policeBar) lights.policeBar = policeBar;
    addPlate(g, -2.355, 0.48, plateText || (isTaxi ? 'TX-402' : 'RF-204'), true);
    addPlate(g, 2.355, 0.48, plateText || (isTaxi ? 'TX-402' : 'RF-204'), false);
    addContactShadow(g, 2.1, 4.8);
    return { mesh: g, wheels, lights, halfW: 1.0, halfL: 2.38 };
  }

  function buildSUV(colorHex, plateText) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.38, metalness: 0.28 });
    const darkMat = MATS.darkMetal();
    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.72, 4.82), bodyMat);
    lower.position.y = 0.78; lower.castShadow = true; g.add(lower);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.78, 3.12), bodyMat);
    cabin.position.set(0, 1.5, -0.52); cabin.castShadow = true; g.add(cabin);
    const glassBand = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.5, 2.86), MATS.glass());
    glassBand.position.set(0, 1.52, -0.52); g.add(glassBand);
    for (const s of [-0.74, 0.74]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.4), darkMat);
      rail.position.set(s, 1.94, -0.56); g.add(rail);
    }
    const spare = makeWheel(0.38, 0.24); spare.rotation.y = Math.PI / 2; spare.position.set(0, 1.05, -2.5); g.add(spare);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.3, 0.08), MATS.grille());
    grille.position.set(0, 0.82, 2.42); g.add(grille);

    const wheels = [];
    for (const [wx, wz] of [[-1.04, 1.54], [1.04, 1.54], [-1.04, -1.52], [1.04, -1.52]]) {
      const w = makeWheel(0.45, 0.3); w.position.set(wx, 0.45, wz); g.add(w); wheels.push(w);
    }
    const lights = buildCarLights(g, 2.08, 2.42, -2.42, 0.84, 0.92);
    addPlate(g, 2.425, 0.55, plateText || 'RF-SUV', false);
    addContactShadow(g, 2.3, 5.0);
    return { mesh: g, wheels, lights, halfW: 1.08, halfL: 2.46 };
  }

  function buildCityBus(colorHex) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex || '#1d4ed8', roughness: 0.36, metalness: 0.2 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.4 });
    const darkMat = MATS.darkMetal();
    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.58, 1.35, 10.2), bodyMat);
    lower.position.y = 1.15; lower.castShadow = true; g.add(lower);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(2.56, 1.48, 10.16), trimMat);
    upper.position.y = 2.52; upper.castShadow = true; g.add(upper);
    const glassBand = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.02, 9.5), MATS.glass());
    glassBand.position.set(0, 2.46, -0.08); g.add(glassBand);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 0.32), new THREE.MeshBasicMaterial({ map: getBusSignTex('101 METRO EXPRESS') }));
    sign.position.set(0, 3.04, 5.1); g.add(sign);
    for (const az of [-2.4, 2.1]) {
      const ac = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.26, 2.1), new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.6 }));
      ac.position.set(0, 3.38, az); g.add(ac);
    }
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.46, 0.14), darkMat);
      m.position.set(s * 1.42, 2.1, 4.92); g.add(m);
    }
    const wheels = [];
    for (const [wx, wz] of [[-1.24, 3.35], [1.24, 3.35], [-1.24, -2.85], [1.24, -2.85]]) {
      const w = makeWheel(0.52, 0.34); w.position.set(wx, 0.52, wz); g.add(w); wheels.push(w);
    }
    const lights = buildCarLights(g, 2.58, 5.12, -5.12, 0.88, 1.12);
    addPlate(g, 5.125, 0.54, 'BUS-101', false);
    addPlate(g, -5.125, 0.62, 'BUS-101', true);
    addContactShadow(g, 2.8, 10.6);
    return { mesh: g, wheels, lights, halfW: 1.32, halfL: 5.15 };
  }

  function buildCargoTruck(cabColor) {
    const g = new THREE.Group();
    const cabMat = new THREE.MeshStandardMaterial({ color: cabColor || '#b91c1c', roughness: 0.36, metalness: 0.28 });
    const boxMat = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.68, metalness: 0.12 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.36, 7.6), MATS.darkMetal());
    frame.position.y = 0.62; g.add(frame);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.26, 1.95, 2.2), cabMat);
    cab.position.set(0, 1.72, 2.65); cab.castShadow = true; g.add(cab);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.72, 0.08), MATS.glass());
    wind.position.set(0, 2.08, 3.76); g.add(wind);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.56, 0.08), MATS.grille());
    grille.position.set(0, 1.18, 3.77); g.add(grille);
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.48, 2.62, 5.25), boxMat);
    cargo.position.set(0, 2.12, -1.25); cargo.castShadow = true; g.add(cargo);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.51, 0.24, 5.26), cabMat);
    stripe.position.set(0, 2.1, -1.25); g.add(stripe);

    const wheels = [];
    for (const [wx, wz] of [[-1.16, 2.7], [1.16, 2.7], [-1.16, -1.55], [1.16, -1.55], [-1.16, -2.75], [1.16, -2.75]]) {
      const w = makeWheel(0.5, 0.32); w.position.set(wx, 0.5, wz); g.add(w); wheels.push(w);
    }
    const lights = buildCarLights(g, 2.26, 3.78, -3.9, 0.92, 0.85);
    addPlate(g, 3.785, 0.62, 'CG-808', false);
    addContactShadow(g, 2.7, 7.9);
    return { mesh: g, wheels, lights, halfW: 1.28, halfL: 3.92 };
  }

  function buildPickupTruck(colorHex) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex || '#2563eb', roughness: 0.36, metalness: 0.3 });
    const darkMat = MATS.darkMetal();
    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.62, 5.05), bodyMat);
    lower.position.y = 0.72; lower.castShadow = true; g.add(lower);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 1.85), bodyMat);
    cab.position.set(0, 1.38, 0.65); cab.castShadow = true; g.add(cab);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.48, 1.62), MATS.glass());
    glass.position.set(0, 1.4, 0.65); g.add(glass);
    const liner = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.08, 2.15), darkMat);
    liner.position.set(0, 1.04, -1.35); g.add(liner);
    for (const s of [-0.94, 0.94]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 2.22), bodyMat);
      rail.position.set(s, 1.12, -1.35); g.add(rail);
    }
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.32, 0.08), MATS.grille());
    grille.position.set(0, 0.78, 2.54); g.add(grille);

    const wheels = [];
    for (const [wx, wz] of [[-1.02, 1.62], [1.02, 1.62], [-1.02, -1.52], [1.02, -1.52]]) {
      const w = makeWheel(0.42, 0.28); w.position.set(wx, 0.42, wz); g.add(w); wheels.push(w);
    }
    const lights = buildCarLights(g, 2.04, 2.54, -2.54, 0.82, 0.82);
    addPlate(g, 2.545, 0.54, 'PK-512', false);
    addContactShadow(g, 2.2, 5.2);
    return { mesh: g, wheels, lights, halfW: 1.06, halfL: 2.56 };
  }

  function buildMotorcycle(colorHex) {
    const g = new THREE.Group();
    const paint = new THREE.MeshStandardMaterial({ color: colorHex || '#dc2626', roughness: 0.26, metalness: 0.55 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 1.38), paint);
    body.position.set(0, 0.68, 0.02); body.castShadow = true; g.add(body);
    const tank = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), paint);
    tank.scale.set(0.86, 0.72, 1.45); tank.position.set(0, 0.88, 0.25); g.add(tank);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.68), new THREE.MeshStandardMaterial({ color: '#111317', roughness: 0.8 }));
    seat.position.set(0, 0.84, -0.32); g.add(seat);
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.72, 8), MATS.chrome());
    fork.position.set(0, 0.72, 0.68); fork.rotation.x = 0.34; g.add(fork);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.05, 0.06), MATS.darkMetal());
    bar.position.set(0, 1.06, 0.54); g.add(bar);
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.04, 0.85, 8), MATS.chrome());
    ex.rotation.x = Math.PI / 2 - 0.14; ex.position.set(0.24, 0.42, -0.58); g.add(ex);
    const wheels = [];
    for (const wz of [0.84, -0.82]) {
      const w = makeWheel(0.33, 0.14); w.position.set(0, 0.33, wz); g.add(w); wheels.push(w);
    }
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), MATS.headlight());
    hl.position.set(0, 0.88, 0.78); g.add(hl);
    const brakeMat = new THREE.MeshStandardMaterial({ color: '#7f1d1d', emissive: '#ef4444', emissiveIntensity: 0.45 });
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.06), brakeMat);
    tl.position.set(0, 0.82, -0.78); g.add(tl);
    addContactShadow(g, 0.9, 2.2);
    return { mesh: g, wheels, lights: { brakeMat }, halfW: 0.45, halfL: 1.12 };
  }

  function buildBicycle(colorHex) {
    const g = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({ color: colorHex || '#0ea5e9', roughness: 0.35, metalness: 0.6 });
    const darkMat = MATS.darkMetal();
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.96), frameMat); bar1.position.set(0, 0.74, 0);
    const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.48, 0.05), frameMat); bar2.position.set(0, 0.64, 0.46); bar2.rotation.x = 0.25;
    const hbar = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.04, 0.04), darkMat); hbar.position.set(0, 0.92, 0.42);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.26), darkMat); seat.position.set(0, 0.84, -0.26);
    g.add(bar1, bar2, hbar, seat);
    const wheels = [];
    for (const wz of [0.56, -0.56]) {
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 8, 18), MATS.tire());
      tire.rotation.y = Math.PI / 2; tire.position.set(0, 0.35, wz); g.add(tire); wheels.push(tire);
    }
    return { mesh: g, wheels, lights: {}, halfW: 0.32, halfL: 0.88 };
  }

  // --------------------------------------------------------------------------
  // WAR TANK & 3 DISTINCT FLYABLE AIRCRAFT
  // --------------------------------------------------------------------------
  function buildWarTank() {
    const g = new THREE.Group();
    const hullMat = MATS.army();
    const darkMat = MATS.armyDark();
    const steelMat = MATS.darkMetal();

    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.98, 6.45), hullMat);
    hull.position.y = 1.04; hull.castShadow = true; g.add(hull);
    const front = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.72, 1.35), hullMat);
    front.position.set(0, 0.96, 3.35); front.rotation.x = 0.55; front.castShadow = true; g.add(front);

    for (const s of [-1, 1]) {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 6.6), darkMat);
      skirt.position.set(s * 1.92, 0.68, 0); skirt.castShadow = true; g.add(skirt);
      for (let z = -2.45; z <= 2.45; z += 0.98) {
        const rw = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.66, 12), steelMat);
        rw.rotation.z = Math.PI / 2; rw.position.set(s * 1.92, 0.42, z); g.add(rw);
      }
    }

    const turret = new THREE.Group();
    turret.position.set(0, 1.56, -0.2);
    g.add(turret);
    const tBody = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.86, 3.35), hullMat);
    tBody.position.y = 0.42; tBody.castShadow = true; turret.add(tBody);
    const cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.24, 12), darkMat);
    cupola.position.set(0.55, 0.95, -0.28); turret.add(cupola);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 5.15, 12), darkMat);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.46, 3.7); barrel.castShadow = true; turret.add(barrel);
    const fume = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.92, 12), hullMat);
    fume.rotation.x = Math.PI / 2; fume.position.set(0, 0.46, 3.25); turret.add(fume);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 2.35, 6), steelMat);
    ant.position.set(-0.95, 1.85, -1.25); turret.add(ant);

    const lights = buildCarLights(g, 3.4, 3.68, -3.25, 1.38, 1.2);
    addContactShadow(g, 4.4, 7.2);
    return { mesh: g, wheels: [], turret, lights, halfW: 2.25, halfL: 3.45 };
  }

  function buildFighterJet() {
    const g = new THREE.Group();
    const skin = MATS.stealth();
    const dark = MATS.stealthDark();
    const fuse = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.96, 11.4), skin);
    fuse.position.y = 1.65; fuse.castShadow = true; g.add(fuse);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.12, 4.2, 4), skin);
    nose.rotation.x = Math.PI / 2; nose.rotation.y = Math.PI / 4; nose.scale.set(1.3, 0.58, 1.0);
    nose.position.set(0, 1.62, 7.6); nose.castShadow = true; g.add(nose);
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.92, 16, 12), MATS.canopy());
    canopy.scale.set(0.84, 0.72, 2.65); canopy.position.set(0, 2.28, 2.65); g.add(canopy);

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0); wingShape.lineTo(5.6, -2.6); wingShape.lineTo(5.6, -4.4); wingShape.lineTo(0, -5.2); wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.16, bevelEnabled: false });
    wingGeo.rotateX(Math.PI / 2);
    const wR = new THREE.Mesh(wingGeo, skin); wR.position.set(0.88, 1.68, 1.75); wR.castShadow = true; g.add(wR);
    const wL = wR.clone(); wL.scale.x = -1; wL.position.x = -0.88; g.add(wL);

    for (const s of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.35, 2.85), dark);
      fin.position.set(s * 1.48, 2.75, -4.35); fin.rotation.z = s * -0.44; fin.rotation.x = -0.22; fin.castShadow = true; g.add(fin);
      const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.12, 1.65), skin);
      hStab.position.set(s * 2.15, 1.6, -4.95); g.add(hStab);
      const noz = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.56, 1.1), dark);
      noz.position.set(s * 0.62, 1.62, -5.95); g.add(noz);
      const ab = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.35, 12), new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.65 }));
      ab.rotation.x = Math.PI / 2; ab.position.set(s * 0.62, 1.62, -6.48); g.add(ab);
    }

    const redNav = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
    redNav.position.set(-6.45, 1.64, -1.75);
    const grnNav = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: '#22c55e' }));
    grnNav.position.set(6.45, 1.64, -1.75);
    g.add(redNav, grnNav);

    for (const [gx, gz] of [[0, 5.2], [-1.7, -1.4], [1.7, -1.4]]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.28, 8), MATS.darkMetal());
      strut.position.set(gx, 0.82, gz); g.add(strut);
      const wheel = makeWheel(0.32, 0.22); wheel.position.set(gx, 0.32, gz); g.add(wheel);
    }
    addContactShadow(g, 11.5, 14.5);
    return { mesh: g, wheels: [], props: [], lights: {}, halfW: 5.5, halfL: 7.0 };
  }

  function buildTwinPropAirliner() {
    const g = new THREE.Group();
    const whiteMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.32, metalness: 0.18 });
    const winMat = new THREE.MeshStandardMaterial({ map: getAirlinerWindowTex(), roughness: 0.35, metalness: 0.15 });
    const accentBlue = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.35, metalness: 0.2 });
    const darkMat = MATS.darkMetal();

    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(1.58, 1.58, 13.8, 20), winMat);
    fuse.rotation.x = Math.PI / 2; fuse.rotation.z = Math.PI / 2; fuse.position.y = 2.65; fuse.castShadow = true; g.add(fuse);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(1.58, 20, 14), whiteMat);
    nose.scale.set(1.0, 0.96, 1.75); nose.position.set(0, 2.55, 6.85); nose.castShadow = true; g.add(nose);
    const cock = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.56, 0.92), MATS.glass());
    cock.position.set(0, 3.22, 7.65); cock.rotation.x = -0.35; g.add(cock);
    const tailCone = new THREE.Mesh(new THREE.ConeGeometry(1.56, 4.6, 18), whiteMat);
    tailCone.rotation.x = -Math.PI / 2; tailCone.position.set(0, 2.75, -9.1); tailCone.castShadow = true; g.add(tailCone);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.34, 2.85), whiteMat);
    wing.position.set(0, 3.95, 0.45); wing.castShadow = true; g.add(wing);

    const props = [];
    for (const s of [-1, 1]) {
      const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.48, 2.95, 14), whiteMat);
      nac.rotation.x = Math.PI / 2; nac.position.set(s * 3.85, 3.45, 1.35); nac.castShadow = true; g.add(nac);
      const propGroup = new THREE.Group();
      propGroup.position.set(s * 3.85, 3.45, 2.92);
      const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.65, 10), accentBlue);
      spinner.rotation.x = Math.PI / 2; propGroup.add(spinner);
      for (let b = 0; b < 4; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.65, 0.05), darkMat);
        blade.rotation.z = (b / 4) * Math.PI * 2; propGroup.add(blade);
      }
      g.add(propGroup); props.push(propGroup);
    }

    const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.85, 2.85), accentBlue);
    vFin.position.set(0, 4.95, -9.15); vFin.castShadow = true; g.add(vFin);
    const hTail = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.22, 1.65), whiteMat);
    hTail.position.set(0, 6.82, -9.35); hTail.castShadow = true; g.add(hTail);

    const redNav = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
    redNav.position.set(-9.6, 3.95, 0.45);
    const grnNav = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: '#22c55e' }));
    grnNav.position.set(9.6, 3.95, 0.45);
    g.add(redNav, grnNav);

    for (const [gx, gz] of [[0, 6.2], [-2.15, -0.6], [2.15, -0.6]]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.45, 8), darkMat);
      strut.position.set(gx, 0.92, gz); g.add(strut);
      const wheel = makeWheel(0.45, 0.34); wheel.position.set(gx, 0.45, gz); g.add(wheel);
    }
    addContactShadow(g, 18.0, 18.0);
    return { mesh: g, wheels: [], props, lights: {}, halfW: 8.5, halfL: 9.2 };
  }

  function buildSkyPropRecon() {
    const g = new THREE.Group();
    const cream = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.34, metalness: 0.16 });
    const navy = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.35, metalness: 0.25 });
    const red = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.32, metalness: 0.2 });

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.38, 3.45), cream);
    cabin.position.set(0, 1.45, 0.55); cabin.castShadow = true; g.add(cabin);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.62, 2.25), MATS.glass());
    glass.position.set(0, 1.72, 0.65); g.add(glass);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 4.4), cream);
    boom.position.set(0, 1.38, -3.25); boom.castShadow = true; g.add(boom);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.51, 0.16, 7.2), red);
    stripe.position.set(0, 1.24, -1.25); g.add(stripe);
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.92, 1.45), navy);
    cowl.position.set(0, 1.32, 2.85); cowl.castShadow = true; g.add(cowl);

    const propGroup = new THREE.Group();
    propGroup.position.set(0, 1.32, 3.68);
    const spin = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 10), red);
    spin.rotation.x = Math.PI / 2; propGroup.add(spin);
    propGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.45, 0.05), MATS.darkMetal()));
    g.add(propGroup);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.18, 1.72), cream);
    wing.position.set(0, 2.26, 0.52); wing.castShadow = true; g.add(wing);
    for (const s of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.45, 6), navy);
      strut.position.set(s * 1.95, 1.68, 0.52); strut.rotation.z = s * 0.92; g.add(strut);
    }
    const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.75, 1.48), red);
    vFin.position.set(0, 2.28, -5.0); g.add(vFin);
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.12, 0.96), cream);
    hStab.position.set(0, 1.56, -5.0); g.add(hStab);

    for (const [gx, gz] of [[0, 2.65], [-1.18, -0.15], [1.18, -0.15]]) {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 6), MATS.darkMetal());
      st.position.set(gx, 0.62, gz); g.add(st);
      const wheel = makeWheel(0.28, 0.18); wheel.position.set(gx, 0.28, gz); g.add(wheel);
    }
    addContactShadow(g, 9.0, 9.5);
    return { mesh: g, wheels: [], props: [propGroup], lights: {}, halfW: 5.6, halfL: 4.9 };
  }

  // --------------------------------------------------------------------------
  // TINY NON-BLOCKING SMOKE POOL
  // --------------------------------------------------------------------------
  const smokeParticles = [];
  let smokeGeo = null;

  function spawnSmoke(x, y, z, isFire) {
    if (!RF.scene || smokeParticles.length >= MAX_SMOKE_PARTICLES) return;
    if (!smokeGeo) smokeGeo = new THREE.SphereGeometry(0.2, 7, 6);
    const mat = new THREE.MeshBasicMaterial({
      color: isFire ? '#f97316' : '#475569',
      transparent: true, opacity: isFire ? 0.48 : 0.22, depthWrite: false
    });
    const m = new THREE.Mesh(smokeGeo, mat);
    m.position.set(x + (Math.random() - 0.5) * 0.4, y, z + (Math.random() - 0.5) * 0.4);
    RF.scene.add(m);
    smokeParticles.push({
      mesh: m, vx: (Math.random() - 0.5) * 0.6, vy: 1.4 + Math.random() * 1.1, vz: (Math.random() - 0.5) * 0.6,
      life: 0, maxLife: isFire ? 0.45 : 0.85, baseOpacity: isFire ? 0.48 : 0.22
    });
  }

  function updateSmoke(dt) {
    for (let i = smokeParticles.length - 1; i >= 0; i--) {
      const p = smokeParticles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        if (p.mesh.parent) p.mesh.parent.remove(p.mesh);
        p.mesh.material.dispose();
        smokeParticles.splice(i, 1);
        continue;
      }
      const t = p.life / p.maxLife;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const sc = 0.85 + t * 1.1;
      p.mesh.scale.set(sc, sc, sc);
      p.mesh.material.opacity = p.baseOpacity * (1 - t);
    }
  }

  // --------------------------------------------------------------------------
  // REGISTRY, OBB COLLISION, DAMAGE & REPAIR
  // --------------------------------------------------------------------------
  RF.vehicles = RF.vehicles || [];
  RF.aiTraffic = RF.aiTraffic || [];
  RF.parkedVehicles = RF.parkedVehicles || [];

  function registerVehicle(obj) {
    const pos = obj.mesh.position;
    obj.yaw = obj.yaw || 0; obj.speed = obj.speed || 0; obj.altitude = obj.altitude || 0;
    obj.hits = 0; obj.maxHits = 9; obj.wrecked = false;
    obj.accidentPause = 0; obj.hitCooldown = 0; obj.smokeTimer = 0;
    obj.pitch = 0; obj.roll = 0;
    obj.mesh.position.set(pos.x, safeSurfaceY(pos.x, pos.z), pos.z);
    obj.mesh.rotation.order = 'YXZ';
    obj.mesh.rotation.y = obj.yaw;
    RF.scene.add(obj.mesh);
    return obj;
  }

  RF.hitAnyVehicle = function hitAnyVehicle(x, z, r, ignore) {
    const rad = r || 0.45;
    const lists = [RF.vehicles, RF.aiTraffic, RF.parkedVehicles];
    for (let li = 0; li < lists.length; li++) {
      const list = lists[li];
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const v = list[i];
        if (!v || v === ignore || !v.mesh) continue;
        if (v.isPlane && (v.altitude || 0) > 3.2) continue;
        const dx = x - v.mesh.position.x;
        const dz = z - v.mesh.position.z;
        const yaw = v.mesh.rotation.y || 0;
        const cos = Math.cos(yaw), sin = Math.sin(yaw);
        const lx = dx * cos - dz * sin;
        const lz = dx * sin + dz * cos;
        if (Math.abs(lx) < (v.halfW || 1.05) + rad && Math.abs(lz) < (v.halfL || 2.3) + rad) return v;
      }
    }
    return null;
  };

  RF.repairVehicle = function repairVehicle(v) {
    if (!v) return;
    v.hits = 0; v.wrecked = false; v.accidentPause = 0;
    if (v.mesh) v.mesh.rotation.z = 0;
    sfxPlay('chime');
  };

  function damageVehicle(v, amount) {
    if (!v || v.wrecked || v.hitCooldown > 0) return;
    v.hitCooldown = 0.55;
    v.hits = Math.min(v.maxHits, (v.hits || 0) + (amount || 1));
    sfxPlay('thud');
    spawnSmoke(v.mesh.position.x, v.mesh.position.y + 1.0, v.mesh.position.z, false);
    if (v.hits >= v.maxHits) {
      v.wrecked = true; v.speed = 0; sfxPlay('boom');
      for (let i = 0; i < 8; i++) spawnSmoke(v.mesh.position.x, v.mesh.position.y + 1.2, v.mesh.position.z, i < 5);
    }
  }

  function buildByType(type, color, plate) {
    switch (type) {
      case 'sports': return buildSportsCar(color || '#dc2626', plate);
      case 'taxi': return buildSedan(color, 'taxi', plate);
      case 'police': return buildSedan(color, 'police', plate);
      case 'suv': return buildSUV(color || '#15803d', plate);
      case 'bus': return buildCityBus(color || '#1d4ed8');
      case 'truck': return buildCargoTruck(color || '#b91c1c');
      case 'pickup': return buildPickupTruck(color || '#2563eb');
      case 'bike': return buildMotorcycle(color || '#0284c7');
      case 'bicycle': return buildBicycle(color || '#0ea5e9');
      case 'tank': return buildWarTank();
      case 'fighter': return buildFighterJet();
      case 'airliner': return buildTwinPropAirliner();
      case 'recon': return buildSkyPropRecon();
      default: return buildSedan(color || '#3b82f6', 'sedan', plate);
    }
  }

  let initialized = false;
  function initVehicles() {
    if (initialized || !RF.scene) return;
    initialized = true;
    [RF.vehicles, RF.aiTraffic, RF.parkedVehicles].forEach(arr => {
      arr.forEach(v => { if (v && v.mesh && v.mesh.parent) v.mesh.parent.remove(v.mesh); });
      arr.length = 0;
    });

    const playerSpawnDefs = [
      { type: 'sports', name: 'Apex Sports Car', color: '#dc2626', x: -16, z: 8, yaw: Math.PI / 2, maxSpeed: 34, plate: 'RF-GT1' },
      { type: 'bike', name: 'Sport Motorcycle', color: '#0284c7', x: -8, z: 10, yaw: Math.PI / 2, maxSpeed: 30 },
      { type: 'suv', name: 'Ridge SUV', color: '#15803d', x: -24, z: 8, yaw: Math.PI / 2, maxSpeed: 24, plate: 'RF-4X4' },
      { type: 'taxi', name: 'Metro Taxi', color: '#facc15', x: -136, z: -14, yaw: Math.PI / 2, maxSpeed: 25, plate: 'TX-402' },
      { type: 'bus', name: 'Metro Express Bus', color: '#1d4ed8', x: 136, z: -16, yaw: -Math.PI / 2, maxSpeed: 18 },
      { type: 'pickup', name: 'Heritage Pickup', color: '#2563eb', x: -158, z: 170, yaw: Math.PI / 2, maxSpeed: 23 },
      { type: 'truck', name: 'Harbor Cargo Truck', color: '#b91c1c', x: 168, z: -16, yaw: 0, maxSpeed: 17 },
      { type: 'police', name: 'Ridgefront Cruiser', color: '#f8fafc', x: -102, z: -54, yaw: 0, maxSpeed: 31, plate: 'PD-911' },
      { type: 'tank', name: 'MBT-90 War Tank', x: 318, z: 258, yaw: Math.PI / 2, maxSpeed: 14, isTank: true },
      { type: 'tank', name: 'MBT-90 Heavy Tank', x: 318, z: 286, yaw: Math.PI / 2, maxSpeed: 14, isTank: true },
      { type: 'fighter', name: 'F-22 Stealth Fighter', x: 432, z: 188, yaw: 0, maxSpeed: 68, isPlane: true, takeoffSpeed: 22 },
      { type: 'airliner', name: 'Twin-Prop Cargo Airliner', x: 386, z: 232, yaw: Math.PI / 2, maxSpeed: 48, isPlane: true, takeoffSpeed: 18 },
      { type: 'recon', name: 'SkyProp Recon Plane', x: 384, z: 186, yaw: Math.PI / 2, maxSpeed: 42, isPlane: true, takeoffSpeed: 14 }
    ];

    playerSpawnDefs.forEach(def => {
      const built = buildByType(def.type, def.color, def.plate);
      built.name = def.name; built.type = def.type; built.maxSpeed = def.maxSpeed;
      built.isPlane = !!def.isPlane; built.isTank = !!def.isTank;
      built.takeoffSpeed = def.takeoffSpeed || 18; built.yaw = def.yaw || 0;
      built.mesh.position.set(def.x, 0, def.z);
      RF.vehicles.push(registerVehicle(built));
    });

    const parkedDefs = [
      { type: 'sedan', color: '#475569', x: -196, z: -24, yaw: 0 },
      { type: 'suv', color: '#334155', x: -201, z: -24, yaw: 0 },
      { type: 'sports', color: '#0369a1', x: -206, z: -24, yaw: 0 },
      { type: 'sedan', color: '#64748b', x: 196, z: -24, yaw: 0 },
      { type: 'pickup', color: '#d97706', x: 201, z: -24, yaw: 0 },
      { type: 'sedan', color: '#7c3aed', x: -196, z: -238, yaw: 0 },
      { type: 'suv', color: '#0f766e', x: -201, z: -238, yaw: 0 },
      { type: 'bicycle', color: '#0ea5e9', x: -258, z: 162, yaw: 0.3 },
      { type: 'bicycle', color: '#10b981', x: -260, z: 162, yaw: 0.2 },
      { type: 'suv', color: '#4d5840', x: 326, z: 168, yaw: Math.PI / 2 },
      { type: 'truck', color: '#4b563c', x: 308, z: 168, yaw: Math.PI / 2 }
    ];
    parkedDefs.forEach(def => {
      const built = buildByType(def.type, def.color);
      built.type = def.type; built.yaw = def.yaw || 0;
      built.mesh.position.set(def.x, 0, def.z);
      RF.parkedVehicles.push(registerVehicle(built));
    });

    const routes = [
      { axis: 'x', lane: 4.1, fixed: 0, dir: 1, min: -430, max: 430 },
      { axis: 'x', lane: -4.1, fixed: 0, dir: -1, min: -430, max: 430 },
      { axis: 'x', lane: 4.1, fixed: -220, dir: 1, min: -360, max: 360 },
      { axis: 'x', lane: -4.1, fixed: -220, dir: -1, min: -360, max: 360 },
      { axis: 'x', lane: 4.1, fixed: 160, dir: 1, min: -340, max: 266 },
      { axis: 'x', lane: -4.1, fixed: 160, dir: -1, min: -340, max: 266 },
      { axis: 'z', lane: 4.1, fixed: -120, dir: -1, min: -320, max: 260 },
      { axis: 'z', lane: -4.1, fixed: -120, dir: 1, min: -320, max: 260 },
      { axis: 'z', lane: 4.1, fixed: 120, dir: -1, min: -320, max: 260 },
      { axis: 'z', lane: -4.1, fixed: 120, dir: 1, min: -320, max: 260 },
      { axis: 'z', lane: -3.8, fixed: 376, dir: 1, min: -8, max: 102 },
      { axis: 'z', lane: 3.8, fixed: 376, dir: -1, min: -8, max: 102 }
    ];

    const aiPool = [
      { type: 'sedan', color: '#3b82f6', speed: 12.5 }, { type: 'taxi', color: '#facc15', speed: 13.0 },
      { type: 'suv', color: '#334155', speed: 11.5 }, { type: 'sports', color: '#e11d48', speed: 14.5 },
      { type: 'bus', color: '#2563eb', speed: 9.2 }, { type: 'truck', color: '#475569', speed: 9.5 },
      { type: 'pickup', color: '#059669', speed: 11.8 }, { type: 'bike', color: '#f97316', speed: 13.5 },
      { type: 'police', color: '#f8fafc', speed: 13.2 }, { type: 'sedan', color: '#64748b', speed: 12.0 }
    ];

    for (let i = 0; i < 22; i++) {
      const r = routes[i % routes.length];
      const spec = aiPool[i % aiPool.length];
      const built = buildByType(spec.type, spec.color, `AI-${100 + i}`);
      built.type = spec.type; built.route = r; built.cruiseSpeed = spec.speed; built.speed = spec.speed * 0.7;
      const along = lerp(r.min, r.max, ((i * 0.37) % 0.85) + 0.08);
      if (r.axis === 'x') { built.mesh.position.set(along, 0, r.fixed + r.lane); built.yaw = r.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
      else { built.mesh.position.set(r.fixed + r.lane, 0, along); built.yaw = r.dir > 0 ? 0 : Math.PI; }
      RF.aiTraffic.push(registerVehicle(built));
    }
  }

  function applyGroundAlignment(v, dt) {
    const pos = v.mesh.position;
    const yaw = v.yaw || 0;
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const sL = Math.min(v.halfL || 2.2, 2.2), sW = Math.min(v.halfW || 1.0, 1.2);
    const yF = safeSurfaceY(pos.x + fx * sL, pos.z + fz * sL);
    const yB = safeSurfaceY(pos.x - fx * sL, pos.z - fz * sL);
    const yL = safeSurfaceY(pos.x - rx * sW, pos.z - rz * sW);
    const yR = safeSurfaceY(pos.x + rx * sW, pos.z + rz * sW);
    const yC = safeSurfaceY(pos.x, pos.z);
    pos.y = lerp(pos.y, Math.max(yC, (yF + yB) * 0.5), clamp(dt * 14, 0, 1));
    v.pitch = lerp(v.pitch || 0, clamp(Math.atan2(yB - yF, sL * 2), -0.35, 0.35), clamp(dt * 8, 0, 1));
    v.roll = lerp(v.roll || 0, clamp(Math.atan2(yL - yR, sW * 2), -0.25, 0.25), clamp(dt * 8, 0, 1));
    v.mesh.rotation.y = yaw; v.mesh.rotation.x = v.pitch; v.mesh.rotation.z = v.roll;
  }

  function updateAITraffic(dt, activeVehicle) {
    const pPos = getPlayerPos();
    const nowSec = performance.now() * 0.001;

    for (let i = 0; i < RF.aiTraffic.length; i++) {
      const v = RF.aiTraffic[i];
      if (v === activeVehicle || v.wrecked) continue;
      if (v.hitCooldown > 0) v.hitCooldown -= dt;
      if (v.accidentPause > 0) v.accidentPause -= dt;

      const r = v.route;
      const pos = v.mesh.position;
      const fwdX = r.axis === 'x' ? r.dir : 0;
      const fwdZ = r.axis === 'z' ? r.dir : 0;

      let shouldStop = v.accidentPause > 0;
      let wantSpeed = shouldStop ? 0 : v.cruiseSpeed;

      // Traffic lights at all 9 intersections (incl. (376, 0))
      if (!shouldStop) {
        for (let k = 0; k < INTERSECTIONS.length; k++) {
          const inter = INTERSECTIONS[k];
          const perpDist = r.axis === 'x' ? Math.abs(pos.z - (inter.z + r.lane)) : Math.abs(pos.x - (inter.x + r.lane));
          if (perpDist > 6.5) continue;
          const distAhead = (inter.x - pos.x) * fwdX + (inter.z - pos.z) * fwdZ;
          const stopLine = (v.halfL || 2.3) + 7.2;
          if (distAhead > stopLine && distAhead < stopLine + 16) {
            const state = safeLightState(r.axis, inter.idx);
            if (state === 'red' || state === 'yellow') { shouldStop = true; wantSpeed = 0; break; }
          }
        }
      }

      // Look-ahead collision avoidance (cars, parked cars, NPCs & player)
      let bumpedSomething = false;
      const safeDist = (v.halfL || 2.3) + 10.5;
      const halfLane = (v.halfW || 1.1) + 1.5;
      const vehLists = [RF.aiTraffic, RF.vehicles, RF.parkedVehicles];
      for (let li = 0; li < vehLists.length && !bumpedSomething; li++) {
        const list = vehLists[li];
        for (let j = 0; j < list.length; j++) {
          const o = list[j];
          if (!o || o === v || !o.mesh || (o.isPlane && (o.altitude || 0) > 2.5)) continue;
          const dx = o.mesh.position.x - pos.x;
          const dz = o.mesh.position.z - pos.z;
          const ahead = dx * fwdX + dz * fwdZ;
          const side = Math.abs(dx * fwdZ - dz * fwdX);
          const minGap = (v.halfL || 2.3) + (o.halfL || 2.3) + 0.9;
          if (ahead > 0.2 && ahead < safeDist + (o.halfL || 2.0) && side < halfLane + (o.halfW || 1.0) * 0.6) {
            if (ahead < minGap) { bumpedSomething = true; shouldStop = true; wantSpeed = 0; break; }
            wantSpeed = Math.min(wantSpeed, v.cruiseSpeed * clamp((ahead - minGap) / 8.0, 0, 1));
          }
        }
      }

      if (!bumpedSomething && Array.isArray(RF.npcs)) {
        for (let j = 0; j < RF.npcs.length; j++) {
          const n = RF.npcs[j];
          if (!n || !n.mesh) continue;
          const dx = n.mesh.position.x - pos.x, dz = n.mesh.position.z - pos.z;
          const ahead = dx * fwdX + dz * fwdZ, side = Math.abs(dx * fwdZ - dz * fwdX);
          if (ahead > 0 && ahead < safeDist && side < halfLane + 0.8) {
            if (ahead < (v.halfL || 2.3) + 1.4) bumpedSomething = true;
            shouldStop = true; wantSpeed = 0; break;
          }
        }
      }

      if (!bumpedSomething && pPos && !activeVehicle) {
        const dx = pPos.x - pos.x, dz = pPos.z - pos.z;
        const ahead = dx * fwdX + dz * fwdZ, side = Math.abs(dx * fwdZ - dz * fwdX);
        if (ahead > 0 && ahead < safeDist && side < halfLane + 0.9) {
          if (ahead < (v.halfL || 2.3) + 1.4) bumpedSomething = true;
          shouldStop = true; wantSpeed = 0;
        }
      }

      if (bumpedSomething && v.accidentPause <= 0 && v.speed > 0.6) {
        v.accidentPause = ACCIDENT_PAUSE_SECONDS;
        v.speed = 0;
        sfxPlay('thud');
      }

      v.speed = lerp(v.speed, wantSpeed, clamp(dt * (wantSpeed < v.speed ? 14.0 : 4.2), 0, 1));
      if (v.speed < 0.08 && shouldStop) v.speed = 0;
      pos.x += fwdX * v.speed * dt; pos.z += fwdZ * v.speed * dt;

      if (r.axis === 'x') { if (r.dir > 0 && pos.x > r.max) pos.x = r.min; if (r.dir < 0 && pos.x < r.min) pos.x = r.max; }
      else { if (r.dir > 0 && pos.z > r.max) pos.z = r.min; if (r.dir < 0 && pos.z < r.min) pos.z = r.max; }

      applyGroundAlignment(v, dt);
      if (v.wheels) for (let wi = 0; wi < v.wheels.length; wi++) v.wheels[wi].rotation.x += v.speed * dt * 2.2;
      if (v.lights && v.lights.brakeMat) v.lights.brakeMat.emissiveIntensity = (shouldStop || wantSpeed < v.speed - 0.5 || v.accidentPause > 0) ? 1.85 : 0.32;
      if (v.lights && v.lights.policeBar) {
        const flash = Math.floor(nowSec * 6) % 2 === 0;
        v.lights.policeBar.redMat.emissiveIntensity = flash ? 1.8 : 0.12;
        v.lights.policeBar.blueMat.emissiveIntensity = flash ? 0.12 : 1.8;
      }
    }
  }

  function updateActiveVehicle(v, dt, keys) {
    keys = keys || {};
    const fwd = !!(keys.w || keys.ArrowUp || keys.forward || keys.gas);
    const back = !!(keys.s || keys.ArrowDown || keys.backward || keys.brake);
    const left = !!(keys.a || keys.ArrowLeft || keys.left);
    const right = !!(keys.d || keys.ArrowRight || keys.right);
    const space = !!(keys[' '] || keys.Space || keys.space);
    const upKey = !!(keys.q || keys.Q || keys.Space || keys.space);
    const downKey = !!(keys.c || keys.C || keys.Control);
    const pos = v.mesh.position;

    if (v.wrecked) {
      v.speed = lerp(v.speed, 0, dt * 4);
      v.smokeTimer += dt;
      if (v.smokeTimer > 0.26) { v.smokeTimer = 0; spawnSmoke(pos.x, pos.y + 1.1, pos.z, true); }
      return;
    }

    if (v.isPlane) {
      const throttle = fwd ? 1 : back ? -1 : 0;
      v.speed = clamp(v.speed + throttle * 16.5 * dt, -6, v.maxSpeed || 50);
      if (throttle === 0) v.speed = lerp(v.speed, 0, dt * 0.25);
      const steer = (left ? 1 : 0) - (right ? 1 : 0);
      v.yaw += steer * (v.altitude > 0.5 ? 1.15 : 0.85) * dt;
      v.roll = lerp(v.roll || 0, steer * (v.altitude > 0.5 ? 0.36 : 0.04), dt * 4);

      const takeoffSpd = v.takeoffSpeed || 18;
      let targetPitch = 0;
      if (v.speed >= takeoffSpd && upKey) { v.altitude = clamp(v.altitude + 12.5 * dt, 0, 145); targetPitch = -0.22; }
      else if (v.altitude > 0 && downKey) { v.altitude = Math.max(0, v.altitude - 11.5 * dt); targetPitch = 0.16; }
      else if (v.altitude > 0 && v.speed < takeoffSpd * 0.72) { v.altitude = Math.max(0, v.altitude - 6.5 * dt); targetPitch = 0.12; }

      pos.x = clamp(pos.x + Math.sin(v.yaw) * v.speed * dt, -WORLD_LIMIT, WORLD_LIMIT);
      pos.z = clamp(pos.z + Math.cos(v.yaw) * v.speed * dt, -WORLD_LIMIT, WORLD_LIMIT);
      pos.y = safeSurfaceY(pos.x, pos.z) + v.altitude;
      v.pitch = lerp(v.pitch || 0, targetPitch, dt * 4);
      v.mesh.rotation.y = v.yaw; v.mesh.rotation.x = v.pitch; v.mesh.rotation.z = v.roll;
      if (v.props) for (let pi = 0; pi < v.props.length; pi++) v.props[pi].rotation.z += (6 + Math.abs(v.speed) * 1.4) * dt;
      return;
    }

    const accel = v.isTank ? 9.5 : v.type === 'sports' ? 22 : v.type === 'bike' ? 21 : 14;
    if (fwd) v.speed += accel * dt;
    else if (back) v.speed -= accel * 1.15 * dt;
    else v.speed = lerp(v.speed, 0, dt * 2.4);
    if (space) v.speed = lerp(v.speed, 0, dt * 8.5);
    v.speed = clamp(v.speed, -(v.maxSpeed || 24) * 0.4, v.maxSpeed || 24);

    const steer = (left ? 1 : 0) - (right ? 1 : 0);
    if (Math.abs(v.speed) > 0.25 || v.isTank) {
      v.yaw += steer * (v.isTank ? 1.25 : 2.1 * clamp(Math.abs(v.speed) / 8, 0.35, 1.0)) * (v.speed >= -0.1 ? 1 : -1) * dt;
    }
    if (v.turret) v.turret.rotation.y = lerp(v.turret.rotation.y, steer * 0.45, dt * 3);

    const nextX = clamp(pos.x + Math.sin(v.yaw) * v.speed * dt, -WORLD_LIMIT, WORLD_LIMIT);
    const nextZ = clamp(pos.z + Math.cos(v.yaw) * v.speed * dt, -WORLD_LIMIT, WORLD_LIMIT);
    const res = safeResolveCircle(nextX, nextZ, v.halfW || 1.1, pos.y, 1.8);
    if (res.hit) { if (Math.abs(v.speed) > 9.5) damageVehicle(v, 1); v.speed *= -0.2; }
    else { pos.x = res.x; pos.z = res.z; }

    const other = RF.hitAnyVehicle(pos.x, pos.z, 0.15, v);
    if (other && Math.abs(v.speed) > 3.5) {
      damageVehicle(v, 1);
      other.accidentPause = ACCIDENT_PAUSE_SECONDS; other.speed = 0; v.speed *= -0.25;
    }

    applyGroundAlignment(v, dt);
    if (v.wheels) for (let wi = 0; wi < v.wheels.length; wi++) v.wheels[wi].rotation.x += v.speed * dt * 2.3;
    if (v.lights && v.lights.brakeMat) v.lights.brakeMat.emissiveIntensity = (back || space) ? 1.95 : 0.32;

    if (v.hits >= 4) {
      v.smokeTimer += dt;
      if (v.smokeTimer > (v.hits >= 7 ? 0.2 : 0.38)) {
        v.smokeTimer = 0;
        spawnSmoke(pos.x + Math.sin(v.yaw) * 1.4, pos.y + 1.05, pos.z + Math.cos(v.yaw) * 1.4, v.hits >= 7);
      }
    }
  }

  RF.updateVehicles = function updateVehicles(dt, activeVehicle, keys) {
    dt = clamp(dt || 0.016, 0.001, 0.08);
    if (!initialized) initVehicles();
    for (let i = 0; i < RF.vehicles.length; i++) {
      const v = RF.vehicles[i];
      if (v.hitCooldown > 0) v.hitCooldown -= dt;
      if (v.isPlane && v !== activeVehicle && v.props) {
        for (let pi = 0; pi < v.props.length; pi++) v.props[pi].rotation.z += 1.6 * dt;
      }
    }
    if (activeVehicle) updateActiveVehicle(activeVehicle, dt, keys);
    updateAITraffic(dt, activeVehicle);
    updateSmoke(dt);
  };

  if (RF.scene) initVehicles();
})();