// Synthesized sound effects (WebAudio, no assets): thuds, creaks, pops,
// clicks and a win arpeggio. Everything is guarded so a silent environment
// never breaks the game.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        return null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function noiseBuffer(duration) {
    const c = ensure();
    if (!c) return null;
    const buffer = c.createBuffer(1, Math.floor(c.sampleRate * duration), c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function burst(strength, freq) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      const src = c.createBufferSource();
      src.buffer = noiseBuffer(0.15);
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = freq;
      const gain = c.createGain();
      gain.gain.setValueAtTime(Math.min(0.5, 0.1 + strength * 0.05), c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.15);
      src.connect(filter).connect(gain).connect(c.destination);
      src.start();
    } catch {
      // No audio device: stay silent.
    }
  }

  function tone(freq, duration, type, volume, when) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      const osc = c.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      const gain = c.createGain();
      const start = c.currentTime + (when || 0);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain).connect(c.destination);
      osc.start(start);
      osc.stop(start + duration + 0.05);
    } catch {
      // No audio device: stay silent.
    }
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    setMuted(v) { muted = !!v; },
    thud(strength) { burst(strength, 300); },
    creak() { tone(90 + Math.random() * 40, 0.25, 'sawtooth', 0.05); },
    pop() { tone(220, 0.08, 'square', 0.08); },
    click() { tone(660, 0.05, 'sine', 0.05); },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.12, i * 0.12));
    },
  };
}
