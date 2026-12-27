/* オトレンジャー 演出エンジン
   ・粒（キラキラ・破片・音符）は 1まいの canvas に まとめて えがく（うごいている 時だけ 動く）
   ・ぜんぶ 指を とおす（pointer-events:none）ので、ゲームの 操作は さまたげない
   ・assets/ に 追加の絵が あれば 自動で つかい、なければ 今の絵と CSS で 演出する
   ・⚙ の「えんしゅつを ひかえめに」または 端末の「視差効果を減らす」で 弱くなる */
(function () {
  "use strict";
  var FX = window.__otoFx = { time: "" };
  var D = document, W = window;
  function mq() { try { return W.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } }
  var lite = false;
  try { lite = localStorage.getItem("oto-fx-lite") === "1"; } catch (e) {}
  FX.isLite = function () { return lite || mq(); };
  FX.setLite = function (v) { lite = !!v; try { localStorage.setItem("oto-fx-lite", v ? "1" : "0"); } catch (e) {} D.documentElement.classList.toggle("ofx-lite", FX.isLite()); };
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function screen() { try { return W.__otoBench.getScreen(); } catch (e) { return ""; } }
  function state() { try { return W.__otoBench.getState() || {}; } catch (e) { return {}; } }
  function sfx() { return W.__otoSfx; }
  function el(cls, html, css, parent) {
    var n = D.createElement("div"); n.className = cls; if (html) n.innerHTML = html; if (css) n.style.cssText = css;
    n.setAttribute("aria-hidden", "true"); (parent || D.body).appendChild(n); return n;
  }
  function gone(n, ms) { setTimeout(function () { if (n && n.parentNode) n.parentNode.removeChild(n); }, ms); }
  function anim(n, frames, opt) { try { return n.animate(frames, opt); } catch (e) { return null; } }

  /* ちぢめて ある 画面（CSS zoom）でも 正しい 場所を とる。古い Safari は 倍率を ふくまない 座標を かえす */
  var legacyZoom = null;
  function probe() {
    var a = D.createElement("div"); a.style.cssText = "position:absolute;left:0;top:0;zoom:.5;visibility:hidden";
    var b = D.createElement("div"); b.style.cssText = "width:100px;height:10px"; a.appendChild(b); D.body.appendChild(a);
    legacyZoom = b.getBoundingClientRect().width > 75; a.remove();
  }
  function rect(n) {
    if (!n) return null;
    if (legacyZoom === null) probe();
    var r = n.getBoundingClientRect(), z = 1;
    if (legacyZoom) for (var p = n; p && p.style; p = p.parentElement) z *= parseFloat(p.style.zoom) || 1;
    return { x: r.left * z, y: r.top * z, w: r.width * z, h: r.height * z, cx: (r.left + r.width / 2) * z, cy: (r.top + r.height / 2) * z };
  }
  FX.rect = rect;

  /* ---------- 絵の じどう よみこみ ---------- */
  var DIR = "assets/", found = {};
  function dict(prefix) {
    var d = W.__OTORANGER_IMG__; if (!d) return "";
    for (var k in d) if (k.indexOf(prefix) === 0) return d[k];
    return "";
  }
  /* つかえるなら URL、まだ／ないなら null（1回だけ さがす） */
  FX.art = function (name) {
    var f = found[name];
    if (f) return f.ok ? f.url : null;
    /* 組ごとに 1まいめ だけ さがし、あった 組だけ のこりも さがす（むだな 通信を しない） */
    var g = name.match(/^(?:uta|ito|aoi|taichi|nao|runa)-(suit|evo\d)-(blink|[a-z]+)$/), lead = g ? "uta-" + g[1] + "-" + (g[2] === "blink" ? "blink" : "jump") : /^cutin-/.test(name) ? "cutin-uta" : /^boss-cutin-/.test(name) ? "boss-cutin-schubert" : /^boss-/.test(name) ? "boss-schubert-idle" : /^bg-/.test(name) ? "bg-school-evening" : name === "chest-open" ? "chest-closed" : "";
    if (lead && lead !== name) { FX.art(lead); if (!found[lead].ok) return null; }
    f = found[name] = { ok: false, url: DIR + name + ".webp" };
    var im = new Image(); im.onload = function () { f.ok = true; }; im.src = f.url;
    return null;
  };

  /* 組が あると わかっていれば、読みこみを またずに URL を 使う */
  function artNow(name, lead) { var u = FX.art(name); return u || (found[lead] && found[lead].ok ? DIR + name + ".webp" : null); }

  /* ---------- ボス戦：なかまの列を ボスより 左に おさめる ----------
     iPhone で 画像の幅が 大きく計算されないよう、幅は 絵の たてよこ比から 決める */
  function fitParty() {
    var p = document.querySelector("[data-fx-party]");
    if (!p || !p.parentNode) return;
    var b = p.parentNode.querySelector("[data-fx-boss]");
    if (!b) return;
    var need = 0, kids = [].filter.call(p.children, function (c) { return c.querySelector(".sprite-img"); });
    kids.forEach(function (c) {
      var i = c.querySelector(".sprite-img"), h = parseFloat(i.style.height) || i.offsetHeight;
      if (i.naturalHeight) i.style.width = Math.round(h * i.naturalWidth / i.naturalHeight) + "px";
      need += i.offsetWidth;
    });
    var room = p.parentNode.clientWidth - b.offsetWidth - 14;
    var k = need > room && room > 0 ? room / need : 1;
    p.style.transformOrigin = "left bottom";
    p.style.transform = k < 1 ? "scale(" + k.toFixed(3) + ")" : "";
  }
  /* 右へ ふみこむ 動きは ボスに かぶるので、その場で はねる */
  var partyCss = document.createElement("style");
  partyCss.textContent = "[data-fx-party] .sprite-motion-punch,[data-fx-party] .sprite-motion-kick{animation:ofx-hop .45s ease-out!important}" +
    "[data-fx-party] .sprite-ghost{display:none!important}" +
    "@keyframes ofx-hop{0%,100%{translate:0 0;scale:1}40%{translate:0 -18px;scale:1.08}70%{translate:0 2px;scale:1}}";
  document.head.appendChild(partyCss);
  var fitQueued = false;
  function queueFit() {
    if (fitQueued) return;
    fitQueued = true;
    requestAnimationFrame(function () { fitQueued = false; fitParty(); });
  }
  new MutationObserver(queueFit).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
  document.addEventListener("load", queueFit, true);
  W.addEventListener("resize", queueFit);

  /* ---------- 粒の canvas ---------- */
  var cv = null, cx = null, parts = [], running = false, last = 0, dpr = 1, slow = 0, power = 1;
  function layer() {
    if (cv) return;
    cv = D.createElement("canvas"); cv.id = "oto-fx"; cv.setAttribute("aria-hidden", "true");
    cv.style.cssText = "position:fixed;left:0;top:0;width:100vw;height:100%;pointer-events:none;z-index:100002";
    D.body.appendChild(cv); cx = cv.getContext("2d"); size(); W.addEventListener("resize", size);
  }
  function size() { dpr = Math.min(1.5, W.devicePixelRatio || 1); cv.width = Math.round(W.innerWidth * dpr); cv.height = Math.round(W.innerHeight * dpr); }
  function add(p) {
    if (parts.length > 260) return;
    p.t = -(p.delay || 0); p.vx = p.vx || 0; p.vy = p.vy || 0; p.g = p.g || 0; p.r = p.r || 0; p.vr = p.vr || 0; p.life = p.life || 0.7;
    parts.push(p);
    if (!running) { layer(); running = true; last = performance.now(); requestAnimationFrame(tick); }
  }
  function star(c, s) { c.beginPath(); for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4, q = i % 2 ? s * 0.32 : s; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill(); }
  function tick(now) {
    var ms = now - last, dt = Math.min(0.05, ms / 1000); last = now;
    /* おもい 端末では じどうで 粒を へらす */
    if (ms > 34) { if (++slow > 24) { power = Math.max(0.35, power * 0.7); slow = 0; } } else if (slow > 0) slow -= 0.5;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W.innerWidth, W.innerHeight);
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i]; p.t += dt; if (p.t < 0) continue;
      var u = p.t / p.life;
      if (u >= 1) { parts.splice(i, 1); if (p.end) p.end(); continue; }
      if (p.to) { var e = p.ease ? u * u : u; var hx = p.x0 === undefined ? (p.x0 = p.x) : p.x0, hy = p.y0 === undefined ? (p.y0 = p.y) : p.y0;
        p.x = hx + (p.to[0] - hx) * e; p.y = hy + (p.to[1] - hy) * e - Math.sin(u * Math.PI) * (p.arc || 0);
        if (p.trail && Math.random() < 0.7 * power) add({ k: "dot", x: p.x, y: p.y, s: rnd(2, 5), c: p.trail, life: 0.35, vx: rnd(-20, 20), vy: rnd(-20, 20) });
      } else { p.vy += p.g * dt; var dr = p.drag ? Math.pow(p.drag, dt * 60) : 1; p.vx *= dr; p.vy *= dr; p.x += p.vx * dt; p.y += p.vy * dt; }
      p.r += p.vr * dt;
      cx.save(); cx.globalAlpha = Math.max(0, Math.min(1, (p.a || 1) * (p.fade === "in" ? Math.sin(u * Math.PI) : u > 0.6 ? (1 - u) / 0.4 : 1)));
      cx.translate(p.x, p.y); cx.fillStyle = cx.strokeStyle = p.c || "#fff";
      if (p.k === "ring") { cx.lineWidth = Math.max(0.5, (p.w || 6) * (1 - u)); cx.beginPath(); cx.arc(0, 0, p.s * (1 - Math.pow(1 - u, 3)) + 1, 0, 7); cx.stroke(); }
      else if (p.k === "star") { cx.rotate(p.r); star(cx, p.s * (1 - u * 0.5)); }
      else if (p.k === "shard") { cx.rotate(p.r); cx.beginPath(); cx.moveTo(-p.s, -p.s * 0.5); cx.lineTo(p.s * 0.7, -p.s * 0.8); cx.lineTo(p.s, p.s * 0.6); cx.lineTo(-p.s * 0.3, p.s); cx.closePath(); cx.fill(); cx.globalAlpha *= 0.6; cx.fillStyle = "#fff"; cx.fillRect(-p.s * 0.4, -p.s * 0.4, p.s * 0.5, 2); }
      else if (p.k === "coin") { var q = Math.abs(Math.cos(p.r)); cx.scale(Math.max(0.12, q), 1); cx.fillStyle = "#b45309"; cx.beginPath(); cx.arc(0, 0, p.s, 0, 7); cx.fill(); cx.fillStyle = "#fbbf24"; cx.beginPath(); cx.arc(0, 0, p.s * 0.82, 0, 7); cx.fill(); cx.fillStyle = "#fef3c7"; cx.font = "900 " + p.s * 1.2 + "px sans-serif"; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText("♪", 0, 1); }
      else if (p.k === "text") { cx.rotate(p.r); var g = p.pop ? 1 + 0.6 * Math.max(0, 1 - u * 6) : 1; cx.scale(g, g); cx.font = "900 " + p.s + "px 'Hiragino Maru Gothic ProN','M PLUS Rounded 1c',sans-serif"; cx.textAlign = "center"; cx.textBaseline = "middle"; if (p.line) { cx.lineWidth = p.s * 0.22; cx.lineJoin = "round"; cx.strokeStyle = p.line; cx.strokeText(p.txt, 0, 0); } cx.fillText(p.txt, 0, 0); }
      else { cx.beginPath(); cx.arc(0, 0, Math.max(0.4, p.s * (1 - u * 0.6)), 0, 7); cx.fill(); }
      cx.restore();
    }
    if (parts.length) requestAnimationFrame(tick); else { running = false; cx.clearRect(0, 0, W.innerWidth, W.innerHeight); }
  }
  FX.count = function () { return parts.length; };
  function amount(n) { return Math.max(1, Math.round(n * power * (FX.isLite() ? 0.3 : 1))); }
  var RAIN = ["#ef4444", "#f59e0b", "#facc15", "#22c55e", "#3b82f6", "#ec4899", "#a855f7"], NOTES = ["♪", "♫", "♬", "♩"];
  function burst(x, y, o) {
    o = o || {}; var n = amount(o.n || 14), c = o.c || ["#fde047", "#fff7ed", "#f59e0b"], sp = o.sp || 220;
    for (var i = 0; i < n; i++) {
      var a = Math.PI * 2 * i / n + rnd(-0.2, 0.2), v = rnd(0.45, 1) * sp;
      var k = o.notes && i % 3 === 0 ? "text" : i % 2 ? "star" : "dot";
      add({ k: k, x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0), g: o.g === undefined ? 260 : o.g, drag: 0.965, s: k === "text" ? rnd(16, 26) : k === "star" ? rnd(5, 11) : rnd(2, 5), c: pick(c), txt: pick(NOTES), vr: rnd(-6, 6), life: rnd(0.5, o.life || 0.95) });
    }
    if (!o.noring) add({ k: "ring", x: x, y: y, s: o.ring || 46, c: c[0], w: 7, life: 0.4 });
  }
  FX.burst = burst;
  FX.shards = function (x, y, color, n) {
    n = amount(n || 9);
    for (var i = 0; i < n; i++) add({ k: "shard", x: x + rnd(-10, 10), y: y + rnd(-8, 8), vx: rnd(-190, 190), vy: rnd(-260, -40), g: 720, s: rnd(4, 9), c: i % 4 ? color : "#fff", r: rnd(0, 6), vr: rnd(-12, 12), life: rnd(0.55, 0.95) });
    add({ k: "ring", x: x, y: y, s: 34, c: color, life: 0.3 });
  };
  /* canvas や 箱の 中の 座標から 画面の 座標へ */
  FX.inside = function (node, u, v) { var r = rect(node); return r ? [r.x + r.w * u, r.y + r.h * v] : [0, 0]; };
  FX.word = function (x, y, txt, color, sz) { var hw = (sz || 26) * txt.length * 0.55 + 6; x = Math.max(hw, Math.min(W.innerWidth - hw, x)); add({ k: "text", txt: txt, x: x, y: y, vy: -46, s: sz || 26, c: color || "#fde047", line: "#7c2d12", pop: true, life: 0.95 }); };
  function shake(n, px) { if (n && !FX.isLite()) anim(n, [0, -1, 1, -0.7, 0.6, -0.3, 0].map(function (k) { return { translate: k * (px || 6) + "px 0" }; }), { duration: 320 }); }

  /* ---------- 1) ボタン ---------- */
  var tapX = 0, tapY = 0, tapAt = 0;
  D.addEventListener("pointerdown", function (ev) {
    tapX = ev.clientX; tapY = ev.clientY; tapAt = Date.now();
    var b = ev.target && ev.target.closest && ev.target.closest("button,[role=tab]");
    if (!b || b.disabled || b.closest("#oto-test-panel")) return;
    if (FX.isLite()) return;
    anim(b, [{ scale: "1" }, { scale: ".92 .88" }, { scale: "1.05 1.07" }, { scale: ".99" }, { scale: "1" }], { duration: 300, easing: "ease-out" });
    var c = "#fff"; try { var m = getComputedStyle(b).backgroundColor; if (/rgb\(/.test(m)) c = m; } catch (e) {}
    add({ k: "ring", x: tapX, y: tapY, s: 44, c: "#fff", w: 6, life: 0.34 });
    add({ k: "ring", x: tapX, y: tapY, s: 30, c: c, w: 9, life: 0.28 });
    for (var i = 0, n = amount(6); i < n; i++) { var a = i * 6.28 / n; add({ k: "dot", x: tapX, y: tapY, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130, drag: 0.93, s: 3, c: i % 2 ? "#fff" : c, life: 0.32 }); }
  }, true);

  /* ---------- 2〜8, 10, 12) 譜読み・ボス戦 ---------- */
  var COL = { uta: "#ef4444", ito: "#3b82f6", aoi: "#ec4899", taichi: "#22c55e", nao: "#facc15", runa: "#f8fafc" };
  var WAZA = { uta: "ト音 ブレイズ！", ito: "ブルー リズム キック！", aoi: "ピンク ハーモニー！", taichi: "グリーン ビート！", nao: "ひかりの メロディー！", runa: "ホワイト ワルツ！" };
  /* [ファイル名, もとの絵の番号, 顔の横の場所, 顔の縦の場所, 顔の大きさ] */
  var SLUG = { "シューベルト": ["schubert", 1, 0.272, 0.13, 0.075], "モーツァルト": ["mozart", 1, 0.512, 0.12, 0.07], "ショパン": ["chopin", 1, 0.735, 0.115, 0.07], "ブラームス": ["brahms", 2, 0.193, 0.245, 0.06], "ヴィヴァルディ": ["vivaldi", 2, 0.507, 0.285, 0.075], "ドビュッシー": ["debussy", 2, 0.808, 0.2, 0.055], "ベートーベンきょうとう": ["beethoven", 3, 0.325, 0.31, 0.13], "バッハこうちょう": ["bach", 3, 0.72, 0.19, 0.12] };
  /* もとの絵から 顔が w×h の箱の (fx,fy) に、横はば faceW で くるように きりぬく */
  function faceCss(name, w, h, faceW, fx, fy) {
    var s = SLUG[name]; if (!s) return "";
    var a = FX.art("boss-cutin-" + s[0]); if (a) return "background-image:url(" + a + ");background-size:cover;background-position:center";
    var iw = Math.max(faceW / s[4], w), ih = iw * 2 / 3; if (ih < h) { ih = h; iw = h * 1.5; }
    var x = Math.min(0, Math.max(w - iw, w * fx - s[2] * iw)), y = Math.min(0, Math.max(h - ih, h * fy - s[3] * ih));
    return "background-image:url(" + dict("villains" + s[1]) + ");background-size:" + Math.round(iw) + "px auto;background-position:" + Math.round(x) + "px " + Math.round(y) + "px";
  }
  function noteEl() { return D.querySelector('svg[aria-label="がくふ"] circle[stroke-width="3.5"]'); }
  function partyBox() { return D.querySelector("[aria-label='たたかう なかま']"); }
  /* DOM が 新しい 絵に かわる 前に よぶ（いまの おんぷの 場所を おぼえる） */
  FX.answer = function (o) {
    var nr = rect(noteEl()), x = nr ? nr.cx : W.innerWidth / 2, y = nr ? nr.cy : W.innerHeight / 2;
    if (o.ok) {
      burst(x, y, { n: 12 + Math.min(12, o.streak * 2), c: o.streak >= 5 ? RAIN : ["#fde047", "#fff", "#22c55e"], sp: 200 + Math.min(120, o.streak * 14), notes: true, ring: 50 });
      if (o.streak % 5 || FX.isLite()) setTimeout(function () { attack(o, x, y); }, 60);
      if (o.streak > 0 && o.streak % 5 === 0 && !o.last) setTimeout(function () { cutin({ kid: o.who, title: o.streak + "コンボ！", sub: WAZA[o.who] || "ひっさつわざ！" }); }, 120);
      else if (o.streak === 3) setTimeout(function () { var r = rect(partyBox()); if (r) FX.word(r.x + r.w * 0.5, r.y + r.h * 0.3, "のってきた！", "#fde047", 24); }, 160);
    } else {
      /* しょんぼり おちる おんぷ */
      add({ k: "text", txt: "♪", x: x, y: y, vy: -70, g: 520, s: 40, c: "#94a3b8", line: "#fff", vr: 1.6, life: 0.8 });
      add({ k: "text", txt: "💧", x: x + 18, y: y - 14, vy: -20, g: 160, s: 18, life: 0.7 });
      setTimeout(function () { var s = D.querySelector('svg[aria-label="がくふ"]'); shake(s && s.parentNode, 6); }, 30);
      if (o.boss && o.misses % 2 === 1) setTimeout(function () { cutin({ boss: o.boss, title: o.label || "", sub: "" }); }, 80);
    }
  };
  function attack(o, nx, ny) {
    var box = partyBox(), b = D.querySelector("[data-fx-boss]"); if (!box) return;
    var f = rect(box.children[o.idx] || box), c = COL[o.who] || "#fde047";
    burst(f.cx, f.cy, { n: 6, c: [c, "#fff"], sp: 110, ring: 30, g: 0 });
    if (!b || o.last) return;
    var t = rect(b), shots = o.streak >= 5 ? 3 : 1;
    for (var i = 0; i < shots; i++) (function (i) {
      add({ k: "text", txt: NOTES[i % 4], x: f.cx, y: f.cy, to: [t.cx + rnd(-8, 8), t.y + t.h * 0.4 + rnd(-10, 10)], arc: 26 + i * 16, ease: true, s: 26 + Math.min(18, o.streak * 2), c: c, line: "#1e1b4b", vr: 9, trail: c, delay: i * 0.08, life: 0.26,
        end: function () { burst(t.cx, t.y + t.h * 0.4, { n: 10, c: [c, "#fff", "#fde047"], sp: 190, ring: 52 }); if (!i) hurt(b); } });
    })(i);
  }
  function hurt(b) {
    if (FX.isLite()) return;
    anim(b, [{ translate: "0 0", rotate: "0deg", filter: "brightness(1)" }, { translate: "16px -5px", rotate: "7deg", filter: "brightness(1.9)" }, { translate: "9px 0", rotate: "3deg", filter: "brightness(1.2)" }, { translate: "0 0", rotate: "0deg", filter: "brightness(1)" }], { duration: 420, easing: "ease-out" });
  }
  function kidSrc(id) {
    var a = FX.art("cutin-" + id); if (a) return { src: a, wide: true };
    var names = ["uta", "ito", "aoi", "taichi", "nao", "runa"], j = (state().joined || names), box = partyBox();
    var i = j.indexOf(id), im = box && box.children[i] && box.children[i].querySelector("img:not(.sprite-ghost)");
    return { src: im ? im.src : dict(id + "-suit-serious"), wide: false };
  }
  /* たたかいの ステージの 上だけに 出す（がくふと こたえボタンは かくさない） */
  function cutin(o) {
    if (FX.isLite()) return;
    var box = partyBox(), stage = box && box.parentNode && box.parentNode.parentNode, r = rect(stage); if (!r) return;
    var svg = rect(D.querySelector('svg[aria-label="がくふ"]')), h = Math.max(78, Math.min(150, r.h)), top = r.y;
    if (svg) h = Math.min(h, svg.y - top - 2);
    if (h < 50) return;
    var c = o.boss ? "#6d28d9" : COL[o.kid] || "#f59e0b", dark = o.boss ? "#1e1b4b" : "#7c2d12";
    var n = el("ofx-cutin" + (o.boss ? " boss" : ""), "", "top:" + top + "px;height:" + h + "px;--c:" + c + ";--d:" + dark), pic = D.createElement("div"); pic.className = "pic";
    if (o.boss) {
      pic.style.cssText = faceCss(o.boss, W.innerWidth * 0.52, h, h * 0.62, 0.45, 0.46);
    } else {
      var k = kidSrc(o.kid);
      if (k.wide) pic.style.cssText = "background-image:url(" + k.src + ");background-size:cover;background-position:center";
      else { var im = D.createElement("img"); im.src = k.src; im.alt = ""; pic.appendChild(im); pic.className += " kid"; }
    }
    n.appendChild(pic);
    var t = D.createElement("div"); t.className = "txt"; var b1 = D.createElement("b"); b1.textContent = o.title; t.appendChild(b1);
    if (o.sub) { var s1 = D.createElement("span"); s1.textContent = o.sub; t.appendChild(s1); }
    n.appendChild(t); gone(n, 1050);
    if (!o.boss) setTimeout(function () { for (var q = 0; q < amount(14); q++) add({ k: "star", x: rnd(0, W.innerWidth), y: top + (q % 2 ? 4 : h - 4), vx: rnd(120, 320), s: rnd(5, 10), c: pick([c, "#fff", "#fde047"]), life: 0.7 }); }, 180);
  }
  FX.cutin = cutin;
  /* とどめ：1回だけ ゆっくり 白くなる（点滅は しない） */
  FX.finish = function (boss) {
    var b = D.querySelector("[data-fx-boss]"), r = rect(b);
    if (!boss || !r) { burst(W.innerWidth / 2, W.innerHeight * 0.4, { n: 26, c: RAIN, sp: 360, notes: true, ring: 140, life: 1.2 }); return; }
    var x = r.cx, y = r.y + r.h * 0.45;
    anim(b, [{ translate: "0 0", rotate: "0deg", filter: "brightness(1)" }, { translate: "18px -14px", rotate: "10deg", filter: "brightness(1.8)", offset: 0.25 }, { translate: "30px 20px", rotate: "26deg", filter: "brightness(1.4) grayscale(.6)", opacity: 0.7 }], { duration: 1600, easing: "cubic-bezier(.1,.8,.3,1)", fill: "forwards" });
    var n = el("ofx-finish", "", "--x:" + x + "px;--y:" + y + "px"); gone(n, 2250);
    var w = el("ofx-bigword", "とどめ！", ""); gone(w, 1500);
    for (var i = 0; i < 4; i++) (function (i) { setTimeout(function () { burst(x + rnd(-30, 30), y + rnd(-30, 30), { n: 16, c: RAIN, sp: 300, notes: true, ring: 90 + i * 40, life: 1.2 }); }, i * 230); })(i);
  };
  /* 5) のこり すこしで もりあがる */
  FX.tension = function (on) {
    D.body.classList.toggle("ofx-tension", !!on); W.__otoTempo = on ? 1.14 : 1;
  };
  /* 30) おんぷが「ここまで！」に ちかい */
  var heartAt = 0;
  FX.heart = function () { var n = Date.now(); if (n - heartAt < 620) return; heartAt = n; try { sfx().heart(); } catch (e) {} };

  /* 9) ボス とうじょう */
  FX.bossEnter = function (name, skill) {
    if (FX.isLite()) return;
    var n = el("ofx-boss", "", ""), s = SLUG[name], bg = D.createElement("div"); bg.className = "pic";
    if (s) bg.style.cssText = faceCss(name, W.innerWidth, W.innerHeight, Math.min(W.innerWidth * 0.42, 260), 0.5, 0.3);
    n.appendChild(bg);
    var h = D.createElement("div"); h.className = "nm"; h.style.fontSize = "min(" + (86 / Math.max(5, name.length)).toFixed(1) + "vw,72px)";
    name.split("").forEach(function (ch, i) { var q = D.createElement("i"); q.textContent = ch; q.style.animationDelay = 0.45 + i * 0.06 + "s"; h.appendChild(q); });
    n.appendChild(h); var k = D.createElement("div"); k.className = "sk"; k.textContent = "ひっさつわざ「" + skill + "」"; n.appendChild(k);
    setTimeout(function () { shake(D.getElementById("root"), 9); burst(W.innerWidth / 2, W.innerHeight * 0.62, { n: 24, c: ["#a855f7", "#e9d5ff", "#6d28d9"], sp: 420, ring: 200, noring: false }); }, 480 + name.length * 60);
    gone(n, 2500);
  };

  /* 25) アイテムごとの 演出 */
  FX.item = function (id) {
    var nr = rect(noteEl()), pb = rect(partyBox()), x = nr ? nr.cx : W.innerWidth / 2, y = nr ? nr.cy : W.innerHeight / 2, n, i;
    if (id === "glasses") { n = el("ofx-beam", "", "left:" + (x - 60) + "px;height:" + (y + 30) + "px"); gone(n, 1300); setTimeout(function () { burst(x, y, { n: 14, c: ["#7dd3fc", "#fff"], ring: 80 }); }, 350); }
    if (id === "amulet" && pb) { n = el("ofx-dome", "", "left:" + (pb.x - 10) + "px;top:" + (pb.y - 16) + "px;width:" + (pb.w + 20) + "px;height:" + (pb.h + 26) + "px"); gone(n, 1700); burst(pb.cx, pb.cy, { n: 16, c: ["#34d399", "#fff", "#a7f3d0"], ring: pb.w * 0.6, g: -60 }); }
    if (id === "guard" && pb) { for (i = 0; i < amount(18); i++) { var a = i * 6.28 / 18; add({ k: "shard", x: pb.cx + Math.cos(a) * pb.w * 0.5, y: pb.cy + Math.sin(a) * pb.h * 0.5, vx: Math.cos(a) * 170, vy: Math.sin(a) * 140 - 60, g: 420, s: rnd(5, 9), c: "#6ee7b7", vr: rnd(-9, 9), life: 0.8 }); } FX.word(pb.cx, pb.cy, "ガード！", "#a7f3d0", 30); }
    if (id === "metronome") for (i = 0; i < 5; i++) add({ k: "ring", x: x, y: y, s: 90 + i * 34, c: i % 2 ? "#c4b5fd" : "#8b5cf6", w: 9, delay: i * 0.2, life: 0.9 });
    if (id === "fork") { for (i = 0; i < 4; i++) add({ k: "ring", x: x, y: y, s: 60 + i * 20, c: "#fbbf24", w: 7, delay: i * 0.16, life: 0.6 }); burst(x, y, { n: 16, c: ["#fbbf24", "#fff"], notes: true }); }
    if (id === "baton") { var bs = D.querySelectorAll('button[aria-label$="とこたえる"]'); Array.prototype.slice.call(bs, 0, 7).forEach(function (b, k) { setTimeout(function () { var r = rect(b); burst(r.cx, r.cy, { n: 6, c: ["#fde047", "#fff", "#f0abfc"], sp: 120, ring: 34 }); anim(b, [{ rotate: "0deg", scale: "1" }, { rotate: "180deg", scale: ".7" }, { rotate: "360deg", scale: "1" }], { duration: 420, easing: "ease-out" }); }, k * 60); }); }
    if (id === "notebook") for (i = 0; i < amount(9); i++) add({ k: "text", txt: i % 3 ? "♪" : "📄", x: x + rnd(-20, 20), y: y, vx: rnd(-120, 120), vy: rnd(-190, -70), g: 90, s: rnd(18, 28), c: "#b45309", vr: rnd(-3, 3), life: 1.1 });
  };

  /* ---------- 13〜18) ごほうび ---------- */
  function coinBox() { return D.querySelector("[data-fx-coins]"); }
  FX.coins = function (diff) {
    var t = rect(coinBox()); if (!t || diff <= 0) return;
    var n = Math.min(12, Math.max(3, Math.round(diff / 2))), sx = Date.now() - tapAt < 700 ? tapX : W.innerWidth / 2, sy = Date.now() - tapAt < 700 ? tapY : W.innerHeight * 0.55;
    n = amount(n);
    for (var i = 0; i < n; i++) add({ k: "coin", x: sx + rnd(-46, 46), y: sy + rnd(-26, 26), to: [t.cx, t.cy], arc: rnd(20, 90), ease: true, s: rnd(9, 13), vr: 14, delay: 0.12 + i * 0.06, life: 0.62, trail: "#fde68a", end: i % 2 ? null : function () { add({ k: "ring", x: t.cx, y: t.cy, s: 26, c: "#fde047", w: 5, life: 0.25 }); } });
    setTimeout(function () { var b = coinBox(); if (b) anim(b, [{ scale: "1" }, { scale: "1.28" }, { scale: "1" }], { duration: 300 }); }, 760);
  };
  FX.fireworks = function (n) {
    n = FX.isLite() ? 2 : n || 6;
    for (var i = 0; i < n; i++) (function (i) { setTimeout(function () {
      var x = rnd(0.15, 0.85) * W.innerWidth, y = rnd(0.1, 0.32) * W.innerHeight, c = pick(RAIN);
      add({ k: "star", x: x, y: W.innerHeight * 0.5, to: [x, y], s: 7, c: "#fff", trail: c, life: 0.45, end: function () { burst(x, y, { n: 26, c: [c, "#fff", "#fde047"], sp: 270, ring: 80, g: 130, life: 1.3 }); try { sfx().pop(); } catch (e) {} } });
    }, i * 330); })(i);
  };
  FX.banner = function (big, small) {
    var n = el("ofx-banner", "", ""), r = D.createElement("div"); r.className = "rib"; var b = D.createElement("b"); b.textContent = big; r.appendChild(b);
    if (small) { var s = D.createElement("span"); s.textContent = small; r.appendChild(s); } n.appendChild(r); gone(n, 2300);
  };
  function rays(p, cls) { return el("ofx-rays " + (cls || ""), "", "", p); }
  /* 15) たからばこ：ゆれて → ふたが あいて → ひかり */
  FX.chest = function (host) {
    if (!host || host.dataset.fxDone) return; host.dataset.fxDone = "1"; host.textContent = ""; host.classList.add("ofx-chest");
    var c1 = FX.art("chest-closed"), c2 = c1 && (FX.art("chest-open") || DIR + "chest-open.webp");
    if (c1 && c2) host.innerHTML = '<div class="ofx-rays"></div><img class="cl" alt="" src="' + c1 + '"><img class="op" alt="" src="' + c2 + '">';
    else host.innerHTML = '<div class="ofx-rays"></div><svg viewBox="0 0 120 110" width="112" height="103"><g class="lid"><path d="M12 50V36Q12 12 36 12H84Q108 12 108 36V50Z" fill="#b45309" stroke="#451a03" stroke-width="4"/><path d="M30 13V50M90 13V50" stroke="#fbbf24" stroke-width="8"/><path d="M20 28Q24 18 38 18" stroke="#fcd34d" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/></g><ellipse class="glow" cx="60" cy="52" rx="46" ry="12" fill="#fef9c3"/><path d="M10 50H110V96Q110 102 104 102H16Q10 102 10 96Z" fill="#92400e" stroke="#451a03" stroke-width="4"/><path d="M30 50V102M90 50V102" stroke="#fbbf24" stroke-width="8"/><path d="M10 52H110" stroke="#fbbf24" stroke-width="7"/><rect class="lock" x="49" y="44" width="22" height="24" rx="5" fill="#fde047" stroke="#451a03" stroke-width="3"/><circle cx="60" cy="54" r="4" fill="#451a03"/></svg>';
    setTimeout(function () { host.classList.add("open"); var r = rect(host); for (var i = 0; i < 3; i++) setTimeout(function () { burst(r.cx, r.y + r.h * 0.4, { n: 18, c: ["#fde047", "#fff", "#f59e0b"].concat(RAIN), sp: 330, up: 170, notes: true, ring: 120, life: 1.4 }); }, i * 170); try { sfx().sparkle(); } catch (e) {} }, FX.isLite() ? 100 : 950);
  };
  /* 14) メダル */
  FX.medal = function (n) {
    if (!n || n.dataset.fxDone) return; n.dataset.fxDone = "1"; n.classList.remove("medal-spin"); n.classList.add("ofx-medal");
    setTimeout(function () { var r = rect(n); burst(r.cx, r.cy, { n: 24, c: ["#fde047", "#fff", "#f59e0b"], sp: 320, ring: 120, notes: true, life: 1.1 }); try { sfx().punchHit(); } catch (e) {} var p = n.closest(".anim-pop"); shake(p, 7); }, FX.isLite() ? 0 : 780);
  };
  /* 18) へんしん */
  FX.henshin = function (dlg) {
    if (!dlg || dlg.dataset.fxDone) return; dlg.dataset.fxDone = "1"; if (FX.isLite()) return;
    var im = dlg.querySelector(".sprite-img"), src = im && (im.src || (im.querySelector && (im.querySelector("img") || {}).src)); if (!src) return;
    var bg = FX.art("evo-henshin-bg"), n = el("ofx-henshin", '<div class="ofx-rays"></div><div class="col"></div><img alt=""><p>へんしん！</p>', bg ? "background:url(" + bg + ") center/cover" : "");
    n.querySelector("img").src = src; n.style.pointerEvents = "auto"; n.addEventListener("pointerdown", function () { gone(n, 0); });
    var cxx = W.innerWidth / 2, cyy = W.innerHeight * 0.5, t = setInterval(function () { if (!n.isConnected) { clearInterval(t); return; } for (var i = 0; i < amount(5); i++) { var a = rnd(0, 6.28), d = rnd(170, 260); add({ k: i % 2 ? "star" : "dot", x: cxx + Math.cos(a) * d, y: cyy + Math.sin(a) * d, to: [cxx, cyy], ease: true, s: rnd(3, 8), c: pick(["#fde047", "#fff", "#c4b5fd"]), life: 0.6 }); } }, 90);
    setTimeout(function () { clearInterval(t); if (!n.isConnected) return; n.classList.add("on"); burst(cxx, cyy, { n: 40, c: RAIN, sp: 460, ring: 240, notes: true, life: 1.3 }); try { sfx().sparkle(); } catch (e) {} }, 1350);
    gone(n, 2500);
  };
  /* 26) かいもの */
  FX.tada = function (img, label) {
    var n = el("ofx-tada", '<div class="ofx-rays"></div><b>ジャーン！</b><div class="it"></div><p></p>', ""), h = (state().hero || "uta"), it = n.querySelector(".it");
    if (img) { var i = D.createElement("img"); i.src = img; i.alt = ""; it.appendChild(i); } else it.textContent = "⭐";
    var pose = (W.__otoFxEvo && W.__otoFxEvo(h)) || artNow(h + "-suit-hold", "uta-suit-jump"); if (pose) { var k = D.createElement("img"); k.src = pose; k.className = "kid"; k.alt = ""; n.appendChild(k); }
    n.querySelector("p").textContent = label ? label + " を 手にいれた！" : "";
    setTimeout(function () { burst(W.innerWidth / 2, W.innerHeight * 0.42, { n: 26, c: RAIN, sp: 330, notes: true, ring: 150, life: 1.2 }); }, 180); gone(n, 1500);
  };
  /* 27) もぐもぐ */
  FX.eat = function (o) {
    var id = o.who || state().hero || "uta", n = el("ofx-eat", '<div class="row"><img class="kid" alt=""><div class="food"><img alt=""></div></div><p>もぐもぐ…</p><div class="bar"><i></i></div>', "");
    n.querySelector(".kid").src = (W.__otoFxEvo && W.__otoFxEvo(id)) || artNow(id + "-suit-eat", "uta-suit-jump") || o.kid || dict(id + "-suit-normal"); n.querySelector(".food img").src = o.img;
    var bar = n.querySelector(".bar i"), f = n.querySelector(".food"); bar.style.width = o.from + "%";
    [250, 600, 950].forEach(function (t, k) { setTimeout(function () { f.style.setProperty("--e", (k + 1) * 34 + "%"); var r = rect(f); burst(r.x, r.cy, { n: 6, c: ["#fbbf24", "#d97706", "#fff7ed"], sp: 110, noring: true, g: 480 }); try { sfx().pop(); } catch (e) {} anim(n.querySelector(".kid"), [{ scale: "1" }, { scale: "1.06 .95" }, { scale: "1" }], { duration: 220 }); }, t); });
    setTimeout(function () { bar.style.width = o.to + "%"; n.querySelector("p").textContent = "おいしい！ HP " + o.to; var r = rect(n.querySelector(".kid")); burst(r.cx, r.cy, { n: 16, c: ["#4ade80", "#fff", "#fde047"], sp: 200, g: -80, ring: 80 }); }, 1150);
    gone(n, 2200);
  };
  /* 28) かいしの あいず */
  var readyAt = 0;
  FX.ready = function () {
    if (Date.now() - readyAt < 1500) return; readyAt = Date.now();
    var n = el("ofx-ready", "<b>よーい…</b><b class='go'>スタート！</b>", ""); gone(n, 1350);
    setTimeout(function () { burst(W.innerWidth / 2, W.innerHeight * 0.42, { n: 18, c: RAIN, sp: 300, notes: true, ring: 130 }); try { sfx().whoosh(); } catch (e) {} }, 700);
  };

  /* 16) 10この おたからが がくふの まわりを ほんとうに まわる */
  FX.orbit = function (img) {
    if (!img || !img.parentNode) return;
    var box = D.createElement("div"); box.className = "ofx-orbit"; box.setAttribute("role", "img"); box.setAttribute("aria-label", "10この たからものが がくふの まわりを まわっている");
    box.innerHTML = '<img class="bg" alt="" src="' + DIR + 'fx-treasure-bg.webp"><div class="ofx-rays"></div><img class="score" alt="" src="' + DIR + 'fx-treasure-score.webp">';
    var items = [];
    for (var i = 1; i <= 10; i++) { var t = D.createElement("img"); t.alt = ""; t.className = "tr"; t.src = DIR + "fx-treasure-" + i + ".webp"; box.appendChild(t); items.push(t); }
    img.style.display = "none"; img.parentNode.insertBefore(box, img);
    var t0 = performance.now(), speed = FX.isLite() ? 0.1 : 0.42, spark = 0;
    function step(now) {
      if (!box.isConnected) return;
      var s = (now - t0) / 1000, w = box.clientWidth, h = box.clientHeight;
      items.forEach(function (n, i) {
        var born = i * 0.3, u = Math.max(0, Math.min(1, (s - born) / 0.7)), a = i * Math.PI / 5 + s * speed - Math.PI / 2;
        var dep = Math.sin(a), rx = w * 0.4, ry = h * 0.36, k = (0.78 + 0.3 * (dep + 1) / 2) * u;
        n.style.transform = "translate(-50%,-50%) translate(" + (Math.cos(a) * rx * u).toFixed(1) + "px," + (dep * ry * u + Math.sin(s * 1.7 + i) * 5).toFixed(1) + "px) scale(" + k.toFixed(3) + ") rotate(" + (Math.sin(s * 0.9 + i * 2) * 11).toFixed(1) + "deg)";
        n.style.zIndex = dep > -0.25 ? 4 : 2; n.style.opacity = u;
      });
      if (now > spark && !FX.isLite()) { spark = now + 130; var p = pick(items), r = rect(p), b = rect(box); if (r && r.cy > b.y) add({ k: Math.random() < 0.4 ? "text" : "star", txt: pick(NOTES), x: r.cx, y: r.cy, vx: rnd(-20, 20), vy: rnd(-40, -10), s: rnd(6, 13), c: pick(["#fde047", "#fff", "#f9a8d4"]), life: 0.9 }); }
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  };

  /* ---------- 11, 24) 表情・ポーズの 絵（assets に あれば つかう） ---------- */
  FX.boss = function (name, mood) { var s = SLUG[name]; if (!s) return null; ["idle", "angry", "hurt", "pinch"].forEach(function (m) { FX.art("boss-" + s[0] + "-" + m); }); if (!FX.art("boss-" + s[0] + "-idle")) return null; return FX.art("boss-" + s[0] + "-" + mood) || FX.art("boss-" + s[0] + "-idle"); };
  var POSE = { cheer: "jump", stagger: "cry", punch: "attack", kick: "attack" }, blinkOf = new Map();
  FX.pose = function (id, plain, evo, motion, src) {
    if (plain) return src;
    var key = id + (evo ? "-evo" + evo : "-suit"), p = POSE[motion] && FX.art(key + "-" + POSE[motion]);
    if (evo) evoSrc.add(p || src);
    if (p) return p;
    if (motion === "idle" || motion === "ready" || motion === "talk" || motion === "walk" || !motion) { FX.art(key + "-blink"); if (!blinkOf.has(src)) blinkOf.set(src, key + "-blink"); }
    return src;
  };
  /* 進化スーツは 1まい絵なので、動きと しるしで 表情を だす */
  var evoSrc = new Set(), evoQueued = false;
  var evoCss = document.createElement("style");
  evoCss.textContent = ".ofx-mark{position:fixed;z-index:100003;pointer-events:none;font-size:18px;line-height:1;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))}" +
    "[data-fx-party] .ofx-aura{animation:ofx-aura .7s ease-in-out infinite alternate}" +
    "@keyframes ofx-aura{from{filter:drop-shadow(0 0 3px #fde047)}to{filter:drop-shadow(0 0 8px #fde047) drop-shadow(0 0 14px #fb923c)}}";
  D.head.appendChild(evoCss);
  function mark(x, y, ch, dx, dy, size) {
    var n = el("ofx-mark", ch, "left:" + x + "px;top:" + y + "px;font-size:" + Math.round(size) + "px");
    anim(n, [{ translate: "0 0", opacity: 0, scale: ".4" }, { translate: (dx / 3) + "px " + (dy / 3) + "px", opacity: 1, scale: "1.15", offset: 0.25 }, { translate: dx + "px " + dy + "px", opacity: 0, scale: "1" }], { duration: 850, easing: "ease-in", fill: "forwards" });
    gone(n, 900);
  }
  function evoAct(img, m) {
    var r = rect(img); if (!r || !r.h) return;
    if (m === "cheer" || m === "punch" || m === "kick") {
      if (m === "cheer") anim(img, [{ translate: "0 0", scale: "1 1" }, { scale: "1.08 .9", offset: 0.12 }, { translate: "0 -16px", scale: ".95 1.08", offset: 0.38 }, { translate: "0 0", scale: "1.06 .93", offset: 0.62 }, { translate: "0 -7px", scale: "1 1", offset: 0.8 }, { translate: "0 0", scale: "1 1" }], { duration: 620, easing: "ease-out" });
      burst(r.cx, r.y + r.h * 0.12, { n: m === "cheer" ? 6 : 10, sp: 90, up: 60, life: 0.6 });
    } else if (m === "stagger") {
      anim(img, [{ scale: "1 1", rotate: "0deg" }, { scale: "1.12 .8", rotate: "-7deg", translate: "0 5px", offset: 0.25 }, { scale: "1.08 .86", rotate: "5deg", translate: "0 4px", offset: 0.65 }, { scale: "1 1", rotate: "0deg" }], { duration: 900, easing: "ease-in-out" });
      mark(r.cx + r.w * 0.26, r.y - r.h * 0.02, "\ud83d\udca7", 3, r.h * 0.18, Math.max(8, Math.min(20, r.h * 0.13)));
    }
  }
  function evoScan() {
    evoQueued = false;
    if (FX.isLite()) return;
    var badge = D.querySelector('.anim-combo[role="status"]'), hot = !!badge && parseInt(badge.textContent, 10) >= 3;
    [].forEach.call(D.querySelectorAll(".sprite-img:not(.sprite-ghost)"), function (img) {
      var mm = /sprite-motion-([a-z]+)/.exec(img.className), m = mm ? mm[1] : "", ev = evoSrc.has(img.getAttribute("src"));
      var wrap = img.parentNode;
      if (wrap && wrap.classList) wrap.classList.toggle("ofx-aura", ev && hot);
      if (img.__evoM === m) return;
      img.__evoM = m;
      if (ev) evoAct(img, m);
    });
  }
  new MutationObserver(function () { if (!evoQueued) { evoQueued = true; requestAnimationFrame(evoScan); } })
    .observe(D.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "src"] });

  /* 23) まばたき と ちいさな しぐさ */
  setInterval(function () {
    if (D.hidden || FX.isLite()) return;
    var list = D.querySelectorAll(".sprite-motion-idle,.sprite-motion-ready,.sprite-motion-talk"), i, n;
    for (i = 0; i < Math.min(list.length, 14); i++) { n = list[i]; var im = n.tagName === "IMG" ? n : null; if (!im || Math.random() < 0.5) continue; var key = blinkOf.get(im.getAttribute("src")), b = key && FX.art(key); if (b) (function (im, old, b) { im.src = b; setTimeout(function () { if (im.getAttribute("src") === b) im.src = old; }, 140); })(im, im.getAttribute("src"), b); }
    var idle = D.querySelectorAll(".sprite-wrap .sprite-motion-idle"); if (!idle.length) return;
    var w = pick(idle).parentNode;
    anim(w, pick([[{ translate: "0 0" }, { translate: "0 -9px" }, { translate: "0 0" }, { translate: "0 -4px" }, { translate: "0 0" }], [{ rotate: "0deg" }, { rotate: "-5deg" }, { rotate: "5deg" }, { rotate: "0deg" }], [{ scale: "1" }, { scale: "1.05 .95" }, { scale: ".97 1.05" }, { scale: "1" }]]), { duration: 620, easing: "ease-in-out" });
  }, 1900);

  /* ---------- 20〜22) 背景 ---------- */
  function timeOf() { if (FX.time) return FX.time; var h = new Date().getHours(); return h >= 5 && h < 9 ? "morning" : h < 16 && h >= 9 ? "day" : h >= 16 && h < 18 ? "evening" : "night"; }
  var OUT = { school: 1, ground: 1 }, INS = { hallway: 1, classroom: 1, room: 1, library: 1, health: 1, music: 1, gym: 1, stage: 1, shop: 1 };
  function ambient() {
    var b = D.querySelector(".scene-backdrop[data-kind]"); if (!b) return;
    var kind = b.getAttribute("data-kind"), t = timeOf(), mon = new Date().getMonth(), snow = FX.season ? FX.season === "snow" : (mon === 11 || mon < 2), sig = kind + t + snow;
    if (b.dataset.fxSig === sig) return; b.dataset.fxSig = sig;
    var old = b.querySelector(".ofx-amb"); if (old) old.remove();
    b.classList.toggle("ofx-snowing", !!OUT[kind] && snow); b.setAttribute("data-time", OUT[kind] || INS[kind] ? t : "none"); b.setAttribute("data-out", OUT[kind] ? "1" : "0");
    var a = el("ofx-amb", '<div class="ofx-tint"></div>', "", b), type = OUT[kind] ? (snow ? "snow" : "petal") : INS[kind] ? "mote" : "ember", n = FX.isLite() ? 4 : type === "snow" ? 22 : 12;
    for (var i = 0; i < n; i++) { var near = i % 4 === 0, s = D.createElement("i"); s.className = type + (near ? " near" : ""); s.style.cssText = "left:" + rnd(-4, 100).toFixed(1) + "%;--s:" + (near ? rnd(1.5, 2.2) : rnd(0.6, 1.1)).toFixed(2) + ";--x:" + rnd(-70, 90).toFixed(0) + "px;animation-duration:" + (near ? rnd(7, 10) : rnd(11, 19)).toFixed(1) + "s;animation-delay:-" + rnd(0, 18).toFixed(1) + "s"; a.appendChild(s); }
    if (t === "night" && OUT[kind]) for (i = 0; i < 10; i++) { var q = D.createElement("i"); q.className = "stars"; q.style.cssText = "left:" + rnd(2, 98) + "%;top:" + rnd(1, 24) + "%;animation-delay:-" + rnd(0, 4) + "s"; a.appendChild(q); }
    /* 朝・夕・夜の 絵が あれば さしかえ */
    var base = kind === "ground" ? "school" : kind === "room" ? "hallway" : kind, im = b.querySelector(".scene-bg-img");
    if (im) { if (!im.dataset.fxBase || im.getAttribute("src").indexOf("assets/bg-") !== 0) im.dataset.fxBase = im.getAttribute("src"); var name = "bg-" + base + "-" + t, url = t !== "day" && (OUT[kind] || INS[kind]) ? FX.art(name) : null; if (url) { im.src = url; b.setAttribute("data-time", "art"); } else { if (im.getAttribute("src").indexOf("assets/bg-") === 0) im.src = im.dataset.fxBase; if (t !== "day" && !b.dataset.fxTry) { b.dataset.fxTry = "1"; setTimeout(function () { if (FX.art(name) || (found["bg-school-evening"] || {}).ok) { b.dataset.fxSig = ""; ambient(); } }, 2500); } } }
  }
  FX.ambient = function () { var b = D.querySelector(".scene-backdrop"); if (b) b.dataset.fxSig = ""; ambient(); };
  function par(x, y) { if (FX.isLite()) return; var r = D.documentElement.style; r.setProperty("--fx-x", ((x / W.innerWidth - 0.5) * -14).toFixed(1) + "px"); r.setProperty("--fx-y", ((y / W.innerHeight - 0.5) * -10).toFixed(1) + "px"); }
  D.addEventListener("pointermove", function (e) { par(e.clientX, e.clientY); }, { passive: true });
  D.addEventListener("pointerdown", function (e) { par(e.clientX, e.clientY); }, { passive: true });
  W.addEventListener("scroll", function () { D.documentElement.style.setProperty("--fx-s", Math.max(-26, -W.scrollY * 0.06).toFixed(1) + "px"); }, { passive: true });

  /* ---------- 音と いっしょに うごく（教室の ミニゲーム） ---------- */
  var streak = 0;
  function hook() {
    var H = sfx(); if (!H || H.__fx) return !!H; H.__fx = true;
    var ok = H.correct, ng = H.wrong;
    H.correct = function (n) {
      if (n === undefined) {
        streak++; var s = screen();
        if (s === "minigame" || s === "flash" || s === "bells" || s === "cellar") { var x = Date.now() - tapAt < 900 ? tapX : W.innerWidth / 2, y = Date.now() - tapAt < 900 ? tapY : W.innerHeight * 0.45; burst(x, y, { n: 14 + Math.min(12, streak * 2), c: streak >= 3 ? RAIN : undefined, notes: true, sp: 230, ring: 60 }); if (streak >= 2) FX.word(Math.max(90, Math.min(W.innerWidth - 90, x)), Math.max(90, y - 46), streak + "れんぞく！", "#fde047", 22 + Math.min(12, streak * 2)); }
        n = streak;
      }
      return ok.call(H, n);
    };
    H.wrong = function () { streak = 0; if (/^(minigame|flash|bells|cellar)$/.test(screen())) { shake(D.querySelector(".oto-fit") || D.querySelector("main"), 7); if (Date.now() - tapAt < 900) add({ k: "text", txt: "💦", x: tapX, y: tapY - 20, vy: -60, g: 200, s: 30, life: 0.7 }); } return ng.call(H); };
    return true;
  }
  var hk = setInterval(function () { if (hook()) clearInterval(hk); }, 200);

  /* ---------- 画面の かわりめを みはる ---------- */
  var scr = "", pending = false, started = false;
  function look() {
    pending = false;
    var s = screen();
    if (s !== scr) { scr = s; streak = 0; started = false; if (s !== "challenge") FX.tension(false);
      if (s === "minigame") setTimeout(function () { if (screen() !== "minigame" || started) return; var has = Array.prototype.some.call(D.querySelectorAll("main button"), function (b) { return /スタート|はじめ/.test(b.textContent); }); if (!has) { started = true; FX.ready(); } }, 260);
      if (s === "challenge") setTimeout(function () { if (screen() === "challenge" && partyBox()) FX.ready(); }, 120); }
    ambient();
    var m = D.querySelector(".medal-spin"); if (m) FX.medal(m);
    var c = D.querySelector("[data-fx-chest]"); if (c) FX.chest(c);
    var h = D.querySelector('[aria-label="スーツが しんかした"]'); if (h) FX.henshin(h);
  }
  function later() { if (!pending) { pending = true; requestAnimationFrame(look); } }
  D.addEventListener("click", function (ev) { var b = ev.target && ev.target.closest && ev.target.closest("button"); if (!b) return; if (screen() === "minigame" && !started && /スタート|はじめ/.test(b.textContent)) { started = true; FX.ready(); } else if (/はじめる ▶/.test(b.textContent) && b.closest(".oto-game")) FX.ready(); }, true);
  function boot() {
    FX.setLite(lite); ["chest-closed", "evo-henshin-bg", "cutin-uta", "boss-cutin-schubert", "bg-school-evening", "uta-suit-jump"].forEach(FX.art);
    new MutationObserver(later).observe(D.body, { childList: true, subtree: true }); setInterval(ambient, 60000); later();
  }

  /* ---------- CSS ---------- */
  var st = D.createElement("style"); st.id = "oto-fx-css"; st.textContent = [
    "[class^=ofx-]{box-sizing:border-box}",
    /* 絵の うしろの ひかり */
    ".ofx-rays{position:absolute;left:50%;top:50%;width:150vmax;height:150vmax;margin:-75vmax 0 0 -75vmax;background:repeating-conic-gradient(rgba(255,244,180,.5) 0 9deg,transparent 9deg 22deg);-webkit-mask-image:radial-gradient(circle,#000 0,transparent 42%);mask-image:radial-gradient(circle,#000 0,transparent 42%);animation:ofx-spin 16s linear infinite}",
    "@keyframes ofx-spin{to{transform:rotate(360deg)}}",
    /* カットイン */
    ".ofx-cutin{position:fixed;left:0;right:0;z-index:58;pointer-events:none;overflow:hidden;background:linear-gradient(100deg,var(--d),var(--c) 55%,var(--d));border-top:4px solid #fff;border-bottom:4px solid #fff;box-shadow:0 8px 24px rgba(0,0,0,.5);animation:ofx-cut 1.02s cubic-bezier(.2,.9,.2,1) both}",
    ".ofx-cutin:before{content:'';position:absolute;inset:0;background:repeating-linear-gradient(100deg,transparent 0 26px,rgba(255,255,255,.28) 26px 30px);animation:ofx-lines .35s linear infinite}",
    ".ofx-cutin .pic{position:absolute;left:0;top:0;bottom:0;width:52%;-webkit-mask-image:linear-gradient(90deg,#000 72%,transparent);mask-image:linear-gradient(90deg,#000 72%,transparent);background-repeat:no-repeat;animation:ofx-in 1s cubic-bezier(.1,.9,.3,1) both}",
    ".ofx-cutin .pic.kid img{position:absolute;left:50%;top:-6%;height:330%;max-width:none;transform:translateX(-50%);filter:drop-shadow(0 0 10px #fff)}",
    ".ofx-cutin .txt{position:absolute;right:3%;top:0;bottom:0;width:52%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;text-align:center;color:#fff;font-weight:900;line-height:1.15;text-shadow:0 0 8px #000,0 3px 0 rgba(0,0,0,.6);animation:ofx-in2 1s cubic-bezier(.1,.9,.3,1) both}",
    ".ofx-cutin .txt b{font-size:clamp(20px,6.6vw,38px);color:#fde047}.ofx-cutin.boss .txt b{font-size:clamp(16px,4.8vw,30px);color:#fff}.ofx-cutin .txt span{font-size:clamp(14px,4.2vw,24px)}",
    "@keyframes ofx-cut{0%{transform:scaleY(0)}14%,82%{transform:scaleY(1);opacity:1}100%{transform:scaleY(0);opacity:.4}}",
    "@keyframes ofx-lines{to{transform:translateX(30px)}}@keyframes ofx-in{0%{transform:translateX(-90%)}22%{transform:none}100%{transform:translateX(3%)}}@keyframes ofx-in2{0%{transform:translateX(100%)}24%{transform:none}100%{transform:translateX(-3%)}}",
    /* ボス */
    ".ofx-hp{position:relative;width:min(27vw,132px);height:12px;margin-top:3px;border-radius:9px;background:#450a0a;border:2px solid #fff;overflow:hidden;box-shadow:0 2px 6px rgba(0,0,0,.5)}",
    ".ofx-hp i{position:absolute;inset:0;transform-origin:0 50%;background:linear-gradient(#fda4af,#e11d48 60%);transform:scaleX(var(--b));animation:ofx-hp .5s .28s cubic-bezier(.2,.8,.3,1) both}.ofx-hp i.w{background:#fde68a;animation-duration:.8s;animation-delay:.55s}",
    "@keyframes ofx-hp{from{transform:scaleX(var(--a))}to{transform:scaleX(var(--b))}}",
    ".ofx-pinch .sprite-wrap{animation:ofx-pinch 1s ease-in-out infinite}@keyframes ofx-pinch{0%,100%{filter:drop-shadow(0 0 3px #f43f5e)}50%{filter:drop-shadow(0 0 13px #f43f5e) saturate(1.4)}}",
    ".ofx-boss{position:fixed;inset:0;z-index:80;pointer-events:none;background:#0b0418;overflow:hidden;animation:ofx-bossbg 2.45s ease both}.ofx-boss .pic{position:absolute;inset:0;background-repeat:no-repeat;animation:ofx-zoom 2.4s ease-out both}.ofx-boss:after{content:'';position:absolute;inset:0;background:linear-gradient(transparent 34%,rgba(11,4,24,.94) 74%)}",
    ".ofx-boss .nm{position:absolute;z-index:2;left:0;right:0;top:60%;text-align:center;font-weight:900;color:#fff;white-space:nowrap;text-shadow:0 0 16px #a855f7,0 5px 0 #4c1d95}.ofx-boss .nm i{display:inline-block;font-style:normal;animation:ofx-slam .3s cubic-bezier(.2,1.4,.4,1) both}",
    ".ofx-boss .sk{position:absolute;z-index:2;left:0;right:0;top:74%;text-align:center;font-weight:900;color:#fde047;font-size:clamp(15px,4.6vw,26px);animation:ofx-fadein .4s 1.3s both}",
    "@keyframes ofx-bossbg{0%{opacity:0}10%,84%{opacity:1}100%{opacity:0}}@keyframes ofx-zoom{0%{transform:scale(1.5);filter:brightness(0)}30%{filter:brightness(1.15)}100%{transform:scale(1.02);filter:brightness(1)}}@keyframes ofx-slam{0%{transform:scale(4);opacity:0}100%{transform:none;opacity:1}}@keyframes ofx-fadein{from{opacity:0;transform:translateY(14px)}}",
    ".ofx-finish{position:fixed;inset:0;z-index:70;pointer-events:none;background:radial-gradient(circle at var(--x) var(--y),#fff 0,rgba(255,255,255,.96) 22%,rgba(254,249,195,.85) 48%,rgba(254,240,138,.55));animation:ofx-white 2.2s ease-in both}@keyframes ofx-white{0%{opacity:0;clip-path:circle(0 at var(--x) var(--y))}28%{opacity:.75;clip-path:circle(24% at var(--x) var(--y))}76%{opacity:1;clip-path:circle(150% at var(--x) var(--y))}100%{opacity:0;clip-path:circle(150% at var(--x) var(--y))}}",
    ".ofx-bigword{position:fixed;left:0;right:0;top:36%;z-index:72;pointer-events:none;text-align:center;font-weight:900;font-size:clamp(52px,17vw,120px);color:#fff;-webkit-text-stroke:3px #b91c1c;text-shadow:0 0 18px #ef4444,0 7px 0 #7f1d1d;animation:ofx-big 1.45s cubic-bezier(.1,1.1,.3,1) both}@keyframes ofx-big{0%{transform:scale(3.2) rotate(-12deg);opacity:0}18%{transform:scale(1) rotate(-6deg);opacity:1}80%{opacity:1}100%{transform:scale(1.12) rotate(-6deg);opacity:0}}",
    /* のこり すこし */
    "body.ofx-tension:after{content:'';position:fixed;inset:0;z-index:45;pointer-events:none;box-shadow:inset 0 0 46px 10px rgba(249,115,22,.75);animation:ofx-ten 1.1s ease-in-out infinite}@keyframes ofx-ten{0%,100%{opacity:.35}50%{opacity:.9}}",
    "circle.ofx-near{stroke:#ef4444;transform-box:fill-box;transform-origin:center;animation:ofx-near .5s ease-in-out infinite}@keyframes ofx-near{50%{transform:scale(1.28)}}",
    ".ofx-low{animation:ofx-low .7s ease-in-out infinite;color:#fff!important;background:#dc2626!important;border-radius:999px;padding:2px 10px}@keyframes ofx-low{50%{transform:scale(1.1)}}",
    /* アイテム */
    ".ofx-beam{position:fixed;top:0;width:120px;z-index:57;pointer-events:none;background:linear-gradient(rgba(186,230,253,.1),rgba(56,189,248,.65));clip-path:polygon(42% 0,58% 0,100% 100%,0 100%);transform-origin:50% 0;animation:ofx-beam 1.25s ease both}@keyframes ofx-beam{0%{transform:scaleY(0);opacity:0}25%,70%{transform:none;opacity:1}100%{opacity:0}}",
    ".ofx-dome{position:fixed;z-index:57;pointer-events:none;border-radius:50% 50% 40% 40%;border:4px solid #a7f3d0;background:radial-gradient(ellipse at 40% 25%,rgba(255,255,255,.7),rgba(52,211,153,.25) 45%,rgba(16,185,129,.45));box-shadow:0 0 26px #34d399;animation:ofx-dome 1.6s cubic-bezier(.2,1.3,.3,1) both}@keyframes ofx-dome{0%{transform:scale(0);opacity:0}25%,72%{transform:none;opacity:1}100%{transform:scale(1.06);opacity:0}}",
    /* ごほうび */
    ".ofx-medal{animation:ofx-medal .8s cubic-bezier(.5,0,.8,.6) both,ofx-glint 3.4s 1.3s ease-in-out infinite!important}@keyframes ofx-medal{0%{transform:translateY(-120vh) rotateY(0) scale(2.2)}80%{transform:translateY(0) rotateY(1440deg) scale(1.3)}90%{transform:rotateY(1440deg) scale(.86,.8)}100%{transform:rotateY(1440deg) scale(1)}}@keyframes ofx-glint{0%,60%,100%{transform:rotateY(0)}80%{transform:rotateY(360deg)}}",
    ".ofx-chest{position:relative;display:inline-block;width:112px;height:112px;animation:ofx-shake .9s ease-in both!important}.ofx-chest>.ofx-rays{width:420px;height:420px;margin:-210px 0 0 -210px;opacity:0;transition:opacity .4s}.ofx-chest.open>.ofx-rays{opacity:1}.ofx-chest svg,.ofx-chest img{position:absolute;left:0;bottom:0;width:112px;height:auto;overflow:visible}.ofx-chest .op{opacity:0}.ofx-chest.open .op{opacity:1}.ofx-chest.open .cl{opacity:0}.ofx-chest .lid{transform-origin:12px 50px;transition:transform .45s cubic-bezier(.2,1.6,.4,1)}.ofx-chest.open .lid{transform:translate(4px,-20px) rotate(-26deg)}.ofx-chest .glow{opacity:0;transition:opacity .3s}.ofx-chest.open .glow{opacity:1;filter:drop-shadow(0 -10px 14px #fde047)}.ofx-chest.open .lock{opacity:0}",
    "@keyframes ofx-shake{0%,100%{transform:none}15%,45%,65%,85%{transform:translateX(-5px) rotate(-5deg)}30%,55%,75%,93%{transform:translateX(5px) rotate(5deg) scale(1.05)}}",
    ".ofx-banner{position:fixed;inset:0;z-index:85;pointer-events:none;display:flex;align-items:center;justify-content:center;overflow:hidden}.ofx-banner .rib{width:112%;transform:rotate(-5deg);padding:14px 0;text-align:center;font-weight:900;color:#fff;background:linear-gradient(90deg,#b91c1c,#f59e0b 30%,#facc15 50%,#f59e0b 70%,#b91c1c);border:solid #fff;border-width:5px 0;box-shadow:0 12px 30px rgba(0,0,0,.5);animation:ofx-rib 2.25s cubic-bezier(.1,.9,.2,1) both}.ofx-banner b{display:block;font-size:clamp(38px,12vw,84px);line-height:1.1;-webkit-text-stroke:2px #7c2d12;text-shadow:0 5px 0 #7c2d12}.ofx-banner span{font-size:clamp(17px,5vw,28px);color:#7c2d12;background:#fff;border-radius:99px;padding:2px 16px}@keyframes ofx-rib{0%{transform:translateX(-110%) rotate(-5deg)}20%,80%{transform:rotate(-5deg)}100%{transform:translateX(110%) rotate(-5deg)}}",
    ".ofx-henshin{position:fixed;inset:0;z-index:95;overflow:hidden;background:radial-gradient(circle,#4c1d95,#0b0418 75%);display:flex;align-items:center;justify-content:center;animation:ofx-hen 2.45s ease both}.ofx-henshin .col{position:absolute;left:50%;top:0;bottom:0;width:46vw;max-width:260px;transform:translateX(-50%);background:linear-gradient(90deg,transparent,rgba(255,255,255,.75),transparent);animation:ofx-col .7s ease-in-out infinite alternate}@keyframes ofx-col{from{opacity:.35;transform:translateX(-50%) scaleX(.6)}}.ofx-henshin img{position:relative;height:56vh;max-width:88vw;object-fit:contain;filter:brightness(0) invert(1) drop-shadow(0 0 18px #fde047);animation:ofx-turn 1.3s ease-in both}.ofx-henshin.on img{filter:drop-shadow(0 0 22px #fde047);animation:ofx-pop .5s cubic-bezier(.2,1.7,.4,1) both}.ofx-henshin p{position:absolute;bottom:9%;left:0;right:0;text-align:center;font-weight:900;font-size:clamp(36px,11vw,76px);color:#fde047;-webkit-text-stroke:2px #7c2d12;text-shadow:0 5px 0 #7c2d12;opacity:0}.ofx-henshin.on p{opacity:1;animation:ofx-pop .5s cubic-bezier(.2,1.7,.4,1) both}@keyframes ofx-turn{from{transform:rotateY(0) scale(.7)}to{transform:rotateY(1440deg) scale(1)}}@keyframes ofx-pop{from{transform:scale(.4)}to{transform:none}}@keyframes ofx-hen{0%{opacity:0}8%,86%{opacity:1}100%{opacity:0}}",
    ".ofx-tada{position:fixed;inset:0;z-index:88;pointer-events:none;overflow:hidden;background:rgba(15,6,30,.55);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;font-weight:900;animation:ofx-hen 1.45s ease both}.ofx-tada b{position:relative;font-size:clamp(40px,13vw,88px);color:#fde047;-webkit-text-stroke:2px #7c2d12;text-shadow:0 5px 0 #7c2d12;animation:ofx-pop .4s cubic-bezier(.2,1.8,.4,1) both}.ofx-tada .it{position:relative;font-size:110px;line-height:1;animation:ofx-raise .55s .1s cubic-bezier(.2,1.5,.4,1) both}.ofx-tada .it img{width:150px;height:150px;object-fit:contain;filter:drop-shadow(0 0 16px #fff)}.ofx-tada .kid{position:relative;height:26vh}.ofx-tada p{position:relative;margin:0 12px;background:#fff;color:#7c2d12;border-radius:99px;padding:6px 18px;font-size:clamp(16px,4.6vw,24px)}@keyframes ofx-raise{from{transform:translateY(46vh) scale(.4) rotate(-30deg)}to{transform:none}}",
    ".ofx-eat{position:fixed;left:50%;top:50%;z-index:88;pointer-events:none;width:min(86vw,340px);margin-left:calc(min(86vw,340px)/-2);transform:translateY(-50%);background:#fffbeb;border:5px solid #f59e0b;border-radius:28px;padding:14px;text-align:center;font-weight:900;color:#7c2d12;box-shadow:0 16px 40px rgba(0,0,0,.5);animation:ofx-hen 2.15s ease both}.ofx-eat .row{display:flex;align-items:flex-end;justify-content:center;gap:8px}.ofx-eat .kid{height:170px}.ofx-eat .food{--e:0%;width:96px;height:96px;margin-bottom:40px;-webkit-mask-image:linear-gradient(90deg,transparent var(--e),#000 calc(var(--e) + 3%));mask-image:linear-gradient(90deg,transparent var(--e),#000 calc(var(--e) + 3%))}.ofx-eat .food img{width:100%;height:100%;object-fit:contain}.ofx-eat p{margin:6px 0;font-size:22px}.ofx-eat .bar{height:20px;border-radius:12px;background:#fecaca;overflow:hidden;border:2px solid #7c2d12}.ofx-eat .bar i{display:block;height:100%;background:linear-gradient(#86efac,#16a34a);transition:width .7s cubic-bezier(.2,.8,.3,1)}",
    ".ofx-ready{position:fixed;left:0;right:0;top:34%;height:110px;z-index:84;pointer-events:none;text-align:center;font-weight:900}.ofx-ready b{position:absolute;left:0;right:0;font-size:clamp(40px,13vw,92px);color:#fff;-webkit-text-stroke:2px #0c4a6e;text-shadow:0 5px 0 #0c4a6e,0 0 18px rgba(0,0,0,.5);animation:ofx-yoi .72s ease both}.ofx-ready .go{color:#fde047;-webkit-text-stroke-color:#b91c1c;text-shadow:0 5px 0 #7f1d1d,0 0 18px rgba(0,0,0,.5);animation:ofx-go .62s .7s cubic-bezier(.2,1.6,.4,1) both}@keyframes ofx-yoi{0%{transform:scale(.5);opacity:0}30%,80%{transform:none;opacity:1}100%{opacity:0}}@keyframes ofx-go{0%{transform:scale(2.4);opacity:0}35%,75%{transform:none;opacity:1}100%{transform:scale(1.3);opacity:0}}",
    ".ofx-orbit{position:relative;aspect-ratio:3/4;height:min(62vh,calc(100vh - 260px));max-width:100%;border-radius:16px;overflow:hidden;flex-shrink:0;background:#14091f}.ofx-orbit>.bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.ofx-orbit>.score{position:absolute;left:50%;top:50%;width:41%;transform:translate(-50%,-50%);z-index:3;animation:ofx-score 3.2s ease-in-out infinite;filter:drop-shadow(0 0 18px #fde047)}.ofx-orbit>.tr{position:absolute;left:50%;top:50%;width:20%;opacity:0;filter:drop-shadow(0 0 7px rgba(253,224,71,.95))}.ofx-orbit>.ofx-rays{width:170%;height:auto;aspect-ratio:1;margin:0;translate:-50% -50%}@keyframes ofx-score{50%{transform:translate(-50%,-53%) scale(1.05)}}",
    /* 背景 */
    ".scene-bg-img{translate:var(--fx-x,0) calc(var(--fx-y,0px) + var(--fx-s,0px));scale:1.07;transition:translate .5s ease-out}",
    ".ofx-amb{position:absolute;inset:-40px;overflow:hidden;pointer-events:none;translate:calc(var(--fx-x,0px)*-1.7) calc(var(--fx-y,0px)*-1.4);transition:translate .4s ease-out}.ofx-tint{position:absolute;inset:0}",
    "[data-time=morning] .ofx-tint{background:linear-gradient(rgba(254,240,138,.34),rgba(186,230,253,.12))}[data-time=evening][data-out='1'] .ofx-tint{background:linear-gradient(rgba(124,45,18,.42),rgba(251,146,60,.42) 38%,rgba(236,72,153,.3))}[data-time=evening][data-out='0'] .ofx-tint{background:linear-gradient(100deg,rgba(251,146,60,.4),rgba(154,52,18,.16))}[data-time=night][data-out='1'] .ofx-tint{background:linear-gradient(rgba(8,12,50,.74),rgba(30,27,75,.5))}[data-time=night][data-out='0'] .ofx-tint{background:rgba(15,16,60,.34)}",
    ".ofx-snowing .sakura-petal{display:none}.ofx-amb i{position:absolute;top:-6%;display:block;animation:ofx-fall 14s linear infinite;transform-origin:50% 50%}.ofx-amb .petal{width:13px;height:10px;background:radial-gradient(circle at 30% 30%,#fff1f5,#f9a8d4);border-radius:80% 10% 80% 20%}.ofx-amb .snow{width:9px;height:9px;border-radius:50%;background:radial-gradient(#fff,rgba(255,255,255,.75) 60%,transparent)}.ofx-amb .near{filter:blur(1.6px);opacity:.85}",
    ".ofx-amb .mote,.ofx-amb .ember{top:104%;width:8px;height:8px;border-radius:50%;background:radial-gradient(#fffbe0,rgba(253,224,71,.65) 45%,transparent 70%);animation-name:ofx-rise}.ofx-amb .ember{background:radial-gradient(#f5d0fe,rgba(168,85,247,.75) 45%,transparent 70%)}.ofx-amb .stars{width:4px;height:4px;border-radius:50%;background:#fff;box-shadow:0 0 6px #fff;animation:ofx-tw 3s ease-in-out infinite}",
    "@keyframes ofx-fall{0%{transform:translate(0,0) rotate(0) scale(var(--s))}50%{transform:translate(var(--x),56vh) rotate(260deg) scale(var(--s))}100%{transform:translate(0,114vh) rotate(520deg) scale(var(--s))}}@keyframes ofx-rise{0%{transform:translate(0,0) scale(var(--s));opacity:0}20%,75%{opacity:.9}100%{transform:translate(var(--x),-110vh) scale(var(--s));opacity:0}}@keyframes ofx-tw{50%{opacity:.25}}",
    ".ofx-lite .ofx-rays,.ofx-lite .ofx-amb i{animation:none}.ofx-lite .ofx-amb i{display:none}.ofx-lite .scene-bg-img{translate:none}.ofx-lite.ofx-lite body.ofx-tension:after{animation:none;opacity:.4}"
  ].join("\n"); D.head.appendChild(st);
  if (D.body) boot(); else D.addEventListener("DOMContentLoaded", boot);
})();
