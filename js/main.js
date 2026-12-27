// ============================================================================
// Ridgefront 3D — js/main.js (Full Main Loop + Solid 3-Pass OBB Collision +
// Top-Left Tactical Map + Big M-Map + Auto-Switching Android Touch Controls)
// ============================================================================
(function () {
  'use strict';

  const RF = window.RF = window.RF || {};

  // 1. DISMISS OLD LOADING OVERLAYS & PREVENT ANDROID LONG-PRESS COPY POPUP
  function dismissLoaders() {
    ['#loading', '#loader', '#loading-screen', '#splash', '.loading', '.loader', '.loading-screen', '.splash'].forEach(function (sel) {
      document.querySelectorAll(sel).forEach(function (el) { el.style.display = 'none'; });
    });
    document.querySelectorAll('div').forEach(function (el) {
      if (el.children.length > 0 && el.textContent && el.textContent.indexOf('GLSL Shaders ready') >= 0) {
        const st = window.getComputedStyle(el);
        if (st.position === 'fixed' || st.position === 'absolute') el.style.display = 'none';
      }
    });
  }
  dismissLoaders(); setTimeout(dismissLoaders, 120);

  // Inject mobile-safe CSS (no long-press Copy/Select callout on Android!)
  const mStyle = document.createElement('style');
  mStyle.textContent = [
    'html, body { user-select:none; -webkit-user-select:none; -webkit-touch-callout:none; overscroll-behavior:none; }',
    '.rf-tbtn { touch-action:none; user-select:none; -webkit-user-select:none; -webkit-touch-callout:none;',
    '  display:flex; align-items:center; justify-content:center; border-radius:50%;',
    '  background:rgba(15,23,42,0.76); color:#f8fafc; border:2px solid rgba(255,255,255,0.28);',
    '  font:700 12px/1 system-ui,sans-serif; box-shadow:0 4px 14px rgba(0,0,0,0.35); transition:transform 0.08s, background 0.08s; }',
    '.rf-tbtn.active { background:rgba(56,189,248,0.88); color:#0f172a; transform:scale(0.93); }',
    '.rf-tbtn-pill { border-radius:16px; }',
  ].join('\n');
  document.head.appendChild(mStyle);
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('selectstart', function (e) { e.preventDefault(); });

  // Remove old empty bottom-left minimap circle completely
  document.querySelectorAll('canvas#minimap, #minimap, .minimap, #minimap-wrap').forEach(function (el) {
    el.style.display = 'none';
    if (el.parentElement && el.parentElement.className && el.parentElement.className.indexOf('minimap') >= 0) {
      el.parentElement.style.display = 'none';
    }
  });
  document.querySelectorAll('canvas').forEach(function (cv) {
    const r = cv.getBoundingClientRect();
    if (r.width > 40 && r.width < 180 && r.bottom > window.innerHeight - 200 && r.left < 200) {
      cv.style.display = 'none';
      if (cv.parentElement && cv.parentElement !== document.body) cv.parentElement.style.display = 'none';
    }
  });

  window.addEventListener('error', function (ev) {
    let eb = document.getElementById('rf-err-bar');
    if (!eb) {
      eb = document.createElement('div'); eb.id = 'rf-err-bar';
      eb.style.cssText = 'position:fixed;bottom:10px;left:10px;z-index:99999;background:#b91c1c;color:#fff;padding:6px 10px;border-radius:6px;font:12px monospace;';
      document.body.appendChild(eb);
    }
    eb.textContent = 'ERR: ' + (ev.message || 'Unknown error');
  });

  // 2. SCENE, CAMERA, RENDERER & LIGHTING
  let scene = RF.scene, camera = RF.camera, renderer = RF.renderer;
  if (!scene) { scene = new THREE.Scene(); scene.background = new THREE.Color(0x6da6de); scene.fog = new THREE.FogExp2(0x7cb1e2, 0.0011); RF.scene = scene; }
  if (!camera) { camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.25, 2200); RF.camera = camera; }
  if (!renderer) {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.body.insertBefore(renderer.domElement, document.body.firstChild);
    RF.renderer = renderer;
  }
  let hasLight = false; scene.traverse(function (o) { if (o.isLight) hasLight = true; });
  if (!hasLight) {
    scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x3b5e2e, 0.95));
    const sun = new THREE.DirectionalLight(0xfff5db, 1.35); sun.position.set(180, 260, 160); sun.castShadow = true; scene.add(sun);
  }

  function surfaceY(x, z) { return (RF.getSurfaceY ? RF.getSurfaceY(x, z) : (RF.baseTerrainY ? RF.baseTerrainY(x, z) : 0.6)); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  const isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || (window.innerWidth <= 900);
  let touchUIEnabled = isTouchDevice;

  // Live Build Badge
  const badge = document.createElement('div');
  badge.style.cssText = 'position:fixed;top:10px;left:222px;z-index:99;background:rgba(12,20,30,0.86);color:#e6edf5;padding:5px 10px;border-radius:8px;font:600 11px system-ui,sans-serif;border:1px solid rgba(255,255,255,0.2);pointer-events:none;';
  badge.textContent = 'MEGA v4  OBB✓ BASE✓ TOUCH✓';
  document.body.appendChild(badge);

  // Small PC/Android Touch Toggle button (top-right area)
  const touchToggle = document.createElement('button');
  touchToggle.textContent = touchUIEnabled ? 'Touch ON' : 'Touch';
  touchToggle.style.cssText = 'position:fixed;top:48px;right:12px;z-index:100;background:rgba(12,20,30,0.82);color:#e2e8f0;border:1px solid rgba(255,255,255,0.24);border-radius:8px;padding:4px 9px;font:600 11px system-ui,sans-serif;cursor:pointer;';
  document.body.appendChild(touchToggle);

  // 3. TOP-LEFT TACTICAL MAP (Non-overlapping, City/Base/Garden/Jungle Labels)
  const mapWrap = document.createElement('div');
  mapWrap.style.cssText = 'position:fixed;top:104px;left:12px;z-index:95;background:rgba(12,20,28,0.88);border:1.5px solid rgba(255,255,255,0.26);border-radius:12px;padding:5px;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,0.45);user-select:none;';
  mapWrap.innerHTML = '<div style="color:#dce6f2;font:700 9px/1 system-ui,sans-serif;display:flex;justify-content:space-between;margin-bottom:3px;"><span>MAP</span><span style="color:#fbbf24;">[M] BIG</span></div>';
  const mapSize = isTouchDevice ? 128 : 196;
  const miniCanvas = document.createElement('canvas'); miniCanvas.width = mapSize; miniCanvas.height = mapSize;
  miniCanvas.style.cssText = 'display:block;border-radius:8px;background:#1e3a20;';
  mapWrap.appendChild(miniCanvas); document.body.appendChild(mapWrap);

  const bigOverlay = document.createElement('div');
  bigOverlay.style.cssText = 'position:fixed;inset:0;z-index:999;display:none;background:rgba(5,10,16,0.82);align-items:center;justify-content:center;flex-direction:column;';
  const bigCanvas = document.createElement('canvas'); bigCanvas.width = 580; bigCanvas.height = 580;
  bigCanvas.style.cssText = 'border-radius:14px;border:2px solid rgba(255,255,255,0.35);background:#1e3a20;max-width:92vw;max-height:80vh;';
  const bigHint = document.createElement('div'); bigHint.style.cssText = 'color:#f1f5f9;font:600 13px system-ui,sans-serif;margin-top:10px;'; bigHint.textContent = 'Tap anywhere or press M to close map';
  bigOverlay.appendChild(bigCanvas); bigOverlay.appendChild(bigHint); document.body.appendChild(bigOverlay);
  let bigMapOpen = false;
  function toggleBigMap() { bigMapOpen = !bigMapOpen; bigOverlay.style.display = bigMapOpen ? 'flex' : 'none'; }
  mapWrap.addEventListener('click', toggleBigMap); bigOverlay.addEventListener('click', toggleBigMap);

  function renderWorldMap(ctx, size, isBig) {
    const cx = size * 0.5, cy = size * 0.5, scale = size / 1020;
    function mx(wx) { return cx + wx * scale; }
    function mz(wz) { return cy + wz * scale; }
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#254a26'; ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#1f7ab8'; ctx.lineWidth = Math.max(6, 64 * scale); ctx.lineCap = 'round';
    ctx.beginPath();
    for (let z = -480; z <= 480; z += 20) {
      const rx = RF.riverCenterX ? RF.riverCenterX(z) : Math.sin(z * 0.0038) * 14;
      if (z === -480) ctx.moveTo(mx(rx), mz(z)); else ctx.lineTo(mx(rx), mz(z));
    }
    ctx.stroke();

    ctx.fillStyle = 'rgba(20,83,45,0.75)'; ctx.fillRect(mx(280), mz(-190), 192 * scale, 174 * scale);
    ctx.fillStyle = 'rgba(236,72,153,0.45)'; ctx.fillRect(mx(-338), mz(121), 86 * scale, 68 * scale);
    ctx.fillStyle = 'rgba(71,85,105,0.85)'; ctx.fillRect(mx(278), mz(112), 196 * scale, 226 * scale);

    const roads = [[-368, 0, 368, 0], [-120, -300, -120, 225], [120, -300, 120, 225], [-316, -220, 300, -220], [-257, 160, 276, 160], [-282, -110, -120, -110], [120, -110, 282, -110]];
    ctx.strokeStyle = '#475569'; ctx.lineWidth = Math.max(2.5, 15 * scale);
    roads.forEach(function (r) { ctx.beginPath(); ctx.moveTo(mx(r[0]), mz(r[1])); ctx.lineTo(mx(r[2]), mz(r[3])); ctx.stroke(); });
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = Math.max(3.5, 18 * scale);
    [[-64, 0, 64, 0], [-98, -220, 98, -220], [-74, 160, 74, 160]].forEach(function (b) { ctx.beginPath(); ctx.moveTo(mx(b[0]), mz(b[1])); ctx.lineTo(mx(b[2]), mz(b[3])); ctx.stroke(); });

    function blk(x, z, w, d, c) { ctx.fillStyle = c; ctx.fillRect(mx(x - w * 0.5), mz(z - d * 0.5), w * scale, d * scale); }
    blk(-186, -54, 108, 86, 'rgba(100,116,139,0.6)');
    blk(186, -54, 108, 86, 'rgba(56,189,248,0.45)');
    blk(-202, -264, 132, 68, 'rgba(45,212,191,0.5)');
    blk(-172, 196, 62, 62, 'rgba(217,119,6,0.48)');

    if (RF.aiVehicles) {
      ctx.fillStyle = '#fde047';
      for (let i = 0; i < RF.aiVehicles.length; i++) { ctx.beginPath(); ctx.arc(mx(RF.aiVehicles[i].x), mz(RF.aiVehicles[i].z), isBig ? 2.4 : 1.2, 0, Math.PI * 2); ctx.fill(); }
    }
    if (RF.vehicles) {
      ctx.fillStyle = '#22d3ee';
      for (let i = 0; i < RF.vehicles.length; i++) { const v = RF.vehicles[i]; if (!v.destroyed) { ctx.beginPath(); ctx.arc(mx(v.x), mz(v.z), isBig ? 3.2 : 1.6, 0, Math.PI * 2); ctx.fill(); } }
    }

    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    [
      { t: 'METRO', x: -186, z: -56, main: true }, { t: 'HARBOR', x: 186, z: -56, main: true },
      { t: 'CRESTVIEW', x: -202, z: -264, main: true }, { t: 'VILLAGE', x: -172, z: 204, main: true },
      { t: 'ARMY BASE', x: 376, z: 225, main: true }, { t: 'GARDEN', x: -295, z: 155, main: true },
      { t: 'JUNGLE', x: 378, z: -102, main: true }, { t: 'LONG BRIDGE', x: 0, z: -236, main: false },
    ].forEach(function (lb) {
      if (!isBig && !lb.main) return;
      ctx.font = (isBig ? 'bold 12px' : (size < 150 ? 'bold 6.5px' : 'bold 7.5px')) + ' system-ui,sans-serif';
      const px = mx(lb.x), pz = mz(lb.z);
      ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillText(lb.t, px + 1, pz + 1);
      ctx.fillStyle = '#f8fafc'; ctx.fillText(lb.t, px, pz);
    });

    const px = activeVehicle ? activeVehicle.x : player.x, pz = activeVehicle ? activeVehicle.z : player.z;
    const pyaw = activeVehicle ? activeVehicle.yaw : player.yaw;
    ctx.save(); ctx.translate(mx(px), mz(pz)); ctx.rotate(-pyaw + Math.PI);
    const s = isBig ? 8 : 4.5;
    ctx.fillStyle = '#ef4444'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.72, s * 0.78); ctx.lineTo(0, s * 0.35); ctx.lineTo(-s * 0.72, s * 0.78); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // 4. VEHICLE HUD & TOAST
  const hudBox = document.createElement('div');
  hudBox.style.cssText = 'position:fixed;right:12px;top:84px;z-index:96;display:none;background:rgba(12,20,30,0.88);color:#fff;padding:7px 11px;border-radius:10px;font:600 12px system-ui,sans-serif;border:1px solid rgba(255,255,255,0.2);min-width:155px;';
  hudBox.innerHTML = '<div style="display:flex;justify-content:space-between;"><span id="rf-vn" style="color:#38bdf8;">Car</span><span id="rf-vs" style="font-size:14px;font-weight:800;">0 km/h</span></div><div id="rf-dl" style="font-size:10px;margin-top:3px;">Integrity: 9/9</div><div style="height:5px;background:rgba(255,255,255,0.18);border-radius:4px;margin-top:3px;overflow:hidden;"><div id="rf-df" style="height:100%;width:100%;background:#2ecc71;"></div></div>';
  document.body.appendChild(hudBox);

  const toastEl = document.createElement('div');
  toastEl.style.cssText = 'position:fixed;top:64px;left:50%;transform:translateX(-50%);z-index:100;background:rgba(12,20,30,0.86);color:#f0f6fc;padding:6px 14px;border-radius:8px;font:500 12px system-ui,sans-serif;display:none;pointer-events:none;white-space:nowrap;';
  document.body.appendChild(toastEl);
  let _tt = 0; function showToast(m, s) { toastEl.textContent = m; toastEl.style.display = 'block'; _tt = s || 2.8; }

  // --------------------------------------------------------------------------
  // 5. AUTO-SWITCHING ANDROID TOUCH CONTROLS (On-Foot Joystick <-> Driving Pad)
  // --------------------------------------------------------------------------
  const touchState = { joyX: 0, joyY: 0, run: false, steerL: false, steerR: false, gas: false, brake: false, jump: false };

  const touchRoot = document.createElement('div');
  touchRoot.style.cssText = 'position:fixed;inset:0;z-index:94;pointer-events:none;display:' + (touchUIEnabled ? 'block' : 'none') + ';';
  document.body.appendChild(touchRoot);

  // --- ON-FOOT LEFT: 360° Thumb Joystick ---
  const footLeft = document.createElement('div');
  footLeft.style.cssText = 'position:absolute;left:22px;bottom:24px;width:116px;height:116px;border-radius:50%;background:rgba(15,23,42,0.52);border:2px solid rgba(255,255,255,0.26);pointer-events:auto;touch-action:none;';
  const joyKnob = document.createElement('div');
  joyKnob.style.cssText = 'position:absolute;left:35px;top:35px;width:46px;height:46px;border-radius:50%;background:rgba(248,250,252,0.85);box-shadow:0 3px 10px rgba(0,0,0,0.4);pointer-events:none;';
  footLeft.appendChild(joyKnob);
  touchRoot.appendChild(footLeft);

  let joyId = null;
  function updateJoy(touch) {
    const r = footLeft.getBoundingClientRect();
    const cx = r.left + r.width * 0.5, cy = r.top + r.height * 0.5;
    const maxR = 40;
    let dx = touch.clientX - cx, dy = touch.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
    joyKnob.style.left = (35 + dx) + 'px';
    joyKnob.style.top = (35 + dy) + 'px';
    touchState.joyX = dx / maxR;
    touchState.joyY = dy / maxR;
  }
  footLeft.addEventListener('touchstart', function (e) { e.preventDefault(); const t = e.changedTouches[0]; joyId = t.identifier; updateJoy(t); }, { passive: false });
  footLeft.addEventListener('touchmove', function (e) {
    e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === joyId) updateJoy(e.changedTouches[i]);
  }, { passive: false });
  function endJoy(e) {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyId) {
        joyId = null; touchState.joyX = 0; touchState.joyY = 0;
        joyKnob.style.left = '35px'; joyKnob.style.top = '35px';
      }
    }
  }
  footLeft.addEventListener('touchend', endJoy);
  footLeft.addEventListener('touchcancel', endJoy);

  // --- ON-FOOT RIGHT: Small RUN Toggle + JUMP + E ---
  const footRight = document.createElement('div');
  footRight.style.cssText = 'position:absolute;right:20px;bottom:24px;display:flex;align-items:flex-end;gap:12px;pointer-events:none;';
  function makeBtn(label, w, h, onDown, onUp, isPill) {
    const b = document.createElement('div');
    b.className = 'rf-tbtn' + (isPill ? ' rf-tbtn-pill' : '');
    b.style.cssText += ';width:' + w + 'px;height:' + h + 'px;pointer-events:auto;';
    b.textContent = label;
    b.addEventListener('touchstart', function (e) { e.preventDefault(); b.classList.add('active'); if (onDown) onDown(b); }, { passive: false });
    b.addEventListener('touchend', function (e) { e.preventDefault(); b.classList.remove('active'); if (onUp) onUp(b); }, { passive: false });
    b.addEventListener('touchcancel', function () { b.classList.remove('active'); if (onUp) onUp(b); });
    b.addEventListener('mousedown', function () { b.classList.add('active'); if (onDown) onDown(b); });
    b.addEventListener('mouseup', function () { b.classList.remove('active'); if (onUp) onUp(b); });
    return b;
  }

  const runBtn = document.createElement('div');
  runBtn.className = 'rf-tbtn rf-tbtn-pill';
  runBtn.style.cssText += ';width:52px;height:36px;font-size:11px;pointer-events:auto;';
  runBtn.textContent = 'RUN';
  runBtn.addEventListener('touchstart', function (e) { e.preventDefault(); touchState.run = !touchState.run; runBtn.classList.toggle('active', touchState.run); }, { passive: false });
  runBtn.addEventListener('click', function () { if (!isTouchDevice) { touchState.run = !touchState.run; runBtn.classList.toggle('active', touchState.run); } });

  const eFootBtn = makeBtn('E', 52, 52, function () { handleAction(); });
  const jumpBtn = makeBtn('JUMP', 60, 60, function () { touchState.jump = true; }, function () { touchState.jump = false; });
  jumpBtn.style.fontSize = '11px';
  footRight.appendChild(runBtn); footRight.appendChild(eFootBtn); footRight.appendChild(jumpBtn);
  touchRoot.appendChild(footRight);

  // --- DRIVING LEFT: Steer ◄ / ► Buttons (Auto-shown inside vehicles!) ---
  const driveLeft = document.createElement('div');
  driveLeft.style.cssText = 'position:absolute;left:22px;bottom:28px;display:none;gap:14px;pointer-events:none;';
  const steerLBtn = makeBtn('◄', 66, 66, function () { touchState.steerL = true; }, function () { touchState.steerL = false; });
  const steerRBtn = makeBtn('►', 66, 66, function () { touchState.steerR = true; }, function () { touchState.steerR = false; });
  steerLBtn.style.fontSize = '22px'; steerRBtn.style.fontSize = '22px';
  driveLeft.appendChild(steerLBtn); driveLeft.appendChild(steerRBtn);
  touchRoot.appendChild(driveLeft);

  // --- DRIVING RIGHT: GAS / BRK / E / R ---
  const driveRight = document.createElement('div');
  driveRight.style.cssText = 'position:absolute;right:20px;bottom:26px;display:none;flex-direction:column;align-items:flex-end;gap:10px;pointer-events:none;';
  const driveTopRow = document.createElement('div');
  driveTopRow.style.cssText = 'display:flex;gap:10px;';
  const rBtn = makeBtn('R', 44, 38, function () { if (activeVehicle && RF.repairVehicle) { RF.repairVehicle(activeVehicle); showToast('Repaired!', 1.6); } }, null, true);
  const eDriveBtn = makeBtn('EXIT', 56, 38, function () { handleAction(); }, null, true);
  driveTopRow.appendChild(rBtn); driveTopRow.appendChild(eDriveBtn);

  const driveBotRow = document.createElement('div');
  driveBotRow.style.cssText = 'display:flex;gap:12px;align-items:flex-end;';
  const brkBtn = makeBtn('BRK', 60, 56, function () { touchState.brake = true; }, function () { touchState.brake = false; }, true);
  brkBtn.style.background = 'rgba(185,28,28,0.82)';
  const gasBtn = makeBtn('GAS', 74, 74, function () { touchState.gas = true; }, function () { touchState.gas = false; });
  gasBtn.style.background = 'rgba(22,163,74,0.84)';
  driveBotRow.appendChild(brkBtn); driveBotRow.appendChild(gasBtn);
  driveRight.appendChild(driveTopRow); driveRight.appendChild(driveBotRow);
  touchRoot.appendChild(driveRight);

  function syncTouchMode() {
    const driving = !!activeVehicle;
    footLeft.style.display = driving ? 'none' : 'block';
    footRight.style.display = driving ? 'none' : 'flex';
    driveLeft.style.display = driving ? 'flex' : 'none';
    driveRight.style.display = driving ? 'flex' : 'none';
  }
  touchToggle.addEventListener('click', function () {
    touchUIEnabled = !touchUIEnabled;
    touchRoot.style.display = touchUIEnabled ? 'block' : 'none';
    touchToggle.textContent = touchUIEnabled ? 'Touch ON' : 'Touch';
    syncTouchMode();
  });

  // --------------------------------------------------------------------------
  // 6. ARTICULATED HUMAN PLAYER & INPUTS
  // --------------------------------------------------------------------------
  const pm = RF.createHumanModel ? RF.createHumanModel({ jacket: 0xd93a2b, pants: 0x1f2937, hair: 0x1a120d }) : { group: new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.8, 0.4), new THREE.MeshStandardMaterial({ color: 0xd93a2b })), leftArm: { rotation: { x: 0 } }, rightArm: { rotation: { x: 0 } }, leftLeg: { rotation: { x: 0 } }, rightLeg: { rotation: { x: 0 } } };
  const player = { x: -102, y: surfaceY(-102, 7.6), z: 7.6, vy: 0, yaw: Math.PI * 0.5, radius: 0.36, onGround: true, walkPhase: 0, mesh: pm.group, model: pm };
  player.mesh.position.set(player.x, player.y, player.z); scene.add(player.mesh); RF.player = player;

  let activeVehicle = null, camYaw = Math.PI * 0.5, camPitch = 0.28, camDist = 11.5, drag = false, lx = 0, ly = 0;
  const keys = {};
  window.addEventListener('keydown', function (e) {
    keys[e.code] = true;
    if (e.code === 'KeyE') handleAction();
    if (e.code === 'KeyM') toggleBigMap();
    if (e.code === 'KeyR' && activeVehicle && RF.repairVehicle) { RF.repairVehicle(activeVehicle); showToast(activeVehicle.name + ' repaired!', 2); }
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });

  window.addEventListener('pointerdown', function (e) {
    if (e.target.tagName === 'BUTTON' || e.target.tagName === 'SELECT' || e.target.classList.contains('rf-tbtn') || bigMapOpen) return;
    if (e.target === footLeft) return;
    drag = true; lx = e.clientX; ly = e.clientY;
  });
  window.addEventListener('pointermove', function (e) {
    if (!drag) return;
    camYaw -= (e.clientX - lx) * 0.0065;
    camPitch = clamp(camPitch + (e.clientY - ly) * 0.005, 0.06, 1.05);
    lx = e.clientX; ly = e.clientY;
  });
  window.addEventListener('pointerup', function () { drag = false; });
  window.addEventListener('wheel', function (e) { camDist = clamp(camDist + e.deltaY * 0.012, 5.5, 32); }, { passive: true });
  window.addEventListener('resize', function () { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });

  function handleAction() {
    if (activeVehicle) {
      player.x = activeVehicle.x + Math.cos(activeVehicle.yaw) * ((activeVehicle.hw || 1) + 1.25);
      player.z = activeVehicle.z - Math.sin(activeVehicle.yaw) * ((activeVehicle.hw || 1) + 1.25);
      player.y = surfaceY(player.x, player.z); player.mesh.visible = true;
      activeVehicle = null; hudBox.style.display = 'none';
      touchState.gas = touchState.brake = touchState.steerL = touchState.steerR = false;
      syncTouchMode(); return;
    }
    let bestV = null, bestD = 6.0;
    for (let i = 0; i < (RF.vehicles || []).length; i++) {
      const v = RF.vehicles[i]; if (v.destroyed) continue;
      const dist = Math.hypot(v.x - player.x, v.z - player.z);
      if (dist < bestD) { bestD = dist; bestV = v; }
    }
    if (bestV) {
      activeVehicle = bestV; player.mesh.visible = false; camYaw = bestV.yaw;
      syncTouchMode();
      showToast('Driving ' + bestV.name, 2.4); return;
    }
    for (let i = 0; i < (RF.npcs || []).length; i++) {
      const n = RF.npcs[i];
      if (Math.hypot(n.x - player.x, n.z - player.z) < 4.8) { if (RF.sfx) RF.sfx.chime(); showToast(n.name + ': "' + n.line + '"', 4); return; }
    }
  }

  // Fast Travel Menu
  const dests = [
    { label: 'Army Base Camp (Tanks & Planes)', x: 266, z: 160, yaw: Math.PI * 0.5 },
    { label: 'Army Runway (Fighter Jet)', x: 420, z: 280, yaw: Math.PI },
    { label: 'Big Flower Garden', x: -295, z: 164, yaw: Math.PI },
    { label: 'East Valley Jungle', x: 320, z: -90, yaw: Math.PI * 0.5 },
    { label: 'Central Twin-Pylon Bridge', x: -86, z: 3, yaw: Math.PI * 0.5 },
    { label: 'North Bay Long Bridge', x: -112, z: -220, yaw: Math.PI * 0.5 },
    { label: 'South Arch Viaduct Bridge', x: -94, z: 160, yaw: Math.PI * 0.5 },
    { label: 'Metro City Downtown', x: -140, z: -20, yaw: 0 },
    { label: 'Harbor City Waterfront', x: 140, z: -20, yaw: 0 },
    { label: 'Crestview Bay (3rd City)', x: -156, z: -236, yaw: -Math.PI * 0.5 },
    { label: 'Heritage Village Plaza', x: -172, z: 176, yaw: 0 },
  ];
  const sel = document.querySelector('select');
  if (sel) {
    sel.innerHTML = '<option value="">Travel to...</option>';
    dests.forEach(function (d, i) { const o = document.createElement('option'); o.value = i; o.textContent = d.label; sel.appendChild(o); });
    sel.addEventListener('change', function () {
      const d = dests[parseInt(sel.value, 10)]; if (!d) return;
      if (activeVehicle) { activeVehicle.x = d.x; activeVehicle.z = d.z; activeVehicle.y = surfaceY(d.x, d.z); activeVehicle.yaw = d.yaw; activeVehicle.speed = 0; }
      else { player.x = d.x; player.z = d.z; player.y = surfaceY(d.x, d.z); player.yaw = d.yaw; }
      camYaw = d.yaw; showToast('Arrived at ' + d.label, 2.0); sel.value = '';
    });
  }

  // --------------------------------------------------------------------------
  // 7. 60 FPS MAIN LOOP (MERGES KEYBOARD + ANDROID TOUCH INPUTS!)
  // --------------------------------------------------------------------------
  let lastT = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastT) * 0.001); lastT = now;

    // Merge virtual touch buttons into keys copy for vehicles.js
    const mergedKeys = Object.assign({}, keys);
    if (activeVehicle) {
      if (touchState.gas) mergedKeys['KeyW'] = true;
      if (touchState.brake) mergedKeys['KeyS'] = true;
      if (touchState.steerL) mergedKeys['KeyA'] = true;
      if (touchState.steerR) mergedKeys['KeyD'] = true;
      if (activeVehicle.type === 'plane' && touchState.gas) mergedKeys['Space'] = true;
    }

    try { if (RF.updateWorld) RF.updateWorld(dt); } catch (e) {}
    try { if (RF.updateCities) RF.updateCities(dt); } catch (e) {}
    try { if (RF.updateNPCs) RF.updateNPCs(dt); } catch (e) {}
    try { if (RF.updateVehicles) RF.updateVehicles(dt, activeVehicle, mergedKeys); } catch (e) {}

    if (!activeVehicle) {
      let mx = 0, mz = 0;
      const f = (keys['KeyW'] || keys['ArrowUp']) ? 1 : 0;
      const b = (keys['KeyS'] || keys['ArrowDown']) ? 1 : 0;
      const l = (keys['KeyA'] || keys['ArrowLeft']) ? 1 : 0;
      const r = (keys['KeyD'] || keys['ArrowRight']) ? 1 : 0;

      // Keyboard input
      if (f) { mx += Math.sin(camYaw); mz += Math.cos(camYaw); }
      if (b) { mx -= Math.sin(camYaw); mz -= Math.cos(camYaw); }
      if (l) { mx += Math.cos(camYaw); mz -= Math.sin(camYaw); }
      if (r) { mx -= Math.cos(camYaw); mz += Math.sin(camYaw); }

      // Android analog joystick input
      if (Math.abs(touchState.joyX) > 0.08 || Math.abs(touchState.joyY) > 0.08) {
        mx += (-touchState.joyY) * Math.sin(camYaw) + (-touchState.joyX) * Math.cos(camYaw);
        mz += (-touchState.joyY) * Math.cos(camYaw) - (-touchState.joyX) * Math.sin(camYaw);
      }

      const sprint = (keys['ShiftLeft'] || keys['ShiftRight'] || touchState.run) ? 1.65 : 1.0;
      const len = Math.hypot(mx, mz);
      if (len > 0.01) {
        mx /= len; mz /= len;
        const nx = player.x + mx * 7.4 * sprint * dt, nz = player.z + mz * 7.4 * sprint * dt;
        if (!RF.hitCollider || !RF.hitCollider(nx, nz, player.radius, player.y, 1.8)) { player.x = nx; player.z = nz; }
        player.yaw = Math.atan2(mx, mz);
        player.walkPhase += dt * 8.2 * sprint;
        const sw = Math.sin(player.walkPhase) * 0.52;
        player.model.leftArm.rotation.x = sw; player.model.rightArm.rotation.x = -sw;
        player.model.leftLeg.rotation.x = -sw; player.model.rightLeg.rotation.x = sw;
      } else {
        player.model.leftArm.rotation.x *= 0.82; player.model.rightArm.rotation.x *= 0.82;
        player.model.leftLeg.rotation.x *= 0.82; player.model.rightLeg.rotation.x *= 0.82;
      }

      if (RF.hitAnyVehicle) {
        for (let pass = 0; pass < 3; pass++) {
          const vh = RF.hitAnyVehicle(player.x, player.z, player.radius, null);
          if (!vh) break;
          player.x += vh.nx * vh.pen; player.z += vh.nz * vh.pen;
        }
      }
      const g = surfaceY(player.x, player.z);
      if ((keys['Space'] || touchState.jump) && player.onGround) { player.vy = 8.4; player.onGround = false; }
      player.vy -= 22 * dt; player.y += player.vy * dt;
      if (player.y <= g) { player.y = g; player.vy = 0; player.onGround = true; }
      player.mesh.position.set(player.x, player.y, player.z); player.mesh.rotation.y = player.yaw;
    } else {
      hudBox.style.display = 'block';
      const rem = Math.max(0, activeVehicle.maxHits - activeVehicle.hits), pct = Math.round((rem / activeVehicle.maxHits) * 100);
      document.getElementById('rf-vn').textContent = activeVehicle.name;
      document.getElementById('rf-vs').textContent = Math.round(Math.abs(activeVehicle.speed) * 3.6) + ' km/h';
      document.getElementById('rf-dl').textContent = activeVehicle.destroyed ? 'BLASTED! Respawning...' : ('Integrity: ' + rem + '/' + activeVehicle.maxHits);
      const df = document.getElementById('rf-df'); df.style.width = pct + '%'; df.style.background = pct > 55 ? '#2ecc71' : (pct > 25 ? '#f1c40f' : '#e74c3c');
      if (!drag) camYaw += (activeVehicle.yaw - camYaw) * Math.min(1, dt * 3.8);
    }

    const tx = activeVehicle ? activeVehicle.x : player.x, ty = activeVehicle ? activeVehicle.y + 1.45 : player.y + 1.75, tz = activeVehicle ? activeVehicle.z : player.z;
    const dist = activeVehicle ? camDist * (activeVehicle.type === 'plane' ? 1.5 : 1.18) : camDist * 0.72;
    const sh = (RF.screenShake || 0) * 0.45;
    camera.position.set(tx - Math.sin(camYaw) * Math.cos(camPitch) * dist + (Math.random() - 0.5) * sh, ty + Math.sin(camPitch) * dist + (Math.random() - 0.5) * sh, tz - Math.cos(camYaw) * Math.cos(camPitch) * dist);
    camera.lookAt(tx, ty, tz);
    if (_tt > 0) { _tt -= dt; if (_tt <= 0) toastEl.style.display = 'none'; }
    renderWorldMap(miniCanvas.getContext('2d'), miniCanvas.width, false);
    if (bigMapOpen) renderWorldMap(bigCanvas.getContext('2d'), bigCanvas.width, true);
    renderer.render(scene, camera);
  }

  document.querySelectorAll('div, p, span').forEach(function (el) {
    if (el.children.length === 0 && el.textContent && (el.textContent.indexOf('Phase 1 Shell Ready') >= 0 || el.textContent.indexOf('OBB Physics') >= 0)) {
      el.textContent = 'Army Base · Garden · Jungle · Android Touch';
    }
  });
  showToast('Ready! PC: WASD · Android: Auto Touch Controls', 3.4);
  requestAnimationFrame(animate);
})();