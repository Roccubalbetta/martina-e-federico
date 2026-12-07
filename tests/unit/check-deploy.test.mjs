import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { problems, validIban } from '../../tools/check-deploy.mjs';
import { groupIban } from '../../site/js/gift.js';

// a made-up account with a correct check number, assembled here so no IBAN sits in the repository
function fakeIban() {
  const bban = 'X' + '0'.repeat(10) + '000000000001';
  const digits = [...bban + 'IT00'].map(c => parseInt(c, 36)).join('');
  const check = String(98n - BigInt(digits) % 97n).padStart(2, '0');
  return 'IT' + check + bban;
}
const config = (holder, iban, endpoint) =>
  `window.SITE_CONFIG = ${JSON.stringify({ gift: { holder, iban }, rsvpEndpoint: endpoint })};`;
const endpoint = 'https://script.google.com/macros/s/' + 'a'.repeat(40) + '/exec';

test('checks the IBAN check digits', () => {
  assert.equal(validIban(fakeIban()), true);
  assert.equal(validIban(fakeIban().slice(0, -1) + '2'), false);
  assert.equal(validIban('IT123'), false);
});

test('a complete configuration passes', () => {
  assert.deepEqual(problems(config('Mario Rossi', fakeIban(), endpoint)), []);
});

test('the example file cannot be published', () => {
  const example = readFileSync(new URL('../../site/config.example.js', import.meta.url), 'utf8');
  assert.equal(problems(example).length, 3);
});

test('a missing sheet address blocks publishing unless allowed', () => {
  const source = config('Mario Rossi', fakeIban(), '');
  assert.equal(problems(source).length, 1);
  assert.deepEqual(problems(source, { allowNoRsvp: true }), []);
});

test('broken or empty configuration is reported, not thrown', () => {
  assert.equal(problems('window.SITE_CONFIG = {').length, 1);
  assert.ok(problems('').length >= 2);
});

test('groups an IBAN in fours, ignoring spaces and case', () => {
  assert.deepEqual(groupIban('it60 x054 2811101000000123456'), ['IT60', 'X054', '2811', '1010', '0000', '0123', '456']);
  assert.deepEqual(groupIban(undefined), []);
});
