import { useEffect, useMemo, useRef, useState } from "react";
import { getSkills, vault } from "./api.js";
import { useT } from "./i18n.jsx";

// Recherche globale (Ctrl+K / Cmd+K) : tuiles ouvertes, nouvelles tuiles, MCP, pages web, Skills et secrets du coffre
// (nom / URL / identifiant seulement, jamais de mot de passe). Entrée exécute le résultat, ↑ ↓ naviguent, Échap ferme.
const NEW_TILES = [
  ["note", "Note"], ["calc", "Calculatrice"], ["sheet", "Tableur"], ["chat", "Chat LLM"], ["report", "Rapport"], ["weather", "Météo"], ["clock", "Horloge"], ["launcher", "Lanceur"], ["mail", "Client mail"],
  ["calendar", "Agenda Outlook"], ["terminal", "Terminal"], ["system", "Système"], ["health", "Santé"], ["knowledge", "Bases de connaissances"], ["vault", "Coffre de secrets"],
  ["skillGen", "Générateur de skill"], ["mcpAdd", "Ajouter un MCP"],
];
const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function SearchPalette({ tiles, registry, actions, onFocusTile, onOpenSecret, onClose }) {
  const t = useT();
  const [q, setQ] = useState("");
  const [cur, setCur] = useState(0);
  const [skills, setSkills] = useState([]);
  const [secrets, setSecrets] = useState([]);
  const list = useRef(null);

  useEffect(() => {
    getSkills().then((s) => setSkills(Array.isArray(s) ? s : [])).catch(() => {});
    vault.status().then((s) => (s.unlocked ? vault.list() : [])).then(setSecrets).catch(() => {});
  }, []);

  const all = useMemo(() => {
    const out = [];
    for (const x of tiles) if (!["detail", "tool", "secret"].includes(x.type)) out.push({ g: "Tuiles ouvertes", label: t(x.title || x.type), hint: x.type, run: () => onFocusTile(x.id) });
    for (const [k, label] of NEW_TILES) if (actions[k]) out.push({ g: "Ajouter une tuile", label: t(label), run: () => actions[k]() });
    for (const n of registry.mcps || []) out.push({ g: "MCP", label: n, run: () => actions.mcp(n) });
    for (const u of registry.urls || []) out.push({ g: "Pages web", label: u.title || u.url, hint: u.url, run: () => actions.openUrl(u) });
    for (const s of skills) out.push({ g: "Skills", label: s.name, hint: s.description, run: () => actions.addSkill(s.name) });
    for (const s of secrets) if (!s.system) out.push({ g: "Coffre", label: s.name, hint: [s.username, s.url].filter(Boolean).join(" · "), run: () => onOpenSecret(s) });
    return out;
  }, [tiles, registry, actions, skills, secrets, t, onFocusTile, onOpenSecret]);

  const shown = useMemo(() => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    const hit = all.filter((r) => words.every((w) => norm(`${r.label} ${r.hint || ""}`).includes(w)));
    return hit.slice(0, 40);
  }, [all, q]);

  useEffect(() => { setCur(0); }, [q]);
  useEffect(() => { list.current?.querySelector(".spal-row.on")?.scrollIntoView({ block: "nearest" }); }, [cur, shown]);

  const pick = (r) => { if (!r) return; onClose(); r.run(); };
  const onKey = (e) => {
    if (e.key === "Escape") { e.stopPropagation(); onClose(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setCur((c) => Math.min(c + 1, shown.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setCur((c) => Math.max(c - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); pick(shown[cur]); }
  };

  let lastGroup = "";
  return (
    <div className="spal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-label={t("Recherche")}>
      <div className="spal" onKeyDown={onKey}>
        <button className="win-x" onClick={onClose} title={t("Fermer")} aria-label={t("Fermer")}>×</button>
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Rechercher une tuile, un MCP, un skill, un secret…")} autoComplete="off" spellCheck={false} />
        <div className="spal-list" ref={list} role="listbox">
          {shown.length === 0 && <p className="muted spal-empty">{t("Aucun résultat")}</p>}
          {shown.map((r, i) => {
            const head = r.g !== lastGroup ? (lastGroup = r.g, <p className="spal-g">{t(r.g)}</p>) : null;
            return (
              <div key={`${r.g}-${i}`}>
                {head}
                <button className={`spal-row${i === cur ? " on" : ""}`} role="option" aria-selected={i === cur} onMouseEnter={() => setCur(i)} onClick={() => pick(r)}>
                  <span>{r.label}</span>{r.hint && <small className="muted">{r.hint}</small>}
                </button>
              </div>
            );
          })}
        </div>
        <p className="muted spal-foot">{t("↑ ↓ pour choisir · Entrée pour ouvrir · Échap pour fermer")}</p>
      </div>
    </div>
  );
}
