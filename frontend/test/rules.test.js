import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bookState, canCancel, toQuery } from '../src/rules.js';
const now = new Date('2030-01-01');
const future = '2030-02-01', past = '2029-01-01';

test('book button reflects seats and start time', () => {
  assert.equal(bookState({ seats: 2, startsAt: future }, now), 'open');
  assert.equal(bookState({ seats: 0, startsAt: future }, now), 'sold out');
  assert.equal(bookState({ seats: 2, startsAt: past }, now), 'started');
});
test('only confirmed, not yet started bookings can be cancelled', () => {
  assert.equal(canCancel({ status: 'confirmed', startsAt: future }, now), true);
  assert.equal(canCancel({ status: 'cancelled', startsAt: future }, now), false);
  assert.equal(canCancel({ status: 'confirmed', startsAt: past }, now), false);
});
test('search query skips empty filters', () => {
  assert.equal(toQuery({ name: 'rock', venue: '' }), '?name=rock');
});
