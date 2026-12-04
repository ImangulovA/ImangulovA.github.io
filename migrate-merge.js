// ---------------------------------------------------------------------------
// Merge rule for the imangulova.github.io -> imangulov.uk move. Pure apart
// from the storage object passed in (works with localStorage or a Map-like
// fake in tests: getItem / setItem).
//
// Per key:
//   * absent on the new origin            -> take the old value
//   * both are per-day game records       -> keep the better one:
//       finished beats unfinished; both finished -> earlier finishedAt
//       (first completion is the truth, keeps the streak honest);
//       neither finished -> keep the new-origin one
//   * anything else present on both       -> keep the new-origin value
// Game record = JSON object with a boolean `finished` or `done` field.
// ---------------------------------------------------------------------------
(function (root) {
  function parse(v) {
    try {
      var o = JSON.parse(v);
      return o && typeof o === 'object' && !Array.isArray(o) ? o : null;
    } catch (e) {
      return null;
    }
  }
  function isFinished(o) {
    return o.finished === true || o.done === true;
  }
  function isRecord(o) {
    return !!o && (typeof o.finished === 'boolean' || typeof o.done === 'boolean');
  }
  function pick(oldV, newV) {
    var a = parse(oldV), b = parse(newV);
    if (!isRecord(a) || !isRecord(b)) return newV;
    var fa = isFinished(a), fb = isFinished(b);
    if (fa !== fb) return fa ? oldV : newV;
    if (fa && fb) {
      var ta = typeof a.finishedAt === 'number' ? a.finishedAt : Infinity;
      var tb = typeof b.finishedAt === 'number' ? b.finishedAt : Infinity;
      return ta < tb ? oldV : newV;
    }
    return newV;
  }
  function mergeInto(storage, incoming) {
    var report = { added: 0, merged: 0, kept: 0 };
    Object.keys(incoming).forEach(function (k) {
      if (k === '__moved_to_imangulov_uk') return;
      var oldV = incoming[k];
      if (typeof oldV !== 'string') return;
      var cur = storage.getItem(k);
      if (cur === null) {
        storage.setItem(k, oldV);
        report.added++;
        return;
      }
      var win = pick(oldV, cur);
      if (win !== cur) {
        storage.setItem(k, win);
        report.merged++;
      } else {
        report.kept++;
      }
    });
    return report;
  }
  var api = { pick: pick, mergeInto: mergeInto };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MigrateMerge = api;
})(this);
