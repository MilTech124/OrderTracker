// Start trasy z panelu dyspozytora: kierowca nie może mieć dwóch tras w realizacji. Bez bazy — model trasy jest atrapą.
process.env.JWT_SECRET = 'test';

const test = require('node:test');
const assert = require('node:assert/strict');

let model;
const ID = '64b000000000000000000001';
require('../lib/getRouteModel').getRouteModel = async () => model;
const router = require('../routes/plannedRoutes.routes');

const handler = router.stack.find((l) => l.route?.path === '/:id/status').route.stack.at(-1).handle;

async function startRoute({ driverId, busy }) {
  const calls = { exists: [], updated: false };
  model = {
    findById: async () => ({ _id: ID, status: 'zaplanowana', driverId }),
    exists: async (filter) => { calls.exists.push(filter); return busy ? { _id: 'r2' } : null; },
    findOneAndUpdate: async () => { calls.updated = true; return null; }, // null kończy obsługę na 409 „status się zmienił”
  };
  const res = {
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; return this; },
  };
  let error;
  await handler({ params: { id: ID }, body: { status: 'w_realizacji' }, user: {} }, res, (e) => { error = e; });
  return { calls, res, error };
}

test('zajęty kierowca: 409 i status trasy bez zmian', async () => {
  const { calls, res, error } = await startRoute({ driverId: 'd1', busy: true });
  assert.equal(error, undefined);
  assert.equal(res.code, 409);
  assert.match(res.body.error, /inną trasę w realizacji/);
  assert.equal(calls.updated, false);
  assert.deepEqual(calls.exists, [{ driverId: 'd1', status: 'w_realizacji', _id: { $ne: ID } }]);
});

test('wolny kierowca i trasa bez kierowcy przechodzą do zmiany statusu', async () => {
  const free = await startRoute({ driverId: 'd1', busy: false });
  assert.equal(free.calls.updated, true);
  const noDriver = await startRoute({ driverId: null, busy: true });
  assert.equal(noDriver.calls.updated, true);
  assert.equal(noDriver.calls.exists.length, 0);
});
