import { useRef, useState } from "react";
import { useT } from "./i18n.jsx";

// Calculatrice : machine à états (aucun eval). Clavier : chiffres, + - * /, Entrée/=, Échap/C, Retour arrière, virgule/point.
const OPS = { "+": (a, b) => a + b, "−": (a, b) => a - b, "×": (a, b) => a * b, "÷": (a, b) => a / b };
const KEYMAP = { "-": "−", "*": "×", "/": "÷", ",": ".", Enter: "=", Escape: "C", Backspace: "⌫" };
const ERR = "Erreur"; // valeur interne (état), jamais affichée telle quelle
const fmt = (n) => (Number.isFinite(n) ? String(parseFloat(n.toPrecision(12))) : ERR);

export default function CalcTile() {
  const t = useT();
  const [s, setS] = useState({ cur: "0", acc: null, op: null, fresh: true });
  const ref = useRef(null);

  const press = (k) => setS((p) => {
    const val = parseFloat(p.cur);
    if (p.cur === "Erreur" && k !== "C") return p;
    if (/^\d$/.test(k)) return { ...p, cur: p.fresh || p.cur === "0" ? k : p.cur + k, fresh: false };
    if (k === ".") return p.fresh ? { ...p, cur: "0.", fresh: false } : p.cur.includes(".") ? p : { ...p, cur: p.cur + "." };
    if (k === "C") return { cur: "0", acc: null, op: null, fresh: true };
    if (k === "⌫") return p.fresh ? p : { ...p, cur: p.cur.length > 1 ? p.cur.slice(0, -1) : "0" };
    if (k === "±") return { ...p, cur: p.cur === "0" ? p.cur : p.cur.startsWith("-") ? p.cur.slice(1) : "-" + p.cur };
    if (k === "%") return { ...p, cur: fmt(p.acc !== null && p.op ? (p.acc * val) / 100 : val / 100), fresh: true };
    const done = p.op && !p.fresh ? fmt(OPS[p.op](p.acc, val)) : p.fresh && p.op ? fmt(p.acc) : p.cur;
    if (k === "=") return { cur: done, acc: null, op: null, fresh: true };
    return { cur: done, acc: parseFloat(done), op: k, fresh: true }; // opérateur
  });

  const keys = ["C", "±", "%", "÷", "7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+", "0", ".", "⌫", "="];
  return (
    <div className="calc" ref={ref} tabIndex={0} onPointerDown={() => ref.current?.focus()}
      onKeyDown={(e) => {
        const k = KEYMAP[e.key] || e.key;
        if (/^\d$/.test(k) || [".", "+", "×", "÷", "−", "=", "C", "⌫", "%"].includes(k)) { e.preventDefault(); press(k); }
      }}>
      <div className="calc-screen" title={s.op ? `${fmt(s.acc)} ${s.op}` : ""}>
        {s.op && <small>{fmt(s.acc)} {s.op}</small>}
        <span>{s.cur === ERR ? t("Erreur") : s.cur}</span>
      </div>
      <div className="calc-keys">
        {keys.map((k) => (
          <button key={k} className={`ck ${/[÷×−+=]/.test(k) ? "op" : ""} ${k === "0" ? "zero" : ""}`} onClick={() => press(k)}>{k}</button>
        ))}
      </div>
    </div>
  );
}
