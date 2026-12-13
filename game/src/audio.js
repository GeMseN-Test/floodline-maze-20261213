// FLOODLINE sound: tiny WebAudio blips, no audio files, created lazily
// on the first user gesture so browsers never block it.

let ctx = null;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  step() { tone(320 + Math.random() * 60, 0.05, 'triangle', 0.025); },
  bump() { tone(110, 0.09, 'square', 0.04); },
  freeze() { tone(1200, 0.35, 'sine', 0.07, 2400); tone(1800, 0.3, 'sine', 0.05, 900, 0.08); },
  drill() { tone(90, 0.28, 'sawtooth', 0.09, 55); tone(700, 0.12, 'square', 0.04, 180, 0.05); },
  raft() { tone(420, 0.25, 'sine', 0.07, 760); },
  splash() { tone(500, 0.4, 'sine', 0.09, 90); tone(240, 0.5, 'triangle', 0.07, 60, 0.1); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.09, null, i * 0.11)); },
  medal(i) { tone(880 + i * 220, 0.3, 'sine', 0.08); },
};
