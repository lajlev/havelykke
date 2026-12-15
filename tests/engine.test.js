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
test('bestRotation matches neighbouring edges, keeps current on ties and single terrains', function () {
  // neighbours: east (1,0) is pond, south-east... DIRS[5]=(0,1) is veg; tile at 0,0 needs edge0=pond, edge5=veg
  var g = { board: board([[1, 0, ['pond']], [0, 1, ['veg']]]), scenario: null };
  var tile = { terrains: ['veg', 'pond'] };
  var r = HL.bestRotation(g, tile, '0,0', 0);
  var e = HL.tileEdges(tile, r);
  assert.strictEqual(e[0], 'pond'); assert.strictEqual(e[5], 'veg');
  assert.strictEqual(HL.bestRotation(g, tile, '0,0', r), r);
  assert.strictEqual(HL.bestRotation(g, { terrains: ['herb'] }, '0,0', 3), 3);
  // no neighbours matching anything: all rotations tie, keep current
  var g2 = { board: board([[1, 0, ['herb']]]), scenario: null };
  assert.strictEqual(HL.bestRotation(g2, tile, '0,0', 4), 4);
  // tie between rotations with equal matches keeps current
  var g3 = { board: board([[1, 0, ['pond']]]), scenario: null };
  var cur = 5; // edges[0] of rot 5 is pond? check match then ensure stable
  var rr = HL.bestRotation(g3, tile, '0,0', cur);
  assert.strictEqual(HL.tileEdges(tile, rr)[0], 'pond');
  assert.strictEqual(HL.bestRotation(g3, tile, '0,0', rr), rr);
});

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

console.log('Solo challenges');
function goal(board, nature, id, type) { return HL.goalProgress(board, nature, id).filter(function (x) { return x.goal.type === type; })[0]; }
function gameWith(id, b) { var g = HL.newGame(5, { scenario: id }); if (b) g.board = b; return g; }
test('15 challenges with fixed variants; a challenge game uses them', function () {
  assert.strictEqual(HL.SCENARIOS.length, 15);
  HL.SCENARIOS.forEach(function (sc, i) {
    assert.strictEqual(sc.id, i + 1);
    HL.CREATURES.forEach(function (c) { assert(HL.LETTERS.indexOf(sc.variants[c]) >= 0); });
    assert(sc.goals.length >= 1 && sc.goals.length <= 4 && sc.goals[0].type === 'total');
  });
  var g = HL.newGame(9, { scenario: 5 });
  assert.deepStrictEqual(g.variants, { hedgehog: 'C', bee: 'D', frog: 'B', robin: 'B', butterfly: 'B' });
  assert.strictEqual(g.scenario, 5);
  assert.strictEqual(HL.newGame(9).scenario, null);
  assert.deepStrictEqual(HL.newGame(9).deck.map(function (x) { return x.id; }), g.deck.map(function (x) { return x.id; }), 'same deck as a free game');
});
test('goal: total, creature total, bed total, creature points, bed points', function () {
  var b = toks(row(0, 0, 2, 'hedgehog'));
  assert.deepStrictEqual([goal(b, 0, 1, 'total').value, goal(b, 0, 1, 'total').ok], [HL.scoreBoard(b, 0).total, false]);
  var b7 = toks(row(0, 0, 4, 'robin').map(function (x, i) { return [i * 2, 0, 'robin']; }));
  var r7 = goal(b7, 0, 7, 'creaturePts');  // robin D: pairs by types between; empty between -> 0
  assert.strictEqual(r7.target, 20);
  assert.strictEqual(r7.value, HL.scoreRobin(b7, 'D').points);
  var pond = board([[0, 0, ['pond']], [1, 0, ['pond']], [2, 0, ['pond']], [3, 0, ['pond']], [4, 0, ['pond']]]);
  var g8 = goal(pond, 0, 8, 'bedPts');
  assert.deepStrictEqual([g8.value, g8.ok], [5, true]);
  assert.strictEqual(goal(pond, 0, 14, 'bedTotal').value, HL.scoreBoard(pond, 0).terrainTotal);
  assert.strictEqual(goal(pond, 0, 10, 'creatureTotal').value, 0);
});
test('goal: each creature / each bed / any N beds / any N creatures', function () {
  var b = board([[0, 0, ['pond']], [1, 0, ['pond']], [2, 0, ['veg']]]);
  assert.strictEqual(goal(b, 0, 9, 'eachBedPts').value, 0, 'flower, herb, orchard are missing');
  assert.strictEqual(goal(b, 0, 9, 'eachCreaturePts').value, 0);
  var big = [];
  for (var i = 0; i < 7; i++) { big.push([i, 0, ['pond']]); big.push([i, 2, ['herb']]); big.push([i, 4, ['orchard']]); }
  var any = goal(board(big), 0, 10, 'anyBeds');
  assert.deepStrictEqual([any.value, any.target, any.ok], [3, 3, true], 'three beds of 7+ points');
  var ac = goal(toks(row(0, 0, 1, 'hedgehog')), 0, 15, 'anyCreatures');
  assert.deepStrictEqual([ac.value, ac.target, ac.ok], [0, 2, false]);
});
test('goal: place at least N of each creature / N of one creature', function () {
  var list = [];
  HL.CREATURES.forEach(function (c, ci) { for (var i = 0; i < 4; i++) list.push([i * 2, ci * 2, c]); });
  assert(goal(toks(list), 0, 6, 'placeEach').ok);
  assert(!goal(toks(list.slice(1)), 0, 6, 'placeEach').ok);
  var five = toks([0, 2, 4, 6, 8].map(function (q) { return [q, 0, 'robin']; }));
  assert(goal(five, 0, 13, 'placeCount').ok);
  assert.strictEqual(goal(toks([[0, 0, 'robin']]), 0, 13, 'placeCount').value, 1);
});
test('goal: every [butterfly] must touch a [bee] (checked at the end)', function () {
  var ok = toks([[0, 0, 'butterfly'], [1, 0, 'bee'], [5, 5, 'butterfly'], [5, 6, 'bee']]);
  var m = goal(ok, 0, 13, 'mustAdjacent');
  assert.deepStrictEqual([m.value, m.target, m.ok], [2, 2, true]);
  assert(!goal(toks([[0, 0, 'butterfly'], [1, 0, 'bee'], [5, 5, 'butterfly']]), 0, 13, 'mustAdjacent').ok);
  assert(!goal(toks([[1, 0, 'bee']]), 0, 13, 'mustAdjacent').ok, 'needs at least one butterfly');
});
test('fully scored: top of the point table, per variant', function () {
  // hedgehog B: every trio; bee A: every line of 4; frog A: run of 7+; robin A: 8+ loners; butterfly A: 5 types around
  var V = { hedgehog: 'B', bee: 'A', frog: 'A', robin: 'A', butterfly: 'A' };
  assert.strictEqual(HL.fullScoreCount(toks(row(0, 0, 3, 'hedgehog').concat(row(0, 3, 3, 'hedgehog'))), V), 2);
  assert.strictEqual(HL.fullScoreCount(toks(row(0, 0, 4, 'bee')), V), 1);
  assert.strictEqual(HL.fullScoreCount(toks(row(0, 0, 7, 'frog')), V), 1);
  assert.strictEqual(HL.fullScoreCount(toks(row(0, 0, 6, 'frog')), V), 0);
  var b = toks([[0, 0, 'butterfly'], [1, 0, 'bee'], [1, -1, 'hedgehog'], [0, -1, 'frog'], [-1, 0, 'robin'], [-1, 1, 'butterfly']]);
  assert.strictEqual(HL.fullScoreCount(b, V), 1, 'the butterfly at (0,0) has all 5 types around it; the other one does not');
});
test('fully scored: C and D variants', function () {
  var V = { hedgehog: 'C', bee: 'D', frog: 'C', robin: 'C', butterfly: 'C' };
  assert.strictEqual(HL.fullScoreCount(toks([[0, 0, 'hedgehog']].concat(row(3, 0, 2, 'hedgehog'), row(8, 0, 3, 'hedgehog'))), V), 1, 'one of each size');
  var ring = HL.neighborKeys(K(0, 0)).map(function (k) { var p = HL.parseKey(k); return [p[0], p[1], 'bee']; });
  assert.strictEqual(HL.fullScoreCount(toks(ring), V), 1, 'a ring of 6');
  assert.strictEqual(HL.fullScoreCount(toks(row(0, 0, 5, 'frog')), V), 1, 'frog C: run of exactly 5');
  var hd = { hedgehog: 'D', bee: 'C', frog: 'D', robin: 'D', butterfly: 'D' };
  assert.strictEqual(HL.fullScoreCount(toks(row(0, 0, 4, 'hedgehog')), hd), 1, 'hedgehog D: group of 4');
  assert.strictEqual(HL.fullScoreCount(toks(row(0, 0, 8, 'bee')), hd), 1, 'bee C: group of 8');
});
test('restriction: two creatures can never be placed next to each other', function () {
  var g = gameWith(8, board([[0, 0, null, 'bee'], [1, 0], [3, 0]]));
  assert(HL.tokenRestriction(g, K(1, 0), 'hedgehog'), 'next to a bee');
  assert.strictEqual(HL.tokenRestriction(g, K(3, 0), 'hedgehog'), null);
  assert.deepStrictEqual(HL.tokenTargets(g, 'hedgehog'), [K(3, 0)]);
  g.phase = 'placeToken'; g.held = { token: 'hedgehog', tile: g.board[K(1, 0)].tile, tileIdx: 0, tokenIdx: 0 };
  assert.strictEqual(HL.placeToken(g, K(1, 0)), false, 'enforced in placeToken');
  assert(HL.placeToken(g, K(3, 0)));
  assert.strictEqual(HL.tokenRestriction(gameWith(1, g.board), K(1, 0), 'hedgehog'), null, 'free of restrictions outside challenge 8');
});
test("restriction: a creature can't be placed on a bed", function () {
  var g = gameWith(12, board([[0, 0, ['pond']], [2, 0, ['pond', 'veg']], [4, 0, ['herb']]]));
  assert(HL.tokenRestriction(g, K(0, 0), 'frog'));
  assert(HL.tokenRestriction(g, K(2, 0), 'frog'), 'any half counts');
  assert.strictEqual(HL.tokenRestriction(g, K(4, 0), 'frog'), null);
  assert.strictEqual(HL.tokenRestriction(g, K(0, 0), 'bee'), null);
});
test("restriction: two beds can't touch; enforced per rotation; waived if the tile fits nowhere", function () {
  var g = gameWith(11, board([[0, 0, ['flower']]]));
  var pondTile = { id: 'p', terrains: ['pond'], creatures: ['frog'], keystone: true };
  assert(HL.tileRestriction(g, K(1, 0), pondTile, 0), 'pond next to flower');
  assert.strictEqual(HL.tilePositions(g, pondTile).length, HL.validTilePositions(g.board).length, 'fits nowhere -> waived');
  assert(HL.tileRestrictionWaived(g, pondTile));
  // dual tile: one rotation puts the herb half against the flower bed, which is fine
  var dual = { id: 'd', terrains: ['pond', 'herb'], creatures: ['frog'], keystone: false };
  var ok = [0, 1, 2, 3, 4, 5].filter(function (r) { return !HL.tileRestriction(g, K(1, 0), dual, r); });
  assert(ok.length > 0 && ok.length < 6, 'some rotations allowed: ' + ok);
  g.phase = 'placeTile'; g.held = { tile: dual, token: null, tileIdx: 0, tokenIdx: 0 };
  var bad = [0, 1, 2, 3, 4, 5].filter(function (r) { return ok.indexOf(r) < 0; })[0];
  assert.strictEqual(HL.placeTile(g, K(1, 0), bad), false);
  assert(HL.placeTile(g, K(1, 0), ok[0]));
});
test('challenge result: passed only when every goal is met', function () {
  var g = gameWith(1);
  var r = HL.scenarioResult(g);
  assert.strictEqual(r.passed, false);
  assert.strictEqual(r.goals.length, 1);
  assert.strictEqual(HL.scenarioResult(HL.newGame(3)).passed, false, 'no challenge, nothing to pass');
});
test('random challenge games always finish (restrictions never get stuck)', function () {
  [8, 11, 12, 14].forEach(function (id) {
    for (var s = 0; s < 15; s++) {
      var g = HL.newGame(500 + s, { scenario: id }), rand = HL.makeRng(s), guard = 0;
      while (g.phase !== 'end' && guard++ < 200) {
        HL.selectPair(g, Math.floor(rand() * 4));
        var spots = HL.tilePositions(g, g.held.tile), placed = false;
        for (var i = 0; i < spots.length && !placed; i++) for (var r = 0; r < 6 && !placed; r++) placed = HL.placeTile(g, spots[(i + s) % spots.length], r);
        assert(placed, 'tile placed in challenge ' + id);
        var tg = HL.tokenTargets(g, g.held.token);
        if (tg.length) assert(HL.placeToken(g, tg[0])); else HL.discardToken(g);
      }
      assert.strictEqual(g.phase, 'end');
      HL.scenarioResult(g);
    }
  });
});

console.log('Cloud sync merge (pure)');
var Sync = require('../js/sync.js');
test('progress merge: union of passed challenges, max best score per challenge', function () {
  var m = Sync.mergeProgress({ passed: { 1: true, 2: true }, best: { 1: 81, 2: 79, 3: 40 } }, { passed: { 3: true }, best: { 1: 90, 2: 60, 4: 12 } });
  assert.deepStrictEqual(m.passed, { 1: true, 2: true, 3: true });
  assert.deepStrictEqual(m.best, { 1: 90, 2: 79, 3: 40, 4: 12 });
  assert.deepStrictEqual(Sync.mergeProgress(null, undefined), { passed: {}, best: {} });
  assert.deepStrictEqual(Sync.mergeProgress({ passed: { 5: false }, best: { 5: 'x', 6: -3 } }, {}), { passed: {}, best: {} }, 'junk ignored');
});
test('settings merge: last write wins by timestamp; unknown keys dropped; missing keys kept from the older side', function () {
  var local = { skin: 'xmas', lang: 'en', sound: 'off', seenVersion: '1.7.0', updatedAt: 200, junk: 1 };
  var cloud = { skin: 'garden', lang: 'da', updatedAt: 100 };
  assert.deepStrictEqual(Sync.mergeSettings(local, cloud), { skin: 'xmas', lang: 'en', sound: 'off', seenVersion: '1.7.0', updatedAt: 200 });
  var newer = Sync.mergeSettings({ skin: 'xmas', sound: 'off', updatedAt: 50 }, { skin: 'garden', lang: 'da', updatedAt: 300 });
  assert.deepStrictEqual(newer, { skin: 'garden', lang: 'da', sound: 'off', updatedAt: 300 });
  assert.strictEqual(Sync.mergeSettings({ skin: 'xmas' }, null).skin, 'xmas', 'a fresh device without cloud data keeps its settings');
});
test('user merge combines both parts; score entry matches the Firestore rules', function () {
  var u = Sync.mergeUser({ progress: { passed: { 1: true } }, settings: { lang: 'en', updatedAt: 5 } }, { progress: { best: { 1: 70 } }, settings: { lang: 'da', updatedAt: 9 } });
  assert.deepStrictEqual(u, { progress: { passed: { 1: true }, best: { 1: 70 } }, settings: { lang: 'da', updatedAt: 9 } });
  var e = Sync.scoreEntry({ uid: 'abc', displayName: 'Michael Lajlev', score: 93.6, challengeId: 7, theme: 'xmas', variants: { bee: 'A' } });
  assert.deepStrictEqual(e, { uid: 'abc', displayName: 'Michael', score: 94, mode: 'challenge', challengeId: '7', theme: 'xmas', variants: { bee: 'A' } });
  assert(Number.isInteger(e.score) && typeof e.challengeId === 'string');
  var f = Sync.scoreEntry({ uid: 'abc', displayName: '', score: 999 });
  assert.deepStrictEqual([f.mode, f.score, f.displayName, 'challengeId' in f], ['free', 250, '?', false]);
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
test('changelog: VERSION is the newest entry; every entry has DA and EN text, newest first', function () {
  var CL = require('../js/changelog.js');
  assert(/^\d+\.\d+\.\d+$/.test(CL.VERSION));
  assert.strictEqual(CL.CHANGELOG[0].version, CL.VERSION);
  var num = function (v) { return v.split('.').reduce(function (a, x) { return a * 1000 + +x; }, 0); };
  CL.CHANGELOG.forEach(function (e, i) {
    assert(/^\d{4}-\d{2}-\d{2}$/.test(e.date), e.version + ' date');
    assert(e.items.da.length && e.items.da.length === e.items.en.length, e.version + ': same number of DA and EN items');
    e.items.da.concat(e.items.en).forEach(function (x) { assert(String(x).trim().length, e.version + ' empty item'); });
    if (i) assert(num(CL.CHANGELOG[i - 1].version) > num(e.version) && CL.CHANGELOG[i - 1].date >= e.date, 'newest first');
  });
  var all = JSON.stringify(CL.CHANGELOG).toLowerCase();
  ['cascadia', 'wildlife', 'habitat', 'keystone', 'salmon', 'hawk'].forEach(function (w) { assert(all.indexOf(w) < 0, 'found ' + w); });
});
test('themed (skin) keys exist in both languages, override a base key, and keep placeholders', function () {
  L.SKINS.filter(function (k) { return k !== 'garden'; }).forEach(function (skin) {
    var da = L.I18N.da[skin], en = L.I18N.en[skin];
    assert(da && en, skin + ' dictionaries in both languages');
    assert.deepStrictEqual(Object.keys(da).sort(), Object.keys(en).sort(), skin + ': same keys in da and en');
    var ph = function (s) { return (String(s).match(/\{\w+\}/g) || []).sort().join(); };
    Object.keys(da).forEach(function (k) {
      assert(L.I18N.da[k] != null && L.I18N.en[k] != null, skin + '.' + k + ' has a base (garden) text in both languages');
      assert(String(da[k]).length && String(en[k]).length, skin + '.' + k + ' not empty');
      assert.strictEqual(ph(da[k]), ph(L.I18N.da[k]), skin + '.' + k + ' keeps the da placeholders');
      assert.strictEqual(ph(en[k]), ph(L.I18N.en[k]), skin + '.' + k + ' keeps the en placeholders');
    });
    ['da', 'en'].forEach(function (lang) {
      // every creature, terrain and variant name has a themed text; others fall back to the base text
      HL.CREATURES.forEach(function (c) {
        assert(L.I18N[lang][skin]['creature_' + c], lang + ' ' + skin + ' creature_' + c);
        HL.LETTERS.forEach(function (v) { assert(L.I18N[lang][skin]['v_' + c + '_' + v + '_name'], lang + ' ' + skin + ' ' + c + v); });
      });
      HL.TERRAINS.forEach(function (x) { assert(L.I18N[lang][skin]['terrain_' + x], lang + ' ' + skin + ' terrain_' + x); });
      assert.strictEqual(L.translate(lang, 'turn', { n: 1, max: 20 }, skin), L.translate(lang, 'turn', { n: 1, max: 20 }), 'unthemed keys fall back');
    });
  });
  assert.strictEqual(L.translate('da', 'creature_hedgehog', null, 'xmas'), 'Rensdyr');
  assert.strictEqual(L.translate('en', 'creature_hedgehog', null, 'xmas'), 'Reindeer');
  assert.strictEqual(L.translate('en', 'creature_hedgehog'), 'Hedgehog');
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

test('calendar doors unlock on local dates and stay open in later years', function () {
  assert.strictEqual(HL.CALENDAR.length, 24);
  assert.strictEqual(HL.calendarToday(new Date(2026, 10, 30)), null);
  assert.strictEqual(HL.calendarToday(new Date(2026, 11, 7)).day, 7);
  assert.strictEqual(HL.calendarToday(new Date(2026, 11, 24)).day, 24);
  assert.strictEqual(HL.calendarToday(new Date(2026, 11, 27)), null);
  assert.strictEqual(HL.calendarToday(new Date(2027, 11, 1)).day, 1);
  HL.CALENDAR.forEach(function (door, i) {
    assert.strictEqual(door.day, i + 1);
    assert(!HL.calendarUnlocked(door.day, new Date(2026, 11, i, 23, 59)));
    assert(HL.calendarUnlocked(door.day, new Date(2026, 11, i + 1)));
    assert(HL.calendarUnlocked(door.day, new Date(2027, 0, 1)));
    var g = HL.newGame(1, { scenario: door.id });
    assert.deepStrictEqual(g.variants, door.variants);
    assert.strictEqual(HL.scenarioResult(g).goals.length, 2);
  });
  assert.strictEqual(new Set(HL.CALENDAR.map(function (door) { return JSON.stringify(door.goals); })).size, 24);
});

test('all five calendar cards score qualifying tokens through preview and final scorers', function () {
  var b = board([
    [0, 0, ['veg'], 'butterfly'], [1, 0, ['veg'], 'hedgehog'],
    [1, -1, ['veg'], 'hedgehog'], [-1, 0, ['pond'], 'frog'],
    [0, 1, ['veg'], 'bee'], [-1, 2, ['veg'], 'robin'],
    [9, 9, ['veg'], 'frog'], [8, 8, ['veg'], 'bee']
  ]);
  var expected = { hedgehog: 8, bee: 4, frog: 4, robin: 4, butterfly: 5 };
  var scored = HL.scoreBoard(b, 0, HL.CALENDAR[0].variants);
  Object.keys(expected).forEach(function (c) {
    var scorer = HL['score' + c.charAt(0).toUpperCase() + c.slice(1)];
    assert.strictEqual(scorer(b, 'E').points, expected[c], c);
    assert.strictEqual(scored.creatures[c].points, expected[c], c);
  });
});

test('itemDeltas reports changed scores of other tokens on placement', function () {
  var b = board([[0, 0, ['veg'], 'robin'], [3, 0, ['veg'], null]]);
  var v = HL.defaultVariants ? HL.defaultVariants() : null;
  var before = HL.itemScores(b, v);
  b[K(3, 0)].token = 'robin';
  var d = HL.itemDeltas(before, HL.itemScores(b, v), [K(3, 0) + ':token']);
  assert(d.every(function (x) { return x.k !== K(3, 0) || x.kind !== 'token'; }));
  assert(Array.isArray(d));
  assert.deepStrictEqual(HL.itemDeltas(before, before), []);
});

console.log('\nUndo');
function toPlaceToken(seed) {
  var g = HL.newGame(seed);
  HL.selectPair(g, 0, 0);
  if (g.phase !== 'placeTile') throw new Error('expected placeTile, got ' + g.phase);
  for (var rot = 0; rot < 6; rot++) for (var i = 0; i < HL.validTilePositions(g.board).length; i++) {
    var k = HL.validTilePositions(g.board)[i];
    if (HL.placeTile(g, k, rot)) return { g: g, k: k, rot: rot };
  }
  throw new Error('no valid tile placement');
}
test('undo restores turn-start item scores (no stale tile effects)', function () {
  var g = HL.newGame(7); HL.selectPair(g, 0, 0);
  var before = JSON.stringify(HL.itemScores(g.board, g.variants));
  HL.validTilePositions(g.board).filter(function (p) { return HL.placeTile(g, p, 0); });
  assert.strictEqual(HL.undo(g), true);
  assert.strictEqual(JSON.stringify(HL.itemScores(g.board, g.variants)), before);
});
test('undo restores board, hand, market and rng after tile placement', function () {
  var g = HL.newGame(7); HL.selectPair(g, 0, 0);
  var snap = JSON.stringify({ b: g.board, h: g.held, m: g.market, d: g.deck, bag: g.bag, n: g.nature, t: g.turn, p: g.phase });
  var rng = g._rand.getState();
  var k = HL.validTilePositions(g.board).filter(function (p) { return HL.placeTile(g, p, 0); })[0];
  assert(k && g.phase === 'placeToken' && HL.canUndo(g));
  assert.strictEqual(HL.undo(g), true);
  assert.strictEqual(JSON.stringify({ b: g.board, h: g.held, m: g.market, d: g.deck, bag: g.bag, n: g.nature, t: g.turn, p: g.phase }), snap);
  assert.strictEqual(g._rand.getState(), rng);
  assert.strictEqual(HL.canUndo(g), false);
});
test('replay after undo matches a game without undo (rng restored)', function () {
  var a = toPlaceToken(11), b = toPlaceToken(11);
  HL.undo(a.g);
  assert(HL.placeTile(a.g, a.k, a.rot));
  var A = a.g, B = b.g;
  HL.discardToken(A); HL.discardToken(B);
  assert.deepStrictEqual(A.market, B.market);
  assert.deepStrictEqual(A.bag, B.bag);
  assert.strictEqual(A._rand.getState(), B._rand.getState());
});
test('undo window closes when the next tiles are drawn', function () {
  var r = toPlaceToken(5);
  HL.discardToken(r.g);
  assert.strictEqual(r.g.phase, 'choose');
  assert.strictEqual(HL.canUndo(r.g), false);
  assert.strictEqual(HL.undo(r.g), false);
});
test('undo is a no-op when nothing was placed', function () {
  var g = HL.newGame(3);
  assert.strictEqual(HL.undo(g), false);
  HL.selectPair(g, 0, 0);
  assert.strictEqual(HL.undo(g), false);
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
