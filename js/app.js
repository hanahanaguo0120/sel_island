// =========================================================
// 《當我們童在一起》3D 互動式情緒教育親職世界 3.0 — 主應用程式（零 3D 依賴核心）
// 即使外部 Three.js / CDN 無法載入或裝置不支援 WebGL，所有旅人設定、島民對話、語音文字輸入、
// 搜尋、年級篩選、導航與教材功能皆可完整運行
// =========================================================

import { StorageManager } from './StorageManager.js';
import { ConversationService } from './ConversationService.js';
import { VoiceManager, VOICE_PRIVACY_NOTICE } from './VoiceManager.js';
import { BgmManager } from './BgmManager.js';
import { renderInteractivePropModal } from './InteractiveProps.js';

const GRADE_KEYS = ['low', 'mid', 'high'];
const ALL_GRADES = ['all', 'low', 'mid', 'high'];
const STORAGE_GRADE_KEY = 'emotion-island-v2-grade';
const STORAGE_MOTION_KEY = 'emotion-island-v2-reduced-motion';

const ROOM_LIST_ORDER = [
  { roomId: 'welcome-room', islandId: '__center_dock__', npcId: 'xiaohua', name: '小花老師的家・親職導航中心' },
  { roomId: 'calm-room', islandId: 'calm-station', npcId: 'nuannuan', name: '情緒降溫站・冷靜角' },
  { roomId: 'dialogue-room', islandId: 'dialogue-studio', npcId: 'yanyan', name: '對話翻譯社・溫暖郵局' },
  { roomId: 'friendship-room', islandId: 'friendship-harbor', npcId: 'xiaofan', name: '人際交友港・航海工作室' },
  { roomId: 'courage-room', islandId: 'courage-island', npcId: 'ayue', name: '勇氣挑戰島・登山小木屋' },
  { roomId: 'safe-room', islandId: 'safe-bay', npcId: 'yueyue', name: '安心陪伴灣・星光樹屋' },
  { roomId: 'energy-room', islandId: 'parent-energy', npcId: 'mumu', name: '家長能量站・溫室咖啡館' }
];

const ROOM_PROPS_MAP = {
  'welcome-room': [
    { id: 'resource-map', label: '親職資源地圖', icon: '🗺️' },
    { id: 'emotion-wall', label: '情緒臉譜牆', icon: '😊' }
  ],
  'calm-room': [
    { id: 'thermometer', label: '情緒溫度計', icon: '🌡️' },
    { id: 'emotion-cards', label: '情緒辨識卡', icon: '🃏' },
    { id: 'breathing', label: '呼吸練習沙漏', icon: '⏳' },
    { id: 'calm-wheel', label: '安心行動轉盤', icon: '🎡' }
  ],
  'dialogue-room': [
    { id: 'speech-translator', label: '好好說話翻譯機', icon: '📮' },
    { id: 'i-message', label: '我訊息練習桌', icon: '✉️' }
  ],
  'friendship-room': [
    { id: 'friendship-cards', label: '友誼情境小卡', icon: '⛵' },
    { id: 'boundary-compass', label: '人際界線羅盤', icon: '🧭' }
  ],
  'courage-room': [
    { id: 'mindset-cards', label: '想法轉彎卡', icon: '⛰️' },
    { id: 'courage-log', label: '勇氣小任務本', icon: '🚩' }
  ],
  'safe-room': [
    { id: 'worry-box', label: '安心擔心盒', icon: '🌙' },
    { id: 'five-senses', label: '五感安定練習', icon: '✨' }
  ],
  'energy-room': [
    { id: 'parent-breathe', label: '三分鐘喘息茶桌', icon: '🍵' },
    { id: 'self-care-cards', label: '家長自我照顧卡', icon: '🌷' }
  ]
};

const storage = new StorageManager();
const bgm = new BgmManager({ enabled: false, volume: storage.get('bgmVolume') });

const state = {
  config: null,
  travelersData: [],
  npcsData: [],
  npcMap: new Map(),
  npcByIslandMap: new Map(),
  dialoguesData: {},
  portraits: {},
  conversation: null,
  voice: null,
  islands: [],
  islandMap: new Map(),
  scenarios: [],
  scenarioMap: new Map(),
  materialMap: new Map(),
  supportResources: [],
  synonymGroups: [],

  // 核心互動狀態（3D 模式與清單模式共享）
  globalGrade: 'all', // 'all' | 'low' | 'mid' | 'high'
  reducedMotion: false,
  isListMode: false,
  webglAvailable: false,
  fallbackReason: null,
  scene3d: null,

  // 3.0 旅人、室內空間、對話與環境狀態
  travelerId: storage.get('travelerId'),
  travelerNickname: storage.get('travelerNickname'),
  pendingTravelerId: storage.get('travelerId'),
  inInterior: false,
  activeRoomId: null,
  activeRoomNpcId: null,
  dialogueOpen: false,
  activeDialogueNpcId: null,
  animPaused: false,
  panMode: false,
  timeMode: storage.get('timeMode') || 'day',
  weather: storage.get('weather') || 'sunny',

  // 面板狀態
  panelOpen: false,
  panelOverList: false,
  panelView: null, // 'island' | 'scenario' | 'navigator' | 'island-materials' | 'support'
  activeIslandId: null,
  activeScenarioId: null,
  readingDepth: 'now', // 'now' | 'understand' | 'practice' | 'all'
  navigatorStep: 'root', // 'root' | 'recommend' | 'followup'
  navigatorSelection: null,
  scenarioHistory: [], // 跨島嶼推薦返回堆疊 [{ scenarioId, islandId, title }]
  searchQuery: '',
  homeIntroDismissed: false
};

const dom = {
  canvas: document.getElementById('scene-canvas'),
  labelsLayer: document.getElementById('labels-layer'),
  topHeaderStack: document.getElementById('top-header-stack'),
  bottomWorldStack: document.getElementById('bottom-world-stack'),
  roomTransitionVeil: document.getElementById('room-transition-veil'),
  roomTransitionText: document.getElementById('room-transition-text'),
  siteTitle: document.getElementById('site-title'),
  siteSubtitle: document.getElementById('site-subtitle'),
  btnMyTraveler: document.getElementById('btn-my-traveler'),
  headerTravelerDot: document.getElementById('header-traveler-dot'),
  headerTravelerName: document.getElementById('header-traveler-name'),
  btnOverview: document.getElementById('btn-overview'),
  btnMotion: document.getElementById('btn-motion'),
  btnToggleMode: document.getElementById('btn-toggle-mode'),
  modeLabel: document.getElementById('mode-label'),
  modeIconList: document.getElementById('mode-icon-list'),
  modeIcon3d: document.getElementById('mode-icon-3d'),

  interiorHud: document.getElementById('interior-hud'),
  btnExitRoom: document.getElementById('btn-exit-room'),
  interiorRoomTitle: document.getElementById('interior-room-title'),
  interiorRoomSubtitle: document.getElementById('interior-room-subtitle'),
  btnRoomTalkNpc: document.getElementById('btn-room-talk-npc'),
  btnRoomIslandPanel: document.getElementById('btn-room-island-panel'),
  btnRoomTraveler: document.getElementById('btn-room-traveler'),
  interiorPropBar: document.getElementById('interior-prop-bar'),

  homeSearchInput: document.getElementById('home-search-input'),
  homeSearchClear: document.getElementById('home-search-clear'),
  searchDropdown: document.getElementById('search-dropdown'),
  globalGradeBar: document.getElementById('global-grade-bar'),
  btnResetGrade: document.getElementById('btn-reset-grade'),

  homeEntryDock: document.getElementById('home-entry-dock'),
  btnEntryUrgent: document.getElementById('btn-entry-urgent'),
  btnEntryExplore: document.getElementById('btn-entry-explore'),

  teleportDock: document.getElementById('teleport-dock'),
  teleportRail: document.getElementById('teleport-rail'),

  // 環境互動工具列
  envToolbarWrap: document.getElementById('env-toolbar-wrap'),
  btnEnvCollapse: document.getElementById('btn-env-collapse'),
  envCollapseLabel: document.getElementById('env-collapse-label'),
  envExplored: document.getElementById('env-explored'),
  envExploredCount: document.getElementById('env-explored-count'),
  envFavorites: document.getElementById('env-favorites'),
  envFavCount: document.getElementById('env-fav-count'),
  envOverview: document.getElementById('env-overview'),
  envPan: document.getElementById('env-pan'),
  envZoomOut: document.getElementById('env-zoom-out'),
  envZoomIn: document.getElementById('env-zoom-in'),
  envPauseAnim: document.getElementById('env-pause-anim'),
  envBgmToggle: document.getElementById('env-bgm-toggle'),
  envBgmVol: document.getElementById('env-bgm-vol'),
  envPlaces: document.getElementById('env-places'),

  // 旅人選擇視窗
  travelerModal: document.getElementById('traveler-modal'),
  travelerGrid: document.getElementById('traveler-grid'),
  travelerNicknameInput: document.getElementById('traveler-nickname-input'),
  btnTravelerClose: document.getElementById('btn-traveler-close'),
  btnTravelerStart: document.getElementById('btn-traveler-start'),
  btnTravelerLater: document.getElementById('btn-traveler-later'),
  btnTravelerQuick: document.getElementById('btn-traveler-quick'),

  // RPG 島民對話介面
  dialogueOverlay: document.getElementById('dialogue-overlay'),
  dialogueChoices: document.getElementById('dialogue-choices'),
  dialogueCard: document.getElementById('dialogue-card'),
  dialogueNpcImg: document.getElementById('dialogue-npc-img'),
  dialogueNpcFallback: document.getElementById('dialogue-npc-fallback'),
  dialogueNpcName: document.getElementById('dialogue-npc-name'),
  dialogueNpcRole: document.getElementById('dialogue-npc-role'),
  dialogueModeBadge: document.getElementById('dialogue-mode-badge'),
  btnDlgHistory: document.getElementById('btn-dlg-history'),
  btnDlgBack: document.getElementById('btn-dlg-back'),
  btnDlgRestart: document.getElementById('btn-dlg-restart'),
  btnDlgClose: document.getElementById('btn-dlg-close'),
  btnDlgToggleInput: document.getElementById('btn-dlg-toggle-input'),
  btnDlgMicQuick: document.getElementById('btn-dlg-mic-quick'),
  dialogueInputRow: document.getElementById('dialogue-input-row'),
  btnDlgTtsSettings: document.getElementById('btn-dlg-tts-settings'),
  dialogueTtsBar: document.getElementById('dialogue-tts-bar'),
  dialogueHistoryDrawer: document.getElementById('dialogue-history-drawer'),
  dialogueSpeechText: document.getElementById('dialogue-speech-text'),
  btnTtsPlay: document.getElementById('btn-tts-play'),
  btnTtsPause: document.getElementById('btn-tts-pause'),
  btnTtsStop: document.getElementById('btn-tts-stop'),
  btnTtsReplay: document.getElementById('btn-tts-replay'),
  ttsRateSelect: document.getElementById('tts-rate-select'),
  ttsAutoCheckbox: document.getElementById('tts-auto-checkbox'),
  ttsStatusNote: document.getElementById('tts-status-note'),
  voiceListeningBar: document.getElementById('voice-listening-bar'),
  voiceStatusText: document.getElementById('voice-status-text'),
  btnVoiceStop: document.getElementById('btn-voice-stop'),
  btnVoiceCancel: document.getElementById('btn-voice-cancel'),
  voiceErrorBar: document.getElementById('voice-error-bar'),
  dialogueTextarea: document.getElementById('dialogue-textarea'),
  btnDlgMic: document.getElementById('btn-dlg-mic'),
  btnDlgClear: document.getElementById('btn-dlg-clear'),
  btnDlgSend: document.getElementById('btn-dlg-send'),
  dialogueSourceNote: document.getElementById('dialogue-source-note'),
  btnDlgOpenMaterials: document.getElementById('btn-dlg-open-materials'),

  // 隱私與互動道具與探索視窗
  voicePrivacyModal: document.getElementById('voice-privacy-modal'),
  voicePrivacyText: document.getElementById('voice-privacy-text'),
  btnPrivacyCancel: document.getElementById('btn-privacy-cancel'),
  btnPrivacyAccept: document.getElementById('btn-privacy-accept'),
  propModal: document.getElementById('prop-modal'),
  propModalCard: document.getElementById('prop-modal-card'),
  explorerModal: document.getElementById('explorer-modal'),
  explorerModalCard: document.getElementById('explorer-modal-card'),

  panelBackdrop: document.getElementById('panel-backdrop'),
  infoPanel: document.getElementById('info-panel'),
  panelAccentBar: document.getElementById('panel-accent-bar'),
  panelBreadcrumb: document.getElementById('panel-breadcrumb'),
  panelTag: document.getElementById('panel-tag'),
  panelTitle: document.getElementById('panel-title'),
  btnFavScenario: document.getElementById('btn-fav-scenario'),
  btnShareLink: document.getElementById('btn-share-link'),
  btnClosePanel: document.getElementById('btn-close-panel'),
  panelGradeTabs: document.getElementById('panel-grade-tabs'),
  panelBody: document.getElementById('panel-body'),

  listOverlay: document.getElementById('list-overlay'),
  fallbackBanner: document.getElementById('webgl-fallback-banner'),
  fallbackBannerText: document.getElementById('fallback-banner-text'),
  listDisclaimer: document.getElementById('list-disclaimer'),
  listGrid: document.getElementById('list-grid'),
  listSubtitle: document.getElementById('list-subtitle'),
  btnListTalkXiaohua: document.getElementById('btn-list-talk-xiaohua'),
  btnListNavigator: document.getElementById('btn-list-navigator'),
  btnListTraveler: document.getElementById('btn-list-traveler'),
  btnListSupport: document.getElementById('btn-list-support'),

  miniToast: document.getElementById('mini-toast'),
  statusScreen: document.getElementById('status-screen'),
  statusTitle: document.getElementById('status-title'),
  statusMessage: document.getElementById('status-message'),
  statusActions: document.getElementById('status-actions')
};

// =========================================================
// 統一風格柔和繪本 SVG 圖示（取代大量原始 Emoji 作為主要視覺素材）
// =========================================================
const SVG_ICONS = {
  'calm-station': '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 4 13c0-5 7-9 15-9-1 8-4 16-8 16Z"/><path d="M9 15c2-2 4.5-3.5 8-5"/></svg>',
  'dialogue-studio': '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a7.5 7.5 0 0 1-7.5 7.5c-1.2 0-2.3-.3-3.3-.8L5 20l1.3-4.3A7.5 7.5 0 1 1 21 12Z"/><path d="M9 11h6"/><path d="M9 14h4"/></svg>',
  'friendship-harbor': '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11"/><path d="M12 4l6 8h-6"/><path d="M4 17c1.5 1.5 3.5 2 8 2s6.5-.5 8-2l-1.5-2h-13L4 17Z"/></svg>',
  'parent-energy': '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 3v2.2M12 18.8V21M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M3 12h2.2M18.8 12H21M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/></svg>',
  'courage-island': '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 19 6.5-10 4.5 6 2.5-3.5L21 19H3Z"/><path d="M12 9V4l3.5 1.6L12 7.2"/></svg>',
  'safe-bay': '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18.5 14.5A7 7 0 0 1 9.5 5.5a6.8 6.8 0 1 0 9 9Z"/><path d="M15.5 6.5h.01M18 9h.01"/></svg>',
  'flower': '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2.6" fill="currentColor" opacity="0.24"/><circle cx="12" cy="12" r="2.6"/><path d="M12 5a2.4 2.4 0 1 1 2.2 3.3A2.4 2.4 0 1 1 18 12a2.4 2.4 0 1 1-3.8 3.7A2.4 2.4 0 1 1 9.8 15.7 2.4 2.4 0 1 1 6 12a2.4 2.4 0 1 1 3.8-3.7A2.4 2.4 0 0 1 12 5Z"/></svg>',
  'compass': '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>',
  'heart': '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>',
  'book': '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
  'sparkle': '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z"/></svg>',
  'island': '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18c2-1 4-1 6 0s4 1 6 0 4-1 6 0"/><path d="M5 15c1.5-4.5 5-7 7-7s5.5 2.5 7 7"/><path d="M12 8V4"/></svg>'
};

function iconHtml(name) {
  return SVG_ICONS[name] || SVG_ICONS.flower;
}

// =========================================================
// 1. 工具函式與偏好儲存（僅保存年級與動畫偏好，不蒐集個資）
// =========================================================
function isSafeUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('../') ||
    trimmed.startsWith('/')
  );
}

function normalizeYouTubeEmbedUrl(rawUrl) {
  if (!isSafeUrl(rawUrl)) return '';
  try {
    const parsed = new URL(rawUrl, window.location.href);
    const host = parsed.hostname.replace(/^www\./, '');
    let videoId = '';
    if (host === 'youtu.be') {
      videoId = parsed.pathname.slice(1).split('/')[0];
    } else if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'm.youtube.com') {
      if (parsed.pathname.startsWith('/embed/') || parsed.pathname.startsWith('/shorts/')) {
        videoId = parsed.pathname.split('/')[2];
      } else {
        videoId = parsed.searchParams.get('v') || '';
      }
    }
    if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`;
    }
    return rawUrl;
  } catch {
    return '';
  }
}

function getGradeLabel(gradeKey, short = false) {
  const dict = short ? state.config?.gradeShortLabels : state.config?.gradeLabels;
  const fallback = short
    ? { all: '全部', low: '低年級', mid: '中年級', high: '高年級' }
    : { all: '全部', low: '低年級（1–2）', mid: '中年級（3–4）', high: '高年級（5–6）' };
  return (dict && dict[gradeKey]) || fallback[gradeKey] || gradeKey;
}

function formatApplicableGrades(grades) {
  if (!Array.isArray(grades) || !grades.length || grades.length === 3) return '全年段適用';
  return grades.map((g) => getGradeLabel(g, true)).join('・');
}

function loadSavedPreferences() {
  state.globalGrade = storage.get('grade') || 'all';
  state.reducedMotion = Boolean(storage.get('reducedMotion'));
  state.travelerId = storage.get('travelerId') || 'forest';
  state.travelerNickname = storage.get('travelerNickname') || '小島旅人';
  state.timeMode = storage.get('timeMode') || 'day';
  state.weather = storage.get('weather') || 'sunny';
  applyReducedMotionUI();
}

function saveGradePreference(gradeKey) {
  storage.setGrade(gradeKey);
}

function applyReducedMotionUI() {
  document.body.classList.toggle('reduced-motion', state.reducedMotion);
  dom.btnMotion.classList.toggle('is-active-toggle', state.reducedMotion);
  dom.btnMotion.setAttribute('aria-pressed', state.reducedMotion ? 'true' : 'false');
  dom.btnMotion.title = state.reducedMotion ? '目前為減少動畫模式（點此恢復）' : '減少動態效果';
  state.scene3d?.setReducedMotion(state.reducedMotion);
}

let toastTimer = null;
function showMiniToast(message) {
  dom.miniToast.textContent = message;
  dom.miniToast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    dom.miniToast.classList.remove('is-visible');
  }, 2400);
}

// =========================================================
// 2. 年級狀態管理（真正區分「全部」與低／中／高年級，不自動轉為低年級）
// =========================================================
function getGradeContent(scenario, gradeKey) {
  if (!scenario) return null;
  if (gradeKey === 'all') {
    return {
      mode: 'all',
      generalGuide: scenario.generalGuide || { overview: scenario.summary || '', gradeDifferences: {} },
      materialIds: scenario.materialIds || []
    };
  }
  const applicable = !Array.isArray(scenario.applicableGrades) || scenario.applicableGrades.includes(gradeKey);
  if (!applicable) {
    return {
      mode: 'not-applicable',
      fallbackText: scenario.notApplicableFallback?.[gradeKey] || `此情境較常見於${formatApplicableGrades(scenario.applicableGrades)}階段，以下為您推薦相近的陪伴情境：`,
      recommendedIds: scenario.notApplicableFallback?.[`recommendedFor${gradeKey[0].toUpperCase()}${gradeKey.slice(1)}`] || []
    };
  }
  if (scenario.grades && scenario.grades[gradeKey]) {
    return {
      mode: 'detailed',
      detail: scenario.grades[gradeKey],
      materialIds: scenario.grades[gradeKey].materialIds || scenario.materialIds || []
    };
  }
  return {
    mode: 'draft-grade',
    generalGuide: scenario.generalGuide || { overview: scenario.summary || '', gradeDifferences: {} },
    gradeNote: scenario.generalGuide?.gradeDifferences?.[gradeKey] || '',
    materialIds: scenario.materialIds || []
  };
}

function resolveDefaultGradeForIsland() {
  // 2.0 修正：選擇「全部」時保持 'all' 全年段總覽，不得強制轉成 'low'
  return ALL_GRADES.includes(state.globalGrade) ? state.globalGrade : 'all';
}

function syncGradeBarUI() {
  dom.globalGradeBar.querySelectorAll('.grade-pill').forEach((btn) => {
    const active = btn.dataset.grade === state.globalGrade;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-checked', active ? 'true' : 'false');
  });
  dom.btnResetGrade.classList.toggle('is-visible', state.globalGrade !== 'all');

  dom.panelGradeTabs.querySelectorAll('.panel-grade-tab').forEach((tab) => {
    const active = tab.dataset.grade === state.globalGrade;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', active ? 'true' : 'false');
  });
}

function setGlobalGrade(gradeKey, { skipHashSync = false } = {}) {
  if (!ALL_GRADES.includes(gradeKey)) return;
  state.globalGrade = gradeKey;
  saveGradePreference(gradeKey);
  syncGradeBarUI();

  // 同步更新目前開啟的面板（保留原正在閱讀的情境！）
  if (state.panelOpen) {
    renderCurrentPanelView();
  }
  // 同步更新清單模式與搜尋結果
  if (state.isListMode) {
    renderListCards();
  }
  if (state.searchQuery.trim()) {
    renderSearchDropdown(state.searchQuery);
  }
  if (!skipHashSync) {
    syncHashFromState();
  }
}

// =========================================================
// 3. 親職生活口語與同義詞搜尋引擎
// =========================================================
function buildSynonymIndex(synonymObj) {
  const groups = [];
  if (!synonymObj || typeof synonymObj !== 'object') return groups;
  Object.entries(synonymObj).forEach(([head, list]) => {
    const terms = [head, ...(Array.isArray(list) ? list : [])]
      .map((s) => String(s).trim().toLowerCase())
      .filter(Boolean);
    if (terms.length) groups.push(terms);
  });
  return groups;
}

function expandSearchTerms(rawQuery) {
  const normalized = rawQuery.trim().toLowerCase();
  if (!normalized) return { directTokens: [], expandedTokens: [] };

  const directTokens = normalized.split(/[\s,，、。？！?!]+/).filter(Boolean);
  const expanded = new Set(directTokens);
  expanded.add(normalized);

  // 比對同義詞表（支援雙向命中：輸入主詞或任一同義口語皆自動擴展整組詞彙）
  state.synonymGroups.forEach((group) => {
    const hit = group.some((term) =>
      normalized.includes(term) ||
      term.includes(normalized) ||
      directTokens.some((tok) => tok.length >= 2 && (term.includes(tok) || tok.includes(term)))
    );
    if (hit) {
      group.forEach((t) => expanded.add(t));
    }
  });

  return {
    directTokens: Array.from(new Set([normalized, ...directTokens])),
    expandedTokens: Array.from(expanded)
  };
}

function searchScenarios(rawQuery, gradeFilter = state.globalGrade) {
  const { directTokens, expandedTokens } = expandSearchTerms(rawQuery);
  if (!directTokens.length) return [];

  const results = [];

  state.scenarios.forEach((sc) => {
    const island = state.islandMap.get(sc.primaryIsland);
    const titleLower = (sc.title || '').toLowerCase();
    const summaryLower = (sc.summary || '').toLowerCase();
    const overviewLower = (sc.generalGuide?.overview || '').toLowerCase();
    const keywordsLower = (sc.keywords || []).map((k) => k.toLowerCase());
    const islandLower = `${island?.name || ''} ${island?.entryPrompt || ''} ${(island?.coreSkills || []).join(' ')}`.toLowerCase();
    const materialsLower = (sc.materialIds || [])
      .map((mid) => state.materialMap.get(mid)?.title || '')
      .join(' ')
      .toLowerCase();

    let score = 0;

    directTokens.forEach((tok) => {
      if (titleLower.includes(tok)) score += 60;
      if (keywordsLower.some((k) => k.includes(tok) || tok.includes(k))) score += 42;
      if (summaryLower.includes(tok) || overviewLower.includes(tok)) score += 16;
      if (islandLower.includes(tok)) score += 18;
      if (materialsLower.includes(tok)) score += 12;
    });

    expandedTokens.forEach((tok) => {
      if (directTokens.includes(tok)) return;
      if (titleLower.includes(tok)) score += 28;
      if (keywordsLower.some((k) => k.includes(tok) || tok.includes(k))) score += 24;
      if (summaryLower.includes(tok)) score += 9;
    });

    if (score > 0) {
      // 若指定年級且情境適用該年級給予微幅加權（但不強制隱藏其他年段）
      if (gradeFilter !== 'all' && Array.isArray(sc.applicableGrades) && sc.applicableGrades.includes(gradeFilter)) {
        score += 6;
      }
      if (sc.status === 'demo') score += 3;
      results.push({ scenario: sc, island, score });
    }
  });

  results.sort((a, b) => b.score - a.score);
  return results;
}

function createScenarioSearchCard(scenario, island) {
  const card = document.createElement('div');
  card.className = 'search-result-card';
  card.style.setProperty('--result-color', island?.themeColor || '#E8845C');

  const top = document.createElement('div');
  top.className = 'search-result-top';

  const islBadge = document.createElement('span');
  islBadge.className = 'island-mini-badge';
  islBadge.textContent = `${island?.icon || '🏝️'} ${island?.name || ''}`;

  const grBadge = document.createElement('span');
  grBadge.className = 'grade-mini-badge';
  grBadge.textContent = formatApplicableGrades(scenario.applicableGrades);

  const stBadge = document.createElement('span');
  stBadge.className = `status-mini-badge ${scenario.status === 'demo' ? 'is-demo' : 'is-draft'}`;
  stBadge.textContent = scenario.status === 'demo' ? '完整示範' : '草稿／待補充';

  top.append(islBadge, grBadge, stBadge);

  const title = document.createElement('h4');
  title.className = 'search-result-title';
  title.textContent = scenario.title;

  const summary = document.createElement('p');
  summary.className = 'search-result-summary';
  summary.textContent = scenario.summary || '';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'search-result-action';
  btn.textContent = '查看具體做法 →';
  btn.addEventListener('click', () => {
    closeSearchDropdown();
    openScenario(scenario.id, { pushHistory: false });
  });

  card.append(top, title, summary, btn);
  return card;
}

function renderSearchDropdown(query) {
  const trimmed = query.trim();
  if (!trimmed) {
    closeSearchDropdown();
    return;
  }

  const hits = searchScenarios(trimmed);
  dom.searchDropdown.innerHTML = '';

  const header = document.createElement('div');
  header.className = 'search-dropdown-header';
  const countSpan = document.createElement('span');
  countSpan.textContent = hits.length
    ? `找到 ${hits.length} 個相關親職情境（年級：${getGradeLabel(state.globalGrade, true)}）`
    : '找不到完全符合的情境';
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'panel-back-btn';
  closeBtn.textContent = '收起';
  closeBtn.addEventListener('click', closeSearchDropdown);
  header.append(countSpan, closeBtn);
  dom.searchDropdown.appendChild(header);

  if (!hits.length) {
    const empty = document.createElement('div');
    empty.className = 'search-empty-box';
    const msg = document.createElement('div');
    msg.textContent = '試試看點選常見困擾關鍵字，或讓小花老師一步一步帶您找：';

    const chips = document.createElement('div');
    chips.className = 'quick-chip-wrap';
    ['不想上學', '輸不起', '寫功課', '交不到朋友', '頂嘴', '家長好累'].forEach((kw) => {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'quick-chip';
      c.textContent = kw;
      c.addEventListener('click', () => {
        setSearchQuery(kw, true);
      });
      chips.appendChild(c);
    });

    const navBtn = document.createElement('button');
    navBtn.type = 'button';
    navBtn.className = 'pill-btn is-primary';
    navBtn.textContent = '🌸 請小花老師幫我導航';
    navBtn.addEventListener('click', () => {
      closeSearchDropdown();
      openNavigator();
    });

    empty.append(msg, chips, navBtn);
    dom.searchDropdown.appendChild(empty);
  } else {
    const list = document.createElement('div');
    list.className = 'search-result-list';
    hits.slice(0, 8).forEach(({ scenario, island }) => {
      list.appendChild(createScenarioSearchCard(scenario, island));
    });
    dom.searchDropdown.appendChild(list);
  }

  dom.searchDropdown.classList.add('is-open');
}

function closeSearchDropdown() {
  dom.searchDropdown.classList.remove('is-open');
}

function setSearchQuery(value, openDropdown = true) {
  state.searchQuery = value;
  if (dom.homeSearchInput.value !== value) {
    dom.homeSearchInput.value = value;
  }
  dom.homeSearchClear.classList.toggle('is-visible', Boolean(value.trim()));

  if (state.isListMode) {
    closeSearchDropdown();
    renderListCards();
  } else if (openDropdown && value.trim()) {
    renderSearchDropdown(value);
  } else {
    closeSearchDropdown();
  }
}

// =========================================================
// 4. 面板渲染核心（中央小花老師導航 / 島嶼情境列表 / 情境詳情 / 本島教材 / 支援資源）
// =========================================================
function openPanelShell({ accentColor, tagText, titleText, showGradeTabs, showShareBtn, overList }) {
  // 互斥原則：開啟側邊教材／情境面板時，自動關閉 NPC 對話框與道具視窗，絕不重疊！
  if (state.dialogueOpen) closeNpcDialogue({ silent: true });
  closePropTool();

  state.panelOpen = true;
  state.panelOverList = Boolean(overList || state.inInterior);
  dom.homeEntryDock.classList.add('is-hidden');

  dom.infoPanel.style.display = 'flex';
  dom.infoPanel.style.setProperty('--panel-color', accentColor || '#E8845C');
  dom.panelAccentBar.style.background = accentColor || '#E8845C';
  dom.panelTag.textContent = tagText || '';
  dom.panelTitle.textContent = titleText || '';
  dom.panelGradeTabs.style.display = showGradeTabs ? 'grid' : 'none';
  dom.btnShareLink.style.display = showShareBtn ? 'grid' : 'none';
  dom.btnFavScenario.style.display = state.panelView === 'scenario' ? 'grid' : 'none';
  dom.infoPanel.classList.toggle('is-over-list', state.panelOverList);

  syncGradeBarUI();
  requestAnimationFrame(() => {
    dom.infoPanel.classList.add('is-open');
    dom.infoPanel.setAttribute('aria-hidden', 'false');
    dom.panelBackdrop.classList.toggle('is-open', state.panelOverList);
    dom.panelBackdrop.setAttribute('aria-hidden', state.panelOverList ? 'false' : 'true');
  });
}

function closeInfoPanel() {
  state.panelOpen = false;
  state.panelOverList = false;
  state.scene3d?.setPanelOpen(false);
  state.scene3d?.showTeacherSpeech('');
  dom.infoPanel.classList.remove('is-open');
  dom.infoPanel.setAttribute('aria-hidden', 'true');
  dom.panelBackdrop.classList.remove('is-open');
  dom.panelBackdrop.setAttribute('aria-hidden', 'true');

  if (!state.isListMode && state.webglAvailable && !state.homeIntroDismissed) {
    dom.homeEntryDock.classList.remove('is-hidden');
  }

  setTimeout(() => {
    if (!state.panelOpen) {
      dom.panelBody.querySelectorAll('iframe').forEach((f) => { f.src = 'about:blank'; });
      if (state.isListMode) {
        dom.infoPanel.style.display = 'none';
      }
    }
  }, 360);
}

function renderCurrentPanelView() {
  if (state.panelView === 'navigator') {
    renderNavigatorPanel();
  } else if (state.panelView === 'island') {
    const island = state.islandMap.get(state.activeIslandId);
    if (island) renderIslandPanel(island);
  } else if (state.panelView === 'scenario') {
    const scenario = state.scenarioMap.get(state.activeScenarioId);
    if (scenario) renderScenarioPanel(scenario);
  } else if (state.panelView === 'island-materials') {
    const island = state.islandMap.get(state.activeIslandId);
    if (island) renderIslandMaterialsPanel(island);
  } else if (state.panelView === 'support') {
    renderSupportPanel();
  }
}

// --- A. 小花老師親職困境導航中心 ---
function openNavigator() {
  state.panelView = 'navigator';
  state.navigatorStep = 'root';
  state.navigatorSelection = null;
  state.activeIslandId = null;
  state.activeScenarioId = null;

  if (state.webglAvailable && !state.isListMode) {
    state.scene3d?.focusCenterDock(true);
    state.scene3d?.setActiveIslandVisual(null);
  }
  updateTeleportActiveState('__center_dock__');
  renderNavigatorPanel();
  syncHashFromState();
}

function renderNavigatorPanel() {
  const nav = state.config?.navigator || {};
  const overList = state.isListMode || !state.webglAvailable;

  dom.panelBreadcrumb.innerHTML = '';
  if (state.navigatorStep !== 'root') {
    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'panel-back-btn';
    backBtn.textContent = '← 重新選擇困擾';
    backBtn.addEventListener('click', () => {
      state.navigatorStep = 'root';
      state.navigatorSelection = null;
      renderNavigatorPanel();
    });
    dom.panelBreadcrumb.appendChild(backBtn);
  }

  openPanelShell({
    accentColor: '#E8845C',
    tagText: '親職困境導航中心',
    titleText: '🌸 小花老師｜我該去哪裡？',
    showGradeTabs: true,
    showShareBtn: false,
    overList
  });

  // 3.0 新增：可一鍵進入「小花老師的家」3D 室內輔導空間或直接跟小花老師自由對話
  const homeCard = document.createElement('div');
  homeCard.className = 'island-enter-room-card';
  homeCard.innerHTML = `
    <div class="island-enter-room-info">
      <strong>🏠 小花老師的家・親職導航中心</strong>
      <span>進屋坐下來，用選項、打字或語音跟小花老師聊聊！</span>
    </div>
  `;
  const enterHomeBtn = document.createElement('button');
  enterHomeBtn.type = 'button';
  enterHomeBtn.className = 'pill-btn is-primary';
  enterHomeBtn.textContent = state.webglAvailable && !state.isListMode ? '🚪 進屋聊聊' : '💬 與小花老師對話';
  enterHomeBtn.addEventListener('click', () => {
    closeInfoPanel();
    if (state.webglAvailable && !state.isListMode) {
      enterBuildingRoom('welcome-room', { autoTalkNpc: true });
    } else {
      openNpcDialogue('xiaohua');
    }
  });
  homeCard.appendChild(enterHomeBtn);
  dom.panelBody.innerHTML = '';
  dom.panelBody.scrollTop = 0;
  dom.panelBody.appendChild(homeCard);

  if (state.navigatorStep === 'root') {
    const bubble = document.createElement('div');
    bubble.className = 'teacher-bubble';
    bubble.innerHTML = `<div class="teacher-bubble-avatar" aria-hidden="true">🌸</div>`;
    const msg = document.createElement('div');
    msg.textContent = nav.greeting || '嗨，我是小花老師！最近遇到了什麼困擾呢？';
    bubble.appendChild(msg);
    dom.panelBody.appendChild(bubble);

    const optList = document.createElement('div');
    optList.className = 'nav-option-list';
    (nav.options || []).forEach((opt, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nav-option-btn';
      const left = document.createElement('span');
      left.textContent = `${idx + 1}. ${opt.label}`;
      const right = document.createElement('span');
      right.textContent = `${opt.icon || '→'}`;
      btn.append(left, right);
      btn.addEventListener('click', () => {
        if (opt.isFollowUp) {
          state.navigatorStep = 'followup';
          state.navigatorSelection = null;
        } else {
          state.navigatorStep = 'recommend';
          state.navigatorSelection = opt;
        }
        renderNavigatorPanel();
      });
      optList.appendChild(btn);
    });
    dom.panelBody.appendChild(optList);

    if (nav.nonDiagnosticNote) {
      const note = document.createElement('div');
      note.className = 'notice-strip';
      note.textContent = nav.nonDiagnosticNote;
      dom.panelBody.appendChild(note);
    }
  } else if (state.navigatorStep === 'followup') {
    const bubble = document.createElement('div');
    bubble.className = 'teacher-bubble';
    bubble.innerHTML = `<div class="teacher-bubble-avatar" aria-hidden="true">🔍</div>`;
    const msg = document.createElement('div');
    msg.textContent = nav.followUpPrompt || '最近在日常生活中觀察到哪種變化呢？';
    bubble.appendChild(msg);
    dom.panelBody.appendChild(bubble);

    const optList = document.createElement('div');
    optList.className = 'nav-option-list';
    (nav.followUpOptions || []).forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nav-option-btn';
      const left = document.createElement('span');
      left.textContent = opt.label;
      const right = document.createElement('span');
      right.textContent = '→';
      btn.append(left, right);
      btn.addEventListener('click', () => {
        if (opt.openSupport) {
          openSupportPanel();
        } else {
          state.navigatorStep = 'recommend';
          state.navigatorSelection = opt;
          renderNavigatorPanel();
        }
      });
      optList.appendChild(btn);
    });
    dom.panelBody.appendChild(optList);

    if (nav.nonDiagnosticNote) {
      const note = document.createElement('div');
      note.className = 'notice-strip';
      note.textContent = nav.nonDiagnosticNote;
      dom.panelBody.appendChild(note);
    }
  } else if (state.navigatorStep === 'recommend' && state.navigatorSelection) {
    const sel = state.navigatorSelection;
    const island = state.islandMap.get(sel.islandId);

    const bubble = document.createElement('div');
    bubble.className = 'teacher-bubble';
    bubble.innerHTML = `<div class="teacher-bubble-avatar" aria-hidden="true">🌸</div>`;
    const msg = document.createElement('div');
    msg.textContent = `辛苦你了！針對「${sel.label}」，建議先從「${island?.name || ''}」開始看看以下幾個最貼近的情境：`;
    bubble.appendChild(msg);
    dom.panelBody.appendChild(bubble);

    const stack = document.createElement('div');
    stack.className = 'scenario-stack';
    (sel.recommendedScenarios || []).forEach((sid) => {
      const sc = state.scenarioMap.get(sid);
      if (!sc) return;
      const scIsland = state.islandMap.get(sc.primaryIsland);
      stack.appendChild(createScenarioSearchCard(sc, scIsland));
    });
    dom.panelBody.appendChild(stack);

    const actions = document.createElement('div');
    actions.className = 'panel-sub-actions';
    if (island) {
      const goIslBtn = document.createElement('button');
      goIslBtn.type = 'button';
      goIslBtn.className = 'soft-action-btn';
      goIslBtn.textContent = `${island.icon || '🏝️'} 逛逛「${island.name}」全部情境`;
      goIslBtn.addEventListener('click', () => selectIsland(island.id));
      actions.appendChild(goIslBtn);
    }
    const helpBtn = document.createElement('button');
    helpBtn.type = 'button';
    helpBtn.className = 'soft-action-btn';
    helpBtn.textContent = '📞 查看專業諮詢資源';
    helpBtn.addEventListener('click', openSupportPanel);
    actions.appendChild(helpBtn);
    dom.panelBody.appendChild(actions);
  }
}

// --- B. 島嶼第一層：困境主題與 6 個具體生活情境卡 ---
function selectIsland(islandId, { skipHashSync = false } = {}) {
  const island = state.islandMap.get(islandId);
  if (!island) return;

  state.panelView = 'island';
  state.activeIslandId = islandId;
  state.activeScenarioId = null;
  state.scenarioHistory = [];

  const overList = state.isListMode || !state.webglAvailable;
  if (!overList && state.webglAvailable) {
    state.scene3d?.focusIsland(islandId, island.recommendedRoutes || []);
    state.scene3d?.setActiveIslandVisual(islandId, island.recommendedRoutes || []);
  }
  updateTeleportActiveState(islandId);
  renderIslandPanel(island);
  if (!skipHashSync) syncHashFromState();
}

function renderIslandPanel(island) {
  const overList = state.isListMode || !state.webglAvailable;
  dom.panelBreadcrumb.innerHTML = '';

  openPanelShell({
    accentColor: island.themeColor,
    tagText: island.themeTag || '情緒教育主題島',
    titleText: `${island.icon ? island.icon + ' ' : ''}${island.name}`,
    showGradeTabs: true,
    showShareBtn: true,
    overList
  });

  dom.panelBody.innerHTML = '';
  dom.panelBody.scrollTop = 0;

  // 0. 3.0 新增：若目前尚未在該室內，顯示「進入室內空間」橫幅；若已在房間內則顯示「回到室內互動」
  const islandNpc = state.npcByIslandMap.get(island.id);
  if (islandNpc) {
    const alreadyInThisRoom = state.inInterior && state.activeRoomId === islandNpc.roomId;
    const roomBanner = document.createElement('div');
    roomBanner.className = 'island-enter-room-card';
    roomBanner.innerHTML = alreadyInThisRoom
      ? `<div class="island-enter-room-info"><strong>🏠 你目前正在「${island.name}」室內</strong><span>關閉這份教材即可回到房間與${islandNpc.name}或教具互動</span></div>`
      : `<div class="island-enter-room-info"><strong>🏠 ${islandNpc.roomName || island.name}</strong><span>由島民「${islandNpc.name}（${islandNpc.role}）」陪你聊聊、體驗互動小工具</span></div>`;
    const enterBtn = document.createElement('button');
    enterBtn.type = 'button';
    enterBtn.className = 'pill-btn is-primary';
    enterBtn.textContent = alreadyInThisRoom
      ? '← 回到房間'
      : (state.webglAvailable && !state.isListMode ? '🚪 進入室內' : `💬 找${islandNpc.name}聊聊`);
    enterBtn.addEventListener('click', () => {
      closeInfoPanel();
      if (alreadyInThisRoom) return;
      if (state.webglAvailable && !state.isListMode) {
        enterBuildingRoom(islandNpc.roomId, { autoTalkNpc: false });
      } else {
        openNpcDialogue(islandNpc.id);
      }
    });
    roomBanner.appendChild(enterBtn);
    dom.panelBody.appendChild(roomBanner);
  }

  // 1-2. 家長入口說明 + 核心能力
  if (island.entryPrompt) {
    const prompt = document.createElement('div');
    prompt.className = 'entry-prompt-banner';
    prompt.textContent = island.entryPrompt;
    dom.panelBody.appendChild(prompt);
  }

  if (Array.isArray(island.coreSkills) && island.coreSkills.length) {
    const skills = document.createElement('div');
    skills.className = 'skill-tags';
    island.coreSkills.forEach((sk) => {
      const chip = document.createElement('span');
      chip.className = 'skill-chip';
      chip.textContent = `# ${sk}`;
      skills.appendChild(chip);
    });
    dom.panelBody.appendChild(skills);
  }

  // 4. 小花老師的引導問題
  const bubble = document.createElement('div');
  bubble.className = 'teacher-bubble';
  bubble.innerHTML = `<div class="teacher-bubble-avatar" aria-hidden="true">🌸</div>`;
  const qText = document.createElement('div');
  qText.textContent = island.guideQuestion || '請點選最貼近你目前遇到的生活情境：';
  bubble.appendChild(qText);
  dom.panelBody.appendChild(bubble);

  // 5. 本島具體生活情境卡片（6 個核心情境）
  const islandScenarios = state.scenarios.filter((s) => s.primaryIsland === island.id);
  const stack = document.createElement('div');
  stack.className = 'scenario-stack';

  islandScenarios.forEach((sc) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'scenario-card-btn';

    const row = document.createElement('div');
    row.className = 'scenario-card-row';
    const title = document.createElement('span');
    title.className = 'scenario-card-title';
    title.textContent = sc.title;

    const stBadge = document.createElement('span');
    stBadge.className = `status-mini-badge ${sc.status === 'demo' ? 'is-demo' : 'is-draft'}`;
    stBadge.textContent = sc.status === 'demo' ? '完整示範' : '草稿';
    row.append(title, stBadge);

    const summary = document.createElement('span');
    summary.className = 'scenario-card-summary';
    if (state.globalGrade !== 'all' && sc.applicableGrades && !sc.applicableGrades.includes(state.globalGrade)) {
      summary.textContent = `（此情境較常見於${formatApplicableGrades(sc.applicableGrades)}，點擊可看相近情境推薦）`;
    } else if (state.globalGrade !== 'all' && sc.generalGuide?.gradeDifferences?.[state.globalGrade]) {
      summary.textContent = sc.generalGuide.gradeDifferences[state.globalGrade];
    } else {
      summary.textContent = sc.summary || '';
    }

    btn.append(row, summary);
    btn.addEventListener('click', () => {
      openScenario(sc.id, { pushHistory: false });
    });
    stack.appendChild(btn);
  });
  dom.panelBody.appendChild(stack);

  // 6 & 7. 查看全部相關教材（含 1.0 原有年段保留教材）+ 尋求更多協助
  const actions = document.createElement('div');
  actions.className = 'panel-sub-actions';

  const matBtn = document.createElement('button');
  matBtn.type = 'button';
  matBtn.className = 'soft-action-btn';
  matBtn.textContent = '📚 查看本島全部教材與總覽';
  matBtn.addEventListener('click', () => {
    state.panelView = 'island-materials';
    renderIslandMaterialsPanel(island);
  });

  const helpBtn = document.createElement('button');
  helpBtn.type = 'button';
  helpBtn.className = 'soft-action-btn';
  helpBtn.textContent = '💛 尋求更多協助';
  helpBtn.addEventListener('click', openSupportPanel);

  actions.append(matBtn, helpBtn);
  dom.panelBody.appendChild(actions);
}

// --- C. 情境詳細引導頁（支援「全部」全年段總覽、低／中／高分齡內容、不適用年段推薦、跨島嶼推薦與返回） ---
function openScenario(scenarioId, { pushHistory = false, explicitGrade = null, skipHashSync = false } = {}) {
  const scenario = state.scenarioMap.get(scenarioId);
  if (!scenario) return;

  if (pushHistory && state.activeScenarioId && state.activeScenarioId !== scenarioId) {
    const prev = state.scenarioMap.get(state.activeScenarioId);
    if (prev) {
      state.scenarioHistory.push({ scenarioId: prev.id, islandId: prev.primaryIsland, title: prev.title });
    }
  } else if (!pushHistory) {
    state.scenarioHistory = [];
  }

  if (explicitGrade && ALL_GRADES.includes(explicitGrade)) {
    state.globalGrade = explicitGrade;
    saveGradePreference(explicitGrade);
    syncGradeBarUI();
  }

  const island = state.islandMap.get(scenario.primaryIsland);
  state.panelView = 'scenario';
  state.activeIslandId = scenario.primaryIsland;
  state.activeScenarioId = scenario.id;
  state.readingDepth = 'now';

  const overList = state.isListMode || !state.webglAvailable;
  if (!overList && state.webglAvailable && island) {
    const relatedIslands = [
      ...(scenario.relatedIslands || []),
      ...(scenario.relatedScenarios || []).map((r) => state.scenarioMap.get(r.scenarioId)?.primaryIsland).filter(Boolean)
    ];
    state.scene3d?.focusIsland(island.id, relatedIslands, true);
    state.scene3d?.setActiveIslandVisual(island.id, relatedIslands);
    state.scene3d?.showTeacherSpeech(`我們來看看「${scenario.title}」可以怎麼陪孩子喔！`);
  }
  updateTeleportActiveState(scenario.primaryIsland);
  renderScenarioPanel(scenario);
  syncFavoriteButtonUI();
  if (!skipHashSync) syncHashFromState();
}

function appendMaterialsBlock(container, materialIds) {
  const uniqueIds = Array.from(new Set(materialIds || []));
  const mats = uniqueIds.map((id) => state.materialMap.get(id)).filter(Boolean);
  if (!mats.length) return;

  const card = document.createElement('section');
  card.className = 'detail-card';
  const h3 = document.createElement('h3');
  h3.textContent = '📚 延伸閱讀與教材資源';
  card.appendChild(h3);

  mats.forEach((mat) => {
    const item = document.createElement('div');
    item.className = 'material-item';
    const strong = document.createElement('strong');
    strong.textContent = `${mat.type === 'video' ? '🎬 ' : '📄 '}${mat.title}`;
    item.appendChild(strong);

    if (mat.description) {
      const p = document.createElement('p');
      p.textContent = mat.description;
      item.appendChild(p);
    }

    if (mat.type === 'video' && isSafeUrl(mat.url)) {
      const embedUrl = normalizeYouTubeEmbedUrl(mat.url);
      if (embedUrl) {
        const frameWrap = document.createElement('div');
        frameWrap.className = 'video-frame-wrap';
        const iframe = document.createElement('iframe');
        iframe.src = embedUrl;
        iframe.title = mat.title;
        iframe.loading = 'lazy';
        iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
        iframe.referrerPolicy = 'strict-origin-when-cross-origin';
        iframe.allowFullscreen = true;
        frameWrap.appendChild(iframe);
        item.appendChild(frameWrap);
      }
    } else if (mat.url && isSafeUrl(mat.url)) {
      const a = document.createElement('a');
      a.className = 'soft-action-btn';
      a.style.marginTop = '8px';
      a.href = mat.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = '開啟／下載教材 ↗';
      item.appendChild(a);
    } else {
      const pending = document.createElement('span');
      pending.className = 'material-pending-tag';
      pending.textContent = '尚未發布正式檔案（待後續掛載）';
      item.appendChild(pending);
    }

    card.appendChild(item);
  });

  container.appendChild(card);
}

function createBlockShell(numStr, titleStr, extraClass = '') {
  const card = document.createElement('section');
  card.className = `block-card${extraClass ? ' ' + extraClass : ''}`;
  const head = document.createElement('div');
  head.className = 'block-header';
  const num = document.createElement('span');
  num.className = 'block-num';
  num.textContent = numStr;
  const h3 = document.createElement('h3');
  h3.className = 'block-title';
  h3.textContent = titleStr;
  head.append(num, h3);
  card.appendChild(head);
  return card;
}

function renderEightBlockScenario(container, scenario, island, detail, gradeKey) {
  // 三種閱讀深度切換列（預設直接開啟「現在需要幫忙」，避免家長先看長文才找到做法）
  const depthWrap = document.createElement('div');
  depthWrap.className = 'depth-switcher-wrap';

  const depthLabelRow = document.createElement('div');
  depthLabelRow.className = 'depth-switcher-label';
  const lbl = document.createElement('span');
  lbl.textContent = '📖 選擇你現在最需要的閱讀方式';
  const allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.className = `depth-all-toggle${state.readingDepth === 'all' ? ' is-active' : ''}`;
  allBtn.textContent = state.readingDepth === 'all' ? '收合為分層閱讀' : '展開全部 8 區';
  allBtn.addEventListener('click', () => {
    state.readingDepth = state.readingDepth === 'all' ? 'now' : 'all';
    renderScenarioPanel(scenario);
  });
  depthLabelRow.append(lbl, allBtn);

  const tabs = document.createElement('div');
  tabs.className = 'depth-tabs';
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', '閱讀深度切換');

  const depthDefs = [
    { key: 'now', label: '現在需要幫忙', sub: '步驟與怎麼說' },
    { key: 'understand', label: '我想更了解孩子', sub: '故事與背後原因' },
    { key: 'practice', label: '我想陪孩子練習', sub: '活動與學校教材' }
  ];

  depthDefs.forEach((d) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `depth-tab-btn${state.readingDepth === d.key ? ' is-active' : ''}`;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', state.readingDepth === d.key ? 'true' : 'false');
    const main = document.createElement('span');
    main.textContent = d.label;
    const sub = document.createElement('span');
    sub.className = 'depth-tab-sub';
    sub.textContent = d.sub;
    btn.append(main, sub);
    btn.addEventListener('click', () => {
      state.readingDepth = d.key;
      renderScenarioPanel(scenario);
    });
    tabs.appendChild(btn);
  });

  depthWrap.append(depthLabelRow, tabs);
  container.appendChild(depthWrap);

  const showBlock = (blockNo) => {
    if (state.readingDepth === 'all') return true;
    if (state.readingDepth === 'now') return [2, 4, 7].includes(blockNo);
    if (state.readingDepth === 'understand') return [1, 3, 8].includes(blockNo);
    if (state.readingDepth === 'practice') return [5, 6, 7].includes(blockNo);
    return true;
  };

  // --- 01｜你也遇過這樣的情況嗎？ ---
  if (showBlock(1) && detail.story) {
    const b1 = createBlockShell('01', '你也遇過這樣的情況嗎？');
    const p = document.createElement('p');
    p.className = 'story-text';
    p.textContent = detail.story;
    b1.appendChild(p);

    if (Array.isArray(detail.comicFrames) && detail.comicFrames.length) {
      const slot = document.createElement('div');
      slot.className = 'comic-slot-wrap';
      const cap = document.createElement('div');
      cap.className = 'comic-slot-caption';
      cap.innerHTML = '<span>🎨 預留四格漫畫／親子插畫區</span><span>待正式插畫上架</span>';
      const grid = document.createElement('div');
      grid.className = 'comic-grid';
      detail.comicFrames.forEach((desc, idx) => {
        const fr = document.createElement('div');
        fr.className = 'comic-frame';
        const fn = document.createElement('span');
        fn.className = 'comic-frame-num';
        fn.textContent = `畫面 ${idx + 1}`;
        const fd = document.createElement('span');
        fd.className = 'comic-frame-desc';
        fd.textContent = desc.replace(/^格\s*\d+[：:]\s*/, '');
        fr.append(fn, fd);
        grid.appendChild(fr);
      });
      slot.append(cap, grid);
      b1.appendChild(slot);
    }
    container.appendChild(b1);
  }

  // --- 02｜現在，我可以先怎麼做？ ---
  if (showBlock(2) && Array.isArray(detail.immediateSteps)) {
    const b2 = createBlockShell('02', '現在，我可以先怎麼做？', 'is-warm');
    const list = document.createElement('div');
    list.className = 'immediate-step-list';
    detail.immediateSteps.forEach((st, idx) => {
      const item = document.createElement('div');
      item.className = 'immediate-step';

      const head = document.createElement('div');
      head.className = 'immediate-step-head';
      const badge = document.createElement('span');
      badge.className = 'immediate-step-badge';
      badge.textContent = String(idx + 1);
      const t = document.createElement('span');
      t.className = 'immediate-step-title';
      t.textContent = st.title || '';
      head.append(badge, t);

      const act = document.createElement('p');
      act.className = 'immediate-step-action';
      act.textContent = st.action || '';

      item.append(head, act);
      if (st.say) {
        const sayBox = document.createElement('div');
        sayBox.className = 'immediate-step-say';
        const sayLbl = document.createElement('span');
        sayLbl.className = 'immediate-step-say-label';
        sayLbl.textContent = '💬 可以直接這樣說：';
        sayBox.append(sayLbl, document.createTextNode(st.say));
        item.appendChild(sayBox);
      }
      list.appendChild(item);
    });
    b2.appendChild(list);
    container.appendChild(b2);
  }

  // --- 03｜孩子怎麼了？ ---
  if (showBlock(3) && detail.understanding) {
    const b3 = createBlockShell('03', '孩子怎麼了？');
    const sum = document.createElement('p');
    sum.style.margin = '0';
    sum.style.fontSize = '0.9rem';
    sum.style.color = 'var(--ink-soft)';
    sum.textContent = detail.understanding.summary || '';
    b3.appendChild(sum);

    if (Array.isArray(detail.understanding.deepDive) && detail.understanding.deepDive.length) {
      const det = document.createElement('details');
      det.className = 'understand-details';
      const summaryEl = document.createElement('summary');
      summaryEl.textContent = '深入看看孩子可能的需求與發展特性';
      const ul = document.createElement('ul');
      ul.className = 'bullet-list';
      detail.understanding.deepDive.forEach((line) => {
        const li = document.createElement('li');
        li.textContent = line;
        ul.appendChild(li);
      });
      det.append(summaryEl, ul);
      b3.appendChild(det);
    }
    container.appendChild(b3);
  }

  // --- 04｜換句話說，也許可以這樣說（互動「試試看」揭曉） ---
  if (showBlock(4) && Array.isArray(detail.dialoguePairs)) {
    const b4 = createBlockShell('04', '換句話說，也許可以這樣說');
    const list = document.createElement('div');
    list.className = 'dialogue-compare-list';

    detail.dialoguePairs.forEach((pair) => {
      const card = document.createElement('div');
      card.className = 'dialogue-pair-card';

      const left = document.createElement('div');
      left.className = 'dialogue-col is-habitual';
      const lLbl = document.createElement('span');
      lLbl.className = 'dialogue-col-label';
      lLbl.textContent = '我們有時候會忍不住說……';
      const lTxt = document.createElement('div');
      lTxt.className = 'dialogue-col-text';
      lTxt.textContent = pair.habitual || '';
      left.append(lLbl, lTxt);

      const right = document.createElement('div');
      right.className = 'dialogue-col is-alternative';

      const renderUnrevealed = () => {
        right.classList.remove('is-revealed');
        right.innerHTML = '';
        const rLbl = document.createElement('span');
        rLbl.className = 'dialogue-col-label';
        rLbl.textContent = '也可以試著這樣說……';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'try-say-btn';
        btn.innerHTML = `${iconHtml('sparkle')}<span>試試看</span>`;
        const hint = document.createElement('span');
        hint.className = 'dialogue-reveal-hint';
        hint.textContent = '點擊看看另一種溫和且清楚的表達';
        btn.addEventListener('click', renderRevealed);
        right.append(rLbl, btn, hint);
      };

      const renderRevealed = () => {
        right.classList.add('is-revealed');
        right.innerHTML = '';
        const rLbl = document.createElement('span');
        rLbl.className = 'dialogue-col-label';
        rLbl.textContent = '也可以試著這樣說……';
        const rTxt = document.createElement('div');
        rTxt.className = 'dialogue-col-text';
        rTxt.textContent = pair.alternative || '';
        right.append(rLbl, rTxt);
      };

      renderUnrevealed();
      card.append(left, right);
      list.appendChild(card);
    });

    b4.appendChild(list);
    container.appendChild(b4);
  }

  // --- 05｜等孩子平靜後，我們可以一起練習 ---
  if (showBlock(5) && detail.familyActivity) {
    const act = detail.familyActivity;
    const b5 = createBlockShell('05', '等孩子平靜後，我們可以一起練習', 'is-sage');

    const title = document.createElement('h4');
    title.style.margin = '0 0 8px';
    title.style.fontFamily = 'var(--font-display)';
    title.style.fontSize = '0.96rem';
    title.textContent = `🎲 ${act.name || '3–5 分鐘親子練習'}`;
    b5.appendChild(title);

    const meta = document.createElement('div');
    meta.className = 'activity-meta';
    if (act.gradeLabel) {
      const m1 = document.createElement('span');
      m1.className = 'activity-meta-pill';
      m1.textContent = `🎒 適用：${act.gradeLabel}`;
      meta.appendChild(m1);
    }
    if (act.prep) {
      const m2 = document.createElement('span');
      m2.className = 'activity-meta-pill';
      m2.textContent = `🧺 準備：${act.prep}`;
      meta.appendChild(m2);
    }
    b5.appendChild(meta);

    if (Array.isArray(act.steps) && act.steps.length) {
      const ul = document.createElement('ol');
      ul.className = 'bullet-list';
      act.steps.forEach((s) => {
        const li = document.createElement('li');
        li.textContent = s;
        ul.appendChild(li);
      });
      b5.appendChild(ul);
    }

    if (Array.isArray(act.discussionQuestions) && act.discussionQuestions.length) {
      const qBox = document.createElement('div');
      qBox.className = 'immediate-step-say';
      qBox.style.marginTop = '10px';
      const ql = document.createElement('span');
      ql.className = 'immediate-step-say-label';
      ql.textContent = '💬 可以和孩子聊聊的問題：';
      const qUl = document.createElement('ul');
      qUl.className = 'bullet-list';
      qUl.style.marginTop = '4px';
      act.discussionQuestions.forEach((q) => {
        const li = document.createElement('li');
        li.textContent = q;
        qUl.appendChild(li);
      });
      qBox.append(ql, qUl);
      b5.appendChild(qBox);
    }

    // 預留互動工具、圖片、影片與學習單展示位置
    const slots = document.createElement('div');
    slots.className = 'reserved-slots-grid';
    [
      '🧩 互動練習工具（預留位）',
      '🖼️ 活動示範插畫（預留位）',
      '🎬 親子示範影片（待掛載）',
      '📄 家庭練習單（待掛載）'
    ].forEach((txt) => {
      const s = document.createElement('div');
      s.className = 'reserved-slot';
      s.textContent = txt;
      slots.appendChild(s);
    });
    b5.appendChild(slots);
    container.appendChild(b5);
  }

  // --- 06｜孩子在學校學了什麼？ ---
  if (showBlock(6) && detail.schoolLink) {
    const sl = detail.schoolLink;
    const b6 = createBlockShell('06', '孩子在學校學了什麼？');

    const metaBox = document.createElement('div');
    metaBox.className = 'school-meta-box';
    const addRow = (label, value) => {
      if (!value) return;
      const div = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = `${label}：`;
      div.append(strong, document.createTextNode(value));
      metaBox.appendChild(div);
    };
    addRow('教材名稱', sl.unitName);
    addRow('適用年級', sl.gradeLabel || getGradeLabel(gradeKey, false));
    addRow('學習重點', sl.learningFocus);
    addRow('回家延伸方式', sl.homeExtension);
    addRow('相關家庭活動', sl.relatedActivity);
    b6.appendChild(metaBox);

    if (Array.isArray(sl.schoolSkills) && sl.schoolSkills.length) {
      const skWrap = document.createElement('div');
      skWrap.className = 'skill-tags';
      sl.schoolSkills.forEach((sk) => {
        const chip = document.createElement('span');
        chip.className = 'skill-chip';
        chip.textContent = `✓ ${sk}`;
        skWrap.appendChild(chip);
      });
      b6.appendChild(skWrap);
    }

    const linkedMatIds = [sl.videoMaterialId, sl.worksheetMaterialId].filter(Boolean);
    if (linkedMatIds.length) {
      appendMaterialsBlock(b6, linkedMatIds);
    }
    container.appendChild(b6);
  }

  // --- 07｜給正在努力的你 ---
  if (showBlock(7) && detail.parentReminder) {
    const b7 = createBlockShell('07', '給正在努力的你', 'is-rose');
    const bubble = document.createElement('div');
    bubble.className = 'teacher-bubble';
    bubble.style.marginBottom = '10px';
    bubble.innerHTML = '<div class="teacher-bubble-avatar" aria-hidden="true">🌸</div>';
    const txt = document.createElement('div');
    txt.textContent = detail.parentReminder;
    bubble.appendChild(txt);
    b7.appendChild(bubble);

    if (island?.id !== 'parent-energy') {
      const energyBtn = document.createElement('button');
      energyBtn.type = 'button';
      energyBtn.className = 'soft-action-btn';
      energyBtn.style.width = '100%';
      energyBtn.textContent = '☀️ 前往「家長能量站」給自己一點喘息空間 →';
      energyBtn.addEventListener('click', () => selectIsland('parent-energy'));
      b7.appendChild(energyBtn);
    }
    container.appendChild(b7);
  }

  // --- 08｜我還可以找誰幫忙？ ---
  if (showBlock(8) && detail.helpGuide) {
    const hg = detail.helpGuide;
    const b8 = createBlockShell('08', '我還可以找誰幫忙？');

    if (Array.isArray(hg.observableSigns) && hg.observableSigns.length) {
      const sub = document.createElement('p');
      sub.style.margin = '0 0 6px';
      sub.style.fontWeight = '700';
      sub.style.fontSize = '0.86rem';
      sub.textContent = '你可以先溫和觀察以下生活訊號：';
      const ul = document.createElement('ul');
      ul.className = 'bullet-list';
      hg.observableSigns.forEach((s) => {
        const li = document.createElement('li');
        li.textContent = s;
        ul.appendChild(li);
      });
      b8.append(sub, ul);
    }

    if (hg.whenToSeek) {
      const p = document.createElement('p');
      p.style.margin = '10px 0 0';
      p.style.fontSize = '0.87rem';
      p.style.color = 'var(--ink-soft)';
      p.textContent = hg.whenToSeek;
      b8.appendChild(p);
    }

    const nonDiag = document.createElement('div');
    nonDiag.className = 'notice-strip';
    nonDiag.style.marginTop = '10px';
    nonDiag.style.marginBottom = '8px';
    nonDiag.textContent = '溫馨提醒：單一情緒或行為表現並不能用來判定孩子具有心理疾病；主動與老師或專業人員聊聊，是為了替孩子與家庭多找一份支持。';
    b8.appendChild(nonDiag);

    const resList = document.createElement('div');
    resList.className = 'resource-list';
    state.supportResources
      .filter((r) => r.category !== 'safety')
      .forEach((res) => {
        const el = document.createElement(isSafeUrl(res.url) ? 'a' : 'div');
        el.className = 'resource-card';
        if (isSafeUrl(res.url)) {
          el.href = res.url;
          el.target = '_blank';
          el.rel = 'noopener noreferrer';
        }
        const strong = document.createElement('strong');
        strong.textContent = res.title;
        const span = document.createElement('span');
        span.textContent = res.description;
        el.append(strong, span);
        resList.appendChild(el);
      });
    b8.appendChild(resList);

    const safetyBox = document.createElement('div');
    safetyBox.className = 'safety-box';
    const sStrong = document.createElement('strong');
    sStrong.textContent = '🛡️ 若有立即安全疑慮，請優先尋求即時保護';
    const sText = document.createElement('div');
    sText.textContent = hg.safetyNote || '若現場涉及立即人身危險、自我傷害或家庭暴力風險，請撥打 113 保護專線、110 報案專線、119 救護或 1925 24 小時安心專線。';
    safetyBox.append(sStrong, sText);
    b8.appendChild(safetyBox);

    container.appendChild(b8);
  }
}

function renderScenarioPanel(scenario) {
  const island = state.islandMap.get(scenario.primaryIsland);
  const gradeKey = resolveDefaultGradeForIsland();
  const overList = state.isListMode || !state.webglAvailable;

  // 麵包屑：返回島嶼情境列表 + 返回上一情境（跨島脈絡）
  dom.panelBreadcrumb.innerHTML = '';
  if (island) {
    const backIsland = document.createElement('button');
    backIsland.type = 'button';
    backIsland.className = 'panel-back-btn';
    backIsland.textContent = `← ${island.name}情境列表`;
    backIsland.addEventListener('click', () => selectIsland(island.id));
    dom.panelBreadcrumb.appendChild(backIsland);
  }
  if (state.scenarioHistory.length > 0) {
    const prev = state.scenarioHistory[state.scenarioHistory.length - 1];
    const backPrev = document.createElement('button');
    backPrev.type = 'button';
    backPrev.className = 'panel-back-btn';
    backPrev.textContent = `↩ 返回上一個情境`;
    backPrev.title = `返回：${prev.title}`;
    backPrev.addEventListener('click', () => {
      const target = state.scenarioHistory.pop();
      if (target) {
        openScenario(target.scenarioId, { pushHistory: false });
      }
    });
    dom.panelBreadcrumb.appendChild(backPrev);
  }

  openPanelShell({
    accentColor: island?.themeColor || '#E8845C',
    tagText: `${island?.icon || '🏝️'} ${island?.name || ''}・${formatApplicableGrades(scenario.applicableGrades)}`,
    titleText: scenario.title,
    showGradeTabs: true,
    showShareBtn: true,
    overList
  });

  dom.panelBody.innerHTML = '';
  dom.panelBody.scrollTop = 0;

  // 誠實標示內容狀態（示範參考 vs 草稿待編輯）
  const statusNotice = document.createElement('div');
  statusNotice.className = 'notice-strip';
  statusNotice.textContent = scenario.status === 'demo'
    ? '📝 示範參考內容：以下文字為網站原型示範之陪伴建議，尚未經新北市政府家庭教育中心正式審定。'
    : '🛠️ 草稿狀態（尚未發布正式教材）：此情境目前已建立架構與通用方向，完整八大區塊分齡內容將於後續填入 data.json。';
  dom.panelBody.appendChild(statusNotice);

  const resolved = getGradeContent(scenario, gradeKey);

  if (resolved.mode === 'all') {
    // 全部年級：呈現真正的全年段通用引導 + 三年段差異摘要（不偽裝成低年級！）
    const genCard = document.createElement('section');
    genCard.className = 'detail-card is-highlight';
    const h3 = document.createElement('h3');
    h3.textContent = '🌈 全年段通用理解與陪伴方向';
    const p = document.createElement('p');
    p.textContent = resolved.generalGuide.overview || scenario.summary || '';
    genCard.append(h3, p);
    dom.panelBody.appendChild(genCard);

    const diffCard = document.createElement('section');
    diffCard.className = 'detail-card';
    const dh3 = document.createElement('h3');
    dh3.textContent = '🎒 選擇孩子年級，立即看「當下怎麼做」與對話示範';
    diffCard.appendChild(dh3);

    const diffGrid = document.createElement('div');
    diffGrid.className = 'grade-diff-grid';
    GRADE_KEYS.forEach((gk) => {
      const applicable = !Array.isArray(scenario.applicableGrades) || scenario.applicableGrades.includes(gk);
      const item = document.createElement('div');
      item.className = 'grade-diff-card';

      const head = document.createElement('div');
      head.className = 'grade-diff-head';
      const strong = document.createElement('strong');
      strong.textContent = getGradeLabel(gk, false);

      const jumpBtn = document.createElement('button');
      jumpBtn.type = 'button';
      jumpBtn.className = 'grade-jump-btn';
      jumpBtn.textContent = applicable ? '看此年級做法 →' : '看相近推薦 →';
      jumpBtn.addEventListener('click', () => setGlobalGrade(gk));

      head.append(strong, jumpBtn);
      const body = document.createElement('p');
      body.style.fontSize = '0.84rem';
      body.textContent = applicable
        ? (resolved.generalGuide.gradeDifferences?.[gk] || '點擊右側按鈕查看此年級引導建議。')
        : (scenario.notApplicableFallback?.[gk] || '此情境較常見於其他年段，點擊可查看適合此年段的相近情境。');

      item.append(head, body);
      diffGrid.appendChild(item);
    });
    diffCard.appendChild(diffGrid);
    dom.panelBody.appendChild(diffCard);

    appendMaterialsBlock(dom.panelBody, resolved.materialIds);

  } else if (resolved.mode === 'not-applicable') {
    const naCard = document.createElement('section');
    naCard.className = 'detail-card is-highlight';
    const h3 = document.createElement('h3');
    h3.textContent = `💡 關於「${getGradeLabel(gradeKey, false)}」的說明`;
    const p = document.createElement('p');
    p.textContent = resolved.fallbackText;
    naCard.append(h3, p);

    const switchRow = document.createElement('div');
    switchRow.className = 'panel-sub-actions';
    (scenario.applicableGrades || []).forEach((ag) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'soft-action-btn';
      b.textContent = `參考 ${getGradeLabel(ag, true)} 內容`;
      b.addEventListener('click', () => setGlobalGrade(ag));
      switchRow.appendChild(b);
    });
    naCard.appendChild(switchRow);
    dom.panelBody.appendChild(naCard);

    if (resolved.recommendedIds.length) {
      const recWrap = document.createElement('div');
      recWrap.className = 'scenario-stack';
      resolved.recommendedIds.forEach((rid) => {
        const rsc = state.scenarioMap.get(rid);
        if (!rsc) return;
        recWrap.appendChild(createScenarioSearchCard(rsc, state.islandMap.get(rsc.primaryIsland)));
      });
      dom.panelBody.appendChild(recWrap);
    }

  } else if (resolved.mode === 'detailed' && resolved.detail.immediateSteps) {
    // 2.1 新版八大區塊＋三種閱讀深度呈現
    renderEightBlockScenario(dom.panelBody, scenario, island, resolved.detail, gradeKey);

  } else if (resolved.mode === 'detailed') {
    // 向下相容舊格式詳細情境（例如 crying-tantrum）
    const d = resolved.detail;
    const addTextCard = (title, text, highlight = false) => {
      if (!text) return;
      const c = document.createElement('section');
      c.className = `detail-card${highlight ? ' is-highlight' : ''}`;
      const h = document.createElement('h3');
      h.textContent = title;
      const p = document.createElement('p');
      p.textContent = text;
      c.append(h, p);
      dom.panelBody.appendChild(c);
    };
    addTextCard('🏠 家庭生活情境', d.situation);
    addTextCard('💭 孩子可能遇到的困難', d.understanding);
    addTextCard('⚡ 當下可以先做的事', d.immediateAction, true);
    if (Array.isArray(d.steps) && d.steps.length) {
      const c = document.createElement('section');
      c.className = 'detail-card';
      const h = document.createElement('h3');
      h.textContent = '🪜 具體陪伴步驟';
      const ul = document.createElement('ul');
      ul.className = 'step-list';
      d.steps.forEach((st) => {
        const li = document.createElement('li');
        li.className = 'step-item';
        const strong = document.createElement('strong');
        strong.textContent = st.title || '';
        const span = document.createElement('span');
        span.textContent = st.detail || '';
        li.append(strong, span);
        ul.appendChild(li);
      });
      c.append(h, ul);
      dom.panelBody.appendChild(c);
    }
    addTextCard('🌷 給家長的溫柔提醒', d.parentReminder, true);
    addTextCard('🤝 需要進一步尋求協助的情況', d.support);
    appendMaterialsBlock(dom.panelBody, resolved.materialIds);

  } else {
    const c = document.createElement('section');
    c.className = 'detail-card is-highlight';
    const h = document.createElement('h3');
    h.textContent = `🌱 ${getGradeLabel(gradeKey, false)} 陪伴方向（草稿）`;
    const p1 = document.createElement('p');
    p1.textContent = resolved.gradeNote || resolved.generalGuide.overview || scenario.summary || '';
    c.append(h, p1);
    if (resolved.gradeNote && resolved.generalGuide.overview) {
      const p2 = document.createElement('p');
      p2.style.marginTop = '8px';
      p2.textContent = resolved.generalGuide.overview;
      c.appendChild(p2);
    }
    dom.panelBody.appendChild(c);
    appendMaterialsBlock(dom.panelBody, resolved.materialIds);
  }

  // 跨島嶼推薦（完全由 data.json 的 relatedScenarios 驅動）
  if (Array.isArray(scenario.relatedScenarios) && scenario.relatedScenarios.length) {
    const recBox = document.createElement('section');
    recBox.className = 'cross-recommend-box';
    const bubble = document.createElement('div');
    bubble.style.fontFamily = 'var(--font-display)';
    bubble.style.fontWeight = '700';
    bubble.style.fontSize = '0.92rem';
    bubble.textContent = '🌸 小花老師想問問你：陪孩子處理這個狀況後，你還遇到哪些困難呢？';
    recBox.appendChild(bubble);

    const list = document.createElement('div');
    list.className = 'cross-recommend-list';
    scenario.relatedScenarios.forEach((rel) => {
      const targetSc = state.scenarioMap.get(rel.scenarioId);
      if (!targetSc) return;
      const targetIsl = state.islandMap.get(targetSc.primaryIsland);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cross-recommend-btn';
      btn.style.setProperty('--target-color', targetIsl?.themeColor || '#E8845C');

      const main = document.createElement('span');
      main.className = 'cross-recommend-main';
      main.textContent = rel.prompt || targetSc.title;

      const badge = document.createElement('span');
      badge.className = 'cross-recommend-island';
      badge.textContent = `→ ${targetIsl?.icon || ''} ${targetIsl?.name || ''}`;

      btn.append(main, badge);
      btn.addEventListener('click', () => {
        openScenario(targetSc.id, { pushHistory: true });
      });
      list.appendChild(btn);
    });
    recBox.appendChild(list);
    dom.panelBody.appendChild(recBox);
  }

  // 情境頁面底部常駐導覽（回到群島 + 尋求協助）
  const footerNav = document.createElement('div');
  footerNav.className = 'scenario-footer-nav';

  const homeBtn = document.createElement('button');
  homeBtn.type = 'button';
  homeBtn.className = 'soft-action-btn';
  homeBtn.innerHTML = state.webglAvailable ? `${iconHtml('island')}<span>回到群島全景</span>` : `${iconHtml('book')}<span>回到總覽清單</span>`;
  homeBtn.addEventListener('click', () => {
    closeInfoPanel();
    if (state.webglAvailable) {
      if (state.isListMode) setListMode(false);
      state.scene3d?.returnToOverview(true);
      updateTeleportActiveState(null);
    }
  });

  const helpBtn = document.createElement('button');
  helpBtn.type = 'button';
  helpBtn.className = 'soft-action-btn';
  helpBtn.innerHTML = `${iconHtml('heart')}<span>尋求更多協助</span>`;
  helpBtn.addEventListener('click', openSupportPanel);

  footerNav.append(homeBtn, helpBtn);
  dom.panelBody.appendChild(footerNav);
}

// --- D. 本島全部教材與 1.0 原有年段保留教材總覽 ---
function renderIslandMaterialsPanel(island) {
  const overList = state.isListMode || !state.webglAvailable;
  dom.panelBreadcrumb.innerHTML = '';
  const backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.className = 'panel-back-btn';
  backBtn.textContent = `← 返回${island.name}`;
  backBtn.addEventListener('click', () => selectIsland(island.id));
  dom.panelBreadcrumb.appendChild(backBtn);

  openPanelShell({
    accentColor: island.themeColor,
    tagText: '本島相關教材與保留導覽',
    titleText: `📚 ${island.name}教材總覽`,
    showGradeTabs: true,
    showShareBtn: false,
    overList
  });

  dom.panelBody.innerHTML = '';
  dom.panelBody.scrollTop = 0;

  // 完整保留原有四座島嶼的 1.0 低／中／高 12 組教材
  if (island.legacyGrades) {
    const gradesToShow = state.globalGrade === 'all' ? GRADE_KEYS : [state.globalGrade];
    gradesToShow.forEach((gk) => {
      const lg = island.legacyGrades[gk];
      if (!lg) return;
      const card = document.createElement('section');
      card.className = 'detail-card';
      const h3 = document.createElement('h3');
      h3.textContent = `🌱 ${lg.focus || getGradeLabel(gk, false)}`;
      const q = document.createElement('p');
      q.style.fontWeight = '600';
      q.style.marginBottom = '6px';
      q.textContent = lg.quote || '';
      const sum = document.createElement('p');
      sum.textContent = lg.summary || '';
      card.append(h3, q, sum);

      if (Array.isArray(lg.steps) && lg.steps.length) {
        const ul = document.createElement('ul');
        ul.className = 'step-list';
        lg.steps.forEach((st) => {
          const li = document.createElement('li');
          li.className = 'step-item';
          const s1 = document.createElement('strong');
          s1.textContent = st.title || '';
          const s2 = document.createElement('span');
          s2.textContent = st.detail || '';
          li.append(s1, s2);
          ul.appendChild(li);
        });
        card.appendChild(ul);
      }

      if (Array.isArray(lg.dialogueExamples) && lg.dialogueExamples.length) {
        const wrap = document.createElement('div');
        wrap.className = 'example-list';
        lg.dialogueExamples.forEach((ex) => {
          const exCard = document.createElement('div');
          exCard.className = 'example-card';
          const b = document.createElement('div');
          b.className = 'example-before';
          b.innerHTML = '<span class="example-badge">原本說法</span>';
          b.appendChild(document.createTextNode(ex.before || ''));
          const a = document.createElement('div');
          a.className = 'example-after';
          a.innerHTML = '<span class="example-badge">我訊息翻譯</span>';
          a.appendChild(document.createTextNode(ex.after || ''));
          exCard.append(b, a);
          wrap.appendChild(exCard);
        });
        card.appendChild(wrap);
      }
      dom.panelBody.appendChild(card);
    });
  }

  // 彙整本島所有情境引用之獨立教材 ID
  const islandMaterialIds = [];
  state.scenarios
    .filter((s) => s.primaryIsland === island.id)
    .forEach((s) => islandMaterialIds.push(...(s.materialIds || [])));
  if (island.legacyGrades) {
    GRADE_KEYS.forEach((gk) => islandMaterialIds.push(...(island.legacyGrades[gk]?.materialIds || [])));
  }
  appendMaterialsBlock(dom.panelBody, islandMaterialIds);
}

// --- E. 專業協助與支持管道 ---
function openSupportPanel() {
  state.panelView = 'support';
  renderSupportPanel();
}

function renderSupportPanel() {
  const overList = state.isListMode || !state.webglAvailable;
  dom.panelBreadcrumb.innerHTML = '';
  if (state.activeIslandId) {
    const isl = state.islandMap.get(state.activeIslandId);
    if (isl) {
      const backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.className = 'panel-back-btn';
      backBtn.textContent = `← 返回${isl.name}`;
      backBtn.addEventListener('click', () => selectIsland(isl.id));
      dom.panelBreadcrumb.appendChild(backBtn);
    }
  }

  openPanelShell({
    accentColor: '#E98989',
    tagText: '家庭與校園支持網絡',
    titleText: '💛 尋求更多專業協助',
    showGradeTabs: false,
    showShareBtn: false,
    overList
  });

  dom.panelBody.innerHTML = '';
  dom.panelBody.scrollTop = 0;

  const bubble = document.createElement('div');
  bubble.className = 'teacher-bubble';
  bubble.innerHTML = `<div class="teacher-bubble-avatar" aria-hidden="true">🌸</div>`;
  const msg = document.createElement('div');
  msg.textContent = '教養路上不需要一個人硬撐。當你持續感到擔心或疲累時，主動與導師、學校輔導室或官方免費專線聊聊，就是愛自己也愛孩子最溫柔的方式。';
  bubble.appendChild(msg);
  dom.panelBody.appendChild(bubble);

  const list = document.createElement('div');
  list.className = 'resource-list';
  state.supportResources
    .filter((r) => r.category !== 'safety')
    .forEach((res) => {
      const el = document.createElement(isSafeUrl(res.url) ? 'a' : 'div');
      el.className = 'resource-card';
      if (isSafeUrl(res.url)) {
        el.href = res.url;
        el.target = '_blank';
        el.rel = 'noopener noreferrer';
      }
      const strong = document.createElement('strong');
      strong.textContent = res.title;
      const span = document.createElement('span');
      span.textContent = res.description;
      el.append(strong, span);
      list.appendChild(el);
    });
  dom.panelBody.appendChild(list);

  const safetyItems = state.supportResources.filter((r) => r.category === 'safety');
  if (safetyItems.length) {
    const sBox = document.createElement('div');
    sBox.className = 'safety-box';
    const sHead = document.createElement('strong');
    sHead.textContent = '🛡️ 立即安全與緊急保護專線';
    sBox.appendChild(sHead);
    safetyItems.forEach((res) => {
      const row = document.createElement('div');
      row.style.marginTop = '6px';
      const b = document.createElement('strong');
      b.style.marginBottom = '1px';
      b.textContent = res.title;
      const d = document.createElement('span');
      d.textContent = res.description;
      row.append(b, d);
      sBox.appendChild(row);
    });
    dom.panelBody.appendChild(sBox);
  }
}

// =========================================================
// 5. 底部快速傳送門與清單總覽模式
// =========================================================
function renderTeleportBar() {
  dom.teleportRail.innerHTML = '';

  const guideBtn = document.createElement('button');
  guideBtn.type = 'button';
  guideBtn.className = 'teleport-btn is-guide';
  guideBtn.dataset.islandId = '__center_dock__';
  guideBtn.innerHTML = `${iconHtml('flower')}<span>小花老師導航</span>`;
  guideBtn.addEventListener('click', openNavigator);
  dom.teleportRail.appendChild(guideBtn);

  state.islands.forEach((island) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'teleport-btn';
    btn.dataset.islandId = island.id;
    btn.style.setProperty('--chip-color', island.themeColor || '#E8845C');

    const dot = document.createElement('span');
    dot.className = 'chip-dot';
    const ico = document.createElement('span');
    ico.className = 'label-svg';
    ico.style.color = 'currentColor';
    ico.innerHTML = iconHtml(island.id);
    const label = document.createElement('span');
    label.textContent = island.name;

    btn.append(dot, ico, label);
    btn.addEventListener('click', () => visitIslandBuilding3D(island.id));
    dom.teleportRail.appendChild(btn);
  });
}

function updateTeleportActiveState(activeId) {
  dom.teleportRail.querySelectorAll('.teleport-btn').forEach((btn) => {
    const active = btn.dataset.islandId === activeId;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    if (active) {
      btn.scrollIntoView({ behavior: state.reducedMotion ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
    }
  });
}

function renderListCards() {
  const kw = state.searchQuery.trim();
  dom.listGrid.innerHTML = '';

  // 若有輸入搜尋關鍵字，直接呈現按相關度排序的情境卡片
  if (kw) {
    const hits = searchScenarios(kw);
    dom.listSubtitle.textContent = `搜尋「${kw}」共找到 ${hits.length} 個相關親職情境（目前篩選：${getGradeLabel(state.globalGrade, false)}）`;
    dom.listGrid.className = 'list-search-results-grid';

    if (!hits.length) {
      const empty = document.createElement('div');
      empty.className = 'search-empty-box';
      empty.style.gridColumn = '1 / -1';
      empty.innerHTML = '<p>找不到完全符合的情境，試試點擊下方常見困擾，或讓小花老師幫您尋找：</p>';
      const chips = document.createElement('div');
      chips.className = 'quick-chip-wrap';
      ['不想上學', '輸不起', '寫功課', '交不到朋友', '頂嘴', '吼小孩'].forEach((s) => {
        const c = document.createElement('button');
        c.type = 'button';
        c.className = 'quick-chip';
        c.textContent = s;
        c.addEventListener('click', () => setSearchQuery(s, false));
        chips.appendChild(c);
      });
      const navBtn = document.createElement('button');
      navBtn.type = 'button';
      navBtn.className = 'pill-btn is-primary';
      navBtn.textContent = '🌸 開啟小花老師困境導航';
      navBtn.addEventListener('click', openNavigator);
      empty.append(chips, navBtn);
      dom.listGrid.appendChild(empty);
      return;
    }

    hits.forEach(({ scenario, island }) => {
      dom.listGrid.appendChild(createScenarioSearchCard(scenario, island));
    });
    return;
  }

  // 未搜尋時：呈現六座主題島嶼總覽卡片，每張島嶼卡列出其 6 個具體生活情境
  dom.listSubtitle.textContent = `目前年級顯示：${getGradeLabel(state.globalGrade, false)}・共 ${state.islands.length} 座主題島嶼、${state.scenarios.length} 個生活困境情境`;
  dom.listGrid.className = 'list-grid';

  state.islands.forEach((island) => {
    const card = document.createElement('article');
    card.className = 'list-island-card';
    card.style.setProperty('--card-color', island.themeColor || '#E8845C');

    const bar = document.createElement('div');
    bar.className = 'list-card-bar';

    const body = document.createElement('div');
    body.className = 'list-card-body';

    const head = document.createElement('div');
    head.className = 'list-card-head';
    const title = document.createElement('h3');
    title.className = 'list-card-title';
    title.textContent = `${island.icon || ''} ${island.name}`;
    const tag = document.createElement('span');
    tag.className = 'island-mini-badge';
    tag.style.setProperty('--result-color', island.themeColor);
    tag.textContent = island.themeTag || '';
    head.append(title, tag);

    const entry = document.createElement('p');
    entry.className = 'list-card-entry';
    entry.textContent = island.entryPrompt || '';

    const scWrap = document.createElement('div');
    scWrap.className = 'list-scenario-links';
    state.scenarios
      .filter((s) => s.primaryIsland === island.id)
      .forEach((sc) => {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'list-scenario-pill';
        const left = document.createElement('span');
        left.textContent = sc.title;
        const right = document.createElement('span');
        right.className = `status-mini-badge ${sc.status === 'demo' ? 'is-demo' : 'is-draft'}`;
        right.textContent = sc.status === 'demo' ? '示範' : '草稿';
        pill.append(left, right);
        pill.addEventListener('click', () => openScenario(sc.id, { pushHistory: false }));
        scWrap.appendChild(pill);
      });

    const actions = document.createElement('div');
    actions.className = 'list-card-actions';

    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'card-btn is-accent';
    openBtn.textContent = '📖 瀏覽島嶼與教材';
    openBtn.addEventListener('click', () => selectIsland(island.id));
    actions.appendChild(openBtn);

    const npc = state.npcByIslandMap.get(island.id);
    if (npc) {
      const talkBtn = document.createElement('button');
      talkBtn.type = 'button';
      talkBtn.className = 'card-btn';
      talkBtn.textContent = `💬 與${npc.name}對話`;
      talkBtn.addEventListener('click', () => openNpcDialogue(npc.id));
      actions.appendChild(talkBtn);
    }

    if (state.webglAvailable) {
      const go3dBtn = document.createElement('button');
      go3dBtn.type = 'button';
      go3dBtn.className = 'card-btn';
      go3dBtn.textContent = '🏝️ 前往 3D 島嶼';
      go3dBtn.addEventListener('click', () => {
        setListMode(false);
        selectIsland(island.id);
      });
      actions.appendChild(go3dBtn);
    }

    body.append(head, entry, scWrap, actions);
    card.append(bar, body);
    dom.listGrid.appendChild(card);
  });
}

function setListMode(enabled) {
  if (!state.webglAvailable && !enabled) return;

  state.isListMode = enabled;
  dom.listOverlay.classList.toggle('is-open', enabled);
  dom.listOverlay.setAttribute('aria-hidden', enabled ? 'false' : 'true');
  dom.btnToggleMode.setAttribute('aria-pressed', enabled ? 'true' : 'false');
  dom.modeLabel.textContent = enabled ? '返回 3D 群島' : '清單模式';
  dom.modeIconList.style.display = enabled ? 'none' : 'block';
  dom.modeIcon3d.style.display = enabled ? 'block' : 'none';

  state.scene3d?.setPaused(enabled);

  if (state.webglAvailable) {
    dom.btnOverview.style.display = enabled ? 'none' : 'inline-flex';
    dom.bottomWorldStack.classList.toggle('is-hidden', enabled || state.inInterior);
  }

  if (enabled) {
    if (state.inInterior) exitBuildingRoom({ skipTransition: true });
    closeSearchDropdown();
    dom.homeEntryDock.classList.add('is-hidden');
    if (state.panelOpen && !state.panelOverList) {
      closeInfoPanel();
    }
    renderListCards();
  } else {
    dom.infoPanel.classList.remove('is-over-list');
    dom.panelBackdrop.classList.remove('is-open');
    if (!state.panelOpen && !state.homeIntroDismissed && !state.inInterior) {
      dom.homeEntryDock.classList.remove('is-hidden');
    }
  }
}

// =========================================================
// 6. WebGL / CDN 降級處理（確保絕不卡在載入畫面，並保留旅人設定與島民對話）
// =========================================================
function activateFallbackMode(reasonType, detail) {
  if (state.fallbackReason) return;
  state.fallbackReason = reasonType;
  state.webglAvailable = false;
  state.inInterior = false;
  state.scene3d?.destroy();
  state.scene3d = null;

  if (detail) {
    console.warn(`[Fallback:${reasonType}]`, detail);
  }

  dom.canvas.style.display = 'none';
  dom.labelsLayer.style.display = 'none';
  dom.btnOverview.style.display = 'none';
  dom.btnToggleMode.style.display = 'none';
  dom.bottomWorldStack.classList.add('is-hidden');
  dom.interiorHud.classList.remove('is-visible');
  dom.interiorPropBar.classList.remove('is-visible');
  dom.homeEntryDock.classList.add('is-hidden');
  dom.statusScreen.classList.add('is-hidden');

  dom.fallbackBannerText.textContent = reasonType === 'cdn'
    ? '目前網路環境暫時無法載入 3D 互動模組，已自動為您切換成清單模式；旅人設定、島民對話、文字／語音輸入、搜尋與所有親職資源皆可完整使用喔！'
    : '目前裝置不支援 3D 島嶼顯示，已自動為您切換成清單模式；您仍可完整使用旅人設定、島民對話、語音文字輸入、年級篩選與教材閱讀！';
  dom.fallbackBanner.classList.add('is-visible');

  setListMode(true);
}

// =========================================================
// 7. 深層連結路由（#/scenario/<id>?grade=mid 等，支援 QR Code 與 LINE 分享）
// =========================================================
function buildShareUrl() {
  const base = `${window.location.origin}${window.location.pathname}`;
  const params = new URLSearchParams();
  if (state.globalGrade && state.globalGrade !== 'all') {
    params.set('grade', state.globalGrade);
  }
  const qs = params.toString() ? `?${params.toString()}` : '';
  if (state.panelView === 'scenario' && state.activeScenarioId) {
    return `${base}#/scenario/${state.activeScenarioId}${qs}`;
  }
  if (state.panelView === 'island' && state.activeIslandId) {
    return `${base}#/island/${state.activeIslandId}${qs}`;
  }
  if (state.panelView === 'navigator') {
    return `${base}#/navigator${qs}`;
  }
  return base;
}

function syncHashFromState() {
  try {
    const url = buildShareUrl();
    const hashIndex = url.indexOf('#');
    const newHash = hashIndex >= 0 ? url.slice(hashIndex) : '';
    if (window.location.hash !== newHash) {
      history.replaceState(null, '', newHash || window.location.pathname + window.location.search);
    }
  } catch {
    // ignore file:// history restrictions
  }
}

function applyHashRoute() {
  const raw = (window.location.hash || '').replace(/^#\/?/, '');
  if (!raw) return false;

  const [pathPart, queryPart] = raw.split('?');
  const segments = pathPart.split('/').filter(Boolean);
  const params = new URLSearchParams(queryPart || '');
  const gParam = params.get('grade');

  if (gParam && ALL_GRADES.includes(gParam)) {
    state.globalGrade = gParam;
    saveGradePreference(gParam);
    syncGradeBarUI();
  }

  if (segments[0] === 'scenario' && segments[1] && state.scenarioMap.has(segments[1])) {
    openScenario(segments[1], { pushHistory: false, skipHashSync: true });
    return true;
  }
  if (segments[0] === 'island' && segments[1] && state.islandMap.has(segments[1])) {
    selectIsland(segments[1], { skipHashSync: true });
    return true;
  }
  if (segments[0] === 'navigator') {
    openNavigator();
    return true;
  }
  if (segments[0] === 'list') {
    const q = params.get('q') || '';
    if (q) setSearchQuery(q, false);
    setListMode(true);
    return true;
  }
  return false;
}

// =========================================================
// 8. v3.0 旅人選擇、3D 室內進出、RPG 島民對話、語音互動、道具與環境工具列
// =========================================================
function syncFavoriteButtonUI() {
  if (!dom.btnFavScenario) return;
  if (state.panelView === 'scenario' && state.activeScenarioId) {
    const faved = storage.isFavorite(state.activeScenarioId);
    dom.btnFavScenario.style.display = 'grid';
    dom.btnFavScenario.textContent = faved ? '★' : '☆';
    dom.btnFavScenario.title = faved ? '已收藏（點擊取消收藏）' : '收藏此親職情境';
    dom.btnFavScenario.style.color = faved ? '#E5A024' : '';
  } else {
    dom.btnFavScenario.style.display = 'none';
  }
}

function syncTravelerHeaderUI() {
  const tr = state.travelersData.find((t) => t.id === state.travelerId) || state.travelersData[0];
  if (dom.headerTravelerName) dom.headerTravelerName.textContent = state.travelerNickname || '小島旅人';
  if (dom.headerTravelerDot && tr?.accentColor) dom.headerTravelerDot.style.background = tr.accentColor;
}

function syncExplorerCountsUI() {
  const explored = storage.get('exploredRooms') || [];
  const favs = storage.get('favorites') || [];
  if (dom.envExploredCount) dom.envExploredCount.textContent = `${explored.length} / ${ROOM_LIST_ORDER.length}`;
  if (dom.envFavCount) dom.envFavCount.textContent = String(favs.length);
}

function renderTravelerGrid() {
  if (!dom.travelerGrid) return;
  dom.travelerGrid.innerHTML = '';
  state.travelersData.forEach((tr) => {
    const selected = tr.id === state.pendingTravelerId;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `traveler-card${selected ? ' is-selected' : ''}`;
    card.style.setProperty('--tr-accent', tr.accentColor || '#86B97D');
    card.setAttribute('role', 'radio');
    card.setAttribute('aria-checked', selected ? 'true' : 'false');

    const portraitUrl = state.portraits[tr.id];
    const previewHtml = portraitUrl
      ? `<img class="traveler-preview-img" src="${portraitUrl}" alt="${tr.name} 3D 角色預覽" />`
      : `<div style="width:76px;height:76px;border-radius:50%;background:${tr.accentColor || '#86B97D'};display:grid;place-items:center;color:#fff;font-weight:700;font-size:1.3rem;">${tr.name.slice(0, 1)}</div>`;

    card.innerHTML = `
      <span class="traveler-card-check">已選擇</span>
      <div class="traveler-preview-wrap">${previewHtml}</div>
      <div class="traveler-card-name">${tr.name}</div>
      <div class="traveler-card-desc">${tr.description}</div>
    `;
    card.addEventListener('click', () => {
      state.pendingTravelerId = tr.id;
      renderTravelerGrid();
    });
    dom.travelerGrid.appendChild(card);
  });
}

function openTravelerModal() {
  state.pendingTravelerId = state.travelerId;
  if (dom.travelerNicknameInput) {
    dom.travelerNicknameInput.value = state.travelerNickname || '小島旅人';
  }
  renderTravelerGrid();
  dom.travelerModal.classList.add('is-open');
  dom.travelerModal.setAttribute('aria-hidden', 'false');
}

function closeTravelerModal() {
  dom.travelerModal.classList.remove('is-open');
  dom.travelerModal.setAttribute('aria-hidden', 'true');
}

function applyTravelerSelection() {
  const nick = (dom.travelerNicknameInput?.value || '').trim() || '小島旅人';
  state.travelerId = state.pendingTravelerId || 'forest';
  state.travelerNickname = nick.slice(0, 16);
  storage.setTraveler(state.travelerId, state.travelerNickname, true);
  syncTravelerHeaderUI();
  state.scene3d?.setTraveler(state.travelerId, state.travelerNickname);
  closeTravelerModal();
  const tr = state.travelersData.find((t) => t.id === state.travelerId);
  showMiniToast(`歡迎出發！${state.travelerNickname}（${tr?.name || '旅人'}）已來到迎賓碼頭`);
}

// =========================================================
// 3D 室內空間進出管理（切換場景自動停止語音朗讀與麥克風辨識）
// =========================================================
// =========================================================
// 3D 探索入口：點擊建築或島嶼時，旅人沿木橋走到門口並自動推門進入 3D 室內空間！
// =========================================================
function visitIslandBuilding3D(islandId) {
  const island = state.islandMap.get(islandId);
  if (!island) return;
  if (!state.webglAvailable || state.isListMode) {
    selectIsland(islandId);
    return;
  }
  closeInfoPanel();
  state.homeIntroDismissed = true;
  dom.homeEntryDock.classList.add('is-hidden');
  state.activeIslandId = islandId;
  updateTeleportActiveState(islandId);
  const npc = state.npcByIslandMap.get(islandId);
  showMiniToast(`${state.travelerNickname} 正在前往「${island.name}」，準備進入室內拜訪${npc?.name || '島民'}…`);
  state.scene3d?.focusIsland(islandId, island.recommendedRoutes || [], false, { autoEnterRoom: true });
  state.scene3d?.setActiveIslandVisual(islandId, island.recommendedRoutes || []);
}

function visitWelcomeHouse3D() {
  if (!state.webglAvailable || state.isListMode) {
    openNavigator();
    return;
  }
  closeInfoPanel();
  state.homeIntroDismissed = true;
  dom.homeEntryDock.classList.add('is-hidden');
  updateTeleportActiveState('__center_dock__');
  showMiniToast('正在走進「小花老師的家・親職導航中心」…');
  state.scene3d?.focusCenterDock(false, { autoEnterRoom: true });
}

function renderInteriorPropBar(roomId) {
  const props = ROOM_PROPS_MAP[roomId] || [];
  dom.interiorPropBar.innerHTML = '';
  props.forEach((p) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'interior-prop-chip';
    btn.innerHTML = `<span aria-hidden="true">${p.icon}</span><span>${p.label}</span>`;
    btn.addEventListener('click', () => openPropTool(p.id));
    dom.interiorPropBar.appendChild(btn);
  });
}

function enterBuildingRoom(roomId, { autoTalkNpc = false } = {}) {
  // 切換場景立即停止上一段語音朗讀與麥克風辨識，絕不殘留音訊
  state.voice?.stopAll();
  closeNpcDialogue({ silent: true });
  closePropTool();
  closeInfoPanel();

  const roomInfo = ROOM_LIST_ORDER.find((r) => r.roomId === roomId) || ROOM_LIST_ORDER[1];
  const npc = state.npcMap.get(roomInfo.npcId);

  if (!state.webglAvailable || !state.scene3d) {
    storage.markRoomExplored(roomInfo.roomId);
    syncExplorerCountsUI();
    openNpcDialogue(roomInfo.npcId);
    return;
  }

  dom.roomTransitionText.textContent = `正在走進「${roomInfo.name}」…`;
  dom.roomTransitionVeil.classList.add('is-active');

  const delay = state.reducedMotion ? 40 : 280;
  setTimeout(() => {
    const meta = state.scene3d.enterRoom(roomInfo.roomId);
    state.inInterior = true;
    state.activeRoomId = roomInfo.roomId;
    state.activeRoomNpcId = roomInfo.npcId;
    storage.markRoomExplored(roomInfo.roomId);
    syncExplorerCountsUI();

    dom.topHeaderStack.style.display = 'none';
    dom.bottomWorldStack.classList.add('is-hidden');
    dom.homeEntryDock.classList.add('is-hidden');
    dom.interiorRoomTitle.textContent = (meta?.title || roomInfo.name).split('・')[0];
    dom.interiorRoomSubtitle.textContent = '';
    dom.btnRoomTalkNpc.textContent = `💬 ${npc?.name || '對話'}`;
    dom.btnRoomIslandPanel.style.display = roomInfo.islandId === '__center_dock__' ? 'none' : 'inline-flex';
    dom.interiorHud.classList.add('is-visible');
    dom.interiorHud.setAttribute('aria-hidden', 'false');
    renderInteriorPropBar(roomInfo.roomId);
    dom.interiorPropBar.classList.add('is-visible');
    dom.interiorPropBar.setAttribute('aria-hidden', 'false');

    setTimeout(() => {
      dom.roomTransitionVeil.classList.remove('is-active');
      if (autoTalkNpc && roomInfo.npcId) {
        openNpcDialogue(roomInfo.npcId);
      }
    }, state.reducedMotion ? 20 : 180);
  }, delay);
}

function exitBuildingRoom({ skipTransition = false } = {}) {
  state.voice?.stopAll();
  closeNpcDialogue({ silent: true });
  closePropTool();

  const doExit = () => {
    state.scene3d?.exitRoom();
    state.inInterior = false;
    state.activeRoomId = null;
    state.activeRoomNpcId = null;

    dom.interiorHud.classList.remove('is-visible');
    dom.interiorHud.setAttribute('aria-hidden', 'true');
    dom.interiorPropBar.classList.remove('is-visible');
    dom.interiorPropBar.setAttribute('aria-hidden', 'true');
    dom.topHeaderStack.style.display = '';
    if (!state.isListMode && state.webglAvailable) {
      dom.bottomWorldStack.classList.remove('is-hidden');
      // 離開房間後自動平滑拉遠回群島全貌視角（旅人保留站在剛剛走出的島嶼旁），方便立刻點選下一座島！
      state.scene3d?.returnToOverview(false);
    }
    dom.roomTransitionVeil.classList.remove('is-active');
  };

  if (skipTransition || state.reducedMotion) {
    doExit();
    return;
  }

  dom.roomTransitionText.textContent = '正在返回陽光群島…';
  dom.roomTransitionVeil.classList.add('is-active');
  setTimeout(doExit, 220);
}

// =========================================================
// RPG 島民對話系統（選項＋繁中文字輸入＋語音輸入＋角色語音朗讀）
// =========================================================
function initVoiceManager() {
  state.voice = new VoiceManager({
    onListeningChange: (listening) => {
      dom.voiceListeningBar.classList.toggle('is-active', listening);
      dom.btnDlgMic.classList.toggle('is-recording', listening);
      bgm.setDucked(listening || Boolean(state.voice?.isSpeaking));
      if (listening) {
        dom.voiceErrorBar.classList.remove('is-visible');
      }
    },
    onTranscript: ({ combinedText }) => {
      // 辨識結果僅填入文字框供家長修改，絕不自動送出！
      if (typeof combinedText === 'string') {
        dom.dialogueTextarea.value = combinedText;
        dom.dialogueTextarea.focus();
      }
    },
    onRecognitionError: (_code, friendlyMsg) => {
      dom.voiceErrorBar.textContent = friendlyMsg;
      dom.voiceErrorBar.classList.add('is-visible');
    },
    onSpeakingChange: (speaking, paused) => {
      dom.btnTtsPause.style.display = speaking ? 'inline-flex' : 'none';
      dom.btnTtsStop.style.display = speaking ? 'inline-flex' : 'none';
      dom.btnTtsPause.textContent = paused ? '▶ 繼續' : '⏸ 暫停';
      state.scene3d?.setInteriorNpcTalking(speaking && !paused);
      bgm.setDucked(speaking && !paused);
    },
    onSpeechStatus: (msg) => {
      dom.ttsStatusNote.textContent = msg || '';
    }
  });

  const savedAuto = Boolean(storage.get('ttsEnabled'));
  const savedRate = Number(storage.get('ttsRate')) || 1.0;
  dom.ttsAutoCheckbox.checked = savedAuto;
  dom.ttsRateSelect.value = String(savedRate);
  state.voice.setTTSConfig({ enabled: savedAuto, rate: savedRate });
  dom.voicePrivacyText.textContent = VOICE_PRIVACY_NOTICE;
}

function renderDialogueHistory() {
  if (!state.conversation) return;
  const items = state.conversation.getHistory();
  dom.dialogueHistoryDrawer.innerHTML = '';
  items.forEach((h) => {
    const div = document.createElement('div');
    div.className = `dlg-hist-item ${h.role === 'user' ? 'is-user' : 'is-npc'}`;
    const speaker = h.role === 'user'
      ? state.travelerNickname
      : (state.npcMap.get(h.npcId)?.name || '島民');
    div.textContent = `${speaker}：${h.text}`;
    dom.dialogueHistoryDrawer.appendChild(div);
  });
  dom.dialogueHistoryDrawer.scrollTop = dom.dialogueHistoryDrawer.scrollHeight;
}

function renderDialogueTurn(turn) {
  if (!turn) return;
  const npc = state.npcMap.get(turn.npcId || state.activeDialogueNpcId);
  if (npc) {
    dom.dialogueCard.style.setProperty('--dlg-accent', npc.themeColor || '#E8845C');
    dom.dialogueNpcName.textContent = npc.name;
    dom.dialogueNpcRole.textContent = npc.role || '';
    const pUrl = state.portraits[npc.id];
    if (pUrl) {
      dom.dialogueNpcImg.src = pUrl;
      dom.dialogueNpcImg.style.display = 'block';
      dom.dialogueNpcFallback.style.display = 'none';
    } else {
      dom.dialogueNpcImg.style.display = 'none';
      dom.dialogueNpcFallback.style.display = 'flex';
      dom.dialogueNpcFallback.textContent = npc.name.slice(0, 1);
    }
  }

  dom.dialogueSpeechText.textContent = turn.text || '';
  const allowFreeInput = turn.allowTextInput !== false;
  if (dom.btnDlgToggleInput) dom.btnDlgToggleInput.style.display = allowFreeInput ? 'inline-flex' : 'none';
  if (dom.btnDlgMicQuick) dom.btnDlgMicQuick.style.display = allowFreeInput ? 'inline-flex' : 'none';
  if (!allowFreeInput) dom.dialogueInputRow?.classList.add('is-collapsed');

  dom.dialogueSourceNote.textContent = allowFreeInput
    ? (turn.detectedGradeLabel ? `教材引導・${turn.detectedGradeLabel}` : '教材引導式對話（可打字或語音詢問）')
    : '動物森友會式選項互動';
  dom.btnDlgBack.style.display = state.conversation?.canGoBack() ? 'inline-flex' : 'none';
  dom.ttsStatusNote.textContent = '';

  dom.dialogueChoices.innerHTML = '';
  (turn.choices || []).forEach((ch) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dialogue-choice-btn';
    btn.textContent = ch.label;
    btn.addEventListener('click', () => handleDialogueChoice(ch));
    dom.dialogueChoices.appendChild(btn);
  });

  // 遊戲感體驗：只要身在 3D 室內，對話最後永遠貼心附上「🚪 先離開房間逛逛」的遊戲選項
  if (state.inInterior) {
    const leaveBtn = document.createElement('button');
    leaveBtn.type = 'button';
    leaveBtn.className = 'dialogue-choice-btn is-leave-choice';
    leaveBtn.textContent = '🚪 謝謝你，我先離開房間逛逛';
    leaveBtn.addEventListener('click', () => handleDialogueChoice({ action: 'exitRoom' }));
    dom.dialogueChoices.appendChild(leaveBtn);
  }

  renderDialogueHistory();

  // 若使用者自行開啟自動朗讀，則播放；預設關閉
  state.voice?.speak(turn.text, { force: false });
}

function openNpcDialogue(npcId) {
  const npc = state.npcMap.get(npcId) || state.npcsData[0];
  if (!npc || !state.conversation) return;

  // 互斥原則：開啟對話時自動關閉教材面板與道具視窗，絕不重疊！
  if (state.panelOpen) closeInfoPanel();
  closePropTool();

  state.voice?.stopAll();
  state.dialogueOpen = true;
  state.activeDialogueNpcId = npc.id;
  dom.voiceErrorBar.classList.remove('is-visible');
  dom.dialogueHistoryDrawer.classList.remove('is-open');
  dom.dialogueTtsBar?.classList.add('is-collapsed');
  dom.dialogueInputRow?.classList.add('is-collapsed');
  dom.dialogueTextarea.value = '';

  const startNode = state.conversation.startSession(npc.id, npc.defaultDialogueId, {
    nickname: state.travelerNickname,
    grade: state.globalGrade
  });

  dom.dialogueOverlay.classList.add('is-open');
  dom.dialogueOverlay.setAttribute('aria-hidden', 'false');
  dom.interiorPropBar.classList.remove('is-visible');
  state.scene3d?.setInteriorDialogueFocused(true);

  if (startNode) renderDialogueTurn(startNode);
}

function closeNpcDialogue({ silent = false } = {}) {
  state.voice?.stopAll();
  state.dialogueOpen = false;
  dom.dialogueOverlay.classList.remove('is-open');
  dom.dialogueOverlay.setAttribute('aria-hidden', 'true');
  state.scene3d?.setInteriorDialogueFocused(false);
  if (state.inInterior && !silent) {
    dom.interiorPropBar.classList.add('is-visible');
  }
}

function handleDialogueChoice(choice) {
  if (!choice) return;
  state.voice?.stopSpeaking();

  if (choice.grade && ALL_GRADES.includes(choice.grade)) {
    setGlobalGrade(choice.grade);
  }

  const res = state.conversation.selectChoice(choice, {
    nickname: state.travelerNickname,
    grade: state.globalGrade
  });

  if (res?.type === 'node') {
    renderDialogueTurn(res.node);
    return;
  }

  const action = choice.action;
  if (action === 'travelToIsland' && choice.targetIsland) {
    const targetIsl = choice.targetIsland;
    closeNpcDialogue({ silent: true });
    if (state.inInterior) exitBuildingRoom({ skipTransition: true });
    if (state.webglAvailable && !state.isListMode) {
      const targetNpc = state.npcByIslandMap.get(targetIsl);
      state.scene3d?.focusIsland(targetIsl, [], false, { autoEnterRoom: false });
      state.scene3d?.setActiveIslandVisual(targetIsl, []);
      updateTeleportActiveState(targetIsl);
      showMiniToast(`正在前往「${state.islandMap.get(targetIsl)?.name || ''}」，抵達後可點擊門口進入室內找${targetNpc?.name || '島民'}！`);
    } else {
      selectIsland(targetIsl);
    }
    return;
  }

  if (action === 'openScenario' && choice.scenarioId) {
    closeNpcDialogue();
    openScenario(choice.scenarioId, { explicitGrade: choice.grade || null, pushHistory: false });
    return;
  }

  if (action === 'openProp' && choice.propId) {
    closeNpcDialogue();
    openPropTool(choice.propId);
    return;
  }

  if (action === 'openIslandPanel' && choice.islandId) {
    closeNpcDialogue();
    selectIsland(choice.islandId);
    return;
  }

  if (action === 'openIslandMaterials' && choice.islandId) {
    closeNpcDialogue();
    const isl = state.islandMap.get(choice.islandId);
    if (isl) openIslandMaterials(isl);
    return;
  }

  if (action === 'openNavigator') {
    closeNpcDialogue();
    openNavigator();
    return;
  }

  if (action === 'exitRoom') {
    closeNpcDialogue({ silent: true });
    if (state.webglAvailable && state.scene3d?.isInsideRoom?.()) {
      state.scene3d.walkOutOfRoom(() => exitBuildingRoom());
    } else {
      exitBuildingRoom();
    }
    return;
  }

  if (action === 'openSupport') {
    closeNpcDialogue();
    openSupportPanel();
  }
}

async function submitDialogueFreeText() {
  const raw = dom.dialogueTextarea.value.trim();
  if (!raw || !state.conversation) return;
  state.voice?.stopListening();
  state.voice?.stopSpeaking();
  dom.dialogueTextarea.value = '';
  dom.voiceErrorBar.classList.remove('is-visible');

  const reply = await state.conversation.submitFreeText(raw, {
    npcId: state.activeDialogueNpcId,
    grade: state.globalGrade
  });

  if (reply?.detectedGrade && ALL_GRADES.includes(reply.detectedGrade)) {
    setGlobalGrade(reply.detectedGrade);
    showMiniToast(`已偵測到「${reply.detectedGradeLabel}」，同步對齊該年段引導！`);
  }

  if (reply) renderDialogueTurn(reply);
}

// =========================================================
// 室內 3D 互動教具視窗 & 已探索／收藏／地點清單視窗
// =========================================================
function openPropTool(propId) {
  // 互斥原則：開啟互動教具視窗時，自動關閉對話框與側邊面板
  if (state.dialogueOpen) closeNpcDialogue({ silent: true });
  if (state.panelOpen) closeInfoPanel();
  renderInteractivePropModal(dom.propModalCard, propId, {
    onOpenScenario: (sid) => openScenario(sid, { pushHistory: false }),
    onOpenNavigator: () => openNavigator(),
    onOpenSupport: () => openSupportPanel(),
    onClose: () => closePropTool()
  });
  dom.propModal.classList.add('is-open');
  dom.propModal.setAttribute('aria-hidden', 'false');
}

function closePropTool() {
  dom.propModal.classList.remove('is-open');
  dom.propModal.setAttribute('aria-hidden', 'true');
  dom.propModalCard.innerHTML = '';
}

function openExplorerModal(mode) {
  const card = dom.explorerModalCard;
  card.innerHTML = '';

  const head = document.createElement('div');
  head.className = 'prop-modal-head';
  const titles = {
    explored: ['🧭 已探索室內空間', '紀錄僅存於本機瀏覽器，幫你快速回到曾經逛過的島嶼與空間'],
    favorites: ['⭐ 我收藏的親職情境', '把實用的陪伴步驟與對話範本存起來，需要時一鍵打開'],
    places: ['🗺️ 群島地點與七大室內清單', '點擊任一地點即可前往島嶼或直接推門進入室內空間']
  };
  const [t, sub] = titles[mode] || titles.places;
  head.innerHTML = `
    <div class="prop-modal-title-wrap"><div><h3>${t}</h3><p>${sub}</p></div></div>
    <button type="button" class="panel-icon-btn" id="btn-explorer-close" aria-label="關閉">✕</button>
  `;
  head.querySelector('#btn-explorer-close').addEventListener('click', closeExplorerModal);
  card.appendChild(head);

  const list = document.createElement('div');
  list.className = 'explorer-list';

  if (mode === 'favorites') {
    const favs = storage.get('favorites') || [];
    if (!favs.length) {
      list.innerHTML = '<p style="color:#7D8779;font-size:0.9rem;">目前還沒有收藏任何情境。閱讀情境時點右上角的「☆」即可收藏喔！</p>';
    } else {
      favs.forEach((sid) => {
        const sc = state.scenarioMap.get(sid);
        if (!sc) return;
        const isl = state.islandMap.get(sc.primaryIsland);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'explorer-row-btn';
        btn.innerHTML = `<span><strong>${sc.title}</strong><br><small style="color:#7D8779">${isl?.name || ''}</small></span><span class="explorer-status-pill is-done">開啟 ➔</span>`;
        btn.addEventListener('click', () => {
          closeExplorerModal();
          openScenario(sc.id, { pushHistory: false });
        });
        list.appendChild(btn);
      });
    }
  } else {
    const explored = new Set(storage.get('exploredRooms') || []);
    ROOM_LIST_ORDER.forEach((rm) => {
      const done = explored.has(rm.roomId);
      const npc = state.npcMap.get(rm.npcId);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'explorer-row-btn';
      btn.innerHTML = `
        <span><strong>${rm.name}</strong><br><small style="color:#7D8779">島民：${npc?.name || ''}（${npc?.role || ''}）</small></span>
        <span class="explorer-status-pill ${done ? 'is-done' : ''}">${done ? '已探索 ✓' : '前往探索'}</span>
      `;
      btn.addEventListener('click', () => {
        closeExplorerModal();
        if (state.isListMode && state.webglAvailable) setListMode(false);
        if (state.webglAvailable && !state.inInterior) {
          if (rm.islandId === '__center_dock__') visitWelcomeHouse3D();
          else visitIslandBuilding3D(rm.islandId);
        } else {
          enterBuildingRoom(rm.roomId, { autoTalkNpc: false });
        }
      });
      list.appendChild(btn);
    });
  }

  card.appendChild(list);
  dom.explorerModal.classList.add('is-open');
  dom.explorerModal.setAttribute('aria-hidden', 'false');
}

function closeExplorerModal() {
  dom.explorerModal.classList.remove('is-open');
  dom.explorerModal.setAttribute('aria-hidden', 'true');
}

function syncEnvToolbarUI() {
  document.querySelectorAll('[data-weather]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.weather === state.weather);
  });
  document.querySelectorAll('[data-time]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.time === state.timeMode);
  });
  if (dom.envBgmVol) dom.envBgmVol.value = String(Math.round((storage.get('bgmVolume') || 0.35) * 100));
  if (dom.envPan) {
    dom.envPan.classList.toggle('is-active', state.panMode);
    dom.envPan.setAttribute('aria-pressed', state.panMode ? 'true' : 'false');
  }
  if (dom.envPauseAnim) {
    dom.envPauseAnim.classList.toggle('is-active', state.animPaused);
    dom.envPauseAnim.setAttribute('aria-pressed', state.animPaused ? 'true' : 'false');
    dom.envPauseAnim.textContent = state.animPaused ? '▶ 播放動態' : '⏸ 暫停動態';
  }
}

// =========================================================
// 9. 互動事件綁定
// =========================================================
function bindUIEvents() {
  const goOverview = () => {
    if (state.inInterior) exitBuildingRoom({ skipTransition: true });
    closeInfoPanel();
    state.activeIslandId = null;
    state.activeScenarioId = null;
    updateTeleportActiveState(null);
    state.scene3d?.returnToOverview(true);
    try { history.replaceState(null, '', window.location.pathname + window.location.search); } catch {}
  };

  dom.btnOverview.addEventListener('click', goOverview);
  dom.envOverview?.addEventListener('click', goOverview);

  dom.btnMyTraveler?.addEventListener('click', openTravelerModal);
  dom.btnRoomTraveler?.addEventListener('click', openTravelerModal);
  dom.btnListTraveler?.addEventListener('click', openTravelerModal);
  dom.btnListTalkXiaohua?.addEventListener('click', () => openNpcDialogue('xiaohua'));

  dom.btnTravelerClose?.addEventListener('click', closeTravelerModal);
  dom.btnTravelerLater?.addEventListener('click', closeTravelerModal);
  dom.btnTravelerStart?.addEventListener('click', applyTravelerSelection);
  dom.btnTravelerQuick?.addEventListener('click', () => {
    closeTravelerModal();
    openNavigator();
  });

  // 室內 HUD 按鈕（點擊「← 返回群島」也讓旅人先走到門口再推門離開！）
  dom.btnExitRoom?.addEventListener('click', () => {
    if (state.dialogueOpen) closeNpcDialogue({ silent: true });
    if (state.webglAvailable && state.scene3d?.isInsideRoom?.() && !state.reducedMotion) {
      state.scene3d.walkOutOfRoom(() => exitBuildingRoom());
    } else {
      exitBuildingRoom();
    }
  });
  dom.btnRoomTalkNpc?.addEventListener('click', () => {
    if (state.activeRoomNpcId) openNpcDialogue(state.activeRoomNpcId);
  });
  dom.btnRoomIslandPanel?.addEventListener('click', () => {
    const rm = ROOM_LIST_ORDER.find((r) => r.roomId === state.activeRoomId);
    if (rm && rm.islandId && rm.islandId !== '__center_dock__') {
      selectIsland(rm.islandId);
    }
  });

  // RPG 對話框控制項（含 IME 組字期間防誤送出）
  dom.btnDlgClose?.addEventListener('click', () => closeNpcDialogue());
  dom.btnDlgRestart?.addEventListener('click', () => {
    if (state.activeDialogueNpcId) openNpcDialogue(state.activeDialogueNpcId);
  });
  dom.btnDlgBack?.addEventListener('click', () => {
    const prev = state.conversation?.goBack();
    if (prev) renderDialogueTurn(prev);
  });
  dom.btnDlgHistory?.addEventListener('click', () => {
    const open = dom.dialogueHistoryDrawer.classList.toggle('is-open');
    dom.dialogueHistoryDrawer.setAttribute('aria-hidden', open ? 'false' : 'true');
  });
  dom.btnDlgClear?.addEventListener('click', () => {
    dom.dialogueTextarea.value = '';
    dom.dialogueTextarea.focus();
  });
  dom.btnDlgSend?.addEventListener('click', submitDialogueFreeText);
  dom.dialogueTextarea?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      submitDialogueFreeText();
    }
  });
  dom.btnDlgOpenMaterials?.addEventListener('click', () => {
    const npc = state.npcMap.get(state.activeDialogueNpcId);
    closeNpcDialogue();
    if (npc?.islandId && npc.islandId !== '__center_dock__') {
      const isl = state.islandMap.get(npc.islandId);
      if (isl) openIslandMaterials(isl);
    } else {
      openNavigator();
    }
  });

  // 展開／收合打字輸入膠囊列（預設收合維持極簡遊戲畫面）
  dom.btnDlgToggleInput?.addEventListener('click', () => {
    const collapsed = dom.dialogueInputRow?.classList.toggle('is-collapsed');
    if (!collapsed) dom.dialogueTextarea?.focus();
  });

  // 語音輸入（首次顯示隱私提示，確認後方啟動；並自動展開輸入框方便檢視修改）
  const triggerVoiceMic = () => {
    dom.dialogueInputRow?.classList.remove('is-collapsed');
    if (state.voice?.isListening) {
      state.voice.stopListening();
      return;
    }
    if (!storage.get('voicePrivacyAccepted')) {
      dom.voicePrivacyModal.classList.add('is-open');
      dom.voicePrivacyModal.setAttribute('aria-hidden', 'false');
      return;
    }
    state.voice?.startListening({ preferOnDevice: true });
  };
  dom.btnDlgMic?.addEventListener('click', triggerVoiceMic);
  dom.btnDlgMicQuick?.addEventListener('click', triggerVoiceMic);
  dom.btnPrivacyCancel?.addEventListener('click', () => {
    dom.voicePrivacyModal.classList.remove('is-open');
    dom.voicePrivacyModal.setAttribute('aria-hidden', 'true');
    dom.dialogueTextarea.focus();
  });
  dom.btnPrivacyAccept?.addEventListener('click', () => {
    storage.set('voicePrivacyAccepted', true);
    dom.voicePrivacyModal.classList.remove('is-open');
    dom.voicePrivacyModal.setAttribute('aria-hidden', 'true');
    state.voice?.startListening({ preferOnDevice: true });
  });
  dom.btnVoiceStop?.addEventListener('click', () => state.voice?.stopListening());
  dom.btnVoiceCancel?.addEventListener('click', () => {
    state.voice?.cancelListening();
    dom.dialogueTextarea.value = '';
  });

  // 角色語音朗讀控制（SpeechSynthesis）
  dom.btnDlgTtsSettings?.addEventListener('click', () => {
    dom.dialogueTtsBar?.classList.toggle('is-collapsed');
  });
  dom.btnTtsPlay?.addEventListener('click', () => {
    state.voice?.speak(dom.dialogueSpeechText.textContent, { force: true });
  });
  dom.btnTtsPause?.addEventListener('click', () => state.voice?.togglePauseSpeaking());
  dom.btnTtsStop?.addEventListener('click', () => state.voice?.stopSpeaking());
  dom.btnTtsReplay?.addEventListener('click', () => state.voice?.replay());
  dom.ttsRateSelect?.addEventListener('change', (e) => {
    const rate = parseFloat(e.target.value) || 1.0;
    storage.set('ttsRate', rate);
    state.voice?.setTTSConfig({ rate });
  });
  dom.ttsAutoCheckbox?.addEventListener('change', (e) => {
    const enabled = Boolean(e.target.checked);
    storage.set('ttsEnabled', enabled);
    state.voice?.setTTSConfig({ enabled });
  });

  // 互動道具視窗 & 探索清單視窗點擊背景關閉
  dom.propModal?.addEventListener('click', (e) => {
    if (e.target === dom.propModal) closePropTool();
  });
  dom.explorerModal?.addEventListener('click', (e) => {
    if (e.target === dom.explorerModal) closeExplorerModal();
  });

  // 收藏情境按鈕
  dom.btnFavScenario?.addEventListener('click', () => {
    if (!state.activeScenarioId) return;
    const added = storage.toggleFavorite(state.activeScenarioId);
    syncFavoriteButtonUI();
    syncExplorerCountsUI();
    showMiniToast(added ? '已加入「我的收藏」' : '已從「我的收藏」移除');
  });

  // 可收合環境互動工具列
  dom.btnEnvCollapse?.addEventListener('click', () => {
    const collapsed = dom.envToolbarWrap.classList.toggle('is-collapsed');
    dom.btnEnvCollapse.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    dom.envCollapseLabel.textContent = collapsed ? '▴ 工具列' : '▾ 工具列';
  });
  dom.envExplored?.addEventListener('click', () => openExplorerModal('explored'));
  dom.envFavorites?.addEventListener('click', () => openExplorerModal('favorites'));
  dom.envPlaces?.addEventListener('click', () => openExplorerModal('places'));
  dom.envPan?.addEventListener('click', () => {
    state.panMode = !state.panMode;
    state.scene3d?.setPanMode(state.panMode);
    syncEnvToolbarUI();
    showMiniToast(state.panMode ? '已切換為拖曳平移視角' : '已切換為旋轉視角');
  });
  dom.envZoomIn?.addEventListener('click', () => state.scene3d?.zoomBy(0.84));
  dom.envZoomOut?.addEventListener('click', () => state.scene3d?.zoomBy(1.18));
  dom.envPauseAnim?.addEventListener('click', () => {
    state.animPaused = !state.animPaused;
    state.scene3d?.setAnimationPaused(state.animPaused);
    syncEnvToolbarUI();
  });
  dom.envBgmToggle?.addEventListener('click', () => {
    const next = !bgm.enabled;
    const ok = bgm.setEnabled(next);
    dom.envBgmToggle.classList.toggle('is-active', ok);
    dom.envBgmToggle.setAttribute('aria-pressed', ok ? 'true' : 'false');
    dom.envBgmToggle.textContent = ok ? '♫ 關閉音樂' : '♪ 開啟音樂';
    showMiniToast(ok ? '已開啟原創柔和背景音樂' : '已關閉背景音樂');
  });
  dom.envBgmVol?.addEventListener('input', (e) => {
    const vol = Number(e.target.value) / 100;
    bgm.setVolume(vol);
    storage.set('bgmVolume', vol);
  });
  document.querySelectorAll('[data-weather]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.weather = btn.dataset.weather;
      storage.set('weather', state.weather);
      state.scene3d?.setWeather(state.weather);
      syncEnvToolbarUI();
      showMiniToast(state.weather === 'rainy' ? '已切換為柔和雨天' : '已切換為陽光晴天');
    });
  });
  document.querySelectorAll('[data-time]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.timeMode = btn.dataset.time;
      storage.set('timeMode', state.timeMode);
      const res = state.scene3d?.setTimeMode(state.timeMode);
      syncEnvToolbarUI();
      const labelMap = { morning: '清晨', day: '白天', dusk: '黃昏', night: '夜晚' };
      const msg = state.timeMode === 'taiwan'
        ? `已同步目前臺灣時間（${labelMap[res?.effectiveTime] || '白天'}）`
        : `已切換為「${labelMap[state.timeMode] || state.timeMode}」光影`;
      showMiniToast(msg);
    });
  });

  dom.btnMotion.addEventListener('click', () => {
    state.reducedMotion = !state.reducedMotion;
    storage.set('reducedMotion', state.reducedMotion);
    applyReducedMotionUI();
    showMiniToast(state.reducedMotion ? '已開啟減少動畫模式' : '已恢復群島動態效果');
  });

  dom.btnToggleMode.addEventListener('click', () => setListMode(!state.isListMode));
  dom.btnClosePanel.addEventListener('click', closeInfoPanel);
  dom.panelBackdrop.addEventListener('click', closeInfoPanel);

  dom.btnShareLink.addEventListener('click', async () => {
    const shareUrl = buildShareUrl();
    try {
      await navigator.clipboard.writeText(shareUrl);
      showMiniToast('已複製專屬情境連結，可直接貼到 LINE 分享！');
    } catch {
      showMiniToast(`連結：${shareUrl}`);
    }
  });

  dom.globalGradeBar.querySelectorAll('.grade-pill').forEach((btn) => {
    btn.addEventListener('click', () => setGlobalGrade(btn.dataset.grade));
  });

  dom.btnResetGrade.addEventListener('click', () => {
    setGlobalGrade('all');
    showMiniToast('已重設為「全部年級」');
  });

  dom.panelGradeTabs.querySelectorAll('.panel-grade-tab').forEach((tab) => {
    tab.addEventListener('click', () => setGlobalGrade(tab.dataset.grade));
  });

  dom.homeSearchInput.addEventListener('input', (e) => {
    setSearchQuery(e.target.value, true);
  });

  dom.homeSearchInput.addEventListener('focus', () => {
    if (!state.isListMode && state.searchQuery.trim()) {
      renderSearchDropdown(state.searchQuery);
    }
  });

  dom.homeSearchClear.addEventListener('click', () => {
    setSearchQuery('', false);
    dom.homeSearchInput.focus();
  });

  // 點擊搜尋框外部時收起下拉選單
  document.addEventListener('click', (e) => {
    if (!dom.searchDropdown.contains(e.target) && e.target !== dom.homeSearchInput && e.target !== dom.homeSearchClear) {
      closeSearchDropdown();
    }
  });

  // 首頁雙入口
  dom.btnEntryUrgent.addEventListener('click', () => {
    state.homeIntroDismissed = true;
    openNavigator();
  });

  dom.btnEntryExplore.addEventListener('click', () => {
    state.homeIntroDismissed = true;
    dom.homeEntryDock.classList.add('is-hidden');
    showMiniToast('點選任一座島嶼或建築門口，就能走進 3D 室內和島民聊聊！');
  });

  dom.btnListNavigator.addEventListener('click', openNavigator);
  dom.btnListSupport.addEventListener('click', openSupportPanel);

  window.addEventListener('hashchange', applyHashRoute);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (dom.voicePrivacyModal.classList.contains('is-open')) {
        dom.voicePrivacyModal.classList.remove('is-open');
      } else if (dom.propModal.classList.contains('is-open')) {
        closePropTool();
      } else if (dom.explorerModal.classList.contains('is-open')) {
        closeExplorerModal();
      } else if (dom.travelerModal.classList.contains('is-open')) {
        closeTravelerModal();
      } else if (state.dialogueOpen) {
        closeNpcDialogue();
      } else if (dom.searchDropdown.classList.contains('is-open')) {
        closeSearchDropdown();
      } else if (state.panelOpen) {
        closeInfoPanel();
      } else if (state.isListMode && state.webglAvailable) {
        setListMode(false);
      }
    }
  });
}

// =========================================================
// 10. 初始化資料與非同步載入 3D 場景引擎
// =========================================================
async function initializeApp(config, { travelers = [], npcs = [], dialogues = {} } = {}) {
  if (!config || !Array.isArray(config.islands) || !config.islands.length) {
    throw new Error('data.json 中找不到有效的 islands 陣列');
  }

  state.config = config;
  state.travelersData = travelers;
  state.npcsData = npcs;
  state.dialoguesData = dialogues;
  state.npcMap = new Map(npcs.map((n) => [n.id, n]));
  state.npcByIslandMap = new Map(npcs.map((n) => [n.islandId, n]));
  state.conversation = new ConversationService({ config, npcs, dialogues });

  state.islands = config.islands;
  state.scenarios = Array.isArray(config.scenarios) ? config.scenarios : [];
  state.supportResources = Array.isArray(config.supportResources) ? config.supportResources : [];
  state.synonymGroups = buildSynonymIndex(config.searchSynonyms);

  state.islandMap.clear();
  state.islands.forEach((isl) => state.islandMap.set(isl.id, isl));
  state.scenarioMap.clear();
  state.scenarios.forEach((sc) => state.scenarioMap.set(sc.id, sc));
  state.materialMap.clear();
  (config.materials || []).forEach((m) => state.materialMap.set(m.id, m));

  if (config.site?.title) {
    document.title = config.site.title;
    dom.siteTitle.textContent = config.site.title;
  }
  if (config.site?.subtitle) {
    dom.siteSubtitle.textContent = config.site.subtitle;
  }
  if (config.site?.searchPlaceholder) {
    dom.homeSearchInput.placeholder = config.site.searchPlaceholder;
  }
  if (config.disclaimer) {
    dom.listDisclaimer.textContent = `ℹ️ ${config.disclaimer}`;
  }

  loadSavedPreferences();
  initVoiceManager();
  syncGradeBarUI();
  syncTravelerHeaderUI();
  syncExplorerCountsUI();
  syncEnvToolbarUI();
  // RWD 最佳化：小螢幕手機初次載入預設收合底部環境工具列，保留寬敞的 3D 群島視角（點「▴ 工具列」隨時展開）
  if (window.innerWidth <= 640 && dom.envToolbarWrap && !dom.envToolbarWrap.classList.contains('is-collapsed')) {
    dom.envToolbarWrap.classList.add('is-collapsed');
    dom.btnEnvCollapse?.setAttribute('aria-expanded', 'false');
    if (dom.envCollapseLabel) dom.envCollapseLabel.textContent = '▴ 工具列';
  }
  renderTeleportBar();
  renderListCards();

  // 動態載入 3D 場景模組（附 9 秒逾時保護，確保 CDN 封鎖或 WebGL 失效時絕不卡死）
  try {
    const loadPromise = import('./scene3d.js?v=3.8').then((mod) =>
      mod.createArchipelago3D({
        canvas: dom.canvas,
        labelsLayer: dom.labelsLayer,
        config,
        travelersData: state.travelersData,
        npcsData: state.npcsData,
        initialTravelerId: state.travelerId,
        initialNickname: state.travelerNickname,
        initialTimeMode: state.timeMode,
        initialWeather: state.weather,
        reducedMotion: state.reducedMotion,
        onSelectIsland: (id) => visitIslandBuilding3D(id),
        onSelectCenterDock: () => visitWelcomeHouse3D(),
        onEnterRoom: (roomId) => enterBuildingRoom(roomId, { autoTalkNpc: false }),
        onExitRoomRequest: () => exitBuildingRoom(),
        onClickRoomNpc: (npcId) => openNpcDialogue(npcId),
        onClickRoomProp: (propId) => openPropTool(propId),
        onPortraitsReady: (map) => {
          state.portraits = map || {};
          if (dom.travelerModal.classList.contains('is-open')) renderTravelerGrid();
        },
        onFatalFallback: (reason) => activateFallbackMode('webgl', reason)
      })
    );

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('3D 模組載入逾時')), 9000)
    );

    state.scene3d = await Promise.race([loadPromise, timeoutPromise]);
    state.webglAvailable = true;
    state.portraits = state.scene3d.getPortraits?.() || state.portraits;
    dom.statusScreen.classList.add('is-hidden');
  } catch (err) {
    const isWebGLError = /webgl/i.test(String(err?.message || err));
    activateFallbackMode(isWebGLError ? 'webgl' : 'cdn', err);
  }

  // 若網址帶有深層連結（例如 #/scenario/losing-game?grade=mid），直接定位至該情境與年級
  const hasDeepLink = applyHashRoute();

  // 首次造訪且無深層連結時，顯示柔和奶油白旅人選擇視窗（可關閉、也可直接找資源）
  if (!hasDeepLink && !storage.get('hasChosenTraveler') && state.travelersData.length) {
    openTravelerModal();
  }
}

function showDataLoadError(err) {
  const isFileProtocol = window.location.protocol === 'file:';
  dom.statusActions.innerHTML = '';

  if (isFileProtocol) {
    dom.statusTitle.textContent = '請選擇本機 data.json 或透過伺服器開啟';
    dom.statusMessage.textContent =
      '您目前是直接以檔案方式（file://）開啟 index.html，瀏覽器基於安全限制會阻擋自動讀取 data.json。您可以直接點下方按鈕載入 data.json，或部署到 GitHub Pages／本機伺服器瀏覽。';

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.json,application/json';
    fileInput.style.display = 'none';
    fileInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        await initializeApp(parsed);
      } catch (parseErr) {
        dom.statusMessage.textContent = `JSON 格式解析失敗，請確認 data.json 語法正確：${parseErr.message}`;
      }
    });

    const pickBtn = document.createElement('button');
    pickBtn.type = 'button';
    pickBtn.className = 'pill-btn is-primary';
    pickBtn.textContent = '📂 選擇本機 data.json 開啟群島';
    pickBtn.addEventListener('click', () => fileInput.click());

    const tipCode = document.createElement('code');
    tipCode.className = 'status-code';
    tipCode.textContent = '本機預覽指令：python -m http.server 8000\n然後開啟 http://localhost:8000';
    dom.statusActions.append(fileInput, pickBtn, tipCode);
  } else {
    dom.statusTitle.textContent = '教材資料暫時無法讀取';
    dom.statusMessage.textContent =
      `無法載入網站內容設定檔（data.json），請確認網路連線或檔案路徑是否完整。（詳細訊息：${err?.message || '網路錯誤'}）`;

    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'pill-btn is-primary';
    retryBtn.textContent = '🔄 重新載入資料';
    retryBtn.addEventListener('click', () => {
      dom.statusTitle.textContent = '正在重新載入群島資料…';
      boot();
    });
    dom.statusActions.appendChild(retryBtn);
  }
}

async function fetchOptionalJson(path, fallback) {
  try {
    const res = await fetch(path, { cache: 'no-store' });
    if (!res.ok) return fallback;
    return await res.json();
  } catch {
    return fallback;
  }
}

async function boot() {
  try {
    const [mainRes, travJson, npcJson, dlgJson] = await Promise.all([
      fetch('./data.json', { cache: 'no-store' }),
      fetchOptionalJson('./travelers.json', { travelers: [] }),
      fetchOptionalJson('./npcs.json', { npcs: [] }),
      fetchOptionalJson('./dialogues.json', { dialogues: {} })
    ]);
    if (!mainRes.ok) throw new Error(`HTTP ${mainRes.status}`);
    const config = await mainRes.json();
    await initializeApp(config, {
      travelers: travJson.travelers || [],
      npcs: npcJson.npcs || [],
      dialogues: dlgJson.dialogues || {}
    });
  } catch (err) {
    showDataLoadError(err);
  }
}

bindUIEvents();
boot();
