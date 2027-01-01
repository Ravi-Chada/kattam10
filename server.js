const http = require('http'), fs = require('fs'), path = require('path');
const {handleRoomRequest} = require('./server/rooms');

const page = fs.readFileSync(path.join(__dirname, 'public/index.html'), 'utf8')
  .replace('<script src="../shared/rules/standard.js">', '<script>window.ONLINE=1</script>\n<script src="../shared/rules/standard.js">');
const assets = {
  '/styles.css': ['public/styles.css', 'text/css; charset=utf-8'],
  '/board.js': ['public/board.js', 'text/javascript; charset=utf-8'],
  '/media-map.js': ['public/media-map.js', 'text/javascript; charset=utf-8'],
  '/media.js': ['public/media.js', 'text/javascript; charset=utf-8'],
  '/shared/events.js': ['shared/events.js', 'text/javascript; charset=utf-8'],
  '/shared/rules/standard.js': ['shared/rules/standard.js', 'text/javascript; charset=utf-8'],
  '/shared/rules/engine.js': ['shared/rules/engine.js', 'text/javascript; charset=utf-8']
};
for (const asset of Object.values(assets)) asset[0] = fs.readFileSync(path.join(__dirname, asset[0]));
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (handleRoomRequest(req, res, url)) return;
  const asset = Object.prototype.hasOwnProperty.call(assets, url.pathname) && assets[url.pathname];
  if (asset) {
    res.writeHead(200, {'Content-Type': asset[1]});
    res.end(asset[0]);
  } else if (/^\/media\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:mp3|wav|ogg)$/i.test(url.pathname)) {
    const extension = path.extname(url.pathname).toLowerCase();
    const contentTypes = {'.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg'};
    fs.readFile(path.join(__dirname, 'public', url.pathname), (error, data) => {
      if (error) {
        res.writeHead(error.code === 'ENOENT' ? 404 : 500);
        res.end('Media unavailable');
        return;
      }
      res.writeHead(200, {'Content-Type': contentTypes[extension]});
      res.end(data);
    });
  } else if (url.pathname === '/') {
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});
    res.end(page);
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
}).listen(process.env.PORT || 3000, () => console.log('Kattam 10 on port ' + (process.env.PORT || 3000)));
