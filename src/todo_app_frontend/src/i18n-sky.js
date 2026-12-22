/**
 * そら（星空）の 画面の 文言。
 *
 * 画面の 骨組み（見出し・ボタン・「この 空に ついて」）は index.html 側なので
 * i18n-core に ある。ここは sky.js / sky-view.js が 描くときに 作る 文字だけ。
 *
 * 星の 固有名と 星座の 名前は データ（sky-stars.mjs / sky-figures.mjs）に
 * 日本語で 入って いる。そのまま 出すので ここには 無い。
 *
 * 日本語は こども向けなので、やさしい言い方の漢字かな交じり文に、ふりがなを付ける（ruby.js）。
 * 英語も 同じ ねらいで、みじかく やさしい 語を えらぶ。
 */

export const skyEn = {
  // --- 見る 場所 ---
  sk_place_sapporo: "Sapporo",
  sk_place_sendai: "Sendai",
  sk_place_tokyo: "Tokyo",
  sk_place_yokohama: "Yokohama",
  sk_place_nagoya: "Nagoya",
  sk_place_osaka: "Osaka",
  sk_place_hiroshima: "Hiroshima",
  sk_place_fukuoka: "Fukuoka",
  sk_place_naha: "Naha",
  sk_place_ishigaki: "Ishigaki Island",
  sk_place_here: "Where I am",

  // --- 時間を 送る 速さ ---
  sk_speedStop: "Stop",
  sk_speedMin: "1 min",
  sk_speedHour: "1 hour",
  sk_speedDay: "1 day",

  // --- 方角（画面に 出るので みじかく） ---
  sk_dirN: "N",
  sk_dirNNE: "NNE",
  sk_dirNE: "NE",
  sk_dirENE: "ENE",
  sk_dirE: "E",
  sk_dirESE: "ESE",
  sk_dirSE: "SE",
  sk_dirSSE: "SSE",
  sk_dirS: "S",
  sk_dirSSW: "SSW",
  sk_dirSW: "SW",
  sk_dirWSW: "WSW",
  sk_dirW: "W",
  sk_dirWNW: "WNW",
  sk_dirNW: "NW",
  sk_dirNNW: "NNW",

  // --- 日づけと 時こく ---
  sk_wdSun: "Sun",
  sk_wdMon: "Mon",
  sk_wdTue: "Tue",
  sk_wdWed: "Wed",
  sk_wdThu: "Thu",
  sk_wdFri: "Fri",
  sk_wdSat: "Sat",
  // {0}年 {1}月 {2}日 {3}曜 {4}時 {5}分 {6}月(2けた) {7}日(2けた)
  sk_whenFmt: "{3}, {0}-{6}-{7} {4}:{5}",
  sk_whereLine: "{0} · looking {1}",
  // --- 見えない 人への 読み上げ（#sky-read） ---
  sk_readLook: "Looking {0} ({3} degrees), {1} degrees up, {2} degrees wide",
  sk_readNear: "Nearest the middle: {0}",
  sk_readNone: "Nothing bright near the middle",
  // {1} は 分の ぶん。0 分の ときは 空なので、あいだの 空白は 分の 側に つける
  sk_shiftPlus: "+{0} h{1}",
  sk_shiftMinus: "-{0} h{1}",
  sk_shiftMinPart: " {0} min",
  sk_pickedWhen: "The time you picked",

  // --- 月・太陽・惑星 ---
  sk_moon: "Moon",
  sk_sun: "Sun",
  sk_planet_mercury: "Mercury",
  sk_planet_venus: "Venus",
  sk_planet_mars: "Mars",
  sk_planet_jupiter: "Jupiter",
  sk_planet_saturn: "Saturn",
  sk_planet_uranus: "Uranus",
  sk_planet_neptune: "Neptune",

  // --- 押したときに 出る ふきだし ---
  sk_tipAlt: "{0} degrees above the horizon · {1}",
  sk_tipPlanet: "magnitude {0} · {1} AU (light takes {2} min)",
  sk_tipMoon: "{0}% of it is lit · {1} km away",
  sk_tipSun: "{0} million km · light takes {1} min",

  // --- 星 1 つの 説明 ---
  sk_starOnly: "Star",
  sk_starInCon: "A star in {0}",
  sk_mag: "magnitude {0}",
  sk_surfaceTemp: "surface about {0} degrees",
  sk_sep: " · ",

  // --- 現在地 ---
  sk_geoNo: "This device cannot find where you are.",
  sk_geoSearch: "Looking for where you are…",
  sk_geoAt: "{0} degrees N · {1} degrees E",
  sk_geoFail: "Could not find where you are, so here is the sky over the town you picked.",
};

export const skyJa = {
  // --- 見る 場所 ---
  sk_place_sapporo: "札幌《さっぽろ》",
  sk_place_sendai: "仙台《せんだい》",
  sk_place_tokyo: "東京《とうきょう》",
  sk_place_yokohama: "横浜《よこはま》",
  sk_place_nagoya: "名古屋《なごや》",
  sk_place_osaka: "大阪《おおさか》",
  sk_place_hiroshima: "広島《ひろしま》",
  sk_place_fukuoka: "福岡《ふくおか》",
  sk_place_naha: "那覇《なは》",
  sk_place_ishigaki: "石垣島《いしがきじま》",
  sk_place_here: "今《いま》いる所《ところ》",

  // --- 時間を 送る 速さ ---
  sk_speedStop: "止《と》める",
  sk_speedMin: "1分《ふん》",
  sk_speedHour: "1時間《じかん》",
  sk_speedDay: "1日《にち》",

  // --- 方角 ---
  sk_dirN: "北《きた》",
  sk_dirNNE: "北北東《ほくほくとう》",
  sk_dirNE: "北東《ほくとう》",
  sk_dirENE: "東北東《とうほくとう》",
  sk_dirE: "東《ひがし》",
  sk_dirESE: "東南東《とうなんとう》",
  sk_dirSE: "南東《なんとう》",
  sk_dirSSE: "南南東《なんなんとう》",
  sk_dirS: "南《みなみ》",
  sk_dirSSW: "南南西《なんなんせい》",
  sk_dirSW: "南西《なんせい》",
  sk_dirWSW: "西南西《せいなんせい》",
  sk_dirW: "西《にし》",
  sk_dirWNW: "西北西《せいほくせい》",
  sk_dirNW: "北西《ほくせい》",
  sk_dirNNW: "北北西《ほくほくせい》",

  // --- 日づけと 時こく ---
  sk_wdSun: "日《にち》",
  sk_wdMon: "月《げつ》",
  sk_wdTue: "火《か》",
  sk_wdWed: "水《すい》",
  sk_wdThu: "木《もく》",
  sk_wdFri: "金《きん》",
  sk_wdSat: "土《ど》",
  // {0}年 {1}月 {2}日 {3}曜 {4}時 {5}分 {6}月(2けた) {7}日(2けた)
  sk_whenFmt: "{0}年《ねん》{1}月《がつ》{2}日《ついたち》({3}) {4}:{5}",
  sk_whereLine: "{0}　{1}の空《そら》",
  // --- 見えない 人への 読み上げ（#sky-read） ---
  sk_readLook: "{0}の空《そら》（{3}度《ど》）・高《たか》さ{1}度《ど》・見《み》える広《ひろ》さ{2}度《ど》",
  sk_readNear: "真《ま》ん中《なか》に近《ちか》いのは {0}",
  sk_readNone: "真《ま》ん中《なか》のあたりには明《あか》るいものがありません",
  sk_shiftPlus: "＋{0}時間《じかん》{1}",
  sk_shiftMinus: "−{0}時間《じかん》{1}",
  sk_shiftMinPart: "{0}分《ふん》",
  sk_pickedWhen: "選《えら》んだ日時《にちじ》",

  // --- 月・太陽・惑星 ---
  sk_moon: "月《つき》",
  sk_sun: "太陽《たいよう》",
  sk_planet_mercury: "水星《すいせい》",
  sk_planet_venus: "金星《きんせい》",
  sk_planet_mars: "火星《かせい》",
  sk_planet_jupiter: "木星《もくせい》",
  sk_planet_saturn: "土星《どせい》",
  sk_planet_uranus: "天王星《てんのうせい》",
  sk_planet_neptune: "海王星《かいおうせい》",

  // --- 押したときに 出る ふきだし ---
  sk_tipAlt: "高《たか》さ {0}度《ど》 ・ {1}",
  sk_tipPlanet: "{0}等《とう》 ・ {1}天文単位《てんもんたんい》（光《ひかり》で{2}分《ふん》）",
  sk_tipMoon: "かがやいている部分《ぶぶん》 {0}% ・ {1} km",
  sk_tipSun: "{0}百万《ひゃくまん》km ・ 光《ひかり》で{1}分《ふん》",

  // --- 星 1 つの 説明 ---
  sk_starOnly: "星《ほし》",
  sk_starInCon: "{0}の星《ほし》",
  sk_mag: "{0}等《とう》",
  sk_surfaceTemp: "表面《ひょうめん》およそ {0}度《ど》",
  sk_sep: " ・ ",

  // --- 現在地 ---
  sk_geoNo: "この端末《たんまつ》では現在地《げんざいち》を使《つか》えません。",
  sk_geoSearch: "現在地《げんざいち》を探《さが》しています…",
  sk_geoAt: "北緯《ほくい》{0}度《ど》 ・ 東経《とうけい》{1}度《ど》",
  sk_geoFail: "現在地《げんざいち》を使《つか》えなかったので、選《えら》んだ街《まち》の空《そら》を出《だ》します。",
};
