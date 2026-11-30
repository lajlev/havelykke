/* Havelykke – browser UI (SVG board, market, panels). Depends on HL (engine.js) and HLi18n (i18n.js). */
(function () {
  'use strict';
  var HL = window.HL, L = window.HLi18n;
  var SIZE = 50, SQ3 = Math.sqrt(3);
  var HEX_ANG = [-30, 30, 90, 150, 210, 270];
  var ART = 'assets/art/';
  var CCOLOR = { bee: '#e2ae22', hedgehog: '#8d6340', frog: '#4f9a4c', butterfly: '#a46cc4', robin: '#d9622f' };
    var LS_KEY = 'havelykke.lang';

  var lang = loadLang();
  var g = null;
  var ui = { mode: 'normal', ghost: null, free: { tile: null, token: null }, wipe: {}, view: { x: 0, y: 0, s: 1 }, evIdx: 0, finalShown: false, dragged: false, sheetCollapsed: false, tokPreview: null };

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

  // ---------- SVG art (gouache images in assets/art/) ----------
  function tokSrc(c) { return ART + 'tok_' + c + '.webp'; }
  function defsSVG() {
    var d = '<defs>';
    // Each bed texture covers one hex (100x100 around the tile centre). Four 90° variants give the board some variety.
    HL.TERRAINS.forEach(function (x) {
      for (var v = 0; v < 4; v++) {
        d += '<pattern id="p-' + x + '-' + v + '" x="-50" y="-50" width="100" height="100" patternUnits="userSpaceOnUse"' +
          (v ? ' patternTransform="rotate(' + v * 90 + ')"' : '') + '>' +
          '<image href="' + ART + 'tex_' + x + '.webp" x="-35" y="-35" width="170" height="170"/></pattern>';
      }
    });
    return d +
      '<radialGradient id="g-sheen" cx="35%" cy="25%" r="80%"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#3a2a14" stop-opacity=".18"/></radialGradient>' +
      '<filter id="f-shadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="2" stdDeviation="1.8" flood-color="#2e2414" flood-opacity=".3"/></filter>' +
      '<filter id="f-lift" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="1.2" stdDeviation="1" flood-color="#2e2414" flood-opacity=".35"/></filter>' +
      '</defs>';
  }
  function variant(tile) { var n = 0, s = String(tile.id); for (var i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) | 0; return Math.abs(n) % 4; }
  function iconHTML(c, px) {
    return '<img class="ico" src="' + tokSrc(c) + '" width="' + px + '" height="' + px + '" alt="">';
  }
  function seedIcon(px) { return '<img class="ico" src="' + ART + 'icon_seed.webp" width="' + (px || 18) + '" height="' + (px || 18) + '" alt="">'; }
  function emo(c, x, y, fs) {
    return '<image class="emo" href="' + tokSrc(c) + '" x="' + (x - fs / 2).toFixed(1) + '" y="' + (y - fs / 2).toFixed(1) + '" width="' + fs + '" height="' + fs + '"/>';
  }
  function allowedSVG(tile) {
    var n = tile.creatures.length;
    var pos = n === 1 ? [[0, 0]] : n === 2 ? [[-15, 0], [15, 0]] : [[-15, -8], [15, -8], [0, 15]];
    var r = n === 1 ? 17 : n === 2 ? 14 : 13;
    var s = '';
    if (tile.keystone) {
      var c = tile.creatures[0];
      s += '<circle r="22" fill="none" stroke="#f6cf5a" stroke-width="3" stroke-dasharray="4 3"/>';
      s += '<g data-rule="' + c + '"><circle r="18" fill="#fffaf0" fill-opacity=".95" stroke="' + CCOLOR[c] + '" stroke-width="2.5" filter="url(#f-lift)"/>' + emo(c, 0, 0, 30) + '</g>';
      s += '<circle cx="21" cy="-21" r="12" fill="#fffaf0" stroke="#e07a8a" stroke-width="2" filter="url(#f-lift)"/>' +
        '<image class="emo" href="' + ART + 'icon_heart.webp" x="11" y="-31" width="20" height="20"/>';
      return s;
    }
    tile.creatures.forEach(function (c, i) {
      s += '<g data-rule="' + c + '"><circle cx="' + pos[i][0] + '" cy="' + pos[i][1] + '" r="' + r + '" fill="#fffaf0" fill-opacity=".93" stroke="' + CCOLOR[c] + '" stroke-width="2" filter="url(#f-lift)"/>' +
        emo(c, pos[i][0], pos[i][1], Math.round(r * 1.75)) + '</g>';
    });
    return s;
  }
  function tokenDisc(c, r) {
    r = r || 21;
    return '<g data-rule="' + c + '"><g filter="url(#f-shadow)"><circle r="' + r + '" fill="#fffaf0" stroke="' + CCOLOR[c] + '" stroke-width="' + (r / 6).toFixed(1) + '"/></g>' +
      emo(c, 0, 0, Math.round(r * 1.6)) + '</g>';
  }
  function tileSVG(tile, rot, token) {
    var s = SIZE - 1.5, out = '', v = '-' + variant(tile) + ')';
    if (tile.terrains.length === 1) {
      out += '<polygon points="' + poly(HEX_ANG, s) + '" fill="url(#p-' + tile.terrains[0] + v + '"/>';
    } else {
      var b = -60 * rot;
      out += '<polygon points="' + poly([b + 30, b - 30, b - 90, b - 150], s) + '" fill="url(#p-' + tile.terrains[0] + v + '"/>';
      out += '<polygon points="' + poly([b - 150, b - 210, b - 270, b + 30], s) + '" fill="url(#p-' + tile.terrains[1] + v + '"/>';
      var p1 = pt(b + 30, s), p2 = pt(b - 150, s);
      out += '<line x1="' + p1[0].toFixed(1) + '" y1="' + p1[1].toFixed(1) + '" x2="' + p2[0].toFixed(1) + '" y2="' + p2[1].toFixed(1) +
        '" stroke="#fbf5e3" stroke-width="3" stroke-dasharray="0.5 5.5" stroke-linecap="round"/>';
    }
    out += '<polygon points="' + poly(HEX_ANG, s) + '" fill="url(#g-sheen)" stroke="#4a3b27" stroke-opacity=".45" stroke-width="1.8" stroke-linejoin="round"/>';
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
    return '<svg viewBox="-26 -26 52 52" class="mtok">' + tokenDisc(c, 21) + '</svg>';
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
      var prev = '';
      HL.validTokenTargets(g.board, g.held.token).forEach(function (k) {
        var p = hexToPixel(k), tr = ' transform="translate(' + p[0].toFixed(1) + ',' + p[1].toFixed(1) + ')"';
        if (ui.tokPreview === k) {
          // first tap: semi-transparent preview token; a second tap on the same tile confirms
          var lbl = t('tapAgain'), w = Math.round(lbl.length * 6.4 + 18);
          prev = '<g class="target previewing" data-act="token" data-k="' + k + '"' + tr + '>' +
            '<polygon points="' + poly(HEX_ANG, SIZE - 3) + '"/><g class="tok-preview">' + tokenDisc(g.held.token, 23) + '</g>' +
            '<g class="tap-pill" transform="translate(0,' + (SIZE - 4) + ')"><rect x="' + (-w / 2) + '" y="-11" width="' + w + '" height="22" rx="11"/>' +
            '<text text-anchor="middle" dominant-baseline="central" y="0.5">' + esc(lbl) + '</text></g>' + deltaBadge() + '</g>';
          return;
        }
        h += '<g class="target" data-act="token" data-k="' + k + '"' + tr + '>' +
          '<polygon points="' + poly(HEX_ANG, SIZE - 3) + '"/><circle r="27"/></g>';
      });
      h += prev;
    }
    svg.innerHTML = h + '</g>';
    applyView();
  }
  function applyView() {
    var vp = document.getElementById('vp');
    if (vp) vp.setAttribute('transform', 'translate(' + ui.view.x.toFixed(1) + ',' + ui.view.y.toFixed(1) + ') scale(' + ui.view.s.toFixed(3) + ')');
  }
  function fitView(animate) {
    var svg = $('#board'), r = svg.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var keys = Object.keys(g.board).concat(HL.validTilePositions(g.board));
    var minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
    keys.forEach(function (k) { var p = hexToPixel(k); minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); });
    var bw = maxx - minx + SIZE * 2.2, bh = maxy - miny + SIZE * 2.4;
    var s = Math.max(0.3, Math.min(1.25, r.width / bw, r.height / bh));
    var to = { s: s, x: r.width / 2 - (minx + maxx) / 2 * s, y: r.height / 2 - (miny + maxy) / 2 * s };
    cancelAnimationFrame(ui.tween || 0); ui.tween = 0;
    if (animate !== true || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { ui.view.s = to.s; ui.view.x = to.x; ui.view.y = to.y; applyView(); return; }
    // gentle glide to the new fit when the layout changes size (nursery shown/hidden)
    var from = { s: ui.view.s, x: ui.view.x, y: ui.view.y }, t0 = performance.now(), D = 320;
    (function step(now) {
      var k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3);
      ui.view.s = from.s + (to.s - from.s) * e; ui.view.x = from.x + (to.x - from.x) * e; ui.view.y = from.y + (to.y - from.y) * e;
      applyView();
      ui.tween = k < 1 ? requestAnimationFrame(step) : 0;
    })(t0);
  }
  function zoomAt(cx, cy, ns) {
    ns = Math.max(0.25, Math.min(2.5, ns));
    cancelAnimationFrame(ui.tween || 0); ui.tween = 0;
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
      cancelAnimationFrame(ui.tween || 0); ui.tween = 0;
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
      if (!el) { if (ui.tokPreview) { ui.tokPreview = null; render(); } return; }
      var act = el.getAttribute('data-act'), k = el.getAttribute('data-k');
      if (act === 'spot') { ui.ghost = { k: k, rot: ui.ghost ? ui.ghost.rot : 0 }; render(); }
      else if (act === 'ghost') { rotate(1); }
      else if (act === 'token') {
        if (ui.tokPreview === k) confirmPlace();
        else { ui.tokPreview = k; render(); }
      }
    });
  }

  // ---------- actions ----------
  function rotate(d) { if (ui.ghost) { ui.ghost.rot = (ui.ghost.rot + d + 6) % 6; render(); } }
  // General confirm (✓ button, Enter, second tap): plants the ghost tile, or places the previewed token.
  function confirmPlace() {
    if (g.phase === 'placeTile' && ui.ghost && HL.placeTile(g, ui.ghost.k, ui.ghost.rot)) { ui.ghost = null; afterAction(); }
    else if (g.phase === 'placeToken' && ui.tokPreview) {
      var k = ui.tokPreview; ui.tokPreview = null;
      HL.placeToken(g, k); afterAction();
    }
  }
  function resetMode() { ui.mode = 'normal'; ui.free = { tile: null, token: null }; ui.wipe = {}; }
  function afterAction() {
    if (g.phase !== 'placeTile') ui.ghost = null;
    if (g.phase !== 'placeToken') ui.tokPreview = null;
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
  function btn(action, label, cls, disabled, title) {
    return '<button class="btn ' + (cls || '') + '" data-action="' + action + '"' + (title ? ' title="' + esc(title) + '" aria-label="' + esc(title) + '"' : '') + (disabled ? ' disabled' : '') + '>' + label + '</button>';
  }
  // The "in hand" panel floats on the board while placing (no instruction text, just pieces and buttons).
  // While choosing, the seed-packet actions sit in the nursery header instead.
  function renderActions() {
    var h = '', chooseH = '', modeHint = '';
    if (g.phase === 'choose') {
      if (ui.mode === 'free') {
        modeHint = ui.free.tile == null ? t('hintFreeTile') : t('hintFreeToken');
        chooseH += btn('cancelMode', t('cancel'), 'ghost-btn');
      } else if (ui.mode === 'wipe') {
        modeHint = t('hintWipe');
        chooseH += btn('confirmWipe', t('confirm'), 'primary', !Object.keys(ui.wipe).length) + btn('cancelMode', t('cancel'), 'ghost-btn');
      } else {
        var three = HL.threeOfAKind(g);
        if (three) chooseH += btn('three', '🌀 ' + t('wipeThree'), 'warn');
        chooseH += btn('free', seedIcon(20) + ' ' + t('natureFree'), 'seed', g.nature < 1) + btn('wipe', seedIcon(20) + ' ' + t('natureWipe'), 'seed', g.nature < 1);
      }
    } else if (g.phase === 'placeTile') {
      h += btn('rotL', '⟲', 'icon', !ui.ghost, t('rotL')) + btn('rotR', '⟳', 'icon', !ui.ghost, t('rotR')) +
        btn('place', t('place'), 'primary', !ui.ghost) + btn('undo', t('undo'), 'ghost-btn');
    } else if (g.phase === 'placeToken') {
      var c = g.held.token;
      if (!c) h += btn('discard', t('continueBtn'), 'primary');
      else if (!HL.validTokenTargets(g.board, c).length) h += btn('discard', t('discardToken'), 'primary', false, t('hintNoTarget', { creature: t('creature_' + c) }));
      else h += btn('place', t('confirmTok'), 'primary', !ui.tokPreview) + btn('discard', t('discardToken'), 'ghost-btn');
    } else {
      h += btn('final', t('score'), 'primary');
    }
    var held = '';
    if (g.held) {
      var hc = g.held.token;
      held = '<div class="held">' + (g.phase === 'placeTile' ? miniTile(g.held.tile, ui.ghost ? ui.ghost.rot : 0) : '') +
        (hc ? '<span class="tokwrap"><span class="tokfocus" tabindex="0" data-rule="' + hc + '" aria-label="' + esc(t('held') + ': ' + t('creature_' + hc)) + '">' + miniToken(hc) + '</span>' + infoBtn(hc) + '</span>' : miniToken(null)) + '</div>';
    }
    var zp = $('#zPlace');
    var tokPhase = g.phase === 'placeToken' && g.held && g.held.token && HL.validTokenTargets(g.board, g.held.token).length;
    zp.hidden = !(g.phase === 'placeTile' || tokPhase);
    zp.disabled = g.phase === 'placeTile' ? !ui.ghost : !ui.tokPreview;
    zp.title = t(g.phase === 'placeToken' ? 'confirm' : 'place'); zp.setAttribute('aria-label', zp.title);
    $('#actions').innerHTML = g.phase === 'choose' ? '' : held + '<div class="btns">' + h + '</div>';
    $('#actions').setAttribute('aria-label', t('held'));
    $('#sheetActions').innerHTML = g.phase === 'choose' ? (modeHint ? '<p class="mode-hint">' + modeHint + '</p>' : '') + '<div class="btns">' + chooseH + '</div>' : '';
  }
  function renderMarket() {
    var m = g.market, active = g.phase === 'choose';
    var h = '<div class="stack" title="' + esc(t('tilesLeft', { n: g.deck.length })) + '"><svg viewBox="-30 -40 60 80" class="stack-art">' +
      [12, 6, 0].map(function (o) { return '<polygon transform="translate(0,' + (o - 4) + ')" points="' + poly(HEX_ANG, 24) + '" fill="#d8c7a0" stroke="#7d6a48" stroke-width="1.5"/>'; }).join('') +
      '</svg><b>' + g.deck.length + '</b></div>';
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
        '<span class="tokwrap"><button class="mtoken' + (tokSel ? ' sel' : '') + (ui.mode === 'wipe' ? ' wipe' : '') + '" data-act="mtoken" data-i="' + i + '"' + (m.tokens[i] ? ' data-rule="' + m.tokens[i] + '"' : '') + ' aria-label="' + esc(tokLbl) + '"' + (active ? '' : ' disabled') + '>' + miniToken(m.tokens[i]) + '</button>' +
        (m.tokens[i] ? infoBtn(m.tokens[i]) : '') + '</span>' +
        '</div>';
    }
    $('#market').innerHTML = h;
    $('#deckCount').textContent = t('tilesLeft', { n: g.deck.length });
    var tg = $('#nurseryToggle');
    tg.setAttribute('aria-expanded', String(!ui.sheetCollapsed));
    tg.title = t(ui.sheetCollapsed ? 'expand' : 'collapse');
  }
  // While choosing, the nursery sits under the board (a collapsible sheet on phones). Once a pair is
  // picked it is hidden until the next choosing phase, so the garden gets the room.
  function isPhone() { return window.matchMedia('(max-width: 900px)').matches; }
  function applyLayout() {
    var choosing = !!g && g.phase === 'choose', b = document.body;
    var was = b.classList.contains('choosing'), wasCol = b.classList.contains('sheet-collapsed');
    b.classList.toggle('choosing', choosing);
    b.classList.toggle('placing', !!g && (g.phase === 'placeTile' || g.phase === 'placeToken'));
    b.classList.toggle('ended', !!g && g.phase === 'end');
    b.classList.toggle('sheet-collapsed', choosing && isPhone() && !!ui.sheetCollapsed);
    if (was !== choosing || wasCol !== b.classList.contains('sheet-collapsed')) requestAnimationFrame(function () { fitView(true); });
  }
  function vbadge(c, v) { return '<span class="vbadge" style="--c:' + CCOLOR[c] + '" title="' + esc(t('variantLbl', { v: v })) + '">' + v + '</span>'; }
  function vname(c, v) { return t('v_' + c + '_' + v + '_name'); }
  // Score: just icon, name and points.
  function scoreTable(sc) {
    var vs = sc.variants || HL.defaultVariants();
    var h = '<table class="score"><tbody><tr class="sec"><th colspan="2">' + t('creaturesHdr') + '</th></tr>';
    HL.CREATURES.forEach(function (c) {
      h += '<tr><td><span class="dot" style="--c:' + CCOLOR[c] + '">' + iconHTML(c, 22) + '</span> ' + vname(c, vs[c]) + ' ' + vbadge(c, vs[c]) + '</td><td class="pts">' + sc.creatures[c].points + '</td></tr>';
    });
    h += '<tr class="sec"><th colspan="2">' + t('terrainsHdr') + '</th></tr>';
    HL.TERRAINS.forEach(function (x) {
      h += '<tr><td><span class="sw" style="background-image:url(' + ART + 'tex_' + x + '.webp)"></span> ' + t('terrain_' + x) + '</td><td class="pts">' + sc.terrains[x].points + '</td></tr>';
    });
    h += '<tr class="seedrow"><td>' + seedIcon(20) + ' ' + t('seedsHdr') + '</td><td class="pts">' + sc.nature + '</td></tr>';
    h += '<tr class="tot"><td>' + t('total') + '</td><td class="pts">' + sc.total + '</td></tr></tbody></table>';
    return h;
  }
  function renderScore() {
    var sc = HL.score(g); ui.lastScore = sc;
    ui.preview = g.phase === 'placeToken' && ui.tokPreview && g.held && g.held.token ? { c: g.held.token, k: ui.tokPreview, d: previewDelta(ui.tokPreview, g.held.token) } : null;
    $('#score').innerHTML = scoreTable(sc);
  }
  var TURN_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#f6cf5a" stroke="#7d6a48" stroke-width="2"/><path d="M12 7v5l3.5 2.2" stroke="#2f4a32" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>';
  function renderHud() {
    var n = g.phase === 'end' ? g.maxTurns : g.turn;
    $('#hudTurn').innerHTML = TURN_SVG + '<b>' + n + '</b><small>/' + g.maxTurns + '</small>';
    $('#hudTurn').title = t('turn', { n: n, max: g.maxTurns });
    $('#hudSeeds').innerHTML = seedIcon(22) + '<b>' + g.nature + '</b>';
    $('#hudSeeds').title = t('seeds') + ': ' + g.nature;
    $('#dTurn').textContent = t('turn', { n: n, max: g.maxTurns });
    $('#dSeeds').innerHTML = seedIcon(20) + ' <b>' + g.nature + '</b> ' + t('seedsShort');
  }
  function applyStaticText() {
    document.documentElement.lang = lang;
    document.title = t('title') + ' · ' + t('subtitle');
    document.querySelectorAll('[data-i18n]').forEach(function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    document.querySelectorAll('[data-i18n-title]').forEach(function (el) { el.title = t(el.getAttribute('data-i18n-title')); el.setAttribute('aria-label', el.title); });
    var lb = $('#btnLang');
    lb.textContent = (lang === 'da' ? 'English' : 'Dansk'); lb.title = t('langToggleTitle');
  }
  function render() {
    renderHud(); renderMarket(); renderActions(); renderScore(); renderBoard(); applyLayout();
    if (ui.pop && ui.popAnchor && !ui.popAnchor.isConnected) hidePop();
    if ($('#rulesDlg').open) fillRules();
    if ($('#finalDlg').open) fillFinal();
    if ($('#startDlg').open) fillStart();
  }

  // ---------- variant point tables & small diagrams ----------
  // tiny hex cluster (axial cells), used for the bee shape and ring variants
  function clusterSVG(cells, centre) {
    var r = 6.5, pts = cells.map(function (c) { return [r * SQ3 * (c[0] + c[1] / 2), r * 1.5 * c[1]]; });
    var all = pts.concat(centre ? [[r * SQ3 * (centre[0] + centre[1] / 2), r * 1.5 * centre[1]]] : []);
    var xs = all.map(function (p) { return p[0]; }), ys = all.map(function (p) { return p[1]; });
    var x0 = Math.min.apply(null, xs) - r, y0 = Math.min.apply(null, ys) - r, w = Math.max.apply(null, xs) - x0 + r, h = Math.max.apply(null, ys) - y0 + r;
    var s = '<svg class="cluster" viewBox="' + [x0, y0, w, h].map(function (v) { return v.toFixed(1); }).join(' ') + '" width="' + Math.round(w * 1.5) + '" height="' + Math.round(h * 1.5) + '" aria-hidden="true">';
    if (centre) s += '<polygon points="' + poly(HEX_ANG, r - 0.6).split(' ').map(function (p) { var q = p.split(','); return (+q[0] + all[all.length - 1][0]).toFixed(1) + ',' + (+q[1] + all[all.length - 1][1]).toFixed(1); }).join(' ') + '" fill="none" stroke="#a9976f" stroke-width=".9" stroke-dasharray="1.6 1.4"/>';
    pts.forEach(function (p) {
      s += '<polygon points="' + poly(HEX_ANG, r - 0.6).split(' ').map(function (q) { var a = q.split(','); return (+a[0] + p[0]).toFixed(1) + ',' + (+a[1] + p[1]).toFixed(1); }).join(' ') + '" fill="#f2c443" stroke="#8a6a1c" stroke-width=".9"/>';
    });
    return s + '</svg>';
  }
  var BEE_SHAPES = [null, [[0, 0]], [[0, 0], [1, 0]], [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [0, 1], [1, 1]]];
  var CAPPED = { 'bee.C': 1, 'frog.A': 1, 'frog.B': 1, 'robin.A': 1, 'robin.B': 1 };
  function chip(label, pts, cls) { return '<span class="chip' + (cls ? ' ' + cls : '') + '"><i>' + label + '</i><b>' + pts + '</b></span>'; }
  function variantTable(c, v) {
    var V = HL.VARIANTS[c][v], by = t('v_' + c + '_' + v + '_by'), chips = '', n;
    var note = c === 'butterfly' ? ' · ' + t(v === 'D' ? 'perPair' : 'perBtf') : '';
    if ((c === 'frog' && v === 'D') || (c === 'robin' && v === 'C')) return '<p class="tbl-note">' + by + '</p>';
    if (c === 'hedgehog' && v === 'B') chips = chip(clusterSVG([[0, 0], [1, 0], [2, 0]]), V.each);
    else if (c === 'bee' && v === 'B') for (n = 1; n <= 4; n++) chips += chip(clusterSVG(BEE_SHAPES[n]), V.table[n], 'shape');
    else if (c === 'bee' && v === 'D') {
      var ring = HL.DIRS.map(function (d) { return [d[0], d[1]]; });
      for (n = 1; n <= 6; n++) chips += chip(clusterSVG(ring.slice(0, n), [0, 0]), V.table[n], 'shape');
    } else {
      var T = V.table, from = 1;
      while (from < T.length - 1 && !T[from]) from++;
      for (n = from; n < T.length; n++) chips += chip(n + (CAPPED[c + '.' + v] && n === T.length - 1 ? '+' : ''), T[n]);
      if (c === 'hedgehog' && v === 'A') chips += chip('5+', '+' + V.extra + ' ' + t('each'), 'wide');
      if (c === 'hedgehog' && v === 'C') chips += chip('1+2+3', '+' + V.setBonus, 'wide');
    }
    return '<div class="ptable"><div class="pt-lbl"><span>' + by + note + '</span><span>' + t('points') + '</span></div><div class="chips">' + chips + '</div></div>';
  }
  function ruleCard(c) {
    var v = g.variants[c];
    return '<div class="scard" style="--c:' + CCOLOR[c] + '"><div class="scard-head"><span class="big">' + iconHTML(c, 46) + '</span><div><b>' + vname(c, v) + '</b> ' + vbadge(c, v) +
      '<br><small>' + t('creature_' + c) + '</small></div></div><p>' + t('v_' + c + '_' + v + '_rule') + '</p>' + variantTable(c, v) + '</div>';
  }
  // ---- rule popover next to a hovered/focused token, or opened from the ⓘ button on touch screens ----
  var popTimer = 0;
  function showPop(c, anchor, mode) {
    clearTimeout(popTimer);
    var pop = $('#rulePop');
    ui.pop = c; ui.popAnchor = anchor; ui.popMode = mode;
    pop.innerHTML = ruleCard(c);
    pop.classList.toggle('tap', mode === 'tap');
    pop.setAttribute('role', mode === 'tap' ? 'dialog' : 'tooltip');
    pop.setAttribute('aria-label', vname(c, g.variants[c]));
    pop.hidden = false;
    placePop(anchor);
    if (anchor.getAttribute('data-info') != null) anchor.setAttribute('aria-expanded', 'true');
  }
  function hidePop() {
    clearTimeout(popTimer);
    if (ui.popAnchor && ui.popAnchor.getAttribute('data-info') != null) ui.popAnchor.setAttribute('aria-expanded', 'false');
    ui.pop = null; ui.popAnchor = null; ui.popMode = null;
    $('#rulePop').hidden = true;
  }
  // beside the token if there is room, otherwise above/below it; always inside the viewport
  function placePop(anchor) {
    var pop = $('#rulePop'), r = anchor.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight, m = 10;
    var pw = pop.offsetWidth, ph = pop.offsetHeight, x, y;
    if (r.right + m + pw <= W - 8) x = r.right + m;
    else if (r.left - m - pw >= 8) x = r.left - m - pw;
    if (x != null) y = r.top + r.height / 2 - ph / 2;
    else {
      x = r.left + r.width / 2 - pw / 2;
      y = r.top - m - ph >= 8 ? r.top - m - ph : r.bottom + m;
    }
    pop.style.left = Math.round(Math.max(8, Math.min(x, W - pw - 8))) + 'px';
    pop.style.top = Math.round(Math.max(8, Math.min(y, H - ph - 8))) + 'px';
  }
  function infoBtn(c) {
    return '<button type="button" class="info-btn" data-info="' + c + '" aria-expanded="false" aria-label="' + esc(t('infoBtn', { creature: t('creature_' + c) })) + '">i</button>';
  }
  // Points this creature would gain or lose if the previewed token were placed (creature score only).
  function previewDelta(k, c) {
    var b2 = Object.assign({}, g.board), v = g.variants[c];
    b2[k] = Object.assign({}, g.board[k], { token: c });
    var sc = { hedgehog: HL.scoreHedgehog, bee: HL.scoreBee, frog: HL.scoreFrog, robin: HL.scoreRobin, butterfly: HL.scoreButterfly }[c];
    return sc(b2, v).points - sc(g.board, v).points;
  }
  // Start-of-game overlay: this game's five creature rules.
  function fillStart() {
    var fresh = g.turn === 1 && g.phase === 'choose' && !ui.startSeen;
    var h = '<div class="start-head"><img class="start-art" src="' + ART + 'title.webp" width="720" height="252" alt=""><h2>' + t('gameRules') + '</h2><p>' + t('startIntro') + '</p></div><div class="start-cards">';
    HL.CREATURES.forEach(function (c) { h += ruleCard(c); });
    h += '</div><div class="btns center"><button class="btn primary big-btn" id="btnStart">' + t(fresh ? 'startGame' : 'continueBtn') + '</button></div>';
    $('#startBody').innerHTML = h;
    $('#btnStart').onclick = function () { ui.startSeen = true; $('#startDlg').close(); };
  }
  function showStart() {
    fillStart(); openDlg($('#startDlg'));
    var b = $('#btnStart'); if (b) b.focus({ preventScroll: true });
    $('#startDlg').scrollTop = 0;
  }
  function fillRules() {
    var h = '<h2>' + t('rulesTitle') + '</h2>' + t('rulesHtml') + '<h3>' + t('creatureRulesTitle') + '</h3><p class="small">' + t('allVariants') + '</p><div class="cards">';
    HL.CREATURES.forEach(function (c) {
      var active = g.variants[c];
      h += '<div class="rcard" style="--c:' + CCOLOR[c] + '"><div class="rhead"><span class="big">' + iconHTML(c, 44) + '</span><div><b>' + t('creature_' + c) + '</b><br><small>' +
        HL.TERRAINS.filter(function (x) { return HL.AFFINITY[x].indexOf(c) >= 0; }).map(function (x) { return t('terrain_' + x); }).join(', ') + '</small></div></div>';
      HL.LETTERS.forEach(function (v) {
        h += '<div class="variant' + (v === active ? ' active' : '') + '"><div class="vhead">' + vbadge(c, v) + ' <b>' + vname(c, v) + '</b>' + (v === active ? ' <span class="thisgame">' + t('thisGame') + '</span>' : '') + '</div>' +
          '<p>' + t('v_' + c + '_' + v + '_rule') + '</p>' + variantTable(c, v) + '</div>';
      });
      h += '</div>';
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
    hidePop();
    ui.ghost = null; ui.tokPreview = null; ui.finalShown = false; ui.evIdx = 0; ui.startSeen = false;
    render();
    fitView();
    flushEvents();
    showStart();
  }
  function deltaBadge() {
    if (!ui.preview) return '';
    var d = ui.preview.d, txt = (d > 0 ? '+' : '') + d, col = d > 0 ? '#4f8a3a' : d < 0 ? '#b5452c' : '#7d6a48';
    return '<g class="delta" transform="translate(24,-26)"><title>' + esc(t('placeGain', { n: txt, creature: t('creature_' + ui.preview.c) })) + '</title>' +
      '<circle r="14" fill="' + col + '" stroke="#fff8e6" stroke-width="2.5"/><text text-anchor="middle" dominant-baseline="central" y="0.5">' + txt + '</text></g>';
  }
  function openDrawer() { renderScore(); renderHud(); openDlg($('#drawer')); }
  function init() {
    $('#defs').innerHTML = defsSVG();
    applyStaticText();
    setupPanZoom();
    $('#market').addEventListener('click', onMarketClick);
    $('#actions').addEventListener('click', onActionClick);
    $('#sheetActions').addEventListener('click', onActionClick);
    $('#nurseryToggle').onclick = function () {
      if (!isPhone() || g.phase !== 'choose') return; // only the phone sheet collapses
      ui.sheetCollapsed = !ui.sheetCollapsed; renderMarket(); applyLayout();
    };
    $('#btnMenu').onclick = openDrawer;
    // Desktop: hovering (or focusing) any creature token shows its rule after a short delay.
    var canHover = window.matchMedia('(hover: hover)');
    document.addEventListener('pointerover', function (e) {
      if (e.pointerType !== 'mouse' || !canHover.matches || ui.popMode === 'tap') return;
      var el = e.target.closest && e.target.closest('[data-rule]');
      if (!el) return;
      if (ui.popAnchor === el) { clearTimeout(popTimer); return; }
      clearTimeout(popTimer);
      popTimer = setTimeout(function () { if (el.isConnected) showPop(el.getAttribute('data-rule'), el, 'hover'); }, 150);
    });
    document.addEventListener('pointerout', function (e) {
      if (e.pointerType !== 'mouse') return;
      var el = e.target.closest && e.target.closest('[data-rule]');
      if (!el || (e.relatedTarget && el.contains(e.relatedTarget))) return;
      clearTimeout(popTimer);
      if (ui.popMode === 'hover') hidePop();
    });
    document.addEventListener('focusin', function (e) {
      var el = e.target.closest && e.target.closest('[data-rule]');
      if (el && ui.popMode !== 'tap') showPop(el.getAttribute('data-rule'), el, 'focus');
    });
    document.addEventListener('focusout', function (e) {
      if (ui.popMode === 'focus' && e.target.closest && e.target.closest('[data-rule]')) hidePop();
    });
    // Touch: the ⓘ button opens/closes the rule and never selects the pair (handled before #market sees the click).
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-info]');
      if (!b) return;
      e.stopPropagation(); e.preventDefault();
      if (ui.pop && ui.popAnchor === b) hidePop(); else showPop(b.getAttribute('data-info'), b, 'tap');
    }, true);
    document.addEventListener('pointerdown', function (e) {
      if (ui.popMode === 'tap' && !e.target.closest('#rulePop') && !e.target.closest('[data-info]')) hidePop();
    });
    window.addEventListener('resize', function () { if (ui.pop && ui.popAnchor) placePop(ui.popAnchor); });
    $('#btnCloseMenu').onclick = function () { $('#drawer').close(); };
    $('#btnGameRules').onclick = function () { $('#drawer').close(); showStart(); };
    $('#btnRules').onclick = function () { $('#drawer').close(); fillRules(); openDlg($('#rulesDlg')); };
    $('#btnCloseRules').onclick = function () { $('#rulesDlg').close(); };
    $('#btnNew').onclick = function () {
      var started = g && (g.turn > 1 || g.phase !== 'choose') && g.phase !== 'end';
      if (!started || window.confirm(t('confirmNew'))) { $('#drawer').close(); startGame(); }
    };
    $('#btnLang').onclick = function () {
      lang = lang === 'da' ? 'en' : 'da';
      saveLang(); applyStaticText(); render();
    };
    $('#zIn').onclick = function () { var r = $('#board').getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, ui.view.s * 1.25); };
    $('#zOut').onclick = function () { var r = $('#board').getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, ui.view.s / 1.25); };
    $('#zFit').onclick = function () { fitView(true); };
    $('#zPlace').onclick = confirmPlace;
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
        if (ui.pop) hidePop();
        else if (ui.tokPreview) { ui.tokPreview = null; render(); }
        else if (g.phase === 'placeTile') { HL.cancelSelection(g); ui.ghost = null; afterAction(); }
        else if (ui.mode !== 'normal') { resetMode(); render(); }
      }
    });
    var rt;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { applyLayout(); fitView(); }, 150); });
    startGame();
  }
  // exposed for headless checks
  window.HavelykkeUI = { get game() { return g; }, get lang() { return lang; }, ui: ui, render: render };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
