// Due finestre della stessa app sul Mac: la seconda segue la prima. Le misure dubbie si salvano solo con «Salva lo stesso», quelle impossibili no.
const { chromium } = require('playwright');
const U = process.env.APP_URL;
let bene = 0,
  male = 0;
const ok = (t, v, extra = '') => {
  if (v) bene++;
  else {
    male++;
    console.log('NO ', t, extra);
  }
};
(async () => {
  const b = await chromium.launch(),
    c = await b.newContext({ viewport: { width: 1280, height: 800 }, locale: 'it-IT', serviceWorkers: 'block' });
  const p = await c.newPage(),
    q = await c.newPage(),
    er = [];
  for (const z of [p, q]) z.on('pageerror', e => er.push(e.message));
  const set = z => z.$eval('#attivo .grande', e => e.textContent),
    usa = async () => ((await p.$('#ans .usa')) ? p.$eval('#ans .usa', e => e.textContent) : 'nessuno'),
    misure = () => q.$$eval('.mis', e => e.map(x => x.innerText.replace(/\n+/g, ' | ')));
  await p.goto(U + '#flash');
  await q.goto(U + '#sposta');
  await q.waitForTimeout(150);
  await q.evaluate(() => {
    window.__n = 0;
    const s = Storage.prototype.setItem;
    Storage.prototype.setItem = function (...a) {
      window.__n++;
      return s.apply(this, a);
    };
  });
  const prima = await set(q);
  await p.focus('#campi .ring[aria-label="ISO"]');
  await p.keyboard.press('End');
  await p.waitForTimeout(900);
  ok('la seconda finestra segue la prima', (await set(p)) === (await set(q)) && (await set(p)) !== prima, `${await set(p)} / ${await set(q)}`);
  ok('la seconda non riscrive niente', (await q.evaluate(() => window.__n)) === 0);
  ok('e resta sulla sua scheda', (await q.$eval('.testa h1', e => e.textContent)) === 'Spostare la luce');
  await p.goto(U + '#misura');
  await p.waitForTimeout(150);
  await p.focus('#campi .ring[aria-label="Diaframma letto"]');
  await p.keyboard.press('Home');
  await p.waitForTimeout(700);
  ok('misura impossibile: niente pulsante', (await usa()) === 'nessuno', await usa());
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForTimeout(150);
  await p.focus('#campi .ring[aria-label="Diaframma letto"]');
  for (let i = 0; i < 6; i++) {
    await p.keyboard.press('PageDown');
    await p.waitForTimeout(350);
  }
  ok('misura dubbia: chiede conferma', (await usa()) === 'Salva lo stesso', await usa());
  await p.click('#ans .usa');
  await p.waitForTimeout(150);
  ok('misura salvata', (await usa()) === 'Misura salvata', await usa());
  await q.goto(U + '#attrezzatura');
  await q.waitForTimeout(150);
  const m = await misure();
  ok('la vede anche la seconda finestra, con la distanza', m.length === 1 && /misurato a 2,00\sm/.test(m[0]), m.join());
  await p.click('.toast button');
  await p.waitForTimeout(200);
  ok('annulla la toglie da tutte e due', (await misure()).length === 0);
  ok('nessun errore', !er.length, er.join());
  console.log(bene, 'prove giuste,', male, 'sbagliate');
  process.exitCode = male ? 1 : 0;
  await b.close();
})();
