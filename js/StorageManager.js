// =========================================================
// StorageManager — 本機偏好與探索紀錄管理（零後端、零個人識別資料）
// 僅儲存旅人造型、暱稱、年級偏好、已探索地點、我的收藏、環境與語音偏好
// 不蒐集真實姓名、孩子姓名、學校、班級、電話或對話個資
// =========================================================

const STORAGE_KEY = 'emotion-island-v3-state';
const LEGACY_GRADE_KEY = 'emotion-island-v2-grade';
const LEGACY_MOTION_KEY = 'emotion-island-v2-reduced-motion';

const VALID_GRADES = ['all', 'low', 'mid', 'high'];
const VALID_WEATHERS = ['sunny', 'rainy'];
const VALID_TIMES = ['day', 'morning', 'dusk', 'night', 'taiwan'];

const DEFAULT_PREFS = {
  travelerId: 'forest',
  travelerNickname: '小島旅人',
  hasChosenTraveler: false,
  grade: 'all',
  reducedMotion: false,
  exploredRooms: [],
  exploredIslands: [],
  favorites: [],
  voicePrivacyAccepted: false,
  ttsEnabled: false, // 預設關閉自動朗讀，由使用者自行開啟
  ttsRate: 1.0,
  bgmEnabled: false, // 背景音樂預設關閉
  bgmVolume: 0.35,
  weather: 'sunny',
  timeMode: 'day'
};

export class StorageManager {
  constructor() {
    this.data = this._load();
  }

  _load() {
    const merged = { ...DEFAULT_PREFS };
    try {
      const legacyGrade = localStorage.getItem(LEGACY_GRADE_KEY);
      if (VALID_GRADES.includes(legacyGrade)) merged.grade = legacyGrade;

      const legacyMotion = localStorage.getItem(LEGACY_MOTION_KEY);
      if (legacyMotion === '1' || legacyMotion === '0') {
        merged.reducedMotion = legacyMotion === '1';
      } else if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        merged.reducedMotion = true;
      }

      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          if (typeof parsed.travelerId === 'string' && parsed.travelerId) {
            merged.travelerId = parsed.travelerId;
          }
          if (typeof parsed.travelerNickname === 'string' && parsed.travelerNickname.trim()) {
            merged.travelerNickname = parsed.travelerNickname.trim().slice(0, 16);
          }
          if (typeof parsed.hasChosenTraveler === 'boolean') {
            merged.hasChosenTraveler = parsed.hasChosenTraveler;
          }
          if (VALID_GRADES.includes(parsed.grade)) {
            merged.grade = parsed.grade;
          }
          if (typeof parsed.reducedMotion === 'boolean') {
            merged.reducedMotion = parsed.reducedMotion;
          }
          if (Array.isArray(parsed.exploredRooms)) {
            merged.exploredRooms = [...new Set(parsed.exploredRooms.filter((x) => typeof x === 'string'))];
          }
          if (Array.isArray(parsed.exploredIslands)) {
            merged.exploredIslands = [...new Set(parsed.exploredIslands.filter((x) => typeof x === 'string'))];
          }
          if (Array.isArray(parsed.favorites)) {
            merged.favorites = [...new Set(parsed.favorites.filter((x) => typeof x === 'string'))];
          }
          if (typeof parsed.voicePrivacyAccepted === 'boolean') {
            merged.voicePrivacyAccepted = parsed.voicePrivacyAccepted;
          }
          if (typeof parsed.ttsEnabled === 'boolean') {
            merged.ttsEnabled = parsed.ttsEnabled;
          }
          if (typeof parsed.ttsRate === 'number' && parsed.ttsRate >= 0.7 && parsed.ttsRate <= 1.4) {
            merged.ttsRate = parsed.ttsRate;
          }
          if (typeof parsed.bgmEnabled === 'boolean') {
            merged.bgmEnabled = parsed.bgmEnabled;
          }
          if (typeof parsed.bgmVolume === 'number' && parsed.bgmVolume >= 0 && parsed.bgmVolume <= 1) {
            merged.bgmVolume = parsed.bgmVolume;
          }
          if (VALID_WEATHERS.includes(parsed.weather)) {
            merged.weather = parsed.weather;
          }
          if (VALID_TIMES.includes(parsed.timeMode)) {
            merged.timeMode = parsed.timeMode;
          }
        }
      }
    } catch {
      // 忽略隱私瀏覽模式下 localStorage 限制
    }
    return merged;
  }

  _save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      localStorage.setItem(LEGACY_GRADE_KEY, this.data.grade);
      localStorage.setItem(LEGACY_MOTION_KEY, this.data.reducedMotion ? '1' : '0');
    } catch {
      // ignore
    }
  }

  getAll() {
    return { ...this.data };
  }

  get(key) {
    return this.data[key];
  }

  set(key, value) {
    this.data[key] = value;
    this._save();
  }

  setTraveler(travelerId, nickname, markChosen = true) {
    if (travelerId) this.data.travelerId = travelerId;
    const cleanName = typeof nickname === 'string' && nickname.trim()
      ? nickname.trim().slice(0, 16)
      : '小島旅人';
    this.data.travelerNickname = cleanName;
    if (markChosen) this.data.hasChosenTraveler = true;
    this._save();
  }

  setGrade(gradeKey) {
    if (!VALID_GRADES.includes(gradeKey)) return;
    this.data.grade = gradeKey;
    this._save();
  }

  markRoomExplored(roomId) {
    if (!roomId) return false;
    if (!this.data.exploredRooms.includes(roomId)) {
      this.data.exploredRooms.push(roomId);
      this._save();
      return true;
    }
    return false;
  }

  markIslandExplored(islandId) {
    if (!islandId) return false;
    if (!this.data.exploredIslands.includes(islandId)) {
      this.data.exploredIslands.push(islandId);
      this._save();
      return true;
    }
    return false;
  }

  isFavorite(scenarioId) {
    return this.data.favorites.includes(scenarioId);
  }

  toggleFavorite(scenarioId) {
    if (!scenarioId) return false;
    const idx = this.data.favorites.indexOf(scenarioId);
    let added = false;
    if (idx >= 0) {
      this.data.favorites.splice(idx, 1);
      added = false;
    } else {
      this.data.favorites.push(scenarioId);
      added = true;
    }
    this._save();
    return added;
  }
}
