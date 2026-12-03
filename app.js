// Router and pages for werewolf-notes.
(function () {
  var state = { data: { games: [] } };
  var app = document.getElementById("app");

  try {
    state.data = WN.load(localStorage);
  } catch (e) {
    console.error("Failed to load data", e);
  }

  function persist() {
    try {
      WN.save(localStorage, state.data);
    } catch (e) {
      console.error("Failed to save data", e);
    }
  }

  // Tiny DOM helper: on* attrs are listeners, class is className, the rest are attributes.
  // Children may be strings, Elements, null, or (nested) arrays of those.
  function h(tag, attrs) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (k.indexOf("on") === 0) el.addEventListener(k.slice(2), v);
      else if (k === "class") el.className = v;
      else el.setAttribute(k, v);
    });
    (function add(list) {
      list.forEach(function (c) {
        if (c === null || c === undefined) return;
        if (Array.isArray(c)) add(c);
        else el.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
      });
    })(Array.prototype.slice.call(arguments, 2));
    return el;
  }

  function mount(node) {
    app.innerHTML = "";
    app.appendChild(node);
  }

  function formatLabel(game) {
    return game.size + "人" + (game.hasSheriff ? "上警局" : "一般局");
  }

  function pad(n) { return n < 10 ? "0" + n : String(n); }

  function formatTime(ts) {
    var d = new Date(ts);
    return pad(d.getMonth() + 1) + "/" + pad(d.getDate()) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  function startGame(size, hasSheriff) {
    var game = WN.createGame(size, hasSheriff, Date.now());
    state.data.games.unshift(game);
    persist();
    location.hash = "#/game/" + game.id;
  }

  function renderHome() {
    var starts = [[10, false], [10, true], [12, false], [12, true]].map(function (s) {
      return h("button", {
        type: "button",
        style: "font-size:16px;padding:12px 0",
        onclick: function () { startGame(s[0], s[1]); }
      }, s[0] + "人" + (s[1] ? "上警局" : "一般局"));
    });

    var rows = state.data.games.map(function (g) {
      return h("div", {
        class: "history-row",
        style: "display:flex;align-items:center;justify-content:space-between;padding:8px 0;cursor:pointer",
        onclick: function () { location.hash = "#/game/" + g.id; }
      },
        h("div", {},
          h("div", {}, formatTime(g.createdAt) + "  " + g.title),
          h("div", {}, formatLabel(g))),
        h("button", {
          type: "button",
          class: "del",
          style: "font-size:16px",
          onclick: function (e) {
            e.stopPropagation();
            if (!confirm("刪除這筆紀錄？")) return;
            state.data.games = state.data.games.filter(function (x) { return x !== g; });
            persist();
            renderHome();
          }
        }, "🗑"));
    });

    mount(h("div", {},
      h("h1", {}, "狼人殺筆記"),
      h("div", { class: "starts", style: "display:grid;grid-template-columns:1fr 1fr;gap:8px" }, starts),
      h("div", { style: "display:flex;justify-content:space-between;align-items:center;margin-top:16px" },
        h("h2", { style: "font-size:16px;margin:0" }, "歷史紀錄"),
        h("button", {
          type: "button",
          class: "clear-all",
          style: "font-size:16px",
          onclick: function () {
            if (!confirm("確定清空所有紀錄？此動作無法復原。")) return;
            try {
              localStorage.removeItem(WN.STORAGE_KEY);
            } catch (e) {
              console.error("Failed to clear data", e);
            }
            state.data = { games: [] };
            renderHome();
          }
        }, "清空全部")),
      rows.length ? h("div", { class: "history" }, rows) : h("p", { class: "empty" }, "尚無紀錄")));
  }

  // Stub: Task 4 replaces this with the real game page.
  function renderGame(game) {
    mount(h("div", {},
      h("header", {},
        h("button", { type: "button", class: "back", onclick: function () { location.hash = "#/"; } }, "← 返回"),
        h("span", {}, game.title))));
  }

  function route() {
    var m = /^#\/game\/(.+)$/.exec(location.hash);
    var game = m && state.data.games.filter(function (g) { return g.id === m[1]; })[0];
    if (game) {
      renderGame(game);
    } else {
      if (location.hash !== "#/") location.hash = "#/";
      renderHome();
    }
  }

  window.addEventListener("hashchange", route);
  route();
})();
