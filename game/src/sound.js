// Every sound is a short WebAudio oscillator burst, made on the spot: no audio
// files, no network. One small helper owns the context and the mute flag.
export function createSound() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  return {
    play(name) {
      if (name === 'jab') tone(190, 0.07, 'square', 0.12, 120);
      else if (name === 'kick') tone(120, 0.12, 'sawtooth', 0.16, 60);
      else if (name === 'special') tone(520, 0.28, 'sawtooth', 0.14, 180);
      else if (name === 'block') tone(320, 0.05, 'triangle', 0.1, 240);
      else if (name === 'ko') tone(90, 0.5, 'sawtooth', 0.22, 40);
      else if (name === 'bell') tone(880, 0.35, 'sine', 0.18, 880);
      else if (name === 'win') { tone(523, 0.16, 'sine', 0.16); setTimeout(() => tone(784, 0.3, 'sine', 0.16), 140); }
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
