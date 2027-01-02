const http = require('http');
const fs = require('fs');
const crypto = require('crypto');
const vm = require('vm');

const source = fs.readFileSync(__dirname + '/public/index.html', 'utf8');
const gameSource = fs.readFileSync(__dirname + '/public/game.js', 'utf8');
const page = source.replace('<script>', '<script>window.ONLINE=1</script>\n<script>');
const rooms = new Map();
const colors = ['Red', 'Green', 'Blue', 'Purple', 'Orange', 'Pink'];
const token = () => crypto.randomBytes(24).toString('base64url');
const cleanName = (name, max = 20) => typeof name === 'string' ? name.replace(/[<>&"']/g, '').trim().slice(0, max) : '';
class ActionError extends Error {}

function engine(n) {
  const context = vm.createContext({window: {}, document: {getElementById: () => ({value: 3})}, render() {}, setTimeout() {}});
  vm.runInContext(gameSource + `
    seats=Array(${n * 2}).fill('Normal'); mute=true; newGame();
    globalThis.game={
      state:()=>G, snapshot:()=>({G,start,avs}), history:()=>hist.length,
      roll, play, next, forfeit,
      undo:()=>{G=hist.pop();sel=null},
      legal:r=>moves(G,r), plan:()=>plan(G,false),
      editPlayer:(i,values)=>[G,start,...hist].forEach(s=>Object.assign(s.players[i],values)),
      editColor:(i,color)=>[G,start,...hist].forEach(s=>s.colors[i]=color),
      editTeam:(i,name)=>[G,start,...hist].forEach(s=>s.tn[i]=name)
    };`, context);
  return context.game;
}

function newRoom(creator) {
  const game = engine(1);
  return {
    creator, game, seats: Array(2).fill(null), leaders: [null, null], pending: [null, null],
    name: '', started: false, deadline: null, botAt: 0, clients: new Set()
  };
}

function mySeat(room, session) {
  return room.seats.indexOf(session);
}

function info(room, session) {
  const G = room.game.state(), seat = mySeat(room, session);
  return {
    ...room.game.snapshot(),
    online: {
      seat, name: room.name, creator: room.creator === session, started: room.started, canUndo: seat === G.turn && room.game.history() > 0,
      deadline: room.deadline, serverTime: Date.now(), leaders: room.leaders,
      claimed: room.seats.map(Boolean),
      pending: room.pending.map(p => p && {seat: p.seat, name: p.name, approved: p.approved}),
      waiting: room.pending.some(p => p && p.session === session),
      closed: G.teams.some(t => t.out.every(Boolean))
    }
  };
}

function send(room) {
  for (const client of room.clients) {
    client.res.write(`data: ${JSON.stringify(info(room, client.session))}\n\n`);
  }
}

function startTurn(room) {
  const S = room.game.state();
  room.deadline = room.started && S.over == null && (S.players[S.turn].kind !== 'Human' || room.seats[S.turn]) ? Date.now() + 300000 : null;
  room.botAt = Date.now() + 400;
}

function advance(room) {
  const g = room.game, S = g.state();
  if (S.over != null) {
    room.deadline = null;
    return;
  }
  if (!S.rolls && (!S.pool.length || !S.players[S.turn].cape)) {
    g.next();
    startTurn(room);
  } else if (!S.rolls && S.pool.length && !g.history() && !S.pool.some(r => g.legal(r).length)) {
    g.forfeit();
    startTurn(room);
  }
}

function assign(room, seat, session, name) {
  const team = seat % 2;
  room.seats[seat] = session;
  room.game.editPlayer(seat, {kind: 'Human', name});
  if (room.leaders[team] == null) room.leaders[team] = seat;
}

function approvePending(room) {
  if (!room.pending.every(p => p && p.approved)) return;
  const S = room.game.state();
  if (S.teams.some(t => t.out.every(Boolean)) || room.pending.some(p => S.players[p.seat].kind === 'Human')) {
    room.pending = [null, null];
    return;
  }
  for (const p of room.pending) assign(room, p.seat, p.session, p.name);
  room.pending = [null, null];
}

function action(room, session, data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new ActionError('Invalid action.');
  if (room.started && room.deadline !== null && room.deadline <= Date.now() && room.game.state().players[room.game.state().turn].kind === 'Human') {
    room.game.forfeit();
    startTurn(room);
    send(room);
    if (['roll', 'play', 'undo', 'forfeit'].includes(data.type)) throw new ActionError('Your turn has timed out.');
  }
  const g = room.game, S = g.state(), seat = mySeat(room, session);
  const team = Number.isInteger(data.seat) ? data.seat % 2 : -1;
  const validSeat = Number.isInteger(data.seat) && data.seat >= 0 && data.seat < room.seats.length;
  const leader = t => seat >= 0 && room.leaders[t] === seat;
  const fail = text => { throw new ActionError(text); };

  if (data.type === 'size') {
    if (room.started || room.creator !== session || room.seats.some(Boolean)) fail('Only the creator can change team size before seats are claimed.');
    if (!Number.isInteger(data.size) || data.size < 1 || data.size > 5) fail('Choose one to five players per team.');
    room.game = engine(data.size);
    room.seats = Array(data.size * 2).fill(null);
    room.leaders = [null, null];
  } else if (data.type === 'configure') {
    if (room.started || room.creator !== session || room.seats.some(Boolean)) fail('Only the creator can set up an unclaimed game.');
    const name = cleanName(data.name, 48);
    if (!name || !Array.isArray(data.teams) || data.teams.length !== 2) fail('Enter a game name and two teams.');
    const teams = data.teams;
    if (teams.some(t => !t || !cleanName(t.name) || !colors.includes(t.color) || !Array.isArray(t.players) ||
      t.players.length < 1 || t.players.length > 5 || t.players.some(p => !p || !cleanName(p.name) || !['Human', 'Normal'].includes(p.kind))) ||
      teams[0].players.length !== teams[1].players.length || teams[0].color === teams[1].color) fail('Choose distinct colors and one to five named players per team.');
    room.game = engine(teams[0].players.length);
    room.seats = Array(teams[0].players.length * 2).fill(null);
    room.leaders = [null, null];
    room.name = name;
    teams.forEach((t, team) => {
      room.game.editTeam(team, cleanName(t.name));
      room.game.editColor(team, t.color);
      t.players.forEach((p, index) => room.game.editPlayer(index * 2 + team, {name: cleanName(p.name), kind: p.kind}));
    });
    const firstHuman = room.game.state().players.findIndex(p => p.kind === 'Human');
    if (firstHuman >= 0) assign(room, firstHuman, session, room.game.state().players[firstHuman].name);
    room.started = true;
    startTurn(room);
  } else if (data.type === 'claim') {
    const name = cleanName(data.name);
    if (!validSeat || !name || seat !== -1 || room.pending.some(p => p && p.session === session)) fail('Choose an available seat and enter your name.');
    if (!room.started) {
      if (room.seats[data.seat]) fail('That seat is already claimed.');
      assign(room, data.seat, session, name);
    } else if (!room.seats[data.seat] && S.players[data.seat].kind === 'Human') {
      assign(room, data.seat, session, name);
      if (data.seat === S.turn && room.deadline === null) startTurn(room);
    } else {
      if (S.teams.some(t => t.out.every(Boolean))) fail('Joining has closed because a team launched all its pieces.');
      if (S.players[data.seat].kind === 'Human' || room.pending[team]) fail('That computer seat is unavailable.');
      room.pending[team] = {seat: data.seat, name, session, approved: false};
    }
  } else if (data.type === 'approve') {
    if (!validSeat || !leader(team) || !room.pending[team] || room.pending[team].seat !== data.seat) fail('Only the team leader can approve a pending request.');
    room.pending[team].approved = true;
    approvePending(room);
  } else if (data.type === 'name') {
    const name = cleanName(data.name);
    if (seat < 0 || !name) fail('Enter your own name.');
    g.editPlayer(seat, {name});
  } else if (data.type === 'leader') {
    if (!validSeat || !leader(team) || !room.seats[data.seat] || S.players[data.seat].kind !== 'Human') fail('Choose a human teammate to lead.');
    room.leaders[team] = data.seat;
  } else if (data.type === 'kind') {
    if (!validSeat || !leader(team) || !['Human', 'Normal'].includes(data.kind)) fail('Only the team leader can change a teammate’s controller.');
    if (data.kind === 'Human' && !room.seats[data.seat]) fail('That seat has no player.');
    if (data.seat === room.leaders[team] && data.kind !== 'Human') fail('Transfer leadership before changing your own seat to computer.');
    g.editPlayer(data.seat, {kind: data.kind});
    room.botAt = Date.now() + 400;
  } else if (data.type === 'color') {
    if (![0, 1].includes(data.team) || !leader(data.team) || !colors.includes(data.color)) fail('Only the team leader can choose their team color.');
    if (S.colors[1 - data.team] === data.color) fail('Teams must use different colors.');
    g.editColor(data.team, data.color);
  } else if (data.type === 'start') {
    if (room.creator !== session || room.started) fail('Only the creator can start this game.');
    const counts = [0, 1].map(t => room.seats.filter((owner, i) => owner && i % 2 === t).length);
    if (!counts[0] || counts[0] !== counts[1]) fail('Both teams need the same number of players to start.');
    room.started = true;
    startTurn(room);
  } else {
    if (!room.started || seat !== S.turn || S.players[seat].kind !== 'Human' || S.over != null) fail('It is not your turn.');
    if (data.type === 'roll') {
      if (!S.rolls) fail('No rolls remain.');
      g.roll();
    } else if (data.type === 'play') {
      if (!data.move || !S.pool.includes(data.move.r)) fail('That roll is not available.');
      const m = g.legal(data.move.r).find(m => JSON.stringify(m) === JSON.stringify(data.move));
      if (!m) fail('That move is not legal.');
      g.play(m);
    } else if (data.type === 'undo') {
      if (!g.history()) fail('There is no move to undo.');
      g.undo();
    } else if (data.type === 'forfeit') {
      if (S.rolls || !S.pool.length || S.pool.some(r => g.legal(r).length)) fail('You can only forfeit when no legal move remains.');
      g.forfeit();
      startTurn(room);
    } else fail('Unknown action.');
    advance(room);
  }
  send(room);
}

function tick() {
  for (const room of rooms.values()) {
    if (!room.started || room.game.state().over != null) continue;
    const g = room.game, S = g.state(), now = Date.now();
    if (room.deadline !== null && room.deadline <= now && S.players[S.turn].kind === 'Human') {
      g.forfeit();
      startTurn(room);
      send(room);
    } else if (S.players[S.turn].kind !== 'Human' && now >= room.botAt) {
      if (S.rolls) g.roll();
      else if (S.pool.length) {
        const m = g.plan();
        if (m) g.play(m);
        else { g.forfeit(); startTurn(room); }
      } else { g.next(); startTurn(room); }
      advance(room);
      room.botAt = now + 400;
      send(room);
    }
  }
}

function createServer() {
  return http.createServer((req, res) => {
    const u = new URL(req.url, 'http://localhost');
    let session = (req.headers.cookie || '').split('; ').find(s => s.startsWith('kattam_session='))?.slice(15);
    if (!session || !/^[A-Za-z0-9_-]{32}$/.test(session)) {
      session = token();
      const secure = req.socket.encrypted || req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
      res.setHeader('Set-Cookie', `kattam_session=${session}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${secure}`);
    }
    if (u.pathname === '/game.js' && req.method === 'GET') {
      res.writeHead(200, {'Content-Type': 'text/javascript; charset=utf-8'}).end(gameSource);
      return;
    }
    if (u.pathname === '/' && !u.searchParams.has('room')) {
      const id = token();
      rooms.set(id, newRoom(session));
      res.writeHead(302, {Location: '/?room=' + id}).end();
      return;
    }
    const room = rooms.get(u.searchParams.get('room'));
    if (!room) {
      res.writeHead(404, {'Content-Type': 'text/plain'}).end('Game not found.');
      return;
    }
    if (u.pathname === '/' && req.method === 'GET') {
      res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'}).end(page);
    } else if (u.pathname === '/events' && req.method === 'GET') {
      res.writeHead(200, {'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store'});
      const client = {res, session};
      room.clients.add(client);
      res.write(`data: ${JSON.stringify(info(room, session))}\n\n`);
      const heartbeat = setInterval(() => res.write(':\n\n'), 20000);
      req.on('close', () => { clearInterval(heartbeat); room.clients.delete(client); });
    } else if (u.pathname === '/action' && req.method === 'POST') {
      if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) {
        res.writeHead(415).end('Content-Type must be application/json.');
        return;
      }
      if (req.headers.origin !== `http://${req.headers.host}` && req.headers.origin !== `https://${req.headers.host}`) {
        res.writeHead(403).end('Invalid origin.');
        return;
      }
      let body = '';
      req.on('data', chunk => {
        body += chunk;
        if (body.length > 10000) req.destroy();
      });
      req.on('end', () => {
        let data;
        try { data = JSON.parse(body); }
        catch { res.writeHead(400).end('Invalid JSON.'); return; }
        try {
          action(room, session, data);
          res.writeHead(204).end();
        } catch (error) {
          if (error instanceof ActionError) res.writeHead(400, {'Content-Type': 'text/plain; charset=utf-8'}).end(error.message);
          else {
            console.error('Game action failed:', error);
            res.writeHead(500).end('Game action failed.');
          }
        }
      });
    } else {
      res.writeHead(404).end('Not found.');
    }
  });
}

if (require.main === module) {
  setInterval(tick, 250);
  createServer().listen(process.env.PORT || 3000, () => console.log('Kattam 10 on port ' + (process.env.PORT || 3000)));
}

module.exports = {createServer, tick};
