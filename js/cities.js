(function () {
  "use strict";
  const RF = window.RF;
  if (!RF) return;
  const { scene, mat, box, colliders, emissiveMats } = RF;

  // Procedural skyscraper window texture (zero external images, super crisp!)
  function makeTowerTex(baseHex, winHex) {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 256);
    for (let y = 10; y < 248; y += 16) {
      for (let x = 8; x < 120; x += 18) {
        const lit = Math.random() > 0.28;
        ctx.fillStyle = lit ? winHex : "#1e293b";
        ctx.fillRect(x, y, 11, 10);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  const texMats = [
    new THREE.MeshStandardMaterial({ map: makeTowerTex("#64748b", "#bae6fd"), roughness: 0.45 }),
    new THREE.MeshStandardMaterial({ map: makeTowerTex("#475569", "#fef08a"), roughness: 0.42 }),
    new THREE.MeshStandardMaterial({ map: makeTowerTex("#334155", "#7dd3fc"), roughness: 0.4 }),
    new THREE.MeshStandardMaterial({ map: makeTowerTex("#5b6b7c", "#fde68a"), roughness: 0.48 })
  ];
  texMats.forEach((m) => {
    m.emissive = new THREE.Color(0x0f172a);
    m.emissiveIntensity = 0.25;
    emissiveMats.push(m);
  });

  function addTower(x, z, w, d, h, idx) {
    const tm = texMats[idx % texMats.length];
    const t = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), tm);
    t.position.set(x, h / 2, z);
    t.castShadow = true;
    t.receiveShadow = true;
    scene.add(t);

    // Rooftop cap + optional spire
    box(w + 0.8, 1.1, d + 0.8, mat(0x1e293b, 0.7), x, h + 0.5, z);
    if (h > 48) {
      box(0.7, 12, 0.7, mat(0x94a3b8, 0.5), x, h + 6.5, z);
      box(1.3, 1.3, 1.3, mat(0xef4444, 0.3, 0xef4444), x, h + 12.8, z);
    }
    colliders.push({ x, z, hw: w / 2 + 0.8, hd: d / 2 + 0.8 });
  }

  function addStreetLamp(x, z) {
    box(0.32, 7.5, 0.32, mat(0x334155, 0.6), x, 3.75, z);
    box(2.0, 0.28, 0.32, mat(0x334155, 0.6), x + 0.9, 7.4, z);
    const bulb = box(0.9, 0.35, 0.55, mat(0xfef9c3, 0.2, 0xfde047), x + 1.5, 7.15, z, scene, false);
    return bulb;
  }

  // ==============================
  // WEST: METRO CITY (x = -220, z = 0)
  // ==============================
  box(195, 0.1, 185, mat(0x3f4752, 0.95), -220, 0.03, 0, scene, false);
  // City cross avenue & crosswalks
  box(14, 0.16, 185, mat(0x2d333b, 0.92), -220, 0.07, 0, scene, false);
  for (let cx = -238; cx <= -202; cx += 4) {
    box(1.8, 0.05, 5.5, mat(0xf8fafc, 0.8), cx, 0.16, 10, scene, false);
    box(1.8, 0.05, 5.5, mat(0xf8fafc, 0.8), cx, 0.16, -10, scene, false);
  }

  // Metro City Towers
  const metroTowers = [
    [-265, -45, 22, 22, 72], [-265, -78, 18, 20, 48], [-240, -56, 20, 18, 58],
    [-190, -52, 22, 22, 82], [-162, -48, 20, 20, 54], [-192, -82, 18, 18, 44],
    [-268, 44, 22, 20, 62],  [-242, 60, 18, 18, 42],  [-175, 48, 24, 22, 68],
    [-150, 52, 18, 18, 40],  [-295, -22, 20, 20, 52], [-295, 32, 20, 20, 46]
  ];
  metroTowers.forEach((t, i) => addTower(t[0], t[1], t[2], t[3], t[4], i));

  // Big Central City Hall (Metro landmark)
  box(34, 14, 22, mat(0xe2e8f0, 0.78), -252, 7, -18);
  const hallDome = new THREE.Mesh(
    new THREE.SphereGeometry(9.5, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    mat(0x0284c7, 0.35)
  );
  hallDome.position.set(-252, 14, -18);
  scene.add(hallDome);
  colliders.push({ x: -252, z: -18, hw: 17.5, hd: 11.5 });

  // Metro Street Lamps
  [-260, -230, -200, -170].forEach((lx) => {
    addStreetLamp(lx, -10.5);
    addStreetLamp(lx, 10.5);
  });

  // ==============================
  // EAST: HARBOR CITY (x = 240, z = 0)
  // ==============================
  box(170, 0.1, 185, mat(0x475569, 0.94), 240, 0.03, 0, scene, false);
  box(14, 0.16, 185, mat(0x2d333b, 0.92), 240, 0.07, 0, scene, false);

  const harborTowers = [
    [195, -45, 22, 22, 60], [220, -68, 20, 20, 76], [268, -50, 22, 22, 66],
    [295, -45, 18, 20, 48], [195, 48, 20, 20, 52],  [225, 62, 22, 18, 44],
    [270, 52, 24, 22, 70],  [298, 44, 18, 18, 38]
  ];
  harborTowers.forEach((t, i) => addTower(t[0], t[1], t[2], t[3], t[4], i + 2));

  // Grand Exhibition Hall (Harbor City landmark)
  box(38, 12, 24, mat(0xf1f5f9, 0.72), 292, 6, 0);
  box(40, 2.2, 26, mat(0x0ea5e9, 0.35, 0x38bdf8), 292, 13, 0);
  colliders.push({ x: 292, z: 0, hw: 19.5, hd: 12.5 });

  // Harbor Wooden Pier / Dock jutting into east bay
  box(66, 0.9, 14, mat(0x7c5333, 0.9), 360, 0.7, 0);
  for (let px = 335; px <= 390; px += 14) {
    box(1.1, 4.5, 1.1, mat(0x4a2f1d), px, -1.2, -6.2);
    box(1.1, 4.5, 1.1, mat(0x4a2f1d), px, -1.2, 6.2);
  }

  // Coastal Lighthouse
  const lhx = 378, lhz = -52;
  const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.8, 28, 12), mat(0xf8fafc, 0.75));
  lhBase.position.set(lhx, 14, lhz);
  scene.add(lhBase);
  const lhStripe = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.1, 8, 12), mat(0xdc2626, 0.7));
  lhStripe.position.set(lhx, 16, lhz);
  scene.add(lhStripe);
  const lhTop = new THREE.Mesh(new THREE.SphereGeometry(2.8, 12, 12), mat(0xfef08a, 0.2, 0xfde047));
  lhTop.position.set(lhx, 29.5, lhz);
  scene.add(lhTop);
  const lhLight = new THREE.PointLight(0xfef08a, 2.2, 95);
  lhLight.position.set(lhx, 30, lhz);
  scene.add(lhLight);

  [190, 220, 260, 290].forEach((lx) => {
    addStreetLamp(lx, -10.5);
    addStreetLamp(lx, 10.5);
  });

  RF.setProgress(64, "Metro City & Harbor City constructed...");
})();