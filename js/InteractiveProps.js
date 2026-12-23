// =========================================================
// InteractiveProps — 七大 3D 室內空間的可互動親職教具（情緒溫度計、呼吸沙漏、轉盤、翻譯機等）
// 點擊 3D 室內物件或從 NPC 對話選項觸發，提供家長與孩子可立即一起操作的微型互動練習
// =========================================================

export function renderInteractivePropModal(container, propId, { onOpenScenario, onOpenNavigator, onOpenSupport, onClose } = {}) {
  container.innerHTML = '';

  const header = (icon, title, subtitle) => {
    const h = document.createElement('div');
    h.className = 'prop-modal-head';
    h.innerHTML = `
      <div class="prop-modal-title-wrap">
        <span class="prop-modal-icon" aria-hidden="true">${icon}</span>
        <div>
          <h3>${title}</h3>
          <p>${subtitle}</p>
        </div>
      </div>
      <button type="button" class="panel-icon-btn prop-close-btn" aria-label="關閉互動工具">✕</button>
    `;
    h.querySelector('.prop-close-btn').addEventListener('click', () => onClose?.());
    return h;
  };

  const body = document.createElement('div');
  body.className = 'prop-modal-body';

  // -------------------------------------------------------
  // 1. 情緒降溫站：情緒溫度計（1–10 度即時互動＋家長當下做法）
  // -------------------------------------------------------
  if (propId === 'thermometer') {
    container.appendChild(header('🌡️', '情緒溫度計', '滑動溫度計，一起看看孩子或自己現在大約在幾度？'));
    const levels = [
      { min: 1, max: 3, color: '#83B879', tag: '1–3 度・微風綠區（平靜、可溝通）', desc: '大腦理性區在線，適合聊天、玩桌遊、事先約定規則或練習情緒小方法。', phrase: '「你現在看起來很平穩，我們來約定等一下時間到要怎麼收尾好嗎？」' },
      { min: 4, max: 6, color: '#E5B447', tag: '4–6 度・暖陽黃區（開始煩躁、緊繃）', desc: '身體開始緊繃、聲音變大或眉頭深鎖，這時候提前暫停、喝水或換個姿勢最有效。', phrase: '「我看到你好像開始有點煩躁了，要不要先喝口水、休息 2 分鐘？」' },
      { min: 7, max: 8, color: '#E89B5C', tag: '7–8 度・炙熱橘區（快火山爆發）', desc: '理性思考能力大幅下降，此時講大道理容易火上加油，請縮短語句並協助離開刺激源。', phrase: '「你現在真的很生氣，我們先不要講這題，我陪你去冷靜角坐一下。」' },
      { min: 9, max: 10, color: '#E07268', tag: '9–10 度・火山紅區（大哭、尖叫、動手）', desc: '大腦進入警報狀態！第一步只做三件事：確保人身安全、大人放慢語速、安靜陪伴降溫。', phrase: '「我不會讓你打人或摔東西，但我會在旁邊陪你，等你安全下來再說。」' }
    ];

    body.innerHTML = `
      <div class="thermo-interactive">
        <div class="thermo-visual-row">
          <div class="thermo-meter-track">
            <div class="thermo-meter-fill" id="thermo-fill"></div>
          </div>
          <div class="thermo-readout">
            <div class="thermo-deg"><span id="thermo-num">7</span><small>度</small></div>
            <div class="thermo-tag" id="thermo-tag"></div>
          </div>
        </div>
        <label class="thermo-slider-label" for="thermo-range">拖曳選擇目前情緒溫度（1 平靜 ～ 10 爆發）</label>
        <input type="range" id="thermo-range" class="thermo-range" min="1" max="10" value="7" />
        <div class="thermo-guide-box">
          <p class="thermo-desc" id="thermo-desc"></p>
          <div class="thermo-phrase" id="thermo-phrase"></div>
        </div>
        <div class="prop-modal-footer-btns">
          <button type="button" class="pill-btn is-primary" id="btn-thermo-scenario">查看「寫功課崩潰」完整引導</button>
          <button type="button" class="pill-btn" id="btn-thermo-breathe">接著做呼吸練習</button>
        </div>
      </div>
    `;
    const range = body.querySelector('#thermo-range');
    const fill = body.querySelector('#thermo-fill');
    const numEl = body.querySelector('#thermo-num');
    const tagEl = body.querySelector('#thermo-tag');
    const descEl = body.querySelector('#thermo-desc');
    const phraseEl = body.querySelector('#thermo-phrase');

    const sync = () => {
      const v = Number(range.value);
      const info = levels.find((l) => v >= l.min && v <= l.max) || levels[0];
      numEl.textContent = String(v);
      fill.style.width = `${v * 10}%`;
      fill.style.background = info.color;
      tagEl.textContent = info.tag;
      tagEl.style.color = info.color;
      descEl.textContent = info.desc;
      phraseEl.textContent = `可以這樣說：${info.phrase}`;
    };
    range.addEventListener('input', sync);
    sync();

    body.querySelector('#btn-thermo-scenario').addEventListener('click', () => {
      onClose?.();
      onOpenScenario?.('homework-meltdown');
    });
    body.querySelector('#btn-thermo-breathe').addEventListener('click', () => {
      renderInteractivePropModal(container, 'breathing', { onOpenScenario, onOpenNavigator, onOpenSupport, onClose });
    });
    container.appendChild(body);
    return;
  }

  // -------------------------------------------------------
  // 2. 情緒降溫站／家長能量站：4-6 呼吸練習沙漏（動畫引導）
  // -------------------------------------------------------
  if (propId === 'breathing' || propId === 'parent-breathe') {
    const isParent = propId === 'parent-breathe';
    container.appendChild(header(
      isParent ? '🍵' : '⏳',
      isParent ? '三分鐘照顧者喘息練習' : '4–6 呼吸練習沙漏',
      isParent ? '先放下手邊所有待辦，跟著圓圈慢慢吐氣，讓緊繃的肩膀掉下來' : '吸氣 4 秒、吐氣 6 秒——吐氣比吸氣長，能溫柔啟動身體的降溫煞車'
    ));

    body.innerHTML = `
      <div class="breathe-interactive">
        <div class="breathe-circle" id="breathe-circle">
          <span id="breathe-phase">準備開始</span>
          <strong id="breathe-sec">4-6</strong>
        </div>
        <p class="breathe-tip" id="breathe-tip">${isParent ? '你可以把手輕放在胸口，告訴自己：「我現在先照顧自己，晚一分鐘處理沒關係。」' : '可以邀請孩子想像手裡捧著一杯熱可可：慢慢聞香氣（吸氣），再輕輕吹涼（吐氣）。'}</p>
        <div class="prop-modal-footer-btns">
          <button type="button" class="pill-btn is-primary" id="btn-breathe-toggle">開始引導呼吸</button>
          <button type="button" class="pill-btn" id="btn-breathe-close">完成休息</button>
        </div>
      </div>
    `;

    let timer = null;
    let running = false;
    let phase = 'inhale';
    let sec = 4;
    const circle = body.querySelector('#breathe-circle');
    const phaseEl = body.querySelector('#breathe-phase');
    const secEl = body.querySelector('#breathe-sec');
    const toggleBtn = body.querySelector('#btn-breathe-toggle');

    const stopTimer = () => {
      running = false;
      if (timer) clearInterval(timer);
      timer = null;
      circle.classList.remove('is-inhale', 'is-exhale');
      phaseEl.textContent = '準備開始';
      secEl.textContent = '4-6';
      toggleBtn.textContent = '開始引導呼吸';
    };

    toggleBtn.addEventListener('click', () => {
      if (running) {
        stopTimer();
        return;
      }
      running = true;
      phase = 'inhale';
      sec = 4;
      toggleBtn.textContent = '暫停練習';
      const step = () => {
        if (!document.body.contains(circle)) {
          stopTimer();
          return;
        }
        circle.classList.toggle('is-inhale', phase === 'inhale');
        circle.classList.toggle('is-exhale', phase === 'exhale');
        phaseEl.textContent = phase === 'inhale' ? '慢慢吸氣' : '輕輕吐氣';
        secEl.textContent = `${sec} 秒`;
        sec -= 1;
        if (sec <= 0) {
          phase = phase === 'inhale' ? 'exhale' : 'inhale';
          sec = phase === 'inhale' ? 4 : 6;
        }
      };
      step();
      timer = setInterval(step, 1000);
    });

    body.querySelector('#btn-breathe-close').addEventListener('click', () => {
      stopTimer();
      onClose?.();
    });
    container.appendChild(body);
    return;
  }

  // -------------------------------------------------------
  // 3. 情緒降溫站：安心行動轉盤
  // -------------------------------------------------------
  if (propId === 'calm-wheel') {
    container.appendChild(header('🎡', '安心行動轉盤', '生氣時不能打人或摔東西，但我們可以選一個安全的方法把怒氣放出來！'));
    const options = [
      { title: '用力捏抱枕 10 下', tip: '讓雙手緊繃的能量透過柔軟抱枕安全釋放。' },
      { title: '喝一杯溫涼開水', tip: '吞嚥動作能幫助呼吸節奏放慢，身體自然降溫。' },
      { title: '在紙上大力畫旋風', tip: '把心裡的生氣畫成紅紅黑黑的旋風，畫完再對折收起來。' },
      { title: '雙手推牆壁數到 10', tip: '透過深層肌肉施力（本體覺輸入），幫大腦找回穩定感。' },
      { title: '去冷靜角聽一首安靜的歌', tip: '給自己 3 分鐘不被催促的小空間。' },
      { title: '給自己一個蝴蝶擁抱', tip: '雙手交叉輕拍左右肩膀，像安撫好朋友一樣拍拍自己。' }
    ];
    body.innerHTML = `
      <div class="wheel-interactive">
        <div class="wheel-result-card" id="wheel-result">
          <div class="wheel-badge">安心行動建議</div>
          <h4 id="wheel-title">點下方按鈕，轉出今天的降溫小行動！</h4>
          <p id="wheel-tip">平時心情好的時候先跟孩子一起試玩一次，情緒來時更容易派上用場喔。</p>
        </div>
        <div class="prop-modal-footer-btns">
          <button type="button" class="pill-btn is-primary" id="btn-spin-wheel">🎡 轉動安心行動轉盤</button>
        </div>
      </div>
    `;
    let lastIdx = -1;
    body.querySelector('#btn-spin-wheel').addEventListener('click', () => {
      let nextIdx = Math.floor(Math.random() * options.length);
      if (nextIdx === lastIdx) nextIdx = (nextIdx + 1) % options.length;
      lastIdx = nextIdx;
      const pick = options[nextIdx];
      body.querySelector('#wheel-title').textContent = pick.title;
      body.querySelector('#wheel-tip').textContent = pick.tip;
    });
    container.appendChild(body);
    return;
  }

  // -------------------------------------------------------
  // 4. 情緒辨識卡／臉譜牆
  // -------------------------------------------------------
  if (propId === 'emotion-cards' || propId === 'emotion-wall') {
    container.appendChild(header('🃏', '情緒辨識卡', '點選一張情緒卡，看看「生氣」底下其實還藏著哪些沒說出口的心情？'));
    const cards = [
      { name: '生氣・火氣大', color: '#E8845C', body: '胸口悶熱、拳頭握緊、聲音變大。', need: '背後常藏著「覺得不公平」、「事情沒照期待進行」或「太難了我做不到」。' },
      { name: '挫折・好無力', color: '#83B879', body: '想把鉛筆丟掉、趴在桌上說「我不會」。', need: '需要大人先陪他縮小目標，而不是馬上說「這很簡單啊」。' },
      { name: '擔心・好緊張', color: '#A99BD8', body: '肚子不舒服、手心冒汗、一直問「如果……怎麼辦」。', need: '需要可預期的步驟與「就算緊張，我也會陪你一起面對」的保證。' },
      { name: '委屈・好難過', color: '#72A7CC', body: '眼眶紅紅、躲起來不說話、覺得沒人懂自己。', need: '比起急著分析對錯，更需要先被說中一句：「你覺得很委屈對不對？」' }
    ];
    const grid = document.createElement('div');
    grid.className = 'prop-cards-grid';
    cards.forEach((c) => {
      const card = document.createElement('div');
      card.className = 'prop-flip-card';
      card.style.setProperty('--card-accent', c.color);
      card.innerHTML = `
        <div class="prop-flip-title">${c.name}</div>
        <p><strong>身體訊號：</strong>${c.body}</p>
        <p><strong>可能的心情：</strong>${c.need}</p>
      `;
      grid.appendChild(card);
    });
    body.appendChild(grid);
    container.appendChild(body);
    return;
  }

  // -------------------------------------------------------
  // 5. 對話翻譯社：🥪 好好說話「三明治溝通法」翻譯機
  //    上層麵包（肯定／同理）＋ 中間夾餡（具體提醒／界線）＋ 下層麵包（信任／鼓勵）
  // -------------------------------------------------------
  if (propId === 'speech-translator' || propId === 'i-message') {
    container.appendChild(header(
      '🥪',
      '好好說話翻譯機・三明治溝通法',
      '用「肯定同理 🍞 ＋ 具體提醒 🥬 ＋ 信任鼓勵 🍞」三層夾心，把急切的話翻譯成孩子聽得進去的句子！'
    ));

    const presets = [
      {
        id: 'nagging',
        tag: '一直催不動',
        raw: '「講了幾百遍了，書包怎麼還丟在地上不收！」',
        topBread: '我知道你剛放學很想先休息一下，今天在學校也很認真。',
        filling: '不過客廳走道需要保持通暢，請在五點前把書包放回書桌旁。',
        bottomBread: '我相信你記得收好的位置，需要我幫你設個 5 分鐘小鬧鐘嗎？'
      },
      {
        id: 'talking-back',
        tag: '頂嘴口氣衝',
        raw: '「你這是什麼態度？竟然敢跟我大小聲！」',
        topBread: '我聽出來你現在真的很委屈、心裡有很多話想說。',
        filling: '不過大聲吼叫會讓我也聽不清楚重點，我們先放低音量慢慢講。',
        bottomBread: '等我們都冷靜一點，我一定會好好聽你把想法說完。'
      },
      {
        id: 'homework',
        tag: '寫功課卡關',
        raw: '「這麼簡單都不會，上課到底有沒有在專心聽？」',
        topBread: '我看見你剛剛已經自己完成前面三題了，很努力喔！',
        filling: '這題文字比較長，我們先圈出關鍵字，一起拆成兩小步來看。',
        bottomBread: '一步一步試，你一定有辦法搞懂它的，我陪你試第一行。'
      },
      {
        id: 'screen-time',
        tag: '平板時間到',
        raw: '「時間到了還不關，以後都不要玩了！」',
        topBread: '這關看起來真的很好玩，正精彩的時候要停下來一定很不捨。',
        filling: '不過我們約定好的 20 分鐘到了，現在需要把平板放回充電區。',
        bottomBread: '謝謝你願意遵守約定，明天同一時間我們一樣可以再玩喔！'
      }
    ];

    body.innerHTML = `
      <div class="sandwich-machine">
        <div class="sandwich-tabs" id="sandwich-tabs" role="tablist"></div>
        <div class="sandwich-raw-box">
          <span class="sandwich-raw-label">我們心急時，常忍不住脫口而出……</span>
          <p class="sandwich-raw-text" id="sandwich-raw-text"></p>
        </div>

        <div class="sandwich-action-bar">
          <button type="button" class="pill-btn is-primary" id="btn-make-sandwich">🥪 套用三明治溝通法翻譯！</button>
        </div>

        <div class="sandwich-stack" id="sandwich-stack">
          <div class="sw-layer is-top">
            <div class="sw-layer-badge">🍞 上層麵包｜先肯定或同理心情</div>
            <p id="sw-top-text"></p>
          </div>
          <div class="sw-layer is-filling">
            <div class="sw-layer-badge">🥬 中間夾餡｜溫和說出具體提醒或界線</div>
            <p id="sw-mid-text"></p>
          </div>
          <div class="sw-layer is-bottom">
            <div class="sw-layer-badge">🍞 下層麵包｜表達信任與陪伴支持</div>
            <p id="sw-bot-text"></p>
          </div>
        </div>

        <div class="sandwich-full-card" id="sandwich-full-card">
          <span class="sandwich-full-label">✨ 組合完成！可以直接這樣對孩子說：</span>
          <p id="sandwich-full-text"></p>
        </div>

        <div class="prop-modal-footer-btns">
          <button type="button" class="pill-btn" id="btn-sw-scenario">查看「孩子總是頂嘴」完整引導</button>
        </div>
      </div>
    `;

    const tabsEl = body.querySelector('#sandwich-tabs');
    const rawEl = body.querySelector('#sandwich-raw-text');
    const stackEl = body.querySelector('#sandwich-stack');
    const topEl = body.querySelector('#sw-top-text');
    const midEl = body.querySelector('#sw-mid-text');
    const botEl = body.querySelector('#sw-bot-text');
    const fullCard = body.querySelector('#sandwich-full-card');
    const fullText = body.querySelector('#sandwich-full-text');
    const makeBtn = body.querySelector('#btn-make-sandwich');

    let currentIdx = 0;

    const showPreset = (idx, revealed = false) => {
      currentIdx = idx;
      const p = presets[idx];
      rawEl.textContent = p.raw;
      topEl.textContent = p.topBread;
      midEl.textContent = p.filling;
      botEl.textContent = p.bottomBread;
      fullText.textContent = `「${p.topBread}${p.filling}${p.bottomBread}」`;

      tabsEl.querySelectorAll('.sw-tab-btn').forEach((b, i) => {
        b.classList.toggle('is-active', i === idx);
        b.setAttribute('aria-selected', i === idx ? 'true' : 'false');
      });

      stackEl.classList.toggle('is-revealed', revealed);
      fullCard.classList.toggle('is-revealed', revealed);
      makeBtn.textContent = revealed ? '✓ 已完成三明治翻譯！（點上方切換其他情境）' : '🥪 套用三明治溝通法翻譯！';
    };

    presets.forEach((p, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sw-tab-btn';
      btn.setAttribute('role', 'tab');
      btn.textContent = p.tag;
      btn.addEventListener('click', () => showPreset(idx, false));
      tabsEl.appendChild(btn);
    });

    makeBtn.addEventListener('click', () => {
      showPreset(currentIdx, true);
    });

    body.querySelector('#btn-sw-scenario').addEventListener('click', () => {
      onClose?.();
      onOpenScenario?.('talking-back');
    });

    showPreset(0, true);
    container.appendChild(body);
    return;
  }

  // -------------------------------------------------------
  // 6. 其他室內專屬互動卡（友誼、勇氣、擔心盒、自我照顧、資源地圖）
  // -------------------------------------------------------
  const genericMap = {
    'resource-map': {
      icon: '🗺️',
      title: '小花老師的親職資源地圖',
      subtitle: '不確定從哪座島開始？打開親職困境導航，或查看官方專業支持專線',
      tips: [
        '情緒降溫站（暖暖）：孩子大哭大鬧、摔東西、寫功課崩潰。',
        '對話翻譯社（言言）：頂嘴、一直催、講道理聽不進去。',
        '人際交友港（小帆）：沒朋友、吵架、被排擠、人際界線。',
        '勇氣挑戰島（阿岳）：輸不起、怕犯錯、遇困難就放棄。',
        '安心陪伴灣（月月）：不想上學、分離不安、容易擔心害怕。',
        '家長能量站（沐沐）：照顧者疲累、忍不住吼叫、關係修復與諮詢資源。'
      ],
      ctaText: '開啟小花老師親職困境導航',
      ctaAction: () => { onClose?.(); onOpenNavigator?.(); }
    },
    'friendship-cards': {
      icon: '⛵',
      title: '友誼情境與同理心小卡',
      subtitle: '陪孩子練習聽懂同學的心情，同時守住自己的界線',
      tips: [
        '開場先接住心情：「聽起來你很想加入他們，被拒絕一定很孤單。」',
        '用好奇代替審問：「你猜同學那時候是不是在忙著完成遊戲規則？」',
        '練習一句友善邀請：「我可以當下一輪的計分員嗎？」'
      ],
      ctaText: '查看「沒有人要跟他玩」完整引導',
      ctaAction: () => { onClose?.(); onOpenScenario?.('no-one-to-play'); }
    },
    'boundary-compass': {
      icon: '🧭',
      title: '人際界線小羅盤',
      subtitle: '教孩子分辨「友善幫忙」與「不舒服時可以溫和說不」',
      tips: [
        '練習清楚說出界線：「我不喜歡被這樣開玩笑，請你停下來。」',
        '讓孩子知道：拒絕一個請求，不代表你不是好朋友。',
        '如果對方還是繼續，記得找導師或信任的大人一起處理。'
      ],
      ctaText: '查看「孩子被取笑或排擠」引導',
      ctaAction: () => { onClose?.(); onOpenScenario?.('teased-excluded'); }
    },
    'mindset-cards': {
      icon: '⛰️',
      title: '想法轉彎卡（成長型思維）',
      subtitle: '把「我做不到」加上兩個神奇的字——「還沒」',
      tips: [
        '「我好笨，怎麼玩都輸」 ➔ 「我『還沒』找到這個遊戲的訣竅，下一局可以再試新策略。」',
        '「我寫不好算了」 ➔ 「這題真的有點難，我可以先完成最簡單的那一行。」',
        '大人稱讚「過程努力」而不是只稱讚「聰明」，最能建立挫折耐受力！'
      ],
      ctaText: '查看「孩子輸了遊戲就生氣」引導',
      ctaAction: () => { onClose?.(); onOpenScenario?.('losing-game'); }
    },
    'courage-log': {
      icon: '🚩',
      title: '勇氣小任務紀錄本',
      subtitle: '把一座大山拆成 3 個今天就能踏出的小階梯',
      tips: [
        '第 1 步（超小步）：先看懂題目或只嘗試 2 分鐘。',
        '第 2 步（記錄勇氣）：不管成功或失敗，記下「我今天有開始嘗試！」',
        '第 3 步（一起回顧）：睡前聊聊「今天最勇敢的一個小瞬間」。'
      ],
      ctaText: '查看「遇到困難就說不會」引導',
      ctaAction: () => { onClose?.(); onOpenScenario?.('give-up-easily'); }
    },
    'worry-box': {
      icon: '🌙',
      title: '安心擔心盒',
      subtitle: '把腦中轉不停的害怕寫下來或畫下來，暫時交給盒子保管',
      tips: [
        '陪孩子說出擔心的畫面：「你在擔心進教室的時候大家都在看你嗎？」',
        '把擔心寫在小紙條上放進「擔心盒」，約定明天早上一起想一個小錦囊。',
        '不急著否定「這有什麼好怕的」，先讓孩子感覺「我的害怕被理解了」。'
      ],
      ctaText: '查看「孩子早上哭著不想上學」引導',
      ctaAction: () => { onClose?.(); onOpenScenario?.('refusing-school'); }
    },
    'five-senses': {
      icon: '✨',
      title: '五感安定練習（5–4–3–2–1）',
      subtitle: '當孩子緊張到心跳加速時，把注意力溫柔拉回安全的此刻',
      tips: [
        '👀 找 5 個現在房間裡看到的顏色。',
        '✋ 摸 4 種不同觸感的東西（衣服、抱枕、桌面、手心）。',
        '👂 聽 3 種身邊的聲音（風聲、時鐘、自己的呼吸）。',
        '👃 聞 2 種氣味、💛 說 1 句讓自己安心的話（例如「我現在很安全」）。'
      ],
      ctaText: '查看「離開家長很不安」引導',
      ctaAction: () => { onClose?.(); onOpenScenario?.('separation-anxiety'); }
    },
    'self-care-cards': {
      icon: '🌷',
      title: '家長自我照顧卡',
      subtitle: '好的教養不是永遠不生氣，而是累了懂得休息、吼完願意修復',
      tips: [
        '今天只要做到「夠好」就已經很棒了，不需要成為 100 分的完美大人。',
        '如果剛剛忍不住大聲了，等彼此冷靜後說一句：「剛才媽媽／爸爸太著急了，對不起」，就是最棒的情緒示範。',
        '當教養壓力持續讓你感到孤單或喘不過氣，請記得你隨時可以撥打 412-8185 家庭教育諮詢專線。'
      ],
      ctaText: '查看官方免費支持與諮詢資源',
      ctaAction: () => { onClose?.(); onOpenSupport?.(); }
    }
  };

  const info = genericMap[propId] || genericMap['resource-map'];
  container.appendChild(header(info.icon, info.title, info.subtitle));
  const ul = document.createElement('ul');
  ul.className = 'prop-tips-list';
  info.tips.forEach((t) => {
    const li = document.createElement('li');
    li.textContent = t;
    ul.appendChild(li);
  });
  body.appendChild(ul);
  const foot = document.createElement('div');
  foot.className = 'prop-modal-footer-btns';
  const cta = document.createElement('button');
  cta.type = 'button';
  cta.className = 'pill-btn is-primary';
  cta.textContent = info.ctaText;
  cta.addEventListener('click', info.ctaAction);
  foot.appendChild(cta);
  body.appendChild(foot);
  container.appendChild(body);
}
