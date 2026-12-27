(function () {
  "use strict";
  document.addEventListener("contextmenu", (e) => e.preventDefault());
  document.addEventListener("selectstart", (e) => e.preventDefault());

  const loadFill = document.getElementById("loadFill");
  const loadText = document.getElementById("loadText");
  const timeBadge = document.getElementById("timeBadge");
  const timeBtn = document.getElementById("timeBtn");
  const zoneNameEl = document.getElementById("zoneName");
  const statusEl = document.getElementById("statusText");

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xb7dcf2, 0.00145);

  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.25, 1600);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);

  const hemi = new THREE.HemisphereLight(0xeef8ff, 0x3f6b36, 0.95);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff7e6, 1.35);
  sun.position.set(180, 260, 120);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const sb = 220;
  sun.shadow.camera.left = -sb;
  sun.shadow.camera.right = sb;
  sun.shadow.camera.top = sb;
  sun.shadow.camera.bottom = -sb;
  sun.shadow.camera.far = 750;
  scene.add(sun);

  // Embedded GLSL Sky Dome (matches shaders/sky.glsl)
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(0x3b82f6) },
      uHorizonColor: { value: new THREE.Color(0xbae6fd) },
      uSunDir: { value: new THREE.Vector3(0.55, 0.45, 0.35) },
      uSunColor: { value: new THREE.Color(0xfff4d6) }
    },
    vertexShader: "varying vec3 vWorldPos; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vWorldPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }",
    fragmentShader: "uniform vec3 uTopColor; uniform vec3 uHorizonColor; uniform vec3 uSunDir; uniform vec3 uSunColor; varying vec3 vWorldPos; void main(){ vec3 d=normalize(vWorldPos); float h=clamp(d.y*0.92+0.08,0.0,1.0); vec3 c=mix(uHorizonColor,uTopColor,pow(h,0.58)); float s=max(dot(d,normalize(uSunDir)),0.0); c+=uSunColor*pow(s,38.0)*0.85; c+=uSunColor*smoothstep(0.996,0.999,s)*1.4; gl_FragColor=vec4(c,1.0); }"
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(950, 24, 16), skyMat);
  scene.add(skyDome);

  // Embedded GLSL Water Shader factory (matches shaders/water.glsl)
  const waterUniforms = {
    uTime: { value: 0 },
    uDeepColor: { value: new THREE.Color(0x0c4a6e) },
    uShallowColor: { value: new THREE.Color(0x38bdf8) }
  };
  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: waterUniforms,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "uniform float uTime; uniform vec3 uDeepColor; uniform vec3 uShallowColor; varying vec2 vUv; void main(){ float w1=sin(vUv.x*26.0+uTime*2.1)*cos(vUv.y*42.0-uTime*1.4); float w2=sin((vUv.x+vUv.y)*34.0-uTime*2.8); float r=(w1+w2)*0.25+0.5; vec3 c=mix(uDeepColor,uShallowColor,r*0.65); float g=smoothstep(0.84,0.99,r)*0.35; gl_FragColor=vec4(c+vec3(g),0.86); }"
  });

  const emissiveMats = [];
  const colliders = []; // { x, z, hw, hd } solid AABB boxes
  const houses = [];    // enterable 2-story village houses
  const vehicles = [];  // car, bike, tank, plane
  const npcs = [];      // walking & talking humans
  const customObjects = []; // user-built objects for undo/save

  const mat = (c, r, e) => {
    const m = new THREE.MeshStandardMaterial({
      color: c,
      roughness: r ?? 0.88,
      emissive: e ?? 0,
      emissiveIntensity: e ? 0.3 : 0
    });
    if (e) emissiveMats.push(m);
    return m;
  };

  const box = (w, h, d, m, x, y, z, p, shadow = true) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z);
    o.castShadow = shadow;
    o.receiveShadow = true;
    (p || scene).add(o);
    return o;
  };

  const defaultConfig = {
    spawn: { x: -180, y: 0, z: 12 },
    zones: [
      { id: "metro", name: "Metro City", x: -220, z: 0, color: "#38bdf8" },
      { id: "summit", name: "Summit Pass", x: 0, z: 0, color: "#22c55e" },
      { id: "harbor", name: "Harbor City", x: 240, z: 0, color: "#0ea5e9" },
      { id: "village", name: "Old Village", x: -220, z: 240, color: "#f59e0b" },
      { id: "airfield", name: "Airfield & Base", x: 200, z: -230, color: "#ef4444" }
    ],
    timePresets: [
      { name: "DAY", next: "Sunset", skyTop: "#3b82f6", skyHorizon: "#bae6fd", fog: "#b7dcf2", hemi: 0.95, sun: 1.35, sunColor: "#fff7e6", emissive: 0.25 },
      { name: "SUNSET", next: "Night", skyTop: "#1e3a5f", skyHorizon: "#fb923c", fog: "#e29d6e", hemi: 0.62, sun: 0.95, sunColor: "#ff9f43", emissive: 1.1 },
      { name: "NIGHT", next: "Day", skyTop: "#020617", skyHorizon: "#1e293b", fog: "#0f172a", hemi: 0.26, sun: 0.24, sunColor: "#93c5fd", emissive: 2.0 }
    ]
  };

  let config = defaultConfig;
  let timeIdx = 0;

  function applyTime(idx) {
    const list = config.timePresets;
    timeIdx = idx % list.length;
    const t = list[timeIdx];
    skyMat.uniforms.uTopColor.value.set(t.skyTop);
    skyMat.uniforms.uHorizonColor.value.set(t.skyHorizon);
    skyMat.uniforms.uSunColor.value.set(t.sunColor);
    scene.fog.color.set(t.fog);
    hemi.intensity = t.hemi;
    sun.intensity = t.sun;
    sun.color.set(t.sunColor);
    emissiveMats.forEach((m) => (m.emissiveIntensity = t.emissive));
    timeBadge.textContent = t.name;
    timeBtn.textContent = t.next;
  }

  function setProgress(pct, msg) {
    if (loadFill) loadFill.style.width = pct + "%";
    if (loadText && msg) loadText.textContent = msg;
  }

  timeBtn.addEventListener("click", () => applyTime(timeIdx + 1));
  addEventListener("resize", () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  // Load JSON config asynchronously (falls back gracefully to defaultConfig)
  fetch("data/world-config.json")
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (data && data.timePresets) config = data;
      applyTime(0);
    })
    .catch(() => applyTime(0));

  applyTime(0);
  setProgress(30, "GLSL Shaders ready...");

  window.RF = {
    scene, camera, renderer, hemi, sun, skyDome, skyMat,
    waterMat, waterUniforms, emissiveMats, colliders, houses,
    vehicles, npcs, customObjects, mat, box,
    getConfig: () => config,
    applyTime, getTimeIdx: () => timeIdx,
    setProgress,
    setZone: (n) => { zoneNameEl.textContent = n; },
    setStatus: (s) => { statusEl.textContent = s; },
    terrainHeight: () => 0,
    player: null,
    keys: {},
    touch: {}
  };
})();