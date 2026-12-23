// =========================================================
// InteriorManager — 真正可探索的 3D 剖面娃娃屋室內場景系統（按需載入與完整釋放）
// 支援七個專屬室內空間，各自具備不同家具、光影、NPC 待機互動與可點擊 3D 道具：
// 1. welcome-room    小花老師的家・親職導航中心（小花老師）
// 2. calm-room       情緒降溫站（暖暖）— 情緒溫度計、情緒辨識卡、呼吸沙漏、安心行動轉盤
// 3. dialogue-room   對話翻譯社郵局（言言）— 好好說話翻譯機、我訊息信紙桌、親子對話卡
// 4. friendship-room 人際交友港航海工作室（小帆）— 友誼情境卡、人際界線羅盤
// 5. courage-room    勇氣挑戰島登山小木屋（阿岳）— 想法轉彎卡、勇氣小任務紀錄本
// 6. safe-room       安心陪伴灣星光樹屋（月月）— 擔心盒、五感安定軟墊
// 7. energy-room     家長能量站玻璃溫室咖啡館（沐沐）— 三分鐘喘息茶桌、家長自我照顧卡
// =========================================================

import { buildClayCharacter, updateCharacterAnimation, disposeObject3D } from './CharacterManager.js';

export const ROOM_METADATA = {
  'welcome-room': {
    id: 'welcome-room',
    islandId: '__center_dock__',
    npcId: 'xiaohua',
    title: '小花老師的家・親職導航中心',
    subtitle: '溫暖的親職輔導客廳，點選小花老師或房間裡的資源地圖開始探索',
    wallColor: '#F9F3E5',
    wallAccent: '#F2DEC8',
    floorColor: '#E2C39B',
    bgHex: '#EAE4D3',
    props: [
      { id: 'resource-map', label: '親職資源地圖', icon: '🗺️' },
      { id: 'emotion-wall', label: '情緒臉譜牆', icon: '😊' }
    ]
  },
  'calm-room': {
    id: 'calm-room',
    islandId: 'calm-station',
    npcId: 'nuannuan',
    title: '情緒降溫站・冷靜角',
    subtitle: '與暖暖聊聊，或點點看室內的「情緒溫度計」、「呼吸沙漏」與「安心行動轉盤」',
    wallColor: '#F5F2E6',
    wallAccent: '#DCEADB',
    floorColor: '#DFC7A4',
    bgHex: '#DFEAE0',
    props: [
      { id: 'thermometer', label: '情緒溫度計', icon: '🌡️' },
      { id: 'emotion-cards', label: '情緒辨識卡', icon: '🃏' },
      { id: 'breathing', label: '呼吸練習沙漏', icon: '⏳' },
      { id: 'calm-wheel', label: '安心行動轉盤', icon: '🎡' }
    ]
  },
  'dialogue-room': {
    id: 'dialogue-room',
    islandId: 'dialogue-studio',
    npcId: 'yanyan',
    title: '對話翻譯社・溫暖郵局',
    subtitle: '和郵務長言言一起練習，把急切的話翻譯成彼此聽得進去的「我訊息」',
    wallColor: '#F0F6FA',
    wallAccent: '#D2E4F1',
    floorColor: '#D9BC96',
    bgHex: '#D8E7F0',
    props: [
      { id: 'speech-translator', label: '好好說話翻譯機', icon: '📮' },
      { id: 'i-message', label: '我訊息練習桌', icon: '✉️' }
    ]
  },
  'friendship-room': {
    id: 'friendship-room',
    islandId: 'friendship-harbor',
    npcId: 'xiaofan',
    title: '人際交友港・燈塔航海工作室',
    subtitle: '在領航員小帆的工作室，透過航海圖與友誼小卡陪孩子練習相處與界線',
    wallColor: '#FAF5E4',
    wallAccent: '#F3E3B6',
    floorColor: '#CFA97B',
    bgHex: '#EBE4CF',
    props: [
      { id: 'friendship-cards', label: '友誼情境小卡', icon: '⛵' },
      { id: 'boundary-compass', label: '人際界線羅盤', icon: '🧭' }
    ]
  },
  'courage-room': {
    id: 'courage-room',
    islandId: 'courage-island',
    npcId: 'ayue',
    title: '勇氣挑戰島・登山小木屋',
    subtitle: '與嚮導阿岳一起看看山峰地圖，把「我做不到」轉彎成「我可以一步一步試試看」',
    wallColor: '#F3EFE4',
    wallAccent: '#D5E5CE',
    floorColor: '#C99F73',
    bgHex: '#DBE6D6',
    props: [
      { id: 'mindset-cards', label: '想法轉彎卡', icon: '⛰️' },
      { id: 'courage-log', label: '勇氣小任務本', icon: '🚩' }
    ]
  },
  'safe-room': {
    id: 'safe-room',
    islandId: 'safe-bay',
    npcId: 'yueyue',
    title: '安心陪伴灣・星光樹屋',
    subtitle: '和月月一起把說不出口的害怕放進擔心盒，練習讓身體慢慢安定的方法',
    wallColor: '#F3EFFA',
    wallAccent: '#E2DAF4',
    floorColor: '#D2B59A',
    bgHex: '#DFDAF0',
    props: [
      { id: 'worry-box', label: '安心擔心盒', icon: '🌙' },
      { id: 'five-senses', label: '五感安定練習', icon: '✨' }
    ]
  },
  'energy-room': {
    id: 'energy-room',
    islandId: 'parent-energy',
    npcId: 'mumu',
    title: '家長能量站・玻璃溫室咖啡館',
    subtitle: '給正在努力的你一杯熱茶——和沐沐聊一聊，留三分鐘給自己深呼吸',
    wallColor: '#FAF2F0',
    wallAccent: '#F2D9D9',
    floorColor: '#DFC3A6',
    bgHex: '#EFE0DE',
    props: [
      { id: 'parent-breathe', label: '三分鐘喘息茶桌', icon: '🍵' },
      { id: 'self-care-cards', label: '家長自我照顧卡', icon: '🌷' }
    ]
  }
};

function stdMat(THREE, hex, roughness = 0.8) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex),
    roughness,
    metalness: 0.02
  });
}

function addPottedPlant(THREE, parent, x, y, z, scale = 1, leafHex = '#7EB574') {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.17, 0.32, 12), stdMat(THREE, '#D68D6A', 0.85));
  pot.position.y = 0.16;
  pot.castShadow = true;
  g.add(pot);
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 12), stdMat(THREE, '#6D523E', 0.95));
  soil.position.y = 0.31;
  g.add(soil);
  const leafMat = stdMat(THREE, leafHex, 0.8);
  [[0, 0.56, 0, 0.24], [-0.15, 0.48, 0.1, 0.17], [0.16, 0.5, -0.08, 0.18], [0.02, 0.72, 0.04, 0.16]].forEach(([lx, ly, lz, r]) => {
    const lf = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), leafMat);
    lf.position.set(lx, ly, lz);
    lf.castShadow = true;
    g.add(lf);
  });
  parent.add(g);
  return g;
}

function addCozySofa(THREE, parent, x, y, z, rotY = 0, hex = '#FFF7EA', cushionHex = '#F0A286') {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const fabric = stdMat(THREE, hex, 0.86);
  const wood = stdMat(THREE, '#9B6F4B', 0.85);
  const cush = stdMat(THREE, cushionHex, 0.84);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.36, 0.92), fabric);
  seat.position.y = 0.34;
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.65, 0.24), fabric);
  back.position.set(0, 0.72, -0.36);
  back.castShadow = true;
  g.add(back);

  [-0.95, 0.95].forEach((ax) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.52, 0.92), fabric);
    arm.position.set(ax, 0.54, 0);
    arm.castShadow = true;
    g.add(arm);
  });

  [[-0.85, -0.34], [0.85, -0.34], [-0.85, 0.34], [0.85, 0.34]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.18, 8), wood);
    leg.position.set(lx, 0.09, lz);
    g.add(leg);
  });

  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.16), cush);
  pillow.position.set(-0.62, 0.66, -0.14);
  pillow.rotation.set(-0.2, 0.25, 0.12);
  pillow.castShadow = true;
  g.add(pillow);

  parent.add(g);
  return g;
}

function addBookshelf(THREE, parent, x, y, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const wood = stdMat(THREE, '#C69769', 0.85);
  const backMat = stdMat(THREE, '#EBD6B9', 0.88);

  const frameBack = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.05, 0.08), backMat);
  frameBack.position.set(0, 1.04, -0.2);
  g.add(frameBack);

  [-0.78, 0.78].forEach((sx) => {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.08, 0.46), wood);
    side.position.set(sx, 1.04, 0);
    side.castShadow = true;
    g.add(side);
  });

  [0.06, 0.7, 1.35, 2.02].forEach((sy) => {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.08, 0.46), wood);
    plank.position.set(0, sy, 0);
    plank.castShadow = true;
    g.add(plank);
  });

  const bookColors = ['#E8845C', '#72A7CC', '#E5B447', '#83B879', '#A99BD8', '#E98989', '#FFF5E1'];
  [0.28, 0.92, 1.57].forEach((rowY, rIdx) => {
    for (let i = 0; i < 6; i++) {
      const h = 0.32 + ((i + rIdx) % 3) * 0.06;
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, h, 0.28),
        stdMat(THREE, bookColors[(i + rIdx * 2) % bookColors.length], 0.76)
      );
      b.position.set(-0.56 + i * 0.22, rowY + (h - 0.34) * 0.5, 0.02);
      b.castShadow = true;
      g.add(b);
    }
  });

  parent.add(g);
  return g;
}

function addWindow(THREE, parent, x, y, z, rotY = 0, frameHex = '#FFF8EC', isNight = false) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const frameMat = stdMat(THREE, frameHex, 0.8);
  const skyPane = new THREE.MeshBasicMaterial({ color: isNight ? 0x2c4266 : 0xccecf7 });

  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.3), skyPane);
  glass.position.z = 0.02;
  g.add(glass);

  const sill = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.1, 0.24), frameMat);
  sill.position.set(0, -0.7, 0.08);
  g.add(sill);

  const topFrame = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.1, 0.14), frameMat);
  topFrame.position.set(0, 0.7, 0.04);
  g.add(topFrame);

  [-0.78, 0, 0.78].forEach((fx) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.42, 0.12), frameMat);
    bar.position.set(fx, 0, 0.04);
    g.add(bar);
  });
  const midBar = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.07, 0.12), frameMat);
  midBar.position.set(0, 0, 0.04);
  g.add(midBar);

  parent.add(g);
  return { group: g, glassMat: skyPane };
}

export class InteriorManager {
  constructor({ THREE, labelsLayer, onClickNpc, onClickProp, onClickExit }) {
    this.THREE = THREE;
    this.labelsLayer = labelsLayer;
    this.onClickNpc = onClickNpc;
    this.onClickProp = onClickProp;
    this.onClickExit = onClickExit;

    this.activeRoomId = null;
    this.scene = null;
    this.camera = null;
    this.npcCtrl = null;
    this.playerCtrl = null;
    this.npcMeta = null;
    this.hitTargets = []; // Meshes with userData.interactiveType ('npc'|'prop'|'exit')
    this.propVisuals = []; // { id, label, icon, anchor, ring, labelEl, animFn }
    this.npcLabelEl = null;
    this.playerLabelEl = null;
    this.exitLabelEl = null;
    this.exitRing = null;
    this.exitPos = new THREE.Vector3(1.85, 0.03, 2.35);
    this.exitingWalk = null; // { startPos, elapsed, duration, doneCb }
    this.windowGlassMats = [];
    this.warmLights = [];
    this.isDialogueFocused = false;
    this.defaultCamPos = new THREE.Vector3(6.8, 6.2, 6.8);
    this.defaultCamTarget = new THREE.Vector3(-0.3, 1.05, -0.2);
    this.focusCamPos = new THREE.Vector3(3.4, 2.7, 3.8);
    this.focusCamTarget = new THREE.Vector3(-1.3, 1.15, -1.0);
    this.camPos = new THREE.Vector3();
    this.camTarget = new THREE.Vector3();
    this.roomClock = 0;
    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();
    this.hoveredTarget = null;
  }

  loadRoom({ roomId, npcSpec, travelerSpec, travelerNickname = '小島旅人', isNight = false }) {
    this.dispose();

    const THREE = this.THREE;
    const meta = ROOM_METADATA[roomId] || ROOM_METADATA['calm-room'];
    this.activeRoomId = meta.id;
    this.npcMeta = npcSpec;
    this.roomClock = 0;
    this.isDialogueFocused = false;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isNight ? '#243045' : meta.bgHex);
    this.scene = scene;

    // 柔和斜俯視剖面娃娃屋攝影機
    const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.2, 80);
    this.defaultCamPos.set(6.9, 6.1, 6.9);
    this.defaultCamTarget.set(-0.2, 1.0, -0.2);
    if (window.innerWidth < 768) {
      this.defaultCamPos.set(8.2, 7.6, 8.2);
      this.defaultCamTarget.set(-0.15, 0.85, -0.15);
    }
    camera.position.copy(this.defaultCamPos);
    camera.lookAt(this.defaultCamTarget);
    this.camPos.copy(this.defaultCamPos);
    this.camTarget.copy(this.defaultCamTarget);
    this.camera = camera;

    // 柔和室內光影
    const hemi = new THREE.HemisphereLight(isNight ? 0xb5c9f0 : 0xfffcf2, isNight ? 0x3b354d : 0xdccbb8, isNight ? 0.72 : 1.18);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(isNight ? 0xcad9ff : 0xfff2d8, isNight ? 0.62 : 1.12);
    sun.position.set(5.5, 9.0, 5.2);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 26;
    const sb = 6.5;
    sun.shadow.camera.left = -sb;
    sun.shadow.camera.right = sb;
    sun.shadow.camera.top = sb;
    sun.shadow.camera.bottom = -sb;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    const cozyLampLight = new THREE.PointLight(0xffd79b, isNight ? 1.55 : 0.75, 13, 1.6);
    cozyLampLight.position.set(-1.5, 2.8, -1.2);
    scene.add(cozyLampLight);
    this.warmLights.push(cozyLampLight);

    // 剖面娃娃屋結構（地板＋米白底台＋左後牆＋右後牆＋踢腳板）
    const roomSize = 6.6;
    const half = roomSize / 2;
    const wallH = 3.45;
    const wallThick = 0.24;

    const baseSlab = new THREE.Mesh(
      new THREE.BoxGeometry(roomSize + 0.5, 0.42, roomSize + 0.5),
      stdMat(THREE, '#F5ECD8', 0.88)
    );
    baseSlab.position.set(0, -0.23, 0);
    baseSlab.receiveShadow = true;
    scene.add(baseSlab);

    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(roomSize, 0.08, roomSize),
      stdMat(THREE, meta.floorColor, 0.84)
    );
    floor.position.y = -0.02;
    floor.receiveShadow = true;
    scene.add(floor);

    // 木紋地板細條裝飾
    const plankMat = stdMat(THREE, meta.floorColor, 0.9);
    plankMat.color.multiplyScalar(0.93);
    for (let i = -2.6; i <= 2.6; i += 0.86) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(roomSize - 0.1, 0.015, 0.03), plankMat);
      line.position.set(0, 0.022, i);
      scene.add(line);
    }

    const wallMat = stdMat(THREE, meta.wallColor, 0.86);
    const wallAccentMat = stdMat(THREE, meta.wallAccent, 0.86);

    // 左後牆（沿 Z 軸，X = -half）
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallH, roomSize + wallThick), wallMat);
    leftWall.position.set(-half - wallThick / 2, wallH / 2 - 0.04, -wallThick / 2);
    leftWall.receiveShadow = true;
    leftWall.castShadow = true;
    scene.add(leftWall);

    // 右後牆（沿 X 軸，Z = -half）
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(roomSize + wallThick, wallH, wallThick), wallAccentMat);
    backWall.position.set(-wallThick / 2, wallH / 2 - 0.04, -half - wallThick / 2);
    backWall.receiveShadow = true;
    backWall.castShadow = true;
    scene.add(backWall);

    // 牆腳柔和木質踢腳板
    const trimMat = stdMat(THREE, '#FFFBF2', 0.82);
    const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, roomSize), trimMat);
    trimL.position.set(-half + 0.03, 0.12, 0);
    scene.add(trimL);
    const trimB = new THREE.Mesh(new THREE.BoxGeometry(roomSize, 0.24, 0.06), trimMat);
    trimB.position.set(0, 0.12, -half + 0.03);
    scene.add(trimB);

    // 圓形溫暖地毯
    const rug = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.75, 0.035, 28),
      stdMat(THREE, meta.wallAccent, 0.92)
    );
    rug.position.set(0.15, 0.025, 0.2);
    rug.receiveShadow = true;
    scene.add(rug);

    // 遊戲感 3D 門口出口腳踏墊＋發光指向箭頭＋可點擊光圈（點一下旅人就會走到門口離開房間！）
    this.exitPos.set(1.85, 0.03, 2.35);
    const doorMat = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.04, 0.72),
      stdMat(THREE, '#D69F6E', 0.88)
    );
    doorMat.position.set(this.exitPos.x, 0.025, this.exitPos.z);
    doorMat.receiveShadow = true;
    scene.add(doorMat);

    const doorMatBorder = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.048, 0.52),
      stdMat(THREE, '#FFF6E3', 0.9)
    );
    doorMatBorder.position.set(this.exitPos.x, 0.026, this.exitPos.z);
    scene.add(doorMatBorder);

    const exitArrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.34, 3),
      new THREE.MeshStandardMaterial({
        color: 0xe8845c,
        emissive: 0xe8845c,
        emissiveIntensity: 0.45,
        roughness: 0.4
      })
    );
    exitArrow.rotation.x = Math.PI / 2;
    exitArrow.position.set(this.exitPos.x, 0.09, this.exitPos.z + 0.04);
    scene.add(exitArrow);

    const exitRing = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.8, 24),
      new THREE.MeshBasicMaterial({
        color: 0xe8845c,
        transparent: true,
        opacity: 0.46,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    exitRing.rotation.x = -Math.PI / 2;
    exitRing.position.set(this.exitPos.x, 0.055, this.exitPos.z);
    scene.add(exitRing);
    this.exitRing = exitRing;

    const exitHit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.82, 0.82, 0.9, 12),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    exitHit.position.set(this.exitPos.x, 0.45, this.exitPos.z);
    exitHit.userData = { interactiveType: 'exit' };
    scene.add(exitHit);
    this.hitTargets.push(exitHit);
    this.exitingWalk = null;

    // 窗戶（裝在右後牆右側）
    const win = addWindow(THREE, scene, 1.45, 2.05, -half + 0.02, 0, '#FFF9EE', isNight);
    this.windowGlassMats.push(win.glassMat);

    // 依據不同房間建置專屬家具與可點擊 3D 互動物件
    this._buildRoomSpecificDecor(meta.id, scene, isNight);

    // 建立室內 NPC 角色（獨立於旅人，保留專屬外型與生活動態）
    const npcPos = new THREE.Vector3(-1.35, 0.03, -1.05);
    if (meta.id === 'dialogue-room') npcPos.set(-1.1, 0.03, -1.5);
    else if (meta.id === 'energy-room') npcPos.set(-1.45, 0.03, -1.1);

    const npcCtrl = buildClayCharacter(THREE, npcSpec || { id: meta.npcId });
    npcCtrl.root.position.copy(npcPos);
    npcCtrl.root.rotation.y = 0.65;
    npcCtrl.root.scale.setScalar(1.08);
    scene.add(npcCtrl.root);
    this.npcCtrl = npcCtrl;

    // NPC 點擊熱區 + 腳底柔和光圈
    const npcHit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.68, 2.0, 12),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    npcHit.position.set(npcPos.x, 1.0, npcPos.z);
    npcHit.userData = { interactiveType: 'npc', npcId: npcSpec?.id || meta.npcId };
    scene.add(npcHit);
    this.hitTargets.push(npcHit);

    const npcRing = new THREE.Mesh(
      new THREE.RingGeometry(0.54, 0.72, 24),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(npcSpec?.themeColor || '#E8845C'),
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    npcRing.rotation.x = -Math.PI / 2;
    npcRing.position.set(npcPos.x, 0.055, npcPos.z);
    scene.add(npcRing);
    this.npcRing = npcRing;

    // 建立玩家旅人角色（進入室內後站在溫暖的玄關地毯旁面向 NPC）
    const playerCtrl = buildClayCharacter(THREE, travelerSpec || { id: 'forest' });
    playerCtrl.root.position.set(1.15, 0.03, 1.35);
    playerCtrl.root.rotation.y = Math.atan2(npcPos.x - 1.15, npcPos.z - 1.35);
    playerCtrl.root.scale.setScalar(1.06);
    playerCtrl.waveTimer = 1.6;
    scene.add(playerCtrl.root);
    this.playerCtrl = playerCtrl;

    // 更新對話拉近鏡頭焦點：把 NPC 與室內傢俱漂亮構圖在畫面上半 62% 可視區，絕不被底部遊戲對話框遮擋！
    this.focusCamTarget.set(npcPos.x + 0.55, 0.42, npcPos.z + 0.35);
    this.focusCamPos.set(npcPos.x + 4.2, 3.15, npcPos.z + 4.4);

    // 建立室內 2D 懸浮互動提示標籤
    this._createRoomLabels(npcSpec, travelerNickname);

    return meta;
  }

  _registerInteractiveProp({ id, label, icon, group, anchorPos, hitRadius = 0.7, hitHeight = 1.3, ringColor = '#E8845C', animFn = null }) {
    const THREE = this.THREE;
    const hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(hitRadius, hitRadius, hitHeight, 10),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hitMesh.position.set(anchorPos.x, hitHeight * 0.5, anchorPos.z);
    hitMesh.userData = { interactiveType: 'prop', propId: id };
    this.scene.add(hitMesh);
    this.hitTargets.push(hitMesh);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(hitRadius * 0.72, hitRadius * 0.94, 22),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(ringColor),
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(anchorPos.x, 0.052, anchorPos.z);
    this.scene.add(ring);

    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'interior-prop-label';
    el.dataset.propId = id;
    el.innerHTML = `<span class="prop-ico" aria-hidden="true">${icon}</span><span>${label}</span>`;
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onClickProp?.(id);
    });
    this.labelsLayer.appendChild(el);

    this.propVisuals.push({
      id,
      label,
      icon,
      group,
      anchor: new THREE.Vector3(anchorPos.x, anchorPos.y, anchorPos.z),
      ring,
      labelEl: el,
      animFn
    });
  }

  _buildRoomSpecificDecor(roomId, scene, isNight) {
    const THREE = this.THREE;
    const wood = stdMat(THREE, '#B6875B', 0.85);
    const cream = stdMat(THREE, '#FFF9EE', 0.82);

    if (roomId === 'welcome-room') {
      // 小花老師的家：沙發、書櫃、小茶几、情緒臉譜牆、親職資源地圖、盆栽
      addCozySofa(THREE, scene, -2.1, 0, 0.5, Math.PI / 2, '#FFF7EA', '#F2A384');
      addBookshelf(THREE, scene, -2.95, 0, -1.75, Math.PI / 2);
      addPottedPlant(THREE, scene, 2.35, 0, -2.3, 1.15);
      addPottedPlant(THREE, scene, -2.55, 0, 2.45, 0.95);

      // 小茶几與溫熱茶杯
      const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 18), wood);
      tableTop.position.set(-0.4, 0.46, 0.55);
      tableTop.castShadow = true;
      scene.add(tableTop);
      const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.44, 10), wood);
      tableLeg.position.set(-0.4, 0.22, 0.55);
      scene.add(tableLeg);

      // 親職資源地圖掛畫（可互動）
      const mapGroup = new THREE.Group();
      mapGroup.position.set(-0.7, 1.95, -3.22);
      const mapFrame = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.15, 0.08), stdMat(THREE, '#B8875A', 0.8));
      mapGroup.add(mapFrame);
      const mapSea = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.96, 0.095), stdMat(THREE, '#9DD4DC', 0.8));
      mapGroup.add(mapSea);
      const dotColors = ['#E8845C', '#72A7CC', '#E5B447', '#E98989', '#83B879', '#A99BD8'];
      dotColors.forEach((hex, idx) => {
        const a = (idx / 6) * Math.PI * 2;
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), stdMat(THREE, hex, 0.6));
        dot.position.set(Math.cos(a) * 0.45, Math.sin(a) * 0.28, 0.07);
        mapGroup.add(dot);
      });
      scene.add(mapGroup);
      this._registerInteractiveProp({
        id: 'resource-map',
        label: '親職資源地圖',
        icon: '🗺️',
        group: mapGroup,
        anchorPos: new THREE.Vector3(-0.7, 2.7, -2.75),
        hitRadius: 0.78,
        hitHeight: 2.5,
        ringColor: '#E8845C'
      });

      // 情緒臉譜牆（可互動）
      const faceWall = new THREE.Group();
      faceWall.position.set(-3.22, 1.95, 0.6);
      faceWall.rotation.y = Math.PI / 2;
      ['#F2A384', '#F4D57D', '#9DC991', '#9EC4E0'].forEach((hex, idx) => {
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 14), stdMat(THREE, hex, 0.7));
        disc.rotation.x = Math.PI / 2;
        disc.position.set(-0.72 + idx * 0.48, 0, 0);
        faceWall.add(disc);
      });
      scene.add(faceWall);
      this._registerInteractiveProp({
        id: 'emotion-wall',
        label: '情緒臉譜牆',
        icon: '😊',
        group: faceWall,
        anchorPos: new THREE.Vector3(-2.65, 2.4, 0.6),
        hitRadius: 0.75,
        hitHeight: 2.4,
        ringColor: '#E5B447'
      });
      return;
    }

    if (roomId === 'calm-room') {
      // 情緒降溫站（暖暖）：軟抱枕冷靜角、立體發光情緒溫度計、情緒辨識卡桌、4-6 呼吸沙漏、安心行動轉盤、暖落地燈
      addCozySofa(THREE, scene, -2.25, 0, 0.9, Math.PI / 2, '#FFF7EA', '#83B879');
      addPottedPlant(THREE, scene, -2.65, 0, -2.55, 1.25, '#86BD7D');
      addPottedPlant(THREE, scene, 2.55, 0, -2.4, 1.0, '#72A86E');

      // 溫暖落地燈
      const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.08, 12), wood);
      lampBase.position.set(-2.5, 0.04, 2.25);
      scene.add(lampBase);
      const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 8), wood);
      lampPole.position.set(-2.5, 0.92, 2.25);
      scene.add(lampPole);
      const lampShade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.42, 0.44, 14),
        new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffcf7a, emissiveIntensity: isNight ? 0.85 : 0.42, roughness: 0.5 })
      );
      lampShade.position.set(-2.5, 1.88, 2.25);
      scene.add(lampShade);

      // 軟抱枕區（冷靜角）
      const cushColors = ['#F29F7E', '#A8CFA0', '#F5D68A'];
      cushColors.forEach((hex, idx) => {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), stdMat(THREE, hex, 0.88));
        puff.scale.set(1.15, 0.52, 1.15);
        puff.position.set(-1.35 + idx * 0.55, 0.18, 1.85 - (idx % 2) * 0.32);
        puff.castShadow = true;
        scene.add(puff);
      });

      // 互動道具 1：立體發光情緒溫度計（高立於後牆中央，最顯眼！）
      const thermoGroup = new THREE.Group();
      thermoGroup.position.set(-0.35, 0, -2.45);
      const tStand = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.46, 0.14, 16), wood);
      tStand.position.y = 0.07;
      tStand.castShadow = true;
      thermoGroup.add(tStand);
      const tShell = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 1.35, 8, 14), cream);
      tShell.position.y = 1.05;
      tShell.castShadow = true;
      thermoGroup.add(tShell);
      const thermoBulbMat = new THREE.MeshStandardMaterial({
        color: 0xe8845c,
        emissive: 0xe8845c,
        emissiveIntensity: 0.45,
        roughness: 0.35
      });
      const tBulb = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 12), thermoBulbMat);
      tBulb.position.set(0, 0.36, 0.08);
      thermoGroup.add(tBulb);
      const tBar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 1.15, 12), thermoBulbMat);
      tBar.position.set(0, 0.98, 0.15);
      thermoGroup.add(tBar);
      // 刻度條
      for (let i = 0; i < 5; i++) {
        const tick = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.028, 0.03), stdMat(THREE, '#7A6A5A', 0.8));
        tick.position.set(0.18, 0.62 + i * 0.22, 0.18);
        thermoGroup.add(tick);
      }
      scene.add(thermoGroup);

      const cWarm = new THREE.Color('#E8845C');
      const cMid = new THREE.Color('#F2C572');
      const cCool = new THREE.Color('#83B879');
      const tmpC = new THREE.Color();
      this._registerInteractiveProp({
        id: 'thermometer',
        label: '情緒溫度計',
        icon: '🌡️',
        group: thermoGroup,
        anchorPos: new THREE.Vector3(-0.35, 2.25, -2.45),
        hitRadius: 0.68,
        hitHeight: 2.1,
        ringColor: '#E8845C',
        animFn: (t) => {
          const p = (Math.sin(t * 0.85) + 1) * 0.5;
          if (p < 0.5) tmpC.lerpColors(cWarm, cMid, p * 2);
          else tmpC.lerpColors(cMid, cCool, (p - 0.5) * 2);
          thermoBulbMat.color.copy(tmpC);
          thermoBulbMat.emissive.copy(tmpC);
          tBar.scale.y = 0.45 + (1 - p) * 0.55;
        }
      });

      // 互動道具 2：情緒辨識卡（木質矮桌＋彩色卡片）
      const cardGroup = new THREE.Group();
      cardGroup.position.set(0.55, 0, -0.35);
      const lowTable = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.1, 0.82), wood);
      lowTable.position.y = 0.52;
      lowTable.castShadow = true;
      cardGroup.add(lowTable);
      [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]].forEach(([lx, lz]) => {
        const l = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.5, 8), wood);
        l.position.set(lx, 0.25, lz);
        cardGroup.add(l);
      });
      ['#E8845C', '#72A7CC', '#E5B447', '#A99BD8'].forEach((hex, idx) => {
        const card = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.026, 0.32), stdMat(THREE, hex, 0.65));
        card.position.set(-0.36 + idx * 0.24, 0.59 + idx * 0.004, (idx % 2 === 0 ? -0.06 : 0.08));
        card.rotation.y = (idx - 1.5) * 0.18;
        cardGroup.add(card);
      });
      scene.add(cardGroup);
      this._registerInteractiveProp({
        id: 'emotion-cards',
        label: '情緒辨識卡',
        icon: '🃏',
        group: cardGroup,
        anchorPos: new THREE.Vector3(0.55, 1.15, -0.35),
        hitRadius: 0.72,
        hitHeight: 1.0,
        ringColor: '#E5B447'
      });

      // 互動道具 3：呼吸練習小沙漏
      const hourGroup = new THREE.Group();
      hourGroup.position.set(2.1, 0, -0.6);
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.68, 12), stdMat(THREE, '#E8D5B7', 0.82));
      ped.position.y = 0.34;
      ped.castShadow = true;
      hourGroup.add(ped);
      const hgTop = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.32, 12), new THREE.MeshStandardMaterial({ color: 0xa9e0df, transparent: true, opacity: 0.82, roughness: 0.2 }));
      hgTop.rotation.x = Math.PI;
      hgTop.position.y = 1.14;
      hourGroup.add(hgTop);
      const hgBot = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.32, 12), new THREE.MeshStandardMaterial({ color: 0xf4cf84, transparent: true, opacity: 0.88, roughness: 0.3 }));
      hgBot.position.y = 0.84;
      hourGroup.add(hgBot);
      const cap1 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 12), wood);
      cap1.position.y = 0.69;
      const cap2 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 12), wood);
      cap2.position.y = 1.31;
      hourGroup.add(cap1, cap2);
      scene.add(hourGroup);
      this._registerInteractiveProp({
        id: 'breathing',
        label: '呼吸練習沙漏',
        icon: '⏳',
        group: hourGroup,
        anchorPos: new THREE.Vector3(2.1, 1.72, -0.6),
        hitRadius: 0.56,
        hitHeight: 1.5,
        ringColor: '#72A7CC',
        animFn: (t) => {
          const s = 1 + Math.sin(t * 1.1) * 0.07;
          hgTop.scale.setScalar(s);
          hgBot.scale.setScalar(2 - s);
        }
      });

      // 互動道具 4：安心行動轉盤（立式彩色圓轉盤）
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(1.55, 0, -2.35);
      const wStand = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 1.15, 10), wood);
      wStand.position.y = 0.58;
      wheelGroup.add(wStand);
      const wDiscGroup = new THREE.Group();
      wDiscGroup.position.set(0, 1.32, 0.08);
      const wColors = ['#E8845C', '#E5B447', '#83B879', '#72A7CC', '#A99BD8', '#E98989'];
      wColors.forEach((hex, idx) => {
        const seg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.55, 0.55, 0.08, 8, 1, false, (idx / 6) * Math.PI * 2, Math.PI / 3),
          stdMat(THREE, hex, 0.72)
        );
        seg.rotation.x = Math.PI / 2;
        wDiscGroup.add(seg);
      });
      const wHub = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), cream);
      wHub.position.z = 0.05;
      wDiscGroup.add(wHub);
      wheelGroup.add(wDiscGroup);
      scene.add(wheelGroup);
      this._registerInteractiveProp({
        id: 'calm-wheel',
        label: '安心行動轉盤',
        icon: '🎡',
        group: wheelGroup,
        anchorPos: new THREE.Vector3(1.55, 2.2, -2.35),
        hitRadius: 0.65,
        hitHeight: 1.9,
        ringColor: '#83B879',
        animFn: (t) => {
          wDiscGroup.rotation.z = Math.sin(t * 0.55) * 0.65;
        }
      });
      return;
    }

    if (roomId === 'dialogue-room') {
      // 對話翻譯社（言言）：木質郵局櫃檯、信件分類櫃、好好說話翻譯機、我訊息練習桌、紙飛機
      const counter = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.92, 0.72), stdMat(THREE, '#C49567', 0.84));
      counter.position.set(-0.6, 0.46, -0.8);
      counter.castShadow = true;
      scene.add(counter);
      const counterTop = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.08, 0.84), cream);
      counterTop.position.set(-0.6, 0.94, -0.8);
      scene.add(counterTop);
      addBookshelf(THREE, scene, -2.95, 0, -1.3, Math.PI / 2);
      addPottedPlant(THREE, scene, 2.4, 0, -2.3, 1.05);

      // 好好說話翻譯機（可愛復古藍色機器＋收發信槽）
      const mach = new THREE.Group();
      mach.position.set(1.55, 0, -1.9);
      const mBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.68), stdMat(THREE, '#72A7CC', 0.68));
      mBody.position.y = 0.6;
      mBody.castShadow = true;
      mach.add(mBody);
      const mScreen = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.38, 0.06), stdMat(THREE, '#FFF6D8', 0.4));
      mScreen.position.set(0, 0.82, 0.34);
      mach.add(mScreen);
      const mDial = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 12), stdMat(THREE, '#E8845C', 0.6));
      mDial.rotation.x = Math.PI / 2;
      mDial.position.set(-0.22, 0.44, 0.36);
      mach.add(mDial);
      scene.add(mach);
      this._registerInteractiveProp({
        id: 'speech-translator',
        label: '好好說話翻譯機',
        icon: '📮',
        group: mach,
        anchorPos: new THREE.Vector3(1.55, 1.6, -1.9),
        hitRadius: 0.7,
        hitHeight: 1.4,
        ringColor: '#72A7CC'
      });

      // 我訊息信紙桌
      const desk = new THREE.Group();
      desk.position.set(-1.6, 0, 1.35);
      const dTop = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.85), wood);
      dTop.position.y = 0.65;
      desk.add(dTop);
      [[-0.55, -0.32], [0.55, -0.32], [-0.55, 0.32], [0.55, 0.32]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.65, 8), wood);
        leg.position.set(lx, 0.32, lz);
        desk.add(leg);
      });
      const letter = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.3), cream);
      letter.position.set(0, 0.71, 0);
      desk.add(letter);
      scene.add(desk);
      this._registerInteractiveProp({
        id: 'i-message',
        label: '我訊息練習桌',
        icon: '✉️',
        group: desk,
        anchorPos: new THREE.Vector3(-1.6, 1.3, 1.35),
        hitRadius: 0.75,
        hitHeight: 1.1,
        ringColor: '#E5B447'
      });
      return;
    }

    if (roomId === 'friendship-room') {
      // 人際交友港（小帆）：船舵、航海圖桌、望遠鏡、友誼卡片、界線羅盤
      const chartTable = new THREE.Group();
      chartTable.position.set(0.35, 0, -0.4);
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 1.05), wood);
      top.position.y = 0.68;
      top.castShadow = true;
      chartTable.add(top);
      [[-0.68, -0.4], [0.68, -0.4], [-0.68, 0.4], [0.68, 0.4]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.66, 8), wood);
        leg.position.set(lx, 0.33, lz);
        chartTable.add(leg);
      });
      const mapScroll = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.03, 0.72), stdMat(THREE, '#FAF0D1', 0.8));
      mapScroll.position.y = 0.75;
      chartTable.add(mapScroll);
      scene.add(chartTable);

      // 木船舵壁掛
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.065, 8, 18), stdMat(THREE, '#9B6940', 0.8));
      wheel.position.set(-1.35, 2.05, -3.2);
      scene.add(wheel);
      addPottedPlant(THREE, scene, 2.45, 0, -2.35, 1.05);

      this._registerInteractiveProp({
        id: 'friendship-cards',
        label: '友誼情境小卡',
        icon: '⛵',
        group: chartTable,
        anchorPos: new THREE.Vector3(0.35, 1.35, -0.4),
        hitRadius: 0.85,
        hitHeight: 1.1,
        ringColor: '#E5B447'
      });

      // 人際界線羅盤立座
      const compGroup = new THREE.Group();
      compGroup.position.set(-1.95, 0, 1.25);
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 0.92, 12), stdMat(THREE, '#5B7C96', 0.8));
      stand.position.y = 0.46;
      compGroup.add(stand);
      const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 16), stdMat(THREE, '#F3CE72', 0.55));
      dial.position.y = 0.96;
      compGroup.add(dial);
      scene.add(compGroup);
      this._registerInteractiveProp({
        id: 'boundary-compass',
        label: '人際界線羅盤',
        icon: '🧭',
        group: compGroup,
        anchorPos: new THREE.Vector3(-1.95, 1.5, 1.25),
        hitRadius: 0.6,
        hitHeight: 1.3,
        ringColor: '#72A7CC'
      });
      return;
    }

    if (roomId === 'courage-room') {
      // 勇氣挑戰島（阿岳）：山峰地圖、木長椅、登山背包、想法轉彎卡、勇氣小任務本
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.42, 0.65), stdMat(THREE, '#B68456', 0.85));
      bench.position.set(-2.15, 0.21, 0.85);
      bench.rotation.y = Math.PI / 2;
      bench.castShadow = true;
      scene.add(bench);
      addPottedPlant(THREE, scene, 2.45, 0, -2.25, 1.2, '#6EA468');

      // 想法轉彎卡展示架
      const easel = new THREE.Group();
      easel.position.set(1.35, 0, -1.85);
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.92, 0.09), stdMat(THREE, '#83B879', 0.76));
      board.position.set(0, 1.2, 0);
      board.rotation.x = -0.15;
      board.castShadow = true;
      easel.add(board);
      const paper = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.1), cream);
      paper.position.set(0, 1.2, 0.02);
      paper.rotation.x = -0.15;
      easel.add(paper);
      [-0.4, 0.4].forEach((lx) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.45, 8), wood);
        leg.position.set(lx, 0.72, -0.05);
        easel.add(leg);
      });
      scene.add(easel);
      this._registerInteractiveProp({
        id: 'mindset-cards',
        label: '想法轉彎卡',
        icon: '⛰️',
        group: easel,
        anchorPos: new THREE.Vector3(1.35, 2.0, -1.85),
        hitRadius: 0.72,
        hitHeight: 1.9,
        ringColor: '#83B879'
      });

      // 勇氣小任務紀錄桌
      const logDesk = new THREE.Group();
      logDesk.position.set(-0.35, 0, 0.65);
      const dt = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.52, 0.56, 12), stdMat(THREE, '#C49668', 0.85));
      dt.position.y = 0.28;
      logDesk.add(dt);
      const book = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.36), stdMat(THREE, '#E8845C', 0.7));
      book.position.y = 0.6;
      logDesk.add(book);
      scene.add(logDesk);
      this._registerInteractiveProp({
        id: 'courage-log',
        label: '勇氣小任務本',
        icon: '🚩',
        group: logDesk,
        anchorPos: new THREE.Vector3(-0.35, 1.15, 0.65),
        hitRadius: 0.68,
        hitHeight: 1.0,
        ringColor: '#E5B447'
      });
      return;
    }

    if (roomId === 'safe-room') {
      // 安心陪伴灣（月月）：星光沙發、月亮壁飾、擔心盒、五感安定軟墊、小夜燈
      addCozySofa(THREE, scene, -2.15, 0, 0.6, Math.PI / 2, '#F7F3FC', '#B6A7E2');
      addPottedPlant(THREE, scene, 2.4, 0, -2.25, 1.05, '#9C8EC9');

      // 牆上發光彎月與星星
      const moonMat = new THREE.MeshStandardMaterial({ color: 0xfff1b0, emissive: 0xffe280, emissiveIntensity: 0.55, roughness: 0.4 });
      const moon = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.12, 10, 18, Math.PI * 1.3), moonMat);
      moon.position.set(-1.1, 2.15, -3.2);
      moon.rotation.z = 0.6;
      scene.add(moon);

      // 互動道具 1：安心擔心盒
      const boxGroup = new THREE.Group();
      boxGroup.position.set(1.25, 0, -1.75);
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.58, 0.68), wood);
      stand.position.y = 0.29;
      boxGroup.add(stand);
      const worryBox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.44), stdMat(THREE, '#A99BD8', 0.72));
      worryBox.position.y = 0.76;
      worryBox.castShadow = true;
      boxGroup.add(worryBox);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.48), stdMat(THREE, '#FCE38A', 0.55));
      lid.position.y = 0.97;
      boxGroup.add(lid);
      scene.add(boxGroup);
      this._registerInteractiveProp({
        id: 'worry-box',
        label: '安心擔心盒',
        icon: '🌙',
        group: boxGroup,
        anchorPos: new THREE.Vector3(1.25, 1.5, -1.75),
        hitRadius: 0.68,
        hitHeight: 1.3,
        ringColor: '#A99BD8'
      });

      // 互動道具 2：五感安定軟墊
      const padGroup = new THREE.Group();
      padGroup.position.set(-0.25, 0, 0.85);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.72, 0.22, 18), stdMat(THREE, '#D6CBF2', 0.88));
      pad.position.y = 0.11;
      padGroup.add(pad);
      const starLamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), moonMat);
      starLamp.position.set(0, 0.45, 0);
      padGroup.add(starLamp);
      scene.add(padGroup);
      this._registerInteractiveProp({
        id: 'five-senses',
        label: '五感安定練習',
        icon: '✨',
        group: padGroup,
        anchorPos: new THREE.Vector3(-0.25, 1.05, 0.85),
        hitRadius: 0.74,
        hitHeight: 0.9,
        ringColor: '#E5B447',
        animFn: (t) => {
          starLamp.rotation.y = t * 0.7;
          starLamp.position.y = 0.46 + Math.sin(t * 2.0) * 0.05;
        }
      });
      return;
    }

    // energy-room（家長能量站 — 沐沐）：溫室咖啡館、大量綠植、三分鐘喘息茶桌、自我照顧卡
    addCozySofa(THREE, scene, -2.15, 0, 0.75, Math.PI / 2, '#FFF6F4', '#E98989');
    addPottedPlant(THREE, scene, -2.65, 0, -2.4, 1.3, '#7CB574');
    addPottedPlant(THREE, scene, 2.5, 0, -2.35, 1.25, '#8BC082');
    addPottedPlant(THREE, scene, 2.55, 0, 1.3, 1.0, '#6FA868');

    // 三分鐘喘息茶桌
    const teaGroup = new THREE.Group();
    teaGroup.position.set(0.4, 0, -0.55);
    const tTop = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.08, 18), cream);
    tTop.position.y = 0.64;
    tTop.castShadow = true;
    teaGroup.add(tTop);
    const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 0.62, 10), wood);
    tLeg.position.y = 0.31;
    teaGroup.add(tLeg);
    const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), stdMat(THREE, '#E98989', 0.6));
    teapot.position.set(-0.14, 0.8, -0.05);
    teaGroup.add(teapot);
    const teacup = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.1, 10), cream);
    teacup.position.set(0.2, 0.73, 0.12);
    teaGroup.add(teacup);
    scene.add(teaGroup);
    this._registerInteractiveProp({
      id: 'parent-breathe',
      label: '三分鐘喘息茶桌',
      icon: '🍵',
      group: teaGroup,
      anchorPos: new THREE.Vector3(0.4, 1.3, -0.55),
      hitRadius: 0.75,
      hitHeight: 1.1,
      ringColor: '#E98989'
    });

    // 家長自我照顧卡櫃台
    const careBar = new THREE.Group();
    careBar.position.set(1.45, 0, -2.25);
    const barMesh = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.84, 0.64), stdMat(THREE, '#D6AA82', 0.85));
    barMesh.position.y = 0.42;
    careBar.add(barMesh);
    const cardBox = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.3), stdMat(THREE, '#F3B4B4', 0.7));
    cardBox.position.set(0, 0.95, 0);
    careBar.add(cardBox);
    scene.add(careBar);
    this._registerInteractiveProp({
      id: 'self-care-cards',
      label: '家長自我照顧卡',
      icon: '🌷',
      group: careBar,
      anchorPos: new THREE.Vector3(1.45, 1.5, -2.25),
      hitRadius: 0.76,
      hitHeight: 1.3,
      ringColor: '#E5B447'
    });
  }

  _createRoomLabels(npcSpec, travelerNickname) {
    const npcName = npcSpec?.name || '島民';
    const npcEl = document.createElement('button');
    npcEl.type = 'button';
    npcEl.className = 'interior-npc-label';
    npcEl.style.setProperty('--npc-accent', npcSpec?.themeColor || '#E8845C');
    npcEl.innerHTML = `<span class="npc-dot"></span><span>與 ${npcName} 對話</span>`;
    npcEl.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onClickNpc?.(npcSpec?.id);
    });
    this.labelsLayer.appendChild(npcEl);
    this.npcLabelEl = npcEl;

    const pEl = document.createElement('div');
    pEl.className = 'interior-player-badge';
    pEl.textContent = travelerNickname || '小島旅人';
    this.labelsLayer.appendChild(pEl);
    this.playerLabelEl = pEl;

    // 遊戲感室內門口「🚪 離開房間」實體位置按鈕（就在腳踏墊上方！）
    const exitEl = document.createElement('button');
    exitEl.type = 'button';
    exitEl.className = 'interior-exit-label';
    exitEl.innerHTML = '<span aria-hidden="true">🚪</span><span>離開房間</span>';
    exitEl.addEventListener('click', (e) => {
      e.stopPropagation();
      this.walkPlayerToExitAndLeave(() => this.onClickExit?.());
    });
    this.labelsLayer.appendChild(exitEl);
    this.exitLabelEl = exitEl;
  }

  walkPlayerToExitAndLeave(doneCb) {
    if (this.exitingWalk) return;
    if (!this.playerCtrl) {
      doneCb?.();
      return;
    }
    this.exitingWalk = {
      startPos: this.playerCtrl.root.position.clone(),
      elapsed: 0,
      duration: 0.62,
      doneCb
    };
  }

  setDialogueFocused(focused) {
    this.isDialogueFocused = Boolean(focused);
    if (this.npcCtrl && this.playerCtrl) {
      if (focused) {
        // 對話時 NPC 轉身面向玩家並親切點頭
        const dx = this.playerCtrl.root.position.x - this.npcCtrl.root.position.x;
        const dz = this.playerCtrl.root.position.z - this.npcCtrl.root.position.z;
        this.npcCtrl.targetYaw = Math.atan2(dx, dz);
        this.npcCtrl.nodTimer = 1.0;
      } else {
        this.npcCtrl.targetYaw = 0.65;
      }
    }
  }

  setNpcTalking(isTalking) {
    if (this.npcCtrl) {
      this.npcCtrl.isTalking = Boolean(isTalking);
    }
  }

  setNightMode(isNight) {
    if (!this.scene || !this.activeRoomId) return;
    const meta = ROOM_METADATA[this.activeRoomId];
    this.scene.background = new this.THREE.Color(isNight ? '#243045' : (meta?.bgHex || '#EAE4D3'));
    this.windowGlassMats.forEach((m) => m.color.setHex(isNight ? 0x2c4266 : 0xccecf7));
    this.warmLights.forEach((l) => { l.intensity = isNight ? 1.65 : 0.75; });
  }

  updateTravelerModel(travelerSpec, nickname) {
    if (!this.scene || !this.playerCtrl) return;
    const oldPos = this.playerCtrl.root.position.clone();
    const oldRot = this.playerCtrl.root.rotation.y;
    this.scene.remove(this.playerCtrl.root);
    disposeObject3D(this.playerCtrl.root);

    const next = buildClayCharacter(this.THREE, travelerSpec);
    next.root.position.copy(oldPos);
    next.root.rotation.y = oldRot;
    next.root.scale.setScalar(1.06);
    next.waveTimer = 1.4;
    this.scene.add(next.root);
    this.playerCtrl = next;
    if (this.playerLabelEl) this.playerLabelEl.textContent = nickname || '小島旅人';
  }

  handlePointerMove(clientX, clientY, canvas) {
    if (!this.camera || !this.hitTargets.length) return null;
    const rect = canvas.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitTargets, false);
    this.hoveredTarget = hits.length ? hits[0].object.userData : null;
    canvas.style.cursor = this.hoveredTarget ? 'pointer' : 'default';
    return this.hoveredTarget;
  }

  handleClick(clientX, clientY, canvas) {
    const hit = this.handlePointerMove(clientX, clientY, canvas);
    if (!hit) return false;
    if (hit.interactiveType === 'npc') {
      this.onClickNpc?.(hit.npcId);
      return true;
    }
    if (hit.interactiveType === 'prop') {
      this.onClickProp?.(hit.propId);
      return true;
    }
    if (hit.interactiveType === 'exit') {
      this.walkPlayerToExitAndLeave(() => this.onClickExit?.());
      return true;
    }
    return false;
  }

  resize(width, height) {
    if (!this.camera) return;
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    if (width < 768) {
      this.defaultCamPos.set(8.2, 7.6, 8.2);
      this.defaultCamTarget.set(-0.15, 0.85, -0.15);
    } else {
      this.defaultCamPos.set(6.9, 6.1, 6.9);
      this.defaultCamTarget.set(-0.2, 1.0, -0.2);
    }
  }

  update(dt, motionScale, renderer) {
    if (!this.scene || !this.camera) return;
    this.roomClock += dt;
    const t = this.roomClock;

    // 鏡頭平滑靠近或返回室內全景
    const desiredPos = this.isDialogueFocused ? this.focusCamPos : this.defaultCamPos;
    const desiredTarget = this.isDialogueFocused ? this.focusCamTarget : this.defaultCamTarget;
    const lerpSpeed = motionScale > 0 ? Math.min(1, dt * 4.5) : 1;
    this.camPos.lerp(desiredPos, lerpSpeed);
    this.camTarget.lerp(desiredTarget, lerpSpeed);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    // NPC 與玩家動畫
    if (this.npcCtrl) {
      if (typeof this.npcCtrl.targetYaw === 'number') {
        let diff = ((this.npcCtrl.targetYaw - this.npcCtrl.root.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        this.npcCtrl.root.rotation.y += diff * Math.min(1, dt * 6);
      }
      updateCharacterAnimation(this.npcCtrl, dt, t, {
        motionScale,
        talking: this.npcCtrl.isTalking
      });
    }

    if (this.playerCtrl) {
      if (this.exitingWalk) {
        this.exitingWalk.elapsed += dt;
        const p = Math.min(1, this.exitingWalk.elapsed / this.exitingWalk.duration);
        const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        this.playerCtrl.root.position.lerpVectors(this.exitingWalk.startPos, this.exitPos, eased);
        const dx = this.exitPos.x - this.exitingWalk.startPos.x;
        const dz = this.exitPos.z - this.exitingWalk.startPos.z;
        this.playerCtrl.root.rotation.y = Math.atan2(dx, dz);
        updateCharacterAnimation(this.playerCtrl, dt, t, { isMoving: true, motionScale: Math.max(motionScale, 0.5) });
        if (p >= 1) {
          const cb = this.exitingWalk.doneCb;
          this.exitingWalk = null;
          cb?.();
        }
      } else {
        updateCharacterAnimation(this.playerCtrl, dt, t, { motionScale });
      }
    }

    if (this.exitRing) {
      const hoverExit = this.hoveredTarget?.interactiveType === 'exit';
      const targetOp = hoverExit ? 0.85 : (0.36 + Math.sin(t * 2.8) * 0.16 * motionScale);
      this.exitRing.material.opacity += (targetOp - this.exitRing.material.opacity) * Math.min(1, dt * 8);
    }

    if (this.npcRing) {
      this.npcRing.material.opacity = 0.36 + Math.sin(t * 2.4) * 0.14 * motionScale;
    }

    this.propVisuals.forEach((pv, idx) => {
      if (motionScale > 0 && pv.animFn) pv.animFn(t);
      const isHover = this.hoveredTarget?.propId === pv.id;
      const targetOp = isHover ? 0.78 : (0.3 + Math.sin(t * 2.2 + idx) * 0.1 * motionScale);
      pv.ring.material.opacity += (targetOp - pv.ring.material.opacity) * Math.min(1, dt * 8);
    });

    renderer.render(this.scene, this.camera);
    this._updateProjectedLabels();
  }

  _updateProjectedLabels() {
    if (!this.camera) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const hideAll = this.isDialogueFocused;
    const v = new this.THREE.Vector3();

    // 室內已省略冗餘的玩家頭頂名牌，避免遮住中央道具或 NPC
    if (this.playerLabelEl) {
      this.playerLabelEl.style.opacity = '0';
      this.playerLabelEl.style.pointerEvents = 'none';
    }

    const safeTop = vw < 768 ? 116 : 92;
    const safeBottom = vw < 768 ? vh - 92 : vh - 86;
    const safeLeft = 68;
    const safeRight = vw - 68;

    const items = [];
    const queueItem = (el, pos3, estW = 128, estH = 38) => {
      if (!el) return;
      if (hideAll) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }
      v.copy(pos3).project(this.camera);
      if (v.z > 1) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }
      const x = Math.max(safeLeft, Math.min(safeRight, (v.x * 0.5 + 0.5) * vw));
      const y = Math.max(safeTop, Math.min(safeBottom, (-v.y * 0.5 + 0.5) * vh));
      const rect = el.getBoundingClientRect();
      items.push({
        el,
        x,
        y,
        w: rect.width > 20 ? rect.width + 10 : estW,
        h: rect.height > 16 ? rect.height + 10 : estH
      });
    };

    if (this.npcCtrl && this.npcLabelEl) {
      queueItem(
        this.npcLabelEl,
        new this.THREE.Vector3(this.npcCtrl.root.position.x, 2.08, this.npcCtrl.root.position.z),
        124,
        38
      );
    }

    this.propVisuals.forEach((pv) => {
      queueItem(pv.labelEl, pv.anchor, 126, 38);
    });

    if (this.exitLabelEl) {
      queueItem(
        this.exitLabelEl,
        new this.THREE.Vector3(this.exitPos.x, 0.72, this.exitPos.z),
        112,
        38
      );
    }

    // 5 輪 2D 碰撞推開演算法：確保室內所有懸浮選項標籤絕不互相重疊！
    for (let pass = 0; pass < 5; pass++) {
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i];
          const b = items[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minDx = (a.w + b.w) * 0.52;
          const minDy = (a.h + b.h) * 0.56;
          if (Math.abs(dx) < minDx && Math.abs(dy) < minDy) {
            const overlapY = minDy - Math.abs(dy);
            const overlapX = minDx - Math.abs(dx);
            if (overlapY <= overlapX * 0.85) {
              const signY = dy >= 0 ? 1 : -1;
              const shift = overlapY * 0.54;
              a.y = Math.max(safeTop, Math.min(safeBottom, a.y - signY * shift));
              b.y = Math.max(safeTop, Math.min(safeBottom, b.y + signY * shift));
            } else {
              const signX = dx >= 0 ? 1 : -1;
              const shift = overlapX * 0.52;
              a.x = Math.max(safeLeft, Math.min(safeRight, a.x - signX * shift));
              b.x = Math.max(safeLeft, Math.min(safeRight, b.x + signX * shift));
            }
          }
        }
      }
    }

    items.forEach((it) => {
      it.el.style.opacity = '1';
      it.el.style.pointerEvents = 'auto';
      it.el.style.transform = `translate3d(${it.x.toFixed(1)}px, ${it.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
    });
  }

  dispose() {
    if (this.npcLabelEl) {
      this.npcLabelEl.remove();
      this.npcLabelEl = null;
    }
    if (this.playerLabelEl) {
      this.playerLabelEl.remove();
      this.playerLabelEl = null;
    }
    if (this.exitLabelEl) {
      this.exitLabelEl.remove();
      this.exitLabelEl = null;
    }
    this.exitRing = null;
    this.exitingWalk = null;
    this.propVisuals.forEach((pv) => pv.labelEl?.remove());
    this.propVisuals = [];
    this.hitTargets = [];
    this.windowGlassMats = [];
    this.warmLights = [];
    if (this.scene) {
      disposeObject3D(this.scene);
      this.scene = null;
    }
    this.camera = null;
    this.npcCtrl = null;
    this.playerCtrl = null;
    this.activeRoomId = null;
  }
}
