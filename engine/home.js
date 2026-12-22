// Главная страница: список голосований из votes.js.
(function () {
  "use strict";
  var ul = document.getElementById("votes");
  (window.VOTES || []).forEach(function (v) {
    var li = document.createElement("li"), a = document.createElement("a"), t = document.createElement("b"), m = document.createElement("span");
    a.className = "vote-link"; a.href = v.path;
    t.textContent = v.title; m.textContent = v.meta || "";
    a.appendChild(t); a.appendChild(m); li.appendChild(a); ul.appendChild(li);
  });
  window.Typo.apply(document.getElementById("app"));
})();
