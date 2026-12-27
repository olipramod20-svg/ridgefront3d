(function () {
  "use strict";
  const RF = window.RF;
  if (!RF) return;
  const { scene, mat, box, npcs } = RF;

  const dlgBox = document.getElementById("dialogueBox");
  const dlgName = document.getElementById("dlgName");
  const dlgText = document.getElementById("dlgText");
  const dlgClose = document.getElementById("dlgClose");
  dlgClose.addEventListener("click", () => dlgBox.classList.add("hidden"));

  // Zero-dependency Web Audio SFX
  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  }
  RF.playSfx = function (type) {
    try {
      ensureAudio();
      if (!audioCtx) return;
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      if (type === "boom") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(115, now);
        osc.frequency.exponentialRampToValueAtTime(28, now + 0.35);
        gain.gain.setValueAtTime(0.28, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        osc.start(now); osc.stop(now + 0.4);
      } else if (type === "chime") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(780, now + 0.14);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.start(now); osc.stop(now + 0.2);
      }
    } catch (_) {}
  };

  function makeHuman(x, z, role, line, shirtColor, isKid, roamRadius) {
    const scale = isKid ? 0.72 : 1.0;
    const g = new THREE.Group();
    g.position.set(x, RF.terrainHeight(x, z), z);
    g.scale.setScalar(scale);

    box(0.85, 1.15, 0.48, mat(shirtColor, 0.75), 0, 1.38, 0, g);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 10), mat(0xf1c27d, 0.8));
    head.position.y = 2.32;
    g.add(head);
    const legL = box(0.3, 0.82, 0.3, mat(0x1e293b), -0.2, 0.41, 0, g);
    const legR = box(0.3, 0.82, 0.3, mat(0x1e293b), 0.2, 0.41, 0, g);
    scene.add(g);

    npcs.push({
      g, legL, legR, role, line,
      homeX: x, homeZ: z,
      radius: roamRadius,
      angle: Math.random() * Math.PI * 2,
      speed: isKid ? 2.6 : 1.2 + Math.random() * 0.6,
      phase: Math.random() * 6
    });
  }

  // Metro City Humans
  makeHuman(-202, 14, "City Guide", "Welcome to Metro City! Drive east through Summit Pass to reach Harbor City.", 0x0284c7, false, 8);
  makeHuman(-235, -14, "Business Citizen", "The skyline glows beautifully at Sunset and Night — tap Sunset to check it out!", 0x64748b, false, 14);
  makeHuman(-210, -28, "Street Runner", "Race the green Street Bike south to the Old Village!", 0xe11d48, false, 16);

  // Harbor City Humans
  makeHuman(228, 12, "Harbor Worker", "Walk out onto the wooden pier to see the lighthouse beacon!", 0x0891b2, false, 10);
  makeHuman(268, -14, "Architect", "Behind me is the Grand Exhibition Hall — our east city landmark!", 0x4f46e5, false, 12);

  // Old Heritage Village Humans (Elder + Playing Kids!)
  makeHuman(-220, 224, "Village Elder", "Step into any of our 6 two-story houses, climb the stairs, or tap Sleep to rest.", 0x92400e, false, 5);
  makeHuman(-212, 244, "Playing Kid", "Tag! You're it! We run circles around the village well all day!", 0xf59e0b, true, 12);
  makeHuman(-228, 248, "Playing Kid", "Have you checked out the red house stairs? You can sleep upstairs too!", 0x10b981, true, 14);

  // Airfield & Military Base Humans
  makeHuman(176, -246, "Sky Pilot", "Walk to the plane on the runway, hop in, press W for speed and Space to fly!", 0x1d4ed8, false, 5);
  makeHuman(232, -204, "Tank Mechanic", "The Armored Tank is fueled up! Hop in and press FIRE to launch a shell.", 0x3f6212, false, 5);

  RF.showDialogue = function (npc) {
    dlgName.textContent = npc.role;
    dlgText.textContent = npc.line;
    dlgBox.classList.remove("hidden");
    RF.playSfx("chime");
  };

  RF.updateNPCs = function (dt, now) {
    for (let i = 0; i < npcs.length; i++) {
      const n = npcs[i];
      n.angle += (n.speed / Math.max(4, n.radius)) * dt;
      const nx = n.homeX + Math.cos(n.angle) * n.radius;
      const nz = n.homeZ + Math.sin(n.angle) * n.radius;
      const dx = nx - n.g.position.x;
      const dz = nz - n.g.position.z;
      n.g.position.x = nx;
      n.g.position.z = nz;
      n.g.position.y = RF.terrainHeight(nx, nz);
      n.g.rotation.y = Math.atan2(dx, dz);
      const swing = Math.sin(now * 0.008 + n.phase) * 0.5;
      n.legL.rotation.x = swing;
      n.legR.rotation.x = -swing;
    }
  };

  RF.setProgress(94, "Citizens, villagers & pilots arriving...");
})();