// =========================================================
// CharacterManager — 原創 2.5–3 頭身柔和黏土 3D 角色工廠 & 單一渲染器立繪產生器
// 1. 完整保留小花老師原始 IP（栗色鮑伯＋側邊小包頭、五瓣花朵髮夾、暖珊瑚洋裝、米白圍裙、黃色故事書）
// 2. 六位原創旅人各自具備獨立 3D 造型與配件（絕非單純換色或 Emoji）
// 3. 六位島民 NPC 各自具備獨立造型、配色與生活待機動態
// 4. 支援自然呼吸、眨眼、行走、揮手、轉身、點頭、坐下、對話嘴部開合與手勢
// =========================================================

export function disposeObject3D(root) {
  if (!root) return;
  const mats = new Set();
  const geos = new Set();
  root.traverse((obj) => {
    if (obj.geometry) geos.add(obj.geometry);
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => mats.add(m));
      else mats.add(obj.material);
    }
  });
  geos.forEach((g) => { try { g.dispose(); } catch { /* ignore */ } });
  mats.forEach((m) => {
    try {
      if (m.map) m.map.dispose();
      m.dispose();
    } catch { /* ignore */ }
  });
}

function clayMat(THREE, hex, roughness = 0.72) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex),
    roughness,
    metalness: 0.02
  });
}

function addEyesAndFace(THREE, headGroup, skinColor) {
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x33261f, roughness: 0.35 });
  const highlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = new THREE.MeshStandardMaterial({
    color: 0xf4a09a,
    roughness: 0.85,
    transparent: true,
    opacity: 0.65
  });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0xc9736b, roughness: 0.65 });

  const leftEyeGroup = new THREE.Group();
  leftEyeGroup.position.set(-0.125, 0.02, 0.305);
  const rightEyeGroup = new THREE.Group();
  rightEyeGroup.position.set(0.125, 0.02, 0.305);

  [leftEyeGroup, rightEyeGroup].forEach((eg) => {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), eyeMat);
    ball.scale.set(0.95, 1.12, 0.7);
    eg.add(ball);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), highlightMat);
    dot.position.set(0.014, 0.016, 0.028);
    eg.add(dot);
    headGroup.add(eg);
  });

  [-0.2, 0.2].forEach((bx) => {
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), blushMat);
    blush.scale.set(1.15, 0.65, 0.4);
    blush.position.set(bx, -0.045, 0.275);
    headGroup.add(blush);
  });

  // 小巧微笑嘴部（對話朗讀時可輕微開合）
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), mouthMat);
  mouth.scale.set(1.25, 0.45, 0.55);
  mouth.position.set(0, -0.095, 0.308);
  headGroup.add(mouth);

  // 小耳朵
  const earMat = clayMat(THREE, skinColor, 0.76);
  [-0.31, 0.31].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), earMat);
    ear.scale.set(0.65, 0.9, 0.75);
    ear.position.set(ex, -0.01, 0.0);
    headGroup.add(ear);
  });

  return { leftEyeGroup, rightEyeGroup, mouth };
}

// =========================================================
// 1. 小花老師原始 IP 模型（完整保留特徵，絕不被玩家換裝影響）
// =========================================================
export function buildXiaohuaCharacter(THREE, spec = {}) {
  const app = spec.appearance || {};
  const skinColor = app.skinColor || '#FFE0C4';
  const hairColor = app.hairColor || '#5C4033';
  const dressColor = app.dressColor || '#EE8A72';
  const apronColor = app.apronColor || '#FFF8EC';
  const shoeColor = app.shoeColor || '#7A543E';
  const bookColor = app.bookColor || '#F7CF74';

  const root = new THREE.Group();
  root.userData.characterId = 'xiaohua';

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = clayMat(THREE, skinColor, 0.74);
  const hairMat = clayMat(THREE, hairColor, 0.78);
  const dressMat = clayMat(THREE, dressColor, 0.74);
  const apronMat = clayMat(THREE, apronColor, 0.78);
  const shoeMat = clayMat(THREE, shoeColor, 0.8);

  // 腳與腿
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.12, 0.28, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.12, 0.28, 0);
  [leftLeg, rightLeg].forEach((lg) => {
    const legMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.14, 6, 10), skinMat);
    legMesh.position.y = -0.08;
    legMesh.castShadow = true;
    lg.add(legMesh);
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), shoeMat);
    shoe.scale.set(0.95, 0.65, 1.35);
    shoe.position.set(0, -0.21, 0.03);
    shoe.castShadow = true;
    lg.add(shoe);
    bodyPivot.add(lg);
  });

  // 暖珊瑚色圓潤洋裝裙身
  const dress = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 0.56, 14), dressMat);
  dress.position.y = 0.54;
  dress.castShadow = true;
  bodyPivot.add(dress);

  const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), dressMat);
  shoulderCap.scale.set(1, 0.65, 0.92);
  shoulderCap.position.y = 0.8;
  bodyPivot.add(shoulderCap);

  // 米白小圍裙與口袋
  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.08), apronMat);
  apron.position.set(0, 0.52, 0.255);
  apron.rotation.x = -0.15;
  bodyPivot.add(apron);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 14), apronMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.82;
  bodyPivot.add(collar);

  // 左手（揮手用）
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.29, 0.77, 0);
  const lSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.19, 6, 10), dressMat);
  lSleeve.position.y = -0.11;
  lSleeve.castShadow = true;
  leftArm.add(lSleeve);
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), skinMat);
  lHand.position.y = -0.25;
  leftArm.add(lHand);
  bodyPivot.add(leftArm);

  // 右手（捧著暖黃色情緒故事書）
  const rightArm = new THREE.Group();
  rightArm.position.set(0.29, 0.77, 0);
  const rSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.19, 6, 10), dressMat);
  rSleeve.position.y = -0.11;
  rSleeve.castShadow = true;
  rightArm.add(rSleeve);
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), skinMat);
  rHand.position.y = -0.25;
  rightArm.add(rHand);

  const propBook = new THREE.Group();
  propBook.position.set(-0.04, -0.22, 0.12);
  propBook.rotation.set(0.32, -0.3, 0.12);
  const bookCover = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.055), clayMat(THREE, bookColor, 0.65));
  bookCover.castShadow = true;
  propBook.add(bookCover);
  const bookPages = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.25, 0.062), apronMat);
  propBook.add(bookPages);
  rightArm.add(propBook);
  bodyPivot.add(rightArm);

  // 圓潤大頭（約 2.6 頭身比例）
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.15, 0);
  bodyPivot.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 14), skinMat);
  head.scale.set(1.04, 0.96, 0.98);
  head.castShadow = true;
  headGroup.add(head);

  // 栗色鮑伯短髮 + 瀏海 + 右側招牌小包頭（正面臉龐完全露出，僅包覆頭頂與後側）
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.365, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.48), hairMat);
  hairBack.position.set(0, 0.08, -0.04);
  hairBack.rotation.x = -0.3;
  hairBack.castShadow = true;
  headGroup.add(hairBack);

  const bobSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.37, 0.34, 14, 1, false, Math.PI * 0.38, Math.PI * 1.24), hairMat);
  bobSkirt.position.set(0, -0.06, -0.04);
  headGroup.add(bobSkirt);

  const bangs = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8), hairMat);
  bangs.scale.set(1.22, 0.36, 0.52);
  bangs.position.set(0, 0.27, 0.19);
  headGroup.add(bangs);

  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), hairMat);
  bun.position.set(0.24, 0.26, -0.12);
  bun.castShadow = true;
  headGroup.add(bun);

  // 招牌五瓣小花髮夾（珊瑚粉花瓣＋暖黃花蕊）
  const flowerPin = new THREE.Group();
  flowerPin.position.set(0.22, 0.24, 0.16);
  flowerPin.rotation.set(0.18, 0.42, -0.2);
  const petalMat = clayMat(THREE, '#FF9CB0', 0.55);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), petalMat);
    petal.scale.set(1, 1, 0.55);
    petal.position.set(Math.cos(a) * 0.072, Math.sin(a) * 0.072, 0);
    flowerPin.add(petal);
  }
  const centerDot = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), clayMat(THREE, '#FFE066', 0.45));
  centerDot.position.z = 0.022;
  flowerPin.add(centerDot);
  headGroup.add(flowerPin);

  const face = addEyesAndFace(THREE, headGroup, skinColor);

  // 腳底柔和陰影圓片
  const shadowCircle = new THREE.Mesh(
    new THREE.CircleGeometry(0.38, 18),
    new THREE.MeshBasicMaterial({ color: 0x2d4338, transparent: true, opacity: 0.2, depthWrite: false })
  );
  shadowCircle.rotation.x = -Math.PI / 2;
  shadowCircle.position.y = 0.015;
  root.add(shadowCircle);

  return {
    id: 'xiaohua',
    root,
    bodyPivot,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    shadowCircle,
    leftEye: face.leftEyeGroup,
    rightEye: face.rightEyeGroup,
    mouth: face.mouth,
    blinkTimer: 2.5 + Math.random() * 2,
    waveTimer: 0,
    nodTimer: 0,
    isTalking: false,
    isSitting: false,
    idleActivity: spec.idleActivity || 'reading'
  };
}

// =========================================================
// 2. 通用原創 2.7 頭身黏土玩具角色建立器（6 位旅人＋6 位島民 NPC）
// =========================================================
export function buildClayCharacter(THREE, spec) {
  if (spec?.isXiaohuaIP || spec?.id === 'xiaohua') {
    return buildXiaohuaCharacter(THREE, spec);
  }

  const app = spec?.appearance || {};
  const skinColor = app.skinColor || '#FFE2C8';
  const hairColor = app.hairColor || '#5E4332';
  const topColor = app.topColor || '#8EC284';
  const bottomColor = app.bottomColor || '#7B9070';
  const shoeColor = app.shoeColor || '#73533D';
  const outfitStyle = app.outfitStyle || 'cardigan';
  const hairStyle = app.hairStyle || 'shortWave';
  const hatType = app.hatType || 'none';
  const accessory = app.accessory || 'none';
  const accessoryColor = app.accessoryColor || '#D7A26B';

  const root = new THREE.Group();
  root.userData.characterId = spec?.id || 'traveler';

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = clayMat(THREE, skinColor, 0.74);
  const hairMat = clayMat(THREE, hairColor, 0.78);
  const topMat = clayMat(THREE, topColor, 0.72);
  const bottomMat = clayMat(THREE, bottomColor, 0.78);
  const shoeMat = clayMat(THREE, shoeColor, 0.8);
  const creamMat = clayMat(THREE, '#FFF9EE', 0.78);
  const accMat = clayMat(THREE, accessoryColor, 0.7);

  // 雙腿與圓頭鞋／短靴
  const isBoots = outfitStyle === 'sweaterScarf';
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.125, 0.3, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.125, 0.3, 0);
  [leftLeg, rightLeg].forEach((lg) => {
    const pant = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.14, 6, 10), bottomMat);
    pant.position.y = -0.06;
    pant.castShadow = true;
    lg.add(pant);

    if (isBoots) {
      const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.095, 0.14, 10), shoeMat);
      boot.position.y = -0.18;
      boot.castShadow = true;
      lg.add(boot);
    }
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), shoeMat);
    shoe.scale.set(0.96, 0.68, 1.32);
    shoe.position.set(0, -0.23, 0.03);
    shoe.castShadow = true;
    lg.add(shoe);
    bodyPivot.add(lg);
  });

  // 身體軀幹（依不同服裝款式塑造明顯輪廓差異）
  if (outfitStyle === 'tunic') {
    const tunic = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.34, 0.52, 14), topMat);
    tunic.position.y = 0.56;
    tunic.castShadow = true;
    bodyPivot.add(tunic);
    const hem = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 8, 16), creamMat);
    hem.rotation.x = Math.PI / 2;
    hem.position.y = 0.32;
    bodyPivot.add(hem);
  } else {
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.48, 14), topMat);
    torso.position.y = 0.57;
    torso.castShadow = true;
    bodyPivot.add(torso);

    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.25, 0.16, 14), bottomMat);
    waist.position.y = 0.35;
    waist.castShadow = true;
    bodyPivot.add(waist);
  }

  // 圓潤肩線
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.245, 12, 10), topMat);
  shoulders.scale.set(1.06, 0.58, 0.9);
  shoulders.position.y = 0.8;
  bodyPivot.add(shoulders);

  // 服裝造型細節
  if (outfitStyle === 'overalls') {
    // 吊帶褲前片＋雙肩帶＋雙木釦
    const bib = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.26, 0.09), bottomMat);
    bib.position.set(0, 0.54, 0.22);
    bodyPivot.add(bib);
    [-0.1, 0.1].forEach((sx) => {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.26, 0.38), bottomMat);
      strap.position.set(sx, 0.72, 0.02);
      bodyPivot.add(strap);
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), clayMat(THREE, '#E8C07D', 0.5));
      btn.position.set(sx, 0.62, 0.27);
      bodyPivot.add(btn);
    });
  } else if (outfitStyle === 'cardigan') {
    // 針織開襟外套內搭米白上衣＋鈕釦
    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.08), creamMat);
    inner.position.set(0, 0.57, 0.225);
    bodyPivot.add(inner);
    [0.68, 0.55, 0.43].forEach((by) => {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), clayMat(THREE, '#8F6A4A', 0.6));
      btn.position.set(0.11, by, 0.26);
      bodyPivot.add(btn);
    });
  } else if (outfitStyle === 'shirt') {
    // 翻領襯衫＋胸口小口袋
    [-0.08, 0.08].forEach((cx, idx) => {
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.04), creamMat);
      flap.position.set(cx, 0.79, 0.22);
      flap.rotation.z = idx === 0 ? 0.35 : -0.35;
      bodyPivot.add(flap);
    });
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.03), creamMat);
    pocket.position.set(0.11, 0.63, 0.25);
    bodyPivot.add(pocket);
  } else if (outfitStyle === 'hoodie') {
    // 帽T 連帽領口＋前袋鼠口袋＋白色抽繩
    const hood = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.075, 8, 14), topMat);
    hood.rotation.x = Math.PI / 2 + 0.22;
    hood.position.set(0, 0.84, -0.05);
    bodyPivot.add(hood);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.07), clayMat(THREE, topColor, 0.82));
    pocket.position.set(0, 0.46, 0.235);
    bodyPivot.add(pocket);
    [-0.055, 0.055].forEach((dx) => {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.16, 6), creamMat);
      cord.position.set(dx, 0.71, 0.255);
      bodyPivot.add(cord);
    });
  } else if (outfitStyle === 'sweaterScarf') {
    // 溫暖毛衣＋圓潤圍巾＋垂墜圍巾尾端
    const scarfMat = clayMat(THREE, app.scarfColor || '#F2DFC4', 0.84);
    const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.068, 10, 16), scarfMat);
    scarfRing.rotation.x = Math.PI / 2;
    scarfRing.position.set(0, 0.83, 0);
    scarfRing.castShadow = true;
    bodyPivot.add(scarfRing);
    const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.28, 0.055), scarfMat);
    scarfTail.position.set(0.1, 0.66, 0.255);
    scarfTail.rotation.z = -0.1;
    bodyPivot.add(scarfTail);
  }

  // 雙手
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.3, 0.77, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(0.3, 0.77, 0);
  [leftArm, rightArm].forEach((arm) => {
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.2, 6, 10), topMat);
    sleeve.position.y = -0.11;
    sleeve.castShadow = true;
    arm.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), skinMat);
    hand.position.y = -0.25;
    arm.add(hand);
    bodyPivot.add(arm);
  });

  // 隨身專屬配件（背包／斜背包／帆布袋／相機／星星背包）
  if (accessory === 'backpack' || accessory === 'starBackpack') {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.17), accMat);
    pack.position.set(0, 0.58, -0.29);
    pack.castShadow = true;
    bodyPivot.add(pack);
    const packTop = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), accMat);
    packTop.scale.set(1.0, 0.45, 0.56);
    packTop.position.set(0, 0.75, -0.29);
    bodyPivot.add(packTop);

    if (accessory === 'starBackpack') {
      const star = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.095, 0),
        clayMat(THREE, '#FFE47A', 0.4)
      );
      star.position.set(0, 0.58, -0.39);
      bodyPivot.add(star);
    }
  } else if (accessory === 'crossbody') {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.022, 6, 18), accMat);
    strap.rotation.set(0.12, Math.PI / 2, 0.55);
    strap.position.set(0.02, 0.58, 0);
    bodyPivot.add(strap);
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.18), accMat);
    pouch.position.set(0.28, 0.42, 0.04);
    pouch.castShadow = true;
    bodyPivot.add(pouch);
  } else if (accessory === 'toteBag') {
    const tote = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.22), accMat);
    tote.position.set(-0.33, 0.44, 0.04);
    tote.castShadow = true;
    bodyPivot.add(tote);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.016, 6, 12, Math.PI), accMat);
    handle.rotation.y = Math.PI / 2;
    handle.position.set(-0.33, 0.56, 0.04);
    bodyPivot.add(handle);
  } else if (accessory === 'camera') {
    const cord = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, 6, 14), clayMat(THREE, '#3E3A37', 0.7));
    cord.rotation.x = Math.PI / 2 - 0.5;
    cord.position.set(0, 0.75, 0.08);
    bodyPivot.add(cord);
    const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.11, 0.08), accMat);
    camBody.position.set(0, 0.62, 0.29);
    camBody.castShadow = true;
    bodyPivot.add(camBody);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.045, 0.06, 12), clayMat(THREE, '#D8E3E8', 0.3));
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.62, 0.34);
    bodyPivot.add(lens);
  }

  // NPC 生活手持小物（喝茶的沐沐、理信的言言）
  if (spec?.idleActivity === 'sippingTea') {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.085, 10), creamMat);
    cup.position.set(-0.02, -0.25, 0.08);
    rightArm.add(cup);
  } else if (spec?.idleActivity === 'sortingMail') {
    const env = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.022), creamMat);
    env.position.set(-0.03, -0.24, 0.09);
    env.rotation.set(0.3, -0.2, 0.15);
    rightArm.add(env);
  }

  // 圓潤大頭
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.15, 0);
  bodyPivot.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 14), skinMat);
  head.scale.set(1.04, 0.96, 0.98);
  head.castShadow = true;
  headGroup.add(head);

  // 髮型（6 種鮮明輪廓，正面五官明亮清楚不遮臉）
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.365, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.47),
    hairMat
  );
  hairCap.position.set(0, 0.08, -0.04);
  hairCap.rotation.x = -0.32;
  hairCap.castShadow = true;
  headGroup.add(hairCap);

  if (hairStyle === 'softLong') {
    const backHair = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.39, 0.44, 14, 1, false, Math.PI * 0.38, Math.PI * 1.24), hairMat);
    backHair.position.set(0, -0.14, -0.05);
    headGroup.add(backHair);
    const bangs = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 8), hairMat);
    bangs.scale.set(1.22, 0.35, 0.5);
    bangs.position.set(0, 0.27, 0.19);
    headGroup.add(bangs);
  } else if (hairStyle === 'partedBob') {
    const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.36, 0.32, 14, 1, false, Math.PI * 0.38, Math.PI * 1.24), hairMat);
    bob.position.set(0, -0.06, -0.04);
    headGroup.add(bob);
    const bangs = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 8), hairMat);
    bangs.scale.set(1.22, 0.34, 0.5);
    bangs.position.set(0, 0.27, 0.19);
    headGroup.add(bangs);
  } else if (hairStyle === 'fluffy') {
    const backHair = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.35, 0.26, 14, 1, false, Math.PI * 0.42, Math.PI * 1.16), hairMat);
    backHair.position.set(0, -0.02, -0.05);
    headGroup.add(backHair);
    [[-0.2, 0.31, 0.11], [0, 0.37, 0.1], [0.2, 0.3, 0.1]].forEach(([px, py, pz]) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), hairMat);
      puff.position.set(px, py, pz);
      headGroup.add(puff);
    });
  } else {
    const backHair = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.35, 0.24, 14, 1, false, Math.PI * 0.42, Math.PI * 1.16), hairMat);
    backHair.position.set(0, -0.02, -0.05);
    headGroup.add(backHair);
    const bangs = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 8), hairMat);
    bangs.scale.set(1.22, 0.34, 0.5);
    bangs.position.set(0, 0.27, 0.19);
    headGroup.add(bangs);
  }

  // 頭飾與帽子
  if (hatType === 'cap') {
    const capMat = clayMat(THREE, app.hatColor || '#8EC0DB', 0.72);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.375, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), capMat);
    dome.position.set(0, 0.12, -0.02);
    dome.castShadow = true;
    headGroup.add(dome);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.032, 14, 1, false, -Math.PI * 0.4, Math.PI * 0.8), capMat);
    brim.position.set(0, 0.22, 0.22);
    brim.rotation.x = -0.08;
    headGroup.add(brim);
  } else if (hatType === 'beret') {
    const beretMat = clayMat(THREE, app.hatColor || '#9C6544', 0.78);
    const beret = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), beretMat);
    beret.scale.set(1.16, 0.42, 1.12);
    beret.position.set(-0.04, 0.34, -0.02);
    beret.rotation.z = 0.18;
    beret.castShadow = true;
    headGroup.add(beret);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.07, 6), beretMat);
    stem.position.set(-0.08, 0.47, -0.02);
    headGroup.add(stem);
  } else if (hatType === 'flowerClip') {
    const clip = new THREE.Group();
    clip.position.set(-0.22, 0.23, 0.18);
    const pMat = clayMat(THREE, '#FFE4EE', 0.55);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), pMat);
      p.position.set(Math.cos(a) * 0.062, Math.sin(a) * 0.062, 0);
      clip.add(p);
    }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), clayMat(THREE, '#F8D46B', 0.5));
    core.position.z = 0.02;
    clip.add(core);
    headGroup.add(clip);
  }

  // 圓框眼鏡（暖陽旅人、言言郵務長）
  if (app.glasses) {
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x8f6b43, roughness: 0.4, metalness: 0.35 });
    [-0.125, 0.125].forEach((gx) => {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.012, 8, 16), glassMat);
      rim.position.set(gx, 0.02, 0.335);
      headGroup.add(rim);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.014, 0.014), glassMat);
    bridge.position.set(0, 0.025, 0.335);
    headGroup.add(bridge);
  }

  const face = addEyesAndFace(THREE, headGroup, skinColor);

  const shadowCircle = new THREE.Mesh(
    new THREE.CircleGeometry(0.38, 18),
    new THREE.MeshBasicMaterial({ color: 0x2d4338, transparent: true, opacity: 0.2, depthWrite: false })
  );
  shadowCircle.rotation.x = -Math.PI / 2;
  shadowCircle.position.y = 0.015;
  root.add(shadowCircle);

  return {
    id: spec?.id || 'traveler',
    root,
    bodyPivot,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    shadowCircle,
    leftEye: face.leftEyeGroup,
    rightEye: face.rightEyeGroup,
    mouth: face.mouth,
    blinkTimer: 1.8 + Math.random() * 3,
    waveTimer: 0,
    nodTimer: 0,
    isTalking: false,
    isSitting: false,
    idleActivity: spec?.idleActivity || 'idle'
  };
}

// =========================================================
// 3. 角色自然動態更新（呼吸、眨眼、行走、揮手、點頭、坐姿、生活動作、對話口型）
// =========================================================
export function updateCharacterAnimation(ch, dt, t, {
  isMoving = false,
  motionScale = 1,
  talking = false,
  sitting = false
} = {}) {
  if (!ch || !ch.bodyPivot) return;

  // 1) 自然眨眼（每 2.8–5.5 秒眨一次，約 0.14 秒）
  if (motionScale > 0 && ch.leftEye && ch.rightEye) {
    ch.blinkTimer -= dt;
    if (ch.blinkTimer <= 0) {
      ch.blinkTimer = 3.0 + Math.random() * 2.8;
    }
    const blinking = ch.blinkTimer < 0.13;
    const eyScale = blinking ? 0.12 : 1.0;
    ch.leftEye.scale.y += (eyScale - ch.leftEye.scale.y) * Math.min(1, dt * 28);
    ch.rightEye.scale.y += (eyScale - ch.rightEye.scale.y) * Math.min(1, dt * 28);
  }

  // 2) 對話嘴部微動與親切點頭
  const activeTalking = talking || ch.isTalking;
  if (ch.mouth) {
    const targetMouthY = activeTalking && motionScale > 0
      ? 0.45 + Math.abs(Math.sin(t * 11.5)) * 0.95
      : 0.45;
    ch.mouth.scale.y += (targetMouthY - ch.mouth.scale.y) * Math.min(1, dt * 18);
  }

  // 3) 坐姿調整
  const activeSitting = sitting || ch.isSitting;
  if (activeSitting) {
    ch.bodyPivot.position.y = -0.18 + Math.sin(t * 1.8) * 0.012 * motionScale;
    ch.leftLeg.rotation.x = -1.22;
    ch.rightLeg.rotation.x = -1.22;
    ch.headGroup.rotation.y = Math.sin(t * 0.65) * 0.12 * motionScale;
    return;
  }

  // 4) 行走動畫
  if (isMoving) {
    const stride = Math.sin(t * 10.5);
    ch.bodyPivot.position.y = Math.abs(stride) * 0.11;
    ch.bodyPivot.scale.set(1, 1, 1);
    ch.leftLeg.rotation.x = stride * 0.58;
    ch.rightLeg.rotation.x = -stride * 0.58;
    ch.leftArm.rotation.x = -stride * 0.48;
    ch.rightArm.rotation.x = stride * 0.48;
    ch.leftArm.rotation.z = 0;
    ch.rightArm.rotation.z = 0;
    ch.headGroup.rotation.x = 0;
    ch.headGroup.rotation.y = 0;
    return;
  }

  // 靜止歸位雙腿
  ch.leftLeg.rotation.x += (0 - ch.leftLeg.rotation.x) * Math.min(1, dt * 10);
  ch.rightLeg.rotation.x += (0 - ch.rightLeg.rotation.x) * Math.min(1, dt * 10);

  if (motionScale <= 0) return;

  // 5) 柔和呼吸
  const breathSpeed = ch.idleActivity === 'breathing' ? 1.15 : 1.9;
  const breathAmp = ch.idleActivity === 'breathing' ? 0.024 : 0.014;
  const breath = Math.sin(t * breathSpeed);
  ch.bodyPivot.position.y = (breath + 1) * breathAmp;
  ch.bodyPivot.scale.set(1 - breath * 0.012, 1 + breath * 0.018, 1 - breath * 0.012);

  // 6) 頭部動態（對話點頭 / 生活觀察 / 柔和左右望）
  if (ch.nodTimer > 0) {
    ch.nodTimer = Math.max(0, ch.nodTimer - dt);
    ch.headGroup.rotation.x = Math.sin(ch.nodTimer * Math.PI * 2.5) * 0.18;
  } else if (activeTalking) {
    ch.headGroup.rotation.x = Math.sin(t * 3.4) * 0.075;
    ch.headGroup.rotation.y = Math.sin(t * 1.6) * 0.09;
    ch.headGroup.rotation.z = Math.sin(t * 2.1) * 0.04;
  } else {
    ch.headGroup.rotation.x += (0 - ch.headGroup.rotation.x) * Math.min(1, dt * 6);
    ch.headGroup.rotation.y = Math.sin(t * 0.62 + (ch.id?.length || 1)) * 0.16;
    ch.headGroup.rotation.z = Math.sin(t * 0.9) * 0.035;
  }

  // 7) 揮手 / 對話肢體 / NPC 專屬待機生活動態
  if (ch.waveTimer > 0) {
    ch.waveTimer = Math.max(0, ch.waveTimer - dt);
    const wProg = Math.sin(Math.min(1, ch.waveTimer / 1.8) * Math.PI);
    ch.leftArm.rotation.z = -wProg * 1.48 + Math.sin(t * 9.0) * 0.22 * wProg;
    ch.leftArm.rotation.x = -wProg * 0.32;
  } else if (activeTalking) {
    ch.leftArm.rotation.z += (-0.18 - ch.leftArm.rotation.z) * Math.min(1, dt * 6);
    ch.leftArm.rotation.x = -0.3 + Math.sin(t * 4.5) * 0.18;
    ch.rightArm.rotation.x = -0.22 + Math.cos(t * 3.8) * 0.14;
  } else if (ch.idleActivity === 'sippingTea') {
    const sip = Math.max(0, Math.sin(t * 0.75)) * 0.72;
    ch.rightArm.rotation.x = -0.35 - sip;
    ch.leftArm.rotation.x = Math.sin(t * 1.4) * 0.05;
    ch.leftArm.rotation.z += (0 - ch.leftArm.rotation.z) * Math.min(1, dt * 6);
  } else if (ch.idleActivity === 'sortingMail') {
    ch.rightArm.rotation.x = -0.45 + Math.sin(t * 2.2) * 0.18;
    ch.leftArm.rotation.x = -0.28 + Math.cos(t * 2.2) * 0.14;
    ch.leftArm.rotation.z += (0 - ch.leftArm.rotation.z) * Math.min(1, dt * 6);
  } else if (ch.idleActivity === 'stretching') {
    const stretch = Math.max(0, Math.sin(t * 0.6)) * 0.5;
    ch.leftArm.rotation.z = -stretch * 0.8;
    ch.rightArm.rotation.z = stretch * 0.8;
    ch.leftArm.rotation.x = -stretch * 0.3;
    ch.rightArm.rotation.x = -stretch * 0.3;
  } else {
    ch.leftArm.rotation.z += (0 - ch.leftArm.rotation.z) * Math.min(1, dt * 6);
    ch.rightArm.rotation.z += (0 - ch.rightArm.rotation.z) * Math.min(1, dt * 6);
    ch.leftArm.rotation.x += (Math.sin(t * 1.5) * 0.045 - ch.leftArm.rotation.x) * Math.min(1, dt * 6);
    ch.rightArm.rotation.x += (-Math.sin(t * 1.5) * 0.045 - ch.rightArm.rotation.x) * Math.min(1, dt * 6);
  }
}

// =========================================================
// 4. 單一 WebGLRenderer 離屏 3D 角色立繪產生器（零額外 WebGL Context）
//    產出透明背景高解析 3D PNG Data URL，供選角卡片與對話立繪使用
// =========================================================
export function generateCharacterPortraits(THREE, renderer, specs = []) {
  const result = {};
  if (!renderer || !specs.length) return result;

  const size = 256;
  const rt = new THREE.WebGLRenderTarget(size, size, {
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter
  });

  const pScene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(0xfffdf8, 0xe4dcd2, 1.55);
  pScene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff9ee, 1.35);
  key.position.set(2.2, 3.4, 4.2);
  pScene.add(key);
  const rim = new THREE.DirectionalLight(0xfff1dc, 0.6);
  rim.position.set(-2.4, 2.2, 2.2);
  pScene.add(rim);

  const pCam = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
  pCam.position.set(0, 1.02, 3.25);
  pCam.lookAt(0, 0.84, 0);

  const pixels = new Uint8Array(size * size * 4);
  const offCanvas = document.createElement('canvas');
  offCanvas.width = size;
  offCanvas.height = size;
  const ctx2d = offCanvas.getContext('2d');

  // 預建 Linear -> sRGB 查表（WebGLRenderTarget 輸出為線性色域，轉換回 sRGB 才能呈現明亮溫潤的粉彩黏土色）
  const srgbLut = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) {
    const lin = i / 255;
    const s = lin <= 0.0031308 ? lin * 12.92 : 1.055 * Math.pow(lin, 1 / 2.2) - 0.055;
    srgbLut[i] = Math.min(255, Math.max(0, Math.round(s * 255)));
  }

  const prevTarget = renderer.getRenderTarget();
  const prevClearColor = new THREE.Color();
  renderer.getClearColor(prevClearColor);
  const prevClearAlpha = renderer.getClearAlpha();

  renderer.setRenderTarget(rt);
  renderer.setClearColor(0x000000, 0);

  for (const spec of specs) {
    const ch = buildClayCharacter(THREE, spec);
    ch.shadowCircle.visible = false;
    ch.root.rotation.y = 0.12;
    pScene.add(ch.root);

    renderer.clear(true, true, true);
    renderer.render(pScene, pCam);
    renderer.readRenderTargetPixels(rt, 0, 0, size, size, pixels);

    // WebGL 像素由下而上翻轉，並轉換 Linear -> sRGB 讓角色粉彩黏土色明亮討喜
    const imgData = ctx2d.createImageData(size, size);
    const dst = imgData.data;
    const rowBytes = size * 4;
    for (let y = 0; y < size; y++) {
      const srcRow = (size - 1 - y) * rowBytes;
      const dstRow = y * rowBytes;
      for (let x = 0; x < rowBytes; x += 4) {
        dst[dstRow + x] = srgbLut[pixels[srcRow + x]];
        dst[dstRow + x + 1] = srgbLut[pixels[srcRow + x + 1]];
        dst[dstRow + x + 2] = srgbLut[pixels[srcRow + x + 2]];
        dst[dstRow + x + 3] = pixels[srcRow + x + 3];
      }
    }
    ctx2d.putImageData(imgData, 0, 0);
    result[spec.id] = offCanvas.toDataURL('image/png');

    pScene.remove(ch.root);
    disposeObject3D(ch.root);
  }

  renderer.setRenderTarget(prevTarget);
  renderer.setClearColor(prevClearColor, prevClearAlpha);
  rt.dispose();

  return result;
}
