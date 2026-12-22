// Выбор топ-k лучших по попарным сравнениям: турнир с переигровкой («tree selection»).
//
// 1. Все варианты (в случайном порядке) играют олимпийскую сетку: n − 1 сравнений, победитель — место №1.
// 2. Место №1 выбывает, и его путь по сетке переигрывается: победитель каждого поддерева на пути
//    встречается только с теми, кто проиграл ему или его «наследнику» — то есть следующий лучший
//    ищется среди тех, кто проиграл уже выбранным. Так находятся места №2 … №k.
// 3. Известные результаты и их транзитивное замыкание запоминаются: уже известную пару
//    (напрямую или по цепочке «A лучше B, B лучше C») человеку не показывают.
//
// Сортировщик — детерминированный генератор: выдаёт пару [x, y] и ждёт ответ «x лучше y?»
// (true/false). Поэтому состояние опроса — просто список ответов (см. run()).
(function (root) {
  "use strict";

  // st.ub — честная верхняя оценка числа ОСТАВШИХСЯ вопросов (включая текущий): после каждого
  // ответа она падает минимум на 1, в конце равна 0.
  function* selectTop(ids, k, st) {
    var n = ids.length;
    k = Math.min(k, n);
    var pos = new Map(), i;
    ids.forEach(function (id, j) { pos.set(id, j); });

    // --- Известные результаты с транзитивным замыканием: beat[i][j] — «i лучше j» ---
    var beat = [];
    for (i = 0; i < n; i++) beat.push(new Array(n).fill(false));
    function known(x, y) {
      var a = pos.get(x), b = pos.get(y);
      return beat[a][b] ? true : beat[b][a] ? false : null;
    }
    function record(w, l) {
      var a = pos.get(w), b = pos.get(l), ups = [], downs = [], p, q;
      for (p = 0; p < n; p++) { if (p === a || beat[p][a]) ups.push(p); if (p === b || beat[b][p]) downs.push(p); }
      ups.forEach(function (u) { downs.forEach(function (d) { beat[u][d] = true; }); });
    }
    // Спросить человека, только если ответ ещё не известен.
    function* ask(x, y, ub) {
      var r = known(x, y);
      if (r === null) { st.ub = ub; r = yield [x, y]; record(r ? x : y, r ? y : x); }
      return r;
    }

    // --- Олимпийская сетка (глубина ≤ ⌈log₂ n⌉) ---
    var leaves = [];
    function build(list, par) {
      if (list.length === 1) { var lf = { par: par, leaf: true, cnt: 1, w: list[0] }; leaves.push(lf); return lf; }
      var m = Math.ceil(list.length / 2), nd = { par: par, leaf: false, cnt: list.length, w: null, a: null, b: null };
      nd.a = build(list.slice(0, m), nd); nd.b = build(list.slice(m), nd);
      return nd;
    }
    var tree = build(ids.slice(), null);
    function sibling(nd) { return nd.par.a === nd ? nd.par.b : nd.par.a; }

    // Сколько вопросов может стоить переигровка пути листа: по одному на каждый уровень вверх,
    // где соседнее поддерево ещё не пусто (первый такой уровень вопроса не требует).
    function replayCost(leaf) {
      var levels = 0;
      for (var u = leaf; u.par; u = u.par) if (sibling(u).cnt > 0) levels++;
      return Math.max(0, levels - 1);
    }
    // Верхняя оценка q будущих переигровок: q самых дорогих живых листьев
    // (стоимость только убывает по мере выбывания, чемпионы все разные).
    function futureBound(q) {
      if (q <= 0) return 0;
      var costs = leaves.filter(function (l) { return l.cnt > 0; }).map(replayCost).sort(function (a, b) { return b - a; });
      return costs.slice(0, q).reduce(function (s, c) { return s + c; }, 0);
    }

    var pending = n - 1;                        // матчей сетки, которые ещё не сыграны
    function* play(nd) {
      if (nd.leaf) return nd.w;
      var x = yield* play(nd.a), y = yield* play(nd.b);
      var r = yield* ask(x, y, pending + futureBound(k - 1));
      pending--;
      return (nd.w = r ? x : y);
    }
    yield* play(tree);

    // --- Места №2 … №k: убираем чемпиона и переигрываем его путь ---
    var result = [tree.w];
    for (var r = 1; r < k; r++) {
      var leaf = leaves.filter(function (l) { return l.w === result[r - 1]; })[0];
      leaf.w = null;
      for (var u = leaf; u; u = u.par) u.cnt--;
      var cur = null;
      for (var child = leaf; child.par; child = child.par) {
        var p = child.par, s = sibling(child);
        if (s.w !== null) {
          if (cur === null) cur = s.w;
          else {
            var left = 0;                       // сколько матчей осталось в этой переигровке (включая текущий)
            for (var c = child; c.par; c = c.par) if (sibling(c).w !== null) left++;
            var res = yield* ask(cur, s.w, left + futureBound(k - 1 - r));
            cur = res ? cur : s.w;
          }
        }
        p.w = cur;
      }
      result.push(tree.w);
    }
    return result;
  }

  // Проигрывает ответы и возвращает текущее состояние опроса.
  // ids — исходный (перемешанный) порядок, answers — массив bool («x лучше y» для показанной пары).
  // Результат: { q: [x, y] | null, done, ub, result: [лучший … k-й] | null }
  function run(ids, answers, k) {
    var st = { ub: 0 }, gen = selectTop(ids, k, st), r = gen.next(), done = 0;
    while (!r.done && done < answers.length) { r = gen.next(answers[done]); done++; }
    if (r.done) return { q: null, done: done, ub: 0, result: r.value };
    return { q: r.value, done: done, ub: st.ub, result: null };
  }

  // Прогон на оракуле answer(x, y) -> bool (для тестов и оценок): { count, result }.
  function drive(ids, k, answer) {
    var st = { ub: 0 }, gen = selectTop(ids, k, st), r = gen.next(), count = 0;
    while (!r.done) { r = gen.next(answer(r.value[0], r.value[1])); count++; }
    return { count: count, result: r.value };
  }

  // Худшая оценка числа выборов (то, с чего начинается прогресс).
  function maxComparisons(n, k) {
    var ids = Array.from({ length: n }, function (_, i) { return i; });
    var s = run(ids, [], k);
    return s.q ? s.ub : 0;
  }

  // Среднее число выборов при случайных предпочтениях (детерминированная оценка по 300 прогонам).
  function averageComparisons(n, k) {
    var seed = 12345, trials = 300, sum = 0, t, i;
    function rnd() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
    for (t = 0; t < trials; t++) {
      var strength = [], ids = [];
      for (i = 0; i < n; i++) { strength.push(rnd()); ids.push(i); }
      for (i = n - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), x = ids[i]; ids[i] = ids[j]; ids[j] = x; }
      sum += drive(ids, k, function (a, b) { return strength[a] > strength[b]; }).count;
    }
    return sum / trials;
  }

  var api = { run: run, drive: drive, maxComparisons: maxComparisons, averageComparisons: averageComparisons };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Ranking = api;
})(typeof window !== "undefined" ? window : globalThis);
