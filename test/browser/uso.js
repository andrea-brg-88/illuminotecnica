// L'uso vero, dall'inizio alla fine, con tocchi, tastiera e file.
const { chromium } = require('playwright');
const fs = require('fs'),
  os = require('os'),
  path = require('path');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'illuminotecnica-')) + path.sep;
const U = process.env.APP_URL;
let male = 0,
  bene = 0;
const ok = (t, v, extra = '') => {
  if (v) bene++;
  else {
    male++;
    console.log('NO ', t, extra);
  }
};
const aspetta = ms => new Promise(r => setTimeout(r, ms));
const TUTTI = {};
const prova = (n, f) => (TUTTI[n] = f);
const apri = async (b, o = {}, stato) => {
  const c = await b.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    locale: 'it-IT',
    serviceWorkers: 'block',
    acceptDownloads: true,
    ...o,
  });
  if (stato !== undefined)
    await c.addInitScript(s => {
      if (!sessionStorage.fatto) {
        sessionStorage.fatto = 1;
        localStorage.setItem('illuminotecnica-1', s);
      }
    }, stato);
  const p = await c.newPage();
  p.er = [];
  p.on('pageerror', e => p.er.push(e.message));
  for (const m of ['$eval', 'textContent']) {
    const f = p[m].bind(p);
    p[m] = async (...a) => {
      const v = await f(...a);
      return typeof v === 'string' ? v.replace(/\u00a0/g, ' ') : v;
    };
  }
  p.big = () => p.$eval('#ans .big', e => e.textContent);
  p.res = () => p.$eval('#ans .res', e => e.textContent);
  p.set = () => p.$eval('#ans .set', e => e.textContent);
  p.stato = () => p.evaluate(() => JSON.parse(localStorage.getItem('illuminotecnica-1')));
  p.vai = async h => {
    await p.goto(U + (h ? '#' + h : ''));
    await aspetta(80);
  };
  p.toast = () => p.$eval('.toast span', e => e.textContent).catch(() => '');
  return p;
};
const cdp = async p => p.cdp || (p.cdp = await p.context().newCDPSession(p));
// Un dito vero: appoggio, trascino, rilascio.
const dito = async (p, sel, dx, vel = 900) => {
  const r = await (await p.$(sel)).boundingBox();
  await striscia(p, r.x + r.width / 2 - dx / 2, r.y + r.height * 0.6, dx, 0);
};
const striscia = async (p, x, y, dx, dy) => {
  const s = await cdp(p),
    n = 12;
  await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= n; i++) {
    await s.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / n, y: y + (dy * i) / n }] });
    await aspetta(14);
  }
  await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await aspetta(700);
};
const ghiera = (p, l) => `#campi .ring[aria-label="${l}"]`;
const centro = (p, l) =>
  p.$eval(`#campi .ring[aria-label="${l}"]`, r => {
    const a = r.getBoundingClientRect(),
      y = r.querySelector('.on').getBoundingClientRect();
    return Math.abs(a.left + a.width / 2 - y.left - y.width / 2);
  });

prova('dito', async b => {
  const p = await apri(b);
  await p.vai('flash');
  ok('parte da f/9', (await p.big()) === 'f/9', await p.big());
  await dito(p, ghiera(p, 'Potenza'), -174);
  const v = await p.$eval(ghiera(p, 'Potenza'), e => e.getAttribute('aria-valuetext'));
  ok('il dito cambia la potenza', v !== '1/4', v);
  ok('la ghiera si ferma su una tacca', (await centro(p, 'Potenza')) < 1.5, await centro(p, 'Potenza'));
  const s = await p.stato();
  ok('potenza scritta nel set', s.x.P > -60 && s.x.P % 10 === 0, s.x.P);
  const t = await p.$eval('#campi .ring[aria-label="Potenza"]', r => r.closest('.row').querySelector('.rv').textContent);
  ok('testo e ghiera dicono lo stesso', t.trim() === v, t + '/' + v);
  ok('il set in alto segue', (await p.set()).includes('flash ' + v), await p.set());
  ok('la risposta cambia', (await p.big()) !== 'f/9', await p.big());
  // scorrere la pagina passando sopra una ghiera non deve cambiare il valore
  const prima = JSON.stringify((await p.stato()).x);
  const r = await (await p.$(ghiera(p, 'Zoom sul display'))).boundingBox();
  await striscia(p, r.x + 150, r.y + 20, 6, -260);
  ok('scorrendo la pagina i valori non si muovono', JSON.stringify((await p.stato()).x) === prima);
  ok('la pagina è scesa', (await p.evaluate(() => scrollY)) > 100);
  ok('il blocco nero resta in alto', await p.$eval('#ans', e => Math.abs(e.getBoundingClientRect().top) < 1));
  // tocco su una tacca
  await p.evaluate(() => scrollTo(0, 0));
  await p.tap(`#campi .ring[aria-label="Zoom sul display"] button:has-text("70")`);
  await aspetta(600);
  ok('toccare una tacca la porta al centro', (await p.stato()).x.zsb === 70, (await p.stato()).x.zsb);
  ok('ghiera dello zoom al centro', (await centro(p, 'Zoom sul display')) < 1.5);
  ok('nessun errore', !p.er.length, p.er.join());
});

prova('distanze', async b => {
  const p = await apri(b);
  await p.vai('flash');
  const D = '#campi input[aria-label="Distanza dal tubo del flash"]';
  const scrivi = async t => {
    await p.fill(D, t);
    await aspetta(30);
  };
  await scrivi('1,5');
  ok('1,5 m con la virgola', (await p.stato()).x.d === 1.5, (await p.stato()).x.d);
  await scrivi('1.8');
  ok('1.8 con il punto', (await p.stato()).x.d === 1.8);
  await scrivi('');
  ok('vuoto non cambia il valore', (await p.stato()).x.d === 1.8);
  await p.$eval(D, e => e.dispatchEvent(new Event('change', { bubbles: true })));
  ok('uscendo dal campo vuoto torna il valore', (await p.inputValue(D)) === '1,80', await p.inputValue(D));
  for (const t of ['0', '-3', 'abc', '99999']) {
    await scrivi(t);
    ok('rifiuta ' + t, (await p.stato()).x.d === 1.8, (await p.stato()).x.d);
  }
  await p.$eval(D, e => e.dispatchEvent(new Event('change', { bubbles: true })));
  await p.tap('#campi .row:has(input[aria-label="Distanza dal tubo del flash"]) [data-v="cm"]');
  ok('in cm si legge 180', (await p.inputValue(D)) === '180', await p.inputValue(D));
  await scrivi('75');
  ok('75 cm = 0,75 m', (await p.stato()).x.d === 0.75);
  ok('nel set si legge 75 cm', (await p.set()).includes('luce 75 cm'), await p.set());
  await p.tap('#campi .row:has(input[aria-label="Distanza dal tubo del flash"]) [aria-label="Più"]');
  ok('più: 85 → passo 10 cm, su tacche tonde', (await p.stato()).x.d === 0.9 || (await p.stato()).x.d === 0.8, (await p.stato()).x.d);
  const q = (await p.stato()).x.d;
  await p.tap('#campi .row:has(input[aria-label="Distanza dal tubo del flash"]) [aria-label="Meno"]');
  ok('meno torna indietro', (await p.stato()).x.d < q, (await p.stato()).x.d);
  for (let i = 0; i < 14; i++) await p.tap('#campi .row:has(input[aria-label="Distanza dal tubo del flash"]) [aria-label="Meno"]');
  ok('meno si ferma a 10 cm', (await p.stato()).x.d === 0.1, (await p.stato()).x.d);
  await p.reload();
  await aspetta(80);
  ok('unità ricordata dopo la chiusura', (await p.inputValue(D)) === '10', await p.inputValue(D));
  ok(
    'toccando il campo si seleziona tutto',
    await (async () => {
      await p.tap(D);
      await aspetta(60);
      return p.$eval(D, e => e.selectionStart === 0 && e.selectionEnd === e.value.length);
    })(),
  );
  ok('nessun errore', !p.er.length, p.er.join());
});

prova('cerca', async b => {
  const p = await apri(b);
  await p.vai('flash');
  await p.tap('[aria-label="Cerca: Potenza"]');
  ok('cerca la potenza', (await p.$eval('#ans .et', e => e.textContent)) === 'Potenza');
  ok('il diaframma torna fra i campi', !!(await p.$(ghiera(p, 'Diaframma'))));
  ok('la potenza esce dai campi', !(await p.$(ghiera(p, 'Potenza'))));
  const P = await p.big();
  ok('risposta in potenza', /^1\//.test(P), P);
  ok("c'è Usa nel set", !!(await p.$('[data-a="usa"]')));
  await p.tap('[data-a="usa"]');
  await aspetta(60);
  ok('avviso con Annulla', (await p.toast()) === 'Set aggiornato');
  ok('set aggiornato', (await p.set()).includes('flash ' + P), (await p.set()) + ' / ' + P);
  ok('il bottone sparisce', !(await p.$('[data-a="usa"]')));
  await p.tap('[data-a="annulla"]');
  await aspetta(60);
  ok('annulla riporta 1/4', (await p.stato()).x.P === -60, (await p.stato()).x.P);
  await p.reload();
  await aspetta(60);
  ok('ricorda che cosa cercavi', (await p.$eval('#ans .et', e => e.textContent)) === 'Potenza');
  // Prima e dopo: cambio la distanza, uso il risultato, il «prima» si riallinea
  await p.vai('primadopo');
  await p.fill('#campi .in', '3');
  await aspetta(50);
  const r = await p.big();
  ok('da 2 a 3 m la potenza sale di 1,17 stop', r === '1/2 +0,3' || r === '1/2', r + ' ' + (await p.res()));
  await p.tap('[data-a="usa"]');
  await aspetta(60);
  const s = await p.stato();
  ok('nuovo set: luce a 3 m', s.x.d === 3, s.x.d);
  ok("dopo l'uso la scheda riparte da lì", (await p.res()) === 'come prima', await p.res());
  ok('nessun errore', !p.er.length, p.er.join());
});

prova('set', async b => {
  const p = await apri(b);
  await p.vai('');
  await p.tap('#attivo [data-a="salva-set"]');
  ok('foglio aperto e nome pronto', (await p.evaluate(() => document.activeElement.id)) === 'f-nome');
  await p.press('#f-nome', 'Enter');
  ok('Invio senza nome non salva', !!(await p.$('#fogli form')) && !((await p.stato()) || { set: [] }).set.length);
  await p.tap('#fogli .btn');
  ok('senza nome non salva', !!(await p.$('#fogli form')) && !((await p.stato()) || { set: [] }).set.length);
  await p.fill('#f-nome', 'Flacone <b>nero</b> & "oro"');
  await p.fill('#f-nota', 'Bandiera a sinistra');
  await p.tap('#fogli .btn');
  await aspetta(60);
  ok('salvato', (await p.toast()) === 'Set salvato');
  ok(
    'il nome si vede, senza HTML',
    (await p.$eval('#attivo p', e => e.textContent)) === 'Set: Flacone <b>nero</b> & "oro"',
    await p.$eval('#attivo p', e => e.textContent),
  );
  await p.vai('set');
  await dito(p, ghiera(p, 'Diaframma'), -224);
  const N = (await p.stato()).x.N;
  ok('dalla pagina del set si cambia il diaframma', N > 180, N);
  await p.vai('');
  ok('segnala che è modificato', /, modificato$/.test(await p.$eval('#attivo p', e => e.textContent)));
  await p.tap('#attivo [data-a="salva-set"]');
  await p.fill('#f-nome', 'Secondo');
  await p.tap('#fogli .btn');
  await aspetta(60);
  ok('due set', (await p.stato()).set.length === 2);
  await p.tap('#attivo a[href="#salvati"]');
  await aspetta(80);
  ok('elenco con due voci', (await p.$$('.salvato')).length === 2);
  await p.tap('.salvato:has-text("Flacone") [data-a="apri-set"]');
  await aspetta(100);
  ok('aprendo il primo torna f/8', (await p.stato()).x.N === 180, (await p.stato()).x.N);
  ok('e si torna alla schermata iniziale', (await p.$eval('#app', e => e.dataset.v)) === 'casa');
  ok('avviso', (await p.toast()).startsWith('Aperto: Flacone'), await p.toast());
  await p.tap('[data-a="annulla"]');
  await aspetta(60);
  ok('annulla riapre il secondo', (await p.stato()).x.N === N);
  await p.vai('salvati');
  await p.tap('.salvato:has-text("Secondo") [data-a="rinomina"]');
  ok('rinomina: campo già pieno', (await p.inputValue('#f-nome')) === 'Secondo');
  await p.fill('#f-nome', 'Collana');
  await p.fill('#f-nota', 'x');
  await p.tap('#fogli .btn');
  await aspetta(60);
  ok(
    'rinominato',
    (await p.stato()).set.some(s => s.nome === 'Collana'),
  );
  await p.tap('.salvato:has-text("Collana") [data-a="elimina-set"]');
  await aspetta(60);
  ok('eliminato', (await p.stato()).set.length === 1);
  await p.tap('[data-a="annulla"]');
  await aspetta(60);
  ok('annulla lo riporta', (await p.stato()).set.length === 2);
  // aggiorna il set aperto
  await p.vai('');
  await p.tap('#attivo [data-a="salva-set"]');
  ok('propone di aggiornare quello aperto', !!(await p.$('[data-a="aggiorna-set"]')));
  await p.tap('[data-a="aggiorna-set"]');
  await aspetta(60);
  ok('aggiornato, non duplicato', (await p.stato()).set.length === 2);
  await p.tap('#attivo [data-a="salva-set"]');
  await p.tap('[data-a="chiudi"]');
  ok('chiudi non salva', !(await p.$('#fogli form')) && (await p.stato()).set.length === 2);
  await p.tap('#attivo [data-a="salva-set"]');
  await p.touchscreen.tap(190, 60);
  await aspetta(40);
  ok('toccando fuori si chiude', !(await p.$('#fogli form')));
  await p.vai('set');
  await p.tap('[data-a="set-zero"]');
  await aspetta(60);
  ok('valori di partenza', (await p.stato()).x.N === 180 && (await p.stato()).da === null);
  ok('nessun errore', !p.er.length, p.er.join());
});

prova('misure', async b => {
  const p = await apri(b);
  await p.vai('misura');
  await p.fill('#campi .in', '2');
  await dito(p, ghiera(p, 'Diaframma letto'), 60);
  const g = await p.big();
  await p.tap('[data-a="misura"]');
  await aspetta(60);
  ok('misura salvata', (await p.toast()).startsWith('Misura salvata'));
  const a = (await p.stato()).att;
  ok('numero guida in attrezzatura', Object.keys(a.gn).join() === 'sb|50', JSON.stringify(a.gn));
  ok('il bottone dice salvata', !!(await p.$('#ans .usa[disabled]')));
  await p.vai('flash');
  ok(
    'Flash usa il numero misurato',
    (await p.$eval('#campi .piu, #campi .rv small', e => e.textContent)).includes(g.replace(/,0$/, '')),
    (await p.$eval('#campi .rv small', e => e.textContent)) + ' / ' + g,
  );
  ok(
    'il margine di mezzo stop sparisce',
    !(await p.$eval('#ans .nt', e => e.textContent)).includes('non il tuo misurato'),
    await p.$eval('#ans .nt', e => e.textContent),
  );
  await p.vai('attrezzatura');
  ok('elencata', (await p.$$('.mis')).length === 1);
  await p.tap('[data-a="togli-misura"]');
  await aspetta(60);
  ok('tolta', Object.keys((await p.stato()).att.gn).length === 0);
  await p.tap('[data-a="annulla"]');
  await aspetta(60);
  ok('annulla la rimette', Object.keys((await p.stato()).att.gn).length === 1);
  const G = '[data-att="gr0"]';
  await p.fill(G, '15');
  await p.$eval(G, e => e.dispatchEvent(new Event('change', { bubbles: true })));
  ok('griglia a 15°', (await p.stato()).att.gr[0] === 15);
  await p.fill(G, '400');
  await p.$eval(G, e => e.dispatchEvent(new Event('change', { bubbles: true })));
  ok('400° rifiutato e campo ripristinato', (await p.stato()).att.gr[0] === 15 && (await p.inputValue(G)) === '15', await p.inputValue(G));
  await p.fill('[data-att="par"]', '21');
  await p.$eval('[data-att="par"]', e => e.dispatchEvent(new Event('change', { bubbles: true })));
  ok('parabola 21 cm', (await p.stato()).att.lato.par === 0.21);
  await p.tap('[data-a="teli"][data-v="s80:2"]');
  ok('due teli', (await p.stato()).att.teli.s80 === 2);
  await p.vai('flash');
  ok("la griglia nuova si legge nell'elenco", (await p.$eval('#campi select', e => e.textContent)).includes('15°'), await p.$eval('#campi select', e => e.textContent));
  // taratura: tre letture più scure del grigio giusto
  await p.vai('taratura');
  const ins = await p.$$('#campi .serie input');
  for (const e of ins) await e.fill('45');
  await aspetta(50);
  const e = await p.big();
  ok('esposizione positiva per un file scuro', e.startsWith('+'), e);
  await p.tap('[data-a="misura"]');
  await aspetta(50);
  await p.vai('attrezzatura');
  ok('Sekonic e D7000 in elenco', (await p.textContent('.pag')).includes('Sekonic e D7000'));
  ok('nessun errore', !p.er.length, p.er.join());
});

prova('backup', async b => {
  const p = await apri(b, { hasTouch: false, isMobile: false, viewport: { width: 1280, height: 860 } });
  await p.addInitScript(() => {
    delete window.showSaveFilePicker;
  });
  await p.vai('');
  await p.click('#attivo [data-a="salva-set"]');
  await p.fill('#f-nome', 'Da salvare');
  await p.click('#fogli .btn');
  await aspetta(60);
  await p.click('#casa a[href="#preferenze"]');
  await aspetta(80);
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-a="backup"]')]);
  const f = TMP + d.suggestedFilename();
  await d.saveAs(f);
  ok('nome del file', /^Illuminotecnica_backup_\d{4}-\d\d-\d\d_\d{4}\.json$/.test(d.suggestedFilename()), d.suggestedFilename());
  await aspetta(80);
  ok('data del backup', (await p.textContent('.pag')).includes('Ultimo backup il'));
  const q = await apri(b);
  await q.vai('preferenze');
  await q.setInputFiles('[data-restore]', f);
  await aspetta(150);
  ok(
    'ripristinato su un altro dispositivo',
    (await q.stato()).set.some(s => s.nome === 'Da salvare'),
    await q.toast(),
  );
  await q.tap('[data-a="annulla"]');
  await aspetta(60);
  ok('annulla il ripristino', (await q.stato()).set.length === 0);
  for (const [n, t] of [
    ['vuoto.json', ''],
    ['altro.json', '{"app":"preventivi","x":{}}'],
    ['rotto.json', '{"app":"illuminotecnica",'],
    ['lista.json', '[]'],
    ['null.json', 'null'],
  ]) {
    const g = TMP + n;
    fs.writeFileSync(g, t);
    await q.setInputFiles('[data-restore]', g);
    await aspetta(90);
    ok('rifiuta ' + n, (await q.toast()).startsWith('Questo file non è'), await q.toast());
    fs.unlinkSync(g);
  }
  // valori impossibili dentro un file giusto: si ripulisce, non si rompe
  const strano = JSON.parse(fs.readFileSync(f, 'utf8'));
  strano.x = { N: 'ciao', T: 1e12, I: -50, d: -3, flash: 'boh', zsb: 51, mod: null, F: 71 };
  strano.l = { flash: { boh: 1 }, pdc: { lo: 'x' }, ambiente: { Nf: null, Tl: 'x' } };
  strano.att = { gr: [1, 2], gn: { 'sb|50': 'x' }, teli: null, ott: { rif: 'boh' } };
  strano.ui = { leggo: 'x', stelle: 'x', spente: ['boh'], cap: [1, 'x'], u: null, cerca: 5, ultima: 'boh' };
  const g = TMP + 'strano.json';
  fs.writeFileSync(g, JSON.stringify(strano));
  await q.setInputFiles('[data-restore]', g);
  await aspetta(120);
  ok('file con valori impossibili: ripulito', (await q.toast()) === 'Backup ripristinato', await q.toast());
  for (const h of ['', 'flash', 'pdc', 'ambiente', 'attrezzatura', 'set', 'salvati']) {
    await q.vai(h);
    ok('dopo il file strano si apre ' + (h || 'casa'), !/NaN|undefined|null/.test(await q.$eval('#app', e => e.innerText)));
  }
  fs.unlinkSync(g);
  fs.unlinkSync(f);
  ok('nessun errore', !p.er.length && !q.er.length, p.er.concat(q.er).join());
});

prova('memoria', async b => {
  for (const s of [
    '',
    'null',
    '[]',
    '{}',
    '{"v":1}',
    'xx',
    '{"x":null,"l":null,"att":null,"set":null,"ui":null}',
    '{"set":[null,{"nome":5},{"nome":"ok","x":null}],"l":{"flash":null,"rapporto":[]}}',
  ]) {
    const p = await apri(b, {}, s);
    await p.vai('');
    ok('parte con memoria ' + (s || 'vuota'), (await p.$eval('#attivo .grande', e => e.textContent)) === 'f/8 · 1/125 · ISO 100' && !p.er.length, p.er.join());
    await p.context().close();
  }
  const p = await apri(b);
  await p.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('vietato');
      },
    });
  });
  await p.vai('flash');
  ok('senza memoria del browser funziona lo stesso', (await p.big()) === 'f/9' && !p.er.length, p.er.join());
  for (const h of ['#boh', '#%E0%A4%A', '#constructor', '#__proto__']) {
    await p.goto('about:blank');
    await p.goto(U + h);
    await aspetta(60);
    ok('indirizzo ' + h + ' porta alla schermata iniziale', (await p.$eval('#app', e => e.dataset.v)) === 'casa' && !p.er.length, p.er.join());
  }
});

prova('casa', async b => {
  const p = await apri(b);
  await p.vai('');
  ok('sei scorciatoie', (await p.$$('#casa [data-sc]')).length === 6);
  ok('undici capitoli', (await p.$$('#casa .cap')).length === 11);
  await p.tap('.cap[data-cap="9"] summary');
  await aspetta(60);
  ok('capitolo aperto', await p.$eval('.cap[data-cap="9"]', e => e.open));
  await p.evaluate(() => scrollTo(0, 900));
  await aspetta(80);
  const y = await p.evaluate(() => scrollY);
  await p.tap('.cap[data-cap="9"] a[href="#zoom"]');
  await aspetta(120);
  ok("la scheda parte dall'alto", (await p.evaluate(() => scrollY)) === 0);
  await p.tap('.indietro');
  await aspetta(200);
  ok("tornando indietro la pagina è dove l'avevi lasciata", Math.abs((await p.evaluate(() => scrollY)) - y) < 3, (await p.evaluate(() => scrollY)) + '/' + y);
  ok('il capitolo è ancora aperto', await p.$eval('.cap[data-cap="9"]', e => e.open));
  await p.vai('zoom');
  await p.tap('[data-a="stella"]');
  await aspetta(40);
  await p.vai('');
  ok('aggiunta alle scorciatoie', !!(await p.$('#casa [data-sc="zoom"]')));
  await p.vai('zoom');
  await p.tap('[data-a="stella"]');
  await p.vai('');
  ok('tolta dalle scorciatoie', !(await p.$('#casa [data-sc="zoom"]')));
  await p.vai('preferenze');
  ok('43 su 45', (await p.textContent('#accese')).startsWith('43 su 45'), await p.textContent('#accese'));
  await p.evaluate(() => document.querySelector('[data-accesa="flash"]').click());
  await aspetta(40);
  await p.vai('');
  ok('scheda spenta: via da elenco e scorciatoie', !(await p.$('#casa a[href="#flash"]')));
  await p.vai('preferenze');
  await p.evaluate(() => document.querySelector('[data-accesa="flash"]').click());
  await p.evaluate(() => document.querySelector('[data-accesa="focale"]').click());
  await p.vai('');
  ok('riaccesa', (await p.$$('#casa a[href="#flash"]')).length === 2);
  ok('accesa anche Focale reale', (await p.$$('#casa a[href="#focale"]')).length === 1);
  await p.vai('preferenze');
  await p.evaluate(() => document.querySelectorAll('[data-accesa]:checked').forEach(e => e.click()));
  await p.vai('');
  ok('tutte spente: nessun errore', !p.er.length && !(await p.$$('#casa .cap')).length, p.er.join());
  ok('nessun errore', !p.er.length, p.er.join());
});

prova('mac', async b => {
  const p = await apri(b, { hasTouch: false, isMobile: false, viewport: { width: 1280, height: 860 } });
  await p.vai('');
  ok("a destra c'è già una scheda", (await p.$eval('.vista h1', e => e.textContent)) === 'Flash');
  const e = await p.$(ghiera(p, 'Potenza'));
  const r = await e.boundingBox();
  await p.mouse.move(r.x + r.width / 2, r.y + 25);
  await p.mouse.down();
  for (let i = 1; i <= 12; i++) await p.mouse.move(r.x + r.width / 2 - i * 15, r.y + 25);
  await p.mouse.up();
  await aspetta(600);
  const P = (await p.stato()).x.P;
  ok('trascinando con il mouse la potenza sale', P === -30 || P === -20, P);
  ok('ferma su una tacca', (await centro(p, 'Potenza')) < 1.5);
  await e.focus();
  await p.keyboard.press('ArrowLeft');
  await aspetta(400);
  ok('freccia: una tacca indietro', (await p.stato()).x.P === P - 10, (await p.stato()).x.P);
  await p.keyboard.press('Home');
  await aspetta(700);
  ok('Home: prima tacca', (await p.stato()).x.P === -210, (await p.stato()).x.P);
  await p.keyboard.press('End');
  await aspetta(900);
  ok('End: ultima tacca', (await p.stato()).x.P === 0, (await p.stato()).x.P);
  ok('le scorciatoie a sinistra seguono', (await p.$eval('#casa [data-sc="flash"] em', e => e.textContent)) === (await p.big()));
  await p.click('#casa [data-sc="pdc"]');
  await aspetta(80);
  ok('cliccando a sinistra cambia la scheda', (await p.$eval('.vista h1', e => e.textContent)) === 'Profondità di campo');
  ok('voce corrente segnata', (await p.$eval('#casa a[href="#pdc"]', e => e.getAttribute('aria-current'))) === 'page');
  await p.evaluate(() => {
    document.querySelector('#casa').scrollTop = 500;
  });
  await p.click('.cap[data-cap="4"] summary');
  await aspetta(50);
  const y = await p.$eval('#casa', e => e.scrollTop);
  await p.click('.cap[data-cap="4"] a[href="#still"]');
  await aspetta(120);
  ok('la colonna di sinistra non salta', Math.abs((await p.$eval('#casa', e => e.scrollTop)) - y) < 40, (await p.$eval('#casa', e => e.scrollTop)) + '/' + y);
  await p.setViewportSize({ width: 700, height: 860 });
  await aspetta(150);
  ok('stringendo la finestra resta la scheda', (await p.$eval('.vista h1', e => e.textContent)) === 'Profondità nello still life');
  ok(
    'ghiere al centro dopo il ridimensionamento',
    await p.evaluate(() =>
      [...document.querySelectorAll('#campi .ring')].every(r => {
        const a = r.getBoundingClientRect(),
          y = r.querySelector('.on').getBoundingClientRect();
        return Math.abs(a.left + a.width / 2 - y.left - y.width / 2) < 1.5;
      }),
    ),
  );
  await p.setViewportSize({ width: 1280, height: 860 });
  await p.click('#attivo [data-a="salva-set"]');
  await p.keyboard.press('Escape');
  ok('Esc chiude il foglio', !(await p.$('#fogli form')));
  ok('nessun errore', !p.er.length, p.er.join());
});

const ord = o =>
  JSON.stringify(o, (k, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v)
            .filter(e => e[1] !== null && !(typeof e[1] === 'object' && !Object.keys(e[1]).length))
            .sort(),
        )
      : v,
  );
prova('andata', async b => {
  const p = await apri(b);
  await p.vai(''); // lo stato riletto è identico a quello scritto, dopo un uso a caso
  for (let k = 0; k < 3; k++) {
    for (const id of ['rapporto', 'ambiente', 'offset', 'ottiche', 'piazza', 'filtri', 'somma', 'inquadratura', 'perdita', 'taratura']) {
      await p.vai(id);
      await p.evaluate(async () => {
        const g = n => Math.floor(Math.random() * n);
        for (let i = 0; i < 14; i++) {
          const e = [...document.querySelectorAll('#campi button:not([data-a="riparti"]), #campi input, #ans button, #tab button')].filter(x => !x.closest('.ring'));
          const x = e[g(e.length)];
          if (x) {
            if (x.tagName === 'INPUT' && x.type !== 'checkbox') {
              x.value = String(1 + g(99));
              x.dispatchEvent(new Event('input', { bubbles: true }));
              x.dispatchEvent(new Event('change', { bubbles: true }));
            } else x.click();
          }
          await new Promise(r => setTimeout(r, 4));
        }
      });
    }
    const a = await p.evaluate(() => localStorage.getItem('illuminotecnica-1'));
    await p.reload();
    await aspetta(60);
    await p.evaluate(() => {
      location.hash = 'set';
    });
    await aspetta(60);
    const c = await p.evaluate(() => localStorage.getItem('illuminotecnica-1'));
    const A = JSON.parse(a),
      C = JSON.parse(c);
    for (const q of ['x', 'l', 'att', 'set'])
      ok('riaprendo ritrovi tutto: ' + q, ord(A[q]) === ord(C[q]), '\n   ' + JSON.stringify(A[q]) + '\n   ' + JSON.stringify(C[q]));
  }
  ok('nessun errore', !p.er.length, p.er.join());
});

(async () => {
  const b = await chromium.launch();
  const solo = process.argv.slice(2);
  await Promise.all(
    Object.entries(TUTTI)
      .filter(([n]) => !solo.length || solo.includes(n))
      .map(async ([n, f]) => {
        const x = male;
        try {
          await f(b);
        } catch (e) {
          male++;
          console.log('NO ', n, 'interrotta:', e.message.split('\n').slice(0, 3).join(' '));
        }
      }),
  );
  console.log(bene, 'prove giuste,', male, 'sbagliate');
  process.exitCode = male ? 1 : 0;
  await b.close();
  fs.rmSync(TMP, { recursive: true });
})();
