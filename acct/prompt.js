// ---------------------------------------------------------------------------
// Soft sign-in prompt (TODO B3), hub banner. Plain-JS copy of the rule in
// daily_github_game/app/src/lib/platform/prompt.js (the games' end screen):
// signed out + played on 3+ distinct calendar days in any game -> show
// «Вы играете уже N дней: войдите, чтобы прогресс не пропал» [Войти] [Позже].
// «Позже» hides it for 7 days; key `acct_prompt_later` is shared with the games.
// A played day = local date of the record's startedAt / finishedAt / updatedAt,
// or the puzzle's date (anchor + index) when the record has no timestamp.
// Needs /games-registry.js (anchors, prefixes) and /acct/acct.js.
// ---------------------------------------------------------------------------
(function () {
  var MIN_DAYS = 3;
  var LATER_KEY = 'acct_prompt_later';
  var LATER_MS = 7 * 24 * 3600 * 1000;

  function ymd(d) {
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }
  function played(o) {
    if (!o || typeof o !== 'object') return false;
    if (o.started || o.finished || o.done) return true;
    return Array.isArray(o.results) && o.results.some(function (r) { return r !== null && r !== undefined; });
  }

  function playedDays() {
    var anchors = {};
    DailyGames.GAMES.forEach(function (g) { anchors[DailyGames.accountId(g)] = g.anchor; });
    var days = {};
    var n = 0;
    try { n = localStorage.length; } catch (e) { return 0; }
    for (var i = 0; i < n; i++) {
      try {
        var k = localStorage.key(i);
        var m = k && /^(.+)_day(\d+)$/.exec(k);
        if (!m || !anchors[m[1]]) continue;
        var o = JSON.parse(localStorage.getItem(k));
        if (!played(o)) continue;
        var ts = [o.startedAt, o.finishedAt, o.updatedAt].filter(function (t) { return typeof t === 'number' && t > 0; })[0];
        var a = anchors[m[1]];
        days[ymd(ts ? new Date(ts) : new Date(a[0], a[1], a[2] + Number(m[2])))] = 1;
      } catch (e) { /* broken record */ }
    }
    return Object.keys(days).length;
  }

  function laterActive() {
    try {
      var v = Number(localStorage.getItem(LATER_KEY));
      return v > 0 && Date.now() - v < LATER_MS;
    } catch (e) {
      return false;
    }
  }

  function ruDays(n) {
    var m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return 'день';
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'дня';
    return 'дней';
  }

  // mount(el, header): header = the object Acct.mountHeader returned.
  function mount(el, header) {
    var EN = Acct.lang === 'en';
    function draw() {
      el.textContent = '';
      el.hidden = true;
      // Only once /api/me said "signed out" on a host that has the API.
      if (Acct.cachedUser() || Acct.state.available !== true || laterActive()) return;
      var n = playedDays();
      if (n < MIN_DAYS) return;
      var h = Acct.h;
      el.appendChild(h('p', {
        text: EN
          ? 'You have played on ' + n + ' days: sign in so your progress is not lost'
          : 'Вы играете уже ' + n + ' ' + ruDays(n) + ': войдите, чтобы прогресс не пропал'
      }));
      el.appendChild(h('div', { class: 'acct-prompt-row' }, [
        h('button', { class: 'acct-prompt-in', type: 'button', text: EN ? 'Sign in' : 'Войти', onclick: function () { header.openSignIn(); } }),
        h('button', {
          class: 'acct-prompt-later', type: 'button', text: EN ? 'Later' : 'Позже',
          onclick: function () {
            try { localStorage.setItem(LATER_KEY, String(Date.now())); } catch (e) {}
            draw();
          }
        })
      ]));
      el.hidden = false;
    }
    Acct.onChange(draw);
    draw();
    return { draw: draw };
  }

  window.AcctPrompt = { mount: mount, playedDays: playedDays };
})();
