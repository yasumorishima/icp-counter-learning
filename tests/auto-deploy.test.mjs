/** scripts/auto-deploy.sh が 出す とき・出さない とき。偽の 本番と 偽の GitHub を 立てて、本物の スクリプトを 動かす */
import { execFileSync, spawn } from "node:child_process";
import { createServer } from "node:http";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = resolve(dirname(fileURLToPath(import.meta.url)), "../scripts/auto-deploy.sh");
let done = 0, bad = 0;
const ok = (name, yes, detail = "") => { done += 1; if (!yes) { bad += 1; console.log("FAIL  " + name, detail); } };

const box = mkdtempSync(join(tmpdir(), "auto-deploy-"));
const origin = join(box, "origin"), home = join(box, "home"), clone = join(home, "repo");
const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null" };
const git = (cwd, ...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "init.defaultBranch=main", ...a], { cwd, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

// 本番: live = 出て いる 版。checks = CI の 結果
let live = "", checks = [], js = "text/javascript", asked = 0;
const server = createServer((q, r) => {
  if (q.url.startsWith("/repos/")) { asked += 1; r.end(JSON.stringify({ check_runs: checks })); return; }
  if (q.url.startsWith("/version.txt")) { if (live === null) { r.statusCode = 503; r.end(); } else r.end(existsSync(join(box, "live")) ? readFileSync(join(box, "live")) : live); return; }
  r.setHeader("content-type", js);
  r.end("x");
});
await new Promise(go => server.listen(0, "127.0.0.1", go));
const at = `http://127.0.0.1:${server.address().port}`;

// 偽の deploy.sh: 呼ばれた 印を 書き、「本番」の 版を 変える
const deploy = code => `#!/usr/bin/env bash\necho "$*|" >> "${box}/called"\nmkdir -p dist/todo_app_frontend\ntouch dist/todo_app_frontend/index.js\n${code ? "exit 1" : `git rev-parse HEAD > "${box}/live"`}\n`;
mkdirSync(origin);
git(origin, "init", "-q");
const commit = (files, author = "t") => {
  for (const [name, text] of Object.entries(files)) { mkdirSync(dirname(join(origin, name)), { recursive: true }); writeFileSync(join(origin, name), text); }
  git(origin, "add", "-A");
  git(origin, "commit", "-q", "-m", "c", `--author=${author} <a@example.com>`);
  return git(origin, "rev-parse", "HEAD");
};
let n = 0;
const page = (more = {}, author) => { n += 1; return commit({ "src/todo_app_frontend/a.js": String(n), ...more }, author); };
const GREEN = [{ name: "build-and-e2e", status: "completed", conclusion: "success" }, { name: "merge", status: "completed", conclusion: "skipped" }];

const run = (...args) => new Promise(go => {
  rmSync(join(box, "called"), { force: true });
  let out = "";
  const p = spawn("bash", [SCRIPT, ...args], { env: { ...env, AUTO_DEPLOY_SITE: at, AUTO_DEPLOY_API: at, AUTO_DEPLOY_HOME: home } });
  p.stdout.on("data", d => { out += d; });
  p.stderr.on("data", d => { out += d; });
  p.on("close", code => go({ code, out, called: existsSync(join(box, "called")) ? readFileSync(join(box, "called"), "utf8") : "" }));
});
const setLive = v => { live = v; rmSync(join(box, "live"), { force: true }); };

const first = commit({ "scripts/deploy.sh": deploy(false), "src/todo_app_backend/main.mo": "1", "README.md": "1" });
mkdirSync(home);
git(box, "clone", "-q", origin, clone);

let r;
setLive(first); checks = GREEN;
r = await run(); ok("新しく なって いなければ 何も しない", !r.called && r.code === 0 && asked === 0, r);

let sha = page();
checks = [{ name: "build-and-e2e", status: "in_progress", conclusion: null }];
r = await run(); ok("CI の 途中は 待つ", !r.called && r.code === 0, r);
checks = [];
r = await run(); ok("CI が まだ 無ければ 待つ", !r.called, r);
checks = [GREEN[0], { name: "CodeQL", status: "completed", conclusion: "failure" }];
r = await run(); ok("ほかの 検査が 赤でも 出さない", !r.called && /赤い/.test(r.out), r);
r = await run(); ok("同じ ことを 何度も 書かない", r.out === "", r);
checks = [{ name: "build-and-e2e", status: "completed", conclusion: "skipped" }];
r = await run(); ok("飛ばされた だけの CI は 緑では ない", !r.called, r);
checks = GREEN;
setLive(null);
r = await run(); ok("本番が 読めなければ 触らない", !r.called && r.code === 0, r);
setLive("<!DOCTYPE html>");
r = await run(); ok("版が わからなければ 触らない", !r.called, r);
setLive(first + "-dirty");
r = await run(); ok("手元の 直しが 混ざった 版なら 触らない", !r.called, r);
setLive("0".repeat(40));
r = await run(); ok("main に 無い 版なら 触らない", !r.called, r);

setLive(first);
r = await run(); ok("緑なら 出す。オプションは 付けない", r.called === "|\n" && r.code === 0 && readFileSync(join(box, "live"), "utf8").trim() === sha, r);
r = await run(); ok("出したら 終わり", !r.called && r.out === "", r);

commit({ "README.md": "2" });
r = await run(); ok("文書だけなら 出さない", !r.called, r);
ok("出さなくても 写しは 新しく なる（この スクリプトの 直しが 届く）", git(clone, "rev-parse", "HEAD") === git(origin, "rev-parse", "HEAD"));
r = await run("--retry"); ok("失敗して いない ときの --retry は 何も しない", !r.called, r);
sha = page({}, "dependabot[bot]");
r = await run(); ok("Dependabot だけでは 出さない", !r.called && /Dependabot/.test(r.out), r);
sha = page();
r = await run(); ok("つぎの 変更と 一緒に 出る", !!r.called && readFileSync(join(box, "live"), "utf8").trim() === sha, r);
page();
sha = page({}, "dependabot[bot]");
r = await run(); ok("人の 変更の あとに Dependabot が 入っても 出す", !!r.called && readFileSync(join(box, "live"), "utf8").trim() === sha, r);
commit({ "README.md": "3" });
page({}, "dependabot[bot]");
r = await run(); ok("文書と Dependabot だけでは 出さない", !r.called && /Dependabot/.test(r.out), r);

page({ "scripts/deploy.sh": deploy(true) });
r = await run(); ok("失敗を 知らせる", !!r.called && r.code === 1 && /失敗/.test(r.out), r);
r = await run(); ok("失敗した ものを くり返さない", !r.called && r.code === 0, r);
r = await run("--retry"); ok("--retry で やり直す", !!r.called, r);
sha = page({ "scripts/deploy.sh": deploy(false) });
js = "text/html";
r = await run(); ok("画面の 部品が 本番に 無ければ 失敗に する", !!r.called && r.code === 1, r);
r = await run(); ok("部品が 欠けて いても 自動では くり返さない", !r.called, r);
js = "text/javascript";
r = await run("--retry"); ok("版が 新しくても、部品が 欠けて いたなら --retry で 出し直す", !!r.called && r.code === 0, r);
sha = page();
r = await run(); ok("直した つぎの コミットは 出る", !!r.called && r.code === 0, r);
page({ "src/todo_app_backend/main.mo": "2" });
r = await run(); ok("バックエンドが 変わったら 人を 待つ", !r.called && /バックエンド/.test(r.out), r);

// cron に 入れる・外す（偽の crontab）
const bin = join(box, "bin"), tab = join(box, "tab");
mkdirSync(bin);
writeFileSync(join(bin, "crontab"), `#!/usr/bin/env bash\nif [ "$1" = -l ]; then if [ -f "${box}/broken" ]; then echo "crontab: cannot open" >&2; exit 1; fi; [ -f "${tab}" ] || { echo "no crontab for t" >&2; exit 1; }; cat "${tab}"; elif [ "$1" = -r ]; then rm -f "${tab}"; else cat > "${tab}"; fi\n`);
chmodSync(join(bin, "crontab"), 0o755);
writeFileSync(tab, "0 1 * * * other\n");
env.PATH = bin + ":" + env.PATH;
await run("--install");
r = await run("--install");
let lines = readFileSync(tab, "utf8").trim().split("\n");
ok("2 回 入れても 1 行。ほかの 予定は のこる", lines.length === 2 && lines[0] === "0 1 * * * other" && lines[1].startsWith("*/5 "), lines);
await run("--remove");
ok("外せる", readFileSync(tab, "utf8") === "0 1 * * * other\n", readFileSync(tab, "utf8"));

writeFileSync(join(box, "broken"), "");
for (const a of ["--install", "--remove"]) { r = await run(a); ok(a + ": 予定が 読めなければ 何も 変えない", r.code === 1 && readFileSync(tab, "utf8") === "0 1 * * * other\n", r); }
rmSync(join(box, "broken"));
rmSync(tab);
r = await run("--install");
ok("予定が 1 つも 無くても 入れられる", r.code === 0 && readFileSync(tab, "utf8").startsWith("*/5 "), r);

server.close();
rmSync(box, { recursive: true, force: true });
console.log(`${done - bad}/${done} 項目`);
if (bad) process.exit(1);
