// node test/sorter.test.js — проверка алгоритма: корректность, число выборов, честный прогресс.
const assert = require("assert");
const { run, maxComparisons } = require("../engine/sorter.js");
const { formatList } = require("../engine/format.js");
globalThis.window = globalThis; require("../task-messenger/data.js");
const NAMES = globalThis.NAMES;

function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Прогон с оракулом answer(x, y) -> bool; проверяет инварианты прогресса.
function play(n, answer) {
  const ids = Array.from({ length: n }, (_, i) => i);
  const answers = [];
  let prevT = null, prevUb = null;
  for (;;) {
    const s = run(ids, answers);
    const T = s.done + s.ub;
    if (prevT !== null) {
      assert(T <= prevT, "оценка полного числа выборов выросла: " + prevT + " -> " + T);
      assert(s.ub <= prevUb - 1, "ub упал меньше чем на 1");
    }
    assert(s.ub >= 0 && (s.q === null) === (s.ub === 0));
    if (s.q === null) { assert.strictEqual(s.done, answers.length); return { count: answers.length, result: s.result }; }
    prevT = T; prevUb = s.ub;
    answers.push(answer(s.q[0], s.q[1]));
  }
}

// 1. Корректная сортировка и лимит F(n) для n = 1..40
const r = rng(1);
for (let n = 1; n <= 40; n++) {
  for (let rep = 0; rep < 30; rep++) {
    const rank = Array.from({ length: n }, (_, i) => i).sort(() => r() - 0.5); // rank[id] — «сила»
    const strength = new Array(n); rank.forEach((id, pos) => (strength[id] = pos));
    const { count, result } = play(n, (x, y) => strength[x] > strength[y]);
    assert(count <= maxComparisons(n), `n=${n}: ${count} > ${maxComparisons(n)}`);
    const expected = Array.from({ length: n }, (_, i) => i).sort((p, q) => strength[q] - strength[p]);
    assert.deepStrictEqual(result, expected);
  }
}

// 2. Шумные/нетранзитивные ответы: всё равно завершается, в пределах лимита, все элементы на месте
for (let n of [2, 5, NAMES.length, 33]) {
  for (let rep = 0; rep < 200; rep++) {
    const { count, result } = play(n, () => r() < 0.5);
    assert(count <= maxComparisons(n));
    assert.deepStrictEqual([...result].sort((a, b) => a - b), Array.from({ length: n }, (_, i) => i));
  }
}

// 3. Статистика для текущего числа вариантов
const N = NAMES.length, trials = 20000; let sum = 0, max = 0, min = 1e9;
for (let t = 0; t < trials; t++) {
  const strength = Array.from({ length: N }, () => r());
  const ids = Array.from({ length: N }, (_, i) => i);
  const answers = []; let s;
  while ((s = run(ids, answers)).q) answers.push(strength[s.q[0]] > strength[s.q[1]]);
  sum += answers.length; max = Math.max(max, answers.length); min = Math.min(min, answers.length);
}
console.log(`n=${N}: bound=${maxComparisons(N)}, min=${min}, avg=${(sum / trials).toFixed(2)}, max=${max}`);

// 4. Данные и формат строки для копирования
assert.strictEqual(new Set(NAMES.map(n => n.id)).size, N, "id должны быть уникальны");
NAMES.forEach(n => assert(n.name && n.desc && n.domains.length >= 1, "неполный вариант: " + n.name));
const lines = formatList(NAMES).split("\n");
assert.strictEqual(lines.length, N);
lines.forEach((l, i) => assert(new RegExp("^" + (i + 1) + "\\. [^,]+, [a-z0-9.]+( / [a-z0-9.]+)*$").test(l), "плохая строка: " + l));
assert.strictEqual(formatList([{ name: "Recado", domains: ["recado.chat", "recado.so"] }, { name: "Stead", domains: ["stead.chat"] }]),
  "1. Recado, recado.chat / recado.so\n2. Stead, stead.chat");
assert(!NAMES.some(n => n.name === "Consider It Done"));
console.log("OK");
