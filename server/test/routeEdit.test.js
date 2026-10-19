const test = require('node:test');
const assert = require('node:assert/strict');
const { carryStopProgress, addedOrderIds } = require('../lib/routeEdit');

const done = new Date('2026-10-07T09:00:00Z');
const arrived = new Date('2026-10-07T08:50:00Z');

test('usunięcie przystanku zachowuje odhaczenia pozostałych (wcześniej PUT kasował wszystkie completedAt)', () => {
  const previous = [
    { orderId: 'a', completedAt: done, arrivedAt: arrived },
    { orderId: 'b', completedAt: null, arrivedAt: arrived },
    { orderId: 'c', completedAt: null, arrivedAt: null },
  ];
  const snapshot = [{ orderId: 'a' }, { orderId: 'c' }];
  carryStopProgress(previous, snapshot);
  assert.equal(snapshot[0].completedAt, done);
  assert.equal(snapshot[0].arrivedAt, arrived);
  assert.equal(snapshot[1].completedAt, null);
});

test('zmiana kolejności przenosi postęp razem z przystankiem', () => {
  const previous = [{ orderId: 'a', completedAt: done }, { orderId: 'b', completedAt: null }];
  const snapshot = [{ orderId: 'b' }, { orderId: 'a' }];
  carryStopProgress(previous, snapshot);
  assert.equal(snapshot[0].completedAt, null);
  assert.equal(snapshot[1].completedAt, done);
});

test('nowy przystanek startuje bez postępu, ObjectId i napisy są porównywane po wartości', () => {
  const idObj = { toString: () => 'x1' };
  const previous = [{ orderId: idObj, completedAt: done }];
  const snapshot = [{ orderId: 'x1' }, { orderId: 'new' }];
  carryStopProgress(previous, snapshot);
  assert.equal(snapshot[0].completedAt, done);
  assert.equal(snapshot[1].completedAt, undefined);
});

test('duplikaty tego samego zamówienia dostają postęp po kolei, a brak orderId jest pomijany', () => {
  const previous = [{ orderId: 'a', completedAt: done }, { orderId: 'a', completedAt: null }];
  const snapshot = [{ orderId: 'a' }, { orderId: 'a' }, { title: 'bez zamówienia' }];
  carryStopProgress(previous, snapshot);
  assert.equal(snapshot[0].completedAt, done);
  assert.equal(snapshot[1].completedAt, null);
  assert.equal(snapshot[2].completedAt, undefined);
  assert.deepEqual(carryStopProgress(undefined, [{ orderId: 'q' }]), [{ orderId: 'q' }]);
});

test('addedOrderIds zwraca tylko zamówienia, których nie było wcześniej w trasie', () => {
  const previous = [{ orderId: 'a' }, { orderId: 'b' }];
  const snapshot = [{ orderId: 'b' }, { orderId: 'n1' }, { orderId: 'a' }, { orderId: 'n2' }, {}];
  assert.deepEqual(addedOrderIds(previous, snapshot), ['n1', 'n2']);
  assert.deepEqual(addedOrderIds(undefined, [{ orderId: 'z' }]), ['z']);
});
