# スクショ（1206x2622）からキャラ・床・コイン・ロゴなどを切り抜いて src/ に透過 PNG で書き出す
# 座標は 920x2000 に縮めたときの値で書き、K 倍して元画像の座標にする
import sys, os
from collections import deque
from PIL import Image
U = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'src')
K = 1206 / 920
SHOT = {'play': '0eb2ec9e', 'start': '2c3f54d7', 'rank': '423ca9d2', 'kise': '61bb4d39', 'howto': '9aae61b7', 'title': 'b77c3140', 'over': 'beb01651'}
im = {k: Image.open(f'{U}/{v}-image.png').convert('RGBA') for k, v in SHOT.items()}

def crop(src, x0, y0, x1, y1):
    return im[src].crop((round(x0 * K), round(y0 * K), round(x1 * K), round(y1 * K)))

def key_flood(c, tol=34, isbg=None, min_area=150):
    """crop の縁から、隣どうしの色差が tol 未満で続く画素を背景として透明にする（ドット絵の黒い縁で止まる）"""
    w, h = c.size; px = c.load(); seen = bytearray(w * h); q = deque()
    for x in range(w): q += [(x, 0), (x, h - 1)]
    for y in range(h): q += [(0, y), (w - 1, y)]
    for x, y in q: seen[y * w + x] = 1
    d = lambda a, b: abs(a[0] - b[0]) + abs(a[1] - b[1]) + abs(a[2] - b[2])
    while q:
        x, y = q.popleft(); p = px[x, y]
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx]:
                n = px[nx, ny]
                if d(p, n) < tol and (isbg is None or isbg(n)):
                    seen[ny * w + nx] = 1; q.append((nx, ny))
    out = c.copy(); op = out.load()
    for y in range(h):
        for x in range(w):
            if seen[y * w + x]: op[x, y] = (0, 0, 0, 0)
    # 石壁の点など、小さく離れて残った粒を消す
    lab = [0] * (w * h); n = 0
    for s0 in range(w * h):
        if lab[s0] or op[s0 % w, s0 // w][3] == 0: continue
        n += 1; comp = [s0]; lab[s0] = n; i = 0
        while i < len(comp):
            x, y = comp[i] % w, comp[i] // w; i += 1
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                k = ny * w + nx
                if 0 <= nx < w and 0 <= ny < h and not lab[k] and op[nx, ny][3]:
                    lab[k] = n; comp.append(k)
        if len(comp) < min_area:
            for k in comp: op[k % w, k // w] = (0, 0, 0, 0)
    return out.crop(out.getbbox())

def save(name, c): c.save(os.path.join(OUT, name + '.png'))

# ── キャラ（きせかえの解放済み 6 体）
tiles = {'boy': (132, 582), 'headphone': (359, 582), 'capgirl': (586, 582), 'sumo': (586, 1078), 'ninja': (132, 1575)}
for n, (x, y) in tiles.items(): save('ch_' + n, key_flood(crop('kise', x + 8, y + 8, x + 194, y + 212)))
save('ch_explorer', key_flood(crop('kise', 140, 838, 326, 1005)))
# ── キャラ（ランキングの 10 体）
rank = ['wizard', 'princess', 'astronaut', 'dino', None, 'viking', 'cat', 'robot', 'pirate', None]
for i, n in enumerate(rank):
    if not n: continue
    cy = 635 + i * 116
    save('ch_' + n, key_flood(crop('rank', 150, cy - 44, 245, cy + 44), tol=40))
# ── 床（ゲーム画面 89 段）: 石壁は彩度が低く明るい → それだけを背景として抜く
stone = lambda p: max(p[:3]) - min(p[:3]) < 60 and sum(p[:3]) > 270
save('pf_normal', key_flood(crop('play', 146, 672, 322, 720), 60, stone))
save('pf_sand', key_flood(crop('play', 347, 753, 521, 802), 60, stone))
save('pf_crumble', key_flood(crop('play', 584, 795, 761, 885), 60, stone))
save('pf_ice', key_flood(crop('play', 619, 1164, 793, 1215), 60, stone))
save('pf_spring', key_flood(crop('play', 514, 1705, 691, 1790), 60, stone))
save('coin', key_flood(crop('play', 176, 1040, 234, 1096), 60, stone))
# ── 壁と地面（そのままタイルとして使う）
save('wall_left', crop('play', 90, 440, 131, 1990))
save('ground', crop('start', 0, 1745, 920, 2000))
# ── ロゴ: 白い文字だけを抜く
lg = crop('title', 180, 480, 740, 625); px = lg.load()
for y in range(lg.height):
    for x in range(lg.width):
        r, g, b, a = px[x, y]; m = min(r, g, b)
        px[x, y] = (255, 255, 255, max(0, min(255, int((m - 228) / 27 * 255))))
save('logo', lg.crop(lg.getbbox()))
# ── 遊び方の床アイコン
for i, n in enumerate(['sand', 'spring', 'ice', 'crumble']):
    y = 1237 + i * 111
    save('ic_' + n, crop('howto', 120, y, 182, y + 60))
print('ok')
# ── 実機の画面録画（4.0 秒から 2.6 秒）は ffmpeg で src/play.mp4 にしておく:
#   ffmpeg -ss 4.0 -t 2.6 -i <録画.mov> -an -vf "scale=600:-2,fps=30" -c:v libx264 -crf 18 -pix_fmt yuv420p src/play.mp4
