# CLAUDE.md

学習サイト（さんすうドリル・立体・しょうぎ・そら・あそび・プログラミング・ロボの冒険・ブロック野球）。
サイトの 名前は「学習サイト」。前の 名前（日程調整アプリの ころの もの）は 画面にも 文書にも コードにも 書かない（持ち主の 方針。2026-12-27）。
Internet Computer 上で動く。バックエンドは Motoko、フロントは素の JS（webpack）。
詳しい設計と方針は README.md。応答・コミットメッセージ・コメントは日本語。

## 構成

- `src/todo_app_backend/main.mo` — バックエンド（カウンターなど。保存量が増えない作り）
- `src/todo_app_frontend/src/` — 画面。機能ごとに `drill*.js` `shogi*.js/.mjs` `sky*.js/.mjs` `asobi*.js` `solid*.js/.mjs`（立体）、`program*.js/.mjs`（プログラミング）、
  ことばは `i18n-*.js`（英語と日本語で同じキー）
  - プログラミング: `program-vm.mjs`（動かす しくみ・画面なしで 動く）/ `program-blocks.mjs`（ブロックの 一覧）/ `program-levels.mjs`（段階ごとの 棚と お手本）/
    `program-lessons.mjs`（練習。短い 記法で 手順を 書く）/ `program-guide.js`（光と 手の 案内）/ `program-editor.js`（Blockly）/ `program-demo.js`（作る 前に できあがりを 動かして 見せる）/ `program.js`（画面）。
    この 画面だけ 別ファイル（`import()`）で、開いた ときに 読む。`program-cast.mjs` は `scripts/make-program-cast.mjs` が 作る（手で 直さない）。
    **行ったり来たりさせない**（持ち主の 方針。2026-12-27）: 舞台・案内・ブロック・棚は 1 画面に いつも 全部 出す。タブや、開け閉めする 棚に もどさない。
    おもに タブレットで 使う。はじめに「これは 何か」と できあがりの 動きを 見せて から 作らせる。1 手順 = 光った 所を 1 回 押す
    ブロック・練習・お手本を 足したら `program-vm` と `program-lessons` の 検算が 全部を 動かして 確かめる
  - 自分で 作品を 作る 画面（上の `program*`）の 場所は `#/program/free`。入口は ロボの 冒険の「自由に作る」
  - ロボの 冒険（`#/program/robot`）: `robo-engine.mjs`（計算・画面なしで 動く）/ `robo-blocks.mjs`（ブロック）/ `robo-stages.mjs`（5 つの 面と 強敵）/ `robo-advice.mjs`（しくじった ときの ひとこと）/
    `robo-director.js`（進行）/ `robo-view.js` `robo-robot.js` `robo-foes.js` `robo-world.js` `robo-draw.js`（絵）/ `robo.js`（画面）。
    **組んだ とおりに 動く**: 計算に くじ引きを 入れない。面・ブロック・ひとことを 変えたら `tests/robo.test.mjs`（ひとことの とおりに 直すと 全部の 面で 勝てる）を 回す
  - `block-screen.js`: 野球と ロボの 冒険で 共通の 画面（ブロックの 棚・えらぶ 紙・タイム・記録）。直したら 両方を 動かして 見る。
    **始める 前は 止まって 待つ**（持ち主の 指摘。2026-12-27）: 押す 前に ロボや 景色を 動かすと、勝手に 進んで いる ように 見える。画面を 変えたら、何も 押さずに 待って 見る。
    途中で ほかの 画面や アプリへ 行って もどった ときも、止まって「続ける」を 待つ（勝手に 続きを 始めない）。
    止め絵だけで 済ませず、両方の ゲームを 押して 最後まで 遊んで 確かめる
    **混んで 見せない**（持ち主の 指摘。2026-12-27）: 舞台の 上は「始める」ボタンと タイム・速さだけ、説明は 1 か所、濃い 色は いま 使われた 行だけ、
    たまに 使う ボタンは 右上の「⋯」（`#game-more`・この 2 つの 画面だけ。`index.js` の `setupTools`）の 中
  - ブロック野球（`#/program/yakyu`）: `baseball-engine.mjs`（試合の 計算・画面なしで 動く）/ `baseball-blocks.mjs`（ブロックの 一覧）/ `baseball-teams.mjs`（相手 5 チーム）/
    `baseball-director.js`（進行）/ `baseball-view.js` `baseball-figure.js` `baseball-stadium.js`（絵）/ `baseball.js`（画面）。ここも 別ファイルで、開いた ときに 読む。
    入口は 持ち主が 決めた 形: トップの「プログラミング」→「ロボット」（`#/program/robot`）と「野球」の 2 つ。
    **野球は プログラムどおりには 動かない**（持ち主の 方針。2026-12-27）: 成功率を 100% に しない。本来の プログラミングとは ちがうこと、それが 野球の 楽しさで あることを、画面で 必ず 正しく 伝える（`bb_truth` `bb_truthWhy`。`bb_truth` は スマホでも スクロールなしで 見える）。「ブロックの とおりに 動く」と 書かない
    持ち主の 条件: 操作は ボタンで なく ブロック・ふりがな 必須・ロボットの プログラミングも 残す。強さや ブロックを 変えたら `tests/baseball.test.mjs`（どの 相手にも 勝てる 組み方が ある）を 回す
- `src/todo_app_frontend/assets/` — CSS・SW・manifest・アイコン（そのまま配る）
- `tests/*.test.mjs` — node だけで回る検算。`e2e/e2e.mjs` — 実ブラウザの通しテスト（500 項目）
- `.github/workflows/ci.yml` — CI。何を確かめているかの正はここ

## 検査の回しかた

クラウド環境（Claude Code on the web）では、最初に一度:

```bash
bash scripts/cloud-setup.sh     # npm ci・dfx・e2e 用 Playwright（約 10 秒）
bash scripts/cloud-check.sh     # CI 相当を全部（node 検算 → replica → ビルド検証 → e2e。約 5 分）
bash scripts/cloud-check.sh --quick   # node の検算だけ（数十秒）
```

個別に回すとき: `node tests/<name>.test.mjs`、e2e は `node e2e/e2e.mjs http://$(dfx canister id todo_app_frontend).localhost:4943/`。
画面を変えたら e2e まで回す。スマホの見え方は持ち主に頼まず、Playwright のスマホ設定（`devices["iPhone 14"]` など。320px・英語・大きい文字も）で自分で撮って見る。本番を見るときは解析（googletagmanager・google-analytics）を遮る。ことばを足したら `i18n-keys` と `ruby`、画面の文字を変えたら `no-emoji` が落ちないか見る。
**検査を 弱めない。** 項目を 消す・条件を ゆるめる・語や ファイルを 見張りから 外すときは、PR に 理由を 書く（通す ために 検査を 直すのは だめ）。

クラウド環境で分かっている落とし穴（スクリプトで手当て済み）:
- dfx の公式インストーラ（dfxvm）はプロキシ越しで失敗する → tarball を curl で落とす
- `e2e.mjs` の `import "playwright"` は環境の Playwright が見えない → node_modules に symlink。`npx playwright install` はしない
- Node から `*.localhost` が引けない → `/etc/hosts` に足す

## 守ること

- **main に 入れる ＝ 本番に 出る。** CI が 緑に なると、RPi5 の cron（`scripts/auto-deploy.sh`）が 5 分ほどで 画面を 出す（持ち主の 決まり。2026-12-27）。
  マージした あとは `https://iqjbc-7aaaa-aaaaj-qnnsa-cai.icp0.io/version.txt` が その コミットに なったかを 見て、本番の 画面も 確かめる
  - **クラウドからは 配備しない。** 配備鍵は RPi5 の 外に 出さない。`--network ic` の dfx コマンドも 打たない
  - バックエンド・`dfx.json`・`canister_ids.json` を 変えた ときは 自動では 出ない。RPi5 で 人が 出す
  - ローカルの Claude Code に 渡す 依頼文には、**必ず 依頼元の セッション id と URL を 書いて 名乗る**（持ち主の 決まり。2026-12-22）
  - 自動で 出ない ときは、RPi5 の ローカル Claude Code に 渡す 依頼文を 書く: `git checkout main && git pull` → `bash scripts/deploy.sh`（フロントだけなら オプション なし。`--reset-backend` は データが 消える）。
    確かめは 本番の `index.js` を curl して、消した／足した 文字の 有無を 数える。開いて いた 古い 画面も 自分で 新しく なる（`sw.js` と `index.js` の `checkBuild` が `build.txt` を くらべる）。**直した ものが 持ち主の 端末に 届いて いるかまで 確かめる**: 前の 版を 開いた ままの 画面が 新しく なるかを 見る
- **こどものデータを外に出さない。** 記録は `localStorage` だけ。サーバーへ送る処理を足さない
- **外部の CDN・フォント・画像を読み込まない。** すべて自前
- **画面に絵文字を出さない**（端末によって豆腐になる）。顔などは自前の SVG（`faces.js`）。コメント中の 🔴 ⚠️ は可
- **日本語は 漢字かな交じり文＋ふりがな**（持ち主の 方針。ひらがなだけの 分かち書きに 戻さない）。辞書に `算数《さんすう》` と 書く（`ruby.js`）。
  画面へは `setRuby(el, tm(…))` か `th(…)`、読み上げの 名前・canvas・`<option>` は `t(…)`。数で 変わる 読み（分・本・日・人）は `fitCounts` が 直す。読みぬけは `tests/ruby.test.mjs` と e2e が 見る
- アクセス解析は GA4 だけ、本番ホストでだけ動く（`analytics.js`）。CI・ローカルでは 1 本も送らない
- 見やすさは数で担保（押すところ 44px 以上・コントラスト基準・320〜1280px で横あふれ 0）。e2e が全数検査する
- **プログラミングに Scratch の 絵・音・名前・ロゴを 使わない**（商標と 著作権）。絵は 自前か、条件の はっきりした もの（MIT など）だけ。足したら `THIRD-PARTY-NOTICES.txt` と 画面の 出典に 書く
- TypeScript 7 は ts-loader が使えないので上げない（Dependabot で止めている）
- **クラウドのセッションから強制 push しない**（自動承認で止められる）。PR がマージ済みのブランチを作り直すときは、古いリモートブランチを取り込んで（merge）から普通に push する

## コミット

`feat(sky): …` `fix(drill): …` `chore(deps): …` の形で、要約は日本語。

## 一時ファイルの置き方（2026-12-20）

- 一時ファイル（確認用スクリプト・画面写真・ログ・PR の本文の下書き）はリポジトリに置かず、セッションの一時フォルダ（クラウドは scratchpad、ローカルは決めた作業用フォルダ）に置く。
- 一時フォルダの直下にはファイルを置かない。`tasks/<作業名>/` を作り、その中だけに置く。何度も使う道具は `bin/`、終わった作業は `archive/` に移す。
- 一時フォルダの `README.md` にこの決まりを書いておき、作業の前に読む。

## 確認の量とレビュー（2026-12-23）

- このリポジトリに別の決まりがあるときは、そちらを優先する。
- 変えた所のテストを 1 回、最後に全体を 1 回。通ったテストの走らせ直しや、頼まれていない新旧の速度比較はしない。再現しにくいバグ、DB の移行、本番・認証が絡む変更、研究の測定は、必要なだけ確かめる。
- レビュー（サブエージェント・ほかのセッション・CodeRabbit）の意見は、実コード・実データで確かめてから採るか決める。反対されただけで止まらない。
- 人に見せる図・ページ・動画は、作っていないサブエージェントに厳しく見てもらって直す（最大 2 回）。渡すときに、弱い所と確かめられなかった所を書く。

## 頼み方と確かめ方（2026-12-24）

- このリポジトリに別の決まりがあるときは、そちらを優先する。凍結した研究のコードや事前登録の手順は変えない。
- サブエージェントや定期実行に頼むときは、結果・範囲・根拠にするデータ・終わりの条件を書く。細かい手順は、外すと壊れるものだけ書く。
- 画面やアプリを変えたら、テストだけで済ませず、実際に動かして結果を見る。起動や確認に手間がかかるなら、動かして確かめた手順・操作の流れ・合格の条件・証拠の出し方を `.claude/skills/verify/SKILL.md` に残す（鍵や個人情報は書かない）。
- 速さや大きさを直すときは、先に数値の目標を決め、測って直すのを繰り返す。
- 判断を誤ったら、何を知っていれば正しくできたかを考え、このリポジトリの文書に足す。
