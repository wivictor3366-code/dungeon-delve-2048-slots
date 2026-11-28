// Tiny WebAudio synth — casino-style bleeps, no assets needed.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = true;

function ac(): AudioContext | null {
  if (!enabled) return null;
  if (!ctx) {
    try {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
    } catch {
      enabled = false;
      return null;
    }
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function unlockAudio() {
  ac();
}

export function setAudioEnabled(v: boolean) {
  enabled = v;
}

function tone(
  freq: number,
  dur: number,
  type: OscillatorType = "square",
  vol = 1,
  when = 0,
  slideTo?: number,
) {
  const c = ac();
  if (!c || !master) return;
  const t0 = c.currentTime + when;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur: number, vol = 1, when = 0, lowpass = 4000) {
  const c = ac();
  if (!c || !master) return;
  const t0 = c.currentTime + when;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = lowpass;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(t0);
}

export const sfx = {
  click: () => tone(660, 0.05, "square", 0.5),
  swap: () => tone(440, 0.07, "triangle", 0.7, 0, 660),
  pop: (tier: number) => {
    const base = 220 * Math.pow(1.12, Math.min(tier, 12));
    tone(base, 0.09, "square", 0.8);
    tone(base * 1.5, 0.12, "triangle", 0.6, 0.03);
  },
  merge: (tier: number) => {
    const base = 260 * Math.pow(1.12, Math.min(tier, 12));
    tone(base, 0.12, "square", 0.9);
    tone(base * 2, 0.16, "square", 0.7, 0.06);
    tone(base * 3, 0.2, "triangle", 0.6, 0.12);
    noise(0.15, 0.25, 0.02, 6000);
  },
  match: () => {
    [523, 659, 784].forEach((f, i) => tone(f, 0.14, "triangle", 0.8, i * 0.06));
    noise(0.2, 0.2, 0.1, 8000);
  },
  coin: () => {
    tone(988, 0.08, "square", 0.6);
    tone(1319, 0.16, "square", 0.6, 0.07);
  },
  hit: () => {
    noise(0.25, 0.7, 0, 900);
    tone(110, 0.25, "sawtooth", 0.8, 0, 55);
  },
  kill: () => {
    noise(0.4, 0.8, 0, 1200);
    tone(330, 0.3, "sawtooth", 0.7, 0, 80);
    [392, 523, 659, 784].forEach((f, i) => tone(f, 0.12, "square", 0.5, 0.1 + i * 0.05));
  },
  spinTick: () => tone(1200 + Math.random() * 300, 0.03, "square", 0.25),
  reelStop: () => {
    tone(880, 0.06, "square", 0.6);
    noise(0.06, 0.3, 0, 5000);
  },
  jackpot: () => {
    const seq = [523, 659, 784, 1047, 784, 1047, 1319, 1568];
    seq.forEach((f, i) => tone(f, 0.18, "square", 0.7, i * 0.09));
    seq.forEach((f, i) => tone(f * 2, 0.15, "triangle", 0.4, i * 0.09 + 0.04));
    noise(0.8, 0.3, 0.2, 9000);
  },
  frenzy: () => {
    [220, 277, 330, 440].forEach((f, i) => tone(f, 0.16, "sawtooth", 0.6, i * 0.07));
  },
  levelup: () => {
    [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, "triangle", 0.8, i * 0.08));
  },
  denied: () => tone(160, 0.12, "sawtooth", 0.6, 0, 120),
  card: () => {
    tone(520, 0.08, "triangle", 0.7);
    tone(780, 0.12, "triangle", 0.6, 0.07);
  },
  bomb: () => {
    noise(0.6, 1, 0, 700);
    tone(90, 0.5, "sawtooth", 0.9, 0, 40);
  },
  heal: () => {
    [660, 880, 1100].forEach((f, i) => tone(f, 0.15, "sine", 0.6, i * 0.08));
  },
  wave: () => {
    tone(196, 0.3, "sawtooth", 0.7, 0, 147);
    tone(294, 0.3, "sawtooth", 0.5, 0.15, 220);
  },
  gameover: () => {
    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.35, "sawtooth", 0.7, i * 0.22));
  },
};
