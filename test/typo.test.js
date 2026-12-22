// node test/typo.test.js — русская типографика
const assert = require("assert");
const { typo } = require("../engine/typo.js");
const N = " ";
assert.strictEqual(typo("Работаем в команде и на дому"), `Работаем в${N}команде и${N}на${N}дому`);
assert.strictEqual(typo("слово - другое слово"), `слово${N}— другое слово`);
assert.strictEqual(typo("слово — другое"), `слово${N}— другое`);
assert.strictEqual(typo('он сказал "привет" мне'), `он${N}сказал «привет» мне`);
assert.strictEqual(typo("без неё, при этом для всех"), `без${N}неё, при${N}этом для${N}всех`);
assert.strictEqual(typo("(в доме) «и там»"), `(в${N}доме) «и${N}там»`);
assert.strictEqual(typo("вместе с коллегами, друзьями и ИИ-агентами."), `вместе с${N}коллегами, друзьями и${N}ИИ-агентами.`);
assert.strictEqual(typo("идемпотентно"), "идемпотентно");              // длинные слова не склеиваются
assert.strictEqual(typo(typo("в доме — и там")), typo("в доме — и там")); // идемпотентность
console.log("typo OK");
