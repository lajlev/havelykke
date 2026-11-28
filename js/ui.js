/* Havelykke – browser UI (SVG board, market, panels). Depends on HL (engine.js) and HLi18n (i18n.js). */
(function () {
  'use strict';
  var HL = window.HL, L = window.HLi18n;
  var SIZE = 50, SQ3 = Math.sqrt(3);
  var HEX_ANG = [-30, 30, 90, 150, 210, 270];
  var EMOJI = { bee: '🐝', hedgehog: '🦔', frog: '🐸', butterfly: '🦋', robin: '🐦' };
  var CCOLOR = { bee: '#e2ae22', hedgehog: '#8d6340', frog: '#4f9a4c', butterfly: '#a46cc4', robin: '#d9622f' };
  var TCOLOR = { veg: '#8d6446', flower: '#e9a0bb', pond: '#6fb1d4', herb: '#93ab7a', orchard: '#6fa84e' };
  var LS_KEY = 'havelykke.lang';

  var lang = loadLang();
  var g = null;
  var ui = { mode: 'normal', ghost: null, free: { tile: null, token: null }, wipe: {}, view: { x: 0, y: 0, s: 1 }, evIdx: 0, finalShown: false, dragged: false };

  function $(s) { return document.querySelector(s); }
  function t(k, p) { return L.translate(lang, k, p); }
  function loadLang() {
    try { var v = localStorage.getItem(LS_KEY); if (v && L.I18N[v]) return v; } catch (e) { /* storage blocked */ }
    return L.DEFAULT_LANG;
  }
  function saveLang() { try { localStorage.setItem(LS_KEY, lang); } catch (e) { /* storage blocked */ } }
  function cname(c) { return c ? iconHTML(c, 16) + ' ' + t('creature_' + c) : ''; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ---------- geometry ----------
  function hexToPixel(k) { var p = HL.parseKey(k); return [SIZE * SQ3 * (p[0] + p[1] / 2), SIZE * 1.5 * p[1]]; }
  function pt(a, s) { var r = a * Math.PI / 180; return [s * Math.cos(r), s * Math.sin(r)]; }
  function poly(angles, s) { return angles.map(function (a) { var p = pt(a, s); return p[0].toFixed(2) + ',' + p[1].toFixed(2); }).join(' '); }

  // ---------- SVG art ----------
  function flower(cx, cy, col, mid) {
    var s = '';
    for (var i = 0; i < 5; i++) { var p = pt(i * 72 - 90, 2.6); s += '<circle cx="' + (cx + p[0]).toFixed(1) + '" cy="' + (cy + p[1]).toFixed(1) + '" r="2.2" fill="' + col + '"/>'; }
    return s + '<circle cx="' + cx + '" cy="' + cy + '" r="1.5" fill="' + (mid || '#f7d65c') + '"/>';
  }
  function defsSVG() {
    return '<defs>' +
      '<pattern id="p-veg" width="28" height="18" patternUnits="userSpaceOnUse"><rect width="28" height="18" fill="#8d6446"/>' +
      '<path d="M0 15 H28" stroke="#6c4a31" stroke-width="3"/><path d="M0 4 H28" stroke="#a07a5a" stroke-width="1.2"/>' +
      '<g fill="#86c25a"><ellipse cx="6.5" cy="10" rx="3.4" ry="1.6" transform="rotate(-35 6.5 10)"/><ellipse cx="11.5" cy="10" rx="3.4" ry="1.6" transform="rotate(35 11.5 10)"/>' +
      '<ellipse cx="20.5" cy="10" rx="3.4" ry="1.6" transform="rotate(-35 20.5 10)"/><ellipse cx="25.5" cy="10" rx="3.4" ry="1.6" transform="rotate(35 25.5 10)"/></g>' +
      '<circle cx="16" cy="12.5" r="1.6" fill="#e5873a"/></pattern>' +
      '<pattern id="p-flower" width="30" height="30" patternUnits="userSpaceOnUse"><rect width="30" height="30" fill="#b7d891"/>' +
      '<path d="M3 18 q2 -3 4 0 M17 4 q2 -3 4 0 M23 27 q2 -3 4 0" stroke="#86b462" stroke-width="1.2" fill="none"/>' +
      flower(7, 8, '#f08fb0') + flower(22, 15, '#b79ce6') + flower(11, 24, '#fbfbf3', '#f2b233') + '</pattern>' +
      '<pattern id="p-pond" width="40" height="30" patternUnits="userSpaceOnUse"><rect width="40" height="30" fill="#78b6d8"/>' +
      '<path d="M3 9 q6 -4 12 0 M20 19 q5 -3 10 0 M6 25 q4 -2.5 8 0" stroke="#d4edf8" stroke-width="1.4" fill="none" stroke-linecap="round"/>' +
      '<path d="M31 6 a5 5 0 1 0 4.8 3.6 L31 9z" fill="#69a85a"/><circle cx="31" cy="9" r="1.3" fill="#fde7ef"/></pattern>' +
      '<pattern id="p-herb" width="24" height="24" patternUnits="userSpaceOnUse"><rect width="24" height="24" fill="#a3b98b"/>' +
      '<g fill="#6f8c5a"><ellipse cx="5" cy="6" rx="3.5" ry="1.5" transform="rotate(30 5 6)"/><ellipse cx="9" cy="5" rx="3.5" ry="1.5" transform="rotate(-30 9 5)"/>' +
      '<ellipse cx="16" cy="17" rx="3.5" ry="1.5" transform="rotate(30 16 17)"/><ellipse cx="20" cy="16" rx="3.5" ry="1.5" transform="rotate(-30 20 16)"/></g>' +
      '<g fill="#9b86c9"><circle cx="18" cy="4" r="1.2"/><circle cx="18" cy="7" r="1.2"/><circle cx="4" cy="17" r="1.2"/><circle cx="4" cy="20" r="1.2"/></g></pattern>' +
      '<pattern id="p-orchard" width="44" height="44" patternUnits="userSpaceOnUse"><rect width="44" height="44" fill="#a8cf80"/>' +
      '<rect x="14.5" y="18" width="3" height="7" fill="#7a5537"/><circle cx="16" cy="14" r="8.5" fill="#5d9a47"/>' +
      '<circle cx="12.5" cy="12" r="1.7" fill="#d9493b"/><circle cx="19" cy="16" r="1.7" fill="#d9493b"/><circle cx="17" cy="9.5" r="1.5" fill="#e9b13b"/>' +
      '<rect x="35" y="38" width="2.4" height="5" fill="#7a5537"/><circle cx="36.2" cy="35" r="6" fill="#6aa852"/><circle cx="34" cy="34" r="1.4" fill="#d9493b"/>' +
      '<path d="M2 36 l2 -4 l2 4 M30 4 l2 -4 l2 4" stroke="#7db35a" stroke-width="1" fill="none"/></pattern>' +
      '<radialGradient id="g-sheen" cx="35%" cy="25%" r="80%"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#3a2a14" stop-opacity=".16"/></radialGradient>' +
      '<filter id="f-shadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="2" stdDeviation="1.8" flood-color="#2e2414" flood-opacity=".3"/></filter>' +
      '</defs>';
  }
  function robinG(x, y, fs) {
    var k = (fs / 20).toFixed(3);
    return '<g class="emo" transform="translate(' + x + ',' + y + ') scale(' + k + ')">' +
      '<path d="M7 1 L15 -4 L14 1 Z" fill="#6b4f36"/><ellipse cx="1.5" cy="1.5" rx="8.5" ry="7" fill="#8a6a4a"/>' +
      '<circle cx="-4" cy="-3.5" r="5.2" fill="#8a6a4a"/><ellipse cx="-3.2" cy="1.2" rx="5.2" ry="5" fill="#e4683a"/>' +
      '<path d="M2 -2 q4 2 6 7" stroke="#6b4f36" stroke-width="1.2" fill="none"/>' +
      '<circle cx="-5.3" cy="-4.6" r="1.3" fill="#1d1d1d"/><circle cx="-5" cy="-5" r=".4" fill="#fff"/>' +
      '<path d="M-9 -4.2 L-12.5 -3 L-9 -2 Z" fill="#3b2b1d"/>' +
      '<path d="M0 8 v3 M3 8 v3" stroke="#3b2b1d" stroke-width="1"/></g>';
  }
  function iconHTML(c, px) {
    if (c !== 'robin') return EMOJI[c];
    return '<svg viewBox="-13 -11 28 24" width="' + px + '" height="' + px + '" style="vertical-align:-0.15em" aria-hidden="true">' + robinG(0, 0, 20) + '</svg>';
  }
  function emo(c, x, y, fs) {
    if (c === 'robin') return robinG(x, y, fs);
    return '<text class="emo" x="' + x + '" y="' + y + '" font-size="' + fs + '" text-anchor="middle" dominant-baseline="central">' + EMOJI[c] + '</text>';
  }
  function allowedSVG(tile) {
    var n = tile.creatures.length;
    var pos = n === 1 ? [[0, 0]] : n === 2 ? [[-13, 0], [13, 0]] : [[-13, -7], [13, -7], [0, 13]];
    var s = '';
    if (tile.keystone) {
      var c = tile.creatures[0];
      s += '<circle r="20" fill="none" stroke="#f1c14d" stroke-width="3" stroke-dasharray="4 3"/>';
      s += '<circle r="15" fill="#fffaf0" fill-opacity=".93" stroke="' + CCOLOR[c] + '" stroke-width="2.5"/>' + emo(c, 0, 1, 17);
      return s;
    }
    tile.creatures.forEach(function (c, i) {
      s += '<circle cx="' + pos[i][0] + '" cy="' + pos[i][1] + '" r="11.5" fill="#fffaf0" fill-opacity=".9" stroke="' + CCOLOR[c] + '" stroke-width="2"/>' + emo(c, pos[i][0], pos[i][1] + 0.8, 13);
    });
    return s;
  }
  function tokenDisc(c, r) {
    r = r || 21;
    return '<g filter="url(#f-shadow)"><circle r="' + r + '" fill="#fffaf0" stroke="' + CCOLOR[c] + '" stroke-width="' + (r / 5.5).toFixed(1) + '"/>' +
      '<circle r="' + (r - 6) + '" fill="none" stroke="' + CCOLOR[c] + '" stroke-opacity=".25" stroke-width="1"/></g>' + emo(c, 0, 1, Math.round(r * 1.15));
  }
  function tileSVG(tile, rot, token) {
    var s = SIZE - 1.5, out = '';
    if (tile.terrains.length === 1) {
      out += '<polygon points="' + poly(HEX_ANG, s) + '" fill="url(#p-' + tile.terrains[0] + ')"/>';
    } else {
      var b = -60 * rot;
      out += '<polygon points="' + poly([b + 30, b - 30, b - 90, b - 150], s) + '" fill="url(#p-' + tile.terrains[0] + ')"/>';
      out += '<polygon points="' + poly([b - 150, b - 210, b - 270, b + 30], s) + '" fill="url(#p-' + tile.terrains[1] + ')"/>';
      var p1 = pt(b + 30, s), p2 = pt(b - 150, s);
      out += '<line x1="' + p1[0].toFixed(1) + '" y1="' + p1[1].toFixed(1) + '" x2="' + p2[0].toFixed(1) + '" y2="' + p2[1].toFixed(1) +
        '" stroke="#fbf5e3" stroke-width="2.6" stroke-dasharray="0.5 5.5" stroke-linecap="round"/>';
    }
    out += '<polygon points="' + poly(HEX_ANG, s) + '" fill="url(#g-sheen)" stroke="#4a3b27" stroke-opacity=".4" stroke-width="1.6" stroke-linejoin="round"/>';
    out += token ? tokenDisc(token) : allowedSVG(tile);
    return out;
  }
  function tileTitle(tile) {
    return tile.terrains.map(function (x) { return t('terrain_' + x); }).join(' / ') + ' · ' + t('allows') + ': ' +
      tile.creatures.map(function (c) { return t('creature_' + c); }).join(', ') + (tile.keystone ? ' · ' + t('heartBed') : '');
  }
  function miniTile(tile, rot) {
    if (!tile) return '<svg viewBox="-52 -52 104 104" class="mini"><polygon points="' + poly(HEX_ANG, 48) + '" fill="none" stroke="#b9ab8a" stroke-dasharray="4 4"/></svg>';
    return '<svg viewBox="-52 -52 104 104" class="mini"><title>' + esc(tileTitle(tile)) + '</title>' + tileSVG(tile, rot || 0, null) + '</svg>';
  }
  function miniToken(c) {
    if (!c) return '<svg viewBox="-26 -26 52 52" class="mtok"><circle r="20" fill="none" stroke="#b9ab8a" stroke-dasharray="3 3"/></svg>';
    return '<svg viewBox="-26 -26 52 52" class="mtok"><title>' + esc(t('creature_' + c)) + '</title>' + tokenDisc(c, 20) + '</svg>';
  }

  // ---------- board ----------
  function renderBoard() {
    var svg = $('#board');
    var keys = Object.keys(g.board).sort(function (a, b) { var A = HL.parseKey(a), B = HL.parseKey(b); return A[1] - B[1] || A[0] - B[0]; });
    var h = '<g id="vp">';
    keys.forEach(function (k) {
      var c = g.board[k], p = hexToPixel(k);
      h += '<g class="tile" data-k="' + k + '" transform="translate(' + p[0].toFixed(1) + ',' + p[1].toFixed(1) + ')"><title>' + esc(tileTitle(c.tile)) + '</title>' + tileSVG(c.tile, c.rot, c.token) + '</g>';
    });
    if (g.phase === 'placeTile') {
      HL.validTilePositions(g.board).forEach(function (k) {
        if (ui.ghost && ui.ghost.k === k) return;
        var p = hexToPixel(k);
        h += '<g class="spot" data-act="spot" data-k="' + k + '" transform="translate(' + p[0].toFixed(1) + ',' + p[1].toFixed(1) + ')">' +
          '<polygon points="' + poly(HEX_ANG, SIZE * 0.86) + '"/><text text-anchor="middle" dominant-baseline="central" y="1">+</text></g>';
      });
      if (ui.ghost) {
        var gp = hexToPixel(ui.ghost.k);
        h += '<g class="ghost" data-act="ghost" data-k="' + ui.ghost.k + '" transform="translate(' + gp[0].toFixed(1) + ',' + gp[1].toFixed(1) + ')">' +
          tileSVG(g.held.tile, ui.ghost.rot, null) + '<polygon class="ghost-ring" points="' + poly(HEX_ANG, SIZE - 1) + '"/></g>';
      }
    }
    if (g.phase === 'placeToken' && g.held.token) {
      HL.validTokenTargets(g.board, g.held.token).forEach(function (k) {
        var p = hexToPixel(k);
        h += '<g class="target" data-act="token" data-k="' + k + '" transform="translate(' + p[0].toFixed(1) + ',' + p[1].toFixed(1) + ')">' +
          '<polygon points="' + poly(HEX_ANG, SIZE - 3) + '"/><circle r="27"/></g>';
      });
    }
    svg.innerHTML = h + '</g>';
    applyView();
  }
  function applyView() {
    var vp = document.getElementById('vp');
    if (vp) vp.setAttribute('transform', 'translate(' + ui.view.x.toFixed(1) + ',' + ui.view.y.toFixed(1) + ') scale(' + ui.view.s.toFixed(3) + ')');
  }
  function fitView() {
    var svg = $('#board'), r = svg.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var keys = Object.keys(g.board).concat(HL.validTilePositions(g.board));
    var minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
    keys.forEach(function (k) { var p = hexToPixel(k); minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); });
    var bw = maxx - minx + SIZE * 2.2, bh = maxy - miny + SIZE * 2.4;
    var s = Math.max(0.3, Math.min(1.25, r.width / bw, r.height / bh));
    ui.view.s = s;
    ui.view.x = r.width / 2 - (minx + maxx) / 2 * s;
    ui.view.y = r.height / 2 - (miny + maxy) / 2 * s;
    applyView();
  }
  function zoomAt(cx, cy, ns) {
    ns = Math.max(0.25, Math.min(2.5, ns));
    var wx = (cx - ui.view.x) / ui.view.s, wy = (cy - ui.view.y) / ui.view.s;
    ui.view.s = ns; ui.view.x = cx - wx * ns; ui.view.y = cy - wy * ns;
    applyView();
  }
  function setupPanZoom() {
    var svg = $('#board');
    var pointers = {}, drag = null, pinch = null;
    function local(e) { var r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    function count() { return Object.keys(pointers).length; }
    function startDrag() {
      var id = Object.keys(pointers)[0];
      if (id == null) { drag = null; return; }
      drag = { x: pointers[id][0], y: pointers[id][1], vx: ui.view.x, vy: ui.view.y };
    }
    svg.addEventListener('pointerdown', function (e) {
      if (count() === 0) ui.dragged = false;
      pointers[e.pointerId] = local(e);
      if (count() === 1) startDrag();
      else if (count() === 2) {
        var ps = Object.keys(pointers).map(function (k) { return pointers[k]; });
        pinch = { d: Math.hypot(ps[0][0] - ps[1][0], ps[0][1] - ps[1][1]) || 1, s: ui.view.s };
        drag = null;
      }
    });
    window.addEventListener('pointermove', function (e) {
      if (!pointers[e.pointerId]) return;
      pointers[e.pointerId] = local(e);
      if (pinch && count() >= 2) {
        var ps = Object.keys(pointers).map(function (k) { return pointers[k]; });
        var d = Math.hypot(ps[0][0] - ps[1][0], ps[0][1] - ps[1][1]);
        ui.dragged = true;
        zoomAt((ps[0][0] + ps[1][0]) / 2, (ps[0][1] + ps[1][1]) / 2, pinch.s * d / pinch.d);
      } else if (drag) {
        var p = pointers[e.pointerId], dx = p[0] - drag.x, dy = p[1] - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 6) ui.dragged = true;
        if (ui.dragged) { ui.view.x = drag.vx + dx; ui.view.y = drag.vy + dy; applyView(); }
      }
    });
    function up(e) {
      if (!pointers[e.pointerId]) return;
      delete pointers[e.pointerId];
      if (count() < 2) pinch = null;
      if (count() === 1) startDrag();
      if (count() === 0) drag = null;
    }
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    svg.addEventListener('wheel', function (e) {
      e.preventDefault();
      var p = local(e);
      zoomAt(p[0], p[1], ui.view.s * Math.exp(-e.deltaY * 0.0015));
    }, { passive: false });
    svg.addEventListener('click', function (e) {
      if (ui.dragged) return;
      var el = e.target.closest && e.target.closest('[data-act]');
      if (!el) return;
      var act = el.getAttribute('data-act'), k = el.getAttribute('data-k');
      if (act === 'spot') { ui.ghost = { k: k, rot: ui.ghost ? ui.ghost.rot : 0 }; render(); }
      else if (act === 'ghost') { rotate(1); }
      else if (act === 'token') { HL.placeToken(g, k); afterAction(); }
    });
  }

  // ---------- actions ----------
  function rotate(d) { if (ui.ghost) { ui.ghost.rot = (ui.ghost.rot + d + 6) % 6; render(); } }
  function confirmPlace() {
    if (g.phase === 'placeTile' && ui.ghost && HL.placeTile(g, ui.ghost.k, ui.ghost.rot)) { ui.ghost = null; afterAction(); }
  }
  function resetMode() { ui.mode = 'normal'; ui.free = { tile: null, token: null }; ui.wipe = {}; }
  function afterAction() {
    if (g.phase !== 'placeTile') ui.ghost = null;
    render();
    flushEvents();
    if (g.phase === 'end' && !ui.finalShown) { ui.finalShown = true; setTimeout(showFinal, 450); }
  }
  function onMarketClick(e) {
    var el = e.target.closest('[data-act]');
    if (!el || g.phase !== 'choose') return;
    var act = el.getAttribute('data-act'), i = +el.getAttribute('data-i');
    if (ui.mode === 'normal') {
      if (HL.selectPair(g, i)) { ui.ghost = null; afterAction(); }
    } else if (ui.mode === 'free') {
      if (act === 'mtile' && g.market.tiles[i]) ui.free.tile = i;
      if (act === 'mtoken') ui.free.token = i;
      if (ui.free.tile != null && ui.free.token != null) {
        HL.natureSelect(g, ui.free.tile, ui.free.token);
        resetMode();
      }
      afterAction();
    } else if (ui.mode === 'wipe' && act === 'mtoken') {
      if (ui.wipe[i]) delete ui.wipe[i]; else ui.wipe[i] = true;
      render();
    }
  }
  function onActionClick(e) {
    var el = e.target.closest('[data-action]');
    if (!el) return;
    var a = el.getAttribute('data-action');
    if (a === 'rotL') rotate(-1);
    else if (a === 'rotR') rotate(1);
    else if (a === 'place') confirmPlace();
    else if (a === 'undo') { HL.cancelSelection(g); ui.ghost = null; afterAction(); }
    else if (a === 'discard') { HL.discardToken(g); afterAction(); }
    else if (a === 'three') { HL.wipeThree(g); afterAction(); }
    else if (a === 'free') { resetMode(); ui.mode = 'free'; render(); }
    else if (a === 'wipe') { resetMode(); ui.mode = 'wipe'; render(); }
    else if (a === 'cancelMode') { resetMode(); render(); }
    else if (a === 'confirmWipe') {
      var idx = Object.keys(ui.wipe).map(Number);
      if (idx.length) HL.natureWipe(g, idx);
      resetMode(); afterAction();
    } else if (a === 'final') showFinal();
  }

  // ---------- panels ----------
  function btn(action, label, cls, disabled) {
    return '<button class="btn ' + (cls || '') + '" data-action="' + action + '"' + (disabled ? ' disabled' : '') + '>' + label + '</button>';
  }
  function renderActions() {
    var h = '', hint = '';
    if (g.phase === 'choose') {
      if (ui.mode === 'free') {
        hint = ui.free.tile == null ? t('hintFreeTile') : t('hintFreeToken');
        h += btn('cancelMode', t('cancel'), 'ghost-btn');
      } else if (ui.mode === 'wipe') {
        hint = t('hintWipe');
        h += btn('confirmWipe', t('confirm'), 'primary', !Object.keys(ui.wipe).length) + btn('cancelMode', t('cancel'), 'ghost-btn');
      } else {
        hint = t('hintChoose');
        var three = HL.threeOfAKind(g);
        if (three) h += btn('three', '🌀 ' + t('wipeThree'), 'warn');
        h += btn('free', '🌱 ' + t('natureFree'), 'seed', g.nature < 1) + btn('wipe', '🌱 ' + t('natureWipe'), 'seed', g.nature < 1);
      }
    } else if (g.phase === 'placeTile') {
      hint = ui.ghost ? t('hintPlaceTileGhost') : t('hintPlaceTile');
      h += btn('rotL', '⟲', 'icon', !ui.ghost) + btn('rotR', '⟳', 'icon', !ui.ghost) + btn('place', t('place'), 'primary', !ui.ghost) + btn('undo', t('undo'), 'ghost-btn');
    } else if (g.phase === 'placeToken') {
      var c = g.held.token;
      if (!c) { hint = t('hintNoToken'); h += btn('discard', t('continueBtn'), 'primary'); }
      else if (!HL.validTokenTargets(g.board, c).length) { hint = t('hintNoTarget', { creature: cname(c) }); h += btn('discard', t('discardToken'), 'primary'); }
      else { hint = t('hintPlaceToken', { creature: cname(c) }); h += btn('discard', t('discardToken'), 'ghost-btn'); }
    } else {
      hint = t('hintEnd');
      h += btn('final', t('score'), 'primary');
    }
    var held = '';
    if (g.held) {
      held = '<div class="held"><span class="label">' + t('held') + '</span>' +
        (g.phase === 'placeTile' ? miniTile(g.held.tile, ui.ghost ? ui.ghost.rot : 0) : '') + miniToken(g.held.token) + '</div>';
    }
    $('#actions').innerHTML = '<p class="hint">' + hint + '</p>' + held + '<div class="btns">' + h + '</div>';
  }
  function renderMarket() {
    var m = g.market, active = g.phase === 'choose';
    var h = '<div class="stack" title="' + esc(t('tilesLeft', { n: g.deck.length })) + '"><svg viewBox="-30 -40 60 80" class="stack-art">' +
      [12, 6, 0].map(function (o) { return '<polygon transform="translate(0,' + (o - 4) + ')" points="' + poly(HEX_ANG, 24) + '" fill="#d8c7a0" stroke="#7d6a48" stroke-width="1.5"/>'; }).join('') +
      '</svg><span>' + t('stack') + '<br><b>' + g.deck.length + '</b></span></div>';
    for (var i = 0; i < 4; i++) {
      var cls = 'slot';
      if (!active) cls += ' inactive';
      if (ui.mode === 'normal' && active) cls += ' pickable';
      var tileSel = (g.held && g.held.tileIdx === i) || (ui.mode === 'free' && ui.free.tile === i);
      var tokSel = (g.held && g.held.tokenIdx === i) || (ui.mode === 'free' && ui.free.token === i) || (ui.mode === 'wipe' && ui.wipe[i]);
      var tileLbl = m.tiles[i] ? tileTitle(m.tiles[i]) : t('empty');
      var tokLbl = m.tokens[i] ? t('creature_' + m.tokens[i]) : t('empty');
      h += '<div class="' + cls + '" data-i="' + i + '">' +
        '<button class="mtile' + (tileSel ? ' sel' : '') + (ui.mode === 'free' ? ' sep' : '') + '" data-act="mtile" data-i="' + i + '" aria-label="' + esc(tileLbl) + '"' + (active ? '' : ' disabled') + '>' + miniTile(m.tiles[i], 0) + '</button>' +
        '<button class="mtoken' + (tokSel ? ' sel' : '') + (ui.mode === 'wipe' ? ' wipe' : '') + '" data-act="mtoken" data-i="' + i + '" aria-label="' + esc(tokLbl) + '"' + (active ? '' : ' disabled') + '>' + miniToken(m.tokens[i]) + '</button>' +
        '</div>';
    }
    $('#market').innerHTML = h;
  }
  function scoreTable(sc) {
    var h = '<table class="score"><tbody><tr class="sec"><th colspan="3">' + t('creaturesHdr') + '</th></tr>';
    HL.CREATURES.forEach(function (c) {
      var s = sc.creatures[c];
      h += '<tr><td><span class="dot" style="--c:' + CCOLOR[c] + '">' + iconHTML(c, 15) + '</span> ' + t('ruleName_' + c) + '</td><td class="muted">' + t('count_' + c + (s.count === 1 ? '_one' : ''), { n: s.count }) + '</td><td class="pts">' + s.points + '</td></tr>';
    });
    h += '<tr class="sec"><th colspan="3">' + t('terrainsHdr') + '</th></tr>';
    HL.TERRAINS.forEach(function (x) {
      var s = sc.terrains[x];
      h += '<tr><td><span class="sw" style="--c:' + TCOLOR[x] + '"></span> ' + t('terrain_' + x) + '</td><td class="muted">' + s.largest + (s.bonus ? ' <em>' + t('bonus', { n: s.bonus }) + '</em>' : '') + '</td><td class="pts">' + s.points + '</td></tr>';
    });
    h += '<tr class="seedrow"><td>🌱 ' + t('seedsHdr') + '</td><td></td><td class="pts">' + sc.nature + '</td></tr>';
    h += '<tr class="tot"><td>' + t('total') + '</td><td></td><td class="pts">' + sc.total + '</td></tr></tbody></table>';
    return h;
  }
  function renderScore() { $('#score').innerHTML = scoreTable(HL.score(g)); }
  function renderHeader() {
    $('#turn').textContent = t('turn', { n: g.phase === 'end' ? g.maxTurns : g.turn, max: g.maxTurns });
    $('#seeds').innerHTML = '🌱 <b>' + g.nature + '</b> <span class="lbl">' + t('seedsShort') + '</span>';
    $('#seeds').title = t('seeds');
  }
  function applyStaticText() {
    document.documentElement.lang = lang;
    document.title = t('title') + ' · ' + t('subtitle');
    document.querySelectorAll('[data-i18n]').forEach(function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    document.querySelectorAll('[data-i18n-title]').forEach(function (el) { el.title = t(el.getAttribute('data-i18n-title')); el.setAttribute('aria-label', el.title); });
    var lb = $('#btnLang');
    lb.textContent = t('langToggle'); lb.title = t('langToggleTitle');
  }
  function render() {
    renderHeader(); renderMarket(); renderActions(); renderBoard(); renderScore();
    if ($('#rulesDlg').open) fillRules();
    if ($('#finalDlg').open) fillFinal();
  }

  function tableHtml(c) {
    if (c === 'butterfly') return '<p class="tbl-note">' + t('perButterfly') + ' (0–5)</p>';
    var tbl = HL.TABLES[c], head = '<th>' + t('tableBy_' + c) + '</th>', row = '<th>' + t('points') + '</th>';
    for (var n = 1; n < tbl.length; n++) {
      var capped = c !== 'bee' && n === tbl.length - 1;
      head += '<td>' + n + (capped && c !== 'hedgehog' ? '+' : '') + '</td>';
      row += '<td>' + tbl[n] + '</td>';
    }
    if (c === 'hedgehog') { head += '<td>5+</td>'; row += '<td>+8 ' + t('each') + '</td>'; }
    return '<table class="ptable"><tr>' + head + '</tr><tr>' + row + '</tr></table>';
  }
  function fillRules() {
    var h = '<h2>' + t('rulesTitle') + '</h2>' + t('rulesHtml') + '<h3>' + t('creatureRulesTitle') + '</h3><div class="cards">';
    HL.CREATURES.forEach(function (c) {
      h += '<div class="rcard" style="--c:' + CCOLOR[c] + '"><div class="rhead"><span class="big">' + iconHTML(c, 32) + '</span><div><b>' + t('ruleName_' + c) + '</b><br><small>' + t('creature_' + c) + ' · ' +
        HL.TERRAINS.filter(function (x) { return HL.AFFINITY[x].indexOf(c) >= 0; }).map(function (x) { return t('terrain_' + x); }).join(', ') + '</small></div></div><p>' + t('rule_' + c) + '</p>' + tableHtml(c) + '</div>';
    });
    h += '</div><h3>' + t('titlesHdr') + '</h3><ul class="titles">';
    HL.RATINGS.forEach(function (th, i) {
      h += '<li><b>' + (i === 0 ? t('below', { n: HL.RATINGS[1] }) : th + (i === HL.RATINGS.length - 1 ? '+' : '')) + '</b> ' + t('rating_' + i) + '</li>';
    });
    h += '</ul>';
    $('#rulesBody').innerHTML = h;
  }
  function fillFinal() {
    var sc = HL.score(g), ri = HL.ratingIndex(sc.total);
    $('#finalBody').innerHTML = '<div class="final-head"><div class="medal">🏆</div><h2>' + t('finalTitle') + '</h2><p class="big-score">' + t('finalScore', { n: sc.total }) + '</p>' +
      '<p class="rating"><span>' + t('ratingLabel') + ':</span> <b>' + t('rating_' + ri) + '</b></p></div>' + scoreTable(sc) +
      '<div class="btns center"><button class="btn primary" id="btnAgain">' + t('playAgain') + '</button><button class="btn ghost-btn" id="btnCloseFinal">' + t('close') + '</button></div>';
    $('#btnAgain').onclick = function () { $('#finalDlg').close(); startGame(); };
    $('#btnCloseFinal').onclick = function () { $('#finalDlg').close(); };
  }
  function showFinal() { fillFinal(); openDlg($('#finalDlg')); }
  function openDlg(d) { if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', ''); }

  // ---------- toasts ----------
  var toastQ = [], toastBusy = false;
  function flushEvents() {
    while (ui.evIdx < g.events.length) {
      var ev = g.events[ui.evIdx++];
      var p = {};
      for (var k in ev.params) p[k] = k === 'creature' ? cname(ev.params[k]) : ev.params[k];
      if (ev.type === 'noTarget' && !ev.params.creature) continue;
      toastQ.push(t('ev_' + ev.type, p));
    }
    nextToast();
  }
  function nextToast() {
    if (toastBusy || !toastQ.length) return;
    toastBusy = true;
    var el = $('#toast');
    el.innerHTML = toastQ.shift();
    el.classList.add('show');
    setTimeout(function () { el.classList.remove('show'); setTimeout(function () { toastBusy = false; nextToast(); }, 250); }, 2600);
  }

  // ---------- setup ----------
  function startGame() {
    g = HL.newGame();
    resetMode();
    ui.ghost = null; ui.finalShown = false; ui.evIdx = 0;
    render();
    fitView();
    flushEvents();
  }
  function init() {
    $('#defs').innerHTML = defsSVG();
    applyStaticText();
    setupPanZoom();
    $('#market').addEventListener('click', onMarketClick);
    $('#actions').addEventListener('click', onActionClick);
    $('#btnRules').onclick = function () { fillRules(); openDlg($('#rulesDlg')); };
    $('#btnCloseRules').onclick = function () { $('#rulesDlg').close(); };
    $('#btnNew').onclick = function () {
      var started = g && (g.turn > 1 || g.phase !== 'choose') && g.phase !== 'end';
      if (!started || window.confirm(t('confirmNew'))) startGame();
    };
    $('#btnLang').onclick = function () {
      lang = lang === 'da' ? 'en' : 'da';
      saveLang(); applyStaticText(); render();
    };
    $('#zIn').onclick = function () { var r = $('#board').getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, ui.view.s * 1.25); };
    $('#zOut').onclick = function () { var r = $('#board').getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, ui.view.s / 1.25); };
    $('#zFit').onclick = fitView;
    document.querySelectorAll('dialog').forEach(function (d) {
      d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    });
    document.addEventListener('keydown', function (e) {
      if (document.querySelector('dialog[open]')) return;
      var k = e.key.toLowerCase();
      if (k === 'q') rotate(-1);
      else if (k === 'e' || k === 'r') rotate(1);
      else if (k === 'enter') confirmPlace();
      else if (k === 'escape') {
        if (g.phase === 'placeTile') { HL.cancelSelection(g); ui.ghost = null; afterAction(); }
        else if (ui.mode !== 'normal') { resetMode(); render(); }
      }
    });
    var rt;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(fitView, 150); });
    startGame();
  }
  // exposed for headless checks
  window.HavelykkeUI = { get game() { return g; }, get lang() { return lang; }, ui: ui, render: render };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
