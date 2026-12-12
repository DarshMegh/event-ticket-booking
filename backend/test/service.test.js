import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createService } from '../src/service.js';

const NOW = new Date('2030-01-01T00:00:00Z');
const event = { code: 'E1', name: 'Rock Night', venue: 'Agra', category: 'concert',
  startsAt: '2030-02-01T18:00:00Z', price: 500, seats: 10 };
let s, user, other, id, clock;
beforeEach(() => {
  clock = NOW;
  s = createService(':memory:', () => clock);
  user = s.register('a@x.com', 'password1').id;
  other = s.register('b@x.com', 'password1').id;
  id = s.addEvent(event).id;
});
const seats = () => s.getEvent(id).seats;

test('registers, logs in, rejects duplicates and bad passwords', () => {
  assert.equal(s.login('a@x.com', 'password1').role, 'user');
  assert.throws(() => s.login('a@x.com', 'wrong'), { status: 401 });
  assert.throws(() => s.register('a@x.com', 'password1'), { status: 409 });
});
test('rejects duplicate event code on add and update', () => {
  assert.throws(() => s.addEvent(event), { status: 409 });
  const second = s.addEvent({ ...event, code: 'E2' });
  assert.throws(() => s.updateEvent(second.id, { code: 'E1' }), { status: 409 });
});
test('rejects invalid ticket counts without changing seats', () => {
  for (const n of [0, -1, 1.5, '2', 11])
    assert.throws(() => s.book(user, id, n), { status: 400 });
  assert.equal(seats(), 10);
});
test('booking stores total at current price and reduces seats', () => {
  const b = s.book(user, id, 2);
  s.updateEvent(id, { price: 900 });
  assert.equal(s.myBookings(user)[0].total, 1000);
  assert.equal(b.status, 'confirmed');
  assert.equal(seats(), 8);
});
test('cannot book a started event', () => {
  clock = new Date(event.startsAt);
  assert.throws(() => s.book(user, id, 1), { status: 400 });
});
test('only the owner cancels, once, before start', () => {
  const b = s.book(user, id, 3);
  assert.throws(() => s.cancel(other, b.id), { status: 403 });
  assert.equal(s.cancel(user, b.id).status, 'cancelled');
  assert.throws(() => s.cancel(user, b.id), { status: 400 });
  assert.equal(seats(), 10);
  const late = s.book(user, id, 1);
  clock = new Date(event.startsAt);
  assert.throws(() => s.cancel(user, late.id), { status: 400 });
});
test('adds seats and searches upcoming events', () => {
  assert.equal(s.addSeats(id, 5).seats, 15);
  assert.equal(s.search({ name: 'rock', maxPrice: '600' }).length, 1);
  assert.equal(s.search({ category: 'sports' }).length, 0);
  assert.equal(s.search({ to: '2030-02-01' }).length, 1);
});
