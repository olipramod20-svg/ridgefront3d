// ============================================================================
// Ridgefront 3D — js/village.js (Mega Upgrade Part 2B of 3: Varied-Height
// Enterable Heritage Village Houses, Tight Doorway Colliders, Well & Market)
// ============================================================================
(function () {
  'use strict';

  const RF = window.RF = window.RF || {};
  const scene = RF.scene;
  RF.houses = RF.houses || [];

  function baseY(x, z) { return (RF.baseTerrainY ? RF.baseTerrainY(x, z) : 0.6); }

  const VM = {
    cobble: new THREE.MeshStandardMaterial({ color: 0x7c756a, roughness: 0.94 }),
    stone: new THREE.MeshStandardMaterial({ color: 0x85837e, roughness: 0.92 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x6f4a2e, roughness: 0.88 }),
    darkWood: new THREE.MeshStandardMaterial({ color: 0x3e2a1b, roughness: 0.9 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xffe29c, emissive: 0x3b2a0b, emissiveIntensity: 0.45 }),
    rug: new THREE.MeshStandardMaterial({ color: 0x9b362b, roughness: 0.95 }),
    bed: new THREE.MeshStandardMaterial({ color: 0x3a6a9b, roughness: 0.9 }),
    soil: new THREE.MeshStandardMaterial({ color: 0x5c3f28, roughness: 0.98 }),
    crop: new THREE.MeshStandardMaterial({ color: 0x4b9433, roughness: 0.9 }),
    lampGlow: new THREE.MeshBasicMaterial({ color: 0xffe69c }),
  };

  const VX = -172, VZ = 196;
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(16, 16.5, 0.24, 22), VM.cobble);
  plaza.position.set(VX, baseY(VX, VZ) + 0.08, VZ); plaza.receiveShadow = true; scene.add(plaza);

  // Roofed Wishing Well
  (function () {
    const y = baseY(VX, VZ), g = new THREE.Group(); g.position.set(VX, y, VZ);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.85, 1.25, 12), VM.stone); w.position.y = 0.62;
    const r = new THREE.Mesh(new THREE.ConeGeometry(2.5, 1.6, 4), new THREE.MeshStandardMaterial({ color: 0x8a3b2a }));
    r.position.y = 4.0; r.rotation.y = Math.PI * 0.25;
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.9, 0.22), VM.wood); p1.position.set(-1.3, 1.9, 0);
    const p2 = p1.clone(); p2.position.x = 1.3;
    g.add(w, r, p1, p2); scene.add(g);
    if (RF.solidCyl) RF.solidCyl(VX, VZ, 1.75, y, y + 3.5, 'well', 'Village Well');
  })();

  function addHouse(o) {
    const x = o.x, z = o.z, w = o.w || 10, d = o.d || 8.8, fl = o.floors || 1, fh = 3.5, th = fl * fh;
    const rotY = o.rotY || 0, y = baseY(x, z);
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY;
    const wallM = new THREE.MeshStandardMaterial({ color: o.wall || 0xe6d8c0, roughness: 0.88 });
    const roofM = new THREE.MeshStandardMaterial({ color: o.roof || 0x96402f, roughness: 0.82 });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.45, d + 0.4), VM.stone); plinth.position.y = 0.22; g.add(plinth);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.45, d * 0.42), VM.rug); rug.rotation.x = -Math.PI / 2; rug.position.y = 0.48; g.add(rug);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.55, 1.4), VM.bed); bed.position.set(-w * 0.28, 0.72, -d * 0.24); g.add(bed);

    const wt = 0.36, doorW = 2.4, doorH = 2.55, segW = (w - doorW) * 0.5;
    const back = new THREE.Mesh(new THREE.BoxGeometry(w, th, wt), wallM); back.position.set(0, 0.45 + th * 0.5, -d * 0.5 + wt * 0.5);
    const left = new THREE.Mesh(new THREE.BoxGeometry(wt, th, d), wallM); left.position.set(-w * 0.5 + wt * 0.5, 0.45 + th * 0.5, 0);
    const right = new THREE.Mesh(new THREE.BoxGeometry(wt, th, d), wallM); right.position.set(w * 0.5 - wt * 0.5, 0.45 + th * 0.5, 0);
    const fL = new THREE.Mesh(new THREE.BoxGeometry(segW, th, wt), wallM); fL.position.set(-doorW * 0.5 - segW * 0.5, 0.45 + th * 0.5, d * 0.5 - wt * 0.5);
    const fR = new THREE.Mesh(new THREE.BoxGeometry(segW, th, wt), wallM); fR.position.set(doorW * 0.5 + segW * 0.5, 0.45 + th * 0.5, d * 0.5 - wt * 0.5);
    const fT = new THREE.Mesh(new THREE.BoxGeometry(doorW, th - doorH, wt), wallM); fT.position.set(0, 0.45 + doorH + (th - doorH) * 0.5, d * 0.5 - wt * 0.5);
    g.add(back, left, right, fL, fR, fT);

    for (let i = 0; i < fl; i++) {
      const wy = 0.45 + i * fh + 1.85;
      [-w * 0.3, w * 0.3].forEach(function (wx) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 0.12), VM.glass);
        win.position.set(wx, wy, d * 0.5 + 0.04); g.add(win);
      });
    }

    const rGrp = new THREE.Group();
    const rH = 2.6 + (fl === 3 ? 0.8 : 0);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, rH, 4), roofM);
    roof.position.y = 0.45 + th + rH * 0.5; roof.rotation.y = Math.PI * 0.25;
    roof.scale.set((w / Math.max(w, d)) * 1.08, 1, (d / Math.max(w, d)) * 1.08);
    rGrp.add(roof); g.add(rGrp);
    scene.add(g);

    const cos = Math.cos(rotY), sin = Math.sin(rotY);
    function pCol(lx, lz, cw, cd) {
      const wx = x + lx * cos + lz * sin, wz = z - lx * sin + lz * cos;
      const r90 = Math.abs(Math.sin(rotY)) > 0.65;
      if (RF.solidBox) RF.solidBox(wx, wz, r90 ? cd : cw, r90 ? cw : cd, y, y + th + 1, 'wall', o.name);
    }
    pCol(0, -d * 0.5 + wt * 0.5, w, wt);
    pCol(-w * 0.5 + wt * 0.5, 0, wt, d);
    pCol(w * 0.5 - wt * 0.5, 0, wt, d);
    pCol(-doorW * 0.5 - segW * 0.5, d * 0.5 - wt * 0.5, segW, wt);
    pCol(doorW * 0.5 + segW * 0.5, d * 0.5 - wt * 0.5, segW, wt);
    RF.houses.push({ name: o.name, x: x, z: z, y: y, w: w, d: d, h: th, rotY: rotY, roof: rGrp });
  }

  // Strictly South of z = 160 road! Varied 1-, 2-, and 3-story silhouettes
  addHouse({ x: -198, z: 186, w: 10.2, d: 8.6, floors: 1, rotY: Math.PI * 0.5, wall: 0xe8dbc5, roof: 0x9c4332, name: 'Cozy Cottage' });
  addHouse({ x: -198, z: 210, w: 11.4, d: 9.4, floors: 2, rotY: Math.PI * 0.5, wall: 0xd9d3c4, roof: 0x46586b, name: 'Stone Villa' });
  addHouse({ x: -146, z: 188, w: 10.8, d: 9.2, floors: 3, rotY: -Math.PI * 0.5, wall: 0xe8cfb0, roof: 0x7c3224, name: 'Tall Townhouse' });
  addHouse({ x: -146, z: 212, w: 10.0, d: 8.4, floors: 1, rotY: -Math.PI * 0.5, wall: 0xd8e3d4, roof: 0x5a6e4a, name: 'Garden Bungalow' });
  addHouse({ x: -172, z: 228, w: 12.2, d: 9.6, floors: 2, rotY: Math.PI, wall: 0xe5d4b7, roof: 0x8d3f2d, name: 'Elder Manor' });
  addHouse({ x: -218, z: 196, w: 10.6, d: 8.8, floors: 2, rotY: 0, wall: 0xd4dbe2, roof: 0x3d5266, name: 'Hill Lodge' });
  addHouse({ x: -136, z: 226, w: 9.4, d: 8.2, floors: 1, rotY: Math.PI, wall: 0xf0e2c9, roof: 0xb55635, name: 'Creek Cottage' });

  // Market stalls & crop plot
  [[-160, 184, 0xc0392b], [-184, 184, 0x2980b9]].forEach(function (st) {
    const y = baseY(st[0], st[1]);
    const cnt = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.0, 1.5), VM.wood);
    cnt.position.set(st[0], y + 0.5, st[1]);
    const aw = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.16, 2.2), new THREE.MeshStandardMaterial({ color: st[2] }));
    aw.position.set(st[0], y + 2.6, st[1]); scene.add(cnt, aw);
    if (RF.solidBox) RF.solidBox(st[0], st[1], 3.6, 1.5, y, y + 2.6, 'stall');
  });

  const soil = new THREE.Mesh(new THREE.BoxGeometry(12, 0.18, 10), VM.soil);
  soil.position.set(-216, baseY(-216, 214) + 0.09, 214); scene.add(soil);
  for (let z = 210; z <= 218; z += 1.8) {
    const row = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.45, 0.55), VM.crop);
    row.position.set(-216, baseY(-216, z) + 0.36, z); scene.add(row);
  }
  console.log('[Ridgefront 3D] Mega v3 Part 2B village.js loaded — houses:', RF.houses.length);
})();