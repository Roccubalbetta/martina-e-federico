# Attivare le conferme (Foglio Google)

Serve un computer e un account Google. Tutto gratuito, circa 10 minuti.
Usate l'account di chi dovrà leggere le risposte. I nomi dei pulsanti possono cambiare leggermente.

## 1. Creare il foglio
1. Aprite <https://sheets.google.com> e create un foglio vuoto.
2. Chiamatelo, per esempio, "Matrimonio, conferme".

Non rendetelo pubblico: contiene nomi e allergie degli invitati.

## 2. Incollare lo script
1. Nel foglio: menu **Estensioni → Apps Script**.
2. Nel file `Codice.gs` cancellate tutto e incollate il contenuto di `apps-script/Code.gs`.
3. A sinistra, **Impostazioni progetto** (ingranaggio): spuntate
   **Mostra il file manifest "appsscript.json" nell'editor**.
4. Tornate all'**Editor**, aprite `appsscript.json`, cancellate tutto e incollate il contenuto di
   `apps-script/appsscript.json`.
5. Salvate (icona del dischetto).

## 3. Autorizzare
1. In alto, nel menu delle funzioni, scegliete **preparaFoglio** e premete **Esegui**.
2. Premete **Rivedi autorizzazioni** e scegliete il vostro account.

**Che cosa chiede Google:** il permesso di *vedere, modificare, creare ed eliminare solo il foglio a cui lo
script è collegato*. Non gli altri file di Drive, non la posta, non i contatti.

Se compare "Google non ha verificato questa app": è il vostro script, non pubblicato da un'azienda.
Premete **Avanzate**, poi **Vai a … (non sicura)**, poi **Consenti**.
Se invece l'elenco dei permessi è più ampio di quello descritto, fermatevi e controllate il punto 2.4.

Nel foglio ora c'è la scheda **Conferme** con le intestazioni.

## 4. Pubblicare come app web
1. In alto a destra: **Esegui il deployment → Nuovo deployment** (o **Distribuisci → Nuova distribuzione**).
2. Ingranaggio accanto a "Seleziona tipo": **App web**.
3. **Esegui come:** Me.
4. **Chi ha accesso:** **Chiunque** (non "Chiunque abbia un Account Google": gli invitati non devono accedere).
5. Premete **Esegui il deployment** e copiate l'**URL dell'app web**, che finisce con `/exec`.

"Chiunque" significa che chiunque conosca l'indirizzo può **inviare** una risposta. Nessuno può leggere il foglio.

## 5. Collegare il sito
1. Aprite `site/config.js` e incollate l'indirizzo tra gli apici:

   ```js
   rsvpEndpoint: 'https://script.google.com/macros/s/…/exec'
   ```
2. Salvate e **ripubblicate il sito** (vedi il README): con `rsvpEndpoint: ''` le conferme restano spente.

## 6. Provare
1. Aprite l'indirizzo `/exec` in una finestra anonima: deve comparire `{"ok":false,"error":"invalid"}`.
   È giusto. Se Google chiede di accedere, rivedete il punto 4.4.
2. Dal sito pubblicato, meglio con un telefono, inviate una conferma di prova.
3. Controllate che nella scheda **Conferme** ci sia la riga.
4. Premete **Modifica la risposta** e inviate di nuovo: la stessa riga si aggiorna.
5. Cancellate le righe di prova (clic destro sul numero della riga → **Elimina riga**).

## Dopo una modifica allo script
Incollate il nuovo codice, salvate, poi:
**Esegui il deployment → Gestisci deployment → matita → Versione: Nuova versione → Esegui il deployment**.

L'indirizzo resta lo stesso. Non usate "Nuovo deployment": creerebbe un indirizzo diverso da quello del sito.

## Leggere le risposte
- **Data** è quella dell'ultimo invio.
- **Possibile doppione** = `sì`: due righe hanno lo stesso nome. Può essere un omonimo o la stessa persona
  che ha risposto due volte: controllate voi, il sito non cancella nulla. La colonna è ricalcolata a ogni invio.
- Non spostate né rinominate le prime sette colonne e non cambiate il nome della scheda.
  Per appunti vostri usate le colonne dopo **ID** o un'altra scheda. Se ordinate le righe,
  includete anche le colonne dei vostri appunti.
- Il foglio accetta al massimo 800 risposte, e non più di 60 nuove ogni 10 minuti.
- La scheda **Scartate** raccoglie le risposte finite nella trappola anti-spam. Guardatela ogni tanto:
  un telefono che compila i campi da solo potrebbe avervi messo un invitato vero.

## Dopo il matrimonio
**Esegui il deployment → Gestisci deployment → Archivia**, poi cancellate il foglio quando non vi serve più:
contiene nomi e allergie degli invitati.
