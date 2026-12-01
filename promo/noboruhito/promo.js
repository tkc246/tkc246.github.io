'use strict';
// ───────────────────────── のぼるひと SNS プロモーション（縦型 16 秒） ─────────────────────────
// 1080x1920 / 60fps。render(t) は時間だけで決まる（同じ入力から毎回同じ動画）。
// 絵はゲームのスクショから切り抜いた src/*.png（extract.py）と、実機の画面録画 src/play.mp4 のコマ（play/）を使う。
//
//  0.0– 2.0  HOOK     はねる床で一気に打ち上がる。「どこまで のぼれる？」
//  2.0– 5.0  HOW TO   タップでジャンプ／長押しでもっと高く
//  5.0– 8.0  FLOORS   砂・はねる・氷・崩れる の 4 つの床（0.75 秒ずつ）
//  8.0–10.5  REAL     実機のプレイ画面。「シンプルなのに やめられない！」
// 10.5–13.0  KISEKAE  コインを集めて きせかえ！ 全30体
// 13.0–16.0  END      タイトル画面。ロゴ・アイコン・App Store / Google Play で配信中
//
// SNS の UI（上のタブ、右のボタン列、下のキャプション）にかからないよう、文字は x 80–1000 / y 250–1480 に置く。
const W = 1080, H = 1920, FPS = 60, DUR = 16, TAU = Math.PI * 2, CX = W / 2;
const cv = document.getElementById('c'), out = cv.getContext('2d');
const mk = (w = W, h = H) => { const k = document.createElement('canvas'); k.width = w; k.height = h; return k; };
const bufA = mk(), A = bufA.getContext('2d');
const bufB = mk(), B = bufB.getContext('2d');

const COL = {
  ink: '#3a2414', paper: '#ebe3d1', paperInk: '#4a3423', wood: '#9a7450', woodDark: '#6a4b2f', woodHi: '#b8916a',
  coin: '#ffd23f', tower: '#cd8060', towerEdge: '#7a3f3f', towerHi: '#f0a868', white: '#ffffff', yellow: '#ffd54a',
};
const FT = { maru: '"Zen Maru Gothic", sans-serif', dot: '"DotGothic16", monospace' };

// ───────── math ─────────
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const P = (t, a, b) => clamp((t - a) / (b - a));
const E = {
  outCubic: t => 1 - Math.pow(1 - t, 3), inCubic: t => t * t * t, inQuad: t => t * t, outQuad: t => 1 - (1 - t) * (1 - t),
  outQuart: t => 1 - Math.pow(1 - t, 4), inOutCubic: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2, outExpo: t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t),
  outBack: (t, s = 1.70158) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2),
  inBack: (t, s = 1.70158) => (s + 1) * t * t * t - s * t * t,
};
function rng(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const h2 = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

// ───────── assets ─────────
const IMG = {};
const PLAY = [];
const loadImg = (k, src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => { IMG[k] = i; res(); }; i.onerror = () => rej(src); i.src = src; });
const CHARS = ['explorer', 'ninja', 'capgirl', 'boy', 'headphone', 'sumo', 'wizard', 'princess', 'astronaut', 'dino', 'cat', 'robot', 'viking', 'pirate'];
const PLAY_N = 78;

// ───────── text & UI helpers ─────────
function setFont(c, w, s, f, ls = 0) { c.font = `${w} ${s}px ${f}`; c.letterSpacing = ls + 'px'; }
// 白文字＋こげ茶のふち＋真下の影（ゲームの UI に寄せた）
function txt(c, s, x, y, size, o = {}) {
  const { fill = COL.white, stroke = COL.ink, sw = size * .17, font = FT.maru, weight = 900, shadow = true, align = 'center', ls = 0 } = o;
  setFont(c, weight, size, font, ls); c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
  if (shadow) { c.lineWidth = sw; c.strokeStyle = stroke; c.fillStyle = stroke; c.strokeText(s, x, y + size * .08); c.fillText(s, x, y + size * .08); }
  if (sw > 0) { c.lineWidth = sw; c.strokeStyle = stroke; c.strokeText(s, x, y); }
  c.fillStyle = fill; c.fillText(s, x, y);
}
// 1 文字ずつ弾んで出る見出し
function bounceText(c, s, x, y, size, t0, t, o = {}) {
  const { gap = .045, fill, stroke, ls = 0, font = FT.maru } = o;
  setFont(c, 900, size, font, ls);
  const chars = [...s], ws = chars.map(ch => c.measureText(ch).width + ls), tw = ws.reduce((a, b) => a + b, 0) - ls;
  let cx = x - tw / 2;
  chars.forEach((ch, i) => {
    const p = P(t, t0 + i * gap, t0 + i * gap + .32);
    if (p > 0) {
      const s1 = E.outBack(p, 2.6), yy = y - (1 - E.outCubic(p)) * size * .55;
      c.save(); c.translate(cx + ws[i] / 2, yy); c.scale(s1, s1); c.globalAlpha *= clamp(p * 3);
      txt(c, ch, 0, 0, size, { fill, stroke, font }); c.restore();
    }
    cx += ws[i];
  });
}
// ゲームの「紙」パネル（ふちが少しガタガタ）
function paper(c, x, y, w, h, seed = 1, alpha = .94) {
  const r = rng(seed), pts = [];
  const step = 22;
  for (let k = 0; k <= w; k += step) pts.push([x + k, y + (r() < .3 ? r() * 6 : 0)]);
  for (let k = 0; k <= h; k += step) pts.push([x + w - (r() < .3 ? r() * 6 : 0), y + k]);
  for (let k = w; k >= 0; k -= step) pts.push([x + k, y + h - (r() < .3 ? r() * 6 : 0)]);
  for (let k = h; k >= 0; k -= step) pts.push([x + (r() < .3 ? r() * 6 : 0), y + k]);
  c.save();
  c.fillStyle = 'rgba(40,24,12,.35)'; c.beginPath(); pts.forEach(([a, b], i) => i ? c.lineTo(a, b + 10) : c.moveTo(a, b + 10)); c.fill();
  c.globalAlpha *= alpha; c.fillStyle = COL.paper; c.beginPath(); pts.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.fill();
  c.restore();
}
function woodBox(c, x, y, w, h, o = {}) {
  const { fill = COL.wood, edge = COL.woodDark } = o;
  c.fillStyle = 'rgba(30,18,8,.4)'; c.fillRect(x, y + 8, w, h);
  c.fillStyle = edge; c.fillRect(x, y, w, h);
  c.fillStyle = fill; c.fillRect(x + 5, y + 5, w - 10, h - 10);
  c.fillStyle = COL.woodHi; c.fillRect(x + 5, y + 5, w - 10, 4);
  c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x + 5, y + h - 9, w - 10, 4);
}
function sprite(c, img, x, y, h, o = {}) {      // (x, y) = 足もとの中心
  const { sx = 1, sy = 1, rot = 0, alpha = 1, flip = false } = o;
  const w = img.width / img.height * h;
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(sx * (flip ? -1 : 1), sy); c.globalAlpha *= alpha;
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.drawImage(img, -w / 2, -h, w, h); c.restore();
}
function coin(c, x, y, s, spin = 0) {
  const k = Math.abs(Math.cos(spin)); if (k < .08) return;
  c.save(); c.translate(x, y); c.scale(k, 1); c.drawImage(IMG.coin, -s / 2, -s / 2 * IMG.coin.height / IMG.coin.width, s, s * IMG.coin.height / IMG.coin.width); c.restore();
}
const APPLE = new Path2D('M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.1 1-4 2.4-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8 1.5 0 1.9.8 3.2.8 1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8 0 0-2.5-1-2.5-3.9zM14 5.5c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1.1.1 2.1-.6 2.8-1.4z');
const PLAYICON = new Path2D('M22.018 13.298l-3.919 2.218-3.515-3.493 3.543-3.521 3.891 2.202a1.49 1.49 0 0 1 0 2.594zM1.337.924a1.486 1.486 0 0 0-.112.568v21.017c0 .217.045.419.124.6l11.155-11.087L1.337.924zm12.207 10.065l3.258-3.238L3.45.195a1.466 1.466 0 0 0-.946-.179l11.04 10.973zm0 2.067l-11 10.933c.298.036.612-.016.906-.183l13.324-7.54-3.23-3.21z');

// ═════════════════════════ ゲームの世界（塔の中） ═════════════════════════
const GS = 1.1;                         // スクショ 1px → 画面 1.1px
const STEP = 118;                       // 1 段の高さ
const WALLW = 54 * GS, X0 = 66, X1 = 1014; // 塔の内側
const PW = 216 * GS;                    // 床の幅
const CHH = 128;                        // キャラの高さ
const FOCUS = 1250;                     // キャラの足もとが来る画面の高さ
const PLATS = (() => {
  const r = rng(7), a = [];
  for (let i = 0; i <= 220; i++) {
    let type = 'normal'; const q = r();
    if (q < .06) type = 'sand'; else if (q < .11) type = 'ice'; else if (q < .14) type = 'crumble'; else if (q < .17) type = 'spring';
    a.push({ i, y: i * STEP, x: X0 + 8 + r() * (X1 - X0 - PW - 16), type, coin: r() < .12 ? r() : -1 });
  }
  a[0].type = 'none';
  // 台本どおりに乗る床
  Object.assign(a[2], { type: 'spring', x: 120 }); Object.assign(a[1], { type: 'none' }); Object.assign(a[3], { type: 'none' });
  Object.assign(a[120], { type: 'normal', x: 210 }); Object.assign(a[121], { x: 700 }); Object.assign(a[119], { x: 640 });
  Object.assign(a[122], { type: 'normal', x: 470 }); Object.assign(a[123], { x: 150 });
  Object.assign(a[124], { type: 'normal', x: 690 }); Object.assign(a[125], { x: 240 }); Object.assign(a[126], { x: 560, type: 'normal' }); Object.assign(a[127], { x: 160, type: 'ice' });
  Object.assign(a[128], { type: 'normal', x: 560 }); Object.assign(a[129], { x: 180 }); Object.assign(a[130], { x: 700, type: 'sand' });
  return a;
})();
const SPRING_TOP = 2 * STEP + 44 * GS;
// キャラの台本（x と 足もとの y）
const JUMPS = [ // [跳ぶ時刻, 着く時刻, x0, x1, y0, y1, 頂点の高さ]
  [2.55, 2.97, 440, 600, 120 * STEP, 122 * STEP, 290],
  [3.17, 3.57, 640, 800, 122 * STEP, 124 * STEP, 290],
  [4.15, 4.78, 905, 760, 124 * STEP, 128 * STEP, 640],
];
const WALKS = [ // [t0, t1, x0, x1]
  [1.75, 2.55, 300, 440], [2.97, 3.17, 600, 640], [3.57, 4.15, 800, 905], [4.78, 6, 760, 640],
];
function charState(t) {
  // HOOK: はねる床で打ち上がって 120 段へ
  const y0 = SPRING_TOP, yL = 120 * STEP;
  if (t < .3) return { x: 120 + PW / 2, y: y0 - (t > .12 ? 14 * Math.sin(P(t, .12, .3) * Math.PI) : 0), sx: 1 + .1 * Math.sin(P(t, .12, .3) * Math.PI), sy: 1 - .16 * Math.sin(P(t, .12, .3) * Math.PI), air: false };
  if (t < 1.75) {
    const x = lerp(120 + PW / 2, 300, E.inOutSine(P(t, .3, 1.75)));
    let y;
    if (t < 1.55) y = lerp(y0, yL + 170, E.outQuart(P(t, .3, 1.55)));
    else y = lerp(yL + 170, yL, E.inQuad(P(t, 1.55, 1.75)));
    const v = t < 1.2 ? 1.25 : 1.05;
    return { x, y, sx: 2 - v, sy: v, air: true, rot: (t < 1.55 ? .06 : 0) * Math.sin(t * 9) };
  }
  for (const [ta, tb, xa, xb, ya, yb, hgt] of JUMPS) {
    if (t >= ta && t < tb) {
      const p = (t - ta) / (tb - ta);
      // 放物線: 頂点の高さ hgt（ya 基準）を通って yb へ
      const apex = Math.max(ya, yb) + hgt * (yb > ya ? .45 : 1);
      const y = p < .62 ? lerp(ya, apex, E.outQuad(p / .62)) : lerp(apex, yb, E.inQuad((p - .62) / .38));
      const st = p < .2 ? 1.18 : 1.04;
      return { x: lerp(xa, xb, p), y, sx: 2 - st, sy: st, air: true, rot: (xb - xa) / 1600 };
    }
  }
  for (const [ta, tb, xa, xb] of WALKS) {
    if (t >= ta && t < tb) {
      const ys = [[1.75, yL], [2.97, 122 * STEP], [3.57, 124 * STEP], [4.78, 128 * STEP]].find(e => e[0] === ta)[1];
      const land = P(t, ta, ta + .16), sq = land < 1 ? Math.sin(land * Math.PI) : 0;
      const hold = t >= 3.75 && t < 4.15 ? P(t, 3.75, 4.15) : 0; // 長押しでかがむ
      const sy = 1 - .2 * sq - .14 * E.outQuad(hold) + .03 * Math.sin(t * 26) * (1 - hold);
      return { x: lerp(xa, xb, P(t, ta, tb)), y: ys, sx: 2 - sy, sy, air: false };
    }
  }
  return { x: 640, y: 128 * STEP, sx: 1, sy: 1, air: false };
}
function camY(t) { // キャラの高さを少し遅れて追う
  let s = 0, n = 8; for (let k = 0; k < n; k++) s += charState(Math.max(0, t - k * .02)).y; return s / n;
}
const scoreAt = t => {
  if (t < .3) return 2;
  if (t < 1.75) return Math.min(120, Math.floor(charState(t).y / STEP));
  return t < 2.97 ? 120 : t < 3.57 ? 122 : t < 4.78 ? 124 : 128;
};

function skyGrad(c, y0 = 0, h = H) {
  const g = c.createLinearGradient(0, y0, 0, y0 + h);
  [[0, '#080d18'], [.15, '#1d3554'], [.33, '#4479ac'], [.5, '#65a2d8'], [.67, '#78b3e0'], [.85, '#8bc3e8'], [1, '#8bc3e8']].forEach(([o, col]) => g.addColorStop(o, col));
  return g;
}
function drawTower(c, cam, t) {
  const sy = wy => FOCUS - (wy - cam);
  // 空（塔のすきまから見える）
  c.fillStyle = '#5d8fd6'; c.fillRect(0, 0, W, H);
  // 石の壁: 横方向のグラデ + 点々
  const g = c.createLinearGradient(X0, 0, X1, 0);
  g.addColorStop(0, '#6f768b'); g.addColorStop(.18, '#80869e'); g.addColorStop(.5, '#9199b5'); g.addColorStop(.82, '#80869e'); g.addColorStop(1, '#6f768b');
  c.fillStyle = g; c.fillRect(X0, 0, X1 - X0, H);
  const CELL = 40, top = cam + FOCUS, j0 = Math.floor((top - H) / CELL) - 1, j1 = Math.ceil(top / CELL) + 1;
  for (let j = j0; j <= j1; j++) {
    for (let i = 0; i < (X1 - X0) / CELL; i++) {
      const h = h2(i, j); if (h > .42) continue;
      const x = X0 + i * CELL + h2(j, i) * 26, y = sy(j * CELL) + h2(i + 9, j) * 26;
      c.fillStyle = h < .3 ? 'rgba(62,66,86,.55)' : 'rgba(190,196,220,.35)'; c.fillRect(Math.round(x), Math.round(y), 7, 7);
    }
  }
  // レンガの柱（スクショの柱を縦にくり返す。54px 周期）
  const tileH = 540 * GS, off = ((cam % tileH) + tileH) % tileH;
  for (let y = -tileH + off - (tileH - FOCUS % tileH); y < H + tileH; y += tileH) {
    c.drawImage(IMG.wall_left, 0, 0, 54, 540, X0 - WALLW, y, WALLW, tileH);
    c.save(); c.translate(X1 + WALLW, y); c.scale(-1, 1); c.drawImage(IMG.wall_left, 0, 0, 54, 540, 0, 0, WALLW, tileH); c.restore();
  }
  c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(X0, 0, 10, H); c.fillRect(X1 - 10, 0, 10, H);
  // 地面
  const gy = sy(0);
  if (gy < H + 10) c.drawImage(IMG.ground, 0, 0, 1206, 335, (W - 1206 * GS) / 2, gy - 6, 1206 * GS, 335 * GS);
  // 床
  for (const p of PLATS) {
    const y = sy(p.y); if (y < -200 || y > H + 100 || p.type === 'none') continue;
    drawPlat(c, p.type, p.x, y, t, p.i === 2);
    if (p.coin >= 0) coin(c, p.x + PW * (.2 + p.coin * .6), y - 70, 54, t * 5 + p.i);
  }
}
function drawPlat(c, type, x, y, t, isLaunch = false, s = GS) {     // (x, y) = 床の左上（乗る面）
  const im = IMG['pf_' + type], w = im.width * s, h = im.height * s, extra = (im.height - 56) * s;
  if (type === 'spring' && isLaunch) {
    const sq = 1 - .3 * Math.sin(P(t, .12, .3) * Math.PI) + (t > .3 && t < .5 ? .25 * Math.sin(P(t, .3, .5) * Math.PI) : 0);
    c.drawImage(im, 0, 0, im.width, 44, x, y - extra * sq, w, extra * sq + 1);
    c.drawImage(im, 0, 44, im.width, im.height - 44, x, y, w, h - extra);
    return;
  }
  c.drawImage(im, x, y - extra, w, h);
}
function drawHUD(c, score, coins, alpha = 1) {
  c.save(); c.globalAlpha *= alpha;
  c.fillStyle = 'rgba(30,32,48,.55)'; c.fillRect(X0, 170, X1 - X0, 108);
  txt(c, `スコア: ${score}段`, X0 + 34, 226, 54, { font: FT.dot, weight: 400, align: 'left', sw: 9, shadow: false, stroke: 'rgba(30,20,10,.6)' });
  coin(c, X1 - 300, 224, 56, 0);
  txt(c, `× ${coins}枚`, X1 - 262, 226, 54, { font: FT.dot, weight: 400, align: 'left', sw: 9, shadow: false, stroke: 'rgba(30,20,10,.6)' });
  c.restore();
}
// 速度線
function speedLines(c, k, t) {
  if (k <= 0) return;
  for (let i = 0; i < 26; i++) {
    const x = X0 + h2(i, 3) * (X1 - X0), len = 160 + h2(i, 5) * 360, sp = 2600 + h2(i, 7) * 1800;
    const y = ((h2(i, 1) * H * 1.6 + t * sp) % (H * 1.6)) - 300;
    c.fillStyle = `rgba(255,255,255,${.5 * k * (.4 + h2(i, 2) * .6)})`; c.fillRect(Math.round(x), y, 6, len);
  }
}

// ─── タップの表示
function tapMark(c, x, y, t, taps, holds) {
  let show = 0;
  for (const tt of taps) { const p = P(t, tt - .12, tt + .5); if (p > 0 && p < 1) show = 1; }
  for (const [a, b] of holds) if (t > a - .12 && t < b + .35) show = 1;
  if (!show) return;
  c.save();
  for (const tt of taps) {
    const p = P(t, tt, tt + .45); if (p <= 0 || p >= 1) continue;
    c.strokeStyle = `rgba(255,255,255,${1 - p})`; c.lineWidth = 10 * (1 - p) + 2;
    c.beginPath(); c.arc(x, y, 60 + 110 * E.outCubic(p), 0, TAU); c.stroke();
  }
  let press = 0;
  for (const tt of taps) press = Math.max(press, 1 - Math.abs(t - tt) / .1);
  for (const [a, b] of holds) {
    if (t > a && t < b + .1) {
      press = 1;
      const p = P(t, a, b);
      c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 18; c.beginPath(); c.arc(x, y, 92, 0, TAU); c.stroke();
      c.strokeStyle = COL.yellow; c.lineWidth = 18; c.beginPath(); c.arc(x, y, 92, -Math.PI / 2, -Math.PI / 2 + TAU * p); c.stroke();
    }
    const q = P(t, b, b + .4);
    if (q > 0 && q < 1) { c.strokeStyle = `rgba(255,213,74,${1 - q})`; c.lineWidth = 14 * (1 - q) + 2; c.beginPath(); c.arc(x, y, 92 + 160 * E.outCubic(q), 0, TAU); c.stroke(); }
  }
  press = clamp(press);
  // 指さしの手（ドット絵）
  const HAND = ['....XX.......', '...XooX......', '...XooX......', '...XooXXX....', '...XooXooXX..', '.XXXooXooXoXX', 'XooXooooooooX',
    'XooXoooooooX.', '.XoooooooooX.', '..XoooooooX..', '..XooooooX...', '...XXXXXX....'];
  const ps = 10, hx = x - 5.5 * ps, hy = y - 4 * ps + press * 8;
  c.fillStyle = 'rgba(0,0,0,.3)';
  HAND.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') c.fillRect(hx + i * ps + 6, hy + j * ps + 10 - press * 6, ps, ps); }));
  HAND.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; c.fillStyle = ch === 'X' ? COL.ink : '#fff'; c.fillRect(hx + i * ps, hy + j * ps, ps, ps); }));
  c.restore();
}

// ═════════════════════════ 0–5s HOOK & HOW TO ═════════════════════════
function sGame(c, t) {
  const cam = camY(t);
  drawTower(c, cam, t);
  const ch = charState(t);
  // 打ち上がり中の速度線と残像
  const speed = t > .3 && t < 1.6 ? Math.sin(P(t, .3, 1.6) * Math.PI) : 0;
  speedLines(c, speed, t);
  const sy = wy => FOCUS - (wy - cam);
  if (ch.air && t < 1.75) for (let k = 4; k >= 1; k--) {
    const g = charState(t - k * .035);
    sprite(c, IMG.ch_explorer, g.x, sy(g.y), CHH, { alpha: .14 * (5 - k) * speed, sx: g.sx, sy: g.sy });
  }
  // 着地の土ぼこり
  for (const tl of [1.75, 2.97, 3.57, 4.78]) {
    const p = P(t, tl, tl + .4); if (p <= 0 || p >= 1) continue;
    const g = charState(tl + .01), y = sy(g.y);
    c.fillStyle = `rgba(255,240,210,${1 - p})`;
    for (let i = 0; i < 6; i++) { const side = i < 3 ? -1 : 1, d = (i % 3 + 1) * 26 * E.outCubic(p), s = 14 - p * 9;
      c.fillRect(g.x + side * (40 + d) - s / 2, y - 8 - (i % 3) * 10 * (1 - p), s, s); }
  }
  sprite(c, IMG.ch_explorer, ch.x, sy(ch.y), CHH, { sx: ch.sx, sy: ch.sy, rot: ch.rot || 0 });
  // 打ち上げの「ビヨーン」
  const bp = P(t, .28, .9);
  if (bp > 0 && bp < 1) {
    c.save(); c.translate(250, FOCUS - 120 - 160 * E.outCubic(bp)); c.rotate(-.12); c.globalAlpha = 1 - P(bp, .6, 1);
    const s = E.outBack(P(bp, 0, .3), 3); c.scale(s, s); txt(c, 'ビヨーン！', 0, 0, 84, { fill: COL.yellow }); c.restore();
  }
  drawHUD(c, scoreAt(t), 151 + (t > 3.3 ? 1 : 0));

  // ─ 見出し
  const hookOut = P(t, 1.82, 2.0);
  if (t < 2.0) {
    c.save(); c.globalAlpha = 1 - hookOut; c.translate(CX, 560); c.scale(1 - .2 * hookOut, 1 - .2 * hookOut); c.translate(-CX, -560);
    bounceText(c, 'どこまで', CX, 470, 140, .04, t);
    bounceText(c, 'のぼれる？', CX, 650, 180, .2, t, { fill: COL.yellow });
    c.restore();
  }
  // HOW TO の紙パネル
  const panel = (lines, t0, t1, seed) => {
    const pin = P(t, t0, t0 + .28), pout = P(t, t1 - .15, t1);
    if (pin <= 0 || pout >= 1) return;
    c.save(); c.translate(CX, 540); const s = E.outBack(pin, 2) * (1 - .15 * pout); c.scale(s, s); c.rotate(-.025 + .03 * (1 - pin)); c.globalAlpha = 1 - pout;
    paper(c, -430, -190, 860, 380, seed);
    lines.forEach(([str, sz, col, dy]) => txt(c, str, 0, dy, sz, { fill: col, stroke: COL.paperInk, sw: 0, shadow: false }));
    c.restore();
  };
  panel([['画面タップで', 92, COL.paperInk, -78], ['ジャンプ！', 150, '#c4462e', 70]], 2.08, 3.62, 11);
  panel([['長押しすると', 92, COL.paperInk, -78], ['もっと高く！', 140, '#c4462e', 70]], 3.62, 5.05, 12);
  tapMark(c, CX, 1520, t, [2.55, 3.17], [[3.75, 4.15]]);
  const lp = P(t, 3.8, 4.15);
  if (lp > 0 && t < 4.2) txt(c, 'ぐーっ…', CX, 1380, 64, { fill: COL.yellow });
}

// ═════════════════════════ 5–8s FLOORS ═════════════════════════
const FLOORS = [
  { type: 'sand', name: '砂の床', sub: '移動速度が遅くなる', fx: 'ノロノロ…' },
  { type: 'spring', name: 'はねる床', sub: 'ジャンプが高くなる', fx: 'ビヨーン！' },
  { type: 'ice', name: '氷の床', sub: '動きが速くなる', fx: 'ツルーン！' },
  { type: 'crumble', name: '崩れる床', sub: 'しばらくすると崩れる', fx: 'ガラガラ…' },
];
const FL0 = 5, FLD = .75;
function drawFloor(c, k, u, yoff) {
  const f = FLOORS[k], S = 3, im = IMG['pf_' + f.type];
  const pw = im.width * S, px = CX - pw / 2, py = 1080 + yoff; // 乗る面
  const ch = CHH * 2.1;
  c.save();
  // 床にスポット
  const g = c.createRadialGradient(CX, py, 40, CX, py, 600); g.addColorStop(0, 'rgba(255,240,200,.28)'); g.addColorStop(1, 'rgba(255,240,200,0)');
  c.fillStyle = g; c.fillRect(0, py - 600, W, 1200);
  const a = P(u, .2, .75); // 動きの進み
  if (f.type === 'sand') {
    drawPlat(c, 'sand', px, py, 0, false, S);
    const x = CX - 190 + 300 * a, bob = Math.abs(Math.sin(u * 9)) * 10;
    for (let i = 0; i < 8; i++) { const q = ((u * 2.2 + i / 8) % 1); c.fillStyle = `rgba(240,190,60,${1 - q})`; const s = 16 * (1 - q) + 4;
      c.fillRect(x - 70 - q * 90 + h2(i, k) * 30, py - 12 - q * 60 * h2(i, 2), s, s); }
    sprite(c, IMG.ch_explorer, x, py - bob * .3, ch, { sy: 1 - bob * .006, sx: 1 + bob * .004 });
  } else if (f.type === 'spring') {
    const comp = Math.sin(P(u, .22, .4) * Math.PI);
    const im2 = IMG.pf_spring, extra = (im2.height - 56) * S, sq = 1 - .45 * comp;
    c.drawImage(im2, 0, 0, im2.width, 44, px, py - extra * sq, pw, extra * sq + 1);
    c.drawImage(im2, 0, 44, im2.width, im2.height - 44, px, py, pw, (im2.height - 44) * S);
    const fly = P(u, .4, .75), y = py - extra * sq - 1100 * E.outCubic(fly);
    if (fly > 0) for (let i = 0; i < 9; i++) { c.fillStyle = `rgba(255,255,255,${.6 * (1 - fly)})`; c.fillRect(CX - 140 + i * 35, y + 60 + h2(i, 4) * 200, 7, 120 + h2(i, 8) * 200); }
    sprite(c, IMG.ch_explorer, CX + 20, y, ch, { sy: fly > 0 ? 1.18 : 1 - .2 * comp, sx: fly > 0 ? .88 : 1 + .14 * comp });
  } else if (f.type === 'ice') {
    drawPlat(c, 'ice', px, py, 0, false, S);
    const x = CX - 280 + 560 * E.inOutSine(a);
    for (let k2 = 5; k2 >= 1; k2--) { const xx = CX - 280 + 560 * E.inOutSine(P(u - k2 * .025, .2, .75)); sprite(c, IMG.ch_explorer, xx, py, ch, { alpha: .1 * (6 - k2) * (a > 0 && a < 1 ? 1 : 0), rot: .12 }); }
    sprite(c, IMG.ch_explorer, x, py, ch, { rot: a > 0 && a < 1 ? .12 : 0 });
    for (let i = 0; i < 6; i++) { const q = (u * 2.5 + i / 6) % 1, sx = px + h2(i, 6) * pw, sy = py + 20 - q * 70; const s = 18 * Math.sin(q * Math.PI);
      c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(sx - s / 2, sy - 2, s, 4); c.fillRect(sx - 2, sy - s / 2, 4, s); }
  } else {
    const im3 = IMG.pf_crumble, signH = 50, extra = (im3.height - 56) * S;
    const blink = u > .2 && u < .45 ? (Math.floor(u * 16) % 2) : 0, fall = P(u, .45, .75);
    const shake = u > .3 && u < .45 ? Math.sin(u * 120) * 6 : 0;
    if (!fall) {
      c.save(); if (blink) c.filter = 'brightness(1.6)';
      c.drawImage(im3, 0, 0, im3.width, signH, px, py - extra - 30, pw, signH * S); c.restore();
    }
    const bw = im3.width / 4;
    for (let i = 0; i < 4; i++) {
      const vy = fall * fall * (900 + i * 140), rot = fall * (i - 1.5) * .5;
      c.save(); c.translate(px + (i + .5) * bw * S + shake, py + (im3.height - signH) * S / 2 - (im3.height - 56) * S + signH * S + vy);
      c.rotate(rot); c.globalAlpha = 1 - P(fall, .6, 1);
      c.drawImage(im3, i * bw, signH, bw, im3.height - signH, -bw * S / 2, -(im3.height - signH) * S / 2, bw * S, (im3.height - signH) * S); c.restore();
    }
    sprite(c, IMG.ch_explorer, CX + shake, py + fall * fall * 700, ch, { rot: fall * .4, sy: 1 + fall * .1 });
  }
  // ことば
  const fp = P(u, .26, .5);
  if (fp > 0) { c.save(); c.translate(CX + 230, py - ch - 130); c.rotate(-.14); const s = E.outBack(fp, 3); c.scale(s, s); txt(c, f.fx, 0, 0, 92, { fill: COL.yellow }); c.restore(); }
  // 名前
  const np = P(u, .05, .3);
  c.save(); c.globalAlpha = clamp(np * 2);
  const ny = py + 250;
  c.drawImage(IMG['ic_' + f.type], CX - 300, ny - 58, 116, 116 * IMG['ic_' + f.type].height / IMG['ic_' + f.type].width);
  txt(c, f.name, CX + 70, ny, 120, { });
  paper(c, CX - 330, ny + 96, 660, 104, 30 + k, .92);
  txt(c, f.sub, CX, ny + 150, 56, { fill: COL.paperInk, sw: 0, shadow: false });
  c.restore();
  c.restore();
}
function sFloors(c, t) {
  // 背景: 塔の中を、ゆっくり登りつづける
  const cam = 128 * STEP + 400 + (t - FL0) * 700;
  drawTower(c, cam, t);
  c.fillStyle = 'rgba(16,20,36,.62)'; c.fillRect(0, 0, W, H);
  const k = clamp(Math.floor((t - FL0) / FLD), 0, 3), u = t - FL0 - k * FLD;
  const pan = E.inOutCubic(P(u, 0, .2));
  if (k > 0 && pan < 1) drawFloor(c, k - 1, u + FLD, pan * 1300);
  drawFloor(c, k, u, k > 0 ? -(1 - pan) * 1300 : 0);
  // 見出し（ずっと出ている）
  const hp = P(t, FL0 + .05, FL0 + .35);
  c.save(); c.translate(CX, 420); const s = E.outBack(hp, 2); c.scale(s, s); c.rotate(-.02);
  paper(c, -440, -150, 880, 300, 21);
  txt(c, '床によって', 0, -56, 84, { fill: COL.paperInk, sw: 0, shadow: false });
  txt(c, '動きが変わる！', 0, 58, 112, { fill: '#c4462e', sw: 0, shadow: false });
  c.restore();
  // 4 つの床のどれかを示す点
  for (let i = 0; i < 4; i++) {
    const on = i === k; c.fillStyle = on ? COL.yellow : 'rgba(255,255,255,.35)';
    const s = on ? 26 : 18; c.fillRect(CX - 90 + i * 60 - s / 2, 618 - s / 2, s, s);
  }
}

// ═════════════════════════ 8–13s REAL PLAY & KISEKAE ═════════════════════════
const STARS = (() => { const r = rng(5); return Array.from({ length: 46 }, () => ({ x: r() * W, y: r() * 760, s: r() < .2 ? 7 : 4, ph: r() * TAU })); })();
function titleBg(c, t, o = {}) {
  const { tower = false, groundY = 1660 } = o;
  c.fillStyle = skyGrad(c, 0, groundY + 80); c.fillRect(0, 0, W, H);
  for (const s of STARS) { c.fillStyle = `rgba(255,255,255,${.55 + .45 * Math.sin(t * 3 + s.ph)})`; c.fillRect(s.x, s.y, s.s, s.s); }
  // 雲（ドット風）
  const cloud = (x, y, s) => { c.fillStyle = 'rgba(225,230,240,.95)';
    c.fillRect(x, y, 9 * s, 2 * s); c.fillRect(x + 2 * s, y - s, 5 * s, s); c.fillRect(x + 3 * s, y - 2 * s, 3 * s, s); };
  cloud(((t * 30) % (W + 300)) - 200, 760, 22); cloud(W - ((t * 20 + 400) % (W + 300)), 1180, 16);
  if (tower) {
    const tw = 400, tx = CX - tw / 2, ty = 470;
    c.fillStyle = COL.towerEdge; c.fillRect(tx - 8, ty - 8, tw + 16, groundY - ty + 8);
    c.fillStyle = COL.tower; c.fillRect(tx, ty, tw, groundY - ty);
    c.fillStyle = COL.towerHi; c.fillRect(tx, ty, tw, 10); c.fillRect(tx, ty, 10, groundY - ty);
    for (let y = ty + 130; y < groundY - 100; y += 240) for (let i = 0; i < 3; i++) {
      c.strokeStyle = COL.towerHi; c.lineWidth = 7; c.strokeRect(CX - 95 + i * 78, y, 44, 44); }
  }
  // 山（ドット段差）
  const mount = (col, amp, base, freq, ph) => {
    c.fillStyle = col; c.beginPath(); c.moveTo(0, groundY);
    for (let x = 0; x <= W; x += 12) { const y = base - amp * Math.max(0, Math.sin(x * freq + ph)) ** .9; c.lineTo(x, Math.round(y / 12) * 12); c.lineTo(x + 12, Math.round(y / 12) * 12); }
    c.lineTo(W, groundY); c.fill();
  };
  mount('#7fb0b7', 230, groundY - 60, .006, .4);
  mount('#5f9a62', 190, groundY - 10, .0075, 2.4);
  c.fillStyle = '#6aa84f'; c.fillRect(0, groundY, W, 26);
  c.fillStyle = '#4b7a3c'; c.fillRect(0, groundY + 26, W, 8);
  c.fillStyle = '#49352a'; c.fillRect(0, groundY + 34, W, H);
}
function phone(c, t, x, y, h, rot) {
  const fi = clamp(Math.floor((t - 8) * 30), 0, PLAY_N - 1), img = PLAY[fi];
  const w = h * 1206 / 2622, r = 58;
  c.save(); c.translate(x, y); c.rotate(rot);
  c.fillStyle = 'rgba(10,14,30,.45)'; c.beginPath(); c.roundRect(-w / 2 - 18 + 18, -h / 2 - 18 + 30, w + 36, h + 36, r + 14); c.fill();
  c.fillStyle = '#16161c'; c.beginPath(); c.roundRect(-w / 2 - 18, -h / 2 - 18, w + 36, h + 36, r + 14); c.fill();
  c.strokeStyle = '#4a4a55'; c.lineWidth = 4; c.stroke();
  c.save(); c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, r); c.clip();
  if (img) c.drawImage(img, -w / 2, -h / 2, w, h);
  c.restore();
  c.fillStyle = '#16161c'; c.beginPath(); c.roundRect(-70, -h / 2 + 18, 140, 40, 20); c.fill(); // ダイナミックアイランド
  // タグ
  c.save(); c.translate(-w / 2 + 40, -h / 2 + 140); c.rotate(-.12);
  woodBox(c, -40, -42, 300, 84); txt(c, '実機プレイ', 110, 0, 52, { sw: 8, shadow: false });
  c.restore();
  c.restore();
}
const GRID = ['explorer', 'ninja', 'capgirl', 'boy', 'headphone', 'sumo', 'wizard', 'princess', 'astronaut', 'dino', 'cat', 'robot'];
const RAIN = (() => { const r = rng(9); return Array.from({ length: 30 }, () => ({ x: 40 + r() * (W - 80), d: r() * 2.2, v: 900 + r() * 700, s: 48 + r() * 34, sp: 4 + r() * 6 })); })();
function sShow(c, t) {
  titleBg(c, t);
  // ── REAL PLAY
  if (t < 10.75) {
    const pin = P(t, 8.0, 8.5), pout = P(t, 10.25, 10.65);
    const y = 1000 + (1 - E.outBack(pin, 1.3)) * 1500 - E.inBack(pout, 1.5) * 1900;
    phone(c, t, CX, y, 1000, -.07 + .05 * E.outCubic(pin));
    if (pout < 1) {
      c.save(); c.globalAlpha = 1 - P(t, 10.25, 10.45);
      bounceText(c, 'シンプルなのに', CX, 290, 96, 8.08, t);
      bounceText(c, 'やめられない！', CX, 420, 132, 8.3, t, { fill: COL.yellow });
      c.restore();
    }
  }
  // ── KISEKAE
  if (t > 10.4) {
    for (const r of RAIN) {
      const tt = t - 10.5 - r.d; if (tt < 0) continue;
      const y = -80 + tt * r.v; if (y > H + 80) continue;
      coin(c, r.x, y, r.s, tt * r.sp + r.x);
    }
    const hp = P(t, 10.5, 10.62);
    if (hp > 0) {
      bounceText(c, 'コインを集めて', CX, 290, 92, 10.5, t);
      bounceText(c, 'きせかえ！', CX, 430, 150, 10.7, t, { fill: COL.yellow });
    }
    const TS = 212, GAP = 22, gx = CX - (4 * TS + 3 * GAP) / 2, gy = 600;
    GRID.forEach((n, i) => {
      const col = i % 4, row = Math.floor(i / 4), t0 = 10.75 + i * .07;
      const p = P(t, t0, t0 + .3); if (p <= 0) return;
      const s = E.outBack(p, 2.4), x = gx + col * (TS + GAP) + TS / 2, y = gy + row * (TS + GAP) + TS / 2;
      c.save(); c.translate(x, y); c.scale(s, s);
      woodBox(c, -TS / 2, -TS / 2, TS, TS, i === 0 ? { fill: '#d8c595', edge: '#a8925c' } : {});
      const hop = Math.max(0, Math.sin((t - 11.7 - i * .06) * 7)) * (t > 11.7 ? 22 : 0);
      const img = IMG['ch_' + n], hh = img.width > 120 ? 170 : 160;
      sprite(c, img, 0, TS / 2 - 18 - hop, hh);
      c.restore();
    });
    // 全30体！のハンコ
    const sp = P(t, 11.95, 12.2);
    if (sp > 0) {
      c.save(); c.translate(CX, 1380); c.rotate(-.06); const s = lerp(2.2, 1, E.outCubic(sp)); c.scale(s, s); c.globalAlpha = clamp(sp * 2);
      paper(c, -300, -86, 600, 172, 41);
      txt(c, '全30体！', 0, 4, 112, { fill: '#c4462e', sw: 0, shadow: false });
      c.restore();
    }
  }
}

// ═════════════════════════ 13–16s END ═════════════════════════
const LOGO_CUTS = [0, 138, 274, 410, 556, 694];
function sEnd(c, t) {
  const u = t - 13;
  titleBg(c, t, { tower: true });
  // ロゴ: 1 文字ずつ落ちてくる
  const L = IMG.logo, LW = 900, s = LW / L.width, lx = CX - LW / 2, ly = 520;
  for (let i = 0; i < 5; i++) {
    const p = P(u, .1 + i * .07, .1 + i * .07 + .38); if (p <= 0) continue;
    const a = LOGO_CUTS[i], b = LOGO_CUTS[i + 1], y = ly - (1 - E.outBack(p, 2.2)) * 420;
    const sq = p < 1 ? 1 : 1;
    c.save(); c.globalAlpha = clamp(p * 3);
    // 影とふち
    c.filter = 'drop-shadow(0 10px 0 #3a2414) drop-shadow(0 0 2px #3a2414)';
    c.drawImage(L, a, 0, b - a, L.height, lx + a * s, y, (b - a) * s, L.height * s * sq);
    c.restore();
  }
  // アイコン
  const ip = P(u, .55, .9);
  if (ip > 0) {
    c.save(); c.translate(CX, 930); const k = E.outBack(ip, 2.2); c.scale(k, k); c.rotate((1 - ip) * .3);
    c.fillStyle = 'rgba(20,20,40,.4)'; c.beginPath(); c.roundRect(-140, -140 + 16, 280, 280, 64); c.fill();
    c.save(); c.beginPath(); c.roundRect(-140, -140, 280, 280, 64); c.clip(); c.drawImage(IMG.icon, -140, -140, 280, 280); c.restore();
    c.lineWidth = 6; c.strokeStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.roundRect(-140, -140, 280, 280, 64); c.stroke();
    c.restore();
  }
  // 配信中
  const dp = P(u, .85, 1.15);
  if (dp > 0) {
    c.save(); c.globalAlpha = dp; c.translate(0, (1 - E.outCubic(dp)) * 40);
    txt(c, '好評配信中！', CX, 1168, 92, { fill: COL.yellow });
    c.restore();
  }
  // ストアのボタン
  [[APPLE, 'App Store', CX - 225], [PLAYICON, 'Google Play', CX + 225]].forEach(([ic, label, x], i) => {
    const p = P(u, 1.05 + i * .1, 1.4 + i * .1); if (p <= 0) return;
    c.save(); c.translate(x, 1330); const k = E.outBack(p, 2); c.scale(k, k);
    woodBox(c, -205, -62, 410, 124, { fill: '#2a2a30', edge: '#111' });
    c.fillStyle = '#fff'; c.save(); c.translate(-170, -24); c.scale(2, 2); c.fill(ic); c.restore();
    txt(c, label, 34, 2, 52, { font: '"Zen Maru Gothic", sans-serif', sw: 0, shadow: false });
    c.restore();
  });
  // 検索
  const sp = P(u, 1.5, 1.8);
  if (sp > 0) {
    c.save(); c.globalAlpha = sp; c.translate(CX, 1475 + (1 - E.outCubic(sp)) * 30);
    paper(c, -330, -58, 660, 116, 51);
    txt(c, '「のぼるひと」で検索', 0, 2, 60, { fill: COL.paperInk, sw: 0, shadow: false });
    c.restore();
  }
  // 地面でぴょんぴょん
  const crew = ['ninja', 'capgirl', 'explorer', 'sumo', 'headphone'];
  crew.forEach((n, i) => {
    const p = P(u, .3 + i * .08, .6 + i * .08); if (p <= 0) return;
    const x = 140 + i * 200, hop = Math.max(0, Math.sin((u - i * .15) * 6.5)) * 46;
    sprite(c, IMG['ch_' + n], x, 1662 - hop - (1 - E.outCubic(p)) * 400, 150, { sy: 1 + hop * .002 });
  });
}

// ═════════════════════════ 組み立て ═════════════════════════
const SCENES = [[0, sGame], [5, sFloors], [8, sShow], [13, sEnd]];
const WIPE = .14;
function sceneAt(t) { let s = SCENES[0][1]; for (const [t0, f] of SCENES) if (t >= t0) s = f; return s; }
// ドットのワイプ（下から上へ、ブロックが入れかわる）
function pixelWipe(c, prev, next, p) {
  const BS = 72, cols = Math.ceil(W / BS), rows = Math.ceil(H / BS);
  c.drawImage(prev, 0, 0);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const ord = (rows - 1 - j) / rows * .7 + h2(i, j) * .3;
    if (ord < p) c.drawImage(next, i * BS, j * BS, BS, BS, i * BS, j * BS, BS, BS);
    else if (ord < p + .08) { c.fillStyle = '#ffd54a'; c.fillRect(i * BS, j * BS, BS, BS); }
  }
}
function render(t) {
  let b = null;
  for (const [t0] of SCENES.slice(1)) if (Math.abs(t - t0) < WIPE) b = t0;
  if (b !== null) {
    const p = P(t, b - WIPE, b + WIPE);
    A.save(); sceneAt(b - .001)(A, t); A.restore();
    B.save(); sceneAt(b)(B, t); B.restore();
    pixelWipe(out, bufA, bufB, p * 1.1);
  } else {
    out.save(); sceneAt(t)(out, t); out.restore();
  }
  // 最後の 0.25 秒は少し暗く（ループ再生のつなぎ目をやわらげる）
  const f = P(t, DUR - .25, DUR);
  if (f > 0) { out.fillStyle = `rgba(0,0,0,${f * .5})`; out.fillRect(0, 0, W, H); }
}

window.FRAMES = DUR * FPS;
window.renderFrame = (f, q = .92) => { render(f / FPS); return cv.toDataURL('image/jpeg', q); };
(async () => {
  const loads = [loadImg('icon', '../../assets/noboruhito-icon.png'), loadImg('logo', 'src/logo.png'), loadImg('coin', 'src/coin.png'),
    loadImg('wall_left', 'src/wall_left.png'), loadImg('ground', 'src/ground.png')];
  for (const n of CHARS) loads.push(loadImg('ch_' + n, `src/ch_${n}.png`));
  for (const n of ['normal', 'sand', 'ice', 'spring', 'crumble']) loads.push(loadImg('pf_' + n, `src/pf_${n}.png`));
  for (const n of ['sand', 'ice', 'spring', 'crumble']) loads.push(loadImg('ic_' + n, `src/ic_${n}.png`));
  for (let i = 0; i < PLAY_N; i++) loads.push(new Promise(res => { const im = new Image(); im.onload = () => { PLAY[i] = im; res(); }; im.onerror = () => res(); im.src = `play/f_${String(i + 1).padStart(3, '0')}.jpg`; }));
  await Promise.all(loads);
  await Promise.all([document.fonts.load('900 100px "Zen Maru Gothic"', 'あ'), document.fonts.load('400 100px "DotGothic16"', 'あ')]);
  window.READY = true;
  if (!new URLSearchParams(location.search).get('render')) {
    const t0 = performance.now();
    const loop = () => { render(((performance.now() - t0) / 1000) % DUR); requestAnimationFrame(loop); };
    loop();
  }
})();
