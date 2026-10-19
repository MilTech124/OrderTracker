// Źródło: client/src/lib/pl.js — kopia dla aplikacji natywnej; zmiany w PWA odzwierciedlaj tutaj.
/** Polska odmiana liczebników: plural(2, 'trasa', 'trasy', 'tras') → 'trasy' */
export function plural(n, one, few, many) {
  const abs = Math.abs(n);
  if (abs === 1) return one;
  const last = abs % 10;
  const lastTwo = abs % 100;
  if (last >= 2 && last <= 4 && !(lastTwo >= 12 && lastTwo <= 14)) return few;
  return many;
}
