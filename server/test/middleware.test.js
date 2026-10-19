process.env.JWT_SECRET = 'test-secret';

const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

// Podstawione modele Mongoose (bez bazy): wpisujemy je do cache require przed załadowaniem middleware.
const stubs = { company: { plan: 'basic' }, companyCalls: 0, companyByKey: {}, driver: { active: true, companyId: 'c1' }, driverCalls: 0 };
function stubModule(modulePath, exports) {
  const resolved = require.resolve(modulePath);
  require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports };
}
stubModule('../models/Company', {
  findById: () => ({ select: () => ({ lean: async () => { stubs.companyCalls += 1; return stubs.company; } }) }),
  findOne: (query) => ({ lean: async () => stubs.companyByKey[JSON.stringify(query)] || null }),
});
stubModule('../models/Driver', {
  findById: () => ({ select: () => ({ lean: async () => { stubs.driverCalls += 1; return stubs.driver; } }) }),
});

const { authRequired } = require('../middleware/auth');
const { requirePremium, clearPlanCache, companyHasPremium } = require('../middleware/plan');
const { apiKeyRequired } = require('../middleware/apiKeyAuth');
const { driverRequired, clearDriverCache } = require('../middleware/driverAuth');
const errorHandler = require('../middleware/errorHandler');

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}
const run = async (middleware, req) => {
  const res = mockRes();
  let nextArg = 'not-called';
  await middleware(req, res, (arg) => { nextArg = arg; });
  return { res, nextArg, called: nextArg !== 'not-called' };
};
const token = (payload) => jwt.sign(payload, 'test-secret', { expiresIn: '1h' });

test.beforeEach(() => {
  clearPlanCache();
  clearDriverCache();
  stubs.company = { plan: 'basic' };
  stubs.companyCalls = 0;
  stubs.driver = { active: true, companyId: 'c1' };
  stubs.driverCalls = 0;
  stubs.companyByKey = {};
});

// ── authRequired ──────────────────────────────────────────────────────────────

test('authRequired: token pracownika przechodzi, token kierowcy jest odrzucany (403)', async () => {
  const ok = await run(authRequired, {
    headers: { authorization: `Bearer ${token({ id: '1', role: 'admin', companyId: 'c1', email: 'a@a.pl' })}` },
  });
  assert.equal(ok.called, true);

  const driver = await run(authRequired, {
    headers: { authorization: `Bearer ${token({ id: '2', role: 'driver', companyId: 'c1' })}` },
  });
  assert.equal(driver.called, false);
  assert.equal(driver.res.statusCode, 403);

  const none = await run(authRequired, { headers: {} });
  assert.equal(none.res.statusCode, 401);
});

// ── requirePremium ────────────────────────────────────────────────────────────

test('requirePremium: plan basic → 403 PREMIUM_REQUIRED, premium → next', async () => {
  const mw = requirePremium();
  const basic = await run(mw, { user: { role: 'admin', companyId: 'c1' } });
  assert.equal(basic.res.statusCode, 403);
  assert.equal(basic.res.body.code, 'PREMIUM_REQUIRED');

  clearPlanCache();
  stubs.company = { plan: 'premium' };
  const premium = await run(mw, { user: { role: 'admin', companyId: 'c1' } });
  assert.equal(premium.called, true);
});

test('requirePremium: plan jest cache’owany (60 s), a clearPlanCache wymusza świeży odczyt', async () => {
  stubs.company = { plan: 'premium' };
  const mw = requirePremium();
  await run(mw, { user: { role: 'admin', companyId: 'c1' } });
  await run(mw, { user: { role: 'admin', companyId: 'c1' } });
  assert.equal(stubs.companyCalls, 1);

  stubs.company = { plan: 'basic' }; // superadmin cofnął Premium
  assert.equal((await run(mw, { user: { role: 'admin', companyId: 'c1' } })).called, true, 'jeszcze z cache');
  clearPlanCache('c1');
  assert.equal((await run(mw, { user: { role: 'admin', companyId: 'c1' } })).res.statusCode, 403);
});

test('requirePremium: superadmin i brak firmy mają pełny dostęp; kierowca i klucz API są sprawdzani po firmie', async () => {
  const mw = requirePremium();
  assert.equal((await run(mw, { user: { role: 'superadmin', companyId: null } })).called, true);
  assert.equal((await run(mw, { user: { role: 'admin', companyId: null } })).called, true);

  assert.equal((await run(mw, { driver: { id: 'd', companyId: 'c1' } })).res.statusCode, 403);
  clearPlanCache();
  stubs.company = { plan: 'premium' };
  assert.equal((await run(mw, { driver: { id: 'd', companyId: 'c1' } })).called, true);
  clearPlanCache();
  assert.equal((await run(mw, { company: { _id: 'c9' } })).called, true);
});

test('requirePremium: nieistniejąca firma = brak dostępu', async () => {
  stubs.company = null;
  assert.equal(await companyHasPremium('c-missing'), false);
});

// ── apiKeyRequired ────────────────────────────────────────────────────────────

test('apiKeyRequired: zakres „gps” czyta Company.gpsApiKey, „orders” — Company.apiKey', async () => {
  stubs.companyByKey[JSON.stringify({ gpsApiKey: 'gps_abc' })] = { _id: 'c1', name: 'Firma' };
  stubs.companyByKey[JSON.stringify({ apiKey: 'otk_xyz' })] = { _id: 'c2', name: 'Inna' };

  const gps = await run(apiKeyRequired('gps'), { headers: { 'x-api-key': 'gps_abc' } });
  assert.equal(gps.called, true);

  const bearer = await run(apiKeyRequired('orders'), { headers: { authorization: 'Bearer otk_xyz' } });
  assert.equal(bearer.called, true);

  // klucz zamówień nie otwiera integracji GPS i odwrotnie
  const wrongScope = await run(apiKeyRequired('gps'), { headers: { 'x-api-key': 'otk_xyz' } });
  assert.equal(wrongScope.res.statusCode, 401);
  const missing = await run(apiKeyRequired('gps'), { headers: {} });
  assert.equal(missing.res.statusCode, 401);

  assert.throws(() => apiKeyRequired('nieznany'), /nieznany zakres/);
});

test('apiKeyRequired ustawia req.company', async () => {
  stubs.companyByKey[JSON.stringify({ gpsApiKey: 'gps_abc' })] = { _id: 'c1', name: 'Firma' };
  const req = { headers: { 'x-api-key': 'gps_abc' } };
  await run(apiKeyRequired('gps'), req);
  assert.equal(req.company.name, 'Firma');
});

// ── driverRequired ────────────────────────────────────────────────────────────

test('driverRequired: aktywny kierowca przechodzi, companyId pochodzi z bazy (nie z tokenu)', async () => {
  const req = { headers: { authorization: `Bearer ${token({ id: 'd1', role: 'driver', companyId: 'FAKE', email: 'k@k.pl' })}` } };
  const out = await run(driverRequired, req);
  assert.equal(out.called, true);
  assert.equal(req.driver.companyId, 'c1');
});

test('driverRequired: dezaktywowany lub usunięty kierowca dostaje 401, token pracownika — 403', async () => {
  stubs.driver = { active: false, companyId: 'c1' };
  const inactive = await run(driverRequired, { headers: { authorization: `Bearer ${token({ id: 'd1', role: 'driver' })}` } });
  assert.equal(inactive.res.statusCode, 401);

  clearDriverCache();
  stubs.driver = null;
  const missing = await run(driverRequired, { headers: { authorization: `Bearer ${token({ id: 'd2', role: 'driver' })}` } });
  assert.equal(missing.res.statusCode, 401);

  const employee = await run(driverRequired, { headers: { authorization: `Bearer ${token({ id: 'u1', role: 'admin' })}` } });
  assert.equal(employee.res.statusCode, 403);
});

test('driverRequired: stan konta jest cache’owany, clearDriverCache działa od razu', async () => {
  const req = () => ({ headers: { authorization: `Bearer ${token({ id: 'd1', role: 'driver' })}` } });
  await run(driverRequired, req());
  await run(driverRequired, req());
  assert.equal(stubs.driverCalls, 1);

  stubs.driver = { active: false, companyId: 'c1' };
  assert.equal((await run(driverRequired, req())).called, true, 'jeszcze z cache');
  clearDriverCache('d1');
  assert.equal((await run(driverRequired, req())).res.statusCode, 401);
});

// ── errorHandler ──────────────────────────────────────────────────────────────

test('errorHandler: błędy klienta Mongoose jako 4xx, błędy serwera bez wycieku szczegółów', () => {
  const call = (err) => {
    const res = mockRes();
    errorHandler(err, {}, res, () => {});
    return res;
  };
  const originalError = console.error;
  console.error = () => {};
  try {
    assert.equal(call(Object.assign(new Error('Cast to ObjectId failed'), { name: 'CastError' })).statusCode, 400);
    const dup = call(Object.assign(new Error('E11000 duplicate'), { code: 11000 }));
    assert.equal(dup.statusCode, 409);
    assert.equal(dup.body.code, 'DUPLICATE');
    const plan = call(Object.assign(new Error('Ustaw siedzibę'), { status: 400, code: 'NO_START' }));
    assert.equal(plan.statusCode, 400);
    assert.equal(plan.body.code, 'NO_START');
    const boom = call(new Error('connect ECONNREFUSED 10.0.0.1:27017'));
    assert.equal(boom.statusCode, 500);
    assert.equal(boom.body.error, 'Błąd serwera');
    assert.equal(boom.body.code, undefined);
    assert.equal(call(Object.assign(new Error('x'), { type: 'entity.too.large' })).statusCode, 413);
  } finally {
    console.error = originalError;
  }
});
