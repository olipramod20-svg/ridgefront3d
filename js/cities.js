(function () {
  "use strict";
  const RF = window.RF;
  if (!RF) return;
  const { scene, mat, box, colliders, emissiveMats } = RF;

  // High-detail procedural skyscraper curtain-wall texture
  function makeFacadeTex(base, band, winLit, winDark) {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 512;
    const ctx = c.getContext("2d");
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 512);
    for (let y = 0; y < 512; y += 24) {
      ctx.fillStyle = band;
      ctx.fillRect(0, y, 256, 4);
      for (let x = 8; x < 248; x += 24) {
        const lit = Math.random() > 0.32;
        ctx.fillStyle = lit ? winLit : winDark;
        ctx.fillRect(x, y + 6, 17, 14);
        ctx.fillStyle = "rgba(255,255,255,0.18)";
        ctx.fillRect(x, y + 6, 17, 3);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  const facadeMats = [
    new THREE.MeshStandardMaterial({ map: makeFacadeTex("#526171", "#334155", "#bae6fd", "#1e293b"), roughness: 0.32, metalness: 0.25 }),
    new THREE.MeshStandardMaterial({ map: makeFacadeTex("#475569", "#283344", "#fef08a", "#172030"), roughness: 0.36, metalness: 0.2 }),
    new THREE.MeshStandardMaterial({ map: makeFacadeTex("#334155", "#1e293b", "#7dd3fc", "#0f172a"), roughness: 0.28, metalness: 0.35 }),
    new THREE.MeshStandardMaterial({ map: makeFacadeTex("#646a75", "#3f4650", "#fde68a", "#1e232a"), roughness: 0.42, metalness: 0.15 })
  ];
  facadeMats.forEach((m) => {
    m.emissive = new THREE.Color(0x0b1220);
    m.emissiveIntensity = 0.25;
    emissiveMats.push(m);
  });

  function addTower(x, z, w, d, h, idx, hasHelipad) {
    const tm = facadeMats[idx % facadeMats.length];
    // Solid ground-floor stone lobby podium
    const lobby = box(w + 1.4, 5.2, d + 1.4, mat(0x273240, 0.7), x, 2.6, z);
    lobby.receiveShadow = true;
    // Entrance glass awning
    const awningColor = idx % 2 ? 0x0284c7 : 0xdc2626;
    box(8, 0.45, 2.6, mat(awningColor, 0.5), x, 3.6, z + (z < 0 ? d / 2 + 1.4 : -(d / 2 + 1.4)));

    // Main tower shaft
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(w, h - 5, d), tm);
    shaft.position.set(x, 5 + (h - 5) / 2, z);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    scene.add(shaft);

    // Rooftop parapet wall + mechanical AC units
    box(w + 0.9, 1.3, d + 0.9, mat(0x1e293b, 0.72), x, h + 0.6, z);
    box(4.2, 2.4, 3.4, mat(0x64748b, 0.65), x - w * 0.2, h + 2.0, z - d * 0.15);
    box(2.6, 2.8, 2.6, mat(0x94a3b8, 0.6), x + w * 0.22, h + 2.2, z + d * 0.15);

    if (hasHelipad) {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 0.4, 24), mat(0x334155, 0.85));
      pad.position.set(x, h + 1.45, z);
      scene.add(pad);
      box(4.2, 0.1, 0.8, mat(0xfacc15, 0.5), x - 2.1, h + 1.7, z, scene, false);
      box(4.2, 0.1, 0.8, mat(0xfacc15, 0.5), x + 2.1, h + 1.7, z, scene, false);
      box(0.8, 0.1, 4.2, mat(0xfacc15, 0.5), x, h + 1.7, z, scene, false);
    } else if (h > 50) {
      box(0.75, 13, 0.75, mat(0x94a3b8, 0.45), x, h + 7.2, z);
      box(1.3, 1.3, 1.3, mat(0xef4444, 0.2, 0xef4444), x, h + 14.0, z);
    }

    // Strict solid collider matching lobby podium
    colliders.push({ x, z, hw: w / 2 + 1.0, hd: d / 2 + 1.0, kind: "building" });
  }

  function addStreetLamp(x, z) {
    box(0.36, 7.6, 0.36, mat(0x2d3748, 0.55), x, 3.8, z);
    box(2.1, 0.26, 0.32, mat(0x2d3748, 0.55), x + 0.9, 7.5, z);
    box(0.95, 0.36, 0.55, mat(0xfef9c3, 0.2, 0xfde047), x + 1.55, 7.22, z, scene, false);
    colliders.push({ x, z, hw: 0.45, hd: 0.45, kind: "lamp" });
  }

  // ==============================
  // WEST: METRO CITY (x = -220, z = 0)
  // ==============================
  box(204, 0.12, 196, mat(0x3a424d, 0.94), -220, 0.03, 0, scene, false);
  box(14, 0.18, 196, mat(0x282f37, 0.92), -220, 0.07, 0, scene, false);
  for (let cx = -238; cx <= -202; cx += 4) {
    box(1.8, 0.05, 5.5, mat(0xf8fafc, 0.8), cx, 0.17, 10.2, scene, false);
    box(1.8, 0.05, 5.5, mat(0xf8fafc, 0.8), cx, 0.17, -10.2, scene, false);
  }

  const metroTowers = [
    [-265, -45, 22, 22, 74, true], [-265, -78, 18, 20, 48, false], [-240, -56, 20, 18, 58, false],
    [-190, -52, 22, 22, 84, false], [-162, -48, 20, 20, 56, false], [-192, -82, 18, 18, 44, false],
    [-268, 44, 22, 20, 62, false], [-242, 60, 18, 18, 42, false], [-175, 48, 24, 22, 68, false],
    [-150, 52, 18, 18, 40, false], [-295, -22, 20, 20, 52, false], [-295, 32, 20, 20, 46, false]
  ];
  metroTowers.forEach((t, i) => addTower(t[0], t[1], t[2], t[3], t[4], i, t[5]));

  // Metro City Hall (Grand columns + glass dome, solid)
  box(36, 1.4, 25, mat(0x94a3b8, 0.88), -252, 0.7, -20);
  box(33, 13.5, 21, mat(0xe2e8f0, 0.78), -252, 7.8, -20);
  for (let cx = -265; cx <= -239; cx += 6.5) {
    box(1.4, 12, 1.4, mat(0xf8fafc, 0.7), cx, 7.2, -9.2);
  }
  const hallDome = new THREE.Mesh(
    new THREE.SphereGeometry(9.6, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    mat(0x0284c7, 0.28)
  );
  hallDome.position.set(-252, 14.5, -20);
  scene.add(hallDome);
  colliders.push({ x: -252, z: -20, hw: 18.2, hd: 12.6, kind: "building" });

  [-260, -230, -200, -170].forEach((lx) => {
    addStreetLamp(lx, -11.5);
    addStreetLamp(lx, 11.5);
  });

  // ==============================
  // EAST: HARBOR CITY (x = 240, z = 0)
  // ==============================
  box(176, 0.12, 194, mat(0x414c5a, 0.94), 240, 0.03, 0, scene, false);
  box(14, 0.18, 194, mat(0x282f37, 0.92), 240, 0.07, 0, scene, false);

  const harborTowers = [
    [195, -45, 22, 22, 62, false], [220, -68, 20, 20, 76, true], [268, -50, 22, 22, 68, false],
    [295, -45, 18, 20, 48, false], [195, 48, 20, 20, 52, false], [225, 62, 22, 18, 44, false],
    [270, 52, 24, 22, 70, false], [298, 44, 18, 18, 38, false]
  ];
  harborTowers.forEach((t, i) => addTower(t[0], t[1], t[2], t[3], t[4], i + 2, t[5]));

  // Grand Exhibition Hall (solid)
  box(38, 12.5, 24, mat(0xf1f5f9, 0.72), 292, 6.25, 0);
  box(40, 2.2, 26, mat(0x0ea5e9, 0.25, 0x38bdf8), 292, 13.5, 0);
  colliders.push({ x: 292, z: 0, hw: 19.6, hd: 12.6, kind: "building" });

  // Harbor Pier + Side Bollards (solid)
  box(68, 0.9, 14, mat(0x7c5333, 0.9), 362, 0.7, 0);
  for (let px = 336; px <= 392; px += 14) {
    box(1.1, 4.5, 1.1, mat(0x4a2f1d), px, -1.2, -6.2);
    box(1.1, 4.5, 1.1, mat(0x4a2f1d), px, -1.2, 6.2);
  }
  colliders.push({ x: 362, z: -7.2, hw: 34, hd: 0.6, kind: "rail" });
  colliders.push({ x: 362, z: 7.2, hw: 34, hd: 0.6, kind: "rail" });

  // Coastal Lighthouse (solid)
  const lhx = 378, lhz = -52;
  const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.8, 28, 14), mat(0xf8fafc, 0.72));
  lhBase.position.set(lhx, 14, lhz);
  scene.add(lhBase);
  const lhStripe = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.1, 8, 14), mat(0xdc2626, 0.68));
  lhStripe.position.set(lhx, 16, lhz);
  scene.add(lhStripe);
  const lhTop = new THREE.Mesh(new THREE.SphereGeometry(2.8, 12, 12), mat(0xfef08a, 0.2, 0xfde047));
  lhTop.position.set(lhx, 29.5, lhz);
  scene.add(lhTop);
  const lhLight = new THREE.PointLight(0xfef08a, 2.4, 100);
  lhLight.position.set(lhx, 30, lhz);
  scene.add(lhLight);
  colliders.push({ x: lhx, z: lhz, hw: 5.0, hd: 5.0, kind: "building" });

  [190, 220, 260, 290].forEach((lx) => {
    addStreetLamp(lx, -11.5);
    addStreetLamp(lx, 11.5);
  });

  RF.setProgress(64, "Realistic solid cities & landmarks built...");
})();