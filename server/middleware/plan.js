const { TtlCache } = require('../lib/ttlCache');

// Plan firmy (basic/premium) czytany ŚWIEŻO z bazy (cache 60 s per instancja), a nie z tokenu
// JWT, który trzyma plan do 7 dni. Dzięki temu zmiana planu przez superadmina działa szybko,
// a funkcje premium są egzekwowane po stronie serwera, nie tylko w interfejsie.
const planCache = new TtlCache({ ttlMs: 60_000, max: 1000 });

async function getCompanyPlan(companyId) {
  if (!companyId) return null;
  const key = companyId.toString();
  const cached = planCache.get(key);
  if (cached !== undefined) return cached;
  const Company = require('../models/Company');
  const company = await Company.findById(key).select('plan').lean();
  const plan = company ? company.plan || 'basic' : null;
  planCache.set(key, plan);
  return plan;
}

function clearPlanCache(companyId) {
  if (companyId) planCache.delete(companyId.toString());
  else planCache.clear();
}

// Zgodnie z isPremium() w kliencie: brak firmy (np. superadmin) = pełny dostęp.
async function companyHasPremium(companyId) {
  if (!companyId) return true;
  const plan = await getCompanyPlan(companyId);
  if (plan === null) return false; // firma usunięta / nieistniejąca
  return plan === 'premium';
}

function premiumError(res) {
  return res.status(403).json({
    error: 'Ta funkcja jest dostępna w planie Premium',
    code: 'PREMIUM_REQUIRED',
  });
}

// Domyślnie firma pochodzi z kontekstu żądania: administrator (req.user), kierowca (req.driver)
// albo klucz API (req.company).
function defaultCompanyId(req) {
  if (req.user) return req.user.role === 'superadmin' ? null : req.user.companyId;
  if (req.driver) return req.driver.companyId;
  if (req.company) return req.company._id;
  return null;
}

function requirePremium(getCompanyId = defaultCompanyId) {
  return async (req, res, next) => {
    try {
      const companyId = getCompanyId(req);
      if (await companyHasPremium(companyId)) return next();
      return premiumError(res);
    } catch (err) {
      return next(err);
    }
  };
}

module.exports = { requirePremium, getCompanyPlan, companyHasPremium, clearPlanCache, premiumError };
