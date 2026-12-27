/**
 * 作品の 形と、端末への 保存。サーバーには 送らない（localStorage と、自分で 書き出す ファイルだけ）。
 *
 * 作品 = { v, id, name, sprites: [舞台, キャラクター…], vars, msgs }
 *   キャラクター = { id, name, isStage, x, y, dir, size, visible, rot, costume, costumes, blocks }
 *   絵 = { id, name, art } か { id, name, png }（自分で 描いた もの）
 */
import { ALL_BLOCKS } from "./program-blocks.mjs";
import { hasArt } from "./program-art.mjs";

const INDEX = "program.index.v1";
const ITEM = "program.item.v1.";
export const FILE_KIND = "learning-site-program";
const PNG = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;
/** 作る 側（program.js）も 同じ 数で 止める。ここだけで はじくと、保存した ものが 開けなく なる */
export const LIMIT = { sprites: 60, costumes: 60, vars: 200, blocks: 20000, name: 60, png: 4000000, list: 10000, text: 10000 };

let seq = 0;
export function newId(head = "i") {
  seq += 1;
  return head + Date.now().toString(36) + seq.toString(36) + Math.floor(Math.random() * 46656).toString(36);
}

export const makeCostume = (art, name) => ({ id: newId("c"), name, art });

export function makeSprite(name, costumes, more = {}) {
  return {
    id: newId("s"), name, isStage: false, x: 0, y: 0, dir: 90, size: 100, visible: true, rot: "flip",
    costume: 0, costumes, blocks: null, ...more,
  };
}

export function makeProject(name, stageName, backdrops, sprites) {
  return {
    v: 1, id: newId("p"), name,
    sprites: [makeSprite(stageName, backdrops, { isStage: true, rot: "none" }), ...sprites],
    vars: [], msgs: [],
  };
}

// --- 端末に のこす ---

function readIndex() {
  try {
    const list = JSON.parse(localStorage.getItem(INDEX) || "[]");
    return Array.isArray(list) ? list.filter(x => x && typeof x.id === "string") : [];
  } catch (error) {
    return [];
  }
}

/** 新しい 順の 一覧（名前と 日時だけ） */
export const listProjects = () => readIndex().sort((a, b) => b.at - a.at);

export function saveProject(project) {
  try {
    localStorage.setItem(ITEM + project.id, JSON.stringify(project));
    const rest = readIndex().filter(x => x.id !== project.id);
    localStorage.setItem(INDEX, JSON.stringify([...rest, { id: project.id, name: project.name, at: Date.now() }]));
    return true;
  } catch (error) {
    return false;
  }
}

export function loadProject(id) {
  try {
    return check(JSON.parse(localStorage.getItem(ITEM + id)));
  } catch (error) {
    return null;
  }
}

export function deleteProject(id) {
  try {
    localStorage.removeItem(ITEM + id);
    localStorage.setItem(INDEX, JSON.stringify(readIndex().filter(x => x.id !== id)));
  } catch (error) {
    /* 使えない 端末では、もともと 何も のこって いない */
  }
}

// --- ファイル ---

export const toFile = project => JSON.stringify({ kind: FILE_KIND, project });

/** ファイルの 中身を 作品に する。読めなければ null。もとの 作品を 上書き しない ように 番号は 付け直す */
export function fromFile(text) {
  try {
    const data = JSON.parse(text);
    if (!data || data.kind !== FILE_KIND) return null;
    const project = check(data.project);
    if (project) project.id = newId("p");
    return project;
  } catch (error) {
    return null;
  }
}

// --- 中身の 確かめ（人から もらった ファイルも 開くので、知らない ものは 通さない） ---

const KNOWN = new Set([...ALL_BLOCKS.map(b => b.type), "in_num", "in_text", "in_note", "my_def", "my_call", "my_arg"]);
const isId = v => typeof v === "string" && /^[\w-]{1,64}$/.test(v);
const text = (v, max = LIMIT.name) => (typeof v === "string" ? v.slice(0, max) : "");
const number = (v, lo, hi, init) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : init);
const value = v => (typeof v === "number" || typeof v === "boolean" ? v : text(String(v ?? ""), LIMIT.text));

function checkBlocks(json) {
  if (json === null || json === undefined) return null;
  const tops = json.blocks && json.blocks.blocks;
  if (tops === undefined) return null;
  if (!Array.isArray(tops)) throw new Error("blocks");
  let count = 0;
  const queue = [...tops];
  while (queue.length) {
    const b = queue.pop();
    count += 1;
    if (!b || !KNOWN.has(b.type) || count > LIMIT.blocks) throw new Error("block " + (b && b.type));
    if (b.type === "my_def" || b.type === "my_call") {
      const x = b.extraState;
      if (!x || !isId(x.id) || typeof x.name !== "string" || !Array.isArray(x.params) || x.params.length > 20
        || !x.params.every(p => typeof p === "string")) throw new Error("my block");
    }
    if (b.next) queue.push(b.next.block);
    for (const i of Object.values(b.inputs || {})) {
      if (i.block) queue.push(i.block);
      if (i.shadow) queue.push(i.shadow);
    }
  }
  return { blocks: { languageVersion: 0, blocks: tops } };
}

/** 形を たしかめて、きれいな 写しを 返す。だめなら null */
export function check(raw) {
  try {
    if (!raw || raw.v !== 1 || !isId(raw.id) || !Array.isArray(raw.sprites) || !raw.sprites.length
      || raw.sprites.length > LIMIT.sprites || !raw.sprites[0].isStage) return null;
    const sprites = raw.sprites.map((s, i) => {
      if (!isId(s.id) || !Array.isArray(s.costumes) || !s.costumes.length || s.costumes.length > LIMIT.costumes) throw new Error("sprite");
      const costumes = s.costumes.map(c => {
        if (!isId(c.id)) throw new Error("costume");
        if (typeof c.png === "string" && c.png.length <= LIMIT.png && PNG.test(c.png)) return { id: c.id, name: text(c.name), png: c.png };
        if (typeof c.art === "string" && hasArt(c.art)) return { id: c.id, name: text(c.name), art: c.art };
        throw new Error("picture");
      });
      return {
        id: s.id, name: text(s.name), isStage: i === 0,
        x: number(s.x, -1000, 1000, 0), y: number(s.y, -1000, 1000, 0), dir: number(s.dir, -180, 180, 90),
        size: number(s.size, 5, 500, 100), visible: s.visible !== false,
        rot: ["flip", "none", "all"].includes(s.rot) ? s.rot : "flip",
        costume: Math.round(number(s.costume, 0, costumes.length - 1, 0)), costumes, blocks: checkBlocks(s.blocks),
      };
    });
    const ids = new Set(sprites.map(s => s.id));
    if (ids.size !== sprites.length) return null;
    const vars = (raw.vars || []).slice(0, LIMIT.vars).filter(v => isId(v.id)).map(v => ({
      id: v.id, name: text(v.name), sprite: ids.has(v.sprite) ? v.sprite : null, list: !!v.list, show: v.show !== false,
      value: v.list ? (Array.isArray(v.value) ? v.value.slice(0, LIMIT.list).map(value) : []) : value(v.value ?? 0),
    }));
    const msgs = (raw.msgs || []).slice(0, LIMIT.vars).filter(m => isId(m.id)).map(m => ({ id: m.id, name: text(m.name) }));
    return { v: 1, id: raw.id, name: text(raw.name), sprites, vars, msgs };
  } catch (error) {
    return null;
  }
}
