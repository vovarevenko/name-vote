// Формат строки для копирования — по нему результаты сводятся, менять нельзя:
// «N. Name, domain1 / domain2» (все домены варианта через « / »), по строке на вариант.
(function (root) {
  "use strict";
  function formatList(items) {
    return items.map(function (it, i) { return (i + 1) + ". " + it.name + ", " + it.domains.join(" / "); }).join("\n");
  }
  var api = { formatList: formatList };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Format = api;
})(typeof window !== "undefined" ? window : globalThis);
