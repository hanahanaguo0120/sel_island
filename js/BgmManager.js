// =========================================================
// BgmManager — 原創柔和木琴／音樂盒 Web Audio 背景音樂（預設關閉）
// 純瀏覽器 Web Audio API 即時合成五聲音階療癒旋律，零外部音檔授權疑慮
// 支援音量調整，並於語音輸入／角色語音朗讀時自動柔和降低背景音量
// =========================================================

const PENTATONIC_FREQS = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.00, // A5
  1046.50 // C6
];

// 溫柔重複的 16 拍音樂盒樂句（索引 -1 為休止符）
const MELODY_PATTERN = [
  0, 2, 3, -1, 4, 3, 2, -1,
  1, 2, 3, 5, 4, 3, 2, -1,
  0, 3, 2, 1, 0, -1, 2, 3,
  4, 2, 1, -1, 0, -1, -1, -1
];

const BASS_PATTERN = [
  261.63, 220.00, 174.61, 196.00
];

export class BgmManager {
  constructor({ enabled = false, volume = 0.35 } = {}) {
    this.enabled = Boolean(enabled);
    this.volume = Math.max(0, Math.min(1, volume));
    this.ducked = false;
    this.ctx = null;
    this.masterGain = null;
    this.timerId = null;
    this.stepIndex = 0;
  }

  _ensureContext() {
    if (this.ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this._effectiveGain();
      this.masterGain.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  _effectiveGain() {
    if (!this.enabled) return 0;
    const base = this.volume * 0.16;
    return this.ducked ? base * 0.25 : base;
  }

  _syncGain() {
    if (!this.ctx || !this.masterGain) return;
    try {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this._effectiveGain(), now, 0.18);
    } catch { /* ignore */ }
  }

  _playNote(freq, duration = 0.72, gainScale = 1.0, type = 'sine') {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.28 * gainScale, now + 0.035);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(env);
      env.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.04);
    } catch { /* ignore */ }
  }

  _tick() {
    if (!this.enabled || document.hidden) return;
    const noteIdx = MELODY_PATTERN[this.stepIndex % MELODY_PATTERN.length];
    if (noteIdx >= 0) {
      const freq = PENTATONIC_FREQS[noteIdx];
      this._playNote(freq, 0.95, 0.9, 'sine');
      // 柔和泛音點綴
      this._playNote(freq * 2, 0.45, 0.18, 'triangle');
    }
    if (this.stepIndex % 8 === 0) {
      const bassIdx = Math.floor(this.stepIndex / 8) % BASS_PATTERN.length;
      this._playNote(BASS_PATTERN[bassIdx], 2.4, 0.45, 'triangle');
    }
    this.stepIndex = (this.stepIndex + 1) % MELODY_PATTERN.length;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (this.enabled) {
      if (!this._ensureContext()) {
        this.enabled = false;
        return false;
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this._syncGain();
      if (!this.timerId) {
        this._tick();
        this.timerId = setInterval(() => this._tick(), 580);
      }
    } else {
      this._syncGain();
      if (this.timerId) {
        clearInterval(this.timerId);
        this.timerId = null;
      }
    }
    return this.enabled;
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, Number(vol) || 0));
    this._syncGain();
  }

  setDucked(ducked) {
    this.ducked = Boolean(ducked);
    this._syncGain();
  }

  dispose() {
    this.setEnabled(false);
    if (this.ctx) {
      try { this.ctx.close(); } catch { /* ignore */ }
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
