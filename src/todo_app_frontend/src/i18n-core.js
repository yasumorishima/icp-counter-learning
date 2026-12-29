/**
 * index.html に 直接 書いてある 文言（画面の骨組み）。
 * 動く部分の 文言は i18n-drill / i18n-shogi / i18n-sky にある。
 *
 * 日本語は、ふつうの漢字かな交じり文に、ふりがなを付ける（書き方は ruby.js）。
 * 漢字には 1 つ残らず読みを書く。ことばの間に空白は入れない。
 * 英語も 同じ ねらいで、みじかく やさしい 語を えらぶ。
 */

export const coreEn = {
  // --- サイト全体 ---
  c_siteName: "Learning Site",
  c_metaDesc:
    "Math drills for grades 1-6, programming with blocks, a robot vacuum and a baseball robot to program, shogi you can play on your own, and the real night sky for any place and time. No ads, no sign-up. Your records stay on your device.",
  c_ogDesc: "No ads, no sign-up. Your records stay on your device.",

  // --- ヘッダー ---
  c_sound: "Sound",
  c_textSize: "Text size",
  c_sizeMark: "A",
  c_ruby: "Show readings above kanji",
  c_theme: "Light or dark",
  c_tools: "Settings",
  c_language: "Language",

  // --- トップ（えらぶ） ---
  c_pickTitle: "What shall we do?",
  c_pickDrill: "Math drills",
  c_pickDrillNote: "Grades 1-6 · sums and word problems",
  c_pickProgram: "Programming",
  c_pickProgramNote: "Join blocks, make things move",
  c_programPickTitle: "Which one will you try?",
  c_pickRobot: "Robot vacuum",
  c_pickRobotNote: "Line up commands and clean the room",
  c_pickCraft: "Build contraptions (Minecraft)",
  c_pickCraftNote: "Make them on your Switch, one step at a time",
  c_pickYakyu: "Baseball robot",
  c_pickYakyuNote: "Program how it fields and bats",
  c_pickShogi: "Shogi",
  c_pickShogiNote: "Play against the computer",
  c_pickSolidNote: "Turn and unfold",
  c_pickSky: "Sky",
  c_pickSkyNote: "The real sky, right now",
  c_pickAsobi: "Play",
  c_pickAsobiNote: "For little ones, from age 3",
  c_go: "Start",

  // --- しょうぎ（はじめる画面） ---
  c_shogiTitle: "Shogi",
  c_shogiLede: "Pick how strong your opponent is and which side you play.",
  c_shogiStrength: "How strong",
  c_shogiSide: "Which side are you",
  c_shogiStart: "Start",
  c_shogiResume: "Carry on from last time",
  c_shogiHowTo: "How to play",
  c_shogiHow1Head: "Moving",
  c_shogiHow1:
    "Tap one of your pieces and the squares it can reach light up as green circles. Tap a circle to move there. How the piece you picked moves is shown under the board.",
  c_shogiHow2Head: "Captured pieces come back",
  c_shogiHow2:
    "When you take one of your opponent's pieces it becomes yours. Tap it in your hand, then tap any empty square to drop it there.",
  c_shogiHow3Head: "Promoting",
  c_shogiHow3:
    "A piece that reaches your opponent's camp (the three ranks farthest from you) can become stronger. You are asked \"Promote?\" as it goes in.",
  c_shogiHow4Head: "Things you may not do",
  c_shogiHow4:
    "Two pawns on the same file, dropping a pawn, lance or knight where it could never move again, and dropping a pawn to give checkmate straight away. Those three are simply not offered.",
  c_shogiHow5Head: "Check and winning",
  c_shogiHow5:
    "When your king is attacked (check) you must play a move that saves it. When it can no longer get away, that is checkmate and the game is over.",
  c_shogiHow6Head: "Walking the king across",
  c_shogiHow6:
    "When both kings walk into the opponent's camp, checkmate may stop being possible. Then the game can be ended on points, counting the pieces in the camp and in hand (rook and bishop are 5 points, everything else 1). A button appears under the board only when that is possible (31 points or more wins, from 24 it is a draw).",
  c_shogiHow7Head: "Repeating check",
  c_shogiHow7:
    "If the same position comes up four times the game stops there. Normally it is a draw, but if one side kept giving check the whole time, that side loses.",
  c_shogiHow8Head: "If you get stuck",
  c_shogiHow8: "\"Hint\" shows a good next move. \"Take back\" undoes your move.",
  c_back: "Back",

  // --- しょうぎ（対局中） ---
  c_shogiQuit: "Stop",
  c_shogiFlip: "Turn the board",
  c_shogiHint: "Hint",
  c_shogiUndo: "Take back",
  c_shogiResign: "I resign",
  c_shogiMoves: "Moves so far",
  c_shogiPromoteAsk: "Promote?",
  c_shogiPromoteYes: "Promote",
  c_shogiPromoteNo: "Leave it",
  c_shogiAgain: "Play again",
  c_shogiSeeBoard: "Look at the board",

  // --- さんすう（トップ） ---
  c_whoHello: "Hello",
  c_whoSwitch: "Change who is using this ▼",
  c_records: "Records",
  c_catGroup: "What to practise",
  c_whoNameTitle: "Choose a name",
  c_whoNameLede: "These records stay on this device only.",
  c_whoNamePh: "name",
  c_whoNameLabel: "The name to keep records under",
  // えらぶ 画面の「よみあげ・キーボードで つかうとき」
  c_a11yTitle: "Using this with a screen reader or a keyboard",
  c_a11yStart: "The reading aloud comes from your device, not from this site: TalkBack on Android, VoiceOver on iPhone and Mac, Narrator on Windows. This site hands that reader a name for everything on the page.",
  c_a11yDrill: "Arithmetic: the question and every answer button are reached with Tab and chosen with Enter. Whether you got it right is shown as text, not only as a sound, and it is read aloud.",
  c_a11ySky: "Sora: arrow keys look around, plus and minus zoom, Enter reads what is in the middle. The direction and height you are looking at are spoken every time you move.",
  c_a11yAsobi: "Play: Tab moves between things, Enter or Space touches them. Moles and balloons make a small sound when they appear.",
  c_a11yProgram: "Programming: move through the blocks with the arrow keys and press Enter to choose. What the characters say is read aloud too",
  c_a11yRobo: "Robot vacuum: every block is a button. Move with Tab, add with Enter. The room and the result are also announced",
  c_a11yYakyu: "Baseball robot: every block is a button. Move with Tab, add with Enter. Where the ball is and the result are also announced",
  c_a11yShogi: "Shogi: every square is a button, named like \"5e black pawn\".",
  c_a11ySound: "The note button at the top turns sound off. Next to it, text size has three steps.",
  // えらぶ 画面の いちばん下：日記アプリ（Android だけ）
  c_diaryLink: "A diary app (Android only, on Google Play)",
  c_whoStart: "Start",
  c_dailyLabel: "Today's sheet",
  c_timeLabel: "Time attack",
  c_timeGo: "60 seconds",
  c_levelRank: "Level 1",

  // --- 問題・けっか・しょうじょう ---
  c_quizQuit: "Stop",
  c_resultAgain: "Once more",
  c_resultOther: "Another topic",
  c_awardPrint: "Print it",

  // --- きろく ---
  c_kirokuTitle: "Records",
  c_kirokuLede: "The records are on this device only. Nothing is sent anywhere.",
  c_kirokuMove: "Moving to another device",
  c_kirokuExport: "Save to a file",
  c_kirokuImport: "Read a file",

  // --- そら ---
  c_skyCanvas: "The night sky. Drag to look around. Arrow keys look around, plus and minus zoom, Enter reads what is in the middle.",
  c_skyIn: "Closer",
  c_skyOut: "Further",
  c_skyNow: "Now",
  c_skyShiftLabel: "Move the time up to 12 hours either way",
  c_skyWhen: "Date and time",
  c_skySpeed: "Run the time",
  c_skyWhere: "Where you are looking from",
  c_skyFaceSouth: "Face south",
  c_skyShow: "What to show",
  c_skyLines: "Constellation lines",
  c_skyNames: "Constellation names",
  c_skyMilky: "The Milky Way",
  c_skyAbout: "About this sky",
  c_skyAbout1:
    "Drag the screen to look around. Pinch with two fingers to come closer. Tap a star to see its name and how bright it is.",
  c_skyAbout2:
    "It shows the 8,404 stars you could see with your eyes (down to magnitude 6.5). The colours match the real ones: bluer stars are hotter, redder stars are cooler.",
  c_skyAbout3:
    "Where the Moon, the Sun and the planets are is worked out here, for that exact time. The slow wobble of the Earth since the year 2000 is taken into account too.",
  c_skyAbout4: "It works with no signal. Nothing you look at is sent anywhere.",
  c_skyCredit1: "Star positions come from",
  c_skyCredit2: "(Hoffleit & Warren 1991, V/50 at VizieR/CDS). The constellation lines and names and the shape of the Milky Way come from",
  c_skyCredit3:
    "(Copyright (c) 2015, Olaf Frohn, BSD 3-Clause License). Both are used with the notices their authors asked for kept in place.",
  c_skyCreditLink: "Full notices",

  // --- 支援（このサイトについて） ---
  c_supportMore: "For people who want the details",
  supportNav: "Support",
  supportHeading: "SUPPORT",
  supportIntro:
    "This site has no ads and no sign-up. It costs a little to keep running, and for now the person who made it pays for that.",
  fuelHeading: "How long it can keep running",
  fuelYears: "about {0} years",
  fuelMonths: "about {0} months",
  fuelDetail: "{0} left, using {1} a year",
  fuelUnknown: "cannot check right now",
  supportHow: "How to help",
  supportHow1:
    "Top up the backend canister with cycles. Most top-up services only need the canister ID below.",
  supportHow2: "Or, from a wallet canister:",
  backendIdLabel: "Data canister",
  frontendIdLabel: "Site canister",
  copy: "Copy",
  noIcpNote:
    "Sending ICP straight to the canister does nothing. ICP has to be turned into cycles first.",
  waysHeading: "Where to get cycles",
  wayNns: "NNS — the official app. Turn ICP into cycles and top up any canister ID.",
  wayTopup: "icptopup.com — tops up with just the canister ID.",
  wayCycleops: "CycleOps — keeps a canister topped up automatically.",
  wayDex: "ICPSwap — a DEX, if you need to get ICP first.",
  supportThanks: "Thank you for keeping it running.",
  // 支援ページ：アクセス解析（Google アナリティクス）の 開示と 止める ボタン
  gaHeading: "Visit statistics",
  gaText:
    "This site uses Google Analytics to see which screens are used and how often. Google sets a cookie (_ga) to recognise this device and receives the screens opened, time spent, rough region and the kind of device and browser. Drill records, names and answers are never sent. The button below stops it on this device.",
  gaStop: "Stop measuring on this device",
  gaResume: "Measure again",
  gaOn: "Measuring is on.",
  gaOff: "Measuring is stopped on this device.",
  backHome: "Back",
  counterNote: "This site used to be a counter. It is still here.",
};

export const coreJa = {
  // --- サイト全体 ---
  c_siteName: "学習《がくしゅう》サイト",
  c_metaDesc: "小学《しょうがく》1〜6年《ねん》の算数《さんすう》ドリル、ブロックをつないで動《うご》かすプログラミング、掃除《そうじ》ロボットと野球《やきゅう》ロボットのプログラミング、一人《ひとり》で遊《あそ》べる将棋《しょうぎ》、今《いま》の星空《ほしぞら》をそのまま映《うつ》す空《そら》。広告《こうこく》なし、登録《とうろく》なし。記録《きろく》は端末《たんまつ》の中《なか》だけに残《のこ》ります。",
  c_ogDesc: "広告《こうこく》なし、登録《とうろく》なし。記録《きろく》は端末《たんまつ》の中《なか》だけ。",

  // --- ヘッダー ---
  c_sound: "音《おと》",
  c_textSize: "文字《もじ》の大《おお》きさ",
  c_sizeMark: "あ",
  c_ruby: "ふりがな",
  c_theme: "明《あか》るさ",
  c_tools: "設定《せってい》",
  c_language: "言葉《ことば》",

  // --- トップ（えらぶ） ---
  c_pickTitle: "何《なに》をする？",
  c_pickDrill: "算数《さんすう》ドリル",
  c_pickDrillNote: "1〜6年《ねん》　計算《けいさん》と文章題《ぶんしょうだい》",
  c_pickProgram: "プログラミング",
  c_pickProgramNote: "ブロックで動《うご》かす",
  c_programPickTitle: "どれをやる？",
  c_pickRobot: "掃除《そうじ》ロボット",
  c_pickRobotNote: "命令《めいれい》を並《なら》べて、部屋《へや》をきれいにする",
  c_pickCraft: "しかけ作《づく》り（マイクラ）",
  c_pickCraftNote: "Switchで、1つずつまねして作《つく》る",
  c_pickYakyu: "野球《やきゅう》ロボット",
  c_pickYakyuNote: "守備《しゅび》とバッティングの動《うご》きを組《く》む",
  c_pickShogi: "将棋《しょうぎ》",
  c_pickShogiNote: "コンピューターと対局《たいきょく》",
  c_pickSolidNote: "回《まわ》して、開《ひら》く",
  c_pickSky: "空《そら》",
  c_pickSkyNote: "今《いま》の星空《ほしぞら》をそのまま",
  c_pickAsobi: "遊《あそ》び",
  c_pickAsobiNote: "3才《さい》から　さわるだけ",
  c_go: "やる",

  // --- しょうぎ（はじめる画面） ---
  c_shogiTitle: "将棋《しょうぎ》",
  c_shogiLede: "相手《あいて》の強《つよ》さと、自分《じぶん》の手番《てばん》を選《えら》んで始《はじ》めます。",
  c_shogiStrength: "相手《あいて》の強《つよ》さ",
  c_shogiSide: "自分《じぶん》はどっち",
  c_shogiStart: "始《はじ》める",
  c_shogiResume: "前《まえ》の続《つづ》きから",
  c_shogiHowTo: "遊《あそ》び方《かた》",
  c_shogiHow1Head: "動《うご》かす",
  c_shogiHow1: "自分《じぶん》の駒《こま》を押《お》すと、行《い》けるマスが緑《みどり》の○で光《ひか》ります。そのマスを押《お》すと進《すす》みます。選《えら》んだ駒《こま》の動《うご》き方《かた》は盤《ばん》の下《した》に出《で》ます。",
  c_shogiHow2Head: "取《と》った駒《こま》は使《つか》える",
  c_shogiHow2: "相手《あいて》の駒《こま》を取《と》ると、自分《じぶん》の持《も》ち駒《ごま》になります。持《も》ち駒《ごま》を押《お》して、空《あ》いているマスに打《う》てます。",
  c_shogiHow3Head: "成《な》る",
  c_shogiHow3: "相手《あいて》の陣地《じんち》（向《む》こう側《がわ》の3段《だん》）に入《はい》ると、駒《こま》が強《つよ》くなれます。入《はい》るときに「成《な》りますか？」と聞《き》かれます。",
  c_shogiHow4Head: "できないこと",
  c_shogiHow4: "同《おな》じ筋《すじ》に歩《ふ》を2枚《まい》（二歩《にふ》）／もう動《うご》けない所《ところ》へ歩《ふ》・香《きょう》・桂《けい》を打《う》つ／歩《ふ》を打《う》っていきなり詰《つ》ませる（打《う》ち歩《ふ》詰《づ》め）。この3つは初《はじ》めから選《えら》べません。",
  c_shogiHow5Head: "王手《おうて》と勝《か》ち",
  c_shogiHow5: "玉《ぎょく》がねらわれたら（王手《おうて》）、必《かなら》ず助《たす》ける手《て》を指《さ》します。どこにも逃《に》げられなくなったら詰《つ》み＝勝負《しょうぶ》ありです。",
  c_shogiHow6Head: "玉《ぎょく》を向《む》こうへ運《はこ》ぶ",
  c_shogiHow6: "お互《たが》いの玉《ぎょく》が相手《あいて》の陣地《じんち》に入《はい》ると、詰《つ》みにならなくなることがあります。そのときは、陣地《じんち》に入《はい》った駒《こま》と持《も》ち駒《ごま》の点数《てんすう》（飛車《ひしゃ》と角《かく》は5点《てん》、ほかは1点《てん》）で終《お》わりにできます。できるときだけ盤《ばん》の下《した》にボタンが出《で》ます（31点《てん》以上《いじょう》で勝《か》ち、24点《てん》から引《ひ》き分《わ》け）。",
  c_shogiHow7Head: "王手《おうて》をくり返《かえ》すとき",
  c_shogiHow7: "同《おな》じ盤面《ばんめん》が4回《かい》出《で》たら、そこで終《お》わりです。ふつうは引《ひ》き分《わ》けですが、ずっと王手《おうて》をかけ続《つづ》けていた方《ほう》があれば、その方《ほう》の負《ま》けになります。",
  c_shogiHow8Head: "困《こま》ったとき",
  c_shogiHow8: "「ヒント」で次《つぎ》の一手《いって》を教《おし》えます。「待《ま》った」で手《て》をもどせます。",
  c_back: "もどる",

  // --- しょうぎ（対局中） ---
  c_shogiQuit: "やめる",
  c_shogiFlip: "盤面《ばんめん》を回《まわ》す",
  c_shogiHint: "ヒント",
  c_shogiUndo: "待《ま》った",
  c_shogiResign: "負《ま》けました",
  c_shogiMoves: "これまでの手《て》",
  c_shogiPromoteAsk: "成《な》りますか？",
  c_shogiPromoteYes: "成《な》る",
  c_shogiPromoteNo: "そのまま",
  c_shogiAgain: "もう一度《いちど》",
  c_shogiSeeBoard: "盤面《ばんめん》を見《み》る",

  // --- さんすう（トップ） ---
  c_whoHello: "はじめまして",
  c_whoSwitch: "使《つか》う人《ひと》を変《か》える ▼",
  c_records: "記録《きろく》",
  c_catGroup: "何《なに》を習《なら》う？",
  c_whoNameTitle: "名前《なまえ》を決《き》めよう",
  c_whoNameLede: "この記録《きろく》は、端末《たんまつ》の中《なか》だけに残《のこ》ります。",
  c_whoNamePh: "名前《なまえ》",
  c_whoNameLabel: "記録《きろく》を残《のこ》す名前《なまえ》",
  // えらぶ 画面の「よみあげ・キーボードで つかうとき」
  c_a11yTitle: "読《よ》み上《あ》げ・キーボードで使《つか》うとき",
  c_a11yStart: "読《よ》み上《あ》げをするのはこのサイトではなく、端末《たんまつ》の機能《きのう》です（AndroidはTalkBack、iPhone・MacはVoiceOver、Windowsはナレーター）。このサイトは、画面《がめん》のすべての名前《なまえ》をその読《よ》み上《あ》げにわたします",
  c_a11yDrill: "算数《さんすう》＝問題《もんだい》も答《こた》えのボタンもタブで移《うつ》り、エンターで選《えら》べます。合《あ》っているかは音《おと》だけでなく文字《もじ》でも出《で》て、読《よ》み上《あ》げにも流《なが》れます",
  c_a11ySky: "空《そら》＝矢印《やじるし》キーで見回《みまわ》し、＋と−で近《ちか》づいたり離《はな》れたり、エンターで真《ま》ん中《なか》の星《ほし》の名前《なまえ》を読《よ》みます。見《み》ている方角《ほうがく》と高《たか》さは、動《うご》かすたびに言葉《ことば》で出《で》ます",
  c_a11yAsobi: "遊《あそ》び＝タブで移《うつ》り、エンターかスペースでさわれます。もぐらと風船《ふうせん》は、出《で》たときに音《おと》が鳴《な》ります",
  c_a11yProgram: "プログラミング＝ブロックは矢印《やじるし》キーで移《うつ》り、エンターで選《えら》んで動《うご》かせます。せりふは読《よ》み上《あ》げにも流《なが》れます",
  c_a11yRobo: "掃除《そうじ》ロボット＝ブロックは全部《ぜんぶ》ボタンです。タブで移《うつ》り、エンターで入《い》れます。部屋《へや》の様子《ようす》と結果《けっか》は読《よ》み上《あ》げにも流《なが》れます",
  c_a11yYakyu: "野球《やきゅう》ロボット＝ブロックは全部《ぜんぶ》ボタンです。タブで移《うつ》り、エンターで入《い》れます。ボールの場所《ばしょ》や高《たか》さと結果《けっか》は読《よ》み上《あ》げにも流《なが》れます",
  c_a11yShogi: "将棋《しょうぎ》＝マスは全部《ぜんぶ》ボタンです。「｜５五《ごご》 自分《じぶん》の歩《ふ》」のように名前《なまえ》が付《つ》きます",
  c_a11ySound: "音《おと》は上《うえ》の音符《おんぷ》ボタンで切《き》れます。文字《もじ》の大《おお》きさは、そのとなりで3段階《だんかい》です",
  // えらぶ 画面の いちばん下：日記アプリ（Android だけ）
  c_diaryLink: "日記《にっき》をつけるアプリ（Androidのみ・Google Play）",
  c_whoStart: "始《はじ》める",
  c_dailyLabel: "今日《きょう》の1枚《まい》",
  c_timeLabel: "タイムアタック",
  c_timeGo: "60秒《びょう》",
  c_levelRank: "レベル 1",

  // --- 問題・けっか・しょうじょう ---
  c_quizQuit: "やめる",
  c_resultAgain: "もう一度《いちど》",
  c_resultOther: "ほかの問題《もんだい》",
  c_awardPrint: "印刷《いんさつ》する",

  // --- きろく ---
  c_kirokuTitle: "記録《きろく》",
  c_kirokuLede: "記録《きろく》はこの端末《たんまつ》の中《なか》だけにあります。ほかへは送《おく》られません。",
  c_kirokuMove: "端末《たんまつ》を変《か》えるとき",
  c_kirokuExport: "書《か》き出《だ》す",
  c_kirokuImport: "読《よ》みこむ",

  // --- そら ---
  c_skyCanvas: "星空《ほしぞら》。指《ゆび》でなぞると見回《みまわ》せます。矢印《やじるし》キーで見回《みまわ》し、＋と−で近《ちか》づいたり離《はな》れたり、エンターで真《ま》ん中《なか》を読《よ》みます",
  c_skyIn: "近《ちか》づく",
  c_skyOut: "離《はな》れる",
  c_skyNow: "今《いま》",
  c_skyShiftLabel: "時刻《じこく》を前後《ぜんご》12時間《じかん》動《うご》かす",
  c_skyWhen: "日付《ひづけ》と時刻《じこく》",
  c_skySpeed: "時間《じかん》を送《おく》る",
  c_skyWhere: "見《み》る場所《ばしょ》",
  c_skyFaceSouth: "南《みなみ》を向《む》く",
  c_skyShow: "出《だ》すもの",
  c_skyLines: "星座《せいざ》の線《せん》",
  c_skyNames: "星座《せいざ》の名前《なまえ》",
  c_skyMilky: "天《あま》の川《がわ》",
  c_skyAbout: "この空《そら》について",
  c_skyAbout1: "画面《がめん》を指《ゆび》でなぞると見回《みまわ》せます。2本《ほん》の指《ゆび》で広《ひろ》げると近《ちか》づきます。星《ほし》を押《お》すと、名前《なまえ》と明《あか》るさが出《で》ます。",
  c_skyAbout2: "出《だ》しているのは、目《め》で見《み》える明《あか》るさ（6.5等《とう》）までの星《ほし》8,404個《こ》です。星《ほし》の色《いろ》は実際《じっさい》の色《いろ》に合《あ》わせています。青《あお》いほど熱《あつ》く、赤《あか》いほど温度《おんど》の低《ひく》い星《ほし》です。",
  c_skyAbout3: "月《つき》と太陽《たいよう》と惑星《わくせい》の位置《いち》は、その時刻《じこく》に合《あ》わせてこの場《ば》で計算《けいさん》しています。地球《ちきゅう》の首《くび》ふり（歳差《さいさ》）で2000年《ねん》からずれた分《ぶん》も直《なお》しています。",
  c_skyAbout4: "電波《でんぱ》がなくても動《うご》きます。見《み》た記録《きろく》はどこにも送《おく》りません。",
  c_skyCredit1: "星《ほし》の位置《いち》は",
  c_skyCredit2: "（Hoffleit & Warren 1991・VizieR/CDSのV/50）から。星座《せいざ》の線《せん》と名前《なまえ》、天《あま》の川《がわ》の形《かたち》は",
  c_skyCredit3: "（Copyright (c) 2015, Olaf Frohn・BSD 3-Clause License）からお借《か》りしています。どちらも、作《つく》った方《かた》の表示《ひょうじ》を残《のこ》したまま使《つか》っています。",
  c_skyCreditLink: "くわしい表示《ひょうじ》",

  // --- 支援（このサイトについて） ---
  c_supportMore: "くわしい人《ひと》向《む》け",
  supportNav: "支援《しえん》",
  supportHeading: "このサイトについて",
  supportIntro: "このサイトは、広告《こうこく》も会員登録《かいいんとうろく》もありません。動《うご》かすのに少《すこ》しだけお金《かね》がかかっていて、今《いま》は作《つく》った人《ひと》が払《はら》っています。",
  fuelHeading: "今《いま》、どれくらい動《うご》かせるか",
  fuelYears: "{0}年《ねん》分《ぶん》",
  fuelMonths: "{0}か月《げつ》分《ぶん》",
  fuelDetail: "残《のこ》り {0} ／ 1年《ねん》に {1} 使《つか》います",
  fuelUnknown: "今《いま》は調《しら》べられません",
  supportHow: "支援《しえん》の方法《ほうほう》",
  supportHow1: "下《した》の「データの置《お》き場所《ばしょ》」に燃料《ねんりょう》を入《い》れてください。多《おお》くのサービスは、この文字列《もじれつ》（キャニスター ID）だけで受《う》け付《つ》けます。",
  supportHow2: "くわしい人《ひと》向《む》け（ウォレットから送《おく》る場合《ばあい》）:",
  backendIdLabel: "データの置《お》き場所《ばしょ》",
  frontendIdLabel: "ページの置《お》き場所《ばしょ》",
  copy: "コピー",
  noIcpNote: "ICP をそのまま送《おく》っても燃料《ねんりょう》にはなりません。ICP を燃料《ねんりょう》（サイクル）に換《か》える必要《ひつよう》があります。",
  waysHeading: "燃料《ねんりょう》の用意《ようい》のしかた",
  wayNns: "NNS — 公式《こうしき》のアプリ。ICP を燃料《ねんりょう》に換《か》えて、置《お》き場所《ばしょ》を指定《してい》して入《い》れられます。",
  wayTopup: "icptopup.com — 置《お》き場所《ばしょ》の文字列《もじれつ》だけで入《い》れられるサービス。",
  wayCycleops: "CycleOps — 残《のこ》りが減《へ》ったら自動《じどう》で足《た》してくれるサービス。",
  wayDex: "ICPSwap — 先《さき》に ICP を用意《ようい》するための取引所《とりひきじょ》（DEX）。",
  supportThanks: "動《うご》かし続《つづ》けてくださって、ありがとうございます。",
  // 支援ページ：アクセス解析（Google アナリティクス）の 開示と 止める ボタン
  gaHeading: "アクセス解析《かいせき》",
  gaText: "このサイトは、どの画面《がめん》がどれくらい使《つか》われているかを知《し》るために Google アナリティクスを使《つか》っています。Google は Cookie（_ga）でこの端末《たんまつ》を見分《みわ》け、開《ひら》いた画面《がめん》・滞在時間《たいざいじかん》・おおよその地域《ちいき》・端末《たんまつ》やブラウザの種類《しゅるい》などを受《う》け取《と》ります。ドリルの記録《きろく》・名前《なまえ》・答《こた》えは送《おく》りません。下《した》のボタンで、この端末《たんまつ》からの計測《けいそく》を止《と》められます。",
  gaStop: "この端末《たんまつ》では計測《けいそく》しない",
  gaResume: "計測《けいそく》を再開《さいかい》する",
  gaOn: "計測《けいそく》しています。",
  gaOff: "この端末《たんまつ》では計測《けいそく》を止《と》めています。",
  backHome: "戻《もど》る",
  counterNote: "このサイトは元々《もともと》カウンターでした。まだここにいます。",
};
