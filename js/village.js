(function () {
  "use strict";
  const RF = window.RF;
  if (!RF) return;
  const { scene, mat, box, houses } = RF;

  const VX = -220, VZ = 240;

  // Village Plaza + Lantern Well
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(12, 12.6, 0.16, 32), mat(0xc8c1b4, 0.92));
  plaza.position.set(VX, 0.06, VZ);
  plaza.receiveShadow = true;
  scene.add(plaza);

  const well = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.7, 0.9, 16), mat(0x7c8087, 0.85));
  well.position.set(VX, 0.45, VZ);
  scene.add(well);
  const wTop = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.05, 0.12, 16), mat(0x38bdf8, 0.2));
  wTop.position.set(VX, 0.88, VZ);
  scene.add(wTop);
  box(0.32, 3.6, 0.32, mat(0x5a3d28), VX, 2.0, VZ);
  box(0.85, 0.85, 0.85, mat(0xffd166, 0.3, 0xffa62b), VX, 4.0, VZ);
  const vLight = new THREE.PointLight(0xffb347, 1.0, 26);
  vLight.position.set(VX, 4.2, VZ);
  scene.add(vLight);

  // Circular Ring Path
  const roadMat = mat(0xbda57c, 0.95);
  const ring = new THREE.Mesh(new THREE.RingGeometry(21, 27, 64), roadMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(VX, 0.04, VZ);
  ring.receiveShadow = true;
  scene.add(ring);

  const roofColors = [0x8b3a2e, 0x365b6d, 0x6b4c35, 0x4f6d4a, 0x7a4255, 0x3d4f6e];

  function addVillageHouse(x, z, ang, roofColor, idx) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ang;

    const wallMat = mat(0xf1e7d5, 0.86);
    const tm = mat(0x4a2f1d, 0.86);
    const stone = mat(0x7c828c, 0.92);
    const roofMat = mat(roofColor, 0.72);
    const glass = mat(0xffe7a8, 0.25, 0xffb347);

    // Stone base + wood floor
    box(9.4, 0.35, 8.4, stone, 0, 0.12, 0, g);
    box(8.8, 0.14, 7.8, mat(0x9b6b43), 0, 0.3, 0, g);

    // Floor 1 walls with open doorway facing +Z
    box(9.0, 3.6, 0.35, wallMat, 0, 2.0, -3.72, g);
    box(0.35, 3.6, 7.8, wallMat, -4.32, 2.0, 0, g);
    box(0.35, 3.6, 7.8, wallMat, 4.32, 2.0, 0, g);
    box(3.3, 3.6, 0.35, wallMat, -2.85, 2.0, 3.72, g);
    box(3.3, 3.6, 0.35, wallMat, 2.85, 2.0, 3.72, g);
    box(2.4, 1.0, 0.35, wallMat, 0, 3.3, 3.72, g);
    box(2.7, 0.22, 0.5, tm, 0, 2.8, 3.72, g);

    // Timber corner pillars + mid-beam
    [[-4.38, -3.78], [4.38, -3.78], [-4.38, 3.78], [4.38, 3.78]].forEach(([px, pz]) => {
      box(0.38, 7.3, 0.38, tm, px, 3.8, pz, g);
    });
    box(9.4, 0.28, 8.4, tm, 0, 3.82, 0, g);

    // Framed glowing windows
    box(1.5, 1.2, 0.44, tm, -2.7, 2.1, 3.72, g);
    box(1.2, 0.9, 0.48, glass, -2.7, 2.1, 3.72, g);
    box(1.5, 1.2, 0.44, tm, 2.7, 2.1, 3.72, g);
    box(1.2, 0.9, 0.48, glass, 2.7, 2.1, 3.72, g);

    // Cozy Floor 1 Furniture: rug, bed, blanket, pillow, table, lamp
    box(3.2, 0.05, 2.6, mat(idx % 2 ? 0x9f1239 : 0x1e40af), 0.2, 0.39, -0.8, g);
    box(2.2, 0.48, 3.1, mat(0x6b4423), -2.4, 0.6, -1.5, g);
    box(2.0, 0.26, 2.25, mat(idx % 2 ? 0xdc2626 : 0x2563eb), -2.4, 0.92, -1.8, g);
    box(1.45, 0.22, 0.62, mat(0xf8fafc), -2.4, 0.92, -0.42, g);
    box(1.1, 0.72, 1.1, mat(0x7c5333), 0.3, 0.72, -2.3, g);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 10), mat(0xffe08a, 0.3, 0xffa62b));
    lamp.position.set(0.3, 1.32, -2.3);
    g.add(lamp);

    // Climbable wooden stairs along right side
    for (let s = 0; s < 10; s++) {
      box(1.5, 0.16, 0.52, mat(0x8b5a2b), 3.15, 0.52 + s * 0.35, 2.4 - s * 0.48, g);
    }

    // Upper floor (Level 2) + roof group
    const upper = new THREE.Group();
    box(6.4, 0.18, 7.6, mat(0x8f623d), -1.1, 3.9, 0, upper);
    box(2.3, 0.18, 1.8, mat(0x8f623d), 3.15, 3.9, -2.9, upper);
    box(9.0, 3.3, 0.35, wallMat, 0, 5.55, -3.72, upper);
    box(0.35, 3.3, 7.8, wallMat, -4.32, 5.55, 0, upper);
    box(0.35, 3.3, 7.8, wallMat, 4.32, 5.55, 0, upper);
    box(9.0, 1.1, 0.35, tm, 0, 4.45, 3.72, upper);
    box(2.2, 0.48, 3.0, mat(0x6b4423), -2.4, 4.2, -1.5, upper);
    box(2.0, 0.24, 2.2, mat(0x0ea5e9), -2.4, 4.5, -1.8, upper);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(8.1, 3.2, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 8.7;
    roof.castShadow = true;
    upper.add(roof);
    g.add(upper);

    scene.add(g);
    const hObj = { name: "Village House " + (idx + 1), x, z, ang, g, roof, upper, wallMat, roofMat };
    houses.push(hObj);
    return hObj;
  }

  // Place 6 houses in a circle around Village Plaza with connecting spoke paths
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const hx = VX + Math.cos(a) * 38;
    const hz = VZ + Math.sin(a) * 38;
    const fc = Math.atan2(VX - hx, VZ - hz);
    addVillageHouse(hx, hz, fc, roofColors[i], i);
    const sp = box(3.4, 0.08, 27, roadMat, VX + Math.cos(a) * 24, 0.03, VZ + Math.sin(a) * 24, scene, false);
    sp.rotation.y = fc;
  }

  // Local coordinate helper shared with main.js
  RF.houseLocal = function (h, x, z) {
    const dx = x - h.x, dz = z - h.z;
    const ca = Math.cos(h.ang), sa = Math.sin(h.ang);
    return { lx: dx * ca - dz * sa, lz: dx * sa + dz * ca };
  };

  RF.villageCenter = { x: VX, z: VZ };
  RF.addVillageHouse = addVillageHouse;
  RF.setProgress(74, "Old Heritage Village ready...");
})();