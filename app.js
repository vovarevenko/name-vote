(function () {
  "use strict";
  var NAMES = window.NAMES, Sorter = window.Sorter;
  var byId = {}; NAMES.forEach(function (n) { byId[n.id] = n; });
  var N = NAMES.length;
  var KEY = "namevote.v1";
  var SIG = NAMES.map(function (n) { return n.id; }).join(",");   // сброс сохранения, если список вариантов изменился
  var reduceMotion = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  var $ = function (id) { return document.getElementById(id); };
  var screens = { start: $("screen-start"), quiz: $("screen-quiz"), final: $("screen-final") };

  // ---------- Случайность (mulberry32): перемешивание и сторона карточки зависят только от seed ----------
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function newSeed() {
    if (window.crypto && crypto.getRandomValues) return crypto.getRandomValues(new Uint32Array(1))[0];
    return Math.floor(Math.random() * 4294967296);
  }
  function allIds() { return NAMES.map(function (n) { return n.id; }); }
  function shuffled(ids, seed) {
    var r = mulberry32(seed), a = ids.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function flipAt(seed, idx) { return mulberry32((seed ^ Math.imul(idx + 1, 2654435761)) >>> 0)() < 0.5; }

  // ---------- Состояние ----------
  var state = null;      // { sig, seed, answers: [bool] }  answers[i] = «первый из пары (x) лучше»
  var cur = null;        // результат Sorter.run для текущего состояния
  var order = null;
  var locked = false;

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.sig === SIG && typeof s.seed === "number" && Array.isArray(s.answers)) return s;
    } catch (e) {}
    return null;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  function compute() {
    order = shuffled(allIds(), state.seed);
    cur = Sorter.run(order, state.answers);
  }

  function show(name) {
    Object.keys(screens).forEach(function (k) { screens[k].hidden = k !== name; });
    if (name !== "final") stopCelebration();
    window.scrollTo(0, 0);
  }

  // ---------- Старт ----------
  function showStart() {
    var s = load();
    var max = Sorter.maxComparisons(N);
    $("facts-count").textContent = Math.round(max * 0.95) + "–" + max;
    var r = $("resume");
    if (s && s.answers.length) {
      var st = Sorter.run(shuffled(allIds(), s.seed), s.answers);
      r.hidden = false;
      $("resume-done").textContent = st.q ? s.answers.length + " из ~" + (st.done + st.ub) : "все";
    } else r.hidden = true;
    show("start");
  }
  function begin() {
    state = { sig: SIG, seed: newSeed(), answers: [] };
    save(); compute(); render(true);
  }
  function resume() {
    state = load(); if (!state) return begin();
    compute(); render(true);
  }

  // ---------- Опрос ----------
  function fillCard(el, item) {
    el.textContent = "";
    var nm = document.createElement("span"); nm.className = "name"; nm.textContent = item.name;
    var dm = document.createElement("span"); dm.className = "domains"; dm.textContent = item.domains.join(" · ");
    var ds = document.createElement("span"); ds.className = "desc"; ds.textContent = item.desc;
    el.appendChild(nm); el.appendChild(dm); el.appendChild(ds);
    el.setAttribute("aria-label", item.name + ". " + item.domains.join(", "));
  }

  function render(animate) {
    locked = false;
    if (!cur.q) return showFinal();
    var total = cur.done + cur.ub;
    var frac = cur.done / total;
    $("progress-text").textContent = "Выбор " + (cur.done + 1) + " из ~" + total;
    $("bar-fill").style.width = (frac * 100) + "%";
    $("bar").setAttribute("aria-valuenow", Math.round(frac * 100));
    $("btn-back").disabled = state.answers.length === 0;

    var x = byId[cur.q[0]], y = byId[cur.q[1]];
    var swap = flipAt(state.seed, cur.done);               // сторона тоже случайна
    var left = swap ? y : x, right = swap ? x : y;
    var c0 = $("card-0"), c1 = $("card-1");
    c0.dataset.id = left.id; c1.dataset.id = right.id;
    fillCard(c0, left); fillCard(c1, right);
    c0.className = c1.className = "card";
    c0.scrollTop = c1.scrollTop = 0;

    var pair = $("pair");
    pair.classList.remove("enter"); void pair.offsetWidth;
    if (animate !== false && !reduceMotion) pair.classList.add("enter");
    show("quiz");
    try { if (document.activeElement) document.activeElement.blur(); } catch (e) {}
  }

  function choose(side) {
    if (locked || !cur || !cur.q) return;
    locked = true;
    var swap = flipAt(state.seed, cur.done);
    var chosenIsX = (side === 0) !== swap;                 // слева лежит y, если swap
    $("card-" + side).classList.add("chosen");
    $("card-" + (1 - side)).classList.add("dim");
    var last = !Sorter.run(order, state.answers.concat([chosenIsX])).q;
    if (last) { $("bar-fill").style.width = "100%"; $("bar").setAttribute("aria-valuenow", 100); }  // последний выбор — ровно 100 %
    setTimeout(function () {
      state.answers.push(chosenIsX);
      save(); cur = Sorter.run(order, state.answers);
      render(true);
    }, reduceMotion ? 0 : (last ? 500 : 230));
  }

  function back() {
    if (locked || !state || !state.answers.length) return;
    state.answers.pop(); save(); cur = Sorter.run(order, state.answers);
    render(true);
  }

  // ---------- Финал ----------
  function resultItems() { return cur.result.map(function (id) { return byId[id]; }); }
  function resultText() {
    return resultItems().map(function (it, i) { return (i + 1) + ". " + it.name + ", " + it.domains[0]; }).join("\n");
  }

  function showFinal() {
    var ol = $("result"); ol.textContent = "";
    resultItems().forEach(function (it, i) {
      var li = document.createElement("li");
      var p = document.createElement("span"); p.className = "place"; p.textContent = (i + 1) + ".";
      var w = document.createElement("span");
      var nm = document.createElement("span"); nm.className = "nm"; nm.textContent = it.name;
      var dm = document.createElement("span"); dm.className = "dm"; dm.textContent = it.domains[0];
      w.appendChild(nm); w.appendChild(dm); li.appendChild(p); li.appendChild(w); ol.appendChild(li);
    });
    resetCopyButton();
    show("final");
    startCelebration();
  }

  var copyTimer = null;
  function resetCopyButton() {
    var b = $("btn-copy"); b.textContent = "Скопировать"; b.classList.remove("ok");
    $("copy-status").textContent = ""; $("copy-status").classList.remove("err");
    clearTimeout(copyTimer);
  }
  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
    document.body.appendChild(ta); ta.focus(); ta.select(); ta.setSelectionRange(0, text.length);
    var ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
    return ok;
  }
  function copied() {
    var b = $("btn-copy"); b.textContent = "Скопировано ✓"; b.classList.add("ok");
    $("copy-status").textContent = "Скопировано. Теперь вставь в личку автору.";
    $("copy-status").classList.remove("err");
    clearTimeout(copyTimer); copyTimer = setTimeout(resetCopyButton, 3500);
  }
  function copyFailed() {
    var s = $("copy-status"); s.textContent = "Не удалось скопировать автоматически — выдели список выше и скопируй вручную."; s.classList.add("err");
  }
  function copy() {
    var text = resultText();
    function viaFallback() { if (fallbackCopy(text)) copied(); else copyFailed(); }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(copied, viaFallback);
    else viaFallback();
  }

  // ---------- Праздник: плывущие «Спасибо» и конфетти ----------
  var THANKS = ["Спасибо", "Thank you", "Gracias", "Merci", "Danke", "Grazie", "Obrigado", "Dziękuję", "Hvala", "Děkuji", "Tack", "Takk",
    "Dank je", "ありがとう", "谢谢", "감사합니다", "شكرا", "धन्यवाद", "Teşekkürler", "Ευχαριστώ", "תודה", "Дякую", "Aitäh", "Kiitos",
    "Köszönöm", "Mulţumesc", "Asante", "Salamat", "Terima kasih", "Cảm ơn", "Diolch", "Рахмат", "Благодарам", "Ačiū", "Paldies"];
  var COLORS = ["#5b4bff", "#8a5cff", "#ff5c8a", "#ff9f1c", "#14b8a6", "#3b82f6", "#f43f5e", "#22c55e"];
  var wordsTimer = null, celebrating = false, raf = 0, parts = [];

  function spawnWord(initial) {
    var layer = $("words");
    if (layer.childElementCount > 70) return;
    var s = document.createElement("span");
    s.textContent = THANKS[Math.floor(Math.random() * THANKS.length)];
    s.style.left = (Math.random() * 92 - 4) + "%";
    s.style.fontSize = (18 + Math.random() * 40) + "px";
    s.style.color = COLORS[Math.floor(Math.random() * COLORS.length)];
    s.style.setProperty("--dur", (9 + Math.random() * 9) + "s");
    s.style.setProperty("--delay", (initial ? -Math.random() * 12 : 0) + "s");
    s.style.setProperty("--rot", (Math.random() * 20 - 10) + "deg");
    s.style.setProperty("--drift", (Math.random() * 120 - 60) + "px");
    s.style.setProperty("--op", (0.18 + Math.random() * 0.3).toFixed(2));
    s.style.setProperty("--top", (Math.random() * 90) + "%");
    s.addEventListener("animationend", function () { s.remove(); });
    layer.appendChild(s);
  }

  var cv = $("confetti"), cx = cv.getContext && cv.getContext("2d");
  function sizeCanvas() {
    var d = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = innerWidth * d; cv.height = innerHeight * d; cx.setTransform(d, 0, 0, d, 0, 0);
  }
  function burst(x, y, n, spread) {
    for (var i = 0; i < n; i++) {
      var a = -Math.PI / 2 + (Math.random() - 0.5) * spread, v = 7 + Math.random() * 11;
      parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: 6 + Math.random() * 7, h: 4 + Math.random() * 6,
        r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4, c: COLORS[Math.floor(Math.random() * COLORS.length)],
        life: 0, max: 160 + Math.random() * 100, shape: Math.random() < 0.25 ? 1 : 0 });
    }
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function tick() {
    raf = 0;
    cx.clearRect(0, 0, innerWidth, innerHeight);
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.vy += 0.28; p.vx *= 0.992; p.vy *= 0.992; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life++;
      if (p.life > p.max || p.y > innerHeight + 30) { parts.splice(i, 1); continue; }
      cx.save(); cx.globalAlpha = Math.min(1, (p.max - p.life) / 40);
      cx.translate(p.x, p.y); cx.rotate(p.r); cx.fillStyle = p.c;
      if (p.shape) { cx.beginPath(); cx.arc(0, 0, p.w / 2, 0, 6.283); cx.fill(); } else cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      cx.restore();
    }
    if (parts.length) raf = requestAnimationFrame(tick);
  }
  function salute() {
    if (reduceMotion || !cx) return;
    sizeCanvas();
    burst(innerWidth * 0.1, innerHeight * 0.95, 90, 1.1);
    burst(innerWidth * 0.9, innerHeight * 0.95, 90, 1.1);
    setTimeout(function () { if (celebrating) burst(innerWidth * 0.5, innerHeight * 0.9, 80, 1.6); }, 450);
  }
  function startCelebration() {
    celebrating = true;
    for (var i = 0; i < (reduceMotion ? 14 : 28); i++) spawnWord(true);
    if (!reduceMotion) {
      wordsTimer = setInterval(function () { spawnWord(false); }, 650);
      salute();
      setTimeout(function () { if (celebrating) salute(); }, 3500);
    }
  }
  function stopCelebration() {
    celebrating = false; clearInterval(wordsTimer); parts = [];
    $("words").textContent = "";
    if (cx) cx.clearRect(0, 0, cv.width, cv.height);
  }

  // ---------- События ----------
  $("btn-start").addEventListener("click", begin);
  $("btn-resume").addEventListener("click", resume);
  $("btn-back").addEventListener("click", back);
  $("btn-copy").addEventListener("click", copy);
  $("btn-restart").addEventListener("click", begin);
  $("final-title").addEventListener("click", salute);
  $("card-0").addEventListener("click", function () { choose(0); });
  $("card-1").addEventListener("click", function () { choose(1); });
  window.addEventListener("resize", function () { if (celebrating && cx) sizeCanvas(); });
  document.addEventListener("keydown", function (e) {
    if (screens.quiz.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "ArrowLeft") { e.preventDefault(); choose(0); }
    else if (e.key === "ArrowRight") { e.preventDefault(); choose(1); }
    else if (e.key === "Backspace" || e.key === "ArrowUp") { e.preventDefault(); back(); }
  });

  // Если опрос уже закончен (перезагрузка на финале) — показываем итог сразу.
  var saved = load();
  if (saved && saved.answers.length) {
    var o = shuffled(allIds(), saved.seed);
    var st = Sorter.run(o, saved.answers);
    if (!st.q) { state = saved; order = o; cur = st; showFinal(); return; }
  }
  showStart();
})();
