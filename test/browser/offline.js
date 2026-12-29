// Prima apertura, uso senza rete, aggiornamento automatico. La cache di un'altra app sullo stesso dominio non si tocca.
const { chromium } = require('playwright');
const fs = require('fs'),
  os = require('os'),
  path = require('path'),
  servi = require('./servi');
let bene = 0,
  male = 0;
const ok = (t, v, extra = '') => {
    if (v) bene++;
    else {
      male++;
      console.log('NO ', t, extra);
    }
  },
  aspetta = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const R = fs.mkdtempSync(path.join(os.tmpdir(), 'illuminotecnica-'));
  fs.cpSync(path.join(__dirname, '../..'), R, { recursive: true, filter: f => !/[\\/](\.git|node_modules)([\\/]|$)/.test(f) });
  const s = await servi(R),
    b = await chromium.launch(),
    p = await (await b.newContext({ locale: 'it-IT', viewport: { width: 390, height: 844 } })).newPage(),
    er = [];
  p.on('pageerror', e => er.push(e.message));
  const cache = () => p.evaluate(async () => (await caches.keys()).sort().join(' ')),
    titolo = q => p.$eval(q, e => e.textContent),
    v = fs.readFileSync(R + '/sw.js', 'utf8').match(/v([\d.]+)'/)[1],
    nuova = v + '.1';
  let carichi = 0;
  p.on('load', () => carichi++);
  await p.goto(s.url + '#flash');
  await p.evaluate(async () => {
    await caches.open('altra-app-v1');
    await navigator.serviceWorker.ready;
  });
  await aspetta(900);
  ok('la prima apertura non si ricarica da sola', carichi === 1, carichi);
  ok('cache propria', (await cache()) === `altra-app-v1 illuminotecnica-v${v}`, await cache());
  s.stato.acceso = false;
  await p.reload();
  await aspetta(200);
  ok('senza rete si apre sulla scheda', (await titolo('.testa h1')) === 'Flash');
  await p.goto(s.url);
  await aspetta(200);
  ok('senza rete si apre la schermata iniziale', (await titolo('.casa h1')) === 'Illuminotecnica');
  s.stato.acceso = true;
  await p.goto(s.url + '#flash');
  await aspetta(300);
  await p.evaluate(() => {
    const k = 'illuminotecnica-1',
      d = JSON.parse(localStorage.getItem(k) || '{}');
    d.x = { ...d.x, N: 210 };
    localStorage.setItem(k, JSON.stringify(d));
  });
  for (const [f, a, c] of [
    ['sw.js', `-v${v}'`, `-v${nuova}'`],
    ['sw.js', `'v${v}'`, `'v${nuova}'`],
    ['app.js', `VERSIONE = '${v}'`, `VERSIONE = '${nuova}'`],
  ]) {
    const q = path.join(R, f);
    fs.writeFileSync(q, fs.readFileSync(q, 'utf8').replace(a, c));
  }
  carichi = 0;
  await p.reload();
  await aspetta(1800);
  await p.evaluate(() => {
    location.hash = 'preferenze';
  });
  await aspetta(150);
  const letta = (await p.textContent('.pag')).match(/Versione ([\d.]+)/)[1];
  ok('si aggiorna da sola, con un solo ricarico', letta === nuova && carichi === 2, `${letta}, caricamenti ${carichi}`);
  ok("resta la cache nuova, l'altra app intatta", (await cache()) === `altra-app-v1 illuminotecnica-v${nuova}`, await cache());
  ok("il set resta dopo l'aggiornamento", (await p.evaluate(() => JSON.parse(localStorage.getItem('illuminotecnica-1')).x.N)) === 210);
  ok(
    'manifest valido e icone della misura dichiarata',
    await p.evaluate(async () => {
      const m = await (await fetch('manifest.webmanifest')).json(),
        o = await Promise.all(
          m.icons.map(
            i =>
              new Promise(r => {
                const g = new Image();
                g.onload = () => r(`${g.naturalWidth}x${g.naturalHeight}` === i.sizes);
                g.onerror = () => r(false);
                g.src = i.src;
              }),
          ),
        );
      return m.display === 'standalone' && o.every(Boolean);
    }),
  );
  ok('nessun errore', !er.length, er.join(' | '));
  console.log(bene, 'prove giuste,', male, 'sbagliate');
  process.exitCode = male ? 1 : 0;
  await b.close();
  s.chiudi();
  fs.rmSync(R, { recursive: true });
})();
