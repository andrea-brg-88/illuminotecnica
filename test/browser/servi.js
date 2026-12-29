// Il sito com'è online: una cartella sotto il dominio. «radice» è la copia da servire, «stato.acceso» simula la rete che va via.
const http = require('http'),
  fs = require('fs'),
  path = require('path');
const TIPI = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
};
module.exports = radice =>
  new Promise(pronto => {
    const stato = { acceso: true };
    const srv = http
      .createServer((q, r) => {
        if (!stato.acceso) return q.socket.destroy();
        const p = decodeURIComponent(q.url.split('?')[0]);
        let f = path.join(radice, p.replace(/^\/illuminotecnica/, ''));
        if (!p.startsWith('/illuminotecnica/') || !f.startsWith(radice)) {
          r.writeHead(404);
          return r.end();
        }
        if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
        fs.readFile(f, (e, b) => {
          if (e) {
            r.writeHead(404);
            return r.end();
          }
          r.writeHead(200, { 'Content-Type': TIPI[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
          r.end(b);
        });
      })
      .listen(0, () => pronto({ url: `http://localhost:${srv.address().port}/illuminotecnica/`, stato, chiudi: () => srv.close() }));
  });
