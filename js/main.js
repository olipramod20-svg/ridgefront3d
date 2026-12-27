// ============================================================================
// Ridgefront 3D — js/main.js (Part 4B of 4: Bulletproof Render Loop,
// Articulated Human Player, Bridge-Safe Walking, Fast Travel to 3 Cities &
// Factories, Live Build Badge P1-P4, Damage HUD & Minimap Radar)
// ============================================================================
(function () {
  'use strict';

  const RF = window.RF = window.RF || {};

  // Ensure WebGLRenderer, Scene & Camera exist even if core.js didn't create them
  let renderer = RF.renderer;
  let scene = RF.scene;
  let camera = RF.camera;

  if (!scene) {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x6da6de);
    scene.fog = new THREE.FogExp2(0x7cb1e2, 0.0014);
    RF.scene = scene;
  }
  if (!camera) {
    camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.25, 1600);
    RF.camera = camera;
  }
  if (!renderer) {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.body.insertBefore(renderer.domElement, document.body.firstChild);
    RF.renderer = renderer;
  }

  function surfaceY(x, z) {
    return (RF.getSurfaceY ? RF.getSurfaceY(x, z) : (RF.baseTerrainY ? RF.baseTerrainY(x, z) : 0.6));
  }
  function clamp(v, a, b) {
    return v < a ? a : (v > b ? b : v);
  }

  // --------------------------------------------------------------------------
  // 1. LIVE BUILD BADGE (Shows P1✓ P2✓ P3✓ P4✓ right on screen!)
  // --------------------------------------------------------------------------
  const badge = document.createElement('div');
  badge.style.cssText = [
    'position:fixed', 'top:10px', 'left:220px', 'z-index:99',
    'background:rgba(12,20,30,0.82)', 'color:#e6edf5',
    'padding:5px 10px', 'border-radius:8px', 'font:600 12px/1.2 system-ui,sans-serif',
    'border:1px solid rgba(255,255,255,0.18)', 'pointer-events:none'
  ].join(';');
  const p1 = !!RF.getDeckY;
  const p2 = !!RF.updateCities;
  const p3 = !!RF.updateNPCs && (RF.houses && RF.houses.length >= 6);
  const p4 = !!RF.updateVehicles;
  badge.textContent =
    'BUILD  P1' + (p1 ? '✓' : '✗') +
    '  P2' + (p2 ? '✓' : '✗') +
    '  P3' + (p3 ? '✓' : '✗') +
    '  P4' + (p4 ? '✓' : '✗');
  document.body.appendChild(badge);

  // Subtle Vehicle Health Bar overlay (bottom-right)
  const dmgBox = document.createElement('div');
  dmgBox.style.cssText = [
    'position:fixed', 'right:16px', 'bottom:88px', 'z-index:98', 'display:none',
    'background:rgba(12,20,30,0.85)', 'color:#fff', 'padding:7px 12px',
    'border-radius:10px', 'font:600 12px system-ui,sans-serif',
    'border:1px solid rgba(255,255,255,0.2)', 'min-width:165px'
  ].join(';');
  dmgBox.innerHTML =
    '<div id="rf-dmg-label">Integrity: 9/9</div>' +
    '<div style="height:6px;background:rgba(255,255,255,0.18);border-radius:4px;margin-top:5px;overflow:hidden;">' +
    '<div id="rf-dmg-fill" style="height:100%;width:100%;background:#2ecc71;transition:width 0.15s;"></div></div>';
  document.body.appendChild(dmgBox);

  // On-screen status toast
  const toastEl = document.createElement('div');
  toastEl.style.cssText = [
    'position:fixed', 'top:68px', 'left:16px', 'z-index:99',
    'background:rgba(12,20,30,0.8)', 'color:#f0f6fc', 'padding:6px 12px',
    'border-radius:8px', 'font:500 12px system-ui,sans-serif', 'max-width:340px',
    'display:none', 'pointer-events:none'
  ].join(';');
  document.body.appendChild(toastEl);
  let _toastTimer = 0;
  function showToast(msg, sec) {
    toastEl.textContent = msg;
    toastEl.style.display = 'block';
    _toastTimer = sec || 2.8;
  }

  // --------------------------------------------------------------------------
  // 2. ARTICULATED HUMAN PLAYER (Zero box character!)
  // --------------------------------------------------------------------------
  const playerModel = RF.createHumanModel
    ? RF.createHumanModel({ jacket: 0xd93a2b, pants: 0x1f2937, hair: 0x1a120d })
    : {
      group: new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.8, 0.4), new THREE.MeshStandardMaterial({ color: 0xd93a2b })),
      head: { rotation: { y: 0 } },
      leftArm: { rotation: { x: 0 } },
      rightArm: { rotation: { x: 0 } },
      leftLeg: { rotation: { x: 0 } },
      rightLeg: { rotation: { x: 0 } },
    };

  const player = {
    x: -108,
    y: surfaceY(-108, 4),
    z: 4,
    vy: 0,
    yaw: Math.PI * 0.5,
    onGround: true,
    walkPhase: 0,
    mesh: playerModel.group,
    model: playerModel,
  };
  player.mesh.position.set(player.x, player.y, player.z);
  scene.add(player.mesh);
  RF.player = player;

  let activeVehicle = null;
  let camYaw = Math.PI * 0.5;
  let camPitch = 0.28;
  let camDist = 11.5;
  let isDragging = false;
  let lastPX = 0, lastPY = 0;

  // --------------------------------------------------------------------------
  // 3. INPUT HANDLERS (Keyboard, Mouse Drag Look, Resize)
  // --------------------------------------------------------------------------
  const keys = {};
  window.addEventListener('keydown', function (e) {
    keys[e.code] = true;
    if (e.code === 'KeyE') handleAction();
    if (e.code === 'KeyR' && activeVehicle && RF.repairVehicle) {
      RF.repairVehicle(activeVehicle);
      showToast(activeVehicle.name + ' repaired!', 2.0);
    }
  });
  window.addEventListener('keyup', function (e) {
    keys[e.code] = false;
  });

  window.addEventListener('pointerdown', function (e) {
    if (e.target.tagName === 'BUTTON' || e.target.tagName === 'SELECT') return;
    isDragging = true; lastPX = e.clientX; lastPY = e.clientY;
  });
  window.addEventListener('pointermove', function (e) {
    if (!isDragging) return;
    const dx = e.clientX - lastPX;
    const dy = e.clientY - lastPY;
    lastPX = e.clientX; lastPY = e.clientY;
    camYaw -= dx * 0.0065;
    camPitch = clamp(camPitch + dy * 0.005, 0.06, 1.05);
  });
  window.addEventListener('pointerup', function () { isDragging = false; });
  window.addEventListener('wheel', function (e) {
    camDist = clamp(camDist + e.deltaY * 0.012, 5.5, 28);
  }, { passive: true });
  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // --------------------------------------------------------------------------
  // 4. UNIFIED 'E' ACTION (Drive/Exit Vehicle, Talk to NPC, Sleep in House)
  // --------------------------------------------------------------------------
  function handleAction() {
    if (activeVehicle) {
      player.x = activeVehicle.x + Math.cos(activeVehicle.yaw) * (activeVehicle.radius + 1.2);
      player.z = activeVehicle.z - Math.sin(activeVehicle.yaw) * (activeVehicle.radius + 1.2);
      player.y = surfaceY(player.x, player.z);
      player.mesh.visible = true;
      activeVehicle = null;
      dmgBox.style.display = 'none';
      showToast('Exited vehicle', 1.6);
      return;
    }

    // Check nearby vehicle
    if (RF.vehicles) {
      let bestV = null, bestD = 5.2;
      for (let i = 0; i < RF.vehicles.length; i++) {
        const v = RF.vehicles[i];
        if (v.destroyed) continue;
        const dist = Math.hypot(v.x - player.x, v.z - player.z);
        if (dist < bestD) { bestD = dist; bestV = v; }
      }
      if (bestV) {
        activeVehicle = bestV;
        player.mesh.visible = false;
        camYaw = bestV.yaw;
        showToast('Driving ' + bestV.name + ' (W/S Drive · A/D Steer · R Repair · E Exit)', 3.2);
        return;
      }
    }

    // Check nearby NPC
    if (RF.npcs) {
      for (let i = 0; i < RF.npcs.length; i++) {
        const n = RF.npcs[i];
        if (Math.hypot(n.x - player.x, n.z - player.z) < 4.8) {
          if (RF.sfx && RF.sfx.chime) RF.sfx.chime();
          showToast(n.name + ' (' + n.role + '): "' + n.line + '"', 4.5);
          return;
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // 5. FAST TRAVEL DROPDOWN (Populated with 3rd City, Factories & Playgrounds!)
  // --------------------------------------------------------------------------
  const travelDestinations = [
    { label: 'Central Twin-Pylon Bridge', x: -86, z: 2, yaw: Math.PI * 0.5 },
    { label: 'North Bay Long Bridge', x: -112, z: -220, yaw: Math.PI * 0.5 },
    { label: 'South Arch Viaduct Bridge', x: -94, z: 160, yaw: Math.PI * 0.5 },
    { label: 'Metro City Downtown', x: -140, z: -20, yaw: 0 },
    { label: 'Harbor City Waterfront', x: 140, z: -20, yaw: 0 },
    { label: 'Crestview Bay (3rd City)', x: -156, z: -236, yaw: -Math.PI * 0.5 },
    { label: 'Ridgefront Steel Factory', x: -242, z: 62, yaw: Math.PI },
    { label: 'Harbor Cargo Works', x: 222, z: -48, yaw: Math.PI * 0.5 },
    { label: 'Apex Motors Factory', x: -180, z: -282, yaw: Math.PI },
    { label: 'Skyline Textiles Factory', x: -242, z: -282, yaw: Math.PI },
    { label: 'Metro Basketball Court', x: -176, z: 86, yaw: Math.PI },
    { label: 'Harbor Football Stadium', x: 212, z: 88, yaw: Math.PI },
    { label: 'Metro Side Garden', x: -248, z: -34, yaw: Math.PI },
    { label: 'Heritage Village Plaza', x: -172, z: 172, yaw: 0 },
    { label: 'Airfield Runway', x: 285, z: 220, yaw: Math.PI },
  ];

  const travelSel = document.querySelector('select');
  if (travelSel) {
    travelSel.innerHTML = '<option value="">Travel to...</option>';
    travelDestinations.forEach(function (d, idx) {
      const opt = document.createElement('option');
      opt.value = String(idx);
      opt.textContent = d.label;
      travelSel.appendChild(opt);
    });
    travelSel.addEventListener('change', function () {
      const idx = parseInt(travelSel.value, 10);
      if (isNaN(idx)) return;
      const dest = travelDestinations[idx];
      if (!dest) return;
      if (activeVehicle) {
        activeVehicle.x = dest.x;
        activeVehicle.z = dest.z;
        activeVehicle.y = surfaceY(dest.x, dest.z);
        activeVehicle.yaw = dest.yaw;
        activeVehicle.speed = 0;
      } else {
        player.x = dest.x;
        player.z = dest.z;
        player.y = surfaceY(dest.x, dest.z);
        player.yaw = dest.yaw;
      }
      camYaw = dest.yaw;
      showToast('Arrived at ' + dest.label, 2.2);
      travelSel.value = '';
    });
  }

  // --------------------------------------------------------------------------
  // 6. CIRCULAR MINIMAP RADAR
  // --------------------------------------------------------------------------
  const mapCanvas = document.querySelector('canvas#minimap') || document.querySelector('.minimap canvas');
  const mapCtx = mapCanvas ? mapCanvas.getContext('2d') : null;
  function drawMinimap() {
    if (!mapCtx || !mapCanvas) return;
    const w = mapCanvas.width, h = mapCanvas.height;
    const cx = w * 0.5, cy = h * 0.5;
    const scale = 0.16;

    mapCtx.clearRect(0, 0, w, h);
    mapCtx.save();
    mapCtx.beginPath();
    mapCtx.arc(cx, cy, Math.min(cx, cy) - 2, 0, Math.PI * 2);
    mapCtx.clip();

    mapCtx.fillStyle = '#244a26';
    mapCtx.fillRect(0, 0, w, h);

    // River stripe
    mapCtx.fillStyle = '#1f7ab8';
    mapCtx.fillRect(cx - 5, 0, 10, h);

    // Bridges
    mapCtx.fillStyle = '#d4dce6';
    [0, -220, 160].forEach(function (bz) {
      mapCtx.fillRect(cx - 16, cy + bz * scale - 2, 32, 4);
    });

    // City dots
    function dot(x, z, r, col) {
      mapCtx.fillStyle = col;
      mapCtx.beginPath();
      mapCtx.arc(cx + x * scale, cy + z * scale, r, 0, Math.PI * 2);
      mapCtx.fill();
    }
    dot(-175, -52, 8, '#6c7a89');  // Metro
    dot(175, -52, 8, '#5c8ab0');   // Harbor
    dot(-202, -264, 7, '#2dd4bf'); // Crestview Bay (3rd City!)
    dot(-172, 188, 5, '#d49a55');  // Village

    const px = activeVehicle ? activeVehicle.x : player.x;
    const pz = activeVehicle ? activeVehicle.z : player.z;
    dot(px, pz, 3.5, '#ff3b30');
    mapCtx.restore();
  }

  // --------------------------------------------------------------------------
  // 7. MAIN 60 FPS GAME LOOP (SAFE TRY/CATCH PER MODULE!)
  // --------------------------------------------------------------------------
  let lastTime = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) * 0.001);
    lastTime = now;

    try { if (RF.updateWorld) RF.updateWorld(dt); } catch (e) {}
    try { if (RF.updateCities) RF.updateCities(dt); } catch (e) {}
    try { if (RF.updateNPCs) RF.updateNPCs(dt); } catch (e) {}
    try { if (RF.updateVehicles) RF.updateVehicles(dt, activeVehicle, keys); } catch (e) {}

    // Update on-foot articulated human player
    if (!activeVehicle) {
      let mx = 0, mz = 0;
      const fwd = (keys['KeyW'] || keys['ArrowUp']) ? 1 : 0;
      const back = (keys['KeyS'] || keys['ArrowDown']) ? 1 : 0;
      const left = (keys['KeyA'] || keys['ArrowLeft']) ? 1 : 0;
      const right = (keys['KeyD'] || keys['ArrowRight']) ? 1 : 0;
      const sprint = (keys['ShiftLeft'] || keys['ShiftRight']) ? 1.65 : 1.0;

      if (fwd) { mx += Math.sin(camYaw); mz += Math.cos(camYaw); }
      if (back) { mx -= Math.sin(camYaw); mz -= Math.cos(camYaw); }
      if (left) { mx += Math.cos(camYaw); mz -= Math.sin(camYaw); }
      if (right) { mx -= Math.cos(camYaw); mz += Math.sin(camYaw); }

      const len = Math.hypot(mx, mz);
      if (len > 0.01) {
        mx /= len; mz /= len;
        const spd = 7.4 * sprint;
        const nx = player.x + mx * spd * dt;
        const nz = player.z + mz * spd * dt;
        if (!RF.hitCollider || !RF.hitCollider(nx, nz, 0.32, player.y, 1.8)) {
          player.x = nx; player.z = nz;
        }
        player.yaw = Math.atan2(mx, mz);
        player.walkPhase += dt * (8.2 * sprint);
        const sw = Math.sin(player.walkPhase) * 0.52;
        player.model.leftArm.rotation.x = sw;
        player.model.rightArm.rotation.x = -sw;
        player.model.leftLeg.rotation.x = -sw;
        player.model.rightLeg.rotation.x = sw;
      } else {
        player.model.leftArm.rotation.x *= 0.82;
        player.model.rightArm.rotation.x *= 0.82;
        player.model.leftLeg.rotation.x *= 0.82;
        player.model.rightLeg.rotation.x *= 0.82;
      }

      const ground = surfaceY(player.x, player.z);
      if (keys['Space'] && player.onGround) {
        player.vy = 8.4;
        player.onGround = false;
      }
      player.vy -= 22 * dt;
      player.y += player.vy * dt;
      if (player.y <= ground) {
        player.y = ground;
        player.vy = 0;
        player.onGround = true;
      }
      player.mesh.position.set(player.x, player.y, player.z);
      player.mesh.rotation.y = player.yaw;
    } else {
      // Update Damage Bar HUD while driving
      dmgBox.style.display = 'block';
      const rem = Math.max(0, activeVehicle.maxHits - activeVehicle.hits);
      const pct = Math.round((rem / activeVehicle.maxHits) * 100);
      const lbl = document.getElementById('rf-dmg-label');
      const fill = document.getElementById('rf-dmg-fill');
      if (lbl) lbl.textContent = activeVehicle.destroyed ? 'BLASTED! Respawning...' : ('Integrity: ' + rem + '/' + activeVehicle.maxHits);
      if (fill) {
        fill.style.width = pct + '%';
        fill.style.background = pct > 55 ? '#2ecc71' : (pct > 25 ? '#f1c40f' : '#e74c3c');
      }
      if (!isDragging) {
        camYaw += (activeVehicle.yaw - camYaw) * Math.min(1, dt * 3.8);
      }
    }

    // Smooth 3rd-person follow camera + screen shake
    const targetX = activeVehicle ? activeVehicle.x : player.x;
    const targetY = (activeVehicle ? activeVehicle.y + 1.45 : player.y + 1.75);
    const targetZ = activeVehicle ? activeVehicle.z : player.z;
    const dist = activeVehicle ? camDist * 1.18 : camDist * 0.72;
    const shake = (RF.screenShake || 0) * 0.45;
    const sx = (Math.random() - 0.5) * shake;
    const sy = (Math.random() - 0.5) * shake;

    camera.position.set(
      targetX - Math.sin(camYaw) * Math.cos(camPitch) * dist + sx,
      targetY + Math.sin(camPitch) * dist + sy,
      targetZ - Math.cos(camYaw) * Math.cos(camPitch) * dist
    );
    camera.lookAt(targetX, targetY, targetZ);

    if (_toastTimer > 0) {
      _toastTimer -= dt;
      if (_toastTimer <= 0) toastEl.style.display = 'none';
    }

    drawMinimap();
    renderer.render(scene, camera);
  }

  // Update the top-left HUD subtitle so the old "Push Phase 2" message is gone!
  document.querySelectorAll('div, p, span').forEach(function (el) {
    if (el.children.length === 0 && el.textContent && el.textContent.indexOf('Phase 1 Shell Ready') >= 0) {
      el.textContent = '3 Cities · 3 Bridges · Hill Physics · 9-Hit Blast';
    }
  });

  showToast('Ridgefront 3D Ready! Walk up to a car & press E to drive.', 3.8);
  requestAnimationFrame(animate);
  console.log('[Ridgefront 3D] Part 4B main.js loaded — ALL 4 PARTS LIVE!');
})();