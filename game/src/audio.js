// audio.js — tiny WebAudio synth: engine hum tied to speed, drift screech,
// countdown beeps and a finish jingle. No audio files, no network.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let screechGain = null;

export function initAudio() {
  if (ctx) return;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator();
    engineOsc.type = "sawtooth";
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();

    const noise = ctx.createBufferSource();
    const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buf;
    noise.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 2400;
    screechGain = ctx.createGain();
    screechGain.gain.value = 0;
    noise.connect(bp).connect(screechGain).connect(ctx.destination);
    noise.start();
  } catch {
    ctx = null;
  }
}

export function updateAudio(speedKmh, drifting, racing) {
  if (!ctx) return;
  const t = ctx.currentTime;
  engineGain.gain.setTargetAtTime(racing ? 0.045 : 0, t, 0.08);
  engineOsc.frequency.setTargetAtTime(55 + speedKmh * 0.85, t, 0.05);
  screechGain.gain.setTargetAtTime(drifting ? 0.05 : 0, t, 0.05);
}

export function beep(freq, dur, gainValue) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = "square";
  o.frequency.value = freq;
  g.gain.value = gainValue || 0.06;
  o.connect(g).connect(ctx.destination);
  o.start();
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  o.stop(ctx.currentTime + dur);
}

export function finishJingle() {
  [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.22, 0.07), i * 140));
}
