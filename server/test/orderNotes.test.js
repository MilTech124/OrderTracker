// Uwagi do zamówień dokładane do przystanków trasy (wydruk dla kierowcy) — bez bazy danych.
process.env.JWT_SECRET = 'test';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const routes = require('../routes/plannedRoutes.routes');
const { attachOrderNotes } = routes.__test;

const oid = () => new mongoose.Types.ObjectId();

test('attachOrderNotes: dokłada uwagi z zamówienia do przystanku o tym samym orderId', () => {
  const a = oid();
  const b = oid();
  const stops = [{ orderId: a, title: 'A' }, { orderId: b, title: 'B' }];
  const out = attachOrderNotes(stops, [{ _id: b, details: 'Kod do bramy 1234' }, { _id: a, details: 'Po 15:00' }]);
  assert.equal(out[0].notes, 'Po 15:00');
  assert.equal(out[1].notes, 'Kod do bramy 1234');
  assert.equal(out[0].title, 'A');
});

test('attachOrderNotes: brak zamówienia, brak orderId lub puste uwagi dają pusty tekst', () => {
  const a = oid();
  const out = attachOrderNotes(
    [{ orderId: a }, { orderId: oid() }, { orderId: null }],
    [{ _id: a, details: '   ' }],
  );
  assert.deepEqual(out.map((s) => s.notes), ['', '', '']);
});

test('attachOrderNotes: nie mutuje wejściowych przystanków', () => {
  const a = oid();
  const stops = [{ orderId: a }];
  attachOrderNotes(stops, [{ _id: a, details: 'x' }]);
  assert.equal('notes' in stops[0], false);
});
