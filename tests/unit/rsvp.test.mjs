import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_PEOPLE, validate, buildPayload, send, initRsvp } from '../../site/js/rsvp.js';

const ENDPOINT = 'https://script.google.com/macros/s/TEST/exec';
const form = (over = {}) => ({
  name: 'Anna Rossi', attending: true, people: 2, notes: 'Noci', website: '', ...over,
});
const response = (body, ok = true) => ({
  ok,
  json: async () => {
    if (typeof body === 'string') return JSON.parse(body);
    return body;
  },
});

// ---------- pure functions ----------

test('MAX_PEOPLE is 8', () => assert.equal(MAX_PEOPLE, 8));

test('validate rejects an empty or blank name (9)', () => {
  for (const name of ['', '   ', '\t\n ', undefined]) {
    assert.deepEqual(validate({ name }), { ok: false, nameError: true });
  }
});

test('validate accepts 1..80 characters after compacting spaces (10)', () => {
  assert.deepEqual(validate({ name: 'A' }), { ok: true, nameError: false });
  assert.equal(validate({ name: `  ${'a'.repeat(80)}  ` }).ok, true);
  assert.equal(validate({ name: `${'a'.repeat(40)}     ${'b'.repeat(39)}` }).ok, true);
  assert.equal(validate({ name: 'a'.repeat(81) }).ok, false);
});

test('buildPayload builds the contract payload and cleans the name', () => {
  assert.deepEqual(buildPayload(form({ name: '  Anna \t  Rossi ', notes: ' Noci ' }), 'id-12345678'), {
    v: 1, id: 'id-12345678', name: 'Anna Rossi', attending: true, people: 2, notes: 'Noci', website: '',
  });
});

test('buildPayload sends 0 people and empty notes when not attending (8)', () => {
  const p = buildPayload(form({ attending: false, people: 4, notes: 'Noci' }), 'x');
  assert.equal(p.attending, false);
  assert.equal(p.people, 0);
  assert.equal(p.notes, '');
});

test('buildPayload keeps people, name and notes within limits (10)', () => {
  assert.equal(buildPayload(form({ people: 0 }), 'x').people, 1);
  assert.equal(buildPayload(form({ people: 99 }), 'x').people, 8);
  assert.equal(buildPayload(form({ people: undefined }), 'x').people, 1);
  assert.equal(buildPayload(form({ people: '3' }), 'x').people, 3);
  assert.equal(buildPayload(form({ name: 'a'.repeat(200) }), 'x').name.length, 80);
  assert.equal(buildPayload(form({ notes: 'n'.repeat(900) }), 'x').notes.length, 500);
});

test('buildPayload tolerates missing optional fields and passes the trap through (15)', () => {
  const p = buildPayload({ name: 'A', attending: true, people: 1 }, 'x');
  assert.equal(p.notes, '');
  assert.equal(p.website, '');
  assert.equal(buildPayload(form({ website: 'http://spam' }), 'x').website, 'http://spam');
});

// ---------- send ----------

test('send posts a simple text/plain request with a JSON body, following redirects', async () => {
  const calls = [];
  const payload = buildPayload(form(), 'id-12345678');
  await send(ENDPOINT, payload, {
    fetchImpl: async (url, init) => { calls.push([url, init]); return response({ ok: true }); },
  });
  assert.equal(calls.length, 1);
  const [url, init] = calls[0];
  assert.equal(url, ENDPOINT);
  assert.equal(init.method, 'POST');
  assert.deepEqual(init.headers, { 'Content-Type': 'text/plain;charset=utf-8' });
  assert.equal(init.redirect, 'follow');
  assert.deepEqual(JSON.parse(init.body), payload);
});

test('send throws on every failure (11)', async () => {
  const cases = {
    'http error': async () => response({ ok: true }, false),
    'server says invalid': async () => response({ ok: false, error: 'invalid' }),
    'server says full': async () => response({ ok: false, error: 'full' }),
    'truthy but not true': async () => response({ ok: 'true' }),
    'null body': async () => response(null),
    'not JSON': async () => response('<html>Errore</html>'),
    'network down': async () => { throw new TypeError('Failed to fetch'); },
  };
  for (const [label, fetchImpl] of Object.entries(cases)) {
    await assert.rejects(send(ENDPOINT, {}, { fetchImpl }), Error, `case: ${label}`);
  }
});

test('send times out, even when fetch ignores the abort signal (11)', async () => {
  let signal;
  await assert.rejects(
    send(ENDPOINT, {}, { timeoutMs: 10, fetchImpl: (url, init) => { signal = init.signal; return new Promise(() => {}); } }),
    /timeout/,
  );
  assert.equal(signal.aborted, true);
});

test('send times out when the body never arrives (11)', async () => {
  await assert.rejects(
    send(ENDPOINT, {}, { timeoutMs: 10, fetchImpl: async () => ({ ok: true, json: () => new Promise(() => {}) }) }),
    /timeout/,
  );
});

test('send refuses an empty endpoint without calling fetch (14)', async () => {
  let called = false;
  await assert.rejects(send('', {}, { fetchImpl: async () => { called = true; return response({ ok: true }); } }));
  assert.equal(called, false);
});

// ---------- DOM wiring, against a minimal fake document ----------

function element(over = {}) {
  const listeners = {};
  const classes = new Set();
  const attrs = {};
  return {
    value: '', textContent: '', hidden: false, disabled: false, checked: false, scrollTop: 0, focused: 0,
    classList: {
      toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)),
      contains: (c) => classes.has(c),
    },
    setAttribute: (k, v) => { attrs[k] = String(v); },
    getAttribute: (k) => (k in attrs ? attrs[k] : null),
    addEventListener: (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); },
    focus() { this.focused += 1; },
    fire(type) {
      const event = { preventDefault() {} };
      return Promise.all((listeners[type] || []).map((fn) => fn(event)));
    },
    ...over,
  };
}

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; delete globalThis.document; });

function mount({ endpoint = ENDPOINT, replies = [] } = {}) {
  const ids = ['s-conferma', 'rsvp', 'nome', 'err-nome', 'att-si', 'att-no', 'only-yes', 'minus', 'count', 'plus',
    'note', 'website', 'send', 'err-send', 'done', 'done-title', 'done-text', 'edit', 'send-status', 'count-status'];
  const el = Object.fromEntries(ids.map((id) => [id, element()]));
  el['att-si'].checked = true;
  el['err-nome'].hidden = true;
  el['err-send'].hidden = true;
  el.done.hidden = true;
  el.send.textContent = 'Invia la risposta';
  el.send.disabled = true; // as shipped in the HTML
  globalThis.document = { getElementById: (id) => el[id] || null };

  const requests = [];
  globalThis.fetch = async (url, init) => {
    requests.push(JSON.parse(init.body));
    const next = replies.length ? replies.shift() : { ok: true };
    if (next instanceof Error) throw next;
    return response(await next);
  };
  const done = [];
  initRsvp({ endpoint, onDone: (attending) => done.push(attending) });
  const submit = () => el.rsvp.fire('submit');
  const answer = async (yes) => {
    el['att-si'].checked = yes;
    el['att-no'].checked = !yes;
    await el.rsvp.fire('change');
  };
  return { el, requests, done, submit, answer };
}

test('initRsvp limits people to 1..8 and disables the buttons (10)', async () => {
  const { el } = mount();
  assert.equal(el.send.disabled, false);
  assert.equal(el.minus.getAttribute('aria-disabled'), 'true');
  for (let i = 0; i < 12; i++) await el.plus.fire('click');
  assert.equal(el['count-status'].textContent, '8 persone');
  assert.equal(String(el.count.textContent), '8');
  assert.equal(el.plus.getAttribute('aria-disabled'), 'true');
  assert.equal(el.minus.getAttribute('aria-disabled'), 'false');
  for (let i = 0; i < 12; i++) await el.minus.fire('click');
  assert.equal(String(el.count.textContent), '1');
  assert.equal(el.nome.maxLength, 80);
  assert.equal(el.note.maxLength, 500);
});

test('initRsvp hides people and notes for "Non potremo" and sends 0 and empty (8)', async () => {
  const { el, requests, done, submit, answer } = mount();
  el.nome.value = 'Anna Rossi';
  el.note.value = 'Noci';
  await answer(false);
  assert.equal(el['only-yes'].classList.contains('closed'), true);
  await submit();
  assert.equal(requests[0].people, 0);
  assert.equal(requests[0].notes, '');
  assert.equal(el['done-title'].textContent, 'Ci mancherete');
  assert.equal(el['done-text'].textContent, 'Grazie per averci avvisati. Vi penseremo con affetto.');
  assert.deepEqual(done, [false]);
});

test('initRsvp blocks a blank name with message and focus, no request (9)', async () => {
  const { el, requests, done, submit } = mount();
  el.nome.value = '   ';
  await submit();
  assert.equal(el['err-nome'].hidden, false);
  assert.equal(el['err-nome'].textContent, 'Inserite nome e cognome.');
  assert.equal(el.nome.getAttribute('aria-invalid'), 'true');
  assert.equal(el.nome.focused, 1);
  assert.equal(requests.length, 0);
  assert.deepEqual(done, []);
});

test('initRsvp shows the thank-you only after the save is confirmed, one request per double tap (12)', async () => {
  let release;
  const { el, requests, done, submit } = mount({ replies: [new Promise((r) => { release = r; })] });
  el.nome.value = 'Anna Rossi';
  const first = submit();
  const second = submit();
  assert.equal(el.send.getAttribute('aria-disabled'), 'true');
  assert.equal(el.send.textContent, 'Invio in corso…');
  assert.equal(el['send-status'].textContent, 'Invio in corso…');
  assert.equal(el.done.hidden, true);
  assert.deepEqual(done, []);
  el['s-conferma'].scrollTop = 300;
  release({ ok: true });
  await Promise.all([first, second]);
  assert.equal(requests.length, 1);
  assert.equal(el.send.getAttribute('aria-disabled'), 'false');
  assert.equal(el['send-status'].textContent, '');
  assert.equal(el.send.textContent, 'Invia la risposta');
  assert.equal(el.rsvp.hidden, true);
  assert.equal(el.done.hidden, false);
  assert.equal(el['s-conferma'].scrollTop, 0);
  assert.equal(el['done-title'].focused, 1);
  assert.equal(el['done-title'].textContent, 'Grazie di cuore');
  assert.equal(el['done-text'].textContent, 'Non vediamo l’ora di festeggiare con voi.');
  assert.deepEqual(done, [true]);
});

test('initRsvp keeps the data after a failure and allows a retry (11)', async () => {
  const { el, requests, done, submit } = mount({ replies: [new Error('offline'), { ok: false, error: 'server' }] });
  el.nome.value = 'Anna Rossi';
  el.note.value = 'Noci';
  for (let i = 0; i < 2; i++) {
    await submit();
    assert.equal(el['err-send'].hidden, false);
    assert.equal(el['err-send'].textContent,
      'Non siamo riusciti a inviare la risposta. Controllate la connessione e riprovate.');
    assert.equal(el.send.getAttribute('aria-disabled'), 'false');
    assert.equal(el.done.hidden, true);
    assert.equal(el.nome.value, 'Anna Rossi');
    assert.equal(el.note.value, 'Noci');
  }
  await submit();
  assert.equal(el['err-send'].hidden, true);
  assert.equal(el.done.hidden, false);
  assert.equal(requests.length, 3);
  assert.deepEqual(done, [true]);
});

test('initRsvp reuses the same id after "Modifica la risposta" (13)', async () => {
  const { el, requests, submit, answer } = mount();
  el.nome.value = 'Anna Rossi';
  await submit();
  await el.edit.fire('click');
  assert.equal(el.done.hidden, true);
  assert.equal(el.rsvp.hidden, false);
  await answer(false);
  await submit();
  assert.equal(requests.length, 2);
  assert.equal(requests[0].id, requests[1].id);
  assert.match(requests[0].id, /^[A-Za-z0-9][A-Za-z0-9-]{7,63}$/);
});

test('initRsvp builds an id without crypto.randomUUID, different on each page load (13)', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  const ids = [];
  try {
    for (const fake of [{ getRandomValues: (a) => original.get.call(globalThis).getRandomValues(a) }, undefined]) {
      Object.defineProperty(globalThis, 'crypto', { configurable: true, value: fake });
      for (let load = 0; load < 2; load++) {
        const { el, requests, submit } = mount();
        el.nome.value = 'Anna';
        await submit();
        ids.push(requests[0].id);
      }
    }
  } finally {
    Object.defineProperty(globalThis, 'crypto', original);
  }
  assert.equal(new Set(ids).size, 4);
  for (const id of ids) assert.match(id, /^r-[A-Za-z0-9-]{6,62}$/);
});

test('initRsvp with no endpoint warns and never fakes success (14)', async () => {
  const { el, requests, done, submit } = mount({ endpoint: '' });
  el.nome.value = 'Anna Rossi';
  await submit();
  assert.equal(el['err-send'].hidden, false);
  assert.equal(el['err-send'].textContent, 'Le conferme online non sono ancora attive. Riprovate tra qualche giorno.');
  assert.equal(el.done.hidden, true);
  assert.equal(requests.length, 0);
  assert.deepEqual(done, []);
});
