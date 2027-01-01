const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const http = require('node:http');
const {handleRoomRequest} = require('../server/rooms');

const context = vm.createContext({});
vm.runInContext(
  fs.readFileSync('shared/rules/standard.js', 'utf8') +
  fs.readFileSync('shared/rules/engine.js', 'utf8') +
  '\nglobalThis.engine = {moves, apply};', context);
const {moves, apply} = context.engine;
const team = () => ({pos: Array(10).fill(-1), out: Array(10).fill(false), groups: [], queue: [4, 2, 2, 1, 1]});

test('extracted rules allow entry only after a cape and consume the roll', () => {
  const game = {turn: 0, players: [{team: 0, cape: false}, {team: 1}], teams: [team(), team()], pool: [1], rolls: 0};
  assert.equal(moves(game, 1).length, 0);
  game.players[0].cape = true;
  assert.equal(moves(game, 2).length, 0);
  const move = moves(game, 1)[0];
  apply(game, move);
  assert.equal(game.teams[0].pos[0], 0);
  assert.equal(game.teams[0].out[0], true);
  assert.equal(game.pool.length, 0);
});

test('room relay sends updates to subscribers and keeps rooms separate', async t => {
  const server = http.createServer((req, res) => {
    if (!handleRoomRequest(req, res, new URL(req.url, 'http://localhost'))) res.writeHead(404).end();
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const controller = new AbortController();
  t.after(() => controller.abort());
  const events = await fetch(`${base}/events?room=one`, {signal: controller.signal});
  const reader = events.body.getReader();
  const decode = new TextDecoder();
  assert.equal(decode.decode((await reader.read()).value), 'data: null\n\n');
  assert.equal((await fetch(`${base}/state?room=one`, {method: 'POST', body: '{"turn":1}'})).status, 200);
  assert.equal(decode.decode((await reader.read()).value), 'data: {"turn":1}\n\n');
  assert.equal((await fetch(`${base}/state?room=one`, {method: 'POST', body: '{'})).status, 400);
  const second = await fetch(`${base}/events?room=two`, {signal: controller.signal});
  assert.equal(decode.decode((await second.body.getReader().read()).value), 'data: null\n\n');
});
