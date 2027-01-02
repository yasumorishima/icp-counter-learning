/**
 * しょうぎの 動く 部分の 文言。
 * 画面の 骨組み（ボタン・「あそびかた」）は index.html 側 ＝ i18n-core に ある。
 *
 * 盤の 上の 駒は どの ことばでも 漢字の まま（歩・香・桂…）。
 * ここの sg_pc* は「文章の 中で 駒を 名ざしする とき」だけに つかう。
 *
 * ます目（７六 など）は 盤の ものさしも 棋譜も きまりの 側が 作るので、
 * どの ことばでも 漢数字の まま そろえる。
 */

export const shogiEn = {
  // --- 駒の 名前（文章の 中で つかう）---
  sg_pc1: "Pawn",
  sg_pc2: "Lance",
  sg_pc3: "Knight",
  sg_pc4: "Silver",
  sg_pc5: "Gold",
  sg_pc6: "Bishop",
  sg_pc7: "Rook",
  sg_pc8: "King",
  sg_pc9: "Promoted pawn",
  sg_pc10: "Promoted lance",
  sg_pc11: "Promoted knight",
  sg_pc12: "Promoted silver",
  sg_pc14: "Horse",
  sg_pc15: "Dragon",

  // --- 駒の うごきかた ---
  sg_how1: "one square forward",
  sg_how2: "straight forward, as far as you like",
  sg_how3: "two forward and one across, jumping over anything in the way",
  sg_how4: "forward, and the four diagonals",
  sg_how5: "forward, sideways and straight back (but not diagonally back)",
  sg_how6: "diagonally, as far as you like",
  sg_how7: "up, down and across, as far as you like",
  sg_how8: "one square, in any of the eight directions",
  sg_how9: "moves just like a Gold",
  sg_how10: "moves just like a Gold",
  sg_how11: "moves just like a Gold",
  sg_how12: "moves just like a Gold",
  sg_how14: "diagonally as far as you like, plus one square up, down or across",
  sg_how15: "up, down and across as far as you like, plus one square diagonally",

  // --- あいての つよさ ---
  sg_lv1: "Easy",
  sg_lv2: "Normal",
  sg_lv3: "Strong",

  // 2 つの 文を つなぐ（日本語は そのまま、英語は 空白を はさむ）
  sg_join: "{0} {1}",

  // --- しょうぶが ついた とき ---
  sg_mateWin: "Checkmate! You win.",
  sg_mateLose: "Checkmate. You lose.",
  sg_repDraw: "The same position came up four times. It is a draw (repetition).",
  sg_repLose: "You kept giving check, so you lose (the same position came up four times).",
  sg_repWin: "Your opponent kept giving check, so you win (the same position came up four times).",
  sg_resigned: "You resigned.",
  sg_aiDeclWin: "Your opponent walked their king into your camp and won on points.",
  sg_declWinFinish: "You walked your king into your opponent's camp and won on {0} points.",
  sg_declDrawFinish: "You ended the game as a draw on {0} points.",

  // --- 盤（読み上げ用の ことば）---
  sg_empty: "empty",
  sg_mine: "your ",
  sg_theirs: "your opponent's ",

  // --- もちごま ---
  sg_handCount: "{0}, {1} in hand",
  sg_myHand: "Your pieces in hand",
  sg_theirHand: "Your opponent's pieces in hand",
  sg_handNone: "none",

  // --- いまの ようす ---
  sg_thinking: "Your opponent is thinking…",
  sg_hintThinking: "Looking for a good move…",
  sg_checkYou: "Check! Save your king.",
  sg_checkThem: "You gave check.",
  sg_yourTurn: "Your turn",
  sg_theirTurn: "Your opponent's turn",
  sg_rep3: " (The same position has come up three times. One more and the game ends.)",

  // --- 盤の 下の てびき ---
  sg_pickPiece: "Tap the piece you want to move.",
  sg_dropWhere: "Tap where you want to drop the {0}. You can put it on any green square.",
  sg_whyKing: "✕ marks the squares your opponent is attacking. Your king may not go there.",
  sg_whyOther: "Moving to ✕ would let your king be taken, so you may not play it.",
  sg_kingSurrounded: "Every square around your king is attacked.",
  sg_cantMoveNow: "The {0} cannot move right now.",
  sg_checkOtherPiece: "You are in check. This piece cannot save your king. Pick another one.",
  sg_noSquares: "The {0} cannot move right now (there is nowhere for it to go).",
  sg_howLine: "{0}: {1}",
  sg_howLineWhy: "{0}: {1} {2}",
  sg_promoteCancel: "That move is cancelled. Nothing has been played yet. Tap a square again.",

  // --- ヒント ---
  sg_hintDrop: "How about dropping the {0} from your hand on {1}?",
  sg_hintMove: "How about moving to {0}?",

  // --- 成る ---
  sg_takes: "You take the {0}.",
  sg_promoteNote: "When the {0} promotes it becomes a “{1}” ({2}).",

  // --- おうを むこうへ はこぶ（てんすうで おわりに する）---
  sg_declHead: "Your king has reached your opponent's camp. You have {0} points so far.",
  sg_declWinBtn: "Win on points",
  sg_declDrawBtn: "Draw on points",
  sg_declWinNote: "Ending the game here means you win.",
  sg_declDrawNote: "Ending the game here is a draw (31 points or more wins).",
  sg_declNeedCheck: "get out of check first",
  sg_declNeedPieces: "{0} more pieces in the camp",
  sg_declNeedPoints: "{0} more points",
  sg_declSlash: " / ",
  sg_declCanEnd: "{0} and you can end the game.",

  // --- 見出し・記録 ---
  sg_chip: "Opponent: {0} · You: {1}",
  sg_sente: "Black",
  sg_gote: "White",
  sg_senteFull: "Black (moves first)",
  sg_goteFull: "White (moves second)",
  sg_overWin: "You win!",
  sg_overLose: "You lose",
  sg_overDraw: "Draw",
  sg_record: "So far: {0} won, {1} lost, {2} drawn",
  sg_noteRecord: "{0} So far: {1} won, {2} lost, {3} drawn",
};

export const shogiJa = {
  // --- 駒の 名前（文章の 中で つかう）---
  sg_pc1: "歩《ふ》",
  sg_pc2: "香《きょう》",
  sg_pc3: "桂《けい》",
  sg_pc4: "銀《ぎん》",
  sg_pc5: "金《きん》",
  sg_pc6: "角《かく》",
  sg_pc7: "飛《ひ》",
  sg_pc8: "玉《ぎょく》",
  sg_pc9: "と",
  sg_pc10: "成香《なりきょう》",
  sg_pc11: "成桂《なりけい》",
  sg_pc12: "成銀《なりぎん》",
  sg_pc14: "馬《うま》",
  sg_pc15: "龍《りゅう》",

  // --- 駒の うごきかた ---
  sg_how1: "前《まえ》に1マス",
  sg_how2: "前《まえ》にまっすぐ、どこまでも",
  sg_how3: "前《まえ》に2・横《よこ》に1（とびこす）",
  sg_how4: "前《まえ》と、ななめ4方向《ほうこう》",
  sg_how5: "前《まえ》・横《よこ》・後《うし》ろ（ななめ後《うし》ろ以外《いがい》）",
  sg_how6: "ななめに、どこまでも",
  sg_how7: "たて横《よこ》に、どこまでも",
  sg_how8: "まわり8マス",
  sg_how9: "金《きん》と同《おな》じ動《うご》き",
  sg_how10: "金《きん》と同《おな》じ動《うご》き",
  sg_how11: "金《きん》と同《おな》じ動《うご》き",
  sg_how12: "金《きん》と同《おな》じ動《うご》き",
  sg_how14: "ななめどこまでも＋たて横《よこ》1マス",
  sg_how15: "たて横《よこ》どこまでも＋ななめ1マス",

  // --- あいての つよさ ---
  sg_lv1: "弱《よわ》い",
  sg_lv2: "ふつう",
  sg_lv3: "強《つよ》い",

  sg_join: "{0}{1}",

  // --- しょうぶが ついた とき ---
  sg_mateWin: "詰《つ》み！ あなたの勝《か》ちです",
  sg_mateLose: "詰《つ》み。あなたの負《ま》けです",
  sg_repDraw: "同《おな》じ盤面《ばんめん》が4回《かい》。引《ひ》き分《わ》け（千日手《せんにちて》）です",
  sg_repLose: "王手《おうて》をかけ続《つづ》けたので、あなたの負《ま》けです（同《おな》じ盤面《ばんめん》が4回《かい》）",
  sg_repWin: "相手《あいて》が王手《おうて》をかけ続《つづ》けたので、あなたの勝《か》ちです（同《おな》じ盤面《ばんめん》が4回《かい》）",
  sg_resigned: "負《ま》けを認《みと》めました",
  sg_aiDeclWin: "相手《あいて》が玉《ぎょく》を陣地《じんち》へ運《はこ》んで、点数《てんすう》で勝《か》ちました",
  sg_declWinFinish: "玉《ぎょく》を相手《あいて》の陣地《じんち》へ運《はこ》んで、点数《てんすう》{0}点《てん》で勝《か》ちました",
  sg_declDrawFinish: "点数《てんすう》{0}点《てん》で引《ひ》き分《わ》けにしました",

  // --- 盤（読み上げ用の ことば）---
  sg_empty: "空《あ》き",
  sg_mine: "自分《じぶん》の",
  sg_theirs: "相手《あいて》の",

  // --- もちごま ---
  sg_handCount: "{0} {1}枚《まい》",
  sg_myHand: "自分《じぶん》の持《も》ち駒《ごま》",
  sg_theirHand: "相手《あいて》の持《も》ち駒《ごま》",
  sg_handNone: "なし",

  // --- いまの ようす ---
  sg_thinking: "相手《あいて》が考《かんが》えています…",
  sg_hintThinking: "いい手《て》を探《さが》しています…",
  sg_checkYou: "王手《おうて》！ 逃《に》げてください",
  sg_checkThem: "王手《おうて》をかけました",
  sg_yourTurn: "あなたの番《ばん》です",
  sg_theirTurn: "相手《あいて》の番《ばん》です",
  sg_rep3: "　（同《おな》じ盤面《ばんめん》が3回《かい》。あと1回《かい》で終《お》わりです）",

  // --- 盤の 下の てびき ---
  sg_pickPiece: "動《うご》かしたい駒《こま》を押《お》してね。",
  sg_dropWhere: "{0}を打《う》つ場所《ばしょ》を押《お》してね。緑《みどり》のマスに置《お》けます。",
  sg_whyKing: "✕\u2060は相手《あいて》にねらわれているマスです。玉《ぎょく》はそこへ入《はい》れません。",
  sg_whyOther: "✕\u2060へ動《うご》かすと玉《ぎょく》が取《と》られてしまうので指《さ》せません。",
  sg_kingSurrounded: "玉《ぎょく》のまわりは全部《ぜんぶ》ねらわれています。",
  sg_cantMoveNow: "{0}は今《いま》動《うご》かせません。",
  sg_checkOtherPiece: "王手《おうて》がかかっています。この駒《こま》では玉《ぎょく》を助《たす》けられません。ほかの駒《こま》を選《えら》んでね。",
  sg_noSquares: "{0}は今《いま》動《うご》けません（行《い》けるマスがありません）。",
  sg_howLine: "{0}：{1}",
  sg_howLineWhy: "{0}：{1}　{2}",
  sg_promoteCancel: "その手《て》はやめました。まだ指《さ》していません。もう一度《いちど》マスを押《お》してね。",

  // --- ヒント ---
  sg_hintDrop: "持《も》ち駒《ごま》の{0}を{1}に打《う》つのはどうかな。",
  sg_hintMove: "{0}へ動《うご》かすのはどうかな。",

  // --- 成る ---
  sg_takes: "{0}を取《と》ります。",
  sg_promoteNote: "{0}は成《な》ると「{1}」になります（{2}）。",

  // --- おうを むこうへ はこぶ（てんすうで おわりに する）---
  sg_declHead: "玉《ぎょく》が相手《あいて》の陣地《じんち》に入《はい》りました。今《いま》の点数《てんすう》は{0}点《てん》。",
  sg_declWinBtn: "点数《てんすう》で勝《か》ちにする",
  sg_declDrawBtn: "点数《てんすう》で引《ひ》き分《わ》けにする",
  sg_declWinNote: "ここで終《お》わりにすると、あなたの勝《か》ちです。",
  sg_declDrawNote: "ここで終《お》わりにすると、引《ひ》き分《わ》けです（31点《てん》以上《いじょう》で勝《か》ち）。",
  sg_declNeedCheck: "先《さき》に王手《おうて》を防《ふせ》ぐ",
  sg_declNeedPieces: "陣地《じんち》の駒《こま》があと{0}枚《まい》",
  sg_declNeedPoints: "点数《てんすう》があと{0}点《てん》",
  sg_declSlash: "／",
  sg_declCanEnd: "{0}で終《お》わりにできます。",

  // --- 見出し・記録 ---
  sg_chip: "相手《あいて》：{0}　自分《じぶん》：{1}",
  sg_sente: "先手《せんて》",
  sg_gote: "後手《ごて》",
  sg_senteFull: "先手《せんて》（先《さき》に指《さ》す）",
  sg_goteFull: "後手《ごて》（後《あと》から指《さ》す）",
  sg_overWin: "勝《か》ちました！",
  sg_overLose: "負《ま》けました",
  sg_overDraw: "引《ひ》き分《わ》け",
  sg_record: "これまで {0}勝《か》ち {1}負《ま》け {2}引《ひ》き分《わ》け",
  sg_noteRecord: "{0}　これまで {1}勝《か》ち {2}負《ま》け {3}引《ひ》き分《わ》け",
};
