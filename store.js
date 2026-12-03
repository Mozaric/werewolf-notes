// Data model and persistence for werewolf-notes. Exposes window.WN.
(function () {
  var STORAGE_KEY = "werewolf-notes-v1";

  function newVotes(size) {
    var votes = {};
    for (var i = 1; i <= size; i++) votes[String(i)] = "-";
    return votes;
  }

  function newDay(size) {
    return {
      night: null,
      deaths: [],
      speakFrom: "-",
      dir: null,
      votes: newVotes(size),
      pkVotes: null,
      out: "-",
      badge: "-",
      note: ""
    };
  }

  function createGame(size, hasSheriff, now) {
    var players = {};
    for (var i = 1; i <= size; i++) players[String(i)] = { mark: null, note: "" };
    return {
      id: "g_" + now,
      createdAt: now,
      title: "無標題",
      size: size,
      hasSheriff: hasSheriff,
      tab: "edit",
      sheriff: hasSheriff ? {
        status: {},
        speakFrom: "-",
        dir: null,
        votes: newVotes(size),
        pkVotes: null,
        chief: "-",
        note: ""
      } : null,
      days: [newDay(size)],
      players: players
    };
  }

  function load(storage) {
    var raw = storage.getItem(STORAGE_KEY);
    if (raw === null || raw === undefined) return { games: [] };
    try {
      var data = JSON.parse(raw);
      if (!data || !Array.isArray(data.games)) throw new Error("bad shape");
      return data;
    } catch (e) {
      // Keep the raw string so the next save cannot destroy the only copy.
      var backupKey = STORAGE_KEY + "-corrupt-" + Date.now();
      storage.setItem(backupKey, raw);
      console.error("Corrupt data, backed up to", backupKey);
      return { games: [] };
    }
  }

  function save(storage, data) {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  window.WN = {
    STORAGE_KEY: STORAGE_KEY,
    newVotes: newVotes,
    newDay: newDay,
    createGame: createGame,
    load: load,
    save: save
  };
})();
