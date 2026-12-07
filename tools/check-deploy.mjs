// Refuses to publish without the real configuration.
// --allow-no-rsvp   publish before the Google Sheet is connected (the form says so)
import { existsSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';

const ENDPOINT = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,}\/exec$/;
const EXAMPLE_IBAN = 'IT60X0542811101000000123456';

export function validIban(value) {
  const iban = String(value || '').replace(/\s+/g, '').toUpperCase();
  if (!/^IT\d{2}[A-Z]\d{10}[0-9A-Z]{12}$/.test(iban)) return false;
  const digits = [...iban.slice(4) + iban.slice(0, 4)].map(c => parseInt(c, 36)).join('');
  let rest = 0;
  for (const d of digits) rest = (rest * 10 + Number(d)) % 97;
  return rest === 1;
}

export function problems(source, { allowNoRsvp = false } = {}) {
  const sandbox = { window: {} };
  try {
    runInNewContext(source, sandbox, { timeout: 1000 });
  } catch (error) {
    return ['config.js non è leggibile: ' + error.message];
  }
  const config = sandbox.window.SITE_CONFIG || {};
  const gift = config.gift || {};
  const found = [];
  if (!gift.holder || gift.holder === 'Nome Cognome') found.push('Manca l’intestatario del conto.');
  if (!validIban(gift.iban)) found.push('L’IBAN non è valido.');
  else if (gift.iban.replace(/\s+/g, '') === EXAMPLE_IBAN) found.push('L’IBAN è ancora quello d’esempio.');
  const endpoint = config.rsvpEndpoint || '';
  if (!endpoint) {
    if (!allowNoRsvp) found.push('Manca l’indirizzo del Foglio Google (oppure usa --allow-no-rsvp).');
  } else if (!ENDPOINT.test(endpoint) || endpoint.includes('ESEMPIO')) {
    found.push('L’indirizzo del Foglio Google non è un indirizzo /exec valido.');
  }
  return found;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = fileURLToPath(new URL('../site/config.js', import.meta.url));
  const found = existsSync(file)
    ? problems(readFileSync(file, 'utf8'), { allowNoRsvp: process.argv.includes('--allow-no-rsvp') })
    : ['Manca site/config.js (copia site/config.example.js e compilalo).'];
  for (const line of found) console.error('✗ ' + line);
  if (!found.length) console.log('✓ configurazione pronta per la pubblicazione');
  process.exit(found.length ? 1 : 0);
}
