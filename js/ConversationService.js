// =========================================================
// ConversationService — 可替換的親職對話服務架構
// 第一階段：LocalDialogueProvider（結構化對話樹 + 親職困境/年級/同義詞比對）
// 第二階段預留：AIConversationProvider（安全後端串接 RAG 與審定教材知識庫）
// 原則：絕不嵌入 API Key、不做心理疾病診斷、清楚標示「教材引導式對話」
// =========================================================

const GRADE_PATTERNS = [
  { grade: 'low', label: '低年級（1–2）', regex: /(一年級|二年級|小一|小二|1年級|2年級|低年級|剛上小學|七歲|八歲|7歲|8歲)/ },
  { grade: 'mid', label: '中年級（3–4）', regex: /(三年級|四年級|小三|小四|3年級|4年級|中年級|九歲|十歲|9歲|10歲)/ },
  { grade: 'high', label: '高年級（5–6）', regex: /(五年級|六年級|小五|小六|5年級|6年級|高年級|青春期前|十一歲|十二歲|11歲|12歲)/ }
];

const SAFETY_REGEX = /(不想活|自殺|自傷|割腕|跳樓|輕生|家暴|被打到|流血|施暴|威脅生命|虐待)/;

// 進階口語困境比對規則（補強情境關鍵字，讓家長自然口語也能精準對應）
const COLLOQUIAL_INTENTS = [
  {
    scenarioId: 'losing-game',
    islandId: 'courage-island',
    label: '挫折與輸不起',
    regex: /(輸了|輸不起|玩桌遊|桌遊|比賽輸|怕輸|不服輸|不能接受失敗)/
  },
  {
    scenarioId: 'hitting-throwing',
    islandId: 'calm-station',
    label: '情緒與行為調節（打人／摔東西）',
    regex: /(掃到地上|摔東西|丟東西|打人|踢人|咬人|破壞|亂摔|砸東西|把桌上的東西)/
  },
  {
    scenarioId: 'homework-meltdown',
    islandId: 'calm-station',
    label: '寫功課情緒崩潰',
    regex: /(寫功課|寫作業|功課寫|作業寫|橡皮擦擦破|拖拖拉拉寫)/
  },
  {
    scenarioId: 'crying-tantrum',
    islandId: 'calm-station',
    label: '情緒失控與大哭大鬧',
    regex: /(大哭大鬧|哭鬧|崩潰|尖叫|生氣|發脾氣|失控|一不如意)/
  },
  {
    scenarioId: 'screen-time-meltdown',
    islandId: 'calm-station',
    label: '3C／平板時間衝突',
    regex: /(平板|手機|3c|3C|電動|看電視|關掉就哭|不肯關)/
  },
  {
    scenarioId: 'talking-back',
    islandId: 'dialogue-studio',
    label: '頂嘴與親子溝通對立',
    regex: /(頂嘴|回嘴|態度不好|翻白眼|講不聽|不耐煩|吵架|聽不進去)/
  },
  {
    scenarioId: 'daily-nagging',
    islandId: 'dialogue-studio',
    label: '生活常規與反覆催促',
    regex: /(一直催|催促|講十遍|拖拉|慢吞吞|不收玩具|洗澡要叫)/
  },
  {
    scenarioId: 'no-one-to-play',
    islandId: 'friendship-harbor',
    label: '交友與同儕互動',
    regex: /(沒朋友|沒人跟我玩|沒有人要跟他玩|被孤立|交不到朋友|同學不理)/
  },
  {
    scenarioId: 'teased-excluded',
    islandId: 'friendship-harbor',
    label: '被取笑或排擠',
    regex: /(排擠|取笑|霸凌|吵架|被笑|不跟.*玩)/
  },
  {
    scenarioId: 'refusing-school',
    islandId: 'safe-bay',
    label: '不想上學與分離焦慮',
    regex: /(不想上學|拒學|不敢進教室|早上哭|怕去學校|上學哭|分開就哭)/
  },
  {
    scenarioId: 'cant-stop-yelling',
    islandId: 'parent-energy',
    label: '照顧者壓力與忍不住吼叫',
    regex: /(忍不住吼|一直罵|快撐不住|好累|自責|崩潰|沒耐心|我自己也生氣)/
  }
];

export class LocalDialogueProvider {
  constructor({ config, npcs, dialogues }) {
    this.config = config;
    this.npcs = npcs || [];
    this.npcMap = new Map(this.npcs.map((n) => [n.id, n]));
    this.dialogues = dialogues || {};
    this.islands = config?.islands || [];
    this.islandMap = new Map(this.islands.map((i) => [i.id, i]));
    this.scenarios = config?.scenarios || [];
    this.scenarioMap = new Map(this.scenarios.map((s) => [s.id, s]));
    this.synonymGroups = this._buildSynonymGroups(config?.searchSynonyms);
  }

  _buildSynonymGroups(synObj) {
    const groups = [];
    if (!synObj || typeof synObj !== 'object') return groups;
    Object.entries(synObj).forEach(([head, list]) => {
      const terms = [head, ...(Array.isArray(list) ? list : [])]
        .map((s) => String(s).trim().toLowerCase())
        .filter(Boolean);
      if (terms.length) groups.push(terms);
    });
    return groups;
  }

  getNode(nodeId, context = {}) {
    const node = this.dialogues[nodeId];
    if (!node) return null;
    const nickname = context.nickname || '小島旅人';
    const personalizedText = node.text.replace(/\{nickname\}/g, nickname);
    return {
      id: node.id,
      npcId: node.npcId,
      roomId: node.roomId,
      text: personalizedText,
      choices: Array.isArray(node.choices) ? node.choices : [],
      allowTextInput: node.allowTextInput !== false,
      allowVoiceInput: node.allowVoiceInput !== false,
      relatedMaterials: node.relatedMaterials || [],
      sourceTag: '教材引導式對話（依情境關鍵字與教材資料庫回應，非真人諮商或生成式 AI）',
      isGenerated: false
    };
  }

  analyzeFreeText(rawText, context = {}) {
    const text = String(rawText || '').trim();
    const npcId = context.npcId || 'xiaohua';
    const npc = this.npcMap.get(npcId);
    const currentIslandId = npc?.islandId || context.islandId || null;

    if (!text) {
      return {
        npcId,
        text: '你可以慢慢輸入最近發生的親子狀況，或是直接點選右邊的選項也沒關係喔！',
        choices: this._fallbackChoices(npcId),
        sourceTag: '教材引導式對話'
      };
    }

    // 1. 立即安全疑慮檢核（不診斷，立即提供官方安全求助專線）
    if (SAFETY_REGEX.test(text)) {
      return {
        npcId,
        text: '謝謝你願意把這件讓人擔心的事說出來。如果現場有任何人身安全或緊急危機，請優先保護自己與孩子的安全，並立即聯繫專業協助管道（緊急救援 110／119、婦幼保護專線 113、安心專線 1925）。你也可以打開我們的官方專業支持清單查看完整聯絡方式。',
        choices: [
          { label: '立即查看官方緊急與專業協助專線', action: 'openSupport' },
          { label: '前往「家長能量站」尋求支持', action: 'travelToIsland', targetIsland: 'parent-energy' },
          { label: '回到原本的對話選項', nextId: npc?.defaultDialogueId || 'xiaohua-welcome' }
        ],
        sourceTag: '教材引導式對話・安全求助提示',
        detectedSafety: true
      };
    }

    // 2. 年級辨識
    let detectedGrade = null;
    let detectedGradeLabel = '';
    for (const gp of GRADE_PATTERNS) {
      if (gp.regex.test(text)) {
        detectedGrade = gp.grade;
        detectedGradeLabel = gp.label;
        break;
      }
    }

    // 3. 多主題情境辨識（結合口語規則 + data.json 同義詞與關鍵字評分）
    const matchedIntents = [];
    const scoreMap = new Map();

    COLLOQUIAL_INTENTS.forEach((intent) => {
      if (intent.regex.test(text)) {
        matchedIntents.push(intent);
        scoreMap.set(intent.scenarioId, (scoreMap.get(intent.scenarioId) || 0) + 120);
      }
    });

    const lower = text.toLowerCase();
    const expandedTerms = new Set([lower]);
    this.synonymGroups.forEach((group) => {
      if (group.some((t) => lower.includes(t))) {
        group.forEach((t) => expandedTerms.add(t));
      }
    });

    this.scenarios.forEach((sc) => {
      let score = scoreMap.get(sc.id) || 0;
      const title = (sc.title || '').toLowerCase();
      const summary = (sc.summary || '').toLowerCase();
      const kws = (sc.keywords || []).map((k) => k.toLowerCase());

      if (title && lower.includes(title)) score += 90;
      kws.forEach((kw) => {
        if (kw && lower.includes(kw)) score += 45;
      });
      expandedTerms.forEach((term) => {
        if (term.length < 2) return;
        if (title.includes(term)) score += 26;
        if (kws.some((k) => k.includes(term) || term.includes(k))) score += 22;
        if (summary.includes(term)) score += 8;
      });

      if (score > 0) scoreMap.set(sc.id, score);
    });

    const rankedScenarios = [...scoreMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([id, score]) => ({ scenario: this.scenarioMap.get(id), score }))
      .filter((x) => x.scenario && x.score >= 30)
      .slice(0, 3);

    // 4. 若辨識到複數相關主題（例如「三年級＋桌遊輸了＋掃到地上」）
    if (rankedScenarios.length > 0) {
      const top = rankedScenarios[0].scenario;
      const second = rankedScenarios[1]?.scenario || null;
      const uniqueIslandIds = [];
      rankedScenarios.forEach(({ scenario }) => {
        if (scenario.primaryIsland && !uniqueIslandIds.includes(scenario.primaryIsland)) {
          uniqueIslandIds.push(scenario.primaryIsland);
        }
      });

      const islandNames = uniqueIslandIds
        .map((id) => this.islandMap.get(id)?.name)
        .filter(Boolean);

      const parts = [];
      parts.push('聽起來當下真的讓你既心急又費神，謝謝你跟我分享這個生活片段。');

      if (detectedGrade) {
        parts.push(`我注意到孩子目前在${detectedGradeLabel}階段，已幫你對齊這個年段的陪伴方向。`);
      }

      if (uniqueIslandIds.length >= 2) {
        const intentSummary = matchedIntents.length >= 2
          ? `這件事同時牽涉到「${matchedIntents[0].label}」與「${matchedIntents[1].label}」`
          : `這件事同時和「${islandNames.join('」與「')}」的主題有關`;
        parts.push(`${intentSummary}。建議可以先從穩住現場情緒與安全界線開始，再陪孩子練習面對挫折。`);
      } else {
        const primaryName = this.islandMap.get(top.primaryIsland)?.name || '相關主題島';
        parts.push(`這段經驗很貼近「${primaryName}」裡的「${top.title}」情境。`);
      }

      parts.push('你想先看當下可以直接用的陪伴步驟，還是到推薦的主題空間逛逛呢？');

      const choices = [];
      choices.push({
        label: `查看「${top.title}」具體做法${detectedGrade ? `（${detectedGradeLabel.slice(0, 3)}）` : ''}`,
        action: 'openScenario',
        scenarioId: top.id,
        grade: detectedGrade || undefined
      });

      if (second && second.id !== top.id) {
        choices.push({
          label: `也看看「${second.title}」引導`,
          action: 'openScenario',
          scenarioId: second.id,
          grade: detectedGrade || undefined
        });
      }

      // 推薦前往對應島嶼或互動工具
      uniqueIslandIds.slice(0, 2).forEach((islId) => {
        const isl = this.islandMap.get(islId);
        if (!isl) return;
        if (islId !== currentIslandId) {
          choices.push({
            label: `前往「${isl.name}」探索與對話`,
            action: 'travelToIsland',
            targetIsland: islId,
            grade: detectedGrade || undefined
          });
        } else if (islId === 'calm-station') {
          choices.push({
            label: '試用室內「情緒溫度計」工具',
            action: 'openProp',
            propId: 'thermometer'
          });
        }
      });

      if (choices.length < 4) {
        choices.push({
          label: '這不太符合，我想換個方向找',
          nextId: npc?.defaultDialogueId || 'xiaohua-welcome'
        });
      }

      return {
        npcId,
        text: parts.join(''),
        choices: choices.slice(0, 5),
        detectedGrade,
        detectedGradeLabel,
        recommendedIslands: uniqueIslandIds,
        recommendedScenarioIds: rankedScenarios.map((r) => r.scenario.id),
        sourceTag: `教材引導式對話・已比對${islandNames.join('、')}${detectedGrade ? `／${detectedGradeLabel}` : ''}`
      };
    }

    // 5. 若辨識結果不確定，絕不臆測或貼標籤，請家長確認最貼近的方向
    const uncertainPrefix = detectedGrade
      ? `我記住了孩子在${detectedGradeLabel}階段。`
      : '';
    return {
      npcId,
      text: `${uncertainPrefix}謝謝你願意說出這件事，不過我還不太確定哪一種親職困境最貼近你現在的狀況，怕直接推薦反而幫不上忙。你可以點選下面最接近的方向，讓我幫你找到對應的陪伴步驟嗎？`,
      choices: [
        { label: '孩子容易生氣、哭鬧或摔東西（情緒降溫站）', action: 'travelToIsland', targetIsland: 'calm-station', grade: detectedGrade || undefined },
        { label: '親子溝通講不聽、常頂嘴（對話翻譯社）', action: 'travelToIsland', targetIsland: 'dialogue-studio', grade: detectedGrade || undefined },
        { label: '遇到挫折就放棄、輸不起（勇氣挑戰島）', action: 'travelToIsland', targetIsland: 'courage-island', grade: detectedGrade || undefined },
        { label: '擔心害怕、不想上學或交友困擾', action: 'openNavigator', grade: detectedGrade || undefined },
        { label: '其實是我自己感到很疲累（家長能量站）', action: 'travelToIsland', targetIsland: 'parent-energy', grade: detectedGrade || undefined }
      ],
      detectedGrade,
      detectedGradeLabel,
      sourceTag: '教材引導式對話・需要家長協助確認方向'
    };
  }

  _fallbackChoices(npcId) {
    const npc = this.npcMap.get(npcId);
    const root = npc?.defaultDialogueId ? this.dialogues[npc.defaultDialogueId] : null;
    if (root && Array.isArray(root.choices)) return root.choices;
    return [
      { label: '打開小花老師親職困境導航', action: 'openNavigator' },
      { label: '前往情緒降溫站', action: 'travelToIsland', targetIsland: 'calm-station' }
    ];
  }
}

// =========================================================
// 第二階段擴充介面預留：AIConversationProvider
// 未來可由安全後端代理存取審定教材 RAG 知識庫，絕不在前端保存金鑰
// =========================================================
export class AIConversationProvider {
  constructor({ endpointUrl = '', fallbackProvider = null } = {}) {
    this.endpointUrl = endpointUrl;
    this.fallbackProvider = fallbackProvider;
  }

  isConfigured() {
    return typeof this.endpointUrl === 'string' && this.endpointUrl.startsWith('https://');
  }

  async analyzeFreeText(text, context = {}) {
    if (!this.isConfigured()) {
      return this.fallbackProvider?.analyzeFreeText(text, context) || null;
    }
    // 預留安全後端串接協議（未來啟用前須經使用者知情同意，且不傳送可識別身分個資）
    throw new Error('AIConversationProvider 尚未啟用正式後端端點');
  }
}

export class ConversationService {
  constructor({ config, npcs, dialogues }) {
    this.localProvider = new LocalDialogueProvider({ config, npcs, dialogues });
    this.aiProvider = new AIConversationProvider({ fallbackProvider: this.localProvider });
    this.activeProvider = this.localProvider;

    this.currentNpcId = null;
    this.history = []; // [{ role: 'npc'|'user', text, nodeData }]
    this.nodeStack = []; // 支援「回到上一個問題」
  }

  setProvider(mode = 'local') {
    this.activeProvider = mode === 'ai' && this.aiProvider.isConfigured()
      ? this.aiProvider
      : this.localProvider;
  }

  startSession(npcId, startNodeId, context = {}) {
    this.currentNpcId = npcId;
    this.history = [];
    this.nodeStack = [];
    const node = this.localProvider.getNode(startNodeId, context);
    if (node) {
      this.nodeStack.push(node);
      this.history.push({ role: 'npc', npcId, text: node.text, nodeData: node });
    }
    return node;
  }

  selectChoice(choice, context = {}) {
    if (!choice) return null;
    if (choice.label) {
      this.history.push({ role: 'user', text: choice.label });
    }
    if (choice.nextId) {
      const nextNode = this.localProvider.getNode(choice.nextId, context);
      if (nextNode) {
        this.nodeStack.push(nextNode);
        this.history.push({ role: 'npc', npcId: nextNode.npcId, text: nextNode.text, nodeData: nextNode });
        return { type: 'node', node: nextNode };
      }
    }
    return { type: 'action', choice };
  }

  async submitFreeText(text, context = {}) {
    const clean = String(text || '').trim();
    if (!clean) return null;
    this.history.push({ role: 'user', text: clean });
    const reply = await Promise.resolve(
      this.activeProvider.analyzeFreeText(clean, { ...context, npcId: this.currentNpcId })
    );
    if (reply) {
      this.nodeStack.push(reply);
      this.history.push({ role: 'npc', npcId: reply.npcId, text: reply.text, nodeData: reply });
    }
    return reply;
  }

  goBack() {
    if (this.nodeStack.length <= 1) return null;
    this.nodeStack.pop();
    const prev = this.nodeStack[this.nodeStack.length - 1];
    this.history.push({ role: 'npc', npcId: prev.npcId, text: prev.text, nodeData: prev });
    return prev;
  }

  canGoBack() {
    return this.nodeStack.length > 1;
  }

  getHistory() {
    return [...this.history];
  }
}
