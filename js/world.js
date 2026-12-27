(function () {
  "use strict";
  const RF = window.RF;
  if (!RF) return;
  const { scene, mat, box, waterMat, colliders } = RF;

  function riverX(z) {
    return 108 + Math.sin(z * 0.008) * 20;
  }

  // Procedural noise canvas textures for realism (zero external files)
  function makeGrainTex(baseRGB, variance, repeatX, repeatY, stripes) {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (Math.random() - 0.5) * variance;
      img.data[i] = Math.max(0, Math.min(255, baseRGB[0] + n));
      img.data[i + 1] = Math.max(0, Math.min(255, baseRGB[1] + n));
      img.data[i + 2] = Math.max(0, Math.min(255, baseRGB[2] + n));
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    if (stripes === "asphalt") {
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      for (let y = 0; y < 256; y += 32) ctx.fillRect(0, y, 256, 2);
    } else if (stripes === "wood") {
      ctx.fillStyle = "rgba(40,20,5,0.22)";
      for (let y = 0; y < 256; y += 16) ctx.fillRect(0, y, 256, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    return tex;
  }

  const asphaltTex = makeGrainTex([46, 51, 58], 26, 18, 2, "asphalt");
  const grassTex = makeGrainTex([175, 200, 165], 38, 40, 40);
  const woodTex = makeGrainTex([126, 84, 52], 32, 3, 2, "wood");
  const concreteTex = makeGrainTex([135, 140, 148], 28, 6, 6);

  const roadMat = new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.9 });
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.88 });
  const concreteMat = new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.86 });

  RF.textures = { makeGrainTex, asphaltTex, woodTex, concreteTex };

  // Helper to add a solid box + register its exact collider in one call
  function solidBox(w, h, d, m, x, y, z, pad) {
    const o = box(w, h, d, m, x, y, z);
    const p = pad || 0;
    colliders.push({ x, z, hw: w / 2 + p, hd: d / 2 + p, kind: "wall" });
    return o;
  }
  RF.solidBox = solidBox;

  // Shared collision test used by BOTH player and all vehicles
  RF.hitCollider = function (x, z, r) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (Math.abs(x - c.x) < c.hw + r && Math.abs(z - c.z) < c.hd + r) {
        return c;
      }
    }
    return null;
  };

  function terrainHeight(x, z) {
    if (Math.hypot(x + 220, z) < 125) return 0;
    if (Math.hypot(x - 240, z) < 125) return 0;
    if (Math.hypot(x + 220, z - 240) < 95) return 0;
    if (Math.hypot(x - 200, z + 230) < 112) return 0;
    if (Math.abs(z) < 20 && x > -265 && x < 265) return 0;
    if (Math.abs(x + 220) < 14 && z > 0 && z < 260) return 0;
    if (Math.abs(x - 200) < 14 && z < 0 && z > -240) return 0;

    const ridgeMask = Math.exp(-((x * x) / (2 * 48 * 48)));
    const ridgeWave = 36 + 18 * Math.sin(z * 0.017) + 10 * Math.cos(z * 0.041);
    const passCut = 1 - Math.exp(-((z * z) / (2 * 30 * 30)));
    let h = ridgeMask * ridgeWave * passCut;

    const edge = Math.max(Math.abs(x), Math.abs(z));
    if (edge > 360) {
      h += Math.min(85, ((edge - 360) / 140) * 58) * (0.65 + 0.35 * Math.sin(x * 0.03) * Math.cos(z * 0.03));
    }

    const rx = riverX(z);
    const rd = Math.abs(x - rx);
    if (rd < 24) h *= Math.max(0, (rd - 12) / 12);
    return Math.max(0, h);
  }
  RF.terrainHeight = terrainHeight;

  // Textured 1200x1200 vertex-colored terrain
  const segs = 128;
  const geo = new THREE.PlaneGeometry(1200, 1200, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cGrass = new THREE.Color(0x4b873e);
  const cHill = new THREE.Color(0x5d8440);
  const cRock = new THREE.Color(0x69707a);
  const cSnow = new THREE.Color(0xdbe4ee);
  const cSand = new THREE.Color(0xc5ac7e);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const vy = terrainHeight(vx, vz);
    pos.setY(i, vy);
    const rd = Math.abs(vx - riverX(vz));
    if (rd < 22 && vy < 2) tmp.copy(cSand);
    else if (vy < 7) tmp.copy(cGrass);
    else if (vy < 26) tmp.copy(cHill);
    else if (vy < 50) tmp.copy(cRock);
    else tmp.copy(cSnow);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ vertexColors: true, map: grassTex, roughness: 0.96 })
  );
  terrain.receiveShadow = true;
  scene.add(terrain);

  // Winding GLSL River + East Ocean Bay
  const rGeo = new THREE.PlaneGeometry(34, 1180, 6, 84);
  rGeo.rotateX(-Math.PI / 2);
  const rPos = rGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const vz = rPos.getZ(i);
    rPos.setX(i, rPos.getX(i) + riverX(vz));
    rPos.setY(i, 0.08);
  }
  rGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(rGeo, waterMat));

  const bay = new THREE.Mesh(new THREE.PlaneGeometry(280, 1200), waterMat);
  bay.rotation.x = -Math.PI / 2;
  bay.position.set(475, 0.05, 0);
  scene.add(bay);

  // Main Highway + Sidewalks + Center Dashes + Guardrails through pass
  box(550, 0.16, 17, roadMat, 10, 0.06, 0, scene, false);
  box(550, 0.24, 3.0, concreteMat, 10, 0.12, -10.0, scene, false);
  box(550, 0.24, 3.0, concreteMat, 10, 0.12, 10.0, scene, false);
  const stripeMat = mat(0xfacc15, 0.55);
  for (let sx = -250; sx <= 270; sx += 16) {
    box(8, 0.04, 0.55, stripeMat, sx, 0.16, 0, scene, false);
  }
  // Mountain pass highway guardrails (solid)
  [-11.8, 11.8].forEach((gz) => {
    solidBox(105, 1.0, 0.55, mat(0x94a3b8, 0.55), 0, 0.65, gz);
  });

  // Branch roads: Metro->Village, Harbor->Airfield, North bridge connector
  box(14, 0.16, 240, roadMat, -220, 0.06, 120, scene, false);
  box(14, 0.16, 230, roadMat, 200, 0.06, -115, scene, false);
  box(130, 0.16, 12, roadMat, 130, 0.06, -180, scene, false);

  // Two Detailed Solid Bridges over River
  function addBridge(z) {
    const rx = riverX(z);
    const steel = mat(0x3f4a5a, 0.5);
    box(52, 0.85, 18, concreteMat, rx, 0.72, z);
    [-8.6, 8.6].forEach((oz) => {
      solidBox(52, 1.45, 0.8, steel, rx, 1.85, z + oz);
      solidBox(1.4, 11, 1.4, steel, rx - 19, 5.7, z + oz);
      solidBox(1.4, 11, 1.4, steel, rx + 19, 5.7, z + oz);
      box(39, 0.7, 0.7, steel, rx, 10.6, z + oz);
    });
    [-19, 0, 19].forEach((ox) => {
      box(0.5, 0.5, 0.5, mat(0xfef08a, 0.2, 0xfde047), rx + ox, 11.2, z - 8.6);
      box(0.5, 0.5, 0.5, mat(0xfef08a, 0.2, 0xfde047), rx + ox, 11.2, z + 8.6);
    });
  }
  addBridge(0);
  addBridge(-180);

  // Summit Ridge Lookout Tower (solid)
  const tx = 0, tz = -72, ty = terrainHeight(tx, tz);
  solidBox(5.8, 11, 5.8, woodMat, tx, ty + 5.5, tz);
  box(8.4, 0.65, 8.4, woodMat, tx, ty + 11.2, tz);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(6.2, 3.4, 4), mat(0x7c2d12, 0.75));
  roof.rotation.y = Math.PI / 4;
  roof.position.set(tx, ty + 16.8, tz);
  scene.add(roof);
  [[-3.2, -3.2], [3.2, -3.2], [-3.2, 3.2], [3.2, 3.2]].forEach(([ox, oz]) => box(0.45, 4.4, 0.45, woodMat, tx + ox, ty + 13.5, tz + oz));

  // North-East Airfield Runway + Edge Lights + Hangar + Control Tower (all solid)
  const afX = 165, afZ = -235;
  box(144, 0.18, 22, roadMat, afX, 0.08, afZ, scene, false);
  for (let rx = afX - 60; rx <= afX + 60; rx += 14) {
    box(7, 0.04, 0.9, mat(0xf8fafc, 0.5), rx, 0.19, afZ, scene, false);
  }
  for (let rx = afX - 66; rx <= afX + 66; rx += 18) {
    box(0.45, 0.6, 0.45, mat(0x38bdf8, 0.2, 0x38bdf8), rx, 0.35, afZ - 11.5, scene, false);
    box(0.45, 0.6, 0.45, mat(0x38bdf8, 0.2, 0x38bdf8), rx, 0.35, afZ + 11.5, scene, false);
  }
  solidBox(7.2, 22, 7.2, concreteMat, 165, 11, -264, 0.3);
  box(11.4, 5, 11.4, mat(0x0ea5e9, 0.22, 0x38bdf8), 165, 24.2, -264);
  box(12.6, 1.0, 12.6, mat(0x334155, 0.65), 165, 27.2, -264);
  box(0.35, 6, 0.35, mat(0x94a3b8), 165, 30.5, -264);
  box(0.9, 0.9, 0.9, mat(0xef4444, 0.2, 0xef4444), 165, 33.8, -264);

  solidBox(28, 10.5, 18.5, mat(0x64748b, 0.72), 126, 5.25, -264, 0.3);
  box(20, 7.2, 0.7, mat(0x1e293b, 0.9), 126, 3.6, -254.6);

  // Military Outpost (all solid walls + bunker)
  const sandWall = mat(0x9b8c6a, 0.95);
  solidBox(42, 3.2, 1.8, sandWall, 232, 1.6, -195, 0.2);
  solidBox(1.8, 3.2, 32, sandWall, 253, 1.6, -211, 0.2);
  solidBox(11, 6.2, 11, mat(0x4d7c0f, 0.85), 240, 3.1, -220, 0.2);
  solidBox(3.4, 2.2, 3.4, mat(0x6b4423, 0.9), 220, 1.1, -226, 0.1);

  // Natural boulders along Ridge & Riverbanks (solid)
  const rockMat = mat(0x6b7280, 0.94);
  for (let i = 0; i < 42; i++) {
    const bx = (Math.random() - 0.5) * 620;
    const bz = (Math.random() - 0.5) * 580;
    if (Math.hypot(bx + 220, bz) < 115 || Math.hypot(bx - 240, bz) < 115) continue;
    if (Math.hypot(bx + 220, bz - 240) < 62 || Math.hypot(bx - 190, bz + 235) < 95) continue;
    if (Math.abs(bz) < 18 && Math.abs(bx) < 280) continue;
    if (Math.abs(bx - riverX(bz)) < 18) continue;
    const r = 1.6 + Math.random() * 2.8;
    const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat);
    rk.position.set(bx, terrainHeight(bx, bz) + r * 0.45, bz);
    rk.rotation.set(Math.random(), Math.random(), Math.random());
    rk.castShadow = true;
    rk.receiveShadow = true;
    scene.add(rk);
    colliders.push({ x: bx, z: bz, hw: r * 0.82, hd: r * 0.82, kind: "rock" });
  }

  // Dense Pine Jungle — EVERY tree trunk is now SOLID!
  const trunkMat = mat(0x543620, 0.95);
  const leafMats = [mat(0x235c36, 0.92), mat(0x2f7543, 0.92), mat(0x1c4a2b, 0.92)];
  for (let i = 0; i < 210; i++) {
    const px = (Math.random() - 0.5) * 740;
    const pz = (Math.random() - 0.5) * 700;
    if (Math.hypot(px + 220, pz) < 115) continue;
    if (Math.hypot(px - 240, pz) < 115) continue;
    if (Math.hypot(px + 220, pz - 240) < 64) continue;
    if (Math.hypot(px - 190, pz + 235) < 96) continue;
    if (Math.abs(pz) < 18 && Math.abs(px) < 280) continue;
    if (Math.abs(px + 220) < 14 && pz > 0 && pz < 260) continue;
    if (Math.abs(px - 200) < 14 && pz < 0 && pz > -240) continue;
    if (Math.abs(px - riverX(pz)) < 24) continue;
    if (px > 325) continue;

    const py = terrainHeight(px, pz);
    const s = 0.9 + Math.random() * 1.35;
    const g = new THREE.Group();
    g.position.set(px, py, pz);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * s, 0.48 * s, 3.4 * s, 7), trunkMat);
    tr.position.y = 1.7 * s;
    tr.castShadow = true;
    g.add(tr);
    const lm = leafMats[i % 3];
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.6 * s, 5.2 * s, 7), lm);
    c1.position.y = 4.7 * s;
    c1.castShadow = true;
    g.add(c1);
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.7 * s, 3.8 * s, 7), lm);
    c2.position.y = 7.4 * s;
    g.add(c2);
    scene.add(g);

    // Solid tree trunk collider!
    colliders.push({ x: px, z: pz, hw: 0.65 * s, hd: 0.65 * s, kind: "tree" });
  }

  RF.setProgress(48, "Textured world + solid trees, rocks & bridges ready...");
})();