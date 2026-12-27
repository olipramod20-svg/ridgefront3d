// ============================================================================
// Ridgefront 3D — js/main.js (Traffic & Map Upgrade Part 2 of 2: Solid
// Player-vs-Vehicle Collision, Top-Left Tactical Map with Roads & City Names,
// M-Key Big Map, Live Speedometer, 9-Hit Integrity Bar & Loader Fix)
// ============================================================================
(function () {
  'use strict';

  const RF = window.RF = window.RF || {};

  // 1. DISMISS ANY OLD LOADING OVERLAY IMMEDIATELY
  function dismissLoaders() {
    ['#loading', '#loader', '#loading-screen', '#splash', '.loading', '.loader', '.loading-screen', '.splash'].forEach(function (sel) {
      document.querySelectorAll(sel).forEach(function (el) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        el.style.display = 'none';
      });
    });
    document.querySelectorAll('div').forEach(function (el) {
      if (el.children.length > 0 && el.textContent && el.textContent.indexOf('GLSL Shaders ready') >= 0) {
        const st = window.getComputedStyle(el);
        if (st.position === 'fixed' || st.position === 'absolute') el.style.display = 'none';
      }
    });
  }
  dismissLoaders();
  setTimeout(dismissLoaders, 120);

  // Visible error bar only if a real JS error happens
  window.addEventListener('error', function (ev) {
    let errBar = document.getElementById('rf-err-bar');
    if (!errBar) {
      errBar = document.createElement('div');
      errBar.id = 'rf-err-bar';
      errBar.style.cssText = 'position:fixed;bottom:10px;left:10px;z-index:99999;background:#b91c1c;color:#fff;padding:6px 10px;border-radius:6px;font:12px monospace;max-width:480px;';
      document.body.appendChild(errBar);
    }
    errBar.textContent = 'ERR: ' + (ev.message || 'Unknown error');
  });

  // Ensure WebGLRenderer, Scene, Camera & bright Sunlight exist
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

  let hasLight = false;
  scene.traverse(function (o) { if (o.isLight) hasLight = true; });
  if (!hasLight) {
    const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x3b5e2e, 0.95);
    const sun = new THREE.DirectionalLight(0xfff5db, 1.35);
    sun.position.set(160, 240, 140);
    sun.castShadow = true;
    scene.add(hemi, sun);
  }

  function surfaceY(x, z) {
    return (RF.getSurfaceY ? RF.getSurfaceY(x, z) : (RF.baseTerrainY ? RF.baseTerrainY(x, z) : 0.6));
  }
  function clamp(v, a, b) {
    return v < a ? a : (v > b ? b : v);
  }

  // --------------------------------------------------------------------------
  // 2. LIVE BUILD BADGE (Shows P1-P4 + TRF + MAP status right on screen!)
  // --------------------------------------------------------------------------
  const badge = document.createElement('div');
  badge.style.cssText = [
    'position:fixed', 'top:10px', 'left:222px', 'z-index:99',
    'background:rgba(12,20,30,0.84)', 'color:#e6edf5',
    'padding:5px 10px', 'border-radius:8px', 'font:600 12px/1.2 system-ui,sans-serif',
    'border:1px solid rgba(255,255,255,0.2)', 'pointer-events:none'
  ].join(';');
  const p1 = !!RF.getDeckY;
  const p2 = !!RF.updateCities;
  const p3 = !!RF.updateNPCs && (RF.houses && RF.houses.length >= 6);
  const p4 = !!RF.updateVehicles;
  const trf = !!(RF.aiVehicles && RF.aiVehicles.length >= 10);
  badge.textContent =
    'P1' + (p1 ? '✓' : '✗') + ' P2' + (p2 ? '✓' : '✗') +
    ' P3' + (p3 ? '✓' : '✗') + ' P4' + (p4 ? '✓' : '✗') +
    ' · TRF' + (trf ? '✓' : '✗') + ' · MAP✓';
  document.body.appendChild(badge);

  // Hide old tiny bottom-left circle minimap so our new Top-Left Map is the star!
  document.querySelectorAll('canvas#minimap, .minimap').forEach(function (el) {
    el.style.display = 'none';
  });

  // --------------------------------------------------------------------------
  // 3. TOP-LEFT TACTICAL MAP (ROADS, 3 BRIDGES, CITY NAMES, AI TRAFFIC!)
  // --------------------------------------------------------------------------
  const mapWrap = document.createElement('div');
  mapWrap.style.cssText = [
    'position:fixed', 'top:86px', 'left:12px', 'z-index:95',
    'background:rgba(12,20,28,0.88)', 'border:1.5px solid rgba(255,255,255,0.25)',
    'border-radius:12px', 'padding:6px', 'cursor:pointer',
    'box-shadow:0 8px 24px rgba(0,0,0,0.45)', 'user-select:none'
  ].join(';');
  mapWrap.title = 'Click or press M for Big Map';

  const mapTitle = document.createElement('div');
  mapTitle.style.cssText = 'color:#dce6f2;font:700 10px/1 system-ui,sans-serif;display:flex;justify-content:space-between;margin-bottom:4px;letter-spacing:0.5px;';
  mapTitle.innerHTML = '<span>RIDGEFRONT MAP</span><span style="color:#fbbf24;">[M] BIG</span>';
  mapWrap.appendChild(mapTitle);

  const miniCanvas = document.createElement('canvas');
  miniCanvas.width = 210;
  miniCanvas.height = 210;
  miniCanvas.style.cssText = 'display:block;border-radius:8px;background:#1e3a20;';
  mapWrap.appendChild(miniCanvas);
  document.body.appendChild(mapWrap);

  // Full-Screen Big Map modal (toggled with 'M' or clicking top-left map!)
  const bigOverlay = document.createElement('div');
  bigOverlay.style.cssText = [
    'position:fixed', 'inset:0', 'z-index:999', 'display:none',
    'background:rgba(5,10,16,0.78)', 'backdrop-filter:blur(4px)',
    'align-items:center', 'justify-content:center', 'flex-direction:column'
  ].join(';');
  const bigCanvas = document.createElement('canvas');
  bigCanvas.width = 560;
  bigCanvas.height = 560;
  bigCanvas.style.cssText = 'border-radius:14px;border:2px solid rgba(255,255,255,0.35);background:#1e3a20;max-width:92vw;max-height:82vh;';
  const bigHint = document.createElement('div');
  bigHint.style.cssText = 'color:#f1f5f9;font:600 13px system-ui,sans-serif;margin-top:10px;';
  bigHint.textContent = 'Press M or click anywhere to close map';
  bigOverlay.appendChild(bigCanvas);
  bigOverlay.appendChild(bigHint);
  document.body.appendChild(bigOverlay);

  let bigMapOpen = false;
  function toggleBigMap() {
    bigMapOpen = !bigMapOpen;
    bigOverlay.style.display = bigMapOpen ? 'flex' : 'none';
  }
  mapWrap.addEventListener('click', toggleBigMap);
  bigOverlay.addEventListener('click', toggleBigMap);

  function renderWorldMap(ctx, size, isBig) {
    const cx = size * 0.5;
    const cy = size * 0.5;
    const scale = size / 700; // Fits [-350, +350] cleanly!

    function mx(wx) { return cx + wx * scale; }
    function mz(wz) { return cy + wz * scale; }

    ctx.clearRect(0, 0, size, size);

    // Lush valley base
    ctx.fillStyle = '#254a26';
    ctx.fillRect(0, 0, size, size);

    // Subtle elevation contour ring around Summit Ridge
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.44, 0, Math.PI * 2);
    ctx.fill();

    // River & North Bay channel
    ctx.strokeStyle = '#1f7ab8';
    ctx.lineWidth = Math.max(8, 62 * scale);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let z = -345; z <= 345; z += 15) {
      const rx = RF.riverCenterX ? RF.riverCenterX(z) : Math.sin(z * 0.0042) * 14;
      if (z === -345) ctx.moveTo(mx(rx), mz(z));
      else ctx.lineTo(mx(rx), mz(z));
    }
    ctx.stroke();

    // Road Network (drawn cleanly in asphalt grey + yellow centerline!)
    const roads = [
      [-340, 0, 340, 0],        // Main E-W Highway
      [-120, -295, -120, 225],  // West Riverside Avenue
      [120, -295, 120, 225],    // East Riverside Avenue
      [-305, -220, 295, -220],  // North Bay Long Bridge Blvd
      [-245, 160, 278, 160],    // South Arch Bridge Road
      [-282, -110, -120, -110], // Metro cross ave
      [120, -110, 282, -110],   // Harbor cross ave
    ];

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = Math.max(4, 15 * scale);
    roads.forEach(function (r) {
      ctx.beginPath();
      ctx.moveTo(mx(r[0]), mz(r[1]));
      ctx.lineTo(mx(r[2]), mz(r[3]));
      ctx.stroke();
    });

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(0.8, 1.8 * scale);
    ctx.setLineDash([4, 4]);
    roads.forEach(function (r) {
      ctx.beginPath();
      ctx.moveTo(mx(r[0]), mz(r[1]));
      ctx.lineTo(mx(r[2]), mz(r[3]));
      ctx.stroke();
    });
    ctx.setLineDash([]);

    // Highlight 3 Bridges in crisp bright steel
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = Math.max(5, 18 * scale);
    [
      [-64, 0, 64, 0],          // Central Twin-Pylon Bridge
      [-98, -220, 98, -220],    // North Bay Long Cable-Stayed
      [-74, 160, 74, 160],      // South Arch Viaduct
    ].forEach(function (b) {
      ctx.beginPath();
      ctx.moveTo(mx(b[0]), mz(b[1]));
      ctx.lineTo(mx(b[2]), mz(b[3]));
      ctx.stroke();
    });

    // City Blocks footprint
    function block(x, z, w, d, col) {
      ctx.fillStyle = col;
      ctx.fillRect(mx(x - w * 0.5), mz(z - d * 0.5), w * scale, d * scale);
    }
    block(-175, -52, 108, 92, 'rgba(100,116,139,0.58)');   // Metro
    block(175, -52, 108, 92, 'rgba(56,189,248,0.42)');     // Harbor
    block(-202, -264, 132, 68, 'rgba(45,212,191,0.45)');   // Crestview Bay
    block(-172, 188, 58, 56, 'rgba(217,119,6,0.45)');      // Village
    block(285, 195, 42, 185, 'rgba(30,41,59,0.85)');       // Airfield Runway

    // Parking Lots ('P' icons)
    if (RF.parkingLots) {
      ctx.fillStyle = '#f59e0b';
      ctx.font = (isBig ? 'bold 11px' : 'bold 7px') + ' sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      RF.parkingLots.forEach(function (p) {
        ctx.fillText('P', mx(p.x), mz(p.z));
      });
    }

    // Live AI Traffic dots (soft yellow)
    if (RF.aiVehicles) {
      ctx.fillStyle = '#fde047';
      const r = isBig ? 2.6 : 1.5;
      for (let i = 0; i < RF.aiVehicles.length; i++) {
        const a = RF.aiVehicles[i];
        ctx.beginPath();
        ctx.arc(mx(a.x), mz(a.z), r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Driveable Player Fleet dots (cyan)
    if (RF.vehicles) {
      ctx.fillStyle = '#22d3ee';
      const r = isBig ? 3.2 : 1.8;
      for (let i = 0; i < RF.vehicles.length; i++) {
        const v = RF.vehicles[i];
        if (v.destroyed) continue;
        ctx.beginPath();
        ctx.arc(mx(v.x), mz(v.z), r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Crisp Readable City & Landmark Names!
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labels = [
      { txt: 'METRO CITY', x: -175, z: -56, big: true },
      { txt: 'HARBOR CITY', x: 175, z: -56, big: true },
      { txt: 'CRESTVIEW BAY', x: -202, z: -264, big: true },
      { txt: 'VILLAGE', x: -172, z: 196, big: true },
      { txt: 'AIRFIELD', x: 278, z: 195, big: true },
      { txt: 'LONG BRIDGE', x: 0, z: -234, big: false },
      { txt: 'STADIUM', x: 212, z: 66, big: false },
      { txt: 'STEEL', x: -242, z: 42, big: false },
      { txt: 'CARGO', x: 248, z: -50, big: false },
      { txt: 'APEX MOTORS', x: -180, z: -306, big: false },
    ];
    labels.forEach(function (lb) {
      if (!isBig && !lb.big) return;
      ctx.font = (isBig ? (lb.big ? 'bold 13px' : '600 10px') : 'bold 8px') + ' system-ui,sans-serif';
      const px = mx(lb.x), pz = mz(lb.z);
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillText(lb.txt, px + 1, pz + 1);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(lb.txt, px, pz);
    });

    // Compass N marker
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold ' + (isBig ? 14 : 9) + 'px sans-serif';
    ctx.fillText('N', cx, isBig ? 16 : 10);

    // Player Directional Arrow (Red Triangle!)
    const px = activeVehicle ? activeVehicle.x : player.x;
    const pz = activeVehicle ? activeVehicle.z : player.z;
    const pyaw = activeVehicle ? activeVehicle.yaw : player.yaw;
    ctx.save();
    ctx.translate(mx(px), mz(pz));
    ctx.rotate(-pyaw + Math.PI);
    const sz = isBig ? 8 : 5;
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -sz);
    ctx.lineTo(sz * 0.72, sz * 0.78);
    ctx.lineTo(0, sz * 0.35);
    ctx.lineTo(-sz * 0.72, sz * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // 4. VEHICLE SPEEDOMETER + 9-HIT INTEGRITY BAR HUD (Bottom-Right)
  // --------------------------------------------------------------------------
  const hudBox = document.createElement('div');
  hudBox.style.cssText = [
    'position:fixed', 'right:16px', 'bottom:86px', 'z-index:98', 'display:none',
    'background:rgba(12,20,30,0.88)', 'color:#fff', 'padding:8px 12px',
    'border-radius:10px', 'font:600 12px system-ui,sans-serif',
    'border:1px solid rgba(255,255,255,0.2)', 'min-width:180px'
  ].join(';');
  hudBox.innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:baseline;">' +
      '<span id="rf-veh-name" style="color:#38bdf8;">Sports Car</span>' +
      '<span id="rf-veh-spd" style="font-size:16px;font-weight:800;">0 km/h</span>' +
    '</div>' +
    '<div id="rf-dmg-label" style="font-size:11px;margin-top:4px;opacity:0.9;">Integrity: 9/9</div>' +
    '<div style="height:6px;background:rgba(255,255,255,0.18);border-radius:4px;margin-top:4px;overflow:hidden;">' +
    '<div id="rf-dmg-fill" style="height:100%;width:100%;background:#2ecc71;transition:width 0.15s;"></div></div>' +
    '<div style="font-size:10px;opacity:0.7;margin-top:4px;">E Exit · R Repair · M Map</div>';
  document.body.appendChild(hudBox);

  const toastEl = document.createElement('div');
  toastEl.style.cssText = [
    'position:fixed', 'bottom:16px', 'left:16px', 'z-index:99',
    'background:rgba(12,20,30,0.84)', 'color:#f0f6fc', 'padding:6px 12px',
    'border-radius:8px', 'font:500 12px system-ui,sans-serif', 'max-width:360px',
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
  // 5. ARTICULATED HUMAN PLAYER (Safely spawned clear of bikes/cars!)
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
    x: -102,
    y: surfaceY(-102, 7.2),
    z: 7.2,
    vy: 0,
    yaw: Math.PI * 0.5,
    radius: 0.34,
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
  // 6. INPUTS
  // --------------------------------------------------------------------------
  const keys = {};
  window.addEventListener('keydown', function (e) {
    keys[e.code] = true;
    if (e.code === 'KeyE') handleAction();
    if (e.code === 'KeyM') toggleBigMap();
    if (e.code === 'KeyR' && activeVehicle && RF.repairVehicle) {
      RF.repairVehicle(activeVehicle);
      showToast(activeVehicle.name + ' repaired!', 2.0);
    }
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });

  window.addEventListener('pointerdown', function (e) {
    if (e.target.tagName === 'BUTTON' || e.target.tagName === 'SELECT' || bigMapOpen) return;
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
  // 7. UNIFIED 'E' ACTION (Enter/Exit Vehicle or Talk to NPC)
  // --------------------------------------------------------------------------
  function handleAction() {
    if (activeVehicle) {
      player.x = activeVehicle.x + Math.cos(activeVehicle.yaw) * (activeVehicle.radius + 1.15);
      player.z = activeVehicle.z - Math.sin(activeVehicle.yaw) * (activeVehicle.radius + 1.15);
      player.y = surfaceY(player.x, player.z);
      player.mesh.visible = true;
      activeVehicle = null;
      hudBox.style.display = 'none';
      showToast('Exited vehicle', 1.6);
      return;
    }

    if (RF.vehicles) {
      let bestV = null, bestD = 5.4;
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
        showToast('Driving ' + bestV.name + ' (W/S · A/D · R Repair · M Map · E Exit)', 3.0);
        return;
      }
    }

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
  // 8. FAST TRAVEL DROPDOWN
  // --------------------------------------------------------------------------
  const travelDestinations = [
    { label: 'Central Twin-Pylon Bridge', x: -86, z: 3, yaw: Math.PI * 0.5 },
    { label: 'North Bay Long Bridge', x: -112, z: -220, yaw: Math.PI * 0.5 },
    { label: 'South Arch Viaduct Bridge', x: -94, z: 160, yaw: Math.PI * 0.5 },
    { label: 'Metro City Downtown', x: -140, z: -20, yaw: 0 },
    { label: 'Metro Parking Lot', x: -164, z: 24, yaw: Math.PI },
    { label: 'Harbor City Waterfront', x: 140, z: -20, yaw: 0 },
    { label: 'Harbor Parking Lot', x: 166, z: 24, yaw: Math.PI },
    { label: 'Crestview Bay (3rd City)', x: -156, z: -236, yaw: -Math.PI * 0.5 },
    { label: 'Crestview Parking Lot', x: -212, z: -228, yaw: Math.PI },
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
        activeVehicle.x = dest.x; activeVehicle.z = dest.z;
        activeVehicle.y = surfaceY(dest.x, dest.z);
        activeVehicle.yaw = dest.yaw; activeVehicle.speed = 0;
      } else {
        player.x = dest.x; player.z = dest.z;
        player.y = surfaceY(dest.x, dest.z);
        player.yaw = dest.yaw;
      }
      camYaw = dest.yaw;
      showToast('Arrived at ' + dest.label, 2.2);
      travelSel.value = '';
    });
  }

  // --------------------------------------------------------------------------
  // 9. MAIN 60 FPS LOOP (SOLID PLAYER-VS-VEHICLE COLLISION!)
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
        const spd = 7.4 * sprint;
        let nx = player.x + mx * spd * dt;
        let nz = player.z + mz * spd * dt;

        // 1. Check static walls, trees, poles, rails
        const hitStatic = RF.hitCollider ? RF.hitCollider(nx, nz, player.radius, player.y, 1.8) : null;
        if (!hitStatic) {
          player.x = nx;
          player.z = nz;
        }

        // 2. SOLID PLAYER-VS-VEHICLE PUSH-OUT (NEVER walk inside bikes, cars, or buses!)
        if (RF.hitAnyVehicle) {
          const vHit = RF.hitAnyVehicle(player.x, player.z, player.radius, null);
          if (vHit) {
            player.x += vHit.nx * vHit.pen;
            player.z += vHit.nz * vHit.pen;
          }
        }

        player.yaw = Math.atan2(mx, mz);
        player.walkPhase += dt * (8.2 * sprint);
        const sw = Math.sin(player.walkPhase) * 0.52;
        player.model.leftArm.rotation.x = sw;
        player.model.rightArm.rotation.x = -sw;
        player.model.leftLeg.rotation.x = -sw;
        player.model.rightLeg.rotation.x = sw;
      } else {
        // Still push player out if a moving AI traffic vehicle approaches!
        if (RF.hitAnyVehicle) {
          const vHit = RF.hitAnyVehicle(player.x, player.z, player.radius, null);
          if (vHit) {
            player.x += vHit.nx * vHit.pen;
            player.z += vHit.nz * vHit.pen;
          }
        }
        player.model.leftArm.rotation.x *= 0.82;
        player.model.rightArm.rotation.x *= 0.82;
        player.model.leftLeg.rotation.x *= 0.82;
        player.model.rightLeg.rotation.x *= 0.82;
      }

      const ground = surfaceY(player.x, player.z);
      if (keys['Space'] && player.onGround) { player.vy = 8.4; player.onGround = false; }
      player.vy -= 22 * dt;
      player.y += player.vy * dt;
      if (player.y <= ground) { player.y = ground; player.vy = 0; player.onGround = true; }
      player.mesh.position.set(player.x, player.y, player.z);
      player.mesh.rotation.y = player.yaw;
    } else {
      hudBox.style.display = 'block';
      const rem = Math.max(0, activeVehicle.maxHits - activeVehicle.hits);
      const pct = Math.round((rem / activeVehicle.maxHits) * 100);
      const vn = document.getElementById('rf-veh-name');
      const vs = document.getElementById('rf-veh-spd');
      const lbl = document.getElementById('rf-dmg-label');
      const fill = document.getElementById('rf-dmg-fill');
      if (vn) vn.textContent = activeVehicle.name;
      if (vs) vs.textContent = Math.round(Math.abs(activeVehicle.speed) * 3.6) + ' km/h';
      if (lbl) lbl.textContent = activeVehicle.destroyed ? 'BLASTED! Respawning...' : ('Integrity: ' + rem + '/' + activeVehicle.maxHits);
      if (fill) {
        fill.style.width = pct + '%';
        fill.style.background = pct > 55 ? '#2ecc71' : (pct > 25 ? '#f1c40f' : '#e74c3c');
      }
      if (!isDragging) camYaw += (activeVehicle.yaw - camYaw) * Math.min(1, dt * 3.8);
    }

    const targetX = activeVehicle ? activeVehicle.x : player.x;
    const targetY = activeVehicle ? activeVehicle.y + 1.45 : player.y + 1.75;
    const targetZ = activeVehicle ? activeVehicle.z : player.z;
    const dist = activeVehicle ? camDist * 1.18 : camDist * 0.72;
    const shake = (RF.screenShake || 0) * 0.45;
    camera.position.set(
      targetX - Math.sin(camYaw) * Math.cos(camPitch) * dist + (Math.random() - 0.5) * shake,
      targetY + Math.sin(camPitch) * dist + (Math.random() - 0.5) * shake,
      targetZ - Math.cos(camYaw) * Math.cos(camPitch) * dist
    );
    camera.lookAt(targetX, targetY, targetZ);

    if (_toastTimer > 0) {
      _toastTimer -= dt;
      if (_toastTimer <= 0) toastEl.style.display = 'none';
    }

    renderWorldMap(miniCanvas.getContext('2d'), miniCanvas.width, false);
    if (bigMapOpen) renderWorldMap(bigCanvas.getContext('2d'), bigCanvas.width, true);
    renderer.render(scene, camera);
  }

  document.querySelectorAll('div, p, span').forEach(function (el) {
    if (el.children.length === 0 && el.textContent && el.textContent.indexOf('Phase 1 Shell Ready') >= 0) {
      el.textContent = '3 Cities · AI Traffic · Solid Collision · Top-Left Map';
    }
  });

  showToast('Press M for Big Map · Walk up to any car/bike & press E to drive!', 3.6);
  requestAnimationFrame(animate);
})();