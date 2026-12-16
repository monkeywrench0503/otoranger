/* こうていのベンチ「ばばとじじ」
   1) むかしのうたクイズ（メロディー当て・歌詞クイズ）
   2) おやつ（HP回復）と むかしばなし（バッハ校長・おかあさんの伏線）
   3) たからさがしのヒント
   本体（app.js）が公開する window.__otoBench 経由でセーブ状態を読み書きする。
   追加の記録は state.bench に保存する（古いセーブにもそのまま足せる）。 */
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
  /* 全部クリア後、じじばばは「うた守り」の最終形態の衣装になる */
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
  /* ばば・じじの呼び方: うた・いと（孫）は呼び捨て、ほかの子は くん／ちゃん */
  function callHero(s) {
    var h = heroInfo(s);
    if (s.hero === "uta" || s.hero === "ito") return h.short;
    return h.short + (h.gender === "male" ? "くん" : "ちゃん");
  }
  function motherLabel(s) {
    var h = heroInfo(s);
    if ((s.rescued || []).indexOf(h.mother) !== -1) return MOTHER_NAME[h.mother] + "プリンセス（おかあさん）";
    return "おかあさん";
  }
  function rescuedPrincessCount(s) {
    return (s.rescued || []).filter(function (id) { return id !== "tooru"; }).length;
  }

  /* ---------- 音（じじのハーモニカ風） ---------- */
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
    { title: "きらきら星", notes: [[60,1],[60,1],[67,1],[67,1],[69,1],[69,1],[67,2],[65,1],[65,1],[64,1],[64,1],[62,1],[62,1],[60,2]],
      choices: ["きらきら星", "ちょうちょう", "かえるの合唱"],
      comment: "ばば「おかあさんが 小さいころ、ねるまえに よく うたってたのよ。星が みえない 雨の日もね」" },
    { title: "かえるの合唱", notes: [[60,1],[62,1],[64,1],[65,1],[64,1],[62,1],[60,2],[64,1],[65,1],[67,1],[69,1],[67,1],[65,1],[64,2]],
      choices: ["かえるの合唱", "チューリップ", "きらきら星"],
      comment: "じじ「輪唱（りんしょう）で ずらして うたうと、かえるの なきごえみたいに なるんだ」" },
    { title: "チューリップ", notes: [[60,1],[62,1],[64,1],[60,1],[62,1],[64,1],[67,1],[64,1],[62,1],[60,1],[62,1],[64,1],[62,2]],
      choices: ["チューリップ", "かえるの合唱", "メリーさんのひつじ"],
      comment: "ばば「花壇（かだん）の チューリップが さいたら、この歌の 季節ね」" },
    { title: "ちょうちょう", notes: [[67,1],[64,1],[64,2],[65,1],[62,1],[62,2],[60,1],[62,1],[64,1],[65,1],[67,1],[67,1],[67,2]],
      choices: ["ちょうちょう", "きらきら星", "チューリップ"],
      comment: "じじ「むかしは この曲で リコーダーの れんしゅうを したもんだ」" },
    { title: "メリーさんのひつじ", notes: [[64,1],[62,1],[60,1],[62,1],[64,1],[64,1],[64,2],[62,1],[62,1],[62,2],[64,1],[67,1],[67,2]],
      choices: ["メリーさんのひつじ", "ちょうちょう", "かえるの合唱"],
      comment: "ばば「この曲、世界で はじめて レコードに 録音（ろくおん）された歌の ひとつなのよ」" }
  ];
  var LYRIC_QUIZ = [
    { title: "かたつむり", q: "「でんでん むしむし ○○○○○」\n○○○○○に 入るのは？", choices: ["かたつむり", "てんとうむし", "かぶとむし"], answer: "かたつむり",
      comment: "ばば「雨の日、おかあさんは 傘（かさ）も ささずに かたつむりを さがしてたわ」" },
    { title: "ゆうやけこやけ", q: "「ゆうやけ こやけで ○○ くれる」\n○○に 入るのは？", choices: ["ひが", "つきが", "ほしが"], answer: "ひが",
      comment: "じじ「このベンチから見る ゆうやけは 格別（かくべつ）だ。むかしは バッハ先生も いっしょに 見てたんだがな…」" },
    { title: "はるがきた", q: "「はるが きた はるが きた ○○に きた」\n○○に 入るのは？", choices: ["どこ", "やま", "うみ"], answer: "どこ",
      comment: "ばば「『どこにきた』の あとは『山にきた、里にきた、野にもきた』って つづくのよ」" },
    { title: "こいのぼり", q: "「やねより たかい ○○○○○」\n○○○○○に 入るのは？", choices: ["こいのぼり", "ふきながし", "かざぐるま"], answer: "こいのぼり",
      comment: "じじ「五月になると 校庭（こうてい）に 大きな こいのぼりが あがったもんだ」" },
    { title: "うみ", q: "「うみは ひろいな ○○○○な」\n○○○○に 入るのは？", choices: ["おおきい", "あおい", "ふかい"], answer: "おおきい",
      comment: "ばば「おかあさんは 海の歌を うたうと、声が のびのびしてたのよ」" },
    { title: "ぶんぶんぶん", q: "「ぶんぶんぶん はちが ○○」\n○○に 入るのは？", choices: ["とぶ", "なく", "ねる"], answer: "とぶ",
      comment: "じじ「花壇（かだん）の 花に はちが 来るころは、この歌の 季節だ」" },
    { title: "どんぐりころころ", q: "「どんぐり ころころ ○○○○○○」\n○○○○○○に 入るのは？", choices: ["どんぶりこ", "ころころこ", "どんぐりこ"], answer: "どんぶりこ",
      comment: "ばば「どんぐりを ポケットいっぱいに 集める子が いてね…だれだったかしら」" },
    { title: "もみじ", q: "「あきの ゆうひに てる ○○○○○」\n○○○○○に 入るのは？", choices: ["やまもみじ", "あかとんぼ", "すすきはら"], answer: "やまもみじ",
      comment: "じじ「『もみじ』は 合唱（がっしょう）でも 人気の曲だ。上のパートと 下のパートが 重なるんだ」" },
    { title: "かくれんぼ", q: "「もう いいかい」「まあだだよ」\nこれは 何という歌の かけ声？", choices: ["かくれんぼ", "かごめかごめ", "はないちもんめ"], answer: "かくれんぼ",
      comment: "ばば「校庭（こうてい）で かくれんぼを すると、だれかは 必ず このベンチの うしろに かくれたのよ」" },
    { title: "ふじ山", q: "「あたまを くもの うえに だし」\nこれは 何の山の歌？", choices: ["ふじ山", "あさま山", "たかお山"], answer: "ふじ山",
      comment: "じじ「晴れた日は、校舎（こうしゃ）の 屋上（おくじょう）から 山が 見えたもんだ」" },
    // ここから音楽の教科書の歌唱共通教材を優先して追加
    { title: "ひらいたひらいた", q: "「ひらいた ひらいた ○○○の はなが ひらいた」\n○○○に 入るのは？", choices: ["れんげ", "さくら", "うめ"], answer: "れんげ",
      comment: "ばば「『ひらいたひらいた』は 1年生の 歌唱共通教材よ。れんげの花が ひらく歌ね」" },
    { title: "日のまる", q: "「しろじに ○○○ ひのまる そめて」\n○○○に 入るのは？", choices: ["あかく", "あおく", "きいろく"], answer: "あかく",
      comment: "じじ「『日のまる』も 1年生の 歌唱共通教材だ」" },
    { title: "虫のこえ", q: "「チンチロ チンチロ チンチロリン」\nこれは 何の虫の鳴き声？", choices: ["まつむし", "すずむし", "こおろぎ"], answer: "まつむし",
      comment: "ばば「『虫のこえ』は 2年生の 歌唱共通教材。すずむしは リンリンリンよ」" },
    { title: "茶つみ", q: "「なつも ちかづく ○○○○○○○○」\n○○○○○○○○に 入るのは？", choices: ["はちじゅうはちや", "はちじゅうや", "きゅうじゅうはちや"], answer: "はちじゅうはちや",
      comment: "じじ「『茶つみ』は 3年生の 歌唱共通教材。八十八夜は お茶つみの 季節だ」" },
    { title: "春の小川", q: "「はるの おがわは ○○○○ いくよ」\n○○○○に 入るのは？", choices: ["さらさら", "どんどん", "ゆらゆら"], answer: "さらさら",
      comment: "ばば「『春の小川』は 3年生の 歌唱共通教材よ」" },
    { title: "さくらさくら", q: "「さくら さくら ○○○○○○○」\n○○○○○○○に 入るのは？", choices: ["のやまもさとも", "うみもやまも", "まちもむらも"], answer: "のやまもさとも",
      comment: "じじ「『さくらさくら』は 4年生の 歌唱共通教材だ」" },
    { title: "おぼろ月夜", q: "「なのはなばたけに ○○○○○」\n○○○○○に 入るのは？", choices: ["いりひうすれ", "つきがのぼり", "ほしがひかり"], answer: "いりひうすれ",
      comment: "ばば「『おぼろ月夜』は 6年生の 歌唱共通教材。夕日の歌なのよ」" },
    { title: "われは海の子", q: "「われは うみのこ ○○○○○」\n○○○○○に 入るのは？", choices: ["しらなみの", "あおぞらの", "かもめの"], answer: "しらなみの",
      comment: "じじ「『われは海の子』も 6年生の 歌唱共通教材だ」" }
  ];

  /* ---------- むかしばなし（伏線エピソード・本編9話版に統一） ---------- */
  function episodes(s) {
    var cleared = (s.bossCleared || []).length;
    var h = heroInfo(s);
    var motherRescued = (s.rescued || []).indexOf(h.mother) !== -1;
    var motherName = motherRescued ? MOTHER_NAME[h.mother] + "プリンセス" : "おかあさん";
    var joined = s.joined || [];
    var motherOf = (joined.indexOf("uta") !== -1 || joined.indexOf("ito") !== -1)
      ? (joined.indexOf("uta") !== -1 ? "うた" : "いと") + "の " + motherName
      : motherName;
    var hero = callHero(s);
    var locked = "もう少し 冒険が 進んだら、聞かせてあげるね";
    return [
      {
        id: "bench-song", title: "ベンチと おかあさんの 歌", unlock: true, unlockText: "",
        lines: [
          ["ばば", "この ベンチはね、" + motherOf + "が 小さいころから あるのよ。雨の日でも ここに すわって、よく 歌ってたわ。"],
          ["じじ", "歌うとね、音符が 傘みたいに 集まってきて、濡れなかったんだ。ほんとだぞ。"],
          ["ばば", "だから " + hero + "が 歌うと、音符が よってくるの。おかあさん譲りの 声なのよ。"],
          ["じじ", "バッハ校長も 若いころ、その歌を 聞いてたんだ。…でもね、あの歌の 最後のフレーズだけ、歌詞も メロディーも、誰も 思い出せなくなっちまったんだよ。"]
        ]
      },
      {
        id: "princess-childhood", title: "たすけた プリンセスの 小さいころ", unlock: motherRescued, unlockText: "プリンセスを たすけたら、聞かせてあげるね",
        lines: [
          ["ばば", motherName + "を たすけてくれて ありがとう。あの子はね、小さいころから「" + (MOTHER_POWER[h.mother] || "おんがくを たのしむ こころ") + "」が すごかったの。"],
          ["じじ", "泣いてる子が いると、歌を 歌って 笑わせてた。楽譜が 読めない子には、耳で 覚えるまで 何度でも 歌ってやるんだ。"],
          ["ばば", "のぶや先生もね、最初は 音符が ぜんぜん 読めなかったのよ。おかあさんが 歌で 教えてくれたから、先生に なれたの。"],
          ["じじ", "だから 覚えておきな。譜読みは、読める・読めないじゃ ない。好きな歌を、もっと 楽しむための 道具なんだ。"]
        ]
      },
      {
        id: "bach-young", title: "若いころの バッハ校長", unlock: cleared >= 2, unlockText: locked,
        lines: [
          ["じじ", "バッハ校長はね、若いころは 笑って みんなと 合唱してたんだ。校庭いっぱいに 声が 響いてなあ。"],
          ["ばば", "ある日、校長の曲だけが 大きく 拍手されて、ほかの人の 歌が 小さく なっちゃったの。それからよ、「自分の曲だけが 一番」って 思い込んだのは。"],
          ["じじ", "本当は 怖かったんだろうな。自分の音楽が 消えちゃうのが。だから 全部を 一冊の 楽譜に 閉じ込めようとした。"],
          ["ばば", "でもね、閉じ込めた歌は 歌じゃ なくなるの。みんなで 歌ってこそ、音楽なのよ。"]
        ]
      },
      {
        id: "tooru-tree", title: "とおるおじさんと 校庭の 木", unlock: cleared >= 2, unlockText: locked,
        lines: [
          ["じじ", "とおるはね、若いころから 学園の どこに 何が あるか、全部 知ってた。鍵の場所も、隠し場所もな。"],
          ["ばば", "宝箱を 隠すのも 手伝ってたのよ。グラウンドの 木の 下とか、本棚の 奥とか…。あら、言いすぎたかしら。"],
          ["じじ", "宝探しで 困ったら、わしらにも 聞きな。とおるとは 違う 思い出から ヒントを 出せるからな。"]
        ]
      },
      {
        id: "beethoven-metronome", title: "ベートーベン教頭の メトロノーム", unlock: cleared >= 3, unlockText: locked,
        lines: [
          ["ばば", "ベートーベン教頭はね、子どものころ 一度だけ、演奏会で 拍を 間違えて 泣いたことが あるの。"],
          ["じじ", "それから「間違えたら ダメだ」って、メトロノームみたいに きっちり 生きてきた。バッハ校長が、それを 褒めたんだ。"],
          ["ばば", "でも 拍はね、間違えないための ものじゃ ないの。みんなで 一緒に 歩くための ものよ。"],
          ["じじ", "教頭に 会ったら、思い出してやりな。あの人も、本当は みんなと 歌いたかったんだって。"]
        ]
      },
      {
        id: "missing-last-note", title: "ピアノの 星印と 最後のフレーズ", unlock: cleared >= 4, unlockText: locked,
        lines: [
          ["じじ", "音楽室の ピアノにはね、小さな 星印が ついてる。まだ 会っていない プリンセスが、子どものころに つけた印だ。"],
          ["ばば", "あの子たちの 歌には、最後のフレーズが あったの。歌詞も メロディーも、みんなで 歌うための 一節よ。でも今は、誰も 思い出せないの。"],
          ["じじ", "バッハ校長は、その最後のフレーズを 自分の楽譜に 書けなかった。書けないから、閉じ込めたんだろうな。"],
          ["ばば", "あの子は 言ってたわ。「みんなの音が ひとつに なったとき、星印に 触れてごらん。最後のフレーズは、みんなで 思い出すの」って。"],
          ["じじ", "だから " + hero + "たちなら 思い出せるさ。楽譜の外で、みんなで 歌いながらな。"]
        ]
      },
      {
        id: "mother-song-returns", title: "おかあさんの 歌が 戻る日", unlock: cleared >= 5, unlockText: locked,
        lines: [
          ["ばば", "最近ね、風の音に 混じって、おかあさんたちの 歌が 聞こえるの。少しずつ、戻ってきてるのよ。"],
          ["じじ", "プリンセスたちが 戻るたび、学園の 音が 明るくなる。鳥の声も、鐘の音もな。"],
          ["ばば", "歌の 手前までは、少しずつ 思い出せるように なってきたわ。あとは 最後のフレーズだけ…ピアノの 星印が、光ってる気がするの。"],
          ["じじ", "あと少しだ。最後まで、みんなで 歌いながら 行きな。おやつは いつでも ここに あるからな。"]
        ]
      },
      {
        id: "tooru-secret", title: "とおるおじさんの 秘密", unlock: cleared >= 6, unlockText: "学年を 全部 クリアしたら、聞かせてあげるね",
        lines: [
          ["じじ", "とおるが 隠してた秘密はな、バッハ校長の 楽譜の 弱点だ。あの楽譜は「みんなで 歌う声」には 勝てない。"],
          ["ばば", "一人の上手な演奏じゃ だめなの。間違えても、笑いながら 一緒に 歌う声が、いちばん 強いのよ。"],
          ["じじ", "最終決戦は、譜読みだけじゃ ない。仲間の音を 信じることだ。…わしらは ベンチから 応援してるぞ。"]
        ]
      },
      {
        id: "bench-concert", title: "ベンチの 小さな 音楽会", unlock: (s.finalStage || 0) >= 2, unlockText: "全部 終わったら、聞かせてあげるね",
        lines: [
          ["ばば", "バッハ校長がね、さっき ここに 来て「一緒に 歌っても いいですか」って 言ったのよ。"],
          ["じじ", "ベートーベン教頭も、拍を 少し 間違えて 笑ってた。あんな顔、久しぶりに 見たなあ。"],
          ["ばば", "ピアノの 星印に 触れたら、最後のフレーズが 戻ってきたでしょう？ 歌詞も メロディーも そろって、曲が 完成したのよ。みんなで 歌えたから、音楽も 戻ってきたのね。"],
          ["ばば", "この衣装、覚えてる？ わたしたち『うた守り』の最終形態よ。最後のフレーズが戻って、音が衣装を呼び戻してくれたの。"],
          ["じじ", "よくやったな、" + hero + "。このベンチは いつでも 空いてる。歌いたくなったら、また おいで。"]
        ]
      }
    ];
  }

  /* ---------- たからさがしのヒント ---------- */
  var CHESTS = [
    { id: "chest-4", place: "ほけんしつ", minCleared: 0,
      hints: [
        ["ばば", "たからばこは、けがを したら 行く部屋に あるのよ。星印の ばんそうこうを 思い出すわ。"],
        ["じじ", "ほけんしつの くすりばこの おくを 見てみな。"],
        ["ばば", "ほけんしつに 入って「くすりばこ」を タップしてみて。おくに あるはずよ。"]
      ] },
    { id: "chest-1", place: "グラウンド", minCleared: 1,
      hints: [
        ["じじ", "たからばこか。むかし、グラウンドの すみに 大きな木が あってな。子どもたちが 根っこのところに 宝物を かくして 遊んでたもんだ。"],
        ["ばば", "グラウンドに 入ったら、すみの木の あたりを よく 見てごらん。とおるおじさんも そこを 気にしてたわよ。"],
        ["じじ", "グラウンドの「すみの木」を 直接タップしてみな。根っこのところに あるはずだ。"]
      ] },
    { id: "chest-2", place: "としょしつ", minCleared: 1,
      hints: [
        ["ばば", "つぎの たからばこは、校舎（こうしゃ）の中の 静かな部屋よ。本の においが するところね。"],
        ["じじ", "としょしつの おくの本棚（ほんだな）。むかし おかあさんが 本のうしろに 宝の地図（ちず）を かくしてたことがあってな。"],
        ["ばば", "としょしつに 入って「おくの本棚」を タップしてみて。本の うしろに あるはずよ。"]
      ] },
    { id: "chest-5", place: "しちょうかくしつ", minCleared: 1,
      hints: [
        ["じじ", "おとを 聞く部屋に、わしの わすれものが あるかもしれん。"],
        ["ばば", "しちょうかくしつの スピーカーの うらを 見てごらん。"],
        ["じじ", "しちょうかくしつに 入って「スピーカー」を タップしてみな。うらがわだ。"]
      ] },
    { id: "chest-6", place: "おんがくじゅんびしつ", minCleared: 2,
      hints: [
        ["ばば", "がっきが たくさん ある部屋に、若いころの バッハ先生の 思い出が 残ってるのよ。"],
        ["じじ", "おんがくじゅんびしつの がっきだなの おくだ。"],
        ["ばば", "おんがくじゅんびしつに 入って「がっきだな」を タップしてみて。"]
      ] },
    { id: "chest-7", place: "びじゅつしつ", minCleared: 2,
      hints: [
        ["じじ", "いろとりどりの 部屋に、音の色の たからが あるらしいぞ。"],
        ["ばば", "びじゅつしつの えのぐだなを よく 見てごらん。"],
        ["じじ", "びじゅつしつに 入って「えのぐだな」を タップしてみな。"]
      ] },
    { id: "chest-8", place: "コンピュータしつ", minCleared: 3,
      hints: [
        ["ばば", "パソコンが ならぶ部屋に、ベートーベン教頭の 思い出が あるのよ。"],
        ["じじ", "コンピュータしつの パソコンの うらを 見てみな。"],
        ["ばば", "コンピュータしつに 入って「パソコン」を タップしてみて。うらがわよ。"]
      ] },
    { id: "chest-9", place: "りかしつ", minCleared: 3,
      hints: [
        ["じじ", "チャレンジへやの ひとつ、じっけんする部屋に たからがあるぞ。"],
        ["ばば", "りかしつの じっけん台の したを のぞいてごらん。"],
        ["じじ", "りかしつに 入って「じっけん台」を タップしてみな。しただ。"]
      ] },
    { id: "chest-10", place: "しゃかいかしつ", minCleared: 3,
      hints: [
        ["ばば", "もうひとつの チャレンジへや、れきしの部屋に むかしの学園の 思い出が あるのよ。"],
        ["じじ", "しゃかいかしつの 大きな ちずの うらを 見てみな。"],
        ["ばば", "しゃかいかしつに 入って「大きな ちず」を タップしてみて。うらがわよ。"]
      ] },
    { id: "chest-3", place: "ダンススタジオ", minCleared: 5,
      hints: [
        ["じじ", "さいごの たからばこは、上の階の リズムが 聞こえる部屋だ。"],
        ["ばば", "ダンススタジオの 大きな鏡（かがみ）…あれ、むかしから「うらのある鏡」って 言われてたのよ。"],
        ["じじ", "ダンススタジオに 入って「大きな鏡」を タップしてみな。うらがわに あるはずだ。"]
      ] }
  ];

  /* ---------- コレクション（ずかん用に本体へ公開） ---------- */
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

  /* クリア後、ベンチで「うた守り」の最終形態になる場面 */
  var finalFormManual = false;
  function playFinalForm(s) {
    var hero = callHero(s || getState());
    playDialogue([
      ["ばば", hero + "！ 全部クリアしたのね。…あら？ ベンチのまわりの音が、きらきら光ってるわ"],
      ["じじ", "最後のフレーズが戻ったからだ。わしらが若いころ着てた『うた守り』の衣装が、音に呼ばれて戻ってきてる"],
      ["ばば", "そう。おかあさんたちが小さいころ、わたしたちは学園の歌を見守る『うた守り』だったの。バッハ校長に音楽を閉じ込められて、衣装も音も眠ってしまったのよ"]
    ], "casual", function () {
      playChime(true);
      playDialogue([
        ["じじ", "見てみな。ばばは歌の本、わしは音符の杖。これが、全部クリアした証しの最終形態だ"],
        ["ばば", "似合ってるかしら？ これからはこの姿で、ベンチからみんなの歌を見守るわね"]
      ], "final", function () {
        playDialogue([
          ["じじ", "おやつも、うたクイズも、むかしばなしも今まで通りだ。さあ、ベンチの小さな音楽会を始めよう"],
          ["ばば", "歌いたくなったら、いつでもおいで。最終形態のばばとじじが待ってるわよ♪"]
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
    menu.appendChild(menuButton("🍙 おやつをもらう", "みんなのHPが +15 回復するよ", "#ea580c", giveSnack));
    menu.appendChild(menuButton("🌸 むかしばなしを聞く", unread ? "新しい話が " + unread + "つ あるよ！（スタンプ " + readCount + "/" + eps.length + "）" : "スタンプ " + readCount + "/" + eps.length + "・バッハ校長と おかあさんの話", "#7c3aed", showEpisodes));
    menu.appendChild(menuButton("🗺 たからさがしのヒント", "たからもの " + chestCount + "/" + CHESTS.length + "・思い出ヒント", "#0284c7", giveHint));
    actionEl.appendChild(menu);
    if (rooftopOpen(s)) {
      var roof = menuButton("♛ おくじょうへ行く", "プリンセスの ナビ場所", "#7c3aed", function () { showRooftop(); });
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
      ["じじ", "よし、ハーモニカで むかしの歌を 吹くぞ。何の歌か 当ててみな。"],
      ["ばば", "歌詞（かし）の問題も あるわよ。全部で 5もん。がんばってね！"]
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
          (ok ? "せいかい！「" + answer + "」よ。\n" : "ざんねん、正解は「" + answer + "」だ。\n") + q.data.comment +
          (newCard ? "\n🎴 うたカード「" + q.data.title + "」を てにいれた！（" + (benchOf(getState()).songCards || []).length + "/" + SONG_TITLES.length + "）" : ""));
        nextEl.style.display = "none";
        var next = menuButton(idx + 1 < questions.length ? "つぎの問題へ ▶" : "けっかを見る ▶", "", "#059669", function () { idx++; ask(); });
        next.className = "wide-btn";
        actionEl.appendChild(next);
      }
      if (q.kind === "melody") {
        showLine("じじ", "（" + (idx + 1) + "もんめ）このメロディーは 何の歌かな？");
        var play = menuButton("▶ ハーモニカを聞く", "何回でも 聞けるよ", "#0284c7", function () { playMelody(q.data.notes); });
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
      var praise = correct === 5 ? "全問正解！ むかしの歌博士（はかせ）だな！"
        : correct >= 3 ? "よく知ってるねえ。おかあさんも 歌が 上手だったのよ。"
        : "むかしの歌は、聞くほど 覚えるものよ。また 遊びにきてね。";
      var cardTotal = (benchOf(getState()).songCards || []).length;
      var cardComplete = cardTotal >= SONG_TITLES.length && grantMedal("song-cards");
      playDialogue([
        ["ばば", "けっかは 5もん中 " + correct + "もん正解！" + praise + (cardComplete ? "\n🎉 うたカードが ぜんぶ そろった！ コンプリートメダルを あげるね！" : cardTotal >= SONG_TITLES.length - 3 && cardTotal < SONG_TITLES.length ? "\nうたカードは あと " + (SONG_TITLES.length - cardTotal) + "まい！ もうすこしよ。" : "")],
        ["じじ", coins > 0 ? "ごほうびに コインを " + coins + "まい やろう。（いま " + ((s.coins || 0) + coins) + "コイン）"
          : "今日のコインは もう渡したから、また明日な。練習は 何回でも していいぞ。"]
      ], correct >= 3 ? "happy" : "bench", function () { showMenu(); });
    }
  }

  /* ---------- 2) おやつ（本編統一: みんなHP+15と少しだけ回復、全員満タンならおにぎり+1、1日1回・ベータは無制限） ---------- */
  function giveSnack() {
    var s = getState();
    var bench = benchOf(s);
    var joined = s.joined && s.joined.length ? s.joined : ["uta"];
    var hpMax = 100;
    var allFull = joined.every(function (id) { return (s.hp && s.hp[id] != null ? s.hp[id] : hpMax) >= hpMax; });
    var beta = !!(s.settings && s.settings.beta);
    if (bench.snackDate === todayKey() && !beta) {
      playDialogue([
        ["ばば", "おやつは 今日の分は もう あげたね。また 明日 おいで。昔話は 聞いていってね。"],
        ["じじ", "HPが 足りないときは、ばいてんの食べ物や ほけんしつも 使うんだぞ。"]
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
      ["ばば", allFull ? "みんな 元気いっぱいだね。おにぎりを 1つ 持っていきなさい。" : "はい、おやつだよ。みんな HP +" + heal + " 回復したね。"],
      ["じじ", "よく噛（か）んで 食べるんだ。" + callHero(s) + "、いってらっしゃい。"]
    ], "happy", function () { showMenu(); });
  }

  /* ---------- 2) むかしばなし ---------- */
  function showEpisodes() {
    var s = getState();
    var bench = benchOf(s);
    var read = bench.readEpisodes || [];
    setScene("story");
    showLine("ばば", "どの話を 聞きたい？ ぼうけんが 進むほど、新しい話が 聞けるようになるのよ。");
    nextEl.style.display = "none";
    actionEl.innerHTML = "";
    var list = el("div", "ep-list");
    episodes(s).forEach(function (ep, i) {
      var b = el("button", ep.unlock ? "" : "locked");
      b.type = "button";
      var mark = !ep.unlock ? "🔒 " : read.indexOf(ep.id) !== -1 ? "✓ " : "🌸 ";
      b.appendChild(document.createTextNode(mark + "第" + (i + 1) + "話「" + ep.title + "」"));
      b.appendChild(el("span", "sub", ep.unlock ? (read.indexOf(ep.id) !== -1 ? "もう一度 聞けるよ" : "新しい話！") : ep.unlockText));
      if (ep.unlock) {
        b.addEventListener("click", function (ev) {
          ev.stopPropagation();
          var readNow = (benchOf(getState()).readEpisodes || []).slice();
          if (readNow.indexOf(ep.id) === -1) readNow.push(ep.id);
          patchBench({ readEpisodes: readNow });
          var lines = ep.lines.slice();
          if (readNow.length >= episodes(getState()).length && grantMedal("story-stamps")) {
            lines.push(["ばば", "🎉 むかしばなしが ぜんぶ そろったね！ スタンプ コンプリート！ メダルを あげるよ。"]);
            lines.push(["じじ", "全部 聞いてくれて ありがとう。あとは みんなの歌で、最後のフレーズを 思い出すだけだ。"]);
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
        ["じじ", "のこりの たからものは、まだ 開いていない部屋に あるみたいだ。"],
        ["ばば", "ぼうけんが 進んで 部屋が 開いたら、また 聞きにきてね。たからものは " + found.length + "/" + CHESTS.length + " あつまってるわよ。"]
      ], "bench", function () { showMenu(); });
      return;
    }
    if (!chest) {
      playDialogue([
        ["じじ", "たからばこは 全部 見つけたんだってな。たいしたもんだ！"],
        ["ばば", "おかあさんも 宝探しが 大好きだったのよ。" + callHero(s) + "は 似てるわね。"]
      ], "happy", function () { showMenu(); });
      return;
    }
    var counts = Object.assign({}, bench.hintCounts || {});
    var level = Math.min(counts[chest.id] || 0, chest.hints.length - 1);
    counts[chest.id] = (counts[chest.id] || 0) + 1;
    patchBench({ hintCounts: counts });
    /* ヒントを受けた宝箱だけ、部屋の一番下に場所が設置される（全部屋共通） */
    updateState(function (st) {
      var hints = (st.chestHints || []).slice();
      if (hints.indexOf(chest.id) === -1) hints.push(chest.id);
      return Object.assign({}, st, { chestHints: hints });
    });
    var lines = [chest.hints[level]];
    if (level < chest.hints.length - 1) {
      lines.push(["ばば", "見つからなかったら、また 聞きにきてね。もっと 詳（くわ）しく 教えてあげる。"]);
    } else {
      lines.push(["じじ", "とおるおじさんのヒントと 合わせれば、きっと 見つかるぞ。"]);
    }
    playDialogue(lines, "bench", function () { showMenu(); });
  }


  /* ---------- おくじょう（ユキプリンセス救出後に開く・プリンセスのナビ場所） ---------- */
  var PRINCESS_NAVI = [
    { id: "yuki", name: "ユキプリンセス", line: "屋上は わたしたちの お気に入りの場所。風の音を 聞きながら、好きな歌を 歌いましょう。" },
    { id: "maya", name: "マヤプリンセス", line: "びじゅつしつでは わたしが ナビゲートするわ。音の うつくしさを 表す練習を しましょう。" },
    { id: "sanae", name: "サナエプリンセス", line: "コンピュータしつでは わたしが ナビゲートします。音楽の 仕組みを 理解すると、譜読みが もっと 楽しくなりますよ。" },
    { id: "kaori", name: "カオリプリンセス", line: "おんがくじゅんびしつでは わたしが ナビゲートします。がっきの 音を 正確に 聞き分ける練習を しましょう。" },
    { id: "saki", name: "サキプリンセス", line: "ダンススタジオでは わたしが ナビゲートするわ。からだで リズムを 表して、いっしょに 踊りましょう。" },
    { id: "kita", name: "キタプリンセス", line: "最後のフレーズを 思い出してくれて ありがとう。屋上から 見る夕日と みんなの歌が、わたしの 宝物です。" }
  ];
  function rescuedPrincesses(st) {
    var rescued = st.rescued || [];
    /* ベータテスト中は全プリンセスのナビを確認できる */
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
    showLine("ユキプリンセス", callHero(st) + "、屋上へ ようこそ。救出された プリンセスが " + princesses.length + "人 集まっているわ。");
    nextEl.style.display = "none";
    actionEl.innerHTML = "";
    var menu = el("div", "menu");
    menu.appendChild(menuButton("♛ プリンセスと話す", "教室のナビゲートを 聞く", "#7c3aed", function () {
      var lines = princesses.map(function (pr) { return [pr.name, pr.line]; });
      playDialogue(lines, "rooftop", function () { showRooftop(); });
    }));
    menu.appendChild(menuButton("♪ うたカードの歌を聞く", "あつめたカード " + cards.length + "/" + SONG_TITLES.length, "#db2777", function () {
      var playable = MELODY_QUIZ.filter(function (q) { return cards.indexOf(q.title) !== -1; });
      if (!playable.length) {
        playDialogue([
          ["ユキプリンセス", "まだ うたカードが ないのね。こうていのベンチで ばばとじじの うたクイズに 正解すると、カードが もらえるわ。"],
          ["ユキプリンセス", "カードが 集まったら、屋上で その歌を 演奏してあげる。楽しみにしててね。"]
        ], "rooftop", function () { showRooftop(); });
        return;
      }
      var q = playable[Math.floor(Math.random() * playable.length)];
      showLine("ユキプリンセス", "うたカード「" + q.title + "」を 演奏するわね。みんなで 歌いましょう♪");
      nextEl.style.display = "none";
      actionEl.innerHTML = "";
      playMelody(q.notes);
      var again = menuButton("♪ もう一曲 聞く", "", "#db2777", function () { showRooftop(); });
      again.className = "wide-btn";
      actionEl.appendChild(again);
      var back2 = menuButton("← 屋上メニューへ", "", "#57534e", function () { showRooftop(); });
      back2.className = "wide-btn";
      actionEl.appendChild(back2);
    }));
    menu.appendChild(menuButton("🗺 つぎの目標を聞く", "プリンセスの ナビゲート", "#0284c7", function () {
      var cleared = (st.bossCleared || []).length;
      var chestLeft = CHESTS.length - (st.chests || []).length;
      var cardLeft = SONG_TITLES.length - cards.length;
      var goal = cleared < 6
        ? "つぎは " + (cleared + 1) + "ねんせいの チャレンジね。きょうしつで 曲を クリアして、ボスに 挑戦しましょう。"
        : (st.finalStage || 0) < 2
          ? "おんがくしつで 最終決戦よ。みんなの音を 信じて、最後のフレーズを 思い出してね。"
          : "冒険は 終わったけれど、メダルや たからもの集めは まだまだ 続くわ。";
      var lines = [["ユキプリンセス", goal]];
      if (chestLeft > 0) lines.push(["ユキプリンセス", "たからものは あと " + chestLeft + "こ。とおるおじさんや ばばとじじに ヒントを 聞いてみて。"]);
      if (cardLeft > 0) lines.push(["ユキプリンセス", "うたカードは あと " + cardLeft + "まい。ベンチの うたクイズで 集めましょう。"]);
      if (chestLeft === 0 && cardLeft === 0) lines.push(["ユキプリンセス", "コレクションは ばっちりね！ ずかんを 見て、もうすぐ そろうものを 探してみて。"]);
      playDialogue(lines, "rooftop", function () { showRooftop(); });
    }));
    menu.appendChild(menuButton("🌸 ベンチへ行く", "ばばとじじに 会う", "#ea580c", function () { showMenu(); }));
    actionEl.appendChild(menu);
    var back = menuButton("← がくえんに もどる", "", "#57534e", closeOverlay);
    back.className = "wide-btn";
    actionEl.appendChild(back);
  }

  /* ---------- 開く／閉じる ---------- */
  function openOverlay(mode) {
    if (overlay) return;
    ensureAudio();
    var s = getState();
    var bench = benchOf(s);
    overlay = el("div");
    overlay.id = "oto-bench-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-label", mode === "rooftop" ? "おくじょう プリンセスのナビ場所" : "こうていのベンチ ばばとじじ");
    var scene = el("div", "scene");
    sceneImg = el("img", "bob");
    sceneImg.alt = mode === "rooftop" ? "夕日の屋上テラスとピアノ、星印" : isCleared(s) ? "うた守りの最終形態の衣装で校庭のベンチにすわる ばばと じじ" : "校庭のベンチにすわる ばばと じじ";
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
    dialogue.setAttribute("aria-label", "つぎの会話へ");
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
        ["ばば", hero + "！ こっちこっち。校庭（こうてい）のベンチで 待ってたのよ。わたしは「ばば」。"],
        ["じじ", "わしは「じじ」だ。" + (s.hero === "uta" || s.hero === "ito" ? "おまえたちの おじいちゃんだ。" : "うたといとの おじいちゃんでな、学園のみんなを 見守ってる。")],
        ["ばば", motherLabel(s) + "の 小さいころから、この学園のことを よく 知ってるの。バッハ校長の むかしの話もね…。"],
        ["じじ", "むかしの歌クイズに、おやつに、むかしばなし、たからさがしのヒント。何でも 聞いてくれ。"]
      ], "bench", function () { showMenu(); });
    } else {
      var eps = episodes(s);
      var unread = eps.filter(function (e) { return e.unlock && (bench.readEpisodes || []).indexOf(e.id) === -1; }).length;
      showMenu(["ばば", callHero(s) + "、いらっしゃい。" + (unread ? "新しい むかしばなしが あるわよ。" : isCleared(s) ? "うた守りの姿で待ってたわよ。今日は 何を していく？" : "今日は 何を していく？")]);
    }
  }
  function closeOverlay() {
    if (!overlay) return;
    overlay.remove();
    overlay = null;
    document.body.style.overflow = "";
  }

  /* ---------- マップ画面への入口 ---------- */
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
      btn.setAttribute("aria-label", "こうていのベンチで ばばとじじに 会う");
      var img = el("img");
      img.setAttribute("data-file", sceneFile("bench"));
      img.src = imgSrc(sceneFile("bench"));
      img.alt = "";
      img.setAttribute("aria-hidden", "true");
      var txt = el("span", "txt");
      if (!bench.met || unread || (isCleared(s) && !bench.finalFormSeen)) txt.appendChild(el("span", "badge", !bench.met ? "はじめまして！" : isCleared(s) && !bench.finalFormSeen ? "★ 最終形態！" : "新しい むかしばなし！"));
      txt.appendChild(el("span", "ttl", "🌸 こうていのベンチ「ばばとじじ」"));
      txt.appendChild(el("span", "sub", "うたクイズで うたカード・おやつ・むかしばなし スタンプ・たからさがしのヒント"));
      btn.appendChild(img);
      btn.appendChild(txt);
      btn.addEventListener("click", function () { openOverlay(); });
      anchor.parentNode.insertBefore(btn, anchor.nextSibling);
      existing = btn;
    }
    /* 屋上入口はマップに常時表示する（未解放時は鍵付きで場所だけ見せる。
       ユキプリンセス救出後、またはベータ全解放中に入れる） */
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
      rtxt.appendChild(el("span", "ttl", "♛ おくじょう「プリンセスのナビ場所」"));
      rtxt.appendChild(el("span", "sub", ""));
      rbtn.appendChild(rimg);
      rbtn.appendChild(rtxt);
      rbtn.addEventListener("click", function () {
        if (rooftopOpen(getState())) { openOverlay("rooftop"); return; }
        openOverlay();
        playDialogue([
          ["ばば", "おくじょうはね、プリンセスを たすけたら 開く場所なのよ。夕日が とっても きれいなの。"],
          ["じじ", "まずは きょうしつで 曲を クリアして、ボスに 勝つんだ。屋上は その先の 楽しみだぞ。"]
        ], "rooftop", function () { showMenu(); });
      });
      existing.parentNode.insertBefore(rbtn, existing.nextSibling);
      existingRoof = rbtn;
    }
    var badgeEl = existingRoof.querySelector(".badge");
    var subEl = existingRoof.querySelector(".sub");
    var badgeText = roofOpen ? "プリンセス " + rescuedPrincesses(s).length + "人" : "🔒 プリンセスを たすけると あくよ";
    var subText = roofOpen
      ? "救出された プリンセスと話す・うたカードの歌を聞く・つぎの目標"
      : "校舎の 屋上テラス。プリンセス救出後に 入れるようになるよ";
    if (badgeEl && badgeEl.textContent !== badgeText) badgeEl.textContent = badgeText;
    if (subEl && subEl.textContent !== subText) subEl.textContent = subText;
    existingRoof.setAttribute("aria-label", roofOpen ? "おくじょうで プリンセスに 会う" : "おくじょう（プリンセスを たすけると あく）");
    existingRoof.style.opacity = roofOpen ? "" : "0.82";
    var eimg = existing.querySelector("img");
    var wantFile = sceneFile("bench");
    if (eimg && eimg.getAttribute("data-file") !== wantFile) {
      eimg.setAttribute("data-file", wantFile);
      eimg.src = imgSrc(wantFile);
    }
    /* エンディング後にマップへ戻ったら、ベンチで最終形態の場面へ */
    if (!overlay && !finalFormAutoOpened && isCleared(s) && !bench.finalFormSeen) {
      finalFormAutoOpened = true;
      setTimeout(function () { if (!overlay) openOverlay(); }, 700);
    }
  }
  var finalFormAutoOpened = false;
  /* ベータテストの全画面ジャンプから直接開けるように公開 */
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
