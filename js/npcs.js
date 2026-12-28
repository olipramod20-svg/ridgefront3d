/* ============================================================================
 * RIDGEFRONT 3D — js/npcs.js (REALISM-V6-P1-HD)
 * Upgraded HD non-anime human models (sculpted torso/shoulders, belt+buckle,
 * collar, nose, ears, layered hair, sneakers with white soles, wristwatch,
 * tactical vest/pouches/radio for Army Base crew, glasses, live blinking) +
 * FULL mesh/group/obj/pos aliases on both RF.createHumanModel & RF.npcs!
 * ============================================================================ */
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});
  RF.NPC_BUILD = 'REALISM-V6-P1-HD';
  RF.npcs = RF.npcs || [];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function normalizeHex(hex, fallback) {
    const fb = fallback || '#c89b7b';
    if (hex == null) return fb;
    if (typeof hex === 'number' && isFinite(hex)) return '#' + Math.floor(clamp(hex, 0, 0xffffff)).toString(16).padStart(6, '0');
    if (typeof hex === 'object') {
      if (typeof hex.getHexString === 'function') return '#' + hex.getHexString();
      if (typeof hex.r === 'number' && typeof hex.g === 'number' && typeof hex.b === 'number') {
        const h = x => Math.round(clamp(x, 0, 1) * 255).toString(16).padStart(2, '0');
        return '#' + h(hex.r) + h(hex.g) + h(hex.b);
      }
      return fb;
    }
    const s = String(hex).trim();
    if (!s) return fb;
    if (s.startsWith('#')) {
      const h = s.slice(1);
      if (h.length === 3) return '#' + h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      if (/^[0-9a-fA-F]{6}$/.test(h)) return '#' + h;
      return fb;
    }
    if (/^0x[0-9a-fA-F]{1,6}$/i.test(s)) return '#' + s.slice(2).padStart(6, '0');
    const rgb = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgb) return '#' + [rgb[1], rgb[2], rgb[3]].map(n => clamp(parseInt(n, 10) || 0, 0, 255).toString(16).padStart(2, '0')).join('');
    return /^[0-9a-fA-F]{6}$/.test(s) ? '#' + s : fb;
  }
  function shadeHex(hex, f) {
    const n = parseInt(normalizeHex(hex, '#888888').slice(1), 16);
    const ch = v => clamp(Math.round(v * f), 0, 255).toString(16).padStart(2, '0');
    return '#' + ch((n >> 16) & 255) + ch((n >> 8) & 255) + ch(n & 255);
  }
  function createRng(seed) { let s = (seed >>> 0) || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function safeSurfaceY(x, z) {
    try {
      if (typeof RF.getSurfaceY === 'function') { const y = RF.getSurfaceY(x, z); if (isFinite(y)) return y; }
      if (typeof RF.baseTerrainY === 'function') { const y = RF.baseTerrainY(x, z); if (isFinite(y)) return y; }
    } catch (_) {}
    return 0.82;
  }
  function getPlayerPos() {
    if (RF.player && RF.player.position) return RF.player.position;
    if (RF.player && RF.player.group && RF.player.group.position) return RF.player.group.position;
    if (RF.player && RF.player.mesh && RF.player.mesh.position) return RF.player.mesh.position;
    return RF.camera && RF.camera.position ? RF.camera.position : null;
  }
  const ensureAlias = (obj, mesh) => { if (obj && mesh) { obj.mesh = mesh; obj.group = mesh; obj.obj = mesh; if (mesh.position) obj.pos = mesh.position; } return obj; };

  let audioCtx = null;
  function tone(freq, dur, type, vol, endFreq) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') return;
      const t = audioCtx.currentTime, o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
      if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
      g.gain.setValueAtTime(vol || 0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(audioCtx.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch (_) {}
  }
  RF.sfx = Object.assign(RF.sfx || {}, {
    chime: () => { tone(523, 0.14, 'triangle', 0.05, 659); setTimeout(() => tone(784, 0.18, 'triangle', 0.04), 70); },
    thud: () => tone(110, 0.16, 'triangle', 0.09, 42),
    boom: () => tone(95, 0.48, 'sawtooth', 0.12, 26),
    step: () => tone(140, 0.05, 'triangle', 0.025, 70),
    gateBeep: () => { tone(880, 0.09, 'square', 0.03); setTimeout(() => tone(1046, 0.09, 'square', 0.025), 95); },
    salute: () => { tone(440, 0.09, 'triangle', 0.04, 554); setTimeout(() => tone(659, 0.14, 'triangle', 0.04), 90); },
    horn: () => { tone(330, 0.26, 'sawtooth', 0.055, 326); tone(415, 0.26, 'sawtooth', 0.045, 410); }
  });

  const geoCache = new Map(), texCache = new Map();
  const getGeo = (k, fn) => (geoCache.has(k) ? geoCache.get(k) : (geoCache.set(k, fn()), geoCache.get(k)));

  function createFaceTexture(skinHex, eyeHex, blink, facialHair, seed) {
    const key = `f_${skinHex}_${eyeHex}_${blink ? 1 : 0}_${facialHair ? 1 : 0}_${seed % 7}`;
    if (texCache.has(key)) return texCache.get(key);
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d'), base = normalizeHex(skinHex, '#c89b7b');
    ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 256);
    const rng = createRng(seed || 11);
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(90,50,30,0.04)';
      ctx.fillRect(rng() * 256, rng() * 256, 3 + rng() * 6, 3 + rng() * 6);
    }
    ctx.fillStyle = shadeHex(base, 0.85); ctx.globalAlpha = 0.25; ctx.fillRect(120, 108, 16, 48);
    ctx.globalAlpha = 0.16; ctx.beginPath(); ctx.ellipse(80, 146, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(176, 146, 22, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = '#2d221c'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(76, 92); ctx.lineTo(110, 89); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(146, 89); ctx.lineTo(180, 92); ctx.stroke();
    const eye = (ex, ey) => {
      if (blink) { ctx.strokeStyle = '#2e2018'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ex - 14, ey); ctx.lineTo(ex + 14, ey + 1); ctx.stroke(); return; }
      ctx.fillStyle = '#f5f2ee'; ctx.beginPath(); ctx.ellipse(ex, ey, 14, 7.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.ellipse(ex, ey, 14, 7.2, 0, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = normalizeHex(eyeHex, '#3b2b20'); ctx.beginPath(); ctx.arc(ex, ey, 6.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0c0d10'; ctx.beginPath(); ctx.arc(ex, ey, 3.0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(ex - 2, ey - 2, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#2b1d16'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(ex, ey, 14, 7.2, 0, Math.PI, Math.PI * 2); ctx.stroke();
    };
    eye(95, 112); eye(161, 112);
    ctx.fillStyle = shadeHex(base, 0.72); ctx.beginPath(); ctx.ellipse(128, 178, 18, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = shadeHex(base, 0.55); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(110, 178); ctx.lineTo(146, 178); ctx.stroke();
    if (facialHair) { ctx.fillStyle = 'rgba(38,28,22,0.45)'; ctx.beginPath(); ctx.ellipse(128, 198, 36, 19, 0, 0, Math.PI * 2); ctx.fill(); }
    const tex = new THREE.CanvasTexture(c);
    if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    texCache.set(key, tex); return tex;
  }

  function createFabricTexture(colorHex, pattern, seed) {
    const base = normalizeHex(colorHex, '#334155');
    const key = `fab_${base}_${pattern || 'p'}_${seed % 5}`;
    if (texCache.has(key)) return texCache.get(key);
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const ctx = c.getContext('2d'); ctx.fillStyle = base; ctx.fillRect(0, 0, 128, 128);
    const rng = createRng(seed || 29);
    if (pattern === 'camo') {
      const cols = ['#4b5740', '#636e50', '#333b2b', '#7b7459'];
      for (let i = 0; i < 42; i++) { ctx.fillStyle = cols[i % 4]; ctx.beginPath(); ctx.ellipse(rng() * 128, rng() * 128, 10 + rng() * 16, 6 + rng() * 10, rng() * 3, 0, Math.PI * 2); ctx.fill(); }
    } else if (pattern === 'hivis') {
      ctx.fillStyle = '#d9f99d'; ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = '#f1f5f9'; ctx.fillRect(0, 44, 128, 14); ctx.fillRect(0, 86, 128, 14);
    } else {
      ctx.strokeStyle = 'rgba(0,0,0,0.07)'; ctx.lineWidth = 1;
      for (let i = 0; i < 128; i += 5) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke(); }
    }
    const tex = new THREE.CanvasTexture(c);
    if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    texCache.set(key, tex); return tex;
  }

  function createNameTagSprite(name, role, accent) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(15,23,42,0.82)'; ctx.fillRect(10, 8, 236, 48);
    ctx.strokeStyle = normalizeHex(accent, '#38bdf8'); ctx.lineWidth = 3; ctx.strokeRect(10, 8, 236, 48);
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 20px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillText(name || 'Citizen', 128, 29);
    ctx.fillStyle = '#cbd5e1'; ctx.font = '13px system-ui,sans-serif'; ctx.fillText(role || 'Resident', 128, 48);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.92, depthWrite: false }));
    sp.scale.set(2.3, 0.58, 1); sp.position.y = 2.22; return sp;
  }

  RF.createHumanModel = function createHumanModel(opts) {
    const o = opts || {}, seed = o.seed || Math.floor(Math.random() * 9999);
    const skinHex = normalizeHex(o.skin || o.skinColor, '#cfa182');
    const shirtHex = normalizeHex(o.shirt || o.topColor || o.coat, '#2563eb');
    const pantsHex = normalizeHex(o.pants || o.bottomColor, '#334155');
    const hairHex = normalizeHex(o.hair || o.hairColor, '#261d17');
    const shoeHex = normalizeHex(o.shoes || o.shoeColor, '#1f2937');
    const eyeHex = normalizeHex(o.eyes || o.eyeColor, '#3b2b20');
    const sc = typeof o.scale === 'number' && isFinite(o.scale) ? o.scale : 1.0;

    const root = new THREE.Group(); root.name = o.name || 'Human';
    const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.58, metalness: 0.02 });
    const faceOpen = createFaceTexture(skinHex, eyeHex, false, !!o.facialHair, seed);
    const faceBlink = createFaceTexture(skinHex, eyeHex, true, !!o.facialHair, seed);
    const faceMat = new THREE.MeshStandardMaterial({ map: faceOpen, roughness: 0.54, metalness: 0.02 });
    const shirtMat = new THREE.MeshStandardMaterial({ map: createFabricTexture(shirtHex, o.pattern, seed), roughness: 0.82, metalness: 0.04 });
    const pantsMat = new THREE.MeshStandardMaterial({ map: createFabricTexture(pantsHex, o.pantsPattern || o.pattern, seed + 5), roughness: 0.88, metalness: 0.03 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: shoeHex, roughness: 0.65, metalness: 0.1 });
    const soleMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.9 });
    const beltMat = new THREE.MeshStandardMaterial({ color: '#1c1917', roughness: 0.55, metalness: 0.15 });
    const metalMat = new THREE.MeshStandardMaterial({ color: '#d4af37', roughness: 0.25, metalness: 0.85 });
    const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.82, metalness: 0.02 });

    // Soft shadow disc
    const sh = new THREE.Mesh(getGeo('h_sh', () => new THREE.CircleGeometry(0.35, 18).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ color: '#090c12', transparent: true, opacity: 0.3, depthWrite: false }));
    sh.position.y = 0.015; root.add(sh);

    const hips = new THREE.Group(); hips.position.y = 0.91; root.add(hips);
    const pelvis = new THREE.Mesh(getGeo('h_pelv', () => new THREE.BoxGeometry(0.29, 0.15, 0.19)), pantsMat); pelvis.castShadow = true; hips.add(pelvis);
    const belt = new THREE.Mesh(getGeo('h_belt', () => new THREE.BoxGeometry(0.305, 0.045, 0.205)), beltMat); belt.position.y = 0.075; hips.add(belt);
    const buckle = new THREE.Mesh(getGeo('h_buck', () => new THREE.BoxGeometry(0.065, 0.048, 0.02)), metalMat); buckle.position.set(0, 0.075, 0.11); hips.add(buckle);

    const torso = new THREE.Group(); torso.position.y = 0.095; hips.add(torso);
    const waist = new THREE.Mesh(getGeo('h_waist', () => new THREE.CylinderGeometry(0.15, 0.138, 0.22, 12)), shirtMat); waist.scale.set(1.06, 1, 0.72); waist.position.y = 0.11; waist.castShadow = true; torso.add(waist);
    const chest = new THREE.Mesh(getGeo('h_chest', () => new THREE.CylinderGeometry(0.185, 0.15, 0.28, 12)), shirtMat); chest.scale.set(1.12, 1, 0.74); chest.position.y = 0.34; chest.castShadow = true; torso.add(chest);
    const shBridge = new THREE.Mesh(getGeo('h_shb', () => new THREE.BoxGeometry(0.42, 0.1, 0.19)), shirtMat); shBridge.position.y = 0.455; shBridge.castShadow = true; torso.add(shBridge);
    const collar = new THREE.Mesh(getGeo('h_col', () => new THREE.CylinderGeometry(0.078, 0.092, 0.045, 12)), shirtMat); collar.position.set(0, 0.495, 0); torso.add(collar);

    // Tactical vest + pouches + shoulder radio for military/security roles
    if (o.pattern === 'camo') {
      const vest = new THREE.Mesh(getGeo('h_vest', () => new THREE.BoxGeometry(0.37, 0.36, 0.25)), new THREE.MeshStandardMaterial({ color: '#3b4432', roughness: 0.85 }));
      vest.position.y = 0.28; vest.castShadow = true; torso.add(vest);
      [-0.1, 0, 0.1].forEach(px => {
        const p = new THREE.Mesh(getGeo('h_pouch', () => new THREE.BoxGeometry(0.075, 0.1, 0.05)), new THREE.MeshStandardMaterial({ color: '#2b3224', roughness: 0.9 }));
        p.position.set(px, 0.2, 0.145); torso.add(p);
      });
      const radio = new THREE.Mesh(getGeo('h_rad', () => new THREE.BoxGeometry(0.05, 0.1, 0.035)), beltMat); radio.position.set(-0.13, 0.38, 0.14); torso.add(radio);
    }

    const neck = new THREE.Mesh(getGeo('h_neck', () => new THREE.CylinderGeometry(0.055, 0.064, 0.11, 10)), skinMat); neck.position.set(0, 0.54, 0); torso.add(neck);
    const head = new THREE.Group(); head.position.set(0, 0.675, 0.01); torso.add(head);
    const headMesh = new THREE.Mesh(getGeo('h_head', () => new THREE.SphereGeometry(0.122, 20, 16)), faceMat); headMesh.scale.set(0.92, 1.07, 0.95); headMesh.rotation.y = -Math.PI / 2; headMesh.castShadow = true; head.add(headMesh);
    const nose = new THREE.Mesh(getGeo('h_nose', () => new THREE.ConeGeometry(0.018, 0.044, 6).rotateX(Math.PI / 2)), skinMat); nose.position.set(0, -0.006, 0.118); head.add(nose);
    [-1, 1].forEach(s => { const ear = new THREE.Mesh(getGeo('h_ear', () => new THREE.SphereGeometry(0.022, 8, 8)), skinMat); ear.position.set(s * 0.112, -0.004, -0.01); ear.scale.set(0.55, 1.15, 0.8); head.add(ear); });

    const hair = new THREE.Mesh(getGeo('h_hair', () => new THREE.SphereGeometry(0.127, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58)), hairMat); hair.position.set(0, 0.02, -0.012); head.add(hair);
    const backHair = new THREE.Mesh(getGeo('h_bhair', () => new THREE.SphereGeometry(0.112, 12, 10)), hairMat); backHair.position.set(0, -0.01, -0.05); head.add(backHair);

    if (o.headwear === 'army_helmet' || o.headwear === 'pilot_helmet' || o.headwear === 'hardhat') {
      const hCol = o.headwear === 'army_helmet' ? '#3d4a35' : o.headwear === 'hardhat' ? '#facc15' : '#1e293b';
      const helm = new THREE.Mesh(getGeo('h_helm', () => new THREE.SphereGeometry(0.142, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6)), new THREE.MeshStandardMaterial({ color: hCol, roughness: 0.42, metalness: 0.2 }));
      helm.position.set(0, 0.032, 0); head.add(helm);
      if (o.headwear === 'pilot_helmet') {
        const visor = new THREE.Mesh(getGeo('h_vis', () => new THREE.BoxGeometry(0.21, 0.068, 0.04)), new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.1, metalness: 0.9 }));
        visor.position.set(0, 0.015, 0.118); head.add(visor);
      }
    } else if (o.headwear === 'cap') {
      const cap = new THREE.Mesh(getGeo('h_cap', () => new THREE.SphereGeometry(0.132, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)), new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.78 }));
      cap.position.set(0, 0.035, 0);
      const brim = new THREE.Mesh(getGeo('h_brim', () => new THREE.BoxGeometry(0.16, 0.018, 0.12)), new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.8 }));
      brim.position.set(0, 0.045, 0.132); head.add(cap, brim);
    }

    function makeArm(side) {
      const shoulder = new THREE.Group(); shoulder.position.set(side * 0.232, 0.445, 0); torso.add(shoulder);
      const upper = new THREE.Mesh(getGeo('h_ua', () => new THREE.CylinderGeometry(0.056, 0.048, 0.28, 12)), shirtMat); upper.position.y = -0.14; upper.castShadow = true; shoulder.add(upper);
      const elbow = new THREE.Group(); elbow.position.y = -0.28; shoulder.add(elbow);
      const lower = new THREE.Mesh(getGeo('h_la', () => new THREE.CylinderGeometry(0.044, 0.038, 0.25, 10)), o.pattern === 'camo' ? shirtMat : skinMat); lower.position.y = -0.125; lower.castShadow = true; elbow.add(lower);
      if (side === -1) { const watch = new THREE.Mesh(getGeo('h_wt', () => new THREE.CylinderGeometry(0.041, 0.041, 0.022, 10)), beltMat); watch.position.y = -0.22; elbow.add(watch); }
      const hand = new THREE.Mesh(getGeo('h_hd', () => new THREE.SphereGeometry(0.042, 10, 8)), skinMat); hand.scale.set(0.88, 1.15, 0.72); hand.position.y = -0.27; elbow.add(hand);
      return { shoulder, elbow, hand };
    }
    const leftArm = makeArm(-1), rightArm = makeArm(1);

    function makeLeg(side) {
      const hip = new THREE.Group(); hip.position.set(side * 0.096, -0.04, 0); hips.add(hip);
      const thigh = new THREE.Mesh(getGeo('h_th', () => new THREE.CylinderGeometry(0.076, 0.06, 0.42, 12)), pantsMat); thigh.position.y = -0.21; thigh.castShadow = true; hip.add(thigh);
      const knee = new THREE.Group(); knee.position.y = -0.42; hip.add(knee);
      const shin = new THREE.Mesh(getGeo('h_sn', () => new THREE.CylinderGeometry(0.056, 0.046, 0.40, 12)), pantsMat); shin.position.y = -0.20; shin.castShadow = true; knee.add(shin);
      const shoe = new THREE.Mesh(getGeo('h_shoe', () => new THREE.BoxGeometry(0.096, 0.068, 0.215)), shoeMat); shoe.position.set(0, -0.415, 0.04); shoe.castShadow = true; knee.add(shoe);
      const sole = new THREE.Mesh(getGeo('h_sole', () => new THREE.BoxGeometry(0.1, 0.022, 0.22)), soleMat); sole.position.set(0, -0.448, 0.04); knee.add(sole);
      return { hip, knee, shoe };
    }
    const leftLeg = makeLeg(-1), rightLeg = makeLeg(1);

    root.scale.set(sc, sc, sc);
    root.userData.joints = { hips, torso, head, headMesh, faceMat, faceOpen, faceBlink, leftShoulder: leftArm.shoulder, leftElbow: leftArm.elbow, rightShoulder: rightArm.shoulder, rightElbow: rightArm.elbow, leftHip: leftLeg.hip, leftKnee: leftLeg.knee, rightHip: rightLeg.hip, rightKnee: rightLeg.knee, blinkTimer: 1.8 + (seed % 29) * 0.1, isBlinking: false };
    root.leftArm = root.userData.leftArm = leftArm.shoulder; root.rightArm = root.userData.rightArm = rightArm.shoulder;
    root.leftLeg = root.userData.leftLeg = leftLeg.hip; root.rightLeg = root.userData.rightLeg = rightLeg.hip;
    root.head = root.userData.head = head; root.torso = root.userData.torso = torso;
    root.group = root; root.mesh = root; root.obj = root; root.pos = root.position;
    return root;
  };
  RF.buildHuman = RF.createHumanModel;

  RF.animateHumanModel = function animateHumanModel(model, state, dt, phase) {
    if (!model || !model.userData || !model.userData.joints) return;
    const j = model.userData.joints, st = state || {}, mode = st.mode || 'idle', spd = st.speed || 0, p = phase || 0;
    j.blinkTimer -= dt || 0.016;
    if (j.blinkTimer <= 0) {
      j.isBlinking = !j.isBlinking;
      j.blinkTimer = j.isBlinking ? 0.13 : 2.6 + Math.random() * 2.8;
      if (j.faceMat) { j.faceMat.map = j.isBlinking ? j.faceBlink : j.faceOpen; j.faceMat.needsUpdate = true; }
    }
    if (mode === 'walk' || mode === 'run' || spd > 0.35) {
      const amp = mode === 'run' ? 0.85 : 0.48, s = Math.sin(p);
      j.leftHip.rotation.x = s * amp; j.rightHip.rotation.x = -s * amp;
      j.leftKnee.rotation.x = Math.max(0, -s * amp * 0.75); j.rightKnee.rotation.x = Math.max(0, s * amp * 0.75);
      j.leftShoulder.rotation.set(-s * amp * 0.7, 0, 0); j.rightShoulder.rotation.set(s * amp * 0.7, 0, 0);
      j.hips.position.y = 0.91 + Math.abs(Math.cos(p)) * (mode === 'run' ? 0.05 : 0.02);
    } else if (mode === 'salute') {
      j.leftHip.rotation.x = j.rightHip.rotation.x = j.leftKnee.rotation.x = j.rightKnee.rotation.x = 0;
      j.leftShoulder.rotation.set(0, 0, -0.05); j.rightShoulder.rotation.set(-1.35, 0, 0.25); j.rightElbow.rotation.x = -1.65;
      j.hips.position.y = 0.91;
    } else {
      const b = Math.sin(p * 1.1);
      j.leftHip.rotation.x = j.rightHip.rotation.x = j.leftKnee.rotation.x = j.rightKnee.rotation.x = 0;
      j.leftShoulder.rotation.set(b * 0.03, 0, -0.04); j.rightShoulder.rotation.set(-b * 0.03, 0, 0.04); j.rightElbow.rotation.x = -0.15;
      j.hips.position.y = 0.91 + b * 0.008;
    }
  };

  const NPC_ROSTER = [
    { name: 'Capt. Vikram', role: 'West Gate Guard', accent: '#84cc16', skin: '#b98664', shirt: '#4b5740', pants: '#3b4432', pattern: 'camo', headwear: 'army_helmet', facialHair: true, line: 'Main Gate clear! Proceed safely into Ridgefront Air Base.', waypoints: [[274, 152]], isGuard: true },
    { name: 'Sgt. Roshan', role: 'North Gate Guard', accent: '#84cc16', skin: '#c49370', shirt: '#4b5740', pants: '#3b4432', pattern: 'camo', headwear: 'army_helmet', line: 'North Gate automated barrier active.', waypoints: [[368, 108]], isGuard: true },
    { name: 'Cmdr. Arjun', role: 'Base Commander', accent: '#f59e0b', skin: '#bf8e6b', shirt: '#3f4a36', pants: '#2f3828', pattern: 'camo', headwear: 'cap', facialHair: true, line: 'F-22 Stealth, Cargo Airliner & SkyProp are fueled on Runway 09/27.', waypoints: [[322, 146], [336, 150]], speed: 1.5 },
    { name: 'Lt. Ananya', role: 'ATC Officer', accent: '#38bdf8', skin: '#cfa284', shirt: '#1e3a5f', pants: '#0f172a', headwear: 'cap', line: 'Radar online. Clear skies across Crestview Bay!', waypoints: [[392, 154], [404, 154]], speed: 1.4 },
    { name: 'Tech Deepak', role: 'Ground Crew', accent: '#a3e635', skin: '#b5805e', shirt: '#d9f99d', pants: '#334155', pattern: 'hivis', headwear: 'hardhat', line: 'Twin-prop engines inspected and ready!', waypoints: [[376, 224], [392, 224]], speed: 1.6 },
    { name: 'Pilot Maya', role: 'Test Pilot', accent: '#f97316', skin: '#d4a688', shirt: '#374151', pants: '#1f2937', headwear: 'pilot_helmet', line: 'Press E near any aircraft to hop in and fly!', waypoints: [[422, 188], [422, 206]], speed: 1.7 },
    { name: 'Spec. Kiran', role: 'Tank Mechanic', accent: '#84cc16', skin: '#c08f6c', shirt: '#4b5740', pants: '#333b2b', pattern: 'camo', headwear: 'army_helmet', line: 'MBT-90 armor plates checked and topped up.', waypoints: [[326, 260], [326, 278]], speed: 1.4 },
    { name: 'Officer Sita', role: 'Traffic Police', accent: '#38bdf8', skin: '#cfa182', shirt: '#1d4ed8', pants: '#1e293b', headwear: 'cap', line: 'Traffic lights keep Metro City safe.', waypoints: [[-108, 12], [-108, -12]], speed: 1.8 },
    { name: 'Aarav', role: 'Metro Commuter', accent: '#60a5fa', skin: '#d3a585', shirt: '#2563eb', pants: '#334155', line: 'Heading downtown to Metro Tower!', waypoints: [[-168, -28], [-202, -28]], speed: 2.0 },
    { name: 'Priya', role: 'Architect', accent: '#f472b6', skin: '#d9ae8f', shirt: '#db2777', pants: '#1f2937', line: 'The Flower Garden fountain looks amazing from up high.', waypoints: [[-184, -46], [-184, -72]], speed: 1.8 },
    { name: 'Nabin', role: 'Harbor Worker', accent: '#fb923c', skin: '#b88360', shirt: '#ea580c', pants: '#334155', headwear: 'hardhat', line: 'Ships arriving at Harbor City before sunset.', waypoints: [[172, -32], [202, -32]], speed: 1.7 },
    { name: 'Sunita', role: 'Merchant', accent: '#facc15', skin: '#c89673', shirt: '#ca8a04', pants: '#44403c', line: 'Fresh tea near Heritage Square!', waypoints: [[-164, 186], [-180, 206]], speed: 1.5 },
    { name: 'Elder Hari', role: 'Village Elder', accent: '#34d399', skin: '#ba8966', shirt: '#047857', pants: '#3f3f46', facialHair: true, line: 'Welcome to Heritage Village, traveler.', waypoints: [[-174, 198]] },
    { name: 'Kavita', role: 'Botanist', accent: '#4ade80', skin: '#d2a282', shirt: '#16a34a', pants: '#374151', line: 'Over 200 blooming flowers surround this stone fountain!', waypoints: [[-286, 155], [-304, 155]], speed: 1.6 },
    { name: 'Ramesh', role: 'Gardener', accent: '#22c55e', skin: '#b78260', shirt: '#15803d', pants: '#3f3f46', headwear: 'cap', line: 'Morning mist keeps the pergola vines lush.', waypoints: [[-295, 144], [-295, 166]], speed: 1.4 },
    { name: 'Bikash', role: 'Runner', accent: '#38bdf8', skin: '#c59270', shirt: '#0284c7', pants: '#0f172a', line: 'Great weather for a sprint across the bridge!', waypoints: [[-80, 14], [80, 14]], speed: 3.4 },
    { name: 'Anita', role: 'Photographer', accent: '#c084fc', skin: '#d6a98a', shirt: '#7c3aed', pants: '#1f2937', line: 'Sunset over Crestview Bay makes incredible photos.', waypoints: [[-196, -248], [-212, -248]], speed: 1.5 },
    { name: 'Suresh', role: 'Engineer', accent: '#fbbf24', skin: '#bf8b68', shirt: '#d97706', pants: '#334155', headwear: 'hardhat', line: 'All three river bridges passed load inspection.', waypoints: [[148, 12], [176, 12]], speed: 1.7 },
    { name: 'Meera', role: 'Doctor', accent: '#2dd4bf', skin: '#d4a688', shirt: '#0d9488', pants: '#f1f5f9', line: 'Drive carefully and tap H to honk at crosswalks.', waypoints: [[-144, -102], [-144, -124]], speed: 1.6 },
    { name: 'Dev', role: 'Ranger', accent: '#a3e635', skin: '#bc8a67', shirt: '#3f6212', pants: '#292524', headwear: 'cap', line: 'East Valley Jungle is packed with wildlife today.', waypoints: [[296, -86], [312, -86]], speed: 1.6 }
  ];

  let npcsInitialized = false, birdsGroup = null, pollenPoints = null;
  const birds = [], activeGreeting = { timer: 0, el: null };
  function spawnNPCs() {
    if (!RF.scene) return;
    npcsInitialized = true;
    RF.npcs.forEach(o => { if (o && o.mesh && o.mesh.parent) o.mesh.parent.remove(o.mesh); });
    RF.npcs = [];
    NPC_ROSTER.forEach((def, idx) => {
      const mesh = RF.createHumanModel(Object.assign({}, def, { seed: 300 + idx * 31 }));
      const tag = createNameTagSprite(def.name, def.role, def.accent); mesh.add(tag);
      const start = def.waypoints[0]; mesh.position.set(start[0], safeSurfaceY(start[0], start[1]), start[1]); mesh.rotation.y = (idx * 1.1) % (Math.PI * 2);
      RF.scene.add(mesh);
      const entry = { id: idx, name: def.name, role: def.role, line: def.line, accent: def.accent, isGuard: !!def.isGuard, saluteCooldown: 0, tag, waypoints: def.waypoints, wpIndex: def.waypoints.length > 1 ? 1 : 0, speed: def.speed || 0, phase: idx * 0.9, yaw: mesh.rotation.y, waitTimer: 0, greetTimer: 0, currentSpeed: 0 };
      ensureAlias(entry, mesh); RF.npcs.push(entry);
    });
    if (!birdsGroup) {
      birdsGroup = new THREE.Group();
      const bm = new THREE.MeshBasicMaterial({ color: '#1e2430', side: THREE.DoubleSide }), wg = new THREE.PlaneGeometry(0.95, 0.34);
      [{ x: 0, z: -40, r: 90, y: 46 }, { x: -295, z: 155, r: 58, y: 34 }, { x: 365, z: -105, r: 85, y: 48 }].forEach((c, ci) => {
        for (let i = 0; i < 6; i++) {
          const g = new THREE.Group(), wL = new THREE.Mesh(wg, bm), wR = new THREE.Mesh(wg, bm);
          wL.position.x = -0.46; wR.position.x = 0.46; g.add(wL, wR); birdsGroup.add(g);
          birds.push({ group: g, wL, wR, cx: c.x, cz: c.z, radius: c.r * (0.65 + (i % 3) * 0.25), baseY: c.y + (i % 4) * 4.5, angle: (i / 6) * Math.PI * 2 + ci, angSpeed: 0.16 + (i % 3) * 0.05, flapPhase: i * 1.4 });
        }
      });
      RF.scene.add(birdsGroup);
    }
    if (!pollenPoints) {
      const n = 80, arr = new Float32Array(n * 3), rng = createRng(9042), gy = safeSurfaceY(-295, 155);
      for (let i = 0; i < n; i++) { arr[i * 3] = -295 + (rng() - 0.5) * 80; arr[i * 3 + 1] = gy + 0.8 + rng() * 3.6; arr[i * 3 + 2] = 155 + (rng() - 0.5) * 62; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      pollenPoints = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#fde68a', size: 0.34, transparent: true, opacity: 0.72, depthWrite: false }));
      RF.scene.add(pollenPoints);
    }
  }

  RF.getNearestNPC = function (maxDist) {
    const p = getPlayerPos(); if (!p || !RF.npcs.length) return null;
    let best = null, bestD = maxDist || 4.2;
    for (const n of RF.npcs) {
      if (!n || !n.mesh || !n.mesh.position) continue;
      const d = Math.hypot(n.mesh.position.x - p.x, n.mesh.position.z - p.z);
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  };
  RF.interactNPC = function (npc) {
    const target = npc || RF.getNearestNPC(4.5); if (!target) return false;
    target.greetTimer = 4.2; target.waitTimer = Math.max(target.waitTimer || 0, 3.8);
    if (RF.sfx) { if (target.isGuard || (target.role || '').includes('Commander')) RF.sfx.salute(); else RF.sfx.chime(); }
    if (!activeGreeting.el) {
      const el = document.createElement('div');
      el.style.cssText = 'position:fixed;bottom:92px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,0.88);color:#f8fafc;padding:10px 16px;border-radius:12px;border:1px solid rgba(148,163,184,0.35);font:13px/1.35 system-ui,sans-serif;max-width:340px;text-align:center;pointer-events:none;opacity:0;transition:opacity .25s;z-index:40;';
      document.body.appendChild(el); activeGreeting.el = el;
    }
    activeGreeting.el.innerHTML = `<div style="font-weight:700;color:${target.accent};margin-bottom:2px;">${target.name} <span style="opacity:.72;font-weight:600;font-size:11px;">· ${target.role}</span></div><div>“${target.line}”</div>`;
    activeGreeting.el.style.opacity = '1'; activeGreeting.timer = 5.0; return true;
  };
  RF.updateNPCs = function (dt) {
    dt = clamp(dt || 0.016, 0.001, 0.08);
    if (!npcsInitialized) spawnNPCs();
    const pPos = getPlayerPos(), tNow = performance.now() * 0.001;
    if (activeGreeting.timer > 0) { activeGreeting.timer -= dt; if (activeGreeting.timer <= 0 && activeGreeting.el) activeGreeting.el.style.opacity = '0'; }
    for (let i = 0; i < RF.npcs.length; i++) {
      const n = RF.npcs[i]; if (!n || !n.mesh || !n.mesh.position) continue;
      if (!n.group) ensureAlias(n, n.mesh);
      const pos = n.mesh.position, distP = pPos ? Math.hypot(pPos.x - pos.x, pPos.z - pos.z) : 999;
      if (n.tag && n.tag.material) { n.tag.visible = distP < 24; if (n.tag.visible) n.tag.material.opacity = clamp(1 - (distP - 9) / 15, 0.1, 0.96); }
      if (distP > 140) continue;
      if (n.greetTimer > 0) n.greetTimer -= dt; if (n.waitTimer > 0) n.waitTimer -= dt; if (n.saluteCooldown > 0) n.saluteCooldown -= dt;
      let animMode = 'idle', moveSpd = 0;
      if (n.isGuard && distP < 7.0) { animMode = 'salute'; if (pPos) n.yaw = Math.atan2(pPos.x - pos.x, pPos.z - pos.z); if (n.saluteCooldown <= 0) { n.saluteCooldown = 14; if (RF.sfx) RF.sfx.salute(); } }
      else if (n.waypoints.length > 1 && n.waitTimer <= 0 && n.greetTimer <= 0) {
        const wp = n.waypoints[n.wpIndex], dx = wp[0] - pos.x, dz = wp[1] - pos.z, d = Math.hypot(dx, dz);
        if (d < 0.7) { n.wpIndex = (n.wpIndex + 1) % n.waypoints.length; n.waitTimer = 1.1; }
        else { moveSpd = n.speed || 1.6; pos.x += (dx / d) * moveSpd * dt; pos.z += (dz / d) * moveSpd * dt; pos.y = safeSurfaceY(pos.x, pos.z); n.yaw = Math.atan2(dx, dz); animMode = moveSpd > 2.6 ? 'run' : 'walk'; }
      } else if (n.greetTimer > 0 && pPos) n.yaw = Math.atan2(pPos.x - pos.x, pPos.z - pos.z);
      n.mesh.rotation.y = n.yaw; n.phase += dt * (moveSpd > 0 ? moveSpd * 3.8 : 2.1); n.currentSpeed = moveSpd;
      RF.animateHumanModel(n.mesh, { speed: moveSpd, mode: animMode }, dt, n.phase);
    }
    birds.forEach((b, i) => { b.angle += b.angSpeed * dt; b.flapPhase += 6.2 * dt; b.group.position.set(b.cx + Math.cos(b.angle) * b.radius, b.baseY + Math.sin(tNow + i) * 1.4, b.cz + Math.sin(b.angle) * b.radius); b.group.rotation.y = -b.angle; const f = Math.sin(b.flapPhase) * 0.45; b.wL.rotation.z = f; b.wR.rotation.z = -f; });
    if (pollenPoints) pollenPoints.position.y = Math.sin(tNow * 0.6) * 0.35;
  };
  if (RF.scene) spawnNPCs();
})();