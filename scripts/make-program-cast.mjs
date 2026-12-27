/**
 * プログラミングの キャラクターの 絵（program-cast.mjs）を 作る。絵を 足す ときだけ 手で 動かす。
 *
 *   mkdir -p /tmp/art && cd /tmp/art && npm i @iconify-json/fluent-emoji-flat
 *   node scripts/make-program-cast.mjs /tmp/art/node_modules/@iconify-json/fluent-emoji-flat/icons.json
 *
 * 絵は Microsoft の Fluent Emoji（MIT）。画面では 文字の 絵文字では なく SVG の 絵として 使う。
 * 舞台では 右が 前なので、左を 向いた 絵は 裏返す（名前の 前の <）。> は 右上を 向いた 絵を 右へ 回す。
 * 1 行 = 種類 / 名前（ことばは pa_〜） / 絵（2 枚 以上 なら 「次のコスチューム」で 動く）
 */
import { readFileSync, writeFileSync } from "node:fs";

const LIST = `
animal / lion / lion
animal / tiger / <tiger tiger-face
animal / elephant / <elephant
animal / giraffe / <giraffe
animal / panda / panda
animal / koala / koala
animal / monkey / <monkey monkey-face
animal / pig / <pig pig-face
animal / cow / <cow cow-face
animal / horse / <horse <horse-face
animal / unicorn / <unicorn
animal / sheep / <ewe
animal / fox / fox
animal / wolf / wolf
animal / mouse / <mouse mouse-face
animal / hamster / hamster
animal / squirrel / <chipmunk
animal / hedgehog / <hedgehog
animal / kangaroo / <kangaroo
animal / frog / frog
animal / turtle / turtle
animal / snake / <snake
animal / crocodile / crocodile
animal / dino / <t-rex <sauropod
animal / chick / hatching-chick <baby-chick front-facing-baby-chick
animal / hen / <chicken <rooster
animal / duck / <duck
animal / owl / owl
animal / penguin / penguin
sea / whale / <whale <spouting-whale
sea / dolphin / <dolphin
sea / shark / <shark
sea / octopus / octopus
sea / squid / squid
sea / crab / crab
sea / puffer / <blowfish
sea / tropical / <tropical-fish
sea / shell / spiral-shell
bug / snail / <snail
bug / bee / <honeybee
bug / ladybug / lady-beetle
bug / ant / <ant
bug / caterpillar / <bug
bug / spider / spider
people / walker / <person-walking <person-running person-standing
people / dancer / woman-dancing man-dancing
people / swimmer / <person-swimming
people / surfer / <person-surfing
people / biker / <person-biking
people / face / grinning-face face-with-tears-of-joy crying-face angry-face sleeping-face face-with-open-mouth winking-face smiling-face-with-sunglasses
people / ninja / ninja
people / wizard / person-mage
people / fairy / person-fairy
people / hero / person-superhero
people / astronaut / astronaut
people / santa / santa-claus
people / princess / princess
people / snowman / snowman
people / alien / alien alien-monster
people / dragon / <dragon <dragon-face
people / ogre / ogre
people / zombie / person-zombie
ride / bus / <bus oncoming-bus
ride / truck / <delivery-truck
ride / fireengine / <fire-engine
ride / police / <police-car
ride / ambulance / <ambulance
ride / taxi / <taxi
ride / racecar / <racing-car
ride / tractor / <tractor
ride / train / <locomotive
ride / bullet / <bullet-train <high-speed-train
ride / bicycle / <bicycle
ride / plane / >airplane
ride / helicopter / <helicopter
ride / ship / <ship
ride / sailboat / sailboat
ride / ufo / flying-saucer
ride / satellite / satellite
food / banana / banana
food / strawberry / strawberry
food / melon / watermelon
food / grapes / grapes
food / peach / peach
food / orange / tangerine
food / carrot / carrot
food / tomato / tomato
food / corn / ear-of-corn
food / riceball / rice-ball
food / sushi / sushi
food / ramen / steaming-bowl
food / burger / hamburger
food / pizza / pizza
food / donut / doughnut
food / cake / shortcake birthday-cake
food / icecream / soft-ice-cream
food / candy / candy
food / egg / egg
nature / sun / sun-with-face sun
nature / moon / full-moon waxing-gibbous-moon first-quarter-moon waxing-crescent-moon new-moon
nature / cloud / cloud cloud-with-rain cloud-with-lightning cloud-with-snow
nature / snowflake / snowflake
nature / rainbow / rainbow
nature / planet / ringed-planet
nature / earth / globe-showing-asia-australia globe-showing-americas globe-showing-europe-africa
nature / comet / <comet
nature / tree / deciduous-tree evergreen-tree palm-tree
nature / cactus / cactus
nature / tulip / tulip
nature / sunflower / sunflower
nature / sakura / cherry-blossom
nature / mushroom / mushroom
nature / leaf / fallen-leaf maple-leaf
nature / fire / fire
nature / drop / droplet
nature / bolt / high-voltage
thing / soccer / soccer-ball
thing / basket / basketball
thing / balloon / balloon
thing / gift / wrapped-gift
thing / key / key
thing / crown / crown
thing / gem / gem-stone
thing / trophy / trophy
thing / coin / coin
thing / bomb / bomb collision
thing / magnet / magnet
thing / umbrella / umbrella
thing / clock / alarm-clock
thing / drum / drum
thing / guitar / guitar
thing / trumpet / trumpet
thing / violin / violin
thing / keyboard / musical-keyboard
thing / note / musical-note
thing / teddy / teddy-bear
thing / dice / game-die
thing / kite / kite
thing / house / house
thing / castle / japanese-castle castle
thing / door / door
thing / target / bullseye
thing / book / open-book
thing / magnifier / magnifying-glass-tilted-left
`;
const { icons } = JSON.parse(readFileSync(process.argv[2], "utf8"));
const pictures = {}, cast = [];
for (const line of LIST.trim().split("\n")) {
  const [group, id, names] = line.split(" / ");
  const arts = names.split(" ").map((raw, i) => {
    const name = raw.replace(/^[<>]/, "");
    if (!icons[name]) throw new Error("絵が 無い: " + name);
    pictures["f_" + id + i] = raw[0] === "<" ? `<g transform="translate(32 0) scale(-1 1)">${icons[name].body}</g>`
      : raw[0] === ">" ? `<g transform="rotate(45 16 16)">${icons[name].body}</g>` : icons[name].body;
    return "f_" + id + i;
  });
  cast.push({ id, group, arts });
}
const row = v => "  " + JSON.stringify(v);
writeFileSync(new URL("../src/todo_app_frontend/src/program-cast.mjs", import.meta.url),
  "// scripts/make-program-cast.mjs が 作る。手で 直さない。\n// 絵: Fluent Emoji (c) Microsoft Corporation, MIT License（THIRD-PARTY-NOTICES.txt）\n" +
  "export const MORE_CAST = [\n" + cast.map(row).join(",\n") + ",\n];\n/** 32 x 32 の 絵 */\nexport const MORE_PICTURES = {\n" +
  Object.entries(pictures).map(([k, v]) => `  ${k}: ${JSON.stringify(v)}`).join(",\n") + ",\n};\n");
console.log(cast.length + " 種類 / " + Object.keys(pictures).length + " 枚");
