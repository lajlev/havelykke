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
    var rand = function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    rand.getState = function () { return s; };   // lets undo rewind the generator
    rand.setState = function (v) { s = v | 0; };
    return rand;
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
  // opts.scenario: a challenge id (1–15); its variants replace the random draw.
  function newGame(seed, opts) {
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
      undo: null,               // one-level undo snapshot of the last tile placement (see placeTile)
      _rand: rand
    };
    CREATURES.forEach(function (c) { for (var i = 0; i < TOKENS_PER_CREATURE; i++) g.bag.push(c); });
    buildStarter(rand).forEach(function (s) { g.board[s.pos] = { tile: s.tile, rot: s.rot, token: null }; });
    for (var i = 0; i < 4; i++) { g.market.tiles.push(drawTile(g)); g.market.tokens.push(drawToken(g)); }
    autoOverpopulation(g);
    g.variants = drawVariants(rand); // drawn last so the deck order for a seed is unchanged
    g.scenario = null;
    var sc = opts && opts.scenario ? scenarioById(opts.scenario) : null;
    if (sc) { g.scenario = sc.id; g.variants = Object.assign({}, sc.variants); }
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
    if (tileRestriction(g, k, g.held.tile, rot) && !tileRestrictionWaived(g, g.held.tile)) return false;
    g.undo = takeSnapshot(g);
    g.board[k] = { tile: g.held.tile, rot: ((rot % 6) + 6) % 6, token: null };
    g.held.placedAt = k;
    g.phase = 'placeToken';
    if (!g.held.token || tokenTargets(g, g.held.token).length === 0) emit(g, 'noTarget', { creature: g.held.token });
    return true;
  }
  // One-level undo. The snapshot is taken just before a tile is placed and dropped as soon as the
  // turn ends (endTurn draws the next market), so it only ever covers the placed tile.
  function takeSnapshot(g) {
    return {
      data: JSON.parse(JSON.stringify({ turn: g.turn, phase: g.phase, deck: g.deck, bag: g.bag, market: g.market,
        board: g.board, nature: g.nature, held: g.held, threeWipeUsed: g.threeWipeUsed })),
      events: g.events.length,
      rng: g._rand.getState()
    };
  }
  function canUndo(g) { return !!g.undo && g.phase === 'placeToken'; }
  function undo(g) {
    if (!canUndo(g)) return false;
    var snap = g.undo, d = JSON.parse(JSON.stringify(snap.data));
    Object.keys(d).forEach(function (f) { g[f] = d[f]; });
    g.events.length = Math.min(g.events.length, snap.events);
    g._rand.setState(snap.rng);
    g.undo = null;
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
    if (tokenRestriction(g, k, g.held.token)) return false;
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
    g.undo = null; // the next draw closes the undo window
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
  // Each creature has four scoring variants (A–D); one per creature is drawn each game.
  // Tables are indexed by count/size; values beyond a table use its last entry unless noted.
  var VARIANTS = {
    hedgehog: {
      A: { table: [0, 5, 11, 18, 26], extra: 8 },   // by number of groups of exactly 2 (+8 per pair beyond 4)
      B: { each: 10, size: 3 },                     // 10 per group of exactly 3
      C: { table: [0, 2, 5, 8], setBonus: 3 },      // each group of size 1–3; +3 with one of each size
      D: { table: [0, 0, 5, 9, 14] }                // each group of size 2–4
    },
    bee: {
      A: { table: [0, 2, 5, 9, 14] },               // straight lines, by length (max 4)
      B: { table: [0, 1, 4, 8, 13] },               // shapes: single, pair, triangle, diamond
      C: { table: [0, 2, 4, 7, 10, 14, 18, 23, 28] }, // any connected group, by size (8+ = 28)
      D: { table: [0, 2, 5, 8, 12, 16, 21] }        // flower rings: 1–6 bees around one shared space
    },
    frog: {
      A: { table: [0, 2, 5, 8, 12, 16, 21, 26] },   // runs by size (7+ = 26)
      B: { table: [0, 2, 4, 8, 11, 15] },           // runs by size (5+ = 15)
      C: { table: [0, 0, 0, 10, 12, 15], strict: true }, // only runs of 3–5 score
      D: { perFrog: 1, perNeighbour: 1 }            // 1 per frog + 1 per creature token next to the run
    },
    robin: {
      A: { table: [0, 2, 5, 8, 11, 14, 18, 22, 26] }, // by number of robins with no robin neighbour
      B: { table: [0, 3, 6, 10, 14, 18, 23, 28] },  // ...that also see another robin
      C: { each: 3 },                               // 3 per pair of robins that see each other
      D: { table: [0, 3, 6, 9, 12] }                // pairs that see each other, by creature types between
    },
    butterfly: {
      A: { table: [0, 1, 2, 3, 4, 5] },             // per butterfly: different neighbouring types (incl. butterflies)
      B: { table: [0, 3, 5, 7] },                   // per butterfly: neighbouring types seen 2+ times (not butterflies)
      C: { table: [0, 1, 2, 3, 4, 5, 6] },          // per butterfly: size of the biggest same-type crowd next to it
      D: { table: [0, 5, 7, 9, 11] }                // per butterfly pair: types seen 2+ times around the pair
    }
  };
  // Calendar cards award a fixed amount for each qualifying token.
  VARIANTS.hedgehog.E = { each: 4 };
  VARIANTS.bee.E = { each: 4 };
  VARIANTS.frog.E = { each: 4 };
  VARIANTS.robin.E = { each: 4 };
  VARIANTS.butterfly.E = { each: 5 };

  function scoreCalendarToken(board, creature) {
    var count = tokenKeys(board, creature).filter(function (k) {
      var adjacent = neighborKeys(k).map(function (n) { return board[n]; }).filter(Boolean);
      switch (creature) {
        case 'hedgehog': return adjacent.filter(function (cell) { return cell.token === creature; }).length === 1;
        case 'bee': return adjacent.some(function (cell) { return cell.token === 'hedgehog'; });
        case 'frog': return board[k].tile.terrains.indexOf('pond') !== -1;
        case 'robin': return adjacent.length <= 3;
        case 'butterfly':
          return new Set(adjacent.map(function (cell) { return cell.token; }).filter(function (token) {
            return token && token !== creature;
          })).size >= 3;
      }
    }).length;
    return { count: count, points: count * VARIANTS[creature].E.each };
  }
  var LETTERS = ['A', 'B', 'C', 'D'];
  function defaultVariants() { var v = {}; CREATURES.forEach(function (c) { v[c] = 'A'; }); return v; }

  function tokenKeys(board, creature) {
    return Object.keys(board).filter(function (k) { return board[k].token === creature; });
  }
  function toSet(keys) { var s = {}; keys.forEach(function (k) { s[k] = true; }); return s; }
  function components(keys) {
    var set = toSet(keys);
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
  function adjacentPairs(cells) {
    var set = toSet(cells), n = 0;
    cells.forEach(function (k) { neighborKeys(k).forEach(function (m) { if (set[m]) n++; }); });
    return n / 2;
  }

  // Best split of a connected group into scoring pieces (each cell used once). pieceScore returns
  // points or null (not an allowed piece). Exhaustive with memo: fine for garden-sized groups.
  function bestPartition(cells, maxSize, pieceScore) {
    var memo = {};
    function subsetsWith(c, rem) {
      var out = {}, res = [];
      (function grow(S) {
        var sk = S.slice().sort().join('|');
        if (out[sk]) return;
        out[sk] = true; res.push(S);
        if (S.length >= maxSize) return;
        var inS = toSet(S);
        S.forEach(function (k) { neighborKeys(k).forEach(function (n) { if (rem[n] && !inS[n]) grow(S.concat([n])); }); });
      })([c]);
      return res;
    }
    function solve(list) {
      if (!list.length) return { points: 0, pieces: [] };
      var mk = list.join('|');
      if (memo[mk]) return memo[mk];
      var rem = toSet(list), best = null;
      subsetsWith(list[0], rem).forEach(function (S) {
        var p = pieceScore(S);
        if (p == null) return;
        var inS = toSet(S);
        var sub = solve(list.filter(function (k) { return !inS[k]; }));
        if (!best || p + sub.points > best.points) best = { points: p + sub.points, pieces: [S].concat(sub.pieces) };
      });
      // a cell that fits no piece is simply left out
      if (!best) { var s2 = solve(list.slice(1)); best = { points: s2.points, pieces: s2.pieces }; }
      memo[mk] = best;
      return best;
    }
    return solve(cells.slice().sort());
  }

  // ---- Hedgehogs (groups are maximal, so separate groups never touch) ----
  function scoreHedgehog(board, variant) {
    if (variant === 'E') return scoreCalendarToken(board, 'hedgehog');
    var v = variant || 'A', V = VARIANTS.hedgehog[v];
    var sizes = components(tokenKeys(board, 'hedgehog')).map(function (c) { return c.length; });
    var pts = 0, count = 0;
    if (v === 'A') {
      count = sizes.filter(function (n) { return n === 2; }).length;
      pts = count < V.table.length ? V.table[count] : V.table[V.table.length - 1] + (count - (V.table.length - 1)) * V.extra;
    } else if (v === 'B') {
      count = sizes.filter(function (n) { return n === V.size; }).length;
      pts = count * V.each;
    } else if (v === 'C') {
      var have = {};
      sizes.forEach(function (n) { if (n >= 1 && n <= 3) { pts += V.table[n]; count++; have[n] = true; } });
      if (have[1] && have[2] && have[3]) pts += V.setBonus;
    } else {
      sizes.forEach(function (n) { if (n >= 2 && n <= 4) { pts += V.table[n]; count++; } });
    }
    return { points: pts, count: count };
  }

  // ---- Bees (groups may touch; each bee counts in one piece; best split wins) ----
  function scoreBee(board, variant) {
    if (variant === 'E') return scoreCalendarToken(board, 'bee');
    var v = variant || 'A', T = VARIANTS.bee[v].table;
    var comps = components(tokenKeys(board, 'bee'));
    var total = 0, pieces = [];
    comps.forEach(function (comp) {
      var best;
      if (v === 'A') best = bestLines(comp, T);
      else if (v === 'C') best = { points: tableValue(T, comp.length), lines: [comp] };
      else if (v === 'B') best = bestPartition(comp, 4, function (S) { return isBeeShape(S) ? T[S.length] : null; });
      else best = bestPartition(comp, 6, function (S) { return ringCentres(S).length ? T[S.length] : null; });
      total += best.points;
      pieces = pieces.concat(best.lines || best.pieces);
    });
    return { points: total, count: pieces.length, lines: pieces };
  }
  // single, pair, triangle (3 all touching) or diamond (two triangles sharing a side)
  function isBeeShape(S) {
    var n = S.length, adj = adjacentPairs(S);
    return n === 1 || (n === 2 && adj === 1) || (n === 3 && adj === 3) || (n === 4 && adj === 5);
  }
  // spaces (not in S) that every cell of S touches: the middle of a flower ring
  function ringCentres(S) {
    var inS = toSet(S), cand = null;
    S.forEach(function (k) {
      var ns = neighborKeys(k).filter(function (n) { return !inS[n]; });
      cand = cand === null ? ns : cand.filter(function (n) { return ns.indexOf(n) >= 0; });
    });
    return cand || [];
  }
  function bestLines(cells, table) {
    var memo = {};
    var maxLen = table.length - 1;
    function solve(rem) {
      if (!rem.length) return { points: 0, lines: [] };
      var mk = rem.join('|');
      if (memo[mk]) return memo[mk];
      var set = toSet(rem);
      var c = rem[0];
      var p = parseKey(c);
      var best = null, tried = {};
      for (var d = 0; d < 3; d++) {
        var D = DIRS[d];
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
            var pts = table[len] + sub.points;
            if (!best || pts > best.points) best = { points: pts, lines: [seg].concat(sub.lines) };
          }
        }
      }
      memo[mk] = best;
      return best;
    }
    return solve(cells.slice().sort());
  }

  // ---- Frogs: runs where each frog touches at most 2 others (a triangle of 3 is fine) ----
  function frogRuns(board) {
    var keys = tokenKeys(board, 'frog'), set = toSet(keys);
    return components(keys).filter(function (comp) {
      return comp.every(function (k) { return neighborKeys(k).filter(function (n) { return set[n]; }).length <= 2; });
    });
  }
  function scoreFrog(board, variant) {
    if (variant === 'E') return scoreCalendarToken(board, 'frog');
    var v = variant || 'A', V = VARIANTS.frog[v];
    var pts = 0, count = 0;
    frogRuns(board).forEach(function (run) {
      var p;
      if (v === 'D') {
        var inRun = toSet(run), near = {};
        run.forEach(function (k) { neighborKeys(k).forEach(function (n) { if (!inRun[n] && board[n] && board[n].token) near[n] = true; }); });
        p = run.length * V.perFrog + Object.keys(near).length * V.perNeighbour;
      } else if (V.strict) p = run.length < V.table.length ? V.table[run.length] : 0;
      else p = tableValue(V.table, run.length);
      if (p > 0) count++;
      pts += p;
    });
    return { points: pts, count: count };
  }

  // ---- Robins: line of sight runs straight from a robin across hexes (gaps allowed) and stops at
  // the first robin it meets, so a robin in between blocks the view. ----
  function sightPairs(board) {
    var keys = tokenKeys(board, 'robin'), set = toSet(keys), pairs = [], seen = {};
    var all = Object.keys(board).map(parseKey), lim = 0;
    all.forEach(function (p) { lim = Math.max(lim, Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[0] + p[1])); });
    keys.forEach(function (k) {
      var p = parseKey(k);
      DIRS.forEach(function (D) {
        var between = [];
        for (var i = 1; i <= 2 * lim + 1; i++) {
          var n = key(p[0] + D[0] * i, p[1] + D[1] * i);
          if (set[n]) {
            var id = [k, n].sort().join('>');
            if (!seen[id]) { seen[id] = true; pairs.push({ a: k, b: n, between: between }); }
            return;
          }
          between.push(n);
        }
      });
    });
    return pairs;
  }
  function scoreRobin(board, variant) {
    if (variant === 'E') return scoreCalendarToken(board, 'robin');
    var v = variant || 'A', V = VARIANTS.robin[v];
    var keys = tokenKeys(board, 'robin'), set = toSet(keys);
    var lone = keys.filter(function (k) { return !neighborKeys(k).some(function (n) { return set[n]; }); });
    if (v === 'A') return { points: tableValue(V.table, lone.length), count: lone.length };
    var pairs = sightPairs(board);
    if (v === 'B') {
      var sees = {};
      pairs.forEach(function (pr) { sees[pr.a] = sees[pr.b] = true; });
      var n = lone.filter(function (k) { return sees[k]; }).length;
      return { points: tableValue(V.table, n), count: n };
    }
    if (v === 'C') return { points: pairs.length * V.each, count: pairs.length };
    // D: each robin in at most one pair; maximise the total
    var vals = pairs.map(function (pr) {
      var types = {};
      pr.between.forEach(function (k) { var t = board[k] && board[k].token; if (t && t !== 'robin') types[t] = true; });
      return tableValue(V.table, Object.keys(types).length);
    });
    var best = { points: 0, count: 0, picked: [] };
    (function pick(i, used, pts, chosen) {
      if (pts > best.points) best = { points: pts, count: chosen.length, picked: chosen.slice() };
      for (var j = i; j < pairs.length; j++) {
        var pr = pairs[j];
        if (used[pr.a] || used[pr.b] || !vals[j]) continue;
        used[pr.a] = used[pr.b] = true;
        pick(j + 1, used, pts + vals[j], chosen.concat([vals[j]]));
        used[pr.a] = used[pr.b] = false;
      }
    })(0, {}, 0, []);
    return best;
  }

  // ---- Butterflies ----
  function neighbourCounts(board, cells, exclude) {
    var ex = toSet(cells), cnt = {};
    var around = {};
    cells.forEach(function (k) { neighborKeys(k).forEach(function (n) { if (!ex[n]) around[n] = true; }); });
    Object.keys(around).forEach(function (n) {
      var t = board[n] && board[n].token;
      if (t && t !== exclude) cnt[t] = (cnt[t] || 0) + 1;
    });
    return cnt;
  }
  function scoreButterfly(board, variant) {
    if (variant === 'E') return scoreCalendarToken(board, 'butterfly');
    var v = variant || 'A', T = VARIANTS.butterfly[v].table;
    var keys = tokenKeys(board, 'butterfly');
    var pts = 0;
    if (v === 'D') {
      var set = toSet(keys), pairs = [];
      keys.forEach(function (k) { neighborKeys(k).forEach(function (n) { if (set[n] && k < n) pairs.push([k, n]); }); });
      var vals = pairs.map(function (pr) {
        var c = neighbourCounts(board, pr, 'butterfly');
        return tableValue(T, Object.keys(c).filter(function (t) { return c[t] >= 2; }).length);
      });
      var best = { points: 0, count: 0, picked: [] };
      (function pick(i, used, p, chosen) {
        if (p > best.points || (p === best.points && chosen.length > best.count)) best = { points: p, count: chosen.length, picked: chosen.slice() };
        for (var j = i; j < pairs.length; j++) {
          var a = pairs[j][0], b = pairs[j][1];
          if (used[a] || used[b]) continue;
          used[a] = used[b] = true;
          pick(j + 1, used, p + vals[j], chosen.concat([vals[j]]));
          used[a] = used[b] = false;
        }
      })(0, {}, 0, []);
      return best;
    }
    keys.forEach(function (k) {
      var c = neighbourCounts(board, [k], v === 'A' ? null : 'butterfly');
      var types = Object.keys(c);
      if (v === 'A') pts += tableValue(T, types.length);
      else if (v === 'B') pts += tableValue(T, types.filter(function (t) { return c[t] >= 2; }).length);
      else pts += tableValue(T, types.reduce(function (m, t) { return Math.max(m, c[t]); }, 0));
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

  function scoreBoard(board, nature, variants) {
    variants = variants || defaultVariants();
    var res = { creatures: {}, terrains: {}, nature: nature || 0, creatureTotal: 0, terrainTotal: 0, total: 0, variants: variants };
    CREATURES.forEach(function (c) {
      var s = CREATURE_SCORERS[c](board, variants[c] || 'A');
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
  function score(g) { return scoreBoard(g.board, g.nature, g.variants); }
  // Per-item scores, as the marginal contribution of each piece: a tile's terrain points with it on the
  // board minus without it, a token's creature points with it minus without it.
  function terrainTotal(board) {
    var n = 0;
    TERRAINS.forEach(function (t) { var s = largestTerrainGroup(board, t); n += s + (s >= BIG_GROUP ? BIG_GROUP_BONUS : 0); });
    return n;
  }
  function itemScores(board, variants) {
    variants = variants || defaultVariants();
    var out = {}, tt = terrainTotal(board), cs = {};
    CREATURES.forEach(function (c) { cs[c] = CREATURE_SCORERS[c](board, variants[c] || 'A').points; });
    Object.keys(board).forEach(function (k) {
      var b2 = Object.assign({}, board); delete b2[k];
      var e = { tile: tt - terrainTotal(b2), token: 0 }, cell = board[k];
      if (cell.token) {
        var b3 = Object.assign({}, board); b3[k] = Object.assign({}, cell, { token: null });
        e.token = cs[cell.token] - CREATURE_SCORERS[cell.token](b3, variants[cell.token] || 'A').points;
        e.hasToken = true;
      }
      out[k] = e;
    });
    return out;
  }
  // Non-zero changes for pieces present both before and after; `skip` lists pieces to leave out ('k:tile' / 'k:token').
  function itemDeltas(before, after, skip) {
    var out = [], skipSet = toSet(skip || []);
    Object.keys(after).forEach(function (k) {
      var a = after[k], b = before[k];
      if (!b) return;
      if (!skipSet[k + ':tile'] && a.tile !== b.tile) out.push({ k: k, kind: 'tile', delta: a.tile - b.tile });
      if (a.hasToken && b.hasToken && !skipSet[k + ':token'] && a.token !== b.token) out.push({ k: k, kind: 'token', delta: a.token - b.token });
    });
    return out;
  }
  // One scoring variant per creature, drawn at random.
  function drawVariants(rand) {
    var v = {};
    CREATURES.forEach(function (c) { v[c] = LETTERS[Math.floor(rand() * LETTERS.length)]; });
    return v;
  }
  function ratingIndex(total) {
    var idx = 0;
    RATINGS.forEach(function (th, i) { if (total >= th) idx = i; });
    return idx;
  }


  // ---------- Solo challenges (scenarios) ----------
  // Variants per creature are fixed; all goals must be met. Restrictions are enforced while placing.
  // Shorthand: variant letters in the order hedgehog, bee, frog, robin, butterfly.
  function vs(letters) { var v = {}; ['hedgehog', 'bee', 'frog', 'robin', 'butterfly'].forEach(function (c, i) { v[c] = letters[i]; }); return v; }
  var SCENARIOS = [
    { id: 1, variants: vs('AAAAA'), goals: [{ type: 'total', min: 80 }] },
    { id: 2, variants: vs('BBBBB'), goals: [{ type: 'total', min: 80 }] },
    { id: 3, variants: vs('CCCCC'), goals: [{ type: 'total', min: 80 }] },
    { id: 4, variants: vs('DDDDD'), goals: [{ type: 'total', min: 85 }] },
    { id: 5, variants: vs('CDBBB'), goals: [{ type: 'total', min: 85 }, { type: 'fullScore', min: 3 }] },
    { id: 6, variants: vs('DBCCB'), goals: [{ type: 'total', min: 85 }, { type: 'placeEach', min: 4 }] },
    { id: 7, variants: vs('BCCDC'), goals: [{ type: 'total', min: 90 }, { type: 'creaturePts', creature: 'robin', min: 20 }] },
    { id: 8, variants: vs('CBBAD'), goals: [{ type: 'total', min: 90 }, { type: 'bedPts', terrain: 'pond', min: 5 }],
      restrictions: [{ type: 'noAdjacent', a: 'hedgehog', b: 'bee' }] },
    { id: 9, variants: vs('CADCB'), goals: [{ type: 'total', min: 90 }, { type: 'eachCreaturePts', min: 10 }, { type: 'eachBedPts', min: 5 }] },
    { id: 10, variants: vs('CBDBB'), goals: [{ type: 'total', min: 95 }, { type: 'creatureTotal', min: 60 }, { type: 'anyBeds', count: 3, min: 7 }] },
    { id: 11, variants: vs('BAACA'), goals: [{ type: 'total', min: 95 }, { type: 'creaturePts', creature: 'hedgehog', min: 30 }],
      restrictions: [{ type: 'noTouch', a: 'flower', b: 'pond' }] },
    { id: 12, variants: vs('ABAAC'), goals: [{ type: 'total', min: 95 }, { type: 'fullScore', min: 1 }, { type: 'anyBeds', count: 1, min: 12 }],
      restrictions: [{ type: 'notOn', creature: 'frog', terrain: 'pond' }] },
    { id: 13, variants: vs('DCCBC'), goals: [{ type: 'total', min: 100 }, { type: 'fullScore', min: 1 }, { type: 'placeCount', creature: 'robin', min: 5 },
      { type: 'mustAdjacent', a: 'butterfly', b: 'bee' }] },
    { id: 14, variants: vs('ACBAD'), goals: [{ type: 'total', min: 100 }, { type: 'bedTotal', min: 35 }],
      restrictions: [{ type: 'noTouch', a: 'veg', b: 'pond' }, { type: 'noTouch', a: 'flower', b: 'orchard' }] },
    { id: 15, variants: vs('ADADA'), goals: [{ type: 'total', min: 100 }, { type: 'bedPts', terrain: 'herb', min: 5 },
      { type: 'anyBeds', count: 3, min: 7 }, { type: 'anyCreatures', count: 2, min: 20 }] }
  ];
  var CALENDAR = [
    ['EEEEE', 65, { type: 'placeCount', min: 2, creature: 'hedgehog' }],
    ['AEEEE', 68, { type: 'placeCount', min: 2, creature: 'bee' }],
    ['EBEEE', 70, { type: 'bedPts', min: 4, terrain: 'pond' }],
    ['EECEE', 70, { type: 'placeCount', min: 3, creature: 'robin' }],
    ['EEEDE', 72, { type: 'placeCount', min: 3, creature: 'butterfly' }],
    ['EEEEA', 74, { type: 'bedPts', min: 5, terrain: 'orchard' }],
    ['BECEE', 75, { type: 'creaturePts', min: 8, creature: 'bee' }],
    ['EDEBE', 76, { type: 'creaturePts', min: 8, creature: 'frog' }],
    ['ECEEA', 77, { type: 'creaturePts', min: 8, creature: 'robin' }],
    ['EEBCE', 78, { type: 'creaturePts', min: 10, creature: 'butterfly' }],
    ['CEEEE', 79, { type: 'bedPts', min: 6, terrain: 'veg' }],
    ['EDCEE', 80, { type: 'bedPts', min: 6, terrain: 'flower' }],
    ['EBEDE', 81, { type: 'bedPts', min: 6, terrain: 'herb' }],
    ['EEADE', 82, { type: 'creaturePts', min: 12, creature: 'hedgehog' }],
    ['DEEEB', 83, { type: 'creatureTotal', min: 42 }],
    ['EEEDC', 84, { type: 'bedTotal', min: 28 }],
    ['EEEEB', 85, { type: 'placeEach', min: 2 }],
    ['ABEEE', 86, { type: 'eachCreaturePts', min: 4 }],
    ['EAEBE', 87, { type: 'creaturePts', min: 12, creature: 'frog' }],
    ['ECEEE', 88, { type: 'creaturePts', min: 12, creature: 'robin' }],
    ['EEBEE', 89, { type: 'creaturePts', min: 15, creature: 'butterfly' }],
    ['DECEE', 90, { type: 'creaturePts', min: 16, creature: 'bee' }],
    ['EDEEB', 92, { type: 'bedTotal', min: 32 }],
    ['EEEEE', 95, { type: 'eachCreaturePts', min: 5 }],
  ].map(function (door, i) {
    return { id: 101 + i, day: i + 1, variants: vs(door[0]), goals: [{ type: 'total', min: door[1] }, door[2]] };
  });
  var ALL_SCENARIOS = SCENARIOS.concat(CALENDAR);

  function calendarUnlocked(day, date) {
    return date >= new Date(2026, 11, day);
  }

  function calendarToday(date) {
    return date.getMonth() === 11 && date.getDate() <= 24 && calendarUnlocked(date.getDate(), date)
      ? CALENDAR[date.getDate() - 1] : null;
  }

  function scenarioById(id) { for (var i = 0; i < ALL_SCENARIOS.length; i++) if (ALL_SCENARIOS[i].id === +id) return ALL_SCENARIOS[i]; return null; }
  function restrictionsOf(g) { var sc = g && g.scenario ? scenarioById(g.scenario) : null; return (sc && sc.restrictions) || []; }

  // The restriction that forbids this creature on this tile, if any.
  function tokenRestriction(g, k, creature) {
    var rs = restrictionsOf(g), cell = g.board[k];
    for (var i = 0; i < rs.length; i++) {
      var r = rs[i];
      if (r.type === 'noAdjacent' && (creature === r.a || creature === r.b)) {
        var other = creature === r.a ? r.b : r.a;
        if (neighborKeys(k).some(function (n) { return g.board[n] && g.board[n].token === other; })) return r;
      }
      if (r.type === 'notOn' && creature === r.creature && cell && cell.tile.terrains.indexOf(r.terrain) >= 0) return r;
    }
    return null;
  }
  // Token targets with the challenge's restrictions applied.
  function tokenTargets(g, creature) {
    return validTokenTargets(g.board, creature).filter(function (k) { return !tokenRestriction(g, k, creature); });
  }
  // The "can't touch" restriction this tile would break at k with rotation rot, if any.
  function tileRestriction(g, k, tile, rot) {
    var rs = restrictionsOf(g).filter(function (r) { return r.type === 'noTouch'; });
    if (!rs.length) return null;
    var e = tileEdges(tile, rot), p = parseKey(k);
    for (var i = 0; i < 6; i++) {
      var n = key(p[0] + DIRS[i][0], p[1] + DIRS[i][1]);
      if (!g.board[n]) continue;
      var en = tileEdges(g.board[n].tile, g.board[n].rot)[(i + 3) % 6];
      for (var j = 0; j < rs.length; j++) {
        var r = rs[j];
        if ((e[i] === r.a && en === r.b) || (e[i] === r.b && en === r.a)) return r;
      }
    }
    return null;
  }
  // Rotation (0-5) that matches the most neighbouring edges when the tile goes on spot k. Ties keep the
  // current rotation (cur), else the smallest rotation distance (clockwise first). Rotations that break a
  // scenario restriction are skipped (unless waived). Single-terrain tiles always keep cur.
  function bestRotation(g, tile, k, cur) {
    cur = ((cur || 0) % 6 + 6) % 6;
    if (!tile || tile.terrains.length < 2) return cur;
    var p = parseKey(k), waived = tileRestrictionWaived(g, tile);
    function matches(rot) {
      var e = tileEdges(tile, rot), n = 0;
      for (var i = 0; i < 6; i++) {
        var nb = g.board[key(p[0] + DIRS[i][0], p[1] + DIRS[i][1])];
        if (nb && tileEdges(nb.tile, nb.rot)[(i + 3) % 6] === e[i]) n++;
      }
      return n;
    }
    var best = cur, bestN = matches(cur), bestD = 0;
    for (var d = 1; d <= 3; d++) {
      [d, -d].forEach(function (off) {
        if (d === 3 && off === -3) return;
        var r = (cur + off + 6) % 6;
        if (!waived && tileRestriction(g, k, tile, r)) return;
        var n = matches(r);
        if (n > bestN || (n === bestN && d < bestD)) { best = r; bestN = n; bestD = d; }
      });
    }
    return best;
  }
  function tileFitsSomewhere(g, k, tile) { for (var r = 0; r < 6; r++) if (!tileRestriction(g, k, tile, r)) return true; return false; }
  // If a tile can't go anywhere without breaking a "can't touch" rule, the rule is waived for that tile
  // (so the game can never get stuck).
  function tileRestrictionWaived(g, tile) {
    return !validTilePositions(g.board).some(function (k) { return tileFitsSomewhere(g, k, tile); });
  }
  // Spaces where the tile fits in at least one rotation.
  function tilePositions(g, tile) {
    var all = validTilePositions(g.board);
    if (!tile || !restrictionsOf(g).some(function (r) { return r.type === 'noTouch'; })) return all;
    var ok = all.filter(function (k) { return tileFitsSomewhere(g, k, tile); });
    return ok.length ? ok : all;
  }

  // "Fully scored": reaching the top of a variant's point table, counted per scoring group.
  // (Documented for players in the rules; see full_<creature>_<variant> texts.)
  function fullScoreCount(board, variants) {
    variants = variants || defaultVariants();
    var n = 0, v;
    v = variants.hedgehog;
    var hs = components(tokenKeys(board, 'hedgehog')).map(function (c) { return c.length; });
    if (v === 'A') n += hs.filter(function (x) { return x === 2; }).length >= 4 ? 1 : 0;
    else if (v === 'B') n += hs.filter(function (x) { return x === 3; }).length;
    else if (v === 'C') n += [1, 2, 3].every(function (s) { return hs.indexOf(s) >= 0; }) ? 1 : 0;
    else n += hs.filter(function (x) { return x === 4; }).length;
    v = variants.bee;
    var bp = scoreBee(board, v).lines;
    var beeTop = { A: 4, B: 4, C: 8, D: 6 }[v];
    n += bp.filter(function (p) { return p.length >= beeTop; }).length;
    v = variants.frog;
    frogRuns(board).forEach(function (run) {
      if (v === 'A' && run.length >= 7) n++;
      else if (v === 'B' && run.length >= 5) n++;
      else if (v === 'C' && run.length === 5) n++;
      else if (v === 'D' && scoreFrog(runBoard(board, run), 'D').points >= 10) n++;
    });
    v = variants.robin;
    var rb = scoreRobin(board, v);
    if (v === 'A' && rb.count >= 8) n++;
    else if (v === 'B' && rb.count >= 7) n++;
    else if (v === 'C' && rb.count >= 6) n++;
    else if (v === 'D') n += rb.picked.filter(function (x) { return x >= VARIANTS.robin.D.table[4]; }).length;
    v = variants.butterfly;
    if (v === 'D') n += scoreButterfly(board, 'D').picked.filter(function (x) { return x >= VARIANTS.butterfly.D.table[4]; }).length;
    else tokenKeys(board, 'butterfly').forEach(function (k) {
      var c = neighbourCounts(board, [k], v === 'A' ? null : 'butterfly'), types = Object.keys(c);
      if (v === 'A' && types.length >= 5) n++;
      else if (v === 'B' && types.filter(function (t) { return c[t] >= 2; }).length >= 3) n++;
      else if (v === 'C' && types.some(function (t) { return c[t] >= 6; })) n++;
    });
    return n;
  }
  // a board holding just one frog run and its neighbours (to score a single run)
  function runBoard(board, run) {
    var b = {}, inRun = toSet(run);
    run.forEach(function (k) {
      b[k] = board[k];
      neighborKeys(k).forEach(function (m) { if (board[m] && !inRun[m] && board[m].token !== 'frog') b[m] = board[m]; });
    });
    return b;
  }
  function countTokens(board, creature) { return tokenKeys(board, creature).length; }

  // Live progress of every goal: { goal, value, target, ok }.
  function goalProgress(board, nature, scenarioId) {
    var scn = scenarioById(scenarioId);
    if (!scn) return [];
    var sc = scoreBoard(board, nature, scn.variants);
    return scn.goals.map(function (gl) {
      var value, target = gl.min;
      switch (gl.type) {
        case 'total': value = sc.total; break;
        case 'fullScore': value = fullScoreCount(board, scn.variants); break;
        case 'placeEach': value = Math.min.apply(null, CREATURES.map(function (c) { return countTokens(board, c); })); break;
        case 'creaturePts': value = sc.creatures[gl.creature].points; break;
        case 'bedPts': value = sc.terrains[gl.terrain].points; break;
        case 'eachCreaturePts': value = Math.min.apply(null, CREATURES.map(function (c) { return sc.creatures[c].points; })); break;
        case 'eachBedPts': value = Math.min.apply(null, TERRAINS.map(function (x) { return sc.terrains[x].points; })); break;
        case 'creatureTotal': value = sc.creatureTotal; break;
        case 'bedTotal': value = sc.terrainTotal; break;
        case 'anyBeds': value = TERRAINS.filter(function (x) { return sc.terrains[x].points >= gl.min; }).length; target = gl.count; break;
        case 'anyCreatures': value = CREATURES.filter(function (c) { return sc.creatures[c].points >= gl.min; }).length; target = gl.count; break;
        case 'placeCount': value = countTokens(board, gl.creature); break;
        case 'mustAdjacent':
          // every [a] must touch at least one [b]; needs at least one [a]
          var as = tokenKeys(board, gl.a);
          value = as.filter(function (k) { return neighborKeys(k).some(function (n) { return board[n] && board[n].token === gl.b; }); }).length;
          target = Math.max(1, as.length);
          break;
      }
      return { goal: gl, value: value, target: target, ok: value >= target };
    });
  }
  function scenarioResult(g) {
    var p = goalProgress(g.board, g.nature, g.scenario);
    return { goals: p, passed: p.length > 0 && p.every(function (x) { return x.ok; }) };
  }

  var HL = {
    TERRAINS: TERRAINS, CREATURES: CREATURES, AFFINITY: AFFINITY, DIRS: DIRS, TABLES: TABLES, RATINGS: RATINGS,
    TURNS: TURNS, SOLO_TILES: SOLO_TILES, BIG_GROUP: BIG_GROUP, BIG_GROUP_BONUS: BIG_GROUP_BONUS,
    key: key, parseKey: parseKey, neighborKeys: neighborKeys, makeRng: makeRng,
    tileEdges: tileEdges, buildAllTiles: buildAllTiles, buildStarter: buildStarter,
    newGame: newGame, threeOfAKind: threeOfAKind, wipeThree: wipeThree, natureWipe: natureWipe,
    selectPair: selectPair, natureSelect: natureSelect, cancelSelection: cancelSelection,
    isValidTilePos: isValidTilePos, validTilePositions: validTilePositions, placeTile: placeTile, undo: undo, canUndo: canUndo,
    canHoldToken: canHoldToken, validTokenTargets: validTokenTargets, placeToken: placeToken, discardToken: discardToken,
    soloRefill: soloRefill, components: components,
    scoreHedgehog: scoreHedgehog, scoreBee: scoreBee, scoreFrog: scoreFrog, scoreRobin: scoreRobin, scoreButterfly: scoreButterfly,
    SCENARIOS: SCENARIOS, CALENDAR: CALENDAR, calendarUnlocked: calendarUnlocked, calendarToday: calendarToday, scenarioById: scenarioById, tokenRestriction: tokenRestriction, tokenTargets: tokenTargets,
    tileRestriction: tileRestriction, bestRotation: bestRotation, tileRestrictionWaived: tileRestrictionWaived, tilePositions: tilePositions,
    fullScoreCount: fullScoreCount, goalProgress: goalProgress, scenarioResult: scenarioResult,
    VARIANTS: VARIANTS, LETTERS: LETTERS, drawVariants: drawVariants, defaultVariants: defaultVariants,
    bestPartition: bestPartition, isBeeShape: isBeeShape, ringCentres: ringCentres, frogRuns: frogRuns, sightPairs: sightPairs,
    largestTerrainGroup: largestTerrainGroup, scoreBoard: scoreBoard, score: score, itemScores: itemScores, itemDeltas: itemDeltas, ratingIndex: ratingIndex
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = HL;
  else root.HL = HL;
})(this);
