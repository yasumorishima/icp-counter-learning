/**
 * さんすうドリルの 文言（drill.js / drill-data.js から 出るもの）。
 *
 * 日本語は こども向けなので、やさしい言い方の漢字かな交じり文に、ふりがなを付ける（ruby.js）。
 * 英語も 同じ ねらいで、みじかく やさしい 語を えらぶ。
 *
 * 単位・記号（cm, mm, g, kg, cm2, cm3, ％, 3.14, ÷, ×, ★, □）は
 * どちらの ことばでも そのまま 出す。
 */

export const drillEn = {
  // --- とけい（読みあげ方）---------------------------------------------------
  // {0}=時 {1}=分 {2}=分（2けたに そろえたもの）
  dr_clockHour: "{0} o'clock",
  dr_clockMinPun: "{0}:{2}",
  dr_clockMinFun: "{0}:{2}",

  // --- 単元の 名まえ（1年）--------------------------------------------------
  dr_u1Add: "Addition",
  dr_u1AddCarry: "Addition with carrying",
  dr_u1Sub: "Subtraction",
  dr_u1SubBorrow: "Subtraction with borrowing",
  dr_u1Missing: "The missing number",
  dr_u1Clock: "Clock (o'clock and half past)",

  // --- 単元の 名まえ（2年）--------------------------------------------------
  dr_u2Add2: "Two-digit addition",
  dr_u2Sub2: "Two-digit subtraction",
  dr_u2Kuku: "Times tables",
  dr_u2Clock: "Clock (hours and minutes)",
  dr_u2ClockCalc: "Working out time",
  dr_u2Length: "Length (cm and mm)",

  // --- 単元の 名まえ（3年）--------------------------------------------------
  dr_u3Div: "Division",
  dr_u3DivRem: "Division with remainders",
  dr_u3Mul: "Long multiplication",
  dr_u3Frac: "Adding fractions (same denominator)",
  dr_u3Weight: "Weight (g and kg)",
  dr_u3Time: "Time and how long",

  // --- 単元の 名まえ（4年）--------------------------------------------------
  dr_u4Div: "Long division",
  dr_u4Round: "Rounding",
  dr_u4Dec: "Adding and subtracting decimals",
  dr_u4Area: "Area of a rectangle",
  dr_u4Angle: "Angles",
  dr_u4Improper: "Mixed numbers to improper fractions",

  // --- 単元の 名まえ（5年）--------------------------------------------------
  dr_u5Frac: "Adding fractions (different denominators)",
  dr_u5DecMul: "Multiplying decimals",
  dr_u5Percent: "Percentages",
  dr_u5Average: "Averages",
  dr_u5Volume: "Volume (cuboids)",
  dr_u5Rate: "Unit price",

  // --- 単元の 名まえ（6年）--------------------------------------------------
  dr_u6FracMul: "Multiplying fractions",
  dr_u6FracDiv: "Dividing fractions",
  dr_u6Ratio: "Simplifying ratios",
  dr_u6Speed: "Speed",
  dr_u6Circle: "Area of a circle (3.14)",
  dr_u6Cases: "Counting possibilities",

  // --- 九九の だん ----------------------------------------------------------
  dr_kukuAll: "All of them",
  dr_kukuRow: "{0} times table",

  // --- 問題の 文 ------------------------------------------------------------
  dr_qWhatHour: "What time is it?",
  dr_qWhatTime: "What time is it?",
  dr_qToHour: "{0} minutes have gone. How many more make an hour?",
  dr_qCmMm: "{0}cm {1}mm — how many mm?",
  dr_qRemainder: "{0} ÷ {1} — what is left over?",
  dr_qKgG: "{0}kg {1}g — how many g?",
  dr_qHourMin: "{0} hours {1} minutes — how many minutes?",
  dr_qRound: "Round {0} to the nearest hundred",
  dr_hRound: "Look at the tens digit",
  dr_qRectArea: "A rectangle {0}cm tall and {1}cm wide. Its area (cm2)?",
  dr_qAngle: "What is the angle next to {0} degrees? (A straight line is 180 degrees)",
  dr_qImproper: "Write {0} and {1}/{2} as an improper fraction",
  dr_qPercent: "What is {1}％ of {0} yen?",
  dr_qAverage: "The average of {0}",
  dr_listSep: ", ",
  dr_qVolume: "The volume of {0}cm × {1}cm × {2}cm (cm3)",
  dr_qUnitPrice: "A sweet costs {0} yen. What do {1} of them cost?",
  dr_qRatio: "Simplify {0} : {1} to get {2} : □",
  dr_qSpeed: "Going {0}km an hour for {1} hours — how many km?",
  dr_qCircle: "A circle with radius {0}cm. Its area (cm2)?",
  dr_hCircle: "radius × radius × 3.14",
  dr_qCasesLine: "{0} children line up. How many orders are there?",
  dr_qCasesPick: "Pick 2 children out of {0}. How many ways are there?",
  dr_qCasesCoin: "You toss a coin {0} times. How many heads-and-tails patterns?",

  // --- トップ（つづけている 日数・にがて・単元）------------------------------
  dr_streakDays: "{0} days in a row!",
  dr_streakToday: "Let's do one today",
  dr_weakTitle: "Try these again",
  dr_lastScore: "Last time {0} points",
  dr_firstTime: "New",
  dr_whichRow: "Which table?",
  dr_gradeTab: "Grade {0}",
  dr_catCalc: "Sums",
  dr_catWord: "Word problems",

  // --- つかう人 -------------------------------------------------------------
  dr_whoTitle: "Who is using this",
  dr_whoRename: "Change the name",
  dr_whoNew: "Someone new",
  dr_close: "Close",
  dr_namePh: "name",
  dr_save: "Save",
  dr_cancel: "Cancel",

  // --- チャレンジ -----------------------------------------------------------
  dr_challengeTitle: "Keep-going challenge",
  dr_challengeLede: "Do one sheet a day and get a certificate at the end.",
  // なつやすみの 月日は drill.js が 端末の 場所から 決めて わたす（{0}）。
  // ここに 日付を 書かないので、文字と 中身が ずれる ことが ない
  dr_summerRange: "{0}/{1}-{2}/{3}",
  dr_challengeSummerBtn: "Summer holiday ({0})",
  dr_challengeSummer: "Summer holiday challenge",
  dr_challengeMonth: "30-day challenge",
  dr_challengeAllDone: "All done! Get your certificate",
  dr_challengeEnded: "That's the end. You did {0} of {1} days",
  dr_challengeLeft: "{0} of {1} days · {2} to go",
  dr_challengeLastDay: "{0} of {1} days · today is the last day",
  dr_seeAward: "See your certificate",
  dr_stop: "Stop",
  dr_reallyStop: "Really stop?",

  // --- きょうの 1まい / タイムアタック --------------------------------------
  dr_timeLeft: "{0} seconds left",
  dr_timeUnit: "Time attack (Grade {0})",
  dr_dailyUnit: "Today's sheet (Grade {0})",
  dr_dailyDoneStreak: "Done for today! {0} days in a row",
  dr_dailyDone: "Done for today!",
  dr_dailyNext: "Do it and that makes {0} days",
  dr_dailyStart: "Have a go at 10 questions",
  dr_dailyAgain: "Once more",
  dr_dailyGo: "Start",
  dr_bestCount: "Your best so far: {0}",
  dr_timePrompt: "How many can you do in 60 seconds?",
  dr_levelRank: "Level {0}",
  dr_levelNeed: "★{0} to go",

  // --- 問題の 画面 ----------------------------------------------------------
  dr_rightCount: "{0} correct",
  dr_padDel: "Delete",
  dr_padOk: "Answer",
  dr_readAloud: "Read it to me",
  dr_seikai: "Correct!",
  dr_theAnswer: "The answer is {0}",
  dr_combo: "{0} in a row!",

  // --- けっか ---------------------------------------------------------------
  dr_newBest: "Your best ever!",
  dr_finished: "That's it",
  dr_timeScore: "{0} correct in 60 seconds",
  dr_allCorrect: "All correct!",
  dr_wellDone: "Well done",
  dr_tryAgain: "Have another go",
  dr_scoreOf: "{1} out of {0} correct",
  dr_starLevelUp: "You got ★{0} and reached level {1}!",
  dr_starGain: "You got ★{0}",

  // --- きろく ---------------------------------------------------------------
  dr_inUse: " (in use)",
  dr_delete: "Delete",
  dr_reallyDelete: "Really delete?",
  dr_noPeople: "Nobody here yet.",
  // 表の中は 見出しが 意味を もつので、数だけを 出す
  dr_qCount: "{0}",
  dr_points: "{0}",
  dr_thUnit: "Topic",
  dr_thGrade: "Grade",
  dr_thTried: "Tried",
  dr_thRate: "Right",
  dr_thBest: "Best",
  dr_kirokuLine: "★ {0} · {1} days in a row",
  dr_noRecords: "No records yet.",
  dr_exported: "Saved to a file.",
  dr_imported: "File read.",
  dr_importFailed: "That file could not be read.",
  dr_weekdays: "Sun Mon Tue Wed Thu Fri Sat",
  dr_calHead: "{1}/{0} · done on {2} days",

  // --- しょうじょう ---------------------------------------------------------
  dr_noChallenge: "No challenge yet.",
  dr_awardDate: "{1}/{2}/{0}",
  dr_awardTitle: "Certificate",
  dr_awardCard: "Well-done card",
  dr_awardTo: "For {0}",
  dr_awardBody:
    "In the {0}<br>you did <b>{2} days</b> out of {1}.<br>You collected ★{3} and reached level {4}.<br>Well done for keeping at it.",

  // --- なまえの となりの かお（読み上げに わたす 名まえ）--------------------
  // 🔴 絵文字を やめて 自前の SVG に した ぶん、ボタンから 読める 名まえが
  //    消えた（2026-09-20 に CI が 検知）。ここで 名前を つける
  dr_faceBear: "Bear",
  dr_faceRabbit: "Rabbit",
  dr_faceCat: "Cat",
  dr_faceDog: "Dog",
  dr_faceFox: "Fox",
  dr_facePanda: "Panda",
  dr_faceFrog: "Frog",
  dr_facePenguin: "Penguin",
};

export const drillJa = {
  // --- とけい（読みあげ方）---------------------------------------------------
  dr_clockHour: "{0}時《じ》",
  dr_clockMinPun: "{0}時《じ》{1}分《ぷん》",
  dr_clockMinFun: "{0}時《じ》{1}分《ふん》",

  // --- 単元の 名まえ（1年）--------------------------------------------------
  dr_u1Add: "足《た》し算《ざん》",
  dr_u1AddCarry: "くり上《あ》がりの足《た》し算《ざん》",
  dr_u1Sub: "引《ひ》き算《ざん》",
  dr_u1SubBorrow: "くり下《さ》がりの引《ひ》き算《ざん》",
  dr_u1Missing: "□に入《はい》る数《かず》",
  dr_u1Clock: "時計《とけい》（何時《なんじ》・何時《なんじ》半《はん》）",

  // --- 単元の 名まえ（2年）--------------------------------------------------
  dr_u2Add2: "2けたの足《た》し算《ざん》",
  dr_u2Sub2: "2けたの引《ひ》き算《ざん》",
  dr_u2Kuku: "九九《くく》",
  dr_u2Clock: "時計《とけい》（何時《なんじ》何分《なんぷん》）",
  dr_u2ClockCalc: "時間《じかん》の計算《けいさん》",
  dr_u2Length: "長《なが》さ（cmとmm）",

  // --- 単元の 名まえ（3年）--------------------------------------------------
  dr_u3Div: "割《わ》り算《ざん》",
  dr_u3DivRem: "余《あま》りのある割《わ》り算《ざん》",
  dr_u3Mul: "かけ算《ざん》の筆算《ひっさん》",
  dr_u3Frac: "分数《ぶんすう》の足《た》し算《ざん》（同《おな》じ分母《ぶんぼ》）",
  dr_u3Weight: "重《おも》さ（gとkg）",
  dr_u3Time: "時刻《じこく》と時間《じかん》",

  // --- 単元の 名まえ（4年）--------------------------------------------------
  dr_u4Div: "割《わ》り算《ざん》の筆算《ひっさん》",
  dr_u4Round: "がい数《すう》（四捨五入《ししゃごにゅう》）",
  dr_u4Dec: "小数《しょうすう》の足《た》し算《ざん》・引《ひ》き算《ざん》",
  dr_u4Area: "長方形《ちょうほうけい》の面積《めんせき》",
  dr_u4Angle: "角《かく》の大《おお》きさ",
  dr_u4Improper: "帯分数《たいぶんすう》を仮分数《かぶんすう》に",

  // --- 単元の 名まえ（5年）--------------------------------------------------
  dr_u5Frac: "分数《ぶんすう》の足《た》し算《ざん》（分母《ぶんぼ》がちがう）",
  dr_u5DecMul: "小数《しょうすう》のかけ算《ざん》",
  dr_u5Percent: "割合《わりあい》（％）",
  dr_u5Average: "平均《へいきん》",
  dr_u5Volume: "体積《たいせき》（直方体《ちょくほうたい》）",
  dr_u5Rate: "単位量《たんいりょう》あたり",

  // --- 単元の 名まえ（6年）--------------------------------------------------
  dr_u6FracMul: "分数《ぶんすう》のかけ算《ざん》",
  dr_u6FracDiv: "分数《ぶんすう》の割《わ》り算《ざん》",
  dr_u6Ratio: "比《ひ》をかんたんに",
  dr_u6Speed: "速《はや》さ",
  dr_u6Circle: "円《えん》の面積《めんせき》（3.14）",
  dr_u6Cases: "場合《ばあい》の数《かず》",

  // --- 九九の だん ----------------------------------------------------------
  dr_kukuAll: "全部《ぜんぶ》",
  dr_kukuRow: "{0}の段《だん》",

  // --- 問題の 文 ------------------------------------------------------------
  dr_qWhatHour: "何時《なんじ》？",
  dr_qWhatTime: "何時《なんじ》何分《なんぷん》？",
  dr_qToHour: "{0}分《ふん》は、1時間《じかん》まであと何分《なんぷん》？",
  dr_qCmMm: "{0}cm{1}mmは何《なん》mm？",
  dr_qRemainder: "{0} ÷ {1} の余《あま》り",
  dr_qKgG: "{0}kg{1}gは何《なん》g？",
  dr_qHourMin: "{0}時間《じかん》{1}分《ふん》は何分《なんぷん》？",
  dr_qRound: "{0}を百《ひゃく》の位《くらい》までのがい数《すう》に",
  dr_hRound: "十《じゅう》の位《くらい》を四捨五入《ししゃごにゅう》",
  dr_qRectArea: "たて{0}cm、横《よこ》{1}cmの長方形《ちょうほうけい》の面積《めんせき》（cm2）",
  dr_qAngle: "{0}度《ど》のとなりの角《かく》は？（一直線《いっちょくせん》は180度《ど》）",
  dr_qImproper: "{0}と {1}/{2} を仮分数《かぶんすう》に",
  dr_qPercent: "{0}円《えん》の{1}％は何円《なんえん》？",
  dr_qAverage: "{0} の平均《へいきん》",
  dr_listSep: "、",
  dr_qVolume: "{0}cm × {1}cm × {2}cm の体積《たいせき》（cm3）",
  dr_qUnitPrice: "1個《こ》{0}円《えん》のお菓子《かし》を{1}個《こ》買《か》うと？",
  dr_qRatio: "{0} : {1} をかんたんにすると {2} : □",
  dr_qSpeed: "時速《じそく》{0}kmで{1}時間《じかん》進《すす》むと何《なん》km？",
  dr_qCircle: "半径《はんけい》{0}cmの円《えん》の面積《めんせき》（cm2）",
  dr_hCircle: "半径《はんけい》 × 半径《はんけい》 × 3.14",
  dr_qCasesLine: "{0}人《にん》が1列《れつ》に並《なら》ぶ並《なら》び方《かた》は何通《なんとお》り？",
  dr_qCasesPick: "{0}人《にん》から2人《にん》を選《えら》ぶ選《えら》び方《かた》は何通《なんとお》り？",
  dr_qCasesCoin: "コインを{0}回《かい》投《な》げたとき、表《おもて》と裏《うら》の出方《でかた》は何通《なんとお》り？",

  // --- トップ（つづけている 日数・にがて・単元）------------------------------
  dr_streakDays: "{0}日《にち》続《つづ》いているよ",
  dr_streakToday: "今日《きょう》もやろう",
  dr_weakTitle: "苦手《にがて》をもう一度《いちど》",
  dr_lastScore: "前《まえ》は{0}点《てん》",
  dr_firstTime: "初《はじ》めて",
  dr_whichRow: "どの段《だん》？",
  dr_gradeTab: "{0}年《ねん》",
  dr_catCalc: "計算《けいさん》",
  dr_catWord: "文章題《ぶんしょうだい》",

  // --- つかう人 -------------------------------------------------------------
  dr_whoTitle: "使《つか》う人《ひと》",
  dr_whoRename: "名前《なまえ》を変《か》える",
  dr_whoNew: "新《あたら》しい人《ひと》",
  dr_close: "閉《と》じる",
  dr_namePh: "名前《なまえ》",
  dr_save: "保存《ほぞん》",
  dr_cancel: "やめる",

  // --- チャレンジ -----------------------------------------------------------
  dr_challengeTitle: "続《つづ》けるチャレンジ",
  dr_challengeLede: "毎日《まいにち》1枚《まい》やって、最後《さいご》に賞状《しょうじょう》をもらおう。",
  dr_summerRange: "{0}/{1}〜{2}/{3}",
  dr_challengeSummerBtn: "夏休《なつやす》み（{0}）",
  dr_challengeSummer: "夏休《なつやす》みチャレンジ",
  dr_challengeMonth: "30日《にち》チャレンジ",
  dr_challengeAllDone: "全部《ぜんぶ》達成《たっせい》！ 賞状《しょうじょう》をもらおう",
  dr_challengeEnded: "おしまい。{0} / {1}日《にち》やったよ",
  dr_challengeLeft: "{0} / {1}日《にち》 ／ 残《のこ》り{2}日《にち》",
  dr_challengeLastDay: "{0} / {1}日《にち》 ／ 今日《きょう》が最後《さいご》の日《ひ》",
  dr_seeAward: "賞状《しょうじょう》を見《み》る",
  dr_stop: "やめる",
  dr_reallyStop: "本当《ほんとう》にやめる？",

  // --- きょうの 1まい / タイムアタック --------------------------------------
  dr_timeLeft: "残《のこ》り{0}秒《びょう》",
  dr_timeUnit: "タイムアタック（{0}年《ねん》）",
  dr_dailyUnit: "今日《きょう》の1枚《まい》（{0}年《ねん》）",
  dr_dailyDoneStreak: "今日《きょう》は終《お》わり！ {0}日《にち》続《つづ》いているよ",
  dr_dailyDone: "今日《きょう》は終《お》わり！",
  dr_dailyNext: "続《つづ》けると{0}日《にち》目《め》だよ",
  dr_dailyStart: "10問《もん》やってみよう",
  dr_dailyAgain: "もう一度《いちど》",
  dr_dailyGo: "やる",
  dr_bestCount: "今《いま》までの最高《さいこう》 {0}問《もん》",
  dr_timePrompt: "60秒《びょう》で何問《なんもん》解《と》ける？",
  dr_levelRank: "レベル {0}",
  dr_levelNeed: "あと ★{0}",

  // --- 問題の 画面 ----------------------------------------------------------
  dr_rightCount: "{0}問《もん》正解《せいかい》",
  dr_padDel: "消《け》す",
  dr_padOk: "答《こた》える",
  dr_readAloud: "読《よ》んでもらう",
  dr_seikai: "正解《せいかい》！",
  dr_theAnswer: "答《こた》えは {0}",
  dr_combo: "{0}連続《れんぞく》！",

  // --- けっか ---------------------------------------------------------------
  dr_newBest: "最高《さいこう》記録《きろく》！",
  dr_finished: "おしまい",
  dr_timeScore: "60秒《びょう》で{0}問《もん》正解《せいかい》",
  dr_allCorrect: "全問《ぜんもん》正解《せいかい》！",
  dr_wellDone: "よくできました",
  dr_tryAgain: "もう一回《いっかい》やってみよう",
  dr_scoreOf: "{0}問中《もんちゅう》{1}問《もん》正解《せいかい》",
  dr_starLevelUp: "★を{0}個《こ》もらってレベル {1} になった！",
  dr_starGain: "★を{0}個《こ》もらったよ",

  // --- きろく ---------------------------------------------------------------
  dr_inUse: "（使《つか》っている）",
  dr_delete: "消《け》す",
  dr_reallyDelete: "本当《ほんとう》に消《け》す？",
  dr_noPeople: "まだだれもいません。",
  dr_qCount: "{0}問《もん》",
  dr_points: "{0}点《てん》",
  dr_thUnit: "単元《たんげん》",
  dr_thGrade: "学年《がくねん》",
  dr_thTried: "やった数《かず》",
  dr_thRate: "できた",
  dr_thBest: "最高《さいこう》",
  dr_kirokuLine: "★ {0} ／ {1}日《にち》続《つづ》いている",
  dr_noRecords: "まだ記録《きろく》がありません。",
  dr_exported: "書《か》き出《だ》しました。",
  dr_imported: "読《よ》みこみました。",
  dr_importFailed: "読《よ》みこめませんでした。",
  dr_weekdays: "日《にち》 月《げつ》 火《か》 水《すい》 木《もく》 金《きん》 土《ど》",
  dr_calHead: "{0}年《ねん》{1}月《がつ》 ／ {2}日《にち》やったよ",

  // --- しょうじょう ---------------------------------------------------------
  dr_noChallenge: "まだチャレンジをしていません。",
  dr_awardDate: "{0}年《ねん》{1}月《がつ》{2}日《ついたち》",
  dr_awardTitle: "賞状《しょうじょう》",
  dr_awardCard: "がんばりカード",
  dr_awardTo: "{0} どの",
  dr_awardBody: "{0}で<br>{1}日《にち》のうち <b>{2}日《にち》</b> やりました。<br>★を{3}個《こ》集《あつ》めてレベル {4} になりました。<br>そのがんばりをここにたたえます。",

  // --- なまえの となりの かお（読み上げに わたす 名まえ）--------------------
  dr_faceBear: "くま",
  dr_faceRabbit: "うさぎ",
  dr_faceCat: "ねこ",
  dr_faceDog: "いぬ",
  dr_faceFox: "きつね",
  dr_facePanda: "ぱんだ",
  dr_faceFrog: "かえる",
  dr_facePenguin: "ぺんぎん",
};
