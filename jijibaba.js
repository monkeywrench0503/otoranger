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
          ["ばば", "だから " + hero + "が うたうと、おんぷが よってくるの。おかあさん譲りの こえなのよ。"],
          ["じじ", "バッハこうちょうも わかいころ、そのうたを きいてたんだ。…でもね、あのうたの さいごのフレーズだけ、かしも メロディーも、だれも おもいでせなくなっちまったんだよ。"]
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
          ["じじ", "バッハこうちょうはね、わかいころは わらって みんなと がっしょうしてたんだ。こうていいっぱいに こえが ひびいてなあ。"],
          ["ばば", "ある日、こうちょうのきょくだけが おおきく はくしゅされて、ほかのひとの うたが ちいさく なっちゃったの。それからよ、「じぶんのきょくだけが いちばん」って 思い込んだのは。"],
          ["じじ", "ほんとうは 怖かったんだろうな。じぶんのおんがくが 消えちゃうのが。だから ぜんぶを いっさつの がくふに 閉じ込めようとした。"],
          ["ばば", "でもね、閉じ込めたうたは うたじゃ なくなるの。みんなで うたってこそ、おんがくなのよ。"]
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
          ["ばば", "ベートーベンきょうとうはね、こどものころ いちどだけ、えんそう会で はくを まちがえて 泣いたことが あるの。"],
          ["じじ", "それから「まちがえたら ダメだ」って、メトロノームみたいに きっちり 生きてきた。バッハこうちょうが、それを 褒めたんだ。"],
          ["ばば", "でも はくはね、まちがえないための ものじゃ ないの。みんなで いっしょに あるくための ものよ。"],
          ["じじ", "きょうとうに 会ったら、おもいでしてやりな。あのひとも、ほんとうは みんなと うたいたかったんだって。"]
        ]
      },
      {
        id: "missing-last-note", title: "ピアノの ほし印と さいごのフレーズ", unlock: cleared >= 4, unlockText: locked,
        lines: [
          ["じじ", "おんがくしつの ピアノにはね、小さな ほし印が ついてる。まだ あっていない プリンセスが、こどものころに つけた印だ。"],
          ["ばば", "あの子たちの うたには、さいごのフレーズが あったの。かしも メロディーも、みんなで うたうための いっせつよ。でもいまは、だれも おもいでせないの。"],
          ["じじ", "バッハこうちょうは、そのさいごのフレーズを じぶんのがくふに 書けなかった。書けないから、閉じ込めたんだろうな。"],
          ["ばば", "あの子は いってたわ。「みんなのおとが ひとつに なったとき、ほし印に ふれてごらん。さいごのフレーズは、みんなで おもいだすの」って。"],
          ["じじ", "だから " + hero + "たちなら おもいでせるさ。がくふのそとで、みんなで うたいながらな。"]
        ]
      },
      {
        id: "mother-song-returns", title: "おかあさんの うたが もどる日", unlock: cleared >= 5, unlockText: locked,
        lines: [
          ["ばば", "さいきんね、かぜのおとに まじって、おかあさんたちの うたが きこえるの。すこしずつ、もどってきてるのよ。"],
          ["じじ", "プリンセスたちが もどるたび、がくえんの おとが あかるくなる。とりのこえも、かねのおともな。"],
          ["ばば", "うたの てまえまでは、すこしずつ おもいでせるように なってきたわ。あとは さいごのフレーズだけ…ピアノの ほし印が、ひかってる気がするの。"],
          ["じじ", "あとすこしだ。さいごまで、みんなで うたいながら 行きな。おやつは いつでも ここに あるからな。"]
        ]
      },
      {
        id: "tooru-secret", title: "とおるおじさんの ひみつ", unlock: cleared >= 6, unlockText: "がくねんを ぜんぶ クリアしたら、聞かせてあげるね",
        lines: [
          ["じじ", "とおるくんが 隠してたひみつはな、バッハこうちょうの がくふの 弱てんだ。あのがくふは「みんなで うたうこえ」には 勝てない。"],
          ["ばば", "ひとりのじょうずなえんそうじゃ だめなの。まちがえても、笑いながら いっしょに うたうこえが、いちばん つよいのよ。"],
          ["じじ", "さいしゅうけっせんは、ふよみだけじゃ ない。なかまのおとを しんじることだ。…わしらは ベンチから おうえんしてるぞ。"]
        ]
      },
      {
        id: "bench-concert", title: "ベンチの 小さな おんがく会", unlock: (s.finalStage || 0) >= 2, unlockText: "ぜんぶ 終わったら、聞かせてあげるね",
        lines: [
          ["ばば", "バッハこうちょうがね、さっき ここに きて「いっしょに うたっても いいですか」って 言ったのよ。"],
          ["じじ", "ベートーベンきょうとうも、はくを すこし まちがえて わらってた。あんなかお、久しぶりに 見たなあ。"],
          ["ばば", "ピアノの ほし印に 触れたら、さいごのフレーズが もどってきたでしょう？ かしも メロディーも そろって、きょくが かんせいしたのよ。みんなで うたえたから、おんがくも もどってきたのね。"],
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
    { id: "chest-5", place: "しちょうかくしつ", minCleared: 1,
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
    { id: "chest-7", place: "びじゅつしつ", minCleared: 2,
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
    { id: "chest-3", place: "ダンススタジオ", minCleared: 5,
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
    "@media (prefers-reduced-motion:reduce){#oto-bench-overlay .bob,#oto-bench-overlay .note-float,#oto-bench-overlay .next{animation:none}}"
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

  /* クリアあと、ベンチで「うたまもり」のさいしゅうけいたいになるばめん */
  var finalFormManual = false;
  function playFinalForm(s) {
    var hero = callHero(s || getState());
    playDialogue([
      ["ばば", hero + "！ ぜんぶクリアしたのね。…あら？ ベンチのまわりのおとが、きらきらひかってるわ"],
      ["じじ", "さいごのフレーズが戻ったからだ。わしらがわかいころ着てた『うたまもり』のいしょうが、おとに呼ばれてもどってきてる"],
      ["ばば", "そう。おかあさんたちがちいさいころ、わたしたちはがくえんのうたを見まもる『うたまもり』だったの。バッハこうちょうにおんがくを閉じ込められて、いしょうもおとも眠ってしまったのよ"]
    ], "casual", function () {
      playChime(true);
      playDialogue([
        ["じじ", "みてみな。ばばはうたのほん、わしはおんぷの杖。これが、ぜんぶクリアした証しのさいしゅうけいたいだ"],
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
      var roof = menuButton("♛ おくじょうへいく", "プリンセスの ナビばしょ", "#7c3aed", function () { showRooftop(); });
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


  /* ---------- おくじょう（ユキプリンセスきゅうしゅつあとにひらく・プリンセスのナビばしょ） ---------- */
  var PRINCESS_NAVI = [
    { id: "yuki", name: "ユキプリンセス", line: "おくじょうは わたしたちの お気に入りのばしょ。かぜのおとを ききながら、すきなうたを うたいましょう。" },
    { id: "maya", name: "マヤプリンセス", line: "びじゅつしつでは わたしが ナビゲートするわ。おとの うつくしさを あらわすれんしゅうを しましょう。" },
    { id: "sanae", name: "サナエプリンセス", line: "コンピュータしつでは わたしが ナビゲートします。おんがくの しくみを りかいすると、ふよみが もっと 楽しくなりますよ。" },
    { id: "kaori", name: "カオリプリンセス", line: "おんがくじゅんびしつでは わたしが ナビゲートします。がっきの おとを せいかくに ききわけるれんしゅうを しましょう。" },
    { id: "saki", name: "サキプリンセス", line: "ダンススタジオでは わたしが ナビゲートするわ。からだで リズムを 表して、いっしょに 踊りましょう。" },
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
    var st = getState();
    var princesses = rescuedPrincesses(st);
    var cards = benchOf(st).songCards || [];
    setScene("rooftop");
    showLine("ユキプリンセス", callHero(st) + "、おくじょうへ ようこそ。きゅうしゅつされた プリンセスが " + princesses.length + "ひと 集まっているわ。");
    nextEl.style.display = "none";
    actionEl.innerHTML = "";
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
    if (!overlay) return;
    overlay.remove();
    overlay = null;
    document.body.style.overflow = "";
  }

  /* ---------- マップがめんへのいりぐち ---------- */
  function tryInsertEntry() {
    var screen = window.__otoBench && window.__otoBench.getScreen ? window.__otoBench.getScreen() : null;
    var existing = document.querySelector(".oto-bench-entry");
    var existingRoof = document.querySelector(".oto-rooftop-entry");
    if (screen && screen !== "map") {
      if (existing) existing.remove();
      if (existingRoof) existingRoof.remove();
      return;
    }
    var ps = document.querySelectorAll("p");
    var anchor = null;
    for (var i = 0; i < ps.length; i++) {
      if (ps[i].textContent.indexOf("へやの ドアを タップすると") === 0) { anchor = ps[i]; break; }
    }
    if (!anchor || !anchor.parentNode) return;
    var s = getState();
    var bench = benchOf(s);
    if (!existing) {
      var eps = episodes(s);
      var unread = eps.filter(function (e) { return e.unlock && (bench.readEpisodes || []).indexOf(e.id) === -1; }).length;
      var btn = el("button", "oto-bench-entry");
      btn.type = "button";
      btn.setAttribute("aria-label", "こうていのベンチで ばばとじじに あう");
      var img = el("img");
      img.setAttribute("data-file", sceneFile("bench"));
      img.src = imgSrc(sceneFile("bench"));
      img.alt = "";
      img.setAttribute("aria-hidden", "true");
      var txt = el("span", "txt");
      if (!bench.met || unread || (isCleared(s) && !bench.finalFormSeen)) txt.appendChild(el("span", "badge", !bench.met ? "はじめまして！" : isCleared(s) && !bench.finalFormSeen ? "★ さいしゅうけいたい！" : "あたらしい むかしばなし！"));
      txt.appendChild(el("span", "ttl", "🌸 こうていのベンチ「ばばとじじ」"));
      txt.appendChild(el("span", "sub", "うたクイズで うたカード・おやつ・むかしばなし スタンプ・たからさがしのヒント"));
      btn.appendChild(img);
      btn.appendChild(txt);
      btn.addEventListener("click", function () { openOverlay(); });
      anchor.parentNode.insertBefore(btn, anchor.nextSibling);
      existing = btn;
    }
    /* おくじょういりぐちはマップにじょうじひょうじする（みかいほう時はかぎ付きでばしょだけ見せる。
       ユキプリンセスきゅうしゅつあと、またはベータぜんかいほうなかにいれる） */
    var roofOpen = rooftopOpen(s);
    if (!existingRoof) {
      var rbtn = el("button", "oto-bench-entry oto-rooftop-entry");
      rbtn.type = "button";
      var rimg = el("img");
      rimg.src = imgSrc(IMG.rooftop);
      rimg.alt = "";
      rimg.setAttribute("aria-hidden", "true");
      var rtxt = el("span", "txt");
      rtxt.appendChild(el("span", "badge", ""));
      rtxt.appendChild(el("span", "ttl", "♛ おくじょう「プリンセスのナビばしょ」"));
      rtxt.appendChild(el("span", "sub", ""));
      rbtn.appendChild(rimg);
      rbtn.appendChild(rtxt);
      rbtn.addEventListener("click", function () {
        if (rooftopOpen(getState())) { openOverlay("rooftop"); return; }
        openOverlay();
        playDialogue([
          ["ばば", "おくじょうはね、プリンセスを たすけたら ひらくばしょなのよ。ゆうひが とっても きれいなの。"],
          ["じじ", "まずは きょうしつで きょくを クリアして、ボスに かつんだ。おくじょうは その先の 楽しみだぞ。"]
        ], "rooftop", function () { showMenu(); });
      });
      existing.parentNode.insertBefore(rbtn, existing.nextSibling);
      existingRoof = rbtn;
    }
    var badgeEl = existingRoof.querySelector(".badge");
    var subEl = existingRoof.querySelector(".sub");
    var badgeText = roofOpen ? "プリンセス " + rescuedPrincesses(s).length + "ひと" : "🔒 プリンセスを たすけると あくよ";
    var subText = roofOpen
      ? "きゅうしゅつされた プリンセスとはなす・うたカードのうたをきく・つぎのもくひょう"
      : "こうしゃの おくじょうテラス。プリンセスきゅうしゅつあとに いれるようになるよ";
    if (badgeEl && badgeEl.textContent !== badgeText) badgeEl.textContent = badgeText;
    if (subEl && subEl.textContent !== subText) subEl.textContent = subText;
    existingRoof.setAttribute("aria-label", roofOpen ? "おくじょうで プリンセスに あう" : "おくじょう（プリンセスを たすけると あく）");
    existingRoof.style.opacity = roofOpen ? "" : "0.82";
    var eimg = existing.querySelector("img");
    var wantFile = sceneFile("bench");
    if (eimg && eimg.getAttribute("data-file") !== wantFile) {
      eimg.setAttribute("data-file", wantFile);
      eimg.src = imgSrc(wantFile);
    }
    /* エンディングあとにマップへもどったら、ベンチでさいしゅうけいたいのばめんへ */
    if (!overlay && !finalFormAutoOpened && isCleared(s) && !bench.finalFormSeen) {
      finalFormAutoOpened = true;
      setTimeout(function () { if (!overlay) openOverlay(); }, 700);
    }
  }
  var finalFormAutoOpened = false;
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
