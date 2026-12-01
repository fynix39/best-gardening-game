// Sound: tiny WebAudio synth, no audio files. Each effect is a few oscillators
// or a filtered noise burst, so the game ships zero bytes of sound assets.

let ctx = null;
let muted = false;

function audioCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  if (muted) return;
  const ac = audioCtx();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(amp);
  amp.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, gain = 0.08, filterFreq = 1200) {
  if (muted) return;
  const ac = audioCtx();
  if (!ac) return;
  const t0 = ac.currentTime;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter);
  filter.connect(amp);
  amp.connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  plant() { tone(220, 0.12, 'triangle', 0.14, 0, 140); noiseBurst(0.06, 0.05, 800); },
  water() { noiseBurst(0.35, 0.09, 2400); tone(520, 0.25, 'sine', 0.04, 0.05, 780); },
  harvest() { tone(523, 0.1, 'triangle', 0.12); tone(659, 0.1, 'triangle', 0.12, 0.08); tone(784, 0.16, 'triangle', 0.12, 0.16); },
  coin() { tone(988, 0.09, 'sine', 0.1); tone(1319, 0.14, 'sine', 0.1, 0.07); },
  error() { tone(140, 0.18, 'square', 0.06, 0, 110); },
  click() { tone(660, 0.05, 'triangle', 0.07); },
  mission() { tone(523, 0.12, 'triangle', 0.12); tone(659, 0.12, 'triangle', 0.12, 0.1); tone(784, 0.12, 'triangle', 0.12, 0.2); tone(1047, 0.22, 'triangle', 0.12, 0.3); },
  dayEnd() { tone(392, 0.15, 'sine', 0.09); tone(330, 0.2, 'sine', 0.09, 0.12); },
};

/** A soft plucked arpeggio at dawn — the day's little fanfare. */
export function dawnChime() {
  if (muted) return;
  const notes = [523, 587, 659, 784];
  notes.forEach((n, i) => tone(n, 0.3, 'triangle', 0.05, i * 0.09));
}
