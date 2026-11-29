/* Run: node tests/engine.test.js */
'use strict';
var assert = require('assert');
var HL = require('../js/engine.js');
var L = require('../js/i18n.js');

var passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + (e && e.stack || e)); }
}
var K = HL.key;
// Helper: board from list of [q, r, terrains, token, rot]
function board(cells) {
  var b = {};
  cells.forEach(function (c) {
    var terr = c[2] || ['veg'];
    b[K(c[0], c[1])] = { tile: { terrains: terr, creatures: HL.CREATURES.slice(), keystone: terr.length === 1 }, rot: c[4] || 0, token: c[3] || null };
  });
  return b;
}

console.log('Tiles & setup');
test('85 tiles: 25 keystones (5 per terrain), 60 dual (6 per pair)', function () {
  var all = HL.buildAllTiles(HL.makeRng(1));
  assert.strictEqual(all.length, 85);
  assert.strictEqual(all.filter(function (t) { return t.keystone; }).length, 25);
  HL.TERRAINS.forEach(function (t) {
    assert.strictEqual(all.filter(function (x) { return x.keystone && x.terrains[0] === t; }).length, 5);
  });
  all.forEach(function (t) {
    t.creatures.forEach(function (c) {
      assert(t.terrains.some(function (x) { return HL.AFFINITY[x].indexOf(c) >= 0; }), 'creature fits terrain');
    });
    assert(t.keystone ? t.creatures.length === 1 : t.creatures.length >= 2);
  });
});
test('new game: 43-tile solo deck minus 4 in market, 3-tile starter covering all 5 terrains', function () {
  var g = HL.newGame(42);
  assert.strictEqual(g.deck.length, 43 - 4);
  assert.strictEqual(Object.keys(g.board).length, 3);
  var terr = {};
  Object.keys(g.board).forEach(function (k) { g.board[k].tile.terrains.forEach(function (t) { terr[t] = 1; }); });
  assert.strictEqual(Object.keys(terr).length, 5);
  assert.strictEqual(g.market.tiles.length, 4);
  assert.strictEqual(g.market.tokens.length, 4);
  assert.strictEqual(g.bag.length + 4, 100);
});
test('tile edges and rotation', function () {
  var tile = { terrains: ['veg', 'pond'] };
  assert.deepStrictEqual(HL.tileEdges(tile, 0), ['veg', 'veg', 'veg', 'pond', 'pond', 'pond']);
  assert.deepStrictEqual(HL.tileEdges(tile, 2), ['pond', 'pond', 'veg', 'veg', 'veg', 'pond']);
  assert.deepStrictEqual(HL.tileEdges({ terrains: ['herb'] }, 4), ['herb', 'herb', 'herb', 'herb', 'herb', 'herb']);
});

console.log('Placement validation');
test('tile must be on an empty space next to the garden', function () {
  var b = board([[0, 0], [1, 0]]);
  assert.strictEqual(HL.isValidTilePos(b, K(0, 0)), false, 'occupied');
  assert.strictEqual(HL.isValidTilePos(b, K(2, 0)), true, 'adjacent');
  assert.strictEqual(HL.isValidTilePos(b, K(0, -1)), true, 'adjacent NW');
  assert.strictEqual(HL.isValidTilePos(b, K(3, 0)), false, 'too far');
  assert.strictEqual(HL.isValidTilePos(b, K(-2, 2)), false, 'too far');
  var spots = HL.validTilePositions(b);
  assert.strictEqual(spots.length, 8);
  spots.forEach(function (k) { assert(HL.isValidTilePos(b, k)); });
});
test('token must go on an empty tile that attracts that creature', function () {
  var b = {};
  b[K(0, 0)] = { tile: { terrains: ['pond'], creatures: ['frog'], keystone: true }, rot: 0, token: null };
  b[K(1, 0)] = { tile: { terrains: ['pond', 'veg'], creatures: ['frog', 'robin'] }, rot: 0, token: 'robin' };
  b[K(0, 1)] = { tile: { terrains: ['veg', 'flower'], creatures: ['bee', 'hedgehog'] }, rot: 0, token: null };
  assert.deepStrictEqual(HL.validTokenTargets(b, 'frog'), [K(0, 0)]);
  assert.deepStrictEqual(HL.validTokenTargets(b, 'robin'), []);
  assert.deepStrictEqual(HL.validTokenTargets(b, 'bee'), [K(0, 1)]);
  assert.deepStrictEqual(HL.validTokenTargets(b, null), []);
});
test('game flow rejects illegal moves; keystone token earns a seed packet', function () {
  var g = HL.newGame(7);
  assert.strictEqual(HL.placeTile(g, K(5, 5), 0), false, 'cannot place before choosing');
  assert(HL.selectPair(g, 0));
  assert.strictEqual(g.phase, 'placeTile');
  assert.strictEqual(HL.placeTile(g, K(0, 0), 0), false, 'occupied');
  assert.strictEqual(HL.placeTile(g, K(9, 9), 0), false, 'not adjacent');
  // force a keystone tile and a matching token so we can check the seed packet
  g.held.tile = { id: 'x', terrains: ['pond'], creatures: ['frog'], keystone: true };
  g.held.token = 'frog';
  assert(HL.placeTile(g, K(1, 0), 0));
  assert.strictEqual(g.phase, 'placeToken');
  // put a non-frog-tile check
  var bad = Object.keys(g.board).filter(function (k) { return !HL.canHoldToken(g.board[k], 'frog'); })[0];
  if (bad) assert.strictEqual(HL.placeToken(g, bad), false);
  assert(HL.placeToken(g, K(1, 0)));
  assert.strictEqual(g.nature, 1);
  assert.strictEqual(g.turn, 2);
  assert.strictEqual(g.phase, 'choose');
});
test('token preview is UI-only: looking up targets changes nothing, the seed packet comes on confirm', function () {
  var g = HL.newGame(7);
  assert(HL.selectPair(g, 0));
  g.held.tile = { id: 'x', terrains: ['pond'], creatures: ['frog'], keystone: true };
  g.held.token = 'frog';
  assert(HL.placeTile(g, K(1, 0), 0));
  var before = JSON.stringify(g);
  // what the UI calls to show and move a preview
  assert(HL.validTokenTargets(g.board, 'frog').indexOf(K(1, 0)) >= 0);
  assert(HL.canHoldToken(g.board[K(1, 0)], 'frog'));
  assert.strictEqual(JSON.stringify(g), before, 'previewing must not change the game');
  assert.strictEqual(g.nature, 0);
  assert.strictEqual(g.board[K(1, 0)].token, null);
  assert(HL.placeToken(g, K(1, 0)), 'confirm');
  assert.strictEqual(g.nature, 1);
});

console.log('Market & solo rules');
test('solo refill removes taken + furthest, slides right, adds 2 at the stack side', function () {
  var r = HL.soloRefill(['a', 'b', 'c', 'd'], 1, (function () { var n = 0; return function () { return 'n' + (n++); }; })());
  assert.deepStrictEqual(r.list, ['n0', 'n1', 'a', 'c']);
  assert.strictEqual(r.removed, 'd');
  var r2 = HL.soloRefill(['a', 'b', 'c', 'd'], 3, function () { return 'x'; });
  assert.deepStrictEqual(r2.list, ['x', 'x', 'a', 'b']);
  assert.strictEqual(r2.removed, 'c');
});
test('four alike are wiped automatically; three alike can be wiped once per turn', function () {
  var g = HL.newGame(3);
  g.market.tokens = ['bee', 'bee', 'bee', 'bee'];
  g.bag = ['frog', 'robin', 'hedgehog', 'butterfly', 'frog'];
  g.events = [];
  // trigger via a nature wipe of zero? use the internal path: end of turn calls autoOverpopulation
  HL.selectPair(g, 0); HL.placeTile(g, HL.validTilePositions(g.board)[0], 0); HL.discardToken(g);
  // after refill no 4-alike may remain
  var t = g.market.tokens;
  assert(!(t[0] && t.every(function (x) { return x === t[0]; })), 'no four alike after refill');

  var g2 = HL.newGame(4);
  g2.market.tokens = ['frog', 'frog', 'bee', 'frog'];
  g2.bag = ['robin', 'robin', 'robin', 'hedgehog'];
  assert.strictEqual(HL.threeOfAKind(g2), 'frog');
  assert(HL.wipeThree(g2));
  assert.strictEqual(g2.market.tokens[2], 'bee');
  assert.strictEqual(g2.market.tokens.filter(function (x) { return x === 'frog'; }).length, 0);
  assert.strictEqual(g2.bag.filter(function (x) { return x === 'frog'; }).length, 3, 'wiped tokens return to bag');
  assert.strictEqual(HL.wipeThree(g2), false, 'only once per turn');
});
test('seed packet: free pick of any tile + any token, and refund on undo', function () {
  var g = HL.newGame(5);
  assert.strictEqual(HL.natureSelect(g, 0, 3), false, 'needs a seed packet');
  g.nature = 2;
  var tile = g.market.tiles[1], tok = g.market.tokens[3];
  assert(HL.natureSelect(g, 1, 3));
  assert.strictEqual(g.nature, 1);
  assert.strictEqual(g.held.tile, tile);
  assert.strictEqual(g.held.token, tok);
  assert(HL.cancelSelection(g));
  assert.strictEqual(g.nature, 2);
  assert(HL.natureWipe(g, [0, 2]));
  assert.strictEqual(g.nature, 1);
  assert.strictEqual(g.bag.length + 4, 100);
});

console.log('Creature scoring');
test('hedgehog pairs: only groups of exactly 2 count', function () {
  assert.strictEqual(HL.scoreHedgehog(board([[0, 0, null, 'hedgehog'], [1, 0, null, 'hedgehog']])).points, 5);
  // a group of 3 and a single => 0
  assert.strictEqual(HL.scoreHedgehog(board([[0, 0, null, 'hedgehog'], [1, 0, null, 'hedgehog'], [2, 0, null, 'hedgehog'], [5, 5, null, 'hedgehog']])).points, 0);
  var two = HL.scoreHedgehog(board([[0, 0, null, 'hedgehog'], [1, 0, null, 'hedgehog'], [4, 0, null, 'hedgehog'], [4, 1, null, 'hedgehog']]));
  assert.deepStrictEqual([two.count, two.points], [2, 11]);
  var cells = [];
  for (var i = 0; i < 6; i++) { cells.push([i * 3, 0, null, 'hedgehog']); cells.push([i * 3 + 1, 0, null, 'hedgehog']); }
  assert.strictEqual(HL.scoreHedgehog(board(cells)).points, 26 + 2 * 8);
});
test('bee lines: optimal split into straight lines, max length 4', function () {
  assert.strictEqual(HL.scoreBee(board([[0, 0, null, 'bee']])).points, 2);
  assert.strictEqual(HL.scoreBee(board([[0, 0, null, 'bee'], [1, 0, null, 'bee'], [2, 0, null, 'bee']])).points, 9);
  // diagonal line along (0,1)
  assert.strictEqual(HL.scoreBee(board([[0, 0, null, 'bee'], [0, 1, null, 'bee'], [0, 2, null, 'bee'], [0, 3, null, 'bee']])).points, 14);
  // line of 5 -> 4 + 1
  assert.strictEqual(HL.scoreBee(board([[0, 0, null, 'bee'], [1, 0, null, 'bee'], [2, 0, null, 'bee'], [3, 0, null, 'bee'], [4, 0, null, 'bee']])).points, 16);
  // triangle (3 mutually adjacent): best is a pair + single = 7
  assert.strictEqual(HL.scoreBee(board([[0, 0, null, 'bee'], [1, 0, null, 'bee'], [0, 1, null, 'bee']])).points, 7);
  // L shape: 3 in a row + 1 hanging off -> 9 + 2 = 11
  var L4 = HL.scoreBee(board([[0, 0, null, 'bee'], [1, 0, null, 'bee'], [2, 0, null, 'bee'], [0, 1, null, 'bee']]));
  assert.strictEqual(L4.points, 11);
  assert.strictEqual(L4.count, 2);
});
test('frog chains: invalid if a frog touches 3+ frogs', function () {
  assert.strictEqual(HL.scoreFrog(board([[0, 0, null, 'frog'], [1, 0, null, 'frog'], [2, 0, null, 'frog']])).points, 8);
  // bent chain still fine
  assert.strictEqual(HL.scoreFrog(board([[0, 0, null, 'frog'], [1, 0, null, 'frog'], [1, 1, null, 'frog'], [1, 2, null, 'frog']])).points, 12);
  // star: centre touches 3 -> 0
  assert.strictEqual(HL.scoreFrog(board([[0, 0, null, 'frog'], [1, 0, null, 'frog'], [-1, 0, null, 'frog'], [0, 1, null, 'frog']])).points, 0);
  // 8 long chain is capped at 26, plus a separate single (2)
  var cells = []; for (var i = 0; i < 8; i++) cells.push([i, 0, null, 'frog']); cells.push([0, 5, null, 'frog']);
  var r = HL.scoreFrog(board(cells));
  assert.deepStrictEqual([r.points, r.count], [28, 2]);
});
test('robins: only robins without robin neighbours count', function () {
  assert.strictEqual(HL.scoreRobin(board([[0, 0, null, 'robin'], [2, 0, null, 'robin'], [4, 0, null, 'robin']])).points, 8);
  var r = HL.scoreRobin(board([[0, 0, null, 'robin'], [1, 0, null, 'robin'], [4, 0, null, 'robin']]));
  assert.deepStrictEqual([r.count, r.points], [1, 2]);
});
test('butterflies: one point per different neighbouring creature type', function () {
  var b = board([[0, 0, null, 'butterfly'], [1, 0, null, 'bee'], [-1, 0, null, 'bee'], [0, 1, null, 'frog'], [0, -1, null, 'butterfly'], [1, -1, null, null]]);
  // centre: bee, frog, butterfly = 3; (0,-1) butterfly: neighbours (0,0) butterfly, (1,-1) none, (1,-2)... -> butterfly, bee? (1,-1)->no token; (-1,0) is neighbour of (0,-1)? (0,-1)+(-1,1) = (-1,0) yes bee
  var s = HL.scoreButterfly(b);
  assert.strictEqual(s.points, 3 + 2);
});

console.log('Terrain scoring');
test('terrain groups follow matching edges on dual tiles', function () {
  // Tile A at (0,0) veg|pond rot 0: edges 0,1,2 veg (E, NE, NW), 3,4,5 pond (W, SW, SE)
  var b = board([[0, 0, ['veg', 'pond'], null, 0], [1, 0, ['veg'], null]]);
  // (1,0) is east (edge 0 = veg) of (0,0); opposite edge 3 of keystone = veg -> connected
  assert.strictEqual(HL.largestTerrainGroup(b, 'veg'), 2);
  assert.strictEqual(HL.largestTerrainGroup(b, 'pond'), 1);
  // Put veg keystone west instead (edge 3 = pond) -> not connected
  var b2 = board([[0, 0, ['veg', 'pond'], null, 0], [-1, 0, ['veg'], null]]);
  assert.strictEqual(HL.largestTerrainGroup(b2, 'veg'), 1);
  // rotate dual by 3 -> veg faces west now
  var b3 = board([[0, 0, ['veg', 'pond'], null, 3], [-1, 0, ['veg'], null]]);
  assert.strictEqual(HL.largestTerrainGroup(b3, 'veg'), 2);
});
test('solo bonus +2 for a terrain group of 7+, +1 per seed packet', function () {
  var cells = []; for (var i = 0; i < 7; i++) cells.push([i, 0, ['herb'], null]);
  var s = HL.scoreBoard(board(cells), 3);
  assert.strictEqual(s.terrains.herb.largest, 7);
  assert.strictEqual(s.terrains.herb.bonus, 2);
  assert.strictEqual(s.terrains.herb.points, 9);
  assert.strictEqual(s.nature, 3);
  assert.strictEqual(s.total, 12);
  var six = HL.scoreBoard(board(cells.slice(0, 6)), 0);
  assert.strictEqual(six.terrains.herb.bonus, 0);
});
test('rating tiers', function () {
  assert.strictEqual(HL.ratingIndex(0), 0);
  assert.strictEqual(HL.ratingIndex(59), 0);
  assert.strictEqual(HL.ratingIndex(60), 1);
  assert.strictEqual(HL.ratingIndex(95), 4);
  assert.strictEqual(HL.ratingIndex(140), 6);
});

console.log('Full games (random legal play)');
test('200 random solo games last exactly 20 turns with no illegal states', function () {
  for (var s = 1; s <= 200; s++) {
    var g = HL.newGame(s), rand = HL.makeRng(s * 7919), turns = 0;
    while (g.phase !== 'end') {
      assert.strictEqual(g.phase, 'choose');
      if (HL.threeOfAKind(g) && rand() < 0.3) HL.wipeThree(g);
      if (g.nature > 0 && rand() < 0.3) HL.natureWipe(g, [0, 1]);
      var picked = g.nature > 0 && rand() < 0.4
        ? HL.natureSelect(g, Math.floor(rand() * 4), Math.floor(rand() * 4))
        : HL.selectPair(g, Math.floor(rand() * 4));
      assert(picked, 'pick ok (seed ' + s + ')');
      var spots = HL.validTilePositions(g.board);
      assert(HL.placeTile(g, spots[Math.floor(rand() * spots.length)], Math.floor(rand() * 6)));
      var tg = HL.validTokenTargets(g.board, g.held.token);
      if (tg.length && rand() < 0.9) assert(HL.placeToken(g, tg[Math.floor(rand() * tg.length)]));
      else assert(HL.discardToken(g));
      turns++;
      assert(turns <= 20);
      if (g.phase !== 'end') g.market.tiles.forEach(function (t) { assert(t, 'market tile present'); });
    }
    assert.strictEqual(turns, 20);
    assert.strictEqual(Object.keys(g.board).length, 23);
    assert.strictEqual(g.deck.length, 1, '43 tiles: 1 left at end');
    var sc = HL.score(g);
    assert(sc.total >= 0 && isFinite(sc.total));
  }
});

console.log('Scoring variants A–D');
function toks(list) { return board(list.map(function (x) { return [x[0], x[1], null, x[2]]; })); }
function row(q0, r, n, c) { var o = []; for (var i = 0; i < n; i++) o.push([q0 + i, r, c]); return o; }
test('each new game stores one drawn variant per creature; same seed, same draw; default is A', function () {
  var g = HL.newGame(11), g2 = HL.newGame(11);
  HL.CREATURES.forEach(function (c) { assert(HL.LETTERS.indexOf(g.variants[c]) >= 0, c); });
  assert.deepStrictEqual(g.variants, g2.variants);
  var seen = {};
  for (var s = 0; s < 200; s++) { var v = HL.newGame(s).variants; HL.CREATURES.forEach(function (c) { seen[c + v[c]] = true; }); }
  assert.strictEqual(Object.keys(seen).length, 20, 'all 20 creature/variant combinations get drawn');
  var b = toks([[0, 0, 'hedgehog'], [1, 0, 'hedgehog']]);
  assert.strictEqual(HL.scoreBoard(b, 0).creatures.hedgehog.points, 5);
  assert.strictEqual(HL.scoreBoard(b, 0, { hedgehog: 'B', bee: 'A', frog: 'A', robin: 'A', butterfly: 'A' }).creatures.hedgehog.points, 0);
  g.board = {}; g.board[K(0, 0)] = b[K(0, 0)]; g.board[K(1, 0)] = b[K(1, 0)];
  assert.strictEqual(HL.score(g).creatures.hedgehog.points, HL.scoreHedgehog(g.board, g.variants.hedgehog).points);
});
test('variant point tables are plain data for every creature and letter', function () {
  HL.CREATURES.forEach(function (c) { HL.LETTERS.forEach(function (v) { assert(HL.VARIANTS[c][v], c + v); }); });
});
test('hedgehog B: 10 per group of exactly 3; touching groups merge', function () {
  assert.strictEqual(HL.scoreHedgehog(toks(row(0, 0, 3, 'hedgehog')), 'B').points, 10);
  assert.strictEqual(HL.scoreHedgehog(toks(row(0, 0, 3, 'hedgehog').concat(row(0, 4, 3, 'hedgehog'))), 'B').points, 20);
  // two would-be trios side by side are one group of 6, which scores nothing
  assert.strictEqual(HL.scoreHedgehog(toks(row(0, 0, 3, 'hedgehog').concat(row(0, 1, 3, 'hedgehog'))), 'B').points, 0);
  assert.strictEqual(HL.scoreHedgehog(toks(row(0, 0, 4, 'hedgehog')), 'B').points, 0);
});
test('hedgehog A: two pairs that touch become a group of 4 and score 0', function () {
  assert.strictEqual(HL.scoreHedgehog(toks(row(0, 0, 4, 'hedgehog')), 'A').points, 0);
});
test('hedgehog C: groups of 1–3 score, +3 for one of each size', function () {
  var b = toks([[0, 0, 'hedgehog']].concat(row(3, 0, 2, 'hedgehog'), row(8, 0, 3, 'hedgehog')));
  assert.strictEqual(HL.scoreHedgehog(b, 'C').points, 2 + 5 + 8 + 3);
  assert.strictEqual(HL.scoreHedgehog(toks(row(0, 0, 2, 'hedgehog').concat(row(4, 0, 2, 'hedgehog'))), 'C').points, 10);
  assert.strictEqual(HL.scoreHedgehog(toks(row(0, 0, 4, 'hedgehog')), 'C').points, 0);
});
test('hedgehog D: groups of 2–4 score', function () {
  assert.strictEqual(HL.scoreHedgehog(toks(row(0, 0, 2, 'hedgehog').concat(row(4, 0, 3, 'hedgehog'), row(0, 3, 4, 'hedgehog'))), 'D').points, 5 + 9 + 14);
  assert.strictEqual(HL.scoreHedgehog(toks(row(0, 0, 5, 'hedgehog').concat([[9, 9, 'hedgehog']])), 'D').points, 0);
});
test('bee B: shapes (single, pair, triangle, diamond), best split of a group', function () {
  assert(HL.isBeeShape([K(0, 0), K(1, 0), K(0, 1)]), 'triangle');
  assert(HL.isBeeShape([K(0, 0), K(1, 0), K(0, 1), K(1, 1)]), 'diamond');
  assert(!HL.isBeeShape([K(0, 0), K(1, 0), K(2, 0)]), 'line of 3 is not a shape');
  assert.strictEqual(HL.scoreBee(toks([[0, 0, 'bee'], [1, 0, 'bee'], [0, 1, 'bee']]), 'B').points, 8);
  assert.strictEqual(HL.scoreBee(toks([[0, 0, 'bee'], [1, 0, 'bee'], [0, 1, 'bee'], [1, 1, 'bee']]), 'B').points, 13);
  // 5 bees: diamond + single (14) beats triangle + pair (12)
  assert.strictEqual(HL.scoreBee(toks([[0, 0, 'bee'], [1, 0, 'bee'], [0, 1, 'bee'], [1, 1, 'bee'], [2, 0, 'bee']]), 'B').points, 14);
  // a line of 4 splits into two pairs
  assert.strictEqual(HL.scoreBee(toks(row(0, 0, 4, 'bee')), 'B').points, 8);
});
test('bee C: any connected group by size', function () {
  assert.strictEqual(HL.scoreBee(toks([[0, 0, 'bee'], [1, 0, 'bee'], [0, 1, 'bee'], [1, 1, 'bee'], [2, 0, 'bee']]), 'C').points, 14);
  assert.strictEqual(HL.scoreBee(toks(row(0, 0, 2, 'bee').concat([[5, 5, 'bee']])), 'C').points, 4 + 2);
  assert.strictEqual(HL.scoreBee(toks(row(0, 0, 9, 'bee')), 'C').points, 28);
});
test('bee D: flower rings around a shared space, best split', function () {
  var ring = HL.neighborKeys(K(0, 0)).map(function (k) { var p = HL.parseKey(k); return [p[0], p[1], 'bee']; });
  assert.strictEqual(HL.scoreBee(toks(ring), 'D').points, 21);
  // a bee in the middle is its own single; the ring still counts
  assert.strictEqual(HL.scoreBee(toks(ring.concat([[0, 0, 'bee']])), 'D').points, 21 + 2);
  // an arc of 3 around a space is a ring of 3
  assert.strictEqual(HL.scoreBee(toks([[1, 0, 'bee'], [1, -1, 'bee'], [0, -1, 'bee']]), 'D').points, 8);
  // a straight line of 3 is not a ring: pair + single
  assert.strictEqual(HL.scoreBee(toks(row(0, 0, 3, 'bee')), 'D').points, 5 + 2);
});
test('frog runs: a triangle is allowed, but nothing may attach to it', function () {
  var tri = [[0, 0, 'frog'], [1, 0, 'frog'], [0, 1, 'frog']];
  assert.strictEqual(HL.scoreFrog(toks(tri), 'A').points, 8);
  assert.strictEqual(HL.scoreFrog(toks(tri.concat([[1, 1, 'frog']])), 'A').points, 0);
  assert.strictEqual(HL.scoreFrog(toks(tri), 'C').points, 10);
});
test('frog B: runs up to 5 (5+ = 15); C: only runs of 3–5', function () {
  assert.strictEqual(HL.scoreFrog(toks(row(0, 0, 5, 'frog')), 'B').points, 15);
  assert.strictEqual(HL.scoreFrog(toks(row(0, 0, 7, 'frog')), 'B').points, 15);
  assert.strictEqual(HL.scoreFrog(toks(row(0, 0, 2, 'frog')), 'C').points, 0);
  assert.strictEqual(HL.scoreFrog(toks(row(0, 0, 4, 'frog')), 'C').points, 12);
  assert.strictEqual(HL.scoreFrog(toks(row(0, 0, 6, 'frog')), 'C').points, 0);
});
test('frog D: 1 per frog + 1 per creature token next to the run (each counted once)', function () {
  var b = toks([[0, 0, 'frog'], [1, 0, 'frog'], [2, 0, 'bee'], [0, 1, 'hedgehog'], [5, 5, 'robin']]);
  assert.strictEqual(HL.scoreFrog(b, 'D').points, 2 + 2);
});
test('robin line of sight is straight and blocked by the first robin in the way', function () {
  var b = toks([[0, 0, 'robin'], [2, 0, 'robin'], [4, 0, 'robin']]);
  assert.strictEqual(HL.sightPairs(b).length, 2, '(0,0) cannot see (4,0) past (2,0)');
  assert.strictEqual(HL.scoreRobin(b, 'C').points, 6);
  assert.strictEqual(HL.sightPairs(toks([[0, 0, 'robin'], [1, 1, 'robin']])).length, 0, 'not on a straight line');
});
test('robin B: robins with no robin neighbour that see another robin', function () {
  var b = toks([[0, 0, 'robin'], [3, 0, 'robin'], [0, 5, 'robin'], [6, 7, 'robin']]);
  assert.strictEqual(HL.scoreRobin(b, 'B').points, 10, '3 count; the one off every line does not');
  assert.strictEqual(HL.scoreRobin(toks([[0, 0, 'robin'], [1, 0, 'robin']]), 'B').points, 0, 'neighbours do not count');
});
test('robin D: pair robins that see each other, by creature types between; each robin in one pair', function () {
  var b = toks([[0, 0, 'robin'], [1, 0, 'bee'], [2, 0, 'frog'], [3, 0, 'robin'], [4, 0, 'hedgehog'], [6, 0, 'robin']]);
  assert.strictEqual(HL.scoreRobin(b, 'D').points, 6, 'best pairing uses (0,0)-(3,0) with 2 types');
  var b2 = toks([[0, 0, 'robin'], [1, 0, 'bee'], [2, 0, 'robin'], [3, 0, 'frog'], [4, 0, 'robin'], [5, 0, 'frog'], [6, 0, 'robin']]);
  assert.strictEqual(HL.scoreRobin(b2, 'D').points, 6, 'two disjoint pairs, 1 type each');
});
test('butterfly B and C', function () {
  var b = toks([[0, 0, 'butterfly'], [1, 0, 'bee'], [1, -1, 'bee'], [0, -1, 'frog'], [-1, 0, 'frog'], [-1, 1, 'hedgehog'], [0, 1, 'butterfly']]);
  assert.strictEqual(HL.scoreButterfly(b, 'B').points, 5, 'bee and frog appear twice');
  assert.strictEqual(HL.scoreButterfly(b, 'C').points, 2 + 1);
});
test('butterfly D: adjacent butterflies pair up; types seen twice around the pair', function () {
  var b = toks([[0, 0, 'butterfly'], [1, 0, 'butterfly'], [1, -1, 'bee'], [2, 0, 'bee'], [-1, 0, 'frog'], [0, 1, 'frog'], [1, 1, 'hedgehog'], [7, 7, 'butterfly']]);
  assert.strictEqual(HL.scoreButterfly(b, 'D').points, 7);
  assert.strictEqual(HL.scoreButterfly(toks([[0, 0, 'butterfly'], [3, 3, 'butterfly']]), 'D').points, 0);
});
test('random games score with every variant combination without errors', function () {
  for (var s = 0; s < 40; s++) {
    var g = HL.newGame(1000 + s), rand = HL.makeRng(s);
    while (g.phase !== 'end') {
      HL.selectPair(g, Math.floor(rand() * 4));
      var spots = HL.validTilePositions(g.board);
      HL.placeTile(g, spots[Math.floor(rand() * spots.length)], Math.floor(rand() * 6));
      var tg = HL.validTokenTargets(g.board, g.held.token);
      if (tg.length) HL.placeToken(g, tg[Math.floor(rand() * tg.length)]); else HL.discardToken(g);
    }
    HL.LETTERS.forEach(function (v) {
      var vs = {}; HL.CREATURES.forEach(function (c) { vs[c] = v; });
      var sc = HL.scoreBoard(g.board, g.nature, vs);
      assert(isFinite(sc.total) && sc.total >= 0);
    });
  }
});

console.log('i18n (da + en)');
test('both languages define exactly the same keys, none empty', function () {
  var da = Object.keys(L.I18N.da).sort(), en = Object.keys(L.I18N.en).sort();
  assert.deepStrictEqual(da, en);
  da.forEach(function (k) { assert(String(L.I18N.da[k]).length && String(L.I18N.en[k]).length, k); });
});
test('every terrain, creature, rule and rating has a name in both languages', function () {
  ['da', 'en'].forEach(function (lang) {
    HL.TERRAINS.forEach(function (t) { assert.notStrictEqual(L.translate(lang, 'terrain_' + t), 'terrain_' + t); });
    HL.CREATURES.forEach(function (c) {
      ['creature_', 'ruleName_', 'rule_', 'count_', 'tableBy_'].forEach(function (p) {
        assert.notStrictEqual(L.translate(lang, p + c), p + c, lang + ' ' + p + c);
      });
    });
    HL.RATINGS.forEach(function (_, i) { assert.notStrictEqual(L.translate(lang, 'rating_' + i), 'rating_' + i); });
  });
  assert.strictEqual(L.translate('da', 'creature_hedgehog'), 'Pindsvin');
  assert.strictEqual(L.translate('en', 'creature_hedgehog'), 'Hedgehog');
  assert.strictEqual(L.translate('da', 'turn', { n: 3, max: 20 }), 'Tur 3/20');
  assert.strictEqual(L.translate('en', 'turn', { n: 3, max: 20 }), 'Turn 3/20');
  assert.strictEqual(L.translate('xx', 'title'), 'Havelykke', 'unknown language falls back to Danish');
});
test('placeholders match between languages', function () {
  Object.keys(L.I18N.da).forEach(function (k) {
    var ph = function (s) { return (String(s).match(/\{\w+\}/g) || []).sort().join(); };
    assert.strictEqual(ph(L.I18N.da[k]), ph(L.I18N.en[k]), k);
  });
});
test('no original-game names in the text', function () {
  var all = JSON.stringify(L.I18N).toLowerCase();
  ['cascadia', 'wildlife', 'habitat', 'keystone', 'salmon', 'elk', 'hawk', 'bear'].forEach(function (w) {
    assert(all.indexOf(w) < 0, 'found ' + w);
  });
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
