// Il blocco nero resta in vista mentre scorro, su telefono, finestra media e Mac.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  let male = 0,
    n = 0;
  await Promise.all(
    [
      [390, 700, 1],
      [844, 390, 1],
      [1000, 620, 0],
      [1280, 620, 0],
      [1600, 700, 0],
    ].map(async ([w, h, t]) => {
      const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!t, isMobile: !!t, serviceWorkers: 'block' });
      const p = await c.newPage();
      for (const id of ['misura', 'somma', 'primadopo', 'filtri', 'ev', 'zone']) {
        await p.goto(process.env.APP_URL + '#' + id);
        await p.waitForTimeout(70);
        const r = await p.evaluate(async () => {
          const a = document.querySelector('#ans'),
            k = document.querySelector('.sch').getBoundingClientRect(),
            o = [];
          const max = document.documentElement.scrollHeight - innerHeight;
          const fine = k.bottom - a.offsetHeight;
          for (let y = 0; y <= Math.min(max, fine - 20); y += 60) {
            scrollTo(0, y);
            await new Promise(r => requestAnimationFrame(r));
            const q = a.getBoundingClientRect();
            o.push(Math.round(q.top));
          }
          // a fondo pagina: niente deve coprire la tabella
          return { tops: o, min: Math.min(...o) };
        });
        n++;
        const atteso = h <= 520 ? null : w >= 900 ? 14 : 0;
        if (atteso !== null && r.min !== atteso && r.tops.length > 3) {
          male++;
          console.log(w + '×' + h, id, 'si stacca:', r.tops.join(' '));
        }
      }
      await c.close();
    }),
  );
  console.log(n, 'casi, problemi', male);
  process.exitCode = male ? 1 : 0;
  await b.close();
})();
