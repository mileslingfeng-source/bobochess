/**
 * Generates 12 original, studio-layered CC0 combat SFX (.wav, 22050 Hz 16-bit PCM)
 * for BoboChess (《星穹弈境》) — 100% original founder-owned audio, zero third-party IP.
 */
import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve('public/assets/sfx');
fs.mkdirSync(OUT_DIR, { recursive: true });

const SR = 22050;

function writeWav(filePath, samples) {
  const numSamples = samples.length;
  const buf = Buffer.alloc(44 + numSamples * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + numSamples * 2, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(numSamples * 2, 40);

  let peak = 0.001;
  for (let i = 0; i < numSamples; i++) {
    const a = Math.abs(samples[i]);
    if (a > peak) peak = a;
  }
  const scale = Math.min(1, 0.92 / peak);
  for (let i = 0; i < numSamples; i++) {
    const v = Math.max(-1, Math.min(1, samples[i] * scale));
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  fs.writeFileSync(filePath, buf);
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s / 0xffffffff) * 2 - 1;
  };
}

function synth(durationSec, fn) {
  const len = Math.floor(SR * durationSec);
  const out = new Float32Array(len);
  const rand = makeRng(Math.floor(durationSec * 99991));
  let lp = 0;
  let hp = 0;
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const n = rand();
    lp = lp * 0.85 + n * 0.15;
    hp = 0.85 * (hp + n - prev);
    prev = n;
    out[i] = fn(t, durationSec, n, lp, hp);
  }
  return out;
}

const specs = {
  // 1. Heavy sword cleave (low impact + metallic edge)
  heavy_cleave: () =>
    synth(0.42, (t, d, n, lp, hp) => {
      const env = Math.exp(-t * 9.5);
      const body = Math.sin(2 * Math.PI * (195 - t * 240) * t) * Math.exp(-t * 11) * 0.7;
      const metal = Math.sin(2 * Math.PI * (920 + Math.sin(t * 90) * 140) * t) * Math.exp(-t * 16) * 0.35;
      const whoosh = hp * Math.exp(-t * 12) * 0.55;
      return (body + metal + whoosh) * env;
    }),

  // 2. Crisp katana/blade slash
  blade_slash: () =>
    synth(0.36, (t, d, n, lp, hp) => {
      const sweep = Math.sin(2 * Math.PI * (1680 * Math.exp(-t * 5.5) + 320) * t) * Math.exp(-t * 14) * 0.55;
      const hiss = hp * Math.sin(Math.PI * Math.min(1, t / 0.18)) * Math.exp(-t * 10) * 0.65;
      const punch = Math.sin(2 * Math.PI * (140 - t * 180) * t) * Math.exp(-t * 22) * 0.45;
      return sweep + hiss + punch;
    }),

  // 3. Critical wind-blade strike (sharp metallic ring + resonant sub)
  wind_strike: () =>
    synth(0.48, (t, d, n, lp, hp) => {
      const ring = (Math.sin(2 * Math.PI * 1420 * t) + 0.5 * Math.sin(2 * Math.PI * 2130 * t)) * Math.exp(-t * 9.5) * 0.42;
      const sub = Math.sin(2 * Math.PI * (170 * Math.exp(-t * 4) + 52) * t) * Math.exp(-t * 8) * 0.65;
      const air = hp * Math.exp(-t * 9) * 0.48;
      return ring + sub + air;
    }),

  // 4. Heavy titan weapon smash
  titan_smash: () =>
    synth(0.54, (t, d, n, lp, hp) => {
      const sub = Math.sin(2 * Math.PI * (125 * Math.exp(-t * 4.5) + 38) * t) * Math.exp(-t * 6.5) * 0.85;
      const crunch = lp * Math.exp(-t * 7.5) * 0.65;
      const clang = Math.sin(2 * Math.PI * 640 * t) * Math.exp(-t * 15) * 0.3;
      return sub + crunch + clang;
    }),

  // 5. Bow twang + arrow whistle
  arrow_shot: () =>
    synth(0.34, (t, d, n, lp, hp) => {
      const twang = Math.sin(2 * Math.PI * (310 + 180 * Math.exp(-t * 25)) * t) * Math.exp(-t * 16) * 0.55;
      const whistle = Math.sin(2 * Math.PI * (1950 - t * 2400) * t) * Math.exp(-t * 14) * 0.35;
      const air = hp * Math.exp(-t * 18) * 0.45;
      return twang + whistle + air;
    }),

  // 6. Crystalline frost arrow / ice impact
  frost_arrow: () =>
    synth(0.55, (t, d, n, lp, hp) => {
      const c1 = Math.sin(2 * Math.PI * 1760 * t) * Math.exp(-t * 9);
      const c2 = Math.sin(2 * Math.PI * 2637 * t) * Math.exp(-t * 11);
      const c3 = Math.sin(2 * Math.PI * 3520 * t) * Math.exp(-t * 14);
      const shatter = hp * Math.exp(-t * 12) * 0.42;
      return (c1 * 0.45 + c2 * 0.35 + c3 * 0.25) + shatter;
    }),

  // 7. Arcane orb cast
  arcane_cast: () =>
    synth(0.42, (t, d, n, lp, hp) => {
      const f = 460 + 520 * Math.exp(-t * 6) + Math.sin(t * 45) * 35;
      const orb = Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 7.5) * 0.55;
      const shimmer = Math.sin(2 * Math.PI * (f * 2.01) * t) * Math.exp(-t * 9) * 0.28;
      const sparkle = hp * Math.exp(-t * 14) * 0.22;
      return orb + shimmer + sparkle;
    }),

  // 8. Starlight radiant beam
  starlight_beam: () =>
    synth(0.5, (t, d, n, lp, hp) => {
      const chord =
        Math.sin(2 * Math.PI * 523.25 * t) * 0.35 +
        Math.sin(2 * Math.PI * 783.99 * t) * 0.3 +
        Math.sin(2 * Math.PI * 1046.5 * t) * 0.28 +
        Math.sin(2 * Math.PI * 1567.98 * t) * 0.18;
      const env = Math.min(1, t / 0.03) * Math.exp(-t * 5.2);
      const flare = hp * Math.exp(-t * 9) * 0.25;
      return chord * env + flare;
    }),

  // 9. Shadow assassin dash / mark detonate
  shadow_dash: () =>
    synth(0.62, (t, d, n, lp, hp) => {
      const whoosh = hp * Math.exp(-t * 7) * 0.5;
      const dark = Math.sin(2 * Math.PI * (420 * Math.exp(-t * 4.2) + 65) * t) * Math.exp(-t * 6) * 0.6;
      const edge = Math.sin(2 * Math.PI * (1240 - t * 900) * t) * Math.exp(-t * 11) * 0.35;
      return whoosh + dark + edge;
    }),

  // 10. Earth shatter heavy slam
  earth_shatter: () =>
    synth(0.75, (t, d, n, lp, hp) => {
      const quake = Math.sin(2 * Math.PI * (96 * Math.exp(-t * 3.8) + 28) * t) * Math.exp(-t * 4.2) * 0.9;
      const rumble = lp * Math.exp(-t * 4.5) * 0.85;
      const crack = hp * Math.exp(-t * 18) * 0.55;
      return quake + rumble + crack;
    }),

  // 11. Hero takedown / kill chime (rewarding celestial triad)
  takedown_chime: () =>
    synth(0.55, (t, d, n, lp, hp) => {
      const n1 = Math.sin(2 * Math.PI * 659.25 * t) * Math.exp(-t * 7.5);
      const n2 = t > 0.06 ? Math.sin(2 * Math.PI * 987.77 * (t - 0.06)) * Math.exp(-(t - 0.06) * 6.5) : 0;
      const n3 = t > 0.12 ? Math.sin(2 * Math.PI * 1318.5 * (t - 0.12)) * Math.exp(-(t - 0.12) * 5.5) : 0;
      const pop = Math.sin(2 * Math.PI * 180 * t) * Math.exp(-t * 24) * 0.4;
      return (n1 * 0.45 + n2 * 0.45 + n3 * 0.5) + pop;
    }),

  // 12. Abyssal tidal eruption (deep water swell + massive splash)
  abyssal_surge: () =>
    synth(1.05, (t, d, n, lp, hp) => {
      const swell = Math.sin(2 * Math.PI * (110 * Math.exp(-t * 2.1) + 34) * t) * Math.exp(-t * 2.6) * 0.78;
      const spray = hp * Math.min(1, t / 0.08) * Math.exp(-t * 3.4) * 0.55;
      const surf = lp * Math.exp(-t * 2.8) * 0.65;
      return swell + spray + surf;
    }),
};

for (const [name, gen] of Object.entries(specs)) {
  const outPath = path.join(OUT_DIR, `${name}.wav`);
  writeWav(outPath, gen());
  const head = fs.readFileSync(outPath).subarray(0, 4).toString('ascii');
  if (head !== 'RIFF') throw new Error(`Invalid WAV header for ${name}`);
  console.log(`[OK] ${name}.wav (${fs.statSync(outPath).size} bytes, header=${head})`);
}
