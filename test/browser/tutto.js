// Tutte le prove dell'interfaccia insieme, in Chromium: node test/browser/tutto.js. Serve Playwright.
const { spawn } = require('child_process'),
  path = require('path'),
  servi = require('./servi');
const PROVE = ['schermate', 'ghiere', 'uso', 'offline', 'finestre', 'blocco'];
(async () => {
  const s = await servi(path.join(__dirname, '../..'));
  const esiti = await Promise.all(
    PROVE.map(
      n =>
        new Promise(fine => {
          let t = '';
          const p = spawn(process.execPath, [path.join(__dirname, n + '.js')], { env: { ...process.env, APP_URL: s.url } });
          for (const c of [p.stdout, p.stderr])
            c.on('data', d => {
              t += d;
            });
          p.on('close', codice => fine([n, codice, t.trim()]));
        }),
    ),
  );
  for (const [n, codice, t] of esiti) console.log(`${codice ? 'NO ' : 'ok '} ${n}: ${t}`);
  s.chiudi();
  process.exitCode = esiti.some(e => e[1]) ? 1 : 0;
})();
