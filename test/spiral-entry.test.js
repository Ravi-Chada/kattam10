const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../public/game.js'), 'utf8');
const context = vm.createContext({});
vm.runInContext(source +
  '\nthis.rules = {moves, apply};', context);
const {moves, apply} = context.rules;

function state(spear = true) {
  return {
    turn: 0, pool: [3], rolls: 0, over: null,
    players: [{team: 0, cape: true, spear}],
    teams: [0, 1].map(() => ({
      pos: Array(10).fill(-1), out: Array(10).fill(true),
      groups: [], queue: [2, 2, 1, 1]
    }))
  };
}

test('overshooting spiral entry is illegal and leaves the waiting piece alone', () => {
  const S = state();
  S.teams[0].pos[0] = 'c';
  S.teams[0].pos[1] = 58;
  assert.equal(moves(S, 3).length, 0);
  assert.deepEqual(S.teams[0].pos.slice(0, 2), ['c', 58]);
  assert.equal(S.teams[0].groups.length, 0);
  assert.deepEqual(S.pool, [3]);
});

test('exact rolls enter the spiral and consume only that roll', () => {
  for (const r of [1, 2, 3, 4, 5, 6, 12]) {
    const S = state();
    S.teams[0].pos[0] = 60 - r;
    S.pool = [r, 4];
    assert.equal(moves(S, r + 1).some(m => m.i === 0), false);
    const m = moves(S, r).find(m => m.i === 0);
    assert.equal(m.to, 'c');
    apply(S, m);
    assert.equal(S.teams[0].pos[0], 'c');
    assert.equal(S.teams[0].pos.filter(p => p === 'c').length, 1);
    assert.deepEqual(S.pool, [4]);
  }
});

test('without a bow, an overshooting move continues around the outer loop', () => {
  const S = state(false);
  S.teams[0].pos[0] = 58;
  const m = moves(S, 3).find(m => m.i === 0);
  assert.equal(m.to, 13);
  apply(S, m);
  assert.equal(S.teams[0].pos[0], 13);
});

test('the last piece does not win while another roll remains unused', () => {
  const S = state();
  S.pool = [5, 3];
  S.teams[0].pos = Array(10).fill('f');
  S.teams[0].pos[9] = 'g';
  S.teams[0].groups = [{ids: [9], d: 15}];
  const m = moves(S, 3).find(m => m.g === 0);
  assert.ok(m);
  apply(S, m);
  assert.equal(S.pool.length, 1);
  assert.equal(S.teams[0].pos.filter(p => p === 'f').length, 10);
  assert.equal(S.over, null);
});
