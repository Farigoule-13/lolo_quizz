// Loi binomiale et borne de Clopper-Pearson (module pur, testé sous Node) — banc de validation, v1.0.0-rc.1.
export function binomCdf(x, n, p) {
  if (p <= 0) return 1; if (p >= 1) return x >= n ? 1 : 0;
  const lp = Math.log(p), lq = Math.log1p(-p);
  let s = 0;
  for (let k = 0; k <= x; k++) s += Math.exp(lgamma(n + 1) - lgamma(k + 1) - lgamma(n - k + 1) + k * lp + (n - k) * lq);
  return Math.min(1, s);
}
export function lgamma(z) { // Lanczos
  const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lgamma(1 - z);
  z -= 1; let x = c[0];
  for (let i = 1; i < g + 2; i++) x += c[i] / (z + i);
  const t = z + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}
/** Borne supérieure unilatérale de Clopper-Pearson (confiance `conf`) pour x défauts sur n. */
export function upperBound(x, n, conf = 0.95) {
  if (n === 0) return 1; if (x >= n) return 1;
  let lo = 0, hi = 1;
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (binomCdf(x, n, mid) > 1 - conf) lo = mid; else hi = mid; }
  return hi;
}
