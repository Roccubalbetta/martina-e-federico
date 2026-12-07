import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = (file) => readFileSync(new URL(`../../apps-script/${file}`, import.meta.url), 'utf8');
const HEADERS = ['Data', 'Nome e cognome', 'Partecipa', 'Persone', 'Allergie o intolleranze', 'Possibile doppione', 'ID'];

// A sheet that behaves like the real one where it matters: a new tab has 1000 rows and
// getRange outside the grid throws.
function fakeSheet(name) {
  const rows = [];
  let maxRows = 1000;
  const sheet = {
    name,
    rows,
    formats: new Map(),
    getLastRow() {
      for (let i = rows.length - 1; i >= 0; i--) {
        if (rows[i] && rows[i].some((v) => v !== '' && v !== undefined)) return i + 1;
      }
      return 0;
    },
    getMaxRows: () => maxRows,
    insertRowsAfter(after, n) { assert.ok(after <= maxRows); maxRows += n; },
    setFrozenRows() {},
    getRange(row, col, numRows = 1, numCols = 1) {
      if (row < 1 || col < 1 || row + numRows - 1 > maxRows) throw new Error('range outside the sheet');
      const range = {
        getValues: () => Array.from({ length: numRows }, (_, r) =>
          Array.from({ length: numCols }, (_, c) => rows[row - 1 + r]?.[col - 1 + c] ?? '')),
        setValues(values) {
          assert.equal(values.length, numRows);
          Array.from(values).forEach((line, r) => {
            assert.equal(line.length, numCols);
            const target = (rows[row - 1 + r] = rows[row - 1 + r] || []);
            Array.from(line).forEach((v, c) => { target[col - 1 + c] = v; });
          });
          return range;
        },
        setNumberFormat(format) {
          for (let r = 0; r < numRows; r++) {
            for (let c = 0; c < numCols; c++) sheet.formats.set(`${row + r}:${col + c}`, format);
          }
          return range;
        },
      };
      return range;
    },
  };
  return sheet;
}

function load({ lockBusy = false, broken = false } = {}) {
  const sheets = new Map();
  const events = [];
  const logs = [];
  const cache = new Map();
  const spreadsheet = {
    getSheetByName: (name) => sheets.get(name) || null,
    insertSheet(name) {
      assert.ok(!sheets.has(name));
      const sheet = fakeSheet(name);
      sheets.set(name, sheet);
      return sheet;
    },
  };
  const context = vm.createContext({
    SpreadsheetApp: {
      getActiveSpreadsheet() {
        if (broken) throw new Error('boom');
        return spreadsheet;
      },
      flush: () => events.push('flush'),
    },
    CacheService: {
      getScriptCache: () => ({
        get: (key) => (cache.has(key) ? cache.get(key) : null),
        put: (key, value) => cache.set(key, value),
      }),
    },
    LockService: {
      getScriptLock: () => ({
        tryLock: () => { events.push('lock'); return !lockBusy; },
        releaseLock: () => events.push('release'),
      }),
    },
    ContentService: {
      MimeType: { JSON: 'JSON' },
      createTextOutput: (text) => ({
        text,
        mimeType: null,
        setMimeType(m) { this.mimeType = m; return this; },
      }),
    },
    console: { error: (...a) => logs.push(a.join(' ')), log: () => {} },
  });
  vm.runInContext(read('Code.gs'), context);

  const raw = (contents) => context.doPost(contents === undefined ? undefined : { postData: { contents } });
  const post = (over = {}) => JSON.parse(raw(JSON.stringify({
    v: 1, id: 'id-00000001', name: 'Anna Rossi', attending: true, people: 2, notes: 'Noci', website: '', ...over,
  })).text);
  const data = () => (sheets.get('Conferme')?.rows.slice(1) || []);
  return { context, sheets, events, logs, cache, raw, post, data };
}

const isDate = (v) => Object.prototype.toString.call(v) === '[object Date]';

test('first answer creates the sheet with headers and one row', () => {
  const { post, sheets, data, events } = load();
  assert.deepEqual(post(), { ok: true });
  assert.deepEqual(sheets.get('Conferme').rows[0], HEADERS);
  assert.equal(data().length, 1);
  const [date, ...rest] = data()[0];
  assert.ok(isDate(date));
  assert.deepEqual(rest, ['Anna Rossi', 'Sì', 2, 'Noci', '', 'id-00000001']);
  assert.deepEqual(events, ['lock', 'flush', 'release']);
});

test('text columns are stored as plain text', () => {
  const { post, sheets } = load();
  post();
  const { formats } = sheets.get('Conferme');
  for (const col of [2, 5, 7]) assert.equal(formats.get(`2:${col}`), '@');
});

test('the reply is JSON', () => {
  const { raw } = load();
  assert.equal(raw('{}').mimeType, 'JSON');
});

test('"Non potremo" is saved with 0 people and no notes (8)', () => {
  const { post, data } = load();
  assert.deepEqual(post({ attending: false, people: 0, notes: '' }), { ok: true });
  assert.deepEqual(data()[0].slice(2, 5), ['No', 0, '']);
});

test('limits are checked again on the server (10)', () => {
  const { post, data } = load();
  const bad = [
    { v: 2 }, { v: '1' },
    { name: '' }, { name: '   ' }, { name: 'a'.repeat(81) }, { name: 42 }, { name: null },
    { notes: 'n'.repeat(501) }, { notes: 7 }, { notes: undefined },
    { people: 0 }, { people: 9 }, { people: 1.5 }, { people: '2' },
    { attending: 'si' }, { attending: undefined },
    { attending: false, people: 2, notes: '' }, { attending: false, people: 0, notes: 'x' },
    { id: '' }, { id: 'short' }, { id: '=cmd|calc!A1' }, { id: '-abcdefgh' }, { id: 'a'.repeat(65) }, { id: 12345678 },
    { website: 5 },
  ];
  for (const over of bad) {
    assert.deepEqual(post(over), { ok: false, error: 'invalid' }, JSON.stringify(over));
  }
  assert.equal(data().length, 0);
  assert.deepEqual(post({ name: 'a'.repeat(80), notes: 'n'.repeat(500), people: 8 }), { ok: true });
});

test('the name is trimmed and compacted on the server', () => {
  const { post, data } = load();
  post({ name: '  Anna \t\n  Rossi ' });
  assert.equal(data()[0][1], 'Anna Rossi');
});

test('the same ID updates its row (13)', () => {
  const { post, data } = load();
  post();
  post({ id: 'id-00000002', name: 'Luca Bianchi' });
  assert.deepEqual(post({ attending: false, people: 0, notes: '' }), { ok: true });
  assert.equal(data().length, 2);
  assert.deepEqual(data()[0].slice(1), ['Anna Rossi', 'No', 0, '', '', 'id-00000001']);
  assert.equal(data()[1][1], 'Luca Bianchi');
});

test('a filled trap answers ok and keeps the answer apart (15)', () => {
  const { post, sheets, data } = load();
  assert.deepEqual(post({ website: 'http://spam.example', name: '=Anna' }), { ok: true });
  assert.equal(data().length, 0);
  assert.deepEqual(sheets.get('Scartate').rows[1].slice(1), ["'=Anna", 'Sì', 2, 'Noci']);
});

test('the answers set aside stop at 100, and invalid ones are not kept (15)', () => {
  const { post, sheets } = load();
  assert.deepEqual(post({ website: 'x', name: '' }), { ok: true });
  assert.equal(sheets.size, 0);
  for (let i = 0; i < 105; i++) post({ website: 'x' });
  assert.equal(sheets.get('Scartate').getLastRow(), 101);
});

test('formulas in name and notes are neutralised (15)', () => {
  const { post, data } = load();
  const values = ['=1+1', '+39 333', '-2', '@SUM(A1)', '  =1+1'];
  values.forEach((v, i) => post({ id: `id-0000010${i}`, name: v, notes: v }));
  data().forEach((row, i) => {
    assert.equal(row[1], `'${values[i].trim()}`);
    assert.equal(row[4], `'${values[i]}`);
  });
  for (const [i, notes] of ['\tciao', '\nciao', '\r=1'].entries()) {
    post({ id: `id-0000020${i}`, notes });
    assert.equal(data()[values.length + i][4], `'${notes}`);
  }
});

test('namesakes get two rows, both flagged as possible duplicates (16)', () => {
  const { post, data } = load();
  post();
  post({ id: 'id-00000002', name: 'Luca Bianchi' });
  post({ id: 'id-00000003', name: '  anna   ROSSI ' });
  assert.equal(data().length, 3);
  assert.deepEqual(data().map((r) => r[5]), ['sì', '', 'sì']);
});

test('the duplicate flag clears when the name is corrected (16)', () => {
  const { post, data } = load();
  post();
  post({ id: 'id-00000002' });
  post({ id: 'id-00000002', name: 'Anna Rossi Verdi' });
  assert.deepEqual(data().map((r) => r[5]), ['', '']);
});

test('duplicates are found when Sheets drops the text apostrophe (16)', () => {
  const { post, data } = load();
  post({ name: '-Anna' });
  data()[0][1] = '-Anna';
  post({ id: 'id-00000002', name: '-anna' });
  assert.deepEqual(data().map((r) => r[5]), ['sì', 'sì']);
});

test('a burst of new answers is slowed down, corrections still pass (17)', () => {
  const { post, data } = load();
  for (let i = 0; i < 60; i++) post({ id: `id-b-${String(i).padStart(6, '0')}`, name: `Ospite ${i}` });
  assert.equal(data().length, 60);
  assert.deepEqual(post({ id: 'id-too-fast' }), { ok: false, error: 'busy' });
  assert.deepEqual(post({ id: 'id-b-000000', people: 4 }), { ok: true });
  assert.equal(data().length, 60);
});

test('at 800 answers new ones get "full" but updates still work (17)', () => {
  const { post, data, cache } = load();
  post({ id: 'id-first-000' });
  for (let i = 1; i < 800; i++) {
    cache.clear();
    assert.deepEqual(post({ id: `id-n-${String(i).padStart(6, '0')}`, name: `Ospite ${i}` }), { ok: true });
  }
  assert.equal(data().length, 800);
  assert.deepEqual(post({ id: 'id-too-many', name: 'Ultimo' }), { ok: false, error: 'full' });
  assert.equal(data().length, 800);
  assert.deepEqual(post({ id: 'id-first-000', people: 5 }), { ok: true });
  assert.equal(data()[0][3], 5);
});

test('broken JSON, missing or oversized body give a controlled error (17)', () => {
  const { context, raw, sheets } = load();
  for (const contents of ['{oops', '', 'null', '42', '"ciao"', '[]', `{"v":1,"x":"${'a'.repeat(20000)}"}`, undefined]) {
    assert.deepEqual(JSON.parse(raw(contents).text), { ok: false, error: 'invalid' });
  }
  assert.deepEqual(JSON.parse(context.doPost({}).text), { ok: false, error: 'invalid' });
  assert.equal(sheets.size, 0);
});

test('a busy lock or a spreadsheet failure gives "server" and logs no personal data (17)', () => {
  const busy = load({ lockBusy: true });
  assert.deepEqual(busy.post(), { ok: false, error: 'server' });
  assert.deepEqual(busy.events, ['lock']);
  assert.equal(busy.sheets.size, 0);

  const failing = load({ broken: true });
  assert.deepEqual(failing.post(), { ok: false, error: 'server' });
  assert.equal(failing.events.at(-1), 'release');
  assert.equal(failing.logs.length, 1);
  assert.doesNotMatch(failing.logs[0], /Anna|Noci/);
});

test('doGet never returns data', () => {
  const { context, post } = load();
  post();
  assert.deepEqual(JSON.parse(context.doGet({}).text), { ok: false, error: 'invalid' });
});

test('preparaFoglio creates the empty sheet once', () => {
  const { context, sheets, data } = load();
  context.preparaFoglio();
  context.preparaFoglio();
  assert.deepEqual(sheets.get('Conferme').rows, [HEADERS]);
  assert.equal(data().length, 0);
});

test('the manifest asks only for the current spreadsheet', () => {
  const manifest = JSON.parse(read('appsscript.json'));
  assert.deepEqual(manifest.oauthScopes, ['https://www.googleapis.com/auth/spreadsheets.currentonly']);
  assert.equal(manifest.timeZone, 'Europe/Rome');
  assert.equal(manifest.runtimeVersion, 'V8');
  assert.deepEqual(manifest.webapp, { executeAs: 'USER_DEPLOYING', access: 'ANYONE_ANONYMOUS' });
});
