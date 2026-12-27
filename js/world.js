(function () {
  "use strict";
  const RF = window.RF;
  if (!RF) return;
  const { scene, mat, box, waterMat, colliders } = RF;

  function riverX(z) {
    return 108 + Math.sin(z * 0.008) * 20;
  }

  // Smooth deterministic height function shared by terrain, player, vehicles & props
  function terrainHeight(x, z) {
    // Keep all flat zones cleanly level at y = 0
    if (Math.hypot(x + 220, z) < 125) return 0;        // Metro City
    if (Math.hypot(x - 240, z) < 125) return 0;        // Harbor City
    if (Math.hypot(x + 220, z - 240) < 95) return 0;   // Old Village
    if (Math.hypot(x - 200, z + 230) < 110) return 0;  // Airfield & Base

    // Carve flat highway pass between West & East cities + road to Village
    if (Math.abs(z) < 20 && x > -260 && x < 260) return 0;
    if (Math.abs(x + 220) < 14 && z > 0 && z < 260) return 0;

    // Summit Ridge dividing Metro City & Harbor City
    const ridgeMask = Math.exp(-((x * x) / (2 * 48 * 48)));
    const ridgeWave = 36 + 18 * Math.sin(z * 0.017) + 10 * Math.cos(z * 0.041);
    const passCut = 1 - Math.exp(-((z * z) / (2 * 30 * 30)));
    let h = ridgeMask * ridgeWave * passCut;

    // Outer distant mountain border
    const edge = Math.max(Math.abs(x), Math.abs(z));
    if (edge > 360) {
      h += Math.min(85, ((edge - 360) / 140) * 58) * (0.65 + 0.35 * Math.sin(x * 0.03) * Math.cos(z * 0.03));
    }

    // Carve gentle dip under river bed
    const rx = riverX(z);
    const rd = Math.abs(x - rx);
    if (rd < 24) h *= Math.max(0, (rd - 12) / 12);

    return Math.max(0, h);
  }
  RF.terrainHeight = terrainHeight;

  // Build 1200x1200 vertex-colored terrain mesh
  const segs = 120;
  const geo = new THREE.PlaneGeometry(1200, 1200, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cGrass = new THREE.Color(0x4f8a42);
  const cHill = new THREE.Color(0x648f45);
  const cRock = new THREE.Color(0x6b7280);
  const cSnow = new THREE.Color(0xdbe4ee);
  const cSand = new THREE.Color(0xc2a878);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const vy = terrainHeight(vx, vz);
    pos.setY(i, vy);

    const rd = Math.abs(vx - riverX(vz));
    if (rd < 22 && vy < 2) tmp.copy(cSand);
    else if (vy < 8) tmp.copy(cGrass);
    else if (vy < 28) tmp.copy(cHill);
    else if (vy < 52) tmp.copy(cRock);
    else tmp.copy(cSnow);

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrain = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 })
  );
  terrain.receiveShadow = true;
  scene.add(terrain);

  // Winding River Ribbon with GLSL animated water shader
  const rGeo = new THREE.PlaneGeometry(34, 1180, 6, 80);
  rGeo.rotateX(-Math.PI / 2);
  const rPos = rGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const vz = rPos.getZ(i);
    rPos.setX(i, rPos.getX(i) + riverX(vz));
    rPos.setY(i, 0.08);
  }
  rGeo.computeVertexNormals();
  const river = new THREE.Mesh(rGeo, waterMat);
  scene.add(river);

  // Ocean bay on far east edge beyond Harbor City
  const bay = new THREE.Mesh(new THREE.PlaneGeometry(260, 1200), waterMat);
  bay.rotation.x = -Math.PI / 2;
  bay.position.set(470, 0.05, 0);
  scene.add(bay);

  // Main Asphalt Highway connecting Metro City -> Summit Pass -> Harbor City
  const roadMat = mat(0x2d333b, 0.92);
  const stripeMat = mat(0xfacc15, 0.6);
  const mainRoad = box(540, 0.16, 16, roadMat, 10, 0.06, 0, scene, false);
  for (let sx = -245; sx <= 265; sx += 16) {
    box(8, 0.04, 0.55, stripeMat, sx, 0.16, 0, scene, false);
  }

  // Branch road: Metro City South -> Old Village
  box(14, 0.16, 240, roadMat, -220, 0.06, 120, scene, false);
  // Branch road: Highway -> North Airfield & Base
  box(14, 0.16, 230, roadMat, 200, 0.06, -115, scene, false);

  // Two Bridges over the river (Highway z=0 & Airfield connector z=-180)
  function addBridge(z) {
    const rx = riverX(z);
    const steel = mat(0x475569, 0.6);
    const deck = box(48, 0.8, 17, mat(0x334155, 0.85), rx, 0.75, z);
    deck.receiveShadow = true;
    [-8.2, 8.2].forEach((oz) => {
      box(48, 1.4, 0.6, steel, rx, 1.85, z + oz);
      box(1.2, 10, 1.2, steel, rx - 18, 5.2, z + oz);
      box(1.2, 10, 1.2, steel, rx + 18, 5.2, z + oz);
      box(37, 0.6, 0.6, steel, rx, 9.8, z + oz);
    });
  }
  addBridge(0);
  addBridge(-180);
  // Connector road crossing north bridge toward airfield
  box(120, 0.16, 12, roadMat, 130, 0.06, -180, scene, false);

  // Hilltop Lookout Tower on Summit Ridge (North side of pass)
  const tx = 0, tz = -72, ty = terrainHeight(tx, tz);
  const wood = mat(0x6b4423, 0.9);
  box(5.5, 11, 5.5, wood, tx, ty + 5.5, tz);
  box(7.8, 0.6, 7.8, mat(0x8b5a2b), tx, ty + 11.2, tz);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.8, 3.2, 4), mat(0x7c2d12, 0.75));
  roof.rotation.y = Math.PI / 4;
  roof.position.set(tx, ty + 16.5, tz);
  scene.add(roof);
  [[-3, -3], [3, -3], [-3, 3], [3, 3]].forEach(([ox, oz]) => box(0.4, 4.2, 0.4, wood, tx + ox, ty + 13.4, tz + oz));

  // North-East Airfield Runway, Hangar & Control Tower
  const afX = 165, afZ = -235;
  box(140, 0.18, 22, mat(0x1f2937, 0.9), afX, 0.08, afZ, scene, false);
  for (let rx = afX - 58; rx <= afX + 58; rx += 14) {
    box(7, 0.04, 0.9, mat(0xf8fafc, 0.5), rx, 0.19, afZ, scene, false);
  }
  // Control Tower
  box(7, 22, 7, mat(0xd1d5db, 0.7), 165, 11, -262);
  box(11, 5, 11, mat(0x0ea5e9, 0.25, 0x38bdf8), 165, 24, -262);
  box(12.2, 0.9, 12.2, mat(0x334155, 0.7), 165, 27, -262);
  colliders.push({ x: 165, z: -262, hw: 4, hd: 4 });

  // Hangar
  box(26, 10, 18, mat(0x64748b, 0.75), 128, 5, -262);
  box(20, 7, 0.6, mat(0x1e293b, 0.9), 128, 3.5, -252.8);
  colliders.push({ x: 128, z: -262, hw: 13.5, hd: 9.5 });

  // Military Outpost Walls beside Airfield (tank area)
  const sandWall = mat(0x9a8c6c, 0.95);
  box(42, 3.2, 1.6, sandWall, 232, 1.6, -195);
  box(1.6, 3.2, 32, sandWall, 253, 1.6, -211);
  box(10, 6, 10, mat(0x4d7c0f, 0.85), 240, 3, -220);

  // Dense Pine Jungle flanking the Ridge, River & Village
  const trunkMat = mat(0x5c3e26, 0.95);
  const leafMats = [mat(0x235c36), mat(0x2f7543), mat(0x1c4a2b)];
  for (let i = 0; i < 220; i++) {
    const px = (Math.random() - 0.5) * 760;
    const pz = (Math.random() - 0.5) * 720;
    if (Math.hypot(px + 220, pz) < 110) continue;        // skip Metro City
    if (Math.hypot(px - 240, pz) < 110) continue;        // skip Harbor City
    if (Math.hypot(px + 220, pz - 240) < 62) continue;   // skip Village center
    if (Math.hypot(px - 190, pz + 235) < 95) continue;   // skip Airfield
    if (Math.abs(pz) < 16 && Math.abs(px) < 280) continue; // skip highway
    if (Math.abs(px - riverX(pz)) < 24) continue;        // skip river
    if (px > 325) continue;                              // skip bay

    const py = terrainHeight(px, pz);
    const s = 0.9 + Math.random() * 1.4;
    const g = new THREE.Group();
    g.position.set(px, py, pz);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * s, 0.48 * s, 3.2 * s, 6), trunkMat);
    tr.position.y = 1.6 * s;
    tr.castShadow = false;
    g.add(tr);
    const lm = leafMats[i % 3];
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.6 * s, 5.2 * s, 6), lm);
    c1.position.y = 4.6 * s;
    g.add(c1);
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.7 * s, 3.8 * s, 6), lm);
    c2.position.y = 7.2 * s;
    g.add(c2);
    scene.add(g);
  }

  RF.setProgress(48, "World terrain, hills, river & airfield built...");
})();