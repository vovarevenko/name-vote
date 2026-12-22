// Ранжирование по попарным сравнениям: сортировка вставками со слиянием
// (Ford–Johnson, «merge-insertion»). Для 19 элементов — не более 58 сравнений.
//
// Сортировщик — детерминированный генератор: он выдаёт пару [x, y] и ждёт ответ
// «x лучше y?» (true/false). Поэтому состояние опроса — это просто список ответов:
// чтобы восстановить экран, ответы «проигрываются» заново (см. run()).
(function (root) {
  "use strict";

  // t_k = 1, 3, 5, 11, 21, 43, … (числа Якобсталя)
  function jac(k) { return Math.round((Math.pow(2, k + 1) + (k % 2 ? -1 : 1)) / 3); }

  // k такое, что i-й элемент вставляется бинарным поиском не более чем за k сравнений
  function groupOf(i) { var k = 1; while (jac(k) < i) k++; return k; }

  function ceilLog2(x) { var c = 0; while ((1 << c) < x) c++; return c; }

  // Верхняя оценка числа сравнений для n элементов в худшем случае.
  function maxComparisons(n) {
    if (n < 2) return 0;
    var m = Math.ceil(n / 2), s = Math.floor(n / 2) + maxComparisons(Math.floor(n / 2));
    for (var i = 2; i <= m; i++) s += groupOf(i);
    return s;
  }

  // st.ub — честная верхняя оценка числа ОСТАВШИХСЯ сравнений (включая текущее):
  // после каждого ответа она падает минимум на 1 и в конце равна 0.
  function* sortAsc(items, st) {
    var n = items.length;
    if (n < 2) return items.slice();
    var half = Math.floor(n / 2), m = Math.ceil(n / 2), i;

    // 1. Парные сравнения: победитель идёт на следующий уровень.
    var winners = [], loserOf = new Map();
    for (i = 0; i < half; i++) {
      var x = items[2 * i], y = items[2 * i + 1];
      var xWins = yield [x, y];
      st.ub -= 1;
      var w = xWins ? x : y, l = xWins ? y : x;
      winners.push(w); loserOf.set(w, l);
    }
    var leftover = n % 2 ? items[n - 1] : null;

    // 2. Рекурсивно сортируем победителей: a_1 < a_2 < … (от худшего к лучшему).
    var a = yield* sortAsc(winners, st);

    // 3. Главная цепочка: b_1 (проигравший худшему победителю) уже ниже всех.
    var chain = [loserOf.get(a[0])].concat(a);

    // 4. Вставляем остальных b_i в порядке Якобсталя; ищем бинарным поиском
    //    только ниже их «пары» a_i — так хватает k сравнений.
    function* insert(b, limit, budget) {
      var lo = 0, hi = limit;
      for (;;) {
        var need = ceilLog2(hi - lo + 1);
        st.ub -= budget - need; budget = need;          // уточняем оценку
        if (lo >= hi) break;
        var mid = (lo + hi) >> 1;
        var better = yield [b, chain[mid]];
        st.ub -= 1; budget -= 1;
        if (better) lo = mid + 1; else hi = mid;
      }
      chain.splice(lo, 0, b);
    }

    function* insertIndex(idx) {                        // idx — номер b_i (с 1)
      var b, limit;
      if (idx <= a.length) { b = loserOf.get(a[idx - 1]); limit = chain.indexOf(a[idx - 1]); }
      else { b = leftover; limit = chain.length; }
      yield* insert(b, limit, groupOf(idx));
    }

    for (var k = 2; jac(k - 1) < m; k++) {
      var top = Math.min(jac(k), m);
      for (i = top; i > jac(k - 1); i--) yield* insertIndex(i);
    }
    return chain;
  }

  // Проигрывает ответы и возвращает текущее состояние опроса.
  // ids — исходный (перемешанный) порядок, answers — массив bool («x лучше y»).
  // Результат: { q: [x, y] | null, done, ub, result: [лучший … худший] | null }
  function run(ids, answers) {
    var st = { ub: maxComparisons(ids.length) };
    var gen = sortAsc(ids, st);
    var r = gen.next(), done = 0;
    while (!r.done && done < answers.length) { r = gen.next(answers[done]); done++; }
    if (r.done) return { q: null, done: done, ub: 0, result: r.value.slice().reverse() };
    return { q: r.value, done: done, ub: st.ub, result: null };
  }

  var api = { run: run, maxComparisons: maxComparisons };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Sorter = api;
})(typeof window !== "undefined" ? window : globalThis);
