# Illuminotecnica · web app (PWA)

I calcoli del trattato *Illuminotecnica Universale v1.9*, fatti inserendo solo quello che si legge sugli strumenti: diaframma, tempo, ISO, stop, EV, distanze in metri e centimetri, focale, zoom e potenza del flash, numero guida, L* del contagocce. La matematica resta nel codice.

45 schede in 11 gruppi, nello stesso ordine dei capitoli. Non ha niente in comune con Preventivi: repository, icona, dati e cache sono suoi.

## Regole del progetto
- Nei campi entra solo quello che si legge sugli strumenti. Geometria, fisica, costanti e logaritmi lavorano sotto e non si vedono mai.
- Distanze in metri e centimetri. Stop interi, mezzi, terzi e decimi si scelgono ogni volta.
- Un capitolo del trattato è un gruppo di schede, nello stesso ordine. Una scheda, una relazione.
- Dove il calcolo non basta si dà il numero, il suo margine e l'invito a misurare.
- In Lightroom si legge solo L*.
- I testi del trattato non entrano nel repository.
- Tema chiaro. Prima iPhone, poi Mac.

## Come funziona
- **Una scheda, una relazione.** Si inserisce quello che si sa e si tocca *Cerca* su quello che si vuole trovare.
- **Set attivo.** Diaframma, tempo, ISO, luce, distanze e inquadratura passano da una scheda all'altra. *Usa nel set* scrive il risultato, *Annulla* lo toglie. I set si salvano con un nome.
- **Leggo in / Imposto in.** Stop interi, mezzi, terzi o decimi: una scala per leggere, una per impostare. Quello che avanza resta scritto.
- **Attrezzatura.** Dove un numero dichiarato non basta, la risposta porta il suo margine. Le misure salvate prendono il posto dei valori di partenza e ricordano la distanza a cui sono state fatte: da vicino un telo grande cala meno della regola, e lontano da quella distanza il margine cresce.

## Provarla sul Mac senza metterla online
Apri `index.html` con Safari. Funziona tutto tranne installazione e uso offline, che richiedono un indirizzo https.

## Metterla online
Con GitHub Pages: Settings → Pages → *Deploy from a branch* → `main`, cartella `/ (root)` → Save. L'indirizzo diventa `https://<utente>.github.io/illuminotecnica/`. Il ramo `main` è il sito: ogni modifica unita lì va online.

A ogni modifica messa online va cambiata la versione in due punti: `VERSIONE` in `app.js` e `CACHE` in `sw.js`. L'app installata si aggiorna da sola alla riapertura.

## Installarla
- **iPhone:** apri l'indirizzo in Safari → Condividi → "Aggiungi alla schermata Home".
- **Mac (macOS Sonoma o successivo):** apri l'indirizzo in Safari → File → "Aggiungi al Dock".

## Dati
Restano sul dispositivo, senza server né account. iPhone e Mac hanno archivi separati: per passare i set da uno all'altro, Impostazioni → Salva backup, poi Ripristina da backup.

## File
- `motore.js`: formule, scale nominali e valori esatti. Puro, senza interfaccia.
- `schede.js`: le 45 schede (campi, risposta, testi). Puro, senza interfaccia.
- `app.js`, `styles.css`, `index.html`: interfaccia, set, attrezzatura, backup.
- `sw.js`, `manifest.webmanifest`, `icons/`: installazione e uso offline.
- `test/`: prove. Non servono all'app.

## Test
```
node test/motore.test.js
node test/schede.test.js
node test/browser/tutto.js
```
Il primo confronta le formule con le tabelle del trattato. Il secondo prova ogni scheda con gli esempi del trattato e con valori a caso: andata e ritorno, testi, campi inutili, parole vietate. Il terzo apre l'app in Chromium, su telefono e Mac: impaginazione di ogni scheda, ghiere tacca per tacca, set e misure, backup, uso offline, aggiornamento. Gli serve Playwright: `npm i --no-save playwright && npx playwright install chromium`.
