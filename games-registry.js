// ---------------------------------------------------------------------------
// Daily Games registry + per-kind record adapters, shared by the hub (/) and
// the account cabinet (/account/). Plain script (no build): defines
// window.DailyGames. Moved out of index.html on 2026-12-04 unchanged, except
// readDay() now delegates to normDay(game, parsedRecord).
// ---------------------------------------------------------------------------
(function () {
  // =========================================================================
  // Game registry. All the games are served under the SAME origin
  // (imangulov.uk; imangulova.github.io during the move), so they share this browser's localStorage — this
  // hub reads their per-day records directly. See each game's storage.js.
  //   anchor  = calendar date of day index 0 ([year, monthIndex(0-11), day])
  //   prefix  = localStorage key prefix; a day's key is `${prefix}${dayIndex}`
  //   kind    = record shape:
  //     'platform' (train-tracks, battleships):
  //        { started, finished, elapsedMs, live, result:{ms,...} }
  //     'rucatfish':
  //        { i, results:[ 'win'|'half'|'lose'|null ], done, live }
  // =========================================================================
  const GAMES = [
    {
      id: 'krugozor-ru',
      name: 'Кругозор',
      tagline: 'Four short trivia puzzles a day: collect 6 orbs of 12. (Russian, prototype)',
      icon: '🔮',
      base: '/krugozor/',
      anchor: [2026, 11, 4],
      prefix: 'krugozor-ru_day',
      kind: 'platform',
      isNew: true,
      shareTitle: 'Кругозор',
      badge: '🔮'
    },
    {
      id: 'worldplay-ru',
      name: 'Куда летим?',
      tagline: 'Find the mystery city by flying between cities and reading clues. (Russian)',
      icon: '✈️',
      base: '/destination_unknown/',
      anchor: [2026, 11, 5],
      prefix: 'worldplay-ru_day',
      kind: 'platform',
      isNew: true,
      shareTitle: 'Куда летим?',
      badge: '✈️'
    },
    {
      id: 'acrostic-ru',
      name: 'Акросстих',
      tagline: 'Solve the clues, their first letters reveal a hidden fact. (Russian)',
      icon: '📜',
      base: '/acrosstikh/',
      anchor: [2026, 11, 5],
      prefix: 'acrostic-ru_day',
      kind: 'platform',
      isNew: true,
      shareTitle: 'Акросстих',
      badge: '📜'
    },
    {
      id: 'train-tracks',
      name: 'Train Tracks',
      tagline: 'Draw one rail line from entrance to exit.',
      icon: '🚆',
      base: '/train-tracks/',
      anchor: [2026, 6, 3],
      prefix: 'train-tracks_day',
      kind: 'platform',
      shareTitle: 'Daily Train Tracks',
      badge: '🚂'
    },
    {
      id: 'battleships',
      name: 'Battleships',
      tagline: 'Find the hidden fleet from the row and column clues.',
      icon: '🚢',
      base: '/battleships/',
      anchor: [2026, 6, 3],
      prefix: 'battleships_day',
      kind: 'platform',
      shareTitle: 'Daily Battleships',
      badge: '🚢'
    },
    {
      id: 'rucatfish',
      name: 'ru-catfishing',
      tagline: 'Guess the Wikipedia article from its categories. (Russian)',
      icon: '🎣',
      base: '/ru-catfishing/',
      anchor: [2026, 5, 30], // = BASE in game-designer/app/src/lib/days/index.js
      prefix: 'rucatfish_day',
      kind: 'rucatfish',
      shareTitle: 'Русский Catfishing'
    },
    {
      id: 'anagram-daily',
      name: 'Anagram Daily',
      tagline: 'Two clues, two words — anagram their letters into a third.',
      icon: '🔤',
      base: '/anagram-daily/',
      anchor: [2026, 6, 5],
      prefix: 'anagram_day',
      kind: 'anagram',
      // Archive is an in-page modal (not a route): deep-link with #archive.
      archivePath: '#archive',
      shareTitle: 'Anagram Daily',
      badge: '🔤'
    },
    {
      id: 'ru-anagram-daily',
      name: 'Анаграмма дня',
      tagline: 'Two clues, two words — anagram their letters into a third. (Russian)',
      icon: '🔡',
      base: '/ru-anagram-daily/',
      anchor: [2026, 6, 6],
      prefix: 'ruanagram_day',
      kind: 'anagram',
      // Archive is an in-page modal (not a route): deep-link with #archive.
      archivePath: '#archive',
      shareTitle: 'Анаграмма дня',
      badge: '🔡'
    }
  ];

  const MS_PER_DAY = 24 * 60 * 60 * 1000;

  // Day index for `now` given a game's anchor (local-midnight, DST-safe) — the
  // exact math each game's platform days.js uses.
  function todayIndex(anchor, now = new Date()) {
    const [y, m, d] = anchor;
    const a0 = new Date(y, m, d).getTime();
    const n0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return Math.round((n0 - a0) / MS_PER_DAY);
  }

  function dateForDay(anchor, idx) {
    const [y, m, d] = anchor;
    return new Date(y, m, d + idx); // calendar arithmetic, DST-safe (s-dq2)
  }

  function fmtTime(ms) {
    if (!ms || ms < 0) return '';
    const s = Math.round(ms / 1000);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m + ':' + String(r).padStart(2, '0');
  }

  // Normalise one saved day into { started, finished, live, detail } or null.
  function readDay(game, idx) {
    let raw;
    try {
      raw = localStorage.getItem(game.prefix + idx);
    } catch (e) {
      return null;
    }
    if (!raw) return null;
    let o;
    try {
      o = JSON.parse(raw);
    } catch (e) {
      return null;
    }
    return normDay(game, o);
  }

  // Per-kind adapter: one parsed record -> { started, finished, live, detail }
  // or null. Shared by the hub cards, the account cabinet and the account sync
  // (finished flag for the merge rule).
  function normDay(game, o) {
    if (!o || typeof o !== 'object') return null;

    if (game.kind === 'platform') {
      const started = !!o.started;
      if (!started) return null;
      const ms = o.elapsedMs || (o.result && o.result.ms) || 0;
      return {
        started: true,
        finished: !!o.finished,
        live: o.live === true,
        detail: o.finished ? fmtTime(ms) : ''
      };
    }

    if (game.kind === 'anagram') {
      if (!o.started) return null;
      const score = o.result && typeof o.result.score === 'number' ? o.result.score : o.score;
      return {
        started: true,
        finished: !!o.finished,
        live: o.live === true,
        detail: o.finished ? trimNum(score) + '/' + (o.maxScore || 20) : ''
      };
    }

    // rucatfish
    if (!Array.isArray(o.results)) return null;
    const results = o.results;
    const answered = results.filter((r) => r !== null).length;
    if (answered === 0 && !o.done) return null;
    const wins = results.filter((r) => r === 'win').length;
    const halves = results.filter((r) => r === 'half').length;
    const finished = !!o.done || answered === results.length;
    const points = wins + halves * 0.5;
    return {
      started: true,
      finished,
      live: o.live === true,
      detail: finished ? trimNum(points) + '/' + results.length : ''
    };
  }

  function trimNum(n) {
    return Number.isInteger(n) ? String(n) : n.toFixed(1);
  }

  // Accounts: the API's `game` id = the localStorage prefix owner, i.e. the
  // prefix without its trailing `_day` (docs/plans/accounts.md 0.1).
  function accountId(game) {
    return game.prefix.replace(/_day$/, '');
  }

  window.DailyGames = { GAMES, MS_PER_DAY, todayIndex, dateForDay, fmtTime, readDay, normDay, trimNum, accountId };
})();
