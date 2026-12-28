/* ============================================================================
 * RIDGEFRONT 3D — js/npcs.js
 * Realism v5 — Part 2 of 3
 * ----------------------------------------------------------------------------
 * Features:
 *  1. Realistic Human Character Builder (RF.createHumanModel)
 *     - True ~7.5-head adult proportions (no anime spheres or boxy limbs)
 *     - Procedural Canvas PBR-style face textures: natural skin undertones,
 *       almond eyes (sclera, colored iris, pupil, eyelids, specular glint),
 *       brows, nose bridge/nostrils, lips, cheek warmth, facial hair options
 *     - Procedural clothing fabric textures (cotton, denim, wool, leather,
 *       military woodland camo, flight suit, high-vis safety mesh)
 *     - Sculpted neck, jaw, cheekbones, 3D ears, layered hair & headwear
 *       (caps, hardhats, berets, army helmets, pilot helmets, aviators)
 *     - Articulated multi-segment limbs (shoulder/elbow/wrist, hip/knee/ankle)
 *       with detailed hands, cuffs, shoes/boots, soles, belts, collars & props
 *     - Soft ground contact shadow disc & subtle breathing/blinking animation
 *  2. 20 Realistic Grounded NPCs across Metro City, Harbor City, Crestview Bay,
 *     Heritage Village, Flower Garden, Jungle Edge & Walled Army Base/Airport
 *     - West & North Gate Guards, Fighter Pilot, Chief Mechanic, Base Commander,
 *       Runway Ground Marshall with animated orange wands
 *  3. Smart Pedestrian AI & Vehicle Safety
 *     - Terrain & bridge-deck snapping via RF.getSurfaceY
 *     - Wall/collider avoidance via RF.resolveCircle
 *     - Vehicle-proximity braking, sidestepping & crosswalk awareness
 *     - Player head-tracking, contextual greetings & distance-faded name tags
 *  4. Web Audio Synthesizer (RF.sfx) — chime, thud, boom, step, gateBeep,
 *     radioClick, whistle, salute, horn, ambientChirp (zero external audio!)
 *  5. Lightweight Soaring Birds & Flower Garden Pollen Motes
 * ============================================================================ */

(function () {
  'use strict';

  const RF = (window.RF = window.RF || {});
  RF.NPC_BUILD = 'REALISM-V5-P2';

  // --------------------------------------------------------------------------
  // 1. DETERMINISTIC SEEDED PRNG & MATH HELPERS
  // --------------------------------------------------------------------------
  function createRng(seed) {
    let s = (seed >>> 0) || 1337;
    return function next() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpAngle(a, b, t) {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  }

  function hexToRgb(hex) {
    const clean = (hex || '#c89b7b').replace('#', '');
    const num = parseInt(clean.length === 3
      ? clean.split('').map(c => c + c).join('')
      : clean, 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255
    };
  }

  function shadeHex(hex, factor) {
    const c = hexToRgb(hex);
    const r = clamp(Math.round(c.r * factor), 0, 255);
    const g = clamp(Math.round(c.g * factor), 0, 255);
    const b = clamp(Math.round(c.b * factor), 0, 255);
    return `rgb(${r},${g},${b})`;
  }

  function mixHex(hexA, hexB, t) {
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    const r = Math.round(lerp(a.r, b.r, t));
    const g = Math.round(lerp(a.g, b.g, t));
    const bl = Math.round(lerp(a.b, b.b, t));
    return `rgb(${r},${g},${bl})`;
  }

  function safeSurfaceY(x, z) {
    try {
      if (typeof RF.getSurfaceY === 'function') return RF.getSurfaceY(x, z);
      if (typeof RF.terrainY === 'function') return RF.terrainY(x, z);
      if (typeof RF.groundY === 'function') return RF.groundY(x, z);
      if (typeof RF.getHeight === 'function') return RF.getHeight(x, z);
    } catch (_) { /* ignore */ }
    return 0;
  }

  function safeResolveCircle(x, z, r, y, h) {
    try {
      if (typeof RF.resolveCircle === 'function') {
        const res = RF.resolveCircle(x, z, r, y, h);
        if (res && typeof res.x === 'number' && typeof res.z === 'number') {
          return res;
        }
      }
    } catch (_) { /* ignore */ }
    return { x, z, hit: false };
  }

  function safeHitVehicle(x, z, r, ignore) {
    try {
      if (typeof RF.hitAnyVehicle === 'function') {
        return RF.hitAnyVehicle(x, z, r, ignore || null);
      }
    } catch (_) { /* ignore */ }
    return null;
  }

  function getPlayerPos() {
    if (RF.player && RF.player.position) return RF.player.position;
    if (RF.player && RF.player.mesh && RF.player.mesh.position) return RF.player.mesh.position;
    if (RF.camera && RF.camera.position) return RF.camera.position;
    return null;
  }

  // --------------------------------------------------------------------------
  // 2. WEB AUDIO SYNTHESIZER (RF.sfx)
  // --------------------------------------------------------------------------
  const audioState = {
    ctx: null,
    muted: false,
    unlocked: false,
    lastStep: 0,
    lastChirp: 0
  };

  function getAudioCtx() {
    if (audioState.muted) return null;
    if (!audioState.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        audioState.ctx = new AC();
      } catch (_) {
        return null;
      }
    }
    if (audioState.ctx && audioState.ctx.state === 'suspended') {
      audioState.ctx.resume().catch(() => {});
    }
    return audioState.ctx;
  }

  function unlockAudioOnce() {
    if (audioState.unlocked) return;
    audioState.unlocked = true;
    getAudioCtx();
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pointerdown', unlockAudioOnce, { once: true, passive: true });
    window.addEventListener('keydown', unlockAudioOnce, { once: true, passive: true });
  }

  function playTone(freqStart, freqEnd, duration, type, gainPeak, delay) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
    if (freqEnd && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak || 0.08, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoiseBurst(duration, cutoffHz, gainPeak, qVal) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoffHz || 900;
    filter.Q.value = qVal || 1.2;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(gainPeak || 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  RF.sfx = Object.assign(RF.sfx || {}, {
    setMuted(m) { audioState.muted = !!m; },
    isMuted() { return audioState.muted; },
    chime() {
      playTone(587.33, 587.33, 0.14, 'triangle', 0.07, 0);
      playTone(880.0, 880.0, 0.22, 'sine', 0.06, 0.09);
    },
    thud() {
      playTone(135, 42, 0.18, 'triangle', 0.12, 0);
      playNoiseBurst(0.11, 340, 0.09, 0.8);
    },
    boom() {
      playTone(110, 26, 0.65, 'sawtooth', 0.16, 0);
      playNoiseBurst(0.75, 580, 0.18, 0.7);
      playNoiseBurst(0.35, 1900, 0.07, 1.4);
    },
    step(sprint) {
      const now = performance.now();
      const gap = sprint ? 260 : 410;
      if (now - audioState.lastStep < gap) return;
      audioState.lastStep = now;
      playNoiseBurst(0.055, sprint ? 820 : 540, sprint ? 0.045 : 0.028, 1.0);
    },
    gateBeep() {
      playTone(980, 980, 0.08, 'square', 0.03, 0);
      playTone(1240, 1240, 0.09, 'square', 0.03, 0.11);
    },
    radioClick() {
      playNoiseBurst(0.045, 2200, 0.04, 2.0);
      playTone(1450, 1180, 0.05, 'sine', 0.025, 0.01);
    },
    salute() {
      playTone(440, 554.37, 0.12, 'triangle', 0.05, 0);
      playTone(659.25, 659.25, 0.18, 'sine', 0.045, 0.08);
    },
    horn() {
      playTone(392, 388, 0.24, 'sawtooth', 0.035, 0);
      playTone(494, 488, 0.24, 'sawtooth', 0.03, 0);
    },
    chirp() {
      const now = performance.now();
      if (now - audioState.lastChirp < 4500) return;
      audioState.lastChirp = now;
      playTone(2300, 3100, 0.07, 'sine', 0.018, 0);
      playTone(2900, 2200, 0.06, 'sine', 0.015, 0.09);
    }
  });

  // --------------------------------------------------------------------------
  // 3. PROCEDURAL REALISTIC TEXTURE CACHE (SKIN, FACE, FABRIC, CAMO, NAME TAG)
  // --------------------------------------------------------------------------
  const texCache = {
    faces: new Map(),
    fabrics: new Map(),
    shadows: null
  };

  function getShadowTexture() {
    if (texCache.shadows) return texCache.shadows;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    g.addColorStop(0, 'rgba(0,0,0,0.42)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    texCache.shadows = tex;
    return tex;
  }

  function createFabricTexture(baseHex, pattern, accentHex, seed) {
    const key = `${baseHex}|${pattern}|${accentHex || ''}|${seed || 1}`;
    if (texCache.fabrics.has(key)) return texCache.fabrics.get(key);

    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const rng = createRng(seed || 77);

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 128);

    if (pattern === 'camo') {
      const palette = [
        shadeHex(baseHex, 0.72),
        shadeHex(baseHex, 1.18),
        '#3b3d2b',
        '#28291f',
        '#6a6347'
      ];
      for (let i = 0; i < 42; i++) {
        ctx.fillStyle = palette[Math.floor(rng() * palette.length)];
        ctx.beginPath();
        const cx = rng() * 128;
        const cy = rng() * 128;
        const rx = 10 + rng() * 20;
        const ry = 7 + rng() * 14;
        ctx.ellipse(cx, cy, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (pattern === 'denim') {
      ctx.strokeStyle = shadeHex(baseHex, 1.16);
      ctx.lineWidth = 1;
      for (let i = -128; i < 256; i += 4) {
        ctx.globalAlpha = 0.22;
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 128, 128);
        ctx.stroke();
      }
      ctx.strokeStyle = shadeHex(baseHex, 0.78);
      for (let y = 0; y < 128; y += 3) {
        ctx.globalAlpha = 0.14;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(128, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (pattern === 'hivis') {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = shadeHex(baseHex, 0.85);
      for (let y = 2; y < 128; y += 6) {
        for (let x = 2; x < 128; x += 6) {
          ctx.fillRect(x, y, 2, 2);
        }
      }
      ctx.fillStyle = '#dde4ec';
      ctx.fillRect(0, 44, 128, 12);
      ctx.fillRect(0, 86, 128, 12);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.55;
      ctx.fillRect(0, 48, 128, 4);
      ctx.fillRect(0, 90, 128, 4);
      ctx.globalAlpha = 1;
    } else if (pattern === 'wool' || pattern === 'cotton') {
      const dark = shadeHex(baseHex, 0.88);
      const light = shadeHex(baseHex, 1.1);
      for (let y = 0; y < 128; y += 4) {
        ctx.fillStyle = y % 8 === 0 ? dark : light;
        ctx.globalAlpha = pattern === 'wool' ? 0.16 : 0.09;
        ctx.fillRect(0, y, 128, 2);
      }
      for (let x = 0; x < 128; x += 6) {
        ctx.fillStyle = dark;
        ctx.globalAlpha = 0.08;
        ctx.fillRect(x, 0, 1, 128);
      }
      ctx.globalAlpha = 1;
    } else if (pattern === 'flight') {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = shadeHex(baseHex, 0.72);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(64, 0);
      ctx.lineTo(64, 128);
      ctx.stroke();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = shadeHex(baseHex, 1.25);
      ctx.beginPath();
      ctx.moveTo(60, 0);
      ctx.lineTo(60, 128);
      ctx.moveTo(68, 0);
      ctx.lineTo(68, 128);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (accentHex) {
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.25;
      ctx.fillRect(0, 0, 128, 6);
      ctx.globalAlpha = 1;
    }

    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
      ctx.fillRect(rng() * 128, rng() * 128, 2, 2);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    texCache.fabrics.set(key, tex);
    return tex;
  }

  function createFaceTexture(opts, blinking) {
    const skin = opts.skin || '#d7a886';
    const eyeColor = opts.eyeColor || '#4a3728';
    const hairColor = opts.hairColor || '#261d17';
    const facialHair = opts.facialHair || 'none';
    const lipTone = opts.lipTone || mixHex(skin, '#8d4745', 0.42);
    const key = `${skin}|${eyeColor}|${hairColor}|${facialHair}|${lipTone}|${blinking ? 'b' : 'o'}|${opts.gender || 'm'}`;
    if (texCache.faces.has(key)) return texCache.faces.get(key);

    const W = 256;
    const H = 256;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    const skinGrad = ctx.createLinearGradient(0, 0, 0, H);
    skinGrad.addColorStop(0, shadeHex(skin, 0.94));
    skinGrad.addColorStop(0.4, skin);
    skinGrad.addColorStop(0.85, shadeHex(skin, 0.92));
    skinGrad.addColorStop(1, shadeHex(skin, 0.8));
    ctx.fillStyle = skinGrad;
    ctx.fillRect(0, 0, W, H);

    const cheekColor = mixHex(skin, '#c86c5c', 0.22);
    const drawSoftOval = (x, y, rx, ry, color, alpha) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(rx, ry);
      const rg = ctx.createRadialGradient(0, 0, 0.1, 0, 0, 1);
      rg.addColorStop(0, color);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = alpha;
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const cx = W * 0.5;
    drawSoftOval(cx - 26, 134, 18, 12, cheekColor, 0.35);
    drawSoftOval(cx + 26, 134, 18, 12, cheekColor, 0.35);
    drawSoftOval(cx, 128, 11, 14, shadeHex(skin, 1.07), 0.28);
    drawSoftOval(cx, 92, 24, 14, shadeHex(skin, 1.06), 0.22);
    drawSoftOval(cx, 186, 26, 12, shadeHex(skin, 0.72), 0.28);
    drawSoftOval(cx - 20, 114, 14, 9, shadeHex(skin, 0.74), 0.32);
    drawSoftOval(cx + 20, 114, 14, 9, shadeHex(skin, 0.74), 0.32);

    ctx.strokeStyle = shadeHex(hairColor, 0.92);
    ctx.lineCap = 'round';
    ctx.lineWidth = opts.gender === 'f' ? 2.6 : 3.6;
    ctx.beginPath();
    ctx.moveTo(cx - 30, 104);
    ctx.quadraticCurveTo(cx - 19, 98, cx - 10, 102);
    ctx.moveTo(cx + 30, 104);
    ctx.quadraticCurveTo(cx + 19, 98, cx + 10, 102);
    ctx.stroke();

    const drawEye = (ex, ey, dir) => {
      if (blinking) {
        ctx.strokeStyle = shadeHex(skin, 0.52);
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(ex - 8, ey + 1);
        ctx.quadraticCurveTo(ex, ey + 4, ex + 8, ey + 1);
        ctx.stroke();
        return;
      }

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ex - 8.5, ey);
      ctx.quadraticCurveTo(ex, ey - 5.2, ex + 8.5, ey);
      ctx.quadraticCurveTo(ex, ey + 4.4, ex - 8.5, ey);
      ctx.closePath();
      ctx.fillStyle = '#ece9e4';
      ctx.fill();
      ctx.clip();

      ctx.fillStyle = eyeColor;
      ctx.beginPath();
      ctx.arc(ex, ey, 3.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = shadeHex(eyeColor, 0.55);
      ctx.lineWidth = 0.9;
      ctx.stroke();

      ctx.fillStyle = '#0e0e11';
      ctx.beginPath();
      ctx.arc(ex, ey, 1.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(ex - 10, ey - 6, 20, 3);

      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(ex + 1.1 * dir, ey - 1.2, 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = '#1b1512';
      ctx.lineWidth = opts.gender === 'f' ? 1.8 : 1.3;
      ctx.beginPath();
      ctx.moveTo(ex - 8.8, ey);
      ctx.quadraticCurveTo(ex, ey - 5.6, ex + 8.8, ey);
      ctx.stroke();

      ctx.strokeStyle = shadeHex(skin, 0.65);
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(ex - 7.5, ey - 4.4);
      ctx.quadraticCurveTo(ex, ey - 8.0, ex + 7.5, ey - 4.4);
      ctx.stroke();
    };

    drawEye(cx - 19, 114, -1);
    drawEye(cx + 19, 114, 1);

    ctx.strokeStyle = shadeHex(skin, 0.68);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 3.8, 120);
    ctx.quadraticCurveTo(cx - 5.2, 134, cx - 6.8, 139);
    ctx.moveTo(cx + 3.8, 120);
    ctx.quadraticCurveTo(cx + 5.2, 134, cx + 6.8, 139);
    ctx.stroke();

    ctx.fillStyle = shadeHex(skin, 0.45);
    ctx.beginPath();
    ctx.ellipse(cx - 3.6, 141, 2.2, 1.3, 0.25, 0, Math.PI * 2);
    ctx.ellipse(cx + 3.6, 141, 2.2, 1.3, -0.25, 0, Math.PI * 2);
    ctx.fill();

    if (facialHair === 'stubble') {
      ctx.fillStyle = shadeHex(hairColor, 0.9);
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.ellipse(cx, 162, 26, 20, 0, 0, Math.PI);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (facialHair === 'beard') {
      ctx.fillStyle = shadeHex(hairColor, 0.85);
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.moveTo(cx - 28, 145);
      ctx.quadraticCurveTo(cx - 27, 178, cx, 184);
      ctx.quadraticCurveTo(cx + 27, 178, cx + 28, 145);
      ctx.quadraticCurveTo(cx + 20, 152, cx + 10, 154);
      ctx.quadraticCurveTo(cx, 150, cx - 10, 154);
      ctx.quadraticCurveTo(cx - 20, 152, cx - 28, 145);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (facialHair === 'mustache') {
      ctx.fillStyle = shadeHex(hairColor, 0.85);
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(cx - 14, 150);
      ctx.quadraticCurveTo(cx - 4, 144, cx, 148);
      ctx.quadraticCurveTo(cx + 4, 144, cx + 14, 150);
      ctx.quadraticCurveTo(cx, 153, cx - 14, 150);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = lipTone;
    ctx.beginPath();
    ctx.moveTo(cx - 12, 156);
    ctx.quadraticCurveTo(cx - 4, 153, cx, 155);
    ctx.quadraticCurveTo(cx + 4, 153, cx + 12, 156);
    ctx.quadraticCurveTo(cx, 161.5, cx - 12, 156);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = shadeHex(lipTone, 0.58);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - 11.5, 156);
    ctx.quadraticCurveTo(cx, 157.4, cx + 11.5, 156);
    ctx.stroke();

    const rng = createRng(cx * 3 + H);
    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(60,30,15,0.028)';
      ctx.fillRect(rng() * W, rng() * H, 2, 2);
    }

    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    texCache.faces.set(key, tex);
    return tex;
  }

  function createNameTagSprite(name, role, accentHex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 68;
    const ctx = c.getContext('2d');

    ctx.fillStyle = 'rgba(12, 17, 26, 0.78)';
    ctx.beginPath();
    const r = 12;
    ctx.moveTo(r, 8);
    ctx.lineTo(256 - r, 8);
    ctx.quadraticCurveTo(256 - 4, 8, 256 - 4, 8 + r);
    ctx.lineTo(256 - 4, 60 - r);
    ctx.quadraticCurveTo(256 - 4, 60, 256 - r, 60);
    ctx.lineTo(r, 60);
    ctx.quadraticCurveTo(4, 60, 4, 60 - r);
    ctx.lineTo(4, 8 + r);
    ctx.quadraticCurveTo(4, 8, r, 8);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = accentHex || '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 21px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(name, 128, 32);

    ctx.fillStyle = accentHex || '#93c5fd';
    ctx.font = '600 14px system-ui, -apple-system, sans-serif';
    ctx.fillText(role.toUpperCase(), 128, 50);

    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(1.65, 0.44, 1);
    sp.position.y = 2.18;
    sp.renderOrder = 20;
    return sp;
  }

  // --------------------------------------------------------------------------
  // 4. REALISTIC HUMAN MODEL BUILDER (RF.createHumanModel)
  // --------------------------------------------------------------------------
  const sharedGeo = {};
  function getGeo(key, factory) {
    if (!sharedGeo[key]) sharedGeo[key] = factory();
    return sharedGeo[key];
  }

  function makeRoundedLimbGeo(key, topR, botR, len) {
    return getGeo(key, () => new THREE.CylinderGeometry(topR, botR, len, 12, 1));
  }

  RF.createHumanModel = function createHumanModel(opts) {
    opts = opts || {};
    const heightScale = opts.scale || (opts.gender === 'f' ? 0.96 : 1.0);
    const buildWidth = opts.buildWidth || (opts.gender === 'f' ? 0.91 : 1.0);
    const skinHex = opts.skin || '#d7a886';
    const shirtHex = opts.shirt || opts.jacket || '#2d4b6e';
    const pantsHex = opts.pants || '#252d3a';
    const shoeHex = opts.shoes || '#1e1f22';
    const hairHex = opts.hairColor || opts.hair || '#261d17';
    const eyeHex = opts.eyeColor || '#4a3728';
    const fabricPattern = opts.fabric || 'cotton';
    const pantsPattern = opts.pantsFabric || 'denim';
    const hairStyle = opts.hairStyle || 'short_crop';
    const headwear = opts.headwear || 'none';
    const prop = opts.prop || 'none';
    const seed = opts.seed || 101;
    const isMilitary = opts.isMilitary || fabricPattern === 'camo' || fabricPattern === 'flight';

    const root = new THREE.Group();
    root.name = opts.name || 'RealisticHuman';

    const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.68, metalness: 0.02 });
    const faceTexOpen = createFaceTexture({
      skin: skinHex, eyeColor: eyeHex, hairColor: hairHex,
      facialHair: opts.facialHair || 'none', gender: opts.gender || 'm', lipTone: opts.lipTone
    }, false);
    const faceTexBlink = createFaceTexture({
      skin: skinHex, eyeColor: eyeHex, hairColor: hairHex,
      facialHair: opts.facialHair || 'none', gender: opts.gender || 'm', lipTone: opts.lipTone
    }, true);
    const faceMat = new THREE.MeshStandardMaterial({ map: faceTexOpen, roughness: 0.64, metalness: 0.02 });

    const shirtMat = new THREE.MeshStandardMaterial({
      map: createFabricTexture(shirtHex, fabricPattern, opts.trimColor, seed),
      roughness: fabricPattern === 'flight' ? 0.62 : 0.82,
      metalness: 0.04
    });
    const innerShirtMat = new THREE.MeshStandardMaterial({ color: opts.innerShirt || '#e5e7eb', roughness: 0.85 });
    const pantsMat = new THREE.MeshStandardMaterial({
      map: createFabricTexture(pantsHex, pantsPattern, null, seed + 19),
      roughness: 0.86, metalness: 0.02
    });
    const shoeMat = new THREE.MeshStandardMaterial({
      color: shoeHex, roughness: isMilitary ? 0.42 : 0.62, metalness: isMilitary ? 0.14 : 0.05
    });
    const soleMat = new THREE.MeshStandardMaterial({ color: isMilitary ? '#111214' : '#d8d9dd', roughness: 0.85 });
    const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.88, metalness: 0.05 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: opts.beltColor || '#261c15', roughness: 0.48, metalness: 0.08 });
    const metalMat = new THREE.MeshStandardMaterial({ color: '#b8c0c8', roughness: 0.28, metalness: 0.82 });

    // Ground contact shadow disc
    const shadowDisc = new THREE.Mesh(
      getGeo('shadow_disc', () => new THREE.PlaneGeometry(0.76, 0.76)),
      new THREE.MeshBasicMaterial({ map: getShadowTexture(), transparent: true, depthWrite: false, opacity: 0.85 })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.015;
    root.add(shadowDisc);

    const bodyRoot = new THREE.Group();
    bodyRoot.scale.set(heightScale * buildWidth, heightScale, heightScale * buildWidth);
    root.add(bodyRoot);

    // HIPS / PELVIS
    const hips = new THREE.Group();
    hips.position.y = 0.91;
    bodyRoot.add(hips);

    const pelvisMesh = new THREE.Mesh(getGeo('pelvis', () => new THREE.CylinderGeometry(0.148, 0.142, 0.17, 14)), pantsMat);
    pelvisMesh.scale.set(1.06, 1.0, 0.74);
    pelvisMesh.position.y = 0.02;
    pelvisMesh.castShadow = true;
    hips.add(pelvisMesh);

    const beltMesh = new THREE.Mesh(getGeo('belt', () => new THREE.CylinderGeometry(0.153, 0.151, 0.042, 16)), leatherMat);
    beltMesh.scale.set(1.06, 1.0, 0.76);
    beltMesh.position.y = 0.085;
    hips.add(beltMesh);

    const buckle = new THREE.Mesh(getGeo('buckle', () => new THREE.BoxGeometry(0.056, 0.036, 0.018)), metalMat);
    buckle.position.set(0, 0.085, 0.118);
    hips.add(buckle);

    // TORSO / CHEST / COLLAR
    const torso = new THREE.Group();
    torso.position.y = 0.1;
    hips.add(torso);

    const lowerTorso = new THREE.Mesh(getGeo('lower_torso', () => new THREE.CylinderGeometry(0.165, 0.148, 0.23, 14)), shirtMat);
    lowerTorso.scale.set(1.05, 1.0, 0.72);
    lowerTorso.position.y = 0.115;
    lowerTorso.castShadow = true;
    torso.add(lowerTorso);

    const upperTorso = new THREE.Mesh(getGeo('upper_torso', () => new THREE.CylinderGeometry(0.188, 0.164, 0.26, 16)), shirtMat);
    upperTorso.scale.set(1.12, 1.0, 0.73);
    upperTorso.position.y = 0.34;
    upperTorso.castShadow = true;
    torso.add(upperTorso);

    const shoulderBridge = new THREE.Mesh(getGeo('shoulder_bridge', () => new THREE.SphereGeometry(0.188, 14, 10)), shirtMat);
    shoulderBridge.scale.set(1.16, 0.42, 0.70);
    shoulderBridge.position.y = 0.46;
    shoulderBridge.castShadow = true;
    torso.add(shoulderBridge);

    if (opts.hasVest) {
      const vestMat = new THREE.MeshStandardMaterial({
        color: opts.vestColor || (fabricPattern === 'hivis' ? '#d9f926' : '#3a4236'),
        roughness: 0.78, metalness: 0.08
      });
      const vest = new THREE.Mesh(getGeo('vest', () => new THREE.CylinderGeometry(0.194, 0.168, 0.36, 16)), vestMat);
      vest.scale.set(1.12, 1.0, 0.77);
      vest.position.y = 0.28;
      vest.castShadow = true;
      torso.add(vest);

      if (isMilitary) {
        const pouchMat = new THREE.MeshStandardMaterial({ color: '#2b3027', roughness: 0.85 });
        for (const px of [-0.085, 0, 0.085]) {
          const pouch = new THREE.Mesh(getGeo('pouch', () => new THREE.BoxGeometry(0.068, 0.095, 0.042)), pouchMat);
          pouch.position.set(px, 0.2, 0.145);
          torso.add(pouch);
        }
      }
    }

    const collar = new THREE.Mesh(getGeo('collar', () => new THREE.TorusGeometry(0.072, 0.017, 8, 18)), shirtMat);
    collar.rotation.x = Math.PI / 2 - 0.14;
    collar.position.set(0, 0.495, 0.008);
    torso.add(collar);

    const vNeck = new THREE.Mesh(getGeo('vneck', () => new THREE.BoxGeometry(0.066, 0.11, 0.025)), innerShirtMat);
    vNeck.position.set(0, 0.445, 0.125);
    torso.add(vNeck);

    if (opts.tieColor) {
      const tie = new THREE.Mesh(
        getGeo('tie', () => new THREE.BoxGeometry(0.026, 0.26, 0.012)),
        new THREE.MeshStandardMaterial({ color: opts.tieColor, roughness: 0.55 })
      );
      tie.position.set(0, 0.31, 0.142);
      torso.add(tie);
    }

    if (opts.hasBackpack) {
      const pack = new THREE.Mesh(
        getGeo('backpack', () => new THREE.BoxGeometry(0.24, 0.33, 0.13)),
        new THREE.MeshStandardMaterial({ color: opts.backpackColor || (isMilitary ? '#454a36' : '#334155'), roughness: 0.85 })
      );
      pack.position.set(0, 0.30, -0.175);
      pack.castShadow = true;
      torso.add(pack);
    }

    if (isMilitary) {
      const patchMat = new THREE.MeshStandardMaterial({ color: '#c49a3a', roughness: 0.5, metalness: 0.3 });
      for (const s of [-1, 1]) {
        const ep = new THREE.Mesh(getGeo('epaulette', () => new THREE.BoxGeometry(0.085, 0.014, 0.04)), patchMat);
        ep.position.set(s * 0.165, 0.505, 0);
        ep.rotation.z = s * -0.18;
        torso.add(ep);
      }
    }

    // NECK & REALISTIC HEAD
    const neck = new THREE.Mesh(getGeo('neck', () => new THREE.CylinderGeometry(0.056, 0.064, 0.105, 12)), skinMat);
    neck.position.set(0, 0.545, 0.004);
    neck.castShadow = true;
    torso.add(neck);

    const head = new THREE.Group();
    head.position.set(0, 0.675, 0.01);
    torso.add(head);

    const headGeo = getGeo('head_sphere', () => {
      const g = new THREE.SphereGeometry(0.118, 22, 18);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let vx = pos.getX(i);
        let vy = pos.getY(i);
        let vz = pos.getZ(i);
        vy *= 1.18;
        vz *= 1.04;
        if (vy < -0.02) {
          const t = clamp((-vy - 0.02) / 0.12, 0, 1);
          vx *= 1.0 - t * 0.24;
          if (vz > 0) vz *= 1.0 - t * 0.05;
        }
        pos.setXYZ(i, vx, vy, vz);
      }
      g.computeVertexNormals();
      return g;
    });

    const headMesh = new THREE.Mesh(headGeo, faceMat);
    headMesh.rotation.y = -Math.PI / 2;
    headMesh.castShadow = true;
    head.add(headMesh);

    const nose = new THREE.Mesh(getGeo('nose', () => new THREE.ConeGeometry(0.018, 0.048, 8)), skinMat);
    nose.rotation.x = Math.PI * 0.56;
    nose.position.set(0, -0.008, 0.122);
    head.add(nose);

    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(getGeo('ear', () => new THREE.SphereGeometry(0.022, 8, 8)), skinMat);
      ear.scale.set(0.45, 1.12, 0.72);
      ear.position.set(s * 0.112, -0.004, -0.008);
      head.add(ear);
    }

    buildHair(head, hairStyle, hairMat, headwear);
    buildHeadwear(head, headwear, opts, metalMat);

    // ARTICULATED ARMS
    function makeArm(side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.232, 0.445, 0);
      torso.add(shoulder);

      const deltoid = new THREE.Mesh(getGeo('deltoid', () => new THREE.SphereGeometry(0.062, 12, 10)), shirtMat);
      deltoid.castShadow = true;
      shoulder.add(deltoid);

      const sleeveLong = !opts.shortSleeve;
      const upperArm = new THREE.Mesh(makeRoundedLimbGeo('upper_arm', 0.056, 0.048, 0.28), shirtMat);
      upperArm.position.y = -0.14;
      upperArm.castShadow = true;
      shoulder.add(upperArm);

      const elbow = new THREE.Group();
      elbow.position.y = -0.28;
      shoulder.add(elbow);

      const elbowCap = new THREE.Mesh(getGeo('elbow_cap', () => new THREE.SphereGeometry(0.046, 10, 8)), sleeveLong ? shirtMat : skinMat);
      elbow.add(elbowCap);

      const forearm = new THREE.Mesh(makeRoundedLimbGeo('forearm', 0.046, 0.036, 0.26), sleeveLong ? shirtMat : skinMat);
      forearm.position.y = -0.13;
      forearm.castShadow = true;
      elbow.add(forearm);

      if (sleeveLong) {
        const cuff = new THREE.Mesh(getGeo('cuff', () => new THREE.CylinderGeometry(0.040, 0.038, 0.032, 10)), shirtMat);
        cuff.position.y = -0.245;
        elbow.add(cuff);
      }

      if (side === -1 && opts.hasWatch !== false) {
        const watch = new THREE.Mesh(getGeo('watch', () => new THREE.CylinderGeometry(0.041, 0.041, 0.018, 12)), metalMat);
        watch.position.y = -0.262;
        elbow.add(watch);
      }

      const hand = new THREE.Group();
      hand.position.y = -0.275;
      elbow.add(hand);

      const palm = new THREE.Mesh(getGeo('palm', () => new THREE.BoxGeometry(0.044, 0.072, 0.068)), skinMat);
      palm.position.y = -0.025;
      palm.castShadow = true;
      hand.add(palm);

      const fingers = new THREE.Mesh(getGeo('fingers', () => new THREE.BoxGeometry(0.034, 0.048, 0.062)), skinMat);
      fingers.position.y = -0.072;
      hand.add(fingers);

      const thumb = new THREE.Mesh(getGeo('thumb', () => new THREE.BoxGeometry(0.022, 0.042, 0.022)), skinMat);
      thumb.position.set(side * -0.026, -0.028, 0.034);
      thumb.rotation.x = -0.35;
      hand.add(thumb);

      return { shoulder, elbow, hand };
    }

    const leftArmObj = makeArm(-1);
    const rightArmObj = makeArm(1);

    if (prop === 'wands') {
      const wandMat = new THREE.MeshStandardMaterial({
        color: '#ff5c00', emissive: '#ff4500', emissiveIntensity: 0.9, roughness: 0.25
      });
      const gripMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.6 });
      for (const armObj of [leftArmObj, rightArmObj]) {
        const grip = new THREE.Mesh(getGeo('wand_grip', () => new THREE.CylinderGeometry(0.015, 0.015, 0.1, 8)), gripMat);
        grip.rotation.x = Math.PI / 2;
        grip.position.set(0, -0.05, 0.04);
        armObj.hand.add(grip);

        const wand = new THREE.Mesh(getGeo('wand_rod', () => new THREE.CylinderGeometry(0.02, 0.018, 0.26, 8)), wandMat);
        wand.rotation.x = Math.PI / 2;
        wand.position.set(0, -0.05, 0.2);
        armObj.hand.add(wand);
      }
    } else if (prop === 'clipboard') {
      const board = new THREE.Mesh(getGeo('clipboard', () => new THREE.BoxGeometry(0.22, 0.28, 0.014)), leatherMat);
      board.position.set(0.04, -0.03, 0.08);
      board.rotation.x = -0.4;
      rightArmObj.hand.add(board);

      const paper = new THREE.Mesh(getGeo('paper', () => new THREE.BoxGeometry(0.19, 0.24, 0.008)), innerShirtMat);
      paper.position.set(0, 0, 0.008);
      board.add(paper);
    } else if (prop === 'radio') {
      const radio = new THREE.Mesh(
        getGeo('radio', () => new THREE.BoxGeometry(0.055, 0.11, 0.032)),
        new THREE.MeshStandardMaterial({ color: '#1a1d21', roughness: 0.55 })
      );
      radio.position.set(-0.12, 0.36, 0.145);
      torso.add(radio);
      const ant = new THREE.Mesh(getGeo('radio_ant', () => new THREE.CylinderGeometry(0.004, 0.005, 0.11, 6)), metalMat);
      ant.position.set(-0.015, 0.095, 0);
      radio.add(ant);
    }

    // ARTICULATED LEGS & SHOES
    function makeLeg(side) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.096, -0.03, 0);
      hips.add(hip);

      const thigh = new THREE.Mesh(makeRoundedLimbGeo('thigh', 0.080, 0.064, 0.42), pantsMat);
      thigh.position.y = -0.21;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.42;
      hip.add(knee);

      const kneeCap = new THREE.Mesh(getGeo('knee_cap', () => new THREE.SphereGeometry(0.061, 10, 8)), pantsMat);
      knee.add(kneeCap);

      const shin = new THREE.Mesh(makeRoundedLimbGeo('shin', 0.060, 0.048, 0.40), pantsMat);
      shin.position.y = -0.20;
      shin.castShadow = true;
      knee.add(shin);

      const foot = new THREE.Group();
      foot.position.set(0, -0.415, 0.02);
      knee.add(foot);

      const upperShoe = new THREE.Mesh(getGeo('shoe_upper', () => new THREE.BoxGeometry(0.092, 0.068, 0.215)), shoeMat);
      upperShoe.position.set(0, 0.005, 0.038);
      upperShoe.castShadow = true;
      foot.add(upperShoe);

      const toeCap = new THREE.Mesh(getGeo('shoe_toe', () => new THREE.SphereGeometry(0.047, 10, 8)), shoeMat);
      toeCap.scale.set(0.96, 0.65, 1.1);
      toeCap.position.set(0, -0.004, 0.14);
      foot.add(toeCap);

      const sole = new THREE.Mesh(getGeo('shoe_sole', () => new THREE.BoxGeometry(0.098, 0.022, 0.238)), soleMat);
      sole.position.set(0, -0.036, 0.042);
      foot.add(sole);

      return { hip, knee, foot };
    }

    const leftLegObj = makeLeg(-1);
    const rightLegObj = makeLeg(1);

    root.userData.joints = {
      hips, torso, head, headMesh, faceMat, faceTexOpen, faceTexBlink,
      leftShoulder: leftArmObj.shoulder, leftElbow: leftArmObj.elbow,
      rightShoulder: rightArmObj.shoulder, rightElbow: rightArmObj.elbow,
      leftHip: leftLegObj.hip, leftKnee: leftLegObj.knee,
      rightHip: rightLegObj.hip, rightKnee: rightLegObj.knee,
      shadowDisc, blinkTimer: 1.5 + (seed % 37) * 0.09, isBlinking: false
    };

    root.userData.leftArm = leftArmObj.shoulder;
    root.userData.rightArm = rightArmObj.shoulder;
    root.userData.leftLeg = leftLegObj.hip;
    root.userData.rightLeg = rightLegObj.hip;
    root.userData.lArm = leftArmObj.shoulder;
    root.userData.rArm = rightArmObj.shoulder;
    root.userData.lLeg = leftLegObj.hip;
    root.userData.rLeg = rightLegObj.hip;
    root.userData.head = head;
    root.userData.torso = torso;

    root.leftArm = leftArmObj.shoulder;
    root.rightArm = rightArmObj.shoulder;
    root.leftLeg = leftLegObj.hip;
    root.rightLeg = rightLegObj.hip;
    root.head = head;
    root.torso = torso;

    return root;
  };

  RF.buildHuman = RF.createHumanModel;

  function buildHair(head, style, mat, headwear) {
    if (headwear === 'army_helmet' || headwear === 'pilot_helmet' || headwear === 'hardhat') {
      const trim = new THREE.Mesh(
        getGeo('hair_under', () => new THREE.SphereGeometry(0.119, 14, 10, 0, Math.PI * 2, 0.4, 1.35)),
        mat
      );
      trim.scale.set(1.01, 1.15, 1.04);
      trim.position.set(0, 0.012, -0.012);
      head.add(trim);
      return;
    }

    const cap = new THREE.Mesh(
      getGeo('hair_cap', () => new THREE.SphereGeometry(0.123, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54)),
      mat
    );
    cap.scale.set(1.03, 1.18, 1.06);
    cap.position.set(0, 0.014, -0.008);
    cap.castShadow = true;
    head.add(cap);

    const backHair = new THREE.Mesh(getGeo('hair_back', () => new THREE.BoxGeometry(0.21, 0.14, 0.095)), mat);
    backHair.position.set(0, 0.01, -0.095);
    head.add(backHair);

    if (style === 'parted' || style === 'slick') {
      const wave = new THREE.Mesh(getGeo('hair_wave', () => new THREE.BoxGeometry(0.19, 0.055, 0.14)), mat);
      wave.position.set(0.015, 0.12, 0.042);
      wave.rotation.z = -0.14;
      wave.rotation.x = -0.1;
      head.add(wave);
    } else if (style === 'wavy') {
      const sideL = new THREE.Mesh(getGeo('hair_side', () => new THREE.BoxGeometry(0.045, 0.16, 0.13)), mat);
      sideL.position.set(-0.115, -0.02, -0.025);
      const sideR = sideL.clone();
      sideR.position.x = 0.115;
      head.add(sideL, sideR);
    } else if (style === 'ponytail') {
      const tail = new THREE.Mesh(getGeo('hair_tail', () => new THREE.CylinderGeometry(0.036, 0.022, 0.22, 10)), mat);
      tail.position.set(0, -0.03, -0.155);
      tail.rotation.x = 0.36;
      head.add(tail);
    } else if (style === 'bun') {
      const bun = new THREE.Mesh(getGeo('hair_bun', () => new THREE.SphereGeometry(0.052, 10, 8)), mat);
      bun.position.set(0, 0.06, -0.145);
      head.add(bun);
    } else if (style === 'short_crop' || style === 'military_crew') {
      const front = new THREE.Mesh(getGeo('hair_front', () => new THREE.BoxGeometry(0.165, 0.038, 0.08)), mat);
      front.position.set(0, 0.112, 0.058);
      front.rotation.x = -0.22;
      head.add(front);
    }
  }

  function buildHeadwear(head, type, opts, metalMat) {
    if (!type || type === 'none') return;

    if (type === 'cap') {
      const capMat = new THREE.MeshStandardMaterial({ color: opts.hatColor || '#1e3a5f', roughness: 0.78 });
      const dome = new THREE.Mesh(
        getGeo('cap_dome', () => new THREE.SphereGeometry(0.13, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52)),
        capMat
      );
      dome.scale.set(1.02, 1.06, 1.08);
      dome.position.set(0, 0.035, 0);
      dome.castShadow = true;
      head.add(dome);
      const brim = new THREE.Mesh(getGeo('cap_brim', () => new THREE.BoxGeometry(0.18, 0.016, 0.13)), capMat);
      brim.position.set(0, 0.05, 0.135);
      brim.rotation.x = 0.1;
      head.add(brim);
    } else if (type === 'hardhat') {
      const hatMat = new THREE.MeshStandardMaterial({ color: opts.hatColor || '#facc15', roughness: 0.34, metalness: 0.1 });
      const dome = new THREE.Mesh(
        getGeo('hh_dome', () => new THREE.SphereGeometry(0.138, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.54)),
        hatMat
      );
      dome.scale.set(1.04, 1.08, 1.1);
      dome.position.set(0, 0.04, 0);
      dome.castShadow = true;
      head.add(dome);
      const rim = new THREE.Mesh(getGeo('hh_rim', () => new THREE.CylinderGeometry(0.155, 0.165, 0.018, 16)), hatMat);
      rim.scale.set(1.0, 1.0, 1.14);
      rim.position.set(0, 0.042, 0.01);
      head.add(rim);
    } else if (type === 'army_helmet') {
      const helmMat = new THREE.MeshStandardMaterial({ color: '#475039', roughness: 0.65, metalness: 0.18 });
      const dome = new THREE.Mesh(
        getGeo('army_helm', () => new THREE.SphereGeometry(0.144, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62)),
        helmMat
      );
      dome.scale.set(1.04, 1.04, 1.12);
      dome.position.set(0, 0.036, -0.005);
      dome.castShadow = true;
      head.add(dome);
      const strap = new THREE.Mesh(
        getGeo('chin_strap', () => new THREE.TorusGeometry(0.115, 0.008, 6, 18, Math.PI)),
        new THREE.MeshStandardMaterial({ color: '#262820', roughness: 0.85 })
      );
      strap.rotation.z = Math.PI;
      strap.position.set(0, -0.012, 0.025);
      head.add(strap);
    } else if (type === 'pilot_helmet') {
      const helmMat = new THREE.MeshStandardMaterial({ color: '#2d3748', roughness: 0.32, metalness: 0.35 });
      const dome = new THREE.Mesh(
        getGeo('pilot_helm', () => new THREE.SphereGeometry(0.146, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.68)),
        helmMat
      );
      dome.scale.set(1.04, 1.08, 1.1);
      dome.position.set(0, 0.032, -0.004);
      head.add(dome);
      const visor = new THREE.Mesh(
        getGeo('pilot_visor', () => new THREE.CylinderGeometry(0.128, 0.128, 0.068, 16, 1, true, -0.95, 1.9)),
        new THREE.MeshStandardMaterial({ color: '#10141c', roughness: 0.12, metalness: 0.88 })
      );
      visor.position.set(0, 0.024, 0.012);
      head.add(visor);
    } else if (type === 'army_beret') {
      const beretMat = new THREE.MeshStandardMaterial({ color: opts.hatColor || '#5c1f24', roughness: 0.85 });
      const beret = new THREE.Mesh(getGeo('beret', () => new THREE.CylinderGeometry(0.138, 0.122, 0.045, 16)), beretMat);
      beret.position.set(0.018, 0.118, -0.004);
      beret.rotation.z = -0.18;
      beret.scale.set(1.06, 1.0, 1.08);
      head.add(beret);
      const badge = new THREE.Mesh(getGeo('beret_badge', () => new THREE.BoxGeometry(0.026, 0.026, 0.008)), metalMat);
      badge.position.set(-0.042, 0.11, 0.116);
      head.add(badge);
    }

    if (opts.sunglasses) {
      const lensMat = new THREE.MeshStandardMaterial({ color: '#11161f', roughness: 0.14, metalness: 0.85 });
      for (const s of [-1, 1]) {
        const lens = new THREE.Mesh(getGeo('lens', () => new THREE.BoxGeometry(0.046, 0.032, 0.012)), lensMat);
        lens.position.set(s * 0.038, 0.012, 0.118);
        head.add(lens);
      }
      const bridge = new THREE.Mesh(getGeo('sg_bridge', () => new THREE.BoxGeometry(0.032, 0.008, 0.01)), metalMat);
      bridge.position.set(0, 0.02, 0.118);
      head.add(bridge);
    }
  }

  RF.animateHumanModel = function animateHumanModel(model, state, dt, phase) {
    if (!model || !model.userData || !model.userData.joints) return;
    const j = model.userData.joints;
    const speed = state.speed || 0;
    const mode = state.mode || (speed > 3.2 ? 'run' : speed > 0.15 ? 'walk' : 'idle');

    j.blinkTimer -= dt;
    if (j.blinkTimer <= 0) {
      if (!j.isBlinking) {
        j.isBlinking = true;
        j.blinkTimer = 0.11;
        j.faceMat.map = j.faceTexBlink;
        j.faceMat.needsUpdate = true;
      } else {
        j.isBlinking = false;
        j.blinkTimer = 2.4 + Math.random() * 2.8;
        j.faceMat.map = j.faceTexOpen;
        j.faceMat.needsUpdate = true;
      }
    }

    if (mode === 'walk' || mode === 'run') {
      const amp = mode === 'run' ? 0.72 : 0.44;
      const swing = Math.sin(phase);
      const lift = Math.abs(Math.cos(phase));

      j.leftHip.rotation.x = swing * amp;
      j.rightHip.rotation.x = -swing * amp;
      j.leftKnee.rotation.x = Math.max(0, -Math.cos(phase)) * (mode === 'run' ? 0.85 : 0.48);
      j.rightKnee.rotation.x = Math.max(0, Math.cos(phase)) * (mode === 'run' ? 0.85 : 0.48);

      j.leftShoulder.rotation.x = -swing * amp * 0.78;
      j.rightShoulder.rotation.x = swing * amp * 0.78;
      j.leftShoulder.rotation.z = -0.05;
      j.rightShoulder.rotation.z = 0.05;
      j.leftElbow.rotation.x = -(mode === 'run' ? 0.95 : 0.28 + Math.max(0, swing) * 0.25);
      j.rightElbow.rotation.x = -(mode === 'run' ? 0.95 : 0.28 + Math.max(0, -swing) * 0.25);

      j.torso.rotation.x = mode === 'run' ? 0.18 : 0.05;
      j.torso.rotation.y = swing * 0.09;
      j.hips.position.y = 0.91 + lift * (mode === 'run' ? 0.065 : 0.025);
      j.head.rotation.x = -j.torso.rotation.x * 0.6;
    } else if (mode === 'marshal') {
      const w = Math.sin(phase * 1.8);
      j.leftHip.rotation.x = lerp(j.leftHip.rotation.x, 0, dt * 8);
      j.rightHip.rotation.x = lerp(j.rightHip.rotation.x, 0, dt * 8);
      j.leftKnee.rotation.x = lerp(j.leftKnee.rotation.x, 0.05, dt * 8);
      j.rightKnee.rotation.x = lerp(j.rightKnee.rotation.x, 0.05, dt * 8);
      j.leftShoulder.rotation.z = -2.35 + w * 0.35;
      j.rightShoulder.rotation.z = 2.35 - w * 0.35;
      j.leftShoulder.rotation.x = -0.25;
      j.rightShoulder.rotation.x = -0.25;
      j.leftElbow.rotation.x = -0.35;
      j.rightElbow.rotation.x = -0.35;
      j.hips.position.y = 0.91 + Math.sin(phase * 0.9) * 0.01;
    } else if (mode === 'wave') {
      j.leftHip.rotation.x = lerp(j.leftHip.rotation.x, 0, dt * 8);
      j.rightHip.rotation.x = lerp(j.rightHip.rotation.x, 0, dt * 8);
      j.leftShoulder.rotation.x = lerp(j.leftShoulder.rotation.x, 0, dt * 6);
      j.leftShoulder.rotation.z = lerp(j.leftShoulder.rotation.z, -0.08, dt * 6);
      j.rightShoulder.rotation.z = 2.45 + Math.sin(phase * 3.0) * 0.32;
      j.rightShoulder.rotation.x = -0.2;
      j.rightElbow.rotation.x = -0.3;
      j.torso.rotation.x = 0;
    } else {
      const breathe = Math.sin(phase * 0.7);
      j.leftHip.rotation.x = lerp(j.leftHip.rotation.x, 0, dt * 8);
      j.rightHip.rotation.x = lerp(j.rightHip.rotation.x, 0, dt * 8);
      j.leftKnee.rotation.x = lerp(j.leftKnee.rotation.x, 0.02, dt * 8);
      j.rightKnee.rotation.x = lerp(j.rightKnee.rotation.x, 0.02, dt * 8);
      j.leftShoulder.rotation.x = lerp(j.leftShoulder.rotation.x, 0.04, dt * 6);
      j.rightShoulder.rotation.x = lerp(j.rightShoulder.rotation.x, -0.03, dt * 6);
      j.leftShoulder.rotation.z = lerp(j.leftShoulder.rotation.z, -0.08 - breathe * 0.015, dt * 6);
      j.rightShoulder.rotation.z = lerp(j.rightShoulder.rotation.z, 0.08 + breathe * 0.015, dt * 6);
      j.leftElbow.rotation.x = lerp(j.leftElbow.rotation.x, -0.14, dt * 6);
      j.rightElbow.rotation.x = lerp(j.rightElbow.rotation.x, -0.14, dt * 6);
      j.torso.rotation.x = lerp(j.torso.rotation.x, breathe * 0.018, dt * 6);
      j.torso.rotation.y = lerp(j.torso.rotation.y, 0, dt * 6);
      j.hips.position.y = 0.91 + breathe * 0.008;
    }
  };

  // --------------------------------------------------------------------------
  // 5. 20 REALISTIC NPC DEFINITIONS (WORLD-MATCHED COORDINATES)
  // --------------------------------------------------------------------------
  const NPC_ROSTER = [
    // METRO CITY (-186, -54)
    {
      name: 'Arjun Thapa', role: 'Architect', accent: '#38bdf8',
      gender: 'm', skin: '#c99672', shirt: '#1f2937', pants: '#334155', shoes: '#18181b',
      hairColor: '#1a1512', hairStyle: 'parted', tieColor: '#3b82f6', fabric: 'wool',
      waypoints: [[-174, -44], [-152, -44], [-152, -74], [-174, -74]], speed: 1.55,
      line: 'Metro City skyline has varied towers now — head east across the Twin-Pylon Bridge for Harbor City!'
    },
    {
      name: 'Maya Gurung', role: 'Commuter', accent: '#a78bfa',
      gender: 'f', skin: '#d5a989', shirt: '#7c2d3e', pants: '#1f2937', shoes: '#27272a',
      hairColor: '#1e1612', hairStyle: 'ponytail', fabric: 'cotton', hasBackpack: true, backpackColor: '#3b332e',
      waypoints: [[-136, -34], [-136, -92]], speed: 1.65,
      line: 'Traffic lights on Riverside Ave keep the cars moving safely. Wait for green before crossing!'
    },
    {
      name: 'David Brooks', role: 'Site Engineer', accent: '#facc15',
      gender: 'm', skin: '#e0b89c', shirt: '#2b4c7e', pants: '#3f4956', shoes: '#3e2d20',
      hairColor: '#4b3728', hairStyle: 'short_crop', headwear: 'hardhat', hasVest: true,
      vestColor: '#d9f926', fabric: 'hivis', prop: 'clipboard', facialHair: 'stubble',
      waypoints: [[-206, -38], [-222, -38], [-222, -88]], speed: 1.45,
      line: 'We cleared grass off every road corridor and leveled the highway decks for smooth driving.'
    },
    {
      name: 'Priya Sharma', role: 'City Courier', accent: '#34d399',
      gender: 'f', skin: '#b57f5c', shirt: '#0f766e', pants: '#1e293b', shoes: '#f1f5f9',
      hairColor: '#16110e', hairStyle: 'bun', shortSleeve: true, hasBackpack: true, backpackColor: '#065f46',
      waypoints: [[-162, -16], [-194, -16], [-194, -12]], speed: 2.05,
      line: 'Press M anytime to open the full tactical map with all cities, bridges, and the walled Airport.'
    },
    // HARBOR CITY (186, -54)
    {
      name: 'Ramesh Shrestha', role: 'Dock Foreman', accent: '#fb923c',
      gender: 'm', skin: '#b8825e', shirt: '#374151', pants: '#27303f', shoes: '#2a1f16',
      hairColor: '#231c18', hairStyle: 'short_crop', headwear: 'hardhat', hatColor: '#f97316',
      hasVest: true, vestColor: '#facc15', fabric: 'hivis', facialHair: 'mustache',
      waypoints: [[148, -32], [176, -32], [176, -86]], speed: 1.4,
      line: 'Apex Motors and Harbor Cargo Works run full shift today. Watch out for cargo trucks!'
    },
    {
      name: 'Elena Morales', role: 'Harbor Inspector', accent: '#60a5fa',
      gender: 'f', skin: '#cfa07d', shirt: '#1e3a5f', pants: '#2b3440', shoes: '#1b1d20',
      hairColor: '#2c1b12', hairStyle: 'wavy', sunglasses: true, prop: 'clipboard',
      waypoints: [[212, -26], [212, -94]], speed: 1.5,
      line: 'Just east of here is the dense East Valley Jungle. Over 100 trees and wildlife!'
    },
    {
      name: 'Kenji Sato', role: 'Mechanic', accent: '#38bdf8',
      gender: 'm', skin: '#e3bfa2', shirt: '#334155', pants: '#1f2937', shoes: '#1c1c1e',
      hairColor: '#121215', hairStyle: 'slick', headwear: 'cap', hatColor: '#0f172a',
      waypoints: [[138, -96], [190, -96]], speed: 1.45,
      line: 'Vehicles take 9 hits before blowing up. Hit R while driving to repair on the spot!'
    },
    // CRESTVIEW BAY (-202, -264)
    {
      name: 'Sophia Chen', role: 'Resident', accent: '#f472b6',
      gender: 'f', skin: '#e4c2a6', shirt: '#4f46e5', pants: '#1e293b', shoes: '#e2e8f0',
      hairColor: '#1c1411', hairStyle: 'wavy',
      waypoints: [[-174, -242], [-224, -242], [-224, -278]], speed: 1.5,
      line: 'Crestview Bay looks amazing across the North Bay Cable-Stayed Bridge at sunset!'
    },
    {
      name: 'Daniel Okafor', role: 'Photographer', accent: '#38bdf8',
      gender: 'm', skin: '#6e4730', shirt: '#b45309', pants: '#292524', shoes: '#3f3f46',
      hairColor: '#14100d', hairStyle: 'short_crop', shortSleeve: true, sunglasses: true,
      waypoints: [[-154, -238], [-154, -274]], speed: 1.35,
      line: 'I came up north to capture the long bay bridge and the lighthouse silhouette.'
    },
    // HERITAGE VILLAGE (-172, 196)
    {
      name: 'Bishnu Lama', role: 'Village Elder', accent: '#fbbf24',
      gender: 'm', skin: '#c48d68', shirt: '#5c4b3b', pants: '#3e352d', shoes: '#2b241d',
      hairColor: '#8d9096', hairStyle: 'parted', facialHair: 'beard', fabric: 'wool',
      waypoints: [[-162, 184], [-188, 184], [-188, 212]], speed: 1.15,
      line: 'Welcome to Heritage Village! Head west along the lane to see our massive Flower Garden.'
    },
    {
      name: 'Sita Rai', role: 'Shopkeeper', accent: '#f472b6',
      gender: 'f', skin: '#cc9874', shirt: '#9d174d', pants: '#334155', shoes: '#262626',
      hairColor: '#1a1410', hairStyle: 'bun',
      waypoints: [[-152, 174], [-152, 210]], speed: 1.35,
      line: 'Seven different houses surround the courtyard — each with its own height and roof design.'
    },
    {
      name: 'Niraj Poudel', role: 'Student', accent: '#34d399',
      gender: 'm', skin: '#d09e79', shirt: '#1d4ed8', pants: '#1f2937', shoes: '#f8fafc',
      hairColor: '#17120f', hairStyle: 'short_crop', hasBackpack: true, backpackColor: '#1e293b',
      waypoints: [[-136, 172], [-180, 172]], speed: 1.7,
      line: 'On Android, just touch the screen and auto-steering controls appear instantly.'
    },
    // MASSIVE FLOWER GARDEN (-295, 155)
    {
      name: 'Anita Karki', role: 'Botanist', accent: '#4ade80',
      gender: 'f', skin: '#d4a380', shirt: '#15803d', pants: '#44403c', shoes: '#292524',
      hairColor: '#1c1512', hairStyle: 'ponytail', headwear: 'cap', hatColor: '#14532d', prop: 'clipboard',
      waypoints: [[-276, 146], [-312, 146], [-312, 174], [-276, 174]], speed: 1.35,
      line: 'Over 86 meters of sunflowers, roses, tulips, lavender, and marigolds bloom right here!'
    },
    {
      name: 'Liam Carter', role: 'Visitor', accent: '#a78bfa',
      gender: 'm', skin: '#e6bfa3', shirt: '#475569', pants: '#334155', shoes: '#e2e8f0',
      hairColor: '#6b4f35', hairStyle: 'wavy', shortSleeve: true,
      waypoints: [[-285, 136], [-306, 166]], speed: 1.3,
      line: 'Best peaceful spot in Ridgefront 3D — right beside Heritage Village.'
    },
    // WALLED AIRPORT / ARMY BASE (x=278..474, z=112..338)
    {
      name: 'Sgt. Vikram Singh', role: 'West Gate Guard', accent: '#a3e635',
      gender: 'm', skin: '#b37d59', shirt: '#4d5840', pants: '#424b37', shoes: '#141513',
      hairColor: '#1a1614', hairStyle: 'military_crew', headwear: 'army_helmet',
      fabric: 'camo', pantsFabric: 'camo', hasVest: true, isMilitary: true, prop: 'radio', facialHair: 'mustache',
      waypoints: [[284, 152], [284, 168]], speed: 1.05,
      line: 'Main West Gate is open for authorized drivers. Follow the apron east to the Twin Hangars!'
    },
    {
      name: 'Cpl. Marcus Vance', role: 'North Gate Guard', accent: '#a3e635',
      gender: 'm', skin: '#7d5239', shirt: '#4d5840', pants: '#424b37', shoes: '#141513',
      hairColor: '#13100e', hairStyle: 'military_crew', headwear: 'army_helmet',
      fabric: 'camo', pantsFabric: 'camo', hasVest: true, isMilitary: true, prop: 'radio',
      waypoints: [[368, 118], [384, 118]], speed: 1.05,
      line: 'This North Gate connects directly to the Main Highway along the Airport Access Road.'
    },
    {
      name: 'Maj. Rohan Verma', role: 'Base Commander', accent: '#f87171',
      gender: 'm', skin: '#be8965', shirt: '#3f4935', pants: '#343c2c', shoes: '#111211',
      hairColor: '#2a2826', hairStyle: 'military_crew', headwear: 'army_beret', hatColor: '#6d1b22',
      fabric: 'wool', pantsFabric: 'wool', isMilitary: true, tieColor: '#1e221b', sunglasses: true,
      waypoints: [[322, 146], [344, 146]], speed: 1.25,
      line: 'All perimeters are walled and secured with enclosed watchtowers. Stay clear of active taxiways!'
    },
    {
      name: 'Capt. Elena Rostova', role: 'Fighter Pilot', accent: '#38bdf8',
      gender: 'f', skin: '#e6c3a8', shirt: '#4b553b', pants: '#444e35', shoes: '#151615',
      hairColor: '#4c3424', hairStyle: 'bun', headwear: 'pilot_helmet',
      fabric: 'flight', pantsFabric: 'flight', isMilitary: true,
      waypoints: [[364, 198], [388, 198], [388, 224]], speed: 1.5,
      line: 'Check the apron and Runway 09/27 — flyable aircraft are fueled and ready for takeoff!'
    },
    {
      name: 'Chief Ray Dawson', role: 'Hangars Mechanic', accent: '#facc15',
      gender: 'm', skin: '#d8ab88', shirt: '#334155', pants: '#27303f', shoes: '#1f1b17',
      hairColor: '#3a2d24', hairStyle: 'short_crop', headwear: 'cap', hatColor: '#374151',
      hasVest: true, vestColor: '#facc15', fabric: 'hivis', prop: 'clipboard', facialHair: 'stubble',
      waypoints: [[358, 238], [358, 260]], speed: 1.2,
      line: 'Twin Hangars have full interior lighting and overhead clearance for both jets and cargo planes.'
    },
    {
      name: 'Lt. Omar Hassan', role: 'Ground Marshall', accent: '#fb923c',
      gender: 'm', skin: '#b98661', shirt: '#3a4235', pants: '#2f362b', shoes: '#151615',
      hairColor: '#1a1512', hairStyle: 'military_crew', headwear: 'hardhat', hatColor: '#ffffff',
      hasVest: true, vestColor: '#ff7a00', fabric: 'hivis', isMilitary: true, prop: 'wands',
      waypoints: [[406, 220]], speed: 0, stationaryMode: 'marshal',
      line: 'Line up straight down Runway 09/27 before throttling up — watch the ATC Radar Tower!'
    }
  ];

  // --------------------------------------------------------------------------
  // 6. SPAWN NPCs, SOARING BIRDS & GARDEN POLLEN MOTES
  // --------------------------------------------------------------------------
  RF.npcs = RF.npcs || [];
  let npcsInitialized = false;
  let birdsGroup = null;
  const birds = [];
  let pollenPoints = null;
  let activeGreeting = { npc: null, timer: 0, el: null };

  function ensureGreetingBanner() {
    if (activeGreeting.el) return activeGreeting.el;
    if (typeof document === 'undefined') return null;
    const el = document.createElement('div');
    el.id = 'rf-npc-dialog';
    el.style.cssText = [
      'position:fixed', 'left:50%', 'bottom:84px', 'transform:translateX(-50%)',
      'max-width:440px', 'width:calc(100% - 36px)', 'padding:11px 16px',
      'background:rgba(10,15,24,0.88)', 'backdrop-filter:blur(8px)',
      'border:1px solid rgba(56,189,248,0.45)', 'border-radius:12px',
      'color:#f1f5f9', 'font:500 13px/1.45 system-ui,-apple-system,sans-serif',
      'box-shadow:0 10px 28px rgba(0,0,0,0.45)', 'z-index:1200',
      'pointer-events:none', 'opacity:0', 'transition:opacity 0.2s ease'
    ].join(';');
    document.body.appendChild(el);
    activeGreeting.el = el;
    return el;
  }

  function spawnNPCs() {
    if (npcsInitialized || !RF.scene) return;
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
      const sy = safeSurfaceY(start[0], start[1]);
      mesh.position.set(start[0], sy, start[1]);
      mesh.rotation.y = (idx * 1.1) % (Math.PI * 2);
      RF.scene.add(mesh);

      RF.npcs.push({
        id: idx, name: def.name, role: def.role, line: def.line, accent: def.accent,
        mesh, tag, waypoints: def.waypoints,
        wpIndex: def.waypoints.length > 1 ? 1 : 0,
        speed: def.speed || 0, stationaryMode: def.stationaryMode || 'idle',
        phase: idx * 0.9, yaw: mesh.rotation.y, waitTimer: 0,
        greetTimer: 0, avoidCooldown: 0, currentSpeed: 0
      });
    });

    spawnAmbientBirds();
    spawnFlowerGardenPollen();
  }

  function spawnAmbientBirds() {
    if (birdsGroup || !RF.scene) return;
    birdsGroup = new THREE.Group();
    birdsGroup.name = 'AmbientBirds';
    const birdMat = new THREE.MeshBasicMaterial({ color: '#1e2430', side: THREE.DoubleSide });
    const wingGeo = new THREE.PlaneGeometry(0.95, 0.34);

    const centers = [
      { x: 0, z: -40, r: 90, y: 46 },
      { x: -295, z: 155, r: 58, y: 34 },
      { x: 365, z: -105, r: 85, y: 48 }
    ];

    centers.forEach((c, ci) => {
      for (let i = 0; i < 6; i++) {
        const g = new THREE.Group();
        const wL = new THREE.Mesh(wingGeo, birdMat);
        wL.position.x = -0.46;
        const wR = new THREE.Mesh(wingGeo, birdMat);
        wR.position.x = 0.46;
        g.add(wL, wR);
        birdsGroup.add(g);
        birds.push({
          group: g, wL, wR,
          cx: c.x, cz: c.z, radius: c.r * (0.65 + (i % 3) * 0.25),
          baseY: c.y + (i % 4) * 4.5,
          angle: (i / 6) * Math.PI * 2 + ci,
          angSpeed: 0.16 + (i % 3) * 0.05,
          flapPhase: i * 1.4
        });
      }
    });

    RF.scene.add(birdsGroup);
  }

  function spawnFlowerGardenPollen() {
    if (pollenPoints || !RF.scene) return;
    const count = 90;
    const pos = new Float32Array(count * 3);
    const rng = createRng(9042);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = -295 + (rng() - 0.5) * 82;
      pos[i * 3 + 1] = safeSurfaceY(-295, 155) + 0.8 + rng() * 3.8;
      pos[i * 3 + 2] = 155 + (rng() - 0.5) * 64;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: '#fef08a', size: 0.28, transparent: true, opacity: 0.65, depthWrite: false });
    pollenPoints = new THREE.Points(geo, mat);
    pollenPoints.name = 'FlowerGardenPollen';
    RF.scene.add(pollenPoints);
  }

  // --------------------------------------------------------------------------
  // 7. VEHICLE-SAFETY SCANNING & INTERACTION
  // --------------------------------------------------------------------------
  function findApproachingVehicle(nx, nz, radius) {
    const hit = safeHitVehicle(nx, nz, radius, null);
    if (hit) return { x: hit.mesh ? hit.mesh.position.x : nx, z: hit.mesh ? hit.mesh.position.z : nz, close: true };

    const lists = [];
    if (Array.isArray(RF.aiTraffic)) lists.push(RF.aiTraffic);
    if (Array.isArray(RF.vehicles)) lists.push(RF.vehicles);

    const scanR2 = 12 * 12;
    for (const list of lists) {
      for (let i = 0; i < list.length; i++) {
        const v = list[i];
        if (!v || !v.mesh || !v.mesh.position) continue;
        const dx = v.mesh.position.x - nx;
        const dz = v.mesh.position.z - nz;
        const d2 = dx * dx + dz * dz;
        if (d2 < scanR2 && (d2 < 4.2 * 4.2 || Math.abs(v.speed || 0) > 1.2)) {
          return { x: v.mesh.position.x, z: v.mesh.position.z, close: d2 < 4.5 * 4.5 };
        }
      }
    }
    return null;
  }

  RF.getNearestNPC = function getNearestNPC(maxDist) {
    const p = getPlayerPos();
    if (!p || !RF.npcs.length) return null;
    const limit = maxDist || 4.2;
    let best = null;
    let bestD = limit;
    for (const n of RF.npcs) {
      const d = Math.hypot(n.mesh.position.x - p.x, n.mesh.position.z - p.z);
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  };

  RF.interactNPC = function interactNPC(npc) {
    const target = npc || RF.getNearestNPC(4.5);
    if (!target) return false;
    target.greetTimer = 4.2;
    target.waitTimer = Math.max(target.waitTimer, 3.8);
    if (RF.sfx) {
      if (target.role.includes('Guard') || target.role.includes('Commander')) RF.sfx.salute();
      else RF.sfx.chime();
    }
    const el = ensureGreetingBanner();
    if (el) {
      el.innerHTML = `<div style="font-weight:700;color:${target.accent};margin-bottom:2px;">${target.name} <span style="opacity:.72;font-weight:600;font-size:11px;">· ${target.role}</span></div><div>“${target.line}”</div>`;
      el.style.opacity = '1';
      activeGreeting.npc = target;
      activeGreeting.timer = 5.2;
    }
    return true;
  };

  // --------------------------------------------------------------------------
  // 8. MAIN PER-FRAME UPDATE (RF.updateNPCs)
  // --------------------------------------------------------------------------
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
      const pos = n.mesh.position;
      const dxp = pPos ? pPos.x - pos.x : 999;
      const dzp = pPos ? pPos.z - pos.z : 999;
      const distP = Math.hypot(dxp, dzp);

      if (n.tag && n.tag.material) {
        if (distP < 24) {
          n.tag.visible = true;
          n.tag.material.opacity = clamp(1.0 - (distP - 9) / 15, 0.1, 0.96);
        } else {
          n.tag.visible = false;
        }
      }

      if (distP > 140) continue;

      if (n.greetTimer > 0) n.greetTimer -= dt;
      if (n.waitTimer > 0) n.waitTimer -= dt;
      if (n.avoidCooldown > 0) n.avoidCooldown -= dt;

      let moveSpeed = 0;
      let animMode = n.stationaryMode || 'idle';

      const threat = findApproachingVehicle(pos.x, pos.z, 0.95);
      if (threat) {
        n.waitTimer = Math.max(n.waitTimer, 0.8);
        if (threat.close) {
          const ax = pos.x - threat.x;
          const az = pos.z - threat.z;
          const al = Math.hypot(ax, az) || 1;
          pos.x += (ax / al) * 2.2 * dt;
          pos.z += (az / al) * 2.2 * dt;
        }
        animMode = 'idle';
      } else if (n.greetTimer > 0 && pPos) {
        n.yaw = lerpAngle(n.yaw, Math.atan2(dxp, dzp), dt * 6);
        animMode = 'wave';
      } else if (n.speed > 0 && n.waypoints.length > 1 && n.waitTimer <= 0) {
        const wp = n.waypoints[n.wpIndex];
        const dx = wp[0] - pos.x;
        const dz = wp[1] - pos.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.75) {
          n.wpIndex = (n.wpIndex + 1) % n.waypoints.length;
          n.waitTimer = 1.4 + ((n.id * 3) % 5) * 0.45;
        } else {
          const dirX = dx / dist;
          const dirZ = dz / dist;
          const resolved = safeResolveCircle(pos.x + dirX * n.speed * dt, pos.z + dirZ * n.speed * dt, 0.36, pos.y, 1.75);
          pos.x = resolved.x;
          pos.z = resolved.z;

          if (resolved.hit && n.avoidCooldown <= 0) {
            n.avoidCooldown = 1.2;
            n.wpIndex = (n.wpIndex + 1) % n.waypoints.length;
          }

          n.yaw = lerpAngle(n.yaw, Math.atan2(dirX, dirZ), dt * 5.2);
          moveSpeed = n.speed;
          animMode = 'walk';
        }
      }

      const targetY = safeSurfaceY(pos.x, pos.z);
      pos.y = lerp(pos.y, targetY, clamp(dt * 12, 0, 1));
      n.mesh.rotation.y = n.yaw;

      const head = n.mesh.userData && n.mesh.userData.joints ? n.mesh.userData.joints.head : null;
      if (head && pPos && distP < 7.5) {
        let rel = Math.atan2(dxp, dzp) - n.yaw;
        while (rel > Math.PI) rel -= Math.PI * 2;
        while (rel < -Math.PI) rel += Math.PI * 2;
        head.rotation.y = lerp(head.rotation.y, clamp(rel, -0.75, 0.75), dt * 4.5);
      } else if (head) {
        head.rotation.y = lerp(head.rotation.y, 0, dt * 3.0);
      }

      n.currentSpeed = lerp(n.currentSpeed, moveSpeed, dt * 8);
      n.phase += dt * (animMode === 'walk' ? 4.8 * n.currentSpeed : 1.7);
      RF.animateHumanModel(n.mesh, { speed: n.currentSpeed, mode: animMode }, dt, n.phase);
    }

    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
      b.angle += b.angSpeed * dt;
      b.flapPhase += dt * 7.5;
      b.group.position.set(b.cx + Math.cos(b.angle) * b.radius, b.baseY + Math.sin(tNow + i) * 1.4, b.cz + Math.sin(b.angle) * b.radius);
      b.group.rotation.y = -b.angle;
      const flap = Math.sin(b.flapPhase) * 0.55;
      b.wL.rotation.z = flap;
      b.wR.rotation.z = -flap;
    }

    if (pollenPoints) {
      pollenPoints.position.y = Math.sin(tNow * 0.6) * 0.35;
      pollenPoints.rotation.y = Math.sin(tNow * 0.08) * 0.03;
    }

    if (pPos && RF.sfx && RF.sfx.chirp) {
      const nearGarden = Math.hypot(pPos.x - (-295), pPos.z - 155) < 55;
      const nearJungle = Math.hypot(pPos.x - 375, pPos.z - (-105)) < 80;
      if (nearGarden || nearJungle) RF.sfx.chirp();
    }
  };

  if (RF.scene) spawnNPCs();
})();