// Parcours de l'interface dans Electron hors écran sur l'API factice (lancé par ../../test.sh).
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const APP = "http://localhost:5199/", MOCK = "http://127.0.0.1:8765/__set";
const LAYOUTS = ["dash", "report", "sheet", "mail", "mailform", "meteo", "launch", "chart", "charttable", "kb", "vault", "search", "skillgen", "skilledit", "first"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "dash-smoke-")));
app.disableHardwareAcceleration();
const fatal = (e) => { console.log("ECHEC script :", (e && e.message) || e); app.exit(1); };
process.on("unhandledRejection", fatal);
setTimeout(() => fatal("parcours trop long (5 min)"), 300000).unref();

app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1280, height: 800, show: false, webPreferences: { offscreen: true, contextIsolation: true } });
  let errors = [], bad = 0;
  win.webContents.on("console-message", (_e, level, message) => { if (level >= 3 && !/Failed to load resource|ERR_|net::/.test(message)) errors.push(message.slice(0, 200)); });
  const js = (code) => win.webContents.executeJavaScript(code);
  const until = async (cond, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await js(cond).catch(() => false)) return true; await sleep(150); } return false; };
  const check = (label, ok) => { if (!ok) { bad++; console.log("ECHEC", label); } };
  const load = async (lang, layout) => {
    await fetch(`${MOCK}?${new URLSearchParams({ lang, layout, theme: "glass", accounts: 1 })}`);
    await win.loadURL(APP); await js(`localStorage.setItem("dashboard-lang", "${lang}")`); errors = []; await win.loadURL(APP);
    return until(`!!document.querySelector(".sb-bubble, .add-bubble, .tile")`, 40000);
  };
  for (const lang of ["fr", "en"]) for (const layout of LAYOUTS) {
    check(`${lang}/${layout} : affichage`, await load(lang, layout));
    await sleep(1500);
    check(`${lang}/${layout} : page non vide`, await js(`document.querySelector("#root").innerText.trim().length > 0`));
    check(`${lang}/${layout} : erreurs console ${errors.join(" | ")}`, errors.length === 0);
    console.log("vu", `${lang}/${layout}`);
  }
  // Client mail : coffre fermé, œil, alerte Google
  await load("fr", "mailform");
  await fetch(`${MOCK}?accounts=0`); await win.loadURL(APP);
  check("formulaire de compte mail", await until(`!!document.querySelector(".mail-form")`));
  check("coffre fermé : message", await until(`!!document.querySelector(".mail-form .sealed-note")`));
  check("coffre fermé : enregistrement bloqué", await js(`document.querySelector(".mail-form .primary").disabled`));
  await js(`document.querySelector(".mail-pw button").click()`);
  check("œil : mot de passe affiché", await until(`document.querySelector(".mail-pw input").type === "text"`));
  await js(`(() => { const e = document.querySelector('.mail-form input[type=email]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(e, "a@gmail.com"); e.dispatchEvent(new Event("input", { bubbles: true })); })()`);
  check("alerte compte Google", await until(`!!document.querySelector(".mail-warn a")`));
  const fields = () => js(`[...document.querySelectorAll(".mail-form input")].map((i) => i.value).join("|")`);
  check("Gmail : serveurs remplis", /imap\.gmail\.com/.test(await fields()) && /smtp\.gmail\.com/.test(await fields()));
  await js(`(() => { const e = document.querySelector('.mail-form input[type=email]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(e, ""); e.dispatchEvent(new Event("input", { bubbles: true })); })()`);
  await sleep(300);
  check("adresse retirée : serveurs retirés", !/gmail\.com/.test(await fields()));
  // Réponse mise en forme
  await load("fr", "mail");
  await until(`document.querySelectorAll(".mail-row").length > 0`);
  await js(`document.querySelector(".mail-row").click()`);
  await until(`!!document.querySelector("iframe.mail-html")`);
  await js(`[...document.querySelectorAll(".mail-tools button")].find((b) => b.textContent === "Répondre").click()`);
  check("éditeur et message d'origine", await until(`!!document.querySelector(".mail-input") && !!document.querySelector(".mail-quote iframe[sandbox='']")`));
  check("message d'origine hors de la zone de saisie", await js(`document.querySelector(".mail-input").innerHTML === ""`));
  await js(`(() => { const e = document.querySelector(".mail-input"); e.focus(); document.execCommand("bold"); document.execCommand("insertText", false, "Merci"); })()`);
  await js(`document.querySelector(".mail-compose .primary").click()`);
  let sent = {};
  for (let i = 0; i < 40 && !sent.html; i++) { await sleep(150); sent = await (await fetch("http://127.0.0.1:8765/__sent")).json(); }
  check("envoi en HTML mis en forme", /<(b|strong)[ >]|font-weight/.test(sent.html || "") && /Merci/.test(sent.html || ""));
  check("version texte et citation", /^Merci/.test(sent.body || "") && /\n> /.test(sent.body || "") && /<blockquote/.test(sent.html || ""));
  // Panne réseau : image et message
  await fetch(`${MOCK}?down=1`);
  await load("fr", "meteo");
  check("réseau coupé : image et message", await until(`!!document.querySelector(".net-down svg")`));
  await fetch(`${MOCK}?down=0`);
  // Client mail : affichage HTML isolé
  await load("fr", "mail");
  check("liste des mails", await until(`document.querySelectorAll(".mail-row").length > 0`));
  await js(`document.querySelector(".mail-row").click()`);
  check("mail HTML en cadre isolé", await until(`!!document.querySelector("iframe.mail-html") && !document.querySelector("iframe.mail-html").sandbox.contains("allow-scripts")`));
  check("images distantes bloquées", await js(`document.querySelector("iframe.mail-html").srcdoc.includes("img-src data:;")`));
  console.log(`${bad} échec(s)`);
  app.exit(bad ? 1 : 0);
});
