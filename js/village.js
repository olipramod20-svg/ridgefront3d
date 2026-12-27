// ============================================================================
// Ridgefront 3D — js/village.js (Part 3A of 4: Realistic Varied-Height
// Heritage Village, Enterable Houses with Tight Wall Collision, Market Stalls,
// Stone Well, Crop Gardens & Village Lamps)
// ============================================================================
(function () {
  'use strict';

  const RF = window.RF = window.RF || {};
  const scene = RF.scene;
  RF.houses = RF.houses || [];

  function baseY(x, z) {
    return (RF.baseTerrainY ? RF.baseTerrainY(x, z) : 0.6);
  }
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function makeTex(c, rx, ry) {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx || 1, ry || 1);
    t.anisotropy = 4;
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  let _vSeed = 319901;
  function rand() {
    _vSeed = (_vSeed * 1664525 + 1013904223) >>> 0;
    return _vSeed / 4294967296;
  }

  // --------------------------------------------------------------------------
  // 1. PROCEDURAL VILLAGE TEXTURES
  // --------------------------------------------------------------------------
  function createCobbleTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#736d63';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 22) {
      const off = ((y / 22) % 2) * 14;
      for (let x = -14; x < 270; x += 28) {
        const v = 128 + Math.floor(rand() * 44);
        ctx.fillStyle = 'rgb(' + v + ',' + (v - 6) + ',' + (v - 14) + ')';
        ctx.fillRect(x + off + 2, y + 2, 24, 18);
      }
    }
    return makeTex(c, 5, 5);
  }

  function createRoofTileTexture(baseHex) {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex || '#9a4332';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 18) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, y, 256, 3);
      for (let x = ((y / 18) % 2) * 14; x < 256; x += 28) {
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(x + 2, y + 4, 22, 11);
      }
    }
    return makeTex(c, 2, 2);
  }

  function createPlasterTexture(hex) {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = hex || '#e5d9c3';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i++) {
      const alpha = 0.04 + rand() * 0.06;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,' + alpha + ')' : 'rgba(90,75,55,' + alpha + ')';
      ctx.fillRect(rand() * 256, rand() * 256, 3, 3);
    }
    return makeTex(c, 1, 1);
  }

  function createAwningTexture(c1, c2) {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext('2d');
    for (let x = 0; x < 128; x += 16) {
      ctx.fillStyle = ((x / 16) % 2 === 0) ? c1 : c2;
      ctx.fillRect(x, 0, 16, 128);
    }
    return makeTex(c, 1, 1);
  }

  function createSoilTexture() {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5c3f28';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 16) {
      ctx.fillStyle = 'rgba(30,18,10,0.35)';
      ctx.fillRect(0, y, 128, 4);
    }
    return makeTex(c, 2, 2);
  }

  const VM = {
    cobble: new THREE.MeshStandardMaterial({ map: createCobbleTexture(), roughness: 0.94 }),
    stone: new THREE.MeshStandardMaterial({ color: 0x85837e, roughness: 0.92 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x6f4a2e, roughness: 0.88 }),
    darkWood: new THREE.MeshStandardMaterial({ color: 0x3e2a1b, roughness: 0.9 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xffe29c, roughness: 0.25, emissive: 0x3b2a0b, emissiveIntensity: 0.45 }),
    rug: new THREE.MeshStandardMaterial({ color: 0x9b362b, roughness: 0.95 }),
    bed: new THREE.MeshStandardMaterial({ color: 0x3a6a9b, roughness: 0.9 }),
    lampGlow: new THREE.MeshBasicMaterial({ color: 0xffe69c }),
    soil: new THREE.MeshStandardMaterial({ map: createSoilTexture(), roughness: 0.98 }),
    fence: new THREE.MeshStandardMaterial({ color: 0xd9cdb8, roughness: 0.85 }),
    crop: new THREE.MeshStandardMaterial({ color: 0x4b9433, roughness: 0.9 }),
  };

  // --------------------------------------------------------------------------
  // 2. CENTRAL VILLAGE COBBLESTONE PLAZA & ROOFED STONE WELL
  // --------------------------------------------------------------------------
  const VX = -172;
  const VZ = 188;
  const vy0 = baseY(VX, VZ);

  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(18, 18.5, 0.24, 24), VM.cobble);
  plaza.position.set(VX, vy0 + 0.08, VZ);
  plaza.receiveShadow = true;
  scene.add(plaza);

  // Roofed stone wishing well
  function addVillageWell(x, z) {
    const y = baseY(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const wall = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.85, 1.25, 12), VM.stone);
    wall.position.y = 0.62;
    wall.castShadow = true;
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(1.32, 1.32, 0.2, 12),
      new THREE.MeshStandardMaterial({ color: 0x267cb5, roughness: 0.15 })
    );
    water.position.y = 1.05;

    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.0, 0.24), VM.wood);
    p1.position.set(-1.35, 2.0, 0);
    const p2 = p1.clone(); p2.position.x = 1.35;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.55, 1.6, 4), new THREE.MeshStandardMaterial({ map: createRoofTileTexture('#8a3b2a') }));
    roof.position.y = 4.15;
    roof.rotation.y = Math.PI * 0.25;
    roof.castShadow = true;
    g.add(wall, water, p1, p2, roof);
    scene.add(g);
    if (RF.solidCyl) RF.solidCyl(x, z, 1.78, y, y + 3.5, 'well', 'Village Well');
  }
  addVillageWell(VX, VZ);

  // --------------------------------------------------------------------------
  // 3. VARIED-HEIGHT ENTERABLE REALISTIC HOUSES (EXACT WALL COLLIDERS!)
  // --------------------------------------------------------------------------
  function addVillageHouse(opts) {
    const x = opts.x;
    const z = opts.z;
    const w = opts.w || 10.5;
    const d = opts.d || 9.0;
    const floors = opts.floors || 1;
    const floorH = 3.5;
    const totalH = floors * floorH;
    const rotY = opts.rotY || 0;
    const wallHex = opts.wall || '#e6d8c0';
    const roofHex = opts.roof || '#96402f';
    const y = baseY(x, z);

    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;

    const wallMat = new THREE.MeshStandardMaterial({ map: createPlasterTexture(wallHex), roughness: 0.88 });
    const roofMat = new THREE.MeshStandardMaterial({ map: createRoofTileTexture(roofHex), roughness: 0.82 });

    // Raised stone foundation plinth + front porch steps
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.45, d + 0.4), VM.stone);
    plinth.position.y = 0.22;
    plinth.receiveShadow = true;
    g.add(plinth);

    const step1 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.25, 1.1), VM.stone);
    step1.position.set(0, 0.125, d * 0.5 + 0.65);
    g.add(step1);

    // Interior cozy floor & rug
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.5, d - 0.5), VM.wood);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.47;
    floor.receiveShadow = true;
    g.add(floor);

    const rug = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.45, d * 0.42), VM.rug);
    rug.rotation.x = -Math.PI / 2;
    rug.position.y = 0.49;
    g.add(rug);

    // Bed + table + warm interior lamp
    const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 1.5), VM.darkWood);
    bedFrame.position.set(-w * 0.28, 0.72, -d * 0.24);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.35, 1.35), VM.bed);
    mattress.position.set(-w * 0.28, 1.05, -d * 0.24);
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.75, 1.2), VM.wood);
    table.position.set(w * 0.24, 0.84, -d * 0.2);
    g.add(bedFrame, mattress, table);

    // Hollow exterior walls (open front doorway centered on +Z wall!)
    const wt = 0.38;
    const doorW = 2.4;
    const doorH = 2.55;

    // Back wall (-Z)
    const back = new THREE.Mesh(new THREE.BoxGeometry(w, totalH, wt), wallMat);
    back.position.set(0, 0.45 + totalH * 0.5, -d * 0.5 + wt * 0.5);
    back.castShadow = true; back.receiveShadow = true;
    g.add(back);

    // Left wall (-X)
    const left = new THREE.Mesh(new THREE.BoxGeometry(wt, totalH, d), wallMat);
    left.position.set(-w * 0.5 + wt * 0.5, 0.45 + totalH * 0.5, 0);
    left.castShadow = true; left.receiveShadow = true;
    g.add(left);

    // Right wall (+X)
    const right = new THREE.Mesh(new THREE.BoxGeometry(wt, totalH, d), wallMat);
    right.position.set(w * 0.5 - wt * 0.5, 0.45 + totalH * 0.5, 0);
    right.castShadow = true; right.receiveShadow = true;
    g.add(right);

    // Front wall split around doorway (+Z)
    const segW = (w - doorW) * 0.5;
    const fLeft = new THREE.Mesh(new THREE.BoxGeometry(segW, totalH, wt), wallMat);
    fLeft.position.set(-doorW * 0.5 - segW * 0.5, 0.45 + totalH * 0.5, d * 0.5 - wt * 0.5);
    const fRight = new THREE.Mesh(new THREE.BoxGeometry(segW, totalH, wt), wallMat);
    fRight.position.set(doorW * 0.5 + segW * 0.5, 0.45 + totalH * 0.5, d * 0.5 - wt * 0.5);
    const fTopH = totalH - doorH;
    const fTop = new THREE.Mesh(new THREE.BoxGeometry(doorW, fTopH, wt), wallMat);
    fTop.position.set(0, 0.45 + doorH + fTopH * 0.5, d * 0.5 - wt * 0.5);
    g.add(fLeft, fRight, fTop);

    // Timber doorway frame
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.18, doorH, 0.48), VM.darkWood);
    frameL.position.set(-doorW * 0.5, 0.45 + doorH * 0.5, d * 0.5 - 0.16);
    const frameR = frameL.clone(); frameR.position.x = doorW * 0.5;
    const frameT = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.36, 0.2, 0.5), VM.darkWood);
    frameT.position.set(0, 0.45 + doorH, d * 0.5 - 0.16);
    g.add(frameL, frameR, frameT);

    // Glowing windows with wooden shutters on every floor
    for (let fl = 0; fl < floors; fl++) {
      const wy = 0.45 + fl * floorH + 1.85;
      [-w * 0.3, w * 0.3].forEach(function (wx) {
        const winF = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.15, 0.12), VM.glass);
        winF.position.set(wx, wy, d * 0.5 + 0.04);
        const winB = winF.clone(); winB.position.z = -d * 0.5 - 0.04;
        g.add(winF, winB);
      });
      // Timber belt course between stories
      if (fl > 0) {
        const belt = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.24, d + 0.22), VM.darkWood);
        belt.position.y = 0.45 + fl * floorH;
        g.add(belt);
      }
    }

    // Pitched roof group (can hide smoothly when player walks inside!)
    const roofGroup = new THREE.Group();
    const roofH = 2.6 + (floors === 3 ? 0.8 : 0);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, roofH, 4), roofMat);
    roof.position.y = 0.45 + totalH + roofH * 0.5;
    roof.rotation.y = Math.PI * 0.25;
    roof.scale.set(w / Math.max(w, d) * 1.08, 1, d / Math.max(w, d) * 1.08);
    roof.castShadow = true;
    roofGroup.add(roof);

    // Brick chimney
    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.2, 0.95), VM.stone);
    chim.position.set(w * 0.24, 0.45 + totalH + roofH * 0.62, -d * 0.18);
    roofGroup.add(chim);
    g.add(roofGroup);

    scene.add(g);

    // Register exact wall colliders in world space (ZERO invisible gap around walls or doorway!)
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    function placeWallCollider(lx, lz, cw, cd) {
      const wx = x + lx * cos + lz * sin;
      const wz = z - lx * sin + lz * cos;
      const isRot90 = Math.abs(Math.sin(rotY)) > 0.65;
      if (RF.solidBox) {
        RF.solidBox(wx, wz, isRot90 ? cd : cw, isRot90 ? cw : cd, y, y + totalH + 1, 'wall', opts.name || 'House Wall');
      }
    }

    placeWallCollider(0, -d * 0.5 + wt * 0.5, w, wt);                    // Back wall
    placeWallCollider(-w * 0.5 + wt * 0.5, 0, wt, d);                    // Left wall
    placeWallCollider(w * 0.5 - wt * 0.5, 0, wt, d);                     // Right wall
    placeWallCollider(-doorW * 0.5 - segW * 0.5, d * 0.5 - wt * 0.5, segW, wt); // Front left
    placeWallCollider(doorW * 0.5 + segW * 0.5, d * 0.5 - wt * 0.5, segW, wt);  // Front right

    // Also register house record for sleep / roof-hide logic in main.js
    RF.houses.push({
      name: opts.name || 'Village House',
      x: x, z: z, y: y, w: w, d: d, h: totalH, rotY: rotY,
      doorW: doorW,
      roof: roofGroup,
      bedX: x + (-w * 0.28) * cos + (-d * 0.24) * sin,
      bedZ: z - (-w * 0.28) * sin + (-d * 0.24) * cos,
    });
  }

  // Place 7 varied-height houses (1-story, 2-story, and 3-story!) around the plaza
  addVillageHouse({ x: -198, z: 180, w: 10.2, d: 8.6, floors: 1, rotY: Math.PI * 0.5, wall: '#e8dbc5', roof: '#9c4332', name: 'Cozy Cottage' });
  addVillageHouse({ x: -198, z: 204, w: 11.4, d: 9.4, floors: 2, rotY: Math.PI * 0.5, wall: '#d9d3c4', roof: '#46586b', name: 'Stone Villa' });
  addVillageHouse({ x: -146, z: 182, w: 10.8, d: 9.2, floors: 3, rotY: -Math.PI * 0.5, wall: '#e8cfb0', roof: '#7c3224', name: 'Tall Townhouse' });
  addVillageHouse({ x: -146, z: 206, w: 10.0, d: 8.4, floors: 1, rotY: -Math.PI * 0.5, wall: '#d8e3d4', roof: '#5a6e4a', name: 'Garden Bungalow' });
  addVillageHouse({ x: -172, z: 222, w: 12.2, d: 9.6, floors: 2, rotY: Math.PI, wall: '#e5d4b7', roof: '#8d3f2d', name: 'Elder Manor' });
  addVillageHouse({ x: -214, z: 146, w: 11.0, d: 8.8, floors: 2, rotY: 0, wall: '#d4dbe2', roof: '#3d5266', name: 'Roadside Lodge' });
  addVillageHouse({ x: -134, z: 142, w: 9.4, d: 8.2, floors: 1, rotY: 0, wall: '#f0e2c9', roof: '#b55635', name: 'Bridge Cottage' });

  // --------------------------------------------------------------------------
  // 4. MARKET STALLS, CROP GARDENS & VILLAGE LANTERNS
  // --------------------------------------------------------------------------
  function addMarketStall(x, z, rotY, stripeColor) {
    const y = baseY(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY || 0;

    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.0, 1.6), VM.wood);
    counter.position.y = 0.5;
    counter.castShadow = true;
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.6, 0.16), VM.darkWood);
    p1.position.set(-1.75, 1.3, 0.65);
    const p2 = p1.clone(); p2.position.x = 1.75;
    const p3 = p1.clone(); p3.position.z = -0.65;
    const p4 = p2.clone(); p4.position.z = -0.65;

    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.16, 2.3),
      new THREE.MeshStandardMaterial({ map: createAwningTexture(stripeColor, '#fff8ec'), roughness: 0.8 })
    );
    awning.position.set(0, 2.65, 0.05);
    awning.rotation.x = 0.18;

    // Colorful produce crates on counter
    [[-1.0, 0xe84333], [0, 0xf2b830], [1.0, 0x3b8c3b]].forEach(function (item) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.35, 0.7), new THREE.MeshStandardMaterial({ color: item[1] }));
      crate.position.set(item[0], 1.18, 0);
      g.add(crate);
    });

    g.add(counter, p1, p2, p3, p4, awning);
    scene.add(g);
    if (RF.solidBox) RF.solidBox(x, z, 3.8, 1.6, y, y + 2.7, 'stall', 'Market Stall');
  }

  addMarketStall(-160, 178, -0.35, '#c0392b');
  addMarketStall(-184, 178, 0.35, '#2980b9');
  addMarketStall(-172, 200, Math.PI, '#27ae60');

  // Village vegetable crop garden plot with wooden picket fence
  function addCropGarden(cx, cz, w, d) {
    const y = baseY(cx, cz);
    const soil = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, d), VM.soil);
    soil.position.set(cx, y + 0.09, cz);
    soil.receiveShadow = true;
    scene.add(soil);

    for (let z = cz - d * 0.35; z <= cz + d * 0.35; z += 1.6) {
      const row = new THREE.Mesh(new THREE.BoxGeometry(w - 1.6, 0.48, 0.55), VM.crop);
      row.position.set(cx, y + 0.38, z);
      scene.add(row);
    }

    // Perimeter timber rail fence (tight collider)
    const railGeoH = new THREE.BoxGeometry(w, 0.75, 0.18);
    const nF = new THREE.Mesh(railGeoH, VM.fence); nF.position.set(cx, y + 0.42, cz - d * 0.5);
    const sF = new THREE.Mesh(railGeoH, VM.fence); sF.position.set(cx, y + 0.42, cz + d * 0.5);
    const railGeoV = new THREE.BoxGeometry(0.18, 0.75, d);
    const wF = new THREE.Mesh(railGeoV, VM.fence); wF.position.set(cx - w * 0.5, y + 0.42, cz);
    const eF = new THREE.Mesh(railGeoV, VM.fence); eF.position.set(cx + w * 0.5, y + 0.42, cz);
    scene.add(nF, sF, wF, eF);
    if (RF.solidBox) RF.solidBox(cx, cz - d * 0.5, w, 0.2, y, y + 0.9, 'fence');
    if (RF.solidBox) RF.solidBox(cx, cz + d * 0.5, w, 0.2, y, y + 0.9, 'fence');
  }
  addCropGarden(-214, 198, 12, 10);
  addCropGarden(-130, 206, 10, 11);

  // Warm Village Wooden Lanterns
  [
    [-162, 188], [-182, 188], [-172, 174], [-172, 208],
    [-190, 168], [-154, 168],
  ].forEach(function (pt) {
    const ly = baseY(pt[0], pt[1]);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.8, 0.22), VM.darkWood);
    post.position.set(pt[0], ly + 1.9, pt[1]);
    const globe = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), VM.lampGlow);
    globe.position.set(pt[0], ly + 3.9, pt[1]);
    scene.add(post, globe);
    if (RF.solidCyl) RF.solidCyl(pt[0], pt[1], 0.16, ly, ly + 4.0, 'pole');
  });

  console.log('[Ridgefront 3D] Part 3A village.js loaded — houses:', RF.houses.length);
})();