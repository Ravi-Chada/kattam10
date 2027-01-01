const assert = require('node:assert/strict');
const {once} = require('node:events');
const test = require('node:test');
const {createServer, tick} = require('../server');

test('remote seats, leaders, paired takeovers and timeout are server-enforced', async t => {
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const first = await fetch(base, {redirect: 'manual'});
  const room = new URL(first.headers.get('location'), base);
  const creator = first.headers.get('set-cookie').split(';')[0];

  async function guest() {
    const r = await fetch(room);
    return r.headers.get('set-cookie').split(';')[0];
  }
  async function action(cookie, data, expected = 204) {
    const u = new URL('/action' + room.search, base);
    const r = await fetch(u, {
      method: 'POST', headers: {cookie, origin: base, 'content-type': 'application/json'},
      body: JSON.stringify(data)
    });
    assert.equal(r.status, expected, await r.text());
  }
  async function state(cookie) {
    const controller = new AbortController();
    const u = new URL('/events' + room.search, base);
    const r = await fetch(u, {headers: {cookie}, signal: controller.signal});
    const chunk = await r.body.getReader().read();
    controller.abort();
    return JSON.parse(new TextDecoder().decode(chunk.value).trim().slice(6));
  }
  const red = await guest(), green = await guest(), lateRed = await guest(), lateGreen = await guest();
  await action(creator, {type: 'size', size: 2});
  await action(red, {type: 'claim', seat: 0, name: 'Red player'});
  await action(green, {type: 'claim', seat: 1, name: 'Green player'});
  await action(green, {type: 'kind', seat: 0, kind: 'Normal'}, 400);
  await action(green, {type: 'color', team: 0, color: 'Blue'}, 400);
  await action(red, {type: 'color', team: 0, color: 'Blue'});
  await action(green, {type: 'color', team: 1, color: 'Blue'}, 400);
  await action(red, {type: 'start'}, 400);
  await action(creator, {type: 'start'});
  await action(green, {type: 'roll'}, 400);
  await action(lateRed, {type: 'roll'}, 400);
  const forbidden = await fetch(new URL('/state' + room.search, base), {method: 'POST', headers: {cookie: green}});
  assert.equal(forbidden.status, 404);
  await action(lateRed, {type: 'claim', seat: 2, name: 'Late red'});
  await action(lateGreen, {type: 'claim', seat: 3, name: 'Late green'});
  await action(green, {type: 'approve', seat: 2}, 400);
  await action(red, {type: 'approve', seat: 2});
  assert.equal((await state(lateRed)).online.seat, -1);
  await action(green, {type: 'approve', seat: 3});
  assert.equal((await state(lateRed)).online.seat, 2);
  assert.equal((await state(lateGreen)).online.seat, 3);
  await action(lateRed, {type: 'kind', seat: 0, kind: 'Normal'}, 400);
  await action(red, {type: 'leader', seat: 2});
  await action(red, {type: 'kind', seat: 2, kind: 'Normal'}, 400);
  await action(lateRed, {type: 'kind', seat: 0, kind: 'Normal'});
  await action(red, {type: 'roll'}, 400);
  await action(lateRed, {type: 'kind', seat: 0, kind: 'Human'});
  await action(lateRed, {type: 'leader', seat: 0});
  await action(lateRed, {type: 'name', seat: 1, name: 'My new name'});
  const snapshot = await state(lateRed);
  assert.equal(snapshot.G.players[2].name, 'My new name');
  assert.equal(snapshot.G.players[1].name, 'Green player');
  const clock = t.mock.method(Date, 'now', () => snapshot.online.deadline);
  tick();
  clock.mock.restore();
  const after = await state(red);
  assert.equal(after.G.opening[0].turns, 1);
  assert.equal(after.G.turn, 0);
  assert.ok(after.online.deadline > snapshot.online.deadline);
});
