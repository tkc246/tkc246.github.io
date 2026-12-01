# のぼるひと SNS プロモーション

縦型 16 秒 / 1080×1920 / 60fps。Threads・TikTok・X・YouTube ショートにそのまま投稿できる。完成版は `noboruhito_promo_1080x1920.mp4`、表紙用の静止画は `cover.jpg`（1.3 秒目）。

絵はゲームのスクショから切り抜いた `src/*.png` と、実機の画面録画を短く切った `src/play.mp4`。映像は Canvas 2D（`promo.js`）、音は Node でのコード生成（`audio.cjs`、8bit 風・120 BPM）。どちらも時間だけで決まるので、同じ入力からは毎回同じ動画が出る。

## 構成

| 秒 | 場面 |
|---|---|
| 0–2 | はねる床で一気に打ち上がる。「どこまで のぼれる？」 |
| 2–5 | 画面タップでジャンプ！／長押しすると もっと高く！ |
| 5–8 | 床によって動きが変わる！ 砂・はねる・氷・崩れる（0.75 秒ずつ） |
| 8–10.5 | 実機プレイ。「シンプルなのに やめられない！」 |
| 10.5–13 | コインを集めて きせかえ！ 全30体 |
| 13–16 | タイトル画面。ロゴ・アイコン・好評配信中・App Store / Google Play・「のぼるひと」で検索 |

文字は各 SNS の UI（上のタブ、右のボタン列、下のキャプション）にかからないよう、おおむね x 80–1000 / y 250–1480 に置いている。

## 書き出し手順（このフォルダで実行）

```sh
python3 extract.py <スクショのフォルダ>    # src/ の切り抜きを作り直すときだけ（ファイル名の対応は extract.py の SHOT）
node getfonts.cjs                          # promo.js の文言を変えたら実行（使う文字だけの Google Fonts を fonts/ に取得）
node audio.cjs                             # promo.wav を生成
node render.cjs preview 1.3,6.1,14.5       # 指定秒のフレームを preview/ に JPEG 出力（確認用）
node render.cjs full noboruhito_promo_1080x1920.mp4 promo.wav
```

`render.cjs` は最初に `src/play.mp4` のコマを `play/` に書き出す。必要なもの: Node.js、Playwright、ffmpeg（`showreel/` と同じ）。`index.html` をリポジトリのルートから配信して開くとリアルタイム再生もできる（先に一度 `render.cjs` を動かして `play/` を作っておくこと）。
