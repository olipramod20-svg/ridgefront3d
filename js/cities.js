// ============================================================================
// Ridgefront 3D — js/cities.js (Part 2 of 4: Metro City, Harbor City,
// New 3rd City Crestview Bay, Named Factories, Playgrounds, Side Gardens,
// Waterfront Pier, Lighthouse, Clock Tower & Exact Tight Colliders)
// ============================================================================
(function () {
  'use strict';

  const RF = window.RF = window.RF || {};
  const scene = RF.scene;
  RF.smokePuffs = [];
  RF.cityLights = [];
  RF.fountainJets = [];
  RF.landmarks = RF.landmarks || [];

  let _cSeed = 884213;
  function rand() {
    _cSeed = (_cSeed * 1664525 + 1013904223) >>> 0;
    return _cSeed / 4294967296;
  }
  function randRange(a, b) {
    return a + rand() * (b - a);
  }
  function baseY(x, z) {
    return (RF.baseTerrainY ? RF.baseTerrainY(x, z) : 0.6);
  }
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  function makeTex(canvas, rx, ry) {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    if (rx || ry) t.repeat.set(rx || 1, ry || 1);
    t.anisotropy = 4;
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // --------------------------------------------------------------------------
  // 1. PROCEDURAL ARCHITECTURAL, SIGNBOARD & SPORTS COURT TEXTURES
  // --------------------------------------------------------------------------
  function createFacadeTexture(frameColor, glassDark, glassLit, cols, rows, warmChance) {
    const w = 256;
    const h = 512;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');

    ctx.fillStyle = frameColor;
    ctx.fillRect(0, 0, w, h);

    const cw = w / cols;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      // Subtle floor spandrel line
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(0, r * rh, w, 3);
      for (let col = 0; col < cols; col++) {
        const px = col * cw + 3;
        const py = r * rh + 5;
        const pw = cw - 6;
        const ph = rh - 9;

        const isLit = rand() < (warmChance || 0.28);
        if (isLit) {
          ctx.fillStyle = glassLit;
        } else {
          ctx.fillStyle = glassDark;
        }
        ctx.fillRect(px, py, pw, ph);

        // Diagonal sky reflection sheen on glass pane
        ctx.fillStyle = 'rgba(255,255,255,0.11)';
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + pw * 0.65, py);
        ctx.lineTo(px, py + ph * 0.72);
        ctx.closePath();
        ctx.fill();
      }
    }
    return makeTex(c, 1, 1);
  }

  function createSignTexture(title, subtitle, bgColor, textColor, accentColor) {
    const c = makeCanvas(512, 160);
    const ctx = c.getContext('2d');
    ctx.fillStyle = bgColor || '#1e2733';
    ctx.fillRect(0, 0, 512, 160);

    // Outer frame accent
    ctx.strokeStyle = accentColor || '#f2b830';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 496, 144);

    // Top stripe
    ctx.fillStyle = accentColor || '#f2b830';
    ctx.fillRect(16, 16, 480, 14);

    ctx.fillStyle = textColor || '#ffffff';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, 76);

    if (subtitle) {
      ctx.fillStyle = accentColor || '#f2c84b';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(subtitle, 256, 122);
    }
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function createBasketballTexture() {
    const c = makeCanvas(512, 288);
    const ctx = c.getContext('2d');
    // Outer apron
    ctx.fillStyle = '#2d6187';
    ctx.fillRect(0, 0, 512, 288);
    // Main playing surface
    ctx.fillStyle = '#c86a3a';
    ctx.fillRect(24, 24, 464, 240);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, 464, 240);

    // Center line & circle
    ctx.beginPath();
    ctx.moveTo(256, 24);
    ctx.lineTo(256, 264);
    ctx.stroke();

    ctx.fillStyle = '#2d6187';
    ctx.beginPath();
    ctx.arc(256, 144, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Left & Right paint keys
    ctx.fillStyle = '#2d6187';
    ctx.fillRect(24, 102, 82, 84);
    ctx.strokeRect(24, 102, 82, 84);
    ctx.fillRect(406, 102, 82, 84);
    ctx.strokeRect(406, 102, 82, 84);

    // Three-point arcs
    ctx.beginPath();
    ctx.arc(54, 144, 96, -Math.PI * 0.44, Math.PI * 0.44);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(458, 144, 96, Math.PI * 0.56, Math.PI * 1.44);
    ctx.stroke();

    return makeTex(c, 1, 1);
  }

  function createFootballTexture() {
    const c = makeCanvas(512, 320);
    const ctx = c.getContext('2d');
    // Alternating mowed turf stripes
    const stripeW = 512 / 12;
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2e7d32' : '#388e3c';
      ctx.fillRect(i * stripeW, 0, stripeW + 1, 320);
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, 476, 284);

    // Halfway line & center circle
    ctx.beginPath();
    ctx.moveTo(256, 18);
    ctx.lineTo(256, 302);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(256, 160, 40, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(256, 160, 4, 0, Math.PI * 2);
    ctx.fill();

    // Penalty boxes (left & right)
    ctx.strokeRect(18, 76, 76, 168);
    ctx.strokeRect(18, 114, 30, 92);
    ctx.strokeRect(418, 76, 76, 168);
    ctx.strokeRect(464, 114, 30, 92);

    return makeTex(c, 1, 1);
  }

  function createPlazaTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#9aa1a8';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(60,65,72,0.3)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 256; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
    }
    for (let x = 0; x < 256; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
    }
    for (let i = 0; i < 1800; i++) {
      const v = 135 + Math.floor(rand() * 45);
      ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.22)';
      ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
    return makeTex(c, 6, 6);
  }

  function createBrickTexture(baseHex) {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex || '#8d4f3f';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(220,210,200,0.22)';
    for (let y = 0; y < 256; y += 16) {
      ctx.fillRect(0, y, 256, 2);
      const off = (y / 16) % 2 === 0 ? 0 : 16;
      for (let x = off; x < 256; x += 32) {
        ctx.fillRect(x, y, 2, 16);
      }
    }
    return makeTex(c, 2, 2);
  }

  function createIndustrialMetal(hex) {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = hex || '#6e7780';
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 12) {
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.fillRect(x, 0, 4, 256);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(x + 6, 0, 4, 256);
    }
    return makeTex(c, 3, 2);
  }

  const FACADES = [
    createFacadeTexture('#4d5866', '#1f364d', '#f7e0a3', 6, 14, 0.25), // Corporate Blue
    createFacadeTexture('#2f353d', '#19222c', '#d8eefc', 7, 16, 0.22), // Charcoal Slate
    createFacadeTexture('#8e7f6d', '#2b3640', '#ffdfa0', 5, 12, 0.30), // Warm Champagne
    createFacadeTexture('#3d5a58', '#173838', '#c6f7eb', 6, 15, 0.24), // Coastal Emerald
    createFacadeTexture('#8f5947', '#1e2730', '#ffe3a8', 4, 9, 0.32),  // Red Brick Mid-rise
    createFacadeTexture('#b4bbc2', '#26435e', '#d6ecff', 5, 11, 0.20), // Modernist White
  ];

  const SHARED = {
    concrete: new THREE.MeshStandardMaterial({ color: 0xa6adb5, roughness: 0.88 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x262d35, roughness: 0.45, metalness: 0.72 }),
    whiteTrim: new THREE.MeshStandardMaterial({ color: 0xedf2f6, roughness: 0.6 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x734e30, roughness: 0.88 }),
    plaza: new THREE.MeshStandardMaterial({ map: createPlazaTexture(), roughness: 0.9 }),
    hedge: new THREE.MeshStandardMaterial({ color: 0x2b6226, roughness: 0.92 }),
    lawn: new THREE.MeshStandardMaterial({ color: 0x458336, roughness: 0.92 }),
    water: new THREE.MeshStandardMaterial({ color: 0x38a5e0, roughness: 0.14, metalness: 0.45, transparent: true, opacity: 0.85 }),
    brickInd: new THREE.MeshStandardMaterial({ map: createBrickTexture('#7d4637'), roughness: 0.9 }),
    steelInd: new THREE.MeshStandardMaterial({ map: createIndustrialMetal('#68737e'), roughness: 0.65, metalness: 0.45 }),
    warmLight: new THREE.MeshBasicMaterial({ color: 0xfff0b8 }),
    redBeacon: new THREE.MeshBasicMaterial({ color: 0xff2b2b }),
  };

  // --------------------------------------------------------------------------
  // 2. CITY GROUND PLAZAS, STREET LAMPS & BENCHES
  // --------------------------------------------------------------------------
  function addCityPlaza(cx, cz, w, d) {
    const y = baseY(cx, cz) + 0.08;
    const mat = SHARED.plaza.clone();
    const tex = mat.map.clone();
    tex.needsUpdate = true;
    tex.repeat.set(Math.max(2, Math.round(w / 18)), Math.max(2, Math.round(d / 18)));
    mat.map = tex;

    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    p.rotation.x = -Math.PI / 2;
    p.position.set(cx, y, cz);
    p.receiveShadow = true;
    scene.add(p);
  }

  function addStreetLamp(x, z) {
    const y = baseY(x, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 6.0, 6), SHARED.darkMetal);
    pole.position.set(x, y + 3.0, z);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.55), SHARED.warmLight);
    bulb.position.set(x, y + 6.05, z);
    scene.add(pole, bulb);
    if (RF.solidCyl) RF.solidCyl(x, z, 0.15, y, y + 6.0, 'pole', 'Street Lamp');
  }

  function addBench(x, z, rotY) {
    const y = baseY(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY || 0;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.65), SHARED.wood);
    seat.position.y = 0.52;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 0.1), SHARED.wood);
    back.position.set(0, 0.85, -0.28);
    const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.55), SHARED.darkMetal);
    l1.position.set(-0.9, 0.26, 0);
    const l2 = l1.clone(); l2.position.x = 0.9;
    g.add(seat, back, l1, l2);
    scene.add(g);
  }

  function addWelcomeMonument(x, z, rotY, title, sub, accentHex) {
    const y = baseY(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY || 0;

    const base = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.2, 1.6), SHARED.concrete);
    base.position.y = 0.6;
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(8.8, 2.8, 0.45),
      [
        SHARED.darkMetal, SHARED.darkMetal, SHARED.darkMetal, SHARED.darkMetal,
        new THREE.MeshBasicMaterial({ map: createSignTexture(title, sub, '#18222e', '#ffffff', accentHex) }),
        new THREE.MeshBasicMaterial({ map: createSignTexture(title, sub, '#18222e', '#ffffff', accentHex) }),
      ]
    );
    board.position.y = 2.6;
    g.add(base, board);
    scene.add(g);
    if (RF.solidBox) RF.solidBox(x, z, rotY ? 1.6 : 9.4, rotY ? 9.4 : 1.6, y, y + 4.0, 'sign', title);
  }

  // --------------------------------------------------------------------------
  // 3. VARIED-HEIGHT REALISTIC SKYSCRAPERS & APARTMENTS (EXACT COLLIDERS!)
  // --------------------------------------------------------------------------
  function addBuilding(x, z, w, d, h, facadeIdx, opts) {
    opts = opts || {};
    const y = baseY(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const tex = FACADES[facadeIdx % FACADES.length].clone();
    tex.needsUpdate = true;
    tex.repeat.set(Math.max(1, Math.round(w / 11)), Math.max(1, Math.round(h / 16)));
    const wallMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: facadeIdx === 4 ? 0.85 : 0.35,
      metalness: facadeIdx === 4 ? 0.08 : 0.45,
    });

    // Optional ground-floor lobby podium + colorful awning
    const podH = opts.podium ? 4.4 : 0;
    if (opts.podium) {
      const pod = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.8, podH, d + 0.8),
        SHARED.concrete
      );
      pod.position.y = podH * 0.5;
      pod.castShadow = true;
      pod.receiveShadow = true;
      g.add(pod);

      const awnColors = [0xb93227, 0x22668d, 0x2e7d32, 0xd48b20];
      const awnMat = new THREE.MeshStandardMaterial({
        color: awnColors[Math.floor(rand() * awnColors.length)],
        roughness: 0.7,
      });
      const awn = new THREE.Mesh(new THREE.BoxGeometry(w * 0.65, 0.32, 1.8), awnMat);
      awn.position.set(0, 3.2, d * 0.5 + 1.1);
      g.add(awn);
    }

    // Main shaft
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    shaft.position.y = h * 0.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    g.add(shaft);

    // Parapet roof ledge
    const ledge = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.6, 0.85, d + 0.6),
      SHARED.darkMetal
    );
    ledge.position.y = h + 0.35;
    g.add(ledge);

    // Stepped upper crown for tall towers (realistic skyline silhouettes!)
    let topY = h + 0.7;
    if (h >= 28 && !opts.noCrown) {
      const cw = w * 0.66;
      const cd = d * 0.66;
      const ch = 6 + rand() * 8;
      const crown = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), wallMat);
      crown.position.y = h + ch * 0.5;
      crown.castShadow = true;
      g.add(crown);
      topY = h + ch;

      if (h >= 42) {
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.32, 11, 6), SHARED.whiteTrim);
        spire.position.y = topY + 5.5;
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 8), SHARED.redBeacon.clone());
        b.position.y = topY + 11.1;
        g.add(spire, b);
        if (RF.beacons) RF.beacons.push({ mesh: b, phase: rand() * 6, speed: 2.5 });
      }
    }

    // Rooftop AC HVAC box or Helipad
    if (opts.helipad) {
      const hc = makeCanvas(256, 256);
      const hctx = hc.getContext('2d');
      hctx.fillStyle = '#333840';
      hctx.fillRect(0, 0, 256, 256);
      hctx.strokeStyle = '#f2c138';
      hctx.lineWidth = 14;
      hctx.beginPath(); hctx.arc(128, 128, 98, 0, Math.PI * 2); hctx.stroke();
      hctx.fillStyle = '#ffffff';
      hctx.fillRect(88, 68, 18, 120);
      hctx.fillRect(150, 68, 18, 120);
      hctx.fillRect(88, 118, 80, 18);
      const pad = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.min(w, d) * 0.72, Math.min(w, d) * 0.72),
        new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(hc), roughness: 0.9 })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = h + 0.82;
      g.add(pad);
    } else {
      const ac = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 2.2), SHARED.concrete);
      ac.position.set(w * 0.2, topY + 0.65, -d * 0.15);
      g.add(ac);
    }

    scene.add(g);
    // EXACT tight collider matching building walls (no invisible gap!)
    if (RF.solidBox) RF.solidBox(x, z, w, d, y, y + topY, 'building', opts.name || 'Building');
  }

  // --------------------------------------------------------------------------
  // 4. NAMED INDUSTRIAL FACTORIES (SIGNBOARDS, SMOKESTACKS, SILOS & SMOKE!)
  // --------------------------------------------------------------------------
  function addSmokestack(x, y, z, height, radius) {
    const stack = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.72, radius, height, 12),
      SHARED.concrete
    );
    stack.position.set(x, y + height * 0.5, z);
    stack.castShadow = true;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.78, radius * 0.82, 2.2, 12),
      new THREE.MeshStandardMaterial({ color: 0xb83227, roughness: 0.6 })
    );
    band.position.set(x, y + height - 2.2, z);
    scene.add(stack, band);
    if (RF.solidCyl) RF.solidCyl(x, z, radius, y, y + height, 'stack', 'Smokestack');

    // Create 4 animated rising smoke puffs per smokestack
    for (let i = 0; i < 4; i++) {
      const puffMat = new THREE.MeshBasicMaterial({
        color: 0xd9dde2,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      });
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(radius * 1.15, 0), puffMat);
      puff.position.set(x, y + height + i * 3.5, z);
      scene.add(puff);
      RF.smokePuffs.push({
        mesh: puff,
        baseX: x,
        baseY: y + height + 0.5,
        baseZ: z,
        phase: i * 0.25 + rand() * 0.1,
        speed: 0.18 + rand() * 0.08,
        driftX: 3.8 + rand() * 1.8,
        maxRise: 18 + rand() * 6,
        radius: radius,
      });
    }
  }

  function addNamedFactory(x, z, rotY, name, subtitle, accentColor, wallStyle) {
    const y = baseY(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY || 0;

    const w = 32;
    const d = 22;
    const h = 11.5;
    const wMat = wallStyle === 'brick' ? SHARED.brickInd : SHARED.steelInd;

    // Main factory hall
    const hall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wMat);
    hall.position.y = h * 0.5;
    hall.castShadow = true;
    hall.receiveShadow = true;
    g.add(hall);

    // Sawtooth industrial roof ridges
    for (let sx = -10; sx <= 10; sx += 10) {
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(9.2, 2.4, d - 0.8), SHARED.darkMetal);
      ridge.position.set(sx, h + 1.1, 0);
      ridge.rotation.z = 0.2;
      g.add(ridge);
    }

    // Loading bay roll-up doors on front face
    [-8, 0, 8].forEach(function (dx) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(5.2, 4.8, 0.35), SHARED.darkMetal);
      door.position.set(dx, 2.4, d * 0.5 + 0.15);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.4, 0.5), new THREE.MeshStandardMaterial({ color: accentColor }));
      frame.position.set(dx, 4.95, d * 0.5 + 0.2);
      g.add(door, frame);
    });

    // Giant readable NAME SIGNBOARD above roof edge!
    const signTex = createSignTexture(name, subtitle, '#1b222c', '#ffffff', accentColor);
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(20, 4.6, 0.6),
      [
        SHARED.darkMetal, SHARED.darkMetal, SHARED.darkMetal, SHARED.darkMetal,
        new THREE.MeshBasicMaterial({ map: signTex }),
        new THREE.MeshBasicMaterial({ map: signTex }),
      ]
    );
    signBoard.position.set(0, h + 3.4, d * 0.5 - 0.2);
    g.add(signBoard);

    scene.add(g);

    // Exact factory box collider (handles 90-degree rotations cleanly!)
    const isRot90 = Math.abs(Math.sin(rotY || 0)) > 0.7;
    const colW = isRot90 ? d : w;
    const colD = isRot90 ? w : d;
    if (RF.solidBox) RF.solidBox(x, z, colW, colD, y, y + h + 3, 'factory', name);

    // Twin smokestacks + silo tank behind factory
    const cos = Math.cos(rotY || 0);
    const sin = Math.sin(rotY || 0);
    function toWorld(lx, lz) {
      return [x + lx * cos + lz * sin, z - lx * sin + lz * cos];
    }
    const s1 = toWorld(-11, -13.5);
    const s2 = toWorld(-4, -13.5);
    addSmokestack(s1[0], y, s1[1], 24, 1.5);
    addSmokestack(s2[0], y, s2[1], 20, 1.3);

    const siloPos = toWorld(10, -13.5);
    const silo = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 14, 14), SHARED.whiteTrim);
    silo.position.set(siloPos[0], y + 7.0, siloPos[1]);
    silo.castShadow = true;
    scene.add(silo);
    if (RF.solidCyl) RF.solidCyl(siloPos[0], siloPos[1], 3.4, y, y + 14, 'silo', name + ' Silo');

    RF.landmarks.push({ name: name, x: x, z: z, kind: 'factory' });
  }

  // Shipping containers helper for Harbor Cargo Works
  function addContainerStack(x, z, count, colorHex, rotY) {
    const y = baseY(x, z);
    const mat = new THREE.MeshStandardMaterial({ map: createIndustrialMetal(colorHex), roughness: 0.65 });
    for (let i = 0; i < count; i++) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.7, 2.6), mat);
      box.position.set(x, y + 1.35 + i * 2.72, z);
      box.rotation.y = rotY || 0;
      box.castShadow = true;
      box.receiveShadow = true;
      scene.add(box);
    }
    const isRot = Math.abs(Math.sin(rotY || 0)) > 0.7;
    if (RF.solidBox) RF.solidBox(x, z, isRot ? 2.6 : 6.4, isRot ? 6.4 : 2.6, y, y + count * 2.72, 'container');
  }

  // --------------------------------------------------------------------------
  // 5. PLAYGROUNDS: BASKETBALL COURTS & FOOTBALL / SOCCER STADIUMS
  // --------------------------------------------------------------------------
  function addBasketballCourt(x, z, label) {
    const y = baseY(x, z) + 0.12;
    const courtW = 28;
    const courtD = 16;

    const surf = new THREE.Mesh(
      new THREE.PlaneGeometry(courtW, courtD),
      new THREE.MeshStandardMaterial({ map: createBasketballTexture(), roughness: 0.85 })
    );
    surf.rotation.x = -Math.PI / 2;
    surf.position.set(x, y, z);
    surf.receiveShadow = true;
    scene.add(surf);

    // Two hoops with glass backboards, orange rims & slim poles
    [-1, 1].forEach(function (side) {
      const px = x + side * (courtW * 0.5 - 1.1);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.6, 8), SHARED.darkMetal);
      pole.position.set(px, y + 1.8, z);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.16), SHARED.darkMetal);
      arm.position.set(px - side * 0.55, y + 3.4, z);
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 1.35, 1.95),
        new THREE.MeshStandardMaterial({ color: 0xe6f2fa, transparent: true, opacity: 0.78, roughness: 0.2 })
      );
      board.position.set(px - side * 1.1, y + 3.45, z);
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.04, 6, 14),
        new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.4 })
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.set(px - side * 1.42, y + 3.05, z);
      scene.add(pole, arm, board, rim);
      if (RF.solidCyl) RF.solidCyl(px, z, 0.15, y, y + 3.6, 'pole', 'Hoop Pole');
    });

    // Low chain-link backstop bars on far ends only (open sides for walking in!)
    [-1, 1].forEach(function (side) {
      const fence = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 2.8, courtD),
        new THREE.MeshStandardMaterial({ color: 0x7a8590, transparent: true, opacity: 0.35 })
      );
      fence.position.set(x + side * (courtW * 0.5 + 0.2), y + 1.4, z);
      scene.add(fence);
      if (RF.solidBox) RF.solidBox(x + side * (courtW * 0.5 + 0.2), z, 0.2, courtD, y, y + 2.8, 'fence');
    });

    // Sideline player benches
    addBench(x - 4, z + courtD * 0.5 + 1.6, 0);
    addBench(x + 4, z + courtD * 0.5 + 1.6, 0);
    RF.landmarks.push({ name: label || 'Basketball Court', x: x, z: z, kind: 'playground' });
  }

  function addFootballField(x, z, withBleachers, label) {
    const y = baseY(x, z) + 0.12;
    const fw = 48;
    const fd = 30;

    const turf = new THREE.Mesh(
      new THREE.PlaneGeometry(fw, fd),
      new THREE.MeshStandardMaterial({ map: createFootballTexture(), roughness: 0.94 })
    );
    turf.rotation.x = -Math.PI / 2;
    turf.position.set(x, y, z);
    turf.receiveShadow = true;
    scene.add(turf);

    // Goal frames at both ends (left & right)
    [-1, 1].forEach(function (side) {
      const gx = x + side * (fw * 0.5 - 1.4);
      const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.7, 6), SHARED.whiteTrim);
      p1.position.set(gx, y + 1.35, z - 3.6);
      const p2 = p1.clone();
      p2.position.set(gx, y + 1.35, z + 3.6);
      const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 7.2, 6), SHARED.whiteTrim);
      cross.rotation.x = Math.PI / 2;
      cross.position.set(gx, y + 2.7, z);
      const net = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 2.6, 7.1),
        new THREE.MeshStandardMaterial({ color: 0xe8edf2, transparent: true, opacity: 0.25, wireframe: true })
      );
      net.position.set(gx + side * 0.8, y + 1.3, z);
      scene.add(p1, p2, cross, net);
    });

    if (withBleachers) {
      // Tiered stadium bleachers along North side
      for (let t = 0; t < 3; t++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(36, 0.9, 1.4), SHARED.concrete);
        step.position.set(x, y + 0.45 + t * 0.9, z - fd * 0.5 - 2.0 - t * 1.4);
        step.castShadow = true;
        scene.add(step);
      }
      if (RF.solidBox) RF.solidBox(x, z - fd * 0.5 - 3.4, 36, 4.2, y, y + 3.0, 'bleachers', 'Bleachers');

      // 4 tall stadium floodlight towers
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) {
        const lx = x + c[0] * (fw * 0.5 + 1.8);
        const lz = z + c[1] * (fd * 0.5 + 1.8);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 13, 6), SHARED.darkMetal);
        pole.position.set(lx, y + 6.5, lz);
        const panel = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.2, 0.4), SHARED.warmLight);
        panel.position.set(lx, y + 13.0, lz);
        panel.lookAt(x, y, z);
        scene.add(pole, panel);
        if (RF.solidCyl) RF.solidCyl(lx, lz, 0.28, y, y + 13, 'pole', 'Stadium Light');
      });
    }

    RF.landmarks.push({ name: label || 'Football Field', x: x, z: z, kind: 'playground' });
  }

  // --------------------------------------------------------------------------
  // 6. CITY-SIDE GARDENS (FOUNTAINS, FLOWER BEDS, HEDGES, BENCHES & TREES!)
  // --------------------------------------------------------------------------
  function addGardenPark(cx, cz, w, d, label) {
    const y = baseY(cx, cz) + 0.1;

    // Lush lawn base
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(w, d), SHARED.lawn);
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(cx, y, cz);
    lawn.receiveShadow = true;
    scene.add(lawn);

    // Cross stone walking paths
    const pathMat = new THREE.MeshStandardMaterial({ color: 0xbcb6a6, roughness: 0.9 });
    const pEW = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.8), pathMat);
    pEW.rotation.x = -Math.PI / 2; pEW.position.set(cx, y + 0.03, cz);
    const pNS = new THREE.Mesh(new THREE.PlaneGeometry(2.8, d), pathMat);
    pNS.rotation.x = -Math.PI / 2; pNS.position.set(cx, y + 0.03, cz);
    scene.add(pEW, pNS);

    // Central animated tiered stone fountain
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.1, 0.85, 16), SHARED.concrete);
    basin.position.set(cx, y + 0.42, cz);
    basin.castShadow = true;
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, 0.6, 16), SHARED.water);
    pool.position.set(cx, y + 0.62, cz);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.65, 2.4, 10), SHARED.concrete);
    spout.position.set(cx, y + 1.4, cz);
    const jet = new THREE.Mesh(
      new THREE.ConeGeometry(0.85, 2.2, 10),
      new THREE.MeshBasicMaterial({ color: 0xaee8ff, transparent: true, opacity: 0.72 })
    );
    jet.position.set(cx, y + 3.2, cz);
    jet.rotation.x = Math.PI;
    scene.add(basin, pool, spout, jet);
    if (RF.solidCyl) RF.solidCyl(cx, cz, 4.0, y, y + 2.0, 'fountain', 'Garden Fountain');
    RF.fountainJets.push({ mesh: jet, baseY: y + 3.2, phase: rand() * 6 });

    // Colorful flower beds in all 4 quadrants
    const flowerColors = [0xe84393, 0xfdcb6e, 0xff5252, 0xa29bfe, 0xff9f43];
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q, qi) {
      const fx = cx + q[0] * (w * 0.25);
      const fz = cz + q[1] * (d * 0.25);
      const bed = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.28, 3.6), SHARED.wood);
      bed.position.set(fx, y + 0.14, fz);
      scene.add(bed);
      for (let f = 0; f < 6; f++) {
        const bloom = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.45, 0),
          new THREE.MeshStandardMaterial({ color: flowerColors[(qi + f) % flowerColors.length], roughness: 0.8 })
        );
        bloom.position.set(fx - 2.0 + (f % 3) * 2.0, y + 0.55, fz + (f < 3 ? -0.8 : 0.8));
        scene.add(bloom);
      }
      // Corner garden bench facing fountain
      addBench(cx + q[0] * 5.8, cz + q[1] * 2.5, q[0] > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
    });

    // Trimmed decorative hedges along north/south border
    [-1, 1].forEach(function (side) {
      const h1 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.34, 1.1, 1.1), SHARED.hedge);
      h1.position.set(cx - w * 0.28, y + 0.55, cz + side * (d * 0.46));
      const h2 = h1.clone();
      h2.position.x = cx + w * 0.28;
      scene.add(h1, h2);
      if (RF.solidBox) {
        RF.solidBox(h1.position.x, h1.position.z, w * 0.34, 1.1, y, y + 1.2, 'hedge');
        RF.solidBox(h2.position.x, h2.position.z, w * 0.34, 1.1, y, y + 1.2, 'hedge');
      }
    });

    // Ornamental trees in the 4 outer corners
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) {
      const tx = cx + q[0] * (w * 0.41);
      const tz = cz + q[1] * (d * 0.38);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 3.0, 6), SHARED.wood);
      tr.position.set(tx, y + 1.5, tz);
      const cr = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.9, 0),
        new THREE.MeshStandardMaterial({ color: 0x3b8c3b, roughness: 0.88 })
      );
      cr.position.set(tx, y + 4.1, tz);
      cr.castShadow = true;
      scene.add(tr, cr);
      if (RF.solidCyl) RF.solidCyl(tx, tz, 0.32, y, y + 4.5, 'tree', 'Park Tree');
    });

    RF.landmarks.push({ name: label || 'City Garden', x: cx, z: cz, kind: 'garden' });
  }

  // --------------------------------------------------------------------------
  // 7. CIVIC CLOCK TOWER, HARBOR PIER & LIGHTHOUSE
  // --------------------------------------------------------------------------
  function addClockTower(x, z) {
    const y = baseY(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const shaft = new THREE.Mesh(new THREE.BoxGeometry(5.6, 22, 5.6), SHARED.brickInd);
    shaft.position.y = 11;
    shaft.castShadow = true;
    g.add(shaft);

    // Clock face canvas
    const cc = makeCanvas(128, 128);
    const ctx = cc.getContext('2d');
    ctx.fillStyle = '#fffdf5';
    ctx.beginPath(); ctx.arc(64, 64, 58, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.lineWidth = 6; ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(64, 24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(96, 64); ctx.stroke();
    const clockMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cc) });
    [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].forEach(function (ang) {
      const f = new THREE.Mesh(new THREE.CircleGeometry(1.75, 16), clockMat);
      f.position.set(Math.sin(ang) * 2.86, 18.8, Math.cos(ang) * 2.86);
      f.rotation.y = ang;
      g.add(f);
    });

    const spire = new THREE.Mesh(new THREE.ConeGeometry(4.2, 8.5, 4), SHARED.darkMetal);
    spire.position.y = 26.2;
    spire.rotation.y = Math.PI * 0.25;
    g.add(spire);

    scene.add(g);
    if (RF.solidBox) RF.solidBox(x, z, 5.6, 5.6, y, y + 25, 'tower', 'Clock Tower');
  }

  function addHarborPierAndLighthouse() {
    const px = 86;
    const pz = 52;
    const deckY = 1.65;

    // Register wooden pier deck so player can walk cleanly out over the river!
    if (RF.registerDeck) {
      RF.registerDeck({ x: px, z: pz, hx: 18, hz: 4.5, topY: deckY, rampAxis: null });
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(36, 0.55, 8.5), SHARED.wood);
    deck.position.set(px, deckY - 0.275, pz);
    deck.receiveShadow = true;
    scene.add(deck);

    // Timber pilings
    for (let x = px - 15; x <= px + 15; x += 7.5) {
      [-3.6, 3.6].forEach(function (oz) {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 7.5, 8), SHARED.wood);
        pile.position.set(x, -1.8, pz + oz);
        scene.add(pile);
      });
    }

    // Striped Lighthouse at East bluff overlooking the river
    const lx = 78;
    const lz = -62;
    const ly = baseY(lx, lz);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 3.3, 18, 14), SHARED.whiteTrim);
    tower.position.set(lx, ly + 9, lz);
    tower.castShadow = true;
    const stripe1 = new THREE.Mesh(
      new THREE.CylinderGeometry(2.35, 2.65, 4.0, 14),
      new THREE.MeshStandardMaterial({ color: 0xb93227, roughness: 0.6 })
    );
    stripe1.position.set(lx, ly + 11.2, lz);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 2.6, 12), SHARED.warmLight);
    lantern.position.set(lx, ly + 19.3, lz);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.6, 12), new THREE.MeshStandardMaterial({ color: 0xb93227 }));
    cap.position.set(lx, ly + 21.9, lz);
    scene.add(tower, stripe1, lantern, cap);
    if (RF.solidCyl) RF.solidCyl(lx, lz, 3.2, ly, ly + 22, 'tower', 'Harbor Lighthouse');
  }

  // --------------------------------------------------------------------------
  // 8. BUILD METRO CITY (WEST)
  // --------------------------------------------------------------------------
  addCityPlaza(-175, -52, 108, 92);
  addWelcomeMonument(-134, 16, Math.PI * 0.5, 'METRO CITY', 'DOWNTOWN WEST', '#f2b830');
  addClockTower(-142, -96);

  // Varied-height Metro skyline (18m to 62m!)
  addBuilding(-155, -36, 20, 18, 56, 0, { podium: true, helipad: true, name: 'Metro One Tower' });
  addBuilding(-184, -36, 18, 18, 38, 1, { podium: true, name: 'Slate Plaza' });
  addBuilding(-212, -38, 19, 16, 24, 4, { podium: true, noCrown: true });
  addBuilding(-156, -72, 22, 18, 44, 2, { podium: true, name: 'Amber Corporate' });
  addBuilding(-186, -72, 18, 16, 62, 1, { podium: true, helipad: true, name: 'Apex Pinnacle' });
  addBuilding(-214, -74, 18, 18, 30, 5, { podium: true });
  addBuilding(-156, 36, 20, 18, 28, 4, { podium: true });
  addBuilding(-186, 36, 18, 18, 36, 0, { podium: true });

  // Metro Basketball Court Playground (South side of Metro City)
  addBasketballCourt(-176, 72, 'Metro Basketball Court');

  // Metro Named Factory #1: RIDGEFRONT STEEL
  addNamedFactory(-242, 42, 0, 'RIDGEFRONT STEEL', 'METALLURGY & FORGE', '#f28b30', 'brick');

  // Metro Side Garden Park (West edge of Metro City)
  addGardenPark(-248, -56, 40, 34, 'Metro West Garden');

  // Metro Street Lamps
  [[-132, -24], [-132, -62], [-132, -94], [-132, 32], [-168, -14], [-204, -14]].forEach(function (p) {
    addStreetLamp(p[0], p[1]);
  });

  // --------------------------------------------------------------------------
  // 9. BUILD HARBOR CITY (EAST)
  // --------------------------------------------------------------------------
  addCityPlaza(175, -52, 108, 92);
  addWelcomeMonument(134, 16, -Math.PI * 0.5, 'HARBOR CITY', 'COASTAL PORT', '#38b6ff');
  addHarborPierAndLighthouse();

  // Varied-height Harbor skyline (16m to 54m!)
  addBuilding(156, -36, 20, 18, 50, 3, { podium: true, helipad: true, name: 'Harbor Spire' });
  addBuilding(186, -36, 19, 17, 34, 5, { podium: true });
  addBuilding(214, -38, 17, 16, 22, 4, { podium: true, noCrown: true });
  addBuilding(156, -72, 20, 18, 42, 0, { podium: true });
  addBuilding(186, -72, 18, 18, 54, 3, { podium: true, helipad: true, name: 'Oceanic Tower' });
  addBuilding(214, -74, 18, 17, 26, 2, { podium: true });
  addBuilding(156, 34, 20, 16, 26, 5, { podium: true });

  // Harbor Football / Soccer Stadium Field
  addFootballField(212, 66, true, 'Harbor Football Stadium');

  // Harbor Named Factory #2: HARBOR CARGO WORKS + Shipping Containers
  addNamedFactory(248, -50, -Math.PI * 0.5, 'HARBOR CARGO WORKS', 'LOGISTICS & FREIGHT', '#38b6ff', 'steel');
  addContainerStack(224, -14, 2, '#b83227', 0);
  addContainerStack(232, -14, 3, '#22668d', 0);
  addContainerStack(240, -14, 2, '#d49a20', 0);
  addContainerStack(224, -22, 1, '#2d7d46', 0);

  // Harbor Side Garden Park
  addGardenPark(158, 72, 34, 28, 'Harbor Seaside Garden');

  // Harbor Street Lamps
  [[132, -24], [132, -62], [132, -94], [132, 32], [168, -14], [204, -14]].forEach(function (p) {
    addStreetLamp(p[0], p[1]);
  });

  // --------------------------------------------------------------------------
  // 10. NEW 3RD CITY: CRESTVIEW BAY (NORTH-WEST ACROSS LONG CABLE-STAYED BRIDGE)
  // --------------------------------------------------------------------------
  addCityPlaza(-202, -264, 132, 68);
  addWelcomeMonument(-134, -236, Math.PI * 0.5, 'CRESTVIEW BAY', 'NORTH CITY', '#2dd4bf');

  // Varied-height Crestview skyline (14m to 58m — crisp emerald & white coastal theme!)
  addBuilding(-156, -260, 18, 16, 58, 3, { podium: true, helipad: true, name: 'Crestview Landmark' });
  addBuilding(-182, -260, 18, 16, 34, 5, { podium: true });
  addBuilding(-208, -260, 16, 16, 46, 0, { podium: true });
  addBuilding(-234, -260, 17, 15, 22, 2, { podium: true, noCrown: true });
  addBuilding(-260, -260, 16, 15, 16, 4, { podium: true, noCrown: true });

  // Named Factory #3: APEX MOTORS (North edge of Crestview)
  addNamedFactory(-180, -304, 0, 'APEX MOTORS', 'AUTO ASSEMBLY PLANT', '#2dd4bf', 'steel');

  // Named Factory #4: SKYLINE TEXTILES (West edge of Crestview)
  addNamedFactory(-242, -304, 0, 'SKYLINE TEXTILES', 'APPAREL & WEAVING', '#e86fa8', 'brick');

  // Crestview Basketball Court Playground
  addBasketballCourt(-278, -252, 'Crestview Basketball Court');

  // Crestview East Coastal District (across North Bay Long Bridge)
  addCityPlaza(188, -262, 108, 62);
  addWelcomeMonument(134, -236, -Math.PI * 0.5, 'CRESTVIEW EAST', 'BAYSIDE', '#f59e0b');
  addBuilding(158, -258, 18, 16, 44, 5, { podium: true });
  addBuilding(184, -258, 18, 16, 28, 3, { podium: true });
  addBuilding(210, -258, 16, 15, 36, 2, { podium: true });
  addGardenPark(252, -262, 36, 30, 'Crestview Bay Garden');
  addFootballField(192, -302, false, 'North Bay Soccer Pitch');

  // --------------------------------------------------------------------------
  // 11. PER-FRAME ANIMATION HOOK (SMOKESTACK SMOKE & FOUNTAINS)
  // --------------------------------------------------------------------------
  let _cityTime = 0;
  RF.updateCities = function (dt) {
    const d = dt || 0.016;
    _cityTime += d;

    // Animated rising & expanding smoke puffs above factories
    for (let i = 0; i < RF.smokePuffs.length; i++) {
      const sp = RF.smokePuffs[i];
      sp.phase = (sp.phase + d * sp.speed) % 1.0;
      const p = sp.phase;
      sp.mesh.position.set(
        sp.baseX + p * sp.driftX + Math.sin(_cityTime * 1.4 + i) * 0.4,
        sp.baseY + p * sp.maxRise,
        sp.baseZ + p * 1.4
      );
      const s = 0.75 + p * 2.2;
      sp.mesh.scale.set(s, s * 0.85, s);
      sp.mesh.material.opacity = (1 - p) * 0.52;
    }

    // Gentle animated garden fountain jets
    for (let i = 0; i < RF.fountainJets.length; i++) {
      const fj = RF.fountainJets[i];
      const pulse = 0.88 + Math.sin(_cityTime * 6.5 + fj.phase) * 0.14;
      fj.mesh.scale.set(1, pulse, 1);
      fj.mesh.position.y = fj.baseY + (pulse - 1) * 0.8;
    }
  };

  console.log('[Ridgefront 3D] Part 2 cities.js loaded — 3 cities, 4 named factories, 4 playgrounds, 3 gardens');
})();