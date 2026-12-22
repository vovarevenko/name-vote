// Главная страница: список голосований из votes.js.
(function () {
  "use strict";
  var ul = document.getElementById("votes");
  (window.VOTES || []).forEach(function (v) {
    var li = document.createElement("li"), a = document.createElement("a"), t = document.createElement("b"), d = document.createElement("span");
    a.className = "vote-link"; a.href = v.path;
    t.textContent = v.title; d.textContent = v.desc;
    a.appendChild(t); a.appendChild(d); li.appendChild(a); ul.appendChild(li);
  });
})();
