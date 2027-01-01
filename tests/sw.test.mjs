/**
 * 古い 画面が 出つづけない ための 検算（sw.js を 画面なしで 動かす）。
 *
 *   1. 同じ 版なら 貯めた もの、新しい 版が 出て いたら 取りに 行く
 *   2. つながらない ときは 貯めた ものを 出す
 *   3. 古い 版の まま 開いて いる 画面を 読み直させる。その 終わりは 待たない（待つと 固まる）
 *   4. 配備の 途中で 古い index.js や style.css が 混ざったら 貯めない
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const code = readFileSync(new URL("../src/todo_app_frontend/assets/sw.js", import.meta.url), "utf8");
let bad = 0, done = 0;
const check = (name, ok) => { done += 1; if (!ok) { bad += 1; console.log("FAIL  " + name); } };

function worker(mine, live) {
  const on = {}, moved = [];
  const cache = { addAll: async () => {}, put: () => {}, match: async r => (String(r.url ?? r).endsWith("new.js") ? undefined : new Response("cached")) };
  const self = {
    location: { href: "https://x.test/sw.js?v=" + mine, origin: "https://x.test" },
    addEventListener: (name, f) => { on[name] = f; }, skipWaiting() {},
    clients: { claim: async () => {}, matchAll: async () => [{ url: "https://x.test/#/", navigate: url => { moved.push(url); return new Promise(() => {}); } }] },
  };
  const fetch = async r => {
    if (live === null) throw new TypeError("offline");
    return new Response(String(r.url ?? r).endsWith("/build.txt") ? live : "network");
  };
  vm.runInNewContext(code, { self, fetch, caches: { open: async () => cache, keys: async () => [], delete: async () => {} }, URL, Request, Response, AbortController, setTimeout, clearTimeout, Date, Promise });
  return {
    moved,
    async get(path) { let p; on.fetch({ request: { method: "GET", url: "https://x.test" + path, mode: "no-cors" }, respondWith: x => { p = x; } }); return p && (await p).text(); },
    activate() { let p; on.activate({ waitUntil: x => { p = x; } }); return Promise.race([p.then(() => true), new Promise(r => setTimeout(r, 1000, false))]); },
  };
}

const same = worker("5", "5"), old = worker("5", "6"), off = worker("5", null), html = worker("5", "<!doctype html>");
for (const path of ["/", "/index.html", "/index.js", "/style.css"]) {
  check(path + " 同じ 版は 貯めた もの", (await same.get(path)) === "cached");
  check(path + " 新しい 版は 取りに 行く", (await old.get(path)) === "network");
  check(path + " つながらない ときは 貯めた もの", (await off.get(path)) === "cached");
  check(path + " 版が 読めない ときは 貯めた もの", (await html.get(path)) === "cached");
}
check("版の 印は 貯めない", (await same.get("/build.txt")) === undefined);
check("古い 画面が 開いて いても 固まらない", await old.activate());
check("古い 画面を 読み直させる", old.moved.join() === "https://x.test/#/");
for (const w of [same, off, html]) { await w.activate(); check("古く なければ 読み直さない", w.moved.length === 0); }


// 配備の 途中: 取った ものが この 版と ちがえば、貯めずに やめて、画面に 知らせる
async function install(script, style) {
  const on = {}, out = { dropped: 0, told: [], skipped: false, ok: true };
  const files = { "/index.js": script, "/style.css": style };
  const self = {
    location: { href: "https://x.test/sw.js?v=77&css=" + createHash("sha256").update("new css").digest("hex"), origin: "https://x.test" },
    addEventListener: (name, f) => { on[name] = f; }, skipWaiting() { out.skipped = true; },
    clients: { matchAll: async () => [{ postMessage: m => out.told.push(m) }] },
  };
  const cache = { addAll: async () => {}, match: async path => new Response(files[path]) };
  class Req { constructor(path) { this.url = path; } }
  vm.runInNewContext(code, { self, caches: { open: async () => cache, delete: async () => { out.dropped += 1; } }, URL, Request: Req, Response, Uint8Array, crypto, Promise });
  let p; on.install({ waitUntil: x => { p = x; } });
  await p.catch(() => { out.ok = false; });
  return out;
}
const good = await install('b="77"', "new css");
check("そろって いれば 貯める", good.ok && good.skipped && !good.dropped && !good.told.length);
for (const [name, script, style] of [["style.css が 古い", 'b="77"', "old css"], ["index.js が 古い", 'b="76"', "new css"]]) {
  const r = await install(script, style);
  check(name + " なら 貯めない", !r.ok && r.dropped === 1 && !r.skipped);
  check(name + " なら 画面に 知らせる", r.told.join() === "mixed");
}

console.log(`${done - bad}/${done} 項目`);
process.exit(bad ? 1 : 0);
