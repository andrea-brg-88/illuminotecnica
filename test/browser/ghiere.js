// Ogni ghiera di ogni scheda, tacca per tacca: valore, testo, ghiera non ricostruita sotto il dito, le altre al loro posto, tempo per scatto.
const { chromium } = require('playwright');
const U = process.env.APP_URL;
(async () => {
  const b = await chromium.launch();
  const c0 = await b.newContext({ serviceWorkers: 'block' });
  const p0 = await c0.newPage();
  await p0.goto(U);
  const ids = [...(await p0.evaluate(() => Schede.C.map(c => c.id))), 'set'];
  await c0.close();
  const lotti = [[], [], [], []];
  ids.forEach((id, i) => lotti[i % 4].push(id));
  let tot = 0,
    tacche = 0,
    male = [],
    tempi = [];
  await Promise.all(
    lotti.map(async l => {
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'it-IT', serviceWorkers: 'block' });
      const p = await c.newPage();
      p.on('pageerror', e => male.push('ERRORE ' + e.message));
      for (const id of l) {
        for (const sc of ['terzi', 'decimi', 'interi', 'mezzi']) {
          await p.goto(U + '#' + id);
          await p.evaluate(s => {
            const k = 'illuminotecnica-1';
            const d = JSON.parse(localStorage.getItem(k) || '{}');
            d.ui = { ...(d.ui || {}), leggo: s, leggoM: s };
            d.l = {};
            d.x = null;
            localStorage.setItem(k, JSON.stringify(d));
          }, sc);
          await p.reload();
          await p.waitForTimeout(30);
          const r = await p.evaluate(
            async ([id, sc]) => {
              const o = { male: [], n: 0, g: 0, t: [] };
              const giro = () => new Promise(r => requestAnimationFrame(() => r()));
              const N = document.querySelectorAll('#campi .ring').length;
              for (let q = 0; q < N; q++) {
                let R = document.querySelectorAll('#campi .ring')[q];
                if (!R) break;
                o.g++;
                const et = R.getAttribute('aria-label'),
                  i = R.dataset.i,
                  n = R.children.length;
                const w = R.children[1] ? R.children[1].offsetLeft - R.children[0].offsetLeft : 0;
                const passi = n > 70 ? [...Array(n).keys()].filter(x => x % Math.ceil(n / 45) === 0 || x === n - 1) : [...Array(n).keys()];
                for (const j of passi) {
                  R = document.querySelector(`#campi .ring[data-i="${i}"]`);
                  if (!R || R.getAttribute('aria-label') !== et) {
                    o.male.push(`${id}/${sc} «${et}»: sparita alla tacca ${j}`);
                    break;
                  }
                  R.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
                  const t = performance.now();
                  R.scrollLeft = j * w;
                  R.dispatchEvent(new Event('scroll'));
                  o.t.push(performance.now() - t);
                  o.n++;
                  if (!R.isConnected) {
                    o.male.push(`${id}/${sc} «${et}»: ricostruita sotto il dito alla tacca ${j}`);
                    continue;
                  }
                  if (+R.getAttribute('aria-valuenow') !== j || R.children[j] !== R.querySelector('.on'))
                    o.male.push(`${id}/${sc} «${et}»: tacca ${j}, segnata ${R.getAttribute('aria-valuenow')}`);
                  if (j % 7 === 0) {
                    await giro();
                    document.querySelectorAll('#campi .ring').forEach(x => {
                      const a = x.getBoundingClientRect(),
                        y = x.querySelector('.on').getBoundingClientRect(),
                        d = Math.abs(a.left + a.width / 2 - y.left - y.width / 2);
                      if (d > 1.5) o.male.push(`${id}/${sc} muovo «${et}» tacca ${j}: «${x.getAttribute('aria-label')}» fuori centro di ${d.toFixed(0)}`);
                    });
                  }
                  if (/NaN|undefined|null|Infinity/.test(document.querySelector('.vista').innerText)) o.male.push(`${id}/${sc} «${et}» tacca ${j}: testo rotto`);
                  const a = document.querySelector('#ans');
                  if (a && a.offsetHeight !== 262) o.male.push(`${id}/${sc} «${et}» tacca ${j}: blocco nero ${a.offsetHeight}`);
                  if (document.documentElement.scrollWidth > 390) o.male.push(`${id}/${sc} «${et}» tacca ${j}: pagina larga`);
                }
              }
              return o;
            },
            [id, sc],
          );
          tot += r.g;
          tacche += r.n;
          male.push(...r.male);
          tempi.push(...r.t);
        }
      }
      await c.close();
    }),
  );
  tempi.sort((a, b) => a - b);
  console.log(
    tot,
    'ghiere,',
    tacche,
    'tacche, problemi',
    male.length,
    '| tempo per scatto: mediana',
    tempi[tempi.length >> 1].toFixed(1),
    'ms, 99%',
    tempi[Math.floor(tempi.length * 0.99)].toFixed(1),
    'ms',
  );
  const visti = new Set();
  male.forEach(m => {
    const k = m.replace(/tacca \d+/, '').replace(/\d+$/, '');
    if (!visti.has(k) && visti.size < 40) {
      visti.add(k);
      console.log(m);
    }
  });
  process.exitCode = male.length ? 1 : 0;
  await b.close();
})();
