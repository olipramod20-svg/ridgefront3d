(function () {
  "use strict";
  const RF = window.RF;
  if (!RF) return;
  const { scene, mat, box, vehicles } = RF;

  const vehicleHud = document.getElementById("vehicleHud");
  const speedVal = document.getElementById("speedVal");
  const speedUnit = document.getElementById("speedUnit");
  const vehName = document.getElementById("vehName");
  const vehHint = document.getElementById("vehHint");
  const fireBtn = document.getElementById("fireBtn");

  function makeWheel(x, y, z, r, p) {
    const w = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, 0.42, 12),
      mat(0x111827, 0.9)
    );
    w.rotation.z = Math.PI / 2;
    w.position.set(x, y, z);
    w.castShadow = true;
    p.add(w);
    return w;
  }

  // 1. Red Sports Car (Metro City)
  const carG = new THREE.Group();
  carG.position.set(-185, 0, 18);
  box(2.3, 0.78, 4.9, mat(0xdc2626, 0.35), 0, 0.85, 0, carG);
  box(1.95, 0.7, 2.3, mat(0x0f172a, 0.25), 0, 1.52, -0.25, carG);
  box(2.3, 0.16, 0.55, mat(0x991b1b, 0.4), 0, 1.48, -2.25, carG); // spoiler
  const hlMat = mat(0xfef9c3, 0.2, 0xfde047);
  box(0.45, 0.24, 0.14, hlMat, -0.72, 0.9, 2.46, carG);
  box(0.45, 0.24, 0.14, hlMat, 0.72, 0.9, 2.46, carG);
  const carWheels = [
    makeWheel(-1.18, 0.45, 1.55, 0.45, carG),
    makeWheel(1.18, 0.45, 1.55, 0.45, carG),
    makeWheel(-1.18, 0.45, -1.55, 0.45, carG),
    makeWheel(1.18, 0.45, -1.55, 0.45, carG)
  ];
  scene.add(carG);
  vehicles.push({ id: "car", name: "Sports Car", type: "ground", g: carG, wheels: carWheels, ang: Math.PI / 2, speed: 0, maxSp: 46, turn: 2.1, camD: 11, camH: 4.6, color: "#dc2626" });

  // 2. Green Street Bike (Metro City)
  const bikeG = new THREE.Group();
  bikeG.position.set(-192, 0, 24);
  box(0.46, 0.62, 2.1, mat(0x16a34a, 0.4), 0, 0.75, 0, bikeG);
  box(1.05, 0.14, 0.18, mat(0x334155, 0.5), 0, 1.24, 0.72, bikeG);
  box(0.3, 0.24, 0.14, hlMat, 0, 0.95, 1.08, bikeG);
  const bikeWheels = [
    makeWheel(0, 0.38, 0.9, 0.38, bikeG),
    makeWheel(0, 0.38, -0.9, 0.38, bikeG)
  ];
  scene.add(bikeG);
  vehicles.push({ id: "bike", name: "Street Bike", type: "ground", g: bikeG, wheels: bikeWheels, ang: Math.PI / 2, speed: 0, maxSp: 54, turn: 2.8, camD: 8.5, camH: 3.6, color: "#16a34a" });

  // 3. Armored Tank (North-East Military Base)
  const tankG = new THREE.Group();
  tankG.position.set(225, 0, -210);
  box(3.8, 1.3, 5.8, mat(0x4d7c0f, 0.85), 0, 0.95, 0, tankG);
  box(0.8, 1.0, 6.2, mat(0x1f2937, 0.95), -1.85, 0.58, 0, tankG);
  box(0.8, 1.0, 6.2, mat(0x1f2937, 0.95), 1.85, 0.58, 0, tankG);
  const turret = new THREE.Group();
  turret.position.set(0, 1.9, 0);
  box(2.5, 1.05, 2.8, mat(0x3f6212, 0.82), 0, 0, 0, turret);
  box(0.38, 0.38, 4.6, mat(0x1e293b, 0.6), 0, 0.12, 2.9, turret);
  tankG.add(turret);
  scene.add(tankG);
  vehicles.push({ id: "tank", name: "Armored Tank", type: "tank", g: tankG, turret, wheels: [], ang: Math.PI, speed: 0, maxSp: 22, turn: 1.5, camD: 14, camH: 6.2, color: "#4d7c0f" });

  // 4. Flyable SkyProp Airplane (North-East Airfield Runway)
  const planeG = new THREE.Group();
  planeG.position.set(165, 0.9, -235);
  box(1.9, 1.6, 8.8, mat(0xf1f5f9, 0.45), 0, 0.8, 0, planeG);
  box(12.6, 0.28, 2.1, mat(0x0284c7, 0.45), 0, 1.0, 0.5, planeG); // main wings
  box(4.6, 0.22, 1.2, mat(0x0284c7, 0.45), 0, 1.2, -3.7, planeG); // tail plane
  box(0.28, 2.2, 1.4, mat(0xdc2626, 0.45), 0, 2.1, -3.7, planeG);  // tail fin
  const prop = box(3.4, 0.24, 0.16, mat(0x1e293b, 0.5), 0, 0.8, 4.6, planeG);
  scene.add(planeG);
  vehicles.push({ id: "plane", name: "SkyProp Plane", type: "plane", g: planeG, prop, wheels: [], ang: Math.PI / 2, speed: 0, vy: 0, maxSp: 85, turn: 1.4, camD: 18, camH: 6.8, color: "#e2e8f0" });

  // Tank projectiles & explosion particles
  const shells = [];
  const sparks = [];
  let active = null;

  function fireCannon() {
    if (!active || active.type !== "tank") return;
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 8, 8),
      mat(0xfbbf24, 0.2, 0xf97316)
    );
    shell.position.set(
      active.g.position.x + Math.sin(active.ang) * 5.2,
      active.g.position.y + 2.1,
      active.g.position.z + Math.cos(active.ang) * 5.2
    );
    scene.add(shell);
    shells.push({ m: shell, vx: Math.sin(active.ang) * 95, vy: 3.5, vz: Math.cos(active.ang) * 95, life: 2.4 });
    RF.playSfx && RF.playSfx("boom");
  }

  function explode(pos) {
    for (let i = 0; i < 14; i++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), mat(i % 2 ? 0xf97316 : 0xfde047, 0.3, 0xf97316));
      sp.position.copy(pos);
      scene.add(sp);
      sparks.push({
        m: sp,
        vx: (Math.random() - 0.5) * 26,
        vy: Math.random() * 18 + 4,
        vz: (Math.random() - 0.5) * 26,
        life: 0.9
      });
    }
  }

  fireBtn.addEventListener("click", fireCannon);

  RF.enterVehicle = function (v) {
    active = v;
    RF.player.visible = false;
    vehicleHud.classList.remove("hidden");
    vehName.textContent = v.name;
    vehHint.textContent = v.type === "plane" ? "W/S Thrust · A/D Bank · Space Climb · C Down · E Exit" : (v.type === "tank" ? "W/S Drive · A/D Steer · Space Fire · E Exit" : "W/S Drive · A/D Steer · E Exit");
    fireBtn.classList.toggle("hidden", v.type !== "tank");
  };

  RF.exitVehicle = function () {
    if (!active) return;
    const p = active.g.position;
    RF.player.position.set(p.x + Math.cos(active.ang) * 3.2, RF.terrainHeight(p.x + 3.2, p.z) + 0.5, p.z - Math.sin(active.ang) * 3.2);
    RF.player.visible = true;
    active.speed = 0;
    active = null;
    vehicleHud.classList.add("hidden");
  };

  RF.getActiveVehicle = () => active;

  RF.updateVehicles = function (dt, keys, touch) {
    // Update shells & explosion sparks even after exiting tank
    for (let i = shells.length - 1; i >= 0; i--) {
      const s = shells[i];
      s.life -= dt;
      s.vy -= 14 * dt;
      s.m.position.x += s.vx * dt;
      s.m.position.y += s.vy * dt;
      s.m.position.z += s.vz * dt;
      const gh = RF.terrainHeight(s.m.position.x, s.m.position.z);
      if (s.m.position.y <= gh || s.life <= 0) {
        explode(s.m.position);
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

    if (!active) return false;

    const gas = (keys.KeyW || keys.ArrowUp || touch.up ? 1 : 0) - (keys.KeyS || keys.ArrowDown || touch.down ? 1 : 0);
    const steer = (keys.KeyA || keys.ArrowLeft || touch.left ? 1 : 0) - (keys.KeyD || keys.ArrowRight || touch.right ? 1 : 0);

    if (active.type === "plane") {
      if (gas !== 0) active.speed += gas * 32 * dt;
      else active.speed *= Math.max(0, 1 - 0.6 * dt);
      active.speed = Math.max(0, Math.min(active.maxSp, active.speed));
      active.ang += steer * active.turn * dt;
      const lift = (keys.Space ? 1 : 0) - (keys.KeyC || keys.ControlLeft ? 1 : 0);
      if (active.speed > 18) active.vy = lift * 22;
      else active.vy = -8;
      active.g.position.x = Math.max(-460, Math.min(460, active.g.position.x + Math.sin(active.ang) * active.speed * dt));
      active.g.position.z = Math.max(-460, Math.min(460, active.g.position.z + Math.cos(active.ang) * active.speed * dt));
      const gh = RF.terrainHeight(active.g.position.x, active.g.position.z) + 0.9;
      active.g.position.y = Math.max(gh, Math.min(180, active.g.position.y + active.vy * dt));
      active.g.rotation.y = active.ang;
      active.g.rotation.z = steer * 0.28;
      active.g.rotation.x = -lift * 0.14;
      active.prop.rotation.z += (12 + active.speed * 0.8) * dt;
      speedVal.textContent = Math.round(active.speed * 3.2);
      speedUnit.textContent = Math.round(active.g.position.y) + "m alt";
    } else {
      if (gas !== 0) active.speed += gas * 28 * dt;
      else active.speed *= Math.max(0, 1 - 3.2 * dt);
      active.speed = Math.max(-14, Math.min(active.maxSp, active.speed));
      if (Math.abs(active.speed) > 0.3) {
        active.ang += steer * active.turn * (active.speed >= 0 ? 1 : -1) * dt;
      }
      const nx = Math.max(-440, Math.min(440, active.g.position.x + Math.sin(active.ang) * active.speed * dt));
      const nz = Math.max(-440, Math.min(440, active.g.position.z + Math.cos(active.ang) * active.speed * dt));
      active.g.position.x = nx;
      active.g.position.z = nz;
      active.g.position.y = RF.terrainHeight(nx, nz);
      active.g.rotation.y = active.ang;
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
    RF.camera.position.set(
      active.g.position.x - Math.sin(active.ang) * active.camD,
      active.g.position.y + active.camH,
      active.g.position.z - Math.cos(active.ang) * active.camD
    );
    RF.camera.lookAt(active.g.position.x, active.g.position.y + 1.8, active.g.position.z);
    return true;
  };

  RF.fireTank = fireCannon;
  RF.setProgress(86, "Sports Car, Bike, Tank & Airplane parked...");
})();