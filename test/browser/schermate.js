// Passa in rassegna tutte le schede × ogni incognita × più larghezze e controlla la geometria della pagina.
const { chromium } = require('playwright');
const U = process.env.APP_URL;
const MISURE = [
  [360, 740, 1],
  [390, 844, 1],
  [844, 390, 1],
  [700, 900, 0],
  [1280, 860, 0],
  [1000, 800, 0],
];
(async () => {
  const b = await chromium.launch();
  let n = 0,
    male = 0;
  const giaDette = new Set();
  const dice = (k, t) => {
    male++;
    if (giaDette.size < 80 && !giaDette.has(k + t)) {
      giaDette.add(k + t);
      console.log(k, t);
    }
  };
  await Promise.all(
    MISURE.map(async ([w, h, tel]) => {
      const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!tel, isMobile: !!tel, locale: 'it-IT', serviceWorkers: 'block' });
      const p = await c.newPage();
      p.on('pageerror', e => dice(w, 'ERRORE ' + e.message));
      p.on('console', m => {
        if (m.type() === 'error') dice(w, 'console ' + m.text());
      });
      await p.goto(U);
      await p.waitForTimeout(150);
      const ids = await p.evaluate(() => Schede.C.map(c => c.id));
      for (const id of ids) {
        await p.evaluate(i => {
          location.hash = i;
        }, id);
        await p.waitForTimeout(20);
        let cerca = ['', ...(await p.$$eval('#campi [data-a="cerca"]', e => [...new Set(e.map(x => x.dataset.v))]))];
        for (const k of cerca) {
          if (k) {
            const sel = `#campi [data-a="cerca"][data-v="${k}"]`;
            if (!(await p.$(sel))) {
              dice(w, id + ' non trovo più Cerca ' + k);
              continue;
            }
            await p.$eval(sel, e => e.click());
            await p.waitForTimeout(12);
          }
          n++;
          const r = await p.evaluate(() => {
            const o = [],
              W = document.documentElement.clientWidth;
            const q = s => [...document.querySelectorAll(s)];
            if (document.documentElement.scrollWidth > W) o.push('pagina larga ' + document.documentElement.scrollWidth + '>' + W);
            const a = document.querySelector('#ans');
            const H = a.offsetHeight;
            const righe = e => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight));
            const res = a.querySelector('.res'),
              nt = a.querySelector('.nt'),
              set = a.querySelector('.set'),
              big = a.querySelector('.big'),
              et = a.querySelector('.et');
            o.push(['H', H]);
            const rr = Math.round((res.getBoundingClientRect().height - 8) / 19);
            if (rr > 2) o.push('res su ' + rr + ' righe: ' + res.textContent);
            const rn = nt.textContent ? Math.round(nt.scrollHeight / 19.6) : 0;
            if (rn > 3) o.push('nota su ' + rn + ' righe: ' + nt.textContent);
            if (set.offsetHeight > 36) o.push('riga set alta ' + set.offsetHeight + ': ' + set.textContent);
            if (et.offsetHeight > 24) o.push('etichetta su due righe: ' + et.textContent);
            if (big.getBoundingClientRect().right > a.getBoundingClientRect().right - 8) o.push('big esce: ' + big.textContent);
            if (res.textContent && res.clientWidth < 70) o.push('res stretta ' + res.clientWidth + ': ' + res.textContent + ' accanto a ' + big.textContent);
            q('#campi .rh').forEach(e => {
              if (e.scrollWidth > e.clientWidth + 1) o.push('riga campo esce: ' + e.textContent);
            });
            q('#campi .rh .et').forEach(e => {
              if (e.offsetHeight > 42) o.push('etichetta campo su 3 righe: ' + e.textContent);
            });
            q('#campi .rh .rv').forEach(e => {
              const x = e.closest('.row').getBoundingClientRect();
              const y = e.getBoundingClientRect();
              if (y.right > x.right + 1) o.push('valore esce: ' + e.textContent);
            });
            q('#campi .rh').forEach(e => {
              const L = e.querySelector('.et');
              if (L && L.clientWidth < 70 && L.textContent.length > 8) o.push('etichetta stretta ' + L.clientWidth + ': ' + e.textContent);
            });
            q('#campi .seg button').forEach(e => {
              if (e.scrollWidth > e.clientWidth + 1) o.push('seg esce: ' + e.textContent);
              if (e.offsetHeight > 50) o.push('seg su 3 righe: ' + e.textContent);
            });
            q('#tab .tr').forEach(e => {
              if (e.scrollWidth > e.clientWidth + 1) o.push('tab esce: ' + e.textContent);
            });
            q('#campi .ring').forEach(r => {
              const on = r.querySelector('.on');
              if (!on) return o.push('ghiera senza tacca ' + r.getAttribute('aria-label'));
              const a = r.getBoundingClientRect(),
                b = on.getBoundingClientRect();
              const d = Math.abs(a.left + a.width / 2 - (b.left + b.width / 2));
              if (d > 1.5) o.push('ghiera fuori centro di ' + d.toFixed(1) + ': ' + r.getAttribute('aria-label'));
            });
            if (/NaN|undefined|null|Infinity|\[object/.test(document.querySelector('.vista').innerText))
              o.push('testo rotto: ' + document.querySelector('.vista').innerText.match(/.{0,30}(NaN|undefined|null|Infinity|\[object).{0,30}/)[0]);
            return o;
          });
          for (const x of r) {
            if (Array.isArray(x)) {
              if (x[1] !== 262) dice(w + '×' + h, id + ' [' + k + '] blocco nero alto ' + x[1]);
            } else dice(w + '×' + h, id + ' [' + k + '] ' + x);
          }
        }
      }
      await c.close();
    }),
  );
  console.log(n, 'schermate, problemi', male);
  process.exitCode = male ? 1 : 0;
  await b.close();
})();
