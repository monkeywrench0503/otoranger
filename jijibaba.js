/* こうていのベンチ「ばばとじじ」
   1) むかしのきょくクイズ（メロディー当て・かしクイズ）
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
  var MOTHER_POWER = { yuki: "おんがくを たのしむ こころ", maya: "リズム・からだの ひょうげん", sanae: "おんがくの しくみ・りかい", kaori: "せいかくさ・おとの ききわけ", saki: "おとの うつくしさ・ひょうげん" };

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
  var audioCtx = null, masterGain = null;
  function ensureAudio() {
    if (!audioCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0.95;
      masterGain.connect(audioCtx.destination);
      /* iOS等の自動再生制限を解除する無音バッファ */
      try {
        var buf = audioCtx.createBuffer(1, 1, 22050);
        var src = audioCtx.createBufferSource();
        src.buffer = buf; src.connect(audioCtx.destination); src.start(0);
      } catch (e) {}
    }
    if (audioCtx.state === "suspended" || audioCtx.state === "interrupted") {
      var p = audioCtx.resume();
      if (p && p.catch) p.catch(function () {});
    }
    return audioCtx;
  }
  function playNote(midi, when, dur) {
    var ctx = ensureAudio(); if (!ctx) return;
    if (ctx.state !== "running") {
      var p = ctx.resume();
      var go = function () { scheduleNote(midi, when, dur); };
      if (p && p.then) p.then(go).catch(go); else setTimeout(go, 60);
      return;
    }
    scheduleNote(midi, when, dur);
  }
  function scheduleNote(midi, when, dur) {
    var ctx = audioCtx; if (!ctx) return;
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
    gain.gain.exponentialRampToValueAtTime(0.5, t + 0.05);
    gain.gain.setValueAtTime(0.5, t + Math.max(0.05, dur - 0.09));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o1.connect(filter); o2.connect(g2); g2.connect(filter);
    filter.connect(gain); gain.connect(masterGain || ctx.destination);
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
      comment: "じじ「りんしょうで ずらして うたうと、かえるの なきごえみたいに なるんだ」" },
    { title: "チューリップ", notes: [[60,1],[62,1],[64,1],[60,1],[62,1],[64,1],[67,1],[64,1],[62,1],[60,1],[62,1],[64,1],[62,2]],
      choices: ["チューリップ", "かえるのがっしょう", "メリーさんのひつじ"],
      comment: "ばば「かだんの チューリップが さいたら、このきょくの きせつね」" },
    { title: "ちょうちょう", notes: [[67,1],[64,1],[64,2],[65,1],[62,1],[62,2],[60,1],[62,1],[64,1],[65,1],[67,1],[67,1],[67,2]],
      choices: ["ちょうちょう", "きらきらほし", "チューリップ"],
      comment: "じじ「むかしは このきょくで リコーダーの れんしゅうを したもんだ」" },
    { title: "メリーさんのひつじ", notes: [[64,1],[62,1],[60,1],[62,1],[64,1],[64,1],[64,2],[62,1],[62,1],[62,2],[64,1],[67,1],[67,2]],
      choices: ["メリーさんのひつじ", "ちょうちょう", "かえるのがっしょう"],
      comment: "ばば「このきょく、せかいで はじめて レコードに ろくおんされたきょくの ひとつなのよ」" }
  ];
  var LYRIC_QUIZ = [
    { title: "かたつむり", q: "「でんでん むしむし ○○○○○」\n○○○○○に はいるのは？", choices: ["かたつむり", "てんとうむし", "かぶとむし"], answer: "かたつむり",
      comment: "ばば「あめの日、おかあさんは かさも ささずに かたつむりを さがしてたわ」" },
    { title: "ゆうやけこやけ", q: "「ゆうやけ こやけで ○○ くれる」\n○○に はいるのは？", choices: ["ひが", "つきが", "ほしが"], answer: "ひが",
      comment: "じじ「このベンチからみる ゆうやけは かくべつだ。むかしは バッハせんせいも いっしょに みてたんだがな…」" },
    { title: "はるがきた", q: "「はるが きた はるが きた ○○に きた」\n○○に はいるのは？", choices: ["どこ", "やま", "うみ"], answer: "どこ",
      comment: "ばば「『どこにきた』の あとは『やまにきた、さとにきた、のにもきた』って つづくのよ」" },
    { title: "こいのぼり", q: "「やねより たかい ○○○○○」\n○○○○○に はいるのは？", choices: ["こいのぼり", "ふきながし", "かざぐるま"], answer: "こいのぼり",
      comment: "じじ「五つきになると こうていに 大きな こいのぼりが あがったもんだ」" },
    { title: "うみ", q: "「うみは ひろいな ○○○○な」\n○○○○に はいるのは？", choices: ["おおきい", "あおい", "ふかい"], answer: "おおきい",
      comment: "ばば「おかあさんは うみのきょくを うたうと、こえが のびのびしてたのよ」" },
    { title: "ぶんぶんぶん", q: "「ぶんぶんぶん はちが ○○」\n○○に はいるのは？", choices: ["とぶ", "なく", "ねる"], answer: "とぶ",
      comment: "じじ「かだんの はなに はちが くるころは、このきょくの きせつだ」" },
    { title: "どんぐりころころ", q: "「どんぐり ころころ ○○○○○○」\n○○○○○○に はいるのは？", choices: ["どんぶりこ", "ころころこ", "どんぐりこ"], answer: "どんぶりこ",
      comment: "ばば「どんぐりを ポケットいっぱいに あつめる子が いてね…だれだったかしら」" },
    { title: "もみじ", q: "「あきの ゆうひに てる ○○○○○」\n○○○○○に はいるのは？", choices: ["やまもみじ", "あかとんぼ", "すすきはら"], answer: "やまもみじ",
      comment: "じじ「『もみじ』は がっしょうでも にんきのきょくだ。うえのパートと したのパートが かさなるんだ」" },
    { title: "かくれんぼ", q: "「もう いいかい」「まあだだよ」\nこれは なんの かけこえ？", choices: ["かくれんぼ", "かごめかごめ", "はないちもんめ"], answer: "かくれんぼ",
      comment: "ばば「こうていで かくれんぼを すると、だれかは かならず このベンチの うしろに かくれたのよ」" },
    { title: "ふじやま", q: "「あたまを くもの うえに だし」\nこれは なにのやまのきょく？", choices: ["ふじやま", "あさまやま", "たかおやま"], answer: "ふじやま",
      comment: "じじ「はれた日は、こうしゃの おくじょうから やまが 見えたもんだ」" },
    // ここからおんがくのきょうかしょのきょくの きょうつうきょうざいをゆうせんしてついか
    { title: "ひらいたひらいた", q: "「ひらいた ひらいた ○○○の はなが ひらいた」\n○○○に はいるのは？", choices: ["れんげ", "さくら", "うめ"], answer: "れんげ",
      comment: "ばば「『ひらいたひらいた』は 1ねんせいの きょくの きょうつうきょうざいよ。れんげのはなが ひらくきょくね」" },
    { title: "日のまる", q: "「しろじに ○○○ ひのまる そめて」\n○○○に はいるのは？", choices: ["あかく", "あおく", "きいろく"], answer: "あかく",
      comment: "じじ「『日のまる』も 1ねんせいの きょくの きょうつうきょうざいだ」" },
    { title: "むしのこえ", q: "「チンチロ チンチロ チンチロリン」\nこれは なにのむしのなきごえ？", choices: ["まつむし", "すずむし", "こおろぎ"], answer: "まつむし",
      comment: "ばば「『むしのこえ』は 2ねんせいの きょくの きょうつうきょうざい。すずむしは リンリンリンよ」" },
    { title: "ちゃつみ", q: "「なつも ちかづく ○○○○○○○○」\n○○○○○○○○に はいるのは？", choices: ["はちじゅうはちや", "はちじゅうや", "きゅうじゅうはちや"], answer: "はちじゅうはちや",
      comment: "じじ「『ちゃつみ』は 3ねんせいの きょくの きょうつうきょうざい。はちじゅうはちよるは おちゃつみの きせつだ」" },
    { title: "はるの小かわ", q: "「はるの おがわは ○○○○ いくよ」\n○○○○に はいるのは？", choices: ["さらさら", "どんどん", "ゆらゆら"], answer: "さらさら",
      comment: "ばば「『はるの小かわ』は 3ねんせいの きょくの きょうつうきょうざいよ」" },
    { title: "さくらさくら", q: "「さくら さくら ○○○○○○○」\n○○○○○○○に はいるのは？", choices: ["のやまもさとも", "うみもやまも", "まちもむらも"], answer: "のやまもさとも",
      comment: "じじ「『さくらさくら』は 4ねんせいの きょくの きょうつうきょうざいだ」" },
    { title: "おぼろつきよる", q: "「なのはなばたけに ○○○○○」\n○○○○○に はいるのは？", choices: ["いりひうすれ", "つきがのぼり", "ほしがひかり"], answer: "いりひうすれ",
      comment: "ばば「『おぼろつきよる』は 6ねんせいの きょくの きょうつうきょうざい。ゆうひのきょくなのよ」" },
    { title: "われはうみの子", q: "「われは うみのこ ○○○○○」\n○○○○○に はいるのは？", choices: ["しらなみの", "あおぞらの", "かもめの"], answer: "しらなみの",
      comment: "じじ「『われはうみの子』も 6ねんせいの きょくの きょうつうきょうざいだ」" }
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
    var bench = benchOf(s);
    var locked = "もうすこし ぼうけんが すすんだら、きかせてあげるね";
    return [
      {
        id: "bench-song", title: "ベンチと おかあさんの きょく", unlock: true, unlockText: "",
        lines: [
          ["ばば", "この ベンチはね、" + motherOf + "が ちいさいころから あるのよ。あめの日でも ここに すわって、よく うたってたわ。"],
          ["じじ", "うたうとね、おんぷが かさみたいに あつまってきて、ぬれなかったんだ。ほんとだぞ。"],
          ["ばば", "そのきょくには、さいごに みんなで「らーらーらー」って うたう ところが あったの。でもね、いまは だれも その さいごの ぶぶんだけ おもいだせないのよ。"],
          ["じじ", "バッハこうちょうも わかいころ、そのきょくを きいて いっしょに うたってたんだ。…なのに いまは、うたうことを とめてしまった。どうしてか、しりたいかい？"]
        ]
      },
      {
        id: "princess-childhood", title: "たすけた プリンセスの ちいさいころ", unlock: motherRescued, unlockText: "プリンセスを たすけたら、きかせてあげるね",
        lines: [
          ["ばば", motherName + "を たすけてくれて ありがとう。あの子はね、ちいさいころから「" + (MOTHER_POWER[h.mother] || "おんがくを たのしむ こころ") + "」が すごかったの。"],
          ["じじ", "きょくが だいすきで、まわりの 子を よく たすけてた。がくふが よめない子には、みみで おぼえるまで いっしょに うたってやるんだ。"],
          ["ばば", "のぶやせんせいもね、さいしょは おんぷが ぜんぜん よめなかったのよ。おかあさんが きょくで おしえてくれたから、せんせいに なれたの。"],
          ["じじ", "だから おぼえておきな。ふよみは、よめる・よめないじゃ ない。すきなきょくを、もっと たのしむための どうぐなんだ。"]
        ]
      },
      {
        id: "bach-young", title: "わかいころの バッハこうちょう", unlock: cleared >= 2, unlockText: locked,
        lines: [
          ["じじ", "バッハこうちょうはね、わかいころは とっても いい せんせいだったんだ。あめの日は かさを かして、ないてる子には きょくを うたって あげてた。"],
          ["ばば", "こうていで みんなで がっしょうするのが 大すきでね。がくふが よめない子が いても「だいじょうぶ、みみで おぼえよう」って わらってたのよ。"],
          ["じじ", "ところが ある年の そつぎょうしきで、いっしょに うたってきた 子たちが、がくえんから いなくなったんだ。こうちょうは、いつまでも その うしろすがたを みおくっていたよ。"],
          ["ばば", "それから こうちょうは「みんなの こえは、ずっと ここに あってほしい」と いうように なったの。さいしょは、やさしい ねがいだったのよ。"],
          ["じじ", "でも その ねがいは だんだん ふくらんで、「だれにも わたしたくない」に なっていった。だから ぜんぶを いっさつの がくふに かいて、とじこめようとしたんだ。"],
          ["ばば", "でもね、がくふに とじこめたきょくは、ほんものの きょくじゃ なくなるの。プリンセスたちを たすけて、みんなで うたえば、こうちょうも きっと むかしの やさしい せんせいに もどれるわ。"]
        ]
      },
      {
        id: "tooru-tree", title: "とおるおじさんと こうていの き", unlock: cleared >= 2, unlockText: locked,
        lines: [
          ["じじ", "とおるくんはね、わかいころから がくえんの どこに なにが あるか、ぜんぶ しってた。かぎのばしょも、かくしばしょもな。"],
          ["ばば", "たからばこを かくすのも てつだってたのよ。グラウンドの きの したとか、ほんだなの おくとか…。あら、いいすぎたかしら。"],
          ["じじ", "たからさがしで こまったら、わしらにも ききな。とおるくんとは ちがう おもいでから ヒントを だせるからな。"]
        ]
      },
      {
        id: "beethoven-metronome", title: "ベートーベンきょうとうの メトロノーム", unlock: cleared >= 3, unlockText: locked,
        lines: [
          ["ばば", "ベートーベンきょうとうはね、こどものころ いちどだけ、えんそうかいで はくを まちがえて ないたことが あるの。みんなの まえでね。"],
          ["じじ", "それから「まちがえたら ダメだ」って、メトロノームみたいに きっちり いきてきた。バッハこうちょうが「そのとおりだ」って ほめたんだ。"],
          ["ばば", "でも はくはね、まちがえないための ものじゃ ないの。みんなで いっしょに あるくための ものよ。ころんでも、わらって つづければ いいの。"],
          ["じじ", "きょうとうに あったら、おもいださせてやりな。あのひとも、ほんとうは みんなと うたいたかったんだって。"]
        ]
      },
      {
        id: "missing-last-note", title: "ピアノの ほしじるしと さいごのフレーズ", unlock: cleared >= 4, unlockText: locked,
        lines: [
          ["じじ", "おんがくしつの ピアノにはね、小さな ほしじるしが ついてる。とある プリンセスが、こどものころに つけた じるしだ。"],
          ["ばば", "あの子たちの きょくの さいごには、みんなで うたう「らーらーらー」の ぶぶんが あったの。がくふには かいてなくて、みんなで うたいながら おぼえる ところだったのよ。"],
          ["じじ", "バッハこうちょうは、そのぶぶんを じぶんの がくふに かけなかった。みんなの こえは、がくふに かけないからな。かけないから、うたうこと ぜんぶを とめてしまったんだ。"],
          ["ばば", "あの子は いってたわ。「みんなの おとが ひとつに なったとき、ほしじるしに ふれてごらん。さいごの フレーズは、みんなで おもいだすの」って。"],
          ["じじ", "だから " + hero + "たちなら おもいだせるさ。がくふの そとで、みんなで うたいながらな。それが こうちょうを たすける ほうほうだ。"]
        ]
      },
      {
        id: "mother-song-returns", title: "おかあさんの きょくが もどる日", unlock: cleared >= 5, unlockText: locked,
        lines: [
          ["ばば", "さいきんね、かぜの おとに まじって、おかあさんたちの きょくが きこえるの。プリンセスが もどるたび、がくえんが あかるく なってるわ。"],
          ["じじ", "とりの こえも、かねの おとも、こどもたちの わらいごえもな。むかしの がくえんに すこしずつ もどってきてる。"],
          ["ばば", "きょくの さいごの「らーらーらー」まで、あと すこし。ピアノの ほしじるしが、ひかってる気がするの。"],
          ["じじ", "あとすこしだ。さいごまで、みんなで うたいながら いきな。おやつは いつでも ここに あるからな。"]
        ]
      },
      ].concat(princessEpisodes(s)).concat([
      {
        id: "tooru-secret", title: "とおるおじさんの ひみつ", unlock: cleared >= 6, unlockText: "がくねんを ぜんぶ クリアしたら、きかせてあげるね",
        lines: [
          ["じじ", "とおるくんが かくしてた ひみつはな、バッハこうちょうの がくふの じゃくてんだ。あのがくふは「みんなで うたうこえ」には かてない。"],
          ["ばば", "ひとりの じょうずな えんそうじゃ だめなの。まちがえても、わらいながら いっしょに うたうこえが、いちばん つよいのよ。"],
          ["じじ", "さいしゅうけっせんは、ふよみだけじゃ ない。なかまの おとを しんじることだ。…わしらは ベンチから おうえんしてるぞ。"]
        ]
      },
      {
        id: "bench-concert", title: "ベンチの 小さな おんがくかい", unlock: (s.finalStage || 0) >= 2, unlockText: "ぜんぶ おわったら、きかせてあげるね",
        lines: [
          ["ばば", "バッハこうちょうがね、さっき ここに きて「いっしょに うたっても いいですか」って いったのよ。むかしの やさしい かおでね。"],
          ["じじ", "ベートーベンきょうとうも、はくを すこし まちがえて わらってた。あんなかお、ひさしぶりに 見たなあ。"],
          ["ばば", "ピアノの ほしじるしに ふれたら、さいごの「らーらーらー」が もどってきたでしょう？ みんなで うたえたから、おんがくも もどってきたのね。"],
          ["ばば", "このいしょう、おぼえてる？ わたしたち『うたまもり』のさいしゅうけいたいよ。さいごのフレーズがもどって、おとがいしょうをよびもどしてくれたの。"],
          ["じじ", "よくやったな、" + hero + "。このベンチは いつでも あいてる。うたいたくなったら、また おいで。"]
        ]
      }
    ]).concat(uraEpisodes(s, bench));
  }

  /* プリンセスの ちいさいころ（先生ページからも読める。app.js の window.__otoPrincessStories を使う） */
  function princessEpisodes(s) {
    var P = window.__otoPrincessStories || {}, out = [];
    ["yuki", "maya", "sanae", "kaori", "saki", "kita"].forEach(function (id) {
      if (!P[id]) return;
      var ok = (s.rescued || []).indexOf(id) !== -1 || (id === "kita" && (s.finalStage || 0) >= 2);
      out.push({ id: "pr-" + id, title: P[id].name + "プリンセスの ちいさいころ", unlock: ok,
        unlockText: "プリンセスを たすけたら、きかせてあげるね", lines: P[id].lines });
    });
    return out;
  }

  /* ---------- たからさがしのヒント ---------- */
  var CHESTS = [
    { id: "chest-4", place: "ほけんしつ", minCleared: 0,
      hints: [
        ["ばば", "たからばこは、けがを したら いくへやに あるのよ。ほしじるしの ばんそうこうを おもいだすわ。"],
        ["じじ", "ほけんしつの くすりばこの おくを みてみな。"],
        ["ばば", "ほけんしつに はいって「くすりばこ」を タップしてみて。おくに あるはずよ。"]
      ] },
    { id: "chest-1", place: "グラウンド", minCleared: 1,
      hints: [
        ["じじ", "たからばこか。むかし、グラウンドの すみに 大きなきが あってな。こどもたちが ねっこのところに たからものを かくして あそんでたもんだ。"],
        ["ばば", "グラウンドに 入ったら、すみのきの あたりを よく みてごらん。とおるおじさんも そこを 気にしてたわよ。"],
        ["じじ", "グラウンドの「すみのき」を ちょくせつタップしてみな。ねっこのところに あるはずだ。"]
      ] },
    { id: "chest-2", place: "としょしつ", minCleared: 1,
      hints: [
        ["ばば", "つぎの たからばこは、こうしゃのなかの しずかなへやよ。ほんの においが するところね。"],
        ["じじ", "としょしつの おくのほんだな。むかし おかあさんが ほんのうしろに たからのちずを かくしてたことがあってな。"],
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
        ["ばば", "がっきが たくさん あるへやに、わかいころの バッハせんせいの おもいでが のこってるのよ。"],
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
        ["ばば", "りかしつの じっけんだいの したを のぞいてごらん。"],
        ["じじ", "りかしつに はいって「じっけんだい」を タップしてみな。しただ。"]
      ] },
    { id: "chest-10", place: "しゃかいかしつ", minCleared: 3,
      hints: [
        ["ばば", "もうひとつの チャレンジへや、れきしのへやに むかしのがくえんの おもいでが あるのよ。"],
        ["じじ", "しゃかいかしつの 大きな ちずの うらを みてみな。"],
        ["ばば", "しゃかいかしつに はいって「大きな ちず」を タップしてみて。うらがわよ。"]
      ] },
    { id: "chest-3", place: "ダンススタジオ", minCleared: 2,
      hints: [
        ["じじ", "さいごの たからばこは、うえのかいの リズムが きこえるへやだ。"],
        ["ばば", "ダンススタジオの 大きなかがみ…あれ、むかしから「うらのあるかがみ」って いわれてたのよ。"],
        ["じじ", "ダンススタジオに はいって「大きなかがみ」を タップしてみな。うらがわに あるはずだ。"]
      ] }
  ];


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
    "#oto-bench-overlay .speaker{position:absolute;top:-1.5rem;left:1rem;color:#fff;font-weight:900;border-radius:999px;padding:.18rem 1rem;border:3px solid #451a03;font-size:1rem}",
    "#oto-bench-overlay .speaker.baba{background:#db2777}",
    "#oto-bench-overlay .speaker.jiji{background:#0369a1}",
    "#oto-bench-overlay .speaker.hero{background:#dc2626}",
    "#oto-bench-overlay .speaker.none{background:#92400e}",
    "#oto-bench-overlay .speaker.princess{background:#7c3aed}",
    "#oto-bench-overlay .speaker-img{display:none;height:min(38dvh,360px);width:auto;max-width:78vw;object-fit:contain;margin:0 auto -0.4rem;filter:drop-shadow(0 14px 22px rgba(0,0,0,.5));pointer-events:none}",
    "#oto-bench-overlay .speaker-img.show{display:block;animation:oto-speaker-pop .35s ease-out}",
    "@keyframes oto-speaker-pop{from{opacity:0;transform:translateY(14px) scale(.96)}to{opacity:1;transform:translateY(0) scale(1)}}",
    "@media (prefers-reduced-motion: reduce){#oto-bench-overlay .speaker-img.show{animation:none}}",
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
    "#oto-bench-overlay .ep-list button{flex-shrink:0;text-align:left;border:3px solid #451a03;border-radius:1rem;padding:.65rem .8rem;font-weight:900;font-family:inherit;cursor:pointer;background:#fff7ed;color:#7c2d12;font-size:.98rem}",
    "#oto-bench-overlay .ep-list button.locked{background:rgba(41,37,36,.82);color:#d6d3d1;cursor:default}",
    "#oto-bench-overlay .ep-list .sub{display:block;font-size:.76rem;font-weight:800;opacity:.85;margin-top:.1rem}",
    "#oto-bench-overlay .note-float{position:absolute;font-size:1.6rem;pointer-events:none;animation:oto-bench-float 2.6s ease-in-out infinite;text-shadow:0 2px 8px rgba(0,0,0,.4)}",
    "@keyframes oto-bench-float{0%,100%{transform:translateY(0) rotate(-6deg)}50%{transform:translateY(-16px) rotate(8deg)}}",
    ".oto-plan-bench{touch-action:none;-webkit-user-drag:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;position:absolute;z-index:30;transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center;gap:0;background:none;border:none;cursor:pointer;padding:0;font-family:inherit}",
    ".oto-plan-bench img{width:92px;height:64px;object-fit:cover;object-position:center 32%;border:3px solid rgba(69,26,3,.8);border-radius:14px;box-shadow:0 6px 14px rgba(0,0,0,.35)}",
    ".oto-plan-bench .lbl{margin-top:-10px;background:rgba(0,0,0,.65);color:#fff;font-size:11px;font-weight:900;border-radius:999px;padding:2px 9px;white-space:nowrap}",
    ".oto-plan-bench .new{position:absolute;top:-8px;right:-6px;background:#dc2626;color:#fff;font-size:10px;font-weight:900;border-radius:999px;padding:2px 7px;box-shadow:0 3px 8px rgba(0,0,0,.35)}",
    ".oto-plan-bench img,.oto-plan-bench .lbl,.oto-plan-bench .new{pointer-events:none;-webkit-user-drag:none;-webkit-touch-callout:none;user-select:none;-webkit-user-select:none}",
    ".oto-plan-roof{position:absolute;z-index:30;right:1%;top:30%;width:11%;min-height:34%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;background:linear-gradient(180deg,#7c3aed,#581c87);color:#fff;border:3px solid rgba(255,255,255,.75);border-radius:14px;cursor:pointer;font-family:inherit;font-weight:900;box-shadow:0 8px 18px rgba(0,0,0,.4);padding:6px 2px}",
    ".oto-plan-roof .vert{writing-mode:vertical-rl;font-size:13px;letter-spacing:.08em}",
    ".oto-plan-roof:active{transform:scale(.96)}",
    ".oto-plan-roofbar{position:absolute;z-index:31;left:1%;top:1%;display:flex;align-items:center;gap:6px;background:linear-gradient(180deg,#7c3aed,#581c87);color:#fff;border:3px solid rgba(255,255,255,.8);border-radius:999px;cursor:pointer;font-family:inherit;font-weight:900;font-size:14px;box-shadow:0 8px 18px rgba(0,0,0,.4);padding:8px 14px}",
    ".oto-plan-roofbar:active{transform:scale(.96)}",
    ".oto-princess-row{display:flex;justify-content:center;align-items:flex-end;gap:2px;flex-wrap:wrap}",
    ".oto-princess-row figure{margin:0;display:flex;flex-direction:column;align-items:center}",
    ".oto-princess-row img{height:86px;width:auto;filter:drop-shadow(0 6px 10px rgba(0,0,0,.45))}",
    ".oto-princess-row figcaption{background:rgba(124,58,237,.92);color:#fff;font-size:10px;font-weight:900;border-radius:999px;padding:1px 7px;margin-top:-8px;white-space:nowrap}",
    ".oto-tea-img{width:100%;height:auto;aspect-ratio:4/3;object-fit:contain;background:#312e81;display:block;border-radius:1rem;border:3px solid rgba(255,255,255,.85);box-shadow:0 10px 24px rgba(0,0,0,.45)}",
    ".oto-game{display:flex;flex-direction:column;gap:.55rem;background:rgba(255,251,235,.97);border:4px solid #451a03;border-radius:1.3rem;padding:.8rem;box-shadow:0 12px 28px rgba(0,0,0,.4);max-height:62dvh;overflow-y:auto}",
    ".oto-game-head{display:flex;justify-content:space-between;align-items:center;gap:.5rem;flex-wrap:wrap}",
    ".oto-game-title{font-weight:900;color:#581c87;font-size:1.05rem}",
    ".oto-game-status{font-weight:900;color:#7c2d12;background:#ffedd5;border-radius:999px;padding:.15rem .7rem;font-size:.85rem}",
    ".oto-game-body{display:flex;flex-direction:column;gap:.55rem}",
    ".oto-game-canvas{width:100%;height:auto;border-radius:1rem;border:3px solid #451a03;touch-action:none;background:#312e81}",
    /* おんぷ がったい：1画面に ぜんぶ 入れる */
    "#oto-bench-overlay.oto-compact .panel{top:0;justify-content:flex-start;gap:.35rem;padding-top:calc(1rem + env(safe-area-inset-top,0px));padding-bottom:calc(.4rem + max(env(safe-area-inset-bottom,0px),var(--bottom-padding,0px)))}",
    "#oto-bench-overlay.oto-compact .dialogue{min-height:0;padding:.55rem .7rem .35rem;border-width:3px;flex:none}",
    "#oto-bench-overlay.oto-compact .speaker{font-size:.75rem;top:-.85rem;padding:.05rem .7rem;border-width:2px}",
    "#oto-bench-overlay.oto-compact .line{font-size:.76rem;line-height:1.4;margin:0}",
    "#oto-bench-overlay.oto-compact .next,#oto-bench-overlay.oto-compact .speaker-img{display:none}",
    "#oto-bench-overlay.oto-compact .panel>div:last-child{flex:1 1 0;min-height:0;gap:.35rem!important}",
    "#oto-bench-overlay.oto-compact .oto-game{flex:1 1 0;min-height:0;max-height:none;padding:.45rem;gap:.25rem}",
    "#oto-bench-overlay.oto-compact .oto-game>*,#oto-bench-overlay.oto-compact .oto-game-body>*{flex-shrink:0;margin-top:0;margin-bottom:0}",
    "#oto-bench-overlay.oto-compact .oto-game-body{gap:.3rem}",
    "#oto-bench-overlay.oto-compact .oto-game-head{gap:.3rem}",
    "#oto-bench-overlay.oto-compact .oto-game-title{font-size:.85rem}",
    "#oto-bench-overlay.oto-compact .oto-game-status{font-size:.75rem}",
    "#oto-bench-overlay.oto-compact .oto-game-help-btn{font-size:.72rem;padding:0 .5rem}",
    "#oto-bench-overlay.oto-compact .oto-game-legend{font-size:.7rem;padding:.05rem .45rem}",
    "#oto-bench-overlay.oto-compact .oto-game-chip{font-size:.75rem;padding:.1rem .55rem;border-width:2px}",
    "#oto-bench-overlay.oto-compact .wide-btn{padding:.35rem;font-size:.85rem;flex:none}",
    "#oto-bench-overlay.oto-compact .oto-game-note{margin:0;font-size:.74rem;line-height:1.35}",
    "#oto-bench-overlay.oto-compact .oto-game-row{gap:.25rem}",
    "#oto-bench-overlay.oto-compact .oto-game-row .oto-game-chip{min-height:2.1rem;padding:.1rem .4rem;font-size:.72rem;box-shadow:none}",
    ".oto-game-row{display:flex;gap:.4rem;flex-wrap:wrap;justify-content:center}",
    ".oto-game-chip{border:3px solid #451a03;border-radius:999px;background:#fff7ed;color:#7c2d12;font-weight:900;padding:.3rem .8rem;cursor:pointer;font-family:inherit}",
    ".oto-game-chip.on{background:#7c3aed;color:#fff}",
    ".oto-game-legend{color:#fff;font-weight:900;font-size:.78rem;border-radius:999px;padding:.2rem .6rem}",
    ".oto-game-help{background:#fff;border:3px solid #7c3aed;border-radius:1rem;padding:.7rem .8rem;display:flex;flex-direction:column;gap:.45rem}",
    ".oto-game-help h4{margin:0;font-weight:900;color:#581c87;font-size:1.05rem;text-align:center}",
    ".oto-game-help ol{list-style:decimal outside;margin:0;padding-left:1.3rem;display:flex;flex-direction:column;gap:.35rem}",
    ".oto-game-help li{display:list-item;list-style:decimal outside;font-weight:800;color:#3f2a14;font-size:.92rem;line-height:1.5}",
    ".oto-game-help-btn{border:3px solid #451a03;border-radius:999px;background:#fef3c7;color:#7c2d12;font-weight:900;padding:.1rem .7rem;cursor:pointer;font-family:inherit;font-size:.85rem}",
    ".oto-game-note{font-weight:800;color:#57534e;font-size:.85rem;text-align:center;line-height:1.5}",
    ".oto-escape-board{display:grid;gap:4px;background:linear-gradient(180deg,#1e1b4b,#581c87);border:4px solid #facc15;border-radius:1rem;padding:8px}",
    ".oto-escape-cell{min-width:0;min-height:0;aspect-ratio:1;background:rgba(255,255,255,.14);border-radius:.6rem;display:flex;align-items:center;justify-content:center}",
    ".oto-escape-note{min-width:0;min-height:0;padding:0;width:92%;height:92%;border:3px solid #fff;border-radius:50%;color:#fff;font-weight:900;font-size:1rem;cursor:pointer;font-family:inherit;box-shadow:0 4px 10px rgba(0,0,0,.4)}",
    ".oto-escape-note.shake{animation:oto-shake .4s ease-in-out}",
    "@keyframes oto-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}",
    ".oto-match-board{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px;background:linear-gradient(180deg,#fdf4ff,#fae8ff);border:4px solid #d946ef;border-radius:1rem;padding:8px}",
    ".oto-match-note{min-width:0;min-height:0;padding:0;aspect-ratio:1;border:3px solid rgba(255,255,255,.9);border-radius:.8rem;color:#fff;font-weight:900;font-size:1.35rem;cursor:pointer;font-family:inherit;box-shadow:0 4px 8px rgba(0,0,0,.25)}",
    ".oto-match-note.sel{outline:4px solid #451a03;transform:scale(1.08)}",
    ".oto-match-note.clear{filter:brightness(1.7);transform:scale(1.18)}",
    ".oto-monster-stage{position:relative;height:340px;overflow:hidden;border-radius:1rem;border:4px solid #451a03;background:radial-gradient(ellipse at 50% 38%,#fde68a 0,#7c3aed 42%,#1e1b4b 78%);touch-action:manipulation}",
    ".oto-monster{position:absolute;width:64px;height:64px;border:4px solid #fff;border-radius:50% 50% 46% 46%;color:#fff;font-size:34px;font-weight:900;cursor:pointer;font-family:inherit;box-shadow:0 10px 22px rgba(0,0,0,.45);padding:0}",
    ".oto-ammo-item{position:absolute;z-index:30;width:52px;height:52px;border:3px solid #facc15;border-radius:50%;background:rgba(69,26,3,.75);font-size:26px;cursor:pointer;transform:translate(-50%,-50%);padding:0}",
    ".oto-escape-cell.exit-cell{background:rgba(250,204,21,.4);box-shadow:inset 0 0 0 3px #facc15}",
    ".oto-monster .horn{position:absolute;top:-14px;width:0;height:0;border-left:9px solid transparent;border-right:9px solid transparent;border-bottom:20px solid #facc15;pointer-events:none}",
    ".oto-monster .horn.l{left:6px;transform:rotate(-18deg)}",
    ".oto-monster .horn.r{right:6px;transform:rotate(18deg)}",
    ".oto-monster .eye{position:absolute;top:20px;width:11px;height:14px;border-radius:50%;background:#fff;pointer-events:none}",
    ".oto-monster .eye::after{content:'';position:absolute;left:3px;top:5px;width:5px;height:6px;border-radius:50%;background:#1e1b4b}",
    ".oto-monster .eye.l{left:16px}.oto-monster .eye.r{right:16px}",
    ".oto-monster .mouth{position:absolute;left:50%;top:40px;width:22px;height:11px;transform:translateX(-50%);border:3px solid #1e1b4b;border-top:none;border-radius:0 0 22px 22px;background:#7f1d1d;pointer-events:none}",
    ".oto-monster .belly{position:absolute;left:50%;bottom:2px;transform:translateX(-50%);font-size:19px;line-height:1;color:rgba(255,255,255,.95);text-shadow:0 1px 3px rgba(0,0,0,.5);pointer-events:none}",
    ".oto-monster .hpbar{position:absolute;left:8px;right:8px;bottom:-11px;height:6px;border-radius:99px;background:rgba(0,0,0,.45);overflow:hidden;pointer-events:none}",
    ".oto-monster .hpbar i{display:block;height:100%;background:#4ade80;border-radius:99px}",
    ".oto-monster.fast{border-radius:50% 50% 50% 50% / 58% 58% 42% 42%}",
    ".oto-monster.tank{border-width:6px;border-color:#facc15}",
    ".oto-monster.golden{background:radial-gradient(circle at 35% 30%,#fef9c3,#f59e0b 65%,#b45309)!important}",
    "@media (prefers-reduced-motion:reduce){#oto-bench-overlay .bob,#oto-bench-overlay .note-float,#oto-bench-overlay .next,.oto-escape-note.shake{animation:none}}"
  ].join("\n");
  var styleEl = document.createElement("style");
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  /* ---------- オーバーレイUI ---------- */
  var overlay = null;
  var sceneImg = null, speakerEl = null, lineEl = null, nextEl = null, actionEl = null, speakerImgEl = null;
  /* 屋上セリフ（プリンセスとはなす／ナビゲート／つぎのもくひょう）のあいだだけ、
     セリフを言っているプリンセスのイラストをセリフ枠の上に出す */
  var dialoguePortrait = false;
  var PRINCESS_SPEAKER = { "ユキプリンセス": "yuki", "マヤプリンセス": "maya", "サナエプリンセス": "sanae", "カオリプリンセス": "kaori", "サキプリンセス": "saki", "キタプリンセス": "kita" };
  var dialogueQueue = [], dialogueDone = null, dialogueShown = [], backEl = null;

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
    if (speakerImgEl) {
      var pid = dialoguePortrait ? PRINCESS_SPEAKER[who] : null;
      if (pid && typeof PRINCESS_IMG !== "undefined" && PRINCESS_IMG[pid]) {
        var src = imgSrc(PRINCESS_IMG[pid]);
        if (speakerImgEl.getAttribute("src") !== src) speakerImgEl.src = src;
        speakerImgEl.alt = who;
        speakerImgEl.classList.remove("show");
        void speakerImgEl.offsetWidth;
        speakerImgEl.classList.add("show");
      } else {
        speakerImgEl.classList.remove("show");
      }
    }
  }
  function playDialogue(lines, scene, done) {
    var old = overlay && overlay.querySelector("[data-oto-talkskip]");
    if (old) old.remove();
    if (overlay && isTestMode()) {
      var skipTalk = testButton("テスト：会話をとばす ▶▶", function () { dialogueQueue = []; advanceDialogue(); });
      skipTalk.setAttribute("data-oto-talkskip", "");
      skipTalk.style.cssText += ";position:absolute;right:8px;top:56px;z-index:99990";
      overlay.appendChild(skipTalk);
      var after = done;
      done = function () { if (skipTalk.parentNode) skipTalk.parentNode.removeChild(skipTalk); if (after) after(); };
    }
    dialoguePortrait = true;
    setScene(scene || "bench");
    dialogueQueue = lines.slice();
    dialogueShown = [];
    dialogueDone = done || null;
    actionEl.innerHTML = "";
    advanceDialogue();
  }
  function advanceDialogue() {
    if (!dialogueQueue.length) {
      dialoguePortrait = false;
      if (speakerImgEl) speakerImgEl.classList.remove("show");
      nextEl.style.display = "none";
      var done = dialogueDone; dialogueDone = null;
      if (done) done();
      return;
    }
    var line = dialogueQueue.shift();
    dialogueShown.push(line);
    showLine(line[0], line[1]);
    if (backEl) backEl.style.display = dialogueShown.length > 1 ? "" : "none";
    nextEl.style.display = dialogueQueue.length || dialogueDone ? "" : "none";
    nextEl.textContent = dialogueQueue.length ? "▼ タップ" : "▼";
  }

  /* クリアあと、ベンチに来たときの「うたまもり」さいしゅうけいたいのばめん。
     いしょうがもどるくだり自体はエンディング(ピアノのほしじるし→おとがもどる→
     うたまもり登場→みんなでピアノをかこんで演奏)で見せきるので、ここは
     そのあとのベンチでの再会として話す。エンディング直後に自動では開かない
     (さいごのクライマックスはピアノをかこむみんなの演奏で締める)。 */
  var finalFormManual = false;
  function playFinalForm(s) {
    var hero = callHero(s || getState());
    playDialogue([
      ["ばば", hero + "！ ピアノをかこんでみんなでうたったあの日から、わたしたちはこの『うたまもり』のいしょうのままなのよ"],
      ["じじ", "さいごのフレーズが もどって、おとに よばれて いしょうも かえってきた。あの えんそうは、わかいころを おもいだす いいきょくだったな"],
      ["ばば", "おかあさんたちがちいさいころ、わたしたちは むかし おんがくを まもっていた『うたまもり』だったの。バッハこうちょうに とじこめられて ねむっていた いしょうが、みんなの おかげで めざめたのよ"]
    ], "final", function () {
      playChime(true);
      playDialogue([
        ["じじ", "ばばは きょくのほん、わしは おんぷの つえ。これが、ぜんぶクリアした あかしの さいしゅうけいたいだ"],
        ["ばば", "にあってるかしら？ これからはこのすがたで、ベンチからみんなのおんがくを見まもるわね"]
      ], "final", function () {
        playDialogue([
          ["じじ", "おやつも、きょくクイズも、むかしばなしもいままでどおりだ。さあ、ベンチの 小さな おんがくかいを はじめよう"],
          ["ばば", "うたいたくなったら、いつでもおいで。さいしゅうけいたいの ばばとじじが まってるわよ♪"]
        ], "finalBench", function () { showMenu(); });
      });
    });
  }

  /* バッハこうちょうを たおした直後、キタプリンセスの ピアノ(エンディング)へ行く前に
     かならず ベンチで「うたまもり」さいしゅうけいたいの じじ・ばばに あう。 */
  function playPreEnding(s, done) {
    var hero = callHero(s || getState());
    playDialogue([
      ["ばば", hero + "！ バッハこうちょうを たおしたのね。ほら、わたしたちの いしょうが もどったのよ"],
      ["じじ", "むかし おんがくを まもっていた『うたまもり』のすがただ。バッハこうちょうに とじこめられて、ねむっていたんだ"],
      ["ばば", "おかあさんたちが ちいさいころ、わたしたちは この いしょうで おんがくを まもっていたの。みんなの おかげで めざめたのよ"]
    ], "final", function () {
      playChime(true);
      playDialogue([
        ["じじ", "ばばは きょくのほん、わしは おんぷの つえ。これが ぜんぶクリアした あかしの さいしゅうけいたいだ"],
        ["ばば", "にあってるかしら？ これからは この すがたで、ベンチから みんなの おんがくを 見まもるわね"]
      ], "final", function () {
        playDialogue([
          ["じじ", "さあ、キタプリンセスが ピアノの へやで まっている。さいごの フレーズを とりもどしに いっておいで"],
          ["ばば", "わたしたちも あとから いくわ。みんなで ピアノを かこんで うたいましょう♪"]
        ], "finalBench", done);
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
    dialoguePortrait = false;
    var s = getState();
    var bench = benchOf(s);
    var eps = episodes(s);
    var unread = eps.filter(function (e) { return e.unlock && (bench.readEpisodes || []).indexOf(e.id) === -1; }).length;
    setScene("bench");
    showLine(greeting ? greeting[0] : "ばば",
      greeting ? greeting[1] : callHero(s) + "、よくきたね。ベンチで ひとやすみ していきなさい。");
    nextEl.style.display = "none";
    actionEl.innerHTML = "";
    var menu = el("div", "menu");
    var chestCount = (s.chests || []).length;
    menu.appendChild(menuButton("♪ むかしのきょくクイズ", "ハーモニカと かしのクイズ 5もん", "#db2777", startQuiz));
    menu.appendChild(menuButton("🍙 おやつをもらう", "みんなのHPが +15 かいふくするよ", "#ea580c", giveSnack));
    menu.appendChild(menuButton("🌸 むかしばなしをきく", unread ? "あたらしいはなしが " + unread + "つ あるよ！" : "バッハこうちょうと おかあさんのはなし", "#7c3aed", showEpisodes));
    if (uraOpen(s) && !ura4Found() && genpuReady()) {
      var digButton = menuButton(hasGenpuKey() ? "🗝 ほりだした はこを あける" : genpuLocked() ? "🧰 ほりだした はこ" : genpuMissing().length ? "🔍 うめた 場しょを かんがえる" : "🌳 グラウンドの 木の したを ほる", hasGenpuKey() ? "ひみつの かぎを つかおう！" : genpuLocked() ? "カギが かかっている…ばいてんを のぞいてみよう" : genpuMissing().length ? "たからばこ " + (s.chests || []).length + "/" + CHESTS.length + "・こうちょうの たから " + giftCount() + "/3" : "とおるくんが うめた はこが ありそう…", "#15803d", digGenpu);
      digButton.style.gridColumn = "1 / -1";
      menu.insertBefore(digButton, menu.firstChild);
    }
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
    function pick(list, n) {
      return shuffle(list).slice(0, n);
    }
    var melody = pick(MELODY_QUIZ, 3).map(function (q) { return { kind: "melody", data: q }; });
    var lyric = pick(LYRIC_QUIZ, 2).map(function (q) { return { kind: "lyric", data: q }; });
    var questions = shuffle(melody.concat(lyric));
    var idx = 0, correct = 0;
    playDialogue([
      ["じじ", "よし、ハーモニカで むかしのきょくを ふくぞ。なにのきょくか あててみな。"],
      ["ばば", "かしのもんだいも あるわよ。ぜんぶで 5もん。がんばってね！"]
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
        if (ok) correct++;
        playChime(ok);
        Array.prototype.forEach.call(choices.children, function (b) {
          b.disabled = true;
          if (b.textContent === answer) b.classList.add("correct");
          else if (b === btn) b.classList.add("wrong");
        });
        setScene(ok ? "happy" : "bench");
        showLine(ok ? "ばば" : "じじ",
          (ok ? "せいかい！「" + answer + "」よ。\n" : "ざんねん、せいかいは「" + answer + "」だ。\n") + q.data.comment);
        nextEl.style.display = "none";
        var next = menuButton(idx + 1 < questions.length ? "つぎのもんだいへ ▶" : "けっかをみる ▶", "", "#059669", function () { idx++; ask(); });
        next.className = "wide-btn";
        actionEl.appendChild(next);
      }
      if (q.kind === "melody") {
        showLine("じじ", "（" + (idx + 1) + "もんめ）このメロディーは なにのきょくかな？");
        var play = menuButton("▶ ハーモニカをきく", "なにかいでも きけるよ", "#0284c7", function () { playMelody(q.data.notes); });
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
      var praise = correct === 5 ? "ぜんもんせいかい！ むかしのきょくはかせだな！"
        : correct >= 3 ? "よくしってるねえ。おかあさんも うたうのが じょうずだったのよ。"
        : "むかしのきょくは、きくほど おぼえるものよ。また あそびにきてね。";
      playDialogue([
        ["ばば", "けっかは 5もんなか " + correct + "もんせいかい！" + praise],
        ["じじ", coins > 0 ? "ごほうびに コインを " + coins + "まい やろう。（いま " + ((s.coins || 0) + coins) + "コイン）"
          : "きょうのコインは もうわたしたから、またあしたな。れんしゅうは なにかいでも していいぞ。"]
      ], correct >= 3 ? "happy" : "bench", function () { showMenu(); });
    }
  }

  /* ---------- 2) おやつ（ほん編とういつ: みんなHP+15とすこしだけかい復、ぜんいん満タンならおにぎり+1、1日1かい・テストモードはむせいげん） ---------- */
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
        ["じじ", "HPが あしりないときは、ばいてんのたべものや ほけんしつも つかうんだぞ。"]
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
      ["ばば", allFull ? "みんな げんきいっぱいだね。おにぎりを 1つ もっていきなさい。" : "はい、おやつだよ。みんな HP +" + heal + " かいふくしたね。"],
      ["じじ", "よくかんで たべるんだ。" + callHero(s) + "、いってらっしゃい。"]
    ], "happy", function () { showMenu(); });
  }

  /* ---------- 2) むかしばなし ---------- */
  function showEpisodes() {
    var s = getState();
    var bench = benchOf(s);
    var read = bench.readEpisodes || [];
    setScene("story");
    showLine("ばば", "どのはなしを ききたい？ ぼうけんが すすむほど、あたらしいはなしが きけるようになるのよ。");
    nextEl.style.display = "none";
    actionEl.innerHTML = "";
    var list = el("div", "ep-list");
    episodes(s).forEach(function (ep, i) {
      var b = el("button", ep.unlock ? "" : "locked");
      b.type = "button";
      var mark = !ep.unlock ? "🔒 " : read.indexOf(ep.id) !== -1 ? "✓ " : "🌸 ";
      b.appendChild(document.createTextNode(mark + "だい" + (i + 1) + "はなし（第" + (i + 1) + "話）「" + (ep.unlock ? ep.title : "？？？") + "」"));
      b.appendChild(el("span", "sub", ep.unlock ? (read.indexOf(ep.id) !== -1 ? "もういちど きけるよ" : "あたらしいはなし！") : ep.unlockText));
      if (ep.unlock) {
        b.addEventListener("click", function (ev) {
          ev.stopPropagation();
          var readNow = (benchOf(getState()).readEpisodes || []).slice();
          if (readNow.indexOf(ep.id) === -1) readNow.push(ep.id);
          patchBench({ readEpisodes: readNow });
          playDialogue(ep.lines.slice(), "story", function () { showMenu(); });
        });
      }
      list.appendChild(b);
    });
    actionEl.appendChild(list);
    if (ura4Found()) {
      var again = menuButton("🎬 エンディング「はじまりの がくふ」を みる", "もういちど みられるよ", "#b45309", function () { actionEl.innerHTML = ""; epilogue(function () { showMenu(); }); });
      again.className = "wide-btn";
      actionEl.appendChild(again);
    }
    var back = menuButton("← ベンチに もどる", "", "#57534e", function () { showMenu(); });
    back.className = "wide-btn";
    actionEl.appendChild(back);
  }

  /* ---------- クリアごの うらばなし（バッハこうちょうの わかいころ・とおるくんの ひみつ） ----------
     1しゅうめを クリアした あと（この たんまつで クリアしたことが ある ひと）だけに ひらく。 */
  function uraOpen(s) {
    try {
      var m = window.__otoExtra && window.__otoExtra.meta;
      return !!(m && m.uraOpen());
    } catch (e) { return false; }
  }
  function genpuReady() {
    try { var m = window.__otoExtra.meta; return !!(m && m.flag && m.flag("genpuReady")); } catch (e) { return false; }
  }
  function ura4Found() {
    try { var m = window.__otoExtra.meta; return !!(m && m.flag && m.flag("genpu")); } catch (e) { return false; }
  }
  function hasGenpuKey() {
    try { return !!window.__otoExtra.meta.flag("genpuKey"); } catch (e) { return false; }
  }
  function genpuLocked() {
    try { return !!window.__otoExtra.meta.flag("genpuLocked"); } catch (e) { return false; }
  }
  function giftCount() {
    var n = 0;
    try { ["gift1", "gift2", "gift3"].forEach(function (k) { if (window.__otoExtra.meta.flag(k)) n++; }); } catch (e) {}
    return n;
  }
  function genpuMissing() {
    var st = getState(), chests = (st.chests || []).length, out = [];
    if (chests < CHESTS.length) out.push(["ばば", "1年生からの たからばこが、まだ " + (CHESTS.length - chests) + "こ 見つかって いないわ。「たからさがしの ヒント」を きいてみて。"]);
    var where = { gift1: "ランク2を クリアして、おんがくじゅんびしつ", gift2: "ランク6を クリアして、ちかそうこ", gift3: "ランク8を クリアして、としょしつ" };
    ["gift1", "gift2", "gift3"].forEach(function (k, i) {
      var has = false; try { has = !!window.__otoExtra.meta.flag(k); } catch (e) {}
      if (!has) out.push(["じじ", "こうちょうの たから" + "①②③".charAt(i) + "が まだじゃ。" + where[k] + "を しらべて みるんじゃ。"]);
    });
    return out;
  }
  function recallSlides() {
    return [
        { img: "assets/ending0-treasures.webp", text: "10この たからものと、こうちょうの たからを ならべて みた。これは ぜんぶ、どこかを さしている…。" },
        { img: "assets/ending0-oldphoto.webp", text: "タイムカプセルの むかしの しゃしん。わかい バッハ先生と 子どもたちが、大きな 木の 下で わらって いる。" },
        { img: "assets/ending0-jijibaba.webp", text: "ばば「この 木…グラウンドの 木だわ！ とおるくんは、ここに うめたのね！」" }
    ];
  }
  function digGenpu() {
    if (!hasGenpuKey()) {
      var found = genpuLocked();
      if (!found) {
        var miss = genpuMissing();
        if (miss.length) {
          actionEl.innerHTML = "";
          playDialogue([["じじ", "グラウンドの どこかに、とおるくんが なにか うめた らしいんじゃが…まだ 場しょが わからん。"]].concat(miss), "story", function () { showMenu(); });
          return;
        }
      }
      try { window.__otoExtra.meta.setFlag("genpuLocked"); } catch (e) {}
      actionEl.innerHTML = "";
      var talk = function () {
        playDialogue([
          ["ばば", "ほりだした はこには、カギが かかっているわ。ふつうの カギじゃ あかないみたい。"],
          ["じじ", "ばいてんの ゆうすけおじさんなら、めずらしい カギを あつかっているかもしれん。のぞいてみな。"]
        ], "story", function () { showMenu(); });
      };
      actionEl.innerHTML = "";
      if (found) talk();
      else storySlides(recallSlides(), function () { genpuCinema("find", talk); });
      return;
    }
    var eps = episodes(getState()), ep = null;
    for (var i = 0; i < eps.length; i++) if (eps[i].id === "ura-4") ep = eps[i];
    if (!ep) return;
    var readNow = (benchOf(getState()).readEpisodes || []).slice();
    if (readNow.indexOf("ura-4") === -1) readNow.push("ura-4");
    patchBench({ readEpisodes: readNow });
    actionEl.innerHTML = "";
    genpuCinema("open", function () {
      playDialogue(ep.lines.slice(), "story", function () {
        try { window.__otoExtra.meta.setFlag("genpu"); } catch (e) {}
        epilogue(function () { showMenu(); });
      });
    });
  }
  /* ---------- エピソード0「はじまりの がくふ」の エンディング ---------- */
  /* スライド（え＋ぶん）。s.build が あれば そのばめんで そうさして から つぎへ */
  function isTestMode() { try { return !!(getState().settings || {}).beta; } catch (e) { return false; } }
  function testButton(label, onClick) {
    var b = el("button", "", label); b.type = "button";
    b.style.cssText = "background:#db2777;color:#fff;border:2px solid #fff;border-radius:999px;padding:6px 12px;font-weight:900;font-size:.8rem;font-family:inherit";
    b.addEventListener("click", function (ev) { ev.stopPropagation(); onClick(); });
    return b;
  }
  function storySlides(slides, done, start) {
    ensureAudio();
    var root = el("div", "oto-epi"), i = Math.max(0, Math.min(start || 0, slides.length - 1)), alive = true;
    root.style.cssText = "position:absolute;inset:0;z-index:99995;background:#14091f;overflow-y:auto;text-align:center;color:#fff";
    overlay.appendChild(root);
    var wrap = el("div"); wrap.style.cssText = "min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:14px;box-sizing:border-box";
    root.appendChild(wrap);
    function finish() { if (!alive) return; alive = false; if (root.parentNode) root.parentNode.removeChild(root); done(); }
    function boxStyle(n) { n.style.cssText = "background:#fff;color:#1f2937;border:3px solid #fbbf24;border-radius:18px;padding:12px 14px;font-weight:900;line-height:1.7;max-width:420px;width:100%;box-sizing:border-box"; }
    function show() {
      var s = slides[i];
      wrap.innerHTML = ""; root.scrollTop = 0;
      var img = null;
      root.classList.remove("oto-photo");
      wrap.style.cssText = "min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:14px;box-sizing:border-box";
      if (s.img) {
        img = document.createElement("img"); img.alt = ""; img.src = s.img;
        img.style.cssText = "width:auto;max-width:100%;max-height:" + (s.build && !s.big ? "34vh" : s.build ? "min(62vh, calc(100vh - 260px))" : "62vh") + ";border-radius:16px;object-fit:contain";
        img.onerror = function () { if (s.optional) { slides.splice(i, 1); show(); } else if (img.parentNode) img.parentNode.removeChild(img); };
        wrap.appendChild(img);
      }
      var text = el("div", "", s.text || ""); boxStyle(text); wrap.appendChild(text);
      var next = menuButton(i < slides.length - 1 ? "つぎへ ▶" : (s.last || "つぎへ ▶"), "", "#7c3aed", function () {
        i++; if (i >= slides.length) finish(); else show();
      });
      next.className = "wide-btn";
      if (s.build) { next.style.display = "none"; s.build(wrap, text, function () { next.style.display = ""; wrap.appendChild(next); }); }
      wrap.appendChild(next);
      /* しゃしんの 場面：上に 大きく、下に 文字と ボタン */
      if (s.photo && img && img.parentNode) {
        root.classList.add("oto-photo");
        wrap.style.cssText = "height:100%;display:flex;flex-direction:column;align-items:center;gap:8px;padding:calc(8px + env(safe-area-inset-top,0px)) 10px calc(10px + env(safe-area-inset-bottom,0px));box-sizing:border-box";
        img.style.cssText = "flex:1 1 0;min-height:0;width:100%;object-fit:contain";
        Array.prototype.forEach.call(wrap.children, function (n) { if (n !== img) n.style.flexShrink = "0"; });
      }
      if (isTestMode()) {
        var bar = el("div"); bar.setAttribute("data-oto-testbar", "");
        bar.style.cssText = "position:sticky;top:0;order:-1;z-index:2;display:flex;gap:6px;align-items:center;justify-content:center;flex-wrap:wrap";
        var no = el("span", "", "テスト " + (i + 1) + "/" + slides.length); no.style.cssText = "font-weight:900;font-size:.8rem;background:#000a;border-radius:999px;padding:4px 10px";
        bar.appendChild(no);
        if (i > 0) bar.appendChild(testButton("◀ まえの場面", function () { i--; show(); }));
        bar.appendChild(testButton("つぎの場面 ▶▶", function () { i++; if (i >= slides.length) finish(); else show(); }));
        bar.appendChild(testButton("✕ ぬける", finish));
        wrap.appendChild(bar);
      }
    }
    show();
  }
  function saveButton(url, name) {
    var b = menuButton("📷 この しゃしんを ほぞんする", "", "#16a34a", function () {
      var im = new Image();
      im.onload = function () {
        var c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight;
        c.getContext("2d").drawImage(im, 0, 0);
        c.toBlob(function (blob) {
          if (!blob) return;
          try {
            var file = new File([blob], name, { type: "image/jpeg" });
            if (navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).catch(function () {}); return; }
          } catch (e) {}
          var u = URL.createObjectURL(blob), a = document.createElement("a");
          a.href = u; a.download = name; document.body.appendChild(a); a.click();
          setTimeout(function () { a.remove(); URL.revokeObjectURL(u); }, 2000);
        }, "image/jpeg", 0.92);
      };
      im.src = url;
    });
    b.className = "wide-btn";
    return b;
  }
  /* こうちょうに たからを わたす */
  function buildGifts(wrap, text, ok) {
    var gifts = [
      ["🎼 ハミングの オルゴールを わたす", "こうちょう「この うたは…子どもの ころ、ひとりで うたって いた…。」", [64, 67, 69, 67, 64]],
      ["💮 はなまるの がくふを わたす", "こうちょう「いい うただね、と…はじめて ほめて もらった 日の がくふだ。」", [60, 64, 67, 72]],
      ["💌 そつぎょうせいの 手がみを わたす", "こうちょう「みんな、いまも うたって くれて いるのか。…こえは、きえて いなかったんだな。」", [65, 69, 72, 76]]
    ], n = 0;
    var b = menuButton(gifts[0][0], "", "#d97706", function () {
      var g = gifts[n];
      text.textContent = g[1];
      g[2].forEach(function (m, k) { playNote(m, k * 0.28, 0.7); });
      n++;
      if (n >= gifts.length) { b.style.display = "none"; ok(); return; }
      b.innerHTML = ""; b.appendChild(document.createTextNode(gifts[n][0]));
    });
    b.className = "wide-btn";
    wrap.appendChild(b);
  }
  /* さいごの 1ぎょう：じぶんで 読んで ひく。まちがえたら はじめから（てきとうに おしても とおらない） */
  function buildLastLine(wrap, text, ok) {
    var df = (getState().settings || {}).difficulty;
    var seq = df === "easy" ? [2, 4, 1, 0] : df === "hard" ? [2, 4, 5, 4, 3, 2, 1, 0] : [2, 4, 3, 2, 1, 0];
    var names = ["ド", "レ", "ミ", "ファ", "ソ", "ラ", "シ"], midi = [60, 62, 64, 65, 67, 69, 71];
    var view = el("div"), msg = el("div", "", "左から じゅんに、おんぷを 読んで おしてね。"), pad = el("div"), pos = 0, miss = 0, over = false;
    view.style.cssText = "width:100%;max-width:420px";
    msg.style.cssText = "font-weight:900;color:#fde68a;line-height:1.6";
    pad.style.cssText = "display:grid;grid-template-columns:repeat(4,1fr);gap:.4rem;width:100%;max-width:420px";
    function draw() { view.innerHTML = maneStaff(seq, false, false, pos); }
    names.forEach(function (nm, d) {
      var b = menuButton(nm, "", "#7c3aed", function () {
        if (over) return;
        playNote(midi[d], 0, 0.5);
        if (d === seq[pos]) {
          pos++; draw();
          if (pos >= seq.length) {
            over = true; pad.style.display = "none"; msg.textContent = "ひけた！ さいごの 1ぎょうが うまった！";
            seq.forEach(function (x, k) { playNote(midi[x], 0.6 + k * 0.4, 0.8); });
            ok();
          } else msg.textContent = "いいね！ つぎの おとは？";
          return;
        }
        pos = 0; miss++; draw();
        msg.textContent = "ちがったよ。はじめから もう いちど！" + (miss >= 3 ? " ヒント：五せんの 下に はみ出た せんの おんぷが「ド」だよ。" : "");
      });
      b.setAttribute("data-note", String(d));
      pad.appendChild(b);
    });
    draw();
    [view, msg, pad].forEach(function (n) { wrap.appendChild(n); });
  }
  function epilogue(done, start) {
    var gold = 0;
    try { gold = window.__otoExtra.meta.gold(); } catch (e) {}
    var A = "assets/ending0-";
    storySlides([
      { img: A + "sounds.webp", big: true, text: "10この たからものが、ひとつずつ 音に なって、がくふの まわりを まわりだした。",
        build: function (w, t, ok) { [60, 62, 64, 65, 67, 69, 71, 72, 74, 76].forEach(function (m, k) { playNote(m, k * 0.3, 0.9); }); ok(); } },
      { img: A + "gifts.webp", big: true, text: "でも、ひくい こえが ひとつ 足りない。こうちょうに、3つの たからを とどけよう。", build: buildGifts },
      { img: A + "bachsing.webp", text: "こうちょうが 目を とじて、うたいだした。ずっと 出なかった こえが、もどって きた。" },
      { text: "さいごの 1ぎょうは、きみが ひいて うめよう。", build: buildLastLine },
      { img: A + "rooftop.webp", text: "おくじょうの プリンセスたちの うたも、かさなった。" },
      { img: A + "jijibaba.webp", text: "じじ「ひとりの うたじゃ ない。みんなの うたに なったんじゃな。」" },
      { img: A + "everyone.webp", big: true, photo: true, text: "むかしの しゃしんと おなじ ように、大きな 木の 下で、みんなで もう一ど！",
        build: function (w, t, ok) { w.appendChild(saveButton(A + "everyone.webp", "otoranger-minna.jpg")); ok(); } },
      { img: A + "group3.webp", big: true, photo: true, optional: true, text: "はい、チーズ！",
        build: function (w, t, ok) { w.appendChild(saveButton(A + "group3.webp", "otoranger-minna2.jpg")); ok(); } },
      { text: "", last: "がくえんに もどる", build: function (w, t, ok) {
        t.style.display = "none";
        var h = el("div", "", "おしまい"); h.style.cssText = "font-size:2rem;font-weight:900;color:#fde047;text-shadow:0 0 18px #f59e0b";
        var sub = el("div", "", "エピソード0「はじまりの がくふ」"); sub.style.cssText = "font-weight:900";
        var box = el("div"); box.style.cssText = "background:#fff;color:#1f2937;border:3px solid #fbbf24;border-radius:18px;padding:12px 14px;font-weight:900;line-height:1.8;max-width:420px;width:100%;box-sizing:border-box";
        ["🏅 しょうごう「はじまりの うたまもり」", "きんいろメダル " + gold + "まい", "ここまで あそんで くれて、ありがとう！", "きょうしつ・たいいくかん・ちかそうこ・おくじょうは、これからも なんかいでも あそべるよ。"].forEach(function (x) { box.appendChild(el("div", "", x)); });
        [h, sub, box].forEach(function (n) { w.appendChild(n); });
        try { window.__otoExtra.meta.setFlag("epilogue"); } catch (e) {}
        ok();
      } }
    ], done, start);
  }

  /* ---------- 木の下の げんぷ：この ものがたりの しゅうたいせい（だいえんしゅつ） ---------- */
  function genpuCinema(mode, done) {
    ensureAudio();
    if (!document.getElementById("oto-gp-style")) {
      var st = document.createElement("style"); st.id = "oto-gp-style";
      st.textContent = [
        ".oto-gp{position:absolute;inset:0;z-index:99995;overflow:hidden;background:radial-gradient(ellipse at 50% 70%,#4a2c12 0%,#1c0a00 70%);font-family:inherit;color:#fff;user-select:none}",
        ".oto-gp .tree{position:absolute;top:4%;left:50%;transform:translateX(-50%);font-size:4.5rem;filter:drop-shadow(0 6px 10px rgba(0,0,0,.6))}",
        ".oto-gp .digimg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 62%}",
        ".oto-gp.hasimg .tree,.oto-gp.hasimg .ground,.oto-gp.hasimg .crew{display:none}",
        ".oto-gp .paper img{display:block;width:100%;height:auto;border-radius:8px}",
        ".oto-gp .ground{position:absolute;left:0;right:0;bottom:0;height:42%;background:linear-gradient(180deg,#5a3a1a,#2a1606)}",
        ".oto-gp .crew{position:absolute;left:0;right:0;bottom:30%;text-align:center;font-size:2.1rem;letter-spacing:2px;z-index:1}",
        ".oto-gp .crew span{display:inline-block;animation:oto-gp-dig .7s ease-in-out infinite}",
        "@keyframes oto-gp-dig{0%,100%{transform:rotate(0)}50%{transform:translateY(6px) rotate(-14deg)}}",
        ".oto-gp .stage{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}",
        ".oto-gp .cap{position:absolute;left:4%;right:4%;bottom:5%;background:rgba(255,255,255,.96);color:#1f2937;border:3px solid #fbbf24;border-radius:20px;padding:14px 16px;font-weight:900;font-size:1.05rem;line-height:1.7;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.5)}",
        ".oto-gp .cap.up{bottom:auto;top:calc(76px + env(safe-area-inset-top,0px))}",
        ".oto-gp .cap small{display:block;margin-top:4px;color:#b45309;font-size:.75rem;animation:oto-gp-blink 1s infinite}",
        ".oto-gp .skip{position:absolute;right:10px;top:10px;z-index:3;background:rgba(0,0,0,.5);color:#fff;border:1px solid rgba(255,255,255,.5);border-radius:999px;padding:6px 12px;font-weight:900;font-size:.8rem;font-family:inherit}",
        ".oto-gp.shake{animation:oto-gp-shake .35s}",
        ".oto-gp .flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}",
        ".oto-gp .flash.on{animation:oto-gp-flash 1.2s ease-out}",
        ".oto-gp .rays{position:absolute;left:50%;top:42%;width:150vmax;height:150vmax;margin:-75vmax 0 0 -75vmax;background:repeating-conic-gradient(from 0deg,rgba(253,224,71,.55) 0 6deg,rgba(253,224,71,0) 6deg 18deg);animation:oto-gp-spin 9s linear infinite;opacity:0;transition:opacity 1.2s;mask-image:radial-gradient(circle,#000 0,transparent 55%);-webkit-mask-image:radial-gradient(circle,#000 0,transparent 55%)}",
        ".oto-gp .rays.on{opacity:1}",
        ".oto-gp .box{font-size:7rem;filter:drop-shadow(0 0 30px #fde047);animation:oto-gp-rise 1.6s ease-out both}",
        ".oto-gp .stage .scroll .paper{box-sizing:border-box}",
        ".oto-gp .stage .scroll .paper img{width:auto;max-width:100%;max-height:calc(100dvh - 330px);margin:0 auto}",
        ".oto-gp .scroll{margin-bottom:90px;text-align:center;animation:oto-gp-rise 1.8s ease-out both}",
        ".oto-gp .scroll .ttl{font-size:1.6rem;font-weight:900;color:#fde68a;text-shadow:0 0 18px #f59e0b,0 2px 0 #92400e;margin-bottom:8px}",
        ".oto-gp .paper{background:#fef3c7;border:4px solid #b45309;border-radius:12px;padding:10px 8px;box-shadow:0 0 40px 8px rgba(253,224,71,.65);width:min(92vw,340px)}",
        ".oto-gp .blank{animation:oto-gp-glow 1.4s ease-in-out infinite}",
        ".oto-gp .spark{position:absolute;font-size:1.4rem;animation:oto-gp-float 3.2s linear infinite;opacity:0}",
        ".oto-gp .banner{position:absolute;left:0;right:0;top:calc(2% + env(safe-area-inset-top,0px));text-align:center;font-size:1.45rem;z-index:2;font-weight:900;color:#fde047;text-shadow:0 0 20px #f59e0b,0 3px 0 #92400e;animation:oto-gp-pop 1s ease-out both}",
        "@keyframes oto-gp-blink{50%{opacity:.3}}",
        "@keyframes oto-gp-shake{0%,100%{transform:translate(0)}20%{transform:translate(-7px,5px)}40%{transform:translate(6px,-4px)}60%{transform:translate(-5px,3px)}80%{transform:translate(4px,-2px)}}",
        "@keyframes oto-gp-flash{0%{opacity:.95}100%{opacity:0}}",
        "@keyframes oto-gp-spin{to{transform:rotate(360deg)}}",
        "@keyframes oto-gp-rise{0%{opacity:0;transform:translateY(80px) scale(.5)}100%{opacity:1;transform:none}}",
        "@keyframes oto-gp-glow{50%{fill:#fde047;opacity:.45}}",
        "@keyframes oto-gp-float{0%{opacity:0;transform:translateY(40px)}20%{opacity:1}100%{opacity:0;transform:translateY(-70vh) rotate(25deg)}}",
        "@keyframes oto-gp-pop{0%{opacity:0;transform:scale(.3)}60%{opacity:1;transform:scale(1.15)}100%{transform:scale(1)}}"
      ].join("\n");
      document.head.appendChild(st);
    }
    var root = el("div", "oto-gp"), alive = true, timers = [], waitCb = null;
    function T(fn, ms) { var id = setTimeout(function () { if (alive) fn(); }, ms); timers.push(id); }
    var tree = el("div", "tree", "🌳"), ground = el("div", "ground"), rays = el("div", "rays"),
        stage = el("div", "stage"), flash = el("div", "flash"), cap = el("div", "cap");
    cap.style.display = "none";
    var skip = el("button", "skip", "スキップ ≫");
    var crew = el("div", "crew"), pc;
    crew.appendChild(el("span", "", "🧒")); crew.appendChild(el("span", "", "👨"));
    crew.appendChild(el("span", "", "⛏️"));
    var digImg = document.createElement("img"); digImg.className = "digimg"; digImg.alt = "グラウンドの木の下で、みんなで穴を掘っている"; digImg.draggable = false;
    digImg.onload = function () { root.classList.add("hasimg"); };
    digImg.onerror = function () { if (digImg.parentNode) digImg.parentNode.removeChild(digImg); root.classList.remove("hasimg"); };
    digImg.onerror = function () { digImg.onerror = function () { if (digImg.parentNode) digImg.parentNode.removeChild(digImg); root.classList.remove("hasimg"); }; digImg.src = "assets/genpu-dig-temp.webp"; };
    digImg.src = "assets/genpu2-dig.webp";
    root.appendChild(digImg);
    root.appendChild(tree); root.appendChild(ground); root.appendChild(crew); root.appendChild(rays); root.appendChild(stage);
    root.appendChild(flash); root.appendChild(cap); root.appendChild(skip);
    overlay.appendChild(root);
    function finish() {
      if (!alive) return; alive = false; timers.forEach(clearTimeout);
      if (root.parentNode) root.parentNode.removeChild(root);
      done();
    }
    skip.addEventListener("click", function (ev) { ev.stopPropagation(); finish(); });
    function say(text, next) {
      cap.innerHTML = ""; cap.appendChild(document.createTextNode(text)); cap.appendChild(el("small", "", "▼ タップ"));
      cap.style.display = "block"; waitCb = next;
    }
    function hush() { cap.style.display = "none"; cap.classList.remove("up"); waitCb = null; }
    root.addEventListener("click", function () { if (waitCb) { var f = waitCb; waitCb = null; f(); } });
    function doFlash() { flash.classList.remove("on"); void flash.offsetWidth; flash.classList.add("on"); }
    function shake() { root.classList.remove("shake"); void root.offsetWidth; root.classList.add("shake"); }
    function thud(m) { playNote(m, 0, 0.22); playNote(m - 12, 0, 0.3); }
    function sparkles(n) {
      var ch = ["✨", "⭐", "♪", "♫", "🌟"];
      for (var i = 0; i < n; i++) {
        var s = el("span", "spark", ch[i % ch.length]);
        s.style.left = (5 + Math.random() * 90) + "%"; s.style.bottom = (Math.random() * 30) + "%";
        s.style.animationDelay = (Math.random() * 2.5) + "s";
        root.appendChild(s);
      }
    }
    function staffSvg() {
      var ln = "", y, i;
      for (i = 0; i < 5; i++) { y = 20 + i * 12; ln += '<line x1="6" x2="334" y1="' + y + '" y2="' + y + '" stroke="#78350f" stroke-width="1.5"/>'; }
      var bars = '<line x1="6" x2="6" y1="20" y2="68" stroke="#78350f" stroke-width="2"/><line x1="112" x2="112" y1="20" y2="68" stroke="#78350f" stroke-width="2"/><line x1="218" x2="218" y1="20" y2="68" stroke="#78350f" stroke-width="2"/><line x1="334" x2="334" y1="20" y2="68" stroke="#78350f" stroke-width="2"/>';
      var notes = "", xs = [24, 50, 76, 94, 130, 156, 182, 200], ys = [56, 50, 44, 50, 44, 38, 32, 38];
      for (i = 0; i < xs.length; i++) notes += '<ellipse cx="' + xs[i] + '" cy="' + ys[i] + '" rx="6" ry="4.5" fill="#451a03" transform="rotate(-18 ' + xs[i] + ' ' + ys[i] + ')"/><line x1="' + (xs[i] + 5) + '" x2="' + (xs[i] + 5) + '" y1="' + ys[i] + '" y2="' + (ys[i] - 26) + '" stroke="#451a03" stroke-width="1.6"/>';
      var blank = '<rect class="blank" x="226" y="16" width="102" height="56" rx="6" fill="#fde047" fill-opacity=".25" stroke="#f59e0b" stroke-width="2.5" stroke-dasharray="6 4"/><text x="277" y="52" text-anchor="middle" font-size="26" font-weight="900" fill="#b45309">？</text>';
      return '<svg viewBox="0 0 340 90" width="100%">' + ln + bars + notes + blank + '</svg>';
    }
    function ending() {
      hush(); doFlash(); shake();
      [60, 64, 67, 72, 76, 79, 84].forEach(function (m, k) { playNote(m, k * 0.09, 1.6); });
      playNote(48, 0, 2.2); playNote(55, 0, 2.2);
      skip.style.display = "none";
      var b = el("div", "banner", "📜 ほんとうの がくふを みつけた！");
      root.appendChild(b); sparkles(26);
      T(function () { say("「みんなの うた」の げんぷ。この ものがたりの、いちばん 大きな ひみつを、わたしたちは みつけた。", finish); }, 1800);
    }
    function scrollScene() {
      stage.innerHTML = "";
      var sc = el("div", "scroll");
      sc.appendChild(el("div", "ttl", "📜 みんなの うた"));
      var paper = el("div", "paper");
      var scoreImg = document.createElement("img"); scoreImg.alt = "「みんなの うた」の原譜。最後の1行だけが白紙になっている"; scoreImg.draggable = false;
      scoreImg.onerror = function () { paper.innerHTML = staffSvg(); };
      scoreImg.src = imgSrc("genpu-score-v26.webp");
      paper.appendChild(scoreImg); sc.appendChild(paper);
      stage.appendChild(sc); sparkles(14);
      [60, 64, 67].forEach(function (m) { playNote(m, 0, 3); });
      T(function () { [72, 76, 79].forEach(function (m, k) { playNote(m, k * 0.2, 2.4); }); }, 1200);
      T(function () {
        say("バッハせんせいが さいしょに かいた、ほんものの がくふ…！ さいごの 1ぎょうだけが、まっしろに あいている。", function () {
          say("ここは せんせいも かけなかった ばしょ。みんなの こえで うめる ために、のこして あった あきなんだ。", ending);
        });
      }, 2200);
    }
    /* かぎの かかった はこ（あたらしい 絵が とどくまでの 絵。ひからない） */
    function lockedChestSvg() {
      return '<svg viewBox="0 0 240 190" width="100%" role="img" aria-label="かぎの かかった ふるい はこ">' +
        '<ellipse cx="120" cy="172" rx="112" ry="14" fill="#000" opacity=".45"/>' +
        '<path d="M28 80 Q28 30 120 30 Q212 30 212 80 Z" fill="#6b3f1d" stroke="#2a1606" stroke-width="4"/>' +
        '<rect x="28" y="80" width="184" height="88" rx="6" fill="#7c4a22" stroke="#2a1606" stroke-width="4"/>' +
        '<path d="M28 108H212M28 138H212" stroke="#5a3214" stroke-width="3"/>' +
        '<g fill="#57534e" stroke="#292524" stroke-width="3"><rect x="50" y="36" width="18" height="132"/><rect x="172" y="36" width="18" height="132"/><rect x="28" y="76" width="184" height="12"/></g>' +
        '<g fill="#a8a29e"><circle cx="59" cy="96" r="3"/><circle cx="181" cy="96" r="3"/><circle cx="59" cy="156" r="3"/><circle cx="181" cy="156" r="3"/></g>' +
        '<path d="M104 104 V92 a16 16 0 0 1 32 0 V104" fill="none" stroke="#d6d3d1" stroke-width="7"/>' +
        '<rect x="96" y="102" width="48" height="42" rx="7" fill="#b7791f" stroke="#451a03" stroke-width="3"/>' +
        '<circle cx="120" cy="118" r="6" fill="#1c1917"/><path d="M117 120h6l3 14h-12z" fill="#1c1917"/>' +
        '<path d="M36 46q10-8 22-6M196 160q8-2 12-8" stroke="#8b5e34" stroke-width="5" fill="none"/>' +
        '</svg>';
    }
    function showChest(src, alt, width) {
      stage.innerHTML = "";
      var holder = el("div");
      holder.style.cssText = "width:" + width + ";max-width:420px;margin-bottom:18vh;animation:oto-gp-rise 1s ease-out both";
      var im = document.createElement("img"); im.alt = alt;
      im.style.cssText = "display:block;width:100%;max-height:66vh;object-fit:contain;border-radius:16px";
      im.onerror = function () { holder.innerHTML = lockedChestSvg(); };
      im.src = src; holder.appendChild(im); stage.appendChild(holder);
    }
    function dim() { if (digImg.parentNode) digImg.style.filter = "brightness(.35)"; crew.style.display = "none"; }
    /* はこを 見つける：ここでは まだ ひからせない */
    function findScene() {
      hush(); shake(); thud(24);
      var found = new Image();
      found.onload = function () {
        if (!alive) return;
        if (digImg.parentNode) { digImg.onload = null; digImg.onerror = null; digImg.src = found.src; }
        say("土の 中から、ふるい はこが あらわれた！", lockedScene);
        cap.classList.add("up"); /* はこが かくれないように 上へ */
      };
      found.onerror = function () { if (!alive) return; dim(); showChest("assets/genpu2-locked.webp", "土の 中から でてきた はこ", "72%"); say("土の 中から、ふるい はこが あらわれた！", lockedScene); };
      found.src = "assets/genpu2-found.webp";
    }
    function lockedScene() {
      hush(); dim();
      showChest("assets/genpu2-locked.webp", "じょうまえの かかった ふるい はこ", "90%");
      shake(); thud(38); playNote(33, 0.25, 0.3);
      T(function () { say("ガチャ… ガチャ…。しっかり カギが かかっていて、あかない！", finish); }, 700);
    }
    /* かぎで あける：ひかるのは ここから */
    function openScene() {
      crew.style.display = "none"; hush();
      showChest("assets/genpu2-locked.webp", "じょうまえの かかった ふるい はこ", "90%");
      T(function () {
        say("ひみつの かぎを、かぎあなに さしこむと…", function () {
          hush(); shake(); thud(50); playNote(62, 0.15, 0.2);
          T(function () {
            doFlash(); shake(); rays.classList.add("on"); sparkles(16);
            [55, 59, 62, 67, 71, 74, 79].forEach(function (m, k) { playNote(m, k * 0.11, 1.4); });
            stage.innerHTML = "";
            var bo = document.createElement("img"); bo.src = "assets/ending0-boxopen.webp"; bo.alt = "あいた はこから ひかりが あふれている";
            bo.style.cssText = "max-width:92%;max-height:68%;border-radius:16px;box-shadow:0 0 30px #fde047;animation:oto-gp-rise 1.2s ease-out both";
            stage.appendChild(bo);
            T(function () {
              say("カチャッ！ はこから まぶしい ひかりが あふれだした…！", function () {
                hush(); doFlash(); stage.innerHTML = ""; T(scrollScene, 500);
              });
            }, 900);
          }, 700);
        });
      }, 800);
    }
    function dig(k) {
      var notesLow = [36, 34, 31];
      if (k >= 3) {
        shake(); thud(26); doFlash();
        T(function () {
          say("コツン…！ なにか かたい ものに あたった。", findScene);
        }, 500);
        return;
      }
      cap.style.display = "block"; cap.innerHTML = ""; cap.appendChild(document.createTextNode(["みんなで ざく…", "ざく… ざく…", "オトレンジャー、力を あわせて ざくっ！！"][k]));
      shake(); thud(notesLow[k]);
      T(function () { dig(k + 1); }, 950);
    }
    if (mode === "open") { digImg.onload = null; if (digImg.parentNode) digImg.parentNode.removeChild(digImg); root.classList.remove("hasimg"); tree.style.display = "none"; ground.style.display = "none"; openScene(); return; }
    say("グラウンドの 木の した。とおるくんが うめた ばしょを、オトレンジャーの みんなで ほってみよう！", function () { hush(); T(function () { dig(0); }, 300); });
  }
  function uraEpisodes(s, bench) {
    var open = uraOpen(s), read = (bench && bench.readEpisodes) || [];
    var hint = "クリアごに きかせてあげるね";
    var rank = 0;
    try { rank = window.__otoExtra.meta.uraCleared(); } catch (e) {}
    var step = function (id, need) { return open && (rank >= need || read.indexOf(id) !== -1); };
    var more = function (need) { return open ? "つづきは うらモード ランク" + need + "を クリアしたら きかせてあげるね" : hint; };
    return [
      { id: "ura-1", title: "ひとりぼっちの バッハくん", unlock: open, unlockText: hint,
        lines: [
          ["ばば", "バッハこうちょうはね、こどものころ、ともだちが ひとりも いなかったの。"],
          ["じじ", "あそぶ子も、はなす子も いない。いつも ひとりで、学校の すみで ハミングを していたんだ。"],
          ["ばば", "その ハミングを、ある日 ひとりの せんせいが きいて「いい うただね」と ほめてくれた。うまれて はじめて、おとを ほめられた日だったわ。"],
          ["じじ", "それから おんがくが ともだちに なった。おんがくの おかげで、はじめて 人と はなせて、わらえるように なったんだ。"],
          ["ばば", "だから わかい バッハせんせいは、おんがくも、いっしょに うたってくれる みんなの こえも、ほんとうに 大すきだったのよ。"],
          ["じじ", "おんがくに すくわれたから、こんどは じぶんが だれかを すくう せんせいに なろう。そう きめたんだ。"]
        ] },
      { id: "ura-2", title: "ひとりじめしたい こえ", unlock: step("ura-2", 4), unlockText: more(4),
        lines: [
          ["ばば", "そんな せんせいに とって、いちばん つらかったのが「そつぎょうしき」だったの。"],
          ["じじ", "いっしょに うたってきた 子たちが、まいとし がくえんから いなくなる。あの 大すきな こえが、もう きこえなくなるんだ。"],
          ["ばば", "さいしょは「また あそびに おいで」と わらって みおくっていたわ。でも、ひとりぼっちだった ころの さびしさが、むねの おくで ふくらんでいったのね。"],
          ["じじ", "「ずっと ここに いてほしい」が、「だれにも わたしたくない」に かわっていった。"],
          ["ばば", "いつしか「みんなの こえは わたしの もの」と おもうように なったの。じぶんの がくふどおりに うたわせて、うたいかたまで きめて…。"],
          ["じじ", "ベートーベンきょうとうにも、その きまりを まもらせるように たのんだ。きょうとうは せんせいを しんじて、そのとおりに しどうしたんだ。"],
          ["ばば", "みんなが じゆうに うたって いた がくえんは、そうやって すこしずつ しずかに なっていったわ。"],
          ["じじ", "さいごの 1ぎょうだけは、せんせいも かけなかった。じぶんの こえで うめても、どうしても うたに ならなかったんだ。"],
          ["ばば", "あの 1ぎょうは、みんなの こえで うめるための あきだったから。"]
        ] },
      { id: "ura-3", title: "とおるくんの ひみつの がくふ", unlock: step("ura-3", 7), unlockText: more(7),
        lines: [
          ["じじ", "とおるくんはね、うたが とくいな子じゃ なかった。でも、バッハせんせいの うたう こえが だれよりも 大すきだったんだ。"],
          ["ばば", "みんなの こえを 大じに して、じゆうに うたわせてくれる せんせいが、ほこらしかったのよ。"],
          ["じじ", "だから すぐに 気づいた。せんせいの ようすが おかしい。みんなの がくふを あつめて、じぶんの ほんに とじこめていく。"],
          ["ばば", "ある日、はじめの がくふ…さいごの 1ぎょうが あいている あの がくふを、せんせいが「かして」と いったの。"],
          ["じじ", "とおるくんは おもった。「これを わたしたら、あの 1ぎょうまで せんせいの ものに なってしまう」って。それで うそを ついたんだ。「なくしました」と。"],
          ["ばば", "そして グラウンドの きの したに うめたの。プリンセスたちに たのんで、がくえんじゅうに おもいでの はこを かくして、あとで みんなで さがしだせるように。"],
          ["じじ", "あれが、いまの 10この たからばこだ。ぜんぶ、うめた がくふへ たどりつく ための しるしだったんだよ。"],
          ["ばば", "とおるくんは いまでも、せんせいが きらいなんじゃない。もういちど、じゆうに うたう せんせいに もどってほしいのよ。"],
          ["じじ", "その はこが どこに あるのか…。うらモードで ランク10まで すすんだ とき、きの したが ひかって おしえてくれるはずだ。"]
        ] },
      { id: "ura-4", title: "木の したの はこ", unlock: open && ura4Found(), unlockText: "うらモードで ランク10まで クリアして、木の したを ほると きけるよ",
        lines: [
          ["ばば", "グラウンドの きの したに、もうひとつ、はこが ねむっていたのよ。とおるくんが うめた、いちばん さいしょの がくふ。"],
          ["じじ", "ひらくと、なつかしい じで「みんなの うた」と かいてある。そして さいごの 1ぎょうは、まっしろの まま。"],
          ["ばば", "その したに、とおるくんの ちいさな ひとことが あったわ。「ここは、みんなの こえで うめよう」って。"],
          ["じじ", "ピアノの ほしじるしは、この あきの ばしょを わすれない ための しるしだったんだな。"],
          ["キタプリンセス", "わたし、ずっと『わすれた』と おもっていたの。でも ちがったのね。もともと、だれも かいていない ところだったんだわ。"],
          ["キタプリンセス", "あのとき みんなで うたって うまれた『らーらーらー』は、おもいだしたんじゃなくて、わたしたちが はじめて つくった うただったのよ。"],
          ["じじ", "この 1ぎょうを うめられるのは、みんなの こえだけじゃ。…だが、こえが ひとつ 足りん。"],
          ["ばば", "バッハ先生は、あれから うたえなくなって しまったの。こうちょうの たからを、とどけに いきましょう。"]
        ] }
    ];
  }

  /* プリンセスたちの おちゃかい（クリアご）：はじめて ほめられた日 */
  function showTeaTalk() {
    var st = getState();
    var res = st.rescued || [];
    var has = function (id) { return res.indexOf(id) !== -1; };
    var L = [];
    if (has("yuki")) L.push(["ユキプリンセス", "わたしが いちばん さいしょに ほめられたのよ。バッハせんせいは「きみの うたは たのしいね」って わらってくれたの。"]);
    if (has("maya")) L.push(["マヤプリンセス", "あら、わたしだって！ ダンスで からだを うごかしたら「リズムが いきているね」って ほめてくれたわ。"]);
    if (has("sanae")) L.push(["サナエプリンセス", "わたしは「どうして？」と ききました。そうしたら「いい しつもんだ」って。"]);
    if (has("kaori")) L.push(["カオリプリンセス", "わたしは、ほかの 子が きづかない ちいさな おとを ききわけて、ほめられました。"]);
    if (has("saki")) L.push(["サキプリンセス", "わたしは、うつくしい おとを いろに して えがいたら「きれいな おとだ」って いってくれたわ。"]);
    if (has("kita")) {
      L.push(["キタプリンセス", "みんな、じぶんが いちばん さいしょ みたいに はなすのね。でも せんせいは、だれの ことも おなじように ほめてくれたのよ。"]);
      L.push(["ユキプリンセス", "でも、ほんとうに いちばん さいしょに ほめられたのは だれかしら？"]);
      L.push(["カオリプリンセス", "そういえば…とおるくんが いちばん さいしょだと、きいたことが あるわ。"]);
      L.push(["キタプリンセス", "ええ。とおるくんは、みんなの がっしょうの ならぶ じゅんばんを ぜんぶ おぼえていたの。せんせいは「それも りっぱな おんがくの ちからだよ」と ほめたのよ。"]);
      L.push(["サナエプリンセス", "だから とおるくんは、せんせいが かわっていくのが、だれよりも かなしかったのね。みんなで ならんで うたう がっしょうが、大すきだったから。"]);
    } else {
      L.push(["ユキプリンセス", "ぜんいんが そろったら、もっと ふかい はなしが きけるかもしれないわね。"]);
    }
    playDialogue(L, "rooftop", function () { showRooftop(); });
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
        ["ばば", "ぼうけんが すすんで へやが ひらいたら、また ききにきてね。たからものは " + found.length + "/" + CHESTS.length + " あつまってるわよ。"]
      ], "bench", function () { showMenu(); });
      return;
    }
    if (!chest) {
      playDialogue([
        ["じじ", "たからばこは ぜんぶ 見つけたんだってな。たいしたもんだ！"],
        ["ばば", "おかあさんも たからさがしが 大すきだったのよ。" + callHero(s) + "は にてるわね。"]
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
      lines.push(["ばば", "みつからなかったら、また ききにきてね。もっと くわしく おしえてあげる。"]);
    } else {
      lines.push(["じじ", "とおるくんのヒントと あわせれば、きっと みつかるぞ。"]);
    }
    playDialogue(lines, "bench", function () { showMenu(); });
  }


  /* ---------- おくじょうの あそび（コインも メダルも なし） ---------- */
  var PRINCESS_IMG = {
    yuki: "yuki-v24.webp", maya: "maya-v24.webp", sanae: "sanae-v24.webp",
    kaori: "kaori-v24.webp", saki: "saki-v24.webp", kita: "kita-v24.webp"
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
  var helpSeen = {};
  function gamePanel(title, instruction, help, key, noReopen) {
    dialoguePortrait = false;
    clearGame();
    if (overlay) overlay.classList.add("oto-compact");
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
    var queue = [], pending = false;
    var api = { wrap: wrap, body: body, status: status, whenReady: function (fn) { if (pending) queue.push(fn); else fn(); } };
    if (help && help.length) {
      var card = el("div", "oto-game-help");
      card.appendChild(el("h4", null, "📖 あそびかた"));
      var ol = el("ol");
      help.forEach(function (t) { ol.appendChild(el("li", null, t)); });
      var go = gameButton("わかった！ はじめる ▶", "#059669", function () {
        card.style.display = "none"; body.style.display = "";
        helpSeen[key] = 1;
        if (pending) { pending = false; var q = queue; queue = []; q.forEach(function (f) { f(); }); }
      });
      card.appendChild(go);
      card.appendChild(ol);
      wrap.appendChild(card);
      if (!noReopen) {
        var hb = el("button", "oto-game-help-btn", "？ あそびかた");
        hb.type = "button";
        hb.addEventListener("click", function (ev) { ev.stopPropagation(); card.style.display = ""; body.style.display = "none"; });
        head.insertBefore(hb, status);
      }
      if (!helpSeen[key]) { pending = true; body.style.display = "none"; }
      else card.style.display = "none";
    }
    wrap.appendChild(body);
    var back = menuButton("← おくじょうメニューへ", "", "#57534e", function () { clearGame(); if (overlay) overlay.classList.remove("oto-compact"); showRooftop(); });
    back.className = "wide-btn";
    actionEl.appendChild(wrap);
    actionEl.appendChild(back);
    watchFit(wrap, body);
    return api;
  }
  /* ばんめんを ちぢめて、スクロールしないで ぜんぶ 見えるように する */
  function fitGame(wrap, body) {
    if (!wrap.isConnected || body.style.display === "none") return;
    var t = body.querySelector(".oto-game-canvas,.oto-escape-board,.oto-match-board,.oto-monster-stage");
    if (!t) return;
    var stage = t.classList.contains("oto-monster-stage");
    if (stage) t.style.height = ""; else t.style.width = "";
    for (var i = 0; i < 3; i++) {
      var over = wrap.scrollHeight - wrap.clientHeight;
      if (over <= 0) return;
      var r = t.getBoundingClientRect();
      if (stage) t.style.height = Math.max(170, r.height - over - 1) + "px";
      else {
        t.style.alignSelf = "center";
        t.style.width = Math.max(180, Math.floor(r.width * (r.height - over - 1) / r.height)) + "px";
      }
    }
  }
  function watchFit(wrap, body) {
    if (!window.ResizeObserver) return;
    var waiting = false;
    var ro = new ResizeObserver(function () {
      if (waiting) return;
      waiting = true;
      requestAnimationFrame(function () { waiting = false; fitGame(wrap, body); });
    });
    ro.observe(wrap);
    ro.observe(body);
  }
  function gameButton(label, color, onClick) {
    var b = menuButton(label, "", color, onClick);
    b.className = "wide-btn";
    return b;
  }

  /* 1) おんぷオブジェくずし: ボールを ねらって なげて、つみあがった おんぷを ぜんぶ くずす */
  function recRoof(key, val) {
    try { var m = window.__otoExtra && window.__otoExtra.meta; return m && m.roof(key, val) ? " ★ しんきろく！ ずかんに のこるよ" : ""; } catch (e) { return ""; }
  }
  function countRoof(key) { try { var m = window.__otoExtra && window.__otoExtra.meta; if (m) m.count(key); } catch (e) {} }
  function roofBlockGame(stage) {
    stage = stage || 1;
    var conf = [
      null,
      { cols: 4, rows: 3, hp: 1, balls: 18 },
      { cols: 5, rows: 3, hp: 1, balls: 20 },
      { cols: 5, rows: 4, hp: 1, balls: 20 },
      { cols: 5, rows: 4, hp: 1, hard: 0.3, hpHard: 2, balls: 24 },
      { cols: 6, rows: 4, hp: 1, hard: 0.4, hpHard: 2, balls: 30 },
      { cols: 6, rows: 5, hp: 1, hard: 0.5, hpHard: 2, balls: 32 },
      { cols: 7, rows: 5, hp: 1, hard: 0.5, hpHard: 2, balls: 42 },
      { cols: 7, rows: 6, hp: 1, hard: 0.4, hpHard: 3, balls: 50 }
    ][stage];
    var ui = gamePanel("🎯 おんぷオブジェくずし ステージ" + stage,
      "ゆびで ひっぱって ねらって、はなすと ボールが とぶよ。てんてんの せんが とぶ ほうこうだよ。おんぷの ブロックを ぜんぶ くずしてね！",
      ["がめんを ゆびで おさえて、うしろに ひっぱるよ。ひっぱった はんたいがわに ボールが とぶよ（てんてんの せんが めやす）。",
       "ゆびを はなすと ボールが とんで、ブロックに あたると ブロックが きえるよ。",
       "♥の ある ブロックは かたいよ。♥の かずだけ あてると きえるよ。",
       "ブロックと ブロックの ちょうど あいだに あてると、りょうほうの ブロックが いっしょに きえるよ！ ダブルを ねらおう！",
       "ぜんぶ くずしたら クリア。ボールが なくなったら おしまいだよ。うえの すうじで ステージを えらべるよ。"],
      "block");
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
      var hpv = conf.hp;
      if (conf.hard && ((r0 * 3 + c0 * 5) % 10) < conf.hard * 10) hpv = conf.hpHard;
      blocks.push({
        x: 180 - conf.cols * bw / 2 + c0 * bw + 2, y: 26 + r0 * (bh + 4),
        w: bw - 4, h: bh, hp: hpv, maxHp: hpv,
        color: colors[(r0 + c0) % colors.length], glyph: glyphs[(r0 * 2 + c0) % glyphs.length]
      });
    }
    var ballsLeft = conf.balls, ball = null, aim = null, finished = false, pops = [];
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
      pops = pops.filter(function (p) { return p.t > 0; });
      pops.forEach(function (p) {
        p.t -= 1;
        ctx.globalAlpha = Math.min(1, p.t / 20);
        ctx.fillStyle = "#fde047"; ctx.strokeStyle = "#7c2d12"; ctx.lineWidth = 4;
        ctx.font = "900 22px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.strokeText(p.txt, p.x, p.y - 18 - (40 - p.t) * 0.6); ctx.fillText(p.txt, p.x, p.y - 18 - (40 - p.t) * 0.6);
        ctx.globalAlpha = 1;
      });
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(origin.x, origin.y, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#e11d48"; ctx.font = "900 16px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("♪", origin.x, origin.y + 1);
      if (aim && !ball) {
        ctx.fillStyle = "rgba(253,230,138,0.95)";
        var px = origin.x, py = origin.y, pvx = aim.vx, pvy = Math.min(aim.vy, -2.5);
        for (var pi = 0; pi < 26; pi++) {
          pvy += 0.32; px += pvx; py += pvy;
          if (px < 13 || px > 347) pvx = -pvx;
          if (pi % 2 === 0) { ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill(); }
          if (py > 318) break;
        }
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
        showLine("ユキプリンセス", "ぜんぶ くずれた！ ステージ" + stage + " クリア！" + recRoof("block", stage));
        if (stage < 8) ui.body.appendChild(gameButton("つぎの ステージへ ▶", "#059669", function () { roofBlockGame(stage + 1); }));
        else ui.body.appendChild(gameButton("さいしょから あそぶ", "#059669", function () { roofBlockGame(1); }));
      } else if (ballsLeft <= 0 && !ball) {
        finished = true; playChime(false);
        showLine("ユキプリンセス", "ボールが なくなっちゃった。もういちど チャレンジしてみてね。");
        ui.body.appendChild(gameButton("もういちど ステージ" + stage, "#db2777", function () { roofBlockGame(stage); }));
      }
    }
    /* ぶつりは 1/60びょうごとの うごき。がめんの こうしんが おそい たんまつ（iOS 15など）でも、
       じかんに あわせて なんかいか まとめて うごかして はやさを そろえる */
    var lastT = 0, accT = 0;
    function stepOnce() {
      ball.age = (ball.age || 0) + 1;
      ball.vy += 0.32;
      ball.x += ball.vx; ball.y += ball.vy;
      if (ball.x < 13) { ball.x = 13; ball.vx = Math.abs(ball.vx) * 0.82; }
      if (ball.x > 347) { ball.x = 347; ball.vx = -Math.abs(ball.vx) * 0.82; }
      if (ball.y < 13) { ball.y = 13; ball.vy = Math.abs(ball.vy) * 0.82; }
      function d2(b) {
        var cx = Math.max(b.x, Math.min(ball.x, b.x + b.w));
        var cy = Math.max(b.y, Math.min(ball.y, b.y + b.h));
        return (ball.x - cx) * (ball.x - cx) + (ball.y - cy) * (ball.y - cy);
      }
      var first = null;
      for (var i = blocks.length - 1; i >= 0; i--) {
        if (d2(blocks[i]) < 144) { first = blocks[i]; break; }
      }
      if (first) {
        var hitSet = [first];
        /* ブロックの すきまに ちょうど あたったら、となりの ブロックも いっしょに あたる */
        blocks.forEach(function (o) {
          if (o === first) return;
          var gx = Math.max(0, Math.max(o.x - (first.x + first.w), first.x - (o.x + o.w)));
          var gy = Math.max(0, Math.max(o.y - (first.y + first.h), first.y - (o.y + o.h)));
          if (gx <= 6 && gy <= 6 && d2(o) < 225) hitSet.push(o);
        });
        var cx0 = Math.max(first.x, Math.min(ball.x, first.x + first.w));
        var cy0 = Math.max(first.y, Math.min(ball.y, first.y + first.h));
        hitSet.forEach(function (b, k) {
          b.hp -= 1;
          playNote(64 + (stage * 2) + (b.maxHp - b.hp) * 4 + k * 4, k * 0.06, 0.25);
          if (b.hp <= 0) blocks.splice(blocks.indexOf(b), 1);
        });
        if (hitSet.length > 1) {
          pops.push({ x: ball.x, y: ball.y, t: 40, txt: hitSet.length > 2 ? "トリプル！" : "ダブル！" });
          playNote(84, 0.1, 0.3);
        }
        if (Math.abs(ball.x - cx0) > Math.abs(ball.y - cy0)) ball.vx = -ball.vx * 0.85;
        else ball.vy = -ball.vy * 0.85;
        ball.x += ball.vx * 1.5; ball.y += ball.vy * 1.5;
      }
      return ball.y > 345 || ball.age > 560 || (Math.abs(ball.vx) < 0.55 && Math.abs(ball.vy) < 0.55 && ball.age > 90);
    }
    function step(ts) {
      if (!ball) { draw(); return; }
      var now = typeof ts === "number" ? ts : performance.now();
      if (!lastT) lastT = now;
      accT += Math.min(120, Math.max(0, now - lastT)); lastT = now;
      var over = false, cnt = 0;
      while (accT >= 16.6 && cnt < 6 && ball) {
        accT -= 16.6; cnt++;
        if (stepOnce()) { over = true; break; }
      }
      if (over) { ball = null; pops = []; draw(); endCheck(); return; }
      draw(); status();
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
      aim = null; ballsLeft -= 1; lastT = 0; accT = 16.6;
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
  /* だっしゅつパズルの もんだいを その場で つくる（かならず とける。まえに ある おんぷが じゃまを する ひっかけ つき） */
  function genEscapeNotes(base, n, minDepth, maxFree, minTricky) {
    var D = { R: [1, 0], L: [-1, 0], U: [0, -1], D: [0, 1] };
    var size = base.size, exits = base.exits, cands = [];
    exits.forEach(function (e) {
      var d = D[e.dir];
      for (var k = 1; k <= size; k++) {
        var x = e.x - d[0] * k, y = e.y - d[1] * k;
        if (x < 0 || y < 0 || x >= size || y >= size) break;
        cands.push({ x: x, y: y, dir: e.dir });
      }
    });
    function pathCells(c) {
      var d = D[c.dir], out = [], x = c.x + d[0], y = c.y + d[1];
      while (x >= 0 && y >= 0 && x < size && y < size) { out.push(x + "," + y); x += d[0]; y += d[1]; }
      return out;
    }
    cands.forEach(function (c) { c.path = pathCells(c); });
    var best = null, bestScore = -1e9;
    for (var tr = 0; tr < 300; tr++) {
      var placed = [], occ = {}, ok = true;
      for (var t = 0; t < n; t++) {
        var pool = [], tw = 0;
        cands.forEach(function (c) {
          if (occ[c.x + "," + c.y]) return;
          for (var q = 0; q < c.path.length; q++) if (occ[c.path[q]]) return;
          var blocks = 0, key = c.x + "," + c.y;
          placed.forEach(function (p) { if (p.path.indexOf(key) !== -1) blocks++; });
          var w = 1 + blocks * 3;
          pool.push({ c: c, w: w }); tw += w;
        });
        if (!pool.length) { ok = false; break; }
        var r = Math.random() * tw, pick = pool[pool.length - 1].c;
        for (var pi = 0; pi < pool.length; pi++) { r -= pool[pi].w; if (r <= 0) { pick = pool[pi].c; break; } }
        placed.push(pick); occ[pick.x + "," + pick.y] = true;
      }
      if (!ok) continue;
      var idx = {};
      placed.forEach(function (p, i) { idx[p.x + "," + p.y] = i; });
      var blk = placed.map(function (p) {
        var b = [];
        p.path.forEach(function (k) { if (idx[k] !== undefined) b.push(idx[k]); });
        return b;
      });
      var memo = {};
      function dep(i) { if (memo[i] !== undefined) return memo[i]; return memo[i] = blk[i].length ? 1 + Math.max.apply(null, blk[i].map(dep)) : 0; }
      var depth = Math.max.apply(null, placed.map(function (p, i) { return dep(i); }));
      var free = blk.filter(function (b) { return !b.length; }).length;
      var tricky = placed.filter(function (p, i) { return blk[i].length && p.path[0] !== undefined && idx[p.path[0]] === undefined && blk[i].length >= 1; }).length;
      var score = Math.min(depth, minDepth) * 3 + Math.min(tricky, minTricky) * 2 - Math.max(0, free - maxFree) * 3;
      if (score > bestScore) { bestScore = score; best = placed.map(function (p) { return [p.x, p.y, p.dir]; }); best.stat = { depth: depth, free: free, tricky: tricky }; }
      if (depth >= minDepth && free <= maxFree && tricky >= minTricky) break;
    }
    return best;
  }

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
      { size: 6, exits: [{x:2,y:6,dir:"D"},{x:4,y:-1,dir:"U"},{x:6,y:2,dir:"R"},{x:6,y:4,dir:"R"}],
        notes: [[5,2,"R"],[4,2,"R"],[4,3,"U"],[4,4,"U"],[3,4,"R"],[2,4,"R"],[2,3,"D"],[2,2,"D"],[2,1,"D"],[2,5,"D"],[4,0,"U"],[3,2,"R"],[1,2,"R"],[5,4,"R"],[1,4,"R"]] },
      { size: 6, exits: [{x:-1,y:1,dir:"L"},{x:-1,y:3,dir:"L"},{x:-1,y:4,dir:"L"},{x:1,y:6,dir:"D"},{x:3,y:-1,dir:"U"}],
        notes: [[0,3,"L"],[1,3,"L"],[1,2,"D"],[1,1,"D"],[2,1,"L"],[3,1,"L"],[3,2,"U"],[3,3,"U"],[3,4,"U"],[4,4,"L"],[5,4,"L"],[0,1,"L"],[4,1,"L"],[2,3,"L"],[4,3,"L"],[0,4,"L"],[2,4,"L"],[1,5,"D"],[3,0,"U"]] },
      { size: 7, exits: [{x:1,y:-1,dir:"U"},{x:3,y:7,dir:"D"},{x:5,y:-1,dir:"U"},{x:7,y:1,dir:"R"},{x:7,y:4,dir:"R"}],
        notes: [[6,1,"R"],[5,1,"R"],[5,2,"U"],[5,3,"U"],[5,4,"U"],[4,4,"R"],[3,4,"R"],[3,3,"D"],[3,2,"D"],[3,1,"D"],[2,1,"R"],[1,1,"R"],[1,2,"U"],[1,3,"U"],[1,0,"U"],[1,4,"U"],[1,6,"U"],[3,6,"D"],[3,0,"D"],[5,0,"U"],[5,6,"U"],[4,1,"R"],[0,1,"R"],[6,4,"R"],[2,4,"R"],[0,4,"R"]] },
      { size: 7, exits: [{x:-1,y:2,dir:"L"},{x:-1,y:4,dir:"L"},{x:1,y:-1,dir:"U"},{x:3,y:-1,dir:"U"},{x:4,y:7,dir:"D"},{x:7,y:1,dir:"R"}],
        notes: [[3,0,"U"],[3,1,"U"],[2,1,"R"],[1,1,"R"],[1,2,"U"],[1,3,"U"],[1,4,"U"],[2,4,"L"],[3,4,"L"],[4,4,"L"],[4,3,"D"],[4,2,"D"],[5,2,"L"],[6,2,"L"],[0,2,"L"],[2,2,"L"],[0,4,"L"],[6,4,"L"],[1,0,"U"],[1,6,"U"],[3,2,"U"],[3,6,"U"],[4,6,"D"],[4,0,"D"],[6,1,"R"],[4,1,"R"],[0,1,"R"]] },
      { size: 8, exits: [{x:2,y:-1,dir:"U"},{x:4,y:8,dir:"D"},{x:6,y:-1,dir:"U"},{x:8,y:2,dir:"R"},{x:8,y:3,dir:"R"},{x:8,y:4,dir:"R"},{x:8,y:6,dir:"R"}],
        notes: [[7,3,"R"],[6,3,"R"],[6,4,"U"],[6,5,"U"],[6,6,"U"],[5,6,"R"],[4,6,"R"],[4,5,"D"],[4,4,"D"],[4,3,"D"],[4,2,"D"],[3,2,"R"],[2,2,"R"],[2,3,"U"],[2,4,"U"],[1,4,"R"],[0,4,"R"],[2,0,"U"],[2,6,"U"],[4,7,"D"],[4,1,"D"],[6,0,"U"],[6,2,"U"],[7,2,"R"],[5,2,"R"],[1,2,"R"],[5,3,"R"],[3,3,"R"],[1,3,"R"],[7,4,"R"],[5,4,"R"],[3,4,"R"],[7,6,"R"],[3,6,"R"],[1,6,"R"]] },
      { size: 8, exits: [{x:-1,y:1,dir:"L"},{x:-1,y:2,dir:"L"},{x:-1,y:4,dir:"L"},{x:-1,y:5,dir:"L"},{x:1,y:-1,dir:"U"},{x:3,y:8,dir:"D"},{x:5,y:-1,dir:"U"}],
        notes: [[0,1,"L"],[1,1,"L"],[1,2,"U"],[1,3,"U"],[1,4,"U"],[1,5,"U"],[2,5,"L"],[3,5,"L"],[3,4,"D"],[3,3,"D"],[3,2,"D"],[4,2,"L"],[5,2,"L"],[5,3,"U"],[5,4,"U"],[6,4,"L"],[7,4,"L"],[2,1,"L"],[4,1,"L"],[6,1,"L"],[0,2,"L"],[2,2,"L"],[6,2,"L"],[0,4,"L"],[2,4,"L"],[4,4,"L"],[0,5,"L"],[4,5,"L"],[6,5,"L"],[1,0,"U"],[1,6,"U"],[3,7,"D"],[3,1,"D"],[5,0,"U"],[5,6,"U"]] }
    ];
    var conf = LEVELS[level];
    var GEN = [null, null, [14, 4, 5, 2, 99], [16, 5, 5, 3, 8], [18, 5, 5, 4, 7], [20, 6, 6, 5, 6], [22, 6, 6, 6, 5]][level];
    if (GEN) { var gn = genEscapeNotes(conf, GEN[0], GEN[1], GEN[2], GEN[3]); if (gn) conf = { size: conf.size, exits: conf.exits, notes: gn }; }
    var maxMiss = GEN && GEN[4] < 99 ? GEN[4] : 0, over = false;
    var ui = gamePanel("🧩 おんぷ だっしゅつパズル レベル" + level,
      "いろで むきが きまっているよ。きいろく ひかる マスの ほうに でぐちがあるよ。まえが あいている おんぷから、じゅんばんに タップして にがしてね。",
      ["おんぷには いろと やじるしが ついているよ。あかは みぎ・あおは ひだり・みどりは うえ・きいろは した に すすむよ。",
       "きいろく ひかる マスの さきが でぐち。やじるしの むきに でぐちが ある おんぷだけ にげられるよ。",
       "おんぷを タップすると、やじるしの ほうこうへ すすんで でぐちから でていくよ。",
       "とちゅうに ほかの おんぷが いると とおれないよ。まえが あいている おんぷから じゅんばんに にがそう。",
       "ぜんぶ にがしたら クリア！",
       "レベル3からは、まちがえて タップすると ♥が へるよ。♥が ぜんぶ なくなると やりなおし。ひっかかった おんぷは ゆれて おしえてくれるよ。"],
      "escape");
    var legend = el("div", "oto-game-row");
    Object.keys(DIRS).forEach(function (k) {
      var chip = el("span", "oto-game-legend", DIRS[k].arrow + " " + DIRS[k].name);
      chip.style.background = DIRS[k].color;
      legend.appendChild(chip);
    });
    ui.body.appendChild(legend);
    var notes = conf.notes.map(function (n, i) { return { id: i, x: n[0], y: n[1], dir: n[2], out: false }; });
    var misses = 0;
    var board = el("div", "oto-escape-board");
    board.style.gridTemplateColumns = "repeat(" + conf.size + ", minmax(0,1fr))";
    ui.body.appendChild(board);
    function exitAt(x, y, dir) {
      return conf.exits.some(function (e) { return e.x === x && e.y === y && e.dir === dir; });
    }
    function status() {
      var left = notes.filter(function (n) { return !n.out; }).length;
      ui.status.textContent = "のこり " + left + "こ" + (maxMiss ? " ・ " + "♥".repeat(Math.max(0, maxMiss - misses)) + "♡".repeat(Math.min(maxMiss, misses)) : (misses ? " ・ ミス " + misses + "かい" : ""));
    }
    function render(shakeId, blockId) {
      board.innerHTML = "";
      for (var y = 0; y < conf.size; y++) for (var x = 0; x < conf.size; x++) {
        var isExitCell = conf.exits.some(function (e) {
          var d = DIRS[e.dir];
          return e.x - d.dx === x && e.y - d.dy === y;
        });
        var cell = el("div", "oto-escape-cell" + (isExitCell ? " exit-cell" : ""));
        var note = notes.find(function (n) { return !n.out && n.x === x && n.y === y; });
        if (note) {
          var b = el("button", "oto-escape-note" + (note.id === shakeId || note.id === blockId ? " shake" : ""), "♪" + DIRS[note.dir].arrow);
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
      if (over) return;
      var d = DIRS[note.dir];
      var x = note.x, y = note.y, blocker = null;
      while (true) {
        x += d.dx; y += d.dy;
        if (exitAt(x, y, note.dir)) {
          note.out = true;
          playNote(72 + notes.filter(function (n) { return n.out; }).length * 2, 0, 0.3);
          render(-1);
          if (notes.every(function (n) { return n.out; })) {
            playChime(true);
            showLine("ユキプリンセス", "ぜんぶ にげられた！ レベル" + level + " クリア！" + (misses === 0 ? " ノーミス、すごい！" : " ミスは " + misses + "かいだったよ。") + recRoof("escape", level));
            if (misses === 0) countRoof("escape-nomiss");
            if (level < 6) ui.body.appendChild(gameButton("つぎの レベルへ ▶", "#059669", function () { roofEscapeGame(level + 1); }));
            else ui.body.appendChild(gameButton("さいしょから あそぶ", "#059669", function () { roofEscapeGame(1); }));
          }
          return;
        }
        if (x < 0 || y < 0 || x >= conf.size || y >= conf.size) break;
        blocker = notes.find(function (n) { return !n.out && n.x === x && n.y === y; });
        if (blocker) break;
      }
      misses += 1;
      playChime(false);
      if (maxMiss && misses >= maxMiss) {
        over = true;
        showLine("ユキプリンセス", "♥が なくなっちゃった。ゆれている おんぷが じゃまを していたよ。もういちど あたらしい もんだいで ちょうせんしよう！");
        render(note.id, blocker && blocker.id);
        ui.body.appendChild(gameButton("もういちど レベル" + level, "#db2777", function () { roofEscapeGame(level); }));
        return;
      }
      showLine("ユキプリンセス", "その おんぷは、まえの おんぷに ひっかかってるよ。ゆれている おんぷが じゃまを しているね。");
      render(note.id, blocker && blocker.id);
    }
    var exitNote = el("p", "oto-game-note",
      "きいろく ひかる マスの さきが でぐちだよ。やじるしの むきに でぐちが あって、とちゅうに ほかの おんぷが いない おんぷだけ にげられるよ。");
    ui.body.appendChild(exitNote);
    var lvRow = el("div", "oto-game-row");
    for (var l0 = 1; l0 <= 6; l0++) (function (l0) {
      var b = el("button", "oto-game-chip" + (l0 === level ? " on" : ""), String(l0));
      b.type = "button";
      b.addEventListener("click", function () { roofEscapeGame(l0); });
      lvRow.appendChild(b);
    })(l0);
    ui.body.appendChild(lvRow);
    render(-1);
  }

  /* 3) おんぷ あつめて けすパズル: となりと いれかえて 3つ そろえると おとが なって きえる */
  function roofMatchGame(level) {
    level = level || 1;
    var CONF = [null,
      { kinds: 5, moves: 16, goal: 70 },
      { kinds: 5, moves: 15, goal: 85 },
      { kinds: 6, moves: 15, goal: 90 },
      { kinds: 6, moves: 14, goal: 105 },
      { kinds: 6, moves: 13, goal: 120 }
    ][level];
    var ui = gamePanel("✨ おんぷ あつめて けすパズル レベル" + level,
      "となりどうしの おんぷを タップで いれかえて、おなじ いろ・かたちを 3つ そろえると、おとが なって きえるよ。" + CONF.moves + "てで " + CONF.goal + "こ あつめよう！ 4つ いじょう そろえると 1て ボーナスだよ。",
      ["おんぷを 1つ タップして、つぎに となりの おんぷを タップすると、2つが いれかわるよ。",
       "おなじ いろ・かたちが たて か よこに 3つ いじょう ならぶと、おとが なって きえるよ。",
       "きえた あとに うえから あたらしい おんぷが おちてきて、つづけて そろうと コンボ！",
       "きめられた 手かず（のこり 手）の なかで、もくひょうの かずを あつめたら クリア！ 4つ いじょう そろえると 1て ボーナス。"],
      "match");
    var KINDS = [
      { glyph: "♪", color: "#f43f5e", midi: 60 }, { glyph: "♩", color: "#f59e0b", midi: 62 },
      { glyph: "♬", color: "#22c55e", midi: 64 }, { glyph: "♫", color: "#0ea5e9", midi: 65 },
      { glyph: "𝄞", color: "#8b5cf6", midi: 67 }, { glyph: "𝄢", color: "#ec4899", midi: 69 }
    ].slice(0, CONF.kinds);
    var SIZE = 6, board = [], selected = -1, moves = CONF.moves, collected = 0, busy = false, finished = false;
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
    function status() { ui.status.textContent = "のこり " + moves + "て ・ あつめた " + collected + "/" + CONF.goal + "こ"; }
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
        if (!finished && (collected >= CONF.goal || moves <= 0)) {
          finished = true;
          if (collected >= CONF.goal) {
            playChime(true);
            showLine("ユキプリンセス", CONF.goal + "こ あつまった！ レベル" + level + " クリア！ おんぷの メロディーが きこえるね♪" + recRoof("match", level));
            if (level < 5) ui.body.appendChild(gameButton("つぎの レベルへ ▶", "#059669", function () { roofMatchGame(level + 1); }));
            else ui.body.appendChild(gameButton("さいしょから あそぶ", "#059669", function () { roofMatchGame(1); }));
          } else {
            playChime(false);
            showLine("ユキプリンセス", "おしまい！ " + collected + "/" + CONF.goal + "こだったよ。4つ そろえと れんさで 一気に ふえるよ。もういちど あそんでみてね。");
            ui.body.appendChild(gameButton("もういちど レベル" + level, "#db2777", function () { roofMatchGame(level); }));
          }
        }
        return;
      }
      busy = true;
      var kinds = {};
      set.forEach(function (i) { kinds[board[i]] = true; });
      Object.keys(kinds).forEach(function (k, idx) { playNote(KINDS[k].midi + chain * 2, idx * 0.09, 0.4); });
      collected += set.size;
      if (set.size >= 4 && !finished) { moves += 1; showLine("ユキプリンセス", set.size + "こ そろった！ ボーナスで 1て ふえたよ♪"); }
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
    var lvRow = el("div", "oto-game-row");
    for (var l0 = 1; l0 <= 5; l0++) (function (l0) {
      var b = el("button", "oto-game-chip" + (l0 === level ? " on" : ""), "レベル" + l0);
      b.type = "button";
      b.addEventListener("click", function () { roofMatchGame(l0); });
      lvRow.appendChild(b);
    })(l0);
    ui.body.appendChild(lvRow);
    render(null);
  }

  /* 4) おんぷモンスター シューティング: おくから くる モンスターを うつ。たまアイテムを うつと たまが ふえる */
  function roofMonsterGame() {
    var ui = gamePanel("👾 おんぷモンスター シューティング",
      "おくから おんぷモンスターが ちかづいてくるよ。タップで うってね。⭐たまアイテムを うつと たまが 6こ ふえるよ。はやい子・かたい子・ジグザグの子・きんいろの子も いるよ。10ひき たおすごとに レベルアップ！",
      ["おくから モンスターが ちかづいてくるよ。モンスターを タップして うとう！ ちかづきすぎると ダメだよ。",
       "うつたびに たまが 1こ へるよ。のこりの たまは うえに でているよ。",
       "⭐の たまアイテムを うつと、たまが 6こ ふえるよ。わすれずに ねらおう！",
       "はやい子・かたい子（なんかいか うつ）・ジグザグの子・きんいろの子も いるよ。",
       "10ひき たおすごとに レベルアップ。たまが なくなったら おしまいだよ。"],
      "monster", true);
    var stage = el("div", "oto-monster-stage");
    stage.setAttribute("aria-label", "おんぷモンスターが ちかづいてくる ステージ");
    ui.body.appendChild(stage);
    var ammo = 18, score = 0, spawned = 0, finished = false;
    var monsters = [], items = [];
    var colors = ["#f43f5e", "#8b5cf6", "#0ea5e9", "#22c55e", "#f59e0b", "#ec4899"];
    function level() { return 1 + Math.floor(score / 10); }
    function status() {
      ui.status.textContent = "レベル" + level() + " ・ たま " + ammo + "こ ・ たおした " + score + "ひき";
    }
    function gameOver(reason) {
      if (finished) return;
      finished = true;
      playChime(false);
      showLine("ユキプリンセス", reason + " レベル" + level() + "まで いって、" + score + "ひき たおしたよ。もういちど あそんでみてね。" + recRoof("monster", score));
      ui.body.appendChild(gameButton("もういちど あそぶ", "#db2777", roofMonsterGame));
    }
    function monsterFace(m) {
      m.el.innerHTML = "";
      m.el.appendChild(el("span", "horn l"));
      m.el.appendChild(el("span", "horn r"));
      m.el.appendChild(el("span", "eye l"));
      m.el.appendChild(el("span", "eye r"));
      m.el.appendChild(el("span", "mouth"));
      m.el.appendChild(el("span", "belly", m.glyph));
      if (m.maxHp > 1) {
        var bar = el("span", "hpbar");
        var fill = el("i");
        fill.style.width = Math.round(m.hp / m.maxHp * 100) + "%";
        bar.appendChild(fill);
        m.el.appendChild(bar);
      }
    }
    function spawnMonster() {
      if (finished) return;
      spawned += 1;
      var lv = level();
      var roll = Math.random();
      var type = "normal", hp = 1, speedMul = 1, size = 64, glyph = "♪";
      if (spawned > 6 && roll < 0.10) { type = "golden"; hp = 1; speedMul = 1.5; size = 56; glyph = "★"; }
      else if (spawned > 10 && roll < 0.30) { type = "tank"; hp = 2 + (lv >= 3 ? 1 : 0); speedMul = 0.62; size = 84; glyph = "♬"; }
      else if (spawned > 5 && roll < 0.52) { type = "fast"; hp = 1; speedMul = 1.75; size = 52; glyph = "♩"; }
      else if (spawned > 8 && roll < 0.72) { type = "zigzag"; hp = 1 + (lv >= 4 ? 1 : 0); speedMul = 1.05; size = 62; glyph = "♫"; }
      else if (lv >= 2 && roll < 0.85) { hp = 2; glyph = "♬"; }
      var m = {
        x: 10 + Math.random() * 76, baseX: 0, z: 0, hp: hp, maxHp: hp, type: type, glyph: glyph,
        phase: Math.random() * Math.PI * 2,
        speed: (0.05 + Math.min(0.085, spawned * 0.0032) + Math.random() * 0.022) * speedMul,
        color: colors[spawned % colors.length],
        el: el("button", "oto-monster" + (type !== "normal" ? " " + type : ""))
      };
      m.baseX = m.x;
      m.el.type = "button";
      m.el.style.background = m.color;
      m.el.style.width = size + "px";
      m.el.style.height = size + "px";
      m.el.setAttribute("aria-label", "おんぷモンスターを うつ");
      monsterFace(m);
      m.el.addEventListener("pointerdown", function (ev) { ev.stopPropagation(); shootMonster(m); });
      monsters.push(m);
      stage.appendChild(m.el);
      var interval = Math.max(520, 1450 - spawned * 42 - lv * 70);
      gameTimers.push(setTimeout(spawnMonster, interval));
    }
    function spawnItem() {
      if (finished) return;
      var it = { x: -8, y: 12 + Math.random() * 45, el: el("button", "oto-ammo-item", "⭐") };
      it.el.type = "button";
      it.el.setAttribute("aria-label", "たまアイテムを うつ");
      it.el.addEventListener("pointerdown", function (ev) {
        ev.stopPropagation();
        if (finished || ammo <= 0) return;
        ammo += 6;
        playNote(84, 0, 0.3); playNote(88, 0.1, 0.35);
        showLine("ユキプリンセス", "たまアイテム ゲット！ たまが ふえたよ（のこり " + ammo + "こ）");
        it.el.remove();
        items = items.filter(function (x) { return x !== it; });
        status();
      });
      items.push(it);
      stage.appendChild(it.el);
      gameTimers.push(setTimeout(spawnItem, 4600 + Math.random() * 2400));
    }
    function shootMonster(m) {
      if (finished) return;
      if (ammo <= 0) { gameOver("たまが なくなっちゃった！"); return; }
      ammo -= 1;
      m.hp -= 1;
      playNote(79, 0, 0.18);
      if (m.hp <= 0) {
        var before = level();
        score += 1;
        playNote(88, 0.05, 0.3);
        if (m.type === "golden") {
          ammo += 6;
          playNote(93, 0.12, 0.4);
          showLine("ユキプリンセス", "きんいろモンスターを たおした！ たまが 6こ ふえたよ♪");
        } else if (level() > before) {
          playChime(true);
          showLine("ユキプリンセス", "レベル" + level() + "に あがった！ モンスターが はやく なるよ！");
        }
        m.el.remove();
        monsters = monsters.filter(function (x) { return x !== m; });
      } else {
        m.el.style.filter = "brightness(1.6)";
        setTimeout(function () { m.el.style.filter = ""; }, 140);
        monsterFace(m);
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
        if (m.type === "zigzag") m.x = m.baseX + Math.sin(now / 260 + m.phase) * 13;
        var scale = 0.35 + m.z * 0.16;
        m.el.style.left = Math.max(6, Math.min(94, m.x)) + "%";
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
    ui.whenReady(function () {
      last = performance.now();
      spawnMonster();
      gameTimers.push(setTimeout(spawnItem, 2400));
      gameRaf = requestAnimationFrame(frame);
    });
  }

  /* ---------- おくじょう（ユキプリンセスきゅうしゅつあとにひらく・プリンセスのナビばしょ） ---------- */
  var PRINCESS_NAVI = [
    { id: "yuki", name: "ユキプリンセス", line: "おくじょうは わたしたちの お気に入りのばしょ。かぜのおとを ききながら、すきなきょくを うたいましょう。" },
    { id: "maya", name: "マヤプリンセス", line: "ダンススタジオでは わたしが ナビゲートするわ。おんがくに あわせて、からだで リズムを あらわしましょう。" },
    { id: "sanae", name: "サナエプリンセス", line: "コンピュータしつでは わたしが ナビゲートします。おんがくの しくみを りかいすると、ふよみが もっと たのしくなりますよ。" },
    { id: "kaori", name: "カオリプリンセス", line: "おんがくじゅんびしつでは わたしが ナビゲートします。がっきの おとを せいかくに ききわけるれんしゅうを しましょう。" },
    { id: "saki", name: "サキプリンセス", line: "びじゅつしつでは わたしが ナビゲートするわ。おとの うつくしさを あらわすれんしゅうを しましょう。" },
    { id: "kita", name: "キタプリンセス", line: "さいごのフレーズを おもいださせてくれて ありがとう。おくじょうから みるゆうひと みんなのおんがくが、わたしの たからものです。" }
  ];
  function rescuedPrincesses(st) {
    var rescued = st.rescued || [];
    /* テストモードのあいだは全プリンセスのナビをかくにんできる */
    if (st.settings && st.settings.beta && st.flags && st.flags.betaUnlockAll) return PRINCESS_NAVI.slice();
    return PRINCESS_NAVI.filter(function (pr) { return rescued.indexOf(pr.id) !== -1; });
  }
  /* 5) メロディー ものまね：がくふを おぼえて おなじ じゅんに おす（うらランク3で ひらく） */
  function maneOpen() { try { return window.__otoExtra.meta.uraCleared() >= 3; } catch (e) { return false; } }
  function maneStaff(seq, bass, hidden, done) {
    var W = Math.max(320, 60 + seq.length * 30), s = '<svg viewBox="0 0 ' + W + ' 110" width="100%" style="background:#fff;border-radius:12px" aria-hidden="true">';
    for (var i = 0; i < 5; i++) s += '<line x1="6" x2="' + (W - 6) + '" y1="' + (30 + i * 10) + '" y2="' + (30 + i * 10) + '" stroke="#475569" stroke-width="1.4"/>';
    s += '<text x="10" y="' + (bass ? 40 : 60) + '" font-size="40" font-family="OtoClefs, serif" fill="#1e293b">' + (bass ? "\ue062" : "\ue050") + '</text>';
    seq.forEach(function (d, k) {
      var p = d + (bass ? 3 : -2), x = 62 + k * 30, y = 70 - p * 5, shown = !hidden || k < done;
      if (!shown) { s += '<text x="' + x + '" y="57" text-anchor="middle" font-size="18" font-weight="900" fill="#94a3b8">？</text>'; return; }
      var col = k < done ? "#16a34a" : "#1e293b";
      for (var q = -2; q >= p; q -= 2) s += '<line x1="' + (x - 10) + '" x2="' + (x + 10) + '" y1="' + (70 - q * 5) + '" y2="' + (70 - q * 5) + '" stroke="#475569" stroke-width="1.4"/>';
      var up = p < 6, sx = up ? x + 5.8 : x - 5.8;
      s += '<ellipse cx="' + x + '" cy="' + y + '" rx="6.4" ry="4.8" transform="rotate(-20 ' + x + ' ' + y + ')" fill="' + col + '"/><line x1="' + sx + '" x2="' + sx + '" y1="' + y + '" y2="' + (up ? y - 30 : y + 30) + '" stroke="' + col + '" stroke-width="1.8"/>';
    });
    return s + "</svg>";
  }
  function roofManeGame() {
    var ui = gamePanel("🎼 メロディー ものまね",
      "がくふを おぼえてね。かくれたら、おなじ じゅんばんで おとを おすのよ。",
      ["がくふに おんぷが でるよ。すこし たつと かくれるよ。",
       "おぼえた じゅんに ド〜シの ボタンを おしてね。",
       "ぜんぶ あうと、おんぷが 1つ ふえるよ。",
       "1かいでも まちがえたら おしまい。なんこまで おぼえられるかな？"],
      "mane");
    var bass = Math.random() < 0.4, seq = [], pos = 0, ready = false, best = 0;
    var names = ["ド", "レ", "ミ", "ファ", "ソ", "ラ", "シ"], midi = [60, 62, 64, 65, 67, 69, 71];
    var view = el("div"), msg = el("p", "oto-game-note", ""), pad = el("div"), after = el("div");
    pad.style.cssText = "display:grid;grid-template-columns:repeat(4,1fr);gap:.4rem";
    names.forEach(function (nm, d) {
      var b = gameButton(nm, "#7c3aed", function () { press(d); });
      pad.appendChild(b);
    });
    [view, msg, pad, after].forEach(function (n) { ui.body.appendChild(n); });
    function lock(v) { ready = !v; Array.prototype.forEach.call(pad.children, function (b) { b.disabled = v; b.style.opacity = v ? ".45" : "1"; }); }
    function add() {
      var prev = seq.length ? seq[seq.length - 1] : null, d;
      do { d = Math.floor(Math.random() * 7); } while (d === prev);
      seq.push(d);
    }
    function round() {
      pos = 0; lock(true);
      ui.status.textContent = seq.length + "こ";
      msg.textContent = "よく みて おぼえてね…";
      view.innerHTML = maneStaff(seq, bass, false, 0);
      gameLater(function () {
        view.innerHTML = maneStaff(seq, bass, true, 0);
        msg.textContent = "さあ、じゅんばんに おしてね！";
        lock(false);
      }, 1500 + seq.length * 700);
    }
    function press(d) {
      if (!ready) return;
      playNote(midi[d] - (bass ? 12 : 0), 0, 0.4);
      if (d === seq[pos]) {
        pos++;
        view.innerHTML = maneStaff(seq, bass, true, pos);
        if (pos >= seq.length) { best = seq.length; lock(true); msg.textContent = "せいかい！ 1つ ふえるよ"; gameLater(function () { add(); round(); }, 900); }
        return;
      }
      lock(true);
      view.innerHTML = maneStaff(seq, bass, false, pos);
      countRoof("mane");
      msg.textContent = "ざんねん… " + (pos + 1) + "こめは「" + names[seq[pos]] + "」だったよ。きろく：" + best + "こ" + (best ? recRoof("mane", best) : "");
      after.appendChild(gameButton("もういちど あそぶ", "#db2777", roofManeGame));
    }
    lock(true);
    ui.whenReady(function () { add(); add(); round(); });
  }

  /* 6) おんぷ がったい：おなじ おんぷが くっつくと 2ばいの ながさに なる（うらランク1で ひらく） */
  function suikaOpen() { try { return window.__otoExtra.meta.uraCleared() >= 1; } catch (e) { return false; } }
  var SUIKA = [
    { name: "32ぶおんぷ", r: 17, color: "#fecdd3", midi: 84, pt: 0 },
    { name: "16ぶおんぷ", r: 24, color: "#fed7aa", midi: 79, pt: 1 },
    { name: "8ぶおんぷ", r: 32, color: "#fef08a", midi: 76, pt: 3 },
    { name: "4ぶおんぷ", r: 42, color: "#bbf7d0", midi: 72, pt: 6 },
    { name: "2ぶおんぷ", r: 53, color: "#bae6fd", midi: 67, pt: 10 },
    { name: "ぜんおんぷ", r: 66, color: "#ddd6fe", midi: 64, pt: 15 },
    { name: "ばいぜんおんぷ", r: 80, color: "#fbcfe8", midi: 60, pt: 30 }
  ];
  function suikaFace(ctx, x, y, u, dark) {
    var eye = dark ? "#ffffff" : "#1c1917";
    ctx.fillStyle = eye;
    [-1, 1].forEach(function (d) { ctx.beginPath(); ctx.ellipse(x + d * 3.6 * u, y - 1.4 * u, 1.5 * u, 2 * u, 0, 0, 7); ctx.fill(); });
    ctx.fillStyle = dark ? "#1c1917" : "#ffffff";
    [-1, 1].forEach(function (d) { ctx.beginPath(); ctx.arc(x + d * 3.6 * u + 0.4 * u, y - 2.2 * u, 0.6 * u, 0, 7); ctx.fill(); });
    ctx.fillStyle = "rgba(244,114,182,.85)";
    [-1, 1].forEach(function (d) { ctx.beginPath(); ctx.ellipse(x + d * 6.2 * u, y + 1.6 * u, 1.8 * u, 1.1 * u, 0, 0, 7); ctx.fill(); });
    ctx.strokeStyle = eye; ctx.lineWidth = 1 * u; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(x, y + 1.2 * u, 2 * u, 0.25, Math.PI - 0.25); ctx.stroke();
  }
  function suikaDraw(ctx, level, x, y, r) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = SUIKA[level].color; ctx.strokeStyle = "#451a03"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, 7); ctx.fill(); ctx.stroke();
    var u = r / 20, stem = level <= 3, dark = level <= 3;
    ctx.strokeStyle = "#1c1917"; ctx.lineCap = "round";
    var hx = stem || level === 4 ? -2 * u : 0, hy = level <= 4 ? 4.5 * u : 0;
    var rx = (level <= 4 ? 11.5 : level === 5 ? 15.5 : 11) * u, ry = (level <= 4 ? 9 : level === 5 ? 12.5 : 10) * u;
    if (level <= 4) {
      var sx = hx + rx - 1.2 * u, top = -15.5 * u;
      ctx.lineWidth = 1.8 * u; ctx.beginPath(); ctx.moveTo(sx, hy - u); ctx.lineTo(sx, top); ctx.stroke();
      var flags = level === 0 ? 3 : level === 1 ? 2 : level === 2 ? 1 : 0;
      for (var f = 0; f < flags; f++) {
        var fy = top + f * 3.4 * u;
        ctx.beginPath(); ctx.moveTo(sx, fy); ctx.quadraticCurveTo(sx + 6 * u, fy + 2.5 * u, sx + 4.5 * u, fy + 7 * u); ctx.stroke();
      }
    }
    ctx.beginPath(); ctx.ellipse(hx, hy, rx, ry, level <= 4 ? -0.22 : 0, 0, 7);
    ctx.fillStyle = dark ? "#1c1917" : "#ffffff"; ctx.fill();
    if (!dark) { ctx.lineWidth = 3 * u; ctx.stroke(); }
    suikaFace(ctx, hx, hy, level === 5 ? 1.45 * u : u, dark);
    if (level === 6) {
      ctx.strokeStyle = "#1c1917"; ctx.lineWidth = 1.8 * u;
      [-16, -13.5, 13.5, 16].forEach(function (dx) { ctx.beginPath(); ctx.moveTo(dx * u, -8 * u); ctx.lineTo(dx * u, 8 * u); ctx.stroke(); });
    }
    ctx.restore();
  }
  var REST_NAME = ["32ぶきゅうふ", "16ぶきゅうふ", "8ぶきゅうふ", "4ぶきゅうふ", "2ぶきゅうふ", "ぜんきゅうふ", "ばいぜんきゅうふ"];
  /* 大きい おんぷほど 少し ながまる（たて よこの ひ） */
  var SUIKA_OVAL = [1, 1, 1, 1.14, 1.2, 1.26, 1.2];
  function suikaRestMark(ctx, level, u) {
    ctx.save(); ctx.strokeStyle = "#1c1917"; ctx.fillStyle = "#1c1917"; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.lineWidth = 1.6 * u;
    function line(x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1 * u, y1 * u); ctx.lineTo(x2 * u, y2 * u); ctx.stroke(); }
    if (level === 5) { line(-9, -5, 9, -5); ctx.fillRect(-6 * u, -5 * u, 12 * u, 6 * u); }
    else if (level === 4) { line(-9, 1, 9, 1); ctx.fillRect(-6 * u, -5 * u, 12 * u, 6 * u); }
    else if (level === 6) { line(-9, -7, 9, -7); line(-9, 2, 9, 2); ctx.fillRect(-5 * u, -7 * u, 10 * u, 9 * u); }
    else if (level === 3) {
      ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.moveTo(-2 * u, -12 * u); ctx.lineTo(3 * u, -6 * u); ctx.lineTo(-1 * u, -2 * u);
      ctx.lineTo(3 * u, 3 * u); ctx.quadraticCurveTo(-5 * u, 0, -1 * u, 8 * u); ctx.stroke();
    } else {
      var n = level === 2 ? 1 : level === 1 ? 2 : 3, top = -4 - n * 2.6;
      line(5, top, -1, top + 7 + n * 4.6);
      for (var i = 0; i < n; i++) {
        var y = top + i * 4.6, x = 5 - i * 1.9;
        ctx.beginPath(); ctx.arc((x - 7.5) * u, (y + 1.4) * u, 1.9 * u, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.moveTo((x - 7) * u, (y + 3) * u); ctx.quadraticCurveTo((x - 3) * u, (y + 4) * u, x * u, y * u); ctx.stroke();
      }
    }
    ctx.restore();
  }
  function suikaRestDraw(ctx, level, x, y, r) {
    ctx.save(); ctx.translate(x, y);
    var u = r / 20;
    ctx.fillStyle = "#e7e5e4"; ctx.strokeStyle = "#57534e"; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, 7); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
    ctx.save(); ctx.translate(0, -4 * u); suikaRestMark(ctx, level, u); ctx.restore();
    ctx.strokeStyle = "#44403c"; ctx.lineWidth = 1 * u; ctx.lineCap = "round";
    [-1, 1].forEach(function (d) { ctx.beginPath(); ctx.arc(d * 4 * u, 10 * u, 1.8 * u, 0.2, Math.PI - 0.2); ctx.stroke(); });
    ctx.beginPath(); ctx.arc(0, 13.5 * u, 1.1 * u, 0, 7); ctx.stroke();
    ctx.restore();
  }
  function roofSuikaGame() {
    var ui = gamePanel("🎵 おんぷ がったい",
      "おなじ おんぷを くっつけると、ながさが 2ばいの おんぷに なるのよ。",
      ["ゆびを よこに うごかして ばしょを きめて、はなすと おんぷが おちるよ。",
       "おなじ おんぷ どうしが くっつくと、1つの 大きな おんぷに なるよ。",
       "32ぶ → 16ぶ → 8ぶ → 4ぶ → 2ぶ → ぜん → ばいぜん の じゅんだよ。",
       "ばいぜんおんぷ どうしが くっつくと、きえて 大ボーナス！",
       "きゅうふを おなじ ながさの おんぷに あてると、りょうほう きえるよ。",
       "下の きゅうふを おしてから おとすと つかえるよ。8かい がったいすると 1つ もらえるよ（3つまで）。",
       "あかい せんの 上に おんぷが のこると おしまい。たかい てんを めざそう！"],
      "suika");
    var W = 360, H = 480, LINE = 76;
    var canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H; canvas.className = "oto-game-canvas";
    canvas.setAttribute("aria-label", "おんぷを おとして くっつける ゲーム");
    var msg = el("p", "oto-game-note", "おとす ばしょを えらんでね"), after = el("div");
    var tray = el("div");
    tray.style.cssText = "display:flex;gap:6px;justify-content:center;align-items:center;flex-wrap:wrap;margin:0;min-height:58px";
    ui.body.appendChild(canvas); ui.body.appendChild(tray); ui.body.appendChild(msg); ui.body.appendChild(after);
    var ctx = canvas.getContext("2d");
    var balls = [], score = 0, best = 0, aimX = W / 2, cool = 0, over = false, danger = 0, aiming = false, last = 0, acc = 0, pops = [];
    try { var rec = window.__otoExtra.meta.get("r:suika"); if (rec) best = rec.best; } catch (e) {}
    function pick() { var q = Math.random(); return q < 0.45 ? 0 : q < 0.8 ? 1 : 2; }
    var now = pick(), next = pick();
    var stock = [3], sel = -1, charge = 0, NEED = 8;
    function renderTray() {
      tray.textContent = "";
      var label = el("span", "", "きゅうふ");
      label.style.cssText = "font-weight:900;font-size:13px;color:#44403c";
      tray.appendChild(label);
      stock.forEach(function (lv, i) {
        var bt = el("button"), c = document.createElement("canvas"), t = el("span", "", REST_NAME[lv]);
        bt.type = "button"; bt.setAttribute("data-rest", lv); bt.setAttribute("aria-pressed", sel === i ? "true" : "false");
        bt.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:0;padding:2px 6px;border-radius:12px;border:3px solid " + (sel === i ? "#db2777" : "#a8a29e") + ";background:" + (sel === i ? "#fce7f3" : "#fff");
        c.width = 88; c.height = 88; c.style.width = "34px"; c.style.height = "34px";
        suikaRestDraw(c.getContext("2d"), lv, 44, 44, 42);
        t.style.cssText = "font-size:10px;font-weight:900;color:#44403c";
        bt.appendChild(c); bt.appendChild(t);
        bt.addEventListener("click", function () {
          if (over) return;
          sel = sel === i ? -1 : i; renderTray();
          msg.textContent = sel < 0 ? "おとす ばしょを えらんでね" : SUIKA[lv].name + "に あてると きえるよ";
        });
        tray.appendChild(bt);
      });
      var g = el("span", "", stock.length >= 3 ? "いっぱい" : "つぎまで " + (NEED - charge));
      g.style.cssText = "font-size:12px;font-weight:900;color:#0f766e";
      tray.appendChild(g);
    }
    function earn() {
      if (stock.length >= 3) return;
      if (++charge < NEED) { renderTray(); return; }
      charge = 0;
      var here = balls.filter(function (q) { return !q.rest && q.l < 6; }).map(function (q) { return q.l; });
      var lv = here.length ? here[Math.floor(Math.random() * here.length)] : 2;
      stock.push(lv); renderTray();
      pops.push({ x: W / 2, y: H / 2, r: 30, t: 0.5, text: REST_NAME[lv] + " ゲット！" });
    }
    function body(x, y, l, rest, vy, ang) {
      var r = SUIKA[l].r, k = rest ? 1 : SUIKA_OVAL[l], a = r * Math.sqrt(k), rad = r / Math.sqrt(k), half = a - rad;
      var o = { l: l, rest: !!rest, rad: rad, a: a, half: half, age: 0, pts: [] };
      (half > 0.5 ? [-1, 1] : [0]).forEach(function (d) {
        var qx = x + d * half * Math.cos(ang), qy = y + d * half * Math.sin(ang);
        o.pts.push({ x: qx, y: qy, px: qx + (Math.random() - 0.5) * 0.2, py: qy - vy });
      });
      return o;
    }
    function cx(o) { return o.pts.length > 1 ? (o.pts[0].x + o.pts[1].x) / 2 : o.pts[0].x; }
    function cy(o) { return o.pts.length > 1 ? (o.pts[0].y + o.pts[1].y) / 2 : o.pts[0].y; }
    function angle(o) { return o.pts.length > 1 ? Math.atan2(o.pts[1].y - o.pts[0].y, o.pts[1].x - o.pts[0].x) : 0; }
    function touching(a, b) {
      return a.pts.some(function (p) { return b.pts.some(function (q) { return Math.hypot(p.x - q.x, p.y - q.y) <= a.rad + b.rad + 0.8; }); });
    }
    function status() { ui.status.textContent = score + "てん（ベスト " + Math.max(best, score) + "）"; }
    function clampX(x, l) { var r = SUIKA[l].r; return Math.max(r, Math.min(W - r, x)); }
    function px(ev) { var b = canvas.getBoundingClientRect(); return (ev.clientX - b.left) * W / b.width; }
    canvas.addEventListener("pointerdown", function (ev) { ev.preventDefault(); if (over) return; aiming = true; aimX = px(ev); try { canvas.setPointerCapture(ev.pointerId); } catch (e) {} });
    canvas.addEventListener("pointermove", function (ev) { if (aiming || ev.pointerType === "mouse") aimX = px(ev); });
    canvas.addEventListener("pointercancel", function () { aiming = false; });
    canvas.addEventListener("pointerup", function (ev) {
      ev.preventDefault();
      if (!aiming) return; aiming = false;
      if (over || cool > 0) return;
      if (sel >= 0) {
        var lv = stock[sel];
        balls.push(body(clampX(px(ev), lv), 40, lv, true, 0, 0));
        stock.splice(sel, 1); sel = -1; renderTray();
        msg.textContent = REST_NAME[lv] + "を おとしたよ";
      } else {
        balls.push(body(clampX(px(ev), now), 40, now, false, 0, (Math.random() - 0.5) * 0.8));
        playNote(SUIKA[now].midi, 0, 0.18);
        now = next; next = pick();
      }
      cool = 0.5;
    });
    function merge() {
      for (var i = 0; i < balls.length; i++) for (var j = i + 1; j < balls.length; j++) {
        var a = balls[i], b = balls[j];
        if (a.l !== b.l || (a.rest && b.rest) || !touching(a, b)) continue;
        var l = a.l, x = (cx(a) + cx(b)) / 2, y = (cy(a) + cy(b)) / 2;
        balls.splice(j, 1); balls.splice(i, 1);
        if (a.rest || b.rest) {
          var bonus = SUIKA[l].pt + 5; score += bonus;
          msg.textContent = SUIKA[l].name + " と " + REST_NAME[l] + " は おなじ ながさ。きえた！";
          playNote(84, 0, 0.12); playNote(72, 0.1, 0.3);
          pops.push({ x: x, y: y, r: SUIKA[l].r, t: 0.5, text: "しーん… +" + bonus });
        } else if (l === SUIKA.length - 1) {
          score += 100; msg.textContent = "ばいぜんおんぷ どうしが きえた！ +100てん！";
          [72, 76, 79, 84].forEach(function (m, k) { playNote(m, k * 0.1, 0.8); });
          pops.push({ x: x, y: y, r: 90, t: 0.5, text: "+100" });
          earn();
        } else {
          var n = l + 1, nr = SUIKA[n].r * Math.sqrt(SUIKA_OVAL[n]), nx = Math.max(nr, Math.min(W - nr, x)), ny = Math.min(H - SUIKA[n].r, y);
          var made = body(nx, ny, n, false, -0.6, (angle(a) + angle(b)) / 2 * 0.5); made.age = 1; balls.push(made);
          score += SUIKA[n].pt;
          msg.textContent = SUIKA[l].name + " ＋ " + SUIKA[l].name + " ＝ " + SUIKA[n].name + "！";
          playNote(SUIKA[n].midi, 0, 0.45);
          pops.push({ x: nx, y: ny, r: SUIKA[n].r, t: 0.4, text: "+" + SUIKA[n].pt });
          earn();
        }
        status();
        return true;
      }
      return false;
    }
    function step(h) {
      balls.forEach(function (o) {
        o.pts.forEach(function (p) {
          var vx = (p.x - p.px) * 0.992, vy = (p.y - p.py) * 0.996;
          var sp = Math.hypot(vx, vy); if (sp > 6) { vx *= 6 / sp; vy *= 6 / sp; }
          p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + 1400 * h * h;
        });
        o.age += h;
      });
      for (var it = 0; it < 5; it++) {
        for (var i = 0; i < balls.length; i++) for (var j = i + 1; j < balls.length; j++) {
          var A = balls[i], B = balls[j], ma = A.rad * A.a / A.pts.length, mb = B.rad * B.a / B.pts.length, min = A.rad + B.rad;
          for (var u = 0; u < A.pts.length; u++) for (var v = 0; v < B.pts.length; v++) {
            var p = A.pts[u], q = B.pts[v], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 0.01;
            if (d >= min) continue;
            var k = (min - d) / d * 0.8;
            p.x -= dx * k * mb / (ma + mb); p.y -= dy * k * mb / (ma + mb);
            q.x += dx * k * ma / (ma + mb); q.y += dy * k * ma / (ma + mb);
          }
        }
        balls.forEach(function (o) {
          if (o.pts.length > 1) {
            var p = o.pts[0], q = o.pts[1], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 0.01, k = (d - o.half * 2) / d / 2;
            p.x += dx * k; p.y += dy * k; q.x -= dx * k; q.y -= dy * k;
          }
          o.pts.forEach(function (p) {
            if (p.x < o.rad) p.x = o.rad;
            if (p.x > W - o.rad) p.x = W - o.rad;
            if (p.y > H - o.rad) { p.y = H - o.rad; p.px += (p.x - p.px) * 0.05; }
          });
        });
      }
      for (var m = 0; m < 3 && merge(); m++) {}
      var high = balls.some(function (o) { return o.age > 1.2 && o.pts.some(function (p) { return p.y - o.rad < LINE; }); });
      danger = high ? danger + h : 0;
      if (cool > 0) cool -= h;
      if (danger > 2) end();
    }
    function end() {
      over = true; countRoof("suika");
      msg.textContent = "おしまい！ " + score + "てん" + (score ? recRoof("suika", score) : "");
      after.appendChild(gameButton("もういちど あそぶ", "#db2777", roofSuikaGame));
    }
    function draw() {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "#312e81"; ctx.fillRect(0, 0, W, H);
      ctx.setLineDash([8, 6]); ctx.strokeStyle = danger > 0 && Math.floor(danger * 6) % 2 ? "#fecaca" : "#ef4444"; ctx.lineWidth = danger > 0 ? 4 : 2;
      ctx.beginPath(); ctx.moveTo(0, LINE); ctx.lineTo(W, LINE); ctx.stroke(); ctx.setLineDash([]);
      balls.forEach(function (o) {
        if (o.rest) { suikaRestDraw(ctx, o.l, cx(o), cy(o), o.rad); return; }
        var k = SUIKA_OVAL[o.l];
        ctx.save(); ctx.translate(cx(o), cy(o)); ctx.rotate(angle(o)); ctx.scale(Math.sqrt(k), 1 / Math.sqrt(k));
        suikaDraw(ctx, o.l, 0, 0, SUIKA[o.l].r); ctx.restore();
      });
      if (!over) {
        var held = sel >= 0 ? stock[sel] : now, x = clampX(aimX, held);
        ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x, 40); ctx.lineTo(x, H); ctx.stroke();
        ctx.globalAlpha = cool > 0 ? 0.35 : 1; (sel >= 0 ? suikaRestDraw : suikaDraw)(ctx, held, x, 40, SUIKA[held].r); ctx.globalAlpha = 1;
        ctx.fillStyle = "#e0e7ff"; ctx.font = "900 13px sans-serif"; ctx.textAlign = "right"; ctx.fillText("つぎ", W - 50, 30);
        suikaDraw(ctx, next, W - 26, 26, 19);
      }
      pops.forEach(function (p) {
        ctx.globalAlpha = Math.max(0, p.t * 2.2);
        ctx.strokeStyle = "#fde047"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + (0.5 - p.t) * 40, 0, 7); ctx.stroke();
        ctx.fillStyle = "#fde047"; ctx.font = "900 18px sans-serif"; ctx.textAlign = "center"; ctx.fillText(p.text, p.x, p.y - p.r - 4);
        ctx.globalAlpha = 1;
      });
    }
    function loop(t) {
      if (!canvas.isConnected) return;
      var dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t; acc += dt;
      while (acc >= 1 / 120) { if (!over) step(1 / 120); acc -= 1 / 120; }
      pops = pops.filter(function (p) { p.t -= dt; return p.t > 0; });
      draw();
      gameRaf = requestAnimationFrame(loop);
    }
    canvas.suikaState = { balls: balls, make: body };
    status(); renderTray(); draw();
    ui.whenReady(function () { gameRaf = requestAnimationFrame(loop); });
  }

  function rooftopOpen(s) {
    return (s.rescued || []).indexOf("yuki") !== -1 ||
      !!(s.settings && s.settings.beta && s.flags && s.flags.betaUnlockAll);
  }
  function showRooftop() {
    dialoguePortrait = false;
    clearGame();
    if (overlay) overlay.classList.remove("oto-compact");
    var st = getState();
    var princesses = rescuedPrincesses(st);
    setScene("rooftop");
    showLine("ユキプリンセス", callHero(st) + "、おくじょうへ ようこそ。プリンセス " + princesses.length + "ひとで、おちゃを のみながら ゆうひを みているのよ。あそびも あるわ。");
    nextEl.style.display = "none";
    actionEl.innerHTML = "";
    /* きゅうしゅつした プリンセスの かずで ティータイムの えが かわる（1〜6にん） */
    var teaCount = PRINCESS_NAVI.filter(function (pr) { return (st.rescued || []).indexOf(pr.id) !== -1; }).length;
    if (teaCount < 1) teaCount = princesses.length || 1;
    if (teaCount > 6) teaCount = 6;
    var tea = el("img", "oto-tea-img");
    tea.src = imgSrc("rooftop-tea" + teaCount + "-v22.webp");
    tea.alt = "おくじょうで ティータイムする プリンセスたち（" + teaCount + "にん）";
    actionEl.appendChild(tea);
    var menu = el("div", "menu");
    menu.appendChild(menuButton("♛ プリンセスとはなす", "きょうしつのナビゲートを きく", "#7c3aed", function () {
      var lines = princesses.map(function (pr) { return [pr.name, pr.line]; });
      playDialogue(lines, "rooftop", function () { showRooftop(); });
    }));
    if (uraOpen(st)) menu.appendChild(menuButton("🫖 おちゃかいの うらばなし", "はじめて ほめられた日", "#be185d", showTeaTalk));
    menu.appendChild(menuButton("🗺 つぎのもくひょうをきく", "プリンセスの ナビゲート", "#0284c7", function () {
      var cleared = (st.bossCleared || []).length;
      var chestLeft = CHESTS.length - (st.chests || []).length;
      var goal = cleared < 6
        ? "つぎは " + (cleared + 1) + "ねんせいの チャレンジね。きょうしつで きょくを クリアして、ボスに ちょうせんしましょう。"
        : (st.finalStage || 0) < 2
          ? "おんがくしつで さいしゅうけっせんよ。みんなのおとを しんじて、さいごのフレーズを おもいだしてね。"
          : "ぼうけんは おわったけれど、メダルや たからものあつめは まだまだ つづくわ。";
      var lines = [["ユキプリンセス", goal]];
      if (chestLeft > 0) lines.push(["ユキプリンセス", "たからものは あと " + chestLeft + "こ。とおるおじさんや ばばとじじに ヒントを きいてみて。"]);
      if (chestLeft === 0) lines.push(["ユキプリンセス", "たからものは ばっちりね！ ずかんを みて、もうすぐ そろうものを さがしてみて。"]);
      playDialogue(lines, "rooftop", function () { showRooftop(); });
    }));
    actionEl.appendChild(menu);
    var gamesTitle = el("p", "oto-game-note", "🎮 おくじょうの あそび（コインも メダルも ない、ただの あそびだよ）");
    actionEl.appendChild(gamesTitle);
    var games = el("div", "menu");
    games.appendChild(menuButton("🎯 おんぷオブジェくずし", "ボールを ねらって ぜんぶ くずす", "#e11d48", function () { roofBlockGame(1); }));
    games.appendChild(menuButton("🧩 おんぷ だっしゅつ", "いろの むきで でぐちへ にがす", "#0891b2", function () { roofEscapeGame(1); }));
    games.appendChild(menuButton("✨ おんぷ あつめて けす", "3つ そろえると おとが なって きえる", "#d946ef", roofMatchGame));
    games.appendChild(menuButton("👾 モンスター シューティング", "たまアイテムを うって たまを ふやす", "#7c3aed", roofMonsterGame));
    if (uraOpen(st)) games.appendChild(maneOpen()
      ? menuButton("🎼 メロディー ものまね", "がくふを おぼえて、なんこまで いけるかな", "#b45309", roofManeGame)
      : menuButton("🔒 メロディー ものまね", "うらモード ランク3を クリアすると あそべるよ", "#78716c", function () {}));
    if (uraOpen(st)) games.appendChild(suikaOpen()
      ? menuButton("🎵 おんぷ がったい", "おなじ おんぷを くっつけて 大きくしよう", "#0d9488", roofSuikaGame)
      : menuButton("🔒 おんぷ がったい", "うらモード ランク1を クリアすると あそべるよ", "#78716c", function () {}));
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
    sceneImg.alt = mode === "rooftop" ? "ゆうひのおくじょうテラスとピアノ、ほしじるし" : isCleared(s) ? "うたまもりのさいしゅうけいたいのいしょうでこうていのベンチにすわる ばばと じじ" : "こうていのベンチにすわる ばばと じじ";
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
    backEl = el("button", "", "◀ もどる");
    backEl.type = "button";
    backEl.style.cssText = "display:none;margin-top:.35rem;background:#0ea5e9;color:#fff;border:none;border-radius:999px;padding:.3rem .9rem;font-weight:900;font-size:.85rem;font-family:inherit";
    backEl.addEventListener("click", function (ev) {
      ev.stopPropagation();
      if (dialogueShown.length < 2) return;
      var cur = dialogueShown.pop(), prev = dialogueShown.pop();
      dialogueQueue.unshift(cur); dialogueQueue.unshift(prev);
      advanceDialogue();
    });
    dialogue.appendChild(speakerEl);
    dialogue.appendChild(lineEl);
    dialogue.appendChild(nextEl);
    dialogue.appendChild(backEl);
    dialogue.setAttribute("role", "button");
    dialogue.setAttribute("aria-label", "つぎの おはなしへ");
    dialogue.addEventListener("click", function (ev) { ev.stopPropagation(); advanceDialogue(); });
    overlay.addEventListener("click", function (ev) {
      if (ev.target.closest && ev.target.closest("button")) return;
      if (dialogueQueue.length || dialogueDone) advanceDialogue();
    });
    actionEl = el("div");
    actionEl.style.display = "flex";
    actionEl.style.flexDirection = "column";
    actionEl.style.gap = ".55rem";
    speakerImgEl = el("img", "speaker-img");
    speakerImgEl.alt = "";
    speakerImgEl.draggable = false;
    panel.appendChild(speakerImgEl);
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
        ["ばば", hero + "！ こっちこっち。こうていのベンチで まってたのよ。わたしは「ばば」。"],
        ["じじ", "わしは「じじ」だ。" + (s.hero === "uta" || s.hero === "ito" ? "おまえたちの おじいちゃんだ。" : "うたといとの おじいちゃんでな、がくえんのみんなを みまもってる。")],
        ["ばば", motherLabel(s) + "の ちいさいころから、このがくえんのことを よく しってるの。バッハこうちょうの むかしのはなしもね…。"],
        ["じじ", "むかしのきょくクイズに、おやつに、むかしばなし、たからさがしのヒント。なんでも きいてくれ。"]
      ], "bench", function () { showMenu(); });
    } else {
      var eps = episodes(s);
      var unread = eps.filter(function (e) { return e.unlock && (bench.readEpisodes || []).indexOf(e.id) === -1; }).length;
      showMenu(["ばば", callHero(s) + "、いらっしゃい。" + (unread ? "あたらしい むかしばなしが あるわよ。" : isCleared(s) ? "うたまもりのすがたで まってたわよ。きょうは なにを していく？" : "きょうは なにを していく？")]);
    }
  }
  function openRooftop() {
    if (overlay) return;
    ensureAudio();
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
      ["じじ", "プリンセスを たすけたら、のぼれるように なるぞ。まずは きょうしつで がんばるんだ。"]
    ], "rooftop", function () { closeOverlay(); });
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
      var rb = document.querySelector(".oto-plan-roofbar");
      if (rb) rb.remove();
      return;
    }
    var plan = document.querySelector(".plan-corridor");
    if (!plan) return;
    if (plan.scrollLeft || plan.scrollTop) { plan.scrollLeft = 0; plan.scrollTop = 0; }
    if (!overlay && document.body.style.overflow === "hidden") document.body.style.overflow = "";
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
        benchBtn.style.left = "24%";
        benchBtn.style.top = "61%";
        var img = el("img");
        img.alt = "";
        img.setAttribute("aria-hidden", "true");
        img.draggable = false;
        benchBtn.appendChild(img);
        benchBtn.appendChild(el("span", "lbl", "🌳 こうていの ベンチ"));
        benchBtn.addEventListener("click", function (ev) { ev.stopPropagation(); openOverlay(); });
        /* ゆびが すこし うごいても、スクロールや ドラッグに ならず ひらく */
        var bt0 = null;
        benchBtn.addEventListener("touchstart", function (ev) {
          ev.stopPropagation();
          var t = ev.touches && ev.touches[0];
          bt0 = t ? { x: t.clientX, y: t.clientY, at: Date.now() } : null;
        }, { passive: true });
        benchBtn.addEventListener("touchend", function (ev) {
          ev.stopPropagation();
          var t = ev.changedTouches && ev.changedTouches[0];
          var ok = bt0 && t && Math.hypot(t.clientX - bt0.x, t.clientY - bt0.y) < 40 && Date.now() - bt0.at < 1500;
          bt0 = null;
          if (ok) { ev.preventDefault(); openOverlay(); }
        });
        benchBtn.addEventListener("touchcancel", function () { bt0 = null; });
        benchBtn.addEventListener("dragstart", function (ev) { ev.preventDefault(); });
        benchBtn.addEventListener("contextmenu", function (ev) { ev.preventDefault(); });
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
    /* 屋上への入口は上タブ「おくじょう」と階段の上ボタンに一本化。
       旧版が差し込んだ紫の入口ボタンが残っていたら消す。 */
    document.querySelectorAll(".oto-plan-roofbar, .oto-plan-roof").forEach(function (n) { n.remove(); });
    /* エンディングのさいごはピアノをかこむみんなの演奏で締めるので、
       マップへもどった直後にベンチを自動では開かない。うたまもりの
       さいしゅうけいたいは、ベンチに来たときに見られる。 */
  }
  /* テストモードのぜんがめんジャンプからちょくせつあけるようにこうかい */
  window.__otoBenchOverlay = {
    open: openOverlay,
    openRooftop: openRooftop,
    close: closeOverlay,
    /* バッハ撃破 → ベンチで最終形態 → エンディング の順にするための入口 */
    preEnding: function (onDone) {
      closeOverlay();
      finalFormManual = true;
      openOverlay();
      finalFormManual = false;
      patchBench({ met: true, finalFormSeen: true });
      playPreEnding(getState(), function () {
        closeOverlay();
        if (onDone) onDone();
      });
    },
    finalForm: function () {
      closeOverlay();
      finalFormManual = true;
      openOverlay();
      finalFormManual = false;
      playFinalForm(getState());
    },
    /* テストモードのぜんがめんジャンプ専用：二周目（穴掘り・うらばなし・おちゃかい・屋上ゲーム）へ直接 */
    dig: function () {
      closeOverlay();
      patchBench({ met: true, finalFormSeen: true });
      openOverlay();
      digGenpu();
    },
    benchMenu: function () {
      closeOverlay();
      patchBench({ met: true, finalFormSeen: true });
      openOverlay();
      showMenu();
    },
    episodes: function () {
      closeOverlay();
      patchBench({ met: true, finalFormSeen: true });
      openOverlay();
      showEpisodes();
    },
    episode: function (id) {
      closeOverlay();
      patchBench({ met: true, finalFormSeen: true });
      openOverlay();
      var eps = episodes(getState()), ep = null;
      for (var i = 0; i < eps.length; i++) if (eps[i].id === id) ep = eps[i];
      if (ep) playDialogue(ep.lines.slice(), "story", function () { showMenu(); });
      else showEpisodes();
    },
    epilogue: function (start) {
      closeOverlay();
      patchBench({ met: true, finalFormSeen: true });
      openOverlay();
      actionEl.innerHTML = "";
      epilogue(function () { showMenu(); }, start || 0);
    },
    /* テストモード：場面を 1つずつ ひらく */
    recall: function (start) {
      closeOverlay();
      patchBench({ met: true, finalFormSeen: true });
      openOverlay();
      actionEl.innerHTML = "";
      storySlides(recallSlides(), function () { showMenu(); }, start || 0);
    },
    cinema: function (mode) {
      closeOverlay();
      patchBench({ met: true, finalFormSeen: true });
      openOverlay();
      actionEl.innerHTML = "";
      genpuCinema(mode, function () { showMenu(); });
    },
    teaTalk: function () {
      closeOverlay();
      openOverlay("rooftop");
      showTeaTalk();
    },
    roofGame: function (kind) {
      closeOverlay();
      openOverlay("rooftop");
      if (kind === "block") roofBlockGame(1);
      else if (kind === "escape") roofEscapeGame(1);
      else if (kind === "match") roofMatchGame(1);
      else if (kind === "monster") roofMonsterGame();
      else if (kind === "mane") roofManeGame();
      else if (kind === "suika") roofSuikaGame();
      else showRooftop();
    }
  };
  var observer = new MutationObserver(function () {
    /* 自分が差し込んだ要素の変更で再発火しないよう、いったん止めてから実行する */
    observer.disconnect();
    try { tryInsertEntry(); } finally {
      observer.observe(document.documentElement, { childList: true, subtree: true });
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  setInterval(tryInsertEntry, 1200);
  tryInsertEntry();
})();
