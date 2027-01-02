#!/usr/bin/env bash
#
# main が 新しく なって いたら、本番の 画面を 更新する。RPi5 の cron が 5 分ごとに 呼ぶ。
#
#   bash scripts/auto-deploy.sh --install   専用の 写しを 作り、cron に 入れる（最初に 1 回）
#   bash scripts/auto-deploy.sh --remove    cron から 外す
#   bash scripts/auto-deploy.sh --retry     失敗の 印を 消して、すぐ やり直す
#   bash scripts/auto-deploy.sh             1 回ぶん（cron が 呼ぶ）
#
# 守り:
# - CI が 全部 緑の コミットだけ。配備鍵は この 機械から 出ない（GitHub を 見に 行く だけ）
# - 更新するのは 画面だけ。バックエンドが 変わって いたら 何も せずに 止まる（人が deploy.sh --backend を 動かす）
# - Dependabot が 自動で 入れた 更新だけでは 出さない（つぎに 人が 入れた 変更と 一緒に 出る）
# - 失敗した コミットは 繰り返さない（つぎの コミットか --retry まで 待つ）
# - 本番の version.txt が 読めない・main に 無い 版が 出て いる ときは 触らない
set -euo pipefail

REPO="yasumorishima/icp-counter-learning"
SITE="${AUTO_DEPLOY_SITE:-https://iqjbc-7aaaa-aaaaj-qnnsa-cai.icp0.io}"
API="${AUTO_DEPLOY_API:-https://api.github.com}"
HOME_DIR="${AUTO_DEPLOY_HOME:-$HOME/.local/share/icp-auto-deploy}"
CLONE="$HOME_DIR/repo"
LOG="$HOME_DIR/log.txt"
FAILED="$HOME_DIR/failed"
SEEN="$HOME_DIR/seen"
MARK="# icp-auto-deploy"

say() { echo "$(date '+%F %T') $*"; }
# 同じ ことを 5 分ごとに 書かない
once() { [ "$(cat "$SEEN" 2>/dev/null || true)" = "$*" ] || { say "$*"; echo "$*" > "$SEEN"; }; }
live() { curl -fsS --max-time 30 "$SITE/version.txt?t=$(date +%s)" 2>/dev/null | head -c 60 | tr -d '\r\n'; }

# CI の 結果: green / wait / red。緑は build-and-e2e の 成功と、ほかに 失敗が 無い こと
ci() {
  curl -fsS --max-time 30 "$API/repos/$REPO/commits/$1/check-runs?per_page=100" | node -e '
    const runs = JSON.parse(require("fs").readFileSync(0, "utf8")).check_runs;
    const main = runs.filter(r => r.name === "build-and-e2e");
    if (runs.some(r => ["failure", "cancelled", "timed_out", "action_required", "startup_failure"].includes(r.conclusion))) console.log("red");
    else if (!main.length || runs.some(r => r.status !== "completed")) console.log("wait");
    else console.log(main.every(r => r.conclusion === "success") ? "green" : "red");'
}

# ほかの 予定。読めなかった ときは「予定なし」と 見なさず 止まる（空で 上書きすると 全部 消える）
others() {
  local all
  if ! all="$(LC_ALL=C crontab -l 2>&1)"; then
    case "$all" in "no crontab for"*) return 0 ;; esac
    echo "crontab が 読めないので 何も 変えません: $all" >&2
    return 1
  fi
  printf '%s\n' "$all" | grep -vF "$MARK" || true
}

install_cron() {
  command -v crontab >/dev/null || { echo "crontab が ありません" >&2; exit 1; }
  mkdir -p "$HOME_DIR"
  [ -d "$CLONE/.git" ] || git clone -q "https://github.com/$REPO.git" "$CLONE"
  # cron の PATH は 短い。いま 動いて いる node と dfx が 見える PATH を 渡す
  {
    printf 'export PATH=%q\n' "$PATH"
    if [ -n "${DEPLOY_IDENTITY:-}" ]; then printf 'export DEPLOY_IDENTITY=%q\n' "$DEPLOY_IDENTITY"; fi
  } > "$HOME_DIR/env"
  # 先に 全部 読んでから 書く（読みながら 書くと、ほかの 予定が 消える おそれが ある）
  local rest
  rest="$(others)" || exit 1
  { if [ -n "$rest" ]; then printf '%s\n' "$rest"; fi
    printf '*/5 * * * * . "%s/env" && bash "%s/scripts/auto-deploy.sh" >> "%s" 2>&1 %s\n' "$HOME_DIR" "$CLONE" "$LOG" "$MARK"
  } | crontab -
  echo "入れました: $(crontab -l | grep -F "$MARK")"
}

# 引数 again = 本番の 版が 新しくても 出し直す（部品が 欠けて 失敗した ときの --retry）
run() {
  local again="${1:-}"
  mkdir -p "$HOME_DIR"
  exec 9> "$HOME_DIR/lock"
  flock -n 9 || exit 0
  cd "$CLONE"
  git fetch -q origin main || { once "GitHub に つながらない"; exit 0; }
  local new now
  new="$(git rev-parse origin/main)"
  now="$(live)" || { once "本番の 版が 読めない"; exit 0; }
  [ "$now" != "$new" ] || [ -n "$again" ] || exit 0
  [ "$(cat "$FAILED" 2>/dev/null || true)" != "$new" ] || exit 0
  if ! [[ "$now" =~ ^[0-9a-f]{40}$ ]] || ! git merge-base --is-ancestor "$now" "$new" 2>/dev/null; then
    once "本番の 版が main に 無い（${now:0:45}）。人が bash scripts/deploy.sh で 出し直す まで 触らない"; exit 0
  fi
  # 画面に 関わる ものが 変わって いなければ 出さない（文書だけの 変更で cycles を 使わない）
  local screen=(src package.json package-lock.json webpack.config.js tsconfig.json dfx.json canister_ids.json scripts/deploy.sh)
  if [ -z "$again" ] && git diff --quiet "$now" "$new" -- "${screen[@]}"; then
    # この スクリプトの 直しは 写しに 入れて おく（つぎの 回から 新しい 方が 動く）
    if [ "$(git rev-parse HEAD)" != "$new" ] && [ "$(ci "$new" || echo wait)" = green ]; then git checkout -q --force --detach "$new"; fi
    exit 0
  fi
  if ! git diff --quiet "$now" "$new" -- src/todo_app_backend dfx.json canister_ids.json; then
    once "${new:0:7}: バックエンドか 配備の 設定が 変わって いる。自動では 出さない（人が 出す）"; exit 0
  fi
  # 先頭の 1 つだけを 見ない。人の 変更の すぐ あとに Dependabot が 入ると、人の 変更まで 止まる（2027-01-02）
  if [ -z "$again" ] && [ -z "$(git log --format=%an "$now..$new" -- "${screen[@]}" | grep -vxF 'dependabot[bot]' || true)" ]; then
    once "${new:0:7}: Dependabot の 更新だけでは 出さない（つぎの 変更と 一緒に 出る）"; exit 0
  fi
  case "$(ci "$new" || echo wait)" in
    green) ;;
    red) once "${new:0:7}: CI が 赤いので 出さない"; exit 0 ;;
    *) exit 0 ;;
  esac

  say "${new:0:7} を 出します（いまは ${now:0:7}）"
  # 途中で 落ちても くり返さない ように、先に 印を 付けて、できたら 消す
  echo "$new" > "$FAILED"
  git checkout -q --force --detach "$new"
  if ! bash scripts/deploy.sh < /dev/null; then say "${new:0:7}: 配備に 失敗。--retry か つぎの コミットまで 待つ"; exit 1; fi
  local i f name
  for i in 1 2 3 4 5 6; do [ "$(live || true)" = "$new" ] && break; sleep 5; done
  [ "$(live || true)" = "$new" ] || { say "${new:0:7}: 出した はずの 版が 本番に 見えない"; exit 1; }
  for f in dist/todo_app_frontend/*.js; do
    name="$(basename "$f")"
    case "$(curl -s -o /dev/null --max-time 60 -w '%{http_code} %{content_type}' "$SITE/$name")" in
      "200 "*javascript*) ;;
      *) say "${new:0:7}: $name が 本番に 無い"; exit 1 ;;
    esac
  done
  rm -f "$FAILED" "$SEEN"
  say "${new:0:7} が 出ました"
}

# bash は 実行中の ファイルを 読み進める。checkout で 中身が 変わっても よい ように、最後の 1 行に まとめる
case "${1:-}" in
  --install) install_cron; exit ;;
  --remove) rest="$(others)" || exit 1; if [ -n "$rest" ]; then printf '%s\n' "$rest" | crontab -; else crontab -r 2>/dev/null || true; fi; echo "外しました"; exit ;;
  --retry) again=""; if [ -f "$FAILED" ]; then again=1; fi; rm -f "$FAILED" "$SEEN"; run "$again"; exit ;;
  "") run; exit ;;
  *) echo "使い方: bash scripts/auto-deploy.sh [--install|--remove|--retry]" >&2; exit 2 ;;
esac
