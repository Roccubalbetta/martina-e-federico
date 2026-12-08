# Matrice di test

Livelli: U = unit (`tests/unit`), E = end-to-end (`tests/e2e`, iPhone WebKit, telefono 320 px, desktop), M = manuale.
Stato al 07/12/2026: 1–24 e 27 coperti da test superati (51 unit; 71 end-to-end, 1 saltato: tastiera su WebKit),
anche su GitHub. Sito online controllato con iPhone e Android simulati. 26 fatto l'8/12/2026 (riga di prova arrivata nel foglio, confermato dal proprietario).
25 ancora da fare a mano (telefoni veri e anteprima su WhatsApp).

| # | Scenario | Atteso | Liv. |
|---|----------|--------|------|
| 1 | Apertura del sito | Invito visibile, nessun errore o violazione CSP in console | E |
| 2 | Countdown prima, il giorno, dopo | Numeri corretti; "Oggi diciamo sì"; "Ci siamo detti sì" | U |
| 3 | Navigazione con le 4 voci e i due pulsanti dell'invito | Pagina giusta, voce attiva, titolo aggiornato | E |
| 4 | Tasto indietro / link diretto `#conferma` | Torna alla pagina precedente / apre la pagina | E |
| 5 | Tocchi rapidi su voci diverse | Si arriva all'ultima toccata, URL coerente | E |
| 6 | Luoghi: indicazioni; cancello grande come il rosone, disegnato in vista | Link Maps giusti; altezze entro 6 px | E |
| 7 | Conferma "sì" con persone e allergie | Dati esatti inviati, ringraziamento solo dopo risposta positiva | E |
| 8 | "Non potremo" | Persone e allergie nascoste; inviate come 0 e vuoto | U+E |
| 9 | Nome vuoto o di soli spazi | Messaggio, focus, nessuna richiesta | U+E |
| 10 | Limiti: persone 1–8, nome ≤80, note ≤500 | Pulsanti disabilitati; il server rifiuta fuori limite | U+E |
| 11 | Errore server, risposta non JSON, rete assente, timeout | Messaggio d'errore, dati conservati, si può riprovare | U+E |
| 12 | Doppio tocco su Invia | Una sola richiesta | E |
| 13 | Modifica la risposta | Stesso ID, riga aggiornata | U+E |
| 14 | Conferme non configurate | Avviso chiaro, nessun finto successo | E |
| 15 | Spam: trappola compilata; formule nel nome o note | Risposta messa a parte; testo neutralizzato | U |
| 16 | Omonimi da telefoni diversi | Due righe, "Possibile doppione" | U |
| 17 | Foglio pieno / invii a raffica / JSON rotto / corpo assente | Errore controllato; le correzioni passano | U |
| 18 | Regalo: intestatario, IBAN su una riga a 320 px | Nessun overflow | E |
| 19 | Copia IBAN, con e senza appunti disponibili | Copiato senza spazi / testo selezionato e istruzione | E |
| 20 | Movimento ridotto | Contenuti completi, nessuna animazione continua | E |
| 21 | Accessibilità automatica (axe) sulle 4 pagine; uso da tastiera | Nessuna violazione seria; focus visibile | E |
| 22 | Nessuno scorrimento orizzontale a 320, 390, 1440 px | Vero | E |
| 23 | Non indicizzato; anteprima del link; sito in sottocartella | `noindex`, CSP, Open Graph assoluto, nessun indirizzo dalla radice | E |
| 24 | Pubblicazione senza `config.js` o con valori d'esempio | `check:deploy` fallisce | U |
| 25 | iPhone e Android veri, tastiera aperta, anteprima su WhatsApp | Corretto | M |
| 26 | Scrittura reale nel Foglio Google | Riga presente | M |
| 27 | Lo script dell'app non si carica | Invio spento, avviso, niente dati nell'indirizzo | E |
| 28 | Scadenza delle conferme | 1º maggio 2027, uguale in Invito e Conferma | E |
