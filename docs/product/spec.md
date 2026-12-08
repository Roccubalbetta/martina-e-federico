# Sito di matrimonio, Martina e Federico: specifiche

## Fatti
- Cerimonia: giovedì 16/09/2027 ore 10:30, Basilica di Santa Croce, Via Umberto I, Lecce.
- Ricevimento a seguire: Villa Vergine, SP Collepasso–Noha, 73020 Cutrofiano (LE).
- Conferme entro il 01/05/2027.
- Regalo: bonifico (intestatario e IBAN in `site/config.js`, fuori da Git). Niente QR.
- Solo italiano. Link aperto, non indicizzato. Nessuna sezione in più.

## Decisioni
- Design = anteprima approvata (`anteprime/index.html`), solo palette **Pietra** (chiara anche su telefoni in tema scuro). Font unico: Bodoni Moda, ospitato col sito.
- Sito statico senza framework né build: HTML, CSS, moduli ES. Hosting gratuito: GitHub Pages
  (https://roccubalbetta.github.io/martina-e-federico/), quindi repository pubblico. Pages non permette
  intestazioni: la CSP è un meta in `index.html`. `site/config.js` arriva dal segreto `SITE_CONFIG`.
- Conferme in un Foglio Google tramite Apps Script, nell'account degli sposi (collegato l'8/12/2026).
- Compatibilità minima: Safari/iOS 14.5, Chrome 90 (niente `:has`, `color-mix`, unità `cq*`).
- Dopo il 1º maggio il modulo resta attivo (le risposte tardive arrivano comunque con la data).
- Frasi nuove, da far approvare agli sposi: il giorno delle nozze "Oggi diciamo sì", dopo "Ci siamo detti sì".

## Aperto
Foto (arrivano dopo).

## Contratto conferme (RSVP)

### Configurazione (`site/config.js`, script classico caricato prima di `js/main.js`)
```js
window.SITE_CONFIG = {
  gift: { holder: 'Nome Cognome', iban: 'IT60X0542811101000000123456' },
  rsvpEndpoint: 'https://script.google.com/macros/s/…/exec'   // '' = conferme non attive
};
```

### DOM (in `site/index.html`, sezione `#s-conferma`; non rinominare)
`form#rsvp` · `input#nome` · `p#err-nome` · radio `#att-si` / `#att-no` (name `att`) · `div#only-yes`
(classe `closed` quando "Non potremo") · `button#minus` · `output#count` · `button#plus` ·
`textarea#note` · `input#website` (trappola anti-spam, invisibile) · `button#send` · `p#err-send` (hidden) ·
`div#done` (hidden) con `h3#done-title` (tabindex -1), `p#done-text`, `button#edit`.

### Modulo `site/js/rsvp.js`
```js
export const MAX_PEOPLE = 8;
export function validate({ name })                    // -> { ok: boolean, nameError: boolean }
export function buildPayload({ name, attending, people, notes, website }, id)   // -> Payload
export async function send(endpoint, payload, { fetchImpl = fetch, timeoutMs = 15000 } = {})  // throws on any failure
export function initRsvp({ endpoint, onDone })        // wires the DOM above; onDone(attending) only after a confirmed save
```
Il modulo non tocca il DOM al momento dell'import (i test unit lo importano in Node).
`Payload` = `{ v: 1, id, name, attending: boolean, people: 1..8 (0 se assente), notes: ≤500 ('' se assente), website }`,
nome tra 1 e 80 caratteri dopo trim e spazi compattati. `id` casuale, uno per caricamento di pagina
(deve funzionare anche senza `crypto.randomUUID`): "Modifica la risposta" aggiorna la stessa riga.

Trasporto: `POST` con `Content-Type: text/plain;charset=utf-8` (richiesta semplice, niente preflight), corpo JSON,
redirect seguiti. Risposta JSON `{ ok: true }` oppure `{ ok: false, error: 'invalid' | 'full' | 'server' }`.
Successo **solo** con HTTP ok e `ok === true`.

### Stati e testi
- Invio: `#send` con `aria-disabled` (non perde il fuoco), testo "Invio in corso…"; doppio tocco = una sola richiesta.
- Se lo script non parte, `#send` resta spento e compare "Il modulo non si è caricato…".
- Nome vuoto: `#err-nome` visibile ("Inserite nome e cognome."), `aria-invalid`, focus sul campo.
- Errore (in `#err-send`): "Non siamo riusciti a inviare la risposta. Controllate la connessione e riprovate." (dati conservati).
- Endpoint vuoto: "Le conferme online non sono ancora attive. Riprovate tra qualche giorno." Mai fingere il successo.
- Successo sì: "Grazie di cuore" / "Non vediamo l’ora di festeggiare con voi."
- Successo no: "Ci mancherete" / "Grazie per averci avvisati. Vi penseremo con affetto."
- All'apertura di `#done`: form nascosto, la schermata torna in cima, focus su `#done-title`.

### Apps Script (`apps-script/Code.gs`)
`doPost(e)`: valida di nuovo tutto lato server; trappola compilata → risponde `{ok:true}` e la risposta va nella scheda "Scartate" (max 100);
neutralizza le formule (valori che iniziano con `= + - @`, tab o a capo → prefisso `'`); usa `LockService`;
foglio "Conferme" creato al bisogno con intestazioni
`Data | Nome e cognome | Partecipa | Persone | Allergie o intolleranze | Possibile doppione | ID`;
stesso `ID` → aggiorna la riga, altrimenti aggiunge (mai sovrascrivere per nome: gli omonimi esistono);
"Possibile doppione" = `sì` se un'altra riga ha lo stesso nome (senza distinzione di maiuscole/spazi);
massimo 800 righe di risposte, poi `{ok:false,error:'full'}`; massimo 60 risposte nuove ogni 10 minuti,
poi `{ok:false,error:'busy'}`. `doGet` non restituisce mai dati.
