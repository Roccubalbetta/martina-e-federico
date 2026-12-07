// Conferme: validazione, invio al Foglio Google e collegamento del modulo.
// Contratto in docs/product/spec.md. Nessun accesso al DOM al momento dell'import.

export const MAX_PEOPLE = 8;
const MAX_NAME = 80;
const MAX_NOTES = 500;

const COPY = {
  nameError: 'Inserite nome e cognome.',
  sending: 'Invio in corso…',
  sendError: 'Non siamo riusciti a inviare la risposta. Controllate la connessione e riprovate.',
  inactive: 'Le conferme online non sono ancora attive. Riprovate tra qualche giorno.',
  yes: { title: 'Grazie di cuore', text: 'Non vediamo l’ora di festeggiare con voi.' },
  no: { title: 'Ci mancherete', text: 'Grazie per averci avvisati. Vi penseremo con affetto.' },
};

const cleanName = (name) => String(name || '').replace(/\s+/g, ' ').trim();

// Taglia senza lasciare mezza emoji in coda.
const clip = (text, max) => text.slice(0, max).replace(/[\uD800-\uDBFF]$/, '').trim();

export function validate({ name }) {
  const length = cleanName(name).length;
  const ok = length > 0 && length <= MAX_NAME;
  return { ok, nameError: !ok };
}

export function buildPayload({ name, attending, people, notes, website }, id) {
  const yes = Boolean(attending);
  const count = Math.min(MAX_PEOPLE, Math.max(1, Math.trunc(Number(people)) || 1));
  return {
    v: 1,
    id,
    name: clip(cleanName(name), MAX_NAME),
    attending: yes,
    people: yes ? count : 0,
    notes: yes ? clip(String(notes || '').trim(), MAX_NOTES) : '',
    website: String(website || ''),
  };
}

export async function send(endpoint, payload, { fetchImpl = fetch, timeoutMs = 15000 } = {}) {
  if (!endpoint) throw new Error('no endpoint');
  const controller = new AbortController();
  let timer;
  const timeout = new Promise((resolve, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error('timeout'));
    }, timeoutMs);
  });
  const request = async () => {
    // text/plain tiene la richiesta "semplice": Apps Script non risponde al preflight.
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow',
      credentials: 'omit',
      signal: controller.signal,
    });
    if (!response.ok) throw new Error('http error');
    const result = await response.json();
    if (!result || result.ok !== true) throw new Error((result && result.error) || 'bad response');
  };
  try {
    await Promise.race([request(), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

// Un id per caricamento di pagina. Il prefisso "r-" impedisce al foglio di leggerlo come numero.
function makeId() {
  const source = globalThis.crypto;
  if (source && source.randomUUID) return 'r-' + source.randomUUID();
  const bytes = new Uint8Array(16);
  if (source && source.getRandomValues) source.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  return 'r-' + Array.from(bytes, (b) => (b + 256).toString(16).slice(1)).join('');
}

export function initRsvp({ endpoint, onDone }) {
  const $ = (id) => document.getElementById(id);
  const form = $('rsvp');
  const nameInput = $('nome');
  const notesInput = $('note');
  const sendButton = $('send');
  const nameError = $('err-nome');
  const sendError = $('err-send');
  const done = $('done');
  const sendStatus = $('send-status');
  const id = makeId();
  let people = 1;
  let busy = false;

  const toTop = () => { $('s-conferma').scrollTop = 0; };

  const setPeople = (n) => {
    people = Math.min(MAX_PEOPLE, Math.max(1, n));
    $('count').textContent = String(people);
    // aria-disabled e non disabled: il pulsante premuto non perde il fuoco.
    $('minus').setAttribute('aria-disabled', people <= 1);
    $('plus').setAttribute('aria-disabled', people >= MAX_PEOPLE);
  };

  const step = (delta) => {
    setPeople(people + delta);
    $('count-status').textContent = people === 1 ? '1 persona' : `${people} persone`;
  };

  const syncAttendance = () => {
    $('only-yes').classList.toggle('closed', $('att-no').checked);
  };

  const showSendError = (text) => {
    sendError.textContent = text;
    sendError.hidden = false;
    // Il messaggio non deve restare dietro la barra in basso.
    if (sendError.scrollIntoView) sendError.scrollIntoView({ block: 'center' });
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;

    const invalid = validate({ name: nameInput.value }).nameError;
    nameError.textContent = COPY.nameError;
    nameError.hidden = !invalid;
    nameInput.setAttribute('aria-invalid', invalid);
    sendError.hidden = true;
    if (invalid) {
      nameInput.focus();
      return;
    }
    if (!endpoint) {
      showSendError(COPY.inactive);
      return;
    }

    const payload = buildPayload({
      name: nameInput.value,
      attending: !$('att-no').checked,
      people,
      notes: notesInput.value,
      website: $('website').value,
    }, id);

    const label = sendButton.textContent;
    busy = true;
    sendButton.setAttribute('aria-disabled', true);
    sendButton.textContent = COPY.sending;
    sendStatus.textContent = COPY.sending;
    try {
      await send(endpoint, payload);
    } catch (error) {
      showSendError(COPY.sendError);
      return;
    } finally {
      busy = false;
      sendButton.setAttribute('aria-disabled', false);
      sendButton.textContent = label;
      sendStatus.textContent = '';
    }

    const copy = payload.attending ? COPY.yes : COPY.no;
    $('done-title').textContent = copy.title;
    $('done-text').textContent = copy.text;
    form.hidden = true;
    done.hidden = false;
    toTop();
    $('done-title').focus({ preventScroll: true });
    if (onDone) onDone(payload.attending);
  };

  nameInput.maxLength = MAX_NAME;
  notesInput.maxLength = MAX_NOTES;
  setPeople(1);
  syncAttendance();

  $('minus').addEventListener('click', () => step(-1));
  $('plus').addEventListener('click', () => step(1));
  form.addEventListener('change', syncAttendance);
  form.addEventListener('submit', submit);
  // Nell'HTML il pulsante è spento: senza questo script il modulo non deve partire.
  sendButton.disabled = false;
  $('edit').addEventListener('click', () => {
    done.hidden = true;
    form.hidden = false;
    toTop();
    // Il fuoco non va sul nome: aprirebbe la tastiera del telefono.
    $($('att-no').checked ? 'att-no' : 'att-si').focus({ preventScroll: true });
  });
}
