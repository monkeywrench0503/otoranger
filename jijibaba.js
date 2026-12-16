/* こうていのベンチ「ばばとじじ」
   1) むかしのうたクイズ（メロディー当て・かしクイズ）
   2) おやつ（HPかい復）と むかしばなし（バッハこうちょう・おかあさんの伏せん）
   3) たからさがしのヒント
   ほんからだ（app.js）がこうかいする window.__otoBench けいゆでセーブじょうたいをよみ書きする。
   ついかのきろくは state.bench にほぞんする（ふるいセーブにもそのままあしせる）。 */
(function () {
  "use strict";
  if (window.__otoJijiBabaLoaded) return;
  window.__otoJijiBabaLoaded = true;

  var IMG = {
    bench: "jijibaba-bench-598c6bc3.webp",
    story: "jijibaba-story-30eeb349.webp",
    happy: "jijibaba-happy-df05e6e1.webp",
    final: "jijibaba-final-5f83ea93.webp",
    finalBench: "jijibaba-final-bench-1ff01014.webp",
    rooftop: "rooftop-hoshizora.webp"
  };
  function imgSrc(name) {
    var dict = window.__OTORANGER_IMG__;
    if (dict && dict[name]) return dict[name];
    return "assets/" + name;
  }
  /* ぜんぶクリアあと、じじばばは「うたまもり」のさいしゅうけいたいのいしょうになる */
  function isCleared(s) { return (((s || getState()).finalStage) || 0) >= 2; }
  function sceneFile(kind) {
    if (kind === "casual") return IMG.bench;
    if (kind === "final" || kind === "finalBench") return IMG[kind];
    if (isCleared()) {
      if (kind === "bench" || kind === "happy") return IMG.finalBench;
      if (kind === "story") return IMG.final;
    }
    return IMG[kind] || IMG.bench;
  }

  var HEROES = {
    uta: { short: "うた", gender: "male", mother: "yuki" },
    ito: { short: "いと", gender: "male", mother: "yuki" },
    aoi: { short: "あおい", gender: "female", mother: "maya" },
    taichi: { short: "たいち", gender: "male", mother: "sanae" },
    nao: { short: "なお", gender: "female", mother: "kaori" },
    runa: { short: "るな", gender: "female", mother: "saki" }
  };
  var MOTHER_NAME = { yuki: "ユキ", maya: "マヤ", sanae: "サナエ", kaori: "カオリ", saki: "サキ" };
  var MOTHER_POWER = { yuki: "おんがくを たのしむ こころ", maya: "おとの うつくしさ・ひょうげん", sanae: "おんがくの しくみ・りかい", kaori: "せいかくさ・おとの ききわけ", saki: "リズム・からだの ひょうげん" };

  function getState() {
    if (window.__otoBench && window.__otoBench.getState) return window.__otoBench.getState();
    try {
      var saves = JSON.parse(localStorage.getItem("otoranger-saves-v1") || "[]");
      if (Array.isArray(saves) && saves.length) {
        saves.sort(function (a, b) { return String(b.updated_at).localeCompare(String(a.updated_at)); });
        return JSON.parse(saves[0].data);
      }
    } catch (e) {}
    return { hero: "uta", joined: ["uta"], hp: { uta: 100 }, coins: 0, chests: [], rescued: [], bossCleared: [], finalStage: 0, grade: 1 };
  }
  function updateState(fn) {
    if (window.__otoBench && window.__otoBench.update) { window.__otoBench.update(fn); return; }
    try {
      var saves = JSON.parse(localStorage.getItem("otoranger-saves-v1") || "[]");
      if (!Array.isArray(saves) || !saves.length) return;
      saves.sort(function (a, b) { return String(b.updated_at).localeCompare(String(a.updated_at)); });
      var data = JSON.parse(saves[0].data);
      saves[0].data = JSON.stringify(fn(data));
      saves[0].updated_at = new Date().toISOString();
      localStorage.setItem("otoranger-saves-v1", JSON.stringify(saves));
    } catch (e) {}
  }
  function benchOf(s) {
    return (s && s.bench) || {};
  }
  function patchBench(patch) {
    updateState(function (s) {
      var bench = Object.assign({}, s.bench || {}, patch);
      return Object.assign({}, s, { bench: bench });
    });
  }
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }
  function heroInfo(s) { return HEROES[s.hero] || HEROES.uta; }
  /* ばば・じじの呼び方: うた・いと（まご）は呼び捨て、ほかの子は くん／ちゃん */
  function callHero(s) {
    var h = heroInfo(s);
    if (s.hero === "uta" || s.hero === "ito") return h.short;
    return h.short + (h.gender === "male" ? "くん" : "ちゃん");
  }
  function motherLabel(s) {
    /* きゅうしゅつ前は名前を伏せる（ネタバレ防止） */
    var h = heroInfo(s);
    if ((s.rescued || []).indexOf(h.mother) !== -1) return MOTHER_NAME[h.mother] + "プリンセス（おかあさん）";
    return "おかあさん";
  }
  function rescuedPrincessCount(s) {
    return (s.rescued || []).filter(function (id) { return id !== "tooru"; }).length;
  }

  /* ---------- おと（じじのハーモニカかぜ） ---------- */
  var audioCtx = null;
  function ensureAudio() {
    if (!audioCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }
  function playNote(midi, when, dur) {
    var ctx = ensureAudio(); if (!ctx) return;
    var freq = 440 * Math.pow(2, (midi - 69) / 12);
    var t = ctx.currentTime + when;
    var gain = ctx.createGain();
    var filter = ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 2400;
    var o1 = ctx.createOscillator(); o1.type = "triangle"; o1.frequency.value = freq;
    var o2 = ctx.createOscillator(); o2.type = "sawtooth"; o2.frequency.value = freq * 1.003;
    var g2 = ctx.createGain(); g2.gain.value = 0.16;
    var vib = ctx.createOscillator(); vib.frequency.value = 5.2;
    var vibGain = ctx.createGain(); vibGain.gain.value = freq * 0.004;
    vib.connect(vibGain); vibGain.connect(o1.frequency); vibGain.connect(o2.frequency);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.32, t + 0.05);
    gain.gain.setValueAtTime(0.32, t + Math.max(0.05, dur - 0.09));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o1.connect(filter); o2.connect(g2); g2.connect(filter);
    filter.connect(gain); gain.connect(ctx.destination);
    o1.start(t); o2.start(t); vib.start(t);
    o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
  }
  function playMelody(notes) {
    var beat = 0.42, at = 0.05;
    notes.forEach(function (n) {
      playNote(n[0], at, beat * n[1] * 0.92);
      at += beat * n[1];
    });
    return at * 1000;
  }
  function playChime(ok) {
    if (ok) { playNote(72, 0, 0.22); playNote(76, 0.13, 0.22); playNote(79, 0.26, 0.4); }
    else { playNote(57, 0, 0.3); playNote(55, 0.2, 0.42); }
  }

  /* ---------- クイズデータ ---------- */
  var MELODY_QUIZ = [
    { title: "きらきらほし", notes: [[60,1],[60,1],[67,1],[67,1],[69,1],[69,1],[67,2],[65,1],[65,1],[64,1],[64,1],[62,1],[62,1],[60,2]],
      choices: ["きらきらほし", "ちょうちょう", "かえるのがっしょう"],
      comment: "ばば「おかあさんが ちいさいころ、ねるまえに よく うたってたのよ。ほしが みえない あめの日もね」" },
    { title: "かえるのがっしょう", notes: [[60,1],[62,1],[64,1],[65,1],[64,1],[62,1],[60,2],[64,1],[65,1],[67,1],[69,1],[67,1],[65,1],[64,2]],
      choices: ["かえるのがっしょう", "チューリップ", "きらきらほし"],
      comment: "じじ「わ唱（りんしょう）で ずらして うたうと、かえるの なきごえみたいに なるんだ」" },
    { title: "チューリップ", notes: [[60,1],[62,1],[64,1],[60,1],[62,1],[64,1],[67,1],[64,1],[62,1],[60,1],[62,1],[64,1],[62,2]],
      choices: ["チューリップ", "かえるのがっしょう", "メリーさんのひつじ"],
      comment: "ばば「はな壇（かだん）の チューリップが さいたら、このうたの きせつね」" },
    { title: "ちょうちょう", notes: [[67,1],[64,1],[64,2],[65,1],[62,1],[62,2],[60,1],[62,1],[64,1],[65,1],[67,1],[67,1],[67,2]],
      choices: ["ちょうちょう", "きらきらほし", "チューリップ"],
      comment: "じじ「むかしは このきょくで リコーダーの れんしゅうを したもんだ」" },
    { title: "メリーさんのひつじ", notes: [[64,1],[62,1],[60,1],[62,1],[64,1],[64,1],[64,2],[62,1],[62,1],[62,2],[64,1],[67,1],[67,2]],
      choices: ["メリーさんのひつじ", "ちょうちょう", "かえるのがっしょう"],
      comment: "ばば「このきょく、せかいで はじめて レコードに ろくおん（ろくおん）されたうたの ひとつなのよ」" }
  ];
  var LYRIC_QUIZ = [
    { title: "かたつむり", q: "「でんでん むしむし ○○○○○」\n○○○○○に はいるのは？", choices: ["かたつむり", "てんとうむし", "かぶとむし"], answer: "かたつむり",
      comment: "ばば「あめの日、おかあさんは かさ（かさ）も ささずに かたつむりを さがしてたわ」" },
    { title: "ゆうやけこやけ", q: "「ゆうやけ こやけで ○○ くれる」\n○○に はいるのは？", choices: ["ひが", "つきが", "ほしが"], answer: "ひが",
      comment: "じじ「このベンチからみる ゆうやけは かくべつ（かくべつ）だ。むかしは バッハせんせいも いっしょに みてたんだがな…」" },
    { title: "はるがきた", q: "「はるが きた はるが きた ○○に きた」\n○○に はいるのは？", choices: ["どこ", "やま", "うみ"], answer: "どこ",
      comment: "ばば「『どこにきた』の あとは『やまにきた、里にきた、野にもきた』って つづくのよ」" },
    { title: "こいのぼり", q: "「やねより たかい ○○○○○」\n○○○○○に はいるのは？", choices: ["こいのぼり", "ふきながし", "かざぐるま"], answer: "こいのぼり",
      comment: "じじ「五つきになると こうてい（こうてい）に 大きな こいのぼりが あがったもんだ」" },
    { title: "うみ", q: "「うみは ひろいな ○○○○な」\n○○○○に はいるのは？", choices: ["おおきい", "あおい", "ふかい"], answer: "おおきい",
      comment: "ばば「おかあさんは うみのうたを うたうと、こえが のびのびしてたのよ」" },
    { title: "ぶんぶんぶん", q: "「ぶんぶんぶん はちが ○○」\n○○に はいるのは？", choices: ["とぶ", "なく", "ねる"], answer: "とぶ",
      comment: "じじ「はな壇（かだん）の はなに はちが くるころは、このうたの きせつだ」" },
    { title: "どんぐりころころ", q: "「どんぐり ころころ ○○○○○○」\n○○○○○○に はいるのは？", choices: ["どんぶりこ", "ころころこ", "どんぐりこ"], answer: "どんぶりこ",
      comment: "ばば「どんぐりを ポケットいっぱいに あつめる子が いてね…だれだったかしら」" },
    { title: "もみじ", q: "「あきの ゆうひに てる ○○○○○」\n○○○○○に はいるのは？", choices: ["やまもみじ", "あかとんぼ", "すすきはら"], answer: "やまもみじ",
      comment: "じじ「『もみじ』は がっしょう（がっしょう）でも にんきのきょくだ。うえのパートと したのパートが かさなるんだ」" },
    { title: "かくれんぼ", q: "「もう いいかい」「まあだだよ」\nこれは なにといううたの かけこえ？", choices: ["かくれんぼ", "かごめかごめ", "はないちもんめ"], answer: "かくれんぼ",
      comment: "ばば「こうてい（こうてい）で かくれんぼを すると、だれかは 必ず このベンチの うしろに かくれたのよ」" },
    { title: "ふじやま", q: "「あたまを くもの うえに だし」\nこれは なにのやまのうた？", choices: ["ふじやま", "あさまやま", "たかおやま"], answer: "ふじやま",
      comment: "じじ「はれた日は、こうしゃ（こうしゃ）の おくじょう（おくじょう）から やまが 見えたもんだ」" },
    // ここからおんがくのきょうかしょのうたの きょうつうきょうざいをゆうせんしてついか
    { title: "ひらいたひらいた", q: "「ひらいた ひらいた ○○○の はなが ひらいた」\n○○○に はいるのは？", choices: ["れんげ", "さくら", "うめ"], answer: "れんげ",
      comment: "ばば「『ひらいたひらいた』は 1ねんせいの うたの きょうつうきょうざいよ。れんげのはなが ひらくうたね」" },
    { title: "日のまる", q: "「しろじに ○○○ ひのまる そめて」\n○○○に はいるのは？", choices: ["あかく", "あおく", "きいろく"], answer: "あかく",
      comment: "じじ「『日のまる』も 1ねんせいの うたの きょうつうきょうざいだ」" },
    { title: "むしのこえ", q: "「チンチロ チンチロ チンチロリン」\nこれは なにのむしの鳴きこえ？", choices: ["まつむし", "すずむし", "こおろぎ"], answer: "まつむし",
      comment: "ばば「『むしのこえ』は 2ねんせいの うたの きょうつうきょうざい。すずむしは リンリンリンよ」" },
    { title: "ちゃつみ", q: "「なつも ちかづく ○○○○○○○○」\n○○○○○○○○に はいるのは？", choices: ["はちじゅうはちや", "はちじゅうや", "きゅうじゅうはちや"], answer: "はちじゅうはちや",
      comment: "じじ「『ちゃつみ』は 3ねんせいの うたの きょうつうきょうざい。はちじゅうはちよるは おちゃつみの きせつだ」" },
    { title: "はるの小かわ", q: "「はるの おがわは ○○○○ いくよ」\n○○○○に はいるのは？", choices: ["さらさら", "どんどん", "ゆらゆら"], answer: "さらさら",
      comment: "ばば「『はるの小かわ』は 3ねんせいの うたの きょうつうきょうざいよ」" },
    { title: "さくらさくら", q: "「さくら さくら ○○○○○○○」\n○○○○○○○に はいるのは？", choices: ["のやまもさとも", "うみもやまも", "まちもむらも"], answer: "のやまもさとも",
      comment: "じじ「『さくらさくら』は 4ねんせいの うたの きょうつうきょうざいだ」" },
    { title: "おぼろつきよる", q: "「なのはなばたけに ○○○○○」\n○○○○○に はいるのは？", choices: ["いりひうすれ", "つきがのぼり", "ほしがひかり"], answer: "いりひうすれ",
      comment: "ばば「『おぼろつきよる』は 6ねんせいの うたの きょうつうきょうざい。ゆうひのうたなのよ」" },
    { title: "われはうみの子", q: "「われは うみのこ ○○○○○」\n○○○○○に はいるのは？", choices: ["しらなみの", "あおぞらの", "かもめの"], answer: "しらなみの",
      comment: "じじ「『われはうみの子』も 6ねんせいの うたの きょうつうきょうざいだ」" }
  ];

  /* ---------- むかしばなし（伏せんエピソード・ほん編9はなしばんにとういつ） ---------- */
  function episodes(s) {
    var cleared = (s.bossCleared || []).length;
    var h = heroInfo(s);
    var motherRescued = (s.rescued || []).indexOf(h.mother) !== -1;
    var motherName = motherRescued ? MOTHER_NAME[h.mother] + "プリンセス" : "おかあさん";
    var joined = s.joined || [];
    var motherOf = (joined.indexOf("uta") !== -1 || joined.indexOf("ito") !== -1)
      ? (joined.indexOf("uta") !== -1 ? "うた" : "いと") + "の おかあさん"
      : "おかあさん";
    var hero = callHero(s);
    var locked = "もうすこし ぼうけんが 進んだら、聞かせてあげるね";
    return [
      {
        id: "bench-song", title: "ベンチと おかあさんの うた", unlock: true, unlockText: "",
        lines: [
          ["ばば", "この ベンチはね、" + motherOf + "が ちいさいころから あるのよ。あめの日でも ここに すわって、よく うたってたわ。"],
          ["じじ", "うたうとね、おんぷが かさみたいに 集まってきて、濡れなかったんだ。ほんとだぞ。"],
          ["ばば", "そのうたには、さいごに みんなで「らーらーらー」って うたう ところが あったの。でもね、いまは だれも その さいごの 部分だけ おもいだせないのよ。"],
          ["じじ", "バッハこうちょうも わかいころ、そのうたを きいて いっしょに うたってたんだ。…なのに いまは、うたうことを とめてしまった。どうしてか、しりたいかい？"]
        ]
      },
      {
        id: "princess-childhood", title: "たすけた プリンセスの ちいさいころ", unlock: motherRescued, unlockText: "プリンセスを たすけたら、聞かせてあげるね",
        lines: [
          ["ばば", motherName + "を たすけてくれて ありがとう。あの子はね、ちいさいころから「" + (MOTHER_POWER[h.mother] || "おんがくを たのしむ こころ") + "」が すごかったの。"],
          ["じじ", "ないてる子が いると、うたを うたって 笑わせてた。がくふが 読めない子には、みみで おぼえるまで なにどでも うたってやるんだ。"],
          ["ばば", "のぶやせんせいもね、さいしょは おんぷが ぜんぜん 読めなかったのよ。おかあさんが うたで おしえてくれたから、せんせいに なれたの。"],
          ["じじ", "だから おぼえておきな。ふよみは、読める・読めないじゃ ない。すきなうたを、もっと たのしむための どうぐなんだ。"]
        ]
      },
      {
        id: "bach-young", title: "わかいころの バッハこうちょう", unlock: cleared >= 2, unlockText: locked,
        lines: [
          ["じじ", "バッハこうちょうはね、わかいころは とっても いい せんせいだったんだ。あめの日は かさを かして、ないてる子には うたを うたって あげてた。"],
          ["ばば", "こうていで みんなで がっしょうするのが 大すきでね。がくふが 読めない子が いても「だいじょうぶ、みみで おぼえよう」って 笑ってたのよ。"],
          ["じじ", "ところが ある日、はっぴょうかいで こうちょうの きょくだけが 大きく はくしゅされて、ほかの子の うたには はくしゅが すくなかったんだ。"],
          ["ばば", "それから こうちょうは「じぶんの きょくが いちばん すごいんだ。みんな、わたしの がくふどおりに ひきなさい」って 言うように なっちゃったの。"],
          ["じじ", "ほんとうは 怖かったんだろうな。じぶんの おんがくを だれも きいてくれなくなるのが。だから ぜんぶを いっさつの がくふに 書いて、とじこめようとしたんだ。"],
          ["ばば", "でもね、がくふに とじこめたうたは、うたじゃ なくなるの。プリンセスたちを たすけて、みんなで うたえば、こうちょうも きっと むかしの やさしい せんせいに もどれるわ。"]
        ]
      },
      {
        id: "tooru-tree", title: "とおるおじさんと こうていの き", unlock: cleared >= 2, unlockText: locked,
        lines: [
          ["じじ", "とおるくんはね、わかいころから がくえんの どこに なにが あるか、ぜんぶ しってた。かぎのばしょも、隠しばしょもな。"],
          ["ばば", "たからばこを かくすのも て伝ってたのよ。グラウンドの きの したとか、ほんだなの 奥とか…。あら、言いすぎたかしら。"],
          ["じじ", "たから探しで 困ったら、わしらにも ききな。とおるくんとは ちがう おもいでから ヒントを 出せるからな。"]
        ]
      },
      {
        id: "beethoven-metronome", title: "ベートーベンきょうとうの メトロノーム", unlock: cleared >= 3, unlockText: locked,
        lines: [
          ["ばば", "ベートーベンきょうとうはね、こどものころ いちどだけ、えんそう会で はくを まちがえて 泣いたことが あるの。みんなの まえでね。"],
          ["じじ", "それから「まちがえたら ダメだ」って、メトロノームみたいに きっちり 生きてきた。バッハこうちょうが「そのとおりだ」って 褒めたんだ。"],
          ["ばば", "でも はくはね、まちがえないための ものじゃ ないの。みんなで いっしょに あるくための ものよ。ころんでも、わらって つづければ いいの。"],
          ["じじ", "きょうとうに 会ったら、おもいでしてやりな。あのひとも、ほんとうは みんなと うたいたかったんだって。"]
        ]
      },
      {
        id: "missing-last-note", title: "ピアノの ほし印と さいごのフレーズ", unlock: cleared >= 4, unlockText: locked,
        lines: [
          ["じじ", "おんがくしつの ピアノにはね、小さな ほし印が ついてる。まだ あっていない プリンセスが、こどものころに つけた印だ。"],
          ["ばば", "あの子たちの うたの さいごには、みんなで うたう「らーらーらー」の 部分が あったの。がくふには 書いてなくて、みんなで うたいながら おぼえる ところだったのよ。"],
          ["じじ", "バッハこうちょうは、その部分を じぶんの がくふに 書けなかった。みんなの こえは、がくふに 書けないからな。書けないから、うたうこと ぜんぶを とめてしまったんだ。"],
          ["ばば", "あの子は いってたわ。「みんなの おとが ひとつに なったとき、ほし印に ふれてごらん。さいごの フレーズは、みんなで おもいだすの」って。"],
          ["じじ", "だから " + hero + "たちなら おもいでせるさ。がくふの そとで、みんなで うたいながらな。それが こうちょうを たすける 方法だ。"]
        ]
      },
      {
        id: "mother-song-returns", title: "おかあさんの うたが もどる日", unlock: cleared >= 5, unlockText: locked,
        lines: [
          ["ばば", "さいきんね、かぜの おとに まじって、おかあさんたちの うたが きこえるの。プリンセスが もどるたび、がくえんが あかるく なってるわ。"],
          ["じじ", "とりの こえも、かねの おとも、こどもたちの わらいごえもな。むかしの がくえんに すこしずつ もどってきてる。"],
          ["ばば", "うたの さいごの「らーらーらー」まで、あと すこし。ピアノの ほし印が、ひかってる気がするの。"],
          ["じじ", "あとすこしだ。さいごまで、みんなで うたいながら 行きな。おやつは いつでも ここに あるからな。"]
        ]
      },
      {
        id: "tooru-secret", title: "とおるおじさんの ひみつ", unlock: cleared >= 6, unlockText: "がくねんを ぜんぶ クリアしたら、聞かせてあげるね",
        lines: [
          ["じじ", "とおるくんが 隠してたひみつはな、バッハこうちょうの がくふの 弱てんだ。あのがくふは「みんなで うたうこえ」には 勝てない。"],
          ["ばば", "ひとりの じょうずな えんそうじゃ だめなの。まちがえても、笑いながら いっしょに うたうこえが、いちばん つよいのよ。"],
          ["じじ", "さいしゅうけっせんは、ふよみだけじゃ ない。なかまの おとを しんじることだ。…わしらは ベンチから おうえんしてるぞ。"]
        ]
      },
      {
        id: "bench-concert", title: "ベンチの 小さな おんがく会", unlock: (s.finalStage || 0) >= 2, unlockText: "ぜんぶ 終わったら、聞かせてあげるね",
        lines: [
          ["ばば", "バッハこうちょうがね、さっき ここに きて「いっしょに うたっても いいですか」って 言ったのよ。むかしの やさしい かおでね。"],
          ["じじ", "ベートーベンきょうとうも、はくを すこし まちがえて わらってた。あんなかお、久しぶりに 見たなあ。"],
          ["ばば", "ピアノの ほし印に 触れたら、さいごの「らーらーらー」が もどってきたでしょう？ みんなで うたえたから、おんがくも もどってきたのね。"],
          ["ばば", "このいしょう、おぼえてる？ わたしたち『うたまもり』のさいしゅうけいたいよ。さいごのフレーズがもどって、おとがいしょうをよびもどしてくれたの。"],
          ["じじ", "よくやったな、" + hero + "。このベンチは いつでも そらいてる。うたいたくなったら、また おいで。"]
        ]
      }
    ];
  }

  /* ---------- たからさがしのヒント ---------- */
  var CHESTS = [
    { id: "chest-4", place: "ほけんしつ", minCleared: 0,
      hints: [
        ["ばば", "たからばこは、けがを したら いくへやに あるのよ。ほし印の ばんそうこうを おもいだすわ。"],
        ["じじ", "ほけんしつの くすりばこの おくを みてみな。"],
        ["ばば", "ほけんしつに はいって「くすりばこ」を タップしてみて。おくに あるはずよ。"]
      ] },
    { id: "chest-1", place: "グラウンド", minCleared: 1,
      hints: [
        ["じじ", "たからばこか。むかし、グラウンドの すみに 大きなきが あってな。こどもたちが ねっこのところに たからものを かくして 遊んでたもんだ。"],
        ["ばば", "グラウンドに 入ったら、すみのきの あたりを よく みてごらん。とおるおじさんも そこを 気にしてたわよ。"],
        ["じじ", "グラウンドの「すみのき」を ちょくせつタップしてみな。ねっこのところに あるはずだ。"]
      ] },
    { id: "chest-2", place: "としょしつ", minCleared: 1,
      hints: [
        ["ばば", "つぎの たからばこは、こうしゃ（こうしゃ）のなかの 静かなへやよ。ほんの においが するところね。"],
        ["じじ", "としょしつの おくのほんだな（ほんだな）。むかし おかあさんが ほんのうしろに たからのちず（ちず）を かくしてたことがあってな。"],
        ["ばば", "としょしつに はいって「おくのほんだな」を タップしてみて。ほんの うしろに あるはずよ。"]
      ] },
    { id: "chest-5", place: "しちょうかくしつ", minCleared: 4,
      hints: [
        ["じじ", "おとを きくへやに、わしの わすれものが あるかもしれん。"],
        ["ばば", "しちょうかくしつの スピーカーの うらを みてごらん。"],
        ["じじ", "しちょうかくしつに はいって「スピーカー」を タップしてみな。うらがわだ。"]
      ] },
    { id: "chest-6", place: "おんがくじゅんびしつ", minCleared: 2,
      hints: [
        ["ばば", "がっきが たくさん あるへやに、わかいころの バッハせんせいの おもいでが 残ってるのよ。"],
        ["じじ", "おんがくじゅんびしつの がっきだなの おくだ。"],
        ["ばば", "おんがくじゅんびしつに はいって「がっきだな」を タップしてみて。"]
      ] },
    { id: "chest-7", place: "びじゅつしつ", minCleared: 4,
      hints: [
        ["じじ", "いろとりどりの へやに、おとのいろの たからが あるらしいぞ。"],
        ["ばば", "びじゅつしつの えのぐだなを よく みてごらん。"],
        ["じじ", "びじゅつしつに はいって「えのぐだな」を タップしてみな。"]
      ] },
    { id: "chest-8", place: "コンピュータしつ", minCleared: 3,
      hints: [
        ["ばば", "パソコンが ならぶへやに、ベートーベンきょうとうの おもいでが あるのよ。"],
        ["じじ", "コンピュータしつの パソコンの うらを みてみな。"],
        ["ばば", "コンピュータしつに はいって「パソコン」を タップしてみて。うらがわよ。"]
      ] },
    { id: "chest-9", place: "りかしつ", minCleared: 3,
      hints: [
        ["じじ", "チャレンジへやの ひとつ、じっけんするへやに たからがあるぞ。"],
        ["ばば", "りかしつの じっけん台の したを のぞいてごらん。"],
        ["じじ", "りかしつに はいって「じっけん台」を タップしてみな。しただ。"]
      ] },
    { id: "chest-10", place: "しゃかいかしつ", minCleared: 3,
      hints: [
        ["ばば", "もうひとつの チャレンジへや、れきしのへやに むかしのがくえんの おもいでが あるのよ。"],
        ["じじ", "しゃかいかしつの 大きな ちずの うらを みてみな。"],
        ["ばば", "しゃかいかしつに はいって「大きな ちず」を タップしてみて。うらがわよ。"]
      ] },
    { id: "chest-3", place: "ダンススタジオ", minCleared: 2,
      hints: [
        ["じじ", "さいごの たからばこは、うえの階の リズムが きこえるへやだ。"],
        ["ばば", "ダンススタジオの 大きな鏡（かがみ）…あれ、むかしから「うらのある鏡」って 言われてたのよ。"],
        ["じじ", "ダンススタジオに はいって「大きな鏡」を タップしてみな。うらがわに あるはずだ。"]
      ] }
  ];

  /* ---------- コレクション（ずかん用にほんからだへこうかい） ---------- */
  var SONG_TITLES = MELODY_QUIZ.map(function (q) { return q.title; })
    .concat(LYRIC_QUIZ.map(function (q) { return q.title; }));
  window.__otoCollection = {
    songs: SONG_TITLES,
    stories: episodes({ hero: "uta", joined: ["uta"], rescued: [], bossCleared: [], finalStage: 0 })
      .map(function (e) { return { id: e.id, title: e.title }; })
  };
  function grantMedal(id) {
    var st = getState();
    if ((st.medals || []).indexOf(id) !== -1) return false;
    updateState(function (x) {
      return Object.assign({}, x, { medals: (x.medals || []).concat([id]) });
    });
    return true;
  }

  /* ---------- スタイル ---------- */
  var css = [
    ".oto-bench-entry{display:flex;align-items:stretch;gap:0;width:100%;text-align:left;border:4px solid rgba(69,26,3,.75);border-radius:1.4rem;overflow:hidden;background:#fff7ed;box-shadow:0 10px 24px rgba(0,0,0,.28);cursor:pointer;padding:0;font-family:inherit}",
    ".oto-bench-entry:active{transform:scale(.985)}",
    ".oto-bench-entry img{width:34%;max-width:190px;object-fit:cover;object-position:center 32%}",
    ".oto-bench-entry .txt{flex:1;padding:.65rem .8rem;display:flex;flex-direction:column;justify-content:center;gap:.15rem}",
    ".oto-bench-entry .ttl{font-size:1.12rem;font-weight:900;color:#7c2d12}",
    ".oto-bench-entry .sub{font-size:.82rem;font-weight:800;color:#9a3412;line-height:1.45}",
    ".oto-bench-entry .badge{align-self:flex-start;background:#db2777;color:#fff;font-size:.72rem;font-weight:900;border-radius:999px;padding:.12rem .55rem}",
    "#oto-bench-overlay{position:fixed;inset:0;z-index:99990;background:#1c0a00;font-family:'Hiragino Maru Gothic ProN','M PLUS Rounded 1c','Hiragino Sans','Noto Sans JP',system-ui,sans-serif}",
    "#oto-bench-overlay .scene{position:absolute;inset:0}",
    "#oto-bench-overlay .scene img{width:100%;height:100%;object-fit:cover;object-position:center 30%;display:block}",
    "#oto-bench-overlay .scene::after{content:'';position:absolute;inset:0;background:linear-gradient(to bottom,rgba(0,0,0,.18),transparent 30%,transparent 52%,rgba(28,10,0,.55))}",
    "#oto-bench-overlay .bob{animation:oto-bench-bob 3.2s ease-in-out infinite}",
    "@keyframes oto-bench-bob{0%,100%{transform:scale(1.02) translateY(0)}50%{transform:scale(1.02) translateY(-6px)}}",
    "#oto-bench-overlay .panel{position:absolute;left:0;right:0;bottom:0;padding:.7rem .8rem calc(.8rem + max(env(safe-area-inset-bottom,0px),var(--bottom-padding,0px)));display:flex;flex-direction:column;gap:.55rem;max-width:760px;margin:0 auto}",
    "#oto-bench-overlay .dialogue{position:relative;background:rgba(255,251,235,.97);border:4px solid #451a03;border-radius:1.3rem;padding:.9rem 1rem .65rem;box-shadow:0 12px 28px rgba(0,0,0,.4);cursor:pointer;min-height:5.2rem}",
    "#oto-bench-overlay .speaker{position:absolute;top:-.95rem;left:1rem;color:#fff;font-weight:900;border-radius:999px;padding:.18rem 1rem;border:3px solid #451a03;font-size:1rem}",
    "#oto-bench-overlay .speaker.baba{background:#db2777}",
    "#oto-bench-overlay .speaker.jiji{background:#0369a1}",
    "#oto-bench-overlay .speaker.hero{background:#dc2626}",
    "#oto-bench-overlay .speaker.none{background:#92400e}",
    "#oto-bench-overlay .speaker.princess{background:#7c3aed}",
    "#oto-bench-overlay .line{font-size:1.08rem;font-weight:800;line-height:1.65;color:#292524;white-space:pre-wrap}",
    "#oto-bench-overlay .next{position:absolute;right:.9rem;bottom:.45rem;font-weight:900;color:#b45309;animation:oto-bench-blink 1s ease-in-out infinite}",
    "@keyframes oto-bench-blink{0%,100%{opacity:.25}50%{opacity:1}}",
    "#oto-bench-overlay .menu{display:grid;grid-template-columns:1fr 1fr;gap:.55rem}",
    "#oto-bench-overlay .menu button,#oto-bench-overlay .choices button,#oto-bench-overlay .wide-btn{border:3px solid #451a03;border-radius:1.1rem;padding:.58rem .45rem;font-size:.97rem;font-weight:900;cursor:pointer;box-shadow:0 5px 0 rgba(69,26,3,.85);font-family:inherit;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.35)}",
    "#oto-bench-overlay .menu button:active,#oto-bench-overlay .choices button:active,#oto-bench-overlay .wide-btn:active{transform:translateY(3px);box-shadow:0 2px 0 rgba(69,26,3,.85)}",
    "#oto-bench-overlay .menu .small{display:block;font-size:.74rem;font-weight:800;opacity:.92;margin-top:.15rem}",
    "#oto-bench-overlay .choices{display:flex;flex-direction:column;gap:.5rem}",
    "#oto-bench-overlay .choices button{background:#fff7ed;color:#7c2d12;text-shadow:none;font-size:1.08rem}",
    "#oto-bench-overlay .choices button.correct{background:#bbf7d0;border-color:#166534;color:#14532d}",
    "#oto-bench-overlay .choices button.wrong{background:#fecaca;border-color:#991b1b;color:#7f1d1d}",
    "#oto-bench-overlay .choices button:disabled{opacity:.85;cursor:default}",
    "#oto-bench-overlay .wide-btn{width:100%;background:#059669}",
    "#oto-bench-overlay .ep-list{display:flex;flex-direction:column;gap:.5rem;max-height:38dvh;overflow-y:auto;padding-right:.15rem}",
    "#oto-bench-overlay .ep-list button{text-align:left;border:3px solid #451a03;border-radius:1rem;padding:.65rem .8rem;font-weight:900;font-family:inherit;cursor:pointer;background:#fff7ed;color:#7c2d12;font-size:.98rem}",
    "#oto-bench-overlay .ep-list button.locked{background:rgba(41,37,36,.82);color:#d6d3d1;cursor:default}",
    "#oto-bench-overlay .ep-list .sub{display:block;font-size:.76rem;font-weight:800;opacity:.85;margin-top:.1rem}",
    "#oto-bench-overlay .note-float{position:absolute;font-size:1.6rem;pointer-events:none;animation:oto-bench-float 2.6s ease-in-out infinite;text-shadow:0 2px 8px rgba(0,0,0,.4)}",
    "@keyframes oto-bench-float{0%,100%{transform:translateY(0) rotate(-6deg)}50%{transform:translateY(-16px) rotate(8deg)}}",
    ".oto-plan-bench{position:absolute;z-index:30;transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center;gap:0;background:none;border:none;cursor:pointer;padding:0;font-family:inherit}",
    ".oto-plan-bench img{width:92px;height:64px;object-fit:cover;object-position:center 32%;border:3px solid rgba(69,26,3,.8);border-radius:14px;box-shadow:0 6px 14px rgba(0,0,0,.35)}",
    ".oto-plan-bench .lbl{margin-top:-10px;background:rgba(0,0,0,.65);color:#fff;font-size:11px;font-weight:900;border-radius:999px;padding:2px 9px;white-space:nowrap}",
    ".oto-plan-bench .new{position:absolute;top:-8px;right:-6px;background:#dc2626;color:#fff;font-size:10px;font-weight:900;border-radius:999px;padding:2px 7px;box-shadow:0 3px 8px rgba(0,0,0,.35)}",
    ".oto-plan-bench:active{transform:translate(-50%,-100%) scale(.95)}",
    ".oto-plan-roof{position:absolute;z-index:30;right:1%;top:30%;width:11%;min-height:34%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;background:linear-gradient(180deg,#7c3aed,#581c87);color:#fff;border:3px solid rgba(255,255,255,.75);border-radius:14px;cursor:pointer;font-family:inherit;font-weight:900;box-shadow:0 8px 18px rgba(0,0,0,.4);padding:6px 2px}",
    ".oto-plan-roof .vert{writing-mode:vertical-rl;font-size:13px;letter-spacing:.08em}",
    ".oto-plan-roof:active{transform:scale(.96)}",
    ".oto-princess-row{display:flex;justify-content:center;align-items:flex-end;gap:2px;flex-wrap:wrap}",
    ".oto-princess-row figure{margin:0;display:flex;flex-direction:column;align-items:center}",
    ".oto-princess-row img{height:86px;width:auto;filter:drop-shadow(0 6px 10px rgba(0,0,0,.45))}",
    ".oto-princess-row figcaption{background:rgba(124,58,237,.92);color:#fff;font-size:10px;font-weight:900;border-radius:999px;padding:1px 7px;margin-top:-8px;white-space:nowrap}",
    ".oto-game{display:flex;flex-direction:column;gap:.55rem;background:rgba(255,251,235,.97);border:4px solid #451a03;border-radius:1.3rem;padding:.8rem;box-shadow:0 12px 28px rgba(0,0,0,.4);max-height:62dvh;overflow-y:auto}",
    ".oto-game-head{display:flex;justify-content:space-between;align-items:center;gap:.5rem;flex-wrap:wrap}",
    ".oto-game-title{font-weight:900;color:#581c87;font-size:1.05rem}",
    ".oto-game-status{font-weight:900;color:#7c2d12;background:#ffedd5;border-radius:999px;padding:.15rem .7rem;font-size:.85rem}",
    ".oto-game-body{display:flex;flex-direction:column;gap:.55rem}",
    ".oto-game-canvas{width:100%;height:auto;border-radius:1rem;border:3px solid #451a03;touch-action:none;background:#312e81}",
    ".oto-game-row{display:flex;gap:.4rem;flex-wrap:wrap;justify-content:center}",
    ".oto-game-chip{border:3px solid #451a03;border-radius:999px;background:#fff7ed;color:#7c2d12;font-weight:900;padding:.3rem .8rem;cursor:pointer;font-family:inherit}",
    ".oto-game-chip.on{background:#7c3aed;color:#fff}",
    ".oto-game-legend{color:#fff;font-weight:900;font-size:.78rem;border-radius:999px;padding:.2rem .6rem}",
    ".oto-game-note{font-weight:800;color:#57534e;font-size:.85rem;text-align:center;line-height:1.5}",
    ".oto-escape-board{display:grid;gap:4px;background:linear-gradient(180deg,#1e1b4b,#581c87);border:4px solid #facc15;border-radius:1rem;padding:8px}",
    ".oto-escape-cell{aspect-ratio:1;background:rgba(255,255,255,.14);border-radius:.6rem;display:flex;align-items:center;justify-content:center}",
    ".oto-escape-note{width:92%;height:92%;border:3px solid #fff;border-radius:50%;color:#fff;font-weight:900;font-size:1rem;cursor:pointer;font-family:inherit;box-shadow:0 4px 10px rgba(0,0,0,.4)}",
    ".oto-escape-note.shake{animation:oto-shake .4s ease-in-out}",
    "@keyframes oto-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}",
    ".oto-match-board{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;background:linear-gradient(180deg,#fdf4ff,#fae8ff);border:4px solid #d946ef;border-radius:1rem;padding:8px}",
    ".oto-match-note{aspect-ratio:1;border:3px solid rgba(255,255,255,.9);border-radius:.8rem;color:#fff;font-weight:900;font-size:1.35rem;cursor:pointer;font-family:inherit;box-shadow:0 4px 8px rgba(0,0,0,.25)}",
    ".oto-match-note.sel{outline:4px solid #451a03;transform:scale(1.08)}",
    ".oto-match-note.clear{filter:brightness(1.7);transform:scale(1.18)}",
    ".oto-monster-stage{position:relative;height:340px;overflow:hidden;border-radius:1rem;border:4px solid #451a03;background:radial-gradient(ellipse at 50% 38%,#fde68a 0,#7c3aed 42%,#1e1b4b 78%);touch-action:manipulation}",
    ".oto-monster{position:absolute;width:64px;height:64px;border:4px solid #fff;border-radius:50% 50% 46% 46%;color:#fff;font-size:34px;font-weight:900;cursor:pointer;font-family:inherit;box-shadow:0 10px 22px rgba(0,0,0,.45);padding:0}",
    ".oto-ammo-item{position:absolute;z-index:30;width:52px;height:52px;border:3px solid #facc15;border-radius:50%;background:rgba(69,26,3,.75);font-size:26px;cursor:pointer;transform:translate(-50%,-50%);padding:0}",
    "@media (prefers-reduced-motion:reduce){#oto-bench-overlay .bob,#oto-bench-overlay .note-float,#oto-bench-overlay .next,.oto-escape-note.shake{animation:none}}"
  ].join("\n");
  var styleEl = document.createElement("style");
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  /* ---------- オーバーレイUI ---------- */
  var overlay = null;
  var sceneImg = null, speakerEl = null, lineEl = null, nextEl = null, actionEl = null;
  var dialogueQueue = [], dialogueDone = null;

  function el(tag, className, text) {
    var e = document.createElement(tag);
    if (className) e.className = className;
    if (text != null) e.textContent = text;
    return e;
  }
  function setScene(kind) {
    if (sceneImg) sceneImg.src = imgSrc(sceneFile(kind));
  }
  function showLine(who, text) {
    var s = getState();
    var label = who === "hero" ? heroInfo(s).short : who;
    speakerEl.textContent = label || "こうていのベンチ";
    speakerEl.className = "speaker " + (who === "ばば" ? "baba" : who === "じじ" ? "jiji" : who === "hero" ? "hero" : (who && who.indexOf("プリンセス") !== -1) ? "princess" : "none");
    lineEl.textContent = text;
  }
  function playDialogue(lines, scene, done) {
    setScene(scene || "bench");
    dialogueQueue = lines.slice();
    dialogueDone = done || null;
    actionEl.innerHTML = "";
    advanceDialogue();
  }
  function advanceDialogue() {
    if (!dialogueQueue.length) {
      nextEl.style.display = "none";
      var done = dialogueDone; dialogueDone = null;
      if (done) done();
      return;
    }
    var line = dialogueQueue.shift();
    showLine(line[0], line[1]);
    nextEl.style.display = dialogueQueue.length || dialogueDone ? "" : "none";
    nextEl.textContent = dialogueQueue.length ? "▼ タップ" : "▼";
  }

  /* クリアあと、ベンチに来たときの「うたまもり」さいしゅうけいたいのばめん。
     いしょうがもどるくだり自体はエンディング(ピアノのほし印→おとがもどる→
     うたまもり登場→みんなでピアノをかこんで演奏)で見せきるので、ここは
     そのあとのベンチでの再会として話す。エンディング直後に自動では開かない
     (さいごのクライマックスはピアノをかこむみんなの演奏で締める)。 */
  var finalFormManual = false;
  function playFinalForm(s) {
    var hero = callHero(s || getState());
    playDialogue([
      ["ばば", hero + "！ ピアノをかこんでみんなでうたったあの日から、わたしたちはこの『うたまもり』のいしょうのままなのよ"],
      ["じじ", "さいごのフレーズが戻って、おとに呼ばれていしょうもかえってきた。あの演奏は、わかいころを思い出すいいうただったな"],
      ["ばば", "おかあさんたちがちいさいころ、わたしたちはがくえんのうたを見まもる『うたまもり』だったの。バッハこうちょうに閉じ込められて眠っていたいしょうが、みんなのおかげで目覚めたのよ"]
    ], "final", function () {
      playChime(true);
      playDialogue([
        ["じじ", "ばばはうたのほん、わしはおんぷの杖。これが、ぜんぶクリアした証しのさいしゅうけいたいだ"],
        ["ばば", "にあってるかしら？ これからはこのすがたで、ベンチからみんなのうたを見まもるわね"]
      ], "final", function () {
        playDialogue([
          ["じじ", "おやつも、うたクイズも、むかしばなしもいままで通りだ。さあ、ベンチの小さなおんがく会を始めよう"],
          ["ばば", "うたいたくなったら、いつでもおいで。さいしゅうけいたいのばばとじじが待ってるわよ♪"]
        ], "finalBench", function () { showMenu(); });
      });
    });
  }

  function menuButton(label, sub, color, onClick) {
    var b = el("button", "", label);
    b.type = "button";
    b.style.background = color;
    if (sub) b.appendChild(el("span", "small", sub));
    b.addEventListener("click", function (ev) { ev.stopPropagation(); ensureAudio(); onClick(); });
    return b;
  }

  function showMenu(greeting) {
    var s = getState();
    var bench = benchOf(s);
    var eps = episodes(s);
    var unread = eps.filter(function (e) { return e.unlock && (bench.readEpisodes || []).indexOf(e.id) === -1; }).length;
    setScene("bench");
    showLine(greeting ? greeting[0] : "ばば",
      greeting ? greeting[1] : callHero(s) + "、よく来たね。ベンチで ひとやすみ していきなさい。");
    nextEl.style.display = "none";
    actionEl.innerHTML = "";
    var menu = el("div", "menu");
    var cards = bench.songCards || [];
    var readCount = (bench.readEpisodes || []).length;
    var chestCount = (s.chests || []).length;
    menu.appendChild(menuButton("♪ むかしのうたクイズ", "うたカード " + cards.length + "/" + SONG_TITLES.length + "・せいかいで カードGET！", "#db2777", startQuiz));
    menu.appendChild(menuButton("🍙 おやつをもらう", "みんなのHPが +15 かい復するよ", "#ea580c", giveSnack));
    menu.appendChild(menuButton("🌸 むかしばなしをきく", unread ? "あたらしいはなしが " + unread + "つ あるよ！（スタンプ " + readCount + "/" + eps.length + "）" : "スタンプ " + readCount + "/" + eps.length + "・バッハこうちょうと おかあさんのはなし", "#7c3aed", showEpisodes));
    menu.appendChild(menuButton("🗺 たからさがしのヒント", "たからもの " + chestCount + "/" + CHESTS.length + "・おもいでヒント", "#0284c7", giveHint));
    actionEl.appendChild(menu);
    if (rooftopOpen(s)) {
      var roof = menuButton("🪜 かいだんを のぼって おくじょうへ", "プリンセスたちが あつまっているよ", "#7c3aed", function () { showRooftop(); });
      roof.className = "wide-btn";
      actionEl.appendChild(roof);
    }
    var back = menuButton("← がくえんに もどる", "", "#57534e", closeOverlay);
    back.className = "wide-btn";
    actionEl.appendChild(back);
  }

  /* ---------- 1) クイズ ---------- */
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function startQuiz() {
    var haveCards = benchOf(getState()).songCards || [];
    function pick(list, n) {
      var un = shuffle(list.filter(function (q) { return haveCards.indexOf(q.title) === -1; }));
      var got = shuffle(list.filter(function (q) { return haveCards.indexOf(q.title) !== -1; }));
      return un.concat(got).slice(0, n);
    }
    var melody = pick(MELODY_QUIZ, 3).map(function (q) { return { kind: "melody", data: q }; });
    var lyric = pick(LYRIC_QUIZ, 2).map(function (q) { return { kind: "lyric", data: q }; });
    var questions = shuffle(melody.concat(lyric));
    var idx = 0, correct = 0;
    playDialogue([
      ["じじ", "よし、ハーモニカで むかしのうたを ふくぞ。なにのうたか 当ててみな。"],
      ["ばば", "かし（かし）のもんだいも あるわよ。ぜんぶで 5もん。がんばってね！"]
    ], "bench", ask);

    function ask() {
      if (idx >= questions.length) return finish();
      var q = questions[idx];
      setScene("bench");
      actionEl.innerHTML = "";
      var choices = el("div", "choices");
      var answered = false;
      function choose(choice, btn) {
        if (answered) return;
        answered = true;
        var answer = q.kind === "melody" ? q.data.title : q.data.answer;
        var ok = choice === answer;
        var newCard = false;
        if (ok) {
          correct++;
          var cardsNow = (benchOf(getState()).songCards || []).slice();
          if (cardsNow.indexOf(q.data.title) === -1) {
            cardsNow.push(q.data.title);
            patchBench({ songCards: cardsNow });
            newCard = true;
          }
        }
        playChime(ok);
        Array.prototype.forEach.call(choices.children, function (b) {
          b.disabled = true;
          if (b.textContent === answer) b.classList.add("correct");
          else if (b === btn) b.classList.add("wrong");
        });
        setScene(ok ? "happy" : "bench");
        showLine(ok ? "ばば" : "じじ",
          (ok ? "せいかい！「" + answer + "」よ。\n" : "ざんねん、せいかいは「" + answer + "」だ。\n") + q.data.comment +
          (newCard ? "\n🎴 うたカード「" + q.data.title + "」を てにいれた！（" + (benchOf(getState()).songCards || []).length + "/" + SONG_TITLES.length + "）" : ""));
        nextEl.style.display = "none";
        var next = menuButton(idx + 1 < questions.length ? "つぎのもんだいへ ▶" : "けっかをみる ▶", "", "#059669", function () { idx++; ask(); });
        next.className = "wide-btn";
        actionEl.appendChild(next);
      }
      if (q.kind === "melody") {
        showLine("じじ", "（" + (idx + 1) + "もんめ）このメロディーは なにのうたかな？");
        var play = menuButton("▶ ハーモニカをきく", "なにかいでも 聞けるよ", "#0284c7", function () { playMelody(q.data.notes); });
        play.className = "wide-btn";
        actionEl.appendChild(play);
        setTimeout(function () { playMelody(q.data.notes); }, 350);
      } else {
        showLine("ばば", "（" + (idx + 1) + "もんめ）" + q.data.q);
      }
      shuffle(q.data.choices).forEach(function (choice) {
        var b = el("button", "", choice);
        b.type = "button";
        b.addEventListener("click", function (ev) { ev.stopPropagation(); choose(choice, b); });
        choices.appendChild(b);
      });
      actionEl.appendChild(choices);
      nextEl.style.display = "none";
    }
    function finish() {
      var s = getState();
      var bench = benchOf(s);
      var firstToday = bench.quizCoinDate !== todayKey();
      var coins = firstToday ? correct * 2 + (correct === 5 ? 2 : 0) : 0;
      var best = Math.max(bench.quizBest || 0, correct);
      patchBench({ quizBest: best, quizCoinDate: todayKey() });
      if (coins > 0) {
        updateState(function (st) { return Object.assign({}, st, { coins: (st.coins || 0) + coins }); });
      }
      var praise = correct === 5 ? "ぜんもんせいかい！ むかしのうたはかせ（はかせ）だな！"
        : correct >= 3 ? "よくしってるねえ。おかあさんも うたが じょうずだったのよ。"
        : "むかしのうたは、きくほど おぼえるものよ。また 遊びにきてね。";
      var cardTotal = (benchOf(getState()).songCards || []).length;
      var cardComplete = cardTotal >= SONG_TITLES.length && grantMedal("song-cards");
      playDialogue([
        ["ばば", "けっかは 5もんなか " + correct + "もんせいかい！" + praise + (cardComplete ? "\n🎉 うたカードが ぜんぶ そろった！ コンプリートメダルを あげるね！" : cardTotal >= SONG_TITLES.length - 3 && cardTotal < SONG_TITLES.length ? "\nうたカードは あと " + (SONG_TITLES.length - cardTotal) + "まい！ もうすこしよ。" : "")],
        ["じじ", coins > 0 ? "ごほうびに コインを " + coins + "まい やろう。（いま " + ((s.coins || 0) + coins) + "コイン）"
          : "きょうのコインは もう渡したから、またあしたな。れんしゅうは なにかいでも していいぞ。"]
      ], correct >= 3 ? "happy" : "bench", function () { showMenu(); });
    }
  }

  /* ---------- 2) おやつ（ほん編とういつ: みんなHP+15とすこしだけかい復、ぜんいん満タンならおにぎり+1、1日1かい・ベータはむせいげん） ---------- */
  function giveSnack() {
    var s = getState();
    var bench = benchOf(s);
    var joined = s.joined && s.joined.length ? s.joined : ["uta"];
    var hpMax = 100;
    var allFull = joined.every(function (id) { return (s.hp && s.hp[id] != null ? s.hp[id] : hpMax) >= hpMax; });
    var beta = !!(s.settings && s.settings.beta);
    if (bench.snackDate === todayKey() && !beta) {
      playDialogue([
        ["ばば", "おやつは きょうのぶんは もう あげたね。また あした おいで。むかしはなしは きいていってね。"],
        ["じじ", "HPが あしりないときは、ばいてんの食べ物や ほけんしつも つかうんだぞ。"]
      ], "bench", function () { showMenu(); });
      return;
    }
    var heal = 15;
    updateState(function (st) {
      var hp = Object.assign({}, st.hp || {});
      (st.joined || []).forEach(function (id) {
        hp[id] = Math.min(hpMax, (hp[id] != null ? hp[id] : hpMax) + heal);
      });
      var foods = Object.assign({}, st.foods || {});
      if (allFull) foods.onigiri = (foods.onigiri || 0) + 1;
      var bench2 = Object.assign({}, st.bench || {}, { snackDate: todayKey() });
      return Object.assign({}, st, { hp: hp, foods: foods, bench: bench2 });
    });
    playDialogue([
      ["ばば", allFull ? "みんな げんきいっぱいだね。おにぎりを 1つ もっていきなさい。" : "はい、おやつだよ。みんな HP +" + heal + " かい復したね。"],
      ["じじ", "よく噛（か）んで たべるんだ。" + callHero(s) + "、いってらっしゃい。"]
    ], "happy", function () { showMenu(); });
  }

  /* ---------- 2) むかしばなし ---------- */
  function showEpisodes() {
    var s = getState();
    var bench = benchOf(s);
    var read = bench.readEpisodes || [];
    setScene("story");
    showLine("ばば", "どのはなしを ききたい？ ぼうけんが すすむほど、あたらしいはなしが 聞けるようになるのよ。");
    nextEl.style.display = "none";
    actionEl.innerHTML = "";
    var list = el("div", "ep-list");
    episodes(s).forEach(function (ep, i) {
      var b = el("button", ep.unlock ? "" : "locked");
      b.type = "button";
      var mark = !ep.unlock ? "🔒 " : read.indexOf(ep.id) !== -1 ? "✓ " : "🌸 ";
      b.appendChild(document.createTextNode(mark + "第" + (i + 1) + "はなし「" + ep.title + "」"));
      b.appendChild(el("span", "sub", ep.unlock ? (read.indexOf(ep.id) !== -1 ? "もういちど 聞けるよ" : "あたらしいはなし！") : ep.unlockText));
      if (ep.unlock) {
        b.addEventListener("click", function (ev) {
          ev.stopPropagation();
          var readNow = (benchOf(getState()).readEpisodes || []).slice();
          if (readNow.indexOf(ep.id) === -1) readNow.push(ep.id);
          patchBench({ readEpisodes: readNow });
          var lines = ep.lines.slice();
          if (readNow.length >= episodes(getState()).length && grantMedal("story-stamps")) {
            lines.push(["ばば", "🎉 むかしばなしが ぜんぶ そろったね！ スタンプ コンプリート！ メダルを あげるよ。"]);
            lines.push(["じじ", "ぜんぶ きいてくれて ありがとう。あとは みんなのうたで、さいごのフレーズを おもいだすだけだ。"]);
          }
          playDialogue(lines, "story", function () { showMenu(); });
        });
      }
      list.appendChild(b);
    });
    actionEl.appendChild(list);
    var back = menuButton("← ベンチに もどる", "", "#57534e", function () { showMenu(); });
    back.className = "wide-btn";
    actionEl.appendChild(back);
  }

  /* ---------- 3) たからさがしのヒント ---------- */
  function giveHint() {
    var s = getState();
    var bench = benchOf(s);
    var found = s.chests || [];
    var clearedCount = (s.bossCleared || []).length;
    var chest = null;
    var lockedLeft = false;
    for (var i = 0; i < CHESTS.length; i++) {
      if (found.indexOf(CHESTS[i].id) !== -1) continue;
      if (clearedCount >= (CHESTS[i].minCleared || 0)) { chest = CHESTS[i]; break; }
      lockedLeft = true;
    }
    if (!chest && lockedLeft) {
      playDialogue([
        ["じじ", "のこりの たからものは、まだ ひらいていないへやに あるみたいだ。"],
        ["ばば", "ぼうけんが すすんで へやが 開いたら、また ききにきてね。たからものは " + found.length + "/" + CHESTS.length + " あつまってるわよ。"]
      ], "bench", function () { showMenu(); });
      return;
    }
    if (!chest) {
      playDialogue([
        ["じじ", "たからばこは ぜんぶ 見つけたんだってな。たいしたもんだ！"],
        ["ばば", "おかあさんも たから探しが 大すきだったのよ。" + callHero(s) + "は にてるわね。"]
      ], "happy", function () { showMenu(); });
      return;
    }
    var counts = Object.assign({}, bench.hintCounts || {});
    var level = Math.min(counts[chest.id] || 0, chest.hints.length - 1);
    counts[chest.id] = (counts[chest.id] || 0) + 1;
    patchBench({ hintCounts: counts });
    /* ヒントを受けたたからばこだけ、へやのいちばんしたにばしょがせっちされる（ぜんぶやきょうつう） */
    updateState(function (st) {
      var hints = (st.chestHints || []).slice();
      if (hints.indexOf(chest.id) === -1) hints.push(chest.id);
      return Object.assign({}, st, { chestHints: hints });
    });
    var lines = [chest.hints[level]];
    if (level < chest.hints.length - 1) {
      lines.push(["ばば", "見つからなかったら、また ききにきてね。もっと 詳（くわ）しく おしえてあげる。"]);
    } else {
      lines.push(["じじ", "とおるくんのヒントと 合わせれば、きっと みつかるぞ。"]);
    }
    playDialogue(lines, "bench", function () { showMenu(); });
  }


  /* ---------- おくじょうの あそび（コインも メダルも なし） ---------- */
  var PRINCESS_IMG = {
    yuki: "yuki-wak57jdm.webp", maya: "maya-rypam7ce.webp", sanae: "sanae-1b2zj982.webp",
    kaori: "kaori-za7pt2p5.webp", saki: "saki-caz83eh2.webp", kita: "kita-w6hk39d0.webp"
  };
  var gameTimers = [], gameRaf = 0, gameCleanup = null;
  function clearGame() {
    gameTimers.forEach(function (id) { clearTimeout(id); clearInterval(id); });
    gameTimers = [];
    if (gameRaf) cancelAnimationFrame(gameRaf);
    gameRaf = 0;
    if (gameCleanup) { try { gameCleanup(); } catch (e) {} gameCleanup = null; }
  }
  function gameLater(fn, ms) { gameTimers.push(setTimeout(fn, ms)); }
  function gamePanel(title, instruction) {
    clearGame();
    setScene("rooftop");
    showLine("ユキプリンセス", instruction);
    nextEl.style.display = "none";
    actionEl.innerHTML = "";
    var wrap = el("div", "oto-game");
    var head = el("div", "oto-game-head");
    head.appendChild(el("span", "oto-game-title", title));
    var status = el("span", "oto-game-status", "");
    head.appendChild(status);
    wrap.appendChild(head);
    var body = el("div", "oto-game-body");
    wrap.appendChild(body);
    var back = menuButton("← おくじょうメニューへ", "", "#57534e", function () { clearGame(); showRooftop(); });
    back.className = "wide-btn";
    wrap.appendChild(back);
    actionEl.appendChild(wrap);
    return { wrap: wrap, body: body, status: status };
  }
  function gameButton(label, color, onClick) {
    var b = menuButton(label, "", color, onClick);
    b.className = "wide-btn";
    return b;
  }

  /* 1) おんぷオブジェくずし: ボールを ねらって なげて、つみあがった おんぷを ぜんぶ くずす */
  function roofBlockGame(stage) {
    stage = stage || 1;
    var conf = [
      null,
      { cols: 4, rows: 3, hp: 1, balls: 5 },
      { cols: 5, rows: 3, hp: 1, balls: 6 },
      { cols: 5, rows: 4, hp: 1, balls: 7 },
      { cols: 6, rows: 4, hp: 2, balls: 8 },
      { cols: 6, rows: 5, hp: 2, balls: 9 },
      { cols: 7, rows: 5, hp: 2, balls: 10 },
      { cols: 7, rows: 6, hp: 3, balls: 12 },
      { cols: 8, rows: 6, hp: 3, balls: 14 }
    ][stage];
    var ui = gamePanel("🎯 おんぷオブジェくずし ステージ" + stage,
      "ゆびで ひっぱって ねらって、はなすと ボールが とぶよ。おんぷの ブロックを ぜんぶ くずしてね！");
    var canvas = document.createElement("canvas");
    canvas.width = 360; canvas.height = 330;
    canvas.className = "oto-game-canvas";
    canvas.setAttribute("aria-label", "おんぷブロックを くずす ゲーム");
    ui.body.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    var colors = ["#f43f5e", "#f59e0b", "#22c55e", "#0ea5e9", "#8b5cf6", "#ec4899"];
    var glyphs = ["♪", "♩", "♬", "♫"];
    var bw = Math.min(52, 320 / conf.cols), bh = 34;
    var blocks = [];
    for (var r0 = 0; r0 < conf.rows; r0++) for (var c0 = 0; c0 < conf.cols; c0++) {
      if (stage >= 3 && (r0 + c0) % 7 === 3) continue;
      blocks.push({
        x: 180 - conf.cols * bw / 2 + c0 * bw + 2, y: 26 + r0 * (bh + 4),
        w: bw - 4, h: bh, hp: conf.hp, maxHp: conf.hp,
        color: colors[(r0 + c0) % colors.length], glyph: glyphs[(r0 * 2 + c0) % glyphs.length]
      });
    }
    var ballsLeft = conf.balls, ball = null, aim = null, finished = false;
    var origin = { x: 180, y: 302 };
    function status() {
      ui.status.textContent = "ボール のこり " + ballsLeft + "こ ・ ブロック " + blocks.length + "こ";
    }
    function draw() {
      ctx.clearRect(0, 0, 360, 330);
      var grad = ctx.createLinearGradient(0, 0, 0, 330);
      grad.addColorStop(0, "#312e81"); grad.addColorStop(0.65, "#7c3aed"); grad.addColorStop(1, "#f59e0b");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, 360, 330);
      ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 1;
      for (var i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(0, 40 + i * 14); ctx.lineTo(360, 40 + i * 14); ctx.stroke(); }
      ctx.fillStyle = "#451a03"; ctx.fillRect(0, 312, 360, 18);
      blocks.forEach(function (b) {
        ctx.fillStyle = b.color;
        ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 2;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(b.x, b.y, b.w, b.h, 8); else ctx.rect(b.x, b.y, b.w, b.h);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ffffff"; ctx.font = "900 20px sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(b.glyph, b.x + b.w / 2, b.y + b.h / 2 + 1);
        if (b.maxHp > 1) {
          ctx.font = "900 11px sans-serif";
          ctx.fillText("♥".repeat(b.hp), b.x + b.w / 2, b.y + b.h - 7);
        }
      });
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(origin.x, origin.y, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#e11d48"; ctx.font = "900 16px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("♪", origin.x, origin.y + 1);
      if (aim && !ball) {
        ctx.strokeStyle = "#fde68a"; ctx.lineWidth = 3; ctx.setLineDash([6, 6]);
        ctx.beginPath(); ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(origin.x + aim.vx * 9, origin.y + aim.vy * 9); ctx.stroke();
        ctx.setLineDash([]);
      }
      if (ball) {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(ball.x, ball.y, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#7c3aed"; ctx.font = "900 15px sans-serif";
        ctx.fillText("♪", ball.x, ball.y + 1);
      }
    }
    function endCheck() {
      status();
      if (finished) return;
      if (!blocks.length) {
        finished = true; playChime(true);
        showLine("ユキプリンセス", "ぜんぶ くずれた！ ステージ" + stage + " クリア！");
        if (stage < 8) ui.body.appendChild(gameButton("つぎの ステージへ ▶", "#059669", function () { roofBlockGame(stage + 1); }));
        else ui.body.appendChild(gameButton("さいしょから あそぶ", "#059669", function () { roofBlockGame(1); }));
      } else if (ballsLeft <= 0 && !ball) {
        finished = true; playChime(false);
        showLine("ユキプリンセス", "ボールが なくなっちゃった。もういちど チャレンジしてみてね。");
        ui.body.appendChild(gameButton("もういちど ステージ" + stage, "#db2777", function () { roofBlockGame(stage); }));
      }
    }
    function step() {
      if (!ball) { draw(); return; }
      ball.vy += 0.32;
      ball.x += ball.vx; ball.y += ball.vy;
      if (ball.x < 13) { ball.x = 13; ball.vx = Math.abs(ball.vx) * 0.82; }
      if (ball.x > 347) { ball.x = 347; ball.vx = -Math.abs(ball.vx) * 0.82; }
      if (ball.y < 13) { ball.y = 13; ball.vy = Math.abs(ball.vy) * 0.82; }
      for (var i = blocks.length - 1; i >= 0; i--) {
        var b = blocks[i];
        var cx = Math.max(b.x, Math.min(ball.x, b.x + b.w));
        var cy = Math.max(b.y, Math.min(ball.y, b.y + b.h));
        if ((ball.x - cx) * (ball.x - cx) + (ball.y - cy) * (ball.y - cy) < 144) {
          b.hp -= 1;
          playNote(64 + (stage * 2) + (b.maxHp - b.hp) * 4, 0, 0.25);
          if (b.hp <= 0) blocks.splice(i, 1);
          if (Math.abs(ball.x - cx) > Math.abs(ball.y - cy)) ball.vx = -ball.vx * 0.85;
          else ball.vy = -ball.vy * 0.85;
          ball.x += ball.vx * 1.5; ball.y += ball.vy * 1.5;
          break;
        }
      }
      draw(); status();
      if (ball.y > 345 || (Math.abs(ball.vx) < 0.4 && Math.abs(ball.vy) < 0.4 && ball.y > 290)) {
        ball = null; draw(); endCheck(); return;
      }
      gameRaf = requestAnimationFrame(step);
    }
    function posOf(ev) {
      var rect = canvas.getBoundingClientRect();
      return { x: (ev.clientX - rect.left) * 360 / rect.width, y: (ev.clientY - rect.top) * 330 / rect.height };
    }
    canvas.addEventListener("pointerdown", function (ev) {
      if (ball || finished || ballsLeft <= 0) return;
      ev.preventDefault();
      canvas.setPointerCapture(ev.pointerId);
      var p0 = posOf(ev);
      aim = { vx: (origin.x - p0.x) / 9, vy: (origin.y - p0.y) / 9 };
      draw();
    });
    canvas.addEventListener("pointermove", function (ev) {
      if (!aim || ball) return;
      var p0 = posOf(ev);
      aim = { vx: Math.max(-11, Math.min(11, (origin.x - p0.x) / 9)), vy: Math.max(-13, Math.min(4, (origin.y - p0.y) / 9)) };
      draw();
    });
    canvas.addEventListener("pointerup", function () {
      if (!aim || ball || finished) return;
      if (aim.vy > -2.5) aim.vy = -2.5;
      ball = { x: origin.x, y: origin.y, vx: aim.vx, vy: aim.vy };
      aim = null; ballsLeft -= 1;
      playNote(72, 0, 0.2);
      status();
      gameRaf = requestAnimationFrame(step);
    });
    var stageRow = el("div", "oto-game-row");
    for (var s0 = 1; s0 <= 8; s0++) (function (s0) {
      var b = el("button", "oto-game-chip" + (s0 === stage ? " on" : ""), String(s0));
      b.type = "button";
      b.addEventListener("click", function () { roofBlockGame(s0); });
      stageRow.appendChild(b);
    })(s0);
    ui.body.appendChild(stageRow);
    status(); draw();
  }

  /* 2) おんぷ だっしゅつパズル: いろで むきが きまった おんぷを、でぐちから じゅんばんに にがす */
  function roofEscapeGame(level) {
    level = level || 1;
    var DIRS = {
      R: { dx: 1, dy: 0, arrow: "→", color: "#f43f5e", name: "あかは みぎ" },
      L: { dx: -1, dy: 0, arrow: "←", color: "#0ea5e9", name: "あおは ひだり" },
      U: { dx: 0, dy: -1, arrow: "↑", color: "#22c55e", name: "みどりは うえ" },
      D: { dx: 0, dy: 1, arrow: "↓", color: "#f59e0b", name: "きいろは した" }
    };
    var LEVELS = [
      null,
      { size: 5, exits: [{ x: 5, y: 2, dir: "R" }, { x: 2, y: -1, dir: "U" }],
        notes: [[4,2,"R"],[3,2,"R"],[2,2,"U"],[2,1,"U"],[2,0,"U"]] },
      { size: 6, exits: [{ x: 6, y: 2, dir: "R" }, { x: 4, y: 6, dir: "D" }],
        notes: [[5,2,"R"],[4,2,"D"],[4,3,"D"],[4,4,"D"],[3,2,"R"],[2,2,"R"]] },
      { size: 6, exits: [{ x: -1, y: 3, dir: "L" }, { x: 2, y: -1, dir: "U" }],
        notes: [[0,3,"L"],[1,3,"L"],[2,3,"U"],[2,2,"U"],[2,1,"U"],[2,0,"U"],[3,3,"L"],[4,3,"L"]] },
      { size: 6, exits: [{ x: 6, y: 1, dir: "R" }, { x: 1, y: 6, dir: "D" }, { x: -1, y: 4, dir: "L" }],
        notes: [[5,1,"R"],[4,1,"R"],[1,1,"D"],[1,2,"D"],[1,3,"D"],[1,4,"L"],[0,4,"L"],[2,4,"L"],[3,4,"L"]] },
      { size: 7, exits: [{ x: 7, y: 3, dir: "R" }, { x: 3, y: -1, dir: "U" }, { x: 5, y: 7, dir: "D" }],
        notes: [[6,3,"R"],[5,3,"D"],[5,4,"D"],[5,5,"D"],[4,3,"R"],[3,3,"U"],[3,2,"U"],[3,1,"U"],[3,0,"U"],[2,3,"R"],[1,3,"R"]] }
    ];
    var conf = LEVELS[level];
    var ui = gamePanel("🧩 おんぷ だっしゅつパズル レベル" + level,
      "いろで むきが きまっているよ。でぐちに ちかい おんぷから、じゅんばんに タップして にがしてね。");
    var legend = el("div", "oto-game-row");
    Object.keys(DIRS).forEach(function (k) {
      var chip = el("span", "oto-game-legend", DIRS[k].arrow + " " + DIRS[k].name);
      chip.style.background = DIRS[k].color;
      legend.appendChild(chip);
    });
    ui.body.appendChild(legend);
    var notes = conf.notes.map(function (n, i) { return { id: i, x: n[0], y: n[1], dir: n[2], out: false }; });
    var board = el("div", "oto-escape-board");
    board.style.gridTemplateColumns = "repeat(" + conf.size + ", 1fr)";
    ui.body.appendChild(board);
    function exitAt(x, y, dir) {
      return conf.exits.some(function (e) { return e.x === x && e.y === y && e.dir === dir; });
    }
    function status() {
      var left = notes.filter(function (n) { return !n.out; }).length;
      ui.status.textContent = "のこり " + left + "こ";
    }
    function render(shakeId) {
      board.innerHTML = "";
      for (var y = 0; y < conf.size; y++) for (var x = 0; x < conf.size; x++) {
        var cell = el("div", "oto-escape-cell");
        var note = notes.find(function (n) { return !n.out && n.x === x && n.y === y; });
        if (note) {
          var b = el("button", "oto-escape-note" + (note.id === shakeId ? " shake" : ""), "♪" + DIRS[note.dir].arrow);
          b.type = "button";
          b.style.background = DIRS[note.dir].color;
          b.setAttribute("aria-label", DIRS[note.dir].name + "の おんぷ");
          (function (note) { b.addEventListener("click", function () { tapNote(note); }); })(note);
          cell.appendChild(b);
        }
        board.appendChild(cell);
      }
      status();
    }
    function tapNote(note) {
      var d = DIRS[note.dir];
      var x = note.x, y = note.y;
      while (true) {
        x += d.dx; y += d.dy;
        if (exitAt(x, y, note.dir)) {
          note.out = true;
          playNote(72 + notes.filter(function (n) { return n.out; }).length * 2, 0, 0.3);
          render(-1);
          if (notes.every(function (n) { return n.out; })) {
            playChime(true);
            showLine("ユキプリンセス", "ぜんぶ にげられた！ レベル" + level + " クリア！");
            if (level < 5) ui.body.appendChild(gameButton("つぎの レベルへ ▶", "#059669", function () { roofEscapeGame(level + 1); }));
            else ui.body.appendChild(gameButton("さいしょから あそぶ", "#059669", function () { roofEscapeGame(1); }));
          }
          return;
        }
        if (x < 0 || y < 0 || x >= conf.size || y >= conf.size) break;
        if (notes.some(function (n) { return !n.out && n.x === x && n.y === y; })) break;
      }
      playChime(false);
      showLine("ユキプリンセス", "その おんぷは、まえの おんぷに ひっかかってるよ。でぐちに ちかい ほうから にがしてね。");
      render(note.id);
    }
    var exitNote = el("p", "oto-game-note",
      "でぐちは " + conf.exits.map(function (e) {
        return e.dir === "R" ? "みぎの まんなか" : e.dir === "L" ? "ひだりの まんなか" : e.dir === "U" ? "うえ" : "した";
      }).join("・") + " の ひかっている ほうだよ。やじるしの むきに でぐちが ある おんぷだけ にげられるよ。");
    ui.body.appendChild(exitNote);
    var lvRow = el("div", "oto-game-row");
    for (var l0 = 1; l0 <= 5; l0++) (function (l0) {
      var b = el("button", "oto-game-chip" + (l0 === level ? " on" : ""), String(l0));
      b.type = "button";
      b.addEventListener("click", function () { roofEscapeGame(l0); });
      lvRow.appendChild(b);
    })(l0);
    ui.body.appendChild(lvRow);
    render(-1);
  }

  /* 3) おんぷ あつめて けすパズル: となりと いれかえて 3つ そろえると おとが なって きえる */
  function roofMatchGame() {
    var ui = gamePanel("✨ おんぷ あつめて けすパズル",
      "となりどうしの おんぷを タップで いれかえて、おなじ いろ・かたちを 3つ そろえると、おとが なって きえるよ。20てで 30こ あつめよう！");
    var KINDS = [
      { glyph: "♪", color: "#f43f5e", midi: 60 }, { glyph: "♩", color: "#f59e0b", midi: 62 },
      { glyph: "♬", color: "#22c55e", midi: 64 }, { glyph: "♫", color: "#0ea5e9", midi: 65 },
      { glyph: "𝄞", color: "#8b5cf6", midi: 67 }
    ];
    var SIZE = 6, board = [], selected = -1, moves = 20, collected = 0, busy = false, finished = false;
    function rnd() { return Math.floor(Math.random() * KINDS.length); }
    function hasMatch(b) {
      for (var y = 0; y < SIZE; y++) for (var x = 0; x < SIZE; x++) {
        var v = b[y * SIZE + x];
        if (x + 2 < SIZE && b[y * SIZE + x + 1] === v && b[y * SIZE + x + 2] === v) return true;
        if (y + 2 < SIZE && b[(y + 1) * SIZE + x] === v && b[(y + 2) * SIZE + x] === v) return true;
      }
      return false;
    }
    do { board = Array.from({ length: SIZE * SIZE }, rnd); } while (hasMatch(board));
    var grid = el("div", "oto-match-board");
    ui.body.appendChild(grid);
    function status() { ui.status.textContent = "のこり " + moves + "て ・ あつめた " + collected + "/30こ"; }
    function render(clearSet) {
      grid.innerHTML = "";
      board.forEach(function (v, i) {
        var b = el("button", "oto-match-note" + (i === selected ? " sel" : "") + (clearSet && clearSet.has(i) ? " clear" : ""), KINDS[v].glyph);
        b.type = "button";
        b.style.background = KINDS[v].color;
        b.setAttribute("aria-label", "おんぷ " + (i + 1));
        b.addEventListener("click", function () { tapCell(i); });
        grid.appendChild(b);
      });
      status();
    }
    function findMatches() {
      var set = new Set();
      for (var y = 0; y < SIZE; y++) for (var x = 0; x < SIZE; x++) {
        var v = board[y * SIZE + x];
        if (x + 2 < SIZE && board[y * SIZE + x + 1] === v && board[y * SIZE + x + 2] === v) {
          set.add(y * SIZE + x); set.add(y * SIZE + x + 1); set.add(y * SIZE + x + 2);
        }
        if (y + 2 < SIZE && board[(y + 1) * SIZE + x] === v && board[(y + 2) * SIZE + x] === v) {
          set.add(y * SIZE + x); set.add((y + 1) * SIZE + x); set.add((y + 2) * SIZE + x);
        }
      }
      return set;
    }
    function resolveMatches(chain) {
      var set = findMatches();
      if (!set.size) {
        busy = false; render(null);
        if (!finished && (collected >= 30 || moves <= 0)) {
          finished = true;
          if (collected >= 30) { playChime(true); showLine("ユキプリンセス", "30こ あつまった！ おんぷの うたが きこえるね♪"); }
          else { playChime(false); showLine("ユキプリンセス", "おしまい！ " + collected + "こ あつまったよ。もういちど あそんでみてね。"); }
          ui.body.appendChild(gameButton("もういちど あそぶ", "#db2777", roofMatchGame));
        }
        return;
      }
      busy = true;
      var kinds = {};
      set.forEach(function (i) { kinds[board[i]] = true; });
      Object.keys(kinds).forEach(function (k, idx) { playNote(KINDS[k].midi + chain * 2, idx * 0.09, 0.4); });
      collected += set.size;
      render(set);
      gameLater(function () {
        for (var x = 0; x < SIZE; x++) {
          var col = [];
          for (var y = SIZE - 1; y >= 0; y--) if (!set.has(y * SIZE + x)) col.push(board[y * SIZE + x]);
          while (col.length < SIZE) col.push(rnd());
          for (var y2 = SIZE - 1, j = 0; y2 >= 0; y2--, j++) board[y2 * SIZE + x] = col[j];
        }
        render(null);
        gameLater(function () { resolveMatches(chain + 1); }, 180);
      }, 320);
    }
    function tapCell(i) {
      if (busy || finished) return;
      if (selected === -1) { selected = i; playNote(76, 0, 0.15); render(null); return; }
      if (selected === i) { selected = -1; render(null); return; }
      var sx = selected % SIZE, sy = Math.floor(selected / SIZE);
      var ix = i % SIZE, iy = Math.floor(i / SIZE);
      if (Math.abs(sx - ix) + Math.abs(sy - iy) !== 1) { selected = i; render(null); return; }
      var tmp = board[selected]; board[selected] = board[i]; board[i] = tmp;
      selected = -1;
      if (!findMatches().size) {
        render(null);
        gameLater(function () {
          var tmp2 = board[selected === -1 ? i : i];
          board[i] = board[sy * SIZE + sx]; board[sy * SIZE + sx] = tmp2;
          playChime(false);
          showLine("ユキプリンセス", "3つ そろわなかったから、もとに もどったよ。");
          render(null);
        }, 240);
        return;
      }
      moves -= 1;
      render(null);
      resolveMatches(0);
    }
    render(null);
  }

  /* 4) おんぷモンスター シューティング: おくから くる モンスターを うつ。たまアイテムを うつと たまが ふえる */
  function roofMonsterGame() {
    var ui = gamePanel("👾 おんぷモンスター シューティング",
      "おくから おんぷモンスターが ちかづいてくるよ。タップで うってね。⭐たまアイテムを うつと たまが 5こ ふえるよ。モンスターに つかまると たまが へるよ！");
    var stage = el("div", "oto-monster-stage");
    stage.setAttribute("aria-label", "おんぷモンスターが ちかづいてくる ステージ");
    ui.body.appendChild(stage);
    var ammo = 14, score = 0, spawned = 0, finished = false;
    var monsters = [], items = [];
    var colors = ["#f43f5e", "#8b5cf6", "#0ea5e9", "#22c55e", "#f59e0b"];
    function status() { ui.status.textContent = "たま " + ammo + "こ ・ たおした " + score + "ひき"; }
    function gameOver(reason) {
      if (finished) return;
      finished = true;
      playChime(false);
      showLine("ユキプリンセス", reason + " " + score + "ひき たおしたよ。もういちど あそんでみてね。");
      ui.body.appendChild(gameButton("もういちど あそぶ", "#db2777", roofMonsterGame));
    }
    function spawnMonster() {
      if (finished) return;
      spawned += 1;
      var hp = spawned > 14 && Math.random() < 0.35 ? 2 : 1;
      var m = {
        x: 8 + Math.random() * 78, z: 0, hp: hp,
        speed: 0.055 + Math.min(0.075, spawned * 0.0035) + Math.random() * 0.025,
        color: colors[spawned % colors.length], el: el("button", "oto-monster", "♪")
      };
      m.el.type = "button";
      m.el.style.background = m.color;
      m.el.setAttribute("aria-label", "おんぷモンスターを うつ");
      m.el.addEventListener("pointerdown", function (ev) { ev.stopPropagation(); shootMonster(m); });
      monsters.push(m);
      stage.appendChild(m.el);
      gameTimers.push(setTimeout(spawnMonster, Math.max(650, 1500 - spawned * 45)));
    }
    function spawnItem() {
      if (finished) return;
      var it = { x: -8, y: 12 + Math.random() * 45, el: el("button", "oto-ammo-item", "⭐") };
      it.el.type = "button";
      it.el.setAttribute("aria-label", "たまアイテムを うつ");
      it.el.addEventListener("pointerdown", function (ev) {
        ev.stopPropagation();
        if (finished || ammo <= 0) return;
        ammo += 4;
        playNote(84, 0, 0.3); playNote(88, 0.1, 0.35);
        showLine("ユキプリンセス", "たまアイテム ゲット！ たまが ふえたよ（のこり " + ammo + "こ）");
        it.el.remove();
        items = items.filter(function (x) { return x !== it; });
        status();
      });
      items.push(it);
      stage.appendChild(it.el);
      gameTimers.push(setTimeout(spawnItem, 5200 + Math.random() * 2600));
    }
    function shootMonster(m) {
      if (finished) return;
      if (ammo <= 0) { gameOver("たまが なくなっちゃった！"); return; }
      ammo -= 1;
      m.hp -= 1;
      playNote(79, 0, 0.18);
      if (m.hp <= 0) {
        score += 1;
        playNote(88, 0.05, 0.3);
        m.el.remove();
        monsters = monsters.filter(function (x) { return x !== m; });
      } else {
        m.el.textContent = "♩";
        m.el.style.filter = "brightness(1.5)";
      }
      status();
      if (ammo <= 0 && monsters.length) gameOver("たまが なくなっちゃった！");
    }
    stage.addEventListener("pointerdown", function () {
      if (finished) return;
      if (ammo <= 0) { gameOver("たまが なくなっちゃった！"); return; }
      ammo -= 1;
      playNote(55, 0, 0.15);
      status();
      if (ammo <= 0 && monsters.length) gameOver("たまが なくなっちゃった！");
    });
    var last = performance.now();
    function frame(now) {
      if (finished) return;
      var dt = Math.min(50, now - last); last = now;
      monsters.slice().forEach(function (m) {
        m.z += m.speed * dt / 16.7;
        var scale = 0.35 + m.z * 0.16;
        m.el.style.left = m.x + "%";
        m.el.style.top = (6 + m.z * 7.2) + "%";
        m.el.style.transform = "translate(-50%,-50%) scale(" + scale + ")";
        m.el.style.zIndex = String(10 + Math.floor(m.z));
        if (m.z >= 11) {
          m.el.remove();
          monsters = monsters.filter(function (x) { return x !== m; });
          ammo = Math.max(0, ammo - 3);
          playChime(false);
          showLine("ユキプリンセス", "モンスターに つかまっちゃった！ たまが 3こ へったよ（のこり " + ammo + "こ）");
          status();
          if (ammo <= 0) gameOver("たまが なくなっちゃった！");
        }
      });
      items.slice().forEach(function (it) {
        it.x += dt * 0.016;
        it.el.style.left = it.x + "%";
        it.el.style.top = it.y + "%";
        if (it.x > 108) {
          it.el.remove();
          items = items.filter(function (x) { return x !== it; });
        }
      });
      gameRaf = requestAnimationFrame(frame);
    }
    status();
    spawnMonster();
    gameTimers.push(setTimeout(spawnItem, 2600));
    gameRaf = requestAnimationFrame(frame);
  }

  /* ---------- おくじょう（ユキプリンセスきゅうしゅつあとにひらく・プリンセスのナビばしょ） ---------- */
  var PRINCESS_NAVI = [
    { id: "yuki", name: "ユキプリンセス", line: "おくじょうは わたしたちの お気に入りのばしょ。かぜのおとを ききながら、すきなうたを うたいましょう。" },
    { id: "maya", name: "マヤプリンセス", line: "ダンススタジオでは わたしが ナビゲートするわ。おんがくに あわせて、からだで リズムを あらわしましょう。" },
    { id: "sanae", name: "サナエプリンセス", line: "コンピュータしつでは わたしが ナビゲートします。おんがくの しくみを りかいすると、ふよみが もっと 楽しくなりますよ。" },
    { id: "kaori", name: "カオリプリンセス", line: "おんがくじゅんびしつでは わたしが ナビゲートします。がっきの おとを せいかくに ききわけるれんしゅうを しましょう。" },
    { id: "saki", name: "サキプリンセス", line: "びじゅつしつでは わたしが ナビゲートするわ。おとの うつくしさを あらわすれんしゅうを しましょう。" },
    { id: "kita", name: "キタプリンセス", line: "さいごのフレーズを おもいでしてくれて ありがとう。おくじょうから みるゆうひと みんなのうたが、わたしの たからものです。" }
  ];
  function rescuedPrincesses(st) {
    var rescued = st.rescued || [];
    /* ベータテストなかは全プリンセスのナビをかくにんできる */
    if (st.settings && st.settings.beta && st.flags && st.flags.betaUnlockAll) return PRINCESS_NAVI.slice();
    return PRINCESS_NAVI.filter(function (pr) { return rescued.indexOf(pr.id) !== -1; });
  }
  function rooftopOpen(s) {
    return (s.rescued || []).indexOf("yuki") !== -1 ||
      !!(s.settings && s.settings.beta && s.flags && s.flags.betaUnlockAll);
  }
  function showRooftop() {
    clearGame();
    var st = getState();
    var princesses = rescuedPrincesses(st);
    var cards = benchOf(st).songCards || [];
    setScene("rooftop");
    showLine("ユキプリンセス", callHero(st) + "、おくじょうへ ようこそ。プリンセス " + princesses.length + "ひとで、おちゃを のみながら ゆうひを みているのよ。あそびも あるわ。");
    nextEl.style.display = "none";
    actionEl.innerHTML = "";
    var row = el("div", "oto-princess-row");
    princesses.forEach(function (pr) {
      var fig = el("figure");
      var img = el("img");
      img.src = imgSrc(PRINCESS_IMG[pr.id] || IMG.rooftop);
      img.alt = pr.name;
      fig.appendChild(img);
      fig.appendChild(el("figcaption", "", "♛ " + pr.name.replace("プリンセス", "")));
      row.appendChild(fig);
    });
    actionEl.appendChild(row);
    var menu = el("div", "menu");
    menu.appendChild(menuButton("♛ プリンセスとはなす", "きょうしつのナビゲートを きく", "#7c3aed", function () {
      var lines = princesses.map(function (pr) { return [pr.name, pr.line]; });
      playDialogue(lines, "rooftop", function () { showRooftop(); });
    }));
    menu.appendChild(menuButton("♪ うたカードのうたをきく", "あつめたカード " + cards.length + "/" + SONG_TITLES.length, "#db2777", function () {
      var playable = MELODY_QUIZ.filter(function (q) { return cards.indexOf(q.title) !== -1; });
      if (!playable.length) {
        playDialogue([
          ["ユキプリンセス", "まだ うたカードが ないのね。こうていのベンチで ばばとじじの うたクイズに せいかいすると、カードが もらえるわ。"],
          ["ユキプリンセス", "カードが 集まったら、おくじょうで そのうたを えんそうしてあげる。楽しみにしててね。"]
        ], "rooftop", function () { showRooftop(); });
        return;
      }
      var q = playable[Math.floor(Math.random() * playable.length)];
      showLine("ユキプリンセス", "うたカード「" + q.title + "」を えんそうするわね。みんなで うたいましょう♪");
      nextEl.style.display = "none";
      actionEl.innerHTML = "";
      playMelody(q.notes);
      var again = menuButton("♪ もう一きょく きく", "", "#db2777", function () { showRooftop(); });
      again.className = "wide-btn";
      actionEl.appendChild(again);
      var back2 = menuButton("← おくじょうメニューへ", "", "#57534e", function () { showRooftop(); });
      back2.className = "wide-btn";
      actionEl.appendChild(back2);
    }));
    menu.appendChild(menuButton("🗺 つぎのもくひょうをきく", "プリンセスの ナビゲート", "#0284c7", function () {
      var cleared = (st.bossCleared || []).length;
      var chestLeft = CHESTS.length - (st.chests || []).length;
      var cardLeft = SONG_TITLES.length - cards.length;
      var goal = cleared < 6
        ? "つぎは " + (cleared + 1) + "ねんせいの チャレンジね。きょうしつで きょくを クリアして、ボスに ちょうせんしましょう。"
        : (st.finalStage || 0) < 2
          ? "おんがくしつで さいしゅうけっせんよ。みんなのおとを 信じて、さいごのフレーズを おもいでしてね。"
          : "ぼうけんは 終わったけれど、メダルや たからもの集めは まだまだ 続くわ。";
      var lines = [["ユキプリンセス", goal]];
      if (chestLeft > 0) lines.push(["ユキプリンセス", "たからものは あと " + chestLeft + "こ。とおるおじさんや ばばとじじに ヒントを きいてみて。"]);
      if (cardLeft > 0) lines.push(["ユキプリンセス", "うたカードは あと " + cardLeft + "まい。ベンチの うたクイズで 集めましょう。"]);
      if (chestLeft === 0 && cardLeft === 0) lines.push(["ユキプリンセス", "コレクションは ばっちりね！ ずかんを みて、もうすぐ そろうものを 探してみて。"]);
      playDialogue(lines, "rooftop", function () { showRooftop(); });
    }));
    menu.appendChild(menuButton("🌸 ベンチへいく", "ばばとじじに あう", "#ea580c", function () { showMenu(); }));
    actionEl.appendChild(menu);
    var gamesTitle = el("p", "oto-game-note", "🎮 おくじょうの あそび（コインも メダルも ない、ただの あそびだよ）");
    actionEl.appendChild(gamesTitle);
    var games = el("div", "menu");
    games.appendChild(menuButton("🎯 おんぷオブジェくずし", "ボールを ねらって ぜんぶ くずす", "#e11d48", function () { roofBlockGame(1); }));
    games.appendChild(menuButton("🧩 おんぷ だっしゅつ", "いろの むきで でぐちへ にがす", "#0891b2", function () { roofEscapeGame(1); }));
    games.appendChild(menuButton("✨ おんぷ あつめて けす", "3つ そろえると おとが なって きえる", "#d946ef", roofMatchGame));
    games.appendChild(menuButton("👾 モンスター シューティング", "たまアイテムを うって たまを ふやす", "#7c3aed", roofMonsterGame));
    actionEl.appendChild(games);
    var back = menuButton("← がくえんに もどる", "", "#57534e", closeOverlay);
    back.className = "wide-btn";
    actionEl.appendChild(back);
  }

  /* ---------- ひらく／とじる ---------- */
  function openOverlay(mode) {
    if (overlay) return;
    ensureAudio();
    var s = getState();
    var bench = benchOf(s);
    overlay = el("div");
    overlay.id = "oto-bench-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-label", mode === "rooftop" ? "おくじょう プリンセスのナビばしょ" : "こうていのベンチ ばばとじじ");
    var scene = el("div", "scene");
    sceneImg = el("img", "bob");
    sceneImg.alt = mode === "rooftop" ? "ゆうひのおくじょうテラスとピアノ、ほし印" : isCleared(s) ? "うたまもりのさいしゅうけいたいのいしょうでこうていのベンチにすわる ばばと じじ" : "こうていのベンチにすわる ばばと じじ";
    sceneImg.src = imgSrc(mode === "rooftop" ? IMG.rooftop : sceneFile("bench"));
    scene.appendChild(sceneImg);
    overlay.appendChild(scene);
    [["♪", "8%", "16%", "#fde68a"], ["♫", "86%", "12%", "#fbcfe8"], ["♪", "78%", "30%", "#bae6fd"]].forEach(function (n) {
      var note = el("span", "note-float", n[0]);
      note.style.left = n[1]; note.style.top = n[2]; note.style.color = n[3];
      overlay.appendChild(note);
    });
    var panel = el("div", "panel");
    var dialogue = el("div", "dialogue");
    speakerEl = el("span", "speaker baba", "ばば");
    lineEl = el("p", "line", "");
    nextEl = el("span", "next", "▼ タップ");
    dialogue.appendChild(speakerEl);
    dialogue.appendChild(lineEl);
    dialogue.appendChild(nextEl);
    dialogue.setAttribute("role", "button");
    dialogue.setAttribute("aria-label", "つぎの会はなしへ");
    dialogue.addEventListener("click", function (ev) { ev.stopPropagation(); advanceDialogue(); });
    overlay.addEventListener("click", function (ev) {
      if (ev.target.closest && ev.target.closest("button")) return;
      if (dialogueQueue.length || dialogueDone) advanceDialogue();
    });
    actionEl = el("div");
    actionEl.style.display = "flex";
    actionEl.style.flexDirection = "column";
    actionEl.style.gap = ".55rem";
    panel.appendChild(dialogue);
    panel.appendChild(actionEl);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    document.body.style.overflow = "hidden";

    if (mode !== "rooftop" && !finalFormManual && isCleared(s) && !bench.finalFormSeen) {
      patchBench({ met: true, finalFormSeen: true });
      playFinalForm(s);
    } else if (mode === "rooftop") {
      showRooftop();
    } else if (!bench.met) {
      patchBench({ met: true });
      var hero = callHero(s);
      playDialogue([
        ["ばば", hero + "！ こっちこっち。こうてい（こうてい）のベンチで 待ってたのよ。わたしは「ばば」。"],
        ["じじ", "わしは「じじ」だ。" + (s.hero === "uta" || s.hero === "ito" ? "おまえたちの おじいちゃんだ。" : "うたといとの おじいちゃんでな、がくえんのみんなを みまもってる。")],
        ["ばば", motherLabel(s) + "の ちいさいころから、このがくえんのことを よく しってるの。バッハこうちょうの むかしのはなしもね…。"],
        ["じじ", "むかしのうたクイズに、おやつに、むかしばなし、たからさがしのヒント。なにでも きいてくれ。"]
      ], "bench", function () { showMenu(); });
    } else {
      var eps = episodes(s);
      var unread = eps.filter(function (e) { return e.unlock && (bench.readEpisodes || []).indexOf(e.id) === -1; }).length;
      showMenu(["ばば", callHero(s) + "、いらっしゃい。" + (unread ? "あたらしい むかしばなしが あるわよ。" : isCleared(s) ? "うたまもりのすがたで待ってたわよ。きょうは なにを していく？" : "きょうは なにを していく？")]);
    }
  }
  function closeOverlay() {
    clearGame();
    if (!overlay) return;
    overlay.remove();
    overlay = null;
    document.body.style.overflow = "";
  }

  /* ---------- マップがめんへのいりぐち ---------- */
  function tryInsertEntry() {
    var screen = window.__otoBench && window.__otoBench.getScreen ? window.__otoBench.getScreen() : null;
    var oldCards = document.querySelectorAll(".oto-bench-entry, .oto-rooftop-entry");
    oldCards.forEach(function (n) { n.remove(); });
    var benchBtn = document.querySelector(".oto-plan-bench");
    var roofBtn = document.querySelector(".oto-plan-roof");
    if (screen && screen !== "map") {
      if (benchBtn) benchBtn.remove();
      if (roofBtn) roofBtn.remove();
      return;
    }
    var plan = document.querySelector(".plan-corridor");
    if (!plan) return;
    var tab = document.querySelector('[role="tab"][aria-selected="true"]');
    var floorLabel = tab ? tab.textContent.trim() : "";
    var s = getState();
    var bench = benchOf(s);
    /* そとの レイアウトの なかの ベンチ（グラウンドの すみ） */
    if (floorLabel === "そと") {
      var eps = episodes(s);
      var unread = eps.filter(function (e) { return e.unlock && (bench.readEpisodes || []).indexOf(e.id) === -1; }).length;
      var badgeText = !bench.met ? "はじめまして！" : (isCleared(s) && !bench.finalFormSeen) ? "★ さいしゅうけいたい！" : unread ? "NEW" : "";
      if (!benchBtn) {
        benchBtn = el("button", "oto-plan-bench");
        benchBtn.type = "button";
        benchBtn.setAttribute("aria-label", "こうていの ベンチの ばばと じじに あいにいく");
        benchBtn.style.left = "68%";
        benchBtn.style.top = "61%";
        var img = el("img");
        img.alt = "";
        img.setAttribute("aria-hidden", "true");
        benchBtn.appendChild(img);
        benchBtn.appendChild(el("span", "lbl", "🌳 こうていの ベンチ"));
        benchBtn.addEventListener("click", function () { openOverlay(); });
        plan.appendChild(benchBtn);
      }
      var bimg = benchBtn.querySelector("img");
      var wantFile = sceneFile("bench");
      if (bimg && bimg.getAttribute("data-file") !== wantFile) {
        bimg.setAttribute("data-file", wantFile);
        bimg.src = imgSrc(wantFile);
      }
      var badge = benchBtn.querySelector(".new");
      if (badgeText && !badge) {
        badge = el("span", "new", badgeText);
        benchBtn.appendChild(badge);
      } else if (badge && badge.textContent !== badgeText) {
        if (badgeText) badge.textContent = badgeText; else badge.remove();
      }
    } else if (benchBtn) {
      benchBtn.remove();
    }
    /* 3かいの かいだんから おくじょうへ のぼる */
    if (floorLabel === "3かい") {
      var roofOpen = rooftopOpen(s);
      if (!roofBtn) {
        roofBtn = el("button", "oto-plan-roof");
        roofBtn.type = "button";
        roofBtn.appendChild(el("span", "", "🪜"));
        roofBtn.appendChild(el("span", "vert", "おくじょうへ"));
        roofBtn.appendChild(el("span", "", "↑"));
        roofBtn.addEventListener("click", function () {
          if (rooftopOpen(getState())) {
            openOverlay("rooftop");
            playDialogue([
              ["ユキプリンセス", "かいだんを のぼって きてくれたのね。おくじょうへ ようこそ。"]
            ], "rooftop", function () { showRooftop(); });
            return;
          }
          openOverlay();
          playDialogue([
            ["ばば", "おくじょうへの かいだんはね、まだ かぎが かかっているのよ。"],
            ["じじ", "ぼうけんが すすんだら、のぼれるように なるぞ。まずは きょうしつで がんばるんだ。"]
          ], "rooftop", function () { showMenu(); });
        });
        plan.appendChild(roofBtn);
      }
      roofBtn.setAttribute("aria-label", roofOpen ? "かいだんを のぼって おくじょうへ いく" : "おくじょうへの かいだん（かぎが かかっている）");
      roofBtn.style.opacity = roofOpen ? "" : "0.75";
      var lockMark = roofBtn.querySelector(".lock");
      if (!roofOpen && !lockMark) {
        var lk = el("span", "lock", "🔒");
        roofBtn.appendChild(lk);
      } else if (roofOpen && lockMark) {
        lockMark.remove();
      }
    } else if (roofBtn) {
      roofBtn.remove();
    }
    /* エンディングのさいごはピアノをかこむみんなの演奏で締めるので、
       マップへもどった直後にベンチを自動では開かない。うたまもりの
       さいしゅうけいたいは、ベンチに来たときに見られる。 */
  }
  /* ベータテストのぜんがめんジャンプからちょくせつあけるようにこうかい */
  window.__otoBenchOverlay = {
    open: openOverlay,
    close: closeOverlay,
    finalForm: function () {
      closeOverlay();
      finalFormManual = true;
      openOverlay();
      finalFormManual = false;
      playFinalForm(getState());
    }
  };
  var observer = new MutationObserver(function () { tryInsertEntry(); });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  setInterval(tryInsertEntry, 1200);
  tryInsertEntry();
})();
