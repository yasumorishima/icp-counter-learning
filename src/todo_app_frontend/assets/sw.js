/**
 * 電波が無くても ドリルが開けるようにする。
 *
 * ドリルは問題も記録も端末の中で完結しているので、いちど読み込めば通信は要らない。
 *
 * **つながって いる ときは、かならず 新しい 版を 見せる**（持ち主の 指摘。2026-12-28）。
 * 前は 貯めた ものを 先に 見せて いたので、直した あとも 古い 画面が 出つづけた。
 * いまは 小さい build.txt で 版を くらべ、同じ なら 貯めた もの、新しければ 取りに 行く。
 */

const ASKED = new URL(self.location.href).searchParams;
const VERSION = ASKED.get("v") || "0";
const CSS = ASKED.get("css");
const CACHE = "drill-" + VERSION;

// 最初に取っておくもの。ここに無いものも、いちど通ればあとから貯まる
const SHELL = ["/", "/index.html", "/index.js", "/style.css", "/manifest.json", "/icons/icon-192.png", "/icons/icon-512.png"];

const PAGES = SHELL.slice(0, 4);

/** いま 出て いる 版。つながらない・3 秒で 返らない ときは null */
let asked = null;
function live() {
  if (asked && Date.now() - asked.at < 5000) return asked.answer;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 3000);
  const answer = fetch("/build.txt", { cache: "no-store", signal: stop.signal })
    .then(r => (r.ok ? r.text() : ""))
    .then(text => (/^\d+$/.test(text.trim()) ? text.trim() : null))
    .catch(() => null)
    .finally(() => clearTimeout(timer));
  asked = { at: Date.now(), answer };
  return answer;
}

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(async cache => {
        await cache.addAll(SHELL.map(path => new Request(path, { cache: "reload" })));
        if (await matches(cache)) return;
        // 貯めずに やめる。つぎに 開いた とき、また はじめから 取る
        await caches.delete(CACHE);
        const pages = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        pages.forEach(page => page.postMessage("mixed"));
        throw new Error("配備の途中で、古いものが混ざっている");
      })
      .then(() => self.skipWaiting())
  );
});

/**
 * 取った ものが ほんとうに この 版か。
 * 配備の 途中は、新しい index.js と 古い style.css が いっしょに 返る ことが ある（2027-01-01 に 本番で 見つけた）。
 * その まま 貯めると、つぎの 版が 出るまで 画面が 崩れた ままに なる。
 */
async function matches(cache) {
  if (!CSS) return true;
  const [script, style] = await Promise.all(["/index.js", "/style.css"].map(path => cache.match(path)));
  if (!(await script.text()).includes(VERSION)) return false;
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", await style.arrayBuffer()));
  return [...hash].map(n => n.toString(16).padStart(2, "0")).join("") === CSS;
}

self.addEventListener("activate", event => {
  event.waitUntil(
    caches
      .keys()
      .then(names => Promise.all(names.filter(n => n !== CACHE).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
      .then(refresh)
  );
});

/** 古い 画面が 開いて いたら、読み直させる（この 仕組みが 無い 前の 版も、ここで 新しく なる） */
async function refresh() {
  const now = await live();
  if (!now || now === VERSION) return;
  const pages = await self.clients.matchAll({ type: "window" });
  // 終わりを 待たない。activate が 済むまで 読み込みの 返事が できず、おたがいに 待って 固まる
  pages.forEach(page => page.navigate?.(page.url).catch(() => null));
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // 外（キャニスターへの問い合わせ等）は触らない
  if (url.pathname.endsWith(".txt")) return; // 版の 印は 貯めない

  event.respondWith(answer(request, PAGES.includes(url.pathname)));
});

async function answer(request, isPage) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request, { ignoreSearch: true });
  if (hit && isPage) {
    const now = await live();
    // 新しい 版は ここには 貯めない（古い ものと 混ざる）。その 版の sw.js が 自分で 貯める
    if (now && now !== VERSION) return fetch(request.url, { cache: "no-store" }).then(r => (r.ok ? r : hit), () => hit);
  }
  if (hit) return hit;
  try {
    const fresh = await fetch(request);
    if (fresh.status === 200 && fresh.type === "basic") cache.put(request, fresh.clone());
    return fresh;
  } catch (error) {
    if (request.mode !== "navigate") throw error;
    return (await cache.match("/index.html")) || Response.error();
  }
}
