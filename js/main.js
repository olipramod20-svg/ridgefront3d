// ============================================================================
// Ridgefront 3D — js/main.js (Mega Upgrade Part 3B of 3: Solid OBB Player
// Movement, Non-Overlapping Top-Left Map with ARMY BASE / FLOWER GARDEN /
// JUNGLE, Empty Bottom Ring Removed, Big M-Map & Fast Travel)
// ============================================================================
(function () {
  'use strict';

  const RF = window.RF = window.RF || {};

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

  // Remove old empty bottom-left minimap circle completely!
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

  // Live Build Badge
  const badge = document.createElement('div');
  badge.style.cssText = 'position:fixed;top:10px;left:222px;z-index:99;background:rgba(12,20,30,0.86);color:#e6edf5;padding:5px 10px;border-radius:8px;font:600 11px system-ui,sans-serif;border:1px solid rgba(255,255,255,0.2);pointer-events:none;';
  badge.textContent = 'MEGA v3  P1✓ P2✓ P3✓ · OBB✓ · BASE✓';
  document.body.appendChild(badge);

  // Cleanly positioned Top-Left Tactical Map (BELOW title pill — ZERO overlap!)
  const mapWrap = document.createElement('div');
  mapWrap.style.cssText = 'position:fixed;top:108px;left:12px;z-index:95;background:rgba(12,20,28,0.88);border:1.5px solid rgba(255,255,255,0.26);border-radius:12px;padding:6px;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,0.45);user-select:none;';
  mapWrap.innerHTML = '<div style="color:#dce6f2;font:700 10px/1 system-ui,sans-serif;display:flex;justify-content:space-between;margin-bottom:4px;"><span>RIDGEFRONT MAP</span><span style="color:#fbbf24;">[M] BIG</span></div>';
  const miniCanvas = document.createElement('canvas'); miniCanvas.width = 210; miniCanvas.height = 210;
  miniCanvas.style.cssText = 'display:block;border-radius:8px;background:#1e3a20;';
  mapWrap.appendChild(miniCanvas); document.body.appendChild(mapWrap);

  const bigOverlay = document.createElement('div');
  bigOverlay.style.cssText = 'position:fixed;inset:0;z-index:999;display:none;background:rgba(5,10,16,0.8);align-items:center;justify-content:center;flex-direction:column;';
  const bigCanvas = document.createElement('canvas'); bigCanvas.width = 580; bigCanvas.height = 580;
  bigCanvas.style.cssText = 'border-radius:14px;border:2px solid rgba(255,255,255,0.35);background:#1e3a20;max-width:92vw;max-height:82vh;';
  const bigHint = document.createElement('div'); bigHint.style.cssText = 'color:#f1f5f9;font:600 13px system-ui,sans-serif;margin-top:10px;'; bigHint.textContent = 'Press M or click anywhere to close map';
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

    // River & Bay
    ctx.strokeStyle = '#1f7ab8'; ctx.lineWidth = Math.max(7, 64 * scale); ctx.lineCap = 'round';
    ctx.beginPath();
    for (let z = -480; z <= 480; z += 20) {
      const rx = RF.riverCenterX ? RF.riverCenterX(z) : Math.sin(z * 0.0038) * 14;
      if (z === -480) ctx.moveTo(mx(rx), mz(z)); else ctx.lineTo(mx(rx), mz(z));
    }
    ctx.stroke();

    // Jungle & Flower Garden & Army Base regions
    ctx.fillStyle = 'rgba(20,83,45,0.75)'; ctx.fillRect(mx(280), mz(-190), 192 * scale, 174 * scale);
    ctx.fillStyle = 'rgba(236,72,153,0.45)'; ctx.fillRect(mx(-338), mz(121), 86 * scale, 68 * scale);
    ctx.fillStyle = 'rgba(71,85,105,0.85)'; ctx.fillRect(mx(278), mz(112), 196 * scale, 226 * scale);

    // Roads
    const roads = [
      [-368, 0, 368, 0], [-120, -300, -120, 225], [120, -300, 120, 225],
      [-316, -220, 300, -220], [-257, 160, 276, 160],
      [-282, -110, -120, -110], [120, -110, 282, -110],
    ];
    ctx.strokeStyle = '#475569'; ctx.lineWidth = Math.max(3, 15 * scale);
    roads.forEach(function (r) { ctx.beginPath(); ctx.moveTo(mx(r[0]), mz(r[1])); ctx.lineTo(mx(r[2]), mz(r[3])); ctx.stroke(); });
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = Math.max(4, 18 * scale);
    [[-64, 0, 64, 0], [-98, -220, 98, -220], [-74, 160, 74, 160]].forEach(function (b) {
      ctx.beginPath(); ctx.moveTo(mx(b[0]), mz(b[1])); ctx.lineTo(mx(b[2]), mz(b[3])); ctx.stroke();
    });

    // City footprints
    function blk(x, z, w, d, c) { ctx.fillStyle = c; ctx.fillRect(mx(x - w * 0.5), mz(z - d * 0.5), w * scale, d * scale); }
    blk(-186, -54, 108, 86, 'rgba(100,116,139,0.6)');
    blk(186, -54, 108, 86, 'rgba(56,189,248,0.45)');
    blk(-202, -264, 132, 68, 'rgba(45,212,191,0.5)');
    blk(-172, 196, 62, 62, 'rgba(217,119,6,0.48)');

    if (RF.aiVehicles) {
      ctx.fillStyle = '#fde047';
      for (let i = 0; i < RF.aiVehicles.length; i++) { ctx.beginPath(); ctx.arc(mx(RF.aiVehicles[i].x), mz(RF.aiVehicles[i].z), isBig ? 2.4 : 1.4, 0, Math.PI * 2); ctx.fill(); }
    }
    if (RF.vehicles) {
      ctx.fillStyle = '#22d3ee';
      for (let i = 0; i < RF.vehicles.length; i++) { const v = RF.vehicles[i]; if (!v.destroyed) { ctx.beginPath(); ctx.arc(mx(v.x), mz(v.z), isBig ? 3.2 : 1.8, 0, Math.PI * 2); ctx.fill(); } }
    }

    // Crisp City, Army Base, Flower Garden & Jungle Labels
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    [
      { t: 'METRO CITY', x: -186, z: -56, main: true },
      { t: 'HARBOR CITY', x: 186, z: -56, main: true },
      { t: 'CRESTVIEW', x: -202, z: -264, main: true },
      { t: 'VILLAGE', x: -172, z: 204, main: true },
      { t: 'ARMY BASE', x: 376, z: 225, main: true },
      { t: 'FLOWER GARDEN', x: -295, z: 155, main: true },
      { t: 'JUNGLE', x: 378, z: -102, main: true },
      { t: 'LONG BRIDGE', x: 0, z: -236, main: false },
    ].forEach(function (lb) {
      if (!isBig && !lb.main) return;
      ctx.font = (isBig ? 'bold 12px' : 'bold 7.5px') + ' system-ui,sans-serif';
      const px = mx(lb.x), pz = mz(lb.z);
      ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillText(lb.t, px + 1, pz + 1);
      ctx.fillStyle = '#f8fafc'; ctx.fillText(lb.t, px, pz);
    });

    ctx.fillStyle = '#facc15'; ctx.font = 'bold ' + (isBig ? 14 : 9) + 'px sans-serif'; ctx.fillText('N', cx, isBig ? 16 : 10);
    const px = activeVehicle ? activeVehicle.x : player.x, pz = activeVehicle ? activeVehicle.z : player.z;
    const pyaw = activeVehicle ? activeVehicle.yaw : player.yaw;
    ctx.save(); ctx.translate(mx(px), mz(pz)); ctx.rotate(-pyaw + Math.PI);
    const s = isBig ? 8 : 5;
    ctx.fillStyle = '#ef4444'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.72, s * 0.78); ctx.lineTo(0, s * 0.35); ctx.lineTo(-s * 0.72, s * 0.78); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // Bottom-Right Vehicle HUD
  const hudBox = document.createElement('div');
  hudBox.style.cssText = 'position:fixed;right:16px;bottom:86px;z-index:98;display:none;background:rgba(12,20,30,0.88);color:#fff;padding:8px 12px;border-radius:10px;font:600 12px system-ui,sans-serif;border:1px solid rgba(255,255,255,0.2);min-width:185px;';
  hudBox.innerHTML = '<div style="display:flex;justify-content:space-between;"><span id="rf-vn" style="color:#38bdf8;">Car</span><span id="rf-vs" style="font-size:15px;font-weight:800;">0 km/h</span></div><div id="rf-dl" style="font-size:11px;margin-top:4px;">Integrity: 9/9</div><div style="height:6px;background:rgba(255,255,255,0.18);border-radius:4px;margin-top:4px;overflow:hidden;"><div id="rf-df" style="height:100%;width:100%;background:#2ecc71;"></div></div><div style="font-size:10px;opacity:0.7;margin-top:4px;">E Exit · R Repair · M Map</div>';
  document.body.appendChild(hudBox);

  const toastEl = document.createElement('div');
  toastEl.style.cssText = 'position:fixed;bottom:16px;left:16px;z-index:99;background:rgba(12,20,30,0.85);color:#f0f6fc;padding:6px 12px;border-radius:8px;font:500 12px system-ui,sans-serif;display:none;pointer-events:none;';
  document.body.appendChild(toastEl);
  let _tt = 0; function showToast(m, s) { toastEl.textContent = m; toastEl.style.display = 'block'; _tt = s || 2.8; }

  // Articulated Player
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
  window.addEventListener('pointerdown', function (e) { if (e.target.tagName === 'BUTTON' || e.target.tagName === 'SELECT' || bigMapOpen) return; drag = true; lx = e.clientX; ly = e.clientY; });
  window.addEventListener('pointermove', function (e) { if (!drag) return; camYaw -= (e.clientX - lx) * 0.0065; camPitch = clamp(camPitch + (e.clientY - ly) * 0.005, 0.06, 1.05); lx = e.clientX; ly = e.clientY; });
  window.addEventListener('pointerup', function () { drag = false; });
  window.addEventListener('wheel', function (e) { camDist = clamp(camDist + e.deltaY * 0.012, 5.5, 32); }, { passive: true });
  window.addEventListener('resize', function () { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });

  function handleAction() {
    if (activeVehicle) {
      player.x = activeVehicle.x + Math.cos(activeVehicle.yaw) * ((activeVehicle.hw || 1) + 1.25);
      player.z = activeVehicle.z - Math.sin(activeVehicle.yaw) * ((activeVehicle.hw || 1) + 1.25);
      player.y = surfaceY(player.x, player.z); player.mesh.visible = true;
      activeVehicle = null; hudBox.style.display = 'none'; return;
    }
    let bestV = null, bestD = 6.0;
    for (let i = 0; i < (RF.vehicles || []).length; i++) {
      const v = RF.vehicles[i]; if (v.destroyed) continue;
      const dist = Math.hypot(v.x - player.x, v.z - player.z);
      if (dist < bestD) { bestD = dist; bestV = v; }
    }
    if (bestV) { activeVehicle = bestV; player.mesh.visible = false; camYaw = bestV.yaw; showToast('Driving ' + bestV.name + (bestV.type === 'plane' ? ' (W accelerate, Space climb!)' : ''), 3.4); return; }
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
      camYaw = d.yaw; showToast('Arrived at ' + d.label, 2.2); sel.value = '';
    });
  }

  // 60 FPS Main Loop
  let lastT = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastT) * 0.001); lastT = now;
    try { if (RF.updateWorld) RF.updateWorld(dt); } catch (e) {}
    try { if (RF.updateCities) RF.updateCities(dt); } catch (e) {}
    try { if (RF.updateNPCs) RF.updateNPCs(dt); } catch (e) {}
    try { if (RF.updateVehicles) RF.updateVehicles(dt, activeVehicle, keys); } catch (e) {}

    if (!activeVehicle) {
      let mx = 0, mz = 0;
      if (keys['KeyW'] || keys['ArrowUp']) { mx += Math.sin(camYaw); mz += Math.cos(camYaw); }
      if (keys['KeyS'] || keys['ArrowDown']) { mx -= Math.sin(camYaw); mz -= Math.cos(camYaw); }
      if (keys['KeyA'] || keys['ArrowLeft']) { mx += Math.cos(camYaw); mz -= Math.sin(camYaw); }
      if (keys['KeyD'] || keys['ArrowRight']) { mx -= Math.cos(camYaw); mz += Math.sin(camYaw); }
      const sprint = (keys['ShiftLeft'] || keys['ShiftRight']) ? 1.65 : 1.0;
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
      // ALWAYS run 3-pass solid OBB push-out so character NEVER clips into ANY car/bike/bus/tank!
      if (RF.hitAnyVehicle) {
        for (let pass = 0; pass < 3; pass++) {
          const vh = RF.hitAnyVehicle(player.x, player.z, player.radius, null);
          if (!vh) break;
          player.x += vh.nx * vh.pen; player.z += vh.nz * vh.pen;
        }
      }
      const g = surfaceY(player.x, player.z);
      if (keys['Space'] && player.onGround) { player.vy = 8.4; player.onGround = false; }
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
    if (el.children.length === 0 && el.textContent && (el.textContent.indexOf('Phase 1 Shell Ready') >= 0 || el.textContent.indexOf('Top-Left Map') >= 0)) {
      el.textContent = 'Army Base · Flower Garden · Jungle · OBB Physics';
    }
  });
  showToast('Use Travel to... → Army Base Camp to fly jets & drive tanks!', 4.0);
  requestAnimationFrame(animate);
})();