/**
 * Lightweight Web Audio synthesizer for physical kiosk feedback.
 * Requires no external audio assets and fails silently if blocked.
 */

let audioCtx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playTone(freq: number, durationMs: number, delayMs = 0, gainVal = 0.08) {
  try {
    const ctx = getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delayMs / 1000;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationMs / 1000 + 0.02);
  } catch {
    // ignore audio restrictions
  }
}

export function playMatchedCue() {
  playTone(587.33, 120, 0);
}

export function playConfirmedCue() {
  playTone(587.33, 110, 0);
  playTone(880, 180, 110);
}

export function playLateCue() {
  playTone(523.25, 130, 0);
  playTone(659.25, 160, 130);
}

export function playErrorCue() {
  playTone(260, 180, 0, 0.07);
}
