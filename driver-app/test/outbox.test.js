import test from 'node:test';
import assert from 'node:assert/strict';
import { createOutbox, effectiveDone } from '../src/routes/outbox.js';
import { createMemoryOutboxStore } from '../src/storage/memoryStores.js';

const err = (status) => Object.assign(new Error(`HTTP ${status}`), { status });

// Atrapa serwera: stan odhaczeń + przełącznik jak PATCH …/complete. Można wymusić utratę odpowiedzi.
function fakeServer(n = 3, { status = 'w_realizacji' } = {}) {
  const done = Array.from({ length: n }, () => false);
  const calls = { toggle: [], fetch: 0 };
  const behavior = { fail: null, loseResponse: false };
  const stops = () => done.map((d) => ({ completedAt: d ? 'T' : null, arrivedAt: null }));
  return {
    done, calls, behavior,
    api: {
      async fetchRoute() {
        calls.fetch += 1;
        if (behavior.fail && behavior.fail.onFetch) throw behavior.fail.err;
        return { status, stops: stops() };
      },
      async toggleStopComplete(routeId, i) {
        calls.toggle.push(i);
        if (behavior.fail && !behavior.fail.onFetch) throw behavior.fail.err;
        done[i] = !done[i];
        if (behavior.loseResponse) { behavior.loseResponse = false; throw err(null); }
        return { ok: true, stopIndex: i, stops: stops() };
      },
    },
  };
}

function setup(n) {
  const server = fakeServer(n);
  const store = createMemoryOutboxStore();
  const outbox = createOutbox({ store, api: server.api });
  outbox.observeServer('r1', server.api && Array.from({ length: n }, () => ({ completedAt: null })));
  return { server, store, outbox };
}

test('online: jedna decyzja = jedno przełączenie, bez dodatkowego GET', async () => {
  const { server, outbox } = setup(3);
  await outbox.setDesired('r1', 1, true);
  const res = await outbox.flush('r1');
  assert.deepEqual(server.done, [false, true, false]);
  assert.equal(res.sent, 1);
  assert.equal(res.remaining, 0);
  assert.equal(server.calls.fetch, 0);
});

test('brak sieci: wpis zostaje, po powrocie jest wysłany; kolejność decyzji zachowana', async () => {
  const { server, outbox } = setup(3);
  server.behavior.fail = { err: err(null) };
  await outbox.setDesired('r1', 0, true);
  await outbox.setDesired('r1', 2, true);
  let res = await outbox.flush('r1');
  assert.equal(res.offline, true);
  assert.equal(res.remaining, 2);

  server.behavior.fail = null;
  res = await outbox.flush('r1');
  assert.equal(res.remaining, 0);
  assert.deepEqual(server.done, [true, false, true]);
  assert.deepEqual(server.calls.toggle.slice(-2), [0, 2], 'w kolejności decyzji');
});

test('utracona odpowiedź: ponowienie NIE odklikuje przystanku (świeży GET przed PATCH)', async () => {
  const { server, outbox } = setup(2);
  server.behavior.loseResponse = true; // żądanie dochodzi, odpowiedź ginie
  await outbox.setDesired('r1', 0, true);
  let res = await outbox.flush('r1');
  assert.equal(res.offline, true);
  assert.equal(server.done[0], true, 'serwer już odhaczył');

  res = await outbox.flush('r1');
  assert.equal(server.done[0], true, 'ponowienie nie cofnęło odhaczenia');
  assert.equal(res.remaining, 0);
  assert.equal(server.calls.fetch, 1);
  assert.equal(server.calls.toggle.length, 1, 'drugi PATCH nie był potrzebny');
});

test('zmiana decyzji offline: odhacz → cofnij daje zero żądań (stan docelowy równa się stanowi serwera)', async () => {
  const { server, outbox } = setup(2);
  await outbox.setDesired('r1', 0, true);
  await outbox.setDesired('r1', 0, false);
  assert.equal((await outbox.pending('r1')).length, 1, 'jeden wpis na przystanek');
  const res = await outbox.flush('r1');
  assert.equal(server.calls.toggle.length, 0);
  assert.equal(res.remaining, 0);
});

test('409/404: trasa zamknięta — wpisy trasy znikają, wynik closed', async () => {
  const { server, outbox } = setup(2);
  server.behavior.fail = { err: err(409) };
  await outbox.setDesired('r1', 0, true);
  const res = await outbox.flush('r1');
  assert.equal(res.closed, true);
  assert.equal(res.remaining, 0);
});

test('401: wpisy zostają, wynik auth', async () => {
  const { server, outbox } = setup(2);
  server.behavior.fail = { err: err(401) };
  await outbox.setDesired('r1', 0, true);
  const res = await outbox.flush('r1');
  assert.equal(res.auth, true);
  assert.equal(res.remaining, 1);
});

test('po restarcie aplikacji (nieznany stan serwera) najpierw pobiera trasę; zamknięta trasa czyści wpisy', async () => {
  const server = fakeServer(2, { status: 'zakonczona' });
  const store = createMemoryOutboxStore();
  const outbox = createOutbox({ store, api: server.api }); // bez observeServer
  await outbox.setDesired('r1', 0, true);
  const res = await outbox.flush('r1');
  assert.equal(server.calls.fetch, 1);
  assert.equal(res.closed, true);
  assert.equal(res.remaining, 0);
  assert.equal(server.calls.toggle.length, 0);
});

test('400 przy przełączaniu: wpis porzucony, reszta jedzie dalej', async () => {
  const { server, outbox } = setup(3);
  const real = server.api.toggleStopComplete;
  server.api.toggleStopComplete = async (r, i) => { if (i === 0) throw err(400); return real(r, i); };
  await outbox.setDesired('r1', 0, true);
  await outbox.setDesired('r1', 1, true);
  const res = await outbox.flush('r1');
  assert.equal(res.remaining, 0);
  assert.equal(res.sent, 1);
  assert.deepEqual(server.done, [false, true, false]);
});

test('effectiveDone: stan serwera z nałożonymi niewysłanymi decyzjami', () => {
  const stops = [{ completedAt: 'T' }, { completedAt: null }, { completedAt: null }];
  const pending = [{ stopIndex: 0, desiredDone: false }, { stopIndex: 2, desiredDone: true }, { stopIndex: 9, desiredDone: true }];
  assert.deepEqual(effectiveDone(stops, pending), [false, false, true]);
  assert.deepEqual(effectiveDone(stops, []), [true, false, false]);
});

test('subscribe: inny ekran dowiaduje się o odhaczeniu i o wyniku wysyłki', async () => {
  const box = createOutbox({
    store: createMemoryOutboxStore(),
    api: {
      fetchRoute: async () => ({ status: 'w_realizacji', stops: [{}] }),
      toggleStopComplete: async () => ({ stops: [{ completedAt: 'x' }] }),
    },
  });
  const events = [];
  const off = box.subscribe((routeId, result) => events.push([routeId, result?.stops?.[0]?.completedAt ?? null]));
  await box.setDesired('r', 0, true);
  await box.flush('r');
  assert.deepEqual(events, [['r', null], ['r', 'x']]);
  off();
  await box.setDesired('r', 0, false);
  assert.equal(events.length, 2);
});
