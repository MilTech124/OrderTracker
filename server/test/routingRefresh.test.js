const test = require('node:test');
const assert = require('node:assert/strict');
const { shouldRefreshRouting } = require('../lib/routingRefresh');

const NOW = Date.parse('2026-10-07T10:00:00Z');
const ago = (s) => new Date(NOW - s * 1000);
const here = { lat: 52.2, lng: 21.0 };
const near = { lat: 52.2005, lng: 21.0 }; // ~55 m
const far = { lat: 52.21, lng: 21.0 }; // ~1,1 km

test('brak poprzedniego wyliczenia = odśwież', () => {
  assert.equal(shouldRefreshRouting({ lastRoutingAt: null, location: here, now: NOW }), true);
});
test('mniej niż minuta = nie odświeżaj, nawet po ruchu', () => {
  assert.equal(shouldRefreshRouting({ lastRoutingAt: ago(30), lastRoutingFrom: here, location: far, now: NOW }), false);
});
test('po minucie: ruch ≥300 m = odśwież, postój = nie', () => {
  assert.equal(shouldRefreshRouting({ lastRoutingAt: ago(90), lastRoutingFrom: here, location: far, now: NOW }), true);
  assert.equal(shouldRefreshRouting({ lastRoutingAt: ago(90), lastRoutingFrom: here, location: near, now: NOW }), false);
});
test('postój też odświeża po 3 minutach; brak punktu odniesienia = odśwież', () => {
  assert.equal(shouldRefreshRouting({ lastRoutingAt: ago(200), lastRoutingFrom: here, location: near, now: NOW }), true);
  assert.equal(shouldRefreshRouting({ lastRoutingAt: ago(90), lastRoutingFrom: null, location: near, now: NOW }), true);
});
