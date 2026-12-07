# Sito di matrimonio Martina e Federico

## Prodotto
Invito web per smartphone, italiano, link aperto non indicizzato. Specifiche: `docs/product/spec.md`.

## Struttura
- `site/`: ciò che si pubblica (HTML, `css/`, `js/`, font, immagini, intestazioni in `vercel.json`)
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
- IBAN su una sola riga; IBAN e intestatario solo in `site/config.js` (mai su Git).
- Pubblicare online, o collegare account Google, solo con il sì del proprietario.

## Registri
Matrice dei test: `docs/product/test-matrix.md`.
