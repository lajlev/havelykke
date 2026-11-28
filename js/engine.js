/* Havelykke – game engine (pure logic, no DOM). Works in browser (window.HL) and Node (module.exports). */
(function (root) {
  'use strict';

  var TERRAINS = ['veg', 'flower', 'pond', 'herb', 'orchard'];
  var CREATURES = ['bee', 'hedgehog', 'frog', 'butterfly', 'robin'];
  // Which creatures each garden terrain attracts (each creature likes exactly 3 terrains).
  var AFFINITY = {
    veg: ['hedgehog', 'robin', 'bee'],
    flower: ['bee', 'butterfly', 'hedgehog'],
    pond: ['frog', 'butterfly', 'robin'],
    herb: ['bee', 'butterfly', 'frog'],
    orchard: ['hedgehog', 'robin', 'frog']
  };
  // Axial directions, pointy-top hexes. Direction i points at screen angle -60*i degrees.
  var DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

  var TURNS = 20;
  var SOLO_TILES = 43;
  var TOKENS_PER_CREATURE = 20;
  var BIG_GROUP = 7;       // terrain group size that earns the solo bonus
  var BIG_GROUP_BONUS = 2;

  // Point tables (index = count). Values beyond the table use the last entry.
  var TABLES = {
    hedgehog: [0, 5, 11, 18, 26],          // by number of pairs (4+ = 26, +8 per extra pair)
    bee: [0, 2, 5, 9, 14],                 // by line length (max 4)
    frog: [0, 2, 5, 8, 12, 16, 21, 26],    // by chain length (7+ = 26)
    robin: [0, 2, 5, 8, 11, 14, 18, 22, 26] // by number of lone robins (8+ = 26)
  };
  var RATINGS = [0, 60, 70, 80, 90, 100, 110];

  function key(q, r) { return q + ',' + r; }
  function parseKey(k) { var p = k.split(','); return [+p[0], +p[1]]; }
  function neighborKeys(k) {
    var p = parseKey(k);
    return DIRS.map(function (d) { return key(p[0] + d[0], p[1] + d[1]); });
  }

  // Seeded RNG (mulberry32)
  function makeRng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rand) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  function sortCreatures(list) {
    return list.slice().sort(function (a, b) { return CREATURES.indexOf(a) - CREATURES.indexOf(b); });
  }
  function unique(list) { return list.filter(function (x, i) { return list.indexOf(x) === i; }); }

  // ---------- Tiles ----------
  // Tile: {id, terrains:[A] or [A,B], creatures:[...], keystone:boolean}
  // Rotation r (0-5): for dual tiles, edges r, r+1, r+2 are terrain A, the rest terrain B.
  function tileEdges(tile, rot) {
    var e = [];
    for (var i = 0; i < 6; i++) {
      if (tile.terrains.length === 1) e.push(tile.terrains[0]);
      else e.push(((i - (rot || 0) + 6) % 6) < 3 ? tile.terrains[0] : tile.terrains[1]);
    }
    return e;
  }

  function buildAllTiles(rand) {
    var tiles = [], id = 0;
    TERRAINS.forEach(function (t, ti) {
      for (var k = 0; k < 5; k++) {
        tiles.push({ id: 't' + (id++), terrains: [t], creatures: [AFFINITY[t][(k + ti) % 3]], keystone: true });
      }
    });
    for (var a = 0; a < TERRAINS.length; a++) {
      for (var b = a + 1; b < TERRAINS.length; b++) {
        var A = TERRAINS[a], B = TERRAINS[b];
        var pool = unique(AFFINITY[A].concat(AFFINITY[B]));
        for (var k2 = 0; k2 < 6; k2++) {
          var n = k2 % 2 === 0 ? 2 : 3;
          var picked = shuffle(pool.slice(), rand).slice(0, n);
          tiles.push({ id: 't' + (id++), terrains: [A, B], creatures: sortCreatures(picked), keystone: false });
        }
      }
    }
    return tiles; // 25 keystones + 60 dual tiles = 85
  }

  // 3-tile starter that covers all five terrains: one keystone + two dual tiles.
  function buildStarter(rand) {
    var order = shuffle(TERRAINS.slice(), rand);
    var ks = order[0];
    var c = AFFINITY[ks][Math.floor(rand() * 3)];
    function dual(A, B) {
      var pool = unique(AFFINITY[A].concat(AFFINITY[B]));
      return { terrains: [A, B], creatures: sortCreatures(shuffle(pool, rand).slice(0, 3)), keystone: false };
    }
    var s = [
      { id: 's0', terrains: [ks], creatures: [c], keystone: true },
      Object.assign({ id: 's1' }, dual(order[1], order[2])),
      Object.assign({ id: 's2' }, dual(order[3], order[4]))
    ];
    return [
      { pos: key(0, 0), tile: s[0], rot: 0 },
      { pos: key(-1, 1), tile: s[1], rot: 3 },
      { pos: key(0, 1), tile: s[2], rot: 5 }
    ];
  }

  // ---------- Game ----------
  function newGame(seed) {
    if (seed == null) seed = Math.floor(Math.random() * 1e9);
    var rand = makeRng(seed);
    var all = shuffle(buildAllTiles(rand), rand);
    var g = {
      seed: seed,
      turn: 1,
      maxTurns: TURNS,
      phase: 'choose',          // choose | placeTile | placeToken | end
      deck: all.slice(0, SOLO_TILES),
      bag: [],
      market: { tiles: [], tokens: [] },
      board: {},
      nature: 0,
      held: null,               // {tile, token, tileIdx, tokenIdx, free:boolean, placedAt}
      threeWipeUsed: false,
      events: [],
      _rand: rand
    };
    CREATURES.forEach(function (c) { for (var i = 0; i < TOKENS_PER_CREATURE; i++) g.bag.push(c); });
    buildStarter(rand).forEach(function (s) { g.board[s.pos] = { tile: s.tile, rot: s.rot, token: null }; });
    for (var i = 0; i < 4; i++) { g.market.tiles.push(drawTile(g)); g.market.tokens.push(drawToken(g)); }
    autoOverpopulation(g);
    return g;
  }

  function drawTile(g) { return g.deck.length ? g.deck.shift() : null; }
  function drawToken(g) {
    if (!g.bag.length) return null;
    var i = Math.floor(g._rand() * g.bag.length);
    return g.bag.splice(i, 1)[0];
  }
  function emit(g, type, params) { g.events.push({ type: type, params: params || {} }); }

  function tokenCounts(tokens) {
    var c = {};
    tokens.forEach(function (t) { if (t) c[t] = (c[t] || 0) + 1; });
    return c;
  }
  // Replace the market tokens at the given indices; wiped tokens return to the bag afterwards.
  function wipeTokens(g, idxs) {
    var aside = [];
    idxs.forEach(function (i) { if (g.market.tokens[i]) { aside.push(g.market.tokens[i]); g.market.tokens[i] = null; } });
    idxs.forEach(function (i) { g.market.tokens[i] = drawToken(g); });
    aside.forEach(function (t) { g.bag.push(t); });
  }
  // All four the same: wipe automatically (repeat while it keeps happening).
  function autoOverpopulation(g) {
    for (var guard = 0; guard < 30; guard++) {
      var t = g.market.tokens;
      if (t.length === 4 && t[0] && t.every(function (x) { return x === t[0]; })) {
        emit(g, 'auto', { creature: t[0] });
        wipeTokens(g, [0, 1, 2, 3]);
      } else return;
    }
  }
  // Creature appearing exactly 3 times in the market, if the optional wipe is available.
  function threeOfAKind(g) {
    if (g.phase !== 'choose' || g.threeWipeUsed) return null;
    var c = tokenCounts(g.market.tokens);
    for (var k in c) if (c[k] === 3) return k;
    return null;
  }
  function wipeThree(g) {
    var c = threeOfAKind(g);
    if (!c) return false;
    var idxs = [];
    g.market.tokens.forEach(function (t, i) { if (t === c) idxs.push(i); });
    wipeTokens(g, idxs);
    g.threeWipeUsed = true;
    emit(g, 'three', { creature: c });
    autoOverpopulation(g);
    return true;
  }
  function natureWipe(g, idxs) {
    if (g.phase !== 'choose' || g.nature < 1 || !idxs || !idxs.length) return false;
    g.nature--;
    wipeTokens(g, idxs);
    emit(g, 'natureWipe', { n: idxs.length });
    autoOverpopulation(g);
    return true;
  }

  function selectPair(g, i) {
    if (g.phase !== 'choose' || !g.market.tiles[i]) return false;
    g.held = { tile: g.market.tiles[i], token: g.market.tokens[i], tileIdx: i, tokenIdx: i, free: false };
    g.phase = 'placeTile';
    return true;
  }
  function natureSelect(g, ti, ki) {
    if (g.phase !== 'choose' || g.nature < 1 || !g.market.tiles[ti]) return false;
    g.nature--;
    g.held = { tile: g.market.tiles[ti], token: g.market.tokens[ki], tileIdx: ti, tokenIdx: ki, free: true };
    g.phase = 'placeTile';
    return true;
  }
  function cancelSelection(g) {
    if (g.phase !== 'placeTile' || !g.held) return false;
    if (g.held.free) g.nature++;
    g.held = null;
    g.phase = 'choose';
    return true;
  }

  function isValidTilePos(board, k) {
    if (board[k]) return false;
    return neighborKeys(k).some(function (n) { return !!board[n]; });
  }
  function validTilePositions(board) {
    var out = {};
    Object.keys(board).forEach(function (k) {
      neighborKeys(k).forEach(function (n) { if (!board[n]) out[n] = true; });
    });
    return Object.keys(out);
  }
  function placeTile(g, k, rot) {
    if (g.phase !== 'placeTile' || !isValidTilePos(g.board, k)) return false;
    g.board[k] = { tile: g.held.tile, rot: ((rot % 6) + 6) % 6, token: null };
    g.held.placedAt = k;
    g.phase = 'placeToken';
    if (!g.held.token || validTokenTargets(g.board, g.held.token).length === 0) emit(g, 'noTarget', { creature: g.held.token });
    return true;
  }
  function canHoldToken(cell, creature) {
    return !!cell && !cell.token && cell.tile.creatures.indexOf(creature) >= 0;
  }
  function validTokenTargets(board, creature) {
    if (!creature) return [];
    return Object.keys(board).filter(function (k) { return canHoldToken(board[k], creature); });
  }
  function placeToken(g, k) {
    if (g.phase !== 'placeToken' || !g.held.token || !canHoldToken(g.board[k], g.held.token)) return false;
    var cell = g.board[k];
    cell.token = g.held.token;
    if (cell.tile.keystone) { g.nature++; emit(g, 'seed', {}); }
    endTurn(g);
    return true;
  }
  function discardToken(g) {
    if (g.phase !== 'placeToken') return false;
    if (g.held.token) g.bag.push(g.held.token);
    emit(g, 'discard', { creature: g.held.token });
    endTurn(g);
    return true;
  }

  // Solo refill: market slot 0 is next to the draw stacks. Remove what was taken, discard the
  // remaining tile and token furthest from the stacks, slide the rest away from the stacks, refill.
  function soloRefill(list, takenIdx, drawFn) {
    var rest = [];
    list.forEach(function (x, i) { if (i !== takenIdx) rest.push(x); });
    var removed = rest.pop(); // furthest from stacks
    var out = [drawFn(), drawFn()].concat(rest);
    return { list: out, removed: removed };
  }
  function endTurn(g) {
    var h = g.held;
    if (g.turn >= g.maxTurns) {
      // last turn: the season ends, no refill needed
      g.market.tiles[h.tileIdx] = null;
      g.market.tokens[h.tokenIdx] = null;
      g.held = null;
      g.phase = 'end';
      return;
    }
    var tr = soloRefill(g.market.tiles, h.tileIdx, function () { return drawTile(g); });
    var kr = soloRefill(g.market.tokens, h.tokenIdx, function () { return drawToken(g); });
    g.market.tiles = tr.list;
    g.market.tokens = kr.list;
    g.held = null;
    g.threeWipeUsed = false;
    g.turn++;
    g.phase = 'choose';
    autoOverpopulation(g);
  }

  // ---------- Scoring ----------
  function tokenKeys(board, creature) {
    return Object.keys(board).filter(function (k) { return board[k].token === creature; });
  }
  function components(keys) {
    var set = {}; keys.forEach(function (k) { set[k] = true; });
    var seen = {}, comps = [];
    keys.forEach(function (k) {
      if (seen[k]) return;
      var comp = [], stack = [k]; seen[k] = true;
      while (stack.length) {
        var c = stack.pop(); comp.push(c);
        neighborKeys(c).forEach(function (n) { if (set[n] && !seen[n]) { seen[n] = true; stack.push(n); } });
      }
      comps.push(comp);
    });
    return comps;
  }
  function tableValue(tbl, n) { return n < tbl.length ? tbl[n] : tbl[tbl.length - 1]; }

  // Hedgehogs: groups of exactly 2. Points by number of pairs.
  function scoreHedgehog(board) {
    var pairs = components(tokenKeys(board, 'hedgehog')).filter(function (c) { return c.length === 2; }).length;
    var t = TABLES.hedgehog;
    var pts = pairs < t.length ? t[pairs] : t[t.length - 1] + (pairs - (t.length - 1)) * 8;
    return { points: pts, count: pairs };
  }

  // Bees: split bees into straight lines (max 4 long, any direction) for the best total.
  function scoreBee(board) {
    var comps = components(tokenKeys(board, 'bee'));
    var total = 0, lines = [];
    comps.forEach(function (comp) {
      var best = bestLines(comp);
      total += best.points;
      lines = lines.concat(best.lines);
    });
    return { points: total, count: lines.length, lines: lines };
  }
  function bestLines(cells) {
    var memo = {};
    var maxLen = TABLES.bee.length - 1;
    function solve(rem) {
      if (!rem.length) return { points: 0, lines: [] };
      var mk = rem.join('|');
      if (memo[mk]) return memo[mk];
      var set = {}; rem.forEach(function (k) { set[k] = true; });
      var c = rem[0];
      var p = parseKey(c);
      var best = null, tried = {};
      for (var d = 0; d < 3; d++) {
        var D = DIRS[d];
        // maximal run through c along axis d
        var back = 0; while (set[key(p[0] - D[0] * (back + 1), p[1] - D[1] * (back + 1))]) back++;
        var fwd = 0; while (set[key(p[0] + D[0] * (fwd + 1), p[1] + D[1] * (fwd + 1))]) fwd++;
        for (var s = -back; s <= 0; s++) {
          for (var e = 0; e <= fwd; e++) {
            var len = e - s + 1;
            if (len > maxLen) continue;
            var seg = [];
            for (var i = s; i <= e; i++) seg.push(key(p[0] + D[0] * i, p[1] + D[1] * i));
            var sig = seg.slice().sort().join('|');
            if (tried[sig]) continue;
            tried[sig] = true;
            var rest = rem.filter(function (k) { return seg.indexOf(k) < 0; });
            var sub = solve(rest);
            var pts = TABLES.bee[len] + sub.points;
            if (!best || pts > best.points) best = { points: pts, lines: [seg].concat(sub.lines) };
          }
        }
      }
      memo[mk] = best;
      return best;
    }
    return solve(cells.slice().sort());
  }

  // Frogs: chains where every frog touches at most 2 other frogs. Points by chain length.
  function scoreFrog(board) {
    var keys = tokenKeys(board, 'frog');
    var set = {}; keys.forEach(function (k) { set[k] = true; });
    var pts = 0, chains = 0;
    components(keys).forEach(function (comp) {
      var ok = comp.every(function (k) {
        return neighborKeys(k).filter(function (n) { return set[n]; }).length <= 2;
      });
      if (ok) { chains++; pts += tableValue(TABLES.frog, comp.length); }
    });
    return { points: pts, count: chains };
  }

  // Robins: each robin with no robin neighbour counts. Points by number of lone robins.
  function scoreRobin(board) {
    var keys = tokenKeys(board, 'robin');
    var set = {}; keys.forEach(function (k) { set[k] = true; });
    var lone = keys.filter(function (k) { return !neighborKeys(k).some(function (n) { return set[n]; }); }).length;
    return { points: tableValue(TABLES.robin, lone), count: lone };
  }

  // Butterflies: 1 point per different creature type next to each butterfly (butterflies count too).
  function scoreButterfly(board) {
    var keys = tokenKeys(board, 'butterfly');
    var pts = 0;
    keys.forEach(function (k) {
      var types = {};
      neighborKeys(k).forEach(function (n) { if (board[n] && board[n].token) types[board[n].token] = true; });
      pts += Object.keys(types).length;
    });
    return { points: pts, count: keys.length };
  }

  // Terrain: largest group of tiles connected through matching edges.
  function largestTerrainGroup(board, terrain) {
    var keys = Object.keys(board).filter(function (k) { return board[k].tile.terrains.indexOf(terrain) >= 0; });
    var seen = {}, best = 0;
    keys.forEach(function (k) {
      if (seen[k]) return;
      var size = 0, stack = [k]; seen[k] = true;
      while (stack.length) {
        var c = stack.pop(); size++;
        var ec = tileEdges(board[c].tile, board[c].rot);
        var p = parseKey(c);
        for (var i = 0; i < 6; i++) {
          if (ec[i] !== terrain) continue;
          var n = key(p[0] + DIRS[i][0], p[1] + DIRS[i][1]);
          if (!board[n] || seen[n]) continue;
          var en = tileEdges(board[n].tile, board[n].rot);
          if (en[(i + 3) % 6] === terrain) { seen[n] = true; stack.push(n); }
        }
      }
      if (size > best) best = size;
    });
    return best;
  }

  var CREATURE_SCORERS = { bee: scoreBee, hedgehog: scoreHedgehog, frog: scoreFrog, butterfly: scoreButterfly, robin: scoreRobin };

  function scoreBoard(board, nature) {
    var res = { creatures: {}, terrains: {}, nature: nature || 0, creatureTotal: 0, terrainTotal: 0, total: 0 };
    CREATURES.forEach(function (c) {
      var s = CREATURE_SCORERS[c](board);
      res.creatures[c] = s;
      res.creatureTotal += s.points;
    });
    TERRAINS.forEach(function (t) {
      var size = largestTerrainGroup(board, t);
      var bonus = size >= BIG_GROUP ? BIG_GROUP_BONUS : 0;
      res.terrains[t] = { largest: size, bonus: bonus, points: size + bonus };
      res.terrainTotal += size + bonus;
    });
    res.total = res.creatureTotal + res.terrainTotal + res.nature;
    return res;
  }
  function score(g) { return scoreBoard(g.board, g.nature); }
  function ratingIndex(total) {
    var idx = 0;
    RATINGS.forEach(function (th, i) { if (total >= th) idx = i; });
    return idx;
  }

  var HL = {
    TERRAINS: TERRAINS, CREATURES: CREATURES, AFFINITY: AFFINITY, DIRS: DIRS, TABLES: TABLES, RATINGS: RATINGS,
    TURNS: TURNS, SOLO_TILES: SOLO_TILES, BIG_GROUP: BIG_GROUP, BIG_GROUP_BONUS: BIG_GROUP_BONUS,
    key: key, parseKey: parseKey, neighborKeys: neighborKeys, makeRng: makeRng,
    tileEdges: tileEdges, buildAllTiles: buildAllTiles, buildStarter: buildStarter,
    newGame: newGame, threeOfAKind: threeOfAKind, wipeThree: wipeThree, natureWipe: natureWipe,
    selectPair: selectPair, natureSelect: natureSelect, cancelSelection: cancelSelection,
    isValidTilePos: isValidTilePos, validTilePositions: validTilePositions, placeTile: placeTile,
    canHoldToken: canHoldToken, validTokenTargets: validTokenTargets, placeToken: placeToken, discardToken: discardToken,
    soloRefill: soloRefill, components: components,
    scoreHedgehog: scoreHedgehog, scoreBee: scoreBee, scoreFrog: scoreFrog, scoreRobin: scoreRobin, scoreButterfly: scoreButterfly,
    largestTerrainGroup: largestTerrainGroup, scoreBoard: scoreBoard, score: score, ratingIndex: ratingIndex
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = HL;
  else root.HL = HL;
})(this);
