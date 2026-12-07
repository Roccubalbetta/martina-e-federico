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

## Online

<https://roccubalbetta.github.io/martina-e-federico/> (GitHub Pages, gratuito).

Ogni push su `main` esegue i test e, se passano, pubblica la cartella `site`.
La configurazione privata non è nel repository: sta nel segreto `SITE_CONFIG`.
Dopo aver modificato `site/config.js`, controllala:

```bash
npm run check:deploy
```

aggiorna il segreto:

```bash
gh secret set SITE_CONFIG < site/config.js
```

e ripubblica:

```bash
gh workflow run ci
```

## Test

```bash
npm test
```

Scenari coperti e da provare a mano: [docs/product/test-matrix.md](docs/product/test-matrix.md).
