// Fonctions supplémentaires du Tableur (compatibilité Excel) : mathématiques, statistiques, lois, finance, dates, texte, recherche, matrices.
import * as M from "./fn_math.js";

export function buildExtra(h) {
  const { E, Rng, isErr, num, str, truthy, numbers, flatVals, criterion, scalar, toSerial, fromSerial, FN } = h;
  const X = {};
  const rows = (a) => (a instanceof Rng ? a.rows : [[a]]);
  const c0 = (a) => (a instanceof Rng ? a.rows[0]?.[0] : a);
  const N = (a, d) => (a === undefined ? d : num(c0(a)));
  // fonction scalaire numérique : coercition des arguments, erreurs propagées, NaN → #NUM!
  const F = (f) => scalar((...x) => {
    const n = x.map((v) => (v === undefined ? undefined : num(v))); const e = n.find(isErr); if (e) return e;
    const r = f(...n); return typeof r === "number" && !Number.isFinite(r) ? E.num : r;
  });
  const arr = (r) => new Rng(r);
  const col = (v) => arr(v.map((x) => [x]));
  const row = (v) => arr([v]);
  const nums = (a) => { const n = numbers(Array.isArray(a) ? a : [a]); return n; };
  const sortedN = (a) => { const n = nums(a); return isErr(n) ? n : [...n].sort((x, y) => x - y); };
  const mean = (v) => v.reduce((s, x) => s + x, 0) / v.length;
  const pairs = (a, b) => { const x = flatVals([a]), y = flatVals([b]), px = [], py = []; for (let i = 0; i < Math.min(x.length, y.length); i++) if (typeof x[i] === "number" && typeof y[i] === "number") { px.push(x[i]); py.push(y[i]); } return [px, py]; };
  const alias = (to, from) => { X[to] = (a, c) => FN[from](a, c); };
  const intg = (v) => Math.trunc(v);

  // ----- mathématiques -----
  Object.assign(X, {
    ACOSH: F((x) => (x < 1 ? NaN : Math.acosh(x))), ASINH: F(Math.asinh), ATANH: F((x) => (Math.abs(x) >= 1 ? NaN : Math.atanh(x))),
    COT: F((x) => (x === 0 ? NaN : 1 / Math.tan(x))), COTH: F((x) => (x === 0 ? NaN : 1 / Math.tanh(x))), CSC: F((x) => 1 / Math.sin(x)), CSCH: F((x) => 1 / Math.sinh(x)),
    SEC: F((x) => 1 / Math.cos(x)), SECH: F((x) => 1 / Math.cosh(x)), ACOT: F((x) => Math.PI / 2 - Math.atan(x)), ACOTH: F((x) => (Math.abs(x) <= 1 ? NaN : 0.5 * Math.log((x + 1) / (x - 1)))),
    SQRTPI: F((x) => (x < 0 ? NaN : Math.sqrt(x * Math.PI))),
    GAMMA: F((x) => (x <= 0 && x === Math.floor(x) ? NaN : M.gammaFn(x))), GAMMALN: F((x) => (x <= 0 ? NaN : M.lgamma(x))), "GAMMALN.PRECISE": F((x) => (x <= 0 ? NaN : M.lgamma(x))),
    COMBIN: F((n, k) => { n = intg(n); k = intg(k); if (n < 0 || k < 0 || k > n) return E.num; let r = 1; for (let i = 1; i <= Math.min(k, n - k); i++) r = r * (n - Math.min(k, n - k) + i) / i; return Math.round(r); }),
    COMBINA: F((n, k) => { n = intg(n); k = intg(k); if (n < 0 || k < 0 || (n === 0 && k > 0)) return E.num; if (k === 0) return 1; const m = n + k - 1, q = Math.min(k, m - k); let r = 1; for (let i = 1; i <= q; i++) r = r * (m - q + i) / i; return Math.round(r); }),
    PERMUT: F((n, k) => { n = intg(n); k = intg(k); if (n < 0 || k < 0 || k > n) return E.num; let r = 1; for (let i = 0; i < k; i++) r *= n - i; return r; }),
    PERMUTATIONA: F((n, k) => (n < 0 || k < 0 ? E.num : intg(n) ** intg(k))),
    FACTDOUBLE: F((n) => { n = intg(n); if (n < -1) return E.num; let r = 1; for (let i = n; i > 1; i -= 2) r *= i; return r; }),
    MULTINOMIAL: (a) => { const n = numbers(a); if (isErr(n)) return n; if (n.some((x) => x < 0)) return E.num; const s = n.reduce((p, q) => p + intg(q), 0); return Math.round(Math.exp(M.lgamma(s + 1) - n.reduce((p, q) => p + M.lgamma(intg(q) + 1), 0))); },
    "CEILING.MATH": F((x, s = 1, m = 0) => { s = Math.abs(s); if (s === 0) return 0; return x < 0 && !m ? Math.trunc(x / s) * s : Math.ceil(x / s) * s; }),
    "FLOOR.MATH": F((x, s = 1, m = 0) => { s = Math.abs(s); if (s === 0) return 0; return x < 0 && !m ? Math.ceil(x / s) * s : Math.floor(x / s) * s; }),
    "CEILING.PRECISE": F((x, s = 1) => (s === 0 ? 0 : Math.ceil(x / Math.abs(s)) * Math.abs(s))), "ISO.CEILING": F((x, s = 1) => (s === 0 ? 0 : Math.ceil(x / Math.abs(s)) * Math.abs(s))),
    "FLOOR.PRECISE": F((x, s = 1) => (s === 0 ? 0 : Math.floor(x / Math.abs(s)) * Math.abs(s))),
    BASE: F((n, r, min = 0) => (r < 2 || r > 36 || n < 0 ? E.num : intg(n).toString(r).toUpperCase().padStart(min, "0"))),
    DECIMAL: scalar((t, r) => { const rad = num(r); const s = str(t).trim().toUpperCase(); if (isErr(rad) || rad < 2 || rad > 36 || !s) return E.num; let v = 0; for (const ch of s) { const d = parseInt(ch, 36); if (Number.isNaN(d) || d >= rad) return E.num; v = v * rad + d; } return v; }),
    ARABIC: scalar((t) => { const s = str(t).toUpperCase().trim(); if (!s) return 0; const V = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }; let tot = 0; for (let i = 0; i < s.length; i++) { const v = V[s[i]], nx = V[s[i + 1]]; if (!v) return E.val; tot += nx > v ? -v : v; } return tot; }),
    ROMAN: F((n) => { n = intg(n); if (n < 0 || n > 3999) return E.val; if (n === 0) return ""; const T = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]]; let s = ""; for (const [v, r] of T) while (n >= v) { s += r; n -= v; } return s; }),
    SUMX2MY2: (a) => { const [x, y] = pairs(a[0], a[1]); return x.reduce((s, v, i) => s + v * v - y[i] * y[i], 0); },
    SUMX2PY2: (a) => { const [x, y] = pairs(a[0], a[1]); return x.reduce((s, v, i) => s + v * v + y[i] * y[i], 0); },
    SUMXMY2: (a) => { const [x, y] = pairs(a[0], a[1]); return x.reduce((s, v, i) => s + (v - y[i]) ** 2, 0); },
    SERIESSUM: (a) => { const x = N(a[0]), n = N(a[1]), m = N(a[2]), co = nums(a[3]); for (const v of [x, n, m]) if (isErr(v)) return v; if (isErr(co)) return co; return co.reduce((s, c, i) => s + c * x ** (n + i * m), 0); },
    RANDARRAY: (a) => { const r = N(a[0], 1), cc = N(a[1], 1), lo = N(a[2], 0), hi = N(a[3], 1), int = a[4] !== undefined && truthy(c0(a[4])) === true; return arr(Array.from({ length: r }, () => Array.from({ length: cc }, () => (int ? Math.floor(lo + Math.random() * (hi - lo + 1)) : lo + Math.random() * (hi - lo))))); },
    AGGREGATE: (a) => {
      const f = N(a[0]), opt = N(a[1]); if (isErr(f)) return f; const names = { 1: "AVERAGE", 2: "COUNT", 3: "COUNTA", 4: "MAX", 5: "MIN", 6: "PRODUCT", 7: "STDEV", 8: "STDEVP", 9: "SUM", 10: "VAR", 11: "VARP", 12: "MEDIAN", 13: "MODE", 14: "LARGE", 15: "SMALL", 16: "PERCENTILE", 17: "QUARTILE", 18: "PERCENTILE.EXC", 19: "QUARTILE.EXC" };
      const fn = FN[names[f]]; if (!fn) return E.val; const skip = [2, 3, 6, 7].includes(opt);
      const rest = a.slice(2).map((x) => (x instanceof Rng && skip ? arr(x.rows.map((r) => r.filter((v) => !isErr(v)))) : x));
      return fn(rest);
    },
    MDETERM: (a) => { const m = rows(a[0]).map((r) => r.map(num)); const n = m.length; if (!n || m.some((r) => r.length !== n || r.some(isErr))) return E.val; return det(m); },
    MINVERSE: (a) => { const m = rows(a[0]).map((r) => r.map(num)); const n = m.length; if (!n || m.some((r) => r.length !== n || r.some(isErr))) return E.val; const inv = invert(m); return inv ? arr(inv) : E.num; },
    MMULT: (a) => { const A = rows(a[0]).map((r) => r.map(num)), B = rows(a[1]).map((r) => r.map(num)); if (!A.length || A[0].length !== B.length || [...A, ...B].some((r) => r.some(isErr))) return E.val; return arr(A.map((r) => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)))); },
    MUNIT: (a) => { const n = N(a[0]); if (isErr(n) || n < 1) return E.val; return arr(Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)))); },
  });
  function det(m) { const n = m.length, a = m.map((r) => [...r]); let d = 1; for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r; if (Math.abs(a[p][i]) < 1e-300) return 0; if (p !== i) { [a[p], a[i]] = [a[i], a[p]]; d = -d; } d *= a[i][i]; for (let r = i + 1; r < n; r++) { const f = a[r][i] / a[i][i]; for (let c = i; c < n; c++) a[r][c] -= f * a[i][c]; } } return d; }
  function invert(m) { const n = m.length, a = m.map((r, i) => [...r, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]); for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r; if (Math.abs(a[p][i]) < 1e-12) return null; [a[p], a[i]] = [a[i], a[p]]; const d = a[i][i]; for (let c = 0; c < 2 * n; c++) a[i][c] /= d; for (let r = 0; r < n; r++) if (r !== i) { const f = a[r][i]; for (let c = 0; c < 2 * n; c++) a[r][c] -= f * a[i][c]; } } return a.map((r) => r.slice(n)); }

  // ----- statistiques -----
  const vals = (a) => nums(a);
  const withV = (f) => (a) => { const v = vals(a); return isErr(v) ? v : f(v); };
  const pct = (s, k) => { const p = k * (s.length - 1), i = Math.floor(p); return s[i] + (i + 1 < s.length ? (p - i) * (s[i + 1] - s[i]) : 0); };
  const pctExc = (s, k) => { const n = s.length, p = k * (n + 1); if (p < 1 || p > n) return null; const i = Math.floor(p); return s[i - 1] + (i < n ? (p - i) * (s[i] - s[i - 1]) : 0); };
  Object.assign(X, {
    AVEDEV: withV((v) => { if (!v.length) return E.num; const m = mean(v); return mean(v.map((x) => Math.abs(x - m))); }),
    DEVSQ: withV((v) => { const m = mean(v); return v.reduce((s, x) => s + (x - m) ** 2, 0); }),
    KURT: withV((v) => { const n = v.length; if (n < 4) return E.div; const m = mean(v), s = Math.sqrt(v.reduce((q, x) => q + (x - m) ** 2, 0) / (n - 1)); if (!s) return E.div; return n * (n + 1) / ((n - 1) * (n - 2) * (n - 3)) * v.reduce((q, x) => q + ((x - m) / s) ** 4, 0) - 3 * (n - 1) ** 2 / ((n - 2) * (n - 3)); }),
    SKEW: withV((v) => { const n = v.length; if (n < 3) return E.div; const m = mean(v), s = Math.sqrt(v.reduce((q, x) => q + (x - m) ** 2, 0) / (n - 1)); if (!s) return E.div; return n / ((n - 1) * (n - 2)) * v.reduce((q, x) => q + ((x - m) / s) ** 3, 0); }),
    "SKEW.P": withV((v) => { const n = v.length; if (n < 1) return E.div; const m = mean(v), s = Math.sqrt(v.reduce((q, x) => q + (x - m) ** 2, 0) / n); if (!s) return E.div; return v.reduce((q, x) => q + ((x - m) / s) ** 3, 0) / n; }),
    HARMEAN: withV((v) => (!v.length || v.some((x) => x <= 0) ? E.num : v.length / v.reduce((s, x) => s + 1 / x, 0))),
    TRIMMEAN: (a) => { const v = sortedN(a[0]), p = N(a[1]); if (isErr(v)) return v; if (isErr(p) || p < 0 || p >= 1) return E.num; const k = Math.floor(v.length * p / 2); const w = v.slice(k, v.length - k); return mean(w); },
    STANDARDIZE: F((x, m, s) => (s <= 0 ? E.num : (x - m) / s)),
    "PERCENTILE.INC": (a, c) => FN.PERCENTILE(a, c), "QUARTILE.INC": (a, c) => FN.QUARTILE(a, c),
    "PERCENTILE.EXC": (a) => { const s = sortedN(a[0]), k = N(a[1]); if (isErr(s)) return s; if (isErr(k)) return k; const r = pctExc(s, k); return r == null ? E.num : r; },
    "QUARTILE.EXC": (a) => { const s = sortedN(a[0]), q = N(a[1]); if (isErr(s)) return s; if (isErr(q) || q < 1 || q > 3) return E.num; const r = pctExc(s, q / 4); return r == null ? E.num : r; },
    "PERCENTRANK.INC": (a) => prank(a, false), PERCENTRANK: (a) => prank(a, false), "PERCENTRANK.EXC": (a) => prank(a, true),
    "MODE.SNGL": (a, c) => FN.MODE(a, c),
    "MODE.MULT": (a) => { const v = vals(a); if (isErr(v)) return v; const c = new Map(); let best = 1; for (const x of v) { const k = (c.get(x) || 0) + 1; c.set(x, k); best = Math.max(best, k); } if (best < 2) return E.na; return col([...c].filter(([, k]) => k === best).map(([x]) => x)); },
    COVAR: (a) => cov(a, 0), "COVARIANCE.P": (a) => cov(a, 0), "COVARIANCE.S": (a) => cov(a, 1),
    PEARSON: (a, c) => FN.CORREL(a, c), "FORECAST.LINEAR": (a, c) => FN.FORECAST(a, c),
    STEYX: (a) => { const [y, x] = pairs(a[0], a[1]); const n = y.length; if (n < 3) return E.div; const mx = mean(x), my = mean(y); const sxx = x.reduce((s, v) => s + (v - mx) ** 2, 0), syy = y.reduce((s, v) => s + (v - my) ** 2, 0), sxy = x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0); if (!sxx) return E.div; return Math.sqrt(Math.max(0, (syy - sxy * sxy / sxx) / (n - 2))); },
    MAXA: (a) => { const v = valsA(a); return isErr(v) ? v : v.length ? Math.max(...v) : 0; }, MINA: (a) => { const v = valsA(a); return isErr(v) ? v : v.length ? Math.min(...v) : 0; },
    AVERAGEA: (a) => { const v = valsA(a); return isErr(v) ? v : v.length ? mean(v) : E.div; },
    STDEVA: (a) => { const v = valsA(a); return isErr(v) ? v : v.length < 2 ? E.div : Math.sqrt(v.reduce((s, x) => s + (x - mean(v)) ** 2, 0) / (v.length - 1)); },
    STDEVPA: (a) => { const v = valsA(a); return isErr(v) ? v : !v.length ? E.div : Math.sqrt(v.reduce((s, x) => s + (x - mean(v)) ** 2, 0) / v.length); },
    VARA: (a) => { const v = valsA(a); return isErr(v) ? v : v.length < 2 ? E.div : v.reduce((s, x) => s + (x - mean(v)) ** 2, 0) / (v.length - 1); },
    VARPA: (a) => { const v = valsA(a); return isErr(v) ? v : !v.length ? E.div : v.reduce((s, x) => s + (x - mean(v)) ** 2, 0) / v.length; },
    FREQUENCY: (a) => { const d = vals(a[0]), b = vals(a[1]); if (isErr(d)) return d; if (isErr(b)) return b; const sb = [...b].sort((p, q) => p - q), out = new Array(sb.length + 1).fill(0); for (const x of d) { let i = 0; while (i < sb.length && x > sb[i]) i++; out[i]++; } return col(out); },
    PROB: (a) => { const x = vals(a[0]), p = vals(a[1]), lo = N(a[2]), hi = a[3] === undefined ? lo : N(a[3]); if (isErr(x)) return x; if (isErr(p)) return p; if (isErr(lo)) return lo; if (isErr(hi)) return hi; if (x.length !== p.length || p.some((q) => q < 0 || q > 1) || Math.abs(p.reduce((s, q) => s + q, 0) - 1) > 1e-9) return E.num; return x.reduce((s, v, i) => s + (v >= lo && v <= hi ? p[i] : 0), 0); },
    LINEST: (a) => linest(a, false), LOGEST: (a) => linest(a, true), TREND: (a) => trend(a, false), GROWTH: (a) => trend(a, true),
  });
  function valsA(a) {
    const out = [];
    for (const x of a) {
      if (x instanceof Rng) { for (const v of x.flat()) { if (isErr(v)) return v; if (typeof v === "number") out.push(v); else if (typeof v === "boolean") out.push(v ? 1 : 0); else if (typeof v === "string" && v !== "") out.push(0); } }
      else { const n = num(x); if (isErr(n)) return n; out.push(n); }
    }
    return out;
  }
  function prank(a, exc) {
    const s = sortedN(a[0]), x = N(a[1]), sig = N(a[2], 3); if (isErr(s)) return s; if (isErr(x)) return x; const n = s.length; if (!n || x < s[0] || x > s[n - 1]) return E.na;
    let r; const i = s.findIndex((v) => v >= x);
    if (s[i] === x) r = exc ? (s.indexOf(x) + 1) / (n + 1) : s.indexOf(x) / (n - 1);
    else { const f = (x - s[i - 1]) / (s[i] - s[i - 1]); r = exc ? (i + f) / (n + 1) : (i - 1 + f) / (n - 1); }
    const p = 10 ** sig; return Math.floor(r * p) / p;
  }
  function cov(a, ddof) { const [x, y] = pairs(a[0], a[1]); if (x.length < 1 + ddof) return E.div; const mx = mean(x), my = mean(y); return x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0) / (x.length - ddof); }
  // moindres carrés : y (vecteur), x (colonnes ou lignes de variables)
  function design(yA, xA) {
    const y = flatVals([yA]).map((v) => (typeof v === "number" ? v : NaN)); const n = y.length; if (!n || y.some(Number.isNaN)) return null;
    let X2;
    if (xA === undefined || xA === null) X2 = y.map((_, i) => [i + 1]);
    else { const r = rows(xA).map((q) => q.map((v) => (typeof v === "number" ? v : NaN))); if (r.length === n) X2 = r; else if (r[0]?.length === n) X2 = r[0].map((_, j) => r.map((q) => q[j])); else return null; }
    if (X2.some((q) => q.some(Number.isNaN))) return null;
    return { y, X: X2 };
  }
  function solve(X2, y, konst) {
    const k = X2[0].length, p = k + (konst ? 1 : 0), A = Array.from({ length: p }, () => new Array(p).fill(0)), B = new Array(p).fill(0);
    X2.forEach((xr, i) => { const v = konst ? [...xr, 1] : xr; for (let a = 0; a < p; a++) { B[a] += v[a] * y[i]; for (let b = 0; b < p; b++) A[a][b] += v[a] * v[b]; } });
    const inv = invert(A); if (!inv) return null; return { beta: inv.map((r) => r.reduce((s, v, j) => s + v * B[j], 0)), inv, p };
  }
  function linest(a, log) {
    const d = design(a[0], a[1]); if (!d) return E.val; const konst = a[2] === undefined || truthy(c0(a[2])) !== false, stats = a[3] !== undefined && truthy(c0(a[3])) === true;
    const y = log ? d.y.map(Math.log) : d.y; if (log && y.some((v) => !Number.isFinite(v))) return E.num;
    const s = solve(d.X, y, konst); if (!s) return E.num; const k = d.X[0].length, n = y.length;
    const coef = s.beta.slice(0, k).reverse(), b = konst ? s.beta[k] : 0;
    const out = [[...coef, konst ? b : 0].map((v) => (log ? Math.exp(v) : v))];
    if (stats) {
      const pred = d.X.map((xr) => xr.reduce((t, v, j) => t + v * s.beta[j], konst ? b : 0)), sse = y.reduce((t, v, i) => t + (v - pred[i]) ** 2, 0), my = mean(y);
      const sst = konst ? y.reduce((t, v) => t + (v - my) ** 2, 0) : y.reduce((t, v) => t + v * v, 0), df = n - s.p, ssr = sst - sse, r2 = sst ? ssr / sst : 0, sey = df > 0 ? Math.sqrt(sse / df) : 0;
      const se = s.inv.map((r, i) => sey * Math.sqrt(Math.max(0, r[i])));
      const seRow = [...se.slice(0, k).reverse(), konst ? se[k] : 0];
      out.push(seRow); out.push([r2, sey, ...new Array(k - 1).fill(E.na)]); out.push([df > 0 && sse ? (ssr / k) / (sse / df) : E.na, df, ...new Array(k - 1).fill(E.na)]); out.push([ssr, sse, ...new Array(k - 1).fill(E.na)]);
      while (out[1].length < k + 1) out[1].push(E.na);
      for (let i = 2; i < out.length; i++) while (out[i].length < k + 1) out[i].push(E.na);
    }
    return arr(out);
  }
  function trend(a, log) {
    const d = design(a[0], a[1]); if (!d) return E.val; const konst = a[3] === undefined || truthy(c0(a[3])) !== false; const y = log ? d.y.map(Math.log) : d.y;
    const s = solve(d.X, y, konst); if (!s) return E.num; const k = d.X[0].length;
    let nx = a[2] === undefined ? d.X : (() => { const r = rows(a[2]).map((q) => q.map(num)); return r[0].length === k ? r : r[0].map((_, j) => r.map((q) => q[j])); })();
    if (a[2] !== undefined && k === 1) nx = rows(a[2]).flat().map((v) => [num(v)]);
    const keepShape = a[2] === undefined ? d.y.length : null;
    const res = nx.map((xr) => { const v = xr.reduce((t, q, j) => t + q * s.beta[j], konst ? s.beta[k] : 0); return log ? Math.exp(v) : v; });
    void keepShape; return col(res);
  }

  // ----- lois de probabilité -----
  const cumf = (v) => truthy(v) === true;
  Object.assign(X, {
    "NORM.DIST": F((x, m, s, cum) => (s <= 0 ? E.num : cum ? M.normCdf((x - m) / s) : M.normPdf((x - m) / s) / s)),
    "NORM.S.DIST": F((z, cum = 1) => (cum ? M.normCdf(z) : M.normPdf(z))), NORMSDIST: F((z) => M.normCdf(z)),
    "NORM.INV": F((p, m, s) => (s <= 0 || p <= 0 || p >= 1 ? E.num : m + s * M.normInv(p))), "NORM.S.INV": F((p) => (p <= 0 || p >= 1 ? E.num : M.normInv(p))),
    "LOGNORM.DIST": F((x, m, s, cum) => (x <= 0 || s <= 0 ? E.num : cum ? M.normCdf((Math.log(x) - m) / s) : M.normPdf((Math.log(x) - m) / s) / (s * x))), LOGNORMDIST: F((x, m, s) => (x <= 0 || s <= 0 ? E.num : M.normCdf((Math.log(x) - m) / s))),
    "LOGNORM.INV": F((p, m, s) => (s <= 0 || p <= 0 || p >= 1 ? E.num : Math.exp(m + s * M.normInv(p)))),
    "GAMMA.DIST": F((x, a, b, cum) => (x < 0 || a <= 0 || b <= 0 ? E.num : cum ? M.gammaCdf(x, a, b) : M.gammaPdf(x, a, b))), "GAMMA.INV": F((p, a, b) => (a <= 0 || b <= 0 ? E.num : M.invert((x) => M.gammaCdf(x, a, b), p, 0, Infinity))),
    "BETA.DIST": F((x, a, b, cum, lo = 0, hi = 1) => { if (a <= 0 || b <= 0 || x < lo || x > hi || lo >= hi) return E.num; const z = (x - lo) / (hi - lo); return cum ? M.betaI(z, a, b) : M.betaPdf(z, a, b) / (hi - lo); }),
    BETADIST: F((x, a, b, lo = 0, hi = 1) => { if (a <= 0 || b <= 0 || x < lo || x > hi || lo >= hi) return E.num; return M.betaI((x - lo) / (hi - lo), a, b); }),
    "BETA.INV": F((p, a, b, lo = 0, hi = 1) => (a <= 0 || b <= 0 ? E.num : lo + (hi - lo) * M.invert((x) => M.betaI(x, a, b), p, 0, 1))),
    "T.DIST": F((x, v, cum) => (v < 1 ? E.num : cum ? M.tCdf(x, intg(v)) : M.tPdf(x, intg(v)))), "T.DIST.2T": F((x, v) => (v < 1 || x < 0 ? E.num : 2 * (1 - M.tCdf(x, intg(v))))), "T.DIST.RT": F((x, v) => (v < 1 ? E.num : 1 - M.tCdf(x, intg(v)))),
    TDIST: F((x, v, t) => (v < 1 || x < 0 || (t !== 1 && t !== 2) ? E.num : t * (1 - M.tCdf(x, intg(v))))),
    "T.INV": F((p, v) => (v < 1 || p <= 0 || p >= 1 ? E.num : M.invert((x) => M.tCdf(x, intg(v)), p, -Infinity, Infinity))), "T.INV.2T": F((p, v) => (v < 1 || p <= 0 || p > 1 ? E.num : -M.invert((x) => M.tCdf(x, intg(v)), p / 2, -Infinity, Infinity))),
    TINV: F((p, v) => (v < 1 || p <= 0 || p > 1 ? E.num : -M.invert((x) => M.tCdf(x, intg(v)), p / 2, -Infinity, Infinity))),
    "CHISQ.DIST": F((x, k, cum) => (x < 0 || k < 1 ? E.num : cum ? M.chiCdf(x, intg(k)) : M.chiPdf(x, intg(k)))), "CHISQ.DIST.RT": F((x, k) => (x < 0 || k < 1 ? E.num : 1 - M.chiCdf(x, intg(k)))), CHIDIST: F((x, k) => (x < 0 || k < 1 ? E.num : 1 - M.chiCdf(x, intg(k)))),
    "CHISQ.INV": F((p, k) => (k < 1 ? E.num : M.invert((x) => M.chiCdf(x, intg(k)), p, 0, Infinity))), "CHISQ.INV.RT": F((p, k) => (k < 1 ? E.num : M.invert((x) => M.chiCdf(x, intg(k)), 1 - p, 0, Infinity))), CHIINV: F((p, k) => (k < 1 ? E.num : M.invert((x) => M.chiCdf(x, intg(k)), 1 - p, 0, Infinity))),
    "F.DIST": F((x, d1, d2, cum) => (x < 0 || d1 < 1 || d2 < 1 ? E.num : cum ? M.fCdf(x, intg(d1), intg(d2)) : M.fPdf(x, intg(d1), intg(d2)))), "F.DIST.RT": F((x, d1, d2) => (x < 0 || d1 < 1 || d2 < 1 ? E.num : 1 - M.fCdf(x, intg(d1), intg(d2)))), FDIST: F((x, d1, d2) => (x < 0 || d1 < 1 || d2 < 1 ? E.num : 1 - M.fCdf(x, intg(d1), intg(d2)))),
    "F.INV": F((p, d1, d2) => (d1 < 1 || d2 < 1 ? E.num : M.invert((x) => M.fCdf(x, intg(d1), intg(d2)), p, 0, Infinity))), "F.INV.RT": F((p, d1, d2) => (d1 < 1 || d2 < 1 ? E.num : M.invert((x) => M.fCdf(x, intg(d1), intg(d2)), 1 - p, 0, Infinity))), FINV: F((p, d1, d2) => (d1 < 1 || d2 < 1 ? E.num : M.invert((x) => M.fCdf(x, intg(d1), intg(d2)), 1 - p, 0, Infinity))),
    "BINOM.DIST": F((k, n, p, cum) => { k = intg(k); n = intg(n); return k < 0 || k > n || p < 0 || p > 1 ? E.num : cum ? M.binomCdf(k, n, p) : M.binomPmf(k, n, p); }),
    "BINOM.INV": F((n, p, al) => { n = intg(n); if (n < 0 || p < 0 || p > 1 || al < 0 || al > 1) return E.num; for (let k = 0; k <= n; k++) if (M.binomCdf(k, n, p) >= al) return k; return n; }),
    "POISSON.DIST": F((k, m, cum) => { k = intg(k); return k < 0 || m < 0 ? E.num : cum ? M.poissonCdf(k, m) : M.poissonPmf(k, m); }),
    "EXPON.DIST": F((x, l, cum) => (x < 0 || l <= 0 ? E.num : cum ? 1 - Math.exp(-l * x) : l * Math.exp(-l * x))),
    "WEIBULL.DIST": F((x, a, b, cum) => (x < 0 || a <= 0 || b <= 0 ? E.num : cum ? 1 - Math.exp(-((x / b) ** a)) : (a / b ** a) * x ** (a - 1) * Math.exp(-((x / b) ** a)))),
    "HYPGEOM.DIST": F((k, n, K, Nn, cum) => { k = intg(k); n = intg(n); K = intg(K); Nn = intg(Nn); if (k < 0 || n < 0 || K < 0 || Nn < 1 || n > Nn || K > Nn || k > Math.min(n, K) || k < Math.max(0, n + K - Nn)) return E.num; const pm = (i) => Math.exp(lc(K, i) + lc(Nn - K, n - i) - lc(Nn, n)); if (!cum) return pm(k); let s = 0; for (let i = 0; i <= k; i++) if (i >= Math.max(0, n + K - Nn)) s += pm(i); return s; }),
    "NEGBINOM.DIST": F((f, s, p, cum) => { f = intg(f); s = intg(s); if (f < 0 || s < 1 || p <= 0 || p >= 1) return E.num; const pm = (i) => Math.exp(lc(i + s - 1, s - 1) + s * Math.log(p) + i * Math.log(1 - p)); if (!cum) return pm(f); let t = 0; for (let i = 0; i <= f; i++) t += pm(i); return t; }),
    "CONFIDENCE.NORM": F((al, sd, n) => (al <= 0 || al >= 1 || sd <= 0 || n < 1 ? E.num : -M.normInv(al / 2) * sd / Math.sqrt(intg(n)))),
    "CONFIDENCE.T": F((al, sd, n) => (al <= 0 || al >= 1 || sd <= 0 || n < 2 ? E.num : -M.invert((x) => M.tCdf(x, intg(n) - 1), al / 2, -Infinity, Infinity) * sd / Math.sqrt(intg(n)))),
    FISHER: F((x) => (Math.abs(x) >= 1 ? E.num : Math.atanh(x))), FISHERINV: F((y) => Math.tanh(y)), GAUSS: F((z) => M.normCdf(z) - 0.5), PHI: F((z) => M.normPdf(z)),
    ERF: F((lo, hi) => (hi === undefined ? M.erf(lo) : M.erf(hi) - M.erf(lo))), "ERF.PRECISE": F((x) => M.erf(x)), ERFC: F((x) => M.erfc(x)), "ERFC.PRECISE": F((x) => M.erfc(x)),
    "Z.TEST": (a) => { const v = vals(a[0]), x = N(a[1]); if (isErr(v)) return v; if (isErr(x)) return x; const sd = a[2] === undefined ? Math.sqrt(v.reduce((s, q) => s + (q - mean(v)) ** 2, 0) / (v.length - 1)) : N(a[2]); if (!sd || isErr(sd)) return E.div; return 1 - M.normCdf((mean(v) - x) / (sd / Math.sqrt(v.length))); },
    "T.TEST": (a) => {
      const A = vals(a[0]), B = vals(a[1]), tails = N(a[2]), type = N(a[3]); if (isErr(A)) return A; if (isErr(B)) return B; if (![1, 2].includes(tails) || ![1, 2, 3].includes(type)) return E.num;
      const va = (v) => v.reduce((s, q) => s + (q - mean(v)) ** 2, 0) / (v.length - 1); let t, df;
      if (type === 1) { if (A.length !== B.length) return E.na; const d = A.map((q, i) => q - B[i]); t = mean(d) / Math.sqrt(va(d) / d.length); df = d.length - 1; }
      else if (type === 2) { df = A.length + B.length - 2; const sp = ((A.length - 1) * va(A) + (B.length - 1) * va(B)) / df; t = (mean(A) - mean(B)) / Math.sqrt(sp * (1 / A.length + 1 / B.length)); }
      else { const s1 = va(A) / A.length, s2 = va(B) / B.length; t = (mean(A) - mean(B)) / Math.sqrt(s1 + s2); df = (s1 + s2) ** 2 / (s1 ** 2 / (A.length - 1) + s2 ** 2 / (B.length - 1)); }
      if (!Number.isFinite(t)) return E.div; const p = betaTail(Math.abs(t), df); return tails === 1 ? p / 2 : p;
    },
    "F.TEST": (a) => { const A = vals(a[0]), B = vals(a[1]); if (isErr(A)) return A; if (isErr(B)) return B; if (A.length < 2 || B.length < 2) return E.div; const va = (v) => v.reduce((s, q) => s + (q - mean(v)) ** 2, 0) / (v.length - 1); const f = va(A) / va(B); if (!Number.isFinite(f)) return E.div; const p = M.fCdf(f, A.length - 1, B.length - 1); return 2 * Math.min(p, 1 - p); },
    "CHISQ.TEST": (a) => { const O = rows(a[0]).flat().map(num), Ex = rows(a[1]).flat().map(num); if (O.length !== Ex.length || O.some(isErr) || Ex.some(isErr)) return E.na; const r = rows(a[0]), df = r.length > 1 && r[0].length > 1 ? (r.length - 1) * (r[0].length - 1) : O.length - 1; if (df < 1) return E.div; const chi = O.reduce((s, o, i) => s + (o - Ex[i]) ** 2 / Ex[i], 0); return 1 - M.chiCdf(chi, df); },
  });
  const lc = (n, k) => M.lgamma(n + 1) - M.lgamma(k + 1) - M.lgamma(n - k + 1);
  const betaTail = (t, df) => M.betaI(df / (df + t * t), df / 2, 0.5);
  for (const [a, b] of [["NORMDIST", "NORM.DIST"], ["NORMINV", "NORM.INV"], ["NORMSINV", "NORM.S.INV"], ["GAMMADIST", "GAMMA.DIST"], ["GAMMAINV", "GAMMA.INV"], ["BETAINV", "BETA.INV"], ["LOGINV", "LOGNORM.INV"], ["BINOMDIST", "BINOM.DIST"], ["CRITBINOM", "BINOM.INV"], ["POISSON", "POISSON.DIST"], ["EXPONDIST", "EXPON.DIST"], ["WEIBULL", "WEIBULL.DIST"], ["HYPGEOMDIST", "HYPGEOM.DIST"], ["NEGBINOMDIST", "NEGBINOM.DIST"], ["CONFIDENCE", "CONFIDENCE.NORM"], ["ZTEST", "Z.TEST"], ["TTEST", "T.TEST"], ["FTEST", "F.TEST"], ["CHITEST", "CHISQ.TEST"]]) X[a] = X[b];
  X.HYPGEOMDIST = F((k, n, K, Nn) => X["HYPGEOM.DIST"]([k, n, K, Nn, false]));
  X.NEGBINOMDIST = F((f, s, p) => X["NEGBINOM.DIST"]([f, s, p, false]));

  // ----- finance -----
  const pmtF = (r, n, pv, fv, t) => (r === 0 ? -(pv + fv) / n : -(r * (fv + pv * (1 + r) ** n)) / ((1 + r * t) * ((1 + r) ** n - 1)));
  const fvF = (r, n, pmt, pv, t) => (r === 0 ? -(pv + pmt * n) : -(pv * (1 + r) ** n + pmt * (1 + r * t) * ((1 + r) ** n - 1) / r));
  const ipmtF = (r, per, n, pv, fv, t) => { const pm = pmtF(r, n, pv, fv, t); if (per === 1) return t ? 0 : -pv * r; return t ? (fvF(r, per - 2, pm, pv, 1) - pm) * r : fvF(r, per - 1, pm, pv, 0) * r; };
  Object.assign(X, {
    NPER: F((r, pm, pv, fv = 0, t = 0) => { if (r === 0) return pm === 0 ? E.num : -(pv + fv) / pm; const a = pm * (1 + r * t) - fv * r, b = pv * r + pm * (1 + r * t); return a / b <= 0 ? E.num : Math.log(a / b) / Math.log(1 + r); }),
    RATE: F((n, pm, pv, fv = 0, t = 0, g = 0.1) => { let r = g; for (let i = 0; i < 100; i++) { const f = (x) => (x === 0 ? pv + pm * n + fv : pv * (1 + x) ** n + pm * (1 + x * t) * ((1 + x) ** n - 1) / x + fv); const y = f(r), d = (f(r + 1e-7) - y) / 1e-7; if (!d) break; const nr = r - y / d; if (Math.abs(nr - r) < 1e-10) return nr; r = nr; } return E.num; }),
    IPMT: F((r, per, n, pv, fv = 0, t = 0) => (per < 1 || per > n ? E.num : ipmtF(r, per, n, pv, fv, t))),
    PPMT: F((r, per, n, pv, fv = 0, t = 0) => (per < 1 || per > n ? E.num : pmtF(r, n, pv, fv, t) - ipmtF(r, per, n, pv, fv, t))),
    CUMIPMT: F((r, n, pv, s, e, t) => { if (r <= 0 || n <= 0 || pv <= 0 || s < 1 || e < s || e > n) return E.num; let sum = 0; for (let p = s; p <= e; p++) sum += ipmtF(r, p, n, pv, 0, t); return sum; }),
    CUMPRINC: F((r, n, pv, s, e, t) => { if (r <= 0 || n <= 0 || pv <= 0 || s < 1 || e < s || e > n) return E.num; let sum = 0; const pm = pmtF(r, n, pv, 0, t); for (let p = s; p <= e; p++) sum += pm - ipmtF(r, p, n, pv, 0, t); return sum; }),
    SLN: F((c, s, l) => (l === 0 ? E.div : (c - s) / l)), SYD: F((c, s, l, p) => (l <= 0 || p < 1 || p > l ? E.num : (c - s) * (l - p + 1) * 2 / (l * (l + 1)))),
    DB: F((c, s, l, p, mo = 12) => { if (c < 0 || s < 0 || l <= 0 || p < 1 || mo < 1 || mo > 12) return E.num; const rate = Math.round((1 - (s / c) ** (1 / l)) * 1000) / 1000; let tot = 0, d = 0; for (let i = 1; i <= Math.min(p, l + 1); i++) { d = i === 1 ? c * rate * mo / 12 : i === l + 1 ? (c - tot) * rate * (12 - mo) / 12 : (c - tot) * rate; tot += d; } return d; }),
    DDB: F((c, s, l, p, f = 2) => { if (c < 0 || s < 0 || l <= 0 || p < 1 || p > l || f <= 0) return E.num; let tot = 0, d = 0; for (let i = 1; i <= p; i++) { d = Math.min((c - tot) * (f / l), Math.max(0, c - s - tot)); tot += d; } return d; }),
    MIRR: (a) => { const v = vals(a[0]), fr = N(a[1]), rr = N(a[2]); if (isErr(v)) return v; if (isErr(fr)) return fr; if (isErr(rr)) return rr; const n = v.length; const pos = v.map((x) => Math.max(x, 0)), neg = v.map((x) => Math.min(x, 0)); const npvf = (r, w) => w.reduce((s, x, i) => s + x / (1 + r) ** i, 0); if (!pos.some((x) => x > 0) || !neg.some((x) => x < 0)) return E.div; return ((-npvf(rr, pos) * (1 + rr) ** n) / (npvf(fr, neg) * (1 + fr))) ** (1 / (n - 1)) - 1; },
    XNPV: (a) => { const r = N(a[0]), v = vals(a[1]), d = vals(a[2]); if (isErr(r)) return r; if (isErr(v)) return v; if (isErr(d)) return d; if (v.length !== d.length) return E.num; return v.reduce((s, x, i) => s + x / (1 + r) ** ((d[i] - d[0]) / 365), 0); },
    XIRR: (a) => { const v = vals(a[0]), d = vals(a[1]); if (isErr(v)) return v; if (isErr(d)) return d; if (v.length !== d.length || !v.some((x) => x > 0) || !v.some((x) => x < 0)) return E.num; let r = a[2] === undefined ? 0.1 : N(a[2]); const f = (x) => v.reduce((s, q, i) => s + q / (1 + x) ** ((d[i] - d[0]) / 365), 0); for (let i = 0; i < 200; i++) { const y = f(r), dy = (f(r + 1e-7) - y) / 1e-7; if (!dy) break; const nr = r - y / dy; if (!Number.isFinite(nr) || nr <= -1) return E.num; if (Math.abs(nr - r) < 1e-10) return nr; r = nr; } return E.num; },
    EFFECT: F((r, n) => (r <= 0 || n < 1 ? E.num : (1 + r / intg(n)) ** intg(n) - 1)), NOMINAL: F((r, n) => (r <= 0 || n < 1 ? E.num : intg(n) * ((1 + r) ** (1 / intg(n)) - 1))),
    ISPMT: F((r, per, n, pv) => -pv * r * (1 - per / n)),
    FVSCHEDULE: (a) => { const p = N(a[0]), s = vals(a[1]); if (isErr(p)) return p; if (isErr(s)) return s; return s.reduce((t, r) => t * (1 + r), p); },
    PDURATION: F((r, pv, fv) => (r <= 0 || pv <= 0 || fv <= 0 ? E.num : Math.log(fv / pv) / Math.log(1 + r))), RRI: F((n, pv, fv) => (n <= 0 || pv === 0 ? E.num : (fv / pv) ** (1 / n) - 1)),
    DOLLARDE: F((d, f) => { f = intg(f); if (f < 0) return E.num; if (f === 0) return E.div; const s = Math.sign(d), a = Math.abs(d), i = Math.floor(a), fr = (a - i) * 10 ** Math.ceil(Math.log10(f)); return s * (i + fr / f); }),
    DOLLARFR: F((d, f) => { f = intg(f); if (f < 0) return E.num; if (f === 0) return E.div; const s = Math.sign(d), a = Math.abs(d), i = Math.floor(a); return s * (i + (a - i) * f / 10 ** Math.ceil(Math.log10(f))); }),
  });

  // ----- dates -----
  const parts = (n) => { const d = fromSerial(n); return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() }; };
  const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const dim = (y, m) => [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  const days360 = (s, e, eu) => { const a = parts(s), b = parts(e); let d1 = a.d, d2 = b.d; if (eu) { d1 = Math.min(d1, 30); d2 = Math.min(d2, 30); } else { const lastA = a.d === dim(a.y, a.m); if (lastA) d1 = 30; if (d2 === 31 && d1 >= 30) d2 = 30; } return (b.y - a.y) * 360 + (b.m - a.m) * 30 + (d2 - d1); };
  const weekendMask = (w) => { if (w === undefined) return [0, 6]; if (typeof w === "string") { if (!/^[01]{7}$/.test(w)) return null; return [...w].map((c, i) => (c === "1" ? (i + 1) % 7 : -1)).filter((x) => x >= 0); } const T = { 1: [6, 0], 2: [0, 1], 3: [1, 2], 4: [2, 3], 5: [3, 4], 6: [4, 5], 7: [5, 6], 11: [0], 12: [1], 13: [2], 14: [3], 15: [4], 16: [5], 17: [6] }; return T[w] || null; };
  const intlWork = (n, wk, hol) => !wk.includes(fromSerial(n).getDay()) && !hol.has(n);
  const holSet = (x) => new Set(x === undefined ? [] : flatVals([x]).filter((v) => typeof v === "number").map(Math.floor));
  Object.assign(X, {
    DAYS360: F((s, e, m = 0) => days360(Math.floor(s), Math.floor(e), !!m)),
    YEARFRAC: F((s, e, b = 0) => {
      s = Math.floor(s); e = Math.floor(e); if (s > e) [s, e] = [e, s]; b = intg(b);
      if (b === 0) return days360(s, e, false) / 360; if (b === 4) return days360(s, e, true) / 360; if (b === 2) return (e - s) / 360; if (b === 3) return (e - s) / 365; if (b !== 1) return E.num;
      const A = parts(s), B = parts(e); if (A.y === B.y) return (e - s) / (isLeap(A.y) ? 366 : 365);
      let tot = 0; for (let y = A.y; y <= B.y; y++) tot += isLeap(y) ? 366 : 365; return (e - s) / (tot / (B.y - A.y + 1));
    }),
    TIMEVALUE: scalar((t) => { const m = /(\d{1,2}):(\d{2})(?::(\d{2}(?:[.,]\d+)?))?\s*([AaPp][Mm])?/.exec(str(t)); if (!m) return E.val; let hh = +m[1]; const ap = m[4]?.toUpperCase(); if (ap === "PM" && hh < 12) hh += 12; if (ap === "AM" && hh === 12) hh = 0; if (hh > 23 || +m[2] > 59) return E.val; return (hh * 3600 + +m[2] * 60 + parseFloat((m[3] || "0").replace(",", "."))) / 86400; }),
    "NETWORKDAYS.INTL": (a) => { const s = Math.floor(N(a[0])), e = Math.floor(N(a[1])); if (Number.isNaN(s) || Number.isNaN(e)) return E.val; const wk = weekendMask(a[2] === undefined ? undefined : c0(a[2])); if (!wk) return E.num; const hol = holSet(a[3]); let n = 0; for (let d = Math.min(s, e); d <= Math.max(s, e); d++) if (intlWork(d, wk, hol)) n++; return s <= e ? n : -n; },
    "WORKDAY.INTL": (a) => { let d = Math.floor(N(a[0])), k = N(a[1]); if (isErr(k) || Number.isNaN(d)) return E.val; const wk = weekendMask(a[2] === undefined ? undefined : c0(a[2])); if (!wk) return E.num; const hol = holSet(a[3]), st = k < 0 ? -1 : 1; k = Math.abs(k); let guard = 0; while (k > 0 && guard++ < 1e5) { d += st; if (intlWork(d, wk, hol)) k--; } return d; },
  });

  // ----- texte -----
  const delims = (d) => flatVals([d]).map(str).filter((x) => x !== "");
  const findDelim = (t, ds, from, ci) => { let best = -1, bl = 0; const T = ci ? t.toLowerCase() : t; for (const d of ds) { const i = T.indexOf(ci ? d.toLowerCase() : d, from); if (i >= 0 && (best < 0 || i < best)) { best = i; bl = d.length; } } return best < 0 ? null : { i: best, l: bl }; };
  const splitBy = (t, ds, ci) => { const out = []; let p = 0; for (;;) { const f = findDelim(t, ds, p, ci); if (!f) { out.push(t.slice(p)); break; } out.push(t.slice(p, f.i)); p = f.i + f.l; } return out; };
  const textCut = (before) => (a) => {
    const t = str(c0(a[0])), ds = delims(a[1]), n = a[2] === undefined ? 1 : N(a[2]), ci = N(a[3], 0) === 1, me = N(a[4], 0) === 1, nf = a[5];
    if (!ds.length) return before ? "" : t; if (!n || isErr(n)) return E.val;
    const pos = []; { let p = 0; for (;;) { const f = findDelim(t, ds, p, ci); if (!f) break; pos.push(f); p = f.i + Math.max(1, f.l); } }
    const idx = n > 0 ? n - 1 : pos.length + n; const hit = pos[idx];
    if (!hit) { if (me && Math.abs(n) === pos.length + 1) return before ? t : ""; return nf !== undefined ? nf : E.na; }
    return before ? t.slice(0, hit.i) : t.slice(hit.i + hit.l);
  };
  const rx = (pat, fl) => { try { return new RegExp(str(pat), fl); } catch { return null; } };
  Object.assign(X, {
    TEXTBEFORE: textCut(true), TEXTAFTER: textCut(false),
    TEXTSPLIT: (a) => {
      const t = str(c0(a[0])), cd = delims(a[1]), rd = a[2] === undefined ? [] : delims(a[2]), ign = a[3] !== undefined && truthy(c0(a[3])) === true, ci = N(a[4], 0) === 1, pad = a[5] === undefined ? E.na : c0(a[5]);
      let rs = rd.length ? splitBy(t, rd, ci) : [t]; let g = rs.map((r) => (cd.length ? splitBy(r, cd, ci) : [r]));
      if (ign) { g = g.map((r) => r.filter((x) => x !== "")).filter((r) => r.length); }
      const w = Math.max(...g.map((r) => r.length), 1); return arr(g.map((r) => [...r, ...new Array(w - r.length).fill(pad)]));
    },
    FIXED: scalar((n, d, nc) => { const v = num(n), dec = d === undefined ? 2 : num(d); if (isErr(v)) return v; if (isErr(dec)) return dec; const r = Math.round(v * 10 ** Math.max(dec, 0)) / 10 ** Math.max(dec, 0); return r.toLocaleString("fr-FR", { minimumFractionDigits: Math.max(dec, 0), maximumFractionDigits: Math.max(dec, 0), useGrouping: !(nc !== undefined && truthy(nc) === true) }); }),
    DOLLAR: scalar((n, d) => { const v = num(n), dec = d === undefined ? 2 : num(d); if (isErr(v)) return v; return v.toLocaleString("fr-FR", { minimumFractionDigits: Math.max(dec, 0), maximumFractionDigits: Math.max(dec, 0) }) + " €"; }),
    UNICODE: scalar((t) => { const s = str(t); return s ? s.codePointAt(0) : E.val; }), ASC: scalar((t) => str(t)), DBCS: scalar((t) => str(t)),
    VALUETOTEXT: scalar((v) => str(v)), ARRAYTOTEXT: (a) => rows(a[0]).map((r) => r.map(str).join(", ")).join("; "),
    REGEXTEST: scalar((t, p, f) => { const r = rx(p, f !== undefined && num(f) === 1 ? "i" : ""); return r ? r.test(str(t)) : E.val; }),
    REGEXEXTRACT: (a) => { const t = str(c0(a[0])), mode = N(a[2], 0), r = rx(c0(a[1]), (N(a[3], 0) === 1 ? "i" : "") + (mode === 1 ? "g" : "")); if (!r) return E.val; if (mode === 1) { const m = t.match(r); return m ? col(m) : E.na; } const m = r.exec(t); if (!m) return E.na; return mode === 2 ? row(m.slice(1)) : m[0]; },
    REGEXREPLACE: (a) => { const t = str(c0(a[0])), occ = N(a[3], 0), r = rx(c0(a[1]), (N(a[4], 0) === 1 ? "i" : "") + (occ === 0 ? "g" : "")); if (!r) return E.val; const rep = str(c0(a[2])).replace(/\$(\d+)/g, "$$$1"); if (occ <= 0) return t.replace(r, rep); let k = 0; return t.replace(new RegExp(r.source, r.flags.replace("g", "") + "g"), (m, ...g) => (++k === occ ? rep.replace(/\$(\d+)/g, (_, i) => g[+i - 1] ?? "") : m)); },
  });
  for (const [a, b] of [["LENB", "LEN"], ["LEFTB", "LEFT"], ["RIGHTB", "RIGHT"], ["MIDB", "MID"], ["FINDB", "FIND"], ["SEARCHB", "SEARCH"], ["REPLACEB", "REPLACE"]]) alias(a, b);

  // ----- information -----
  const errNum = { "#NULL!": 1, "#DIV/0!": 2, "#VALUE!": 3, "#REF!": 4, "#NAME?": 5, "#NUM!": 6, "#N/A": 7 };
  Object.assign(X, {
    ISREF: (a) => a[0] instanceof Rng && !!a[0].meta, TYPE: (a) => { const v = a[0]; if (v instanceof Rng && (v.h > 1 || v.w > 1) && !v.single) return 64; const x = c0(v); return isErr(x) ? 16 : typeof x === "number" ? 1 : typeof x === "boolean" ? 4 : typeof x === "string" ? 2 : 1; },
    "ERROR.TYPE": (a) => { const x = c0(a[0]); return isErr(x) ? errNum[x.code] || E.na : E.na; }, AREAS: () => 1, HYPERLINK: (a) => (a[1] !== undefined ? c0(a[1]) : c0(a[0])),
    SHEET: (a, ctx) => (a.length ? E.na : (ctx?.si ?? 0) + 1),
  });

  // ----- recherche et matrices -----
  const approx = (key, L) => { let lo = 0, hi = L.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (h.cmp(L[m], key) <= 0) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
  Object.assign(X, {
    LOOKUP: (a) => {
      const key = c0(a[0]), lv = a[1]; let L, R; const rr = rows(lv);
      if (a[2] !== undefined) { L = rr.flat(); R = rows(a[2]).flat(); } else if (rr.length > rr[0].length) { L = rr.map((r) => r[0]); R = rr.map((r) => r[r.length - 1]); } else { L = rr[0]; R = rr[rr.length - 1]; }
      const i = approx(key, L); return i < 0 ? E.na : R[i] ?? E.na;
    },
    XMATCH: (a) => {
      const key = c0(a[0]), L = rows(a[1]).flat(), mode = N(a[2], 0), sm = N(a[3], 1); const idx = L.map((_, i) => i); if (sm < 0) idx.reverse();
      const eq = (v) => (mode === 2 && typeof key === "string" ? criterion(key)(v) : v != null && h.cmp(v, key) === 0);
      for (const i of idx) if (eq(L[i])) return i + 1;
      if (mode === 1 || mode === -1) { let best = -1; for (const i of idx) { const v = L[i]; if (v == null || typeof v !== typeof key) continue; const c = h.cmp(v, key); if ((mode === -1 && c < 0 && (best < 0 || h.cmp(v, L[best]) > 0)) || (mode === 1 && c > 0 && (best < 0 || h.cmp(v, L[best]) < 0))) best = i; } if (best >= 0) return best + 1; }
      return E.na;
    },
    VSTACK: (a) => { const out = []; const w = Math.max(...a.map((x) => rows(x)[0].length)); for (const x of a) for (const r of rows(x)) out.push([...r, ...new Array(w - r.length).fill(E.na)]); return arr(out); },
    HSTACK: (a) => { const hgt = Math.max(...a.map((x) => rows(x).length)); return arr(Array.from({ length: hgt }, (_, i) => a.flatMap((x) => { const r = rows(x); return r[i] ?? new Array(r[0].length).fill(E.na); }))); },
    TAKE: (a) => { const r = rows(a[0]), n = N(a[1]), m = a[2] === undefined ? undefined : N(a[2]); if (isErr(n)) return n; const sl = (v, k) => (k === undefined ? v : k >= 0 ? v.slice(0, k) : v.slice(k)); const o = sl(r, n).map((q) => sl(q, m)); return o.length && o[0].length ? arr(o) : E.val; },
    DROP: (a) => { const r = rows(a[0]), n = N(a[1], 0), m = N(a[2], 0); const dr = (v, k) => (k >= 0 ? v.slice(k) : v.slice(0, v.length + k)); const o = dr(r, n).map((q) => dr(q, m)); return o.length && o[0].length ? arr(o) : E.val; },
    CHOOSECOLS: (a) => { const r = rows(a[0]), w = r[0].length; const ix = a.slice(1).flatMap((x) => flatVals([x]).map(num)); if (ix.some((i) => isErr(i) || !i || Math.abs(i) > w)) return E.val; return arr(r.map((q) => ix.map((i) => q[i > 0 ? i - 1 : w + i]))); },
    CHOOSEROWS: (a) => { const r = rows(a[0]), n = r.length; const ix = a.slice(1).flatMap((x) => flatVals([x]).map(num)); if (ix.some((i) => isErr(i) || !i || Math.abs(i) > n)) return E.val; return arr(ix.map((i) => r[i > 0 ? i - 1 : n + i])); },
    TOCOL: (a) => { const ign = N(a[1], 0), byCol = a[2] !== undefined && truthy(c0(a[2])) === true; const r = rows(a[0]); let v = byCol ? r[0].flatMap((_, j) => r.map((q) => q[j])) : r.flat(); if (ign === 1 || ign === 3) v = v.filter((x) => x != null && x !== ""); if (ign === 2 || ign === 3) v = v.filter((x) => !isErr(x)); return col(v); },
    TOROW: (a) => { const ign = N(a[1], 0), byCol = a[2] !== undefined && truthy(c0(a[2])) === true; const r = rows(a[0]); let v = byCol ? r[0].flatMap((_, j) => r.map((q) => q[j])) : r.flat(); if (ign === 1 || ign === 3) v = v.filter((x) => x != null && x !== ""); if (ign === 2 || ign === 3) v = v.filter((x) => !isErr(x)); return row(v); },
    WRAPROWS: (a) => { const v = rows(a[0]).flat(), n = N(a[1]), pad = a[2] === undefined ? E.na : c0(a[2]); if (isErr(n) || n < 1) return E.num; const o = []; for (let i = 0; i < v.length; i += n) { const q = v.slice(i, i + n); while (q.length < n) q.push(pad); o.push(q); } return arr(o); },
    WRAPCOLS: (a) => { const v = rows(a[0]).flat(), n = N(a[1]), pad = a[2] === undefined ? E.na : c0(a[2]); if (isErr(n) || n < 1) return E.num; const k = Math.ceil(v.length / n); const o = Array.from({ length: n }, (_, i) => Array.from({ length: k }, (_, j) => (j * n + i < v.length ? v[j * n + i] : pad))); return arr(o); },
    EXPAND: (a) => { const r = rows(a[0]), R = N(a[1], r.length), C = a[2] === undefined ? r[0].length : N(a[2]), pad = a[3] === undefined ? E.na : c0(a[3]); if (R < r.length || C < r[0].length) return E.val; return arr(Array.from({ length: R }, (_, i) => Array.from({ length: C }, (_, j) => (r[i]?.[j] !== undefined ? r[i][j] : pad)))); },
  });

  // ----- ingénierie : conversions de base, bits, complexes -----
  const baseOut = (n, radix, pl, bits) => { // complément à deux sur 10 chiffres (40 bits pour la binaire : 10 chiffres)
    const lim = 2 ** bits; if (n < -lim / 2 || n >= lim / 2) return E.num; const v = n < 0 ? n + lim : n; let s = v.toString(radix).toUpperCase();
    if (pl !== undefined) { if (pl < 0 || pl < s.length) return n < 0 ? s : E.num; s = s.padStart(pl, "0"); } return s;
  };
  const baseIn = (t, radix, bits) => { const s = str(t).trim().toUpperCase(); if (s.length > 10 || !s) return s ? E.num : 0; const digs = "0123456789ABCDEF".slice(0, radix); if ([...s].some((c) => !digs.includes(c))) return E.num; let v = parseInt(s, radix); if (s.length === 10 && v >= 2 ** bits / 2) v -= 2 ** bits; return v; };
  const BITS = { 2: 10, 8: 30, 16: 40 };
  for (const [fromR, fromN] of [[2, "BIN"], [8, "OCT"], [10, "DEC"], [16, "HEX"]]) {
    for (const [toR, toN] of [[2, "BIN"], [8, "OCT"], [10, "DEC"], [16, "HEX"]]) {
      if (fromR === toR) continue;
      X[`${fromN}2${toN}`] = scalar((t, pl) => {
        const v = fromR === 10 ? (() => { const n = num(t); return isErr(n) ? n : Math.trunc(n); })() : baseIn(t, fromR, BITS[fromR]); if (isErr(v)) return v;
        if (toR === 10) return v; const p = pl === undefined ? undefined : num(pl); if (isErr(p)) return p;
        return baseOut(v, toR, p, BITS[toR]);
      });
    }
  }
  const bit = (f) => F((a, b) => (a < 0 || b < 0 || a >= 2 ** 48 || b >= 2 ** 48 || a !== intg(a) || b !== intg(b) ? E.num : Number(f(BigInt(a), BigInt(b)))));
  Object.assign(X, {
    BITAND: bit((a, b) => a & b), BITOR: bit((a, b) => a | b), BITXOR: bit((a, b) => a ^ b),
    BITLSHIFT: F((a, n) => (a < 0 || a >= 2 ** 48 || Math.abs(n) > 53 ? E.num : n >= 0 ? a * 2 ** n : Math.floor(a / 2 ** -n))), BITRSHIFT: F((a, n) => (a < 0 || a >= 2 ** 48 || Math.abs(n) > 53 ? E.num : n >= 0 ? Math.floor(a / 2 ** n) : a * 2 ** -n)),
    DELTA: F((a, b = 0) => (a === b ? 1 : 0)), GESTEP: F((a, s = 0) => (a >= s ? 1 : 0)),
  });
  const cx = (t) => { // "a+bi" -> {re, im, suf}
    if (typeof t === "number") return { re: t, im: 0, suf: "i" }; const s = str(t).replace(/\s/g, ""); if (!s) return { re: 0, im: 0, suf: "i" };
    const m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)?(?:([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)?([ij]))?$/.exec(s); if (!m) return null;
    if (m[3]) { const im = m[2] === undefined ? (m[1] ? 0 : 1) : parseFloat(m[2]); if (m[2] === undefined && m[1] && /^[+-]?$/.test("")) return null; return { re: m[1] ? parseFloat(m[1]) : 0, im: m[2] === undefined && !m[1] ? 1 : m[2] === undefined ? 1 : im, suf: m[3] }; }
    const q = /^([+-]?(?:\d+\.?\d*|\.\d+)?)([ij])$/.exec(s); if (q) return { re: 0, im: q[1] === "" || q[1] === "+" ? 1 : q[1] === "-" ? -1 : parseFloat(q[1]), suf: q[2] };
    return { re: parseFloat(s), im: 0, suf: "i" };
  };
  const cstr = (re, im, suf = "i") => { const f = (v) => String(+v.toPrecision(15)); if (!im) return f(re); const ip = im === 1 ? "" : im === -1 ? "-" : f(im); return (re ? f(re) + (im > 0 ? "+" : "") : "") + ip + suf; };
  const cop = (f) => (a) => { const z = a.map((x) => cx(c0(x))); if (z.some((q) => !q)) return E.num; const r = f(z); return typeof r === "number" ? r : cstr(r.re, r.im, z[0].suf); };
  Object.assign(X, {
    COMPLEX: F((re, im, suf = "i") => (suf !== "i" && suf !== "j" ? E.val : cstr(re, im, suf))),
    IMREAL: cop(([z]) => z.re), IMAGINARY: cop(([z]) => z.im), IMABS: cop(([z]) => Math.hypot(z.re, z.im)), IMARGUMENT: cop(([z]) => (z.re === 0 && z.im === 0 ? E.div : Math.atan2(z.im, z.re))),
    IMCONJUGATE: cop(([z]) => ({ re: z.re, im: -z.im })), IMSUM: cop((z) => ({ re: z.reduce((s, q) => s + q.re, 0), im: z.reduce((s, q) => s + q.im, 0) })),
    IMSUB: cop(([a, b]) => ({ re: a.re - b.re, im: a.im - b.im })), IMPRODUCT: cop((z) => z.reduce((p, q) => ({ re: p.re * q.re - p.im * q.im, im: p.re * q.im + p.im * q.re }))),
    IMDIV: cop(([a, b]) => { const d = b.re ** 2 + b.im ** 2; return d ? { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d } : E.num; }),
    IMSQRT: cop(([z]) => { const r = Math.hypot(z.re, z.im), a = Math.atan2(z.im, z.re); return { re: Math.sqrt(r) * Math.cos(a / 2), im: Math.sqrt(r) * Math.sin(a / 2) }; }),
    IMEXP: cop(([z]) => ({ re: Math.exp(z.re) * Math.cos(z.im), im: Math.exp(z.re) * Math.sin(z.im) })), IMLN: cop(([z]) => ({ re: Math.log(Math.hypot(z.re, z.im)), im: Math.atan2(z.im, z.re) })),
  });
  const UNITS = { m: ["l", 1], mi: ["l", 1609.344], in: ["l", 0.0254], ft: ["l", 0.3048], yd: ["l", 0.9144], km: ["l", 1000], cm: ["l", 0.01], mm: ["l", 0.001], Nmi: ["l", 1852],
    g: ["m", 1], kg: ["m", 1000], lbm: ["m", 453.59237], ozm: ["m", 28.349523125], mg: ["m", 0.001], sg: ["m", 14593.9029372],
    sec: ["t", 1], s: ["t", 1], min: ["t", 60], hr: ["t", 3600], day: ["t", 86400], yr: ["t", 31557600],
    l: ["v", 1], L: ["v", 1], lt: ["v", 1], ml: ["v", 0.001], gal: ["v", 3.785411784], qt: ["v", 0.946352946], pt: ["v", 0.473176473], tsp: ["v", 0.00492892159375], tbs: ["v", 0.01478676478125], cup: ["v", 0.2365882365],
    J: ["e", 1], cal: ["e", 4.184], kJ: ["e", 1000], Wh: ["e", 3600], kWh: ["e", 3.6e6], BTU: ["e", 1055.05585262], eV: ["e", 1.602176634e-19],
    W: ["p", 1], kW: ["p", 1000], HP: ["p", 745.69987158227], N: ["f", 1], lbf: ["f", 4.4482216152605], dyn: ["f", 1e-5],
    Pa: ["pr", 1], kPa: ["pr", 1000], atm: ["pr", 101325], mmHg: ["pr", 133.322387415], bar: ["pr", 1e5], psi: ["pr", 6894.757293168], Torr: ["pr", 133.322368421],
    "m/s": ["sp", 1], "km/h": ["sp", 1 / 3.6], mph: ["sp", 0.44704], kn: ["sp", 0.514444444], ha: ["a", 10000], "m2": ["a", 1], acre: ["a", 4046.8564224] };
  X.CONVERT = scalar((v, f, t) => {
    const n = num(v); if (isErr(n)) return n; f = str(f); t = str(t); const T = { C: "C", F: "F", K: "K", kel: "K", cel: "C", fah: "F" };
    if (T[f] && T[t]) { const k = T[f] === "C" ? n + 273.15 : T[f] === "F" ? (n - 32) * 5 / 9 + 273.15 : n; return T[t] === "C" ? k - 273.15 : T[t] === "F" ? (k - 273.15) * 9 / 5 + 32 : k; }
    const a = UNITS[f], b = UNITS[t]; if (!a || !b || a[0] !== b[0]) return E.na; return n * a[1] / b[1];
  });

  // ----- fonctions de base de données (BD*) -----
  const dbRecords = (a) => {
    const t = rows(a[0]), hdr = t[0]; if (!hdr || t.length < 2) return null; const fld = c0(a[1]); let ci = typeof fld === "number" ? fld - 1 : hdr.findIndex((q) => str(q).toLowerCase() === str(fld).toLowerCase());
    if (ci < 0 || ci >= hdr.length) return null; const cr = rows(a[2]), ch = cr[0];
    const conds = cr.slice(1).filter((r) => r.some((x) => x != null && x !== ""));
    const ok = (rec) => !conds.length || conds.some((r) => r.every((cv, k) => { if (cv == null || cv === "") return true; const j = hdr.findIndex((q) => str(q).toLowerCase() === str(ch[k]).toLowerCase()); if (j < 0) return false; return criterion(typeof cv === "string" ? cv : cv)(rec[j]); }));
    return t.slice(1).filter(ok).map((r) => r[ci]);
  };
  const dbf = (f) => (a) => { const v = dbRecords(a); return v === null ? E.val : f(v); };
  const dn = (v) => v.filter((x) => typeof x === "number");
  Object.assign(X, {
    DSUM: dbf((v) => dn(v).reduce((s, x) => s + x, 0)), DCOUNT: dbf((v) => dn(v).length), DCOUNTA: dbf((v) => v.filter((x) => x != null && x !== "").length),
    DAVERAGE: dbf((v) => { const n = dn(v); return n.length ? mean(n) : E.div; }), DMAX: dbf((v) => { const n = dn(v); return n.length ? Math.max(...n) : 0; }), DMIN: dbf((v) => { const n = dn(v); return n.length ? Math.min(...n) : 0; }),
    DPRODUCT: dbf((v) => dn(v).reduce((s, x) => s * x, 1)), DGET: dbf((v) => (v.length === 0 ? E.val : v.length > 1 ? E.num : v[0])),
    DSTDEV: dbf((v) => { const n = dn(v); return n.length < 2 ? E.div : Math.sqrt(n.reduce((s, x) => s + (x - mean(n)) ** 2, 0) / (n.length - 1)); }), DSTDEVP: dbf((v) => { const n = dn(v); return n.length < 1 ? E.div : Math.sqrt(n.reduce((s, x) => s + (x - mean(n)) ** 2, 0) / n.length); }),
    DVAR: dbf((v) => { const n = dn(v); return n.length < 2 ? E.div : n.reduce((s, x) => s + (x - mean(n)) ** 2, 0) / (n.length - 1); }), DVARP: dbf((v) => { const n = dn(v); return n.length < 1 ? E.div : n.reduce((s, x) => s + (x - mean(n)) ** 2, 0) / n.length; }),
  });

  return X;
}

// Noms français des fonctions ajoutées (nom français → nom anglais).
export const EXTRA_FR = {
  DETERMAT: "MDETERM", INVERSEMAT: "MINVERSE", PRODUITMAT: "MMULT", "MATRICE.UNITAIRE": "MUNIT", ARABE: "ARABIC", "PLAFOND.MATH": "CEILING.MATH", "PLANCHER.MATH": "FLOOR.MATH", AGREGAT: "AGGREGATE", "RACINE.PI": "SQRTPI",
  "SOMME.X2MY2": "SUMX2MY2", "SOMME.X2PY2": "SUMX2PY2", "SOMME.XMY2": "SUMXMY2", "COEFFICIENT.ASYMETRIE": "SKEW", "COEFFICIENT.ASYMETRIE.P": "SKEW.P", KURTOSIS: "KURT", "ECART.MOYEN": "AVEDEV", "SOMME.CARRES.ECARTS": "DEVSQ",
  "MOYENNE.HARMONIQUE": "HARMEAN", "MOYENNE.GEOMETRIQUE": "GEOMEAN", "MOYENNE.REDUITE": "TRIMMEAN", "CENTREE.REDUITE": "STANDARDIZE", "CENTILE.INCLURE": "PERCENTILE.INC", "CENTILE.EXCLURE": "PERCENTILE.EXC",
  "QUARTILE.INCLURE": "QUARTILE.INC", "QUARTILE.EXCLURE": "QUARTILE.EXC", "RANG.POURCENTAGE": "PERCENTRANK", "RANG.POURCENTAGE.INCLURE": "PERCENTRANK.INC", "RANG.POURCENTAGE.EXCLURE": "PERCENTRANK.EXC", "MODE.MULTIPLE": "MODE.MULT",
  "COVARIANCE.PEARSON": "COVARIANCE.P", "COVARIANCE.STANDARD": "COVARIANCE.S", "ERREUR.TYPE.XY": "STEYX", "PREVISION.LINEAIRE": "FORECAST.LINEAR", FREQUENCE: "FREQUENCY", PROBABILITE: "PROB", DROITEREG: "LINEST", LOGREG: "LOGEST", TENDANCE: "TREND", CROISSANCE: "GROWTH",
  "LOI.NORMALE.N": "NORM.DIST", "LOI.NORMALE.STANDARD.N": "NORM.S.DIST", "LOI.NORMALE.INVERSE.N": "NORM.INV", "LOI.NORMALE.STANDARD.INVERSE.N": "NORM.S.INV", "LOI.NORMALE": "NORMDIST", "LOI.NORMALE.STANDARD": "NORMSDIST", "LOI.NORMALE.INVERSE": "NORMINV", "LOI.NORMALE.STANDARD.INVERSE": "NORMSINV",
  "LOI.LOGNORMALE.N": "LOGNORM.DIST", "LOI.LOGNORMALE.INVERSE.N": "LOGNORM.INV", "LOI.GAMMA.N": "GAMMA.DIST", LNGAMMA: "GAMMALN", "LOI.GAMMA.INVERSE.N": "GAMMA.INV", "LOI.BETA.N": "BETA.DIST", "BETA.INVERSE.N": "BETA.INV",
  "LOI.STUDENT.N": "T.DIST", "LOI.STUDENT.BILATERALE": "T.DIST.2T", "LOI.STUDENT.DROITE": "T.DIST.RT", "LOI.STUDENT.INVERSE.N": "T.INV", "LOI.STUDENT.INVERSE.BILATERALE": "T.INV.2T", "LOI.KHIDEUX.N": "CHISQ.DIST", "LOI.KHIDEUX.DROITE": "CHISQ.DIST.RT",
  "LOI.KHIDEUX.INVERSE": "CHISQ.INV", "LOI.KHIDEUX.INVERSE.DROITE": "CHISQ.INV.RT", "LOI.F.N": "F.DIST", "LOI.F.DROITE": "F.DIST.RT", "INVERSE.LOI.F.N": "F.INV", "INVERSE.LOI.F.DROITE": "F.INV.RT",
  "LOI.BINOMIALE.N": "BINOM.DIST", "LOI.BINOMIALE.INVERSE": "BINOM.INV", "LOI.POISSON.N": "POISSON.DIST", "LOI.EXPONENTIELLE.N": "EXPON.DIST", "LOI.WEIBULL.N": "WEIBULL.DIST", "LOI.HYPERGEOMETRIQUE.N": "HYPGEOM.DIST", "LOI.BINOMIALE.NEG.N": "NEGBINOM.DIST",
  "INTERVALLE.CONFIANCE.NORMAL": "CONFIDENCE.NORM", "INTERVALLE.CONFIANCE.STUDENT": "CONFIDENCE.T", "FISHER.INVERSE": "FISHERINV", "TEST.Z": "Z.TEST", "TEST.STUDENT": "T.TEST", "TEST.F": "F.TEST", "TEST.KHIDEUX": "CHISQ.TEST",
  NPM: "NPER", TAUX: "RATE", INTPER: "IPMT", PRINCPER: "PPMT", "CUMUL.INTER": "CUMIPMT", "CUMUL.PRINCPER": "CUMPRINC", AMORLIN: "SLN", AMORANN: "SYD", TRIM: "MIRR", "VAN.PAIEMENTS": "XNPV", "TRI.PAIEMENTS": "XIRR",
  "TAUX.EFFECTIF": "EFFECT", "TAUX.NOMINAL": "NOMINAL", "VC.PAIEMENTS": "FVSCHEDULE", "TAUX.INT.EQUIV": "RRI", "PRIX.DEC": "DOLLARDE", "PRIX.FRAC": "DOLLARFR",
  JOURS360: "DAYS360", "FRACTION.ANNEE": "YEARFRAC", TEMPSVAL: "TIMEVALUE", "NB.JOURS.OUVRES.INTL": "NETWORKDAYS.INTL", "SERIE.JOUR.OUVRE.INTL": "WORKDAY.INTL",
  "TEXTE.AVANT": "TEXTBEFORE", "TEXTE.APRES": "TEXTAFTER", "DIVISER.TEXTE": "TEXTSPLIT", CTXT: "FIXED", DEVISE: "DOLLAR", ESTREF: "ISREF", "TYPE.ERREUR": "ERROR.TYPE", FEUILLE: "SHEET",
  RECHERCHE: "LOOKUP", EQUIVX: "XMATCH", PRENDRE: "TAKE", EXCLURE: "DROP", "ASSEMB.V": "VSTACK", "ASSEMB.H": "HSTACK", CHOISIRCOLS: "CHOOSECOLS", CHOISIRLIGNES: "CHOOSEROWS", "EN.COLONNE": "TOCOL", "EN.LIGNE": "TOROW", DEVELOPPER: "EXPAND",
  REDUIRE: "REDUCE", BALAYER: "SCAN", PARLIGNE: "BYROW", PARCOL: "BYCOL", CREERTABLEAU: "MAKEARRAY",
  BINDEC: "BIN2DEC", BINHEX: "BIN2HEX", BINOCT: "BIN2OCT", DECBIN: "DEC2BIN", DECHEX: "DEC2HEX", DECOCT: "DEC2OCT", HEXBIN: "HEX2BIN", HEXDEC: "HEX2DEC", HEXOCT: "HEX2OCT", OCTBIN: "OCT2BIN", OCTDEC: "OCT2DEC", OCTHEX: "OCT2HEX",
  BITET: "BITAND", BITOU: "BITOR", BITOUEXCLUSIF: "BITXOR", BITDECALG: "BITLSHIFT", BITDECALD: "BITRSHIFT", "SUP.SEUIL": "GESTEP", COMPLEXE: "COMPLEX", "SOMME.COMPLEXES": "IMSUM", "MODULE.COMPLEXE": "IMABS", "PARTIE.REELLE": "IMREAL", "PARTIE.IMAGINAIRE": "IMAGINARY",
  "PRODUIT.COMPLEXE": "IMPRODUCT", "DIFFERENCE.COMPLEXE": "IMSUB", "QUOTIENT.COMPLEXE": "IMDIV", "CONJUGUE.COMPLEXE": "IMCONJUGATE", "ARGUMENT.COMPLEXE": "IMARGUMENT",
  BDSOMME: "DSUM", BDECARTYPEP: "DSTDEVP", BDVARP: "DVARP", BDNB: "DCOUNT", BDNBVAL: "DCOUNTA", BDMOYENNE: "DAVERAGE", BDMAX: "DMAX", BDMIN: "DMIN", BDLIRE: "DGET", BDPRODUIT: "DPRODUCT", BDECARTYPE: "DSTDEV", BDVAR: "DVAR",
};
