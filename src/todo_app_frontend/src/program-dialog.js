/** プログラミングの 小さな 窓（名前を 聞く・確かめる・選ぶ）。<dialog> なので、焦点と Esc は ブラウザが 面倒を 見る */
import { t, th } from "./i18n";
import { setRuby } from "./ruby";

export function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") e.className = v;
    else if (k === "marked") setRuby(e, v);
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, "");
    else if (v !== false && v !== undefined && v !== null) e.setAttribute(k, v);
  }
  e.append(...kids.filter(k => k !== null && k !== undefined));
  return e;
}

/** 窓を 開く。fill(body, close) が 中身を 作る。閉じたら close に わたした 値で 終わる。
 *  leave = 中身が 途中（body.unsaved()）の とき、閉じる 前に 聞く 窓 */
export function openPanel(title, fill, { wide = false, leave = null } = {}) {
  return new Promise(resolve => {
    const box = el("dialog", { class: "pg-dialog" + (wide ? " is-wide" : ""), "aria-label": title.plain });
    let result = null;
    const close = value => { result = value === undefined ? null : value; box.close(); };
    const body = el("div", { class: "pg-dialog-body" });
    const quit = async () => { if (!leave || !body.unsaved() || await leave()) close(null); };
    box.addEventListener("cancel", e => { if (e.target === box) { e.preventDefault(); quit(); } });
    box.append(
      el("div", { class: "pg-dialog-head" },
        el("h3", { class: "pg-dialog-title", marked: title.marked }),
        el("button", { type: "button", class: "pg-x", "aria-label": t("pg_close"), onclick: quit }, "×")),
      body,
    );
    box.addEventListener("close", () => { box.remove(); resolve(result); });
    // 指を 離して 窓が 開いた とき、その 指の click が 窓に 届く（× や 外がわを 押した ことに なって すぐ 閉じる）。
    // 窓の 中で 押し始めた ものだけ 受ける。キーボードの click は detail が 0
    let from = null;
    box.addEventListener("pointerdown", e => { from = e.target; }, true);
    box.addEventListener("click", e => {
      if (e.detail > 0 && !from) { e.stopPropagation(); e.preventDefault(); } else if (from === box && e.target === box) quit();
    }, true);
    fill(body, close);
    document.body.append(box);
    box.showModal();
  });
}

/** 名前や 数を 聞く。やめたら null。checks = [{ id, label, on }] を 足せる */
export function askText(title, value = "", { checks = [], radios = null, more = null, numeric = false } = {}) {
  return openPanel(title, (body, close) => {
    const input = el("input", { type: "text", class: "pg-input", "aria-label": title.plain, maxlength: 60, autocomplete: "off", inputmode: numeric ? "decimal" : null });
    input.value = value;
    // 数字だけの キーボードには「−」が 無い ことが ある
    const sign = numeric ? el("button", { type: "button", class: "btn-ghost", "aria-label": t("pg_sign"), onclick: () => { input.value = /^[-−－ー]/.test(input.value) ? input.value.slice(1) : "-" + input.value; } }, "+ / −") : null;
    const second = more ? el("input", { type: "text", class: "pg-input", "aria-label": more.plain, maxlength: 200, autocomplete: "off" }) : null;
    if (second) second.value = more.value;
    const boxes = checks.map(c => {
      const b = el("input", { type: "checkbox" });
      b.checked = c.on;
      return { id: c.id, b, row: el("label", { class: "pg-check" }, b, el("span", { marked: c.label })) };
    });
    const picks = (radios || []).map((r, i) => {
      const b = el("input", { type: "radio", name: "pg-radio", value: r.id });
      b.checked = i === 0;
      return { id: r.id, b, row: el("label", { class: "pg-check" }, b, el("span", { marked: r.label })) };
    });
    const form = el("form", { method: "dialog", class: "pg-form", onsubmit: e => {
      e.preventDefault();
      close({
        text: input.value.trim(), more: second ? second.value : "",
        ...Object.fromEntries(boxes.map(x => [x.id, x.b.checked])),
        pick: (picks.find(x => x.b.checked) || {}).id,
      });
    } }, sign ? el("div", { class: "pg-row pg-number" }, sign, input) : input,
    ...(second ? [el("p", { class: "pg-label", marked: more.marked }), second] : []),
    ...boxes.map(x => x.row), ...picks.map(x => x.row),
    el("div", { class: "pg-row" },
      el("button", { type: "submit", class: "btn-ghost pg-main-btn" }), el("button", { type: "button", class: "btn-ghost", onclick: () => close(null) })));
    const [okBtn, noBtn] = form.querySelectorAll(".pg-row:last-child button");
    okBtn.innerHTML = th("pg_ok");
    noBtn.innerHTML = th("pg_cancel");
    body.append(form);
    requestAnimationFrame(() => { input.focus(); input.select(); });
  });
}

export function confirmBox(title, danger) {
  return openPanel(title, (body, close) => {
    const yes = el("button", { type: "button", class: "btn-ghost btn-danger", onclick: () => close(true) });
    const no = el("button", { type: "button", class: "btn-ghost", onclick: () => close(null) });
    yes.innerHTML = th(danger || "pg_ok");
    no.innerHTML = th("pg_cancel");
    body.append(el("div", { class: "pg-row" }, yes, no));
  });
}
