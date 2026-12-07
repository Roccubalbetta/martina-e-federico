# Sito di matrimonio Martina e Federico

## Prodotto
Invito web per smartphone, italiano, link aperto non indicizzato. Specifiche: `docs/product/spec.md`.

## Struttura
- `site/`: ciò che si pubblica (HTML con CSP nel meta, `css/`, `js/`, font, immagini)
- `apps-script/`: conferme nel Foglio Google
- `tools/`: server locale, controllo prima della pubblicazione, immagini
- `tests/unit` (node:test), `tests/e2e` (Playwright: iPhone, 320 px, desktop)
- `anteprime/`: mockup approvato, fuori da Git

## Comandi
`npm run serve` · `npm test` · `npm run images` · `npm run check:deploy`

## Regole (richieste del proprietario)
- Colore Pietra, un solo font (Bodoni Moda), testi nella voce degli sposi: non riscriverli senza chiedere.
- Il rosone e il cancello si disegnano e basta; stessa grandezza nella pagina Luoghi.
- Nessuna transizione col rosone sulla barra, nessuna casella di consenso, niente QR.
- "Non potremo" non chiede persone né allergie.
- Pagina Regalo senza arco con aereo e cuore (tolto su richiesta).
- IBAN su una sola riga; IBAN e intestatario solo in `site/config.js` (mai su Git).
- Pubblicare online, o collegare account Google, solo con il sì del proprietario.

## Online
GitHub Pages, repository pubblico `Roccubalbetta/martina-e-federico`: ogni push su `main` pubblica.
Nel repository niente dati privati. `config.js` sta nel segreto `SITE_CONFIG` (poi `gh workflow run ci`).
I commit usano l'indirizzo anonimo di GitHub (scelta del proprietario).

## Registri
Matrice dei test: `docs/product/test-matrix.md`.
