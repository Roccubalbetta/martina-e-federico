import { test } from 'node:test';
import assert from 'node:assert/strict';
import { remaining, WEDDING, DAY_AFTER } from '../../site/js/countdown.js';

test('the wedding is 16 September 2027 at 10:30 in Lecce', () => {
  assert.equal(new Date(WEDDING).toISOString(), '2027-09-16T08:30:00.000Z');
});

test('splits the time left into days, hours, minutes and seconds', () => {
  const left = remaining(WEDDING - (1 * 86400 + 2 * 3600 + 3 * 60 + 4) * 1000);
  assert.deepEqual(left, { phase: 'before', d: 1, h: 2, m: 3, s: 4 });
});

test('one second before is still counting', () => {
  assert.deepEqual(remaining(WEDDING - 1000), { phase: 'before', d: 0, h: 0, m: 0, s: 1 });
});

test('the wedding day, from the ceremony to midnight in Italy', () => {
  assert.equal(remaining(WEDDING).phase, 'today');
  assert.equal(remaining(DAY_AFTER - 1).phase, 'today');
});

test('after the wedding day nothing goes negative', () => {
  assert.deepEqual(remaining(DAY_AFTER + 86400000), { phase: 'after', d: 0, h: 0, m: 0, s: 0 });
});
