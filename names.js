/* 主人公6人の 下の名前の 差し替え。
   ゲーム内部は もとの名前の まま動かし、画面に出る 文字だけを 置きかえる。
   名前は セーブごと（settings.names）。タイトル画面では 入力中の名前を 使う。 */
(function (root) {
  var DEF = { uta: "うた", ito: "いと", aoi: "あおい", taichi: "たいち", nao: "なお", runa: "るな" };
  /* 名前では ない ことば（うた＝歌、ないと 等）。[前に あると ちがう, 後に あると ちがう] */
  var SKIP = {
    uta: [
      /([そょゃゅ]|こもり|子もり|はるの|かえるの|よろこびの |キーの|しっている |みんなの |先生の |せんせいの |たちの |いい |この |あたらしい |つくった |ひとりの |きみの |さんでいた |こえに |なかで )$/,
      /^(う|い|っ|わ|え|お(?!か)|つ|まもり|声|ごえ|こえ|では 1つ|を きいて|が とくい)/
    ],
    ito: [/(な|し|こ|ま|せ|か|く|だ|た)$/, /^(い|こ|う|ん|て|っ|し)/],
    aoi: [/かつらと $/, /(?!)/],
    taichi: [/(い|だ|っ)$/, /(?!)/],
    nao: [/(たい|れい)$/, /^(す|し|さ|り|か|き|く|お|そ)/],
    runa: [/(や|す|く|け)$/, /(?!)/]
  };
  function clean(v) { return String(v || "").replace(/[^ぁ-ゖァ-ヺー]/g, "").slice(0, 6); }
  function isName(id, s, at) {
    var k = SKIP[id], before = s.slice(0, at), after = s.slice(at + DEF[id].length);
    /* みょうじや「・」の あとは かならず 名前 */
    if (/(おとれん ?|ならしだ ?|うらはく ?|ひょうし ?|げんさい ?|・)$/.test(before) && !/こもり/.test(before.slice(-6))) return !(id === "uta" && /こもり|まもり/.test(after));
    if (k[0].test(before)) return false;
    if (/^(くん|ちゃん|さん|から)/.test(after)) return true;
    return !k[1].test(after);
  }
  var RE = /うた|いと|あおい|たいち|なお|るな/g;
  var ID = {}; Object.keys(DEF).forEach(function (id) { ID[DEF[id]] = id; });
  function apply(s, names) {
    return String(s).replace(RE, function (m, at, all) {
      var id = ID[m], v = clean(names && names[id]);
      return v && isName(id, all, at) ? v : m;
    });
  }
  var api = { DEF: DEF, clean: clean, apply: apply, isName: isName, pending: {} };
  if (typeof module !== "undefined") { module.exports = api; return; }
  root.__otoNames = api;
  /* 最後に遊んだ名前を おぼえて、タイトル画面でも その名前で出す */
  var KEY = "otoranger-lastnames-v1";
  var saved = "";
  try { saved = localStorage.getItem(KEY) || ""; api.pending = JSON.parse(saved) || {}; } catch (e) {}

  api.current = function () {
    var b = root.__otoBench;
    if (!b || !b.getState) return api.pending;
    var sc = b.getScreen && b.getScreen();
    if (sc === "title") return api.pending;
    var st = b.getState();
    var names = (st && st.settings && st.settings.names) || {};
    var json = JSON.stringify(names);
    api.pending = names;
    if (json !== saved) {
      saved = json;
      try { localStorage.setItem(KEY, json); } catch (e) {}
    }
    return names;
  };
  var seen = new WeakMap();   /* node → {o: もとの文字, v: 表示した文字} */
  var ATTR = ["aria-label", "alt"];
  function swap(key, holder, cur, set, names) {
    var rec = holder[key];
    if (!rec || rec.v !== cur) rec = { o: cur, v: cur };
    var next = apply(rec.o, names);
    rec.v = next; holder[key] = rec;
    if (next !== cur) set(next);
  }
  function node(n, names) {
    var h = seen.get(n);
    if (!h) { h = {}; seen.set(n, h); }
    if (n.nodeType === 3) {
      var p = n.parentNode;
      if (!p || /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName) || (p.closest && p.closest("[data-keep-name]"))) return;
      swap("t", h, n.nodeValue, function (v) { n.nodeValue = v; }, names);
    } else if (n.nodeType === 1) {
      if (n.closest("[data-keep-name]")) return;
      ATTR.forEach(function (a) {
        var c = n.getAttribute(a);
        if (c !== null) swap(a, h, c, function (v) { n.setAttribute(a, v); }, names);
      });
    }
  }
  function walk(top, names) {
    node(top, names);
    if (top.nodeType !== 1) return;
    var w = document.createTreeWalker(top, 5), n;
    while ((n = w.nextNode())) node(n, names);
  }
  var last = "";
  function refresh() { walk(document.body, api.current()); }
  api.refresh = refresh;
  function start() {
    new MutationObserver(function (list) {
      var names = api.current(), key = JSON.stringify(names);
      if (key !== last) { last = key; refresh(); return; }
      list.forEach(function (m) {
        if (m.type === "childList") m.addedNodes.forEach(function (n) { walk(n, names); });
        else node(m.target, names);
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
    refresh();
  }
  var C = root.CanvasRenderingContext2D && root.CanvasRenderingContext2D.prototype;
  if (C) ["fillText", "strokeText", "measureText"].forEach(function (f) {
    var org = C[f];
    C[f] = function (t) {
      var a = Array.prototype.slice.call(arguments);
      a[0] = apply(t, api.current());
      return org.apply(this, a);
    };
  });
  ["alert", "confirm"].forEach(function (f) {
    var org = root[f];
    if (org) root[f] = function (t) { return org.call(root, apply(t, api.current())); };
  });
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})(typeof window !== "undefined" ? window : this);
