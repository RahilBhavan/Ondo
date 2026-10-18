import macro from '../data/macro.json';
import { ASSETS, netSeries, type AssetId } from './issuance';

/**
 * Exploratory weekly regression, one per asset:
 *   z_t = a + b1 * dY_t + b2 * dY_(t-1) + c * btc_t + e_t
 * z is weekly net issuance in standard deviations of the asset's own weeks (as in the episode comparison),
 * dY is the Monday-to-Monday change in the 3-month Treasury bill yield in percentage points, btc is the
 * Monday-to-Monday log return of Bitcoin. Standard errors are Newey-West with 4 lags. All weeks are used, not
 * two episodes. It is a description of co-movement, not a causal design: yields move on news that also moves
 * stablecoin demand, and the regressors are correlated with the 2023 and 2025 events in the sample.
 */
export interface RegressionRow {
  asset: AssetId;
  n: number;
  /** Coefficients in the order [const, dY, dY lag 1, btc] with Newey-West t statistics */
  b: number[];
  t: number[];
  r2: number;
}

const NAMES = ['const', 'dY', 'dY lag', 'btc'];
export const REGRESSORS = NAMES;

function solve(A: number[][], y: number[]): number[] {
  const n = y.length;
  const M = A.map((r, i) => [...r, y[i]]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    [M[i], M[p]] = [M[p], M[i]];
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const f = M[r][i] / M[i][i];
      for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c];
    }
  }
  return M.map((r, i) => r[n] / r[i]);
}

function inverse(A: number[][]): number[][] {
  const n = A.length;
  const cols = Array.from({ length: n }, (_, j) => solve(A, Array.from({ length: n }, (_, i) => (i === j ? 1 : 0))));
  return A.map((_, i) => cols.map((c) => c[i]));
}

export function ols(X: number[][], y: number[], lags = 4): { b: number[]; t: number[]; r2: number } {
  const n = y.length;
  const k = X[0].length;
  const XtX = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => X.reduce((s, r) => s + r[i] * r[j], 0)));
  const Xty = Array.from({ length: k }, (_, i) => X.reduce((s, r, m) => s + r[i] * y[m], 0));
  const b = solve(XtX, Xty);
  const e = y.map((v, i) => v - X[i].reduce((s, x, j) => s + x * b[j], 0));
  const inv = inverse(XtX);
  // Newey-West meat
  const S = Array.from({ length: k }, () => new Array(k).fill(0));
  for (let l = 0; l <= lags; l++) {
    const w = l === 0 ? 1 : 1 - l / (lags + 1);
    for (let i = l; i < n; i++) {
      const a = X[i].map((x) => x * e[i]);
      const c = X[i - l].map((x) => x * e[i - l]);
      for (let p = 0; p < k; p++) for (let q = 0; q < k; q++) S[p][q] += w * (l === 0 ? a[p] * c[q] : a[p] * c[q] + c[p] * a[q]);
    }
  }
  const V = inv.map((_, i) => inv[i].map((__, j) => inv[i].reduce((s, _v, m) => s + inv[i][m] * inv.reduce((s2, _w, q) => s2 + S[m][q] * inv[q][j], 0), 0)));
  const my = y.reduce((a, c) => a + c, 0) / n;
  const sst = y.reduce((s, v) => s + (v - my) ** 2, 0);
  const sse = e.reduce((s, v) => s + v * v, 0);
  return { b, t: b.map((v, i) => v / Math.sqrt(V[i][i])), r2: 1 - sse / sst };
}

export function regressions(): RegressionRow[] {
  const rows = macro.rows as Array<{ week: string; tbill3m: number; btcUsd: number }>;
  const by = new Map(rows.map((r, i) => [r.week, i]));
  const out: RegressionRow[] = [];
  for (const asset of ASSETS) {
    const s = netSeries(asset.id);
    if (s.length < 30) continue;
    const m = s.reduce((a, w) => a + w.net, 0) / s.length;
    const sd = Math.sqrt(s.reduce((a, w) => a + (w.net - m) ** 2, 0) / s.length);
    const X: number[][] = [];
    const y: number[] = [];
    for (const w of s) {
      const i = by.get(w.week);
      if (i === undefined || i < 1 || i + 1 >= rows.length) continue;
      const dY = rows[i + 1].tbill3m - rows[i].tbill3m;
      const dYlag = rows[i].tbill3m - rows[i - 1].tbill3m;
      const btc = Math.log(rows[i + 1].btcUsd / rows[i].btcUsd);
      X.push([1, dY, dYlag, btc]);
      y.push((w.net - m) / sd);
    }
    if (X.length < 30) continue;
    const r = ols(X, y);
    out.push({ asset: asset.id, n: X.length, ...r });
  }
  return out;
}
