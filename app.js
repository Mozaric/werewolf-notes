// Router and pages for werewolf-notes.
(function () {
  var state = { data: { games: [] } };
  var app = document.getElementById("app");

  // False once storage is unusable; then nothing is ever written (a failed load may hide corrupt data).
  var storageOk = true;
  var alerted = false;

  function warnStorage() {
    if (alerted) return;
    alerted = true;
    alert("無法存取瀏覽器儲存空間，本次紀錄不會被保存");
  }

  try {
    state.data = WN.load(localStorage);
  } catch (e) {
    storageOk = false;
    console.error("Failed to load data", e);
    // Defer so the alert does not block the first render.
    setTimeout(warnStorage, 0);
  }

  var pendingTimer = null;

  function persist() {
    // Any save supersedes a pending debounced save.
    if (pendingTimer !== null) { clearTimeout(pendingTimer); pendingTimer = null; }
    if (!storageOk) return;
    try {
      WN.save(localStorage, state.data);
    } catch (e) {
      console.error("Failed to save data", e);
      warnStorage();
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
        onclick: function () { startGame(s[0], s[1]); }
      }, s[0] + "人" + (s[1] ? "上警局" : "一般局"));
    });

    var rows = state.data.games.map(function (g) {
      return h("div", {
        class: "history-row",
        onclick: function () { location.hash = "#/game/" + g.id; }
      },
        h("div", {},
          h("div", {}, formatTime(g.createdAt) + "  " + g.title),
          h("div", {}, formatLabel(g))),
        h("button", {
          type: "button",
          class: "del",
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
      h("div", { class: "starts" }, starts),
      h("div", { class: "history-head" },
        h("h2", {}, "歷史紀錄"),
        h("button", {
          type: "button",
          class: "clear-all",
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

  // Save immediately if a debounced note save is pending.
  function flush() {
    if (pendingTimer !== null) persist();
  }

  // Update obj[key] on every keystroke; save 500ms after typing stops. No re-render, so focus stays.
  // Class "filled" marks a note that has text, so written notes stand out like chosen options.
  function bindNote(el, obj, key) {
    el.value = obj[key];
    el.classList.toggle("filled", el.value !== "");
    el.addEventListener("input", function () {
      obj[key] = el.value;
      el.classList.toggle("filled", el.value !== "");
      if (pendingTimer !== null) clearTimeout(pendingTimer);
      pendingTimer = setTimeout(persist, 500);
    });
    return el;
  }

  function commit(game) {
    persist();
    var y = window.scrollY;
    renderGame(game);
    window.scrollTo(0, y);
  }

  var titleEditing = false;
  // Finishes the title edit currently in progress (null when none); route() uses it so a typed title is not lost.
  var finishTitleEdit = null;

  function renderTitle(game) {
    if (!titleEditing) {
      finishTitleEdit = null;
      return h("span", { class: "title" },
        game.title,
        h("button", {
          type: "button",
          class: "edit-only",
          onclick: function () {
            titleEditing = true;
            renderGame(game);
            var inp = app.querySelector(".title-input");
            if (inp) { inp.focus(); inp.select(); }
          }
        }, "✎"));
    }
    var done = false;
    var input = h("input", { type: "text", class: "title-input" });
    input.value = game.title;
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") input.blur(); });
    // Swap only the input node: a full re-render here would remove the mousedown target and swallow the tap.
    function finish() {
      if (done) return;
      done = true;
      titleEditing = false;
      finishTitleEdit = null;
      game.title = input.value.trim() === "" ? "無標題" : input.value.trim();
      persist();
      input.replaceWith(renderTitle(game));
    }
    finishTitleEdit = finish;
    input.addEventListener("blur", finish);
    return input;
  }

  // Shortcut bar: shown above the focused note box (edit mode only); each tap inserts its text at the caret.
  var shortcutBar = null;

  function insertShortcut(el, text) {
    var r = WN.applyShortcut(el.value, el.selectionStart, el.selectionEnd, text);
    el.value = r.value;
    el.setSelectionRange(r.caret, r.caret);
    // Reuse the note's input handler so the change is stored and autosaved like typing.
    el.dispatchEvent(new Event("input"));
  }

  function showShortcuts(el, size) {
    var bar = h("div", { class: "shortcuts" }, WN.shortcuts(size).map(function (row) {
      return h("div", { class: "shortcut-row" }, row.map(function (t) {
        var close = t === WN.CLOSE;
        return h("button", {
          type: "button",
          class: close ? "close" : "",
          // Cancel mousedown so the note box keeps focus and the keyboard stays open.
          onmousedown: function (e) { e.preventDefault(); },
          // Close leaves the note box; its blur handler then removes the bar.
          onclick: function () { if (close) el.blur(); else insertShortcut(el, t); }
        }, t);
      }));
    }));
    el.parentNode.insertBefore(bar, el);
    shortcutBar = bar;
    alignToKeyboard();
    // The keyboard slides in after focus and shrinks the visual viewport; re-align once it settles.
    if (window.visualViewport) window.visualViewport.addEventListener("resize", alignToKeyboard);
  }

  // Scroll so the focused note box's bottom sits right on the keyboard's top (the visible area's bottom).
  function alignToKeyboard() {
    var bar = shortcutBar;
    if (!bar || !bar.parentNode) return;
    var vv = window.visualViewport;
    var visibleBottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
    window.scrollBy(0, bar.nextSibling.getBoundingClientRect().bottom - visibleBottom);
  }

  function hideShortcuts(next) {
    var bar = shortcutBar;
    shortcutBar = null;
    if (window.visualViewport) window.visualViewport.removeEventListener("resize", alignToKeyboard);
    if (!bar || !bar.parentNode) return;
    // Removing the bar pulls everything below it up; scroll back so the screen does not jump.
    // Skip that when focus moves to an earlier note box, which the removal does not move.
    var shift = !(next && (bar.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_PRECEDING));
    var below = bar.nextSibling, before = below.getBoundingClientRect().top;
    bar.parentNode.removeChild(bar);
    if (shift) window.scrollBy(0, below.getBoundingClientRect().top - before);
  }

  function noteBox(game, obj, key) {
    // Placeholder is never stored; CSS hides it while the box has focus.
    var el = bindNote(h("textarea", { rows: "3", placeholder: "個人筆記..." }), obj, key);
    el.addEventListener("focus", function () { if (!el.readOnly) showShortcuts(el, game.size); });
    el.addEventListener("blur", function (e) { hideShortcuts(e.relatedTarget); });
    return el;
  }

  function sheriffSection(game) {
    return h("section", { class: "block sheriff" },
      h("h3", {}, "上警"),
      noteBox(game, game.sheriff, "note"));
  }

  function daySection(game, day, i) {
    var isLast = i === game.days.length - 1;
    var N = i + 1;
    return h("section", { class: "block day" },
      h("h3", {}, "第" + N + "天",
        isLast && N >= 2 ? h("button", {
          type: "button", class: "edit-only remove",
          onclick: function () {
            if (!confirm("刪除第" + N + "天？")) return;
            WN.removeLastDay(game);
            commit(game);
          }
        }, "刪除這天") : null),
      noteBox(game, day, "note"));
  }

  function playersSection(game) {
    var rows = [h("h3", {}, "玩家筆記")];
    function playerRow(n) {
      var p = game.players[String(n)];
      return h("div", { class: "player" },
        h("div", {}, WN.seatLabel(n) + "號 ", WN.MARKS.map(function (m) {
          return h("button", {
            type: "button",
            class: "mark" + (p.mark === m[0] ? " on " + m[2] : ""),
            onclick: function () { WN.toggleMark(p, m[0]); commit(game); }
          }, m[1]);
        })),
        noteBox(game, p, "note"));
    }
    for (var n = 1; n <= game.size; n++) rows.push(playerRow(n));
    return h("section", { class: "block players" }, rows);
  }

  // Set by route(): true when this game page was opened from the home page in this page load.
  var cameFromHome = false;

  function goHome() {
    flush();
    if (cameFromHome) history.back();
    else location.replace("#/");
  }

  function renderGame(game) {
    var tabs = [["edit", "編輯"], ["view", "檢視"]].map(function (t) {
      return h("button", {
        type: "button",
        class: "tab" + (game.tab === t[0] ? " active" : ""),
        onclick: function () { game.tab = t[0]; commit(game); }
      }, t[1]);
    });
    // View mode never keeps the title in inline-edit state.
    if (game.tab === "view") titleEditing = false;
    var root = h("div", { class: "game" },
      h("header", {},
        h("div", {},
          h("button", { type: "button", class: "back", onclick: goHome }, "←"),
          renderTitle(game),
          h("span", { class: "label" }, formatLabel(game))),
        h("div", { class: "tabs" }, tabs)),
      game.hasSheriff ? sheriffSection(game) : null,
      game.days.map(function (d, i) { return daySection(game, d, i); }),
      h("button", {
        type: "button", class: "edit-only add",
        onclick: function () { WN.addDay(game); commit(game); }
      }, "+ 新增一天"),
      playersSection(game));
    if (game.tab === "view") {
      // Lock everything except tabs and back; drop edit-only controls.
      Array.prototype.forEach.call(root.querySelectorAll("input, select, textarea, button"), function (el) {
        if (el.matches(".tab, .back")) return;
        // Read-only (not disabled) textareas still touch-scroll on iOS Safari.
        if (el.tagName === "TEXTAREA") el.readOnly = true;
        else el.disabled = true;
      });
      Array.prototype.forEach.call(root.querySelectorAll(".edit-only"), function (el) {
        el.parentNode.removeChild(el);
      });
    }
    mount(root);
  }

  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") flush();
  });

  var lastWasHome = false;

  function route() {
    if (finishTitleEdit) finishTitleEdit();
    flush();
    titleEditing = false;
    var m = /^#\/game\/(.+)$/.exec(location.hash);
    var game = m && state.data.games.filter(function (g) { return g.id === m[1]; })[0];
    if (game) {
      cameFromHome = lastWasHome;
      lastWasHome = false;
      renderGame(game);
    } else if (location.hash !== "#/") {
      // Redirect without a history entry; the resulting hashchange renders home.
      location.replace("#/");
    } else {
      lastWasHome = true;
      renderHome();
    }
  }

  window.addEventListener("hashchange", route);
  route();
})();
