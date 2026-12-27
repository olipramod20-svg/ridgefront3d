// ============================================================================
// Ridgefront 3D — js/npcs.js (Part 3B of 4: Articulated Realistic Human NPCs
// Across All 3 Cities & Village + Web Audio SFX Engine for Crashes & Blasts!)
// ============================================================================
(function () {
  'use strict';

  const RF = window.RF = window.RF || {};
  const scene = RF.scene;
  RF.npcs = [];

  function surfaceY(x, z) {
    return (RF.getSurfaceY ? RF.getSurfaceY(x, z) : (RF.baseTerrainY ? RF.baseTerrainY(x, z) : 0.6));
  }

  // --------------------------------------------------------------------------
  // 1. WEB AUDIO SFX ENGINE (Crash Thud, Metal Scrape, Massive Car Blast!)
  // --------------------------------------------------------------------------
  let _audioCtx = null;
  function getAudio() {
    if (!_audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) _audioCtx = new AC();
    }
    if (_audioCtx && _audioCtx.state === 'suspended') {
      _audioCtx.resume().catch(function () {});
    }
    return _audioCtx;
  }

  RF.sfx = {
    chime: function () {
      const ctx = getAudio(); if (!ctx) return;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(620, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(920, ctx.currentTime + 0.12);
      g.gain.setValueAtTime(0.08, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.26);
    },
    thud: function (intensity) {
      const ctx = getAudio(); if (!ctx) return;
      const amp = Math.min(0.28, Math.max(0.04, (intensity || 0.5) * 0.22));
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(115, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(32, ctx.currentTime + 0.18);
      g.gain.setValueAtTime(amp, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.23);
    },
    boom: function () {
      const ctx = getAudio(); if (!ctx) return;
      const dur = 0.95;
      // Low sub boom
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(95, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(18, ctx.currentTime + 0.75);
      og.gain.setValueAtTime(0.32, ctx.currentTime);
      og.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.85);
      o.connect(og); og.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.86);

      // Filtered noise explosion burst
      const bufLen = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufLen, 1.8);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1100, ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + dur);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.38, ctx.currentTime);
      ng.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      noise.connect(filter); filter.connect(ng); ng.connect(ctx.destination);
      noise.start();
    },
  };

  // --------------------------------------------------------------------------
  // 2. ARTICULATED REALISTIC HUMAN BUILDER (Shared by NPCs & optional player)
  // --------------------------------------------------------------------------
  RF.createHumanModel = function (opts) {
    opts = opts || {};
    const skinMat = new THREE.MeshStandardMaterial({ color: opts.skin || 0xd6a37c, roughness: 0.75 });
    const hairMat = new THREE.MeshStandardMaterial({ color: opts.hair || 0x261a12, roughness: 0.88 });
    const jacketMat = new THREE.MeshStandardMaterial({ color: opts.jacket || 0x2d5e8a, roughness: 0.72 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: opts.pants || 0x242a33, roughness: 0.85 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: opts.shoes || 0x1a1a1c, roughness: 0.65 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x121417 });
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1d, roughness: 0.7 });

    const root = new THREE.Group();

    // Hips / pelvis
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.28), pantsMat);
    pelvis.position.y = 0.88;
    root.add(pelvis);

    // Belt + buckle
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.3), beltMat);
    belt.position.y = 0.96;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.065, 0.31), new THREE.MeshStandardMaterial({ color: 0xd9b24a, metalness: 0.8 }));
    buckle.position.y = 0.96;
    root.add(belt, buckle);

    // Torso / Jacket
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.56, 0.28), jacketMat);
    torso.position.y = 1.25;
    torso.castShadow = true;
    root.add(torso);

    // Optional shirt stripe / safety vest detail
    if (opts.vest) {
      const vest = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.34, 0.3), new THREE.MeshStandardMaterial({ color: 0xf47b20, roughness: 0.6 }));
      vest.position.y = 1.22;
      root.add(vest);
    }

    // Neck + sculpted head
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 0.12, 8), skinMat);
    neck.position.y = 1.56;
    root.add(neck);

    const headGroup = new THREE.Group();
    headGroup.position.y = 1.72;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), skinMat);
    head.scale.set(0.92, 1.05, 0.96);
    head.castShadow = true;
    headGroup.add(head);

    // Ears
    const earL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), skinMat);
    earL.position.set(-0.175, 0.0, 0);
    const earR = earL.clone(); earR.position.x = 0.175;
    headGroup.add(earL, earR);

    // Nose
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.06), skinMat);
    nose.position.set(0, -0.02, 0.185);
    headGroup.add(nose);

    // Eyes + brows
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), eyeMat);
    eyeL.position.set(-0.065, 0.03, 0.165);
    const eyeR = eyeL.clone(); eyeR.position.x = 0.065;
    const browL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.016, 0.02), hairMat);
    browL.position.set(-0.065, 0.075, 0.165);
    const browR = browL.clone(); browR.position.x = 0.065;
    headGroup.add(eyeL, eyeR, browL, browR);

    // Hair / Hardhat / Cap
    if (opts.hat === 'hardhat') {
      const hat = new THREE.Mesh(
        new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
        new THREE.MeshStandardMaterial({ color: 0xf2c138, roughness: 0.35 })
      );
      hat.position.y = 0.03;
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 12), new THREE.MeshStandardMaterial({ color: 0xf2c138 }));
      brim.position.set(0, 0.035, 0.04);
      headGroup.add(hat, brim);
    } else if (opts.hat === 'cap') {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
        jacketMat
      );
      cap.position.y = 0.03;
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.18), jacketMat);
      visor.position.set(0, 0.03, 0.16);
      headGroup.add(cap, visor);
    } else {
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
        hairMat
      );
      hair.position.set(0, 0.03, -0.02);
      headGroup.add(hair);
    }
    root.add(headGroup);

    // Jointed Arms + Hands
    function makeArm(side) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.32, 1.48, 0);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.068, 0.52, 8), jacketMat);
      upper.position.y = -0.26;
      upper.castShadow = true;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.062, 6, 6), skinMat);
      hand.position.y = -0.55;
      pivot.add(upper, hand);
      return pivot;
    }
    const leftArm = makeArm(-1);
    const rightArm = makeArm(1);
    root.add(leftArm, rightArm);

    // Jointed Legs + Boots
    function makeLeg(side) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.135, 0.84, 0);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.72, 8), pantsMat);
      leg.position.y = -0.36;
      leg.castShadow = true;
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.28), shoeMat);
      boot.position.set(0, -0.76, 0.05);
      pivot.add(leg, boot);
      return pivot;
    }
    const leftLeg = makeLeg(-1);
    const rightLeg = makeLeg(1);
    root.add(leftLeg, rightLeg);

    return {
      group: root,
      head: headGroup,
      torso: torso,
      leftArm: leftArm,
      rightArm: rightArm,
      leftLeg: leftLeg,
      rightLeg: rightLeg,
    };
  };

  // --------------------------------------------------------------------------
  // 3. SPAWN 14 LIVELY NPCs ACROSS ALL 3 CITIES, FACTORIES & VILLAGE
  // --------------------------------------------------------------------------
  const npcSpecs = [
    { name: 'Ramesh', role: 'Steel Worker', x: -230, z: 58, r: 10, jacket: 0x3b4d5e, vest: true, hat: 'hardhat', line: 'Welcome to Ridgefront Steel! Mind the sparks.' },
    { name: 'Maya', role: 'Metro Guide', x: -145, z: -18, r: 12, jacket: 0xb8324c, hair: 0x1a1412, line: 'Try the new North Bay Long Cable-Stayed Bridge!' },
    { name: 'Arjun', role: 'Basketballer', x: -176, z: 72, r: 7, jacket: 0xe67e22, hat: 'cap', line: 'Shooting hoops at Metro Court! Want a game?' },
    { name: 'Sita', role: 'Garden Visitor', x: -242, z: -48, r: 8, jacket: 0x2ecc71, hair: 0x2d1b12, line: 'This side garden is the quietest spot in Metro City.' },
    { name: 'Capt. Bikram', role: 'Harbor Master', x: 88, z: 52, r: 7, jacket: 0x1d3f66, hat: 'cap', line: 'Harbor Cargo Works ships freight across the whole bay.' },
    { name: 'Kiran', role: 'Striker', x: 212, z: 66, r: 11, jacket: 0x2980b9, line: 'Harbor Football Stadium is ready for kickoff!' },
    { name: 'Nisha', role: 'Harbor Local', x: 158, z: 66, r: 7, jacket: 0x9b59b6, line: 'Watch the fountain jets sparkle in the sun!' },
    { name: 'Dev', role: 'Cargo Engineer', x: 234, z: -32, r: 8, jacket: 0x455a64, vest: true, hat: 'hardhat', line: 'Keep your car under 9 crashes or it will blast!' },
    { name: 'Elena', role: 'Crestview Host', x: -168, z: -244, r: 11, jacket: 0x16a085, line: 'Welcome to Crestview Bay — our brand-new 3rd city!' },
    { name: 'Tenzin', role: 'Auto Tech', x: -180, z: -286, r: 9, jacket: 0x2c3e50, vest: true, hat: 'hardhat', line: 'Apex Motors builds the fastest rides in the valley.' },
    { name: 'Priya', role: 'Textile Lead', x: -242, z: -286, r: 8, jacket: 0xc2185b, vest: true, hat: 'hardhat', line: 'Skyline Textiles keeps the northern district buzzing.' },
    { name: 'Baje', role: 'Village Elder', x: -172, z: 182, r: 6, jacket: 0x7f5539, line: 'Heritage Village houses are open — step right through the doors!' },
    { name: 'Gita', role: 'Market Seller', x: -160, z: 181, r: 5, jacket: 0xd35400, line: 'Fresh harvest straight from our village garden!' },
    { name: 'Suman', role: 'Farmer', x: -210, z: 190, r: 6, jacket: 0x4a7c59, hat: 'cap', line: 'Take the South Arch Bridge if you are headed to the airfield.' },
  ];

  npcSpecs.forEach(function (spec, idx) {
    const model = RF.createHumanModel({
      jacket: spec.jacket,
      hair: spec.hair,
      vest: spec.vest,
      hat: spec.hat,
    });
    const y = surfaceY(spec.x, spec.z);
    model.group.position.set(spec.x, y, spec.z);
    scene.add(model.group);

    RF.npcs.push({
      name: spec.name,
      role: spec.role,
      line: spec.line,
      homeX: spec.x,
      homeZ: spec.z,
      x: spec.x,
      z: spec.z,
      radius: spec.r || 8,
      targetX: spec.x,
      targetZ: spec.z,
      waitTimer: 0.5 + (idx % 4),
      speed: 1.8 + (idx % 3) * 0.45,
      walkPhase: idx * 1.1,
      model: model,
      mesh: model.group,
    });
  });

  // --------------------------------------------------------------------------
  // 4. PER-FRAME NPC WALKING, STRIDE & BREATHING ANIMATION
  // --------------------------------------------------------------------------
  RF.updateNPCs = function (dt) {
    const d = Math.min(0.05, dt || 0.016);
    for (let i = 0; i < RF.npcs.length; i++) {
      const n = RF.npcs[i];
      if (n.waitTimer > 0) {
        n.waitTimer -= d;
        n.walkPhase += d * 1.8;
        // Gentle idle breathing
        n.model.leftArm.rotation.x *= 0.85;
        n.model.rightArm.rotation.x *= 0.85;
        n.model.leftLeg.rotation.x *= 0.85;
        n.model.rightLeg.rotation.x *= 0.85;
        n.model.head.rotation.y = Math.sin(n.walkPhase * 0.5) * 0.2;
        if (n.waitTimer <= 0) {
          const ang = Math.random() * Math.PI * 2;
          const dist = Math.random() * n.radius;
          n.targetX = n.homeX + Math.cos(ang) * dist;
          n.targetZ = n.homeZ + Math.sin(ang) * dist;
        }
        continue;
      }

      const dx = n.targetX - n.x;
      const dz = n.targetZ - n.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.6) {
        n.waitTimer = 1.6 + Math.random() * 2.8;
        continue;
      }

      const stepX = (dx / dist) * n.speed * d;
      const stepZ = (dz / dist) * n.speed * d;
      const nx = n.x + stepX;
      const nz = n.z + stepZ;

      // Keep NPCs from clipping into solid walls/trees
      if (!RF.hitCollider || !RF.hitCollider(nx, nz, 0.32, surfaceY(nx, nz), 1.8)) {
        n.x = nx;
        n.z = nz;
      } else {
        n.waitTimer = 0.8;
      }

      n.model.group.position.set(n.x, surfaceY(n.x, n.z), n.z);
      n.model.group.rotation.y = Math.atan2(dx, dz);

      n.walkPhase += d * 6.8;
      const swing = Math.sin(n.walkPhase) * 0.45;
      n.model.leftArm.rotation.x = swing;
      n.model.rightArm.rotation.x = -swing;
      n.model.leftLeg.rotation.x = -swing;
      n.model.rightLeg.rotation.x = swing;
    }
  };

  console.log('[Ridgefront 3D] Part 3B npcs.js loaded — articulated NPCs:', RF.npcs.length);
})();