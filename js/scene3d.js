// =========================================================
// 《當我們童在一起》情緒教育親職世界 3.0 — 整合 3D 群島、獨立旅人、島民 NPC、七大室內場景與日夜天氣引擎
// 單一 WebGLRenderer 與單一 requestAnimationFrame 迴圈，完整保留 6 島木橋與小花老師 IP
// =========================================================

import {
  buildClayCharacter,
  updateCharacterAnimation,
  disposeObject3D,
  generateCharacterPortraits
} from './CharacterManager.js';
import { InteriorManager, ROOM_METADATA } from './InteriorManager.js';

async function loadThreeModules() {
  const sources = [
    {
      three: 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js',
      orbit: 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js'
    },
    {
      three: 'https://unpkg.com/three@0.160.0/build/three.module.js',
      orbit: 'https://unpkg.com/three@0.160.0/examples/jsm/controls/OrbitControls.js'
    }
  ];

  try {
    const [THREE, orbitMod] = await Promise.all([
      import('three'),
      import('three/addons/controls/OrbitControls.js')
    ]);
    return { THREE, OrbitControls: orbitMod.OrbitControls };
  } catch (primaryErr) {
    for (const src of sources) {
      try {
        const [THREE, orbitMod] = await Promise.all([
          import(src.three),
          import(src.orbit)
        ]);
        return { THREE, OrbitControls: orbitMod.OrbitControls };
      } catch {
        // 嘗試下一個 CDN
      }
    }
    throw primaryErr;
  }
}

function getQualityProfile() {
  const vw = window.innerWidth;
  const isTouch = navigator.maxTouchPoints > 1;
  if (vw < 768) {
    return {
      tier: 'mobile',
      dprCap: 1.4,
      antialias: false,
      shadowSize: 1024,
      oceanSegs: 34,
      cloudCount: 5,
      glintCount: 0,
      extraProps: false,
      castBridgeShadow: false
    };
  }
  if (vw < 1120 || isTouch) {
    return {
      tier: 'tablet',
      dprCap: 1.75,
      antialias: true,
      shadowSize: 1536,
      oceanSegs: 48,
      cloudCount: 7,
      glintCount: 10,
      extraProps: true,
      castBridgeShadow: true
    };
  }
  return {
    tier: 'desktop',
    dprCap: 2.0,
    antialias: true,
    shadowSize: 2048,
    oceanSegs: 62,
    cloudCount: 9,
    glintCount: 18,
    extraProps: true,
    castBridgeShadow: true
  };
}

function createSeededRandom(seedStr) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return function next() {
    h += 0x6D2B79F5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

// 統一柔和繪本風格小型 SVG 圖示（用於 3D 懸浮島嶼標籤，取代原始 Emoji）
const LABEL_ICON_SVG = {
  'calm-station': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 4 13c0-5 7-9 15-9-1 8-4 16-8 16Z"/><path d="M9 15c2-2 4.5-3.5 8-5"/></svg>',
  'dialogue-studio': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a7.5 7.5 0 0 1-7.5 7.5c-1.2 0-2.3-.3-3.3-.8L5 20l1.3-4.3A7.5 7.5 0 1 1 21 12Z"/><path d="M9 11h6"/><path d="M9 14h4"/></svg>',
  'friendship-harbor': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11"/><path d="M12 4l6 8h-6"/><path d="M4 17c1.5 1.5 3.5 2 8 2s6.5-.5 8-2l-1.5-2h-13L4 17Z"/></svg>',
  'parent-energy': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 3v2.2M12 18.8V21M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M3 12h2.2M18.8 12H21M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/></svg>',
  'courage-island': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 19 6.5-10 4.5 6 2.5-3.5L21 19H3Z"/><path d="M12 9V4l3.5 1.6L12 7.2"/></svg>',
  'safe-bay': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18.5 14.5A7 7 0 0 1 9.5 5.5a6.8 6.8 0 1 0 9 9Z"/><path d="M15.5 6.5h.01M18 9h.01"/></svg>',
  'flower': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2.6" fill="currentColor" opacity="0.25"/><circle cx="12" cy="12" r="2.6"/><path d="M12 5a2.4 2.4 0 1 1 2.2 3.3A2.4 2.4 0 1 1 18 12a2.4 2.4 0 1 1-3.8 3.7A2.4 2.4 0 1 1 9.8 15.7 2.4 2.4 0 1 1 6 12a2.4 2.4 0 1 1 3.8-3.7A2.4 2.4 0 0 1 12 5Z"/></svg>'
};

export async function createArchipelago3D({
  canvas,
  labelsLayer,
  config,
  travelersData = [],
  npcsData = [],
  initialTravelerId = 'forest',
  initialNickname = '小島旅人',
  initialTimeMode = 'day',
  initialWeather = 'sunny',
  reducedMotion = false,
  onSelectIsland,
  onSelectCenterDock,
  onEnterRoom,
  onExitRoomRequest,
  onClickRoomNpc,
  onClickRoomProp,
  onTravelerArrived,
  onPortraitsReady,
  onFatalFallback
}) {
  const { THREE, OrbitControls } = await loadThreeModules();
  const quality = getQualityProfile();

  let renderer;
  try {
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      disposeLoop();
      onFatalFallback?.('webglcontextlost');
    }, false);

    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: quality.antialias,
      powerPreference: 'high-performance'
    });

    const gl = renderer.getContext();
    if (!gl || gl.isContextLost()) {
      throw new Error('WebGL 繪圖上下文不可用');
    }
  } catch (err) {
    throw new Error(`WebGLRenderer 初始化失敗：${err.message}`);
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality.dprCap));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.07;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xdff2f6, 0.0064);

  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.5, 310);
  const overviewCamPos = new THREE.Vector3(0, 24, 35);
  const overviewTarget = new THREE.Vector3(0, 0.4, 0.5);
  camera.position.copy(overviewCamPos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.068;
  controls.rotateSpeed = 0.68;
  controls.zoomSpeed = 0.82;
  controls.panSpeed = 0.7;
  controls.minPolarAngle = Math.PI * 0.14;
  controls.maxPolarAngle = Math.PI * 0.42;
  controls.minDistance = 8.5;
  controls.maxDistance = 60;
  controls.target.copy(overviewTarget);

  const engineState = {
    running: true,
    paused: false,
    animPaused: false,
    reducedMotion: Boolean(reducedMotion),
    viewMode: 'exterior', // 'exterior' | 'interior'
    activeIslandId: null,
    panelOpen: false,
    hoveredIslandId: null,
    currentTeacherLocation: '__center_dock__',
    currentPlayerLocation: '__center_dock__',
    qualityTier: quality.tier,
    timeMode: initialTimeMode || 'day',
    effectiveTime: 'day',
    weather: initialWeather || 'sunny',
    panMode: false
  };

  const npcById = new Map((npcsData || []).map((n) => [n.id, n]));
  const npcByIslandId = new Map((npcsData || []).map((n) => [n.islandId, n]));
  const travelerById = new Map((travelersData || []).map((t) => [t.id, t]));
  let activeTravelerSpec = travelerById.get(initialTravelerId) || travelersData[0] || { id: 'forest', name: '森林旅人' };
  let activeNickname = initialNickname || '小島旅人';

  // 先利用單一 WebGLRenderer 離屏產生全部旅人與 NPC 的透明 3D PNG 立繪（絕不新增額外 WebGL Context）
  let characterPortraits = {};
  try {
    const portraitSpecs = [...(travelersData || []), ...(npcsData || [])];
    if (portraitSpecs.length) {
      characterPortraits = generateCharacterPortraits(THREE, renderer, portraitSpecs);
      onPortraitsReady?.(characterPortraits);
    }
  } catch {
    // 若離屏繪製失敗則維持空白備援，絕不影響主場景啟動
  }

  // =========================================================
  // 共享材質池（減少材質數量與著色器編譯負擔，維持統一繪本光影質感）
  // =========================================================
  const matCache = new Map();
  function sharedMat(key, factory) {
    if (!matCache.has(key)) matCache.set(key, factory());
    return matCache.get(key);
  }

  const MAT = {
    cream: sharedMat('cream', () => new THREE.MeshStandardMaterial({ color: 0xfff8ee, roughness: 0.84, flatShading: true })),
    warmWhite: sharedMat('warmWhite', () => new THREE.MeshStandardMaterial({ color: 0xfffcf6, roughness: 0.8, flatShading: true })),
    wood: sharedMat('wood', () => new THREE.MeshStandardMaterial({ color: 0x9c6e4b, roughness: 0.88, flatShading: true })),
    darkWood: sharedMat('darkWood', () => new THREE.MeshStandardMaterial({ color: 0x7e573b, roughness: 0.9, flatShading: true })),
    plankA: sharedMat('plankA', () => new THREE.MeshStandardMaterial({ color: 0xcfa072, roughness: 0.84, flatShading: true })),
    plankB: sharedMat('plankB', () => new THREE.MeshStandardMaterial({ color: 0xc49364, roughness: 0.86, flatShading: true })),
    stone: sharedMat('stone', () => new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.92, flatShading: true })),
    stoneDark: sharedMat('stoneDark', () => new THREE.MeshStandardMaterial({ color: 0xbcb5a8, roughness: 0.92, flatShading: true })),
    pathStone: sharedMat('pathStone', () => new THREE.MeshStandardMaterial({ color: 0xece3d2, roughness: 0.9, flatShading: true })),
    glowWarm: sharedMat('glowWarm', () => new THREE.MeshStandardMaterial({
      color: 0xfff3c4,
      emissive: 0xffd27a,
      emissiveIntensity: 0.48,
      roughness: 0.35,
      flatShading: true
    })),
    windowGlass: sharedMat('windowGlass', () => new THREE.MeshStandardMaterial({
      color: 0xfff0c2,
      emissive: 0xffcf77,
      emissiveIntensity: 0.32,
      roughness: 0.25,
      flatShading: true
    })),
    bushLight: sharedMat('bushLight', () => new THREE.MeshStandardMaterial({ color: 0x93c481, roughness: 0.88, flatShading: true })),
    bushMid: sharedMat('bushMid', () => new THREE.MeshStandardMaterial({ color: 0x7cb072, roughness: 0.88, flatShading: true })),
    stem: sharedMat('stem', () => new THREE.MeshStandardMaterial({ color: 0x6ea368, roughness: 0.88, flatShading: true })),
    shallowWater: sharedMat('shallowWater', () => new THREE.MeshBasicMaterial({
      color: 0xa4e3e7,
      transparent: true,
      opacity: 0.44,
      depthWrite: false
    })),
    innerLagoon: sharedMat('innerLagoon', () => new THREE.MeshBasicMaterial({
      color: 0xcdf2f2,
      transparent: true,
      opacity: 0.38,
      depthWrite: false
    }))
  };

  function accentMat(hex) {
    const key = `accent_${hex}`;
    return sharedMat(key, () => new THREE.MeshStandardMaterial({
      color: new THREE.Color(hex || '#E8845C'),
      roughness: 0.74,
      flatShading: true
    }));
  }

  function darkAccentMat(hex) {
    const key = `daccent_${hex}`;
    return sharedMat(key, () => {
      const c = new THREE.Color(hex || '#E8845C').multiplyScalar(0.84);
      return new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, flatShading: true });
    });
  }

  // =========================================================
  // 柔和繪本日間／清晨／黃昏／夜晚光照、星空穹頂與雨天粒子系統
  // =========================================================
  const hemiLight = new THREE.HemisphereLight(0xfffaf0, 0x86c8da, 1.02);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff0d2, 1.32);
  sunLight.position.set(24, 36, 20);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = quality.shadowSize;
  sunLight.shadow.mapSize.height = quality.shadowSize;
  sunLight.shadow.camera.near = 6;
  sunLight.shadow.camera.far = 110;
  const shadowBound = 33;
  sunLight.shadow.camera.left = -shadowBound;
  sunLight.shadow.camera.right = shadowBound;
  sunLight.shadow.camera.top = shadowBound;
  sunLight.shadow.camera.bottom = -shadowBound;
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.032;
  scene.add(sunLight);

  // 天空柔光補光（消除生硬黑影，呈現溫潤的環境陰影感）
  const fillLight = new THREE.DirectionalLight(0xd8efff, 0.44);
  fillLight.position.set(-20, 16, -18);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xffe6cc, 0.22);
  rimLight.position.set(0, 12, -28);
  scene.add(rimLight);

  // 清新粉彩天空穹頂
  const skyGeo = new THREE.SphereGeometry(205, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x8ecce6) },
      midColor: { value: new THREE.Color(0xdaf1f6) },
      bottomColor: { value: new THREE.Color(0xfff4e4) }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = mix(bottomColor, midColor, smoothstep(-0.08, 0.22, h));
        col = mix(col, topColor, smoothstep(0.18, 0.72, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // 夜晚柔光星空穹頂（僅於黃昏／夜晚顯示）
  const starCount = quality.tier === 'mobile' ? 110 : 220;
  const starPos = new Float32Array(starCount * 3);
  const starRand = createSeededRandom('storybook-night-stars');
  for (let i = 0; i < starCount; i++) {
    const theta = starRand() * Math.PI * 2;
    const phi = starRand() * Math.PI * 0.42 + 0.08;
    const r = 165;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 12;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xfff7d6,
    size: 1.55,
    transparent: true,
    opacity: 0.88,
    depthWrite: false
  });
  const starField = new THREE.Points(starGeo, starMat);
  starField.visible = false;
  scene.add(starField);

  // 雨天柔和雨絲粒子（僅於雨天顯示）
  const rainCount = quality.tier === 'mobile' ? 110 : 240;
  const rainPos = new Float32Array(rainCount * 3);
  const rainRand = createSeededRandom('storybook-rain');
  for (let i = 0; i < rainCount; i++) {
    rainPos[i * 3] = (rainRand() - 0.5) * 62;
    rainPos[i * 3 + 1] = rainRand() * 26;
    rainPos[i * 3 + 2] = (rainRand() - 0.5) * 62;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.PointsMaterial({
    color: 0xd9eef8,
    size: 0.28,
    transparent: true,
    opacity: 0.65,
    depthWrite: false
  });
  const rainField = new THREE.Points(rainGeo, rainMat);
  rainField.visible = false;
  scene.add(rainField);

  // =========================================================
  // 淺海與深海雙層海洋＋柔和陽光水波反光
  // =========================================================
  const deepSea = new THREE.Mesh(
    new THREE.PlaneGeometry(320, 320),
    new THREE.MeshBasicMaterial({ color: 0x5daec5 })
  );
  deepSea.rotation.x = -Math.PI / 2;
  deepSea.position.y = -0.68;
  scene.add(deepSea);

  const oceanGeo = new THREE.PlaneGeometry(300, 300, quality.oceanSegs, quality.oceanSegs);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanPosAttr = oceanGeo.attributes.position;
  const oceanBase = [];
  const oceanRand = createSeededRandom('storybook-ocean-v22');
  for (let i = 0; i < oceanPosAttr.count; i++) {
    const x = oceanPosAttr.getX(i) + (oceanRand() - 0.5) * 1.15;
    const z = oceanPosAttr.getZ(i) + (oceanRand() - 0.5) * 1.15;
    oceanPosAttr.setX(i, x);
    oceanPosAttr.setZ(i, z);
    oceanBase.push({ x, z, phase: oceanRand() * Math.PI * 2 });
  }
  oceanGeo.computeVertexNormals();

  const oceanMesh = new THREE.Mesh(
    oceanGeo,
    new THREE.MeshStandardMaterial({
      color: 0x7ac7d9,
      roughness: 0.26,
      metalness: 0.1,
      transparent: true,
      opacity: 0.9,
      flatShading: true
    })
  );
  oceanMesh.receiveShadow = true;
  scene.add(oceanMesh);

  // 柔和漂浮水面陽光反光點（桌機／平板顯示）
  const waterGlints = [];
  if (quality.glintCount > 0) {
    const gRand = createSeededRandom('water-glints');
    const gGeo = new THREE.CircleGeometry(0.28, 5).rotateX(-Math.PI / 2);
    for (let i = 0; i < quality.glintCount; i++) {
      const a = (i / quality.glintCount) * Math.PI * 2 + gRand() * 0.4;
      const dist = 6 + gRand() * 22;
      const gMat = new THREE.MeshBasicMaterial({
        color: 0xfffaf0,
        transparent: true,
        opacity: 0.28,
        depthWrite: false
      });
      const glint = new THREE.Mesh(gGeo, gMat);
      glint.position.set(Math.cos(a) * dist, 0.08, Math.sin(a) * dist);
      glint.scale.set(1.5, 1, 0.65);
      scene.add(glint);
      waterGlints.push({ mesh: glint, mat: gMat, phase: gRand() * Math.PI * 2 });
    }
  }

  // 柔和漂浮繪本雲朵
  const cloudEntries = [];
  const cloudRand = createSeededRandom('storybook-clouds-v22');
  for (let i = 0; i < quality.cloudCount; i++) {
    const cloud = new THREE.Group();
    const puffCount = 3 + Math.floor(cloudRand() * 2);
    for (let p = 0; p < puffCount; p++) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25 + cloudRand() * 1.0, 1), MAT.warmWhite);
      puff.position.set((p - (puffCount - 1) / 2) * 1.4, (cloudRand() - 0.35) * 0.45, (cloudRand() - 0.5) * 0.95);
      puff.scale.set(1.18, 0.68, 0.92);
      cloud.add(puff);
    }
    const angle = (i / quality.cloudCount) * Math.PI * 2 + cloudRand() * 0.35;
    const dist = 26 + cloudRand() * 24;
    cloud.position.set(Math.cos(angle) * dist, 14.5 + cloudRand() * 5, Math.sin(angle) * dist);
    cloud.rotation.y = cloudRand() * Math.PI;
    scene.add(cloud);
    cloudEntries.push({ mesh: cloud, speed: 0.2 + cloudRand() * 0.22, baseY: cloud.position.y, phase: cloudRand() * Math.PI * 2 });
  }

  // 動態清單
  const anim = {
    pinwheels: [],
    boats: [],
    foamRings: [],
    beaconLights: [],
    rotatingBeams: [],
    swayingTrees: [],
    waterDrops: [],
    thermometers: [],
    floatingLetters: [],
    speechBubbles: [],
    mailFlaps: [],
    paperPlanes: [],
    seagulls: [],
    bloomFlowers: [],
    steamPuffs: [],
    wavingFlags: [],
    trailLights: [],
    butterflies: [],
    pondRipples: [],
    twinkleStars: [],
    particles: []
  };

  const islandHitTargets = [];
  const islandVisuals = new Map();
  const bridgeMap = new Map();
  const seaLaneMap = new Map();
  const centerDockPos = new THREE.Vector3(0.95, 0.72, 0.52);
  const playerDockPos = new THREE.Vector3(-1.05, 0.72, 1.38);
  const outdoorNpcs = [];

  // 室內 3D 場景管理器（與室外群島共用單一 WebGLRenderer 與單一動畫迴圈）
  const interiorManager = new InteriorManager({
    THREE,
    labelsLayer,
    onClickNpc: (npcId) => onClickRoomNpc?.(npcId),
    onClickProp: (propId) => onClickRoomProp?.(propId),
    onClickExit: () => onExitRoomRequest?.()
  });

  // =========================================================
  // 日夜（清晨／白天／黃昏／夜晚／臺灣時間）與晴雨天氣環境切換
  // =========================================================
  function resolveTaiwanTimeSlot() {
    try {
      const hourStr = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Taipei',
        hour: 'numeric',
        hour12: false
      }).format(new Date());
      const h = parseInt(hourStr, 10);
      if (h >= 5 && h < 8) return 'morning';
      if (h >= 8 && h < 17) return 'day';
      if (h >= 17 && h < 19) return 'dusk';
      return 'night';
    } catch {
      const h = new Date().getHours();
      if (h >= 5 && h < 8) return 'morning';
      if (h >= 8 && h < 17) return 'day';
      if (h >= 17 && h < 19) return 'dusk';
      return 'night';
    }
  }

  const TIME_PRESETS = {
    morning: {
      skyTop: 0x99cde8,
      skyMid: 0xf6e6db,
      skyBot: 0xffe6cc,
      fog: 0xefe7de,
      hemiSky: 0xfff5e4,
      hemiGnd: 0x98c2c8,
      hemiInt: 0.96,
      sunCol: 0xffe0b2,
      sunInt: 1.18,
      sunPos: [30, 22, 16],
      fillCol: 0xdcecff,
      fillInt: 0.42,
      ocean: 0x82c4d4,
      deep: 0x62a6bc,
      winGlow: 0.35,
      lampGlow: 0.5,
      stars: false,
      exposure: 1.05
    },
    day: {
      skyTop: 0x8ecce6,
      skyMid: 0xdaf1f6,
      skyBot: 0xfff4e4,
      fog: 0xdff2f6,
      hemiSky: 0xfffaf0,
      hemiGnd: 0x86c8da,
      hemiInt: 1.02,
      sunCol: 0xfff0d2,
      sunInt: 1.32,
      sunPos: [24, 36, 20],
      fillCol: 0xd8efff,
      fillInt: 0.44,
      ocean: 0x7ac7d9,
      deep: 0x5daec5,
      winGlow: 0.32,
      lampGlow: 0.48,
      stars: false,
      exposure: 1.07
    },
    dusk: {
      skyTop: 0x6f7eb0,
      skyMid: 0xe3a895,
      skyBot: 0xffd2a1,
      fog: 0xd8b1a3,
      hemiSky: 0xffd9be,
      hemiGnd: 0x6c7fa3,
      hemiInt: 0.85,
      sunCol: 0xffad73,
      sunInt: 1.15,
      sunPos: [-28, 16, 18],
      fillCol: 0xb5b3e3,
      fillInt: 0.4,
      ocean: 0x6698b8,
      deep: 0x4b7496,
      winGlow: 0.88,
      lampGlow: 0.96,
      stars: true,
      exposure: 1.0
    },
    night: {
      skyTop: 0x162440,
      skyMid: 0x243b63,
      skyBot: 0x354d75,
      fog: 0x223659,
      hemiSky: 0x7c9ad4,
      hemiGnd: 0x273654,
      hemiInt: 0.62,
      sunCol: 0xb9d2ff,
      sunInt: 0.65,
      sunPos: [-18, 28, -14],
      fillCol: 0x647db8,
      fillInt: 0.34,
      ocean: 0x2a5478,
      deep: 0x1b3854,
      winGlow: 1.55,
      lampGlow: 1.65,
      stars: true,
      exposure: 0.98
    }
  };

  function applyEnvironment(timeMode = engineState.timeMode, weather = engineState.weather) {
    engineState.timeMode = timeMode;
    engineState.weather = weather;
    const effective = timeMode === 'taiwan' ? resolveTaiwanTimeSlot() : (TIME_PRESETS[timeMode] ? timeMode : 'day');
    engineState.effectiveTime = effective;
    const p = TIME_PRESETS[effective] || TIME_PRESETS.day;
    const isRain = weather === 'rainy';

    const topCol = new THREE.Color(p.skyTop);
    const midCol = new THREE.Color(p.skyMid);
    const botCol = new THREE.Color(p.skyBot);
    const fogCol = new THREE.Color(p.fog);
    const oceanCol = new THREE.Color(p.ocean);
    const deepCol = new THREE.Color(p.deep);

    if (isRain) {
      const rainTint = new THREE.Color(effective === 'night' ? 0x1d2b44 : 0x9bb2c2);
      topCol.lerp(rainTint, 0.36);
      midCol.lerp(rainTint, 0.36);
      botCol.lerp(rainTint, 0.28);
      fogCol.lerp(rainTint, 0.35);
      oceanCol.lerp(rainTint, 0.28);
      deepCol.lerp(rainTint, 0.25);
    }

    skyMat.uniforms.topColor.value.copy(topCol);
    skyMat.uniforms.midColor.value.copy(midCol);
    skyMat.uniforms.bottomColor.value.copy(botCol);
    scene.fog.color.copy(fogCol);

    hemiLight.color.setHex(p.hemiSky);
    hemiLight.groundColor.setHex(p.hemiGnd);
    hemiLight.intensity = isRain ? p.hemiInt * 0.85 : p.hemiInt;

    sunLight.color.setHex(p.sunCol);
    sunLight.intensity = isRain ? p.sunInt * 0.62 : p.sunInt;
    sunLight.position.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]);

    fillLight.color.setHex(p.fillCol);
    fillLight.intensity = p.fillInt;

    oceanMesh.material.color.copy(oceanCol);
    deepSea.material.color.copy(deepCol);

    MAT.windowGlass.emissiveIntensity = p.winGlow;
    MAT.glowWarm.emissiveIntensity = p.lampGlow;
    renderer.toneMappingExposure = isRain ? p.exposure * 0.94 : p.exposure;

    starField.visible = Boolean(p.stars) && !isRain;
    rainField.visible = isRain;

    if (engineState.viewMode === 'interior') {
      interiorManager.setNightMode(effective === 'night');
    }
    return { timeMode, effectiveTime: effective, weather };
  }
  let centerDockLabelEl = null;
  const centerDockLabelAnchor = new THREE.Vector3(0, 3.85, 0);

  // =========================================================
  // 精緻低多邊形自然海岸線、植栽、石頭、灌木、步道與建築細節輔助函式
  // =========================================================
  function sculptOrganicCoast(geo, rand, lobeA = 0.11, lobeB = 0.06, phaseA = 0, phaseB = 0) {
    const pos = geo.attributes.position;
    const vMap = new Map();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const key = `${Math.round(x * 100)},${Math.round(y * 100)},${Math.round(z * 100)}`;
      let off = vMap.get(key);
      if (!off) {
        const dist = Math.hypot(x, z);
        if (dist > 0.05) {
          const theta = Math.atan2(z, x);
          const organic = 1 + Math.sin(theta * 3 + phaseA) * lobeA + Math.cos(theta * 5 + phaseB) * lobeB + (rand() - 0.5) * 0.05;
          off = {
            x: x * organic,
            y: y + (y > 0 ? (rand() - 0.5) * 0.04 : 0),
            z: z * organic
          };
        } else {
          off = { x, y, z };
        }
        vMap.set(key, off);
      }
      pos.setXYZ(i, off.x, off.y, off.z);
    }
    geo.computeVertexNormals();
    return geo;
  }

  function createLowPolyTree(rand, style = 'round', tintPalette = null) {
    const tree = new THREE.Group();
    const trunkH = 0.58 + rand() * 0.42;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.15, trunkH, 6), MAT.wood);
    trunk.position.y = trunkH * 0.5;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    const palette = tintPalette || [0x7eb877, 0x8fc47d, 0x6ea873, 0xa2cb7b];
    const col = palette[Math.floor(rand() * palette.length)];
    const leafMat = sharedMat(`leaf_${col}`, () => new THREE.MeshStandardMaterial({ color: col, roughness: 0.86, flatShading: true }));

    const crownGroup = new THREE.Group();
    crownGroup.position.y = trunkH;

    if (style === 'pine') {
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.92, 6), leafMat);
      c1.position.y = 0.34;
      c1.castShadow = true;
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.43, 0.78, 6), leafMat);
      c2.position.y = 0.78;
      c2.castShadow = true;
      const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.56, 6), leafMat);
      c3.position.y = 1.15;
      c3.castShadow = true;
      crownGroup.add(c1, c2, c3);
    } else {
      const mainC = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5 + rand() * 0.14, 0), leafMat);
      mainC.position.y = 0.42;
      mainC.scale.set(1.06, 0.9, 1.04);
      mainC.rotation.set(rand(), rand(), rand());
      mainC.castShadow = true;
      const subC = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), leafMat);
      subC.position.set(0.24, 0.28, 0.16);
      subC.castShadow = true;
      crownGroup.add(mainC, subC);
    }

    tree.add(crownGroup);
    anim.swayingTrees.push({ mesh: crownGroup, phase: rand() * Math.PI * 2 });
    return tree;
  }

  function createBushCluster(rand) {
    const g = new THREE.Group();
    const count = 2 + Math.floor(rand() * 2);
    for (let i = 0; i < count; i++) {
      const r = 0.18 + rand() * 0.13;
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), i % 2 === 0 ? MAT.bushLight : MAT.bushMid);
      m.position.set((rand() - 0.5) * 0.32, r * 0.7, (rand() - 0.5) * 0.32);
      m.scale.set(1.15, 0.8, 1.05);
      m.castShadow = true;
      g.add(m);
    }
    return g;
  }

  function createRockCluster(rand) {
    const g = new THREE.Group();
    const main = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22 + rand() * 0.12, 0), MAT.stone);
    main.scale.set(1.25, 0.68, 1.0);
    main.position.y = 0.11;
    main.rotation.y = rand() * Math.PI;
    main.castShadow = true;
    main.receiveShadow = true;
    const small = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), MAT.stoneDark);
    small.position.set(0.24, 0.08, 0.12);
    small.scale.set(1.1, 0.72, 0.9);
    g.add(main, small);
    return g;
  }

  function createFlowerPatch(rand, accentHex, bloomable = false) {
    const patch = new THREE.Group();
    const colors = [accentHex, '#FFF2A6', '#FFD1DC', '#FFFFFF'];
    const count = 3 + Math.floor(rand() * 3);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rand() * 0.6;
      const r = 0.1 + rand() * 0.24;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.2, 5), MAT.stem);
      stem.position.set(Math.cos(a) * r, 0.1, Math.sin(a) * r);
      const col = colors[i % colors.length];
      const head = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.082, 0),
        sharedMat(`flw_${col}`, () => new THREE.MeshStandardMaterial({ color: col, roughness: 0.72, flatShading: true }))
      );
      head.position.set(stem.position.x, 0.22, stem.position.z);
      patch.add(stem, head);
      if (bloomable) anim.bloomFlowers.push({ mesh: head, phase: rand() * Math.PI * 2 });
    }
    return patch;
  }

  // 建築精緻細節組件：一眼就能看出「可以走進去」的玄關門框、遮雨棚、門廊暖燈與雙階踏步
  function createFramedDoor(w, h, doorMat, awningHex = '#E8845C') {
    const g = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.12, 0.14), MAT.darkWood);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), doorMat || MAT.wood);
    // 門上方小玻璃氣窗（透出室內暖光，強化「室內有人、可進入」視覺暗示）
    const transWin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.64, h * 0.22, 0.18), MAT.windowGlass);
    transWin.position.set(0, h * 0.24, 0.01);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 5), MAT.glowWarm);
    knob.position.set(w * 0.3, -0.04, 0.1);
    // 門前小雨遮（玄關棚）
    const awning = new THREE.Mesh(new THREE.BoxGeometry(w + 0.38, 0.09, 0.38), accentMat(awningHex));
    awning.position.set(0, h * 0.5 + 0.08, 0.16);
    awning.rotation.x = 0.22;
    awning.castShadow = true;
    // 門旁發光暖燈
    const porchLamp = new THREE.Mesh(new THREE.SphereGeometry(0.065, 7, 6), MAT.glowWarm);
    porchLamp.position.set(w * 0.5 + 0.14, h * 0.26, 0.14);
    // 兩階石階＋溫暖迎賓腳踏墊
    const stepTop = new THREE.Mesh(new THREE.BoxGeometry(w + 0.34, 0.09, 0.34), MAT.stone);
    stepTop.position.set(0, -h * 0.5 + 0.03, 0.18);
    const doormat = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.025, 0.24), accentMat(awningHex));
    doormat.position.set(0, -h * 0.5 + 0.085, 0.21);
    g.add(frame, panel, transWin, knob, awning, porchLamp, stepTop, doormat);
    return g;
  }

  function createFramedWindow(size = 0.36) {
    const g = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(size + 0.09, size + 0.09, 0.08), MAT.darkWood);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(size, size, 0.095), MAT.windowGlass);
    const barH = new THREE.Mesh(new THREE.BoxGeometry(size, 0.03, 0.11), MAT.warmWhite);
    const barV = new THREE.Mesh(new THREE.BoxGeometry(0.03, size, 0.11), MAT.warmWhite);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(size + 0.16, 0.05, 0.13), MAT.wood);
    sill.position.set(0, -size * 0.5 - 0.03, 0.03);
    g.add(frame, glass, barH, barV, sill);
    return g;
  }

  function createMiniSignboard(themeHex) {
    const g = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.042, 0.68, 6), MAT.darkWood);
    post.position.y = 0.34;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.04), MAT.darkWood);
    arm.position.set(0.16, 0.64, 0);
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.04), MAT.cream);
    board.position.set(0.22, 0.49, 0);
    const emblem = new THREE.Mesh(new THREE.CircleGeometry(0.065, 8), accentMat(themeHex));
    emblem.position.set(0.22, 0.49, 0.025);
    g.add(post, arm, board, emblem);
    return g;
  }

  function createTinySailboat(accentHex, scale = 1) {
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.26, 0.26, 6), MAT.plankA);
    hull.scale.set(0.85, 1, 1.7);
    hull.position.y = 0.08;
    hull.castShadow = true;
    const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.42, 0.06, 6), MAT.warmWhite);
    trim.scale.set(0.85, 1, 1.7);
    trim.position.y = 0.21;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.12, 5), MAT.darkWood);
    mast.position.y = 0.7;
    mast.castShadow = true;
    const sail = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.92, 3), MAT.warmWhite);
    sail.position.set(0, 0.76, 0.12);
    sail.rotation.y = Math.PI / 2;
    sail.scale.set(0.18, 1, 1);
    sail.castShadow = true;
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.04), accentMat(accentHex));
    flag.position.set(0.12, 1.22, 0);
    boat.add(hull, trim, mast, sail, flag);
    boat.scale.setScalar(scale);
    return boat;
  }

  function createSeagull(phase) {
    const bird = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.32, 5), MAT.warmWhite);
    body.rotation.x = Math.PI / 2;
    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.028, 0.1), MAT.warmWhite);
    leftWing.position.set(-0.16, 0.02, 0);
    const rightWing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.028, 0.1), MAT.warmWhite);
    rightWing.position.set(0.16, 0.02, 0);
    bird.add(body, leftWing, rightWing);
    return { group: bird, leftWing, rightWing, phase };
  }

  // =========================================================
  // 中央迎賓碼頭（親職困境導航中心）
  // =========================================================
  function buildCentralWelcomeDock() {
    const rand = createSeededRandom('central-welcome-dock-v22');
    const dock = new THREE.Group();

    // 淺海漸層環
    const shallow = new THREE.Mesh(new THREE.CircleGeometry(3.5, 24).rotateX(-Math.PI / 2), MAT.shallowWater);
    shallow.position.y = 0.02;
    const foam = new THREE.Mesh(
      new THREE.RingGeometry(2.62, 2.94, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.48, depthWrite: false })
    );
    foam.position.y = 0.05;
    dock.add(shallow, foam);
    anim.foamRings.push({ mesh: foam, phase: 0.35 });

    const sand = new THREE.Mesh(
      sculptOrganicCoast(new THREE.CylinderGeometry(2.42, 2.95, 0.9, 12, 1), rand, 0.06, 0.03, 0.5, 1.1),
      sharedMat('dockSand', () => new THREE.MeshStandardMaterial({ color: 0xf6e9d0, roughness: 0.9, flatShading: true }))
    );
    sand.position.y = 0.04;
    sand.receiveShadow = true;
    sand.castShadow = true;

    const grass = new THREE.Mesh(
      sculptOrganicCoast(new THREE.CylinderGeometry(1.88, 2.12, 0.26, 12, 1), rand, 0.05, 0.02, 0.5, 1.1),
      MAT.bushLight
    );
    grass.position.y = 0.52;
    grass.receiveShadow = true;

    // 精緻木板圓形碼頭甲板與木樁
    const timberDeck = new THREE.Mesh(new THREE.CylinderGeometry(1.98, 2.06, 0.16, 12), MAT.plankA);
    timberDeck.position.y = 0.64;
    timberDeck.receiveShadow = true;
    timberDeck.castShadow = true;
    const deckTrim = new THREE.Mesh(new THREE.TorusGeometry(1.98, 0.045, 5, 12).rotateX(Math.PI / 2), MAT.darkWood);
    deckTrim.position.y = 0.72;
    dock.add(sand, grass, timberDeck, deckTrim);

    // 小花老師的家（溫暖珊瑚屋頂小屋＋大門玄關＋發光窗戶＋小煙囪，讓人一眼看出可走進去！）
    const cottage = new THREE.Group();
    cottage.position.set(-0.22, 0.72, -0.62);
    const cPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.14, 1.48), MAT.stone);
    cPlinth.position.y = 0.07;
    const cWall = new THREE.Mesh(new THREE.BoxGeometry(1.64, 1.08, 1.34), MAT.cream);
    cWall.position.y = 0.66;
    cWall.castShadow = true;
    cWall.receiveShadow = true;
    const cRoof = new THREE.Mesh(new THREE.ConeGeometry(1.52, 0.96, 4), accentMat('#E8845C'));
    cRoof.position.y = 1.66;
    cRoof.rotation.y = Math.PI / 4;
    cRoof.scale.set(1.12, 1, 0.95);
    cRoof.castShadow = true;
    const cChimney = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.54, 0.24), MAT.wood);
    cChimney.position.set(-0.48, 1.88, -0.22);
    const cDoor = createFramedDoor(0.46, 0.76, MAT.wood, '#E8845C');
    cDoor.position.set(0.2, 0.48, 0.68);
    const cWin = createFramedWindow(0.32);
    cWin.position.set(-0.42, 0.74, 0.68);
    const cSideWin = createFramedWindow(0.3);
    cSideWin.position.set(0.83, 0.74, 0.02);
    cSideWin.rotation.y = Math.PI / 2;
    cottage.add(cPlinth, cWall, cRoof, cChimney, cDoor, cWin, cSideWin);
    dock.add(cottage);

    // 迎賓小花燈柱（保留溫暖導航燈光）
    const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.35, 6), MAT.darkWood);
    lampPost.position.set(-1.32, 1.38, 0.22);
    const beacon = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), MAT.glowWarm.clone());
    beacon.position.set(-1.32, 2.12, 0.22);
    anim.beaconLights.push(beacon);
    dock.add(lampPost, beacon);

    // 碼頭花叢、灌木、小石頭與多向路標
    const patch = createFlowerPatch(rand, '#F29C7D', true);
    patch.position.set(1.05, 0.72, -0.56);
    const bush = createBushCluster(rand);
    bush.position.set(-1.32, 0.72, -0.2);
    const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.92, 6), MAT.darkWood);
    signPost.position.set(-0.98, 1.16, 0.72);
    const sb1 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.13, 0.05), MAT.plankA);
    sb1.position.set(-0.84, 1.42, 0.72);
    sb1.rotation.y = 0.35;
    const sb2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.13, 0.05), accentMat('#E8845C'));
    sb2.position.set(-1.08, 1.24, 0.72);
    sb2.rotation.y = -0.45;
    dock.add(patch, bush, signPost, sb1, sb2);

    dock.traverse((obj) => {
      if (obj.isMesh && obj !== foam && obj !== shallow) {
        obj.userData.islandId = '__center_dock__';
        islandHitTargets.push(obj);
      }
    });

    scene.add(dock);

    // 迎賓碼頭懸浮標籤（使用統一柔和花朵 SVG 圖示）
    centerDockLabelEl = document.createElement('button');
    centerDockLabelEl.type = 'button';
    centerDockLabelEl.className = 'island-label is-dock';
    const rawDockText = (config.site?.centerDockLabel || '小花老師｜我該去哪裡？').replace(/^🌸\s*/, '');
    centerDockLabelEl.innerHTML = `<span class="label-svg">${LABEL_ICON_SVG.flower}</span>`;
    const txtSpan = document.createElement('span');
    txtSpan.textContent = rawDockText;
    centerDockLabelEl.appendChild(txtSpan);
    centerDockLabelEl.addEventListener('click', (e) => {
      e.stopPropagation();
      onSelectCenterDock?.();
    });
    labelsLayer.appendChild(centerDockLabelEl);
  }

  // =========================================================
  // 六座精緻繪本主題建築（統一屋瓦層次、門框、窗戶、小招牌與動態細節）
  // =========================================================
  function buildLandmark(type, themeColorHex, rand) {
    const group = new THREE.Group();
    const themeMat = accentMat(themeColorHex);
    const darkThemeMat = darkAccentMat(themeColorHex);

    if (type === 'pavilion') {
      // 情緒降溫站：可進入的溫暖雙層屋瓦降溫茶屋（完整木牆、大門玄關、發光窗）+ 石造流水噴泉 + 變色情緒溫度計
      const deck = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.2, 2.02), MAT.plankA);
      deck.position.y = 0.1;
      deck.castShadow = true;
      deck.receiveShadow = true;
      const houseWall = new THREE.Mesh(new THREE.BoxGeometry(2.04, 1.24, 1.7), MAT.cream);
      houseWall.position.y = 0.82;
      houseWall.castShadow = true;
      houseWall.receiveShadow = true;
      // 四角木柱裝飾（保留原繪本茶亭韻味）
      [[-0.98, -0.82], [0.98, -0.82], [-0.98, 0.82], [0.98, 0.82]].forEach(([px, pz]) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.28, 0.14), MAT.wood);
        pillar.position.set(px, 0.84, pz);
        group.add(pillar);
      });
      // 雙層屋瓦感溫暖屋頂
      const roofLower = new THREE.Mesh(new THREE.ConeGeometry(2.05, 0.64, 4), darkThemeMat);
      roofLower.position.y = 1.78;
      roofLower.rotation.y = Math.PI / 4;
      roofLower.scale.set(1.12, 1, 0.96);
      roofLower.castShadow = true;
      const roofUpper = new THREE.Mesh(new THREE.ConeGeometry(1.42, 0.66, 4), themeMat);
      roofUpper.position.y = 2.22;
      roofUpper.rotation.y = Math.PI / 4;
      roofUpper.castShadow = true;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 6, 5), MAT.cream);
      cap.position.y = 2.6;
      const door = createFramedDoor(0.54, 0.84, MAT.wood, themeColorHex);
      door.position.set(0, 0.62, 0.86);
      const winL = createFramedWindow(0.34);
      winL.position.set(-0.62, 0.92, 0.86);
      const winR = createFramedWindow(0.34);
      winR.position.set(0.62, 0.92, 0.86);
      const sign = createMiniSignboard(themeColorHex);
      sign.position.set(1.38, 0, 1.02);
      group.add(deck, houseWall, roofLower, roofUpper, cap, door, winL, winR, sign);

      // 石造流水噴泉
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.24, 8), MAT.stone);
      basin.position.set(-1.55, 0.12, 0.76);
      const water = new THREE.Mesh(
        new THREE.CylinderGeometry(0.52, 0.52, 0.06, 8),
        sharedMat('fountainWater', () => new THREE.MeshStandardMaterial({ color: 0x86d7ea, roughness: 0.2, flatShading: true }))
      );
      water.position.set(-1.55, 0.24, 0.76);
      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 0.48, 6), MAT.stoneDark);
      spout.position.set(-1.55, 0.42, 0.76);
      group.add(basin, water, spout);

      const dropMat = sharedMat('dropMat', () => new THREE.MeshStandardMaterial({ color: 0xc2f1fb, roughness: 0.2, flatShading: true }));
      for (let d = 0; d < 4; d++) {
        const drop = new THREE.Mesh(new THREE.SphereGeometry(0.06, 5, 4), dropMat);
        group.add(drop);
        anim.waterDrops.push({ mesh: drop, origin: new THREE.Vector3(-1.55, 0.66, 0.76), angle: (d / 4) * Math.PI * 2, phase: d * 1.55 });
      }

      // 情緒溫度計
      const thermoGroup = new THREE.Group();
      thermoGroup.position.set(1.56, 0, -0.32);
      const thermoFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.54, 8), MAT.cream);
      thermoFrame.position.y = 0.85;
      thermoFrame.castShadow = true;
      const thermoCoreMat = new THREE.MeshStandardMaterial({ color: 0xe8845c, emissive: 0xe8845c, emissiveIntensity: 0.34, flatShading: true });
      const thermoCore = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.12, 8), thermoCoreMat);
      thermoCore.position.set(0, 0.78, 0.11);
      const thermoBulb = new THREE.Mesh(new THREE.SphereGeometry(0.23, 7, 6), thermoCoreMat);
      thermoBulb.position.y = 0.22;
      thermoGroup.add(thermoFrame, thermoCore, thermoBulb);
      group.add(thermoGroup);
      anim.thermometers.push({ mat: thermoCoreMat, core: thermoCore });

    } else if (type === 'postoffice') {
      // 對話翻譯社：精緻屋瓦郵局 + 門框窗框 + 小招牌 + 開合郵箱 + 飄動信件 + 對話泡泡 + 紙飛機
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 1.94), MAT.stone);
      plinth.position.y = 0.07;
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.38, 1.78), MAT.cream);
      base.position.y = 0.8;
      base.castShadow = true;
      base.receiveShadow = true;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.94, 1.1, 4), themeMat);
      roof.position.y = 2.02;
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.14, 1, 0.98);
      roof.castShadow = true;
      const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.1, 1.98), darkThemeMat);
      roofTrim.position.y = 1.5;
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 0.3), MAT.wood);
      chimney.position.set(0.66, 2.2, -0.34);

      const door = createFramedDoor(0.54, 0.86, MAT.wood, themeColorHex);
      door.position.set(0, 0.56, 0.91);
      const winL = createFramedWindow(0.34);
      winL.position.set(-0.64, 0.92, 0.9);
      const winR = createFramedWindow(0.34);
      winR.position.set(0.64, 0.92, 0.9);
      const sign = createMiniSignboard(themeColorHex);
      sign.position.set(1.36, 0, 0.95);
      group.add(plinth, base, roof, roofTrim, chimney, door, winL, winR, sign);

      // 輕微開合的郵箱
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.66, 6), MAT.darkWood);
      post.position.set(-1.42, 0.33, 0.92);
      const mbox = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.32), accentMat('#E87B64'));
      mbox.position.set(-1.42, 0.72, 0.92);
      mbox.castShadow = true;
      const flapPivot = new THREE.Group();
      flapPivot.position.set(-1.42, 0.59, 1.08);
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.04), MAT.cream);
      flap.position.y = 0.11;
      flapPivot.add(flap);
      group.add(post, mbox, flapPivot);
      anim.mailFlaps.push(flapPivot);

      for (let l = 0; l < 2; l++) {
        const letter = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.19, 0.03), MAT.warmWhite);
        letter.position.set(-1.26 + l * 0.44, 1.36 + l * 0.34, 1.0);
        group.add(letter);
        anim.floatingLetters.push({ mesh: letter, baseY: letter.position.y, phase: l * 2.1 });
      }

      const bCols = ['#DFF1FF', '#FFF1D6'];
      for (let b = 0; b < 2; b++) {
        const bubble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.21 - b * 0.035, 1), accentMat(bCols[b]));
        bubble.scale.set(1.25, 0.86, 0.7);
        bubble.position.set(1.22 + b * 0.34, 1.66 + b * 0.4, 0.45);
        group.add(bubble);
        anim.speechBubbles.push({ mesh: bubble, baseY: bubble.position.y, phase: b * 1.9 });
      }

      const planeGroup = new THREE.Group();
      const planeMesh = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.44, 3), MAT.warmWhite);
      planeMesh.rotation.x = Math.PI / 2;
      planeMesh.scale.set(1.15, 1, 0.35);
      planeGroup.add(planeMesh);
      group.add(planeGroup);
      anim.paperPlanes.push({ group: planeGroup, radius: 1.95, height: 2.75, phase: 0.4 });

    } else if (type === 'lighthouse') {
      // 人際交友港：精緻燈塔旋轉光束 + 小門窗 + 木棧道碼頭 + 兩艘小船 + 海鷗
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 1.06, 0.18, 8), MAT.stone);
      plinth.position.y = 0.09;
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.88, 1.26, 8), MAT.cream);
      lower.position.y = 0.78;
      lower.castShadow = true;
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.6, 0.62, 8), themeMat);
      stripe.position.y = 1.68;
      stripe.castShadow = true;
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.54, 8), MAT.cream);
      upper.position.y = 2.24;
      const gallery = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.54, 0.14, 8), MAT.darkWood);
      gallery.position.y = 2.56;
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.44, 8), MAT.glowWarm.clone());
      lamp.position.y = 2.84;
      anim.beaconLights.push(lamp);

      const beamPivot = new THREE.Group();
      beamPivot.position.y = 2.86;
      const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff0a8, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
      const beam1 = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.7, 8, 1, true), beamMat);
      beam1.rotation.z = Math.PI / 2;
      beam1.position.x = 1.45;
      const beam2 = beam1.clone();
      beam2.rotation.z = -Math.PI / 2;
      beam2.position.x = -1.45;
      beamPivot.add(beam1, beam2);
      anim.rotatingBeams.push(beamPivot);

      const topRoof = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.58, 8), darkThemeMat);
      topRoof.position.y = 3.36;
      topRoof.castShadow = true;
      const roundWin = createFramedWindow(0.26);
      roundWin.position.set(0, 1.7, 0.56);
      const sign = createMiniSignboard(themeColorHex);
      sign.position.set(1.65, 0, 1.05);
      group.add(plinth, lower, stripe, upper, gallery, lamp, beamPivot, topRoof, roundWin, sign);

      // 緊鄰燈塔的「航海工作室小屋」（有明確屋頂、大門、遮雨棚與暖窗，一眼看出可進入！）
      const studioHouse = new THREE.Group();
      studioHouse.position.set(0.92, 0, 0.22);
      const sPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.14, 1.44), MAT.stone);
      sPlinth.position.y = 0.07;
      const sWall = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.08, 1.3), MAT.cream);
      sWall.position.y = 0.66;
      sWall.castShadow = true;
      const sRoof = new THREE.Mesh(new THREE.ConeGeometry(1.36, 0.82, 4), themeMat);
      sRoof.position.y = 1.58;
      sRoof.rotation.y = Math.PI / 4;
      sRoof.castShadow = true;
      const sDoor = createFramedDoor(0.46, 0.76, MAT.wood, themeColorHex);
      sDoor.position.set(0.18, 0.5, 0.66);
      const sWin = createFramedWindow(0.3);
      sWin.position.set(-0.36, 0.76, 0.66);
      studioHouse.add(sPlinth, sWall, sRoof, sDoor, sWin);
      group.add(studioHouse);

      const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.72), MAT.plankA);
      boardwalk.position.set(-1.35, -0.45, 1.85);
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.12, 2.0), MAT.plankB);
      pier.position.set(-1.75, -0.58, 2.75);
      group.add(boardwalk, pier);

      const boatA = createTinySailboat(themeColorHex, 0.84);
      boatA.position.set(-2.65, -0.82, 3.15);
      boatA.rotation.y = 0.72;
      const boatB = createTinySailboat('#72A7CC', 0.76);
      boatB.position.set(-0.78, -0.82, 3.62);
      boatB.rotation.y = -0.85;
      group.add(boatA, boatB);
      anim.boats.push({ mesh: boatA, baseY: boatA.position.y, phase: 0.4 });
      anim.boats.push({ mesh: boatB, baseY: boatB.position.y, phase: 2.1 });

      for (let g = 0; g < 2; g++) {
        const gull = createSeagull(g * Math.PI);
        group.add(gull.group);
        anim.seagulls.push({ ...gull, radius: 1.85 + g * 0.45, height: 3.65 + g * 0.4 });
      }

    } else if (type === 'greenhouse') {
      // 家長能量站：暖光玻璃花房（附木框架與門窗）+ 躺椅 + 茶桌熱氣 + 庭院小燈 + 小招牌
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 1.84), MAT.stone);
      plinth.position.y = 0.07;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(2.04, 1.08, 1.68), MAT.cream);
      wall.position.y = 0.66;
      wall.castShadow = true;
      const glassMat = sharedMat('ghGlass', () => new THREE.MeshStandardMaterial({
        color: 0xffebd2,
        emissive: 0xffbe82,
        emissiveIntensity: 0.36,
        roughness: 0.24,
        transparent: true,
        opacity: 0.88,
        flatShading: true
      }));
      const roofPrism = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 2.08, 3), glassMat);
      roofPrism.rotation.z = Math.PI / 2;
      roofPrism.rotation.x = Math.PI / 2;
      roofPrism.position.y = 1.64;
      roofPrism.scale.set(1.02, 1, 0.72);
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.13, 0.16), themeMat);
      ridge.position.y = 2.26;
      const door = createFramedDoor(0.54, 0.84, themeMat, themeColorHex);
      door.position.set(0, 0.56, 0.86);
      const winL = createFramedWindow(0.32);
      winL.position.set(-0.62, 0.78, 0.85);
      const winR = createFramedWindow(0.32);
      winR.position.set(0.62, 0.78, 0.85);
      const sign = createMiniSignboard(themeColorHex);
      sign.position.set(-1.35, 0, -0.45);
      group.add(plinth, wall, roofPrism, ridge, door, winL, winR, sign);

      const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.06, 6), MAT.darkWood);
      lampPost.position.set(1.38, 0.53, 0.75);
      const lampGlobe = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 0), MAT.glowWarm.clone());
      lampGlobe.position.set(1.38, 1.12, 0.75);
      anim.beaconLights.push(lampGlobe);
      group.add(lampPost, lampGlobe);

      const chairBase = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.09, 1.02), MAT.plankA);
      chairBase.position.set(1.48, 0.28, -0.25);
      chairBase.rotation.y = -0.35;
      const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.44, 0.09), themeMat);
      chairBack.position.set(1.62, 0.48, -0.68);
      chairBack.rotation.y = -0.35;
      chairBack.rotation.x = -0.45;
      group.add(chairBase, chairBack);

      const table = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.08, 8), MAT.plankA);
      table.position.set(-1.42, 0.42, 0.78);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.42, 6), MAT.darkWood);
      leg.position.set(-1.42, 0.21, 0.78);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.24, 6), MAT.darkWood);
      pole.position.set(-1.42, 0.86, 0.78);
      const umbrella = new THREE.Mesh(new THREE.ConeGeometry(0.74, 0.34, 8), themeMat);
      umbrella.position.set(-1.42, 1.48, 0.78);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.1, 6), MAT.cream);
      cup.position.set(-1.26, 0.51, 0.88);
      group.add(table, leg, pole, umbrella, cup);

      const steamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.42, depthWrite: false });
      for (let s = 0; s < 3; s++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.06, 5, 4), steamMat.clone());
        group.add(puff);
        anim.steamPuffs.push({ mesh: puff, origin: new THREE.Vector3(-1.26, 0.58, 0.88), phase: s * 2.1 });
      }

    } else if (type === 'mountain') {
      // 勇氣挑戰島：高低層次山丘 + 蜿蜒木造階梯 + 精緻登山小屋（門窗屋簷）+ 飄動旗幟 + 光點 + 蝴蝶
      const hillMat1 = sharedMat('mHill1', () => new THREE.MeshStandardMaterial({ color: 0x87bc7a, roughness: 0.88, flatShading: true }));
      const hillMat2 = sharedMat('mHill2', () => new THREE.MeshStandardMaterial({ color: 0x77ab6d, roughness: 0.88, flatShading: true }));

      const terrace1 = new THREE.Mesh(new THREE.CylinderGeometry(1.74, 2.24, 0.72, 10), hillMat1);
      terrace1.position.set(-0.2, 0.36, -0.35);
      terrace1.castShadow = true;
      terrace1.receiveShadow = true;
      const terrace2 = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.5, 0.82, 9), hillMat2);
      terrace2.position.set(-0.45, 1.08, -0.62);
      terrace2.castShadow = true;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(1.12, 1.14, 8), hillMat1);
      peak.position.set(-0.45, 2.0, -0.62);
      peak.castShadow = true;
      group.add(terrace1, terrace2, peak);

      const stepCount = 9;
      for (let s = 0; s < stepCount; s++) {
        const u = s / (stepCount - 1);
        const angle = 0.75 - u * 2.5;
        const r = 1.94 - u * 1.32;
        const sx = -0.35 + Math.cos(angle) * r;
        const sz = -0.5 + Math.sin(angle) * r;
        const sy = 0.14 + u * 2.12;
        const step = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.25), MAT.plankA);
        step.position.set(sx, sy, sz);
        step.rotation.y = -angle;
        step.castShadow = true;
        group.add(step);

        if (s % 2 === 0) {
          const lightMat = new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffd166, emissiveIntensity: 0.38, flatShading: true });
          const guideDot = new THREE.Mesh(new THREE.SphereGeometry(0.072, 5, 4), lightMat);
          guideDot.position.set(sx + 0.22, sy + 0.17, sz);
          group.add(guideDot);
          anim.trailLights.push({ mat: lightMat, phase: s * 0.7 });
        }
      }

      // 放大並移至前方的「勇氣登山小木屋」（清晰大門、遮雨棚、木階梯與暖窗，一眼看出可走進去！）
      const cabin = new THREE.Group();
      cabin.position.set(0.92, 0.02, 0.58);
      cabin.rotation.y = -0.22;
      const cPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.14, 1.48), MAT.stone);
      cPlinth.position.y = 0.07;
      const cBody = new THREE.Mesh(new THREE.BoxGeometry(1.58, 1.12, 1.32), MAT.wood);
      cBody.position.y = 0.68;
      cBody.castShadow = true;
      cBody.receiveShadow = true;
      const cRoof = new THREE.Mesh(new THREE.ConeGeometry(1.48, 0.92, 4), accentMat('#E59E5B'));
      cRoof.position.y = 1.66;
      cRoof.rotation.y = Math.PI / 4;
      cRoof.scale.set(1.1, 1, 0.94);
      cRoof.castShadow = true;
      const cWin = createFramedWindow(0.32);
      cWin.position.set(-0.38, 0.78, 0.67);
      const cDoor = createFramedDoor(0.48, 0.78, MAT.darkWood, themeColorHex);
      cDoor.position.set(0.24, 0.52, 0.67);
      cabin.add(cPlinth, cBody, cRoof, cWin, cDoor);
      const sign = createMiniSignboard(themeColorHex);
      sign.position.set(-0.25, 0, 1.65);
      group.add(cabin, sign);

      const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.04, 5), MAT.cream);
      flagPole.position.set(-0.45, 2.94, -0.62);
      const flagMesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.34, 0.04), accentMat('#F4A261'));
      flagMesh.position.set(-0.14, 3.26, -0.62);
      group.add(flagPole, flagMesh);
      anim.wavingFlags.push({ mesh: flagMesh, baseX: flagMesh.position.x });

      const bfly = new THREE.Group();
      const wingMat = accentMat('#FFE07D');
      const lw = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.12), wingMat);
      lw.position.x = -0.08;
      const rw = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.12), wingMat);
      rw.position.x = 0.08;
      bfly.add(lw, rw);
      group.add(bfly);
      anim.butterflies.push({ group: bfly, lw, rw, center: new THREE.Vector3(0.4, 2.2, 0.3), phase: 0.8 });

    } else if (type === 'lakeside') {
      // 安心陪伴灣：日間柔亮湖畔木屋（門窗屋簷）+ 池塘漣漪 + 小木橋 + 月亮微光星星 + 薰衣草風車 + 小招牌
      const pond = new THREE.Mesh(
        new THREE.CylinderGeometry(1.16, 1.16, 0.08, 12),
        sharedMat('pondWater', () => new THREE.MeshStandardMaterial({ color: 0x8cd7ea, roughness: 0.2, metalness: 0.08, flatShading: true }))
      );
      pond.position.set(-0.78, 0.06, 0.65);
      pond.scale.set(1.18, 1, 0.85);
      const pondRim = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.06, 5, 14).rotateX(Math.PI / 2), MAT.stone);
      pondRim.position.set(-0.78, 0.08, 0.65);
      pondRim.scale.set(1.18, 0.85, 1);
      const ripple = new THREE.Mesh(
        new THREE.RingGeometry(0.28, 0.35, 16).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false })
      );
      ripple.position.set(-0.78, 0.12, 0.65);
      anim.pondRipples.push({ mesh: ripple, phase: 0 });
      const miniBridge = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.09, 0.48), MAT.plankA);
      miniBridge.position.set(-0.78, 0.24, 0.65);
      miniBridge.rotation.y = 0.35;
      miniBridge.castShadow = true;
      group.add(pond, pondRim, ripple, miniBridge);

      const house = new THREE.Group();
      house.position.set(0.68, 0, -0.62);
      const hPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.12, 1.48), MAT.stone);
      hPlinth.position.y = 0.06;
      const hBody = new THREE.Mesh(new THREE.BoxGeometry(1.52, 1.04, 1.34), MAT.cream);
      hBody.position.y = 0.62;
      hBody.castShadow = true;
      const hRoof = new THREE.Mesh(new THREE.ConeGeometry(1.42, 0.9, 4), themeMat);
      hRoof.position.y = 1.56;
      hRoof.rotation.y = Math.PI / 4;
      hRoof.castShadow = true;
      const hDoor = createFramedDoor(0.46, 0.76, MAT.wood, themeColorHex);
      hDoor.position.set(0.2, 0.5, 0.69);
      const hWin = createFramedWindow(0.28);
      hWin.position.set(-0.4, 0.72, 0.68);
      house.add(hPlinth, hBody, hRoof, hDoor, hWin);
      const sign = createMiniSignboard(themeColorHex);
      sign.position.set(0.2, 0, 1.15);
      group.add(house, sign);

      const moonArch = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.11, 6, 12, Math.PI * 1.28),
        sharedMat('moonMat', () => new THREE.MeshStandardMaterial({ color: 0xffe89e, emissive: 0xffd670, emissiveIntensity: 0.26, flatShading: true }))
      );
      moonArch.position.set(-1.35, 1.25, -0.72);
      moonArch.rotation.z = 0.6;
      moonArch.castShadow = true;
      group.add(moonArch);

      const starPositions = [[-1.78, 1.85, -0.52], [-0.95, 2.02, -0.65], [-1.35, 1.52, -0.2]];
      starPositions.forEach((sp, idx) => {
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.105, 0), MAT.glowWarm.clone());
        star.position.set(sp[0], sp[1], sp[2]);
        group.add(star);
        anim.twinkleStars.push({ mesh: star, phase: idx * 1.8 });
      });

      const wmBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 1.38, 7), MAT.cream);
      wmBase.position.set(1.52, 0.7, 0.52);
      wmBase.castShadow = true;
      const wmCap = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.34, 7), themeMat);
      wmCap.position.set(1.52, 1.54, 0.52);
      const wheel = new THREE.Group();
      wheel.position.set(1.52, 1.18, 0.8);
      for (let b = 0; b < 4; b++) {
        const pivot = new THREE.Group();
        pivot.rotation.z = (b * Math.PI) / 2;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.54, 0.04), b % 2 === 0 ? accentMat('#D8CEF5') : MAT.cream);
        blade.position.y = 0.27;
        pivot.add(blade);
        wheel.add(pivot);
      }
      group.add(wmBase, wmCap, wheel);
      anim.pinwheels.push(wheel);
    }

    return group;
  }

  function buildIsland(islandData) {
    const rand = createSeededRandom(islandData.id || islandData.name);
    const radius = Number(islandData.radius) || 4.0;
    const posX = Number(islandData.position?.x) || 0;
    const posZ = Number(islandData.position?.z) || 0;
    const phaseA = rand() * Math.PI * 2;
    const phaseB = rand() * Math.PI * 2;

    const root = new THREE.Group();
    root.position.set(posX, 0, posZ);

    const facingYaw = Math.atan2(-posX * 0.22, 16);
    const contentGroup = new THREE.Group();
    contentGroup.rotation.y = facingYaw;
    root.add(contentGroup);

    // 1) 淺海雙層漸層光環 + 岸邊浪花
    const shallowOuter = new THREE.Mesh(new THREE.CircleGeometry(radius * 1.56, 26).rotateX(-Math.PI / 2), MAT.shallowWater);
    shallowOuter.position.y = 0.01;
    const shallowInner = new THREE.Mesh(new THREE.CircleGeometry(radius * 1.32, 24).rotateX(-Math.PI / 2), MAT.innerLagoon);
    shallowInner.position.y = 0.03;
    const foamMesh = new THREE.Mesh(
      new THREE.RingGeometry(radius * 1.09, radius * 1.26, 26).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.48, depthWrite: false })
    );
    foamMesh.position.y = 0.06;
    root.add(shallowOuter, shallowInner, foamMesh);
    anim.foamRings.push({ mesh: foamMesh, phase: rand() * Math.PI * 2 });

    // 2) 不規則自然海岸米白沙灘
    const sandMat = sharedMat(`sand_${islandData.sandColor}`, () => new THREE.MeshStandardMaterial({
      color: islandData.sandColor || '#F6E9CE',
      roughness: 0.9,
      flatShading: true
    }));
    const sandMesh = new THREE.Mesh(
      sculptOrganicCoast(new THREE.CylinderGeometry(radius * 0.97, radius * 1.2, 1.24, 15, 1), rand, 0.1, 0.055, phaseA, phaseB),
      sandMat
    );
    sandMesh.position.y = 0.02;
    sandMesh.receiveShadow = true;
    sandMesh.castShadow = true;
    contentGroup.add(sandMesh);

    // 3) 沙灘與草地之間的柔和過渡層
    const transColor = new THREE.Color(islandData.sandColor || '#F6E9CE').lerp(new THREE.Color(islandData.grassColor || '#8FBE84'), 0.48);
    const transMesh = new THREE.Mesh(
      sculptOrganicCoast(new THREE.CylinderGeometry(radius * 0.84, radius * 0.93, 0.28, 14, 1), rand, 0.09, 0.045, phaseA, phaseB),
      sharedMat(`trans_${islandData.id}`, () => new THREE.MeshStandardMaterial({ color: transColor, roughness: 0.9, flatShading: true }))
    );
    transMesh.position.y = 0.68;
    transMesh.receiveShadow = true;
    contentGroup.add(transMesh);

    // 4) 富有層次的主草地與副緩坡
    const grassMat = sharedMat(`grass_${islandData.grassColor}`, () => new THREE.MeshStandardMaterial({
      color: islandData.grassColor || '#8FBE84',
      roughness: 0.88,
      flatShading: true
    }));
    const grassMesh = new THREE.Mesh(
      sculptOrganicCoast(new THREE.CylinderGeometry(radius * 0.74, radius * 0.84, 0.44, 14, 1), rand, 0.085, 0.04, phaseA, phaseB),
      grassMat
    );
    grassMesh.position.y = 0.92;
    grassMesh.receiveShadow = true;
    grassMesh.castShadow = true;
    contentGroup.add(grassMesh);

    // 選取柔光環
    const selectionRing = new THREE.Mesh(
      new THREE.RingGeometry(radius * 1.28, radius * 1.45, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(islandData.themeColor || '#E8845C'), transparent: true, opacity: 0, depthWrite: false })
    );
    selectionRing.position.y = 0.1;
    root.add(selectionRing);

    // 5) 島上特色建築
    const landmarkPos = new THREE.Vector3(-0.15, 1.12, -0.45);
    const landmark = buildLandmark(islandData.buildingType, islandData.themeColor, rand);
    landmark.position.copy(landmarkPos);
    contentGroup.add(landmark);

    // 6) 自然石板步道 + 小花老師觀景停靠點（到達後自然面向主要建築與鏡頭）
    const landingLocal = new THREE.Vector3(1.15, 1.15, 1.62);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.54, 0.07, 8), MAT.pathStone);
    pad.position.set(landingLocal.x, 1.13, landingLocal.z);
    pad.receiveShadow = true;
    contentGroup.add(pad);

    // 從建築門前延伸至小花老師停靠點的可愛自然石板步道
    for (let s = 1; s <= 3; s++) {
      const u = s / 4;
      const sx = THREE.MathUtils.lerp(0.0, landingLocal.x, u) + Math.sin(u * Math.PI) * 0.18;
      const sz = THREE.MathUtils.lerp(0.58, landingLocal.z, u);
      const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.05, 7), MAT.pathStone);
      stone.position.set(sx, 1.13, sz);
      stone.scale.set(1.15, 1, 0.85);
      stone.rotation.y = rand() * Math.PI;
      stone.receiveShadow = true;
      contentGroup.add(stone);
    }

    // 7) 高低錯落樹木、灌木、小石頭與花叢
    const isLavender = islandData.buildingType === 'lakeside';
    const isMountain = islandData.buildingType === 'mountain';
    const treeTint = isLavender ? [0x89ba99, 0xa89fd6, 0x99c2a4] : null;
    const treeAnchors = [
      { x: -radius * 0.56, z: -radius * 0.24, style: isMountain ? 'pine' : 'round', scale: 1.05 },
      { x: radius * 0.5, z: -radius * 0.32, style: 'pine', scale: 0.92 },
      { x: radius * 0.54, z: radius * 0.08, style: isMountain ? 'pine' : 'round', scale: 0.78 }
    ];
    treeAnchors.forEach((pt) => {
      const tree = createLowPolyTree(rand, pt.style, treeTint);
      tree.scale.setScalar(pt.scale + rand() * 0.16);
      tree.position.set(pt.x, 1.11, pt.z);
      contentGroup.add(tree);
    });

    if (quality.extraProps) {
      const bush1 = createBushCluster(rand);
      bush1.position.set(-radius * 0.44, 1.12, -radius * 0.52);
      const bush2 = createBushCluster(rand);
      bush2.position.set(radius * 0.38, 1.12, radius * 0.34);
      const rocks = createRockCluster(rand);
      rocks.position.set(-radius * 0.62, 0.96, radius * 0.28);
      contentGroup.add(bush1, bush2, rocks);
    }

    const flowerCount = islandData.buildingType === 'greenhouse' || isLavender ? 4 : 3;
    for (let f = 0; f < flowerCount; f++) {
      const a = 0.55 + f * 1.55 + rand() * 0.3;
      const d = radius * (0.43 + rand() * 0.16);
      const fx = Math.cos(a) * d;
      const fz = Math.sin(a) * d;
      if (Math.hypot(fx - landingLocal.x, fz - landingLocal.z) < 0.85) continue;
      const patch = createFlowerPatch(rand, islandData.themeColor || '#E8845C', islandData.buildingType === 'greenhouse');
      patch.position.set(fx, 1.12, fz);
      contentGroup.add(patch);
    }

    root.traverse((obj) => {
      if (obj.isMesh && obj !== foamMesh && obj !== selectionRing && obj !== shallowOuter && obj !== shallowInner) {
        obj.userData.islandId = islandData.id;
        islandHitTargets.push(obj);
      }
    });

    scene.add(root);
    root.updateMatrixWorld(true);

    const landingWorld = landingLocal.clone();
    contentGroup.localToWorld(landingWorld);
    const landmarkWorld = landmarkPos.clone();
    contentGroup.localToWorld(landmarkWorld);
    const frontDir = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), facingYaw);

    // 到達該島時，小花老師自然微微轉向主要建築（略朝前方方便家長看清她的可愛表情）
    const toBuildingYaw = Math.atan2(landmarkWorld.x - landingWorld.x, landmarkWorld.z - landingWorld.z);
    const teacherArrivalYaw = lerpAngle(toBuildingYaw, facingYaw, 0.32);

    // 懸浮島嶼標籤（統一風格原創 SVG 圖示）
    const labelEl = document.createElement('button');
    labelEl.type = 'button';
    labelEl.className = 'island-label';
    labelEl.style.setProperty('--label-color', islandData.themeColor || '#E8845C');
    const iconWrap = document.createElement('span');
    iconWrap.className = 'label-svg';
    iconWrap.innerHTML = LABEL_ICON_SVG[islandData.id] || LABEL_ICON_SVG.flower;
    const txt = document.createElement('span');
    txt.textContent = islandData.name;
    labelEl.append(iconWrap, txt);
    labelEl.addEventListener('click', (e) => {
      e.stopPropagation();
      onSelectIsland?.(islandData.id);
    });
    labelsLayer.appendChild(labelEl);

    islandVisuals.set(islandData.id, {
      data: islandData,
      root,
      contentGroup,
      selectionRing,
      landingWorld,
      landmarkWorld,
      frontDir,
      facingYaw,
      teacherArrivalYaw,
      radius,
      labelEl,
      labelAnchor: new THREE.Vector3(posX, 4.45, posZ)
    });
  }

  // =========================================================
  // 精緻木造拱橋（木板、底樑、雙層護欄、橋墩水波環與暖燈）
  // =========================================================
  function buildWoodenArchBridge(islandData) {
    const ix = Number(islandData.position?.x) || 0;
    const iz = Number(islandData.position?.z) || 0;
    const islandR = Number(islandData.radius) || 4.0;
    const dist = Math.hypot(ix, iz);

    const rStart = 1.98;
    const rEnd = dist - islandR * 0.88;
    const span = rEnd - rStart;
    if (span < 1.2) return;

    const bridgeGroup = new THREE.Group();
    const dirX = ix / dist;
    const dirZ = iz / dist;
    const yaw = Math.atan2(dirX, dirZ);

    const lanternMat = MAT.glowWarm.clone();
    const capMat = accentMat(islandData.themeColor);

    const bridgeWidth = 1.04;
    const plankCount = Math.max(9, Math.round(span * 1.9));
    const plankDepth = (span / plankCount) * 0.82;
    const archPeak = Math.min(1.06, 0.56 + span * 0.048);
    const baseDeckY = 0.56;

    function archY(u) {
      return baseDeckY + Math.sin(u * Math.PI) * archPeak;
    }

    function samplePoint(u) {
      const d = rStart + u * span;
      return new THREE.Vector3(dirX * d, archY(u) + 0.08, dirZ * d);
    }

    for (let i = 0; i <= plankCount; i++) {
      const u = i / plankCount;
      const d = rStart + u * span;
      const y = archY(u);
      const uNext = Math.min(1, u + 0.02);
      const uPrev = Math.max(0, u - 0.02);
      const slope = (archY(uNext) - archY(uPrev)) / ((uNext - uPrev) * span);

      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(bridgeWidth, 0.09, plankDepth),
        i % 2 === 0 ? MAT.plankA : MAT.plankB
      );
      plank.position.set(dirX * d, y, dirZ * d);
      plank.rotation.order = 'YXZ';
      plank.rotation.y = yaw;
      plank.rotation.x = -Math.atan(slope);
      plank.castShadow = quality.castBridgeShadow;
      plank.receiveShadow = true;
      bridgeGroup.add(plank);
    }

    const postCount = Math.max(4, Math.round(span * 0.75));
    const perpX = Math.cos(yaw);
    const perpZ = -Math.sin(yaw);
    const railHalfW = bridgeWidth * 0.48;
    const leftTop = [], rightTop = [], leftMid = [], rightMid = [];

    for (let p = 0; p <= postCount; p++) {
      const u = p / postCount;
      const d = rStart + u * span;
      const y = archY(u);
      const cx = dirX * d;
      const cz = dirZ * d;

      for (const side of [-1, 1]) {
        const px = cx + perpX * railHalfW * side;
        const pz = cz + perpZ * railHalfW * side;

        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.56, 6), MAT.darkWood);
        post.position.set(px, y + 0.28, pz);
        bridgeGroup.add(post);

        if (p === 0 || p === postCount || p % 2 === 0) {
          const pilingH = y + 0.76;
          const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.078, pilingH, 6), MAT.darkWood);
          piling.position.set(px, y - pilingH * 0.5, pz);
          bridgeGroup.add(piling);
        }

        if (p === Math.floor(postCount / 2)) {
          const bulb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), lanternMat);
          bulb.position.set(px, y + 0.62, pz);
          const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.12, 6), capMat);
          cap.position.set(px, y + 0.74, pz);
          bridgeGroup.add(bulb, cap);
        }

        const topPt = new THREE.Vector3(px, y + 0.48, pz);
        const midPt = new THREE.Vector3(px, y + 0.26, pz);
        if (side === -1) { leftTop.push(topPt); leftMid.push(midPt); }
        else { rightTop.push(topPt); rightMid.push(midPt); }
      }
    }

    function addRails(pts, radius) {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, a.distanceTo(b), 5), MAT.darkWood);
        rail.position.copy(a).add(b).multiplyScalar(0.5);
        rail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
        bridgeGroup.add(rail);
      }
    }
    addRails(leftTop, 0.036);
    addRails(rightTop, 0.036);
    if (quality.extraProps) {
      addRails(leftMid, 0.022);
      addRails(rightMid, 0.022);
    }

    scene.add(bridgeGroup);
    bridgeMap.set(islandData.id, { group: bridgeGroup, lanternMat, samplePoint });
  }

  // =========================================================
  // 海上浮標、條件式凸顯航道與少量漂浮裝飾小船
  // =========================================================
  function makeRouteKey(a, b) {
    return a < b ? `${a}|${b}` : `${b}|${a}`;
  }

  function buildSeaLanesAndDecor(islands) {
    if (islands.length < 2) return;
    const sorted = [...islands].sort((a, b) =>
      Math.atan2(a.position?.z || 0, a.position?.x || 0) - Math.atan2(b.position?.z || 0, b.position?.x || 0)
    );

    const pairSet = new Set();
    const pairs = [];
    for (let i = 0; i < sorted.length; i++) {
      const a = sorted[i], b = sorted[(i + 1) % sorted.length];
      const key = makeRouteKey(a.id, b.id);
      if (!pairSet.has(key)) { pairSet.add(key); pairs.push({ a, b, isRing: true }); }
    }
    islands.forEach((a) => {
      (a.recommendedRoutes || []).forEach((tid) => {
        const b = islands.find((item) => item.id === tid);
        if (!b || a.id === b.id) return;
        const key = makeRouteKey(a.id, b.id);
        if (!pairSet.has(key)) { pairSet.add(key); pairs.push({ a, b, isRing: false }); }
      });
    });

    pairs.forEach(({ a, b, isRing }, idx) => {
      const ax = Number(a.position?.x) || 0, az = Number(a.position?.z) || 0;
      const bx = Number(b.position?.x) || 0, bz = Number(b.position?.z) || 0;
      const key = makeRouteKey(a.id, b.id);
      const markers = [];
      const count = isRing ? 5 : 7;

      for (let s = 1; s < count; s++) {
        const u = s / count;
        const bend = isRing ? 1.09 : 1.0 + Math.sin(u * Math.PI) * 0.22;
        const px = THREE.MathUtils.lerp(ax, bx, u) * bend;
        const pz = THREE.MathUtils.lerp(az, bz, u) * bend;
        if (Math.hypot(px, pz) < 3.6) continue;
        if (Math.hypot(px - ax, pz - az) < (a.radius || 4) + 1.1) continue;
        if (Math.hypot(px - bx, pz - bz) < (b.radius || 4) + 1.1) continue;

        const mat = new THREE.MeshStandardMaterial({
          color: isRing ? 0xfff6e5 : new THREE.Color(a.themeColor || '#E8845C'),
          emissive: new THREE.Color(a.themeColor || '#FFE29A'),
          emissiveIntensity: 0.08,
          transparent: true,
          opacity: isRing ? 0.42 : 0.0,
          flatShading: true
        });
        const buoy = new THREE.Mesh(
          isRing ? new THREE.CylinderGeometry(0.13, 0.17, 0.24, 6) : new THREE.SphereGeometry(0.15, 6, 5),
          mat
        );
        buoy.position.set(px, 0.08, pz);
        scene.add(buoy);
        markers.push({ mesh: buoy, mat, isRing });
        anim.boats.push({ mesh: buoy, baseY: 0.08, phase: idx * 1.1 + s * 0.65 });
      }
      seaLaneMap.set(key, { aId: a.id, bId: b.id, isRing, markers });
    });

    // 少量漂浮海上繪本裝飾小船（不遮擋主航道）
    if (quality.extraProps) {
      const decorBoat1 = createTinySailboat('#E8845C', 0.85);
      decorBoat1.position.set(0.2, 0.04, -18.2);
      decorBoat1.rotation.y = 0.6;
      const decorBoat2 = createTinySailboat('#A99BD8', 0.78);
      decorBoat2.position.set(-18.5, 0.04, 10.5);
      decorBoat2.rotation.y = -0.8;
      scene.add(decorBoat1, decorBoat2);
      anim.boats.push({ mesh: decorBoat1, baseY: 0.04, phase: 0.3 });
      anim.boats.push({ mesh: decorBoat2, baseY: 0.04, phase: 2.4 });
    }
  }

  function updateRouteHighlights(activeIslandId, extraTargetIds = []) {
    engineState.activeIslandId = activeIslandId;
    const relatedSet = new Set(extraTargetIds);
    if (activeIslandId) {
      const visual = islandVisuals.get(activeIslandId);
      (visual?.data.recommendedRoutes || []).forEach((id) => relatedSet.add(id));
    }

    bridgeMap.forEach((b, id) => {
      b.lanternMat.emissiveIntensity = id === activeIslandId ? 0.95 : 0.36;
    });

    seaLaneMap.forEach((lane) => {
      const connected = activeIslandId && (
        (lane.aId === activeIslandId && relatedSet.has(lane.bId)) ||
        (lane.bId === activeIslandId && relatedSet.has(lane.aId))
      );
      lane.markers.forEach(({ mat, isRing }) => {
        if (!activeIslandId) {
          mat.opacity = isRing ? 0.42 : 0.0;
          mat.emissiveIntensity = 0.08;
        } else if (connected) {
          mat.opacity = 0.92;
          mat.emissiveIntensity = 0.52;
        } else {
          mat.opacity = isRing ? 0.14 : 0.0;
          mat.emissiveIntensity = 0.02;
        }
      });
    });
  }

  // =========================================================
  // 小花老師 IP（保留既有髮型、服裝、五官與配色，新增自然節制動態與對話氣泡）
  // =========================================================
  const teacher = {
    root: new THREE.Group(),
    bodyPivot: new THREE.Group(),
    headGroup: new THREE.Group(),
    leftArm: null,
    rightArm: null,
    flowerClip: null,
    shadowCircle: null,
    sailBoat: null,
    badgeEl: null,
    speechEl: null,
    speechHideAt: 0,
    isMoving: false,
    moveMode: 'bridge',
    waypoints: [],
    elapsed: 0,
    duration: 1.35,
    arrivalYaw: 0.12,
    accentColor: '#FFD98E',
    // 節制自然待機：偶爾揮手與輕微轉頭
    nextWaveAt: 3.5,
    waveTimer: 0
  };

  function buildTeacherXiaohua(guideName = '小花老師') {
    const root = teacher.root;
    const bodyPivot = teacher.bodyPivot;
    root.add(bodyPivot);

    const skinMat = sharedMat('tSkin', () => new THREE.MeshStandardMaterial({ color: 0xffe0c4, roughness: 0.78, flatShading: true }));
    const hairMat = sharedMat('tHair', () => new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.85, flatShading: true }));
    const dressMat = sharedMat('tDress', () => new THREE.MeshStandardMaterial({ color: 0xee8a72, roughness: 0.78, flatShading: true }));
    const apronMat = MAT.cream;
    const shoeMat = sharedMat('tShoe', () => new THREE.MeshStandardMaterial({ color: 0x7a543e, roughness: 0.85, flatShading: true }));
    const eyeMat = sharedMat('tEye', () => new THREE.MeshStandardMaterial({ color: 0x2f2520, roughness: 0.3 }));
    const blushMat = sharedMat('tBlush', () => new THREE.MeshStandardMaterial({ color: 0xf7a2a2, roughness: 0.8 }));

    teacher.shadowCircle = new THREE.Mesh(
      new THREE.CircleGeometry(0.45, 14).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x3b2d22, transparent: true, opacity: 0.22, depthWrite: false })
    );
    teacher.shadowCircle.position.y = 0.02;
    root.add(teacher.shadowCircle);

    teacher.sailBoat = createTinySailboat('#E8845C', 0.95);
    teacher.sailBoat.position.y = -0.15;
    teacher.sailBoat.visible = false;
    root.add(teacher.sailBoat);

    for (const sx of [-0.14, 0.14]) {
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.24), shoeMat);
      shoe.position.set(sx, 0.07, 0.03);
      shoe.castShadow = true;
      bodyPivot.add(shoe);
    }

    const dress = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 0.62, 8), dressMat);
    dress.position.y = 0.44;
    dress.castShadow = true;
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.12), apronMat);
    apron.position.set(0, 0.4, 0.22);
    bodyPivot.add(dress, apron);

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.3, 0.64, 0);
    const lam = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.36, 6), dressMat);
    lam.position.y = -0.14;
    lam.rotation.z = 0.22;
    const lh = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 5), skinMat);
    lh.position.set(-0.05, -0.32, 0);
    leftArm.add(lam, lh);
    bodyPivot.add(leftArm);
    teacher.leftArm = leftArm;

    const rightArm = new THREE.Group();
    rightArm.position.set(0.3, 0.64, 0);
    const ram = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.36, 6), dressMat);
    ram.position.y = -0.14;
    ram.rotation.z = -0.22;
    const rh = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 5), skinMat);
    rh.position.set(0.05, -0.32, 0);
    const miniBook = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.05), accentMat('#F7CF74'));
    miniBook.position.set(0.09, -0.3, 0.1);
    miniBook.rotation.y = -0.35;
    rightArm.add(ram, rh, miniBook);
    bodyPivot.add(rightArm);
    teacher.rightArm = rightArm;

    const headGroup = teacher.headGroup;
    headGroup.position.y = 1.04;
    bodyPivot.add(headGroup);

    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.37, 2), skinMat);
    head.castShadow = true;
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.395, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
    hairCap.position.y = 0.03;
    hairCap.rotation.x = -0.16;
    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.37, 8, 6), hairMat);
    hairBack.position.set(0, -0.05, -0.12);
    hairBack.scale.set(1.04, 0.92, 0.85);
    const bun = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 1), hairMat);
    bun.position.set(0.24, 0.33, -0.05);
    headGroup.add(head, hairCap, hairBack, bun);

    const flowerClip = new THREE.Group();
    flowerClip.position.set(0.28, 0.36, 0.12);
    flowerClip.rotation.set(0.2, 0.35, -0.2);
    const petalMat = accentMat('#FFC6D0');
    const centerMat = accentMat('#FFE066');
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 5), petalMat);
      petal.position.set(Math.cos(a) * 0.085, Math.sin(a) * 0.085, 0);
      petal.scale.set(1, 1, 0.55);
      flowerClip.add(petal);
    }
    const center = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), centerMat);
    center.position.z = 0.025;
    flowerClip.add(center);
    headGroup.add(flowerClip);
    teacher.flowerClip = flowerClip;

    for (const sx of [-0.13, 0.13]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 5), eyeMat);
      eye.position.set(sx, 0.02, 0.33);
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), blushMat);
      cheek.position.set(sx * 1.55, -0.06, 0.3);
      cheek.scale.set(1.2, 0.72, 0.4);
      headGroup.add(eye, cheek);
    }

    const badgeEl = document.createElement('div');
    badgeEl.className = 'teacher-badge';
    badgeEl.innerHTML = `<span class="label-svg">${LABEL_ICON_SVG.flower}</span>`;
    const bTxt = document.createElement('span');
    bTxt.textContent = guideName;
    badgeEl.appendChild(bTxt);
    labelsLayer.appendChild(badgeEl);
    teacher.badgeEl = badgeEl;

    // 選取情境時出現的小花老師輕柔引導對話氣泡
    const speechEl = document.createElement('div');
    speechEl.className = 'teacher-speech-bubble';
    labelsLayer.appendChild(speechEl);
    teacher.speechEl = speechEl;

    root.position.copy(centerDockPos);
    scene.add(root);
  }

  function showTeacherSpeech(text, durationMs = 5200) {
    if (!teacher.speechEl) return;
    if (!text) {
      teacher.speechHideAt = 0;
      teacher.speechEl.classList.remove('is-visible');
      return;
    }
    teacher.speechEl.textContent = text;
    teacher.speechEl.classList.add('is-visible');
    teacher.speechHideAt = performance.now() + durationMs;
    // 說話時輕輕揮一次手
    if (!engineState.reducedMotion && !teacher.isMoving) {
      teacher.waveTimer = 1.8;
    }
  }

  function samplePolyline(points, t) {
    if (!points.length) return new THREE.Vector3();
    if (points.length === 1 || t <= 0) return points[0].clone();
    if (t >= 1) return points[points.length - 1].clone();
    const segLengths = [];
    let total = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const l = points[i].distanceTo(points[i + 1]);
      segLengths.push(l);
      total += l;
    }
    let targetDist = t * total;
    for (let i = 0; i < segLengths.length; i++) {
      if (targetDist <= segLengths[i] || i === segLengths.length - 1) {
        const localT = segLengths[i] > 0.0001 ? targetDist / segLengths[i] : 0;
        return new THREE.Vector3().lerpVectors(points[i], points[i + 1], localT);
      }
      targetDist -= segLengths[i];
    }
    return points[points.length - 1].clone();
  }

  // =========================================================
  // 獨立玩家旅人角色（與小花老師完全分離，更換旅人絕不改變小花老師外型）
  // =========================================================
  const player = {
    root: new THREE.Group(),
    ctrl: null,
    sailBoat: null,
    badgeEl: null,
    doorPromptEl: null,
    doorPromptIslandId: null,
    isMoving: false,
    moveMode: 'bridge',
    waypoints: [],
    elapsed: 0,
    duration: 2.0,
    arrivalYaw: 0.45,
    followCamera: false,
    pendingFinalCam: null, // { target, camPos }
    onArriveCallback: null
  };

  function buildPlayerTraveler(travelerSpec, nickname) {
    if (player.ctrl) {
      player.root.remove(player.ctrl.root);
      disposeObject3D(player.ctrl.root);
      player.ctrl = null;
    }
    const ctrl = buildClayCharacter(THREE, travelerSpec);
    ctrl.root.scale.setScalar(0.95);
    ctrl.waveTimer = 1.6;
    player.ctrl = ctrl;
    player.root.add(ctrl.root);

    if (!player.sailBoat) {
      player.sailBoat = createTinySailboat(travelerSpec?.accentColor || '#86B97D', 0.94);
      player.sailBoat.position.y = -0.15;
      player.sailBoat.visible = false;
      player.root.add(player.sailBoat);
    }

    if (!player.badgeEl) {
      const el = document.createElement('div');
      el.className = 'player-badge';
      labelsLayer.appendChild(el);
      player.badgeEl = el;
    }
    player.badgeEl.textContent = nickname || '小島旅人';

    if (!player.doorPromptEl) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'doorway-prompt-btn';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const islId = player.doorPromptIslandId;
        if (!islId) return;
        const npc = npcByIslandId.get(islId);
        const roomId = npc?.roomId || (islId === '__center_dock__' ? 'welcome-room' : 'calm-room');
        onEnterRoom?.(roomId, islId);
      });
      labelsLayer.appendChild(btn);
      player.doorPromptEl = btn;
    }

    if (!player.root.parent) {
      player.root.position.copy(playerDockPos);
      player.root.rotation.y = 0.45;
      scene.add(player.root);
    }
  }

  function buildOutdoorIslandNpcs() {
    (npcsData || []).forEach((npc) => {
      if (npc.id === 'xiaohua' || npc.islandId === '__center_dock__') return;
      const visual = islandVisuals.get(npc.islandId);
      if (!visual) return;
      const ctrl = buildClayCharacter(THREE, npc);
      ctrl.root.scale.setScalar(0.9);
      // 站在建築入口左側迎賓（避免與旅人停靠點重疊）
      const localPos = new THREE.Vector3(-1.05, 1.15, 1.38);
      ctrl.root.position.copy(localPos);
      ctrl.root.rotation.y = 0.35;
      visual.contentGroup.add(ctrl.root);
      outdoorNpcs.push({ npc, ctrl });
    });
  }

  function showDoorwayPrompt(islandId) {
    if (!player.doorPromptEl) return;
    player.doorPromptIslandId = islandId;
    if (!islandId) {
      player.doorPromptEl.classList.remove('is-visible');
      player.doorPromptEl.style.opacity = '0';
      player.doorPromptEl.style.pointerEvents = 'none';
      return;
    }
    const npc = npcByIslandId.get(islandId);
    const roomMeta = npc?.roomId ? ROOM_METADATA[npc.roomId] : ROOM_METADATA['welcome-room'];
    const shortTitle = islandId === '__center_dock__'
      ? '進入小花老師的家'
      : `進入${roomMeta?.title?.split('・')[0] || '室內空間'}`;
    player.doorPromptEl.innerHTML = `<span aria-hidden="true">🚪</span><span>${shortTitle}</span>`;
    player.doorPromptEl.classList.add('is-visible');
  }

  // 沿圓形木甲板／島嶼草地外圍平滑繞行，絕不穿越建築物或瞬間跳躍
  function appendCircularArc(pts, cx, cz, radius, yStart, yEnd, fromPt, toPt, steps = 6) {
    const a1 = Math.atan2(fromPt.z - cz, fromPt.x - cx);
    const a2 = Math.atan2(toPt.z - cz, toPt.x - cx);
    let diff = a2 - a1;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    // 若跨幅很小，直接平順銜接即可
    if (Math.abs(diff) < 0.35) return;
    for (let i = 1; i < steps; i++) {
      const u = i / steps;
      const a = a1 + diff * u;
      const y = THREE.MathUtils.lerp(yStart, yEnd, u);
      pts.push(new THREE.Vector3(cx + Math.cos(a) * radius, y, cz + Math.sin(a) * radius));
    }
  }

  function appendIslandPerimeterWalk(pts, islandId, fromPt, toPt) {
    const vis = islandVisuals.get(islandId);
    if (!vis) return;
    const cx = vis.root.position.x;
    const cz = vis.root.position.z;
    const walkR = Math.min((vis.radius || 4.0) * 0.68, 2.65);
    appendCircularArc(pts, cx, cz, walkR, fromPt.y, toPt.y, fromPt, toPt, 6);
  }

  function appendCenterDockWalk(pts, fromPt, toPt) {
    // 中央圓形木甲板半徑 1.98，沿外環半徑 1.78 繞過小花老師的小屋
    appendCircularArc(pts, 0, 0, 1.78, 0.74, 0.74, fromPt, toPt, 6);
  }

  function computePolylineLength(points) {
    let total = 0;
    for (let i = 0; i < points.length - 1; i++) {
      total += points[i].distanceTo(points[i + 1]);
    }
    return total;
  }

  function movePlayerToLocation(targetId, { onArrive = null, showPromptOnArrive = true, followCam = true, finalCam = null } = {}) {
    const fromId = engineState.currentPlayerLocation;
    const isTargetDock = targetId === '__center_dock__';
    const targetVisual = isTargetDock ? null : islandVisuals.get(targetId);
    const endPos = isTargetDock ? playerDockPos.clone() : targetVisual?.landingWorld.clone();
    if (!endPos) return;

    const arrivalYaw = isTargetDock ? 0.45 : (targetVisual?.teacherArrivalYaw ?? targetVisual?.facingYaw ?? 0);
    engineState.currentPlayerLocation = targetId;
    player.onArriveCallback = () => {
      if (showPromptOnArrive) showDoorwayPrompt(targetId);
      onArrive?.(targetId);
      onTravelerArrived?.(targetId);
    };

    // 只有當使用者主動按「⏸ 暫停動態」時才不播放移動動畫；即使減少動畫模式仍保有沿橋行走，避免瞬間移動！
    if (engineState.animPaused) {
      player.isMoving = false;
      player.followCamera = false;
      if (player.sailBoat) player.sailBoat.visible = false;
      player.root.position.copy(endPos);
      player.root.rotation.y = arrivalYaw;
      if (finalCam) flyCameraTo(finalCam.target, finalCam.camPos, 0.6, 0);
      const cb = player.onArriveCallback;
      player.onArriveCallback = null;
      cb?.();
      return;
    }

    if (fromId === targetId && player.isMoving) {
      return;
    }

    if (fromId === targetId && !player.isMoving) {
      if (player.ctrl) player.ctrl.waveTimer = 1.4;
      player.arrivalYaw = arrivalYaw;
      player.followCamera = false;
      if (finalCam) flyCameraTo(finalCam.target, finalCam.camPos, 0.85, 0.4);
      const cb = player.onArriveCallback;
      player.onArriveCallback = null;
      cb?.();
      return;
    }

    showDoorwayPrompt(null);
    if (player.sailBoat) player.sailBoat.visible = false;

    const startPos = player.root.position.clone();
    const pts = [startPos];

    // 全程嚴格沿著真實木造拱橋與島嶼步道行走（絕不橫越海面或穿牆瞬移！）
    if (fromId === '__center_dock__' && bridgeMap.has(targetId)) {
      const bridgeB = bridgeMap.get(targetId);
      const bStart = bridgeB.samplePoint(0);
      const bEnd = bridgeB.samplePoint(1);
      appendCenterDockWalk(pts, startPos, bStart);
      for (let i = 0; i <= 16; i++) pts.push(bridgeB.samplePoint(i / 16));
      appendIslandPerimeterWalk(pts, targetId, bEnd, endPos);
      pts.push(endPos);
    } else if (isTargetDock && bridgeMap.has(fromId)) {
      const bridgeA = bridgeMap.get(fromId);
      const aEnd = bridgeA.samplePoint(1);
      const aStart = bridgeA.samplePoint(0);
      appendIslandPerimeterWalk(pts, fromId, startPos, aEnd);
      for (let i = 16; i >= 0; i--) pts.push(bridgeA.samplePoint(i / 16));
      appendCenterDockWalk(pts, aStart, endPos);
      pts.push(endPos);
    } else if (bridgeMap.has(fromId) && bridgeMap.has(targetId)) {
      // 跨島移動：原島步道 → 原島木橋回中央廣場 → 繞行中央圓形木甲板 → 走過目標木橋 → 目標島步道！
      const bridgeA = bridgeMap.get(fromId);
      const bridgeB = bridgeMap.get(targetId);
      const aEnd = bridgeA.samplePoint(1);
      const aStart = bridgeA.samplePoint(0);
      const bStart = bridgeB.samplePoint(0);
      const bEnd = bridgeB.samplePoint(1);

      appendIslandPerimeterWalk(pts, fromId, startPos, aEnd);
      for (let i = 16; i >= 0; i--) pts.push(bridgeA.samplePoint(i / 16));
      appendCenterDockWalk(pts, aStart, bStart);
      for (let i = 0; i <= 16; i++) pts.push(bridgeB.samplePoint(i / 16));
      appendIslandPerimeterWalk(pts, targetId, bEnd, endPos);
      pts.push(endPos);
    } else {
      // 防禦性備援：若中途點擊另一座島，先回到最近的中央甲板入口再過目標橋
      const bridgeB = bridgeMap.get(targetId);
      if (bridgeB) {
        const bStart = bridgeB.samplePoint(0);
        const bEnd = bridgeB.samplePoint(1);
        pts.push(new THREE.Vector3(bStart.x, 0.74, bStart.z));
        for (let i = 0; i <= 16; i++) pts.push(bridgeB.samplePoint(i / 16));
        appendIslandPerimeterWalk(pts, targetId, bEnd, endPos);
      }
      pts.push(endPos);
    }

    const totalLen = computePolylineLength(pts);
    // 均勻自然的步行速度（約每秒 6.4 單位）：單橋約 2.1 秒、跨兩橋約 3.8 秒，讓家長清楚看見角色一步步走過木橋！
    player.moveMode = 'bridge';
    player.waypoints = pts;
    player.duration = THREE.MathUtils.clamp(totalLen / 6.4, 1.35, 4.4);
    player.isMoving = true;
    player.elapsed = 0;
    player.arrivalYaw = arrivalYaw;
    player.followCamera = Boolean(followCam);
    player.pendingFinalCam = finalCam;
    if (player.followCamera) {
      cameraAnim.active = false;
    }
  }

  function moveTeacherToLocation(targetId) {
    // 3.0 世界觀：小花老師為群島迎賓主人，常駐中央迎賓碼頭與小花老師的家，不隨玩家旅人離開本島
    // 僅於到達中央或被點名時輕輕揮手與調整面向，同時讓玩家旅人沿木橋移動至目標島嶼
    if (targetId !== '__center_dock__') {
      const targetVisual = islandVisuals.get(targetId);
      if (targetVisual) {
        const dx = targetVisual.root.position.x - teacher.root.position.x;
        const dz = targetVisual.root.position.z - teacher.root.position.z;
        teacher.arrivalYaw = Math.atan2(dx, dz);
      }
      teacher.waveTimer = 1.5;
      return;
    }
    teacher.arrivalYaw = 0.12;
    teacher.waveTimer = 1.5;
  }

  // =========================================================
  // 鏡頭構圖（桌機避開右側面板置中、手機直式置於上半可視區、跨島平滑弧線防穿模）
  // =========================================================
  const cameraAnim = {
    active: false,
    elapsed: 0,
    duration: 1.05,
    arcLift: 0,
    startPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3()
  };

  controls.addEventListener('start', () => {
    cameraAnim.active = false;
  });

  function computeOverviewFraming() {
    let minX = -4, maxX = 4, minZ = -4, maxZ = 4;
    islandVisuals.forEach((v) => {
      const r = v.radius || 4.0;
      minX = Math.min(minX, v.root.position.x - r);
      maxX = Math.max(maxX, v.root.position.x + r);
      minZ = Math.min(minZ, v.root.position.z - r);
      maxZ = Math.max(maxZ, v.root.position.z + r);
    });
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const spanX = maxX - minX;
    const spanZ = maxZ - minZ;
    const vw = window.innerWidth;
    const vh = Math.max(1, window.innerHeight);
    const aspect = vw / vh;

    // 手機直式特別計算：拉高仰角並適度後退，讓最左與最右兩座島也完整保留海面留白
    if (vw < 768) {
      const portraitSpan = Math.max((spanX / Math.max(0.42, aspect)) * 1.06, spanZ * 1.48, 42);
      overviewTarget.set(cx, 0.2, cz + 0.6);
      overviewCamPos.set(cx, portraitSpan * 0.72, cz + portraitSpan * 0.94);
      controls.maxDistance = Math.max(76, portraitSpan * 1.65);
    } else {
      const neededSpan = Math.max(spanZ * 1.14, (spanX / Math.max(0.65, aspect)) * 0.9, 27);
      overviewTarget.set(cx, 0.35, cz + 0.5);
      overviewCamPos.set(cx, neededSpan * 0.66, cz + neededSpan * 0.94);
      controls.maxDistance = Math.max(58, neededSpan * 1.7);
    }
  }

  function flyCameraTo(targetPos, camPos, duration = 1.05, arcLift = 0) {
    if (engineState.reducedMotion) {
      cameraAnim.active = false;
      camera.position.copy(camPos);
      controls.target.copy(targetPos);
      controls.update();
      return;
    }
    cameraAnim.active = true;
    cameraAnim.elapsed = 0;
    cameraAnim.duration = duration;
    cameraAnim.arcLift = arcLift;
    cameraAnim.startPos.copy(camera.position);
    cameraAnim.endPos.copy(camPos);
    cameraAnim.startTarget.copy(controls.target);
    cameraAnim.endTarget.copy(targetPos);
  }

  function focusIsland(islandId, extraRouteIds = [], panelOpen = true, { autoEnterRoom = false } = {}) {
    const visual = islandVisuals.get(islandId);
    if (!visual) return;

    engineState.panelOpen = panelOpen;
    updateRouteHighlights(islandId, extraRouteIds);
    moveTeacherToLocation(islandId);

    const vw = window.innerWidth;
    const isMobile = vw < 768;
    const focusCenter = visual.root.position.clone().lerp(visual.landingWorld, 0.22);
    const front = visual.frontDir.clone().normalize();
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), front).normalize();

    const camDist = (visual.radius || 4.0) * (isMobile ? 3.25 : 2.8);
    const camHeight = isMobile ? 8.6 : 7.1;

    const target = new THREE.Vector3(focusCenter.x, 1.35, focusCenter.z);
    const camPos = new THREE.Vector3(focusCenter.x + front.x * camDist, camHeight, focusCenter.z + front.z * camDist);

    if (panelOpen && !isMobile) {
      const panelPx = Math.min(465, vw * 0.43) + 16;
      const panelRatio = panelPx / vw;
      const worldHalfWidth = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * camDist * camera.aspect;
      const shiftRight = worldHalfWidth * panelRatio * 0.92;
      const shiftVec = right.clone().multiplyScalar(shiftRight);
      target.add(shiftVec);
      camPos.add(shiftVec);
    } else if (panelOpen && isMobile) {
      target.y -= 1.65;
    }

    // 讓鏡頭先平滑跟著旅人走過真實木橋，抵達門口後再聚焦建築並進門（絕不提前飛走造成瞬移錯覺！）
    movePlayerToLocation(islandId, {
      showPromptOnArrive: true,
      followCam: true,
      finalCam: { target, camPos },
      onArrive: autoEnterRoom
        ? () => {
            const npc = npcByIslandId.get(islandId);
            const roomId = npc?.roomId || 'calm-room';
            setTimeout(() => {
              if (engineState.viewMode === 'exterior') {
                onEnterRoom?.(roomId, islandId);
              }
            }, 520);
          }
        : null
    });
  }

  function focusCenterDock(openPanelOffset = true, { autoEnterRoom = false } = {}) {
    engineState.panelOpen = openPanelOffset;
    updateRouteHighlights(null, []);
    moveTeacherToLocation('__center_dock__');
    showTeacherSpeech('');

    const vw = window.innerWidth;
    const isMobile = vw < 768;
    const shiftX = openPanelOffset && !isMobile ? 2.5 : 0;
    const target = new THREE.Vector3(shiftX, isMobile ? -0.35 : 1.15, 0);
    const camPos = new THREE.Vector3(shiftX, isMobile ? 9.8 : 8.2, isMobile ? 14.2 : 12.6);

    movePlayerToLocation('__center_dock__', {
      showPromptOnArrive: true,
      followCam: true,
      finalCam: { target, camPos },
      onArrive: autoEnterRoom
        ? () => {
            setTimeout(() => {
              if (engineState.viewMode === 'exterior') {
                onEnterRoom?.('welcome-room', '__center_dock__');
              }
            }, 460);
          }
        : null
    });
  }

  function returnToOverview(moveHome = false) {
    engineState.panelOpen = false;
    updateRouteHighlights(null, []);
    showTeacherSpeech('');
    showDoorwayPrompt(null);
    if (moveHome) {
      moveTeacherToLocation('__center_dock__');
      movePlayerToLocation('__center_dock__', { showPromptOnArrive: false });
    }
    computeOverviewFraming();
    flyCameraTo(overviewTarget, overviewCamPos, 1.08, 1.2);
  }

  // =========================================================
  // 點擊與懸停偵測
  // =========================================================
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const downInfo = { x: 0, y: 0, time: 0 };

  function getHitId(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(islandHitTargets, false);
    return hits.length > 0 ? (hits[0].object.userData.islandId || null) : null;
  }

  canvas.addEventListener('pointerdown', (e) => {
    downInfo.x = e.clientX;
    downInfo.y = e.clientY;
    downInfo.time = performance.now();
  });

  canvas.addEventListener('pointerup', (e) => {
    if (engineState.paused) return;
    if (Math.hypot(e.clientX - downInfo.x, e.clientY - downInfo.y) < 8 && performance.now() - downInfo.time < 450) {
      if (engineState.viewMode === 'interior') {
        interiorManager.handleClick(e.clientX, e.clientY, canvas);
        return;
      }
      const hitId = getHitId(e.clientX, e.clientY);
      if (hitId === '__center_dock__') onSelectCenterDock?.();
      else if (hitId) onSelectIsland?.(hitId);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || engineState.paused) return;
    if (engineState.viewMode === 'interior') {
      interiorManager.handlePointerMove(e.clientX, e.clientY, canvas);
      return;
    }
    const hitId = getHitId(e.clientX, e.clientY);
    engineState.hoveredIslandId = hitId === '__center_dock__' ? null : hitId;
    canvas.style.cursor = hitId ? 'pointer' : (engineState.panMode ? 'move' : 'grab');
  });

  // =========================================================
  // 2D 標籤防重疊投影 + 小花老師對話氣泡投影
  // =========================================================
  const projVec = new THREE.Vector3();

  function updateProjectedLabels() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const safeTop = vw < 768 ? 168 : 156;
    const safeBottom = vw < 768 ? vh - 126 : vh - 96;
    const safeLeft = 70;
    const panelOpenDesktop = vw >= 768 && engineState.panelOpen;
    const panelOpenMobile = vw < 768 && engineState.panelOpen;
    const safeRight = panelOpenDesktop ? vw - Math.min(490, vw * 0.45) : vw - 70;

    const items = [];

    islandVisuals.forEach((v, id) => {
      v.labelAnchor.set(v.root.position.x, 4.45 + v.root.position.y, v.root.position.z);
      projVec.copy(v.labelAnchor).project(camera);
      const rawX = (projVec.x * 0.5 + 0.5) * vw;
      const rawY = (-projVec.y * 0.5 + 0.5) * vh;
      // 隱藏落在鏡頭後方、桌面被面板遮擋、或手機底板開啟時的非目標背景標籤
      if (
        projVec.z > 1 ||
        (panelOpenDesktop && id !== engineState.activeIslandId && rawX > safeRight + 24) ||
        (panelOpenMobile && id !== engineState.activeIslandId)
      ) {
        v.labelEl.style.opacity = '0';
        v.labelEl.style.pointerEvents = 'none';
        return;
      }
      const x = THREE.MathUtils.clamp(rawX, safeLeft, safeRight);
      const y = THREE.MathUtils.clamp(rawY, safeTop, panelOpenMobile ? vh * 0.34 : safeBottom);
      items.push({ el: v.labelEl, x, y, w: 132, h: 36 });
    });

    if (centerDockLabelEl) {
      projVec.copy(centerDockLabelAnchor).project(camera);
      const rawX = (projVec.x * 0.5 + 0.5) * vw;
      const rawY = (-projVec.y * 0.5 + 0.5) * vh;
      if (projVec.z <= 1 && !(panelOpenDesktop && rawX > safeRight + 20) && !panelOpenMobile) {
        const x = THREE.MathUtils.clamp(rawX, safeLeft + 26, safeRight - 26);
        const y = THREE.MathUtils.clamp(rawY, safeTop, safeBottom);
        items.push({ el: centerDockLabelEl, x, y, w: 185, h: 38 });
      } else {
        centerDockLabelEl.style.opacity = '0';
        centerDockLabelEl.style.pointerEvents = 'none';
      }
    }

    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i], b = items[j];
          const minDx = (a.w + b.w) * 0.45;
          const minDy = (a.h + b.h) * 0.56;
          if (Math.abs(b.x - a.x) < minDx && Math.abs(b.y - a.y) < minDy) {
            const pushY = (minDy - Math.abs(b.y - a.y)) * 0.52;
            const sign = (b.y - a.y) >= 0 ? 1 : -1;
            a.y = THREE.MathUtils.clamp(a.y - sign * pushY, safeTop, safeBottom);
            b.y = THREE.MathUtils.clamp(b.y + sign * pushY, safeTop, safeBottom);
          }
        }
      }
    }

    items.forEach((it) => {
      it.el.style.opacity = '1';
      it.el.style.pointerEvents = 'auto';
      it.el.style.transform = `translate3d(${it.x.toFixed(1)}px, ${it.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
    });

    // 小花老師頭頂名牌與情境引導對話氣泡
    projVec.set(
      teacher.root.position.x,
      teacher.root.position.y + teacher.bodyPivot.position.y + 1.88,
      teacher.root.position.z
    ).project(camera);

    const tInFront = projVec.z <= 1;
    const tx = THREE.MathUtils.clamp((projVec.x * 0.5 + 0.5) * vw, 70, safeRight);
    const ty = THREE.MathUtils.clamp((-projVec.y * 0.5 + 0.5) * vh, safeTop + 8, safeBottom);

    if (teacher.speechEl) {
      const speechActive = teacher.speechHideAt > performance.now() && tInFront && !engineState.paused;
      if (speechActive) {
        teacher.speechEl.classList.add('is-visible');
        teacher.speechEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${(ty - 8).toFixed(1)}px, 0) translate(-50%, -100%)`;
      } else {
        teacher.speechEl.classList.remove('is-visible');
      }
    }

    if (teacher.badgeEl) {
      const speechVisible = teacher.speechEl?.classList.contains('is-visible');
      const showBadge = tInFront && !speechVisible;
      if (!showBadge) {
        teacher.badgeEl.style.opacity = '0';
      } else {
        teacher.badgeEl.style.opacity = '1';
        teacher.badgeEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }
    }

    // 玩家旅人頭頂暱稱名牌與建築門口「進入室內空間」提示鈕
    if (player.root && player.badgeEl) {
      projVec.set(
        player.root.position.x,
        player.root.position.y + 1.85,
        player.root.position.z
      ).project(camera);
      const pInFront = projVec.z <= 1;
      const px = THREE.MathUtils.clamp((projVec.x * 0.5 + 0.5) * vw, 66, safeRight);
      const py = THREE.MathUtils.clamp((-projVec.y * 0.5 + 0.5) * vh, safeTop + 8, safeBottom);
      if (pInFront && !engineState.paused) {
        player.badgeEl.style.opacity = '1';
        player.badgeEl.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -100%)`;
      } else {
        player.badgeEl.style.opacity = '0';
      }

      if (player.doorPromptEl && player.doorPromptEl.classList.contains('is-visible')) {
        const showDoorBtn = pInFront && !engineState.paused && player.doorPromptIslandId !== '__center_dock__';
        if (showDoorBtn) {
          player.doorPromptEl.style.opacity = '1';
          player.doorPromptEl.style.pointerEvents = 'auto';
          player.doorPromptEl.style.transform = `translate3d(${px.toFixed(1)}px, ${(py - 34).toFixed(1)}px, 0) translate(-50%, -100%)`;
        } else {
          player.doorPromptEl.style.opacity = '0';
          player.doorPromptEl.style.pointerEvents = 'none';
        }
      }
    }
  }

  function setExteriorLabelsVisible(visible) {
    const val = visible ? '' : 'none';
    islandVisuals.forEach((v) => { v.labelEl.style.display = val; });
    if (centerDockLabelEl) centerDockLabelEl.style.display = val;
    if (teacher.badgeEl) teacher.badgeEl.style.display = val;
    if (teacher.speechEl) teacher.speechEl.style.display = val;
    if (player.badgeEl) player.badgeEl.style.display = val;
    if (player.doorPromptEl) player.doorPromptEl.style.display = val;
  }

  function enterRoom(roomId) {
    const meta = ROOM_METADATA[roomId] || ROOM_METADATA['calm-room'];
    const npcSpec = npcById.get(meta.npcId) || npcsData[0];
    engineState.viewMode = 'interior';
    controls.enabled = false;
    setExteriorLabelsVisible(false);
    showDoorwayPrompt(null);
    interiorManager.loadRoom({
      roomId: meta.id,
      npcSpec,
      travelerSpec: activeTravelerSpec,
      travelerNickname: activeNickname,
      isNight: engineState.effectiveTime === 'night'
    });
    return meta;
  }

  function exitRoom() {
    if (engineState.viewMode !== 'interior') return;
    interiorManager.dispose();
    engineState.viewMode = 'exterior';
    controls.enabled = true;
    setExteriorLabelsVisible(true);
    canvas.style.cursor = engineState.panMode ? 'move' : 'grab';
  }

  // =========================================================
  // 建置群島世界（含獨立玩家旅人、小花老師與六位室外島民）
  // =========================================================
  buildCentralWelcomeDock();
  (config.islands || []).forEach((island) => {
    buildIsland(island);
    buildWoodenArchBridge(island);
  });
  buildSeaLanesAndDecor(config.islands || []);
  buildTeacherXiaohua(config.site?.guideName || '小花老師');
  buildPlayerTraveler(activeTravelerSpec, activeNickname);
  buildOutdoorIslandNpcs();
  applyEnvironment(engineState.timeMode, engineState.weather);

  computeOverviewFraming();
  camera.position.copy(overviewCamPos);
  controls.target.copy(overviewTarget);
  controls.update();
  renderer.render(scene, camera);

  // =========================================================
  // 主動畫迴圈（流暢節制，清單模式自動暫停）
  // =========================================================
  const clock = new THREE.Clock();
  const thermoColors = [new THREE.Color('#E8845C'), new THREE.Color('#F2C572'), new THREE.Color('#83B879')];
  const tempColor = new THREE.Color();
  let rafId = 0;

  function disposeLoop() {
    engineState.running = false;
    if (rafId) cancelAnimationFrame(rafId);
  }

  function animate() {
    if (!engineState.running) return;
    rafId = requestAnimationFrame(animate);
    if (document.hidden || engineState.paused) {
      clock.getDelta();
      return;
    }

    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const motionScale = (engineState.reducedMotion || engineState.animPaused) ? 0 : 1;

    // 若位於 3D 室內空間，僅渲染室內場景（不重複運算室外海洋與島嶼）
    if (engineState.viewMode === 'interior') {
      try {
        interiorManager.update(dt, motionScale, renderer);
      } catch (renderErr) {
        disposeLoop();
        onFatalFallback?.(renderErr);
      }
      return;
    }

    if (motionScale > 0 && rainField.visible) {
      const rArr = rainGeo.attributes.position.array;
      for (let i = 0; i < rainCount; i++) {
        rArr[i * 3 + 1] -= dt * 15.5;
        rArr[i * 3] -= dt * 1.4;
        if (rArr[i * 3 + 1] < 0) {
          rArr[i * 3 + 1] = 24 + (i % 4);
          rArr[i * 3] = ((i * 19) % 62) - 31;
        }
      }
      rainGeo.attributes.position.needsUpdate = true;
    }
    if (motionScale > 0 && starField.visible) {
      starField.rotation.y += dt * 0.008;
    }

    if (motionScale > 0) {
      for (let i = 0; i < oceanBase.length; i++) {
        const b = oceanBase[i];
        oceanPosAttr.setY(i, Math.sin(b.x * 0.14 + t * 0.85 + b.phase) * 0.1 + Math.cos(b.z * 0.13 + t * 0.72) * 0.09);
      }
      oceanPosAttr.needsUpdate = true;

      waterGlints.forEach((wg) => {
        wg.mat.opacity = 0.08 + (Math.sin(t * 1.4 + wg.phase) + 1) * 0.13;
      });

      cloudEntries.forEach((c) => {
        c.mesh.position.x += c.speed * dt;
        if (c.mesh.position.x > 68) c.mesh.position.x = -68;
        c.mesh.position.y = c.baseY + Math.sin(t * 0.5 + c.phase) * 0.2;
      });

      anim.pinwheels.forEach((w) => { w.rotation.z -= dt * 1.15; });
      anim.boats.forEach((b) => {
        b.mesh.position.y = b.baseY + Math.sin(t * 1.45 + b.phase) * 0.055;
        b.mesh.rotation.z = Math.sin(t * 1.15 + b.phase) * 0.045;
      });
      anim.foamRings.forEach((f) => {
        const s = 1 + Math.sin(t * 1.35 + f.phase) * 0.026;
        f.mesh.scale.set(s, 1, s);
      });
      anim.beaconLights.forEach((lamp) => {
        lamp.material.emissiveIntensity = 0.44 + Math.sin(t * 1.8) * 0.2;
      });
      anim.rotatingBeams.forEach((b) => { b.rotation.y += dt * 0.58; });
      anim.swayingTrees.forEach((tr) => {
        tr.mesh.rotation.z = Math.sin(t * 1.25 + tr.phase) * 0.032;
      });
      anim.waterDrops.forEach((wd) => {
        const p = (t * 0.82 + wd.phase) % 1;
        wd.mesh.position.set(
          wd.origin.x + Math.cos(wd.angle) * p * 0.42,
          wd.origin.y + Math.sin(p * Math.PI) * 0.24 - p * 0.34,
          wd.origin.z + Math.sin(wd.angle) * p * 0.42
        );
      });
      anim.thermometers.forEach((th) => {
        const phase = (Math.sin(t * 0.6) + 1) * 0.5;
        if (phase < 0.5) tempColor.lerpColors(thermoColors[0], thermoColors[1], phase * 2);
        else tempColor.lerpColors(thermoColors[1], thermoColors[2], (phase - 0.5) * 2);
        th.mat.color.copy(tempColor);
        th.mat.emissive.copy(tempColor);
        th.core.scale.y = 0.55 + (1 - phase) * 0.45;
      });
      anim.floatingLetters.forEach((l) => {
        l.mesh.position.y = l.baseY + Math.sin(t * 1.35 + l.phase) * 0.14;
        l.mesh.rotation.y = Math.sin(t * 0.8 + l.phase) * 0.3;
      });
      anim.speechBubbles.forEach((sb) => {
        sb.mesh.position.y = sb.baseY + Math.sin(t * 1.6 + sb.phase) * 0.12;
      });
      anim.mailFlaps.forEach((mf) => {
        mf.rotation.x = Math.max(0, Math.sin(t * 0.95)) * 0.38;
      });
      anim.paperPlanes.forEach((pp) => {
        const a = t * 0.62 + pp.phase;
        pp.group.position.set(Math.cos(a) * pp.radius, pp.height + Math.sin(a * 2) * 0.15, Math.sin(a) * pp.radius);
        pp.group.rotation.y = -a;
      });
      anim.seagulls.forEach((sg) => {
        const a = t * 0.5 + sg.phase;
        sg.group.position.set(Math.cos(a) * sg.radius, sg.height + Math.sin(a * 2) * 0.14, Math.sin(a) * sg.radius);
        sg.group.rotation.y = -a;
        const flap = Math.sin(t * 6.0 + sg.phase) * 0.42;
        sg.leftWing.rotation.z = flap;
        sg.rightWing.rotation.z = -flap;
      });
      anim.bloomFlowers.forEach((fl) => {
        fl.mesh.scale.setScalar(0.9 + (Math.sin(t * 1.4 + fl.phase) + 1) * 0.12);
      });
      anim.steamPuffs.forEach((sp) => {
        const p = (t * 0.4 + sp.phase) % 1;
        sp.mesh.position.set(sp.origin.x + Math.sin(t * 1.8 + sp.phase) * 0.04, sp.origin.y + p * 0.72, sp.origin.z);
        sp.mesh.scale.setScalar(0.55 + p * 0.85);
        sp.mesh.material.opacity = (1 - p) * 0.38;
      });
      anim.wavingFlags.forEach((wf) => { wf.mesh.rotation.y = Math.sin(t * 2.8) * 0.2; });
      anim.trailLights.forEach((tl) => { tl.mat.emissiveIntensity = 0.25 + (Math.sin(t * 2.2 - tl.phase) + 1) * 0.34; });
      anim.butterflies.forEach((bf) => {
        const a = t * 0.82 + bf.phase;
        bf.group.position.set(bf.center.x + Math.cos(a) * 0.9, bf.center.y + Math.sin(a * 2.2) * 0.22, bf.center.z + Math.sin(a) * 0.8);
        bf.group.rotation.y = -a;
        const f = Math.sin(t * 11) * 0.6;
        bf.lw.rotation.z = f;
        bf.rw.rotation.z = -f;
      });
      anim.pondRipples.forEach((pr) => {
        const p = (t * 0.38 + pr.phase) % 1;
        pr.mesh.scale.setScalar(0.6 + p * 2.0);
        pr.mesh.material.opacity = (1 - p) * 0.42;
      });
      anim.twinkleStars.forEach((st) => {
        st.mesh.scale.setScalar(0.86 + Math.sin(t * 2.3 + st.phase) * 0.18);
        st.mesh.rotation.y += dt * 0.6;
      });
    }

    islandVisuals.forEach((v, id) => {
      const isSelected = id === engineState.activeIslandId;
      const isHovered = id === engineState.hoveredIslandId;
      const targetOpacity = isSelected ? 0.52 + Math.sin(t * 2.4) * 0.1 * motionScale : (isHovered ? 0.34 : 0);
      v.selectionRing.material.opacity += (targetOpacity - v.selectionRing.material.opacity) * Math.min(1, dt * 8);
      const targetLift = isHovered && !isSelected && motionScale > 0 ? 0.12 : 0;
      v.root.position.y += (targetLift - v.root.position.y) * Math.min(1, dt * 8);
    });

    // 小花老師自然、流暢、節制的角色動畫（待機呼吸、偶爾揮手、輕微轉頭）
    if (teacher.isMoving) {
      teacher.elapsed += dt;
      const rawT = Math.min(1, teacher.elapsed / teacher.duration);
      const eased = easeInOutCubic(rawT);
      const pos = samplePolyline(teacher.waypoints, eased);
      const ahead = samplePolyline(teacher.waypoints, Math.min(1, eased + 0.03));

      teacher.root.position.copy(pos);
      if (teacher.moveMode === 'boat') {
        const onWater = rawT > 0.1 && rawT < 0.9;
        teacher.sailBoat.visible = onWater;
        teacher.bodyPivot.position.y = onWater ? 0.12 + Math.sin(t * 3.2) * 0.035 : Math.abs(Math.sin(rawT * Math.PI * 5)) * 0.2;
        teacher.shadowCircle.material.opacity = onWater ? 0 : 0.2;
      } else {
        teacher.sailBoat.visible = false;
        teacher.bodyPivot.position.y = Math.abs(Math.sin(rawT * Math.PI * 6)) * 0.18;
        teacher.leftArm.rotation.x = Math.sin(rawT * Math.PI * 12) * 0.42;
        teacher.rightArm.rotation.x = -Math.sin(rawT * Math.PI * 12) * 0.42;
        teacher.leftArm.rotation.z = 0;
      }

      const travelYaw = Math.atan2(ahead.x - pos.x, ahead.z - pos.z);
      const desiredYaw = rawT > 0.84 ? teacher.arrivalYaw : travelYaw;
      teacher.root.rotation.y = lerpAngle(teacher.root.rotation.y, desiredYaw, Math.min(1, dt * 10));

      if (rawT >= 1) {
        teacher.isMoving = false;
        teacher.sailBoat.visible = false;
        teacher.root.position.copy(teacher.waypoints[teacher.waypoints.length - 1]);
        teacher.bodyPivot.position.y = 0;
        teacher.shadowCircle.material.opacity = 0.22;
        teacher.leftArm.rotation.set(0, 0, 0);
        teacher.rightArm.rotation.set(0, 0, 0);
        teacher.waveTimer = 1.5; // 抵達後溫柔輕揮手致意
      }
    } else if (motionScale > 0) {
      // 1) 節制的待機呼吸（微幅起伏，不干擾閱讀）
      const breath = Math.sin(t * 1.9);
      teacher.bodyPivot.position.y = (breath + 1) * 0.014;
      teacher.bodyPivot.scale.set(1 - breath * 0.012, 1 + breath * 0.018, 1 - breath * 0.012);

      // 2) 輕微轉頭與歪頭
      teacher.headGroup.rotation.y = Math.sin(t * 0.55) * 0.16;
      teacher.headGroup.rotation.z = Math.sin(t * 0.85) * 0.035;

      // 3) 偶爾溫柔揮手（每 7–9 秒揮一次）
      if (t > teacher.nextWaveAt && teacher.waveTimer <= 0) {
        teacher.waveTimer = 2.0;
        teacher.nextWaveAt = t + 7.5 + Math.random() * 2.5;
      }
      if (teacher.waveTimer > 0) {
        teacher.waveTimer = Math.max(0, teacher.waveTimer - dt);
        const wProg = Math.sin((teacher.waveTimer / 2.0) * Math.PI);
        teacher.leftArm.rotation.z = -wProg * 1.55 + Math.sin(t * 9.5) * 0.24 * wProg;
        teacher.leftArm.rotation.x = -wProg * 0.35;
      } else {
        teacher.leftArm.rotation.z += (0 - teacher.leftArm.rotation.z) * Math.min(1, dt * 6);
        teacher.leftArm.rotation.x += (Math.sin(t * 1.6) * 0.04 - teacher.leftArm.rotation.x) * Math.min(1, dt * 6);
      }
      teacher.rightArm.rotation.x = -Math.sin(t * 1.6) * 0.04;
      teacher.root.rotation.y = lerpAngle(teacher.root.rotation.y, teacher.arrivalYaw, Math.min(1, dt * 4.5));
    }

    // 玩家旅人角色全程沿真實木橋與島嶼步道實走（鏡頭柔和跟隨，絕不瞬間移動！）
    if (player.ctrl) {
      if (player.isMoving) {
        player.elapsed += dt;
        const rawT = Math.min(1, player.elapsed / player.duration);
        // 起步與收尾柔和加減速，中段保持均勻穩定的步行節奏
        const smoothT = rawT < 0.08
          ? (rawT / 0.08) * (rawT / 0.08) * 0.08
          : rawT > 0.92
            ? 1 - ((1 - rawT) / 0.08) * ((1 - rawT) / 0.08) * 0.08
            : rawT;
        const pos = samplePolyline(player.waypoints, smoothT);
        const ahead = samplePolyline(player.waypoints, Math.min(1, smoothT + 0.025));

        player.root.position.copy(pos);
        if (player.sailBoat) player.sailBoat.visible = false;
        if (player.ctrl.shadowCircle) player.ctrl.shadowCircle.material.opacity = 0.22;

        updateCharacterAnimation(player.ctrl, dt, t, { isMoving: true, motionScale: Math.max(motionScale, 0.75) });

        // 鏡頭溫柔跟隨正在過橋的旅人，讓使用者完整看見旅人一步一步走過木橋！
        if (player.followCamera) {
          const followTarget = new THREE.Vector3(pos.x, pos.y + 0.85, pos.z);
          const isMobile = window.innerWidth < 768;
          const desiredCam = new THREE.Vector3(
            pos.x,
            isMobile ? 15.5 : 13.0,
            pos.z + (isMobile ? 21.0 : 17.5)
          );
          const followLerp = Math.min(1, dt * 3.6);
          controls.target.lerp(followTarget, followLerp);
          camera.position.lerp(desiredCam, followLerp * 0.85);
        }

        const stepDx = ahead.x - pos.x;
        const stepDz = ahead.z - pos.z;
        const travelYaw = Math.hypot(stepDx, stepDz) > 0.001 ? Math.atan2(stepDx, stepDz) : player.arrivalYaw;
        const desiredYaw = rawT > 0.92 ? player.arrivalYaw : travelYaw;
        player.root.rotation.y = lerpAngle(player.root.rotation.y, desiredYaw, Math.min(1, dt * 11));

        if (rawT >= 1) {
          player.isMoving = false;
          player.followCamera = false;
          if (player.sailBoat) player.sailBoat.visible = false;
          player.root.position.copy(player.waypoints[player.waypoints.length - 1]);
          player.root.rotation.y = player.arrivalYaw;
          if (player.ctrl.shadowCircle) player.ctrl.shadowCircle.material.opacity = 0.22;
          player.ctrl.waveTimer = 1.5;
          if (player.pendingFinalCam) {
            flyCameraTo(player.pendingFinalCam.target, player.pendingFinalCam.camPos, 0.65, 0.2);
            player.pendingFinalCam = null;
          }
          const cb = player.onArriveCallback;
          player.onArriveCallback = null;
          cb?.();
        }
      } else {
        updateCharacterAnimation(player.ctrl, dt, t, { isMoving: false, motionScale });
        player.root.rotation.y = lerpAngle(player.root.rotation.y, player.arrivalYaw, Math.min(1, dt * 5));
      }
    }

    // 室外島民 NPC 自然生活待機動畫（喝茶、理信、深呼吸、伸展）
    if (motionScale > 0) {
      outdoorNpcs.forEach(({ ctrl }) => {
        updateCharacterAnimation(ctrl, dt, t, { isMoving: false, motionScale });
      });
    }

    // 鏡頭平滑飛行（跨島自動帶輕微弧線高度，避免穿模或跳動）
    if (cameraAnim.active) {
      cameraAnim.elapsed += dt;
      const p = Math.min(1, cameraAnim.elapsed / cameraAnim.duration);
      const e = easeInOutCubic(p);
      camera.position.lerpVectors(cameraAnim.startPos, cameraAnim.endPos, e);
      camera.position.y += Math.sin(p * Math.PI) * cameraAnim.arcLift;
      controls.target.lerpVectors(cameraAnim.startTarget, cameraAnim.endTarget, e);
      if (p >= 1) cameraAnim.active = false;
    }

    controls.target.x = THREE.MathUtils.clamp(controls.target.x, -26, 26);
    controls.target.y = THREE.MathUtils.clamp(controls.target.y, -2.5, 5.5);
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, -26, 26);

    controls.update();
    try {
      renderer.render(scene, camera);
      updateProjectedLabels();
    } catch (renderErr) {
      disposeLoop();
      onFatalFallback?.(renderErr);
    }
  }

  animate();

  window.addEventListener('resize', () => {
    if (!engineState.running) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    computeOverviewFraming();
    interiorManager.resize(window.innerWidth, window.innerHeight);
  });

  return {
    focusIsland,
    focusCenterDock,
    returnToOverview,
    showTeacherSpeech,
    enterRoom,
    exitRoom,
    walkOutOfRoom(doneCb) {
      if (engineState.viewMode === 'interior') {
        interiorManager.walkPlayerToExitAndLeave(doneCb);
      } else {
        doneCb?.();
      }
    },
    isInsideRoom() {
      return engineState.viewMode === 'interior';
    },
    getActiveRoomId() {
      return interiorManager.activeRoomId;
    },
    setInteriorDialogueFocused(focused) {
      interiorManager.setDialogueFocused(focused);
    },
    setInteriorNpcTalking(talking) {
      interiorManager.setNpcTalking(talking);
    },
    setTraveler(travelerId, nickname) {
      const spec = travelerById.get(travelerId) || activeTravelerSpec;
      activeTravelerSpec = spec;
      activeNickname = nickname || '小島旅人';
      buildPlayerTraveler(activeTravelerSpec, activeNickname);
      if (engineState.viewMode === 'interior') {
        interiorManager.updateTravelerModel(activeTravelerSpec, activeNickname);
      }
    },
    getPortraits() {
      return { ...characterPortraits };
    },
    setTimeMode(mode) {
      return applyEnvironment(mode, engineState.weather);
    },
    setWeather(weather) {
      return applyEnvironment(engineState.timeMode, weather);
    },
    getEnvironmentState() {
      return {
        timeMode: engineState.timeMode,
        effectiveTime: engineState.effectiveTime,
        weather: engineState.weather
      };
    },
    setPanMode(enabled) {
      engineState.panMode = Boolean(enabled);
      controls.mouseButtons.LEFT = engineState.panMode ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
      controls.touches.ONE = engineState.panMode ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE;
      if (engineState.viewMode === 'exterior') {
        canvas.style.cursor = engineState.panMode ? 'move' : 'grab';
      }
    },
    zoomBy(scaleFactor) {
      if (engineState.viewMode !== 'exterior') return;
      cameraAnim.active = false;
      const offset = camera.position.clone().sub(controls.target);
      const nextLen = THREE.MathUtils.clamp(offset.length() * scaleFactor, controls.minDistance, controls.maxDistance);
      offset.setLength(nextLen);
      camera.position.copy(controls.target).add(offset);
      controls.update();
    },
    setAnimationPaused(paused) {
      engineState.animPaused = Boolean(paused);
    },
    setPanelOpen(open) {
      engineState.panelOpen = Boolean(open);
    },
    setActiveIslandVisual(islandId, extraRouteIds = []) {
      updateRouteHighlights(islandId, extraRouteIds);
      islandVisuals.forEach((v, id) => {
        v.labelEl.classList.toggle('is-active', id === islandId);
      });
    },
    setPaused(paused) {
      engineState.paused = paused;
      labelsLayer.style.display = paused ? 'none' : 'block';
    },
    setReducedMotion(reduced) {
      engineState.reducedMotion = Boolean(reduced);
    },
    getQualityTier() {
      return quality.tier;
    },
    destroy() {
      disposeLoop();
      interiorManager.dispose();
    }
  };
}
