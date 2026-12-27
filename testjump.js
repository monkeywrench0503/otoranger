/* テストモード用「ぜんがめんジャンプ」パネル
   テストモードのあいだだけひだりしたにボタンがでて、全ボス戦・全きょうしつ/しせつの両ゲーム・
   おくじょう・ベンチ・エンディングなどへちょくせつ飛べる。
   ジャンプ時はぜんかいほう（betaUnlockAll）とぜんいんかにゅう・スーツをじどうでONにする。
   「ぜんぶ入り」適用まえのじょうたいはこのタブうちだけに控えて、元に戻せる。 */
(function () {
  "use strict";
  if (window.__otoTestJumpLoaded) return;
  window.__otoTestJumpLoaded = true;

  var HEROES = ["uta", "ito", "aoi", "taichi", "nao", "runa"];
  var ITEMS = ["glasses", "amulet", "baton", "notebook", "metronome", "fork", "suzu", "nuigurumi", "orgel"];
  var FOODS = ["onigiri", "pan", "hamburg", "special", "ikayaki", "karaage", "ramen", "donut", "ichigo"];
  var PRINCESSES = ["yuki", "maya", "sanae", "kaori", "saki", "kita", "tooru"];
  var FACILITIES = [
    ["classroom", "きょうしつ"], ["shop", "ばいてん"], ["gym", "たいいくかん"],
    ["avroom", "しちょうかくしつ"], ["library", "としょしつ"], ["ground", "グラウンド"],
    ["prep", "おんがくじゅんびしつ"], ["health", "ほけんしつ"], ["art", "びじゅつしつ"],
    ["computer", "コンピュータしつ"], ["dance", "ダンススタジオ"],
    ["science", "りかしつ（チャレンジ）"], ["social", "しゃかいかしつ（チャレンジ）"],
    ["musicroom", "おんがくしつ"]
  ];
  var MINIGAMES = {
    gym: ["リズムトレーニング", "メトロノームにあわせて"],
    avroom: ["そうたいおんかんゲーム", "メロディーのかたち"],
    library: ["おんがくクイズ", "きごうクイズ"],
    ground: ["ドッジボール", "おんぷキャッチ"],
    prep: ["がっきのおとあて", "がっきのイラストあて"],
    health: ["ベルまねっこ", "ベルでメロディー"],
    art: ["おんぷコーディネート", "さっきょくかのしょうぞうクイズ"],
    computer: ["リズムパズル", "ドレミならべ"],
    dance: ["やじるしダンス", "リズムうち"],
    science: ["りかしつチャレンジ", "わおん・ぜったいおんかん"],
    social: ["れきしクイズ", "タイムラインならべ"]
  };
  var BOSSES = ["1年ボス", "2年ボス", "3年ボス", "4年ボス", "5年ボス", "6年ボス"];

  function bench() { return window.__otoBench || null; }
  function state() { var b = bench(); return b && b.getState ? b.getState() : null; }
  function isBeta() { var s = state(); return !!(s && s.settings && s.settings.beta); /* おとなが「テストモード」をONにした ときだけ */ }
  function update(fn) { var b = bench(); if (b && b.update) b.update(fn); }

  var snapshot = null;
  function takeSnapshot() {
    if (!snapshot) { try { snapshot = JSON.parse(JSON.stringify(state())); } catch (e) {} }
  }
  function unlockAll(s) {
    /* 「じょうきょうを つくる」で えらんだ ときは、なかまと 学年を そのまま にする */
    if (s.flags && s.flags.betaSetup) return Object.assign({}, s, { tutorialStep: 99, flags: Object.assign({}, s.flags, { betaUnlockAll: true }) });
    return Object.assign({}, s, {
      joined: HEROES.slice(), suits: HEROES.slice(), tutorialStep: 99,
      grade: Math.max(s.grade || 1, 6),
      flags: Object.assign({}, s.flags || {}, { betaUnlockAll: true })
    });
  }
  function applyEverything() {
    takeSnapshot();
    update(function (s) {
      var items = {}, foods = {}, hp = {}, cleared = {};
      ITEMS.forEach(function (id) { items[id] = 99; });
      FOODS.forEach(function (id) { foods[id] = 99; });
      HEROES.forEach(function (id) { hp[id] = 100; });
      for (var g = 1; g <= 6; g++) for (var q = 1; q <= 16; q++) cleared[g + "-" + q] = true;
      var medals = [];
      Object.keys(MINIGAMES).forEach(function (fid) {
        ["a", "b"].forEach(function (v) {
          ["bronze", "silver", "gold"].forEach(function (t) { medals.push("fac-" + fid + "-" + v + "-" + t); });
        });
      });
      for (var i = 1; i <= 6; i++) { medals.push("grade-" + i, "boss-" + i); }
      PRINCESSES.forEach(function (id) { medals.push("princess-" + id); });
      medals.push("treasure-complete");
      var benchData = Object.assign({}, s.bench || {}, {
        met: true,
        readEpisodes: ["bench-song", "princess-childhood", "bach-young", "tooru-tree", "beethoven-metronome", "missing-last-note", "mother-song-returns", "tooru-secret", "bench-concert"]
      });
      return Object.assign({}, unlockAll(dropSetup(s, true)), {
        coins: 9999, hp: hp, items: items, foods: foods, cleared: cleared,
        bossCleared: [1, 2, 3, 4, 5, 6], rescued: PRINCESSES.slice(),
        finalStage: 2,
        chests: ["chest-1", "chest-2", "chest-3", "chest-4", "chest-5", "chest-6", "chest-7", "chest-8", "chest-9", "chest-10"],
        medals: medals, bench: benchData,
        flags: Object.assign({}, s.flags || {}, { betaUnlockAll: true, betaInfinite: true })
      });
    });
    setTestMeta(uraOverride(10, true, true));
    flash("ぜんぶ入り＋無限ON＋二周目記録（うらランク10・原譜発見ずみ）にしたよ（元にもどすボタンで復元できる）");
  }
  /* ぜんぶ入り・2しゅうめ などでは、えらんだ 学年の しばりを はずす */
  function dropSetup(s, stageToo) {
    var f = Object.assign({}, s.flags || {}); delete f.betaSetup; if (stageToo) delete f.betaStage;
    return Object.assign({}, s, { flags: f });
  }

  /* ---------- じょうきょうを つくる（学年＝なかまの人数 ／ スーツの段階） ---------- */
  var STAGE_NAMES = ["ジャージ", "エンブレム", "アーム", "ブーツ", "マント", "サークレット", "最終形態"];
  var pickGrade = 0, pickStage = -1, pickUra = null;
  function currentSetup() {
    var s = state() || {}, f = s.flags || {};
    if (pickGrade === 0) pickGrade = f.betaSetup || 1;
    if (pickStage < 0) pickStage = typeof f.betaStage === "number" ? f.betaStage : 0;
    if (pickUra === null) {
      var m = window.__otoExtra && window.__otoExtra.meta;
      pickUra = !!(m && m.uraOpen && m.uraOpen() && (s.finalStage || 0) >= 2);
    }
  }
  /* 裏モードON＝クリア後なので 仲間は6人。学年は「開く教室・ボス戦」に使う */
  function applySetup() {
    var story = window.__otoStory;
    if (!story) { flash("準備ができていないよ（最新版に更新してね）"); return false; }
    takeSnapshot();
    var hero = (state() || {}).hero || "uta", grade = pickGrade, stage = pickStage, ura = pickUra;
    var party = ura ? HEROES.slice() : story.party(grade, hero);
    var o = epOverride(ura ? 5 : 0, {}); o.first = !ura;
    setTestMeta(o);
    update(function (s) {
      var hp = {}; party.forEach(function (id) { hp[id] = 100; });
      return Object.assign({}, s, {
        joined: party.slice(), suits: party.slice(), tutorialStep: 99,
        grade: ura ? 6 : grade, finalStage: ura ? 2 : 0,
        bossCleared: ura ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6].slice(0, grade - 1),
        rescued: ura ? PRINCESSES.slice() : PRINCESS_BY_GRADE.slice(0, grade - 1),
        hp: Object.assign({}, s.hp || {}, hp),
        bench: ura ? Object.assign({}, s.bench || {}, { met: true, finalFormSeen: true }) : s.bench,
        flags: Object.assign({}, s.flags || {}, { betaUnlockAll: true, betaSetup: grade, betaStage: stage })
      });
    });
    return true;
  }
  function setupGo(screen) {
    if (!applySetup()) return;
    closePanel();
    if (window.__otoBenchOverlay) window.__otoBenchOverlay.close();
    setTimeout(function () {
      var b = bench();
      if (screen === "rooftop") { var ov = window.__otoBenchOverlay; if (ov) ov.open("rooftop"); return; }
      if (!b || !b.go) return;
      b.go({ name: "title" });
      setTimeout(function () { b.go(screen); }, 60);
    }, 40);
  }
  function setupSection(box) {
    currentSetup();
    box.appendChild(el("h3", "🧩 テストする環境（押すとすぐ反映）"));
    var now = el("p"); now.className = "setup-now";
    var rows = [];
    function refresh() {
      var story = window.__otoStory, hero = (state() || {}).hero || "uta";
      var n = pickUra ? HEROES.length : story ? story.party(pickGrade, hero).length : 0;
      now.textContent = "いまの設定：裏モード" + (pickUra ? "ON" : "OFF") + "・" + pickGrade + "年生・仲間" + n + "人・スーツ「" + STAGE_NAMES[pickStage] + "」" + (pickUra ? "（裏モードはクリア後なので仲間は6人）" : "");
      rows.forEach(function (r) { var on = r.on(); r.b.className = on ? "main" : ""; r.b.setAttribute("aria-pressed", on ? "true" : "false"); });
    }
    function choose(fn) { fn(); applySetup(); refresh(); }
    var u = section(box, "① 裏モード");
    rows.push({ b: btn(u, "☀ OFF（クリア前）", function () { choose(function () { pickUra = false; }); }), on: function () { return !pickUra; } });
    rows.push({ b: btn(u, "🌙 ON（クリア後）", function () { choose(function () { pickUra = true; }); }), on: function () { return pickUra; } });
    var g = section(box, "② 学年（仲間の人数が変わる）");
    [1, 2, 3, 4, 5, 6].forEach(function (n) {
      rows.push({ b: btn(g, n + "年生", function () { choose(function () { pickGrade = n; }); }), on: function () { return pickGrade === n; } });
    });
    var st = section(box, "③ スーツの段階（全員）");
    STAGE_NAMES.forEach(function (name, i) {
      rows.push({ b: btn(st, i + " " + name, function () { choose(function () { pickStage = i; }); }), on: function () { return pickStage === i; } });
    });
    box.appendChild(now);
    var go3 = section(box, "この環境で開く");
    btn(go3, "🗺 マップ", function () { setupGo({ name: "map" }); }, "dark");
    btn(go3, "🎵 普通の曲", function () { setupGo({ name: "challenge", grade: pickGrade, song: 1 }); }, "dark");
    btn(go3, "⚔ ボス戦", function () { setupGo({ name: "challenge", grade: pickGrade, song: 16 }); }, "dark");
    btn(go3, "🏫 教室", function () { setupGo({ name: "classroom", grade: pickGrade }); }, "dark");
    btn(go3, "🏃 体育館", function () { setupGo({ name: "facility", id: "gym" }); }, "dark");
    btn(go3, "🌇 屋上", function () { setupGo("rooftop"); }, "dark");
    btn(go3, "🛒 売店（食事）", function () { setupGo({ name: "shop" }); }, "dark");
    btn(go3, "🦸 スーツ画面", function () { setupGo({ name: "suit" }); }, "dark");
    refresh();
  }

  function restore() {
    clearTestMeta();
    if (!snapshot) { flash("うらテスト状態は解除したよ（もどす元のじょうたいがこのタブにないよ）"); return; }
    var snap = snapshot; snapshot = null;
    update(function () { return JSON.parse(JSON.stringify(snap)); });
    pickGrade = 0; pickStage = -1; pickUra = null;
    flash("適用まえのじょうたいに戻したよ");
  }
  function go(screen) {
    takeSnapshot();
    update(unlockAll);
    closePanel();
    if (window.__otoBenchOverlay) window.__otoBenchOverlay.close();
    var b = bench();
    setTimeout(function () { if (b && b.go) b.go(screen); }, 30);
  }
  /* ストーリーの繋ぎめジャンプ: ボスげきはのけっかがめん → きゅうしゅつ会はなし → しんきゅう・新メンバーかにゅう
     （6年はとおるきゅうしゅつ→ムキムキへんしん、さいしゅうけっせんはバッハげきは→キタきゅうしゅつ→エンディング）まで
     ほん編とおなじながれでさいせいする。会はなしはほん編の window.__otoStory が組み立てるので文言がずれない。
     じょうたいはそのばめんのちょくご相当に寄せる（新メンバーはしふく＝スーツ未こうにゅう）。 */
  var PRINCESS_BY_GRADE = ["yuki", "maya", "sanae", "kaori", "saki"];
  function goStory(kind, grade) {
    var story = window.__otoStory;
    if (!story) { flash("ストーリーさいせいのじゅんびができていないよ（さいしんばんにこうしんしてね）"); return; }
    takeSnapshot();
    var hero = (state() || {}).hero || "uta";
    var events, title, lines, returnTo, hidePartyId;
    update(function (s) { return dropSetup(s); });
    if (kind === "rescueJoin") {
      var party = story.party(grade + 1, hero);
      var memberId = story.label(grade, hero).memberId;
      hidePartyId = memberId;
      events = story.rescueJoin(grade, hero, 9999);
      title = "ボスに かった！";
      lines = ["（テストジャンプ：" + grade + "ねんせい ボスげきはちょくご）"];
      returnTo = { name: "classroom", grade: grade + 1 };
      window.__otoTooruMacho = false;
      update(function (s) {
        return Object.assign({}, s, {
          joined: party, suits: party.filter(function (id) { return id !== memberId; }),
          tutorialStep: 99, grade: grade + 1, coins: Math.max(s.coins || 0, 9999),
          bossCleared: [1, 2, 3, 4, 5, 6].slice(0, grade),
          rescued: PRINCESS_BY_GRADE.slice(0, grade),
          finalStage: 0,
          flags: Object.assign({}, s.flags || {}, { betaUnlockAll: true })
        });
      });
    } else if (kind === "tooru") {
      events = story.tooru();
      hidePartyId = "tooru";
      title = "ボスに かった！";
      lines = ["（テストジャンプ：6ねんせい ボスげきはちょくご）"];
      returnTo = { name: "classroom", grade: 6 };
      window.__otoTooruMacho = false;
      update(function (s) {
        return Object.assign({}, unlockAll(s), {
          coins: Math.max(s.coins || 0, 9999),
          bossCleared: [1, 2, 3, 4, 5, 6],
          rescued: PRINCESS_BY_GRADE.slice(), finalStage: 0
        });
      });
    } else if (kind === "beethoven") {
      events = story.beethoven();
      title = "ボスに かった！";
      lines = ["（テストジャンプ：ベートーベンきょうとうげきはちょくご）"];
      returnTo = { name: "map" };
      window.__otoTooruMacho = true;
      update(function (s) {
        return Object.assign({}, unlockAll(s), {
          coins: Math.max(s.coins || 0, 9999),
          bossCleared: [1, 2, 3, 4, 5, 6],
          rescued: PRINCESS_BY_GRADE.concat(["tooru"]), finalStage: 1
        });
      });
    } else { /* bach: キタきゅうしゅつ会はなし → ベンチ（ジジババ）→ エンディング */
      events = story.bach();
      title = "ボスに かった！";
      lines = ["（テストジャンプ：バッハこうちょうげきはちょくご）"];
      returnTo = { name: "benchfinal" };
      window.__otoTooruMacho = true;
      update(function (s) {
        return Object.assign({}, unlockAll(s), {
          coins: Math.max(s.coins || 0, 9999),
          bossCleared: [1, 2, 3, 4, 5, 6],
          rescued: PRINCESS_BY_GRADE.concat(["tooru", "kita"]), finalStage: 2
        });
      });
    }
    closePanel();
    if (window.__otoBenchOverlay) window.__otoBenchOverlay.close();
    var b = bench();
    setTimeout(function () {
      if (b && b.go) b.go({ name: "result", title: title, ok: true, lines: lines, events: events, hidePartyId: hidePartyId, returnTo: returnTo });
    }, 30);
  }

  /* ---------- 二周目（うらモード・穴掘り・クリアご）テスト用 ----------
     記録（クリアした主人公・うらランク・原譜フラグ・きんいろメダル）は
     extras.js のメモリ内上書きでだけ立て、localStorage の本物の記録は変えない。
     「適用まえのじょうたいにもどす」か下の解除ボタン、テストモードOFFで解除される。 */
  function setTestMeta(override) {
    var m = window.__otoExtra && window.__otoExtra.meta;
    if (m && m.setTestOverride) m.setTestOverride(override);
  }
  function clearTestMeta() { setTestMeta(null); }
  function uraOverride(cleared, genpuReady, genpu) {
    var hero = (state() || {}).hero || "uta";
    var heroes = {}; heroes[hero] = { n: 1 };
    return {
      cleared: cleared, heroes: heroes,
      gold: 1 + cleared + (cleared >= 10 ? 10 : 0),
      flags: { genpuReady: !!genpuReady, genpu: !!genpu, genpuLocked: !!genpu, genpuKey: !!genpu, epilogue: !!genpu }, rec: {}
    };
  }
  function clearedState(s) {
    return Object.assign({}, unlockAll(dropSetup(s)), {
      coins: Math.max(s.coins || 0, 9999),
      bossCleared: [1, 2, 3, 4, 5, 6],
      rescued: PRINCESSES.slice(), finalStage: 2,
      bench: Object.assign({}, s.bench || {}, { met: true, finalFormSeen: true })
    });
  }
  function goUraRank(rank) {
    takeSnapshot();
    setTestMeta(uraOverride(rank - 1, false, false));
    update(clearedState);
    go({ name: "challenge", grade: 1, song: 1, training: true, trainingCategory: "ura", trainingLevel: 3 + rank });
  }
  function goCleared(screen, override) {
    takeSnapshot();
    setTestMeta(override);
    update(clearedState);
    go(screen);
  }
  function openBenchTest(mode, arg, override) {
    takeSnapshot();
    setTestMeta(override);
    update(clearedState);
    closePanel();
    setTimeout(function () {
      var ov = window.__otoBenchOverlay;
      if (!ov) return;
      if (mode === "dig" && ov.dig) ov.dig();
      else if (mode === "benchMenu" && ov.benchMenu) ov.benchMenu();
      else if (mode === "episodes" && ov.episodes) ov.episodes();
      else if (mode === "episode" && ov.episode) ov.episode(arg);
      else if (mode === "teaTalk" && ov.teaTalk) ov.teaTalk();
      else if (mode === "roofGame" && ov.roofGame) ov.roofGame(arg);
      else { ov.close(); ov.open(mode === "rooftop" ? "rooftop" : undefined); }
    }, 30);
  }

  /* エピソード0：じゅんばんに かくにん。記録は仮（本物は書き換えない） */
  function epOverride(cleared, f) {
    var o = uraOverride(cleared, false, false);
    ["genpuReady", "genpuLocked", "genpuKey", "genpu", "epilogue", "gift1", "gift2", "gift3"].forEach(function (k) { o.flags[k] = !!(f && f[k]); });
    return o;
  }
  function epState(extra) {
    return function (s) {
      var n = clearedState(s), x = extra || {};
      return Object.assign({}, n, {
        coins: x.coins != null ? x.coins : n.coins,
        chests: x.noChests ? [] : ["chest-1", "chest-2", "chest-3", "chest-4", "chest-5", "chest-6", "chest-7", "chest-8", "chest-9", "chest-10"],
        flags: Object.assign({}, n.flags || {}, { betaInfinite: false })
      });
    };
  }
  function epGo(cleared, f, extra, action) {
    takeSnapshot();
    setTestMeta(epOverride(cleared, f));
    update(epState(extra));
    closePanel();
    if (window.__otoBenchOverlay) window.__otoBenchOverlay.close();
    setTimeout(function () {
      var b = bench(), ov = window.__otoBenchOverlay;
      if (typeof action === "string") { if (ov && ov[action]) ov[action](); }
      else if (b && b.go) b.go(action);
    }, 40);
  }
  function firstPlayMap() {
    takeSnapshot();
    var o = epOverride(0, {}); o.first = true;
    setTestMeta(o);
    update(function (s) {
      return Object.assign({}, s, {
        grade: 1, tutorialStep: 99, finalStage: 0, bossCleared: [], rescued: [], facilitiesUnlocked: [],
        flags: Object.assign({}, s.flags || {}, { betaUnlockAll: false, betaInfinite: false })
      });
    });
    closePanel();
    if (window.__otoBenchOverlay) window.__otoBenchOverlay.close();
    setTimeout(function () { var b = bench(); if (b && b.go) b.go({ name: "map" }); }, 40);
  }
  function episodeSection(box) {
    var g = section(box, "🌙 エピソード0（クリアごの おはなし）：うえから じゅんに かくにん");
    var G = function (o) { o.gift1 = o.gift2 = o.gift3 = 1; return o; };
    var ready = G({ genpuReady: 1 }), locked = G({ genpuReady: 1, genpuLocked: 1 }), key = G({ genpuReady: 1, genpuLocked: 1, genpuKey: 1 });
    var price = 1200;
    btn(g, "⓪ 1しゅうめの マップ（ちかそうこ なし・かぎ なし）", firstPlayMap);
    btn(g, "① 1しゅうめクリア ちょくごの エンディング", function () { epGo(0, {}, null, { name: "ending" }); });
    btn(g, "② うらモード入口（ランク1から・たいいくかん）", function () { epGo(0, {}, null, { name: "facility", id: "gym" }); });
    btn(g, "③ マップ：ちかそうこ かぎつき（ランク0）→「そと」", function () { epGo(0, {}, null, { name: "map" }); });
    btn(g, "④ ちかそうこ（ランク5クリアごに ひらく）", function () { epGo(5, {}, null, { name: "facility", id: "cellar" }); }, "main");
    btn(g, "④ ぬけた がくふ", function () { epGo(5, {}, null, { name: "minigame", id: "cellar", tier: "bronze", variant: "a" }); });
    btn(g, "④ ききくらべ がくふ", function () { epGo(5, {}, null, { name: "minigame", id: "cellar", tier: "bronze", variant: "b" }); });
    btn(g, "④ たから①（ランク2ご・じゅんびしつ）", function () { epGo(2, {}, null, { name: "facility", id: "prep" }); }, "main");
    btn(g, "④ たから②（ランク6ご・ちかそうこ）", function () { epGo(6, {}, null, { name: "facility", id: "cellar" }); }, "main");
    btn(g, "④ たから③（ランク8ご・としょしつ）", function () { epGo(8, {}, null, { name: "facility", id: "library" }); }, "main");
    btn(g, "⑤ そろって いない ときの ベンチ", function () { epGo(10, { genpuReady: 1 }, { noChests: 1 }, "benchMenu"); });
    btn(g, "⑤ ランク10 せんとう（クリアで はこが ひかる）", function () { goUraRank(10); });
    btn(g, "⑥ 思い出し → 木の下を ほる（かぎ なし）", function () { epGo(10, ready, { coins: 1050 }, "dig"); }, "main");
    btn(g, "⑦ ばいてん：コインが すこし たりない", function () { epGo(10, locked, { coins: price - 150, price: price }, { name: "shop" }); }, "main");
    btn(g, "⑦ たいいくかんで かせぐ（コインが たりない じょうたい）", function () { epGo(10, locked, { coins: price - 150, price: price }, { name: "facility", id: "gym" }); });
    btn(g, "⑧ ばいてん：かぎが かえる", function () { epGo(10, locked, { coins: price + 20, price: price }, { name: "shop" }); }, "main");
    btn(g, "⑨ 通し：かぎで はこを あける → 2しゅうめエンディング", function () { epGo(10, key, { coins: 20 }, "dig"); }, "main");
    btn(g, "⑩ 通し：2しゅうめの エンディングだけ", function () { epGo(10, G({ genpuReady: 1, genpu: 1 }), null, "epilogue"); }, "main");
    btn(g, "⑪ おくじょう ものまね（ランク3から）", function () { openBenchTest("roofGame", "mane", uraOverride(3, false, false)); });
    btn(g, "⑫ おくじょう おんぷ がったい（ランク1から）", function () { openBenchTest("roofGame", "suika", uraOverride(1, false, false)); }, "main");
    btn(g, "↩ テスト状態を やめて もとに もどす", function () { restore(); }, "dark");
    sceneSection(box);
  }

  /* 2しゅうめの 場面を 1つずつ ひらく */
  function scene(method, arg) {
    takeSnapshot();
    setTestMeta(epOverride(10, { genpuReady: 1, genpuLocked: 1, genpuKey: 1, gift1: 1, gift2: 1, gift3: 1 }));
    update(epState());
    closePanel();
    if (window.__otoBenchOverlay) window.__otoBenchOverlay.close();
    setTimeout(function () { var ov = window.__otoBenchOverlay; if (ov && ov[method]) ov[method](arg); }, 40);
  }
  function rankResult(rank) {
    takeSnapshot();
    setTestMeta(uraOverride(rank, false, false));
    update(clearedState);
    closePanel();
    if (window.__otoBenchOverlay) window.__otoBenchOverlay.close();
    setTimeout(function () {
      var b = bench(); if (!b || !b.go || !window.__otoUraLines) return;
      b.go({ name: "result", title: "うらモード ランク" + rank + " クリア（テスト）", ok: true, lines: window.__otoUraLines(rank, true), events: [], returnTo: { name: "map" }, ura: window.__otoUraInfo(rank) });
    }, 40);
  }
  function sceneSection(box) {
    var a = section(box, "🎬 2しゅうめ：掘る → 開ける の場面を 1つずつ");
    ["思い出し① 10この たから", "思い出し② むかしの しゃしん", "思い出し③ この木だわ"].forEach(function (name, i) {
      btn(a, name, function () { scene("recall", i); });
    });
    btn(a, "穴掘り（はこを 見つける）", function () { scene("cinema", "find"); });
    btn(a, "かぎで はこを あける演出", function () { scene("cinema", "open"); });
    btn(a, "うらばなし4「木のしたのはこ」の会話", function () { scene("episode", "ura-4"); });
    var e = section(box, "🎉 2しゅうめの エンディングを 場面ごとに（上の帯で まえ・つぎ）");
    ["1 たからが 音になる", "2 3つの たからを わたす", "3 こうちょうが うたう", "4 さいごの1行を 譜読み", "5 おくじょうの歌", "6 じじの ことば", "7 全員の しゃしん", "8 集合しゃしん", "9 おしまい・しょうごう"].forEach(function (name, i) {
      btn(e, name, function () { scene("epilogue", i); }, i === 0 ? "main" : "");
    });
    var r = section(box, "🎁 うらランクを クリアした ときの ごほうび表示");
    for (var k = 1; k <= 10; k++) (function (rank) { btn(r, "ランク" + rank + " クリアの画面", function () { rankResult(rank); }); })(k);
  }

  function openOverlayMode(mode) {
    takeSnapshot();
    update(unlockAll);
    closePanel();
    if (window.__otoBenchOverlay) window.__otoBenchOverlay.close();
    setTimeout(function () {
      if (!window.__otoBenchOverlay) return;
      if (mode === "finalForm") window.__otoBenchOverlay.finalForm();
      else window.__otoBenchOverlay.open(mode);
    }, 30);
  }

  /* 無限補充: betaInfinite なかはアイテム・食べ物・コインを減らさない */
  setInterval(function () {
    var s = state();
    if (!s || !s.flags || !s.flags.betaInfinite || !isBeta()) return;
    var need = (s.coins || 0) < 9999;
    ITEMS.forEach(function (id) { if (((s.items || {})[id] || 0) < 99) need = true; });
    FOODS.forEach(function (id) { if (((s.foods || {})[id] || 0) < 99) need = true; });
    if (!need) return;
    update(function (st) {
      var items = Object.assign({}, st.items || {}), foods = Object.assign({}, st.foods || {});
      ITEMS.forEach(function (id) { items[id] = Math.max(items[id] || 0, 99); });
      FOODS.forEach(function (id) { foods[id] = Math.max(foods[id] || 0, 99); });
      return Object.assign({}, st, { items: items, foods: foods, coins: Math.max(st.coins || 0, 9999) });
    });
  }, 1500);

  /* ---------- UI ---------- */
  var css = [
    "#oto-test-fab{position:fixed;left:.4rem;bottom:calc(.5rem + max(env(safe-area-inset-bottom,0px),var(--bottom-padding,0px)));z-index:99996;width:2.75rem;height:2.75rem;border:3px solid #831843;border-radius:999px;background:#db2777;color:#fff;font-weight:900;font-size:1.05rem;padding:0;box-shadow:0 6px 18px rgba(0,0,0,.4);cursor:pointer;opacity:.94;font-family:'Hiragino Maru Gothic ProN','M PLUS Rounded 1c','Hiragino Sans','Noto Sans JP',system-ui,sans-serif}",
    "#oto-test-panel{position:fixed;inset:0;z-index:99997;background:rgba(24,4,16,.88);overflow-y:auto;padding:1rem .8rem calc(1.2rem + max(env(safe-area-inset-bottom,0px),var(--bottom-padding,0px)));font-family:'Hiragino Maru Gothic ProN','M PLUS Rounded 1c','Hiragino Sans','Noto Sans JP',system-ui,sans-serif}",
    "#oto-test-panel .box{max-width:680px;margin:0 auto;background:#fff7ed;border:4px solid #831843;border-radius:1.4rem;padding:1rem}",
    "#oto-test-panel h2{margin:0 0 .3rem;font-size:1.25rem;color:#831843}",
    "#oto-test-panel h3{margin:1rem 0 .4rem;font-size:1rem;color:#9d174d}",
    "#oto-test-panel p{margin:.2rem 0;font-size:.82rem;font-weight:700;color:#57534e;line-height:1.5}",
    "#oto-test-panel .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:.45rem}",
    "#oto-test-panel button{border:2px solid #831843;border-radius:.9rem;background:#fff;color:#831843;font-weight:900;font-size:.86rem;padding:.55rem .4rem;cursor:pointer;font-family:inherit;line-height:1.35}",
    "#oto-test-panel button:active{transform:scale(.97)}",
    "#oto-test-panel button.main{background:#db2777;color:#fff}",
    "#oto-test-panel button.dark{background:#57534e;border-color:#292524;color:#fff}",
    "#oto-test-panel .msg{min-height:1.4rem;color:#be185d;font-weight:900}"
  ].join("\n");
  var styleEl = document.createElement("style");
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  var fab = null, panel = null, msgEl = null;
  function el(tag, text) { var e = document.createElement(tag); if (text != null) e.textContent = text; return e; }
  function flash(text) { if (msgEl) msgEl.textContent = text; }

  function section(box, title) { box.appendChild(el("h3", title)); var g = el("div"); g.className = "grid"; box.appendChild(g); return g; }
  function btn(grid, label, onClick, cls) {
    var b = el("button", label); b.type = "button"; if (cls) b.className = cls;
    b.addEventListener("click", function () { onClick(); });
    grid.appendChild(b); return b;
  }

  function buildPanel() {
    panel = el("div"); panel.id = "oto-test-panel";
    panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "テストモード ぜんがめんジャンプ");
    var box = el("div"); box.className = "box";
    box.appendChild(el("h2", "🧪 テストモード：ぜんがめんジャンプ"));
    box.appendChild(el("p", "上で「テストする環境」を選んでから、開きたい画面を押してね。何も選ばないときは、全員加入・全員スーツで開くよ。下の「元にもどす」で戻せる。"));
    msgEl = el("p"); msgEl.className = "msg"; box.appendChild(msgEl);
    setupSection(box);
    episodeSection(box);

    var g0 = section(box, "じょうたいをかえる");
    btn(g0, "🎁 ぜんぶ入り（アイテム・食べ物・メダル・たからばこ・きゅうしゅつ・クリアぜんぶ＋無限）", applyEverything, "main");
    btn(g0, "↩ 適用まえのじょうたいにもどす", restore, "dark");
    btn(g0, "🔓 ぜんかいほうだけON（ぜんいん・スーツ）", function () { takeSnapshot(); update(function (s) { return unlockAll(dropSetup(s, true)); }); flash("ぜんかいほうONにしたよ"); });
    btn(g0, "♾ 無限補充 ON/OFF", function () {
      takeSnapshot();
      update(function (s) { return Object.assign({}, s, { flags: Object.assign({}, s.flags || {}, { betaInfinite: !(s.flags && s.flags.betaInfinite) }) }); });
      flash("無限補充を切り替えたよ（アイテム・食べ物・コインが減らない）");
    });
    btn(g0, "❤ みんなHP全かい復", function () {
      update(function (s) { var hp = {}; HEROES.forEach(function (id) { hp[id] = 100; }); return Object.assign({}, s, { hp: hp }); });
      flash("HPを全かい復したよ");
    });

    var g1 = section(box, "ボス戦（紹介 → 戦闘）／ちょくせつ戦闘");
    BOSSES.forEach(function (label, i) {
      var grade = i + 1;
      btn(g1, "👾 " + label + " 紹介", function () { go({ name: "bossIntro", grade: grade, song: 16 }); });
      btn(g1, "⚔ " + label + " ちょくせつ戦闘", function () { go({ name: "challenge", grade: grade, song: 16 }); });
    });
    btn(g1, "👾 ベートーベンきょうとう 紹介", function () { go({ name: "bossIntro", grade: 6, song: 16, finalId: "beethoven" }); });
    btn(g1, "⚔ ベートーベンきょうとう ちょくせつ戦闘", function () { go({ name: "challenge", grade: 6, song: 16, finalId: "beethoven" }); });
    btn(g1, "👾 バッハこうちょう 紹介", function () { go({ name: "bossIntro", grade: 6, song: 16, finalId: "bach" }); });
    btn(g1, "⚔ バッハこうちょう ちょくせつ戦闘", function () { go({ name: "challenge", grade: 6, song: 16, finalId: "bach" }); });

    var g1b = section(box, "ストーリーの繋ぎめ（きゅうしゅつ → しんきゅう → 新メンバーかにゅう／さいしゅうけっせん → エンディング）");
    box.insertBefore(el("p", "ボスを倒したちょくごのけっかがめんから、会はなしのながれをそのままさいせいするよ。おわるとほん編とおなじばしょ（つぎのがくねんのきょうしつ／エンディング）へすすむ。じょうたいはそのばめんにあわせてかわるので、戻したいときはうえの「適用まえのじょうたいにもどす」をつかってね。"), g1b);
    var heroNow = (state() || {}).hero || "uta";
    for (var sg = 1; sg <= 5; sg++) (function (grade) {
      var lab = window.__otoStory ? window.__otoStory.label(grade, heroNow) : { princess: "", member: "" };
      btn(g1b, "👑 " + grade + "年ボスげきはあと：" + lab.princess + "きゅうしゅつ → " + (grade + 1) + "ねんせい・" + lab.member + "かにゅう",
        function () { goStory("rescueJoin", grade); }, "main");
    })(sg);
    btn(g1b, "💪 6年ボスげきはあと：とおるおじさんきゅうしゅつ → ムキムキへんしん", function () { goStory("tooru", 6); }, "main");
    btn(g1b, "🎹 ベートーベンきょうとうげきはあと → バッハこうちょうへ（繋ぎめ）", function () { goStory("beethoven", 6); }, "main");
    btn(g1b, "👑 バッハこうちょうげきはあと：キタプリンセスきゅうしゅつ → エンディングまで", function () { goStory("bach", 6); }, "main");

    var g2 = section(box, "きょうしつ（がくねんごと）・きょくへちょくせつ");
    for (var gr = 1; gr <= 6; gr++) (function (grade) {
      btn(g2, "🏫 " + grade + "ねんせい きょうしつ", function () { go({ name: "classroom", grade: grade }); });
    })(gr);
    btn(g2, "📝 なか間テスト（8きょくめ）へ", function () { go({ name: "challenge", grade: 3, song: 8 }); });
    btn(g2, "🏆 がくねんテスト（16きょくめ）へ", function () { go({ name: "challenge", grade: 3, song: 16 }); });
    btn(g2, "⚡ フラッシュふよみ", function () { go({ name: "flash", grade: 3 }); });
    btn(g2, "🏃 たいいくかんトレーニング戦闘", function () { go({ name: "challenge", grade: 1, song: 1, training: true, trainingCategory: "mix", trainingLevel: 1 }); });

    var g3 = section(box, "きょうしつ・しせつ（いりぐちがめん）");
    btn(g3, "ちかそうこ", function () { epGo(5, {}, null, { name: "facility", id: "cellar" }); });
    FACILITIES.forEach(function (f) {
      btn(g3, f[1], function () {
        if (f[0] === "classroom") go({ name: "classroom", grade: 6 });
        else if (f[0] === "shop") go({ name: "shop" });
        else go({ name: "facility", id: f[0] });
      });
    });

    var g4 = section(box, "各しせつのゲームへちょくせつ（A／B・どうランク）");
    Object.keys(MINIGAMES).forEach(function (fid) {
      var fname = (FACILITIES.filter(function (f) { return f[0] === fid; })[0] || [fid, fid])[1];
      MINIGAMES[fid].forEach(function (gname, idx) {
        var variant = idx === 0 ? "a" : "b";
        btn(g4, fname + "：" + gname, function () { go({ name: "minigame", id: fid, tier: "bronze", variant: variant }); });
      });
    });
    btn(g4, "🔔 りおんのベルあそび（ほけんしつ）", function () { go({ name: "bells" }); });

    var gUra = section(box, "🌙 うらモード・穴掘りの こまかい かくにん");
    box.insertBefore(el("p", "クリアごに開くもの全部へ直接飛べるよ。記録（うらランク・原譜・きんいろメダル）はテスト用の仮状態で、本物のセーブ・記録は書き換えない。戻すときは上の「適用まえのじょうたいにもどす」を押してね。"), gUra);
    btn(gUra, "🌙 うらモード入口（たいいくかん→「うらモード」をタップでランク一覧・きんいろメダル）", function () { goCleared({ name: "facility", id: "gym" }, uraOverride(10, true, false)); }, "main");
    for (var ur = 1; ur <= 10; ur++) (function (rank) {
      btn(gUra, "🌙 うらモード ランク" + rank + " ちょくせつ戦闘" + (rank === 10 ? "（クリアで穴掘りが開く演出）" : ""), function () { goUraRank(rank); });
    })(ur);
    btn(gUra, "🌳 穴掘り（木の下で掘るシーン→原譜→うらばなし4話目）", function () { openBenchTest("dig", null, uraOverride(10, true, false)); }, "main");
    btn(gUra, "🌳 ベンチメニュー（「木のしたをほる」ボタン表示状態）", function () { openBenchTest("benchMenu", null, uraOverride(10, true, false)); }, "main");
    btn(gUra, "📖 むかしばなし一覧（うらばなし4話ぜんぶ開いた状態）", function () { openBenchTest("episodes", null, uraOverride(10, true, true)); }, "main");
    btn(gUra, "📖 うらばなし1「ひとりぼっちのバッハくん」", function () { openBenchTest("episode", "ura-1", uraOverride(10, true, true)); });
    btn(gUra, "📖 うらばなし2「ひとりじめしたいこえ」", function () { openBenchTest("episode", "ura-2", uraOverride(10, true, true)); });
    btn(gUra, "📖 うらばなし3「とおるくんのひみつのがくふ」", function () { openBenchTest("episode", "ura-3", uraOverride(10, true, true)); });
    btn(gUra, "📖 うらばなし4「木のしたのはこ」（原譜発見あと）", function () { openBenchTest("episode", "ura-4", uraOverride(10, true, true)); });
    btn(gUra, "🫖 おちゃかいのうらばなし（おくじょう）", function () { openBenchTest("teaTalk", null, uraOverride(10, true, true)); }, "main");
    btn(gUra, "♛ おくじょうメニュー（プリンセス6人・おちゃかい表示）", function () { openBenchTest("rooftop", null, uraOverride(10, true, true)); }, "main");
    btn(gUra, "🎯 屋上ゲーム：おんぷオブジェくずし", function () { openBenchTest("roofGame", "block", uraOverride(10, true, true)); });
    btn(gUra, "🧩 屋上ゲーム：おんぷだっしゅつ", function () { openBenchTest("roofGame", "escape", uraOverride(10, true, true)); });
    btn(gUra, "✨ 屋上ゲーム：おんぷあつめてけす", function () { openBenchTest("roofGame", "match", uraOverride(10, true, true)); });
    btn(gUra, "👾 屋上ゲーム：モンスターシューティング", function () { openBenchTest("roofGame", "monster", uraOverride(10, true, true)); });
    btn(gUra, "🏅 メダルずかん（きんいろメダル・うら記録・原譜の記録）", function () { goCleared({ name: "medals" }, uraOverride(10, true, true)); }, "main");
    btn(gUra, "🎉 1しゅうめの エンディング（2しゅうめ案内まで）", function () { goCleared({ name: "ending" }, uraOverride(0, false, false)); }, "main");
    btn(gUra, "🏠 タイトル（主人公「★クリアずみ」表示）", function () { goCleared({ name: "title" }, uraOverride(10, true, true)); });

    var g5 = section(box, "ばしょ・イベント・その他がめん");
    btn(g5, "♛ おくじょう（おくじょう）", function () { openOverlayMode("rooftop"); }, "main");
    btn(g5, "🌸 こうていのベンチ（ばばとじじ）", function () { openOverlayMode("bench"); }, "main");
    btn(g5, "🌟 ベンチさいしゅうけいたい（じじばば うたまもりへんしん）", function () { openOverlayMode("finalForm"); }, "main");
    btn(g5, "🎉 1しゅうめの エンディング", function () { go({ name: "ending" }); }, "main");
    btn(g5, "🗺 がくえんマップ", function () { go({ name: "map" }); });
    btn(g5, "🛒 ばいてん", function () { go({ name: "shop" }); });
    btn(g5, "📊 ステータス", function () { go({ name: "status" }); });
    btn(g5, "🎒 アイテム", function () { go({ name: "items" }); });
    btn(g5, "🏅 メダルずかん", function () { go({ name: "medals" }); });
    btn(g5, "🦸 スーツ", function () { go({ name: "suit" }); });
    btn(g5, "⚡ スーツしんかチャレンジ", function () { go({ name: "evo", grade: 6 }); });
    btn(g5, "💾 セーブ・ロード", function () { go({ name: "saveload" }); });
    btn(g5, "🎬 プロローグ", function () { go({ name: "prologue" }); });
    btn(g5, "🎬 イントロ（さいしょの会はなし）", function () { go({ name: "intro" }); });
    btn(g5, "🏁 けっかがめん（サンプル）", function () {
      go({ name: "result", title: "テストけっか", ok: true, lines: ["これはテストジャンプのけっかがめんサンプルだよ。"], events: [], returnTo: { name: "map" } });
    });
    btn(g5, "🏠 タイトル", function () { closePanel(); var b = bench(); if (b && b.go) b.go({ name: "title" }); });

    var g6 = section(box, "");
    btn(g6, "✕ とじる", closePanel, "dark");
    panel.appendChild(box);
    panel.addEventListener("click", function (ev) { if (ev.target === panel) closePanel(); });
    document.body.appendChild(panel);
  }
  function closePanel() { if (panel) { panel.remove(); panel = null; msgEl = null; } }

  function syncFab() {
    if (isBeta() && !fab) {
      fab = el("button", "🧪"); fab.title = "テストモードON";
      fab.id = "oto-test-fab"; fab.type = "button";
      fab.setAttribute("aria-label", "テストモード ぜんがめんジャンプをひらく");
      fab.addEventListener("click", function () { if (!panel) buildPanel(); });
      document.body.appendChild(fab);
    } else if (!isBeta() && fab) {
      fab.remove(); fab = null; closePanel(); clearTestMeta();
    }
  }
  setInterval(syncFab, 800);
  syncFab();
})();
