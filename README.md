# Martina e Federico

Il sito del matrimonio (16 settembre 2027): invito con conto alla rovescia, luoghi, conferma di
partecipazione e regalo. Sito statico, senza framework; le conferme finiscono in un Foglio Google.

## Provarlo sul computer

```bash
npm run serve
```

Poi apri `http://127.0.0.1:4317`.

## Configurazione

`site/config.js` contiene intestatario, IBAN e indirizzo del foglio. **Non va mai su Git.**
Se manca, copia `site/config.example.js` in `site/config.js` e compilalo.

## Attivare le conferme

Segui [docs/conferme-google-sheet.md](docs/conferme-google-sheet.md), poi incolla l'indirizzo
`/exec` in `rsvpEndpoint` dentro `site/config.js`. Finché è vuoto il modulo avvisa che le conferme
non sono ancora attive.

## Pubblicare (Vercel, piano gratuito)

1. Controlla la configurazione:

```bash
npm run check:deploy
```

2. Pubblica la cartella `site`:

```bash
vercel deploy site --prod
```

3. Con l'indirizzo definitivo, rendi assoluto `og:image` in `site/index.html`
   (serve all'anteprima su WhatsApp) e ripubblica.
4. Controlla che `<indirizzo>/config.js` risponda: se manca, il regalo non compare.

## Test

```bash
npm test
```

Scenari coperti e da provare a mano: [docs/product/test-matrix.md](docs/product/test-matrix.md).
