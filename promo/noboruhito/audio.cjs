// のぼるひと プロモの音（8bit 風）。120 BPM、映像の時間割に合わせて promo.wav を書き出す（48k ステレオ 16bit）。
// 時刻は promo.js の場面と同じ秒で書いてある。
const fs = require('fs');
const SR = 48000, DUR = 16, N = SR * DUR, TAU = Math.PI * 2;
const L = new Float32Array(N), R = new Float32Array(N);
const DL = new Float32Array(N), DR = new Float32Array(N); // ディレイへ送る分
let seed = 4321; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

function put(t0, len, fn, { gain = 1, pan = 0, send = 0 } = {}) {
  const s0 = Math.floor(t0 * SR), n = Math.floor(len * SR);
  const gl = gain * Math.cos((pan + 1) * Math.PI / 4), gr = gain * Math.sin((pan + 1) * Math.PI / 4);
  const st = {};
  for (let i = 0; i < n; i++) {
    const k = s0 + i; if (k < 0 || k >= N) continue;
    const v = fn(i / SR, st);
    L[k] += v * gl; R[k] += v * gr;
    if (send) { DL[k] += v * gl * send; DR[k] += v * gr * send; }
  }
}
const lp = (st, key, x, a) => (st[key] = (st[key] || 0) + a * (x - (st[key] || 0)));
const sq = (p, duty = .5) => ((p % 1) < duty ? 1 : -1);
const tri = p => 4 * Math.abs((p % 1) - .5) - 1;

// ── 楽器 ──
const kick = (t0, g = 1) => put(t0, .25, (t, st) => { st.p = (st.p || 0) + (50 + 160 * Math.exp(-t * 35)) / SR; return tri(st.p) * Math.exp(-t * 14); }, { gain: .9 * g });
const snare = (t0, g = 1) => put(t0, .16, (t, st) => { st.n = (t * SR % 3 < 1) ? rnd() * 2 - 1 : (st.n || 0); return st.n * Math.exp(-t * 22); }, { gain: .32 * g });
const hat = (t0, g = 1) => put(t0, .04, () => (rnd() * 2 - 1) * .8, { gain: .07 * g, pan: .3 });
const bass = (t0, len, m, g = 1) => put(t0, len, (t, st) => { st.p = (st.p || 0) + mtof(m) / SR; return tri(st.p) * Math.min(1, (len - t) * 80); }, { gain: .42 * g });
const lead = (t0, len, m, g = 1, duty = .25) => put(t0, len, (t, st) => {
  const vib = t > .12 ? 1 + .006 * Math.sin(TAU * 6 * t) : 1;
  st.p = (st.p || 0) + mtof(m) * vib / SR; return sq(st.p, duty) * Math.min(1, t * 400) * Math.min(1, (len - t) * 60) * (.75 + .25 * Math.exp(-t * 6));
}, { gain: .1 * g, pan: -.1, send: .35 });
const arp = (t0, len, m, g = 1) => put(t0, len, (t, st) => { st.p = (st.p || 0) + mtof(m) / SR; return sq(st.p, .5) * Math.exp(-t * 18); }, { gain: .045 * g, pan: .35, send: .2 });
const sweep = (t0, len, f0, f1, g = 1, duty = .5, pan = 0) => put(t0, len, (t, st) => { const x = t / len; st.p = (st.p || 0) + f0 * Math.pow(f1 / f0, x) / SR; return sq(st.p, duty) * (1 - x * .7); }, { gain: .12 * g, pan, send: .2 });
const blip = (t0, m, g = 1, pan = 0, len = .07) => put(t0, len, (t, st) => { st.p = (st.p || 0) + mtof(m) / SR; return sq(st.p, .25) * Math.min(1, (len - t) * 200); }, { gain: .09 * g, pan, send: .25 });
const thud = (t0, g = 1) => put(t0, .2, (t, st) => { st.p = (st.p || 0) + (90 * Math.exp(-t * 12) + 40) / SR; return tri(st.p) * Math.exp(-t * 18) + (rnd() - .5) * Math.exp(-t * 60) * .6; }, { gain: .7 * g });
const noise = (t0, len, g = 1, cut = .3, pan = 0, shape = x => Math.sin(Math.PI * x)) => put(t0, len, (t, st) => lp(st, 'f', rnd() * 2 - 1, cut) * shape(t / len), { gain: .3 * g, pan });
const boing = (t0, len = .5, g = 1) => put(t0, len, (t, st) => {
  const x = t / len, f = 180 * Math.pow(4, x) * (1 + .25 * Math.sin(TAU * 18 * t) * (1 - x));
  st.p = (st.p || 0) + f / SR; return sq(st.p, .5) * (1 - x);
}, { gain: .14 * g, send: .3 });
const coin = (t0, g = 1, pan = 0) => { blip(t0, 83, g * 1.1, pan, .06); blip(t0 + .06, 88, g * 1.1, pan, .22); };

// ── 音楽 ──
const B = .5;
// 0–2 HOOK: 打ち上がりのあいだ、上がっていくアルペジオ
boing(.12, .55, 1.4); noise(.3, 1.3, .55, .15, 0, x => Math.sin(Math.PI * x) ** 2);
for (let i = 0; i < 28; i++) blip(.32 + i * .045, 60 + Math.floor(i * .9) + [0, 4, 7][i % 3], .55, (i % 2 ? .3 : -.3), .04);
thud(1.75, 1.2); kick(1.75, .8); snare(1.75, .5);
[72, 76, 79, 84].forEach((m, i) => lead(1.75 + i * .06, .2, m, .8, .5));
// 2–13 本編
const prog = [ // [開始, 長さ, 根音, 和音, メロディ（8 分音符、0 は休み）]
  [2, 2, 36, [60, 64, 67], [72, 0, 76, 0, 79, 76, 74, 72]],
  [4, 2, 33, [57, 60, 64], [69, 0, 72, 0, 76, 74, 72, 69]],
  [6, 2, 29, [53, 57, 60], [65, 69, 72, 74, 77, 0, 76, 74]],
  [8, 2, 31, [55, 59, 62], [74, 0, 71, 74, 79, 0, 77, 74]],
  [10, 2, 36, [60, 64, 67], [76, 79, 84, 79, 76, 72, 74, 76]],
  [12, 1, 31, [55, 59, 62], [79, 77, 76, 74]],
];
for (const [t0, len, root, ch, mel] of prog) {
  for (let b = 0; b < len / B; b++) {
    const tb = t0 + b * B;
    kick(tb, b % 2 ? .7 : 1); if (b % 2) snare(tb);
    hat(tb + .25); hat(tb + .125, .5); hat(tb + .375, .5);
    bass(tb, .22, root + 12); bass(tb + .25, .2, root + (b % 2 ? 19 : 24));
    for (let s = 0; s < 4; s++) arp(tb + s * .125, .12, ch[(b * 4 + s) % 3] + 12);
  }
  mel.forEach((m, i) => {
    if (!m) return;
    let l = .25; for (let j = i + 1; j < mel.length && !mel[j]; j++) l += .25;
    lead(t0 + i * .25, l - .02, m);
  });
}
// 13–16 タイトル: ジングルと最後の和音
[[13.1, 67], [13.17, 72], [13.24, 76], [13.31, 79]].forEach(([t, m]) => lead(t, .08, m, .9, .5));
lead(13.38, .25, 84, 1, .5);
kick(13.65); snare(13.65, .7); bass(13.65, 2.2, 36);
[60, 64, 67, 72].forEach((m, i) => put(13.65, 2.3, (t, st) => { st.p = (st.p || 0) + mtof(m) / SR; return sq(st.p, .5) * Math.exp(-t * 1.3) * Math.min(1, (2.3 - t) * 3); }, { gain: .035, pan: -.45 + i * .3, send: .4 }));
lead(13.65, 1.2, 79, .9, .5); lead(14.9, .9, 84, .7, .5);

// ── 効果音 ──
// HOW TO
for (const t of [2.55, 3.17]) { blip(t - .02, 96, .6, 0, .03); sweep(t, .16, 300, 900, 1.1); }
put(3.75, .4, (t, st) => { const x = t / .4; st.p = (st.p || 0) + (200 + 500 * x) / SR; return sq(st.p, .5) * (.4 + .6 * x) * (.7 + .3 * Math.sin(TAU * 30 * t)); }, { gain: .08 });
sweep(4.15, .32, 200, 1400, 1.4); noise(4.15, .4, .4, .3);
for (const t of [2.97, 3.57, 4.78]) thud(t, .8);
for (const t of [2.08, 3.62]) { thud(t, .5); blip(t + .05, 84, .6); blip(t + .1, 91, .6); }
// ワイプ（下から上へ、ドットがはじける）
for (const t0 of [4.86, 7.86, 12.86]) for (let i = 0; i < 8; i++) blip(t0 + i * .035, 72 + i * 3, .45, (i % 2 ? .4 : -.4), .035);
// FLOORS
thud(5.08, .6); blip(5.12, 79, .7); blip(5.18, 86, .7);
for (let i = 0; i < 6; i++) noise(5.25 + i * .085, .07, .55, .12, -.2);                // 砂のザッザッ
for (const t of [5.75, 6.5, 7.25]) noise(t, .22, .55, .5, 0, x => (1 - x) * Math.sin(Math.PI * Math.min(1, x * 4)));
put(5.97, .18, (t, st) => { st.p = (st.p || 0) + (220 - 600 * t) / SR; return sq(st.p, .5) * (1 - t / .18); }, { gain: .1 });  // ばねが縮む
boing(6.15, .45, 1.3);
put(6.72, .5, (t, st) => { const x = t / .5; st.p = (st.p || 0) + (1200 + 1400 * x) / SR; return Math.sin(TAU * st.p) * Math.sin(Math.PI * x) * (.6 + .4 * Math.sin(TAU * 40 * t)); }, { gain: .09, send: .5 }); // ツルーン
for (let i = 0; i < 4; i++) blip(7.45 + i * .0625 * 2, 84, .55, 0, .05);           // 警告の点滅
noise(7.7, .5, 1.1, .2, 0, x => Math.exp(-x * 4)); for (let i = 0; i < 4; i++) thud(7.72 + i * .07, .35);
// REAL PLAY
noise(8.0, .4, .5, .4, 0, x => Math.sin(Math.PI * x)); thud(8.35, .6);
for (let i = 0; i < 7; i++) blip(8.08 + i * .045, 76 + [0, 2, 4, 7, 9, 12, 14][i], .35, 0, .04);
noise(10.25, .35, .5, .4, 0, x => Math.sin(Math.PI * x));
// KISEKAE
for (let i = 0; i < 12; i++) coin(10.82 + i * .07, .5, (i % 4 - 1.5) * .3);
for (let i = 0; i < 9; i++) coin(10.6 + i * .26 + rnd() * .1, .25, rnd() - .5);
thud(11.98, 1.1); kick(11.98, .6); blip(12.02, 88, .7); blip(12.08, 95, .7);
// END
for (let i = 0; i < 5; i++) thud(13.0 + .1 + i * .07 + .22, .45);
blip(13.6, 84, .6); blip(13.66, 91, .6);
for (let i = 0; i < 2; i++) { blip(14.1 + i * .1, 79 + i * 5, .5); }
coin(14.55, .6);

// ── ディレイ（3 連符 1 つぶん）とマスター ──
const D = Math.round(SR * B * 2 / 3);
for (let n = D; n < N; n++) { DL[n] += DR[n - D] * .35; DR[n] += DL[n - D] * .35; }
const buf = Buffer.alloc(44 + N * 4);
let peak = 0; const mL = new Float32Array(N), mR = new Float32Array(N);
for (let n = 0; n < N; n++) {
  const fade = Math.min(1, n / (SR * .005)) * Math.min(1, (N - n) / (SR * .4));
  const dl = n >= D ? DL[n - D] : 0, dr = n >= D ? DR[n - D] : 0;
  mL[n] = Math.tanh((L[n] + dl * .5) * 1.1) * fade; mR[n] = Math.tanh((R[n] + dr * .5) * 1.1) * fade;
  peak = Math.max(peak, Math.abs(mL[n]), Math.abs(mR[n]));
}
const norm = .89 / peak;
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28);
buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let n = 0; n < N; n++) { buf.writeInt16LE(Math.round(mL[n] * norm * 32767), 44 + n * 4); buf.writeInt16LE(Math.round(mR[n] * norm * 32767), 46 + n * 4); }
fs.writeFileSync(__dirname + '/promo.wav', buf);
console.log('peak', peak.toFixed(3), 'norm', norm.toFixed(3));
