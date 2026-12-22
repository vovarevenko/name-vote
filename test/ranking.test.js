// node test/ranking.test.js — корректность топ-k, число выборов, честный прогресс, формат копирования.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { run, drive, maxComparisons, averageComparisons } = require("../engine/ranking.js");
const { formatList } = require("../engine/format.js");

function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const r = rng(7);
const range = n => Array.from({ length: n }, (_, i) => i);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Прогон через run() (как в приложении) с проверкой инвариантов прогресса и «ни одной известной пары».
function play(n, k, answer) {
  const ids = shuffle(range(n)), answers = [], asked = [];
  const reach = () => { // транзитивное замыкание по уже заданным вопросам: [i][j] — i лучше j
    const m = range(n).map(() => new Array(n).fill(false));
    asked.forEach(([w, l]) => { m[w][l] = true; });
    for (let c = 0; c < n; c++) for (let a = 0; a < n; a++) if (m[a][c]) for (let b = 0; b < n; b++) if (m[c][b]) m[a][b] = true;
    return m;
  };
  let prevT = null, prevUb = null;
  for (;;) {
    const s = run(ids, answers, k);
    assert.strictEqual(s.done, answers.length);
    if (prevT !== null) {
      assert(s.done + s.ub <= prevT, `оценка полного числа выборов выросла: ${prevT} -> ${s.done + s.ub}`);
      assert(s.ub <= prevUb - 1, "ub упал меньше чем на 1");
    }
    assert(s.ub >= 0 && (s.q === null) === (s.ub === 0));
    if (s.q === null) return { count: answers.length, result: s.result };
    const [x, y] = s.q, m = reach();
    assert(!m[x][y] && !m[y][x], `задан вопрос с уже известным ответом: ${x} vs ${y}`);
    prevT = s.done + s.ub; prevUb = s.ub;
    const xWins = answer(x, y);
    answers.push(xWins); asked.push(xWins ? [x, y] : [y, x]);
  }
}

// 1. Топ-k совпадает с эталонной сортировкой; число вопросов в пределах оценки.
for (let n = 1; n <= 30; n++) {
  for (let k = 1; k <= Math.min(n, 8); k++) {
    for (let rep = 0; rep < 8; rep++) {
      const strength = range(n).map(() => r());
      const { count, result } = play(n, k, (x, y) => strength[x] > strength[y]);
      assert(count <= maxComparisons(n, k), `n=${n} k=${k}: ${count} > ${maxComparisons(n, k)}`);
      const expected = range(n).sort((a, b) => strength[b] - strength[a]).slice(0, k);
      assert.deepStrictEqual(result, expected, `n=${n} k=${k}`);
    }
  }
}

// 2. Шумные/нетранзитивные ответы: завершается в пределах оценки, в результате k разных вариантов.
for (const [n, k] of [[2, 2], [5, 3], [18, 5], [18, 18], [33, 5]]) {
  for (let rep = 0; rep < 150; rep++) {
    const { count, result } = play(n, k, () => r() < 0.5);
    assert(count <= maxComparisons(n, k));
    assert.strictEqual(new Set(result).size, k);
  }
}

// 3. Данные голосований и формат копирования
let votes = 0;
for (const dir of fs.readdirSync(path.join(__dirname, ".."))) {
  const file = path.join(__dirname, "..", dir, "data.js");
  if (!fs.existsSync(file)) continue;
  globalThis.window = globalThis; delete globalThis.VOTE; require(file);
  const V = globalThis.VOTE, N = V.names.length, K = V.topK;
  votes++;
  assert(V.id && V.kicker && V.title && V.about && K >= 1 && K <= N, dir + ": нужны id, kicker, title, about, корректный topK");
  assert.strictEqual(new Set(V.names.map(n => n.id)).size, N, dir + ": id должны быть уникальны");
  V.names.forEach(n => assert(n.name && n.desc && n.domains.length >= 1, dir + ": неполный вариант " + n.name));

  // статистика по текущему числу вариантов
  const trials = 20000; let sum = 0, max = 0, min = 1e9;
  for (let t = 0; t < trials; t++) {
    const strength = range(N).map(() => r());
    const { count } = drive(shuffle(range(N)), K, (a, b) => strength[a] > strength[b]);
    sum += count; max = Math.max(max, count); min = Math.min(min, count);
  }
  assert(max <= maxComparisons(N, K));
  console.log(`${dir}: n=${N}, top-${K}: bound=${maxComparisons(N, K)}, min=${min}, avg=${(sum / trials).toFixed(2)}, max=${max} (estimate ${averageComparisons(N, K).toFixed(1)})`);

  // формат: ровно K строк «N. Name, домен / домен»
  const top = V.names.slice(0, K);
  const lines = formatList(top).split("\n");
  assert.strictEqual(lines.length, K);
  lines.forEach((l, i) => assert(new RegExp("^" + (i + 1) + "\\. [^,]+, [a-z0-9.]+( / [a-z0-9.]+)*$").test(l), "плохая строка: " + l));
}
assert(votes >= 1, "не найдено ни одного голосования");
globalThis.window = globalThis; delete globalThis.VOTES; require("../votes.js");
globalThis.VOTES.forEach(v => {
  assert(v.title && v.meta, "votes.js: нужны title и meta: " + v.path);
  globalThis.window = globalThis; delete globalThis.VOTE; const df = path.join(__dirname, "..", v.path, "data.js"); delete require.cache[df]; require(df);
  assert(v.meta.startsWith(globalThis.VOTE.names.length + " вариантов"), "votes.js: meta не совпадает с числом вариантов: " + v.path);
  assert(fs.existsSync(path.join(__dirname, "..", v.path, "index.html")), "votes.js: нет папки " + v.path);
});
assert.strictEqual(formatList([{ name: "Recado", domains: ["recado.chat", "recado.so"] }, { name: "Stead", domains: ["stead.chat"] }]),
  "1. Recado, recado.chat / recado.so\n2. Stead, stead.chat");
console.log("OK");
