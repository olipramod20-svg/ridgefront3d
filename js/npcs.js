/* ============================================================================
 * RIDGEFRONT 3D — js/npcs.js (REALISM-V6-P1-FIX2)
 * Realistic non-anime humans, procedural face/fabric textures, live blinking,
 * 20 grounded NPCs (incl. Army Base crew & auto-saluting gate guards),
 * soaring birds, Flower Garden pollen, Web Audio RF.sfx, and FULL
 * compatibility aliases (mesh / group / obj / pos) on BOTH RF.createHumanModel
 * and every RF.npcs entry right at spawn time.
 * ============================================================================ */
(function () {
  'use strict';

  const RF = (window.RF = window.RF || {});
  RF.NPC_BUILD = 'REALISM-V6-P1-FIX2';
  RF.npcs = RF.npcs || [];

  // --------------------------------------------------------------------------
  // 1. SAFE HELPERS & COLOR NORMALIZATION
  // --------------------------------------------------------------------------
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function normalizeHex(hex, fallback) {
    const fb = fallback || '#c89b7b';
    if (hex == null) return fb;
    if (typeof hex === 'number' && isFinite(hex)) {
      return '#' + (Math.floor(Math.max(0, Math.min(0xffffff, hex)))).toString(16).padStart(6, '0');
    }
    if (typeof hex === 'object') {
      if (typeof hex.getHexString === 'function') return '#' + hex.getHexString();
      if (typeof hex.r === 'number' && typeof hex.g === 'number' && typeof hex.b === 'number') {
        const rr = Math.round(clamp(hex.r, 0, 1) * 255).toString(16).padStart(2, '0');
        const gg = Math.round(clamp(hex.g, 0, 1) * 255).toString(16).padStart(2, '0');
        const bb = Math.round(clamp(hex.b, 0, 1) * 255).toString(16).padStart(2, '0');
        return '#' + rr + gg + bb;
      }
      return fb;
    }
    const s = String(hex).trim();
    if (!s) return fb;
    if (s.startsWith('#')) {
      const h = s.slice(1);
      if (h.length === 3) return '#' + h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      if (h.length === 6 && /^[0-9a-fA-F]{6}$/.test(h)) return '#' + h;
      return fb;
    }
    if (/^0x[0-9a-fA-F]{1,6}$/i.test(s)) return '#' + s.slice(2).padStart(6, '0');
    const rgb = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgb) {
      const toH = (n) => clamp(parseInt(n, 10) || 0, 0, 255).toString(16).padStart(2, '0');
      return '#' + toH(rgb[1]) + toH(rgb[2]) + toH(rgb[3]);
    }
    if (/^[0-9a-fA-F]{6}$/.test(s)) return '#' + s;
    return fb;
  }

  function hexToRgb(hex, fallback) {
    const clean = normalizeHex(hex, fallback).slice(1);
    const n = parseInt(clean, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function shadeHex(hex, factor) {
    const c = hexToRgb(hex, '#888888');
    const rr = clamp(Math.round(c.r * factor), 0, 255).toString(16).padStart(2, '0');
    const gg = clamp(Math.round(c.g * factor), 0, 255).toString(16).padStart(2, '0');
    const bb = clamp(Math.round(c.b * factor), 0, 255).toString(16).padStart(2, '0');
    return '#' + rr + gg + bb;
  }

  function createRng(seed) {
    let s = (seed >>> 0) || 1;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function safeSurfaceY(x, z) {
    try {
      if (typeof RF.getSurfaceY === 'function') {
        const y = RF.getSurfaceY(x, z);
        if (typeof y === 'number' && isFinite(y)) return y;
      }
      if (typeof RF.baseTerrainY === 'function') {
        const y = RF.baseTerrainY(x, z);
        if (typeof y === 'number' && isFinite(y)) return y;
      }
    } catch (_) {}
    return 0.82;
  }

  function getPlayerPos() {
    try {
      if (RF.player && RF.player.position) return RF.player.position;
      if (RF.player && RF.player.group && RF.player.group.position) return RF.player.group.position;
      if (RF.player && RF.player.mesh && RF.player.mesh.position) return RF.player.mesh.position;
      if (RF.camera && RF.camera.position) return RF.camera.position;
    } catch (_) {}
    return null;
  }

  function ensureAlias(obj, mesh) {
    if (!obj || !mesh) return obj;
    obj.mesh = mesh;
    obj.group = mesh;
    obj.obj = mesh;
    if (mesh.position) obj.pos = mesh.position;
    return obj;
  }

  // --------------------------------------------------------------------------
  // 2. WEB AUDIO SFX (RF.sfx)
  // --------------------------------------------------------------------------
  let audioCtx = null;
  function getAudio() {
    if (audioCtx) return audioCtx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { audioCtx = new AC(); } catch (_) { return null; }
    return audioCtx;
  }
  function tone(freq, dur, type, vol, endFreq) {
    const ctx = getAudio();
    if (!ctx || ctx.state === 'suspended') return;
    try {
      const t = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
      g.gain.setValueAtTime(vol || 0.06, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch (_) {}
  }
  RF.sfx = Object.assign(RF.sfx || {}, {
    chime: () => { tone(523, 0.14, 'triangle', 0.05, 659); setTimeout(() => tone(784, 0.18, 'triangle', 0.04), 70); },
    thud: () => tone(110, 0.16, 'triangle', 0.09, 42),
    boom: () => tone(95, 0.48, 'sawtooth', 0.12, 26),
    step: () => tone(140, 0.05, 'triangle', 0.025, 70),
    gateBeep: () => { tone(880, 0.09, 'square', 0.03); setTimeout(() => tone(1046, 0.09, 'square', 0.025), 95); },
    radioClick: () => tone(1800, 0.03, 'square', 0.025, 600),
    salute: () => { tone(440, 0.09, 'triangle', 0.04, 554); setTimeout(() => tone(659, 0.14, 'triangle', 0.04), 90); },
    horn: () => { tone(330, 0.26, 'sawtooth', 0.055, 326); tone(415, 0.26, 'sawtooth', 0.045, 410); },
    chirp: () => tone(1650, 0.07, 'sine', 0.02, 2400),
  });

  // --------------------------------------------------------------------------
  // 3. PROCEDURAL TEXTURES & GEOMETRY CACHE
  // --------------------------------------------------------------------------
  const geoCache = new Map();
  const texCache = new Map();
  function getGeo(key, fn) {
    if (!geoCache.has(key)) geoCache.set(key, fn());
    return geoCache.get(key);
  }

  function createFaceTexture(skinHex, eyeHex, blink, facialHair, seed) {
    const key = `face_${skinHex}_${eyeHex}_${blink ? 1 : 0}_${facialHair ? 1 : 0}_${seed % 7}`;
    if (texCache.has(key)) return texCache.get(key);
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    const base = normalizeHex(skinHex, '#c89b7b');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    const rng = createRng(seed || 11);
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(90,50,30,0.035)';
      ctx.fillRect(rng() * 256, rng() * 256, 3 + rng() * 5, 3 + rng() * 5);
    }
    // Soft nose bridge & cheek shading
    ctx.fillStyle = shadeHex(base, 0.88);
    ctx.globalAlpha = 0.22;
    ctx.fillRect(120, 108, 16, 46);
    ctx.globalAlpha = 0.14;
    ctx.beginPath(); ctx.ellipse(82, 146, 20, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(174, 146, 20, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    // Eyebrows
    ctx.strokeStyle = '#2d221c';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(78, 92); ctx.lineTo(110, 90); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(146, 90); ctx.lineTo(178, 92); ctx.stroke();
    // Realistic eyes (non-anime proportions)
    const drawEye = (ex, ey) => {
      if (blink) {
        ctx.strokeStyle = '#2e2018'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(ex - 14, ey); ctx.lineTo(ex + 14, ey + 1); ctx.stroke();
        return;
      }
      ctx.fillStyle = '#f3f1ed';
      ctx.beginPath(); ctx.ellipse(ex, ey, 14, 7.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.ellipse(ex, ey, 14, 7.5, 0, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = normalizeHex(eyeHex, '#3b2b20');
      ctx.beginPath(); ctx.arc(ex, ey, 6.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0c0d10';
      ctx.beginPath(); ctx.arc(ex, ey, 3.0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath(); ctx.arc(ex - 2, ey - 2, 1.4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#2b1d16'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(ex, ey, 14, 7.5, 0, Math.PI, Math.PI * 2); ctx.stroke();
    };
    drawEye(95, 112);
    drawEye(161, 112);
    // Mouth
    ctx.fillStyle = shadeHex(base, 0.72);
    ctx.beginPath(); ctx.ellipse(128, 178, 18, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = shadeHex(base, 0.56); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(110, 178); ctx.lineTo(146, 178); ctx.stroke();
    if (facialHair) {
      ctx.fillStyle = 'rgba(38,28,22,0.42)';
      ctx.beginPath(); ctx.ellipse(128, 198, 34, 18, 0, 0, Math.PI * 2); ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    texCache.set(key, tex);
    return tex;
  }

  function createFabricTexture(colorHex, pattern, seed) {
    const base = normalizeHex(colorHex, '#334155');
    const key = `fab_${base}_${pattern || 'plain'}_${seed % 5}`;
    if (texCache.has(key)) return texCache.get(key);
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 128, 128);
    const rng = createRng(seed || 29);
    if (pattern === 'camo') {
      const cols = ['#4b5740', '#636e50', '#333b2b', '#7b7459'];
      for (let i = 0; i < 36; i++) {
        ctx.fillStyle = cols[i % cols.length];
        ctx.beginPath(); ctx.ellipse(rng() * 128, rng() * 128, 10 + rng() * 16, 6 + rng() * 10, rng() * 3, 0, Math.PI * 2); ctx.fill();
      }
    } else if (pattern === 'hivis') {
      ctx.fillStyle = '#d9f99d'; ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(0, 44, 128, 14); ctx.fillRect(0, 86, 128, 14);
    } else {
      ctx.strokeStyle = 'rgba(0,0,0,0.06)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 128; i += 6) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    texCache.set(key, tex);
    return tex;
  }

  function createNameTagSprite(name, role, accent) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(15,23,42,0.76)';
    ctx.fillRect(10, 8, 236, 48);
    ctx.strokeStyle = normalizeHex(accent, '#38bdf8');
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 8, 236, 48);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(name || 'Citizen', 128, 29);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(role || 'Resident', 128, 48);
    const tex = new THREE.CanvasTexture(c);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.9, depthWrite: false }));
    sp.scale.set(2.3, 0.58, 1);
    sp.position.y = 2.18;
    return sp;
  }

  // --------------------------------------------------------------------------
  // 4. REALISTIC HUMAN MODEL BUILDER (RF.createHumanModel / RF.buildHuman)
  // --------------------------------------------------------------------------
  RF.createHumanModel = function createHumanModel(opts) {
    const o = opts || {};
    const seed = o.seed || Math.floor(Math.random() * 9999);
    const skinHex = normalizeHex(o.skin || o.skinColor, '#cfa182');
    const shirtHex = normalizeHex(o.shirt || o.topColor || o.coat, '#2563eb');
    const pantsHex = normalizeHex(o.pants || o.bottomColor, '#334155');
    const hairHex = normalizeHex(o.hair || o.hairColor, '#261d17');
    const shoeHex = normalizeHex(o.shoes || o.shoeColor, '#1f2937');
    const eyeHex = normalizeHex(o.eyes || o.eyeColor, '#3b2b20');
    const scale = typeof o.scale === 'number' && isFinite(o.scale) ? o.scale : 1.0;

    const root = new THREE.Group();
    root.name = o.name || 'Human';

    const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.62, metalness: 0.02 });
    const faceOpen = createFaceTexture(skinHex, eyeHex, false, !!o.facialHair, seed);
    const faceBlink = createFaceTexture(skinHex, eyeHex, true, !!o.facialHair, seed);
    const faceMat = new THREE.MeshStandardMaterial({ map: faceOpen, roughness: 0.58, metalness: 0.02 });
    const shirtMat = new THREE.MeshStandardMaterial({ map: createFabricTexture(shirtHex, o.pattern, seed), roughness: 0.86, metalness: 0.04 });
    const pantsMat = new THREE.MeshStandardMaterial({ map: createFabricTexture(pantsHex, o.pantsPattern || o.pattern, seed + 5), roughness: 0.9, metalness: 0.03 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: shoeHex, roughness: 0.72, metalness: 0.08 });
    const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.85, metalness: 0.02 });

    // Soft grounded shadow disc
    const shadow = new THREE.Mesh(
      getGeo('hum_shadow', () => new THREE.CircleGeometry(0.32, 16).rotateX(-Math.PI / 2)),
      new THREE.MeshBasicMaterial({ color: '#0b0e14', transparent: true, opacity: 0.28, depthWrite: false })
    );
    shadow.position.y = 0.015;
    root.add(shadow);

    const hips = new THREE.Group();
    hips.position.y = 0.91;
    root.add(hips);

    const pelvis = new THREE.Mesh(getGeo('hum_pelvis', () => new THREE.BoxGeometry(0.28, 0.14, 0.18)), pantsMat);
    pelvis.castShadow = true;
    hips.add(pelvis);

    const torso = new THREE.Group();
    torso.position.y = 0.08;
    hips.add(torso);

    const chest = new THREE.Mesh(getGeo('hum_chest', () => new THREE.BoxGeometry(0.34, 0.44, 0.21)), shirtMat);
    chest.position.y = 0.24;
    chest.castShadow = true;
    torso.add(chest);

    const neck = new THREE.Mesh(getGeo('hum_neck', () => new THREE.CylinderGeometry(0.055, 0.062, 0.11, 10)), skinMat);
    neck.position.set(0, 0.51, 0);
    torso.add(neck);

    const head = new THREE.Group();
    head.position.set(0, 0.65, 0.01);
    torso.add(head);

    const headMesh = new THREE.Mesh(getGeo('hum_head', () => new THREE.SphereGeometry(0.122, 18, 14)), faceMat);
    headMesh.scale.set(0.92, 1.06, 0.95);
    headMesh.rotation.y = -Math.PI / 2;
    headMesh.castShadow = true;
    head.add(headMesh);

    const hair = new THREE.Mesh(getGeo('hum_hair', () => new THREE.SphereGeometry(0.126, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.58)), hairMat);
    hair.position.set(0, 0.02, -0.01);
    head.add(hair);

    if (o.headwear === 'army_helmet' || o.headwear === 'pilot_helmet' || o.headwear === 'hardhat') {
      const hCol = o.headwear === 'army_helmet' ? '#3d4a35' : o.headwear === 'hardhat' ? '#facc15' : '#1e293b';
      const helm = new THREE.Mesh(
        getGeo('hum_helm', () => new THREE.SphereGeometry(0.14, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.6)),
        new THREE.MeshStandardMaterial({ color: hCol, roughness: 0.45, metalness: 0.18 })
      );
      helm.position.set(0, 0.032, 0);
      head.add(helm);
    } else if (o.headwear === 'cap') {
      const cap = new THREE.Mesh(
        getGeo('hum_cap', () => new THREE.SphereGeometry(0.132, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)),
        new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.78 })
      );
      cap.position.set(0, 0.035, 0);
      const brim = new THREE.Mesh(
        getGeo('hum_brim', () => new THREE.BoxGeometry(0.16, 0.018, 0.12)),
        new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.8 })
      );
      brim.position.set(0, 0.045, 0.13);
      head.add(cap, brim);
    }

    function makeArm(side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.225, 0.43, 0);
      torso.add(shoulder);
      const upper = new THREE.Mesh(getGeo('hum_uarm', () => new THREE.CylinderGeometry(0.052, 0.045, 0.27, 10)), shirtMat);
      upper.position.y = -0.135; upper.castShadow = true; shoulder.add(upper);
      const elbow = new THREE.Group(); elbow.position.y = -0.27; shoulder.add(elbow);
      const lower = new THREE.Mesh(getGeo('hum_larm', () => new THREE.CylinderGeometry(0.042, 0.036, 0.25, 10)), o.pattern === 'camo' ? shirtMat : skinMat);
      lower.position.y = -0.125; lower.castShadow = true; elbow.add(lower);
      const hand = new THREE.Mesh(getGeo('hum_hand', () => new THREE.SphereGeometry(0.04, 8, 8)), skinMat);
      hand.position.y = -0.26; elbow.add(hand);
      return { shoulder, elbow, hand };
    }
    const leftArm = makeArm(-1);
    const rightArm = makeArm(1);

    function makeLeg(side) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.095, -0.04, 0);
      hips.add(hip);
      const thigh = new THREE.Mesh(getGeo('hum_thigh', () => new THREE.CylinderGeometry(0.072, 0.058, 0.41, 10)), pantsMat);
      thigh.position.y = -0.205; thigh.castShadow = true; hip.add(thigh);
      const knee = new THREE.Group(); knee.position.y = -0.41; hip.add(knee);
      const shin = new THREE.Mesh(getGeo('hum_shin', () => new THREE.CylinderGeometry(0.054, 0.044, 0.40, 10)), pantsMat);
      shin.position.y = -0.20; shin.castShadow = true; knee.add(shin);
      const shoe = new THREE.Mesh(getGeo('hum_shoe', () => new THREE.BoxGeometry(0.095, 0.075, 0.21)), shoeMat);
      shoe.position.set(0, -0.42, 0.04); shoe.castShadow = true; knee.add(shoe);
      return { hip, knee, shoe };
    }
    const leftLeg = makeLeg(-1);
    const rightLeg = makeLeg(1);

    root.scale.set(scale, scale, scale);
    root.userData.joints = {
      hips, torso, head, headMesh, faceMat, faceOpen, faceBlink,
      leftShoulder: leftArm.shoulder, leftElbow: leftArm.elbow,
      rightShoulder: rightArm.shoulder, rightElbow: rightArm.elbow,
      leftHip: leftLeg.hip, leftKnee: leftLeg.knee,
      rightHip: rightLeg.hip, rightKnee: rightLeg.knee,
      blinkTimer: 1.8 + (seed % 29) * 0.1, isBlinking: false
    };
    root.leftArm = root.userData.leftArm = leftArm.shoulder;
    root.rightArm = root.userData.rightArm = rightArm.shoulder;
    root.leftLeg = root.userData.leftLeg = leftLeg.hip;
    root.rightLeg = root.userData.rightLeg = rightLeg.hip;
    root.head = root.userData.head = head;
    root.torso = root.userData.torso = torso;

    // Self-aliases so any caller reading .group.position / .mesh.position / .pos works!
    root.group = root;
    root.mesh = root;
    root.obj = root;
    root.pos = root.position;
    return root;
  };
  RF.buildHuman = RF.createHumanModel;

  RF.animateHumanModel = function animateHumanModel(model, state, dt, phase) {
    if (!model || !model.userData || !model.userData.joints) return;
    const j = model.userData.joints;
    const st = state || {};
    const mode = st.mode || 'idle';
    const spd = st.speed || 0;
    const p = phase || 0;

    j.blinkTimer -= dt || 0.016;
    if (j.blinkTimer <= 0) {
      if (!j.isBlinking) {
        j.isBlinking = true;
        j.blinkTimer = 0.13;
        if (j.faceMat && j.faceBlink) { j.faceMat.map = j.faceBlink; j.faceMat.needsUpdate = true; }
      } else {
        j.isBlinking = false;
        j.blinkTimer = 2.6 + Math.random() * 2.8;
        if (j.faceMat && j.faceOpen) { j.faceMat.map = j.faceOpen; j.faceMat.needsUpdate = true; }
      }
    }

    if (mode === 'walk' || mode === 'run' || spd > 0.35) {
      const amp = mode === 'run' ? 0.85 : 0.48;
      const s = Math.sin(p);
      j.leftHip.rotation.x = s * amp;
      j.rightHip.rotation.x = -s * amp;
      j.leftKnee.rotation.x = Math.max(0, -s * amp * 0.75);
      j.rightKnee.rotation.x = Math.max(0, s * amp * 0.75);
      j.leftShoulder.rotation.x = -s * amp * 0.7;
      j.rightShoulder.rotation.x = s * amp * 0.7;
      j.leftShoulder.rotation.z = 0;
      j.rightShoulder.rotation.z = 0;
      j.hips.position.y = 0.91 + Math.abs(Math.cos(p)) * (mode === 'run' ? 0.05 : 0.02);
    } else if (mode === 'salute') {
      j.leftHip.rotation.x = j.rightHip.rotation.x = 0;
      j.leftKnee.rotation.x = j.rightKnee.rotation.x = 0;
      j.leftShoulder.rotation.set(0, 0, -0.05);
      j.rightShoulder.rotation.set(-1.35, 0, 0.25);
      j.rightElbow.rotation.x = -1.65;
      j.hips.position.y = 0.91;
    } else {
      const b = Math.sin(p * 1.1);
      j.leftHip.rotation.x = j.rightHip.rotation.x = 0;
      j.leftKnee.rotation.x = j.rightKnee.rotation.x = 0;
      j.leftShoulder.rotation.set(b * 0.03, 0, -0.04);
      j.rightShoulder.rotation.set(-b * 0.03, 0, 0.04);
      j.rightElbow.rotation.x = -0.15;
      j.hips.position.y = 0.91 + b * 0.008;
    }
  };

  // --------------------------------------------------------------------------
  // 5. 20 GROUNDED NPCs (CITY, VILLAGE, GARDEN, & WALLED ARMY BASE)
  // --------------------------------------------------------------------------
  const NPC_ROSTER = [
    { name: 'Capt. Vikram', role: 'West Gate Guard', accent: '#84cc16', skin: '#b98664', shirt: '#4b5740', pants: '#3b4432', pattern: 'camo', headwear: 'army_helmet', facialHair: true, line: 'Main Gate clear! Proceed safely into Ridgefront Air Base.', waypoints: [[274, 152]], stationaryMode: 'idle', isGuard: true },
    { name: 'Sgt. Roshan', role: 'North Gate Guard', accent: '#84cc16', skin: '#c49370', shirt: '#4b5740', pants: '#3b4432', pattern: 'camo', headwear: 'army_helmet', line: 'North Gate automated barrier active.', waypoints: [[368, 108]], stationaryMode: 'idle', isGuard: true },
    { name: 'Cmdr. Arjun', role: 'Base Commander', accent: '#f59e0b', skin: '#bf8e6b', shirt: '#3f4a36', pants: '#2f3828', pattern: 'camo', headwear: 'cap', facialHair: true, line: 'F-22 Stealth, Cargo Airliner & SkyProp are fueled on Runway 09/27.', waypoints: [[322, 146], [336, 150]], speed: 1.5 },
    { name: 'Lt. Ananya', role: 'ATC Officer', accent: '#38bdf8', skin: '#cfa284', shirt: '#1e3a5f', pants: '#0f172a', headwear: 'cap', line: 'Radar online. Clear skies across Crestview Bay!', waypoints: [[392, 154], [404, 154]], speed: 1.4 },
    { name: 'Tech Deepak', role: 'Ground Crew', accent: '#a3e635', skin: '#b5805e', shirt: '#d9f99d', pants: '#334155', pattern: 'hivis', headwear: 'hardhat', line: 'Just inspected the twin-prop engines. Ready for takeoff!', waypoints: [[376, 224], [392, 224]], speed: 1.6 },
    { name: 'Pilot Maya', role: 'Test Pilot', accent: '#f97316', skin: '#d4a688', shirt: '#374151', pants: '#1f2937', headwear: 'pilot_helmet', line: 'Press E near any aircraft to hop in and fly!', waypoints: [[422, 188], [422, 206]], speed: 1.7 },
    { name: 'Spec. Kiran', role: 'Tank Mechanic', accent: '#84cc16', skin: '#c08f6c', shirt: '#4b5740', pants: '#333b2b', pattern: 'camo', headwear: 'army_helmet', line: 'MBT-90 armor plates checked and topped up.', waypoints: [[326, 260], [326, 278]], speed: 1.4 },
    { name: 'Officer Sita', role: 'Traffic Police', accent: '#38bdf8', skin: '#cfa182', shirt: '#1d4ed8', pants: '#1e293b', headwear: 'cap', line: 'Traffic lights and crosswalks keep Metro City safe.', waypoints: [[-108, 12], [-108, -12]], speed: 1.8 },
    { name: 'Aarav', role: 'Metro Commuter', accent: '#60a5fa', skin: '#d3a585', shirt: '#2563eb', pants: '#334155', line: 'Heading downtown to Metro Tower!', waypoints: [[-168, -28], [-202, -28]], speed: 2.0 },
    { name: 'Priya', role: 'Architect', accent: '#f472b6', skin: '#d9ae8f', shirt: '#db2777', pants: '#1f2937', line: 'The Flower Garden fountain looks amazing from up high.', waypoints: [[-184, -46], [-184, -72]], speed: 1.8 },
    { name: 'Nabin', role: 'Harbor Worker', accent: '#fb923c', skin: '#b88360', shirt: '#ea580c', pants: '#334155', headwear: 'hardhat', line: 'Ships arriving at Harbor City before sunset.', waypoints: [[172, -32], [202, -32]], speed: 1.7 },
    { name: 'Sunita', role: 'Merchant', accent: '#facc15', skin: '#c89673', shirt: '#ca8a04', pants: '#44403c', line: 'Fresh tea and snacks near Heritage Square!', waypoints: [[-164, 186], [-180, 206]], speed: 1.5 },
    { name: 'Elder Hari', role: 'Village Elder', accent: '#34d399', skin: '#ba8966', shirt: '#047857', pants: '#3f3f46', facialHair: true, line: 'Welcome to Heritage Village, traveler.', waypoints: [[-174, 198]], stationaryMode: 'idle' },
    { name: 'Kavita', role: 'Botanist', accent: '#4ade80', skin: '#d2a282', shirt: '#16a34a', pants: '#374151', line: 'Over 200 blooming flowers surround this stone fountain!', waypoints: [[-286, 155], [-304, 155]], speed: 1.6 },
    { name: 'Ramesh', role: 'Gardener', accent: '#22c55e', skin: '#b78260', shirt: '#15803d', pants: '#3f3f46', headwear: 'cap', line: 'Morning mist keeps the pergola vines lush.', waypoints: [[-295, 144], [-295, 166]], speed: 1.4 },
    { name: 'Bikash', role: 'Runner', accent: '#38bdf8', skin: '#c59270', shirt: '#0284c7', pants: '#0f172a', line: 'Great weather for a sprint across the bridge!', waypoints: [[-80, 14], [80, 14]], speed: 3.4 },
    { name: 'Anita', role: 'Photographer', accent: '#c084fc', skin: '#d6a98a', shirt: '#7c3aed', pants: '#1f2937', line: 'Sunset over Crestview Bay makes incredible photos.', waypoints: [[-196, -248], [-212, -248]], speed: 1.5 },
    { name: 'Suresh', role: 'Engineer', accent: '#fbbf24', skin: '#bf8b68', shirt: '#d97706', pants: '#334155', headwear: 'hardhat', line: 'All three river bridges passed load inspection.', waypoints: [[148, 12], [176, 12]], speed: 1.7 },
    { name: 'Meera', role: 'Doctor', accent: '#2dd4bf', skin: '#d4a688', shirt: '#0d9488', pants: '#f1f5f9', line: 'Drive carefully and tap H to honk at crosswalks.', waypoints: [[-144, -102], [-144, -124]], speed: 1.6 },
    { name: 'Dev', role: 'Ranger', accent: '#a3e635', skin: '#bc8a67', shirt: '#3f6212', pants: '#292524', headwear: 'cap', line: 'East Valley Jungle is packed with wildlife today.', waypoints: [[296, -86], [312, -86]], speed: 1.6 }
  ];

  let npcsInitialized = false;
  let birdsGroup = null;
  const birds = [];
  let pollenPoints = null;
  const activeGreeting = { npc: null, timer: 0, el: null };

  function ensureGreetingBanner() {
    if (activeGreeting.el) return activeGreeting.el;
    try {
      const el = document.createElement('div');
      el.style.cssText = 'position:fixed;bottom:92px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,0.88);color:#f8fafc;padding:10px 16px;border-radius:12px;border:1px solid rgba(148,163,184,0.35);font:13px/1.35 system-ui,sans-serif;max-width:340px;text-align:center;pointer-events:none;opacity:0;transition:opacity .25s;z-index:40;';
      document.body.appendChild(el);
      activeGreeting.el = el;
      return el;
    } catch (_) { return null; }
  }

  function spawnNPCs() {
    if (!RF.scene) return;
    npcsInitialized = true;
    for (const old of RF.npcs) {
      if (old && old.mesh && old.mesh.parent) old.mesh.parent.remove(old.mesh);
    }
    RF.npcs = [];

    NPC_ROSTER.forEach((def, idx) => {
      const mesh = RF.createHumanModel(Object.assign({}, def, { seed: 300 + idx * 31 }));
      const tag = createNameTagSprite(def.name, def.role, def.accent);
      mesh.add(tag);

      const start = def.waypoints[0];
      mesh.position.set(start[0], safeSurfaceY(start[0], start[1]), start[1]);
      mesh.rotation.y = (idx * 1.1) % (Math.PI * 2);
      RF.scene.add(mesh);

      const entry = {
        id: idx,
        name: def.name,
        role: def.role,
        line: def.line,
        accent: def.accent,
        isGuard: !!def.isGuard,
        saluteCooldown: 0,
        tag,
        waypoints: def.waypoints,
        wpIndex: def.waypoints.length > 1 ? 1 : 0,
        speed: def.speed || 0,
        stationaryMode: def.stationaryMode || 'idle',
        phase: idx * 0.9,
        yaw: mesh.rotation.y,
        waitTimer: 0,
        greetTimer: 0,
        currentSpeed: 0
      };
      ensureAlias(entry, mesh);
      RF.npcs.push(entry);
    });

    spawnAmbientBirds();
    spawnFlowerGardenPollen();
  }

  function spawnAmbientBirds() {
    if (birdsGroup || !RF.scene) return;
    birdsGroup = new THREE.Group();
    const birdMat = new THREE.MeshBasicMaterial({ color: '#1e2430', side: THREE.DoubleSide });
    const wingGeo = new THREE.PlaneGeometry(0.95, 0.34);
    [{ x: 0, z: -40, r: 90, y: 46 }, { x: -295, z: 155, r: 58, y: 34 }, { x: 365, z: -105, r: 85, y: 48 }].forEach((c, ci) => {
      for (let i = 0; i < 6; i++) {
        const g = new THREE.Group();
        const wL = new THREE.Mesh(wingGeo, birdMat); wL.position.x = -0.46;
        const wR = new THREE.Mesh(wingGeo, birdMat); wR.position.x = 0.46;
        g.add(wL, wR); birdsGroup.add(g);
        birds.push({ group: g, wL, wR, cx: c.x, cz: c.z, radius: c.r * (0.65 + (i % 3) * 0.25), baseY: c.y + (i % 4) * 4.5, angle: (i / 6) * Math.PI * 2 + ci, angSpeed: 0.16 + (i % 3) * 0.05, flapPhase: i * 1.4 });
      }
    });
    RF.scene.add(birdsGroup);
  }

  function spawnFlowerGardenPollen() {
    if (pollenPoints || !RF.scene) return;
    const count = 80;
    const arr = new Float32Array(count * 3);
    const rng = createRng(9042);
    const gy = safeSurfaceY(-295, 155);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = -295 + (rng() - 0.5) * 80;
      arr[i * 3 + 1] = gy + 0.8 + rng() * 3.6;
      arr[i * 3 + 2] = 155 + (rng() - 0.5) * 62;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    pollenPoints = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#fde68a', size: 0.34, transparent: true, opacity: 0.72, depthWrite: false }));
    RF.scene.add(pollenPoints);
  }

  // --------------------------------------------------------------------------
  // 6. INTERACTION & PER-FRAME UPDATE
  // --------------------------------------------------------------------------
  RF.getNearestNPC = function getNearestNPC(maxDist) {
    const p = getPlayerPos();
    if (!p || !RF.npcs.length) return null;
    let best = null, bestD = maxDist || 4.2;
    for (const n of RF.npcs) {
      if (!n || !n.mesh || !n.mesh.position) continue;
      const d = Math.hypot(n.mesh.position.x - p.x, n.mesh.position.z - p.z);
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  };

  RF.interactNPC = function interactNPC(npc) {
    const target = npc || RF.getNearestNPC(4.5);
    if (!target) return false;
    target.greetTimer = 4.2;
    target.waitTimer = Math.max(target.waitTimer || 0, 3.8);
    if (RF.sfx) {
      if (target.isGuard || (target.role || '').includes('Commander')) RF.sfx.salute();
      else RF.sfx.chime();
    }
    const el = ensureGreetingBanner();
    if (el) {
      el.innerHTML = `<div style="font-weight:700;color:${target.accent};margin-bottom:2px;">${target.name} <span style="opacity:.72;font-weight:600;font-size:11px;">· ${target.role}</span></div><div>“${target.line}”</div>`;
      el.style.opacity = '1';
      activeGreeting.npc = target;
      activeGreeting.timer = 5.0;
    }
    return true;
  };

  RF.updateNPCs = function updateNPCs(dt) {
    dt = clamp(dt || 0.016, 0.001, 0.08);
    if (!npcsInitialized) spawnNPCs();
    const pPos = getPlayerPos();
    const tNow = performance.now() * 0.001;

    if (activeGreeting.timer > 0) {
      activeGreeting.timer -= dt;
      if (activeGreeting.timer <= 0 && activeGreeting.el) {
        activeGreeting.el.style.opacity = '0';
        activeGreeting.npc = null;
      }
    }

    for (let i = 0; i < RF.npcs.length; i++) {
      const n = RF.npcs[i];
      if (!n || !n.mesh || !n.mesh.position) continue;
      if (!n.group) ensureAlias(n, n.mesh);
      const pos = n.mesh.position;
      const distP = pPos ? Math.hypot(pPos.x - pos.x, pPos.z - pos.z) : 999;

      if (n.tag && n.tag.material) {
        if (distP < 24) {
          n.tag.visible = true;
          n.tag.material.opacity = clamp(1 - (distP - 9) / 15, 0.1, 0.96);
        } else {
          n.tag.visible = false;
        }
      }
      if (distP > 140) continue;

      if (n.greetTimer > 0) n.greetTimer -= dt;
      if (n.waitTimer > 0) n.waitTimer -= dt;
      if (n.saluteCooldown > 0) n.saluteCooldown -= dt;

      let animMode = n.stationaryMode || 'idle';
      let moveSpd = 0;

      if (n.isGuard && distP < 7.0) {
        animMode = 'salute';
        if (pPos) n.yaw = Math.atan2(pPos.x - pos.x, pPos.z - pos.z);
        if (n.saluteCooldown <= 0) {
          n.saluteCooldown = 14;
          if (RF.sfx && RF.sfx.salute) RF.sfx.salute();
        }
      } else if (n.waypoints.length > 1 && n.waitTimer <= 0 && n.greetTimer <= 0) {
        const wp = n.waypoints[n.wpIndex];
        const dx = wp[0] - pos.x, dz = wp[1] - pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.7) {
          n.wpIndex = (n.wpIndex + 1) % n.waypoints.length;
          n.waitTimer = 1.1;
        } else {
          moveSpd = n.speed || 1.6;
          pos.x += (dx / d) * moveSpd * dt;
          pos.z += (dz / d) * moveSpd * dt;
          pos.y = safeSurfaceY(pos.x, pos.z);
          n.yaw = Math.atan2(dx, dz);
          animMode = moveSpd > 2.6 ? 'run' : 'walk';
        }
      } else if (n.greetTimer > 0 && pPos) {
        n.yaw = Math.atan2(pPos.x - pos.x, pPos.z - pos.z);
      }

      n.mesh.rotation.y = n.yaw;
      n.phase += dt * (moveSpd > 0 ? moveSpd * 3.8 : 2.1);
      n.currentSpeed = moveSpd;
      RF.animateHumanModel(n.mesh, { speed: moveSpd, mode: animMode }, dt, n.phase);
    }

    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
      b.angle += b.angSpeed * dt;
      b.flapPhase += 6.2 * dt;
      b.group.position.set(b.cx + Math.cos(b.angle) * b.radius, b.baseY + Math.sin(tNow + i) * 1.4, b.cz + Math.sin(b.angle) * b.radius);
      b.group.rotation.y = -b.angle;
      const flap = Math.sin(b.flapPhase) * 0.45;
      b.wL.rotation.z = flap; b.wR.rotation.z = -flap;
    }
    if (pollenPoints) pollenPoints.position.y = Math.sin(tNow * 0.6) * 0.35;
  };

  if (RF.scene) spawnNPCs();
})();