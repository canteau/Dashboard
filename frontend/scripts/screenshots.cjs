// Captures d'écran du didacticiel (src/assets/tutorial/<fr|en>-<nom>.jpg), prises dans Electron HORS ÉCRAN sur l'API factice.
//   1) node scripts/mock-api.cjs &            2) node_modules/.bin/vite --config scripts/vite.shot.config.mjs &
//   3) node_modules/.bin/electron scripts/screenshots.cjs
// Profil Electron temporaire : ne touche ni la disposition, ni les réglages, ni la vraie Gateway.
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const OUT = path.join(__dirname, "..", "src", "assets", "tutorial");
const THEMES = ["glass", "zenith", "lightning", "mint", "ember"];
const APP = "http://localhost:5199/", MOCK = "http://127.0.0.1:8765/__set";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "dash-shots-")));
app.disableHardwareAcceleration();

app.whenReady().then(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const win = new BrowserWindow({ width: 1280, height: 800, show: false, webPreferences: { offscreen: true, contextIsolation: true } });
  const js = (code) => win.webContents.executeJavaScript(code);
  let curLang = "fr";
  const set = (q) => fetch(`${MOCK}?${new URLSearchParams({ lang: curLang, ...q })}`);
  const until = async (cond, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await js(cond).catch(() => false)) return true; await sleep(150); } throw new Error("délai dépassé : " + cond); };
  const load = async (lang) => { await win.loadURL(APP); await js(`localStorage.setItem("dashboard-lang", ${JSON.stringify(lang)})`); await win.loadURL(APP); await until(`document.querySelectorAll(".tile").length > 0`); await sleep(4300); }; // 4,3 s : laisse finir le lever de soleil du thème Braise (3 s)
  const shot = async (name, lang) => { const img = await win.webContents.capturePage(); fs.writeFileSync(path.join(OUT, `${lang}-${name}.jpg`), img.toJPEG(84)); console.log("ok", `${lang}-${name}`); };
  const click = (sel, txt) => js(`(() => { const els = [...document.querySelectorAll(${JSON.stringify(sel)})]; const e = ${txt ? `els.find((x) => x.textContent.includes(${JSON.stringify(txt)}))` : "els[0]"}; if (!e) return false; e.click(); return true; })()`);

  for (const lang of (process.env.LANGS || "fr,en").split(",")) {
    curLang = lang;
    for (const th of THEMES) { await set({ theme: th, layout: "dash", accounts: 1 }); await load(lang); await shot(`theme-${th}`, lang); }
    await set({ theme: "glass", layout: "dash", accounts: 1 }); await load(lang);
    fs.copyFileSync(path.join(OUT, `${lang}-theme-glass.jpg`), path.join(OUT, `${lang}-tiles.jpg`));
    win.setContentSize(1280, 1180); await sleep(400);
    await click(".sb-bubble"); await until(`!!document.querySelector(".sidebar.open")`); await sleep(900);
    // survol simulé (le :hover ne se déclenche pas hors écran) : capsule élargie, libellés + actions visibles
    await js(`(() => { const st = document.createElement("style"); st.id = "shot-hover"; st.textContent = ".sidebar.open{width:272px!important}.sidebar.open .sb-label,.sidebar.open .sb-sec span{opacity:1!important;transform:none!important}.sidebar.open .sb-acts{opacity:1!important;pointer-events:auto}"; document.head.append(st); })()`);
    await sleep(700); await shot("menu", lang);
    win.setContentSize(1280, 800); await sleep(300);

    await set({ layout: "skilledit" }); await load(lang);
    await click(".ask-tempo button", "✎"); await until(`!!document.querySelector(".prompt-edit textarea")`); await sleep(500); await shot("skill", lang);

    await set({ layout: "skillgen" }); await load(lang);
    await until(`!!document.querySelector(".sg input")`);
    await js(`(() => { const set = (el, v) => { const p = Object.getPrototypeOf(el); Object.getOwnPropertyDescriptor(p, "value").set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); };
      const ins = document.querySelectorAll(".sg input")[0]; set(ins, "jira-du-jour"); })()`);
    await click(".sg button", lang === "fr" ? "exemple" : "example"); await sleep(300);
    await js(`document.querySelectorAll(".sg details").forEach((d) => (d.open = true)); document.querySelector('.sg input[type=checkbox]:not(:disabled)')?.click()`); await sleep(500); await shot("skillgen", lang);

    await set({ layout: "mail", accounts: 1 }); await load(lang);
    await until(`document.querySelectorAll(".mail-row").length > 0`); await click(".mail-row"); await until(`!!document.querySelector(".mail-read")`); await sleep(500); await shot("mail", lang);

    for (const th of ["ember", "glass"]) { await set({ theme: th, layout: "meteo" }); await load(lang); await until(`document.querySelectorAll(".wx-img svg").length > 5`); await sleep(500); await shot(`meteo-${th}`, lang); }
    for (const th of ["ember", "glass"]) { await set({ theme: th, layout: "launch" }); await load(lang); await until(`document.querySelectorAll(".tile-mini").length > 0`); await sleep(500); await shot(`launch-${th}`, lang); }
    await set({ theme: "glass" });
    for (const th of ["glass", "ember", "zenith", "lightning", "mint"]) { // graphiques d'une tuile MCP : barres, anneau, courbe, aux couleurs du thème
      await set({ theme: th, layout: "chart" }); await load(lang);
      await until(`document.querySelectorAll(".tile-btn[aria-pressed]:not(.tile-maxbtn)").length === 3`, 25000);
      await js(`document.querySelectorAll(".tile-btn[aria-pressed]:not(.tile-maxbtn)").forEach((b) => b.click())`);
      await until(`document.querySelectorAll(".dc-chart svg").length === 3`); await sleep(1500); await shot(`chart-${th}`, lang);
    }
    await set({ theme: "ember", layout: "charttable" }); await load(lang); // tableau trié (flèche ▲) + filtre actif
    await until(`!!document.querySelector(".tile-chartbtn:not(.nodata)")`, 25000); await js(`document.querySelector(".tile-chartbtn").click()`);
    await until(`!!document.querySelector(".dc-table th")`); await js(`document.querySelectorAll(".dc-cell")[3]?.classList.add("hov"); document.querySelector(".dc-table").open = true`); await sleep(1200); await shot("chart-table", lang);
    await set({ theme: "glass" });
    await set({ layout: "mailform", accounts: 0 }); await load(lang);
    await until(`!!document.querySelector(".mail-form")`); await js(`(() => { const set = (el, v) => { const p = Object.getPrototypeOf(el); Object.getOwnPropertyDescriptor(p, "value").set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); }; set(document.querySelector('.mail-form input[type=email]'), "prenom@fournisseur.fr"); })()`);
    await sleep(500); await shot("mailform", lang);
  }
  app.quit();
}).catch((e) => { console.error("ÉCHEC :", e.message); app.exit(1); });
