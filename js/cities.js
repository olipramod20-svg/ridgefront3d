// ============================================================================
// Ridgefront 3D — js/cities.js (Mega Upgrade Part 2A of 3: Strict Zero-Road
// Overlap, Varied Heights & Distinct Designs — Cylindrical Glass Towers,
// Pillared Civic Hall, Named Factories, Playgrounds, Gardens & Lighthouse)
// ============================================================================
(function () {
  'use strict';

  const RF = window.RF = window.RF || {};
  const scene = RF.scene;
  RF.smokePuffs = [];
  RF.fountainJets = [];
  RF.landmarks = RF.landmarks || [];

  let _cSeed = 884299;
  function rand() { _cSeed = (_cSeed * 1664525 + 1013904223) >>> 0; return _cSeed / 4294967296; }
  function baseY(x, z) { return (RF.baseTerrainY ? RF.baseTerrainY(x, z) : 0.6); }
  function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function makeTex(canvas, rx, ry) {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
    if (rx || ry) t.repeat.set(rx || 1, ry || 1);
    t.anisotropy = 4;
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function createFacadeTexture(frameColor, glassDark, glassLit, cols, rows, warmChance) {
    const w = 256, h = 512, c = makeCanvas(w, h), ctx = c.getContext('2d');
    ctx.fillStyle = frameColor; ctx.fillRect(0, 0, w, h);
    const cw = w / cols, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(0, r * rh, w, 3);
      for (let col = 0; col < cols; col++) {
        const px = col * cw + 3, py = r * rh + 5, pw = cw - 6, ph = rh - 9;
        ctx.fillStyle = rand() < (warmChance || 0.26) ? glassLit : glassDark;
        ctx.fillRect(px, py, pw, ph);
        ctx.fillStyle = 'rgba(255,255,255,0.11)';
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + pw * 0.65, py); ctx.lineTo(px, py + ph * 0.72); ctx.closePath(); ctx.fill();
      }
    }
    return makeTex(c, 1, 1);
  }

  function createSignTexture(title, sub, bg, fg, accent) {
    const c = makeCanvas(512, 160), ctx = c.getContext('2d');
    ctx.fillStyle = bg || '#1e2733'; ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = accent || '#f2b830'; ctx.lineWidth = 10; ctx.strokeRect(8, 8, 496, 144);
    ctx.fillStyle = fg || '#ffffff'; ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, 72);
    if (sub) { ctx.fillStyle = accent || '#f2c84b'; ctx.font = 'bold 20px sans-serif'; ctx.fillText(sub, 256, 120); }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4;
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function createBasketballTexture() {
    const c = makeCanvas(512, 288), ctx = c.getContext('2d');
    ctx.fillStyle = '#2d6187'; ctx.fillRect(0, 0, 512, 288);
    ctx.fillStyle = '#c86a3a'; ctx.fillRect(24, 24, 464, 240);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.strokeRect(24, 24, 464, 240);
    ctx.beginPath(); ctx.moveTo(256, 24); ctx.lineTo(256, 264); ctx.stroke();
    ctx.fillStyle = '#2d6187';
    ctx.beginPath(); ctx.arc(256, 144, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillRect(24, 102, 82, 84); ctx.strokeRect(24, 102, 82, 84);
    ctx.fillRect(406, 102, 82, 84); ctx.strokeRect(406, 102, 82, 84);
    ctx.beginPath(); ctx.arc(54, 144, 96, -Math.PI * 0.44, Math.PI * 0.44); ctx.stroke();
    ctx.beginPath(); ctx.arc(458, 144, 96, Math.PI * 0.56, Math.PI * 1.44); ctx.stroke();
    return makeTex(c, 1, 1);
  }

  function createFootballTexture() {
    const c = makeCanvas(512, 320), ctx = c.getContext('2d');
    const sw = 512 / 12;
    for (let i = 0; i < 12; i++) { ctx.fillStyle = i % 2 === 0 ? '#2e7d32' : '#388e3c'; ctx.fillRect(i * sw, 0, sw + 1, 320); }
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, 476, 284);
    ctx.beginPath(); ctx.moveTo(256, 18); ctx.lineTo(256, 302); ctx.stroke();
    ctx.beginPath(); ctx.arc(256, 160, 40, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeRect(18, 76, 76, 168); ctx.strokeRect(418, 76, 76, 168);
    return makeTex(c, 1, 1);
  }

  function createIndustrialMetal(hex) {
    const c = makeCanvas(256, 256), ctx = c.getContext('2d');
    ctx.fillStyle = hex || '#6e7780'; ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 12) {
      ctx.fillStyle = 'rgba(255,255,255,0.09)'; ctx.fillRect(x, 0, 4, 256);
      ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(x + 6, 0, 4, 256);
    }
    return makeTex(c, 3, 2);
  }

  const FACADES = [
    createFacadeTexture('#4d5866', '#1f364d', '#f7e0a3', 6, 14, 0.25),
    createFacadeTexture('#2f353d', '#19222c', '#d8eefc', 7, 16, 0.22),
    createFacadeTexture('#8e7f6d', '#2b3640', '#ffdfa0', 5, 12, 0.30),
    createFacadeTexture('#3d5a58', '#173838', '#c6f7eb', 6, 15, 0.24),
    createFacadeTexture('#8f5947', '#1e2730', '#ffe3a8', 4, 9, 0.32),
    createFacadeTexture('#b4bbc2', '#26435e', '#d6ecff', 5, 11, 0.20),
  ];

  const SHARED = {
    concrete: new THREE.MeshStandardMaterial({ color: 0xaab1b8, roughness: 0.88 }),
    marble: new THREE.MeshStandardMaterial({ color: 0xe6e1d8, roughness: 0.65 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x262d35, roughness: 0.45, metalness: 0.72 }),
    whiteTrim: new THREE.MeshStandardMaterial({ color: 0xedf2f6, roughness: 0.6 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x734e30, roughness: 0.88 }),
    hedge: new THREE.MeshStandardMaterial({ color: 0x2b6226, roughness: 0.92 }),
    lawn: new THREE.MeshStandardMaterial({ color: 0x458336, roughness: 0.92 }),
    water: new THREE.MeshStandardMaterial({ color: 0x38a5e0, roughness: 0.14, transparent: true, opacity: 0.85 }),
    steelInd: new THREE.MeshStandardMaterial({ map: createIndustrialMetal('#68737e'), roughness: 0.65, metalness: 0.45 }),
    brickInd: new THREE.MeshStandardMaterial({ map: createIndustrialMetal('#7d4637'), roughness: 0.88 }),
    warmLight: new THREE.MeshBasicMaterial({ color: 0xfff0b8 }),
    redBeacon: new THREE.MeshBasicMaterial({ color: 0xff2b2b }),
  };

  function addPlaza(cx, cz, w, d) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color: 0x8f969e, roughness: 0.92 }));
    p.rotation.x = -Math.PI / 2; p.position.set(cx, baseY(cx, cz) + 0.08, cz); p.receiveShadow = true;
    scene.add(p);
  }

  function addBench(x, z, rotY) {
    const g = new THREE.Group(); g.position.set(x, baseY(x, z), z); g.rotation.y = rotY || 0;
    const s = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.65), SHARED.wood); s.position.y = 0.52;
    const b = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 0.1), SHARED.wood); b.position.set(0, 0.85, -0.28);
    g.add(s, b); scene.add(g);
  }

  // Design A: Stepped Rectangular Skyscraper / Mid-rise
  function addBuilding(x, z, w, d, h, fIdx, opts) {
    opts = opts || {};
    const y = baseY(x, z), g = new THREE.Group(); g.position.set(x, y, z);
    const tex = FACADES[fIdx % FACADES.length].clone(); tex.needsUpdate = true;
    tex.repeat.set(Math.max(1, Math.round(w / 11)), Math.max(1, Math.round(h / 16)));
    const wMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.45 });

    if (opts.podium) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 4.2, d + 0.8), SHARED.concrete);
      pod.position.y = 2.1; g.add(pod);
      const awn = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.3, 1.8), new THREE.MeshStandardMaterial({ color: [0xb93227, 0x22668d, 0x2e7d32][Math.floor(rand() * 3)] }));
      awn.position.set(0, 3.2, d * 0.5 + 1.0); g.add(awn);
    }
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wMat);
    shaft.position.y = h * 0.5; shaft.castShadow = true; shaft.receiveShadow = true; g.add(shaft);
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.85, d + 0.6), SHARED.darkMetal);
    ledge.position.y = h + 0.35; g.add(ledge);

    let topY = h + 0.7;
    if (h >= 28 && !opts.noCrown) {
      const ch = 6 + rand() * 8;
      const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.64, ch, d * 0.64), wMat);
      crown.position.y = h + ch * 0.5; crown.castShadow = true; g.add(crown);
      topY = h + ch;
      if (h >= 44) {
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.32, 11, 6), SHARED.whiteTrim);
        sp.position.y = topY + 5.5;
        const bc = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), SHARED.redBeacon.clone());
        bc.position.y = topY + 11.1; g.add(sp, bc);
        if (RF.beacons) RF.beacons.push({ mesh: bc, phase: rand() * 6, speed: 2.5 });
      }
    }
    scene.add(g);
    if (RF.solidBox) RF.solidBox(x, z, w, d, y, y + topY, 'building', opts.name || 'Building');
  }

  // Design B: Modern Cylindrical Glass Landmark Tower (distinct silhouette!)
  function addCylTower(x, z, r, h, fIdx, name) {
    const y = baseY(x, z), g = new THREE.Group(); g.position.set(x, y, z);
    const tex = FACADES[fIdx % FACADES.length].clone(); tex.needsUpdate = true;
    tex.repeat.set(3, Math.max(2, Math.round(h / 18)));
    const wMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.25, metalness: 0.6 });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r, h, 20), wMat);
    core.position.y = h * 0.5; core.castShadow = true; g.add(core);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.94, r * 0.94, 1.4, 20), SHARED.darkMetal);
    ring.position.y = h * 0.65; g.add(ring);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 0.78, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), wMat);
    dome.position.y = h; g.add(dome);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.25, 10, 6), SHARED.whiteTrim);
    mast.position.y = h + r * 0.78 + 5; g.add(mast);
    scene.add(g);
    if (RF.solidCyl) RF.solidCyl(x, z, r, y, y + h, 'building', name || 'Glass Tower');
  }

  // Design C: Grand Classical Pillared Civic Hall (distinct non-box hall!)
  function addCivicHall(x, z, rotY, title) {
    const y = baseY(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY || 0;
    const base = new THREE.Mesh(new THREE.BoxGeometry(24, 1.2, 16), SHARED.marble);
    base.position.y = 0.6; g.add(base);
    const main = new THREE.Mesh(new THREE.BoxGeometry(20, 9.2, 12), SHARED.marble);
    main.position.y = 5.8; main.castShadow = true; g.add(main);
    // 6 front classical columns
    for (let i = 0; i < 6; i++) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 8.6, 10), SHARED.whiteTrim);
      col.position.set(-8.2 + i * 3.28, 5.5, 6.8); g.add(col);
    }
    // Triangular pediment + domed rotunda
    const ped = new THREE.Mesh(new THREE.ConeGeometry(12.2, 3.6, 4), SHARED.darkMetal);
    ped.position.y = 12.2; ped.rotation.y = Math.PI * 0.25; ped.scale.set(1.3, 1, 0.9); g.add(ped);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(4.2, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), SHARED.darkMetal);
    dome.position.y = 10.6; g.add(dome);
    scene.add(g);
    if (RF.solidBox) RF.solidBox(x, z, 23, 15, y, y + 12, 'hall', title || 'Civic Hall');
  }

  function addSmokestack(x, y, z, h, r) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r, h, 10), SHARED.concrete);
    st.position.set(x, y + h * 0.5, z); st.castShadow = true; scene.add(st);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.78, r * 0.82, 2.0, 10), new THREE.MeshStandardMaterial({ color: 0xb83227 }));
    band.position.set(x, y + h - 2.0, z); scene.add(band);
    if (RF.solidCyl) RF.solidCyl(x, z, r, y, y + h, 'stack');
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Mesh(new THREE.DodecahedronGeometry(r * 0.9, 0), new THREE.MeshBasicMaterial({ color: 0xd9dde2, transparent: true, opacity: 0.42, depthWrite: false }));
      p.position.set(x, y + h + i * 3, z); scene.add(p);
      RF.smokePuffs.push({ mesh: p, baseX: x, baseY: y + h + 0.4, baseZ: z, phase: i * 0.33, speed: 0.17, driftX: 3.5, maxRise: 16 });
    }
  }

  function addNamedFactory(x, z, rotY, name, sub, accent, style) {
    const y = baseY(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY || 0;
    const w = 30, d = 20, h = 11;
    const hall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), style === 'brick' ? SHARED.brickInd : SHARED.steelInd);
    hall.position.y = h * 0.5; hall.castShadow = true; g.add(hall);
    for (let sx = -9; sx <= 9; sx += 9) {
      const rg = new THREE.Mesh(new THREE.BoxGeometry(8.4, 2.2, d - 0.8), SHARED.darkMetal);
      rg.position.set(sx, h + 1.0, 0); rg.rotation.z = 0.2; g.add(rg);
    }
    const stex = createSignTexture(name, sub, '#1b222c', '#ffffff', accent);
    const sb = new THREE.Mesh(new THREE.BoxGeometry(19, 4.4, 0.6), [
      SHARED.darkMetal, SHARED.darkMetal, SHARED.darkMetal, SHARED.darkMetal,
      new THREE.MeshBasicMaterial({ map: stex }), new THREE.MeshBasicMaterial({ map: stex })
    ]);
    sb.position.set(0, h + 3.2, d * 0.5 - 0.2); g.add(sb);
    scene.add(g);
    const rot90 = Math.abs(Math.sin(rotY || 0)) > 0.7;
    if (RF.solidBox) RF.solidBox(x, z, rot90 ? d : w, rot90 ? w : d, y, y + h + 3, 'factory', name);
    const cos = Math.cos(rotY || 0), sin = Math.sin(rotY || 0);
    const s1x = x + (-10) * cos + (-12.5) * sin, s1z = z - (-10) * sin + (-12.5) * cos;
    addSmokestack(s1x, y, s1z, 22, 1.4);
  }

  function addBasketballCourt(x, z) {
    const y = baseY(x, z) + 0.12, w = 28, d = 16;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: createBasketballTexture(), roughness: 0.85 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m);
    [-1, 1].forEach(function (s) {
      const px = x + s * (w * 0.5 - 1.1);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.6, 8), SHARED.darkMetal);
      pole.position.set(px, y + 1.8, z); scene.add(pole);
      const bd = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.35, 1.95), new THREE.MeshStandardMaterial({ color: 0xe6f2fa, transparent: true, opacity: 0.8 }));
      bd.position.set(px - s * 1.1, y + 3.4, z); scene.add(bd);
      if (RF.solidCyl) RF.solidCyl(px, z, 0.15, y, y + 3.6, 'pole');
    });
  }

  function addFootballField(x, z, bleachers) {
    const y = baseY(x, z) + 0.12, fw = 48, fd = 30;
    const turf = new THREE.Mesh(new THREE.PlaneGeometry(fw, fd), new THREE.MeshStandardMaterial({ map: createFootballTexture(), roughness: 0.94 }));
    turf.rotation.x = -Math.PI / 2; turf.position.set(x, y, z); turf.receiveShadow = true; scene.add(turf);
    [-1, 1].forEach(function (s) {
      const gx = x + s * (fw * 0.5 - 1.4);
      const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 7.2, 6), SHARED.whiteTrim);
      cross.rotation.x = Math.PI / 2; cross.position.set(gx, y + 2.7, z); scene.add(cross);
    });
    if (bleachers) {
      for (let t = 0; t < 3; t++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(36, 0.9, 1.4), SHARED.concrete);
        step.position.set(x, y + 0.45 + t * 0.9, z - fd * 0.5 - 2.0 - t * 1.4); scene.add(step);
      }
      if (RF.solidBox) RF.solidBox(x, z - fd * 0.5 - 3.4, 36, 4.2, y, y + 3, 'bleachers');
    }
  }

  function addGarden(cx, cz, w, d) {
    const y = baseY(cx, cz) + 0.1;
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(w, d), SHARED.lawn);
    lawn.rotation.x = -Math.PI / 2; lawn.position.set(cx, y, cz); scene.add(lawn);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, 0.8, 14), SHARED.concrete);
    basin.position.set(cx, y + 0.4, cz); scene.add(basin);
    const jet = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.0, 8), new THREE.MeshBasicMaterial({ color: 0xaee8ff, transparent: true, opacity: 0.72 }));
    jet.position.set(cx, y + 2.8, cz); jet.rotation.x = Math.PI; scene.add(jet);
    RF.fountainJets.push({ mesh: jet, baseY: y + 2.8, phase: rand() * 6 });
    if (RF.solidCyl) RF.solidCyl(cx, cz, 3.6, y, y + 2.0, 'fountain');
    addBench(cx - 5.2, cz, Math.PI * 0.5); addBench(cx + 5.2, cz, -Math.PI * 0.5);
  }

  // --- METRO CITY (West — STRICTLY CLEAR OF x=-120, z=0, z=-110!) ---
  addPlaza(-186, -54, 108, 86);
  addBuilding(-156, -38, 19, 17, 56, 0, { podium: true, name: 'Metro One Tower' });
  addCylTower(-188, -38, 9.5, 48, 3, 'Metro Spire');
  addBuilding(-218, -38, 18, 16, 24, 4, { podium: true, noCrown: true });
  addCivicHall(-158, -74, 0, 'Metro City Hall');
  addBuilding(-192, -74, 18, 16, 62, 1, { podium: true, name: 'Apex Pinnacle' });
  addBuilding(-220, -74, 17, 16, 30, 5, { podium: true });
  addBuilding(-156, 40, 19, 16, 26, 4, { podium: true });
  addBuilding(-190, 40, 18, 16, 36, 0, { podium: true });
  addBasketballCourt(-178, 76);
  addNamedFactory(-248, 42, 0, 'RIDGEFRONT STEEL', 'METALLURGY & FORGE', '#f28b30', 'brick');
  addGarden(-254, -56, 36, 30);

  // --- HARBOR CITY (East — STRICTLY CLEAR OF x=120, z=0, z=-110!) ---
  addPlaza(186, -54, 108, 86);
  addCylTower(158, -38, 9.2, 52, 3, 'Harbor Glass Tower');
  addBuilding(190, -38, 18, 16, 34, 5, { podium: true });
  addBuilding(220, -38, 17, 16, 22, 4, { podium: true, noCrown: true });
  addBuilding(158, -74, 19, 17, 42, 0, { podium: true });
  addBuilding(190, -74, 18, 16, 54, 2, { podium: true, name: 'Oceanic Tower' });
  addBuilding(220, -74, 17, 16, 28, 3, { podium: true });
  addBuilding(158, 40, 19, 16, 26, 5, { podium: true });
  addFootballField(214, 72, true);
  addNamedFactory(254, -50, -Math.PI * 0.5, 'HARBOR CARGO WORKS', 'LOGISTICS & FREIGHT', '#38b6ff', 'steel');
  addGarden(158, 74, 32, 26);

  // Harbor Lighthouse on East bluff (clear of roads!)
  (function () {
    const lx = 78, lz = -62, ly = baseY(lx, lz);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 3.3, 18, 14), SHARED.whiteTrim);
    t.position.set(lx, ly + 9, lz); scene.add(t);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.65, 4, 14), new THREE.MeshStandardMaterial({ color: 0xb93227 }));
    st.position.set(lx, ly + 11.2, lz); scene.add(st);
    const lt = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 2.6, 12), SHARED.warmLight);
    lt.position.set(lx, ly + 19.3, lz); scene.add(lt);
    const cp = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.6, 12), new THREE.MeshStandardMaterial({ color: 0xb93227 }));
    cp.position.set(lx, ly + 21.9, lz); scene.add(cp);
    if (RF.solidCyl) RF.solidCyl(lx, lz, 3.2, ly, ly + 22, 'tower', 'Lighthouse');
  })();

  // --- NEW 3RD CITY: CRESTVIEW BAY (North-West across Long Bridge!) ---
  addPlaza(-202, -264, 132, 68);
  addCylTower(-158, -262, 8.8, 58, 3, 'Crestview Landmark');
  addBuilding(-186, -262, 18, 16, 36, 5, { podium: true });
  addBuilding(-212, -262, 16, 16, 46, 0, { podium: true });
  addBuilding(-238, -262, 17, 15, 22, 2, { podium: true, noCrown: true });
  addBuilding(-262, -262, 16, 15, 16, 4, { podium: true, noCrown: true });
  addNamedFactory(-182, -306, 0, 'APEX MOTORS', 'AUTO ASSEMBLY PLANT', '#2dd4bf', 'steel');
  addNamedFactory(-242, -306, 0, 'SKYLINE TEXTILES', 'APPAREL & WEAVING', '#e86fa8', 'brick');
  addBasketballCourt(-282, -252);

  // Crestview East Bayside
  addPlaza(188, -262, 108, 62);
  addBuilding(158, -258, 18, 16, 44, 5, { podium: true });
  addBuilding(184, -258, 18, 16, 28, 3, { podium: true });
  addBuilding(210, -258, 16, 15, 36, 2, { podium: true });
  addGarden(252, -262, 34, 28);
  addFootballField(192, -304, false);

  let _ct = 0;
  RF.updateCities = function (dt) {
    const d = dt || 0.016; _ct += d;
    for (let i = 0; i < RF.smokePuffs.length; i++) {
      const sp = RF.smokePuffs[i];
      sp.phase = (sp.phase + d * sp.speed) % 1.0;
      const p = sp.phase;
      sp.mesh.position.set(sp.baseX + p * sp.driftX, sp.baseY + p * sp.maxRise, sp.baseZ + p * 1.2);
      const s = 0.7 + p * 1.8; sp.mesh.scale.set(s, s * 0.85, s);
      sp.mesh.material.opacity = (1 - p) * 0.42;
    }
    for (let i = 0; i < RF.fountainJets.length; i++) {
      const fj = RF.fountainJets[i];
      const pulse = 0.88 + Math.sin(_ct * 6.5 + fj.phase) * 0.14;
      fj.mesh.scale.set(1, pulse, 1); fj.mesh.position.y = fj.baseY + (pulse - 1) * 0.8;
    }
  };

  console.log('[Ridgefront 3D] Mega v3 Part 2A cities.js loaded — zero road overlap, varied designs');
})();