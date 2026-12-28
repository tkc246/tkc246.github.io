# tkc-works Showreel 2026

27秒 / 1920×1080 / 60fps のショーリール（アトリエ版 v5：v4（24秒・5アプリ）に6つ目のアプリ「からだ感覚ラボ」の場面を足し、エンドカードのアイコンを6つにしたもの）。完成版は `tkc-works_showreel_2026.mp4`。

映像は Canvas 2D（`reel.js`）、音楽は Node でのコード生成（`audio.cjs`）。どちらも時間だけで決まるので、同じ入力からは毎回同じ動画が出ます。

## 構成

| 秒 | 場面 |
|---|---|
| 0–2 | LIGHTS ON（APP DEVELOPMENT） |
| 2–3.9 | CONCEPT（つくることで、もっと楽しく。） |
| 3.9–7 | FLOOR No.01 しのばせトーク |
| 7–10.1 | FLOOR No.02 おえかき探偵団 |
| 10.1–13 | FLOOR No.03 のぼるひと |
| 13–16 | FLOOR No.04 おうちルール（ハンコ・通帳） |
| 16–19.1 | FLOOR No.05 ダントレ（回りながら着地して、ビートに合わせてスクワット・カメラの枠・回数） |
| 19–22.1 | FLOOR No.06 からだ感覚ラボ（平均点が上がるたびに、フラスコから次の生き物が生まれる。最後は宇宙人） |
| 22.1–24.5 | ATELIER（小さなアトリエから、毎日の「楽しい」を、ひとつずつ。） |
| 24.5–27 | END CARD |

各場面の関数は v3（17秒）のときの時刻のまま書いてあり、`render()` が「アプリの場面1つにつき `HOLD` 秒（いまは1秒）」ずつ時間をずらして呼んでいる。アプリの場面の長さを変えたいときは `reel.js` と `audio.cjs` の `HOLD` を同じ値にする（0.5 の倍数＝音楽の1拍単位）。

v4 でダントレを足したときは、おうちルールの後ろの帳簿のワイプの行き先を ATELIER から `app5` に変え、`app5` → ATELIER は新しいイコライザーのワイプ（`eqWipe`）にした。ATELIER とエンドカードは `t5 - 4`（v3 の時刻）で呼んでいる。音は和音を …G → Dm（おうちルール）→ E（ダントレ）→ A（ATELIER）にし、ダントレの効果音は最終の時刻で直接書いた（`WARP = false`）。

v5 でからだ感覚ラボ（`app6`）を足したときは、`eqWipe` の行き先を `app6` に変え、`app6` → ATELIER は液体が満ちるワイプ（`liquidWipe`）にした。ATELIER とエンドカードは `t6 - 6`（v3 の時刻）で呼んでいる。生き物の絵は `karada/creature-0〜5.svg`（アプリの絵を書き出したもの）。音は和音を …E → F・G（からだ感覚ラボ。宇宙人が生まれる拍で G）→ A にした。

2026-12-29 に、からだ感覚ラボの両ストアでの公開に合わせて `reel.js` の `LAB_SOON` を `false` にして書き出し直した（COMING SOON の札 → ストアの2つ、ATELIER の APPS 5 → 6）。

アプリを足すときは、アプリの場面関数を足して `render()` の時間割と HUD の `SCENES` をずらし、うしろの場面（`s6` / `endCard`）に渡す時間をずらす。音は `audio.cjs` の `roots` / `chords` / `segs` に場面を1つ足し、効果音の時刻のずらし方（`S()`）を同じだけ増やす。

## 書き出し手順（このフォルダで実行）

```sh
node getfonts.cjs                       # reel.js の文言を変えたら実行（使う文字だけの Google Fonts を fonts/ に取得）
node audio.cjs                          # reel.wav を生成
node render.cjs preview 1.5,4.6,12.9    # 指定秒のフレームを preview/ に JPEG 出力（確認用）
node render.cjs full out.mp4 reel.wav   # 全フレームを書き出して ffmpeg でエンコード
```

必要なもの: Node.js、Playwright（または playwright-core ＋ Chromium）、ffmpeg。場所は環境変数で渡せる（`PLAYWRIGHT` = playwright のパス、`CHROME` = Chromium の実行ファイル、`FFMPEG` = ffmpeg の実行ファイル）。`index.html` をブラウザで開くとリアルタイム再生もできます（`render.cjs` と同じくリポジトリのルートから配信すること）。

サイト用（`assets/`）は 1280×720 に縮めて書き出す: `showreel.mp4`（H.264）・`showreel.webm`（VP9）・`showreel-poster.jpg`（最後のコマ）。
