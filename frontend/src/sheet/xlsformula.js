// Décompilation des formules binaires BIFF8 (jetons « ptg ») d'un classeur .xls en texte de formule du Tableur (noms anglais).
import { colName } from "./engine.js";

const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const f64 = (b, o) => new DataView(b.buffer, b.byteOffset + o, 8).getFloat64(0, true);

// Table des fonctions BIFF (indice → nom).
const NAMES = `0 COUNT|1 IF|2 ISNA|3 ISERROR|4 SUM|5 AVERAGE|6 MIN|7 MAX|8 ROW|9 COLUMN|10 NA|11 NPV|12 STDEV|13 DOLLAR|14 FIXED|15 SIN|16 COS|17 TAN|18 ATAN|19 PI|20 SQRT|21 EXP|22 LN|23 LOG10|24 ABS|25 INT|26 SIGN|27 ROUND|28 LOOKUP|29 INDEX|30 REPT|31 MID|32 LEN|33 VALUE|34 TRUE|35 FALSE|36 AND|37 OR|38 NOT|39 MOD|46 VAR|48 TEXT|49 LINEST|50 TREND|56 PV|57 FV|58 NPER|59 PMT|60 RATE|61 MIRR|62 IRR|63 RAND|64 MATCH|65 DATE|66 TIME|67 DAY|68 MONTH|69 YEAR|70 WEEKDAY|71 HOUR|72 MINUTE|73 SECOND|74 NOW|75 AREAS|76 ROWS|77 COLUMNS|78 OFFSET|82 SEARCH|83 TRANSPOSE|86 TYPE|97 ATAN2|98 ASIN|99 ACOS|100 CHOOSE|101 HLOOKUP|102 VLOOKUP|105 ISREF|109 LOG|111 CHAR|112 LOWER|113 UPPER|114 PROPER|115 LEFT|116 RIGHT|117 EXACT|118 TRIM|119 REPLACE|120 SUBSTITUTE|121 CODE|124 FIND|125 CELL|126 ISERR|127 ISTEXT|128 ISNUMBER|129 ISBLANK|130 T|131 N|140 DATEVALUE|141 TIMEVALUE|142 SLN|143 SYD|144 DDB|148 INDIRECT|162 CLEAN|163 MDETERM|164 MINVERSE|165 MMULT|167 IPMT|168 PPMT|169 COUNTA|183 PRODUCT|184 FACT|190 ISNONTEXT|193 STDEVP|194 VARP|197 TRUNC|198 ISLOGICAL|212 ROUNDUP|213 ROUNDDOWN|216 RANK|219 ADDRESS|220 DAYS360|221 TODAY|227 MEDIAN|228 SUMPRODUCT|229 SINH|230 COSH|231 TANH|232 ASINH|233 ACOSH|234 ATANH|252 FREQUENCY|261 ERROR.TYPE|269 AVEDEV|271 GAMMALN|276 COMBIN|279 EVEN|283 FISHER|284 FISHERINV|285 FLOOR|288 CEILING|293 NORMDIST|294 NORMSDIST|295 NORMINV|296 NORMSINV|297 STANDARDIZE|298 ODD|299 PERMUT|300 POISSON|301 TDIST|303 SUMXMY2|304 SUMX2MY2|305 SUMX2PY2|307 CORREL|308 COVAR|309 FORECAST|311 INTERCEPT|312 PEARSON|313 RSQ|314 STEYX|315 SLOPE|318 DEVSQ|319 GEOMEAN|320 HARMEAN|321 SUMSQ|322 KURT|323 SKEW|325 LARGE|326 SMALL|327 QUARTILE|328 PERCENTILE|329 PERCENTRANK|330 MODE|331 TRIMMEAN|336 CONCATENATE|337 POWER|342 RADIANS|343 DEGREES|344 SUBTOTAL|345 SUMIF|346 COUNTIF|347 COUNTBLANK|350 ISPMT|351 DATEDIF|354 ROMAN|359 HYPERLINK|361 AVERAGEA|362 MAXA|363 MINA|364 STDEVPA|365 VARPA|366 STDEVA|367 VARA`;
const FN = {}; for (const e of NAMES.split("|")) { const i = e.indexOf(" "); FN[+e.slice(0, i)] = e.slice(i + 1); }

// Fonctions à nombre d'arguments fixe (jeton ptgFunc, sans compteur).
const FIXED = {
  2: 1, 3: 1, 10: 0, 15: 1, 16: 1, 17: 1, 18: 1, 19: 0, 20: 1, 21: 1, 22: 1, 23: 1, 24: 1, 25: 1, 26: 1, 27: 2, 30: 2, 32: 1, 33: 1, 34: 0, 35: 0, 38: 1, 39: 2, 63: 0, 65: 3, 66: 3, 67: 1, 68: 1, 69: 1,
  71: 1, 72: 1, 73: 1, 74: 0, 75: 1, 76: 1, 77: 1, 83: 1, 86: 1, 97: 2, 98: 1, 99: 1, 105: 1, 111: 1, 112: 1, 113: 1, 114: 1, 117: 2, 118: 1, 121: 1, 126: 1, 127: 1, 128: 1, 129: 1, 130: 1, 131: 1,
  140: 1, 141: 1, 142: 3, 143: 4, 162: 1, 163: 1, 164: 1, 165: 2, 184: 1, 190: 1, 198: 1, 212: 2, 213: 2, 221: 0, 229: 1, 230: 1, 231: 1, 232: 1, 233: 1, 234: 1, 261: 1, 271: 1, 276: 2, 279: 1, 283: 1, 284: 1,
  285: 2, 288: 2, 294: 1, 296: 1, 297: 3, 298: 1, 299: 2, 303: 2, 304: 2, 305: 2, 307: 2, 308: 2, 309: 3, 311: 2, 312: 2, 313: 2, 314: 2, 315: 2, 325: 2, 326: 2, 327: 2, 328: 2, 337: 2, 342: 1, 343: 1, 346: 2, 347: 1, 350: 4,
  31: 3, 48: 2, 61: 3, 119: 4, 293: 4, 295: 3, 301: 3, 169: -1,
};
delete FIXED[169];

const ERRS = { 0: "#NULL!", 7: "#DIV/0!", 15: "#VALUE!", 23: "#REF!", 29: "#NAME?", 36: "#NUM!", 42: "#N/A" };
const quote = (n) => (/^[A-Za-z_][A-Za-z0-9_.]*$/.test(n) ? n : `'${n.replace(/'/g, "''")}'`);

// o : { row, col, shared, sheetNames, own, xti: [{sheet, ext, book}], names: [], externNames: { book: [] } }
export function decompile(d, start, cce, o) {
  const st = []; let p = start; const end = start + cce;
  const pop = () => { if (!st.length) throw new Error("pile vide"); return st.pop(); };
  const cell = (r, c, rr, rc) => `${rc ? "" : "$"}${colName(c)}${rr ? "" : "$"}${r + 1}`;
  const loc = (rowF, colF, rel) => {
    let r = rowF, c = colF & 0xff;
    const relR = !!(colF & 0x8000), relC = !!(colF & 0x4000);
    if (rel) { if (relR) r = (o.row + ((rowF << 16) >> 16)) & 0xffff; if (relC) c = (o.col + ((colF << 24) >> 24)) & 0xff; }
    else c = colF & 0x3fff;
    return { r, c, relR, relC };
  };
  const sheetPrefix = (ixti) => {
    const x = o.xti[ixti]; if (!x || x.ext) throw new Error("référence externe");
    const n = o.sheetNames[x.sheet]; if (n == null) throw new Error("feuille inconnue");
    return x.sheet === o.own ? "" : quote(n) + "!";
  };
  const area = (pre, r1, c1, r2, c2, a1, a2) => {
    const A = cell(r1, c1, a1.relR, a1.relC), B = cell(r2, c2, a2.relR, a2.relC);
    return pre + (A === B ? A : `${A}:${B}`);
  };
  while (p < end) {
    let t = d[p++];
    if (t >= 0x20) t = (t & 0x1f) | 0x20;
    switch (true) {
      case t === 0x01: throw new Error("formule partagée/matricielle");
      case t >= 0x03 && t <= 0x11: {
        const b = pop(), a = pop(); const op = { 3: "+", 4: "-", 5: "*", 6: "/", 7: "^", 8: "&", 9: "<", 10: "<=", 11: "=", 12: ">=", 13: ">", 14: "<>", 15: " ", 16: ",", 17: ":" }[t];
        st.push(t === 16 ? `(${a},${b})` : a + op + b); break;
      }
      case t === 0x12: st.push("+" + pop()); break;
      case t === 0x13: st.push("-" + pop()); break;
      case t === 0x14: st.push(pop() + "%"); break;
      case t === 0x15: st.push("(" + pop() + ")"); break;
      case t === 0x16: st.push(""); break;
      case t === 0x17: {
        const n = d[p], f = d[p + 1]; p += 2; let s = "";
        if (f & 1) { for (let i = 0; i < n; i++) s += String.fromCharCode(u16(d, p + i * 2)); p += n * 2; } else { for (let i = 0; i < n; i++) s += String.fromCharCode(d[p + i]); p += n; }
        st.push(`"${s.replace(/"/g, '""')}"`); break;
      }
      case t === 0x19: {
        const g = d[p], w = u16(d, p + 1); p += 3;
        if (g & 0x04) p += (w + 1) * 2;
        else if (g & 0x10) st.push(`SUM(${pop()})`);
        break;
      }
      case t === 0x1c: st.push(ERRS[d[p++]] || "#VALUE!"); break;
      case t === 0x1d: st.push(d[p++] ? "TRUE" : "FALSE"); break;
      case t === 0x1e: st.push(String(u16(d, p))); p += 2; break;
      case t === 0x1f: { const v = f64(d, p); p += 8; st.push(String(v)); break; }
      case t === 0x21: case t === 0x22: {
        let n, idx;
        if (t === 0x21) { idx = u16(d, p); p += 2; n = FIXED[idx]; if (n == null) throw new Error("fonction " + idx); }
        else { n = d[p] & 0x7f; idx = u16(d, p + 1) & 0x7fff; p += 3; }
        const args = []; for (let i = 0; i < n; i++) args.unshift(pop());
        if (idx === 255) { const name = args.shift(); if (!name) throw new Error("fonction externe"); st.push(`${name}(${args.join(",")})`); break; }
        if (!FN[idx]) throw new Error("fonction " + idx);
        st.push(`${FN[idx]}(${args.join(",")})`); break;
      }
      case t === 0x23: {
        const i = u32(d, p); p += 4; const nm = o.names[i - 1]; if (!nm) throw new Error("nom inconnu"); st.push(nm); break;
      }
      case t === 0x24: case t === 0x2c: {
        const L = loc(u16(d, p), u16(d, p + 2), t === 0x2c && o.shared); p += 4; st.push(cell(L.r, L.c, L.relR, L.relC)); break;
      }
      case t === 0x25: case t === 0x2d: {
        const rel = t === 0x2d && o.shared, c1 = u16(d, p + 4), c2 = u16(d, p + 6);
        const a = loc(u16(d, p), c1, rel), b = loc(u16(d, p + 2), c2, rel); p += 8; st.push(area("", a.r, a.c, b.r, b.c, a, b)); break;
      }
      case t === 0x26: case t === 0x27: case t === 0x28: p += 6; break;
      case t === 0x29: p += 2; break;
      case t === 0x2a: p += 4; st.push("#REF!"); break;
      case t === 0x2b: p += 8; st.push("#REF!"); break;
      case t === 0x39: { // nom externe (fonctions complémentaires comme IFERROR)
        const x = o.xti[u16(d, p)], idx = u32(d, p + 2); p += 6;
        const nm = x && o.externNames[x.book] && o.externNames[x.book][idx - 1]; if (!nm) throw new Error("nom externe");
        st.push(nm.replace(/^_xlfn\./i, "").toUpperCase()); break;
      }
      case t === 0x3a: { const pre = sheetPrefix(u16(d, p)); const L = loc(u16(d, p + 2), u16(d, p + 4), o.shared); p += 6; st.push(pre + cell(L.r, L.c, L.relR, L.relC)); break; }
      case t === 0x3b: {
        const pre = sheetPrefix(u16(d, p)); const a = loc(u16(d, p + 2), u16(d, p + 6), o.shared), b = loc(u16(d, p + 4), u16(d, p + 8), o.shared); p += 10;
        st.push(area(pre, a.r, a.c, b.r, b.c, a, b)); break;
      }
      case t === 0x3c: p += 6; st.push("#REF!"); break;
      case t === 0x3d: p += 10; st.push("#REF!"); break;
      default: throw new Error("jeton 0x" + t.toString(16));
    }
  }
  if (st.length !== 1) throw new Error("expression incomplète");
  return st[0];
}
