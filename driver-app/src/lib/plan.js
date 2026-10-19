// Źródło: client/src/lib/plan.js — kopia dla aplikacji natywnej; zmiany w PWA odzwierciedlaj tutaj.
// Helpery planu firmy. Plan jest cechą Company, ustawianą ręcznie przez superadmina.
//   'basic'   — domyślnie; funkcje premium widoczne ale wygaszone z badge „Premium"
//   'premium' — odblokowuje śledzenie GPS tras na żywo
//
// W UI funkcje premium są ZAWSZE widoczne, ale dla basic wygaszone (naturalny upsell).

export const PLAN_LABEL = {
  basic: 'Podstawowy',
  premium: 'Premium',
};

// True, gdy firma ma plan premium (odblokowuje funkcje śledzenia GPS).
// null/undefined (np. superadmin bez firmy) → traktowany jako premium (pełny dostęp).
export function isPremium(companyPlan) {
  if (!companyPlan) return true; // superadmin / brak firmy = pełny dostęp
  return companyPlan === 'premium';
}
