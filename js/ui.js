/* Havelykke – browser UI (SVG board, market, panels). Depends on HL (engine.js) and HLi18n (i18n.js). */
(function () {
  'use strict';
  var HL = window.HL, L = window.HLi18n, CL = window.HLChangelog;
  var SIZE = 50, SQ3 = Math.sqrt(3);
  var HEX_ANG = [-30, 30, 90, 150, 210, 270];
  // Visual skins: only art, colours (CSS [data-theme-skin]) and words change. The engine knows nothing about them.
  var THEMES = { garden: { art: 'assets/art/' }, xmas: { art: 'assets/art/xmas/' } };
  var SKIN_KEY = 'havelykke.skin';
  var skin = loadSkin();
  var ART = THEMES[skin].art;
  var CCOLOR = { bee: '#e2ae22', hedgehog: '#8d6340', frog: '#4f9a4c', butterfly: '#a46cc4', robin: '#d9622f' };
    var LS_KEY = 'havelykke.lang';

  var lang = loadLang();
  var g = null;
  var ui = { mode: 'normal', ghost: null, free: { tile: null, token: null }, wipe: {}, view: { x: 0, y: 0, s: 1 }, evIdx: 0, finalShown: false, dragged: false, sheetCollapsed: false, tokPreview: null };

  function $(s) { return document.querySelector(s); }
  function t(k, p) {
    var s = L.translate(lang, k, p, skin === 'garden' ? null : skin);
    // icons embedded in texts follow the skin (paths that already point into a skin folder are left alone)
    return skin === 'garden' ? s : s.replace(/assets\/art\/(?![a-z]+\/)/g, ART);
  }
  function loadSkin() {
    try { var v = localStorage.getItem(SKIN_KEY); if (v && THEMES[v]) return v; } catch (e) { /* storage blocked */ }
    return seasonalSkin(new Date());
  }
  // Default theme when the player hasn't picked one: Christmas from 15 Nov to 31 Dec.
  function seasonalSkin(d) {
    var m = d.getMonth(), day = d.getDate();
    return (m === 11 || (m === 10 && day >= 15)) && THEMES.xmas ? 'xmas' : 'garden';
  }
  function saveSkin() { try { localStorage.setItem(SKIN_KEY, skin); } catch (e) { /* storage blocked */ } touchSettings(); }
  function skinToggle() {
    return '<div class="skin-toggle" role="radiogroup" aria-label="' + esc(t('skinLabel')) + '">' +
      ['garden', 'xmas'].map(function (k) {
        return '<button type="button" role="radio" aria-checked="' + (skin === k) + '" data-skin="' + k + '"><img src="' + THEMES[k].art + 'icon_' + (k === 'xmas' ? 'heart' : 'seed') + '.webp" width="20" height="20" alt=""> ' + esc(t(k === 'xmas' ? 'skinXmas' : 'skinGarden')) + '</button>';
      }).join('') + '</div>';
  }
  // Switch the look and words without restarting the game.
  function setSkin(k) {
    if (!THEMES[k] || k === skin) return;
    skin = k; ART = THEMES[k].art; saveSkin(); applySkin();
    if (g) render();
  }
  function applySkin() {
    document.documentElement.setAttribute('data-theme-skin', skin);
    $('#defs').innerHTML = defsSVG();
    var fav = document.querySelector('link[rel="icon"]'); if (fav) fav.href = ART + 'icon_seed.webp';
    document.querySelectorAll('[data-art]').forEach(function (el) { el.src = ART + el.getAttribute('data-art'); });
    $('#skinDrawer').innerHTML = skinToggle();
    applyStaticText();
  }
  function loadLang() {
    try { var v = localStorage.getItem(LS_KEY); if (v && L.I18N[v]) return v; } catch (e) { /* storage blocked */ }
    return L.DEFAULT_LANG;
  }
  function saveLang() { try { localStorage.setItem(LS_KEY, lang); } catch (e) { /* storage blocked */ } if (typeof touchSettings === 'function') touchSettings(); }
  function cname(c) { return c ? iconHTML(c, 16) + ' ' + t('creature_' + c) : ''; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ---------- geometry ----------
  function hexToPixel(k) { var p = HL.parseKey(k); return [SIZE * SQ3 * (p[0] + p[1] / 2), SIZE * 1.5 * p[1]]; }
  function pt(a, s) { var r = a * Math.PI / 180; return [s * Math.cos(r), s * Math.sin(r)]; }
  function poly(angles, s) { return angles.map(function (a) { var p = pt(a, s); return p[0].toFixed(2) + ',' + p[1].toFixed(2); }).join(' '); }

  // ---------- SVG art (gouache images in assets/art/) ----------
  function tokSrc(c) { return ART + 'tok_' + c + '.webp'; }
  // ---------- calm terrain tiles: one clear colour per terrain + a faint same-colour motif + gouache grain ----------
  // Colours are spread in hue AND value (dark → light) so terrains read at a glance, even in grayscale.
  var TILE_STYLE = {
    garden: {
      veg: { fill: '#6e4529', ink: '#5b3820', motif: 'furrows' },      // warm soil brown
      orchard: { fill: '#44913f', ink: '#3a7f36', motif: 'apples' },   // rich green
      pond: { fill: '#4b9bcf', ink: '#6db1dc', motif: 'ripples' },     // clear blue
      herb: { fill: '#c4b8e2', ink: '#d6ccec', motif: 'sprigs' },      // lavender sage
      flower: { fill: '#f8cad6', ink: '#fbdde5', motif: 'petals' }     // soft pink
    },
    // Christmas: every terrain is its own gift-wrap paper (design + colour family), so terrains stay distinguishable.
    xmas: {
      veg: { fill: '#2a5d41', ink: '#e3b84a', ink2: '#f6e7b4', motif: 'wrapDots', fade: .32 },       // deep green paper, faint gold dots
      orchard: { fill: '#6e2230', ink: '#e3b84a', ink2: '#c9a13a', motif: 'wrapRibbon', fade: .3 }, // dark wine paper, faint gold ribbon
      herb: { fill: '#d3646a', ink: '#fbf3e6', ink2: '#fbf3e6', motif: 'wrapStripes', fade: .3 },   // coral-red paper, faint stripes
      flower: { fill: '#e6b95a', ink: '#b8302f', ink2: '#1f5a3a', motif: 'wrapStars', fade: .3 },   // gold paper, faint stars
      pond: { fill: '#9ccbe6', ink: '#ffffff', ink2: '#e6f2fb', motif: 'wrapFlakes', fade: .5 }     // icy blue paper, faint snowflakes
    }
  };
  var GRAIN = 'assets/art/common/grain.webp'; // shared by both skins; a sub-folder, so skin path rewriting leaves it alone
  function tileStyle(x) { return TILE_STYLE[skin][x]; }
  // fixed pseudo-random scatter inside the 100×100 tile (same layout every time)
  function scatter(n, seed) {
    var s = seed, out = [];
    function r() { s = (s * 9301 + 49297) % 233280; return s / 233280; }
    for (var i = 0; i < n; i++) out.push([Math.round(r() * 84 - 42), Math.round(r() * 84 - 42), r()]);
    return out;
  }
  var MOTIFS = {
    furrows: function (ink) {
      var s = '';
      for (var y = -42; y <= 42; y += 13) s += '<path d="M-52 ' + y + ' q13 -2.5 26 0 t26 0 t26 0 t26 0" fill="none" stroke="' + ink + '" stroke-width="3" stroke-linecap="round"/>';
      return s;
    },
    apples: function (ink) {
      return scatter(11, 17).map(function (p) {
        return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="5.5" fill="' + ink + '"/>' + (p[2] > .55 ? '<circle cx="' + (p[0] + 2) + '" cy="' + (p[1] - 1) + '" r="1.7" fill="#a9524a" opacity=".55"/>' : '');
      }).join('');
    },
    ripples: function (ink) {
      return scatter(9, 5).map(function (p) { return '<path d="M' + (p[0] - 8) + ' ' + p[1] + ' q8 -5 16 0" fill="none" stroke="' + ink + '" stroke-width="2.2" stroke-linecap="round"/>'; }).join('');
    },
    sprigs: function (ink) {
      return scatter(9, 29).map(function (p) {
        var x = p[0], y = p[1];
        return '<g fill="' + ink + '" stroke="' + ink + '" stroke-width="1.2" stroke-linecap="round"><path d="M' + x + ' ' + (y + 6) + ' V' + (y - 6) + '" fill="none"/>' +
          '<ellipse cx="' + (x - 2.6) + '" cy="' + (y - 1) + '" rx="2.6" ry="1.2" transform="rotate(-35 ' + (x - 2.6) + ' ' + (y - 1) + ')" stroke="none"/>' +
          '<ellipse cx="' + (x + 2.6) + '" cy="' + (y - 3.5) + '" rx="2.6" ry="1.2" transform="rotate(35 ' + (x + 2.6) + ' ' + (y - 3.5) + ')" stroke="none"/>' +
          '<ellipse cx="' + (x + 2.6) + '" cy="' + (y + 2) + '" rx="2.6" ry="1.2" transform="rotate(35 ' + (x + 2.6) + ' ' + (y + 2) + ')" stroke="none"/></g>';
      }).join('');
    },
    petals: function (ink) {
      return scatter(13, 11).map(function (p) {
        var s = '';
        for (var i = 0; i < 5; i++) { var a = i * 72 * Math.PI / 180; s += '<circle cx="' + (p[0] + 2.4 * Math.cos(a)).toFixed(1) + '" cy="' + (p[1] + 2.4 * Math.sin(a)).toFixed(1) + '" r="1.7" fill="' + ink + '"/>'; }
        return s;
      }).join('');
    },
    trees: function (ink) {
      return scatter(9, 23).map(function (p) {
        var x = p[0], y = p[1];
        return '<path d="M' + x + ' ' + (y - 9) + ' l6 8 h-3 l5 7 h-16 l5 -7 h-3z" fill="' + ink + '"/><circle cx="' + (x + 7) + '" cy="' + (y - 6) + '" r="1.1" fill="#fff" opacity=".35"/>';
      }).join('');
    },
    icing: function (ink) {
      return scatter(12, 31).map(function (p) {
        return p[2] > .5 ? '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="2.4" fill="#f4e3cf" opacity=".22"/>'
          : '<path d="M' + (p[0] - 5) + ' ' + p[1] + ' q2.5 -3 5 0 t5 0" fill="none" stroke="' + ink + '" stroke-width="1.8" stroke-linecap="round"/>';
      }).join('');
    },
    stripes: function (ink) {
      var s = '';
      for (var o = -100; o <= 100; o += 22) s += '<path d="M' + o + ' -55 l110 110" stroke="' + ink + '" stroke-width="8" opacity=".9"/>';
      return s;
    },
    stars: function (ink) {
      return scatter(11, 13).map(function (p) {
        if (p[2] > .5) return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3.4" fill="none" stroke="' + ink + '" stroke-width="1.6" stroke-dasharray="1.6 1.4"/>';
        var pts = [];
        for (var i = 0; i < 10; i++) { var a = (i * 36 - 90) * Math.PI / 180, rr = i % 2 ? 1.5 : 3.6; pts.push((p[0] + rr * Math.cos(a)).toFixed(1) + ',' + (p[1] + rr * Math.sin(a)).toFixed(1)); }
        return '<polygon points="' + pts.join(' ') + '" fill="' + ink + '"/>';
      }).join('');
    },
    cracks: function (ink) {
      return scatter(6, 41).map(function (p) {
        var x = p[0], y = p[1];
        return '<path d="M' + (x - 12) + ' ' + (y - 4) + ' l7 3 l5 -5 l6 6 l7 -2 M' + (x - 1) + ' ' + (y - 6) + ' l-2 -6" fill="none" stroke="' + ink + '" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>';
      }).join('') + '<path d="M-40 30 q20 -8 40 0 t40 0" fill="none" stroke="#ffffff" stroke-width="1.4" opacity=".3"/>';
    }
  };
  // gift-wrap motifs (Christmas only): regular repeats around the tile centre, drawn in the -50..50 cell
  function starPts(cx, cy, ro, ri) {
    var pts = [];
    for (var i = 0; i < 10; i++) { var a = (i * 36 - 90) * Math.PI / 180, rr = i % 2 ? ri : ro; pts.push((cx + rr * Math.cos(a)).toFixed(1) + ',' + (cy + rr * Math.sin(a)).toFixed(1)); }
    return pts.join(' ');
  }
  MOTIFS.wrapDots = function (ink, ink2) {
    var s = '';
    for (var r = -3; r <= 3; r++) for (var c = -3; c <= 3; c++) {
      var x = c * 24 + (r % 2 ? 12 : 0), y = r * 17;
      s += '<circle cx="' + x + '" cy="' + y + '" r="5" fill="' + ink + '"/><circle cx="' + (x - 1.4) + '" cy="' + (y - 1.4) + '" r="1.4" fill="' + ink2 + '" opacity=".7"/>';
    }
    return s;
  };
  MOTIFS.wrapRibbon = function (ink, ink2) { // crossing ribbon bands with a thin edge line, plus a tiny bow at the crossing
    return '<rect x="-60" y="-9" width="120" height="18" fill="' + ink + '"/><rect x="-9" y="-60" width="18" height="120" fill="' + ink + '"/>' +
      '<path d="M-60 -5 H60 M-60 5 H60 M-5 -60 V60 M5 -60 V60" stroke="' + ink2 + '" stroke-width="1.2" opacity=".8"/>' +
      '<path d="M0 0 l-13 -9 v18z M0 0 l13 -9 v18z" fill="' + ink2 + '"/><circle r="4" fill="' + ink + '"/>';
  };
  MOTIFS.wrapStripes = function (ink) {
    var s = '';
    for (var o = -100; o <= 100; o += 20) s += '<path d="M' + o + ' -55 l110 110" stroke="' + ink + '" stroke-width="7" opacity=".92"/>';
    return s;
  };
  MOTIFS.wrapStars = function (ink, ink2) {
    var s = '';
    for (var r = -2; r <= 2; r++) for (var c = -2; c <= 2; c++) {
      var x = c * 30 + (r % 2 ? 15 : 0), y = r * 26;
      s += '<polygon points="' + starPts(x, y, 8, 3.4) + '" fill="' + ((r + c + 4) % 2 ? ink2 : ink) + '"/>';
    }
    return s;
  };
  MOTIFS.wrapFlakes = function (ink, ink2) {
    var s = '';
    [[-26, -20], [24, -26], [0, 4], [-30, 30], [30, 26]].forEach(function (p, n) {
      var r = n === 2 ? 13 : 10, x = p[0], y = p[1];
      s += '<g stroke="' + ink + '" stroke-width="2.2" stroke-linecap="round" fill="none">';
      for (var i = 0; i < 3; i++) { var a = i * Math.PI / 3, dx = r * Math.cos(a), dy = r * Math.sin(a); s += '<path d="M' + (x - dx).toFixed(1) + ' ' + (y - dy).toFixed(1) + ' L' + (x + dx).toFixed(1) + ' ' + (y + dy).toFixed(1) + '"/>'; }
      s += '</g><circle cx="' + x + '" cy="' + y + '" r="2" fill="' + ink2 + '"/>';
    });
    return s;
  };
  function terrainPattern(x, v) {
    var st = tileStyle(x);
    return '<pattern id="p-' + x + '-' + v + '" x="-50" y="-50" width="100" height="100" patternUnits="userSpaceOnUse"' +
      (v ? ' patternTransform="rotate(' + v * 90 + ')"' : '') + '>' +
      '<rect width="100" height="100" fill="' + st.fill + '"/>' +
      '<g transform="translate(50,50)"' + (st.fade ? ' opacity="' + st.fade + '"' : '') + '>' + MOTIFS[st.motif](st.ink, st.ink2) + '</g>' +
      '<image href="' + GRAIN + '" x="0" y="0" width="100" height="100" opacity=".55"/></pattern>';
  }
  // CSS for a small swatch of a terrain (score table, goals)
  function swatchStyle(x) {
    return 'background:' + tileStyle(x).fill + ' url(' + GRAIN + ') center/120%';
  }
  function defsSVG() {
    var d = '<defs>';
    // Each terrain pattern covers one hex (100x100 around the tile centre). Four 90° variants give the board some variety.
    HL.TERRAINS.forEach(function (x) { for (var v = 0; v < 4; v++) d += terrainPattern(x, v); });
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
    var pos = n === 1 ? [[0, 0]] : n === 2 ? [[-16, 0], [16, 0]] : [[-16, -9], [16, -9], [0, 19]];
    var s = tile.keystone ? '<circle r="20" fill="none" stroke="#f6cf5a" stroke-width="3" stroke-dasharray="4 3"/>' : '';
    tile.creatures.forEach(function (c, i) {
      var x = pos[i][0], y = pos[i][1];
      s += '<g class="token-indicator" data-rule="' + c + '"><circle cx="' + x + '" cy="' + y +
        '" r="14" fill="#fffaf0" stroke="' + CCOLOR[c] + '" stroke-width="2.5" filter="url(#f-lift)"/>' +
        emo(c, x, y, 24) + '</g>';
    });
    if (tile.keystone) {
      s += '<circle cx="21" cy="-21" r="12" fill="#fffaf0" stroke="#e07a8a" stroke-width="2" filter="url(#f-lift)"/>' +
        '<image class="emo" href="' + ART + 'icon_heart.webp" x="11" y="-31" width="20" height="20"/>';
    }
    return s;
  }
  function tokenDisc(c, r, placed) {
    r = r || 21;
    return '<g' + (placed ? ' class="placed-token"' : '') + ' data-rule="' + c + '"><g filter="url(#f-shadow)"><circle r="' + r +
      '" fill="#fffaf0" stroke="' + CCOLOR[c] + '" stroke-width="' + (placed ? 5 : (r / 6).toFixed(1)) + '"/></g>' +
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
    out += token ? tokenDisc(token, 21, true) : allowedSVG(tile);
    return out;
  }
  function tileTitle(tile) {
    return tile.terrains.map(function (x) { return t('terrain_' + x); }).join(' / ') + ' · ' + t('allows') + ': ' +
      tile.creatures.map(function (c) { return t('creature_' + c); }).join(', ') + (tile.keystone ? ' · ' + t('heartBed') : '');
  }
  function miniTile(tile, rot) {
    if (!tile) return '<svg viewBox="-52 -52 104 104" class="mini"><polygon points="' + poly(HEX_ANG, 48) + '" fill="none" stroke="#b9ab8a" stroke-dasharray="4 4"/></svg>';
    return '<svg viewBox="-52 -52 104 104" class="mini" role="img" aria-label="' + esc(tileTitle(tile)) + '">' + tileSVG(tile, rot || 0, null) + '</svg>';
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
      h += '<g class="tile" data-k="' + k + '" transform="translate(' + p[0].toFixed(1) + ',' + p[1].toFixed(1) + ')" aria-label="' + esc(tileTitle(c.tile)) + '">' + tileSVG(c.tile, c.rot, c.token) + '</g>';
    });
    if (g.phase === 'placeTile') {
      HL.tilePositions(g, g.held.tile).forEach(function (k) {
        if (ui.ghost && ui.ghost.k === k) return;
        var p = hexToPixel(k);
        h += '<g class="spot" data-act="spot" data-k="' + k + '" transform="translate(' + p[0].toFixed(1) + ',' + p[1].toFixed(1) + ')">' +
          '<polygon points="' + poly(HEX_ANG, SIZE * 0.86) + '"/><text text-anchor="middle" dominant-baseline="central" y="1">+</text></g>';
      });
      if (ui.ghost) {
        var gp = hexToPixel(ui.ghost.k);
        h += '<g class="ghost" data-act="ghost" data-k="' + ui.ghost.k + '" transform="translate(' + gp[0].toFixed(1) + ',' + gp[1].toFixed(1) + ')">' +
          tileSVG(g.held.tile, ui.ghost.rot, null) + '<polygon class="ghost-ring' + (ghostBlocked() ? ' blocked' : '') + '" points="' + poly(HEX_ANG, SIZE - 1) + '"/></g>';
      }
    }
    if (g.phase === 'placeToken' && g.held.token) {
      var prev = '';
      HL.tokenTargets(g, g.held.token).forEach(function (k) {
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
    if (ui.animK) { var hid = svg.querySelector('.tile[data-k="' + ui.animK + '"] > g[data-rule]'); if (hid) hid.style.opacity = '0'; }
    applyView();
  }
  function applyView() {
    var vp = document.getElementById('vp');
    var tf = 'translate(' + ui.view.x.toFixed(1) + ',' + ui.view.y.toFixed(1) + ') scale(' + ui.view.s.toFixed(3) + ')';
    if (vp) vp.setAttribute('transform', tf);
    var fv = document.getElementById('fxVp');
    if (fv) fv.setAttribute('transform', tf);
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
      if (act === 'spot') { ui.ghost = { k: k, rot: ui.ghost ? ui.ghost.rot : 0 }; render(); restrictionHints(); }
      else if (act === 'ghost') { rotate(1); }
      else if (act === 'token') {
        if (ui.tokPreview === k) confirmPlace();
        else { ui.tokPreview = k; render(); }
      }
    });
  }

  // ---------- actions ----------
  function rotate(d) { if (ui.ghost) { ui.ghost.rot = (ui.ghost.rot + d + 6) % 6; render(); restrictionHints(); } }
  // General confirm (✓ button, Enter, second tap): plants the ghost tile, or places the previewed token.
  function confirmPlace() {
    if (g.phase === 'placeTile' && ui.ghost) {
      // The tile's score effect is not revealed now: remember the turn-start state and show it
      // together with the token's score once the token is placed.
      var tk = ui.ghost.k, start = turnState();
      if (HL.placeTile(g, tk, ui.ghost.rot)) {
        ui.turnStart = start;
        ui.ghost = null; afterAction();
        finishFx();
      }
    }
    else if (g.phase === 'placeToken' && ui.tokPreview) {
      var k = ui.tokPreview, c = g.held.token, nat = g.nature;
      var d = ui.preview && ui.preview.k === k ? ui.preview.d : previewDelta(k, c);
      var start = ui.turnStart || turnState(); ui.turnStart = null;
      ui.tokPreview = null;
      finishFx();
      ui.animK = k; // the real token stays hidden until the arrival animation is done
      if (!HL.placeToken(g, k)) ui.animK = null;
      // One combined reveal: net creature+terrain change of the whole turn (tile + token) on the placed token,
      // and token badges on other pieces whose score changed. Tile marginals are not shown (misleading when
      // a tile merges or splits terrain groups).
      var others = [], total = d;
      if (ui.animK) {
        others = HL.itemDeltas(start.items, HL.itemScores(g.board, g.variants), [k + ':token']).filter(function (x) { return x.kind === 'token'; });
        total = pieceTotal() - start.total;
      }
      afterAction();
      if (ui.animK) playPlacement(k, c, total, g.nature > nat, others);
    }
  }
  function pieceTotal() { var r = HL.scoreBoard(g.board, g.nature, g.variants); return r.creatureTotal + r.terrainTotal; }
  function turnState() { return { items: HL.itemScores(g.board, g.variants), total: pieceTotal() }; }
  // Undo the last tile placement (only possible until the turn ends and the next tiles are drawn).
  function doUndo() {
    if (!HL.canUndo(g)) return;
    finishFx(); hidePop();
    HL.undo(g);
    ui.evIdx = Math.min(ui.evIdx, g.events.length);
    ui.ghost = null; ui.tokPreview = null; ui.preview = null; ui.animK = null; ui.turnStart = null;
    afterAction();
  }
  function resetMode() { ui.mode = 'normal'; ui.free = { tile: null, token: null }; ui.wipe = {}; }
  function afterAction() {
    if (g.phase !== 'placeTile') ui.ghost = null;
    if (g.phase !== 'placeToken') ui.tokPreview = null;
    render();
    flushEvents();
    restrictionHints();
    if (g.phase === 'end' && !ui.finalShown) {
      ui.finalShown = true; ui.result = recordResult();
      // kept in memory until the end dialog closes, so signing in from there can still post it
      ui.lastGame = { score: HL.score(g).total, challengeId: g.scenario || null, theme: skin, variants: Object.assign({}, g.variants), post: null };
      postLastGame();
      setTimeout(showFinal, 450);
    }
  }
  // ---------- challenges ----------
  var PROG_KEY = 'havelykke.challenges';
  var prog = loadProg();
  function loadProg() {
    try { var v = JSON.parse(localStorage.getItem(PROG_KEY) || 'null'); if (v && v.passed && v.best) return v; } catch (e) { /* storage blocked */ }
    return { passed: {}, best: {} };
  }
  function saveProg() { try { localStorage.setItem(PROG_KEY, JSON.stringify(prog)); } catch (e) { /* storage blocked */ } cloudSave(); }
  function unlocked(id) {
    var scn = HL.scenarioById(id);
    return !!scn && (scn.day ? HL.calendarUnlocked(scn.day, new Date()) : id === 1 || !!prog.passed[id - 1]);
  }
  function challengeLabel(scn) {
    return t(scn.day ? 'calendarDoor' : 'challengeN', { n: scn.day || scn.id });
  }
  function achievement(scn) {
    var icons = scn.day || skin === 'xmas' ? ['🔔', '🎁', '⭐', '❄️', '🕯️', '🎄'] : ['🌱', '🌷', '🌻', '🌿', '🌼'];
    return icons[((scn.day || scn.id) - 1) % icons.length] + ' ' + (scn.day || scn.id);
  }
  function recordResult() {
    if (!g.scenario) return null;
    var res = HL.scenarioResult(g), tot = HL.score(g).total, id = g.scenario;
    prog.best[id] = Math.max(prog.best[id] || 0, tot);
    if (res.passed) prog.passed[id] = true;
    saveProg();
    return res;
  }
  function ghostBlocked() {
    return !!(ui.ghost && g.phase === 'placeTile' && HL.tileRestriction(g, ui.ghost.k, g.held.tile, ui.ghost.rot) && !HL.tileRestrictionWaived(g, g.held.tile));
  }
  function cn(c) { return t('creature_' + c); }
  function bn(x) { return t('terrain_' + x); }
  function cIco(c) { return '<span class="nm">' + iconHTML(c, 18) + ' ' + cn(c) + '</span>'; }
  function bIco(x) { return '<span class="nm"><span class="sw sm" style="' + swatchStyle(x) + '"></span>' + bn(x) + '</span>'; }
  function goalHTML(gl) {
    var p = { n: gl.min, count: gl.count };
    if (gl.creature) p.creature = cIco(gl.creature);
    if (gl.terrain) p.bed = bIco(gl.terrain);
    if (gl.a) { p.a = cIco(gl.a); p.b = cIco(gl.b); }
    return t('goal_' + gl.type, p);
  }
  function restrHTML(r, plain) {
    var C = plain ? cn : cIco, B = plain ? bn : bIco;
    if (r.type === 'noAdjacent') return t('r_noAdjacent', { a: C(r.a), b: C(r.b) });
    if (r.type === 'notOn') return t('r_notOn', { creature: C(r.creature), bed: B(r.terrain) });
    return t('r_noTouch', { a: B(r.a), b: B(r.b) });
  }
  // goals (with live progress when withProgress) + special rules of the current challenge
  function goalsHTML(scn, withProgress) {
    var pr = withProgress ? HL.goalProgress(g.board, g.nature, scn.id) : null;
    var h = '<ul class="goals">';
    scn.goals.forEach(function (gl, i) {
      var p = pr && pr[i];
      h += '<li class="' + (p ? (p.ok ? 'ok' : 'open') : '') + '"><span class="gmark" aria-hidden="true">' + (p && p.ok ? '✓' : '') + '</span><span class="gtxt">' + goalHTML(gl) + '</span>' +
        (p ? '<span class="gval">' + Math.min(p.value, 999) + '/' + p.target + '</span>' : '') + '</li>';
    });
    h += '</ul>';
    if (scn.restrictions) {
      h += '<p class="restr-hdr">' + t('restrHdr') + '</p><ul class="goals restr">';
      scn.restrictions.forEach(function (r) { h += '<li><span class="gmark" aria-hidden="true">!</span><span class="gtxt">' + restrHTML(r) + '</span></li>'; });
      h += '</ul>';
    }
    return h;
  }
  // a short toast when a challenge rule hides spaces you could otherwise use (once per placement step)
  function restrictionHints() {
    if (!g.scenario || !g.held) return;
    var key = g.turn + g.phase;
    if (ui.restrHint === key) return;
    var r = null;
    if (g.phase === 'placeToken' && g.held.token) {
      var all = HL.validTokenTargets(g.board, g.held.token);
      for (var i = 0; i < all.length && !r; i++) r = HL.tokenRestriction(g, all[i], g.held.token);
    } else if (g.phase === 'placeTile' && ghostBlocked()) r = HL.tileRestriction(g, ui.ghost.k, g.held.tile, ui.ghost.rot);
    if (r) { ui.restrHint = key; toastQ.push(t('ev_restricted', { rule: restrHTML(r, true) })); nextToast(); }
  }
  function renderGoals() {
    var scn = g.scenario ? HL.scenarioById(g.scenario) : null, hb = $('#hudGoals'), dg = $('#drawerGoals');
    hb.hidden = dg.hidden = $('#dGoals').hidden = !scn;
    if (!scn) return;
    var pr = HL.goalProgress(g.board, g.nature, scn.id), ok = pr.filter(function (p) { return p.ok; }).length;
    hb.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M6 3v18" stroke="#2f4a32" stroke-width="2.4" stroke-linecap="round"/><path d="M7 4h11l-3 4 3 4H7z" fill="' + (ok === pr.length ? '#4f8a3a' : '#c8693f') + '"/></svg><b>' + ok + '/' + pr.length + '</b>' + (ok === pr.length ? ' ✓' : '');
    hb.title = challengeLabel(scn) + ': ' + t('goalsBadge', { ok: ok, n: pr.length });
    hb.setAttribute('aria-label', hb.title);
    hb.classList.toggle('done', ok === pr.length);
    $('#dGoals').innerHTML = hb.innerHTML; $('#dGoals').title = hb.title;
    dg.innerHTML = '<h3>' + challengeLabel(scn) + '</h3>' + goalsHTML(scn, true);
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
    else if (a === 'discard') { HL.discardToken(g); ui.turnStart = null; afterAction(); }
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
        btn('place', t('place'), 'primary', !ui.ghost || ghostBlocked()) + btn('undo', t('undo'), 'ghost-btn');
    } else if (g.phase === 'placeToken') {
      var c = g.held.token;
      if (!c) h += btn('discard', t('continueBtn'), 'primary');
      else if (!HL.tokenTargets(g, c).length) h += btn('discard', t('discardToken'), 'primary', false, t('hintNoTarget', { creature: t('creature_' + c) }));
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
    var tokPhase = g.phase === 'placeToken' && g.held && g.held.token && HL.tokenTargets(g, g.held.token).length;
    zp.hidden = !(g.phase === 'placeTile' || tokPhase);
    zp.disabled = g.phase === 'placeTile' ? (!ui.ghost || ghostBlocked()) : !ui.tokPreview;
    zp.title = t(g.phase === 'placeToken' ? 'confirm' : 'place'); zp.setAttribute('aria-label', zp.title);
    $('#zUndo').hidden = !HL.canUndo(g);
    $('#actions').innerHTML = g.phase === 'choose' ? '' : held + '<div class="btns">' + h + '</div>';
    $('#actions').setAttribute('aria-label', t('held'));
    $('#sheetActions').innerHTML = g.phase === 'choose' ? (modeHint ? '<p class="mode-hint">' + modeHint + '</p>' : '') + '<div class="btns">' + chooseH + '</div>' : '';
  }
  // ---------- Christmas: new market items arrive gift-wrapped and unwrap ----------
  var UNWRAP_MS = 1500;
  // Works out which market slots just received fresh tiles/tokens. Only a real draw or wipe counts: re-renders,
  // selections and undo (which restores the market without drawing) keep the same ids/turn and so never replay it.
  function trackUnwrap() {
    var m = g.market, ids = m.tiles.map(function (x) { return x ? x.id : null; });
    var prev = ui.mkt, tiles = [], toks = [];
    if (prev === 'deal') { ids.forEach(function (id, i) { if (id != null) tiles.push(i); }); m.tokens.forEach(function (c, i) { if (c) toks.push(i); }); }
    else if (prev && g.phase === 'choose') {
      var ev = g.events.slice(ui.evIdx).map(function (e) { return e.type; });
      var auto = ev.indexOf('auto') >= 0, wiped = auto || ev.indexOf('three') >= 0 || ev.indexOf('natureWipe') >= 0;
      if (g.turn > prev.turn) {
        ids.forEach(function (id, i) { if (id != null && prev.ids.indexOf(id) < 0) tiles.push(i); });
        m.tokens.forEach(function (c, i) { if (c && (i < 2 || auto)) toks.push(i); });
      } else if (g.turn === prev.turn && wiped) {
        m.tokens.forEach(function (c, i) { if (c && (auto || c !== prev.tokens[i])) toks.push(i); });
      }
    }
    if (tiles.length || toks.length) ui.unwrap = { t0: Date.now(), tiles: tiles, toks: toks };
    ui.mkt = { turn: g.turn, ids: ids, tokens: m.tokens.slice() };
  }
  function giftHTML(kind, i) {
    var u = ui.unwrap, age = u ? Date.now() - u.t0 : UNWRAP_MS;
    if (skin !== 'xmas' || reduceMQ.matches || !u || age >= UNWRAP_MS || (kind === 'tile' ? u.tiles : u.toks).indexOf(i) < 0) return '';
    return '<span class="gift gift-' + kind + ' gift-p' + (i % 4) + '" style="--gd:-' + age + 'ms" aria-hidden="true"><i class="rb rb-h"></i><i class="rb rb-v"></i>' +
      '<svg class="bow" viewBox="-20 -16 40 32"><path d="M0 2 C-6 -14 -20 -12 -17 -2 C-15 6 -4 5 0 2Z M0 2 C6 -14 20 -12 17 -2 C15 6 4 5 0 2Z" fill="#c8312f" stroke="#7e1f22" stroke-width="1.4"/>' +
      '<path d="M0 3 L-8 14 M0 3 L8 14" stroke="#c8312f" stroke-width="4" stroke-linecap="round"/><circle cx="0" cy="2" r="4" fill="#e3b84a" stroke="#7e1f22" stroke-width="1.2"/></svg></span>';
  }
  function renderMarket() {
    var m = g.market, active = g.phase === 'choose';
    trackUnwrap();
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
        '<button class="mtile' + (tileSel ? ' sel' : '') + (ui.mode === 'free' ? ' sep' : '') + '" data-act="mtile" data-i="' + i + '" aria-label="' + esc(tileLbl) + '"' + (active ? '' : ' disabled') + '>' + miniTile(m.tiles[i], 0) + giftHTML('tile', i) + '</button>' +
        '<span class="tokwrap"><button class="mtoken' + (tokSel ? ' sel' : '') + (ui.mode === 'wipe' ? ' wipe' : '') + '" data-act="mtoken" data-i="' + i + '"' + (m.tokens[i] ? ' data-rule="' + m.tokens[i] + '"' : '') + ' aria-label="' + esc(tokLbl) + '"' + (active ? '' : ' disabled') + '>' + miniToken(m.tokens[i]) + giftHTML('token', i) + '</button>' +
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
      h += '<tr><td><span class="sw" style="' + swatchStyle(x) + '"></span> ' + t('terrain_' + x) + '</td><td class="pts">' + sc.terrains[x].points + '</td></tr>';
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
    renderSoundBtn();
    renderVersion();
    renderMenuRows();
  }
  function render() {
    renderHud(); renderMarket(); renderActions(); renderScore(); renderBoard(); renderGoals(); applyLayout();
    if (ui.pop && ui.popAnchor && !ui.popAnchor.isConnected) hidePop();
    if ($('#rulesDlg').open) fillRules();
    if ($('#finalDlg').open) fillFinal();
    if ($('#drawer').open && menuStack.length) fillPage(menuStack[menuStack.length - 1].page);
    if ($('#startDlg').open) fillStart();
    $('#skinDrawer').innerHTML = skinToggle();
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
    if (v === 'E') return '<div class="chips">' + chip(t('calendarPerToken'), V.each) + '</div>';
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
      '<br><small>' + t('creature_' + c) + '</small></div></div><p>' + t('v_' + c + '_' + v + '_rule', { hedgehog: cn('hedgehog'), pond: bn('pond') }) + '</p>' + variantTable(c, v) + restrFor(c) + '</div>';
  }
  function restrFor(c) {
    var scn = g.scenario ? HL.scenarioById(g.scenario) : null;
    if (!scn || !scn.restrictions) return '';
    return scn.restrictions.filter(function (r) { return r.a === c || r.b === c || r.creature === c; })
      .map(function (r) { return '<p class="restr"><b aria-hidden="true">!</b> ' + restrHTML(r, true) + '</p>'; }).join('');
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
  function modeToggle(mode) {
    return '<div class="skin-toggle mode-toggle" role="radiogroup" aria-label="' + esc(t('modeLabel')) + '">' +
      ['free', 'challenge'].map(function (m) {
        return '<button type="button" role="radio" aria-checked="' + (mode === m) + '" data-mode="' + m + '">' + esc(t(m === 'free' ? 'modeFree' : 'modeChallenge')) + '</button>';
      }).join('') + '</div>';
  }
  var LOCK_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2" fill="#a9976f"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="#a9976f" stroke-width="2.4"/></svg>';
  function challengeList() {
    var h = '<p class="ch-intro">' + t('pickChallenge') + '</p><div class="ch-list">';
    var today = HL.calendarToday(new Date());
    HL.SCENARIOS.concat(HL.CALENDAR).forEach(function (scn) {
      if (scn.day === 1) h += '</div><h3>' + t('calendarTitle') + '</h3><p>' + t('calendarSchedule') + '</p><div class="ch-list">';
      var open = unlocked(scn.id), done = !!prog.passed[scn.id], cur = g.scenario === scn.id;
      h += '<button type="button" class="ch-row' + (done ? ' done' : '') + (cur ? ' current' : '') + '" data-scn="' + scn.id + '"' + (open ? '' : ' disabled aria-disabled="true"') +
        ' aria-label="' + esc(challengeLabel(scn) + (open ? '' : ' (' + t('locked') + ')') + (done ? ' (' + t('passedLbl') + ')' : '')) + '">' +
        '<span class="ch-num">' + (done ? achievement(scn) : scn.day || scn.id) + '</span>' +
        '<span class="ch-vars">' + HL.CREATURES.map(function (c) { return '<span class="ch-v">' + iconHTML(c, 20) + vbadge(c, scn.variants[c]) + '</span>'; }).join('') + '</span>' +
        '<span class="ch-goals">' + scn.goals.map(goalHTML).join(' · ') + (today === scn ? ' · ' + t('calendarToday') : '') + (scn.restrictions ? ' · ' + scn.restrictions.map(function (r) { return restrHTML(r); }).join(' · ') : '') + '</span>' +
        '<span class="ch-status">' + (!open ? LOCK_SVG : done ? '<b class="tick">✓</b>' : '') + (prog.best[scn.id] ? '<small>' + t('bestN', { n: prog.best[scn.id] }) + '</small>' : '') + '</span></button>';
    });
    var badges = HL.SCENARIOS.concat(HL.CALENDAR).filter(function (scn) { return prog.passed[scn.id]; });
    return h + '</div><h3>' + t('achievementsTitle') + '</h3>' + (badges.length
      ? '<ul class="achievement-collection">' + badges.map(function (scn) {
        return '<li>' + achievement(scn) + ' · ' + challengeLabel(scn) + '</li>';
      }).join('') + '</ul>'
      : '<p>' + t('achievementsEmpty') + '</p>');
  }
  function fillStart() {
    var fresh = g.turn === 1 && g.phase === 'choose' && !ui.startSeen, list = ui.startView === 'list';
    var scn = g.scenario ? HL.scenarioById(g.scenario) : null;
    var h = '<div class="start-toggles">' + skinToggle() + modeToggle(list || scn ? 'challenge' : 'free') + '</div>' +
      '<div class="start-head"><img class="start-art" src="' + ART + 'title.webp" width="720" height="252" alt="">';
    if (list) {
      h += '<h2>' + t('modeChallenge') + '</h2></div>' + challengeList();
      $('#startBody').innerHTML = h;
      return;
    }
    if (scn) h += '<h2>' + challengeLabel(scn) + '</h2></div><div class="start-goals"><h3>' + t('goalsHdr') + '</h3>' + goalsHTML(scn, !fresh) + '</div><h3 class="start-sub">' + t('gameRules') + '</h3><div class="start-cards">';
    else h += '<h2>' + t('gameRules') + '</h2><p>' + t('startIntro') + '</p></div><div class="start-cards">';
    HL.CREATURES.forEach(function (c) { h += ruleCard(c); });
    var today = fresh && !scn && HL.calendarToday(new Date());
    if (today) {
      var spotlight = '<section class="calendar-spotlight"><h2>' + t('calendarToday') + '</h2><p>' +
        t(prog.passed[today.id] ? 'calendarReplay' : 'calendarInvite') + '</p><button type="button" class="btn primary" data-scn="' +
        today.id + '">' + challengeLabel(today) + '</button></section>';
      h = h.replace('<div class="start-cards">', spotlight + '<div class="start-cards">');
    }
    h += '</div>' + startActions(fresh);
    $('#startBody').innerHTML = h;
    $('#btnStart').onclick = function () {
      if (this.classList.contains('play-anyway')) ssSet(SKIP_KEY, '1');
      ui.startSeen = true; $('#startDlg').close();
    };
  }
  // ---- start overlay actions: encourage signing in before a new game (only when login is available) ----
  var SKIP_KEY = 'havelykke.playWithoutLogin';
  function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { /* storage blocked */ } }
  var DEVICES_ICON = '<rect x="3" y="5" width="13" height="10" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/><rect x="15" y="9" width="6" height="11" rx="1.5" fill="currentColor" opacity=".85"/><path d="M6 19h7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';
  function benefitIcon(n) { return '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">' + (n === 'devices' ? DEVICES_ICON : MENU_ICONS[n]) + '</svg>'; }
  function startActions(fresh) {
    var startBtn = '<button class="btn primary big-btn" id="btnStart">' + esc(t(fresh ? 'startGame' : 'continueBtn')) + '</button>';
    // mid-game, without login support, or after sign-in failed to load: the plain button, no login UI
    if (!fresh || !cloud.cfg || cloud.failed) return '<div class="btns center">' + startBtn + '</div>';
    if (cloud.user) {
      var u = cloud.user, first = (u.name || '').split(/\s+/)[0] || '?';
      return '<div class="btns center">' + startBtn + '</div><p class="signed-as">' +
        (u.photo ? '<img class="avatar sm" src="' + esc(u.photo) + '" alt="" referrerpolicy="no-referrer">' : '<span class="avatar sm">' + esc(first.charAt(0)) + '</span>') +
        esc(t('signedInAs', { name: first })) + '</p>';
    }
    var msg = ui.startSignInMsg ? '<p class="signin-msg" role="status">' + esc(t(ui.startSignInMsg)) + '</p>' : '';
    var today = HL.calendarToday(new Date());
    var signInLabel = today && today.id === g.scenario ? 'calendarSignIn' : 'signInStart';
    var gBtn = function (cls) {
      return '<button type="button" class="btn ' + cls + ' gstart" data-signin-start' + (cloud.ready && !ui.signingIn ? '' : ' disabled') + '>' +
        '<span class="gmark">' + G_LOGO + '</span><span>' + esc(t(ui.signingIn ? 'signingIn' : signInLabel)) + '</span></button>';
    };
    if (ssGet(SKIP_KEY)) {
      // chose to play without login earlier this session: still offered, but quieter
      return '<div class="btns center">' + startBtn + '</div>' + msg + '<div class="signin-soft">' + gBtn('ghost-btn') + '<p class="muted-note">' + esc(t('localOnly')) + '</p></div>';
    }
    return '<div class="signin-cta">' +
      '<p class="benefit-lead">' + esc(t('benefitsLead')) + '</p>' +
      '<ul class="benefits">' + [['trophy', 'ben1'], ['flag', 'ben2'], ['devices', 'ben3']].map(function (b) {
        return '<li>' + benefitIcon(b[0]) + '<span>' + esc(t(b[1])) + '</span></li>';
      }).join('') + '</ul>' + msg +
      '<div class="btns center">' + gBtn('primary big-btn') + '</div>' +
      '<button type="button" class="linkbtn play-anyway" id="btnStart">' + esc(t('playNoLogin')) + '</button>' +
      '<p class="muted-note">' + esc(t('noLoginNote')) + '</p></div>';
  }
  function startWithSignIn() {
    if (!window.HLCloud || ui.signingIn) return;
    ui.signingIn = true; ui.startSignInMsg = null;
    // if the sign-in becomes a redirect (iOS Safari), come back to the same setup
    ssSet('havelykke.pendingStart', JSON.stringify({ scenario: g.scenario || null }));
    fillStart();
    window.HLCloud.signIn().then(function (res) {
      ui.signingIn = false;
      if (res && res.user) {           // popup succeeded: start right away
        ssSet('havelykke.pendingStart', null);
        ui.startSeen = true;
        if ($('#startDlg').open) $('#startDlg').close();
      }
    }).catch(function (e) {
      ui.signingIn = false;
      ssSet('havelykke.pendingStart', null);
      ui.startSignInMsg = e && /popup-closed-by-user|cancelled-popup-request|user-cancelled/.test(e.code || '') ? 'signInCancelled' : 'signInFailed';
      if ($('#startDlg').open) fillStart();
    });
  }
  function gameInProgress() { return g && (g.turn > 1 || g.phase !== 'choose') && g.phase !== 'end'; }
  function onStartClick(e) {
    var m = e.target.closest('[data-mode]'), r = e.target.closest('[data-scn]');
    if (m) {
      var mode = m.getAttribute('data-mode');
      if (mode === 'challenge') { ui.startView = 'list'; fillStart(); $('#startDlg').scrollTop = 0; }
      else if (g.scenario) { if (!gameInProgress() || window.confirm(t('confirmNew'))) startGame(); }
      else { ui.startView = 'rules'; fillStart(); }
    } else if (r && !r.disabled) {
      var id = +r.getAttribute('data-scn');
      if (!gameInProgress() || window.confirm(t('confirmChallenge'))) startGame({ scenario: id });
    }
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
      (g.scenario >= 101 ? HL.LETTERS.concat('E') : HL.LETTERS).forEach(function (v) {
        h += '<div class="variant' + (v === active ? ' active' : '') + '"><div class="vhead">' + vbadge(c, v) + ' <b>' + vname(c, v) + '</b>' + (v === active ? ' <span class="thisgame">' + t('thisGame') + '</span>' : '') + '</div>' +
          '<p>' + t('v_' + c + '_' + v + '_rule', { hedgehog: cn('hedgehog'), pond: bn('pond') }) + '</p>' + variantTable(c, v) + '</div>';
      });
      h += '</div>';
    });
    h += '</div><h3>' + t('chRulesHdr') + '</h3><p>' + t('chRulesText') + '</p><div class="fullscore">';
    HL.CREATURES.forEach(function (c) {
      h += '<div class="fs-row"><span class="fs-c">' + iconHTML(c, 22) + ' <b>' + cn(c) + '</b></span><ul>' +
        HL.LETTERS.map(function (v) { return '<li>' + vbadge(c, v) + ' ' + t('full_' + c + '_' + v) + '</li>'; }).join('') + '</ul></div>';
    });
    h += '</div><h3>' + t('titlesHdr') + '</h3><ul class="titles">';
    HL.RATINGS.forEach(function (th, i) {
      h += '<li><b>' + (i === 0 ? t('below', { n: HL.RATINGS[1] }) : th + (i === HL.RATINGS.length - 1 ? '+' : '')) + '</b> ' + t('rating_' + i) + '</li>';
    });
    h += '</ul>';
    $('#rulesBody').innerHTML = h;
  }
  function fillFinal() {
    var sc = HL.score(g), ri = HL.ratingIndex(sc.total), scn = g.scenario ? HL.scenarioById(g.scenario) : null;
    var res = scn ? HL.scenarioResult(g) : null;
    var h = '<div class="final-head">';
    if (scn) h += '<div class="medal">' + (res.passed ? '🏆' : '🌧️') + '</div><h2>' + challengeLabel(scn) + ': ' + t(res.passed ? 'chPassed' : 'chFailed') + '</h2>';
    else h += '<div class="medal">🏆</div><h2>' + t('finalTitle') + '</h2>';
    h += '<p class="big-score">' + t('finalScore', { n: sc.total }) + '</p><p class="rating"><span>' + t('ratingLabel') + ':</span> <b>' + t('rating_' + ri) + '</b></p></div>';
    if (scn) h += '<div class="final-goals' + (res.passed ? ' passed' : '') + '">' + goalsHTML(scn, true) + '</div>';
    if (res && res.passed) h += '<p class="calendar-award">🏅 ' + t('achievementEarned', { badge: achievement(scn) }) + '</p>';
    h += finalCloudNote();
    h += scoreTable(sc) + '<div class="btns center">';
    if (scn && res.passed && unlocked(scn.id + 1)) h += '<button class="btn primary" id="btnNext">' + t('nextChallenge') + '</button>';
    h += '<button class="btn ' + (scn && res.passed && unlocked(scn.id + 1) ? 'ghost-btn' : 'primary') + '" id="btnAgain">' + t(scn ? 'tryAgain' : 'playAgain') + '</button>' +
      '<button class="btn ghost-btn" id="btnCloseFinal">' + t('close') + '</button></div>';
    $('#finalBody').innerHTML = h;
    if ($('#btnNext')) $('#btnNext').onclick = function () { $('#finalDlg').close(); startGame({ scenario: scn.id + 1 }); };
    $('#btnAgain').onclick = function () { $('#finalDlg').close(); startGame(scn ? { scenario: scn.id } : null); };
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

  // ---------- placement effects: creature arrival animation, particles, "+N", sound ----------
  // Runs in its own overlay SVG (#fxLayer) that follows pan/zoom, so board re-renders never cut it off.
  // Non-blocking: play on while it runs; a new placement finishes the previous one cleanly.
  var FX_MS = 1200;
  var fx = { anims: [], nodes: [], timer: 0, k: null };
  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  function svgEl(tag, attrs) {
    var el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (var a in attrs) el.setAttribute(a, attrs[a]);
    return el;
  }
  function finishFx() {
    clearTimeout(fx.timer);
    fx.anims.forEach(function (a) { try { a.cancel(); } catch (e) { /* already gone */ } });
    fx.nodes.forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
    fx.anims = []; fx.nodes = [];
    revealToken();
  }
  function revealToken() {
    if (!fx.k) return;
    var el = document.querySelector('.tile[data-k="' + fx.k + '"] > g[data-rule]');
    if (el) el.style.opacity = '';
    fx.k = null; ui.animK = null;
  }
  function anim(el, frames, opts) { var a = el.animate(frames, opts); fx.anims.push(a); return a; }
  function T(x, y, extra) { return 'translate(' + x + 'px,' + y + 'px)' + (extra ? ' ' + extra : ''); }
  // Keyframes per creature and skin (offsets relative to the tile centre, in board units).
  function arrivalFrames(c) {
    var X = skin === 'xmas';
    if (c === 'bee' && !X) return [ // figure-8 buzz, then settle
      { transform: T(-34, -30, 'rotate(-15deg)') }, { transform: T(26, -42, 'rotate(10deg)') }, { transform: T(30, -10, 'rotate(20deg)') },
      { transform: T(-26, -18, 'rotate(-10deg)') }, { transform: T(-22, -48, 'rotate(-20deg)') }, { transform: T(8, -16, 'rotate(8deg)') }, { transform: T(0, 0) }];
    if (c === 'frog' && !X) return [ // hop with squash-and-stretch
      { transform: T(-70, 0, 'scale(1,1)') }, { transform: T(-52, -6, 'scale(1.15,.8)'), offset: .12 }, { transform: T(-30, -62, 'scale(.85,1.2)'), offset: .42 },
      { transform: T(0, 0, 'scale(1.3,.7)'), offset: .72 }, { transform: T(0, -6, 'scale(.9,1.12)'), offset: .86 }, { transform: T(0, 0, 'scale(1,1)') }];
    if (c === 'hedgehog' && !X) return [ // rolls in as a ball, uncurls
      { transform: T(-90, 0, 'rotate(-720deg) scale(.72)') }, { transform: T(0, 0, 'rotate(0deg) scale(.72)'), offset: .62 },
      { transform: T(0, -8, 'scale(1.15)'), offset: .8 }, { transform: T(0, 0, 'scale(1)') }];
    if (c === 'butterfly' && !X) return [ // flutters down, wings flapping (scaleX)
      { transform: T(-20, -90, 'scale(1,1)') }, { transform: T(10, -70, 'scale(.35,1)') }, { transform: T(-12, -52, 'scale(1,1)') }, { transform: T(14, -36, 'scale(.35,1)') },
      { transform: T(-6, -20, 'scale(1,1)') }, { transform: T(4, -8, 'scale(.45,1)') }, { transform: T(0, 0, 'scale(1,1)') }];
    if (c === 'robin') { // swoops in from above with a bounce (Christmas: plus a hat wobble)
      var f = [{ transform: T(-80, -100, 'rotate(-25deg)') }, { transform: T(12, 6, 'rotate(8deg)'), offset: .5 }, { transform: T(0, -14, 'rotate(0deg)'), offset: .68 }, { transform: T(0, 0) , offset: .8 }];
      if (X) f.push({ transform: T(0, 0, 'rotate(-10deg)'), offset: .87 }, { transform: T(0, 0, 'rotate(7deg)'), offset: .94 });
      f.push({ transform: T(0, 0, 'rotate(0deg)') });
      return f;
    }
    if (c === 'hedgehog') return [ // reindeer leaps in an arc
      { transform: T(-90, 10, 'rotate(-12deg)') }, { transform: T(-45, -70, 'rotate(-6deg)'), offset: .45 }, { transform: T(0, 0, 'scale(1.2,.8)'), offset: .75 },
      { transform: T(0, -5, 'scale(.95,1.06)'), offset: .87 }, { transform: T(0, 0, 'scale(1)') }];
    if (c === 'bee') return [ // elf pops up
      { transform: T(0, 24, 'scale(0)') }, { transform: T(0, -10, 'scale(1.3)'), offset: .45 }, { transform: T(0, 2, 'scale(.92)'), offset: .65 }, { transform: T(0, 0, 'scale(1)') }];
    if (c === 'frog') return [ // penguin belly slide, then stands up
      { transform: T(-100, 6, 'rotate(-90deg)') }, { transform: T(-6, 6, 'rotate(-90deg)'), offset: .55 }, { transform: T(0, -6, 'rotate(10deg)'), offset: .78 }, { transform: T(0, 0, 'rotate(0deg)') }];
    return [ // gnome peeks up from below and nods
      { transform: T(0, 34, 'scale(1,.2)'), opacity: 0 }, { transform: T(0, 6, 'scale(1,.9)'), opacity: 1, offset: .35 }, { transform: T(0, 0, 'rotate(0deg)'), offset: .55 },
      { transform: T(0, 0, 'rotate(10deg)'), offset: .7 }, { transform: T(0, 0, 'rotate(-6deg)'), offset: .85 }, { transform: T(0, 0, 'rotate(0deg)') }];
  }
  // a few petals/leaves (garden) or snowflakes/glitter/confetti (Christmas) when the creature lands
  function particles(root, c) {
    var X = skin === 'xmas', n = X && c === 'bee' ? 12 : 8;
    var cols = X ? (c === 'bee' ? ['#b8302f', '#2f7a52', '#d6a531', '#3d6f8c', '#fff'] : ['#ffffff', '#e6f2fb', '#d6a531']) : ['#f4a6c1', '#fff7d6', '#7dbb55', '#f7d65c'];
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2 + Math.random() * .5, dist = 34 + Math.random() * 22, col = cols[i % cols.length], p;
      if (X && c !== 'bee') p = (i % 3 === 2) ? svgEl('polygon', { points: '0,-4 1.2,-1.2 4,0 1.2,1.2 0,4 -1.2,1.2 -4,0 -1.2,-1.2', fill: '#f3d27a' })
        : svgEl('circle', { r: 2.6, fill: col, stroke: '#b9d3e6', 'stroke-width': .8 });
      else if (X) p = svgEl('rect', { x: -2.5, y: -1.5, width: 5, height: 3, fill: col });
      else p = svgEl('ellipse', { rx: 3.6, ry: 1.8, fill: col, stroke: 'rgba(0,0,0,.12)', 'stroke-width': .5 });
      p.style.transformOrigin = '0 0';
      root.appendChild(p);
      var dx = Math.cos(a) * dist, dy = Math.sin(a) * dist - 10, fall = X ? 22 : 12, spin = (Math.random() * 360 - 180) + 'deg';
      anim(p, [{ transform: T(0, 0, 'rotate(0deg) scale(.4)'), opacity: 0 }, { transform: T(dx * .6, dy * .6, 'scale(1)'), opacity: 1, offset: .3 },
        { transform: T(dx, dy + fall, 'rotate(' + spin + ') scale(.8)'), opacity: 0 }], { duration: 900, delay: FX_MS * .55, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'both' });
    }
  }
  // Christmas: a small burst of snowflakes and stars around a score popup (x,y relative to the tile centre).
  function sparkle(root, x, y, delay, reduce, big) {
    if (skin !== 'xmas' || reduce) return;
    var n = big ? 9 : 6, cols = ['#ffffff', '#f3d27a', '#e6f2fb', '#d6a531'];
    for (var i = 0; i < n; i++) {
      var p, col = cols[i % cols.length];
      if (i % 2) p = svgEl('polygon', { points: starPts(0, 0, 4, 1.6), fill: col, stroke: '#b9d3e6', 'stroke-width': .4 });
      else p = svgEl('path', { d: 'M-3.5 0H3.5M-1.75 -3L1.75 3M-1.75 3L1.75 -3', stroke: col === '#f3d27a' ? '#e3b84a' : '#ffffff', 'stroke-width': 1.3, 'stroke-linecap': 'round', fill: 'none' });
      p.style.transformOrigin = '0 0';
      p.setAttribute('opacity', 0);
      root.appendChild(p);
      var a = (i / n) * Math.PI * 2 + Math.random() * .6, d = 16 + Math.random() * (big ? 20 : 14);
      var dx = Math.cos(a) * d, dy = Math.sin(a) * d * .8 - 6;
      anim(p, [{ transform: T(x, y, 'scale(.3) rotate(0deg)'), opacity: 0 }, { transform: T(x + dx, y + dy, 'scale(1) rotate(90deg)'), opacity: 1, offset: .35 },
        { transform: T(x + dx * 1.2, y + dy + 16, 'scale(.7) rotate(200deg)'), opacity: 0 }], { duration: 950, delay: delay, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'both' });
    }
  }
  function playPlacement(k, c, delta, gotSeed, others) {
    finishFx();
    var layer = document.getElementById('fxVp'), p = hexToPixel(k), reduce = reduceMQ.matches;
    var root = svgEl('g', { transform: 'translate(' + p[0].toFixed(1) + ',' + p[1].toFixed(1) + ')', class: 'fx' });
    var actor = svgEl('g', {});
    actor.innerHTML = tokenDisc(c, 21, true);
    actor.style.transformOrigin = '0 0';
    root.appendChild(actor);
    layer.appendChild(root);
    fx.nodes.push(root);
    fx.k = k;
    if (reduce) anim(actor, [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: .7 }, { transform: 'scale(1)', opacity: 1 }], { duration: 320, easing: 'ease-out', fill: 'both' });
    else {
      anim(actor, arrivalFrames(c), { duration: FX_MS, easing: 'cubic-bezier(.3,.6,.35,1)', fill: 'both' });
      particles(root, c);
    }
    // "+N" floats up from the tile (shown for every placement; "+0" is muted)
    var txt = (delta >= 0 ? '+' : '') + delta;
    var pts = svgEl('text', { class: 'fx-pts' + (delta > 0 ? '' : ' zero'), 'text-anchor': 'middle', y: -30 });
    pts.textContent = txt;
    root.appendChild(pts);
    anim(pts, reduce ? [{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 1, offset: .75 }, { opacity: 0 }]
      : [{ transform: T(0, 6), opacity: 0 }, { transform: T(0, -6), opacity: 1, offset: .25 }, { transform: T(0, -34), opacity: 1, offset: .75 }, { transform: T(0, -52), opacity: 0 }],
      { duration: FX_MS + 300, delay: reduce ? 0 : FX_MS * .45, easing: 'ease-out', fill: 'both' });
    if (delta > 0) sparkle(root, 0, -40, FX_MS * .55, reduce, true);
    if (gotSeed) seedFlourish(k, reduce);
    playDeltas(others, false);
    playSound(c);
    fx.timer = setTimeout(finishFx, FX_MS * 1.45 + 400);
  }
  // "+N" / "-N" badges over already-placed tiles and tokens whose score changed because of this placement.
  // Same timing and float-up animation as the placement's own "+N"; tile badges sit left, token badges right.
  function playDeltas(list, own) {
    if (!list || !list.length) return;
    var layer = document.getElementById('fxVp'), reduce = reduceMQ.matches;
    if (own) { clearTimeout(fx.timer); fx.timer = setTimeout(finishFx, FX_MS * 1.45 + 400); }
    list.forEach(function (it) {
      var p = hexToPixel(it.k), pos = it.delta > 0;
      var root = svgEl('g', { transform: 'translate(' + p[0].toFixed(1) + ',' + p[1].toFixed(1) + ')', class: 'fx fx-other' });
      var txt = svgEl('text', { class: 'fx-pts fx-delta ' + (pos ? 'up' : 'down'), 'text-anchor': 'middle', x: it.kind === 'tile' ? -14 : 14, y: -30 });
      txt.textContent = (pos ? '+' : '-') + Math.abs(it.delta);
      root.appendChild(txt);
      layer.appendChild(root);
      fx.nodes.push(root);
      anim(txt, reduce ? [{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 1, offset: .75 }, { opacity: 0 }]
        : [{ transform: T(0, 6), opacity: 0 }, { transform: T(0, -6), opacity: 1, offset: .25 }, { transform: T(0, -34), opacity: 1, offset: .75 }, { transform: T(0, -52), opacity: 0 }],
        { duration: FX_MS + 300, delay: reduce ? 0 : FX_MS * .45, easing: 'ease-out', fill: 'both' });
      sparkle(root, it.kind === 'tile' ? -14 : 14, -36, FX_MS * .55, reduce, false);
    });
  }
  // heart/star tile: the seed packet / gift sack flies to the HUD badge
  function seedFlourish(k, reduce) {
    var svg = $('#board').getBoundingClientRect(), p = hexToPixel(k), target = $('#hudSeeds').getBoundingClientRect();
    var x0 = svg.left + ui.view.x + p[0] * ui.view.s, y0 = svg.top + ui.view.y + p[1] * ui.view.s;
    var img = document.createElement('img');
    img.src = ART + 'icon_seed.webp'; img.alt = ''; img.className = 'fx-seed';
    img.style.left = (x0 - 16) + 'px'; img.style.top = (y0 - 16) + 'px';
    document.body.appendChild(img);
    fx.nodes.push(img);
    var dx = target.left + 18 - x0, dy = target.top + target.height / 2 - y0;
    anim(img, reduce ? [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }]
      : [{ transform: 'translate(0,0) scale(.4)', opacity: 0 }, { transform: 'translate(0,-40px) scale(1.4)', opacity: 1, offset: .3 },
        { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.7)', opacity: 1, offset: .92 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.5)', opacity: 0 }],
      { duration: 1100, delay: reduce ? 0 : FX_MS * .5, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'both' });
    anim($('#hudSeeds'), [{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 400, delay: reduce ? 300 : FX_MS * .5 + 1000 });
  }

  // ---- sound: tiny synthesized cues (Web Audio), created lazily on the first user gesture ----
  var SOUND_KEY = 'havelykke.sound';
  var soundOn = (function () { try { return localStorage.getItem(SOUND_KEY) !== 'off'; } catch (e) { return true; } })();
  var actx = null, master = null;
  function ensureAudio() {
    if (actx || !soundOn) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { actx = new AC(); master = actx.createGain(); master.gain.value = 0.5; master.connect(actx.destination); } catch (e) { actx = null; }
  }
  function setSound(on) {
    soundOn = on;
    try { localStorage.setItem(SOUND_KEY, on ? 'on' : 'off'); } catch (e) { /* storage blocked */ }
    touchSettings();
    if (on) ensureAudio();
    renderSoundBtn();
  }
  function renderSoundBtn() {
    var b = $('#btnSound');
    if (!b) return;
    b.setAttribute('aria-checked', String(soundOn));
    b.title = t(soundOn ? 'soundOn' : 'soundOff');
  }
  function tone(type, f0, f1, t0, dur, vol) {
    var o = actx.createOscillator(), gn = actx.createGain(), now = actx.currentTime + t0;
    o.type = type; o.frequency.setValueAtTime(f0, now);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, now + dur);
    gn.gain.setValueAtTime(0.0001, now); gn.gain.exponentialRampToValueAtTime(vol, now + 0.015); gn.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(gn); gn.connect(master); o.start(now); o.stop(now + dur + 0.05);
    return o;
  }
  function noise(t0, dur, vol, freq) {
    var len = Math.floor(actx.sampleRate * dur), buf = actx.createBuffer(1, len, actx.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var s = actx.createBufferSource(), f = actx.createBiquadFilter(), gn = actx.createGain(), now = actx.currentTime + t0;
    s.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq || 1200; f.Q.value = 0.8; gn.gain.value = vol;
    s.connect(f); f.connect(gn); gn.connect(master); s.start(now);
  }
  function bell(t0, vol) { [2093, 3136, 4186].forEach(function (f, i) { tone('sine', f, 0, t0, 0.35 - i * 0.08, vol / (i + 1)); }); }
  function playSound(c) {
    if (!soundOn) return;
    ensureAudio();
    if (!actx) return;
    try {
      if (actx.state === 'suspended') actx.resume();
      if (skin === 'xmas') {
        bell(0.55, 0.05); bell(0.7, 0.035); bell(0.82, 0.025);
        if (c === 'hedgehog') { noise(0.5, 0.06, 0.12, 900); noise(0.62, 0.06, 0.1, 800); }
        else if (c === 'bee') tone('sine', 380, 900, 0.3, 0.14, 0.06);
        else if (c === 'frog') noise(0.05, 0.55, 0.05, 2500);
        else if (c === 'robin') { tone('sine', 2200, 3300, 0.55, 0.09, 0.04); tone('sine', 2600, 3600, 0.68, 0.08, 0.035); }
        else tone('triangle', 220, 196, 0.6, 0.22, 0.06);
        return;
      }
      if (c === 'bee') { var o = tone('sawtooth', 190, 0, 0, 0.75, 0.025), lfo = actx.createOscillator(), lg = actx.createGain(); lfo.frequency.value = 22; lg.gain.value = 18; lfo.connect(lg); lg.connect(o.frequency); lfo.start(); lfo.stop(actx.currentTime + 0.8); }
      else if (c === 'frog') { tone('sine', 700, 260, 0.82, 0.12, 0.08); tone('sine', 520, 240, 0.95, 0.1, 0.05); }
      else if (c === 'hedgehog') { noise(0.1, 0.5, 0.05, 600); tone('sine', 150, 110, 0.75, 0.16, 0.07); }
      else if (c === 'butterfly') { tone('triangle', 1200, 1500, 0.4, 0.08, 0.03); tone('triangle', 1350, 1700, 0.75, 0.08, 0.025); }
      else { tone('sine', 2000, 3200, 0.6, 0.1, 0.04); tone('sine', 2400, 3400, 0.74, 0.09, 0.035); }
    } catch (e) { /* audio unavailable */ }
  }

  // ---------- version & changelog ----------
  var SEEN_KEY = 'havelykke.seenVersion';
  function seenVersion() { try { return localStorage.getItem(SEEN_KEY); } catch (e) { return CL.VERSION; } }
  function renderVersion() {
    var b = $('#btnVersion');
    b.textContent = 'v' + CL.VERSION;
    b.title = t('versionLbl', { v: CL.VERSION }) + ' · ' + t('news');
    b.setAttribute('aria-label', b.title);
    var fresh = seenVersion() !== CL.VERSION;
    $('#btnMenu').classList.toggle('has-news', fresh);
    $('#btnNews').classList.toggle('has-news', fresh);
  }
  function fillNews() {
    var h = '<h2>' + t('news') + '</h2><p class="small">' + t('versionLbl', { v: CL.VERSION }) + '</p>';
    CL.CHANGELOG.forEach(function (e, i) {
      var d = new Date(e.date + 'T12:00:00');
      h += '<section class="release' + (i === 0 ? ' latest' : '') + '"><h3>' + e.version + (i === 0 ? ' <span class="thisgame">' + t('newMark') + '</span>' : '') +
        ' <small>' + esc(d.toLocaleDateString(lang === 'da' ? 'da-DK' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })) + '</small></h3><ul>' +
        (e.items[lang] || e.items.da).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></section>';
    });
    $('#dNews').innerHTML = h.replace('<h2>' + t('news') + '</h2>', '');
  }
  function markNewsSeen() {
    var was = seenVersion();
    try { localStorage.setItem(SEEN_KEY, CL.VERSION); } catch (e) { /* storage blocked */ }
    if (was !== CL.VERSION) touchSettings();
    renderVersion(); renderMenuRows();
  }

  // ---------- side drawer: a stack of pages (root → sub-pages), Esc / swipe-back go one level up ----------
  var MENU_ICONS = {
    plus: '<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
    flag: '<path d="M6 3v18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M7 4h11l-3 4 3 4H7z" fill="currentColor" opacity=".85"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    cards: '<rect x="4" y="6" width="10" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 4h8a2 2 0 0 1 2 2v11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    spark: '<path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z" fill="currentColor" opacity=".85"/>',
    gear: '<circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
  };
  function mIcon(n) { return '<svg class="micon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">' + MENU_ICONS[n] + '</svg>'; }
  var CHEV = '<span class="mchev" aria-hidden="true">›</span>', EXT = '<span class="mchev ext" aria-hidden="true">↗</span>';
  function renderMenuRows() {
    document.querySelectorAll('#drawer .mrow').forEach(function (b) {
      var fresh = b.id === 'btnNews' && seenVersion() !== CL.VERSION;
      b.innerHTML = mIcon(b.getAttribute('data-icon')) + '<span class="mlabel">' + esc(t(b.getAttribute('data-label'))) + '</span>' +
        (fresh ? '<span class="news-dot" aria-hidden="true"></span>' : '') + (b.getAttribute('data-ext') ? EXT : CHEV);
      b.setAttribute('aria-label', t(b.getAttribute('data-label')) + (fresh ? ' (' + t('newMark') + ')' : ''));
    });
    $('#btnNew').innerHTML = mIcon('plus') + '<span>' + esc(t('newGame')) + '</span>';
    document.querySelectorAll('#drawer [data-back]').forEach(function (b) { b.innerHTML = '<span aria-hidden="true">‹</span> ' + esc(t('back')); });
    $('#langToggle').innerHTML = '<div class="skin-toggle" role="radiogroup" aria-labelledby="langLbl">' + [['da', 'Dansk'], ['en', 'English']].map(function (l) {
      return '<button type="button" role="radio" lang="' + l[0] + '" aria-checked="' + (lang === l[0]) + '" data-lang="' + l[0] + '">' + l[1] + '</button>';
    }).join('') + '</div>';
  }
  var menuStack = []; // [{ page, opener }]
  function showPage(name) {
    document.querySelectorAll('#drawer .dpage').forEach(function (p) {
      var on = p.getAttribute('data-page') === name;
      p.hidden = !on;
      if (on) { p.classList.remove('enter', 'leave'); void p.offsetWidth; p.classList.add(menuStack.length ? 'enter' : 'leave'); }
    });
    $('#drawer').scrollTop = 0;
  }
  function fillPage(name, fresh) {
    if (name === 'challenges') $('#dChallenges').innerHTML = challengeList();
    else if (name === 'gamerules') {
      var scn = g.scenario ? HL.scenarioById(g.scenario) : null;
      $('#dGameRules').innerHTML = (scn ? '<div class="drawer-goals"><h3>' + challengeLabel(scn) + '</h3>' + goalsHTML(scn, true) + '</div>' : '') +
        '<div class="start-cards one">' + HL.CREATURES.map(ruleCard).join('') + '</div>';
    } else if (name === 'news') { fillNews(); markNewsSeen(); }
    else if (name === 'highscores') fillScores($('#dScores'), fresh);
  }
  function openPage(name, opener) {
    hidePop();
    menuStack.push({ page: name, opener: opener || null });
    fillPage(name, true); showPage(name);
    var back = document.querySelector('#drawer .dpage[data-page="' + name + '"] [data-back]');
    if (back) back.focus();
  }
  function closePage() {
    var top = menuStack.pop();
    showPage(menuStack.length ? menuStack[menuStack.length - 1].page : 'root');
    if (top && top.opener && top.opener.isConnected) top.opener.focus();
  }
  function openDrawer(page) {
    renderScore(); renderHud(); renderMenuRows();
    menuStack = [];
    showPage('root');
    openDlg($('#drawer'));
    if (page) openPage(page);
  }

  // ---------- optional Google sign-in, cloud sync and highscores (Firebase) ----------
  // Only over http(s) with a config; on file:// or without config nothing about login is shown at all.
  var cloud = { cfg: !!window.HAVELYKKE_FIREBASE && /^https?:$/.test(location.protocol), ready: false, failed: false, user: null, status: '', applying: false, saveT: 0, hs: {} };
  var SET_AT_KEY = 'havelykke.settingsAt';
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  // any settings change: remember when (for last-write-wins) and write through to the cloud
  function touchSettings() {
    if (cloud.applying) return;
    try { localStorage.setItem(SET_AT_KEY, String(Date.now())); } catch (e) { /* storage blocked */ }
    cloudSave();
  }
  function localUser() {
    return { progress: prog, settings: { skin: skin, lang: lang, sound: soundOn ? 'on' : 'off', seenVersion: lsGet(SEEN_KEY) || '', updatedAt: +(lsGet(SET_AT_KEY) || 0) } };
  }
  function setCloudStatus(s) { cloud.status = s; renderAccount(); }
  function cloudSave() {
    if (!cloud.user || !window.HLCloud) return;
    clearTimeout(cloud.saveT);
    cloud.saveT = setTimeout(function () {
      setCloudStatus('syncing');
      var u = localUser();
      window.HLCloud.saveUser(cloud.user.uid, { progress: u.progress, settings: u.settings, updatedAt: Date.now() })
        .then(function () { setCloudStatus(navigator.onLine === false ? 'offline' : 'synced'); })
        .catch(function () { setCloudStatus('offline'); });
    }, 700);
  }
  function applySettings(st) {
    cloud.applying = true;
    try {
      if (st.skin && THEMES[st.skin] && st.skin !== skin) setSkin(st.skin);
      if (st.lang && L.I18N[st.lang] && st.lang !== lang) { lang = st.lang; saveLang(); applyStaticText(); }
      if (st.sound) setSound(st.sound !== 'off');
      if (st.seenVersion != null) { try { localStorage.setItem(SEEN_KEY, st.seenVersion); } catch (e) { /* storage blocked */ } renderVersion(); }
      try { localStorage.setItem(SET_AT_KEY, String(st.updatedAt || 0)); } catch (e) { /* storage blocked */ }
    } finally { cloud.applying = false; }
  }
  function onCloudUser(u) {
    cloud.user = u;
    cloud.hs = {};
    if (!u) { setCloudStatus(''); refreshCloudViews(); return; }
    setCloudStatus('syncing');
    window.HLCloud.loadUser(u.uid).then(function (remote) {
      var merged = HLSync.mergeUser(localUser(), remote || {});
      prog = merged.progress; saveProg();
      applySettings(merged.settings);
      if (g) render();
      cloudSave();
    }).catch(function () { setCloudStatus('offline'); });
    postLastGame(); // a game that just ended while signed out gets posted now
    refreshCloudViews();
  }
  function startCloud() {
    if (!cloud.cfg) return;
    window.addEventListener('hlcloud-ready', function () { cloud.ready = true; window.HLCloud.onAuth(onCloudUser); refreshCloudViews(); });
    window.addEventListener('hlcloud-failed', function () { cloud.failed = true; refreshCloudViews(); });
    window.addEventListener('online', function () { if (cloud.user) cloudSave(); });
    window.addEventListener('offline', function () { if (cloud.user) setCloudStatus('offline'); });
    var s = document.createElement('script');
    s.type = 'module'; s.src = 'js/firebase-bridge.js';
    document.head.appendChild(s);
  }
  function signIn() {
    if (!window.HLCloud) return;
    window.HLCloud.signIn().catch(function (e) {
      if (e && /popup-closed-by-user|cancelled/.test(e.code || '')) return;
      toastQ.push(t('signInFailed')); nextToast();
    });
  }
  var G_LOGO = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M23 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.5z"/><path fill="#34A853" d="M12 23.5c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.3 1.1-3.9 1.1-3 0-5.5-2-6.4-4.7H1.8v3A11.5 11.5 0 0 0 12 23.5z"/><path fill="#FBBC05" d="M5.6 14.2a6.9 6.9 0 0 1 0-4.4v-3H1.8a11.5 11.5 0 0 0 0 10.4z"/><path fill="#EA4335" d="M12 5c1.7 0 3.2.6 4.4 1.7l3.3-3.3A11.5 11.5 0 0 0 1.8 6.8l3.8 3A6.9 6.9 0 0 1 12 5z"/></svg>';
  function signInBtn(cls) {
    return '<button type="button" class="gbtn ' + (cls || '') + '" data-signin' + (cloud.ready ? '' : ' disabled') + '>' + G_LOGO + '<span>' + esc(t('signIn')) + '</span></button>';
  }
  function renderAccount() {
    var el = $('#account');
    if (!el) return;
    el.hidden = !cloud.cfg;
    if (!cloud.cfg) return;
    if (cloud.user) {
      var u = cloud.user, first = (u.name || '').split(/\s+/)[0] || '?';
      var st = cloud.status === 'syncing' ? t('syncing') : cloud.status === 'offline' ? t('offline') : cloud.status === 'synced' ? t('synced') + ' ✓' : '';
      el.innerHTML = '<div class="acct">' + (u.photo ? '<img class="avatar" src="' + esc(u.photo) + '" alt="" referrerpolicy="no-referrer">' : '<span class="avatar">' + esc(first.charAt(0)) + '</span>') +
        '<div class="acct-txt"><b>' + esc(first) + '</b><small class="sync ' + cloud.status + '">' + esc(st) + '</small></div>' +
        '<button type="button" class="btn ghost-btn small" data-signout>' + esc(t('signOut')) + '</button></div>';
    } else {
      el.innerHTML = cloud.failed ? '<p class="hint">' + esc(t('loginUnavailable')) + '</p>' : signInBtn('wide') + '<p class="hint">' + esc(t('localOnly')) + '</p>';
    }
  }
  function refreshCloudViews() {
    renderAccount();
    if ($('#startDlg').open) fillStart();
    if ($('#finalDlg').open) fillFinal();
    if ($('#drawer').open && menuStack.length && menuStack[menuStack.length - 1].page === 'highscores') fillScores($('#dScores'), true);
  }
  // ---- leaderboard posting at game end ----
  function postLastGame() {
    var lg = ui.lastGame;
    if (!lg || lg.post || !cloud.user || !window.HLCloud) return;
    lg.post = 'posting'; refreshCloudViews();
    var e = HLSync.scoreEntry({ uid: cloud.user.uid, displayName: cloud.user.name, score: lg.score, challengeId: lg.challengeId, theme: lg.theme, variants: lg.variants });
    window.HLCloud.postScore(e).then(function () { lg.post = 'posted'; cloud.hs = {}; refreshCloudViews(); })
      .catch(function () { lg.post = 'failed'; refreshCloudViews(); });
  }
  function finalCloudNote() {
    if (!cloud.cfg || !ui.lastGame) return '';
    var p = ui.lastGame.post;
    if (cloud.user) return '<p class="cloud-note ' + (p || '') + '">' + esc(t(p === 'posted' ? 'posted' : p === 'failed' ? 'postFailed' : 'posting')) + '</p>';
    if (cloud.failed) return '';
    return '<div class="cloud-note signed-out"><p>' + esc(t('notSignedIn')) + '</p>' + signInBtn() + '</div>';
  }
  // ---- highscores sub-page: free game top 20, each challenge top 10; own entries highlighted ----
  function fillScores(el, force) {
    if (!cloud.cfg || cloud.failed) { el.innerHTML = '<p class="hs-empty">' + esc(t('hsUnavailable')) + '</p>'; return; }
    var tab = ui.hsTab || 'free';
    var h = '<div class="skin-toggle hs-tabs" role="radiogroup" aria-label="' + esc(t('highscores')) + '">' +
      ['free', 'challenge'].map(function (m) {
        var on = m === 'free' ? tab === 'free' : tab !== 'free';
        return '<button type="button" role="radio" aria-checked="' + on + '" data-hstab="' + (m === 'free' ? 'free' : (tab !== 'free' ? tab : (g && g.scenario) || 1)) + '">' + esc(t(m === 'free' ? 'modeFree' : 'modeChallenge')) + '</button>';
      }).join('') + '</div>';
    if (tab !== 'free') {
      h += '<div class="hs-chips" role="radiogroup" aria-label="' + esc(t('modeChallenge')) + '">' + HL.SCENARIOS.concat(HL.CALENDAR).filter(function (s) { return unlocked(s.id) || s.id === +tab; }).map(function (s) {
        return '<button type="button" role="radio" aria-checked="' + (+tab === s.id) + '" data-hstab="' + s.id + '">' + challengeLabel(s) + '</button>';
      }).join('') + '</div>';
    }
    if (!cloud.user) h += '<div class="hs-banner"><span>' + esc(t('hsSignIn')) + '</span>' + signInBtn('small') + '</div>';
    var key = String(tab), c = cloud.hs[key];
    if (!cloud.ready) h += '<p class="hs-empty">' + esc(t('hsLoading')) + '</p>';
    else if (!c || (force && Date.now() - c.at > 30000)) {
      h += '<p class="hs-empty">' + esc(t('hsLoading')) + '</p>';
      if (!c || !c.loading) {
        cloud.hs[key] = { loading: true, at: Date.now(), rows: c ? c.rows : null };
        window.HLCloud.top(tab === 'free' ? 'free' : 'challenge', tab === 'free' ? null : tab, tab === 'free' ? 20 : 10)
          .then(function (rows) { cloud.hs[key] = { rows: rows, at: Date.now() }; })
          .catch(function () { cloud.hs[key] = { rows: null, err: true, at: Date.now() }; })
          .then(function () { if (!el.closest('.dpage').hidden) fillScores(el); });
      }
    } else if (c.loading && !c.rows) h += '<p class="hs-empty">' + esc(t('hsLoading')) + '</p>';
    else if (c.err) h += '<p class="hs-empty">' + esc(t('hsError')) + '</p>';
    else if (!c.rows.length) h += '<p class="hs-empty">' + esc(t('hsEmpty')) + '</p>';
    else {
      h += '<ol class="hs-list">' + c.rows.map(function (r, i) {
        var me = cloud.user && r.uid === cloud.user.uid;
        return '<li class="' + (me ? 'me' : '') + '"><span class="hs-rank">' + (i + 1) + '</span><span class="hs-name">' + esc(r.displayName || '?') + (me ? ' <small>(' + esc(t('hsYou')) + ')</small>' : '') + '</span><b class="hs-score">' + (+r.score || 0) + '</b></li>';
      }).join('') + '</ol>';
    }
    el.innerHTML = h;
  }

  // ---------- setup ----------
  function startGame(opts) {
    if (opts && opts.scenario && !unlocked(opts.scenario)) return;
    finishFx();
    g = HL.newGame(undefined, opts || null);
    ui.startView = 'rules'; ui.result = null; ui.restrHint = null; ui.lastGame = null;
    ui.signingIn = false; ui.startSignInMsg = null;
    resetMode();
    hidePop();
    ui.turnStart = null;
    ui.ghost = null; ui.tokPreview = null; ui.finalShown = false; ui.evIdx = 0; ui.startSeen = false;
    ui.mkt = 'deal'; ui.unwrap = null;
    render();
    fitView();
    flushEvents();
    showStart();
  }
  function deltaBadge() {
    if (!ui.preview) return '';
    var d = ui.preview.d, txt = (d > 0 ? '+' : '') + d, col = d > 0 ? '#4f8a3a' : d < 0 ? '#b5452c' : '#7d6a48';
    return '<g class="delta" transform="translate(24,-26)" aria-label="' + esc(t('placeGain', { n: txt, creature: t('creature_' + ui.preview.c) })) + '">' +
      '<circle r="14" fill="' + col + '" stroke="#fff8e6" stroke-width="2.5"/><text text-anchor="middle" dominant-baseline="central" y="0.5">' + txt + '</text></g>';
  }

  function init() {
    applySkin();
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-skin]');
      if (b) setSkin(b.getAttribute('data-skin'));
    });
    setupPanZoom();
    $('#market').addEventListener('click', onMarketClick);
    $('#actions').addEventListener('click', onActionClick);
    $('#sheetActions').addEventListener('click', onActionClick);
    $('#nurseryToggle').onclick = function () {
      if (!isPhone() || g.phase !== 'choose') return; // only the phone sheet collapses
      ui.sheetCollapsed = !ui.sheetCollapsed; renderMarket(); applyLayout();
    };
    $('#btnMenu').onclick = function () { openDrawer(); };
    document.addEventListener('click', function (e) {
      if (!e.target.closest) return;
      if (e.target.closest('[data-signin-start]')) startWithSignIn();
      else if (e.target.closest('[data-signin]')) signIn();
      else if (e.target.closest('[data-signout]')) window.HLCloud && window.HLCloud.signOut();
      else if (e.target.closest('[data-hstab]')) { ui.hsTab = e.target.closest('[data-hstab]').getAttribute('data-hstab'); fillScores($('#dScores'), true); }
    });
    $('#finalDlg').addEventListener('close', function () { ui.lastGame = null; });
    renderAccount();
    startCloud();
    $('#btnVersion').onclick = function () { openPage('news', this); };
    var drawer = $('#drawer');
    drawer.addEventListener('click', function (e) {
      var o = e.target.closest('[data-open]'), bk = e.target.closest('[data-back]'), l = e.target.closest('[data-lang]');
      if (o) openPage(o.getAttribute('data-open'), o);
      else if (bk) closePage();
      else if (l && l.getAttribute('data-lang') !== lang) { lang = l.getAttribute('data-lang'); saveLang(); applyStaticText(); render(); $('#langToggle [aria-checked="true"]').focus(); }
    });
    // Esc closes one layer at a time
    // (handled on keydown: a dialog's 'cancel' may be non-cancelable on repeated Esc presses)
    drawer.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menuStack.length) { e.preventDefault(); e.stopPropagation(); closePage(); }
    });
    drawer.addEventListener('cancel', function (e) { if (menuStack.length) { e.preventDefault(); closePage(); } });
    drawer.addEventListener('close', function () { menuStack = []; });
    // swipe right on a sub-page goes back one layer
    var sw = null;
    drawer.addEventListener('touchstart', function (e) { var p = e.touches[0]; sw = menuStack.length && e.touches.length === 1 ? { x: p.clientX, y: p.clientY } : null; }, { passive: true });
    drawer.addEventListener('touchend', function (e) {
      var p = e.changedTouches[0];
      if (sw && p && p.clientX - sw.x > 70 && Math.abs(p.clientY - sw.y) < 50) closePage();
      sw = null;
    }, { passive: true });
    // challenge rows inside the drawer start that challenge
    $('#dChallenges').addEventListener('click', function (e) {
      var r = e.target.closest('[data-scn]');
      if (!r || r.disabled) return;
      if (!gameInProgress() || window.confirm(t('confirmChallenge'))) { drawer.close(); startGame({ scenario: +r.getAttribute('data-scn') }); }
    });
    $('#btnSound').onclick = function () { setSound(!soundOn); };
    // the AudioContext may only start after a user gesture
    ['pointerdown', 'keydown'].forEach(function (ev) { document.addEventListener(ev, ensureAudio, { capture: true, passive: true }); });
    $('#hudGoals').onclick = function () { openDrawer(); };
    $('#startBody').addEventListener('click', onStartClick);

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
    $('#btnRules').onclick = function () { $('#drawer').close(); fillRules(); openDlg($('#rulesDlg')); };
    $('#btnCloseRules').onclick = function () { $('#rulesDlg').close(); };
    $('#btnNew').onclick = function () {
      var started = g && (g.turn > 1 || g.phase !== 'choose') && g.phase !== 'end';
      if (!started || window.confirm(t('confirmNew'))) { $('#drawer').close(); startGame(); }
    };
    $('#zIn').onclick = function () { var r = $('#board').getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, ui.view.s * 1.25); };
    $('#zOut').onclick = function () { var r = $('#board').getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, ui.view.s / 1.25); };
    $('#zFit').onclick = function () { fitView(true); };
    $('#zPlace').onclick = confirmPlace;
    $('#zUndo').onclick = doUndo;
    document.querySelectorAll('dialog').forEach(function (d) {
      d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    });
    document.addEventListener('keydown', function (e) {
      if (document.querySelector('dialog[open]')) return;
      var k = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey || e.altKey) return;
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
    var pending = null;
    try { pending = JSON.parse(ssGet('havelykke.pendingStart') || 'null'); } catch (e) { pending = null; }
    ssSet('havelykke.pendingStart', null);
    startGame(pending && pending.scenario && unlocked(+pending.scenario) ? { scenario: +pending.scenario } : null);
  }
  // exposed for headless checks
  window.HavelykkeUI = { get game() { return g; }, get lang() { return lang; }, ui: ui, render: render };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
