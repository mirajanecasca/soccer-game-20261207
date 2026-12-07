// All sound is synthesized with WebAudio — no audio files, no network.
// The context is created lazily on the first user gesture, so a headless
// screenshot run stays silent and never throws.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = null) {
    const c = ensure();
    if (!c || muted) return;
    try {
      const t0 = c.currentTime + when;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g).connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Audio is decoration: a failure here must never break the game.
    }
  }

  function noise(dur, gain, when = 0, low = 400) {
    const c = ensure();
    if (!c || muted) return;
    try {
      const t0 = c.currentTime + when;
      const len = Math.max(1, Math.floor(c.sampleRate * dur));
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buf;
      const filt = c.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = low;
      const g = c.createGain();
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filt).connect(g).connect(c.destination);
      src.start(t0);
    } catch {
      // Audio is decoration.
    }
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    kick() { tone(160, 0.09, 'sine', 0.35, 0, 60); noise(0.06, 0.18, 0, 900); },
    bounce() { tone(220, 0.05, 'sine', 0.12, 0, 140); },
    whistle(long = false) {
      tone(2350, long ? 0.55 : 0.18, 'square', 0.07);
      tone(2350, long ? 0.55 : 0.18, 'square', 0.07, long ? 0.65 : 0.24);
      if (long) tone(2350, 0.7, 'square', 0.07, 1.3);
    },
    goal() {
      // A little rising cheer: three notes and a crowd wash.
      tone(523, 0.16, 'triangle', 0.22);
      tone(659, 0.16, 'triangle', 0.22, 0.13);
      tone(784, 0.34, 'triangle', 0.26, 0.26);
      noise(0.9, 0.12, 0.05, 2400);
    },
    click() { tone(880, 0.05, 'sine', 0.12); },
  };
}
