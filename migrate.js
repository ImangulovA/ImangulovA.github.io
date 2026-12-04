// ---------------------------------------------------------------------------
// One-time move from imangulova.github.io to imangulov.uk (2026-12).
//
// Include FIRST in <head> of every page that keeps state in localStorage
// (the games hub, every game). On the old origin it runs once per browser:
// packs the whole localStorage into the URL fragment of
// https://imangulov.uk/migrate.html (a fragment never reaches any server),
// which merges it in and sends the player on to the page they opened.
// After that, every visit to the old origin just redirects.
// Nothing is deleted on the old origin, so the data stays recoverable.
// Escape hatch: add ?stay=1 to stay on the old origin (debugging).
// On any other host this script does nothing.
// ---------------------------------------------------------------------------
(function () {
  var OLD_HOST = 'imangulova.github.io';
  var NEW_ORIGIN = 'https://imangulov.uk';
  var FLAG = '__moved_to_imangulov_uk';

  if (location.hostname !== OLD_HOST) return;
  if (/[?&]stay=1(&|$)/.test(location.search)) return;

  var to = location.pathname + location.search + location.hash;

  function b64url(str) {
    var bytes = new TextEncoder().encode(str);
    var bin = '';
    for (var i = 0; i < bytes.length; i += 0x8000) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  try {
    if (localStorage.getItem(FLAG)) {
      location.replace(NEW_ORIGIN + to);
      return;
    }
    var data = {};
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      data[k] = localStorage.getItem(k);
    }
    localStorage.setItem(FLAG, String(Date.now()));
    if (Object.keys(data).length === 0) {
      location.replace(NEW_ORIGIN + to);
      return;
    }
    location.replace(
      NEW_ORIGIN + '/migrate.html#to=' + encodeURIComponent(to) + '&data=' + b64url(JSON.stringify(data))
    );
  } catch (e) {
    // Storage blocked (private mode etc.): just move the player over.
    location.replace(NEW_ORIGIN + to);
  }
})();
