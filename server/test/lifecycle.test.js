const test = require('node:test');
const assert = require('node:assert/strict');
const { canTransition, statusChangeSet, orderIdsOfStops } = require('../lib/routeLifecycle');
const { purgeOldTracking, purgeFilter, purgeUpdate, GPS_RETENTION_DAYS } = require('../lib/retention');

test('dozwolone przejścia statusów trasy (bez zmian względem poprzedniej wersji)', () => {
  assert.equal(canTransition('zaplanowana', 'w_realizacji'), true);
  assert.equal(canTransition('zaplanowana', 'anulowana'), true);
  assert.equal(canTransition('w_realizacji', 'zakonczona'), true);
  assert.equal(canTransition('w_realizacji', 'anulowana'), true);
  assert.equal(canTransition('zaplanowana', 'zakonczona'), false);
  assert.equal(canTransition('zakonczona', 'w_realizacji'), false);
  assert.equal(canTransition('anulowana', 'zaplanowana'), false);
  assert.equal(canTransition('cokolwiek', 'zakonczona'), false);
});

test('statusChangeSet: start ustawia startedAt, zakończenie i anulowanie — finishedAt', () => {
  const now = new Date('2026-10-07T10:00:00Z');
  assert.deepEqual(statusChangeSet('w_realizacji', now), { status: 'w_realizacji', startedAt: now });
  assert.deepEqual(statusChangeSet('zakonczona', now), { status: 'zakonczona', finishedAt: now });
  assert.deepEqual(statusChangeSet('anulowana', now), { status: 'anulowana', finishedAt: now });
  assert.deepEqual(statusChangeSet('zaplanowana', now), { status: 'zaplanowana' });
});

test('orderIdsOfStops pomija przystanki bez zamówienia', () => {
  assert.deepEqual(orderIdsOfStops([{ orderId: 'a' }, {}, { orderId: 'b' }]), ['a', 'b']);
  assert.deepEqual(orderIdsOfStops(undefined), []);
});

test('retencja: filtr obejmuje tylko zakończone/anulowane trasy starsze niż próg i zawierające dane GPS', () => {
  const cutoff = new Date('2026-09-01T00:00:00Z');
  const filter = purgeFilter(cutoff);
  assert.deepEqual(filter.status, { $in: ['zakonczona', 'anulowana'] });
  const text = JSON.stringify(filter);
  assert.ok(text.includes('finishedAt') && text.includes('updatedAt') && text.includes('track.0'));
  const update = purgeUpdate();
  assert.deepEqual(update.$set.track, []);
  assert.equal(update.$set.currentLocation.lat, null);
  assert.ok(!('plannedRouteCoordinates' in update.$set), 'plan trasy zostaje');
  assert.ok(!('distanceTraveledMeters' in update.$set), 'dystans przebyty zostaje');
});

test('retencja: czyszczenie działa najwyżej raz na godzinę na kolekcję, force je wymusza', async () => {
  const calls = [];
  const model = (name) => ({
    collection: { name },
    updateMany: async (filter, update, options) => { calls.push({ name, options }); return { modifiedCount: 3 }; },
  });
  const now = Date.now();
  assert.equal(await purgeOldTracking(model('routes_a'), { now }), 3);
  assert.equal(await purgeOldTracking(model('routes_a'), { now: now + 60_000 }), null);
  assert.equal(await purgeOldTracking(model('routes_b'), { now: now + 60_000 }), 3, 'inna kolekcja ma własny licznik');
  assert.equal(await purgeOldTracking(model('routes_a'), { now: now + 3_700_000 }), 3);
  assert.equal(await purgeOldTracking(model('routes_a'), { now: now + 3_701_000, force: true }), 3);
  assert.ok(calls.every((c) => c.options.timestamps === false), 'nie zmienia updatedAt');
  assert.equal(GPS_RETENTION_DAYS, 30);
});
