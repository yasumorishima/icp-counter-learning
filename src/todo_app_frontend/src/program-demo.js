/**
 * お手本の 動きを 見せる。作る 前に「何を する もので、何が できるか」が 目で 分かる ように。
 *
 * できあがった 作品を、いま 動いて いる ブロックを 光らせながら 走らせて、終わったら 最初から もう 一度。
 * キャラクターや キーを 押す 作品は、手の 絵で 押して 見せる。音は 1 回目だけ 鳴らす。
 *
 * app = { vm(), restart(silent), keyButton(key), spriteBox(), mouseBox() }
 */
const LOOK = 1100, REST = 1500, LONGEST = 11000, TO_THE_END = 40000, HOLD = 700, EVERY = 1500, PRESSES = 3;

export class Demo {
  constructor(app, project, last) {
    this.app = app;
    this.src = JSON.stringify(project);
    this.last = last;
    const text = this.src;
    this.keys = [...new Set([...text.matchAll(/"KEY":"(\w+)"/g)].map(m => m[1]))];
    this.usesMouse = text.includes("_mouse");
    // 終わりの ある ものは 最後まで 見せる
    this.longest = /"ct_forever"/.test(text) ? LONGEST : TO_THE_END;
    this.round = 0;
    this.reset();
  }

  project() { return JSON.parse(this.src); }

  reset() { this.from = performance.now(); this.idle = 0; this.pressed = 0; this.held = null; this.going = false; }

  /** 1 コマごと。マウスを 使う 作品は、指を ぐるっと 動かして 見せる */
  frame() {
    if (!this.usesMouse || !this.going) return;
    const s = (performance.now() - this.from - LOOK) / 1000, { mouse } = this.app.vm();
    mouse.x = 130 * Math.sin(s * 1.3);
    mouse.y = 80 * Math.sin(s * 2.6);
  }

  /** 案内の 見回りごとに 呼ぶ。手を 出す 所（四角か 部品）を 返す */
  tick() {
    const now = performance.now(), at = now - this.from, vm = this.app.vm();
    const press = this.last.do === "tap" || this.last.do === "key";
    if (!this.going) {
      if (at < LOOK) return press ? this.where() : null;
      this.going = true;
      if (this.last.do !== "tap") vm.flag();
    }
    const run = at - LOOK;
    if (vm.asking) { this.askedAt ??= now; if (now - this.askedAt > 1600) { this.askedAt = null; vm.answerWith(this.app.answer()); } }
    if (press && run >= this.pressed * EVERY && this.pressed < PRESSES) {
      this.pressed += 1;
      if (this.last.do === "tap") vm.click(this.app.target());
      else { this.held = this.key(); vm.keyDown(this.held); }
    }
    if (this.held && run > (this.pressed - 1) * EVERY + HOLD) { vm.keyUp(this.held); this.held = null; }
    const busy = vm.running || (press && this.pressed < PRESSES);
    this.idle = busy ? 0 : this.idle || now;
    if ((this.idle && now - this.idle > REST) || at > this.longest) {
      // 動きを 減らす 設定の 人には 1 回だけ
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) { if (vm.running) vm.stopAll(); return null; }
      this.round += 1;
      this.app.restart(this.round);
      this.reset();
      return null;
    }
    if (this.usesMouse) return this.app.mouseBox();
    return press && (this.held || this.pressed < PRESSES) ? this.where() : null;
  }

  key() { return this.keys[(this.pressed - 1) % this.keys.length]; }
  where() { return this.last.do === "tap" ? this.app.spriteBox() : this.app.keyButton(this.held || this.keys[this.pressed % this.keys.length]); }
}
