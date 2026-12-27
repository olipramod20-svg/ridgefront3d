(function () {
  "use strict";
  const RF = window.RF;
  if (!RF) return;
  const { scene, camera, renderer, waterUniforms, houses, vehicles, npcs, mat, box, keys, touch } = RF;

  const loadingScreen = document.getElementById("loadingScreen");
  const travelSelect = document.getElementById("travelSelect");
  const camBtn = document.getElementById("camBtn");
  const fsBtn = document.getElementById("fsBtn");
  const actionPrompt = document.getElementById("actionPrompt");
  const actionBtn = document.getElementById("actionBtn");
  const sleepFade = document.getElementById("sleepFade");
  const runBtn = document.getElementById("runBtn");
  const jumpBtn = document.getElementById("jumpBtn");
  const mapCtx = document.getElementById("minimap").getContext("2d");

  // Camera shake state (for crashes & tank cannon!)
  let shakeAmt = 0;
  RF.triggerShake = (amt) => { shakeAmt = Math.max(shakeAmt, amt); };
  RF.getShakeX = () => (Math.random() - 0.5) * shakeAmt;
  RF.getShakeY = () => (Math.random() - 0.5) * shakeAmt;

  // ==============================
  // Articulated Detailed Human Character
  // ==============================
  function buildPlayerHuman() {
    const root = new THREE.Group();
    const skin = mat(0xe8b892, 0.72);
    const hair = mat(0x271c15, 0.85);
    const jacket = mat(0x1d4ed8, 0.65);
    const shirt = mat(0xf1f5f9, 0.75);
    const pants = mat(0x1e293b, 0.88);
    const boots = mat(0x3f2a1d, 0.9);
    const packMat = mat(0x475569, 0.82);
    const eyeMat = mat(0x0f172a, 0.4);

    // Torso & breathing group
    const torsoGroup = new THREE.Group();
    torsoGroup.position.y = 1.48;
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 0.42), jacket);
    chest.position.y = 0.08; chest.castShadow = true; torsoGroup.add(chest);
    box(0.24, 0.55, 0.08, shirt, 0, 0.14, 0.2, torsoGroup, false);   // inner shirt stripe
    box(0.78, 0.12, 0.44, mat(0x0f172a, 0.7), 0, -0.26, 0, torsoGroup); // belt
    box(0.18, 0.13, 0.06, mat(0xfacc15, 0.35), 0, -0.26, 0.22, torsoGroup, false); // buckle
    box(0.54, 0.62, 0.24, packMat, 0, 0.08, -0.32, torsoGroup);        // explorer backpack
    box(0.28, 0.14, 0.28, skin, 0, 0.5, 0, torsoGroup);                // neck

    // Sculpted Head + Hair + Ears + Eyes + Nose
    const headG = new THREE.Group();
    headG.position.set(0, 0.78, 0);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 14), skin);
    skull.scale.set(0.95, 1.06, 0.98);
    skull.castShadow = true;
    headG.add(skull);
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.285, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), hair);
    hairCap.position.y = 0.04;
    headG.add(hairCap);
    box(0.08, 0.12, 0.08, skin, -0.27, 0.0, 0, headG, false); // ear L
    box(0.08, 0.12, 0.08, skin, 0.27, 0.0, 0, headG, false);  // ear R
    box(0.055, 0.055, 0.04, eyeMat, -0.09, 0.03, 0.24, headG, false); // eye L
    box(0.055, 0.055, 0.04, eyeMat, 0.09, 0.03, 0.24, headG, false);  // eye R
    box(0.08, 0.025, 0.03, hair, -0.09, 0.09, 0.245, headG, false);   // brow L
    box(0.08, 0.025, 0.03, hair, 0.09, 0.09, 0.245, headG, false);    // brow R
    box(0.05, 0.09, 0.07, skin, 0, -0.02, 0.26, headG, false);        // nose
    torsoGroup.add(headG);

    // Jointed Arms (shoulder -> upper arm -> hand)
    function makeArm(side) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.49, 0.34, 0);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.42, 8), jacket);
      upper.position.y = -0.2; upper.castShadow = true; pivot.add(upper);
      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.34, 8), jacket);
      fore.position.y = -0.52; fore.castShadow = true; pivot.add(fore);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), skin);
      hand.position.y = -0.72; pivot.add(hand);
      torsoGroup.add(pivot);
      return pivot;
    }
    const armL = makeArm(-1);
    const armR = makeArm(1);
    root.add(torsoGroup);

    // Jointed Legs (hip -> thigh -> shin -> boot)
    function makeLeg(side) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.2, 1.15, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.115, 0.56, 8), pants);
      thigh.position.y = -0.28; thigh.castShadow = true; pivot.add(thigh);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.5, 8), pants);
      shin.position.y = -0.76; shin.castShadow = true; pivot.add(shin);
      const boot = box(0.24, 0.2, 0.42, boots, 0, -1.04, 0.08, pivot);
      boot.castShadow = true;
      root.add(pivot);
      return pivot;
    }
    const legL = makeLeg(-1);
    const legR = makeLeg(1);

    root.position.set(-180, 0, 12);
    scene.add(root);
    return { root, torsoGroup, armL, armR, legL, legR };
  }

  const human = buildPlayerHuman();
  const player = human.root;
  RF.player = player;

  let yaw = -Math.PI / 2, pitch = 0.24, fp = false, vy = 0, gr = true, wc = 0;
  let runningToggle = false, sleeping = false, currentHouse = null, currentAction = null;
  let drag = false, lx = 0, ly = 0;

  addEventListener("keydown", (e) => {
    keys[e.code] = true;
    if (e.code === "KeyE") triggerAction();
  });
  addEventListener("keyup", (e) => (keys[e.code] = false));
  renderer.domElement.addEventListener("pointerdown", (e) => { drag = true; lx = e.clientX; ly = e.clientY; });
  addEventListener("pointerup", () => (drag = false));
  addEventListener("pointermove", (e) => {
    if (!drag) return;
    yaw -= (e.clientX - lx) * 0.0085;
    pitch = Math.max(-0.2, Math.min(0.9, pitch + (e.clientY - ly) * 0.006));
    lx = e.clientX; ly = e.clientY;
  });

  camBtn.addEventListener("click", () => {
    fp = !fp;
    if (!RF.getActiveVehicle()) player.visible = !fp;
    camBtn.textContent = fp ? "1st" : "3rd";
  });
  runBtn.addEventListener("click", () => {
    runningToggle = !runningToggle;
    runBtn.classList.toggle("on", runningToggle);
  });
  fsBtn.addEventListener("click", async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        if (screen.orientation && screen.orientation.lock) await screen.orientation.lock("landscape");
      } else { await document.exitFullscreen(); }
    } catch (_) {}
  });
  document.querySelectorAll("[data-dir]").forEach((b) => {
    const k = b.dataset.dir;
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); touch[k] = true; });
    b.addEventListener("pointerup", () => (touch[k] = false));
    b.addEventListener("pointercancel", () => (touch[k] = false));
    b.addEventListener("pointerleave", () => (touch[k] = false));
  });
  jumpBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (gr && !sleeping && !RF.getActiveVehicle()) { vy = 11.5; gr = false; }
  });

  const travelCoords = {
    metro: { x: -180, z: 12, yaw: -Math.PI / 2 },
    summit: { x: 0, z: 12, yaw: Math.PI },
    harbor: { x: 222, z: 12, yaw: Math.PI / 2 },
    village: { x: -220, z: 256, yaw: 0 },
    airfield: { x: 185, z: -220, yaw: Math.PI }
  };
  travelSelect.addEventListener("change", () => {
    const dest = travelCoords[travelSelect.value];
    if (!dest) return;
    if (RF.getActiveVehicle()) RF.exitVehicle();
    player.position.set(dest.x, RF.terrainHeight(dest.x, dest.z) + 0.3, dest.z);
    yaw = dest.yaw;
    travelSelect.value = "";
    if (RF.playSfx) RF.playSfx("chime");
    RF.setStatus("Fast traveled!");
  });

  function doSleep() {
    if (sleeping) return;
    sleeping = true;
    sleepFade.classList.add("show");
    setTimeout(() => RF.applyTime(0), 550);
    setTimeout(() => { sleepFade.classList.remove("show"); sleeping = false; RF.setStatus("Good morning! Full energy."); }, 1250);
  }

  function triggerAction() {
    if (RF.getActiveVehicle()) { RF.exitVehicle(); return; }
    if (!currentAction) return;
    if (currentAction.type === "vehicle") RF.enterVehicle(currentAction.ref);
    else if (currentAction.type === "npc") RF.showDialogue(currentAction.ref);
    else if (currentAction.type === "sleep") doSleep();
  }
  actionBtn.addEventListener("click", triggerAction);

  // Build Mode + Persistent localStorage Save
  const styles = [
    { name: "Crimson Cottage", wall: 0xede2ce, roof: 0x8b3a2e },
    { name: "Stone Villa", wall: 0xd1d5db, roof: 0x334155 },
    { name: "Jade Pavilion", wall: 0xecfdf5, roof: 0x15803d },
    { name: "Timber Cabin", wall: 0xd6b48a, roof: 0x5c3d2e },
    { name: "Royal Manor", wall: 0xeef2ff, roof: 0x1d4ed8 }
  ];
  let styleIdx = 0;
  const savedItems = [];
  const undoStack = [];
  const SAVE_KEY = "ridgefront3d_builds_v1";

  function spawnBuild(item, record) {
    if (item.type === "house") {
      const h = RF.addVillageHouse(item.x, item.z, item.ang, item.roof, houses.length);
      h.wallMat.color.setHex(item.wall);
      undoStack.push({ type: "house", obj: h.g, ref: h });
    } else if (item.type === "tree") {
      const g = new THREE.Group();
      g.position.set(item.x, RF.terrainHeight(item.x, item.z), item.z);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 3.4, 7), mat(0x543620));
      tr.position.y = 1.7; g.add(tr);
      const lm = mat(0x2d6a3e);
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.5, 5, 7), lm); c1.position.y = 4.6; g.add(c1);
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.7, 3.6, 7), lm); c2.position.y = 7.2; g.add(c2);
      scene.add(g);
      const col = { x: item.x, z: item.z, hw: 0.65, hd: 0.65, kind: "tree" };
      RF.colliders.push(col);
      undoStack.push({ type: "prop", obj: g, col });
    } else if (item.type === "lamp") {
      const g = new THREE.Group();
      g.position.set(item.x, RF.terrainHeight(item.x, item.z), item.z);
      box(0.24, 3.2, 0.24, mat(0x475569), 0, 1.6, 0, g);
      box(0.65, 0.65, 0.65, mat(0xffe08a, 0.2, 0xffa62b), 0, 3.4, 0, g);
      const pl = new THREE.PointLight(0xffb866, 1.0, 18); pl.position.set(0, 3.4, 0); g.add(pl);
      scene.add(g);
      const col = { x: item.x, z: item.z, hw: 0.4, hd: 0.4, kind: "lamp" };
      RF.colliders.push(col);
      undoStack.push({ type: "prop", obj: g, col });
    }
    if (record) savedItems.push(item);
  }

  function frontSpot(dist) {
    return { x: player.position.x - Math.sin(yaw) * dist, z: player.position.z - Math.cos(yaw) * dist, ang: yaw };
  }
  document.getElementById("addHouseBtn").addEventListener("click", () => {
    const p = frontSpot(15), st = styles[styleIdx % styles.length];
    spawnBuild({ type: "house", x: p.x, z: p.z, ang: p.ang, wall: st.wall, roof: st.roof }, true);
    RF.setStatus("Built " + st.name + " (click Save to keep!)");
  });
  document.getElementById("styleBtn").addEventListener("click", () => {
    let target = currentHouse;
    if (!target) {
      let best = 20;
      houses.forEach((h) => { const d = Math.hypot(player.position.x - h.x, player.position.z - h.z); if (d < best) { best = d; target = h; } });
    }
    if (!target) { RF.setStatus("Stand near or inside a village house first!"); return; }
    styleIdx = (styleIdx + 1) % styles.length;
    const st = styles[styleIdx];
    target.wallMat.color.setHex(st.wall);
    target.roofMat.color.setHex(st.roof);
    RF.setStatus(target.name + " → " + st.name);
  });
  document.getElementById("addTreeBtn").addEventListener("click", () => {
    const p = frontSpot(7);
    spawnBuild({ type: "tree", x: p.x, z: p.z }, true);
    RF.setStatus("Planted a solid tree!");
  });
  document.getElementById("addLampBtn").addEventListener("click", () => {
    const p = frontSpot(5);
    spawnBuild({ type: "lamp", x: p.x, z: p.z }, true);
    RF.setStatus("Placed a solid lantern!");
  });
  document.getElementById("undoBtn").addEventListener("click", () => {
    const last = undoStack.pop();
    if (!last) return;
    scene.remove(last.obj);
    savedItems.pop();
    if (last.col) {
      const ci = RF.colliders.indexOf(last.col);
      if (ci !== -1) RF.colliders.splice(ci, 1);
    }
    if (last.type === "house") {
      const i = houses.indexOf(last.ref);
      if (i !== -1) houses.splice(i, 1);
    }
    RF.setStatus("Undid last placement.");
  });
  document.getElementById("saveBtn").addEventListener("click", () => {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(savedItems)); RF.setStatus("Saved " + savedItems.length + " item(s)!"); if (RF.playSfx) RF.playSfx("chime"); }
    catch (_) { RF.setStatus("Save blocked by browser."); }
  });

  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) JSON.parse(raw).forEach((it) => spawnBuild(it, true));
  } catch (_) {}

  // Player solid collision (buildings, trees, rocks, lamps, vehicles & house walls!)
  function canStand(x, z) {
    if (RF.hitCollider && RF.hitCollider(x, z, 0.55)) return false;
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (v.g.position.y < 3 && Math.hypot(x - v.g.position.x, z - v.g.position.z) < v.radius * 0.85) return false;
    }
    for (let i = 0; i < houses.length; i++) {
      const { lx, lz } = RF.houseLocal(houses[i], x, z);
      if (Math.abs(lx) < 4.8 && Math.abs(lz + 3.72) < 0.72) return false;
      if (Math.abs(lz) < 4.2 && Math.abs(lx + 4.32) < 0.72) return false;
      if (Math.abs(lz) < 4.2 && Math.abs(lx - 4.32) < 0.72) return false;
      if (Math.abs(lz - 3.72) < 0.72 && Math.abs(lx) > 0.92 && Math.abs(lx) < 4.8) return false;
    }
    return true;
  }

  function floorHeightAt(x, z) {
    for (let i = 0; i < houses.length; i++) {
      const { lx, lz } = RF.houseLocal(houses[i], x, z);
      if (Math.abs(lx) < 4.2 && Math.abs(lz) < 3.6) {
        if (lx > 2.2 && lx < 4.0 && lz <= 2.7 && lz >= -2.1) {
          const t = (2.6 - lz) / 4.7;
          return 0.35 + Math.max(0, Math.min(1, t)) * 3.65;
        }
        return player.position.y > 2.1 ? 4.0 : 0.35;
      }
    }
    return RF.terrainHeight(x, z);
  }

  function drawMinimap() {
    const w = 144, h = 144, cx = w / 2, cy = h / 2, s = 0.14;
    mapCtx.clearRect(0, 0, w, h);
    mapCtx.fillStyle = "#14532d";
    mapCtx.fillRect(0, 0, w, h);
    mapCtx.fillStyle = "#0ea5e9";
    mapCtx.fillRect(cx + 108 * s - 3, 0, 7, h);
    mapCtx.fillStyle = "#64748b";
    mapCtx.fillRect(cx - 260 * s, cy - 2, 520 * s, 4);
    const zones = [
      { x: -220, z: 0, c: "#38bdf8" },
      { x: 0, z: 0, c: "#22c55e" },
      { x: 240, z: 0, c: "#0ea5e9" },
      { x: -220, z: 240, c: "#f59e0b" },
      { x: 185, z: -230, c: "#ef4444" }
    ];
    zones.forEach((z) => {
      mapCtx.fillStyle = z.c;
      mapCtx.beginPath();
      mapCtx.arc(cx + z.x * s, cy + z.z * s, 5, 0, Math.PI * 2);
      mapCtx.fill();
    });
    vehicles.forEach((v) => {
      mapCtx.fillStyle = v.color;
      mapCtx.fillRect(cx + v.g.position.x * s - 2, cy + v.g.position.z * s - 2, 4, 4);
    });
    mapCtx.fillStyle = "#fef08a";
    mapCtx.beginPath();
    mapCtx.arc(cx + player.position.x * s, cy + player.position.z * s, 4.5, 0, Math.PI * 2);
    mapCtx.fill();
  }

  function updateZone() {
    const x = player.position.x, z = player.position.z;
    if (Math.hypot(x + 220, z) < 105) RF.setZone("Metro City");
    else if (Math.hypot(x - 240, z) < 105) RF.setZone("Harbor City");
    else if (Math.hypot(x + 220, z - 240) < 75) RF.setZone("Old Village");
    else if (Math.hypot(x - 190, z + 230) < 105) RF.setZone("Airfield & Base");
    else if (Math.abs(x) < 65) RF.setZone("Summit Ridge");
    else RF.setZone("Ridgefront Valley");
  }

  RF.setProgress(100, "Ridgefront 3D Ready!");
  setTimeout(() => loadingScreen.classList.add("done"), 400);

  let lt = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min((now - lt) / 1000, 0.05);
    lt = now;
    waterUniforms.uTime.value = now * 0.001;
    shakeAmt *= Math.max(0, 1 - 6.5 * dt);

    RF.updateNPCs(dt, now);
    const driving = RF.updateVehicles(dt, keys, touch);

    if (!driving) {
      let mf = (keys.KeyW || keys.ArrowUp || touch.up ? 1 : 0) - (keys.KeyS || keys.ArrowDown || touch.down ? 1 : 0);
      let mr = (keys.KeyD || keys.ArrowRight || touch.right ? 1 : 0) - (keys.KeyA || keys.ArrowLeft || touch.left ? 1 : 0);
      const isRun = runningToggle || keys.ShiftLeft || keys.ShiftRight;
      const sp = isRun ? 20 : 10.5;
      if ((mf || mr) && !sleeping) {
        const l = Math.hypot(mf, mr); mf /= l; mr /= l;
        const dx = (-Math.sin(yaw) * mf + Math.cos(yaw) * mr) * sp * dt;
        const dz = (-Math.cos(yaw) * mf - Math.sin(yaw) * mr) * sp * dt;
        const nx = Math.max(-445, Math.min(445, player.position.x + dx));
        const nz = Math.max(-445, Math.min(445, player.position.z + dz));
        if (canStand(nx, player.position.z)) player.position.x = nx;
        if (canStand(player.position.x, nz)) player.position.z = nz;
        player.rotation.y = Math.atan2(dx, dz);

        wc += dt * (isRun ? 15 : 10);
        const swing = Math.sin(wc) * (isRun ? 0.72 : 0.48);
        human.legL.rotation.x = swing;
        human.legR.rotation.x = -swing;
        human.armL.rotation.x = -swing * 0.8;
        human.armR.rotation.x = swing * 0.8;
        human.torsoGroup.position.y = 1.48 + Math.abs(Math.sin(wc)) * 0.05;
      } else {
        human.legL.rotation.x *= 0.82;
        human.legR.rotation.x *= 0.82;
        human.armL.rotation.x *= 0.82;
        human.armR.rotation.x *= 0.82;
        human.torsoGroup.position.y = 1.48 + Math.sin(now * 0.0025) * 0.02; // gentle breathing idle
      }

      const fh = floorHeightAt(player.position.x, player.position.z);
      if (keys.Space && gr && !sleeping) { vy = 11.5; gr = false; }
      vy -= 26 * dt;
      player.position.y += vy * dt;
      if (player.position.y <= fh) { player.position.y = fh; vy = 0; gr = true; }

      currentHouse = houses.find((h) => {
        const { lx, lz } = RF.houseLocal(h, player.position.x, player.position.z);
        return Math.abs(lx) < 4.2 && Math.abs(lz) < 3.6;
      }) || null;
      const onUpper = currentHouse && player.position.y > 2.2;
      houses.forEach((h) => { h.upper.visible = h !== currentHouse || onUpper; h.roof.visible = h !== currentHouse; });

      if (fp) {
        camera.position.set(player.position.x, player.position.y + 2.22, player.position.z);
        camera.lookAt(player.position.x - Math.sin(yaw) * 10, player.position.y + 2.22 - Math.sin(pitch) * 6, player.position.z - Math.cos(yaw) * 10);
      } else if (currentHouse) {
        camera.position.set(player.position.x + Math.sin(yaw) * 5.8, player.position.y + 5.2, player.position.z + Math.cos(yaw) * 5.8);
        camera.lookAt(currentHouse.x, player.position.y + 1.0, currentHouse.z);
      } else {
        camera.position.set(player.position.x + Math.sin(yaw) * 10.5, player.position.y + 3.6 + Math.sin(pitch) * 6.5, player.position.z + Math.cos(yaw) * 10.5);
        camera.lookAt(player.position.x, player.position.y + 1.9, player.position.z);
      }

      currentAction = null;
      const nearV = vehicles.find((v) => Math.hypot(player.position.x - v.g.position.x, player.position.z - v.g.position.z) < 7.5);
      const nearN = npcs.find((n) => Math.hypot(player.position.x - n.g.position.x, player.position.z - n.g.position.z) < 5.5);
      if (nearV) {
        currentAction = { type: "vehicle", ref: nearV };
        actionBtn.textContent = "E · " + (nearV.type === "plane" ? "Fly " : "Drive ") + nearV.name;
      } else if (nearN) {
        currentAction = { type: "npc", ref: nearN };
        actionBtn.textContent = "E · Talk to " + nearN.role;
      } else if (currentHouse) {
        currentAction = { type: "sleep" };
        actionBtn.textContent = "E · Sleep until morning";
      }
      actionPrompt.classList.toggle("hidden", !currentAction);
    } else {
      actionPrompt.classList.add("hidden");
    }

    updateZone();
    drawMinimap();
    renderer.render(scene, camera);
  }
  requestAnimationFrame(loop);
})();