/**
 * Conferme del sito di matrimonio.
 * Script collegato al Foglio Google: scrive solo nella scheda "Conferme" di questo file.
 * Istruzioni: docs/conferme-google-sheet.md
 */

var SHEET_NAME = 'Conferme';
var HEADERS = ['Data', 'Nome e cognome', 'Partecipa', 'Persone', 'Allergie o intolleranze', 'Possibile doppione', 'ID'];
var MAX_ANSWERS = 800;
var MAX_NEW_PER_WINDOW = 60; // risposte nuove accettate in ogni finestra di 10 minuti
var WINDOW_SECONDS = 600;
var TRAP_NAME = 'Scartate';
var TRAP_HEADERS = ['Data', 'Nome e cognome', 'Partecipa', 'Persone', 'Allergie o intolleranze'];
var MAX_SET_ASIDE = 100;
var MAX_BODY = 10000;
var LOCK_WAIT_MS = 10000; // meno dei 15 secondi che il sito aspetta

/** Da eseguire una volta dall'editor: concede il permesso e crea la scheda. */
function preparaFoglio() {
  getSheet_();
}

/** Non restituisce mai dati. */
function doGet() {
  return reply_({ ok: false, error: 'invalid' });
}

function doPost(e) {
  var data = parse_(e);
  if (!data) return reply_({ ok: false, error: 'invalid' });
  // Trappola anti-spam compilata: si risponde "ok" e la risposta va a parte, nel caso
  // l'abbia riempita il completamento automatico di un invitato vero.
  if (typeof data.website === 'string' && data.website !== '') {
    setAside_(data);
    return reply_({ ok: true });
  }
  var answer = validate_(data);
  if (!answer) return reply_({ ok: false, error: 'invalid' });

  try {
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(LOCK_WAIT_MS)) return reply_({ ok: false, error: 'server' });
    try {
      var result = save_(answer);
      SpreadsheetApp.flush(); // scrive davvero prima di liberare il blocco
      return reply_(result);
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    console.error('Salvataggio non riuscito: ' + (error && error.message));
    return reply_({ ok: false, error: 'server' });
  }
}

function reply_(result) {
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

function parse_(e) {
  var body = e && e.postData && e.postData.contents;
  if (!body || body.length > MAX_BODY) return null;
  try {
    var data = JSON.parse(body);
    return data && typeof data === 'object' && !Array.isArray(data) ? data : null;
  } catch (error) {
    return null;
  }
}

/** Ricontrolla tutto: il sito non è l'unico che può chiamare questo indirizzo. */
function validate_(d) {
  if (d.v !== 1) return null;
  if (typeof d.id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9-]{7,63}$/.test(d.id)) return null;
  if (typeof d.name !== 'string' || typeof d.notes !== 'string' || typeof d.attending !== 'boolean') return null;
  if (d.website !== undefined && typeof d.website !== 'string') return null;

  var name = d.name.replace(/\s+/g, ' ').trim();
  if (!name || name.length > 80 || d.notes.length > 500) return null;

  if (d.attending) {
    if (typeof d.people !== 'number' || d.people % 1 !== 0 || d.people < 1 || d.people > 8) return null;
  } else if (d.people !== 0 || d.notes !== '') {
    return null;
  }
  return { id: d.id, name: name, attending: d.attending, people: d.people, notes: d.notes };
}

/** Impedisce che un testo venga eseguito come formula. */
function safeText_(value) {
  return /^(\s*[=+\-@]|[\t\r\n])/.test(value) ? "'" + value : value;
}

/** Stesso nome senza distinguere maiuscole, spazi e l'apostrofo di protezione. */
function nameKey_(value) {
  return String(value).replace(/^'/, '').replace(/\s+/g, ' ').trim().toLowerCase();
}

function setAside_(data) {
  var answer = validate_(data);
  if (!answer) return;
  try {
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(LOCK_WAIT_MS)) return;
    try {
      var sheet = getSheet_(TRAP_NAME, TRAP_HEADERS);
      var row = sheet.getLastRow() + 1;
      if (row > MAX_SET_ASIDE + 1) return;
      sheet.getRange(row, 2).setNumberFormat('@');
      sheet.getRange(row, 5).setNumberFormat('@');
      sheet.getRange(row, 1, 1, TRAP_HEADERS.length).setValues([[
        new Date(),
        safeText_(answer.name),
        answer.attending ? 'Sì' : 'No',
        answer.people,
        safeText_(answer.notes)
      ]]);
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    console.error('Risposta scartata non salvata: ' + (error && error.message));
  }
}

/** Freno agli invii a raffica. Chi corregge la propria risposta non conta. */
function tooMany_() {
  var cache = CacheService.getScriptCache();
  var key = 'nuove-' + Math.floor(Date.now() / (WINDOW_SECONDS * 1000));
  var count = Number(cache.get(key)) || 0;
  if (count >= MAX_NEW_PER_WINDOW) return true;
  cache.put(key, String(count + 1), WINDOW_SECONDS);
  return false;
}

function getSheet_(name, headers) {
  name = name || SHEET_NAME;
  headers = headers || HEADERS;
  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = spreadsheet.getSheetByName(name) || spreadsheet.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function save_(answer) {
  var sheet = getSheet_();
  var count = sheet.getLastRow() - 1;
  var rows = count > 0 ? sheet.getRange(2, 1, count, HEADERS.length).getValues() : [];

  // La riga si riconosce solo dall'ID: gli omonimi esistono.
  var index = 0;
  while (index < rows.length && String(rows[index][6]) !== answer.id) index++;
  if (index === rows.length) {
    if (rows.length >= MAX_ANSWERS) return { ok: false, error: 'full' };
    if (tooMany_()) return { ok: false, error: 'busy' };
  }

  var row = index + 2;
  if (row > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 1);
  // Testo semplice: "1/2" non deve diventare una data.
  sheet.getRange(row, 2).setNumberFormat('@');
  sheet.getRange(row, 5, 1, 3).setNumberFormat('@');
  var values = [
    new Date(),
    safeText_(answer.name),
    answer.attending ? 'Sì' : 'No',
    answer.people,
    safeText_(answer.notes),
    '',
    answer.id
  ];
  sheet.getRange(row, 1, 1, HEADERS.length).setValues([values]);
  rows[index] = values;
  markDuplicates_(sheet, rows);
  return { ok: true };
}

function markDuplicates_(sheet, rows) {
  var seen = Object.create(null);
  rows.forEach(function (r) {
    var key = nameKey_(r[1]);
    seen[key] = (seen[key] || 0) + 1;
  });
  var flags = rows.map(function (r) {
    var key = nameKey_(r[1]);
    return [key && seen[key] > 1 ? 'sì' : ''];
  });
  sheet.getRange(2, 6, flags.length, 1).setValues(flags);
}
