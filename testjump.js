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
      return Object.assign({}, unlockAll(s), {
        coins: 9999, hp: hp, items: items, foods: foods, cleared: cleared,
        bossCleared: [1, 2, 3, 4, 5, 6], rescued: PRINCESSES.slice(),
        chests: ["chest-1", "chest-2", "chest-3", "chest-4", "chest-5", "chest-6", "chest-7", "chest-8", "chest-9", "chest-10"],
        medals: medals, bench: benchData,
        flags: Object.assign({}, s.flags || {}, { betaUnlockAll: true, betaInfinite: true })
      });
    });
    flash("ぜんぶ入り＋無限ONにしたよ（元にもどすボタンで復元できる）");
  }
  function restore() {
    if (!snapshot) { flash("もどす元のじょうたいがこのタブにないよ"); return; }
    var snap = snapshot; snapshot = null;
    update(function () { return JSON.parse(JSON.stringify(snap)); });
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

  function openOverlayMode(mode) {
    takeSnapshot();
    update(unlockAll);
    closePanel();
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
    box.appendChild(el("p", "どのがめんへもちょくせつ飛べるよ。ジャンプ時にぜんかいほう・ぜんいんかにゅう・ぜんいんスーツがじどうでONになる（適用まえのじょうたいはしたの「元にもどす」で戻せる）。"));
    msgEl = el("p"); msgEl.className = "msg"; box.appendChild(msgEl);

    var g0 = section(box, "じょうたいをかえる");
    btn(g0, "🎁 ぜんぶ入り（アイテム・食べ物・メダル・たからばこ・きゅうしゅつ・クリアぜんぶ＋無限）", applyEverything, "main");
    btn(g0, "↩ 適用まえのじょうたいにもどす", restore, "dark");
    btn(g0, "🔓 ぜんかいほうだけON（ぜんいん・スーツ）", function () { takeSnapshot(); update(unlockAll); flash("ぜんかいほうONにしたよ"); });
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

    var g5 = section(box, "ばしょ・イベント・その他がめん");
    btn(g5, "♛ おくじょう（おくじょう）", function () { openOverlayMode("rooftop"); }, "main");
    btn(g5, "🌸 こうていのベンチ（ばばとじじ）", function () { openOverlayMode("bench"); }, "main");
    btn(g5, "🌟 ベンチさいしゅうけいたい（じじばば うたまもりへんしん）", function () { openOverlayMode("finalForm"); }, "main");
    btn(g5, "🎉 エンディング", function () { go({ name: "ending" }); }, "main");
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
      fab.remove(); fab = null; closePanel();
    }
  }
  setInterval(syncFab, 800);
  syncFab();
})();
