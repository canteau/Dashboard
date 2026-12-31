import { useEffect, useState } from "react";
import { mcpAdmin } from "./api.js";
import { SealedNotice, useVaultSealed } from "./VaultNotice.jsx";
import { useT } from "./i18n.jsx";

const EMPTY = { kind: "local", name: "", path: "", entry: "", command: "", args: "", url: "", transport: "", venv: "shared", install: true, env: "" };

// « KEY=valeur » par ligne -> objet
const parseEnv = (txt) => Object.fromEntries(txt.split("\n").map((l) => l.trim()).filter((l) => l && l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1)]));

// Ajout d'un MCP : 1) on décrit (dossier local / commande stdio / URL IP:port), 2) « Valider » le lance pour de vrai et liste ses outils,
// 3) « Intégrer » le copie dans le projet (local), l'écrit dans l'agrégateur et vérifie qu'il est actif. Prise en compte à chaud.
export default function McpAddTile() {
  const t = useT();
  const sealed = useVaultSealed();
  const [f, setF] = useState(EMPTY);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [probe, setProbe] = useState(null);   // résultat de « Valider » pour la saisie courante
  const [done, setDone] = useState(null);
  const [list, setList] = useState([]);
  const set = (p) => { setF((x) => ({ ...x, ...p })); setProbe(null); setDone(null); };
  const refresh = () => mcpAdmin.info().then(setList).catch(() => {});
  useEffect(() => { refresh(); }, []);

  const spec = () => ({ ...f, env: parseEnv(f.env), transport: f.transport || undefined });
  const slug = /^[a-z0-9][a-z0-9_-]{1,39}$/.test(f.name);
  const filled = slug && (f.kind === "local" ? f.path.trim() : f.kind === "command" ? f.command.trim() : f.url.trim());

  const needsVault = sealed && !!f.env.trim(); // les variables sont des secrets : elles vont dans le coffre

  const validate = async () => {
    setBusy("validate"); setErr(""); setDone(null);
    try { setProbe(await mcpAdmin.validate(spec())); } catch (e) { setProbe(null); setErr(e.message); } finally { setBusy(""); }
  };
  const integrate = async () => {
    setBusy("add"); setErr("");
    try {
      const r = await mcpAdmin.add(spec());
      setDone(r); setProbe(null); setF(EMPTY); refresh();
      window.dispatchEvent(new CustomEvent("mcp-added", { detail: r.name }));
    } catch (e) { setErr(e.message); } finally { setBusy(""); }
  };
  const remove = async (name) => {
    if (!window.confirm(t("Supprimer le MCP « {name} » du projet ? Son dossier est effacé.", { name }))) return;
    try { await mcpAdmin.remove(name); window.dispatchEvent(new CustomEvent("mcp-removed", { detail: name })); refresh(); } catch (e) { setErr(e.message); }
  };

  const venvLabel = { shared: t("venv partagé"), own: t("venv propre"), none: t("sans venv"), remote: t("distant (pas de venv)") };
  const transLabel = (m) => (m.transport === "stdio" ? "stdio" : `${m.transport === "sse" ? "SSE" : "HTTP"} · ${m.url}`);

  return (
    <div className="sg">
      <div className="sg-row">
        {[["local", t("Dossier local")], ["command", t("Commande stdio")], ["url", t("IP : port (URL)")]].map(([k, l]) => (
          <label key={k} className="sg-tool"><input type="radio" checked={f.kind === k} onChange={() => set({ kind: k })} /> {l}</label>
        ))}
      </div>
      <p className="muted">
        {f.kind === "local" && t("Le dossier est COPIÉ dans le projet (mcp-one4all/Add-on-Mcp-Rag/<nom>) : intégration définitive, incluse dans les sauvegardes. Lancé en stdio.")}
        {f.kind === "command" && t("Commande déjà installée (npx, uvx, binaire…) lancée en stdio : rien n'est copié, seule la commande est mémorisée.")}
        {f.kind === "url" && t("Serveur MCP déjà à l'écoute sur une adresse IP:port (streamable-http ou SSE) : rien n'est copié, seule l'URL est mémorisée.")}
      </p>
      <label>{t("Nom (minuscules, chiffres, tiret)")}
        <input value={f.name} onChange={(e) => set({ name: e.target.value.toLowerCase() })} placeholder="mon-mcp" maxLength={40} />
        {f.name && !slug && <small className="err">{t("2 à 40 caractères : a-z, 0-9, tiret, souligné")}</small>}
      </label>

      {f.kind === "local" && <>
        <label>{t("Chemin du dossier")}<input value={f.path} onChange={(e) => set({ path: e.target.value })} placeholder="/home/moi/projets/mon-mcp" /></label>
        <div className="sg-grid">
          <label>{t("Fichier de démarrage (auto si vide)")}<input value={f.entry} onChange={(e) => set({ entry: e.target.value })} placeholder="server.py" /></label>
          <label>{t("Arguments (optionnel)")}<input value={f.args} onChange={(e) => set({ args: e.target.value })} /></label>
        </div>
        <label>{t("Environnement Python")}
          <select value={f.venv} onChange={(e) => set({ venv: e.target.value })}>
            <option value="shared">{t("Venv partagé de l'agrégateur (fastmcp déjà présent)")}</option>
            <option value="own">{t("Venv propre au MCP (créé dans son dossier)")}</option>
            <option value="none">{t("Aucun (Node, binaire) : lancé tel quel")}</option>
          </select>
        </label>
        {f.venv !== "none" && <label className="sg-tool"><input type="checkbox" checked={f.install} onChange={(e) => set({ install: e.target.checked })} /> {t("Installer requirements.txt (propre : crée le venv ; partagé : pip dans le venv commun)")}</label>}
      </>}
      {f.kind === "command" && (
        <div className="sg-grid">
          <label>{t("Commande")}<input value={f.command} onChange={(e) => set({ command: e.target.value })} placeholder="npx" /></label>
          <label>{t("Arguments")}<input value={f.args} onChange={(e) => set({ args: e.target.value })} placeholder="-y @modelcontextprotocol/server-memory" /></label>
        </div>
      )}
      {f.kind === "url" && (
        <div className="sg-grid">
          <label>{t("URL")}<input value={f.url} onChange={(e) => set({ url: e.target.value })} placeholder="http://127.0.0.1:8791/mcp" /></label>
          <label>{t("Protocole")}
            <select value={f.transport} onChange={(e) => set({ transport: e.target.value })}>
              <option value="">{t("Auto (SSE si l'URL finit par /sse)")}</option><option value="http">streamable-http</option><option value="sse">SSE</option>
            </select>
          </label>
        </div>
      )}
      <label>{t("Variables d'environnement (KEY=valeur, une par ligne)")}
        <textarea style={{ minHeight: 60 }} value={f.env} onChange={(e) => set({ env: e.target.value })} spellCheck={false} placeholder="API_TOKEN=…" />
      </label>

      {needsVault && <SealedNotice />}
      {err && <p className="err" style={{ whiteSpace: "pre-wrap" }}>{err}</p>}
      {probe && <p className="sg-ok">{t("MCP valide : {n} outil(s) — {tools}", { n: probe.tools.length, tools: probe.tools.map((x) => x.name).join(", ") })}</p>}
      {done && <p className="sg-ok">{t("MCP « {name} » intégré et validé ({n} outils). Il est dans le menu + (section MCP) ; la Gateway le prend en compte à chaud.", { name: done.name, n: done.tools.length })}</p>}
      {busy === "add" && <p className="muted">{t("Copie, dépendances puis test dans le dossier définitif : cela peut prendre jusqu'à une minute (ne ferme pas la tuile).")}</p>}
      <div className="sg-row">
        <button type="button" disabled={!filled || !!busy} onClick={validate}>{busy === "validate" ? t("Test en cours…") : t("1. Valider (lancer et lister les outils)")}</button>
        <button type="button" className="primary" disabled={!filled || !probe || !!busy || needsVault} onClick={integrate}>{busy === "add" ? t("Intégration…") : t("2. Intégrer à la Gateway")}</button>
      </div>

      <h4>{t("MCP intégrés ({n})", { n: list.length })}</h4>
      <p className="muted">{t("Transport : stdio (processus lancé par l'agrégateur) ou HTTP/SSE (serveur à l'écoute IP:port). Venv : partagé, propre au MCP, ou aucun.")}</p>
      {list.map((m) => (
        <div key={m.name} className="sg-row mcp-info" title={m.command || m.url}>
          <code>{m.name}</code>
          <span className="muted">{transLabel(m)} · {venvLabel[m.venv] || m.venv} · {m.added ? t("ajouté") : t("fourni")}</span>
          <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("mcp-added", { detail: m.name }))} title={t("Remettre dans le menu + (section MCP)")}>＋</button>
          {m.added && <button type="button" onClick={() => remove(m.name)} title={t("Supprimer du projet")}>🗑</button>}
        </div>
      ))}
    </div>
  );
}
