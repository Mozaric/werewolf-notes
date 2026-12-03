// Minimal test harness: writes PASS/FAIL lines into <pre id="out">.
var results = { passed: 0, failed: 0 };
var outEl = document.getElementById("out");
function log(line) { outEl.textContent += line + "\n"; }

function assertEq(actual, expected) {
  var a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a !== e) throw new Error("expected " + e + " but got " + a);
}

function test(name, fn) {
  try {
    fn();
    results.passed++;
    log("PASS " + name);
  } catch (err) {
    results.failed++;
    log("FAIL " + name + ": " + err.message);
  }
}

// Map-backed fake of localStorage; keys() is a test-only helper.
function fakeStorage() {
  var m = new Map();
  return {
    getItem: function (k) { return m.has(k) ? m.get(k) : null; },
    setItem: function (k, v) { m.set(k, String(v)); },
    removeItem: function (k) { m.delete(k); },
    keys: function () { return m.keys(); }
  };
}

test("test_create_game_12_sheriff", () => {
  const g = WN.createGame(12, true, 1000);
  assertEq(g.id, "g_1000"); assertEq(g.title, "無標題"); assertEq(g.tab, "edit");
  assertEq(Object.keys(g.players).length, 12);
  assertEq(g.days.length, 1);
  assertEq(g.days[0].votes["12"], "-");
  assertEq(g.sheriff.chief, "-"); assertEq(g.sheriff.pkVotes, null);
  assertEq(g.sheriff.status, {});
});
test("test_create_game_10_normal_has_no_sheriff", () => {
  const g = WN.createGame(10, false, 1);
  assertEq(g.sheriff, null);
  assertEq(Object.keys(g.days[0].votes), ["1","2","3","4","5","6","7","8","9","10"]);
});
test("test_save_load_roundtrip", () => {
  const s = fakeStorage(); const data = { games: [WN.createGame(10, true, 5)] };
  WN.save(s, data); assertEq(WN.load(s), data);
});
test("test_load_empty_returns_no_games", () => assertEq(WN.load(fakeStorage()), { games: [] }));
test("test_load_corrupt_backs_up", () => {
  // Why: the first save after a corrupt load must not destroy the only copy.
  const s = fakeStorage(); s.setItem(WN.STORAGE_KEY, "{broken");
  assertEq(WN.load(s), { games: [] });
  const backupKey = [...s.keys()].find(k => k.startsWith("werewolf-notes-v1-corrupt-"));
  assertEq(s.getItem(backupKey), "{broken");
});

log(results.passed + " passed, " + results.failed + " failed");
