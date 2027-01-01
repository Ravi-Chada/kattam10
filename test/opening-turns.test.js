const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../public/game.js'), 'utf8');

function game() {
  const faces = [];
  const math = Object.create(Math);
  math.random = () => {
    assert.ok(faces.length, 'unexpected roll');
    return (faces.shift() + 0.1) / 4;
  };
  const context = vm.createContext({Math: math, window: {}, render() {}, setTimeout() {}});
  vm.runInContext(source +
    `\nseats=['Human','Human'];newGame();
    this.api={state:()=>G,next,roll,forfeit};`, context);
  return {api: context.api, faces};
}

test('opening turns are consecutive and capped at three', () => {
  const {api} = game();
  api.next();
  assert.equal(api.state().turn, 0);
  api.next();
  assert.equal(api.state().turn, 0);
  api.next();
  assert.equal(api.state().turn, 1);
  api.next();
  api.next();
  api.next();
  assert.equal(api.state().turn, 0);
  api.next();
  assert.equal(api.state().turn, 1);
});

test('rolling a 1 ends the current player’s opening turns, even after forfeiting', () => {
  for (const priorTurns of [0, 1]) {
    const {api, faces} = game();
    if (priorTurns) api.next();
    faces.push(0, 1);
    api.roll();
    api.forfeit();
    assert.equal(api.state().turn, 1);
    assert.equal(api.state().players[0].cape, true);
  }
});

test('three 5s in one turn become one 1 without an additional bonus roll', () => {
  const {api, faces} = game();
  faces.push(2, 3, 3, 3, 2, 3, 2, 3, 1, 3);
  for (let i = 0; i < 5; i++) api.roll();
  const S = api.state();
  assert.deepEqual(Array.from(S.pool), [1, 6, 4]);
  assert.equal(S.rolls, 0);
  assert.equal(S.players[0].cape, true);
  api.next();
  assert.equal(api.state().turn, 1);
});

test('5s do not accumulate across opening turns', () => {
  const {api, faces} = game();
  faces.push(2, 3);
  api.roll();
  api.forfeit();
  faces.push(2, 3, 2, 3);
  api.roll();
  api.roll();
  assert.deepEqual(Array.from(api.state().pool), [5, 5]);
  assert.equal(api.state().players[0].cape, false);
});

test('5s stay as 5s once the player has earned a cape', () => {
  const {api, faces} = game();
  faces.push(0, 1, 2, 3, 2, 3, 2, 3, 1, 3);
  for (let i = 0; i < 5; i++) api.roll();
  assert.deepEqual(Array.from(api.state().pool), [1, 5, 5, 5, 4]);
  assert.equal(api.state().players[0].cape, true);
});
