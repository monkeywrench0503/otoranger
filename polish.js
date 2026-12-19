/* オトレンジャー 画像ポリッシュ v28
   マッチョとおる／のぶや先生のポーズ違い（場面切り替えごとにランダム）／
   タイトルロゴ（譜読み戦隊）／学年別ボス背景／エフェクト／キービジュアル／HPバー装飾。
   本体 app.js は変更せず、表示だけを差し替える。
   GitHub Pages版では画像が辞書（__OTORANGER_IMG__）に入っているので、
   そちらがあれば辞書から、なければ assets/ から読む。 */
(function () {
  "use strict";
  var V = window.__otoStaticVersion || "2026.12.19.11";
  function dict() { return window.__OTORANGER_IMG__ || null; }
  function asset(name) {
    var d = dict();
    if (d && d[name]) return d[name];
    return "assets/" + name + "?v=" + encodeURIComponent(V);
  }
  var TOORU_POSES = [
    "tooru-macho-padded-v19.webp",
    "tooru-macho-pose2-v26.webp",
    "tooru-macho-pose3-v26.webp",
    "tooru-macho-pose4-v26.webp",
    "tooru-macho-pose5-v26.webp"
  ];
  var NOBUYA_POSES = [
    "nobuya-main-v28.webp",
    "nobuya-pose2-v28.webp",
    "nobuya-pose3-v28.webp",
    "nobuya-pose4-v28.webp",
    "nobuya-pose5-v28.webp"
  ];
  var KNOWN = TOORU_POSES.concat(NOBUYA_POSES, [
    "nobuya-normal-v28.webp", "boss-stage-v22.webp"
  ]);
  var reverse = null;
  function srcName(img) {
    var src = img.getAttribute("src") || "";
    var m = src.match(/assets\/([^/?]+)/);
    if (m) return m[1];
    var d = dict();
    if (!d) return "";
    if (!reverse) {
      reverse = {};
      KNOWN.forEach(function (name) { if (d[name]) reverse[d[name]] = name; });
    }
    return reverse[src] || "";
  }
  var BOSSES = ["シューベルト", "モーツァルト", "ショパン", "ブラームス", "ヴィヴァルディ", "ドビュッシー"];
  var lastEffect = {};

  function flash(file, key) {
    var now = Date.now();
    if (lastEffect[key] && now - lastEffect[key] < 2500) return;
    lastEffect[key] = now;
    var img = document.createElement("img");
    img.src = asset(file);
    img.alt = "";
    img.className = "oto-effect-flash";
    document.body.appendChild(img);
    setTimeout(function () { img.remove(); }, 1700);
  }

  function scan(root) {
    if (!root || root.nodeType !== 1) return;
    var scope = root === document.body ? document : root;
    var pageText = document.body ? document.body.textContent || "" : "";
    var bossGrade = 0;
    for (var bb = 0; bb < BOSSES.length; bb++) {
      if (pageText.indexOf(BOSSES[bb]) !== -1) { bossGrade = bb + 1; break; }
    }

    /* ポーズ違い：新しく現れた要素にだけランダムなポーズを割り当てる。
       歩行中は同じ要素が残るので、途中で切り替わらない。 */
    var imgs = scope.querySelectorAll ? scope.querySelectorAll("img") : [];
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      var name = srcName(img);
      if (!name) continue;
      if (bossGrade > 0 && name === "boss-stage-v22.webp" &&
          img.dataset.otoBossBg !== String(bossGrade) &&
          (img.style.filter || "").indexOf("brightness(0.48)") === -1) {
        img.dataset.otoBossBg = String(bossGrade);
        img.setAttribute("src", asset("boss-bg-grade" + bossGrade + "-v26.webp"));
        continue;
      }
      if (img.dataset.otoPose) continue;
      if (TOORU_POSES.indexOf(name) !== -1) {
        img.dataset.otoPose = "1";
        var pick = TOORU_POSES[Math.floor(Math.random() * TOORU_POSES.length)];
        if (pick !== name) img.setAttribute("src", asset(pick));
      } else if (name === "nobuya-main-v28.webp" || name === "nobuya-normal-v28.webp") {
        /* のぶや先生：笑顔・通常の場面だけポーズ違いにする
           （驚き・心配などの表情差分はそのまま） */
        img.dataset.otoPose = "1";
        var npick = NOBUYA_POSES[Math.floor(Math.random() * NOBUYA_POSES.length)];
        if (npick !== name) img.setAttribute("src", asset(npick));
      }
    }

    /* タイトルロゴ＋サブタイトルを大きく */
    var h1s = scope.querySelectorAll ? scope.querySelectorAll("h1") : [];
    for (var j = 0; j < h1s.length; j++) {
      var h1 = h1s[j];
      if (h1.dataset.otoLogo) continue;
      if ((h1.textContent || "").indexOf("オトレンジャー") === -1) continue;
      h1.dataset.otoLogo = "1";
      var logo = document.createElement("img");
      logo.src = asset("title-logo-v27.webp");
      logo.alt = "譜読み戦隊 オトレンジャー";
      logo.style.cssText = "display:block;width:min(92vw,560px);height:auto;margin:0 auto;filter:drop-shadow(0 6px 10px rgba(0,0,0,.35))";
      h1.parentNode.insertBefore(logo, h1);
      h1.style.display = "none";
      var sign = h1.parentNode;
      if (sign && sign.classList && sign.classList.contains("wood-sign")) {
        sign.style.background = "transparent";
        sign.style.border = "none";
        sign.style.boxShadow = "none";
        var ps = sign.querySelectorAll("p");
        for (var p = 0; p < ps.length; p++) {
          if ((ps[p].textContent || "").indexOf("ふよみがくえんの ぼうけん") !== -1) {
            ps[p].style.fontSize = "clamp(1.3rem,6vw,1.8rem)";
            ps[p].style.letterSpacing = "0.08em";
            ps[p].style.marginTop = "0.35rem";
            ps[p].style.textShadow = "0 2px 6px rgba(0,0,0,.55)";
          }
        }
      }
    }

    /* 学年別ボス背景（background-image 形式の要素） */
    var text = pageText;
    var grade = bossGrade;
    if (grade > 0) {
      var all = scope.querySelectorAll ? scope.querySelectorAll("*") : [];
      for (var k = 0; k < all.length; k++) {
        var el = all[k];
        var bg = el.style && el.style.backgroundImage;
        if (bg && bg.indexOf("boss-stage-v22") !== -1 && el.dataset.otoBossBg !== String(grade)) {
          el.dataset.otoBossBg = String(grade);
          el.style.backgroundImage = "url(" + asset("boss-bg-grade" + grade + "-v26.webp") + ")";
        }
      }
    }

    /* キービジュアル：全員集合はネタバレになるため、クリア後の
       ステータス画面「エンディングを もういちど みる（キタプリンセスの ピアノ）」
       にだけ出す。エンディング画面の「おわり」の下には出さない。 */
    var buttons = scope.querySelectorAll ? scope.querySelectorAll("button") : [];
    for (var m = 0; m < buttons.length; m++) {
      var btn = buttons[m];
      if (btn.dataset.otoKeyVisual) continue;
      var bt = btn.textContent || "";
      if (bt.indexOf("エンディングを もういちど みる") === -1) continue;
      if (bt.indexOf("キタプリンセスの ピアノ") === -1) continue;
      btn.dataset.otoKeyVisual = "1";
      var kv = document.createElement("img");
      kv.src = asset("key-visual-v26.webp");
      kv.alt = "オトレンジャーと プリンセスたち 全員集合";
      kv.style.cssText = "display:block;width:100%;height:auto;border-radius:1.25rem;border:4px solid #92400e;box-shadow:0 10px 24px rgba(69,26,3,.35);margin:0 0 .75rem";
      btn.parentNode.insertBefore(kv, btn);
    }

    /* HPバー装飾 */
    var bars = scope.querySelectorAll ? scope.querySelectorAll('[class*="bg-green"],[class*="bg-emerald"]') : [];
    for (var n = 0; n < bars.length; n++) {
      var bar = bars[n];
      if (bar.classList && !bar.classList.contains("oto-hp") && bar.children.length === 0) {
        bar.classList.add("oto-hp");
      }
    }

    /* エフェクト */
    if (/メダルを (ゲット|もらった)|メダル ゲット/.test(text)) flash("effect-medal-light-v26.webp", "medal");
    if (/スーツが しんか|しんかした/.test(text)) flash("effect-evolution-light-v26.webp", "evo");
  }

  var scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(function () {
      scheduled = false;
      scan(document.body);
    });
  }
  if (window.MutationObserver) {
    new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  }
  schedule();
})();
