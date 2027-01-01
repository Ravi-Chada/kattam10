const rooms = Object.create(null);

function handleRoomRequest(req, res, url) {
  if (url.pathname !== '/events' && !(url.pathname === '/state' && req.method === 'POST')) return false;
  const id = url.searchParams.get('room') || '';
  const room = () => rooms[id] || (rooms[id] = {state: 'null', users: new Set()});
  if (url.pathname === '/events') {
    const current = room();
    res.writeHead(200, {'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache'});
    res.write(`data: ${current.state}\n\n`);
    current.users.add(res);
    const beat = setInterval(() => res.write(':\n\n'), 20000);
    req.on('close', () => { clearInterval(beat); current.users.delete(res); });
  } else {
    let body = '';
    req.on('data', chunk => { body += chunk; if (body.length > 1e5) req.destroy(); });
    req.on('end', () => {
      try {
        const current = room();
        current.state = JSON.stringify(JSON.parse(body));
        current.users.forEach(user => user.write(`data: ${current.state}\n\n`));
        res.end();
      } catch (error) {
        res.writeHead(400);
        res.end('Invalid JSON');
      }
    });
  }
  return true;
}

module.exports = {handleRoomRequest};
