import test from "node:test";
import assert from "node:assert/strict";
import { makeEvaluator, parseAddr, colName, colIndex, isErr, parseCsv, toCsv, shiftFormula } from "../src/sheet/engine.js";

const wb = (cells) => ({ sheets: [{ name: "S", cells: Object.fromEntries(Object.entries(cells).map(([k, v]) => [k, { v }])) }] });
const val = (cells, a) => { const p = parseAddr(a); return makeEvaluator(wb(cells)).value(0, p.r, p.c); };

test("adresses", () => {
  assert.equal(colName(0), "A"); assert.equal(colName(27), "AB"); assert.equal(colIndex("AB"), 27);
  assert.deepEqual(parseAddr("$C$3"), { r: 2, c: 2 }); assert.equal(parseAddr("zz"), null);
});
test("formules de base et plages", () => {
  const c = { A1: 1, A2: 2, A3: 3, B1: "=SUM(A1:A3)", B2: "=AVERAGE(A1:A3)", B3: "=IF(A1>0;\"oui\";\"non\")", B4: "=A1+A2*A3" };
  assert.equal(val(c, "B1"), 6); assert.equal(val(c, "B2"), 2); assert.equal(val(c, "B3"), "oui"); assert.equal(val(c, "B4"), 7);
});
test("noms de fonctions français et anglais", () => {
  assert.equal(val({ A1: 4, B1: "=SOMME(A1;1)" }, "B1"), 5);
});
test("erreurs : division par zéro, référence circulaire, nom inconnu", () => {
  assert.ok(isErr(val({ A1: "=1/0" }, "A1")) || String(val({ A1: "=1/0" }, "A1")).startsWith("#"));
  assert.ok(String(val({ A1: "=B1", B1: "=A1" }, "A1")).startsWith("#"));
  assert.ok(String(val({ A1: "=NOPE(1)" }, "A1")).startsWith("#"));
});
test("recopie de formule", () => { assert.equal(shiftFormula("=A1+$B$2", 1, 1), "=B2+$B$2"); });
test("csv aller-retour", () => {
  const rows = parseCsv('a;b\n"x;y";2');
  assert.deepEqual(rows[1], ["x;y", "2"]);
  assert.ok(toCsv(rows).includes('"x;y"'));
});

// Valeurs de référence calculées avec Excel / LibreOffice.
const CASES = [
  ["=TRUNC(-8.9)", -8], ["=TRUNC(3.14159;2)", 3.14], ["=EVEN(3)", 4], ["=ODD(2)", 3], ["=FACT(5)", 120], ["=GCD(24;36)", 12], ["=LCM(4;6)", 12],
  ["=QUOTIENT(7;2)", 3], ["=MROUND(10;3)", 9], ["=SUMSQ(3;4)", 25], ["=DEGREES(PI())", 180], ["=ATAN2(1;1)", Math.PI / 4],
  ["=MODE(A1:A5)", 2], ["=PERCENTILE(A1:A5;0.5)", 2], ["=QUARTILE(A1:A5;1)", 2], ["=RANK(3;A1:A5)", 1], ["=RANK(1;A1:A5;1)", 1],
  ["=STDEV.P(A1:A5)", Math.sqrt(0.56)], ["=VAR.P(A1:A5)", 0.56], ["=STDEV.S(A1:A5)", Math.sqrt(0.7)],
  ["=SLOPE(B1:B5;A1:A5)", 2], ["=INTERCEPT(B1:B5;A1:A5)", 0], ["=CORREL(A1:A5;B1:B5)", 1], ["=FORECAST(10;B1:B5;A1:A5)", 20],
  ["=MAXIFS(B1:B5;A1:A5;\">1\")", 6], ["=MINIFS(B1:B5;A1:A5;\">1\")", 4], ["=AVERAGEIFS(B1:B5;A1:A5;2)", 4],
  ["=IFS(A1>5;\"a\";A1>1;\"b\";TRUE;\"c\")", "b"], ["=SWITCH(A1;1;\"un\";2;\"deux\";\"autre\")", "deux"], ["=XOR(TRUE;TRUE;TRUE)", true], ["=IFNA(NA();\"x\")", "x"], ["=ISNA(NA())", true], ["=ISERR(NA())", false], ["=ISEVEN(4)", true],
  ["=CHOOSE(2;\"a\";\"b\";\"c\")", "b"], ["=EXACT(\"a\";\"A\")", false], ["=CHAR(65)", "A"], ["=CODE(\"A\")", 65], ["=REPLACE(\"abcdef\";2;3;\"X\")", "aXef"],
  ["=WEEKDAY(DATE(2024;1;1))", 2], ["=WEEKDAY(DATE(2024;1;1);2)", 1], ["=WEEKDAY(DATE(2024;1;7);3)", 6], ["=WEEKNUM(DATE(2024;1;1))", 1], ["=WEEKNUM(DATE(2024;12;31);2)", 53], ["=ISOWEEKNUM(DATE(2021;1;3))", 53],
  ["=DAY(EOMONTH(DATE(2024;1;31);1))", 29], ["=MONTH(EDATE(DATE(2024;1;31);1))", 2], ["=DAY(EDATE(DATE(2024;1;31);1))", 29], ["=DAYS(DATE(2024;3;1);DATE(2024;2;1))", 29],
  ["=DATEDIF(DATE(2020;1;15);DATE(2024;3;10);\"Y\")", 4], ["=DATEDIF(DATE(2020;1;15);DATE(2024;3;10);\"M\")", 49], ["=DATEDIF(DATE(2020;1;15);DATE(2024;3;10);\"D\")", 1516], ["=DATEDIF(DATE(2020;1;15);DATE(2024;3;10);\"MD\")", 24], ["=DATEDIF(DATE(2020;1;15);DATE(2024;3;10);\"YM\")", 1],
  ["=NETWORKDAYS(DATE(2024;1;1);DATE(2024;1;31))", 23], ["=HOUR(0.75)", 18], ["=MINUTE(TIME(10;30;0))", 30],
  ["=ROWS(A1:B5)", 5], ["=COLUMNS(A1:B5)", 2], ["=SUM(SEQUENCE(3;1;1;1))", 6], ["=SUM(TRANSPOSE(A1:A5))", 11], ["=SUM(FILTER(A1:A5;A1:A5>1))", 10],
  ["=ROUND(PMT(0.05/12;60;10000);2)", -188.71], ["=ROUND(FV(0.05;10;-100);2)", 1257.79], ["=ROUND(PV(0.05;10;-100);2)", 772.17], ["=ROUND(NPV(0.1;100;100;100);2)", 248.69],
  ["=ROUND(IRR(C1:C4);4)", 0.089], ["=SUBTOTAL(9;A1:A5)", 11], ["=SOMME.SI.ENS(B1:B5;A1:A5;\">1\")", 20], ["=SI.CONDITIONS(A1>5;1;VRAI;2)", 2],
];
test("fonctions supplémentaires = valeurs Excel", () => {
  const base = { A1: 1, A2: 2, A3: 2, A4: 3, A5: 3, B1: 2, B2: 4, B3: 4, B4: 6, B5: 6, C1: -100, C2: 30, C3: 40, C4: 50 };
  base.A1 = 2; base.A2 = 1; // A = 2,1,2,3,3 -> modes 2 et 3 : 2 en premier
  base.B1 = 4; base.B2 = 2; base.B3 = 4; base.B4 = 6; base.B5 = 6;
  const bad = [];
  for (const [f, want] of CASES) {
    const got = val({ ...base, Z1: f }, "Z1");
    const ok = typeof want === "number" ? typeof got === "number" && Math.abs(got - want) < 1e-6 : got === want;
    if (!ok) bad.push(`${f} => ${isErr(got) ? got.code : got} (attendu ${want})`);
  }
  assert.deepEqual(bad, []);
});

test("noms locaux à une feuille et déversement dépendant d'un autre déversement", () => {
  const mk = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { v }]));
  const w = { sheets: [{ name: "A", cells: mk({ A1: 1, A2: 2, B1: "=COUNTIF(loc,1)" }) }, { name: "B", cells: mk({ A1: 5, B1: "=COUNTIF(loc,1)" }) }], names: {}, localNames: [{ sheet: 0, name: "loc", ref: "A!$A$1:$A$2" }] };
  const ev = makeEvaluator(w);
  assert.equal(ev.value(0, 0, 1), 1);
  assert.ok(isErr(ev.value(1, 0, 1)));
  const s = { sheets: [{ name: "S", cells: mk({ A1: "=SEQUENCE(3)", C1: "=A1:A3*2", E1: "=SUM(C1:C3)" }) }] };
  const e2 = makeEvaluator(s);
  assert.equal(e2.value(0, 0, 4), 12);
});

test("fonctions ajoutées : lois, finance, texte, matrices, lambda", () => {
  const mk = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { v }]));
  const cases = [["=NORM.S.DIST(1.96,TRUE)", 0.975002], ["=T.INV.2T(0.05,10)", 2.228139], ["=CHISQ.DIST.RT(3.84,1)", 0.050043], ["=BINOM.DIST(3,10,0.5,FALSE)", 0.1171875],
    ["=ROMAN(499)", "CDXCIX"], ["=DEC2HEX(-1)", "FFFFFFFFFF"], ["=PMT(0.05/12,60,10000)", -188.7123], ["=IPMT(0.05/12,1,60,10000)", -41.6667], ["=NPER(0.05/12,-188.7123,10000)", 60],
    ["=MDETERM(A1:B2)", -2], ["=TEXTAFTER(\"a-b-c\",\"-\",-1)", "c"], ["=REDUCE(0,SEQUENCE(4),LAMBDA(a,b,a+b))", 10], ["=SUM(TAKE(SEQUENCE(5),2))", 3], ["=CONVERT(1,\"mi\",\"km\")", 1.609344], ["=SUM(BYROW(A1:B2,LAMBDA(r,SUM(r))))", 10]];
  const w = { sheets: [{ name: "S", cells: { ...mk({ A1: 1, B1: 2, A2: 3, B2: 4 }), ...Object.fromEntries(cases.map(([f], i) => ["J" + (i + 1), { v: f }])) } }] };
  const ev = makeEvaluator(w); const bad = [];
  cases.forEach(([f, want], i) => { let v = ev.value(0, i, 9); if (v && v.rows) v = v.rows[0][0]; const ok = typeof want === "number" ? Math.abs(v - want) <= 1e-4 * Math.max(1, Math.abs(want)) : v === want; if (!ok) bad.push(`${f} => ${v}`); });
  assert.deepEqual(bad, []);
});
