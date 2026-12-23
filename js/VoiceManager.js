// =========================================================
// VoiceManager — 瀏覽器語音輸入 (SpeechRecognition) 與角色語音朗讀 (SpeechSynthesis)
// 隱私原則：
// 1. 僅於使用者主動點擊麥克風且確認隱私說明後才啟動辨識
// 2. 辨識結果僅填入文字框供家長修改，絕不自動送出
// 3. 網站本身不保存任何音訊檔、不背景持續監聽
// 4. 離開對話視窗或切換場景時立即停止辨識與朗讀，絕不重疊音訊
// =========================================================

export const VOICE_PRIVACY_NOTICE =
  '為了保護您與孩子的隱私，請避免說出真實姓名、學校、班級及其他可辨識身分的資訊。部分裝置可能透過外部服務進行語音辨識。';

export class VoiceManager {
  constructor({
    onListeningChange,
    onTranscript,
    onRecognitionError,
    onSpeakingChange,
    onSpeechStatus
  } = {}) {
    this.onListeningChange = onListeningChange;
    this.onTranscript = onTranscript;
    this.onRecognitionError = onRecognitionError;
    this.onSpeakingChange = onSpeakingChange;
    this.onSpeechStatus = onSpeechStatus;

    this.recognition = null;
    this.isListening = false;
    this.lastSpokenText = '';
    this.isSpeaking = false;
    this.isPaused = false;
    this.ttsRate = 1.0;
    this.ttsAutoEnabled = false;
    this.selectedVoice = null;
    this.hasZhVoice = false;

    this._initVoices();
  }

  isRecognitionSupported() {
    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  isSynthesisSupported() {
    return typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined';
  }

  _initVoices() {
    if (!this.isSynthesisSupported()) return;
    const pick = () => {
      const voices = window.speechSynthesis.getVoices() || [];
      if (!voices.length) return;
      // 優先選用臺灣繁體中文語音
      const twExact = voices.find((v) => /zh[-_]tw/i.test(v.lang) && /taiwan|台灣|臺灣|hsiao|yunjhe|meijia|google/i.test(v.name));
      const twAny = voices.find((v) => /zh[-_]tw/i.test(v.lang));
      const zhHant = voices.find((v) => /zh[-_](hant|hk)/i.test(v.lang));
      const zhAny = voices.find((v) => /^zh/i.test(v.lang));
      this.selectedVoice = twExact || twAny || zhHant || zhAny || null;
      this.hasZhVoice = Boolean(this.selectedVoice);
    };
    pick();
    if (typeof window.speechSynthesis.onvoiceschanged !== 'undefined') {
      window.speechSynthesis.onvoiceschanged = pick;
    }
  }

  setTTSConfig({ enabled, rate }) {
    if (typeof enabled === 'boolean') this.ttsAutoEnabled = enabled;
    if (typeof rate === 'number') this.ttsRate = Math.max(0.75, Math.min(1.35, rate));
  }

  // =========================================================
  // 語音輸入（SpeechRecognition）
  // =========================================================
  startListening({ preferOnDevice = true } = {}) {
    // 語音輸入期間立刻停止朗讀，避免回音與音訊干擾
    this.stopSpeaking();

    if (!this.isRecognitionSupported()) {
      this.onRecognitionError?.('unsupported', '目前瀏覽器不支援語音辨識功能，您仍可直接使用文字輸入或點選選項喔！');
      return false;
    }

    if (this.isListening) {
      this.stopListening();
      return false;
    }

    try {
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      const rec = new SpeechRec();
      rec.lang = 'zh-TW';
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;

      // 若瀏覽器支援裝置端辨識屬性，優先啟用
      if (preferOnDevice && 'processLocally' in rec) {
        try { rec.processLocally = true; } catch { /* ignore */ }
      }

      let finalBuffer = '';
      let cancelled = false;

      rec.onstart = () => {
        this.isListening = true;
        this.onListeningChange?.(true);
      };

      rec.onresult = (event) => {
        if (cancelled) return;
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalBuffer += piece;
          } else {
            interim += piece;
          }
        }
        // 只回傳給文字輸入框，由家長檢視與修改後手動送出
        this.onTranscript?.({
          finalText: finalBuffer,
          interimText: interim,
          combinedText: `${finalBuffer}${interim}`.trim()
        });
      };

      rec.onerror = (event) => {
        const code = event?.error || 'unknown';
        this.isListening = false;
        this.onListeningChange?.(false);
        if (cancelled || code === 'aborted') return;

        const friendly = {
          'not-allowed': '尚未取得麥克風權限。您可以在瀏覽器網址列允許麥克風，或直接用鍵盤輸入與點選選項。',
          'service-not-allowed': '目前裝置或瀏覽器未開放語音辨識服務，請改用文字輸入或選項互動。',
          'no-speech': '剛剛沒有偵測到清楚的語音，可以再試一次，或直接輸入文字。',
          'audio-capture': '找不到可用的麥克風裝置，請確認麥克風連線或改用文字輸入。',
          'network': '語音辨識服務連線暫時異常，請檢查網路或直接用文字輸入。'
        }[code] || `語音辨識暫時無法完成（${code}），請再試一次或改用文字輸入。`;

        this.onRecognitionError?.(code, friendly);
      };

      rec.onend = () => {
        this.isListening = false;
        this.recognition = null;
        this.onListeningChange?.(false);
      };

      rec._markCancelled = () => { cancelled = true; };
      this.recognition = rec;
      rec.start();
      return true;
    } catch (err) {
      this.isListening = false;
      this.onListeningChange?.(false);
      this.onRecognitionError?.('start-failed', `無法啟動語音輸入：${err?.message || '請改用文字輸入'}`);
      return false;
    }
  }

  stopListening() {
    if (this.recognition) {
      try { this.recognition.stop(); } catch { /* ignore */ }
    }
    this.isListening = false;
    this.onListeningChange?.(false);
  }

  cancelListening() {
    if (this.recognition) {
      try {
        this.recognition._markCancelled?.();
        this.recognition.abort();
      } catch { /* ignore */ }
      this.recognition = null;
    }
    this.isListening = false;
    this.onListeningChange?.(false);
  }

  // =========================================================
  // 角色語音朗讀（SpeechSynthesis）
  // =========================================================
  speak(text, { force = false } = {}) {
    const clean = String(text || '').trim();
    if (!clean) return false;
    this.lastSpokenText = clean;

    if (!force && !this.ttsAutoEnabled) return false;

    if (!this.isSynthesisSupported()) {
      this.onSpeechStatus?.('目前瀏覽器不支援語音朗讀功能，仍可完整閱讀所有文字引導。');
      return false;
    }

    // 避免與前一段角色朗讀重疊
    this.stopSpeaking();

    try {
      this._initVoices();
      const utter = new window.SpeechSynthesisUtterance(clean);
      utter.lang = 'zh-TW';
      utter.rate = this.ttsRate;
      utter.pitch = 1.03;
      if (this.selectedVoice) {
        utter.voice = this.selectedVoice;
      }

      utter.onstart = () => {
        this.isSpeaking = true;
        this.isPaused = false;
        this.onSpeakingChange?.(true, false);
      };
      utter.onend = () => {
        this.isSpeaking = false;
        this.isPaused = false;
        this.onSpeakingChange?.(false, false);
      };
      utter.onerror = () => {
        this.isSpeaking = false;
        this.isPaused = false;
        this.onSpeakingChange?.(false, false);
      };

      window.speechSynthesis.speak(utter);
      if (!this.hasZhVoice) {
        this.onSpeechStatus?.('此裝置尚未偵測到繁體中文語音，已嘗試預設語音朗讀並完整保留文字內容。');
      }
      return true;
    } catch {
      this.onSpeechStatus?.('語音朗讀暫時無法播放，請直接閱讀文字內容。');
      return false;
    }
  }

  togglePauseSpeaking() {
    if (!this.isSynthesisSupported() || !this.isSpeaking) return;
    try {
      if (this.isPaused) {
        window.speechSynthesis.resume();
        this.isPaused = false;
      } else {
        window.speechSynthesis.pause();
        this.isPaused = true;
      }
      this.onSpeakingChange?.(this.isSpeaking, this.isPaused);
    } catch { /* ignore */ }
  }

  replay() {
    if (this.lastSpokenText) {
      this.speak(this.lastSpokenText, { force: true });
    }
  }

  stopSpeaking() {
    if (this.isSynthesisSupported()) {
      try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
    }
    if (this.isSpeaking || this.isPaused) {
      this.isSpeaking = false;
      this.isPaused = false;
      this.onSpeakingChange?.(false, false);
    }
  }

  stopAll() {
    this.cancelListening();
    this.stopSpeaking();
  }
}
