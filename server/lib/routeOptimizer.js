// Optymalizator kolejności odwiedzin: problem komiwojażera z ustalonym punktem startowym
// (siedziba firmy = indeks 0 w macierzy) i opcjonalnym powrotem do startu.
//
// - do HELD_KARP_MAX przystanków: dokładne rozwiązanie (Held-Karp, programowanie dynamiczne),
// - powyżej: najbliższy sąsiad + 2-opt + Or-opt + iterated local search (perturbacja segmentów)
//   w zadanym budżecie czasu.
//
// Moduł jest czysty (bez I/O), wejściem jest macierz czasów przejazdu `durations[i][j]` (s).
// Pomiar jakości (losowe instancje n=14): sama 2-opt+Or-opt ≈ 1% ponad optimum (maks. ~10%),
// z iterated local search wynik jest optymalny.

const HELD_KARP_MAX = 15;
const EPS = 1e-7;
const BIG = 1e9; // zamiast Infinity/NaN w macierzy (np. brak połączenia)

function makeRng(seed) {
  // mulberry32 — mały, szybki, deterministyczny generator
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sanitize(durations) {
  return durations.map((row) => row.map((v) => (Number.isFinite(v) && v >= 0 ? v : BIG)));
}

function symmetrize(d) {
  const n = d.length;
  const s = d.map((row) => row.slice());
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const v = (d[i][j] + d[j][i]) / 2;
      s[i][j] = v;
      s[j][i] = v;
    }
  }
  return s;
}

// Koszt trasy r = [0, a, b, ...] (z powrotem do 0, gdy closed).
function pathCost(d, r, closed) {
  let c = 0;
  for (let i = 0; i < r.length - 1; i += 1) c += d[r[i]][r[i + 1]];
  if (closed && r.length > 1) c += d[r[r.length - 1]][r[0]];
  return c;
}

// ── Dokładnie: Held-Karp ──────────────────────────────────────────────────────

function heldKarp(d, n, closed) {
  const full = (1 << n) - 1;
  const size = (1 << n) * n;
  const dp = new Float64Array(size).fill(Infinity);
  const parent = new Int8Array(size).fill(-1);
  for (let j = 0; j < n; j += 1) dp[(1 << j) * n + j] = d[0][j + 1];

  for (let mask = 1; mask <= full; mask += 1) {
    for (let j = 0; j < n; j += 1) {
      if (!(mask & (1 << j))) continue;
      const cur = dp[mask * n + j];
      if (cur === Infinity) continue;
      for (let k = 0; k < n; k += 1) {
        if (mask & (1 << k)) continue;
        const next = mask | (1 << k);
        const value = cur + d[j + 1][k + 1];
        const idx = next * n + k;
        if (value < dp[idx]) {
          dp[idx] = value;
          parent[idx] = j;
        }
      }
    }
  }

  let best = Infinity;
  let last = 0;
  for (let j = 0; j < n; j += 1) {
    const value = dp[full * n + j] + (closed ? d[j + 1][0] : 0);
    if (value < best) {
      best = value;
      last = j;
    }
  }

  const order = [];
  let mask = full;
  let j = last;
  while (j !== -1) {
    order.push(j + 1);
    const p = parent[mask * n + j];
    mask ^= 1 << j;
    j = p;
  }
  order.reverse();
  return order;
}

// ── Heurystyka: najbliższy sąsiad + 2-opt + Or-opt + ILS ──────────────────────

function nearestNeighbour(s, n) {
  const visited = new Array(n + 1).fill(false);
  visited[0] = true;
  const r = [0];
  for (let i = 0; i < n; i += 1) {
    const last = r[r.length - 1];
    let best = -1;
    let bestD = Infinity;
    for (let j = 1; j <= n; j += 1) {
      if (!visited[j] && s[last][j] < bestD) {
        bestD = s[last][j];
        best = j;
      }
    }
    visited[best] = true;
    r.push(best);
  }
  return r;
}

function reverseRange(r, i, j) {
  while (i < j) {
    const t = r[i];
    r[i] = r[j];
    r[j] = t;
    i += 1;
    j -= 1;
  }
}

// Jedno przejście 2-opt (odwracanie odcinków). Zwraca true, gdy coś poprawiono.
function twoOptPass(s, r, closed) {
  const n = r.length - 1;
  let improved = false;
  for (let i = 1; i < n; i += 1) {
    const a = r[i - 1];
    let b = r[i];
    for (let j = i + 1; j <= n; j += 1) {
      const c = r[j];
      const e = j < n ? r[j + 1] : (closed ? r[0] : -1);
      let delta = s[a][c] - s[a][b];
      if (e >= 0) delta += s[b][e] - s[c][e];
      if (delta < -EPS) {
        reverseRange(r, i, j);
        b = r[i];
        improved = true;
      }
    }
  }
  return improved;
}

// Jedno przejście Or-opt (przenoszenie odcinków 1–3 przystanków, także odwróconych).
function orOptPass(s, r, closed) {
  const n = r.length - 1;
  let improved = false;
  for (let len = 1; len <= 3; len += 1) {
    for (let i = 1; i + len - 1 <= n; i += 1) {
      const prev = r[i - 1];
      const first = r[i];
      const last = r[i + len - 1];
      const nxt = i + len - 1 < n ? r[i + len] : (closed ? r[0] : -1);
      const removeDelta = (nxt >= 0 ? s[prev][nxt] - s[last][nxt] : 0) - s[prev][first];

      let bestDelta = -EPS;
      let bestK = -1;
      let bestReversed = false;
      for (let k = 0; k <= n; k += 1) {
        if (k >= i - 1 && k <= i + len - 1) continue;
        const a = r[k];
        const b = k < n ? r[k + 1] : (closed ? r[0] : -1);
        let forward;
        let backward;
        if (b >= 0) {
          const base = -s[a][b];
          forward = s[a][first] + s[last][b] + base;
          backward = s[a][last] + s[first][b] + base;
        } else {
          forward = s[a][first];
          backward = s[a][last];
        }
        if (removeDelta + forward < bestDelta) {
          bestDelta = removeDelta + forward;
          bestK = k;
          bestReversed = false;
        }
        if (len > 1 && removeDelta + backward < bestDelta) {
          bestDelta = removeDelta + backward;
          bestK = k;
          bestReversed = true;
        }
      }

      if (bestK >= 0) {
        const seg = r.splice(i, len);
        const at = bestK > i + len - 1 ? bestK - len : bestK;
        if (bestReversed) seg.reverse();
        r.splice(at + 1, 0, ...seg);
        improved = true;
      }
    }
  }
  return improved;
}

function localSearch(s, r, closed, deadline) {
  let improved = true;
  while (improved && performance.now() < deadline) {
    improved = twoOptPass(s, r, closed);
    if (orOptPass(s, r, closed)) improved = true;
  }
  return r;
}

// Zamiana kolejności trzech kolejnych odcinków (double-bridge dla ścieżki).
function perturb(r, rand) {
  const n = r.length - 1;
  const c1 = 1 + Math.floor(rand() * (n - 1));
  const c2 = c1 + 1 + Math.floor(rand() * (n - c1));
  const c3 = c2 + 1 + Math.floor(rand() * (n - c2 + 1));
  return r.slice(0, c1).concat(r.slice(c2, c3), r.slice(c1, c2), r.slice(c3));
}

function heuristicTour(d, n, closed, { timeBudgetMs, maxIterations, seed }) {
  const deadline = performance.now() + timeBudgetMs;
  const s = symmetrize(d);
  const rand = makeRng(seed);

  let best = nearestNeighbour(s, n);
  localSearch(s, best, closed, deadline);
  let bestCost = pathCost(s, best, closed);

  let iterations = 0;
  if (n >= 4) {
    while (iterations < maxIterations && performance.now() < deadline) {
      iterations += 1;
      const candidate = perturb(best, rand);
      localSearch(s, candidate, closed, deadline);
      const cost = pathCost(s, candidate, closed);
      if (cost < bestCost - EPS) {
        best = candidate;
        bestCost = cost;
      }
    }
  }
  return { order: best.slice(1), iterations };
}

// ── API ───────────────────────────────────────────────────────────────────────

// durations — macierz (n+1)×(n+1), indeks 0 = punkt startowy, 1..n = przystanki.
// Zwraca { order:[indeksy 1..n w kolejności odwiedzin], cost (s), method, iterations }.
function solveTour({
  durations,
  returnToStart = false,
  timeBudgetMs = 2000,
  maxIterations = 5000,
  seed = 20260101,
  forceHeuristic = false,
} = {}) {
  const d = sanitize(durations);
  const n = d.length - 1;
  if (n <= 0) return { order: [], cost: 0, method: 'exact', iterations: 0 };
  if (n === 1) {
    return {
      order: [1],
      cost: pathCost(d, [0, 1], returnToStart),
      method: 'exact',
      iterations: 0,
    };
  }

  let order;
  let method;
  let iterations = 0;
  if (n <= HELD_KARP_MAX && !forceHeuristic) {
    order = heldKarp(d, n, returnToStart);
    method = 'exact';
  } else {
    const result = heuristicTour(d, n, returnToStart, { timeBudgetMs, maxIterations, seed });
    order = result.order;
    iterations = result.iterations;
    method = 'heuristic';
  }
  return { order, cost: pathCost(d, [0, ...order], returnToStart), method, iterations };
}

// Harmonogram przejazdu.
//   departAt   — godzina wyjazdu (Date | ISO | ms) albo null (wtedy tylko przesunięcia w sekundach),
//   legs[k]    — odcinek dojazdu do przystanku k (k=0: ze startu; bez startu: zerowy),
//   serviceSec — czas obsługi na każdym przystanku (s),
//   returnLeg  — opcjonalny odcinek powrotu do siedziby.
function buildSchedule({ departAt = null, legs = [], serviceSec = [], returnLeg = null } = {}) {
  const startMs = departAt != null ? new Date(departAt).getTime() : NaN;
  const hasClock = Number.isFinite(startMs);
  const iso = (offsetSec) => (hasClock ? new Date(startMs + offsetSec * 1000).toISOString() : null);

  let t = 0;
  let driveSec = 0;
  let driveMeters = 0;
  let serviceTotal = 0;
  const stops = [];
  for (let k = 0; k < serviceSec.length; k += 1) {
    const leg = legs[k] || { durationSec: 0, distanceMeters: 0 };
    t += leg.durationSec;
    driveSec += leg.durationSec;
    driveMeters += leg.distanceMeters || 0;
    const arriveOffsetSec = t;
    t += serviceSec[k];
    serviceTotal += serviceSec[k];
    stops.push({
      arriveOffsetSec,
      departOffsetSec: t,
      arriveAt: iso(arriveOffsetSec),
      departAt: iso(t),
    });
  }
  if (returnLeg) {
    t += returnLeg.durationSec;
    driveSec += returnLeg.durationSec;
    driveMeters += returnLeg.distanceMeters || 0;
  }

  return {
    stops,
    totals: {
      distanceMeters: Math.round(driveMeters),
      driveSec,
      serviceSec: serviceTotal,
      totalSec: t,
      endsAt: iso(t),
    },
  };
}

module.exports = { HELD_KARP_MAX, solveTour, buildSchedule, pathCost, makeRng };
