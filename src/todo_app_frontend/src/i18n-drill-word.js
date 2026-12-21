/**
 * 文章題（ぶんしょうだい）の 文言。単元の 名まえと、問題文の ひな型。
 *
 * 計算の 単元（i18n-drill.js）と 分けて あるのは、文章が 長く、
 * ことばの えらび方が 計算とは 別の しごとに なるから。
 *
 * ひな型の きまり:
 *   - {0} {1} … は drill-word.js が わたす 順ばん。
 *   - 使う 置きかえは ことばごとに ちがって よい（日本語だけが 助数詞 を 使う）。
 *   - 名まえ・もの・しなものの 一覧は「,」で 区切った 1 本の 文字列。
 *     もの は「なまえ/助数詞」で、英語がわの 助数詞は 空に して おく。
 *   - 数は どちらの ことばでも 同じ ものを 使う（答えは コードが 出す）。
 *     お金は 日本語が「円」、英語が「cents」。どちらも そのまま 読める 大きさに そろえる。
 */

export const drillWordEn = {
  // --- 一覧（名まえ・もの・しなもの）----------------------------------------
  dr_wNames: "Liam,Grace,Owen,Ivy,Noah,Mia,Leo,Ella",
  dr_wItems: "apples/,stickers/,marbles/,cookies/,shells/,acorns/",
  dr_wGoods: "pencil,eraser,sticker,notebook,candy",
  dr_wBigGoods: "T-shirt,book,ball,cake,bag",

  // --- まちがえた ときに 出す「どう とくか」--------------------------------
  // 式そのものは コードが 組み立てる（数字と ＋−×÷ は ことばに よらない）。
  // ここに 置くのは その まわりの ことばだけ。
  dr_why: "How to work it out:   {0}",
  dr_whyRule: "The rule is +{0} each time.   {1} + {0}",
  dr_whyRuleDouble: "The rule is doubling.   {0} × 2",
  dr_whyRemainder: "{0} ÷ {1} = {2} remainder {3}",
  dr_whyBoxes: "{0} ÷ {1} = {2} remainder {3}. The ones left over need a box too, so {4}",

  // --- 1年 -------------------------------------------------------------------
  dr_wu1Add: "How many altogether",
  dr_wu1Sub: "How many are left",
  dr_wu1Diff: "Who has more",
  dr_wu1Missing: "How many at the start",
  dr_wu1Pattern: "The rule of a number line",

  dr_w1Add: "{0} has {2} {1}. Then {0} gets {4} more. How many {1} are there now?",
  dr_w1Sub: "{0} has {2} {1}. {0} gives {4} of them away. How many {1} are left?",
  dr_w1Diff: "{0} has {1} {5}. {2} has {3} {5}. How many more does {0} have?",
  dr_w1Missing: "{0} had some {1}. After getting {2} more, {0} has {3}. How many {1} did {0} have at the start?",
  dr_w1Pattern: "The same number is added each time. What comes next?   {0}",

  // --- 2年 -------------------------------------------------------------------
  dr_wu2Pattern: "Find the rule",
  dr_wu2Add: "Two-digit adding stories",
  dr_wu2Sub: "Two-digit taking-away stories",
  dr_wu2Mul: "Groups of the same size",
  dr_wu2Money: "Money stories",
  dr_wu2Len: "Length stories",

  dr_w2Pat1: "{0} does push-ups. {0} does {1} on Monday, {2} on Tuesday and {3} on Wednesday. If {0} keeps this pattern, how many push-ups does {0} do on Thursday?",
  dr_w2Pat2: "{0} reads a book. {0} reads {1} pages on Monday, {2} pages on Tuesday and {3} pages on Wednesday. If {0} keeps this pattern, how many pages does {0} read on Thursday?",
  dr_w2Pat3: "{0} is saving stickers. {0} saves {1} on Monday, {2} on Tuesday and {3} on Wednesday. If {0} keeps saving with this pattern, how many stickers does {0} save on Thursday?",
  dr_w2Pat4: "{0} walks the dog. {0} walks {1} minutes on Monday, {2} minutes on Tuesday and {3} minutes on Wednesday. If {0} keeps this pattern, how many minutes does {0} walk on Thursday?",
  dr_w2Add: "{0} had {1} {2}. Then {0} got {3} more. How many {2} does {0} have now?",
  dr_w2Sub: "There were {1} {2} in the box. {0} took {3} of them out. How many {2} are still in the box?",
  dr_w2Mul: "There are {1} bags. Each bag holds {2} {3}. How many {3} are there in all?",
  dr_w2Money: "{0} has {1} yen. The {2} costs {3} yen. How many yen will be left?",
  dr_w2Len: "The blue tape is {0} cm long. The red tape is {1} cm shorter than the blue one. How many cm long is the red tape?",

  // --- 3年 -------------------------------------------------------------------
  dr_wu3Div: "Sharing equally",
  dr_wu3Rem: "Leftovers and boxes",
  dr_wu3Mul: "Multiplying stories",
  dr_wu3Change: "Change from your money",
  dr_wu3Pattern: "Find the rule (bigger steps)",

  dr_w3Div: "There are {1} {2}. {3} children share them equally. How many {2} does each child get?",
  dr_w3Rem: "There are {0} {1}. Each box holds {2}. How many {1} are left over when the boxes are full?",
  dr_w3Box: "There are {0} {1}. One box holds {2}. How many boxes are needed to hold them all?",
  dr_w3Mul: "One box holds {1} {2}. How many {2} are in {0} boxes?",
  dr_w3Change: "{0} pays {1} yen for the {2}, which costs {3} yen. How many yen of change does {0} get back?",
  dr_w3Pattern: "Find the rule, then work out the number in the box.   {0}",

  // --- 4年 -------------------------------------------------------------------
  dr_wu4Div: "Sharing bigger numbers",
  dr_wu4Times: "How many times as much",
  dr_wu4Dec: "Decimal stories",
  dr_wu4Area: "Area stories",
  dr_wu4Round: "About how many",

  dr_w4Div: "{0} sheets of paper are shared equally among {1} classes. How many sheets does each class get?",
  dr_w4TimesMul: "The red ribbon is {0} cm long. The blue ribbon is {1} times as long as the red one. How many cm long is the blue ribbon?",
  dr_w4TimesDiv: "The blue ribbon is {0} cm long. The red ribbon is {1} cm long. How many times as long as the red one is the blue one?",
  dr_w4Dec: "{0} drank {1} L of water in the morning and {2} L in the afternoon. How many L did {0} drink in all?",
  dr_w4Area: "A garden is {0} m long and {1} m wide. How many m2 is its area?",
  dr_w4Round: "{0} people came to the park on Sunday. About how many people is that, rounded to the nearest hundred?",

  // --- 5年 -------------------------------------------------------------------
  dr_wu5Percent: "Percentage stories",
  dr_wu5Average: "Average stories",
  dr_wu5Rate: "How much for one",
  dr_wu5DecMul: "Multiplying decimal stories",
  dr_wu5Volume: "Volume stories",

  dr_w5Percent: "There are {0} children in the school. {1}％ of them come by bus. How many children come by bus?",
  dr_w5Average: "{0} practised for {1} minutes in {2} days. On average, how many minutes a day is that?",
  dr_w5Rate: "{0} pencils cost {1} yen. How many yen does one pencil cost?",
  dr_w5DecMul: "One metre of ribbon costs {0} yen. How many yen do {1} metres cost?",
  dr_w5Volume: "A tank is {0} cm long, {1} cm wide and {2} cm deep. How many cm3 of water fills it up?",

  // --- 6年 -------------------------------------------------------------------
  dr_wu6Speed: "Speed stories",
  dr_wu6Ratio: "Ratio stories",
  dr_wu6Frac: "Fraction stories",
  dr_wu6Discount: "Sale price stories",
  dr_wu6Cases: "How many different ways",

  dr_w6SpeedRate: "A car travels {0} km in {1} hours. How many km does it travel in one hour?",
  dr_w6SpeedDist: "A car travels {0} km in one hour. How many km does it travel in {1} hours?",
  dr_w6Ratio: "Juice and water are mixed in the ratio {0} : {1}. There is {2} mL of juice. How many mL of water is there?",
  dr_w6Frac: "A ribbon is {0} m long. {1} m of it is used. How many m are left? Write the answer as a fraction.",
  dr_w6Discount: "The {0} costs {1} yen. Today it is {2}％ off. How many yen does it cost today?",
  dr_w6Cases: "{0} has {1} shirts and {2} hats. How many different ways can {0} wear one shirt and one hat?",
};

export const drillWordJa = {
  // --- 一覧（名まえ・もの・しなもの）----------------------------------------
  dr_wNames: "はると,ゆい,そうた,みお,りく,さな,かいと,あおい",
  dr_wItems: "りんご/個《こ》,シール/枚《まい》,ビー玉《だま》/個《こ》,クッキー/枚《まい》,貝《かい》がら/個《こ》,どんぐり/個《こ》",
  dr_wGoods: "えんぴつ,消《け》しゴム,シール,ノート,あめ",
  dr_wBigGoods: "Tシャツ,本《ほん》,ボール,ケーキ,かばん",

  // --- まちがえた ときに 出す「どう とくか」--------------------------------
  dr_why: "こう解《と》くよ　　{0}",
  dr_whyRule: "きまりは{0}ずつ増《ふ》える。　{1} + {0}",
  dr_whyRuleDouble: "きまりは2倍《ばい》ずつ。　{0} × 2",
  dr_whyRemainder: "{0} ÷ {1} = {2} 余《あま》り {3}",
  dr_whyBoxes: "{0} ÷ {1} = {2} 余《あま》り {3}。余《あま》りにも箱《はこ》がいるので {4}",

  // --- 1年 -------------------------------------------------------------------
  dr_wu1Add: "合《あ》わせていくつ",
  dr_wu1Sub: "残《のこ》りはいくつ",
  dr_wu1Diff: "どちらが多《おお》い",
  dr_wu1Missing: "初《はじ》めはいくつ",
  dr_wu1Pattern: "数《かず》の並《なら》びのきまり",

  dr_w1Add: "{0}さんは{1}を{2}{3}持《も》っています。{4}{3}もらいました。全部《ぜんぶ》で何《なん》{3}ですか。",
  dr_w1Sub: "{0}さんは{1}を{2}{3}持《も》っています。{4}{3}あげました。残《のこ》りは何《なん》{3}ですか。",
  dr_w1Diff: "{0}さんは{5}を{1}{4}持《も》っています。{2}さんは{3}{4}です。{0}さんは{2}さんより何《なん》{4}多《おお》いですか。",
  dr_w1Missing: "{0}さんは{1}をいくつか持《も》っていました。{2}{4}もらったので、全部《ぜんぶ》で{3}{4}になりました。初《はじ》めは何《なん》{4}ありましたか。",
  dr_w1Pattern: "同《おな》じ数《かず》ずつ増《ふ》えています。次《つぎ》は何《なん》ですか。   {0}",

  // --- 2年 -------------------------------------------------------------------
  dr_wu2Pattern: "きまりを見《み》つける",
  dr_wu2Add: "2けたの足《た》し算《ざん》のお話《はなし》",
  dr_wu2Sub: "2けたの引《ひ》き算《ざん》のお話《はなし》",
  dr_wu2Mul: "同《おな》じ数《かず》ずつのまとまり",
  dr_wu2Money: "お金《かね》のお話《はなし》",
  dr_wu2Len: "長《なが》さのお話《はなし》",

  dr_w2Pat1: "{0}さんは腕立《うでた》て伏《ふ》せをします。月曜日《げつようび》に{1}回《かい》、火曜日《かようび》に{2}回《かい》、水曜日《すいようび》に{3}回《かい》しました。このきまりで続《つづ》けると、木曜日《もくようび》は何回《なんかい》ですか。",
  dr_w2Pat2: "{0}さんは本《ほん》を読《よ》んでいます。月曜日《げつようび》に{1}ページ、火曜日《かようび》に{2}ページ、水曜日《すいようび》に{3}ページ読《よ》みました。このきまりで続《つづ》けると、木曜日《もくようび》は何《なん》ページですか。",
  dr_w2Pat3: "{0}さんはシールを集《あつ》めています。月曜日《げつようび》に{1}枚《まい》、火曜日《かようび》に{2}枚《まい》、水曜日《すいようび》に{3}枚《まい》集《あつ》めました。このきまりで続《つづ》けると、木曜日《もくようび》は何枚《なんまい》ですか。",
  dr_w2Pat4: "{0}さんは犬《いぬ》の散歩《さんぽ》をします。月曜日《げつようび》に{1}分《ふん》、火曜日《かようび》に{2}分《ふん》、水曜日《すいようび》に{3}分《ふん》歩《ある》きました。このきまりで続《つづ》けると、木曜日《もくようび》は何分《なんぷん》ですか。",
  dr_w2Add: "{0}さんは{2}を{1}{4}持《も》っていました。後《あと》から{3}{4}増《ふ》えました。今《いま》、何《なん》{4}ありますか。",
  dr_w2Sub: "箱《はこ》の中《なか》に{2}が{1}{4}ありました。{0}さんが{3}{4}取《と》り出《だ》しました。箱《はこ》の中《なか》は何《なん》{4}ですか。",
  dr_w2Mul: "ふくろが{1}枚《まい》あります。1枚《まい》に{3}が{2}{4}ずつ入《はい》っています。全部《ぜんぶ》で何《なん》{4}ですか。",
  dr_w2Money: "{0}さんは{1}円《えん》持《も》っています。{2}は{3}円《えん》です。残《のこ》りは何円《なんえん》ですか。",
  dr_w2Len: "青《あお》いテープは{0}cmです。赤《あか》いテープは青《あお》いテープより{1}cm短《みじか》いです。赤《あか》いテープは何《なん》cmですか。",

  // --- 3年 -------------------------------------------------------------------
  dr_wu3Div: "同《おな》じ数《かず》ずつ分《わ》ける",
  dr_wu3Rem: "余《あま》りと箱《はこ》のお話《はなし》",
  dr_wu3Mul: "かけ算《ざん》のお話《はなし》",
  dr_wu3Change: "おつりのお話《はなし》",
  dr_wu3Pattern: "きまりを見《み》つける（大《おお》きいきざみ）",

  dr_w3Div: "{2}が{1}{4}あります。{3}人《にん》で同《おな》じ数《かず》ずつ分《わ》けます。1人《にん》分《ぶん》は何《なん》{4}ですか。",
  dr_w3Rem: "{1}が{0}{3}あります。1箱《はこ》に{2}{3}ずつ入《い》れます。箱《はこ》に入《はい》りきらないのは何《なん》{3}ですか。",
  dr_w3Box: "{1}が{0}{3}あります。1箱《はこ》に{2}{3}ずつ入《い》れます。全部《ぜんぶ》入《い》れるには、箱《はこ》は何個《なんこ》いりますか。",
  dr_w3Mul: "1箱《はこ》に{2}が{1}{3}入《はい》っています。{0}箱《はこ》では何《なん》{3}ですか。",
  dr_w3Change: "{0}さんは{3}円《えん》の{2}を買《か》うのに{1}円《えん》払《はら》いました。おつりは何円《なんえん》ですか。",
  dr_w3Pattern: "きまりを見《み》つけて、□に入《はい》る数《かず》を求《もと》めましょう。   {0}",

  // --- 4年 -------------------------------------------------------------------
  dr_wu4Div: "大《おお》きい数《かず》を分《わ》ける",
  dr_wu4Times: "何倍《なんばい》のお話《はなし》",
  dr_wu4Dec: "小数《しょうすう》のお話《はなし》",
  dr_wu4Area: "面積《めんせき》のお話《はなし》",
  dr_wu4Round: "およその数《かず》のお話《はなし》",

  dr_w4Div: "紙《かみ》が{0}枚《まい》あります。{1}クラスで同《おな》じ数《かず》ずつ分《わ》けると、1クラス分《ぶん》は何枚《なんまい》ですか。",
  dr_w4TimesMul: "赤《あか》いリボンは{0}cmです。青《あお》いリボンは赤《あか》いリボンの{1}倍《ばい》の長《なが》さです。青《あお》いリボンは何《なん》cmですか。",
  dr_w4TimesDiv: "青《あお》いリボンは{0}cm、赤《あか》いリボンは{1}cmです。青《あお》いリボンは赤《あか》いリボンの何倍《なんばい》ですか。",
  dr_w4Dec: "{0}さんは水《みず》を朝《あさ》に{1}L、昼《ひる》から{2}L飲《の》みました。合《あ》わせて何《なん》Lですか。",
  dr_w4Area: "たて{0}m、横《よこ》{1}mの花《か》だんがあります。面積《めんせき》は何《なん》m2ですか。",
  dr_w4Round: "日曜日《にちようび》に公園《こうえん》へ{0}人《にん》来《き》ました。十《じゅう》の位《くらい》を四捨五入《ししゃごにゅう》すると、およそ何人《なんにん》ですか。",

  // --- 5年 -------------------------------------------------------------------
  dr_wu5Percent: "割合《わりあい》のお話《はなし》",
  dr_wu5Average: "平均《へいきん》のお話《はなし》",
  dr_wu5Rate: "1個《こ》分《ぶん》のお話《はなし》",
  dr_wu5DecMul: "小数《しょうすう》のかけ算《ざん》のお話《はなし》",
  dr_wu5Volume: "体積《たいせき》のお話《はなし》",

  dr_w5Percent: "学校《がっこう》に子《こ》どもが{0}人《にん》います。そのうちの{1}％がバスで来《き》ます。バスで来《く》るのは何人《なんにん》ですか。",
  dr_w5Average: "{0}さんは{2}日《にち》間《かん》で{1}分《ふん》練習《れんしゅう》しました。1日《にち》平均《へいきん》で何分《なんぷん》ですか。",
  dr_w5Rate: "えんぴつ{0}本《ほん》で{1}円《えん》です。1本《ほん》では何円《なんえん》ですか。",
  dr_w5DecMul: "リボン1mの値段《ねだん》は{0}円《えん》です。{1}m買《か》うと何円《なんえん》ですか。",
  dr_w5Volume: "たて{0}cm、横《よこ》{1}cm、深《ふか》さ{2}cmの水《すい》そうがあります。いっぱいに入《はい》る水《みず》は何《なん》cm3ですか。",

  // --- 6年 -------------------------------------------------------------------
  dr_wu6Speed: "速《はや》さのお話《はなし》",
  dr_wu6Ratio: "比《ひ》のお話《はなし》",
  dr_wu6Frac: "分数《ぶんすう》のお話《はなし》",
  dr_wu6Discount: "割引《わりびき》のお話《はなし》",
  dr_wu6Cases: "組《く》み合《あ》わせのお話《はなし》",

  dr_w6SpeedRate: "車《くるま》が{1}時間《じかん》で{0}km走《はし》りました。1時間《じかん》に何《なん》km走《はし》る速《はや》さですか。",
  dr_w6SpeedDist: "1時間《じかん》に{0}km走《はし》る車《くるま》があります。{1}時間《じかん》では何《なん》km走《はし》りますか。",
  dr_w6Ratio: "ジュースと水《みず》を {0} : {1} の比《ひ》で混《ま》ぜます。ジュースが{2}mLのとき、水《みず》は何《なん》mLですか。",
  dr_w6Frac: "リボンが {0}m あります。{1}m 使《つか》いました。残《のこ》りは何《なん》mですか。分数《ぶんすう》で答《こた》えましょう。",
  dr_w6Discount: "{0}は{1}円《えん》です。今日《きょう》は{2}％引《び》きです。今日《きょう》の値段《ねだん》は何円《なんえん》ですか。",
  dr_w6Cases: "{0}さんはシャツを{1}枚《まい》、ぼうしを{2}個《こ》持《も》っています。シャツとぼうしの組《く》み合《あ》わせは何通《なんとお》りですか。",
};
