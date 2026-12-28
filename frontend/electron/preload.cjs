// Expose à la page principale : le jeton du coffre et les commandes du menu (pas aux <webview>, sans ce preload).
const { contextBridge, ipcRenderer } = require("electron");
const arg = process.argv.find((a) => a.startsWith("--dashboard-token="));
contextBridge.exposeInMainWorld("dashboard", {
  setupRetry: () => ipcRenderer.send("setup-retry"), // page « Préparation en cours » (Windows)
  token: arg ? arg.split("=")[1] : "",
  setTheme: (name) => ipcRenderer.send("theme-changed", name), // pour cocher le thème actif dans le menu
  setTransp: (on, level) => ipcRenderer.send("transp-changed", !!on, level),
  setLlmLocal: (model, gpu) => ipcRenderer.send("llm-local-changed", model, !!gpu),
  setLang: (lang, pref) => ipcRenderer.send("lang-changed", lang, pref), // langue effective + préférence (auto|fr|en) : menus traduits
  relaunch: () => ipcRenderer.send("app-relaunch"),
  setProxy: (cfg) => ipcRenderer.invoke("proxy-set", cfg), // proxy de la page et des tuiles web (réglage Réseau)
  restartGateway: () => ipcRenderer.invoke("gateway-restart"), // stop / start complet : Gateway + MCP + orphelins
  notify: (title, body) => ipcRenderer.send("notify", title, body), // notification de bureau
  debug: { collect: () => ipcRenderer.invoke("debug-collect"), save: (text) => ipcRenderer.invoke("debug-save", text) }, // mode débogage
  backup: { save: () => ipcRenderer.send("backup-save"), restore: () => ipcRenderer.send("backup-restore") }, // sauvegarde / restauration (menu Sauvegarde, réglages du menu +)
  quit: () => ipcRenderer.send("app-quit"), // quitter l'application (bouton « éteindre » du menu en plein écran)
  fullscreen: { // plein écran (menu du haut caché, visible quand la souris touche le haut) ; choix mémorisé par le processus principal
    menubar: { get: () => ipcRenderer.invoke("menubar-get"), set: (on) => ipcRenderer.invoke("menubar-set", !!on) }, // menu du haut fixe en plein écran
    get: () => ipcRenderer.invoke("fullscreen-get"), set: (on) => ipcRenderer.invoke("fullscreen-set", !!on),
    onChange: (cb) => { const h = (_e, on) => cb(on); ipcRenderer.on("fullscreen-changed", h); return () => ipcRenderer.removeListener("fullscreen-changed", h); },
  },
  setEco: (on) => ipcRenderer.send("eco-changed", !!on),
  setWaves: (on) => ipcRenderer.send("waves-changed", !!on),
  setFusion: (on) => ipcRenderer.send("fusion-changed", !!on),
  term: {
    open: (id, cols, rows) => ipcRenderer.send("term-open", id, cols, rows),
    write: (id, d) => ipcRenderer.send("term-write", id, d),
    resize: (id, c, r) => ipcRenderer.send("term-resize", id, c, r),
    kill: (id) => ipcRenderer.send("term-kill", id),
    onData: (cb) => { const h = (_e, id, d) => cb(id, d); ipcRenderer.on("term-data", h); return () => ipcRenderer.removeListener("term-data", h); },
    onExit: (cb) => { const h = (_e, id, c) => cb(id, c); ipcRenderer.on("term-exit", h); return () => ipcRenderer.removeListener("term-exit", h); },
  },
  launcher: {
    pick: () => ipcRenderer.invoke("launcher-pick"),
    info: (target) => ipcRenderer.invoke("launcher-info", target),
    run: (target, args) => ipcRenderer.invoke("launcher-run", target, args),
  },
  platform: process.platform,
  onMenu: (cb) => {
    const h = (_e, cmd) => cb(cmd);
    ipcRenderer.on("dashboard-menu", h);
    return () => ipcRenderer.removeListener("dashboard-menu", h);
  },
});
