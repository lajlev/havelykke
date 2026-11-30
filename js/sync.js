/* Havelykke – pure merge logic for cloud sync (no DOM, no Firebase). Browser: window.HLSync, Node: module.exports. */
(function (root) {
  'use strict';

  function obj(x) { return x && typeof x === 'object' ? x : {}; }

  // Challenge progress: union of passed challenges, best score = max per challenge.
  function mergeProgress(local, cloud) {
    var a = obj(local), b = obj(cloud), passed = {}, best = {};
    [obj(a.passed), obj(b.passed)].forEach(function (p) { Object.keys(p).forEach(function (id) { if (p[id]) passed[id] = true; }); });
    [obj(a.best), obj(b.best)].forEach(function (m) {
      Object.keys(m).forEach(function (id) {
        var v = +m[id];
        if (isFinite(v) && v > 0 && !(best[id] >= v)) best[id] = v;
      });
    });
    return { passed: passed, best: best };
  }

  // Settings (theme, language, sound, last-seen changelog version): last write wins, by updatedAt (ms).
  var SETTING_KEYS = ['skin', 'lang', 'sound', 'seenVersion'];
  function cleanSettings(s) {
    var out = {}, o = obj(s);
    SETTING_KEYS.forEach(function (k) { if (o[k] != null) out[k] = o[k]; });
    out.updatedAt = +o.updatedAt || 0;
    return out;
  }
  function mergeSettings(local, cloud) {
    var a = cleanSettings(local), b = cleanSettings(cloud);
    var win = b.updatedAt > a.updatedAt ? b : a, lose = win === a ? b : a;
    // keys only the older side knows about are kept
    var out = {};
    SETTING_KEYS.forEach(function (k) { if (win[k] != null) out[k] = win[k]; else if (lose[k] != null) out[k] = lose[k]; });
    out.updatedAt = win.updatedAt;
    return out;
  }

  // Whole user document: { progress, settings }.
  function mergeUser(local, cloud) {
    var a = obj(local), b = obj(cloud);
    return { progress: mergeProgress(a.progress, b.progress), settings: mergeSettings(a.settings, b.settings) };
  }

  // A leaderboard entry exactly as the Firestore rules expect it (date is added by the client as a server timestamp).
  function scoreEntry(o) {
    var e = {
      uid: String(o.uid),
      displayName: String(o.displayName || '').split(/\s+/)[0].slice(0, 40) || '?',
      score: Math.max(0, Math.min(250, Math.round(+o.score || 0))),
      mode: o.challengeId ? 'challenge' : 'free'
    };
    if (o.challengeId) e.challengeId = String(o.challengeId);
    if (o.theme) e.theme = String(o.theme);
    if (o.variants) e.variants = o.variants;
    return e;
  }

  var api = { mergeProgress: mergeProgress, mergeSettings: mergeSettings, mergeUser: mergeUser, scoreEntry: scoreEntry, SETTING_KEYS: SETTING_KEYS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HLSync = api;
})(this);
