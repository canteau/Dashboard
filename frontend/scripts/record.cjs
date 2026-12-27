// Enregistre des vidéos de démonstration du Dashboard : Electron HORS ÉCRAN sur l'API factice, curseur simulé visible.
//   1) node scripts/mock-api.cjs &   2) node_modules/.bin/vite --config scripts/vite.shot.config.mjs &
//   3) node_modules/.bin/electron --no-sandbox scripts/record.cjs [scénario…]   (sans argument : tous)
// Sortie : $REC_OUT (défaut /tmp/dash-rec)/<scénario>.mp4 (1280x800, 20 i/s). Profil temporaire : rien de réel n'est touché.
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const { spawn } = require("node:child_process");
const OUT = process.env.REC_OUT || "/tmp/dash-rec";
const FFMPEG = process.env.FFMPEG || "ffmpeg";
const APP = "http://localhost:5199/", MOCK = "http://127.0.0.1:8765/__set";
const FPS = 20, W = 1280, H = 800;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "dash-rec-")));
app.disableHardwareAcceleration();

const CURSOR = `(() => {
  if (document.getElementById("rec-cur")) return;
  const st = document.createElement("style");
  st.textContent = "#rec-cur{position:fixed;left:0;top:0;width:26px;height:26px;z-index:2147483647;pointer-events:none;transition:transform .7s cubic-bezier(.45,0,.2,1);filter:drop-shadow(0 2px 3px rgba(0,0,0,.45))}" +
    ".rec-rip{position:fixed;width:14px;height:14px;margin:-7px;border-radius:50%;border:3px solid #ff6b3d;z-index:2147483646;pointer-events:none;animation:rec-rip .6s ease-out forwards}@keyframes rec-rip{to{transform:scale(4.2);opacity:0}}";
  document.head.appendChild(st);
  const c = document.createElement("div"); c.id = "rec-cur";
  c.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M3 2l7 19 3-8 8-3z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  c.style.transform = "translate(640px,820px)"; document.body.appendChild(c);
  window.__cur = (x, y) => { c.style.transform = "translate(" + x + "px," + y + "px)"; };
  window.__rip = (x, y) => { const r = document.createElement("div"); r.className = "rec-rip"; r.style.left = x + "px"; r.style.top = y + "px"; document.body.appendChild(r); setTimeout(() => r.remove(), 700); };
})()`;

async function main() {
  const win = new BrowserWindow({ width: W, height: H, show: false, webPreferences: { offscreen: true, contextIsolation: true } });
  win.webContents.setFrameRate(FPS);
  const js = (code) => win.webContents.executeJavaScript(code);
  const set = (q) => fetch(`${MOCK}?${new URLSearchParams({ lang: "fr", screens: "0", ...q })}`);
  const until = async (cond, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await js(cond).catch(() => false)) return true; await sleep(150); } throw new Error("délai dépassé : " + cond + " / " + await js("document.querySelectorAll(\".tile\").length+\" tuiles, boutons \"+document.querySelectorAll(\".tile-btn[aria-pressed]\").length").catch(() => "")); };
  const load = async () => { await win.loadURL(APP); await js(`localStorage.setItem("dashboard-lang","fr");localStorage.setItem("dashboard-tour-done","1")`); await win.loadURL(APP); await until(`document.querySelectorAll(".tile").length>0`); await js(CURSOR); await sleep(600); };

  // --- gestes ---
  const rectOf = (sel, txt) => js(`(() => { const els=[...document.querySelectorAll(${JSON.stringify(sel)})]; const e=${txt ? `els.find((x)=>x.textContent.includes(${JSON.stringify(txt)}))` : "els[0]"}; if(!e) return null; const r=e.getBoundingClientRect(); return {x:r.left+Math.min(r.width/2,60),y:r.top+r.height/2}; })()`);
  const go = async (sel, txt) => { await until(`!!(${JSON.stringify(sel)} && [...document.querySelectorAll(${JSON.stringify(sel)})].some((x)=>${txt ? `x.textContent.includes(${JSON.stringify(txt)})` : "true"}))`); const p = await rectOf(sel, txt); await js(`window.__cur(${p.x},${p.y})`); await sleep(850); return p; };
  const click = async (sel, txt) => { const p = await go(sel, txt); await js(`window.__rip(${p.x},${p.y})`); await js(`(() => { const els=[...document.querySelectorAll(${JSON.stringify(sel)})]; const e=${txt ? `els.find((x)=>x.textContent.includes(${JSON.stringify(txt)}))` : "els[0]"}; e&&e.click(); })()`); await sleep(500); };
  const hover = async (sel, txt) => { const p = await go(sel, txt); await js(`(() => { const els=[...document.querySelectorAll(${JSON.stringify(sel)})]; const e=${txt ? `els.find((x)=>x.textContent.includes(${JSON.stringify(txt)}))` : "els[0]"}; if(e){for(const t of ["mouseover","mouseenter","pointerover"]) e.dispatchEvent(new MouseEvent(t,{bubbles:true}));} })()`); await sleep(500); };
  const type = async (sel, text) => { await click(sel); for (const ch of text) { await js(`(() => { const el=document.querySelector(${JSON.stringify(sel)}); const v=el.value+${JSON.stringify(ch)}; Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),"value").set.call(el,v); el.dispatchEvent(new Event("input",{bubbles:true})); })()`); await sleep(110); } await sleep(300); };
  const key = async (k, mods = {}) => { await js(`(() => { const o={key:${JSON.stringify(k)},bubbles:true,...${JSON.stringify(mods)}}; document.dispatchEvent(new KeyboardEvent("keydown",o)); })()`); await sleep(400); };

  const SCENES = {
    // Plusieurs écrans : F1..F4, chacun avec sa disposition et son thème
    ecrans: async () => {
      await set({ theme: "glass", layout: "dash", screens: "1" }); await load(); await sleep(1800);
      const charts = async (n) => { await until(`document.querySelectorAll(".tile-chartbtn:not(.nodata)").length>=${n}`, 30000); for (let i = 0; i < n; i++) { await js(`document.querySelectorAll(".tile-chartbtn:not(.nodata)")[${i}].click()`); await sleep(500); } };
      await click(".scr-box:not(.scr-add):not(.scr-overview)", "2"); await charts(2); await sleep(1800);
      await key("F3"); await charts(2); await sleep(1800);
      await key("F1"); await sleep(1800);
    },
    // Bases de connaissances : recherche BM25 puis ouverture du passage
    bases: async () => {
      await set({ theme: "glass", layout: "kb" }); await load(); await until(`document.querySelectorAll(".kb-doc").length>0`); await sleep(1800);
      await hover(".kb-doc button"); await sleep(1000);
      await type(".kb-row input[placeholder^='Rechercher']", "factures retard paiement");
      await click(".kb-row:has(input[placeholder^=Rechercher]) button"); await until(`document.querySelectorAll(".kb-hit").length>0`); await sleep(2200);
      await click(".kb-hit"); await until(`!!document.querySelector(".kb-text")`); await sleep(3000);
    },
    // Coffre : liste, secret, code TOTP qui se renouvelle
    coffre: async () => {
      await set({ theme: "glass", layout: "vault" }); await load(); await until(`document.querySelectorAll(".vault-bar").length>0`); await sleep(1800);
      await click(".cols .item", "Serveur VPN"); await until(`!!document.querySelector(".totp-code")`); await sleep(3500);
      await click(".tile button", "Voir"); await sleep(1500);
      await js(`document.querySelector(".totp-row").scrollIntoView({ behavior: "smooth", block: "center" })`); await sleep(1500);
      await click(".totp-row button"); await sleep(5000);
    },
    // Graphiques sur la réponse d'un MCP : barres, anneau, courbe
    graphiques: async () => {
      await set({ theme: "ember", layout: "chart" }); await load();
      await until(`document.querySelectorAll(".tile-chartbtn:not(.nodata)").length===3`, 30000); await sleep(1500);
      for (let i = 0; i < 3; i++) { const p = await rectOf(".tile-chartbtn", ""); void p; await js(`window.__cur(...(()=>{const r=document.querySelectorAll(".tile-chartbtn:not(.nodata)")[${i}].getBoundingClientRect();return [r.left+8,r.top+8]})())`); await sleep(900); await js(`document.querySelectorAll(".tile-chartbtn:not(.nodata)")[${i}].click()`); await sleep(1200); }
      await sleep(3500);
    },
    // Tuile Rapport : exemple complet, défilement des blocs, puis édition d'un bloc
    rapport: async () => {
      await set({ theme: "zenith", layout: "report" }); await load(); await sleep(1500);
      if (await js(`!!document.querySelector(".rp-welcome")`)) await click(".rp-welcome .rp-btn", "xemple"); await until(`document.querySelectorAll(".rp-card").length>=6`); await sleep(2800);
      const scroll = (y) => js(`document.querySelector(".rp-scroll").scrollTo({ top: ${y}, behavior: "smooth" })`);
      await scroll(380); await sleep(2800); await scroll(760); await sleep(2800); await scroll(2000); await sleep(2800); await scroll(0); await sleep(1800);
      await click(".rp-bar .rp-btn", "Configurer"); await sleep(1200);
      await click(".rp-card.t-combo"); await sleep(3200);
      await scroll(900); await click(".rp-card.t-funnel"); await sleep(3200);
      await click(".rp-bar .rp-btn", "Terminer"); await sleep(1500);
    },
    // Tableur : données de ventes, formules, puis graphique par l'assistant
    tableur: async () => {
      const cells = {}; const put = (a, v, s) => { cells[a] = s ? { v, s } : { v }; };
      ["Mois", "Ventes", "Charges", "Marge"].forEach((h, i) => put(`${"ABCD"[i]}1`, h, { b: true }));
      const sales = [4200, 4650, 5100, 4900, 5600, 6100], cost = [3100, 3250, 3400, 3350, 3700, 3900];
      ["Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin"].forEach((m, i) => { const r = i + 2; put(`A${r}`, m); put(`B${r}`, sales[i]); put(`C${r}`, cost[i]); put(`D${r}`, `=B${r}-C${r}`); });
      put("A8", "Total", { b: true }); ["B", "C", "D"].forEach((c) => put(`${c}8`, `=SUM(${c}2:${c}7)`, { b: true }));
      await fetch("http://127.0.0.1:8765/api/sheets/sheet-1", { method: "PUT", body: JSON.stringify({ version: 1, active: 0, sheets: [{ name: "Ventes", cells, colW: {}, freeze: 0, charts: [], xcharts: [] }] }) });
      await set({ theme: "glass", layout: "sheet" }); await load(); await sleep(3000);
      await click(".sh-b", "Graphique"); await until(`!!document.querySelector(".cw-h")`); await sleep(2200);
      await click(".cw-kind", "Anneau"); await sleep(1800);
      await click(".cw-kind", "Colonne et ligne"); await sleep(2200);
      await click(".cw-row input[placeholder='A1:D10']"); await js(`(() => { const el=document.querySelector(".cw-row input[placeholder='A1:D10']"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,"A1:C7"); el.dispatchEvent(new Event("input",{bubbles:true})); })()`); await sleep(2200);
      await click(".cw-f .sh-b.on"); await until(`!!document.querySelector(".sh-chart-box, .xchart, svg.xc")||document.querySelectorAll(".sh-cells svg").length>0`).catch(() => {}); await sleep(1500);
      await js(`document.querySelector(".sh-grid").scrollTo({ top: 150, behavior: "smooth" })`); await sleep(4500);
    },
    // Recherche globale Ctrl+K
    recherche: async () => {
      await set({ theme: "mint", layout: "search" }); await load(); await sleep(1500);
      await key("k", { ctrlKey: true }); await until(`!!document.querySelector(".pal input, input[placeholder^='Rechercher une tuile']")`); await sleep(800);
      await type("input[placeholder^='Rechercher une tuile']", "jira"); await sleep(1800);
      await key("ArrowDown"); await sleep(1200); await key("Enter"); await sleep(2500);
    },
    // Menu « + » en capsule
    menu: async () => {
      await set({ theme: "zenith", layout: "dash" }); await load(); await sleep(1500);
      await click(".sb-bubble"); await until(`!!document.querySelector(".sidebar.open")`); await sleep(1200);
      await js(`(()=>{const s=document.createElement("style");s.id="rec-hover";s.textContent=".sidebar.open{width:272px!important}.sidebar.open .sb-label,.sidebar.open .sb-sec span{opacity:1!important}";document.head.appendChild(s)})()`);
      await sleep(2800); await key("k", { ctrlKey: true }); await sleep(2000);
    },
  };

  fs.mkdirSync(OUT, { recursive: true });
  const wanted = process.argv.slice(2).filter((a) => SCENES[a]);
  for (const name of wanted.length ? wanted : Object.keys(SCENES)) {
    console.log("scénario", name);
    const frames = []; let stop = false; const t0 = Date.now();
    const loop = (async () => { while (!stop) { const t = Date.now(); const img = await win.webContents.capturePage(); frames.push([t - t0, img.toJPEG(88)]); await sleep(Math.max(0, 1000 / FPS - (Date.now() - t))); } })();
    try { await SCENES[name](); } finally { stop = true; await loop; }
    const file = path.join(OUT, `${name}.mp4`);
    const ff = spawn(FFMPEG, ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-vf", `scale=${W}:${H}`, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", file], { stdio: ["pipe", "inherit", "inherit"] });
    const total = frames.at(-1)[0]; let j = 0;
    for (let k = 0; k * 1000 / FPS <= total; k++) { while (j + 1 < frames.length && frames[j + 1][0] <= k * 1000 / FPS) j++; if (!ff.stdin.write(frames[j][1])) await new Promise((r) => ff.stdin.once("drain", r)); }
    ff.stdin.end(); await new Promise((r) => ff.on("close", r));
    console.log("ok", file, (total / 1000).toFixed(1) + " s,", frames.length, "images");
  }
  app.quit();
}
app.whenReady().then(main).catch((e) => { console.error("ÉCHEC :", e.message); app.exit(1); });
