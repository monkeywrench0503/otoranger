/* extras.js — otoranger 追加機能（app.js より先に読み込む）
   ・にがて診断（まちがえた おとの きろく）
   ・あそんだ じかんの きろく（ほごしゃメニュー用）
   ・ごほうび演出（かみふぶき）／やさしい しっぱい（れんぞく しっぱいの きろく）
   ・がめんの フェードイン、ボタンの さいしょうサイズ（48px）、タップおと
   きろくは この たんまつの localStorage だけに のこる。 */
(function () {
  var KEY_W = "otoranger-weak-v1";
  var KEY_P = "otoranger-play-v1";

  function load(k, d) {
    try {
      var v = JSON.parse(localStorage.getItem(k));
      return v && typeof v === "object" ? v : d;
    } catch (e) {
      return d;
    }
  }
  function save(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {}
  }
  function today() {
    var e = new Date();
    return e.getFullYear() + "-" + (e.getMonth() + 1) + "-" + e.getDate();
  }

  /* ---------- にがて診断 ---------- */
  var W = load(KEY_W, { total: 0, okTotal: 0, unlocked: false, notes: {} });
  if (!W.notes) W.notes = {};
  function keyOf(q) {
    return (q.clef || "treble") + "|" + q.d + "|" + (q.acc || 0) + "|" + (q.chordD === undefined || q.chordD === null ? "" : q.chordD);
  }
  function weakList() {
    var out = [];
    Object.keys(W.notes).forEach(function (k) {
      var n = W.notes[k];
      var len = n.h.length;
      if (len < 3) return;
      var miss = n.h.filter(function (x) { return x === 0; }).length;
      if (miss >= 3 && miss / len >= 0.3) out.push({ q: n.q, miss: miss, rate: miss / len });
    });
    out.sort(function (a, b) { return b.rate - a.rate || b.miss - a.miss; });
    return out.slice(0, 6);
  }
  var RANGE = { treble: [-4, 12], bass: [-12, 4] };
  var weak = {
    record: function (q, ok) {
      if (!q || typeof q.d !== "number") return;
      var k = keyOf(q);
      var n = W.notes[k];
      if (!n) n = W.notes[k] = { q: { d: q.d, acc: q.acc || 0, clef: q.clef || "treble", chordD: q.chordD }, h: [] };
      n.h.push(ok ? 1 : 0);
      if (n.h.length > 8) n.h.shift();
      W.total = (W.total || 0) + 1;
      if (ok) W.okTotal = (W.okTotal || 0) + 1;
      if (!W.unlocked && W.total >= 30 && weakList().length > 0) W.unlocked = true;
      save(KEY_W, W);
    },
    unlocked: function () { return !!W.unlocked; },
    list: weakList,
    total: function () { return W.total || 0; },
    okTotal: function () { return W.okTotal || 0; },
    remaining: function () { return Math.max(0, 30 - (W.total || 0)); },
    reset: function () {
      W = { total: 0, okTotal: 0, unlocked: false, notes: {} };
      save(KEY_W, W);
    },
    questions: function (count) {
      var L = weakList();
      var res = [];
      var last = null;
      for (var i = 0; i < count; i++) {
        var q;
        if (L.length && Math.random() < 0.75) {
          var p = L[Math.floor(Math.random() * L.length)].q;
          q = { d: p.d, acc: p.acc || 0, clef: p.clef || "treble" };
          if (p.chordD !== undefined && p.chordD !== null) q.chordD = p.chordD;
        } else {
          var base = L.length ? L[Math.floor(Math.random() * L.length)].q : { d: 2, clef: "treble" };
          var clef = base.clef || "treble";
          var r = RANGE[clef];
          var dd = base.d + (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 2));
          dd = Math.max(r[0], Math.min(r[1], dd));
          q = { d: dd, acc: 0, clef: clef };
        }
        if (last !== null && q.d === last && !q.chordD) {
          var r2 = RANGE[q.clef];
          q.d = q.d >= r2[1] ? q.d - 1 : q.d + 1;
        }
        last = q.d;
        res.push(q);
      }
      return res;
    }
  };

  /* ---------- あそんだ じかん ---------- */
  var P = load(KEY_P, { total: 0, days: {} });
  if (!P.days) P.days = {};
  var lastAct = Date.now();
  ["pointerdown", "keydown"].forEach(function (ev) {
    window.addEventListener(ev, function () { lastAct = Date.now(); window.__otoUserTapped = true; }, true);
  });
  setInterval(function () {
    if (document.hidden || Date.now() - lastAct > 60000) return;
    var sc = window.__otoBench && window.__otoBench.getScreen ? window.__otoBench.getScreen() : "";
    if (sc === "title") return;
    P.total = (P.total || 0) + 10;
    var t = today();
    P.days[t] = (P.days[t] || 0) + 10;
    var keys = Object.keys(P.days);
    if (keys.length > 60) delete P.days[keys[0]];
    save(KEY_P, P);
  }, 10000);
  var play = {
    todayMin: function () { return Math.round((P.days[today()] || 0) / 60); },
    totalMin: function () { return Math.round((P.total || 0) / 60); },
    daysLast7: function () {
      var n = 0;
      for (var i = 0; i < 7; i++) {
        var d = new Date(Date.now() - i * 86400000);
        var k = d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
        if (P.days[k] > 0) n++;
      }
      return n;
    }
  };

  /* ---------- しっぱいの れんぞく きろく ---------- */
  var fails = {};
  var songResult = function (key, cleared) {
    if (cleared) fails[key] = 0;
    else fails[key] = (fails[key] || 0) + 1;
    return fails[key];
  };

  /* ---------- ごほうび演出（かみふぶき） ---------- */
  var COLORS = ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#ec4899", "#a855f7", "#facc15"];
  var SHAPES = ["★", "♪", "♫", "♬", "●", "◆"];
  function burst(level) {
    try {
      var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      var n = level === "big" ? 54 : 28;
      if (reduce) n = Math.round(n / 3);
      var box = document.createElement("div");
      box.className = "oto-burst";
      box.setAttribute("aria-hidden", "true");
      for (var i = 0; i < n; i++) {
        var s = document.createElement("span");
        s.textContent = SHAPES[i % SHAPES.length];
        s.style.left = Math.random() * 100 + "%";
        s.style.color = COLORS[i % COLORS.length];
        s.style.fontSize = 16 + Math.floor(Math.random() * 22) + "px";
        s.style.animationDuration = 1.8 + Math.random() * 1.6 + "s";
        s.style.animationDelay = Math.random() * 0.9 + "s";
        s.style.setProperty("--dx", Math.round(Math.random() * 120 - 60) + "px");
        box.appendChild(s);
      }
      document.body.appendChild(box);
      setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 4200);
    } catch (e) {}
  }

  /* ---------- CSS ---------- */
  var css = [
    ".oto-burst{position:fixed;inset:0;pointer-events:none;z-index:9998;overflow:hidden}",
    ".oto-burst span{position:absolute;top:-8%;font-weight:900;text-shadow:0 2px 6px rgba(0,0,0,.35);animation:oto-fall linear both}",
    "@keyframes oto-fall{0%{transform:translate(0,0) rotate(0deg);opacity:1}85%{opacity:1}100%{transform:translate(var(--dx,0),115vh) rotate(540deg);opacity:0}}",
    "@keyframes oto-fade{from{opacity:0}to{opacity:1}}",
    /* がめんの きりかえ：あたらしく でてきた がめんだけ ふわっと */
    ".min-h-\\[100dvh\\].overflow-x-clip>div:not([class*=anim-]):not(.fixed):not([aria-hidden]){animation:oto-fade .24s ease-out both}",
    /* ボタンは こどもの ゆびで おしやすい 48px いじょう */
    "button,[role=tab]{min-height:48px}",
    /* たからばこの きらっと：うしろの もじが きえない よわい ひかり */
    ".oto-soft-flash{animation:.9s ease-out forwards oto-soft-flash!important;background:radial-gradient(circle at 50% 55%,rgba(255,255,255,.45),rgba(250,204,21,.18) 34%,transparent 68%)!important}",
    "@keyframes oto-soft-flash{0%{opacity:0}25%{opacity:.5}100%{opacity:0}}",
    "@media (prefers-reduced-motion: reduce){.min-h-\\[100dvh\\].overflow-x-clip>div{animation:none!important}}"
  ].join("\n");
  var st = document.createElement("style");
  st.id = "oto-extras-css";
  st.textContent = css;
  document.head.appendChild(st);

  /* ---------- タップおと（まだ おとが でない ボタンにも） ---------- */
  document.addEventListener(
    "click",
    function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      var b = t.closest("button,[role=tab]");
      if (!b || b.disabled) return;
      if (String(b.className).indexOf("shadow-[0_4px_0_rgba(0,0,0,0.25)]") >= 0) return; /* ふつうの ボタンは じぶんで ならす */
      if (b.closest(".oto-nosfx")) return;
      if (window.__otoSfx && window.__otoSfx.tap) {
        try { window.__otoSfx.tap(); } catch (e) {}
      }
    },
    true
  );

  /* ---------- しゅうかいを こえて のこる きろく（クリアした しゅじんこう・ベスト きろく） ----------
     セーブデータとは べつに、この たんまつの localStorage に ずっと のこす。 */
  var KEY_M = "otoranger-meta-v1";
  var M = load(KEY_M, { heroes: {}, rec: {} });
  if (!M.heroes) M.heroes = {};
  if (!M.rec) M.rec = {};
  /* テストモード専用の上書き（メモリ内だけ。localStorage には一切書かない）。
     testjump が二周目（うらモード・穴掘り）の確認用に立て、解除で元の記録に戻る。 */
  var testOverride = null;
  var meta = {
    setTestOverride: function (v) { testOverride = v || null; },
    testOverride: function () { return testOverride; },
    heroClear: function (id) {
      if (testOverride) return;
      if (!id || M.heroes[id]) return;
      M.heroes[id] = { n: 1, at: Date.now() };
      save(KEY_M, M);
    },
    heroes: function () {
      if (testOverride) return Object.assign({}, M.heroes, testOverride.heroes || {});
      return M.heroes;
    },
    /* ミニゲームの ベスト（0〜100てん）。あたらしい きろくなら true */
    facility: function (fid, gid, tier, score) {
      if (testOverride) return false;
      var k = "f:" + fid + ":" + gid, o = M.rec[k], isNew = !o || score > o.best;
      if (isNew) { M.rec[k] = { best: score, tier: tier }; save(KEY_M, M); }
      return isNew && !!o;
    },
    facilityBest: function (fid, gid) { return M.rec["f:" + fid + ":" + gid] || null; },
    /* ふよみチャレンジ：がくねんごとの ベストの せいかいりつと パーフェクトの かいすう */
    challenge: function (grade, R) {
      if (testOverride) return false;
      if (!R || !R.total || R.total < 5) return false;
      var k = "c:" + grade, o = M.rec[k] || { pct: 0, perfect: 0, plays: 0 };
      var pct = Math.round(R.correct / R.total * 100), isNew = pct > o.pct;
      o.plays += 1;
      if (R.perfect) o.perfect += 1;
      if (isNew) { o.pct = pct; o.correct = R.correct; o.total = R.total; }
      M.rec[k] = o; save(KEY_M, M);
      return isNew && o.plays > 1;
    },
    /* おくじょうゲーム：mode は "max"（おおきいほど よい）。あたらしい きろくなら true */
    roof: function (key, value, extra) {
      if (testOverride) return false;
      var k = "r:" + key, o = M.rec[k], isNew = !o || value > o.best;
      if (isNew) { M.rec[k] = { best: value, extra: extra || null }; save(KEY_M, M); }
      return isNew && !!o;
    },
    count: function (key) {
      if (testOverride) return 0;
      var k = "n:" + key; M.rec[k] = (M.rec[k] || 0) + 1; save(KEY_M, M); return M.rec[k];
    },
    get: function (k) {
      if (testOverride) {
        if (testOverride.rec && Object.prototype.hasOwnProperty.call(testOverride.rec, k)) return testOverride.rec[k];
        var um = /^u:(\d+)$/.exec(k);
        if (um) {
          var rk = Number(um[1]);
          return rk <= (testOverride.cleared || 0) ? { best: 10, cleared: true, perfect: true, plays: 1 } : null;
        }
      }
      return M.rec[k];
    },
    /* ひみつの はっけんなど（1かい みつけたら ずっと のこる） */
    flag: function (k) {
      if (testOverride && testOverride.flags && Object.prototype.hasOwnProperty.call(testOverride.flags, k)) return !!testOverride.flags[k];
      return !!M.rec["x:" + k];
    },
    setFlag: function (k) {
      if (testOverride) { if (!testOverride.flags) testOverride.flags = {}; testOverride.flags[k] = 1; return; }
      if (!M.rec["x:" + k]) { M.rec["x:" + k] = 1; save(KEY_M, M); }
    },
    /* うらモード（ランク1〜5）：10もん中 8もん いじょうで クリア。10もん ぜんぶで パーフェクト */
    ura: function (rank, correct, total, cleared, reached) {
      var k = "u:" + rank;
      var o = testOverride
        ? { best: rank <= (testOverride.cleared || 0) ? 10 : 0, cleared: rank <= (testOverride.cleared || 0), perfect: false, plays: 0 }
        : (M.rec[k] || { best: 0, cleared: false, perfect: false, plays: 0 });
      var passed = (cleared === undefined || cleared === null) ? correct >= 8 : !!cleared, perf = passed && correct >= total && total >= 10, firstClear = passed && !o.cleared, firstPerfect = perf && !o.perfect;
      o.plays += 1; if (correct > o.best) o.best = correct; var rc = passed ? total : (reached || correct); if (rc > (o.reach || 0)) o.reach = rc;
      if (passed) o.cleared = true; if (perf) o.perfect = true;
      if (testOverride) { if (passed) testOverride.cleared = Math.max(testOverride.cleared || 0, rank); }
      else { M.rec[k] = o; save(KEY_M, M); }
      var lines = [];
      if (!passed) lines.push("ハートが なくなる まえに さいごまで いこう！ ベストは " + (o.reach || 0) + "もんめ。もういちど ちょうせんしよう");
      if (firstClear) lines.push("🌙 ランク" + rank + " はじめての クリア！ きんいろメダル +1");
      else if (passed) lines.push("🌙 ランク" + rank + " クリア！（ベスト " + o.best + "もん）");
      if (firstPerfect) lines.push("✨ パーフェクト！ きんいろメダル +1");
      if (firstClear && rank < 10) {
        var hint = rank <= 4 ? "ランク10まで すすむと、バッハせんせいの ひみつに たどりつけるよ" :
          rank === 5 ? "ちょうど はんぶん！ グラウンドの 木の したが、ぽうっと ひかりはじめた…" :
          rank === 9 ? "あと 1ランク！ 木の したの ひかりが、いまにも あふれそう…！" :
          "ひかりが どんどん つよく なっている！（あと " + (10 - rank) + "ランク）";
        lines.push("📜 みんなの こえの かけらが あつまった（" + rank + " / 10）");
        lines.push(hint);
      }
      if (firstClear && rank === 10) {
        if (testOverride) { if (!testOverride.flags) testOverride.flags = {}; testOverride.flags.genpuReady = 1; }
        else { M.rec["x:genpuReady"] = 1; save(KEY_M, M); }
        lines.push("🌟 ランク10 クリア！ みんなの こえが ぜんぶ そろった！");
        lines.push("グラウンドの 木の したが、まぶしく ひかっている…！ ベンチの じじばばに はなしかけて、ほってみよう！");
      }
      return { passed: passed, lines: lines, firstClear: firstClear, firstPerfect: firstPerfect };
    },
    /* うらモードに はいれるか／どこまで クリアしたか（0〜5） */
    uraOpen: function () { return testOverride ? !testOverride.first : Object.keys(M.heroes).length > 0; },
    uraRank: function (r) {
      if (testOverride) return r <= (testOverride.cleared || 0) ? { best: 10, cleared: true, perfect: true, plays: 1 } : null;
      return M.rec["u:" + r] || null;
    },
    uraCleared: function () {
      if (testOverride) return testOverride.cleared || 0;
      var n = 0; for (var i = 1; i <= 10; i++) { var o = M.rec["u:" + i]; if (o && o.cleared) n = i; else break; } return n;
    },
    /* きんいろメダルの ごうけい：クリアした しゅじんこう ＋ ミニゲーム 100てん ＋ うらモード（クリア・パーフェクト） */
    gold: function () {
      if (testOverride && testOverride.gold != null) return testOverride.gold;
      var g = Object.keys(M.heroes).length, k, o;
      for (k in M.rec) {
        o = M.rec[k];
        if (k.indexOf("f:") === 0 && o.best >= 100) g++;
        if (k.indexOf("u:") === 0 && o) { if (o.cleared) g++; if (o.perfect) g++; }
      }
      return g;
    }
  };
  /* セーブデータの なまえ（スロットごと。このたんまつに ほぞん） */
  var NAME_KEY = "otoranger-savenames-v1";
  function loadNames() { try { return JSON.parse(localStorage.getItem(NAME_KEY) || "{}") || {}; } catch (e) { return {}; } }
  var saveNames = {
    get: function (slot) { return loadNames()[slot] || ""; },
    set: function (slot, name) { var o = loadNames(); if (name) o[slot] = name; else delete o[slot]; try { localStorage.setItem(NAME_KEY, JSON.stringify(o)); } catch (e) {} }
  };
  window.__otoExtra = { saveNames: saveNames, weak: weak, meta: meta, play: play, songResult: songResult, failCount: function (k) { return fails[k] || 0; }, burst: burst, lastMiss: "" };
})();

/* おとが きゅうに ならなくなる もんだいの たいさく（とくに iOS 15）。
   ・でんわ・つうち・ロック・タブきりかえで おとが「interrupted」に なると、じどうでは もどらない
   ・もどっても、おとの でぐちが しんでいて ならないまま（currentTime が すすまない）ことが ある
   → さわったとき・もどってきたとき に さいかいし、しんでいたら つくりなおす */
(function () {
  function ctx() { return window.Dt || null; }
  function kick() {
    var c = ctx(); if (!c || c.state === "running" || c.state === "closed") return;
    try { var p = c.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
  }
  ["touchstart", "touchend", "pointerdown", "mousedown", "keydown", "click"].forEach(function (ev) {
    document.addEventListener(ev, kick, { capture: true, passive: true });
  });
  function back() {
    kick();
    setTimeout(kick, 400);
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden) back(); });
  window.addEventListener("pageshow", back);
  window.addEventListener("focus", back);
  /* ばんにん：「ながれている」のに じかんが すすまないときは、つくりなおす */
  var lastT = -1, lastAt = 0, stuck = 0;
  setInterval(function () {
    var c = ctx();
    if (!c || document.hidden) { stuck = 0; lastT = -1; return; }
    if (c.state === "closed") { window.Dt = null; stuck = 0; lastT = -1; return; }
    if (c.state !== "running") { stuck = 0; lastT = -1; return; }
    var t = c.currentTime, now = Date.now();
    if (lastT >= 0 && t === lastT && now - lastAt > 1500) {
      stuck++;
      if (stuck >= 2) {
        stuck = 0; lastT = -1;
        try { c.close(); } catch (e) {}
        window.Dt = null; window.Xe = null; window.wt = null;
        return;
      }
    } else { stuck = 0; }
    if (t !== lastT) { lastT = t; lastAt = now; }
  }, 1500);
})();

/* ゲームの 画面は スクロールなしで 1画面に おさめる
   (1) あそんでいる あいだは 上の かざりを かくす (2) それでも はみ出すぶんは 全体を すこし ちぢめる */
(function () {
  "use strict";
  var PLAY = { minigame: 1, challenge: 1, flash: 1, bells: 1, result: 1 };
  var MIN_ZOOM = 0.57;
  var css = document.createElement("style");
  css.textContent = [
    "body.oto-play main{padding-bottom:4px;padding-top:2px}",
    "body.oto-play main>header{margin-bottom:2px;padding-bottom:2px}",
    "body.oto-play main>header>div:nth-child(2){display:none}",
    "body.oto-play main>div.overflow-x-auto{display:none}",
    "body.oto-play main>p:last-child{display:none}",
    "body.oto-play main>button.fixed{top:calc(10px + env(safe-area-inset-top,0px))!important}",
    "body.oto-play .scene-enter>div.pointer-events-none:first-child{display:none}",
    "body.oto-play .oto-fit{gap:6px}",
    "body.oto-play .oto-fit.oto-late>p.bg-indigo-950,body.oto-play .oto-fit.oto-late>div[class*='bg-amber-50']{display:none}",
    "body.oto-play .oto-fit>div[class*='bg-amber-50']{padding-top:0;padding-bottom:0}",
    "body.oto-play .oto-fit [aria-label='たたかう なかま'] .sprite-wrap,body.oto-play .oto-fit [aria-label='たたかう なかま'] .sprite-img{height:clamp(56px,11vh,96px)!important}",
    "body.oto-play .oto-fit>div.relative.px-2{padding-top:0;padding-bottom:0}"
  ].join("");
  document.head.appendChild(css);

  var box = null, zoom = 1, seen = 0, screen = "", waiting = false;
  function findBox() {
    var main = document.querySelector("#root main, main");
    if (!main) return null;
    var list = Array.prototype.filter.call(main.children, function (n) {
      return n.tagName === "DIV" && !/overflow-x-auto/.test(n.className);
    });
    return list[list.length - 1] || null;
  }
  function fit() {
    waiting = false;
    var b = window.__otoBench;
    var s = b && b.getScreen ? b.getScreen() : "";
    var play = !!PLAY[s];
    if (document.body.classList.contains("oto-play") !== play) document.body.classList.toggle("oto-play", play);
    var el = play ? findBox() : null;
    if (el !== box || s !== screen) {
      if (box) { box.style.zoom = ""; box.classList.remove("oto-fit"); }
      box = el; screen = s; zoom = 1; seen = 0;
      if (box) { box.classList.add("oto-fit"); window.scrollTo(0, 0); }
    }
    if (!box) return;
    /* たたかい・テスト：2もん目からは 先生の セリフと しかけの 帯を かくして、ボタンを 大きく */
    var q = s === "challenge" && box.textContent.match(/(\d+)\s*\/\s*\d+もん/);
    box.classList.add("oto-fit");
    box.classList.toggle("oto-late", !!q && +q[1] > 1);
    if (box.offsetHeight === seen) return;
    zoom = 1;
    /* ちぢめた状態の 座標は ブラウザごとに ちがうので、上の位置は 等倍で はかる */
    box.style.zoom = "";
    var top = box.getBoundingClientRect().top + window.scrollY;
    box.style.zoom = zoom < 1 ? zoom.toFixed(3) : "";
    for (var i = 0; i < 4; i++) {
      var h = box.offsetHeight * zoom;
      var over = top + h - (window.innerHeight - 4);
      if (over <= 1 || zoom <= MIN_ZOOM) break;
      zoom = Math.max(MIN_ZOOM, zoom * (h - over) / h);
      box.style.zoom = zoom.toFixed(3);
    }
    seen = box.offsetHeight;
  }
  function later() { if (!waiting) { waiting = true; requestAnimationFrame(fit); } }
  new MutationObserver(later).observe(document.body, { childList: true, subtree: true });
  window.addEventListener("resize", function () { zoom = 1; seen = 0; if (box) box.style.zoom = ""; later(); });
  setInterval(later, 400);
})();
