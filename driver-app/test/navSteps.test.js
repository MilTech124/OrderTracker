import test from 'node:test';
import assert from 'node:assert/strict';
import {
  stepText, stepIcon, upcomingStep, advanceStep, distanceToUpcoming, isOffRoute, hasArrived, formatNavDistance,
} from '../src/lib/navSteps.js';
import { buildMapUpdate } from '../src/lib/navMap.js';

const nav = {
  coordinates: [[21.0, 52.0], [21.0, 52.01], [21.01, 52.01]],
  steps: [
    { type: 'depart', modifier: null, location: [21.0, 52.0] },
    { type: 'turn', modifier: 'right', name: 'Długa', location: [21.0, 52.01] },
    { type: 'turn', modifier: 'left', location: [21.005, 52.01] },
    { type: 'arrive', modifier: 'right', location: [21.01, 52.01] },
  ],
};

test('stepText: polskie instrukcje', () => {
  assert.equal(stepText({ type: 'turn', modifier: 'right' }), 'Skręć w prawo');
  assert.equal(stepText({ type: 'turn', modifier: 'slight left' }), 'Skręć lekko w lewo');
  assert.equal(stepText({ type: 'exit rotary', exit: 2 }), 'Na rondzie zjedź 2. zjazdem');
  assert.equal(stepText({ type: 'arrive', modifier: 'right' }), 'Cel po prawej stronie');
  assert.equal(stepText({ type: 'new name', modifier: 'straight', name: 'Marszałkowska' }), 'Jedź prosto w Marszałkowska');
  assert.equal(stepText({ type: 'turn', modifier: 'uturn' }), 'Zawróć');
  assert.equal(stepText(null), '');
});

test('stepIcon: kierunek, rondo, dojazd', () => {
  assert.equal(stepIcon({ type: 'turn', modifier: 'sharp left' }), 'left');
  assert.equal(stepIcon({ type: 'turn', modifier: 'slight right' }), 'upRight');
  assert.equal(stepIcon({ type: 'exit rotary' }), 'roundabout');
  assert.equal(stepIcon({ type: 'arrive' }), 'arrive');
  assert.equal(stepIcon({ type: 'turn', modifier: 'straight' }), 'up');
});

test('upcomingStep: krok po bieżącym, a na końcu zostaje dojazd', () => {
  assert.equal(upcomingStep(nav, 0).name, 'Długa');
  assert.equal(upcomingStep(nav, 3).type, 'arrive');
  assert.equal(upcomingStep({ steps: [] }, 0), null);
});

test('advanceStep: manewr za nami przesuwa krok, daleko od niego nie', () => {
  assert.equal(advanceStep(nav, 0, { lat: 52.0, lng: 21.0 }), 0); // 1. manewr ~1,1 km dalej
  assert.equal(advanceStep(nav, 0, { lat: 52.01, lng: 21.0001 }), 1); // tuż przy 1. manewrze
  assert.equal(advanceStep(nav, 1, { lat: 52.01, lng: 21.00505 }), 2); // kolejny manewr; kroki mija się po kolei, bez przeskoków
  assert.equal(advanceStep(nav, 0, { lat: 52.01, lng: 21.00505 }), 0);
  assert.equal(advanceStep(nav, 0, null), 0);
});

test('distanceToUpcoming: odległość do najbliższego manewru', () => {
  const d = distanceToUpcoming(nav, 0, { lat: 52.0, lng: 21.0 });
  assert.ok(d > 1000 && d < 1200);
  assert.equal(distanceToUpcoming(nav, 0, null), null);
});

test('isOffRoute: próg 80 m od punktów trasy', () => {
  assert.equal(isOffRoute(nav.coordinates, { lat: 52.0001, lng: 21.0001 }), false);
  assert.equal(isOffRoute(nav.coordinates, { lat: 52.0, lng: 21.02 }), true);
  assert.equal(isOffRoute([], { lat: 52, lng: 21 }), false);
});

test('hasArrived: promień 60 m od przystanku', () => {
  const stop = { lat: 52.0, lng: 21.0 };
  assert.equal(hasArrived({ lat: 52.0003, lng: 21.0 }, stop), true); // ~33 m
  assert.equal(hasArrived({ lat: 52.002, lng: 21.0 }, stop), false); // ~220 m
  assert.equal(hasArrived(null, stop), false);
});

test('formatNavDistance', () => {
  assert.equal(formatNavDistance(240), '240 m');
  assert.equal(formatNavDistance(3), '10 m');
  assert.equal(formatNavDistance(1530), '1,5 km');
  assert.equal(formatNavDistance(null), '—');
});

test('buildMapUpdate: [lng,lat] z serwera → [lat,lng] dla mapy', () => {
  const u = buildMapUpdate({
    pos: { lat: 52.2, lng: 21.0 },
    nav: { coordinates: [[21.0, 52.2], [21.1, 52.3]] },
    stop: { lat: 52.3, lng: 21.1 },
  });
  assert.deepEqual(u.pos, [52.2, 21.0]);
  assert.deepEqual(u.route, [[52.2, 21.0], [52.3, 21.1]]);
  assert.deepEqual(u.stop, [52.3, 21.1]);
  assert.deepEqual(buildMapUpdate({ pos: null, nav: null, stop: null }), { pos: null, route: [], stop: null });
});
