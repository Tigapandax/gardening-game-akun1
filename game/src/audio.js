// Tiny WebAudio sound effects, made from oscillators and noise: no audio files.
// Sound starts on the first click or key press, as browsers require.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      ctx = new Ctx();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, start, length, type = 'sine', gainValue = 0.12) {
    const audio = ensure();
    if (!audio || muted) return;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const t0 = audio.currentTime + start;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(gainValue, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + length);
    osc.connect(gain).connect(audio.destination);
    osc.start(t0);
    osc.stop(t0 + length + 0.02);
  }

  function noise(start, length, gainValue = 0.08) {
    const audio = ensure();
    if (!audio || muted) return;
    const buffer = audio.createBuffer(1, Math.floor(audio.sampleRate * length), audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1400;
    const gain = audio.createGain();
    gain.gain.value = gainValue;
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start(audio.currentTime + start);
  }

  return {
    unlock() { ensure(); },
    setMuted(value) { muted = value; },
    isMuted() { return muted; },
    plant() { tone(320, 0, 0.12, 'triangle', 0.14); tone(480, 0.05, 0.1, 'triangle', 0.08); },
    water() { noise(0, 0.28, 0.1); tone(220, 0, 0.15, 'sine', 0.04); },
    harvest() { tone(660, 0, 0.1, 'triangle', 0.12); tone(880, 0.07, 0.14, 'triangle', 0.12); },
    sell() { tone(784, 0, 0.09, 'square', 0.06); tone(988, 0.07, 0.09, 'square', 0.06); tone(1319, 0.14, 0.16, 'square', 0.06); },
    spray() { noise(0, 0.18, 0.07); },
    error() { tone(160, 0, 0.16, 'sawtooth', 0.06); },
    day() { tone(523, 0, 0.18, 'sine', 0.08); tone(392, 0.12, 0.22, 'sine', 0.07); },
    pest() { tone(180, 0, 0.1, 'sawtooth', 0.05); tone(170, 0.11, 0.1, 'sawtooth', 0.05); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.24, 'triangle', 0.12)); },
    lose() { [392, 330, 262].forEach((f, i) => tone(f, i * 0.16, 0.26, 'triangle', 0.1)); },
  };
}
