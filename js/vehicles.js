(function () {
  "use strict";
  const RF = window.RF;
  if (!RF) return;
  const { scene, mat, box, vehicles, houses } = RF;

  const vehicleHud = document.getElementById("vehicleHud");
  const speedVal = document.getElementById("speedVal");
  const speedUnit = document.getElementById("speedUnit");
  const vehName = document.getElementById("vehName");
  const vehHint = document.getElementById("vehHint");
  const fireBtn = document.getElementById("fireBtn");

  function makeDetailedWheel(x, y, z, r, w, p) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 14), mat(0x111827, 0.92));
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    g.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.56, w + 0.04, 10), mat(0xcbd5e1, 0.35));
    rim.rotation.z = Math.PI / 2;
    g.add(rim);
    const spoke = box(w + 0.07, r * 0.9, 0.08, mat(0x334155, 0.5), 0, 0, 0, g, false);
    spoke.rotation.x = Math.PI / 4;
    p.add(g);
    return g;
  }

  // ==============================
  // 1. Detailed Sports Car (Metro City)
  // ==============================
  const carG = new THREE.Group();
  carG.position.set(-185, 0, 18);
  const redPaint = mat(0xdc2626, 0.28);
  const darkTrim = mat(0x111827, 0.8);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.6 });
  const hlMat = mat(0xfef9c3, 0.2, 0xfde047);
  const tailMat = mat(0xef4444, 0.2, 0xdc2626);

  box(2.35, 0.62, 5.05, redPaint, 0, 0.72, 0, carG);          // lower chassis
  box(2.2, 0.32, 2.05, redPaint, 0, 1.05, 1.25, carG);        // sculpted hood
  box(2.25, 0.3, 1.1, redPaint, 0, 1.06, -1.9, carG);         // rear deck
  box(1.94, 0.66, 2.2, glassMat, 0, 1.44, -0.25, carG);       // tinted cabin glass
  box(1.9, 0.12, 1.75, redPaint, 0, 1.79, -0.32, carG);       // roof cap
  box(2.42, 0.22, 0.35, darkTrim, 0, 0.48, 2.5, carG);        // front splitter
  box(2.42, 0.24, 0.35, darkTrim, 0, 0.5, -2.5, carG);        // rear diffuser
  box(2.32, 0.12, 0.5, darkTrim, 0, 1.56, -2.32, carG);       // GT wing blade
  box(0.12, 0.4, 0.25, darkTrim, -0.82, 1.36, -2.28, carG);   // wing strut L
  box(0.12, 0.4, 0.25, darkTrim, 0.82, 1.36, -2.28, carG);    // wing strut R
  box(0.32, 0.16, 0.22, redPaint, -1.16, 1.22, 0.65, carG);   // mirror L
  box(0.32, 0.16, 0.22, redPaint, 1.16, 1.22, 0.65, carG);    // mirror R
  box(0.52, 0.2, 0.14, hlMat, -0.74, 0.86, 2.54, carG);       // headlight L
  box(0.52, 0.2, 0.14, hlMat, 0.74, 0.86, 2.54, carG);        // headlight R
  box(0.62, 0.18, 0.14, tailMat, -0.72, 0.86, -2.54, carG);   // brake light L
  box(0.62, 0.18, 0.14, tailMat, 0.72, 0.86, -2.54, carG);    // brake light R
  const carHL = new THREE.PointLight(0xfef08a, 1.2, 26);
  carHL.position.set(0, 1.0, 3.6);
  carG.add(carHL);

  const carWheels = [
    makeDetailedWheel(-1.2, 0.46, 1.56, 0.46, 0.44, carG),
    makeDetailedWheel(1.2, 0.46, 1.56, 0.46, 0.44, carG),
    makeDetailedWheel(-1.2, 0.46, -1.56, 0.46, 0.44, carG),
    makeDetailedWheel(1.2, 0.46, -1.56, 0.46, 0.44, carG)
  ];
  scene.add(carG);
  vehicles.push({
    id: "car", name: "Sports Car", type: "ground", g: carG, wheels: carWheels,
    ang: Math.PI / 2, speed: 0, maxSp: 48, turn: 2.15, radius: 2.2,
    camD: 10.5, camH: 4.3, color: "#dc2626", crashCd: 0
  });

  // ==============================
  // 2. Detailed Street Bike (Metro City)
  // ==============================
  const bikeG = new THREE.Group();
  bikeG.position.set(-192, 0, 24);
  const bikePaint = mat(0x16a34a, 0.32);
  box(0.42, 0.56, 1.4, bikePaint, 0, 0.8, 0.1, bikeG);         // fuel tank / body
  box(0.38, 0.2, 0.9, darkTrim, 0, 0.95, -0.55, bikeG);       // rider seat
  box(0.14, 0.65, 0.16, mat(0x94a3b8, 0.4), -0.16, 0.72, 0.8, bikeG); // fork L
  box(0.14, 0.65, 0.16, mat(0x94a3b8, 0.4), 0.16, 0.72, 0.8, bikeG);  // fork R
  box(1.12, 0.12, 0.14, darkTrim, 0, 1.24, 0.66, bikeG);      // handlebar
  box(0.34, 0.26, 0.16, hlMat, 0, 1.0, 1.04, bikeG);          // headlight
  box(0.28, 0.14, 0.14, tailMat, 0, 0.88, -1.08, bikeG);      // taillight
  box(0.14, 0.14, 0.95, mat(0x64748b, 0.4), 0.28, 0.5, -0.45, bikeG); // exhaust
  const bikeWheels = [
    makeDetailedWheel(0, 0.4, 0.96, 0.4, 0.24, bikeG),
    makeDetailedWheel(0, 0.4, -0.92, 0.4, 0.28, bikeG)
  ];
  scene.add(bikeG);
  vehicles.push({
    id: "bike", name: "Street Bike", type: "ground", g: bikeG, wheels: bikeWheels,
    ang: Math.PI / 2, speed: 0, maxSp: 56, turn: 2.85, radius: 1.35,
    camD: 8.2, camH: 3.4, color: "#16a34a", crashCd: 0
  });

  // ==============================
  // 3. Detailed Armored Tank (Military Base)
  // ==============================
  const tankG = new THREE.Group();
  tankG.position.set(225, 0, -210);
  const olive = mat(0x4d7c0f, 0.84);
  const darkOlive = mat(0x365314, 0.82);
  box(3.9, 1.25, 6.0, olive, 0, 1.02, 0, tankG);              // hull
  box(3.6, 0.4, 1.2, darkOlive, 0, 1.35, 2.35, tankG);        // sloped front armor
  box(0.92, 1.02, 6.45, darkTrim, -1.86, 0.56, 0, tankG);     // tread L
  box(0.92, 1.02, 6.45, darkTrim, 1.86, 0.56, 0, tankG);      // tread R
  for (let tz = -2.4; tz <= 2.4; tz += 1.2) {
    makeDetailedWheel(-1.86, 0.5, tz, 0.44, 0.98, tankG);
    makeDetailedWheel(1.86, 0.5, tz, 0.44, 0.98, tankG);
  }
  const turret = new THREE.Group();
  turret.position.set(0, 1.98, -0.15);
  box(2.7, 1.05, 3.05, darkOlive, 0, 0, 0, turret);           // turret body
  box(0.9, 0.28, 0.9, olive, -0.45, 0.62, -0.3, turret);      // hatch
  box(0.42, 0.42, 4.9, mat(0x1f2937, 0.55), 0, 0.1, 3.1, turret); // cannon barrel
  box(0.62, 0.58, 0.72, mat(0x111827, 0.6), 0, 0.1, 5.45, turret); // muzzle brake
  tankG.add(turret);
  scene.add(tankG);
  vehicles.push({
    id: "tank", name: "Armored Tank", type: "tank", g: tankG, turret, wheels: [],
    ang: Math.PI, speed: 0, maxSp: 24, turn: 1.55, radius: 3.1,
    camD: 14, camH: 6.2, color: "#4d7c0f", crashCd: 0
  });

  // ==============================
  // 4. Detailed SkyProp Airplane (North Airfield)
  // ==============================
  const planeG = new THREE.Group();
  planeG.position.set(165, 1.0, -235);
  const bodyWhite = mat(0xf1f5f9, 0.42);
  const wingBlue = mat(0x0284c7, 0.38);
  box(1.95, 1.65, 9.2, bodyWhite, 0, 0.9, 0, planeG);         // fuselage
  box(1.6, 0.9, 2.2, glassMat, 0, 1.78, 0.7, planeG);         // cockpit canopy
  box(13.8, 0.3, 2.25, wingBlue, 0, 1.08, 0.55, planeG);      // main wings
  box(0.45, 0.4, 0.45, mat(0xef4444, 0.2, 0xef4444), -6.9, 1.15, 0.55, planeG); // wing nav L
  box(0.45, 0.4, 0.45, mat(0x22c55e, 0.2, 0x22c55e), 6.9, 1.15, 0.55, planeG);  // wing nav R
  box(5.0, 0.22, 1.25, wingBlue, 0, 1.28, -3.9, planeG);      // horizontal tail
  box(0.3, 2.45, 1.45, redPaint, 0, 2.25, -3.9, planeG);      // vertical fin
  const prop = new THREE.Group();
  prop.position.set(0, 0.9, 4.78);
  box(3.8, 0.26, 0.14, darkTrim, 0, 0, 0, prop);
  box(0.26, 3.8, 0.14, darkTrim, 0, 0, 0, prop);
  planeG.add(prop);
  const planeWheels = [
    makeDetailedWheel(-1.1, 0.36, 1.0, 0.36, 0.24, planeG),
    makeDetailedWheel(1.1, 0.36, 1.0, 0.36, 0.24, planeG),
    makeDetailedWheel(0, 0.28, -3.5, 0.28, 0.22, planeG)
  ];
  scene.add(planeG);
  vehicles.push({
    id: "plane", name: "SkyProp Plane", type: "plane", g: planeG, prop, wheels: planeWheels,
    ang: Math.PI / 2, speed: 0, vy: 0, maxSp: 88, turn: 1.45, radius: 4.5,
    camD: 18, camH: 6.8, color: "#e2e8f0", crashCd: 0
  });

  // Shells & crash spark particles
  const shells = [];
  const sparks = [];
  let active = null;

  function spawnSparks(pos, count, colorA, colorB) {
    for (let i = 0; i < count; i++) {
      const sp = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.42, 0.42),
        mat(i % 2 ? colorA : colorB, 0.25, colorA)
      );
      sp.position.copy(pos);
      scene.add(sp);
      sparks.push({
        m: sp,
        vx: (Math.random() - 0.5) * 24,
        vy: Math.random() * 14 + 4,
        vz: (Math.random() - 0.5) * 24,
        life: 0.72
      });
    }
  }

  function registerCrash(veh, impactSpeed, hitPos) {
    if (veh.crashCd > 0) return;
    veh.crashCd = 0.25;
    if (impactSpeed > 6) {
      spawnSparks(hitPos, 10, 0xf97316, 0xfef08a);
      if (RF.triggerShake) RF.triggerShake(Math.min(0.9, impactSpeed * 0.025));
      if (RF.playSfx) RF.playSfx("boom");
      RF.setStatus("CRASH! Watch out for solid buildings & trees!");
    }
  }

  function hitHouseWall(x, z, r) {
    if (!RF.houseLocal) return false;
    for (let i = 0; i < houses.length; i++) {
      const { lx, lz } = RF.houseLocal(houses[i], x, z);
      if (Math.abs(lx) < 4.9 + r && Math.abs(lz) < 4.2 + r) return true;
    }
    return false;
  }

  function fireCannon() {
    if (!active || active.type !== "tank") return;
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.48, 8, 8), mat(0xfbbf24, 0.2, 0xf97316));
    shell.position.set(
      active.g.position.x + Math.sin(active.ang) * 5.6,
      active.g.position.y + 2.15,
      active.g.position.z + Math.cos(active.ang) * 5.6
    );
    scene.add(shell);
    shells.push({ m: shell, vx: Math.sin(active.ang) * 100, vy: 3.6, vz: Math.cos(active.ang) * 100, life: 2.5 });
    if (RF.triggerShake) RF.triggerShake(0.45);
    if (RF.playSfx) RF.playSfx("boom");
  }

  fireBtn.addEventListener("click", fireCannon);

  RF.enterVehicle = function (v) {
    active = v;
    RF.player.visible = false;
    vehicleHud.classList.remove("hidden");
    vehName.textContent = v.name;
    vehHint.textContent = v.type === "plane"
      ? "W/S Thrust · A/D Bank · Space Climb · C Down · E Exit"
      : (v.type === "tank" ? "W/S Drive · A/D Steer · Space Fire · E Exit" : "W/S Drive · A/D Steer · E Exit");
    fireBtn.classList.toggle("hidden", v.type !== "tank");
  };

  RF.exitVehicle = function () {
    if (!active) return;
    const p = active.g.position;
    const ex = p.x + Math.cos(active.ang) * (active.radius + 1.4);
    const ez = p.z - Math.sin(active.ang) * (active.radius + 1.4);
    RF.player.position.set(ex, RF.terrainHeight(ex, ez) + 0.3, ez);
    RF.player.visible = true;
    active.speed = 0;
    active = null;
    vehicleHud.classList.add("hidden");
  };

  RF.getActiveVehicle = () => active;

  RF.updateVehicles = function (dt, keys, touch) {
    for (let i = shells.length - 1; i >= 0; i--) {
      const s = shells[i];
      s.life -= dt;
      s.vy -= 14 * dt;
      s.m.position.x += s.vx * dt;
      s.m.position.y += s.vy * dt;
      s.m.position.z += s.vz * dt;
      const gh = RF.terrainHeight(s.m.position.x, s.m.position.z);
      const hitWall = RF.hitCollider && RF.hitCollider(s.m.position.x, s.m.position.z, 0.5);
      if (s.m.position.y <= gh || hitWall || s.life <= 0) {
        spawnSparks(s.m.position, 16, 0xf97316, 0xfde047);
        if (RF.triggerShake) RF.triggerShake(0.35);
        scene.remove(s.m);
        shells.splice(i, 1);
      }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.life -= dt;
      p.vy -= 26 * dt;
      p.m.position.x += p.vx * dt;
      p.m.position.y += p.vy * dt;
      p.m.position.z += p.vz * dt;
      p.m.scale.setScalar(Math.max(0.01, p.life));
      if (p.life <= 0) { scene.remove(p.m); sparks.splice(i, 1); }
    }

    vehicles.forEach((v) => { if (v.crashCd > 0) v.crashCd -= dt; });
    if (!active) return false;

    const gas = (keys.KeyW || keys.ArrowUp || touch.up ? 1 : 0) - (keys.KeyS || keys.ArrowDown || touch.down ? 1 : 0);
    const steer = (keys.KeyA || keys.ArrowLeft || touch.left ? 1 : 0) - (keys.KeyD || keys.ArrowRight || touch.right ? 1 : 0);

    if (active.type === "plane") {
      if (gas !== 0) active.speed += gas * 34 * dt;
      else active.speed *= Math.max(0, 1 - 0.55 * dt);
      active.speed = Math.max(0, Math.min(active.maxSp, active.speed));
      active.ang += steer * active.turn * dt;
      const lift = (keys.Space ? 1 : 0) - (keys.KeyC || keys.ControlLeft ? 1 : 0);
      active.vy = active.speed > 18 ? lift * 24 : -9;
      const nx = Math.max(-470, Math.min(470, active.g.position.x + Math.sin(active.ang) * active.speed * dt));
      const nz = Math.max(-470, Math.min(470, active.g.position.z + Math.cos(active.ang) * active.speed * dt));
      const gh = RF.terrainHeight(nx, nz) + 1.0;
      const ny = Math.max(gh, Math.min(190, active.g.position.y + active.vy * dt));
      if (ny < gh + 1.5 && ((RF.hitCollider && RF.hitCollider(nx, nz, 3.2)) || hitHouseWall(nx, nz, 2.5))) {
        registerCrash(active, active.speed, active.g.position);
        active.speed *= -0.3;
      } else {
        active.g.position.set(nx, ny, nz);
      }
      active.g.rotation.y = active.ang;
      active.g.rotation.z = steer * 0.3;
      active.g.rotation.x = -lift * 0.14;
      prop.rotation.z += (14 + active.speed * 0.85) * dt;
      speedVal.textContent = Math.round(active.speed * 3.2);
      speedUnit.textContent = Math.round(active.g.position.y) + "m alt";
    } else {
      if (gas !== 0) active.speed += gas * 30 * dt;
      else active.speed *= Math.max(0, 1 - 3.4 * dt);
      active.speed = Math.max(-14, Math.min(active.maxSp, active.speed));
      if (Math.abs(active.speed) > 0.3) {
        active.ang += steer * active.turn * (active.speed >= 0 ? 1 : -1) * dt;
      }

      const oldX = active.g.position.x;
      const oldZ = active.g.position.z;
      const tryX = Math.max(-445, Math.min(445, oldX + Math.sin(active.ang) * active.speed * dt));
      const tryZ = Math.max(-445, Math.min(445, oldZ + Math.cos(active.ang) * active.speed * dt));

      // Check solid buildings, trees, rocks, bridge rails, lamps & houses
      const hitStatic = (RF.hitCollider && RF.hitCollider(tryX, tryZ, active.radius)) || hitHouseWall(tryX, tryZ, active.radius);

      // Check vehicle-to-vehicle collision + push/bounce!
      let hitVeh = null;
      for (let i = 0; i < vehicles.length; i++) {
        const other = vehicles[i];
        if (other === active || other.g.position.y > active.g.position.y + 4) continue;
        const dist = Math.hypot(tryX - other.g.position.x, tryZ - other.g.position.z);
        if (dist < active.radius + other.radius) {
          hitVeh = other;
          break;
        }
      }

      if (hitStatic) {
        const imp = Math.abs(active.speed);
        registerCrash(active, imp, new THREE.Vector3((oldX + tryX) / 2, active.g.position.y + 1.0, (oldZ + tryZ) / 2));
        active.speed *= -0.38;
        // Try sliding along X or Z so player never gets permanently jammed
        const okX = !(RF.hitCollider && RF.hitCollider(tryX, oldZ, active.radius)) && !hitHouseWall(tryX, oldZ, active.radius);
        const okZ = !(RF.hitCollider && RF.hitCollider(oldX, tryZ, active.radius)) && !hitHouseWall(oldX, tryZ, active.radius);
        if (okX) active.g.position.x = tryX;
        else if (okZ) active.g.position.z = tryZ;
      } else if (hitVeh) {
        const imp = Math.abs(active.speed);
        const dx = hitVeh.g.position.x - oldX;
        const dz = hitVeh.g.position.z - oldZ;
        const d = Math.max(0.1, Math.hypot(dx, dz));
        const nx = dx / d, nz = dz / d;
        hitVeh.g.position.x += nx * Math.min(2.2, imp * 0.14);
        hitVeh.g.position.z += nz * Math.min(2.2, imp * 0.14);
        hitVeh.g.position.y = RF.terrainHeight(hitVeh.g.position.x, hitVeh.g.position.z);
        registerCrash(active, imp, new THREE.Vector3((oldX + hitVeh.g.position.x) / 2, active.g.position.y + 1.1, (oldZ + hitVeh.g.position.z) / 2));
        active.speed *= -0.35;
      } else {
        active.g.position.x = tryX;
        active.g.position.z = tryZ;
      }

      active.g.position.y = RF.terrainHeight(active.g.position.x, active.g.position.z);
      active.g.rotation.y = active.ang;
      if (active.type === "ground" && active.id === "bike") {
        active.g.rotation.z = steer * Math.min(0.24, Math.abs(active.speed) * 0.01);
      }
      active.wheels.forEach((w) => (w.rotation.x += active.speed * dt * 2.0));
      if (active.type === "tank" && keys.Space && !active._cd) {
        fireCannon();
        active._cd = 0.55;
      }
      if (active._cd) active._cd = Math.max(0, active._cd - dt);
      speedVal.textContent = Math.round(Math.abs(active.speed) * 3.6);
      speedUnit.textContent = "km/h";
    }

    RF.player.position.copy(active.g.position);
    const sx = RF.getShakeX ? RF.getShakeX() : 0;
    const sy = RF.getShakeY ? RF.getShakeY() : 0;
    RF.camera.position.set(
      active.g.position.x - Math.sin(active.ang) * active.camD + sx,
      active.g.position.y + active.camH + sy,
      active.g.position.z - Math.cos(active.ang) * active.camD
    );
    RF.camera.lookAt(active.g.position.x, active.g.position.y + 1.8, active.g.position.z);
    return true;
  };

  RF.fireTank = fireCannon;
  RF.setProgress(86, "Detailed vehicles + crash physics loaded...");
})();