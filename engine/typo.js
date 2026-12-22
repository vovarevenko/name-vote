// Русская типографика для текстов из data.js и интерфейса — вызывается при отрисовке, поэтому
// в данных можно писать обычным текстом (прямые кавычки, дефис с пробелами и т. п.):
//   • неразрывный пробел после коротких слов (в, и, с, к, на, до, их, при, для …), чтобы они не
//     оставались в конце строки;
//   • неразрывный пробел перед тире, чтобы тире не переносилось в начало строки, и вокруг «+»;
//   • « - » и « – » (дефис/короткое тире с пробелами) → « — »;
//   • дефис после короткой приставки (ИИ-агент) — неразрывный;
//   • прямые кавычки "…" → «ёлочки».
(function (root) {
  "use strict";
  var NBSP = " ";
  var GLUE3 = { "без": 1, "для": 1, "над": 1, "под": 1, "при": 1, "про": 1, "или": 1, "обо": 1, "подо": 1 };

  function glues(word) {
    var core = word.replace(/^[«„"(\[]+/, "");
    return /^[А-Яа-яЁё]{1,2}$/.test(core) || GLUE3[core.toLowerCase()] === 1;
  }

  function typo(text) {
    var open = true;
    text = String(text)
      .replace(/"/g, function () { var q = open ? "«" : "»"; open = !open; return q; })
      .replace(/ [-–] /g, " — ")
      .replace(/(^|[\s(«])([А-Яа-яA-Za-z]{1,2})-(?=[А-Яа-яA-Za-z])/g, "$1$2\u2011");   // «ИИ-агентами»: не переносить после короткой приставки
    var words = text.split(" "), out = words[0];
    for (var i = 1; i < words.length; i++) {
      var glue = glues(words[i - 1]) || words[i] === "—" || words[i] === "+" || words[i - 1] === "+";
      out += (glue ? NBSP : " ") + words[i];
    }
    return out;
  }

  // Применить ко всем текстовым узлам внутри элемента (для статической разметки).
  function apply(el) {
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n;
    while ((n = walker.nextNode())) n.nodeValue = typo(n.nodeValue);
  }

  var api = { typo: typo, apply: apply };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Typo = api;
})(typeof window !== "undefined" ? window : globalThis);
