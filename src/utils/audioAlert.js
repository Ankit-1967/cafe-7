/**
 * Browser-native Web Audio API Phone Ringtone + Mobile Vibration + Screen Wake Lock
 * Rings loudly on incoming Cafe 7 orders without needing external MP3 files.
 */
class KitchenAudioAlert {
  constructor() {
    this.audioCtx = null;
    this.intervalId = null;
    this.isPlaying = false;
    this.wakeLock = null;
  }

  init() {
    if (!this.audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        this.audioCtx = new AudioContext();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
  }

  // Loud dual-burst phone ringtone + mobile vibration
  playChime() {
    try {
      this.init();
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([400, 150, 400, 150, 500]);
      }

      if (!this.audioCtx) return;

      const now = this.audioCtx.currentTime;
      // 4 crisp ring bursts simulating a loud smartphone call ring
      const bursts = [
        { start: 0, dur: 0.22, freqA: 784, freqB: 987.77 },
        { start: 0.28, dur: 0.22, freqA: 784, freqB: 987.77 },
        { start: 0.68, dur: 0.22, freqA: 880, freqB: 1046.5 },
        { start: 0.96, dur: 0.35, freqA: 880, freqB: 1174.66 },
      ];

      bursts.forEach(({ start, dur, freqA, freqB }) => {
        const osc1 = this.audioCtx.createOscillator();
        const osc2 = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();

        osc1.type = 'triangle';
        osc2.type = 'sine';
        osc1.frequency.setValueAtTime(freqA, now + start);
        osc2.frequency.setValueAtTime(freqB, now + start);

        gain.gain.setValueAtTime(0.01, now + start);
        gain.gain.linearRampToValueAtTime(0.85, now + start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(this.audioCtx.destination);

        osc1.start(now + start);
        osc2.start(now + start);
        osc1.stop(now + start + dur);
        osc2.stop(now + start + dur);
      });
    } catch (e) {
      console.warn('Audio alert playback error:', e);
    }
  }

  // Start continuous repeating phone ring (every 2.4s) until accepted or muted
  startContinuousAlert() {
    if (this.isPlaying) return;
    this.init();
    this.isPlaying = true;
    this.playChime();

    this.intervalId = setInterval(() => {
      this.playChime();
    }, 2400);
  }

  stopAlert() {
    this.isPlaying = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(0);
    }
  }

  // Keep counter phone/tablet screen awake while Admin Panel is open
  async requestWakeLock() {
    try {
      if (typeof navigator !== 'undefined' && 'wakeLock' in navigator) {
        this.wakeLock = await navigator.wakeLock.request('screen');
        return true;
      }
    } catch (e) {
      // Ignore if battery saver / unsupported
    }
    return false;
  }

  async releaseWakeLock() {
    try {
      if (this.wakeLock) {
        await this.wakeLock.release();
        this.wakeLock = null;
      }
    } catch (e) {
      // Ignore release errors
    }
  }
}

export const kitchenAlert = new KitchenAudioAlert();
