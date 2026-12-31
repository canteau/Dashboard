# Sources — 05-frontend-src-css

Généré par `build_sources_bundle.py`. Chaque bloc = un fichier, à recréer à l'identique au chemin indiqué (relatif à la racine du projet).

<!-- FILE: frontend/src/style.css sha256=f96c0dceeb8dd899e9e66db708e3474c5c0f74fcdaab26de06c49bdee1ebbc3e -->
```css
* { box-sizing: border-box; }
html, body, #root { height: 100%; margin: 0; }
body { font-family: system-ui, sans-serif; background: #eef0f4; overflow: hidden; }
.canvas { position: relative; width: 100%; height: 100%; overflow: auto; }

.tile { position: absolute; display: flex; flex-direction: column; background: var(--tile-bg, #fff); color: var(--tile-fg, #222); border-radius: 10px;
  container-type: inline-size; box-shadow: 0 1px 4px #0003; transition: transform .15s ease, box-shadow .15s ease; }
.tile:hover { transform: scale(1.02); box-shadow: 0 6px 18px #0004; }
.tile-head { display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; cursor: grab;
  background: color-mix(in srgb, var(--tile-bg, #fff) 93%, #000); border-radius: 10px 10px 0 0; user-select: none; touch-action: none; }
.tile-head:active { cursor: grabbing; }
.tile-title { font-weight: 600; font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tile-close { border: 0; background: none; font-size: 18px; line-height: 1; cursor: pointer; color: inherit; opacity: .6; }
.tile-close:hover { opacity: 1; }
.tile-close:hover { color: #c2403a; }
.tile-body { font-size: clamp(11px, 3.4cqw, 14px); flex: 1; min-height: 0; overflow: auto; padding: 10px 12px; }
.web { display: flex; width: 100%; height: 100%; }
.tile-body:has(.web) { padding: 0; overflow: hidden; }
body.interacting webview { pointer-events: none; }
body.interacting { user-select: none; }

/* poignée triangulaire en bas à droite */
.tile-resize { position: absolute; right: 0; bottom: 0; width: 22px; height: 22px; cursor: nwse-resize;
  background: linear-gradient(135deg, transparent 50%, #9aa 50%); border-radius: 0 0 10px 0; touch-action: none; }

.item { border-left: 4px solid #aaa; padding: 4px 8px; margin: 8px 0; }
.item.high { border-color: #c2403a; } .item.medium { border-color: #d9a521; } .item.low { border-color: #5fa8aa; }
.item p { margin: 2px 0; opacity: .72; font-size: .9em; }
.err { color: #c2403a; } .muted { opacity: .6; }

.add { position: fixed; right: 20px; top: 50%; transform: translateY(-50%); z-index: 100000; display: flex; align-items: center; gap: 10px; }
.add-bubble { width: 52px; height: 52px; border-radius: 50%; border: 0; background: #2b8a8d; color: #fff; font-size: 30px;
  line-height: 1; cursor: pointer; box-shadow: 0 3px 10px #0004; }
.add-bubble:hover { background: #237a7d; }
.add-panel { background: #fff; border-radius: 10px; box-shadow: 0 4px 16px #0004; padding: 12px; width: 260px; }
.add-panel h3 { margin: 4px 0 6px; font-size: 13px; color: #666; text-transform: uppercase; }
.add-item { display: block; width: 100%; text-align: left; padding: 7px 10px; margin: 3px 0; border: 1px solid #dde; border-radius: 6px; background: #fafbff; cursor: pointer; }
.add-item:hover { background: #eef2ff; }
.add-panel form { display: flex; gap: 6px; }
.add-panel input { flex: 1; min-width: 0; padding: 6px 8px; border: 1px solid #ccd; border-radius: 6px; }
.add-panel form button { padding: 6px 10px; border: 0; border-radius: 6px; background: #2b8a8d; color: #fff; cursor: pointer; }

.item.clickable { cursor: pointer; border-radius: 0 6px 6px 0; }
.item.clickable:hover { background: color-mix(in srgb, currentColor 9%, transparent); }
.detail { margin: 0 0 8px; } .detail > div { display: flex; gap: 8px; padding: 3px 0; border-bottom: 1px solid color-mix(in srgb, currentColor 14%, transparent); font-size: .93em; }
.detail dt { width: 130px; flex: none; opacity: .6; } .detail dd { margin: 0; word-break: break-word; }
.tile-body h4 { margin: 10px 0 4px; font-size: .86em; opacity: .6; text-transform: uppercase; }
pre.long { white-space: pre-wrap; word-break: break-word; font: inherit; font-size: .93em; background: color-mix(in srgb, currentColor 7%, transparent); padding: 8px; border-radius: 6px; margin: 0; }

/* panneau + : lignes MCP / URL avec barre d'état et boutons − / + */
.add-panel { max-height: 80vh; overflow: auto; width: 290px; }
.row { display: flex; align-items: center; gap: 8px; margin: 4px 0; }
.row-name { flex: 1; min-width: 0; text-align: left; padding: 6px 8px; border: 1px solid #dde; border-radius: 6px; background: #fafbff; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.row-name:hover { background: #eef2ff; }
.status { width: 6px; height: 22px; border-radius: 3px; background: #bbb; flex: none; }
.status.on { background: #2f9e6b; } .status.off { background: #d1453b; } .status.unknown { background: #bbb; }
.row-btn { width: 24px; height: 24px; border: 1px solid #ccd; border-radius: 50%; background: #fff; cursor: pointer; line-height: 1; font-size: 16px; padding: 0; flex: none; }
.row-btn:hover { background: #fee; border-color: #d1453b; color: #d1453b; }
.row-btn.plus:hover:not(:disabled) { background: #e8f5ec; border-color: #2f9e6b; color: #2f9e6b; }
.row-btn:disabled { opacity: .4; cursor: default; }
.add-panel select, .add-panel input { flex: 1; min-width: 0; padding: 6px 8px; border: 1px solid #ccd; border-radius: 6px; }

.web-wrap { width: 100%; height: 100%; position: relative; }
.tile-zoom { margin-left: auto; margin-right: 8px; font-size: 11px; color: #888; font-variant-numeric: tabular-nums; }

/* palette de la tuile */
.pal { position: relative; margin-left: auto; margin-right: 6px; }
.tile-head .tile-zoom { margin-left: 8px; margin-right: 0; }
.tile-btn { border: 0; background: none; cursor: pointer; color: inherit; opacity: .6; padding: 2px 4px; display: flex; }
.tile-btn:hover { opacity: 1; }
.pal-pop { position: fixed; width: 236px; background: #fff; color: #222; border-radius: 10px; box-shadow: 0 6px 20px #0005; padding: 10px; z-index: 1000; cursor: default; }
.pal-label { display: block; font-size: 11px; text-transform: uppercase; color: #777; margin: 2px 0 5px; }
.pal-grid { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
.pal-sw { width: 22px; height: 22px; border-radius: 50%; border: 1px solid #0003; cursor: pointer; padding: 0; }
.pal-sw:hover { transform: scale(1.15); }
.pal-sw.sel { outline: 2px solid #2b8a8d; outline-offset: 1px; }
.pal-none { background: linear-gradient(135deg, #fff 45%, #c2403a 45%, #c2403a 55%, #fff 55%); }
.pal-custom { width: 26px; height: 24px; padding: 0; border: 0; background: none; cursor: pointer; }
.pal-reset { width: 100%; padding: 5px; border: 1px solid #ccd; border-radius: 6px; background: #fafbff; cursor: pointer; font-size: 12px; }
.pal-bar { display: flex; align-items: center; justify-content: space-between; margin: -10px -10px 6px; padding: 6px 8px 6px 10px; cursor: grab; touch-action: none; user-select: none; background: #eceff1; border-radius: 10px 10px 0 0; font-size: 12px; font-weight: 600; color: #555; }
.pal-bar:active { cursor: grabbing; }
.pal-x {  border: 0; background: none; font-size: 18px; line-height: 1; cursor: pointer; color: #777; }
.pal-x:hover { color: #c2403a; }

/* tuile système */
.sys-bar { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; font-size: .86em; }
.sys-bar select { margin-left: 6px; font: inherit; }
.sys-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; }
.sys-card { border: 1px solid color-mix(in srgb, currentColor 18%, transparent); border-radius: 8px; padding: 6px 8px; }
.sys-card-head { display: flex; justify-content: space-between; gap: 6px; font-size: .86em; } .sys-card-head strong { font-size: 1.3em; }
.sys-spark { width: 100%; height: 42px; display: block; background: color-mix(in srgb, currentColor 6%, transparent); border-radius: 4px; margin-top: 4px; }
.sys-sort { margin-left: 6px; border: 1px solid color-mix(in srgb, currentColor 30%, transparent); background: none; color: inherit; border-radius: 10px; font-size: .9em; padding: 0 8px; cursor: pointer; text-transform: none; }
.sys-sort.on { background: color-mix(in srgb, currentColor 18%, transparent); }
.sys-proc { display: grid; grid-template-columns: 1fr auto auto; gap: 10px; align-items: center; font-size: .93em; }
.sys-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .sys-proc span:not(.sys-name) { font-variant-numeric: tabular-nums; opacity: .8; }

/* coffre de secrets */
.vault-lock { display: flex; flex-direction: column; gap: 8px; max-width: 320px; margin: 10px auto; }
.vault-lock input, .vault-bar input, .secret input, .secret textarea { padding: 6px 8px; border: 1px solid #ccd; border-radius: 6px; font: inherit; min-width: 0; }
.vault-lock button, .vault-bar button, .vault-import, .secret button { padding: 5px 10px; border: 1px solid #ccd; border-radius: 6px; background: #fff; color: #222; cursor: pointer; font: inherit; font-size: .9em; white-space: nowrap; }
.vault-bar { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; } .vault-bar input { flex: 1; min-width: 120px; }
.secret { display: flex; flex-direction: column; gap: 8px; } .secret label > span { display: block; font-size: .8em; opacity: .65; margin-bottom: 2px; }
.secret-field { display: flex; gap: 4px; } .secret-field input { flex: 1; } .secret textarea { width: 100%; }
.secret-actions { display: flex; gap: 8px; } .secret .primary { background: #2b8a8d; color: #fff; border-color: #2b8a8d; } .secret .danger:hover { background: #fee; color: #c00; border-color: #c00; }

/* ================= Thème « liquid glass » =================
   Fond en dégradé animé, tuiles en verre dépoli (flou + reflet spéculaire + bords lumineux).
   Placé en fin de fichier : surcharge les styles plats ci-dessus. */
body { background: linear-gradient(135deg, #d6ecff, #5fb0ff); background-attachment: fixed; } /* remplacé à l'exécution par le dégradé réglé dans le menu « Fond » */

.tile {
  --glass: color-mix(in srgb, var(--tile-bg, #fff) 58%, transparent);
  background: linear-gradient(145deg, color-mix(in srgb, var(--tile-bg, #fff) 72%, transparent), var(--glass));
  backdrop-filter: blur(22px) saturate(1.7); -webkit-backdrop-filter: blur(22px) saturate(1.7);
  border: 1px solid rgba(255, 255, 255, .6); border-radius: 20px;
  box-shadow: 0 8px 32px rgba(20, 70, 72, .18), inset 0 1px 0 rgba(255, 255, 255, .85), inset 0 -1px 0 rgba(255, 255, 255, .25), inset 0 0 24px rgba(255, 255, 255, .18);
  transition: transform .25s cubic-bezier(.2, .8, .2, 1), box-shadow .25s ease;
  animation: tile-in .4s cubic-bezier(.2, .8, .2, 1) both;
}
@keyframes tile-in { from { opacity: 0; transform: translateY(12px) scale(.96); } to { opacity: 1; transform: none; } }
/* reflet spéculaire en haut à gauche */
.tile::before { content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
  background: radial-gradient(120% 70% at 0% 0%, rgba(255, 255, 255, .45), transparent 55%); }
.tile:hover { transform: translateY(-2px) scale(1.012);
  box-shadow: 0 16px 44px rgba(20, 70, 72, .26), inset 0 1px 0 rgba(255, 255, 255, .95), inset 0 -1px 0 rgba(255, 255, 255, .3), inset 0 0 28px rgba(255, 255, 255, .28); }
.tile-head { background: linear-gradient(180deg, rgba(255, 255, 255, .38), rgba(255, 255, 255, .08)); border-bottom: 1px solid rgba(255, 255, 255, .45); border-radius: 20px 20px 0 0; padding: 10px 16px; }
.tile-body { padding: 12px 16px; border-radius: 0 0 20px 20px; }
.tile-body:has(.web) { border-radius: 0 0 20px 20px; overflow: hidden; }
.tile-resize { border-radius: 0 0 20px 0; background: linear-gradient(135deg, transparent 52%, rgba(255, 255, 255, .85) 52%, rgba(120, 140, 190, .6)); opacity: .7; }
.tile-resize:hover { opacity: 1; }
.tile-close, .tile-btn { border-radius: 8px; transition: background .15s, opacity .15s; }
.tile-close { width: 26px; height: 26px; } .tile-close:hover, .tile-btn:hover { background: rgba(255, 255, 255, .45); }

.item { border-radius: 12px; background: rgba(255, 255, 255, .3); border: 1px solid rgba(255, 255, 255, .5); border-left-width: 4px; padding: 8px 12px; margin: 8px 0;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .6); transition: background .15s, transform .15s; }
.item.clickable { border-radius: 12px; }
.item.clickable:hover { background: rgba(255, 255, 255, .55); transform: translateX(2px); }
.sys-card, pre.long { background: rgba(255, 255, 255, .28); border: 1px solid rgba(255, 255, 255, .5); border-radius: 12px; }
.sys-spark { background: rgba(255, 255, 255, .25); }

/* panneaux, bulle « + », nuancier */
.add-bubble { background: linear-gradient(145deg, rgba(255, 255, 255, .75), rgba(150, 180, 255, .55)); color: #1c6568;
  border: 1px solid rgba(255, 255, 255, .8); backdrop-filter: blur(14px); box-shadow: 0 8px 24px rgba(20, 70, 72, .3), inset 0 1px 0 #fff; transition: transform .2s, box-shadow .2s; }
.add-bubble:hover { background: linear-gradient(145deg, rgba(255, 255, 255, .9), rgba(150, 180, 255, .7)); transform: scale(1.08) rotate(90deg); }
.add-panel, .pal-pop { background: rgba(255, 255, 255, .55); backdrop-filter: blur(24px) saturate(1.8); -webkit-backdrop-filter: blur(24px) saturate(1.8);
  border: 1px solid rgba(255, 255, 255, .75); border-radius: 18px; box-shadow: 0 12px 40px rgba(20, 70, 72, .28), inset 0 1px 0 rgba(255, 255, 255, .9); animation: tile-in .25s ease both; }
.pal-bar { background: rgba(255, 255, 255, .45); border-radius: 18px 18px 0 0; }
.add-panel h3 { color: #4c5e5d; letter-spacing: .06em; }
.add-item, .pal-reset, .row-btn, .vault-lock button, .vault-bar button, .secret button { background: rgba(255, 255, 255, .55); border: 1px solid rgba(255, 255, 255, .8); transition: background .15s, transform .15s; }
.add-item:hover, .pal-reset:hover { background: rgba(255, 255, 255, .9); transform: translateY(-1px); }
.add-panel input, .add-panel select, .vault-lock input, .vault-bar input, .secret input, .secret textarea, .sys-bar select { background: rgba(255, 255, 255, .5); border: 1px solid rgba(255, 255, 255, .8); border-radius: 10px; outline: none; }
.add-panel input:focus, .vault-lock input:focus, .vault-bar input:focus, .secret input:focus, .secret textarea:focus { background: rgba(255, 255, 255, .85); box-shadow: 0 0 0 2px rgba(43, 138, 141, .35); }
.add-panel form button, .secret .primary { background: linear-gradient(145deg, #3da5a8, #2b8a8d); border: 0; color: #fff; }
.status { box-shadow: 0 0 8px currentColor; }
.status.on { color: #2f9e6b; } .status.off { color: #d1453b; }

@media (prefers-reduced-motion: reduce) { .tile, .add-panel, .pal-pop { animation: none; } .tile, .item, .add-bubble { transition: none; } }

/* ---- effet verre renforcé : réfraction, taches de fond, reflet qui suit le curseur ---- */
.canvas { position: relative; z-index: 1; }

.tile {
  backdrop-filter: blur(18px) saturate(1.8) brightness(1.06);
  -webkit-backdrop-filter: blur(18px) saturate(1.8) brightness(1.06);
}
/* Chromium (Electron) accepte un filtre SVG dans backdrop-filter : léger effet de réfraction/lentille */
@supports (backdrop-filter: url(#liquid)) {
  .tile { backdrop-filter: url(#liquid) blur(16px) saturate(1.8) brightness(1.06); }
}
.tile::before { background:
  radial-gradient(220px circle at var(--mx, 0%) var(--my, 0%), rgba(255, 255, 255, .55), transparent 70%),
  radial-gradient(120% 70% at 0% 0%, rgba(255, 255, 255, .35), transparent 55%); }
.tile-head, .tile-body, .tile-resize { position: relative; z-index: 1; }
.tile-resize { position: absolute; }

.vault-show { display: flex; align-items: center; gap: 6px; font-size: .86em; opacity: .75; cursor: pointer; } .vault-show input { flex: none; }
.vault-lock .primary { background: linear-gradient(145deg, #3da5a8, #2b8a8d); border: 0; color: #fff; padding: 8px 12px; }
.vault-lock .primary:disabled { opacity: .45; cursor: default; }

/* demande en langage naturel (tuile MCP) */
.ask { margin-bottom: 6px; } .ask form { display: flex; gap: 6px; align-items: flex-start; }
.ask textarea { flex: 1; width: 100%; resize: vertical; padding: 6px 8px; font: inherit; border-radius: 10px; border: 1px solid rgba(255, 255, 255, .8); background: rgba(255, 255, 255, .5); outline: none; }
.ask textarea:focus { background: rgba(255, 255, 255, .85); box-shadow: 0 0 0 2px rgba(43, 138, 141, .35); }
.ask button { padding: 6px 12px; border: 1px solid rgba(255, 255, 255, .8); border-radius: 10px; background: rgba(255, 255, 255, .6); color: #222; cursor: pointer; font: inherit; font-size: .9em; white-space: nowrap; }
.ask button:disabled { opacity: .5; cursor: default; } .ask .primary { background: linear-gradient(145deg, #3da5a8, #2b8a8d); border: 0; color: #fff; }
.ask-step, .ask-result { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
.ask-label { font-size: .8em; text-transform: uppercase; opacity: .6; } .ask-write { font-size: .86em; display: flex; gap: 6px; align-items: center; }
.ask-answer { max-height: 260px; overflow: auto; }
.ask-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.ask-limit { font-size: .86em; display: flex; align-items: center; gap: 6px; } .ask-limit input { width: 4.5em; padding: 3px 6px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, .8); background: rgba(255, 255, 255, .5); font: inherit; }
.ask details { margin-top: 4px; }

/* panneau de réglage du fond */
.bgp { position: fixed; z-index: 1001; width: 290px; padding: 10px; background: rgba(255, 255, 255, .6); color: #222; backdrop-filter: blur(24px) saturate(1.8); -webkit-backdrop-filter: blur(24px) saturate(1.8);
  border: 1px solid rgba(255, 255, 255, .75); border-radius: 18px; box-shadow: 0 12px 40px rgba(20, 70, 72, .28), inset 0 1px 0 rgba(255, 255, 255, .9); }
.bgp-preview { height: 46px; border-radius: 10px; border: 1px solid rgba(255, 255, 255, .8); margin-bottom: 8px; }
.bgp-sw { width: 26px; height: 26px; }
.bgp-row { display: flex; align-items: center; gap: 6px; margin-bottom: 8px; } .bgp-wrap { flex-wrap: wrap; }
.bgp-row input[type=color] { width: 36px; height: 28px; padding: 0; border: 0; background: none; cursor: pointer; }
.bgp button:not(.pal-x):not(.pal-sw):not(.pal-reset) { padding: 4px 8px; border: 1px solid rgba(255, 255, 255, .8); border-radius: 8px; background: rgba(255, 255, 255, .55); cursor: pointer; font: inherit; font-size: 12px; }
.bgp button.on { background: #2b8a8d; color: #fff; border-color: #2b8a8d; }
.bgp-angle { display: flex; align-items: center; gap: 6px; font-size: 12px; margin-bottom: 8px; } .bgp-angle input[type=range] { flex: 1; }
.bgp-angle input[type=number] { width: 4.2em; padding: 3px 6px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, .8); background: rgba(255, 255, 255, .5); }
.ask form { flex-direction: column; align-items: stretch; } .ask form button { align-self: flex-end; }

/* panneau Moteur LLM */
.llmp { width: 340px; max-height: calc(100vh - 20px); overflow: auto; }
.llmp-active { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; font-size: 12px; } .llmp-active .status { height: 12px; width: 12px; border-radius: 50%; flex: none; }
.llmp-choices { display: flex; flex-direction: column; gap: 5px; margin-bottom: 8px; }
.llmp-choices label { display: flex; gap: 8px; align-items: flex-start; padding: 6px 8px; border-radius: 10px; border: 1px solid rgba(255, 255, 255, .8); background: rgba(255, 255, 255, .4); cursor: pointer; font-size: 12px; }
.llmp-choices label.on { background: rgba(255, 255, 255, .85); box-shadow: 0 0 0 2px rgba(43, 138, 141, .45); }
.llmp-choices span { display: flex; flex-direction: column; } .llmp-choices small { opacity: .65; font-size: 11px; }
.llmp-f { display: flex; flex-direction: column; gap: 3px; font-size: 12px; margin-bottom: 8px; }
.llmp-f input, .llmp-f select { padding: 5px 8px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, .8); background: rgba(255, 255, 255, .55); font: inherit; min-width: 0; flex: 1; }
.llmp-save { width: 100%; padding: 7px; border: 0; border-radius: 10px; background: linear-gradient(145deg, #3da5a8, #2b8a8d); color: #fff; cursor: pointer; font: inherit; margin-bottom: 6px; }
.llmp-save:disabled { opacity: .45; cursor: default; }
.llmp .err, .llmp .muted { font-size: 12px; margin: 4px 0; } .llmp-note { font-size: 11px !important; }
.ask-engine { margin: 0 0 6px; font-size: .8em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bgp, .llmp { z-index: 100001; } /* au-dessus de la bulle « + » (z-index 100000) qui masquait des boutons */
.bgp .llmp-save { background: linear-gradient(145deg, #3da5a8, #2b8a8d); color: #fff; border: 0; padding: 7px; }

/* connexion d'un MCP (URL, email, jeton masqué) */
.creds { margin-bottom: 8px; border: 1px solid rgba(255, 255, 255, .6); border-radius: 12px; background: rgba(255, 255, 255, .25); padding: 4px 10px; }
.creds summary { cursor: pointer; font-size: .9em; padding: 4px 0; } .creds form { display: flex; flex-direction: column; gap: 6px; padding: 4px 0 8px; }
.creds label { display: flex; flex-direction: column; gap: 2px; font-size: .8em; opacity: .9; }
.creds input { padding: 5px 8px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, .8); background: rgba(255, 255, 255, .55); font: inherit; min-width: 0; }
.creds button { align-self: flex-end; padding: 5px 12px; border: 0; border-radius: 8px; background: linear-gradient(145deg, #3da5a8, #2b8a8d); color: #fff; cursor: pointer; font: inherit; font-size: .9em; }

/* prompt enregistré d'une tuile MCP */
.ask-saved { display: flex; flex-direction: column; gap: 4px; } .ask-quote { margin: 0; padding: 6px 10px; border-left: 3px solid #2b8a8d; background: rgba(255, 255, 255, .35); border-radius: 0 10px 10px 0; font-style: italic; }
.ask-actions { display: flex; gap: 6px; } .ask-cancel { margin-top: 6px; }
.row-btn.plus { font-size: 13px; }

.tile-title-input { flex: 1; min-width: 0; margin-right: 8px; font: inherit; font-weight: 600; font-size: 14px; padding: 2px 8px; border-radius: 8px; border: 1px solid rgba(43, 138, 141, .6); background: rgba(255, 255, 255, .85); color: #222; outline: none; box-shadow: 0 0 0 2px rgba(43, 138, 141, .25); }

/* ---- ascenseurs « verre » : fins, arrondis, translucides ; marges pour ne pas mordre sur les coins arrondis des tuiles ---- */
::-webkit-scrollbar { width: 10px; height: 10px; }
::-webkit-scrollbar-track { background: transparent; margin: 16px 0; }
::-webkit-scrollbar-track:horizontal { margin: 0 16px; }
::-webkit-scrollbar-thumb { background: rgba(43, 110, 112, .32); background-clip: padding-box; border: 3px solid transparent; border-radius: 10px; transition: background .15s; }
::-webkit-scrollbar-thumb:hover { background: rgba(43, 110, 112, .55); background-clip: padding-box; }
::-webkit-scrollbar-thumb:active { background: rgba(30, 90, 92, .7); background-clip: padding-box; }
::-webkit-scrollbar-corner { background: transparent; }

.canvas::-webkit-scrollbar-track { margin: 0; }   /* ascenseurs de la fenêtre : pas de marge, ils longent le bord */

.creds-own { font-size: .9em; opacity: .7; } .creds-scope { flex-direction: row !important; align-items: center; gap: 6px !important; }
.creds-actions { display: flex; justify-content: flex-end; gap: 6px; } .creds-actions button:not([type=submit]) { background: rgba(255, 255, 255, .6); color: #222; border: 1px solid rgba(255, 255, 255, .8); }

.ask-tempo { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; font-size: .86em; } .ask-tempo input { width: 4em; margin: 0 4px; padding: 2px 6px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, .8); background: rgba(255, 255, 255, .5); font: inherit; }

/* tuile agenda */
.cal-bar { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; } .cal-title { margin: 8px 0 2px; font-weight: 600; text-transform: capitalize; }
.cal-nav, .cal-seg { display: flex; gap: 4px; } .cal button { padding: 4px 10px; border: 1px solid rgba(255, 255, 255, .8); border-radius: 10px; background: rgba(255, 255, 255, .55); color: #222; cursor: pointer; font: inherit; font-size: .86em; }
.cal-seg button.on { background: #2b8a8d; color: #fff; border-color: #2b8a8d; } .cal button:disabled { opacity: .5; }
.cal-tempo { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: .8em; margin-bottom: 6px; } .cal-tempo input { width: 3.8em; margin: 0 4px; padding: 2px 6px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, .8); background: rgba(255, 255, 255, .5); font: inherit; }
.cal-day h4 { margin: 12px 0 4px; text-transform: capitalize; } .cal-day.today h4 { color: #237a7d; opacity: 1; } .cal-empty { margin: 4px 0; font-size: .9em; }
.cal-ev { display: grid; grid-template-columns: auto 1fr; gap: 10px; align-items: start; } .cal-time { font-variant-numeric: tabular-nums; opacity: .8; white-space: nowrap; }
.cal-subj { display: flex; flex-direction: column; min-width: 0; } .cal-subj small { opacity: .65; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cal-ev.cancelled { opacity: .5; } .cal-ev.cancelled strong { text-decoration: line-through; } .cal-ev.live { border-left-color: #2f9e6b; background: rgba(34, 178, 76, .18); }
.creds-ok { color: #1a8f3c; font-size: .9em; margin: 4px 0; } .creds summary { font-weight: 600; }
.bgp-note { font-size: 11px; margin: 0 0 6px; }
.ask-tempo input, .cal-tempo input { width: 4.8em; }

/* tuile système : camemberts (la grille et les SVG s'adaptent à la largeur de la tuile) */
.sys-view { display: flex; gap: 4px; } .sys-view button { padding: 2px 10px; border: 1px solid rgba(255, 255, 255, .8); border-radius: 10px; background: rgba(255, 255, 255, .5); color: #222; cursor: pointer; font: inherit; font-size: .86em; } .sys-view button.on { background: #2b8a8d; color: #fff; border-color: #2b8a8d; }
.sys-bar { flex-wrap: wrap; }
.sys-pies { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 9em), 1fr)); gap: 10px; }
.sys-pie { display: flex; flex-direction: column; align-items: center; min-width: 0; } .sys-pie-title { font-size: .8em; opacity: .75; text-align: center; margin-bottom: 2px; }
.sys-pie-svg { width: 100%; max-width: 14em; height: auto; transform: rotate(0deg); } .sys-pie-svg circle { transition: stroke-dasharray .6s ease, stroke-dashoffset .6s ease; }
.sys-pie-center { font-size: 6.2px; font-weight: 700; fill: currentColor; } .sys-pie-sub { font-size: 2.6px; fill: currentColor; opacity: .65; }
.sys-pie-legend { list-style: none; margin: 2px 0 0; padding: 0; width: 100%; font-size: .78em; } .sys-pie-legend li { display: flex; align-items: center; gap: 6px; padding: 1px 0; }
.sys-pie-legend i { width: .7em; height: .7em; border-radius: 50%; flex: none; } .sys-pie-legend b { margin-left: auto; font-variant-numeric: tabular-nums; }

/* ondulation d'arrière-plan (menu Thème) */
.waves { position: fixed; inset: 0; width: 100vw; height: 100vh; z-index: 0; pointer-events: none; }

/* ================= Thème « Liquid Glass » aligné sur l'esprit « Clinova » (tableau de bord clair, sarcelle) =================
   Fond blanc cassé teinté sarcelle, cartes en verre très clair à bordure fine, coins de 14 px, police Inter, sarcelle comme couleur
   principale, statuts vert / ambre / rouge sobres. Réservé au thème clair : Zenith (sombre) garde ses propres règles. */
html:not([data-theme="zenith"]):not([data-theme="ember"]) body { font-family: "Inter Variable", Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #26251f; letter-spacing: -.003em; }
html:not([data-theme="zenith"]):not([data-theme="ember"]) .tile {
  --glass: color-mix(in srgb, var(--tile-bg, #fff) 14%, rgba(255, 255, 255, .66));
  border-radius: 14px; border: 1px solid rgba(255, 255, 255, .8);
  background: linear-gradient(160deg, color-mix(in srgb, var(--tile-bg, #fff) 20%, rgba(255, 255, 255, .86)), var(--glass));
  backdrop-filter: blur(18px) saturate(1.4); -webkit-backdrop-filter: blur(18px) saturate(1.4);
  box-shadow: 0 1px 2px rgba(20, 70, 72, .08), 0 10px 28px rgba(20, 70, 72, .10), inset 0 1px 0 rgba(255, 255, 255, .95);
}
html:not([data-theme="zenith"]):not([data-theme="ember"]) .tile::before { background: radial-gradient(220px circle at var(--mx, 0%) var(--my, 0%), rgba(255, 255, 255, .38), transparent 70%); }
html:not([data-theme="zenith"]):not([data-theme="ember"]) .tile:hover { transform: translateY(-1px); box-shadow: 0 2px 4px rgba(20, 70, 72, .10), 0 16px 36px rgba(20, 70, 72, .14), inset 0 1px 0 #fff; }
html:not([data-theme="zenith"]):not([data-theme="ember"]) .tile-head { background: transparent; border-bottom: 1px solid rgba(20, 70, 72, .08); border-radius: 14px 14px 0 0; padding: 12px 16px 10px; }
html:not([data-theme="zenith"]):not([data-theme="ember"]) .tile-title { font-weight: 600; letter-spacing: -.01em; }
html:not([data-theme="zenith"]):not([data-theme="ember"]) .tile-body, html:not([data-theme="zenith"]):not([data-theme="ember"]) .tile-body:has(.web) { border-radius: 0 0 14px 14px; }
html:not([data-theme="zenith"]):not([data-theme="ember"]) .tile-resize { border-radius: 0 0 14px 0; }
html:not([data-theme="zenith"]):not([data-theme="ember"]) .item { border-radius: 8px; background: rgba(255, 255, 255, .62); border: 1px solid rgba(20, 70, 72, .08); border-left-width: 3px; box-shadow: none; }
html:not([data-theme="zenith"]):not([data-theme="ember"]) .item.clickable { border-radius: 8px; } html:not([data-theme="zenith"]):not([data-theme="ember"]) .item.clickable:hover { background: rgba(255, 255, 255, .92); transform: none; }
html:not([data-theme="zenith"]):not([data-theme="ember"]) :is(.sys-card, pre.long, .creds, .ask-quote) { border-radius: 8px; border-color: rgba(20, 70, 72, .10); background: rgba(255, 255, 255, .55); }
html:not([data-theme="zenith"]):not([data-theme="ember"]) .ask-quote { border-left-color: #2b8a8d; border-radius: 0 8px 8px 0; }
html:not([data-theme="zenith"]):not([data-theme="ember"]):not([data-theme="lightning"]) :is(.add-panel, .pal-pop, .bgp, .llmp) { border-radius: 14px; background: rgba(255, 255, 255, .8); border: 1px solid rgba(255, 255, 255, .9); box-shadow: 0 16px 44px rgba(20, 70, 72, .22), inset 0 1px 0 #fff; }
html:not([data-theme="zenith"]):not([data-theme="ember"]) .pal-bar { border-radius: 14px 14px 0 0; background: rgba(43, 138, 141, .08); color: #1c6568; }
html:not([data-theme="zenith"]):not([data-theme="ember"]) .add-bubble { background: linear-gradient(145deg, #3da5a8, #2b8a8d); color: #fff; border: 0; box-shadow: 0 8px 22px rgba(43, 138, 141, .42), inset 0 1px 0 rgba(255, 255, 255, .5); }
html:not([data-theme="zenith"]):not([data-theme="ember"]) .add-bubble:hover { background: linear-gradient(145deg, #46b0b3, #237a7d); }
html:not([data-theme="zenith"]):not([data-theme="ember"]) :is(button, input, select, textarea) { border-radius: 8px; }
html:not([data-theme="zenith"]):not([data-theme="ember"]) .status.on { color: #2f9e6b; } html:not([data-theme="zenith"]):not([data-theme="ember"]) .status.off { color: #d1453b; }
html:not([data-theme="zenith"]):not([data-theme="ember"]) ::selection { background: rgba(43, 138, 141, .25); }

.ext-link { color: var(--accent, #2b8a8d); text-decoration: underline; cursor: pointer; word-break: break-all; font-size: .9em; }

/* Colonnes adaptatives : 1 colonne en tuile étroite, 2, 3… quand la tuile s'élargit (la largeur d'une colonne suit la taille du texte) */
.cols { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 16em), 1fr)); gap: 0 12px; align-items: start; }
.cols > .item { min-width: 0; overflow-wrap: anywhere; margin: 6px 0; }
.detail { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 18em), 1fr)); gap: 0 16px; }
.detail > div { flex-wrap: wrap; min-width: 0; }
.detail dt { width: auto; min-width: 7em; max-width: 100%; overflow-wrap: anywhere; }
.detail dd { flex: 1 1 8em; min-width: 0; overflow-wrap: anywhere; }
.ask-answer, .tile-body pre.long { white-space: pre-wrap; overflow-wrap: anywhere; }

.tile-body:has(.term-wrap) { padding: 0; overflow: hidden; }
.term-wrap { position: relative; width: 100%; height: 100%; background: #10211f; }
.term { position: absolute; inset: 6px 0 0 8px; }
.term .xterm-viewport { overflow-y: auto; }
.term-dead { position: absolute; left: 8px; right: 8px; bottom: 8px; padding: 6px 10px; border-radius: 8px; background: rgba(0,0,0,.7); color: #fff; font-size: 12px; }

/* Transparence des tuiles (menu Thème) : --to = opacité en % (100 = tuile pleine, sans flou) */
html[data-transp]:not([data-theme="zenith"]):not([data-theme="ember"]) .tile {
  background: linear-gradient(160deg,
    color-mix(in srgb, color-mix(in srgb, var(--tile-bg, #fff) 20%, #fff) calc(var(--to) * 1%), transparent),
    color-mix(in srgb, color-mix(in srgb, var(--tile-bg, #fff) 14%, #fff) calc(var(--to) * .85%), transparent));
}
html[data-transp="off"] .tile { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }

/* Mode économique (menu Thème) : plus de flou, de filtre SVG, de reflet, d'animation ni de transition ; tuiles pleines */
html[data-eco="on"] *, html[data-eco="on"] *::before, html[data-eco="on"] *::after {
  backdrop-filter: none !important; -webkit-backdrop-filter: none !important;
  animation: none !important; transition: none !important;
}
html[data-eco="on"] .tile { box-shadow: 0 1px 3px rgba(0, 0, 0, .25) !important; will-change: auto; }
html[data-eco="on"] .tile::before { display: none !important; }
html[data-eco="on"] .tile:hover { transform: none !important; }
/* La transparence (menu Thème) s'applique aussi en mode économique, dans tous les thèmes : seul le flou est coupé. */
html[data-eco="on"][data-transp]:not([data-theme="zenith"]):not([data-theme="ember"]):not([data-theme="lightning"]):not([data-theme="mint"]) .tile { background: color-mix(in srgb, color-mix(in srgb, var(--tile-bg, #fff) 20%, #fbfefd) calc(var(--to) * 1%), transparent) !important; }
html[data-eco="on"] .bgp, html[data-eco="on"] .add-panel, html[data-eco="on"] .pal-pop { background: color-mix(in srgb, #fff 94%, transparent) !important; }
html[data-eco="on"][data-theme="zenith"] .bgp, html[data-eco="on"][data-theme="zenith"] .add-panel { background: var(--zn-card) !important; }
html[data-eco="on"][data-theme="ember"] :is(.bgp, .llmp, .add-panel, .pal-pop) { background: var(--em-card) !important; color: var(--em-fg); }
.llmp-toggle { display: flex; gap: 8px; align-items: flex-start; margin: 10px 0 4px; font-size: 13px; cursor: pointer; }
.llmp-toggle small { display: block; opacity: .65; font-size: 11px; margin-top: 2px; }
.llmp-toggle em { font-style: normal; font-weight: 600; margin-left: 6px; }

/* Agenda : semaine en grille */
.wk { overflow-x: auto; margin-top: 6px; } .wk-in { min-width: 20em; }
.wk-head, .wk-allday, .wk-body { display: grid; }
.wk-head { position: sticky; top: 0; z-index: 3; background: color-mix(in srgb, var(--tile-bg, #fff) 30%, rgba(255, 255, 255, .85)); backdrop-filter: blur(6px); }
.wk-head span { text-align: center; font-size: .82em; text-transform: capitalize; padding: 4px 0; display: flex; flex-direction: column; align-items: center; }
.wk-head small { font-size: 1.15em; font-weight: 700; } .wk-head .today small { background: #2b8a8d; color: #fff; border-radius: 999px; padding: 0 .5em; }
.wk-allday { border-bottom: 1px solid rgba(0, 0, 0, .1); padding: 2px 0; } .wk-allday > div { padding: 0 1px; display: flex; flex-direction: column; gap: 2px; }
.wk-h { font-size: .7em; opacity: .6; align-self: center; }
.wk-hours { display: flex; flex-direction: column; } .wk-hours span { font-size: .7em; opacity: .6; text-align: right; padding-right: 6px; box-sizing: border-box; transform: translateY(-.55em); }
.wk-col { position: relative; border-left: 1px solid rgba(0, 0, 0, .09);
  background-image: linear-gradient(to bottom, rgba(0, 0, 0, .08) 1px, transparent 1px); }
.wk-col.today { background-color: rgba(43, 138, 141, .07); }
.wk-ev { position: absolute; box-sizing: border-box; overflow: hidden; text-align: left; padding: 1px 4px; border: 0; border-left: 3px solid #2b8a8d; border-radius: 5px; cursor: pointer; font: inherit; font-size: .78em; line-height: 1.2;
  background: color-mix(in srgb, #2b8a8d 22%, rgba(255, 255, 255, .9)); color: #1c3a3b; display: flex; flex-direction: column; }
.wk-allday .wk-ev { position: static; padding: 2px 4px; } .wk-ev b { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .wk-ev small { opacity: .7; font-size: .9em; white-space: nowrap; }
.wk-ev:hover { z-index: 2; box-shadow: 0 2px 8px rgba(0, 0, 0, .25); background: color-mix(in srgb, #2b8a8d 38%, #fff); }
.wk-ev.live { border-left-color: #2f9e6b; background: color-mix(in srgb, #2f9e6b 30%, #fff); } .wk-ev.cancelled { opacity: .45; text-decoration: line-through; }
.wk-now { position: absolute; left: 0; right: 0; height: 2px; background: #d1453b; z-index: 2; pointer-events: none; }
.wk-now::before { content: ""; position: absolute; left: -3px; top: -3px; width: 8px; height: 8px; border-radius: 50%; background: #d1453b; }
.cal-tip { position: fixed; z-index: 200000; pointer-events: none; padding: 8px 10px; border-radius: 10px; font-size: 12.5px; line-height: 1.45; color: #1d2b2b;
  background: rgba(255, 255, 255, .96); box-shadow: 0 8px 28px rgba(0, 0, 0, .3); border: 1px solid rgba(0, 0, 0, .08); display: flex; flex-direction: column; gap: 2px; }
.cal-tip strong { font-size: 13.5px; } .cal-tip .muted { opacity: .65; }
html[data-theme="zenith"] .wk-head { background: var(--zn-card); } html[data-theme="zenith"] .wk-ev { background: color-mix(in srgb, #4c6ef5 35%, var(--zn-card)); color: var(--zn-fg); border-left-color: #5b7cff; }
html[data-theme="zenith"] .wk-col, html[data-theme="zenith"] .wk-allday { border-color: rgba(255, 255, 255, .1); } html[data-theme="zenith"] .wk-col { background-image: linear-gradient(to bottom, rgba(255, 255, 255, .08) 1px, transparent 1px); }
html[data-theme="zenith"] .cal-tip { background: #1b2230; color: #e6edf7; border-color: rgba(255, 255, 255, .12); }

/* Grille de semaine : occupe toute la hauteur et la largeur de la tuile (les heures s'étirent), défilement seulement si trop petit */
.cal.cal-fit { min-height: 100%; display: flex; flex-direction: column; }
.cal-fit .wk { flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: auto; }
.cal-fit .wk-in { flex: 1; display: flex; flex-direction: column; min-width: 18em; }
.cal-fit .wk-body { flex: 1; }
.cal-fit .wk-hours { height: 100%; }

.llmp-local { margin: 10px 0 6px; padding-top: 6px; border-top: 1px solid rgba(0, 0, 0, .12); } .llmp-local h4 { margin: 4px 0; font-size: 12px; opacity: .7; text-transform: uppercase; }
.llmp-model { display: flex; gap: 8px; align-items: center; font-size: 13px; padding: 3px 0; cursor: pointer; } .llmp-model small { opacity: .65; margin-left: 4px; }
.llmp-dl { position: relative; height: 18px; border-radius: 9px; background: rgba(0, 0, 0, .12); overflow: hidden; margin: 4px 0; } .llmp-dl div { height: 100%; background: #2b8a8d; transition: width .4s; }
.llmp-dl span { position: absolute; inset: 0; text-align: center; font-size: 11px; line-height: 18px; color: #fff; mix-blend-mode: difference; }
.llmp-restart { margin-top: 6px; padding: 8px; border-radius: 8px; background: rgba(217, 165, 33, .18); font-size: 12px; } .llmp-restart button { margin-top: 4px; }
.llmp-restart code { font-size: 11px; }

/* Tuile Activité LLM */
.llma-stats { display: flex; flex-wrap: wrap; gap: 4px 14px; align-items: center; font-size: .93em; margin: 6px 0; }
.llma-stats b { font-variant-numeric: tabular-nums; }
.llma-stats button { margin-left: auto; }
.llma-row { display: grid; grid-template-columns: 1fr auto auto; gap: 10px; align-items: center; font-size: .93em; }
.llma-row span:not(.sys-name) { font-variant-numeric: tabular-nums; opacity: .8; }

/* --- Apps : post-it, calculatrice, client mail --- */
.tile-body:has(.note), .tile-body:has(.mail), .tile-body:has(.calc) { padding: 0; overflow: hidden; }
.note { width: 100%; height: 100%; box-sizing: border-box; border: 0; outline: 0; resize: none; padding: 12px 14px; background: transparent; color: inherit; font: inherit; font-family: "Comic Neue", "Segoe Print", "Bradley Hand", cursive; line-height: 1.4; }
.calc { height: 100%; display: flex; flex-direction: column; gap: 8px; padding: 10px; box-sizing: border-box; outline: 0; }
.calc-screen { flex: 0 0 auto; text-align: right; background: rgba(0, 0, 0, .12); border-radius: 10px; padding: 8px 12px; min-height: 2.6em; display: flex; flex-direction: column; justify-content: flex-end; overflow: hidden; }
.calc-screen small { opacity: .6; } .calc-screen span { font-size: 2em; line-height: 1.1; overflow: hidden; text-overflow: ellipsis; }
.calc-keys { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(4, 1fr); grid-auto-rows: 1fr; gap: 6px; }
.ck { border: 1px solid rgba(255, 255, 255, .8); border-radius: 10px; background: rgba(255, 255, 255, .55); color: #222; font: inherit; font-size: 1.15em; cursor: pointer; min-height: 0; }
.ck:hover { background: rgba(255, 255, 255, .85); } .ck:active { transform: scale(.96); }
.ck.op { background: linear-gradient(145deg, #3da5a8, #2b8a8d); color: #fff; border: 0; }

.mail { height: 100%; display: flex; flex-direction: column; box-sizing: border-box; min-width: 0; font-size: 13px; }
.mail select, .mail input, .mail textarea, .mail button { font: inherit; font-size: inherit; color: #222; }
.mail button { padding: 4px 9px; border: 1px solid rgba(255, 255, 255, .8); border-radius: 8px; background: rgba(255, 255, 255, .55); cursor: pointer; white-space: nowrap; }
.mail button:hover { background: rgba(255, 255, 255, .85); } .mail button:disabled { opacity: .5; cursor: default; }
.mail button.primary { background: linear-gradient(145deg, #3da5a8, #2b8a8d); border: 0; color: #fff; }
.mail button.danger { color: #b3261e; }
.mail input, .mail select, .mail textarea { padding: 5px 8px; border: 1px solid rgba(255, 255, 255, .8); border-radius: 8px; background: rgba(255, 255, 255, .5); outline: 0; min-width: 0; }
.mail-top { display: flex; gap: 6px; padding: 8px; flex: none; flex-wrap: wrap; } .mail-top select { flex: 1; min-width: 80px; }
.mail-err { margin: 0 8px 4px; }
.mail-panes { flex: 1; min-height: 0; display: flex; border-top: 1px solid rgba(0, 0, 0, .08); }
.mail-folders { flex: 0 0 150px; display: flex; flex-direction: column; gap: 2px; padding: 6px; overflow: auto; border-right: 1px solid rgba(0, 0, 0, .08); }
.mail-folders button { text-align: left; border-color: transparent; background: transparent; overflow: hidden; text-overflow: ellipsis; } .mail-folders button.on { background: rgba(43, 138, 141, .22); font-weight: 600; }
.mail-list { flex: 0 0 var(--ml, 38%); min-width: 0; overflow: auto; padding: 6px; display: flex; flex-direction: column; gap: 4px; border-right: 1px solid rgba(0, 0, 0, .08); }
.mail.narrow .mail-list, .mail.narrow .mail-reader { flex: 1; border: 0; }
.mail-row { display: grid; grid-template-columns: auto 1fr auto; gap: 0 6px; padding: 5px 6px; border-radius: 8px; cursor: pointer; align-items: center; }
.mail-row:hover { background: rgba(255, 255, 255, .45); } .mail-row.on { background: rgba(43, 138, 141, .22); } .mail-row.unread .mr-from, .mail-row.unread .mr-subj { font-weight: 700; }
.mr-from, .mr-subj { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .mr-date { opacity: .6; font-size: .9em; } .mr-subj { grid-column: 2 / 4; opacity: .85; }
.mail-row .star { grid-row: 1 / 3; padding: 0 2px; border: 0; background: transparent; opacity: .55; } .mail-row .star.on { color: #e0a800; opacity: 1; }
.mail-reader { flex: 1; min-width: 0; overflow: auto; padding: 8px 12px; }
.mail-tools { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 6px; } .mail-read h3 { margin: 6px 0; } .mail-meta { opacity: .7; margin: 0 0 8px; font-size: .92em; }
.mail-text { white-space: pre-wrap; word-break: break-word; font: inherit; margin: 0; } .mail-att { margin: 0 0 6px; }
.mail-empty { text-align: center; margin-top: 20px; } .mail-more { align-self: center; }
.mail-compose { display: flex; flex-direction: column; gap: 6px; height: 100%; } .mail-compose textarea { flex: 1; min-height: 100px; resize: none; }
.mail-actions { display: flex; gap: 6px; }
.mail-form { display: flex; flex-direction: column; gap: 6px; padding: 12px; height: 100%; box-sizing: border-box; overflow: auto; } .mail-form h4 { margin: 0; text-transform: none; opacity: 1; font-size: 1.1em; }
.mail-form label { display: flex; flex-direction: column; gap: 2px; font-size: .9em; } .mail-form .mail-chk, .mail-form .mail-seg label { flex-direction: row; align-items: center; gap: 6px; }
.mail-warn { margin: 0; padding: 6px 8px; border: 1px solid #d98e00; border-left-width: 4px; border-radius: 6px; background: rgba(217, 142, 0, .14); font-size: .85em; overflow-wrap: anywhere; }
.mail-read { display: flex; flex-direction: column; min-height: 100%; }
.mail-view { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; margin-bottom: 6px; font-size: .85em; }
.mail-html { flex: 1; width: 100%; min-height: 320px; border: 0; border-radius: 6px; background: #fff; }
.mail-printonly { display: none; }
@media print { .mail-html, .mail-view { display: none !important; } .mail-printonly { display: block; } }
.sealed-note { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin: 4px 0; padding: 6px 8px; border: 1px solid #d98e00; border-left-width: 4px; border-radius: 6px; background: rgba(217, 142, 0, .14); font-size: .85em; }
.net-down { display: flex; align-items: center; gap: 10px; margin: 6px 0; padding: 8px 10px; border: 1px solid #d1453b; border-left-width: 4px; border-radius: 8px; background: rgba(209, 69, 59, .12); }
.net-down svg { width: 34px; height: 34px; flex: none; color: #d1453b; } .net-down span { display: flex; flex-direction: column; } .net-down small { opacity: .75; }
.net-down.compact { gap: 6px; padding: 4px 6px; font-size: .8em; } .net-down.compact svg { width: 20px; height: 20px; }
.web-err .net-down { margin: 0; display: inline-flex; border: 0; background: none; } .web-err .net-down svg { color: #fff; }
.mail-compose { overflow: auto; }
.mail-editor { flex: 1 0 auto; display: flex; flex-direction: column; min-height: 150px; }
.mail-bar { display: flex; gap: 4px; flex-wrap: wrap; margin-bottom: 4px; } .mail-bar button { min-width: 30px; cursor: pointer; }
.mail-link { display: flex; gap: 4px; flex: 1; min-width: 160px; } .mail-link input { flex: 1; min-width: 0; }
.mail-input { flex: 1; min-height: 110px; padding: 8px; border-radius: 6px; border: 1px solid rgba(128, 128, 128, .4); background: #fff; color: #111; overflow-wrap: anywhere; cursor: text; }
.mail-input:empty::before { content: attr(data-placeholder); opacity: .5; }
.mail-input ul, .mail-input ol { margin: 4px 0; padding-left: 24px; }
.mail-quote { display: flex; flex-direction: column; gap: 4px; font-size: .9em; white-space: pre-line; } .mail-quote .mail-html { flex: none; height: 220px; min-height: 0; } .mail-quote .mail-chk { display: flex; gap: 6px; align-items: center; }
.mail-pw { display: flex; gap: 4px; } .mail-pw input { flex: 1; min-width: 0; } .mail-pw button { display: flex; align-items: center; padding: 0 8px; cursor: pointer; }
.mail-seg { display: flex; gap: 16px; } .mail-grid { display: grid; grid-template-columns: 1fr 80px; gap: 6px; }

/* Lever de soleil à l'actualisation d'une tuile : uniquement dans le thème Braise (voir theme-ember.css) */
.tile-sun { display: none; }

/* Première ligne du menu « + » : LLM actif. Vert = actif, orange = LLM local de secours en service, rouge = injoignable / en échec.
   Autonome (teinte translucide + point lumineux) : lisible sur les thèmes clairs comme sombres. */
.llm-line { --c: #8a94a3; display: flex; align-items: center; gap: 8px; width: 100%; box-sizing: border-box; margin: 0 0 8px; padding: 7px 10px; text-align: left; cursor: pointer;
  font: inherit; font-size: .88em; color: inherit; border-radius: 10px; border: 1px solid color-mix(in srgb, var(--c) 55%, transparent); background: color-mix(in srgb, var(--c) 16%, transparent); }
.llm-line:hover { background: color-mix(in srgb, var(--c) 26%, transparent); }
.llm-line.ok { --c: #19b37a; } .llm-line.warn { --c: #ff9a1f; } .llm-line.bad { --c: #e5483d; }
.llm-dot { flex: none; width: 10px; height: 10px; border-radius: 50%; background: var(--c); box-shadow: 0 0 8px var(--c); }
.llm-label { flex: none; font-weight: 700; letter-spacing: .06em; color: var(--c); filter: brightness(.9); }
.llm-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; opacity: .92; }

/* Ligne Vulkan : pastille brillante et ondulante. Verte quand le GPU est utilisé ; dégradé orange -> rouge quand c'est OFF. */
.llm-line.vk { --c: #8a94a3; }
.llm-line.vk.on { --c: #19b37a; } .llm-line.vk.off { --c: #ff7a1a; }
.vk-dot { position: relative; flex: none; width: 12px; height: 12px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff 0, var(--c) 45%, color-mix(in srgb, var(--c) 70%, #000) 100%); box-shadow: 0 0 10px var(--c); }
.vk-dot::before, .vk-dot::after { content: ""; position: absolute; inset: -2px; border-radius: 50%; border: 2px solid var(--c); opacity: 0; animation: vk-wave 2.2s ease-out infinite; }
.vk-dot::after { animation-delay: 1.1s; }
@keyframes vk-wave { 0% { transform: scale(.8); opacity: .75; } 100% { transform: scale(2.6); opacity: 0; } }
.llm-line.vk.on .vk-dot { animation: vk-glow 2.2s ease-in-out infinite; }
@keyframes vk-glow { 0%, 100% { box-shadow: 0 0 6px #19b37a; } 50% { box-shadow: 0 0 16px #5cf0b0, 0 0 4px #fff; } }
/* OFF : la pastille et la ligne dérivent de l'orange vers le rouge */
.llm-line.vk.off .vk-dot { animation: vk-heat 2.6s ease-in-out infinite alternate; }
.llm-line.vk.off { animation: vk-heat-line 2.6s ease-in-out infinite alternate; }
@keyframes vk-heat { from { background-color: #ff9a1f; box-shadow: 0 0 8px #ff9a1f; } to { background-color: #e5483d; box-shadow: 0 0 14px #e5483d; } }
@keyframes vk-heat-line { from { border-color: rgba(255, 154, 31, .6); background: rgba(255, 154, 31, .16); } to { border-color: rgba(229, 72, 61, .65); background: rgba(229, 72, 61, .18); } }
.llm-line.vk .llm-label { color: var(--c); }
html[data-eco="on"] .vk-dot::before, html[data-eco="on"] .vk-dot::after { display: none; }

/* Édition du prompt d'un skill */
.prompt-edit { margin: 6px 0 10px; display: flex; flex-direction: column; gap: 6px; }
.prompt-edit textarea { width: 100%; box-sizing: border-box; min-height: 180px; resize: vertical; padding: 8px 10px; font: 12.5px/1.45 ui-monospace, "SF Mono", Menlo, Consolas, monospace; color: #222; background: rgba(255, 255, 255, .85); border: 1px solid rgba(0, 0, 0, .18); border-radius: 10px; outline: 0; }
.prompt-edit textarea:focus { border-color: #2b8a8d; box-shadow: 0 0 0 3px rgba(43, 138, 141, .22); }
.prompt-edit .muted { margin: 0; font-size: .85em; }
.prompt-actions { display: flex; gap: 6px; flex-wrap: wrap; }
.prompt-actions button { padding: 5px 10px; border: 1px solid rgba(0, 0, 0, .15); border-radius: 8px; background: rgba(255, 255, 255, .7); color: #222; cursor: pointer; font: inherit; font-size: .9em; }
.prompt-actions button:disabled { opacity: .45; cursor: default; }
.prompt-actions .primary { background: linear-gradient(145deg, #3da5a8, #2b8a8d); border: 0; color: #fff; }

/* Générateur de skill */
.sg { display: flex; flex-direction: column; gap: 8px; font-size: 13px; }
.sg label { display: flex; flex-direction: column; gap: 3px; } .sg h4 { margin: 8px 0 0; }
.sg :is(input, select, textarea) { padding: 6px 8px; border: 1px solid rgba(0, 0, 0, .18); border-radius: 8px; background: rgba(255, 255, 255, .85); color: #222; font: inherit; outline: 0; min-width: 0; }
.sg textarea { min-height: 170px; resize: vertical; font: 12.5px/1.45 ui-monospace, Menlo, Consolas, monospace; }
.sg :is(input, select, textarea):focus { border-color: #2b8a8d; box-shadow: 0 0 0 3px rgba(43, 138, 141, .22); }
.sg button { padding: 5px 10px; border: 1px solid rgba(0, 0, 0, .15); border-radius: 8px; background: rgba(255, 255, 255, .7); color: #222; cursor: pointer; font: inherit; font-size: .92em; }
.sg button.primary { background: linear-gradient(145deg, #3da5a8, #2b8a8d); border: 0; color: #fff; } .sg button:disabled { opacity: .45; cursor: default; }
.sg-row { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; } .sg-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(12em, 1fr)); gap: 8px; }
.sg details { border: 1px solid rgba(0, 0, 0, .1); border-radius: 8px; padding: 4px 8px; background: rgba(255, 255, 255, .45); } .sg summary { cursor: pointer; padding: 3px 0; }
.sg .sg-tool { flex-direction: row; align-items: center; gap: 6px; padding: 2px 0; } .sg .sg-tool code { font-size: .92em; overflow-wrap: anywhere; }
.sg .sg-tool.ro { opacity: .5; } .sg .sg-tool em { font-size: .85em; }
/* Champs alignés : même hauteur, pleine largeur, et dans une grille les champs se calent sur la ligne du bas malgré des libellés de longueurs différentes */
.sg :is(input:not([type=checkbox]):not([type=radio]), select) { box-sizing: border-box; width: 100%; height: 32px; }
.sg textarea { box-sizing: border-box; width: 100%; }
.sg .sg-grid { align-items: end; } .sg .sg-grid > label { justify-content: flex-end; align-self: stretch; }
.sg-ok { margin: 0; padding: 8px 10px; border-radius: 8px; background: rgba(25, 179, 122, .16); border: 1px solid rgba(25, 179, 122, .5); }

/* Informations et didacticiel */
.bgp.llmp.info { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(1040px, 94vw); height: min(760px, 92vh); max-height: none; overflow: hidden; display: flex; flex-direction: column; padding: 0; z-index: 100002; }
html:not([data-theme="zenith"]):not([data-theme="ember"]):not([data-theme="lightning"]) .bgp.llmp.info { background: rgba(255, 255, 255, .97); } /* le panneau est long à lire : fond quasi opaque (les tuiles derrière gênaient la lecture) */
.info-head { display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-bottom: 1px solid rgba(128, 128, 128, .25); } .info-head strong { flex: 1; font-size: 15px; }
.info-lang { display: flex; gap: 2px; padding: 2px; border-radius: 10px; background: rgba(128, 128, 128, .18); }
.info-lang button { padding: 4px 10px; border: 0; border-radius: 8px; background: transparent; color: inherit; cursor: pointer; font: inherit; font-size: 12px; } .info-lang button.on { background: #2b8a8d; color: #fff; }
.info-x { border: 0; background: transparent; color: inherit; font-size: 22px; line-height: 1; cursor: pointer; padding: 0 6px; opacity: .7; } .info-x:hover { opacity: 1; }
.info-main { flex: 1; min-height: 0; display: flex; }
.info-toc { flex: 0 0 230px; overflow: auto; padding: 8px; display: flex; flex-direction: column; gap: 2px; border-right: 1px solid rgba(128, 128, 128, .25); }
.info-toc button { text-align: left; padding: 7px 10px; border: 0; border-radius: 8px; background: transparent; color: inherit; cursor: pointer; font: inherit; font-size: 13px; opacity: .85; } .info-toc button:hover { background: rgba(128, 128, 128, .16); } .info-toc button.on { background: rgba(43, 138, 141, .25); font-weight: 600; opacity: 1; }
.info-body { flex: 1; min-width: 0; overflow: auto; padding: 14px 22px 22px; font-size: 14px; line-height: 1.5; }
.info-body h2 { margin: 4px 0 6px; font-size: 22px; } .info-step { margin: 0; font-size: 11px; opacity: .6; text-transform: uppercase; letter-spacing: .08em; } .info-intro { margin: 0 0 12px; font-size: 15px; opacity: .92; }
.info-body li { margin: 5px 0; }
.info-gallery { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; margin: 10px 0 14px; }
.info-shot { margin: 8px 0; } .info-shot img { width: 100%; display: block; border-radius: 10px; border: 1px solid rgba(128, 128, 128, .3); box-shadow: 0 6px 20px rgba(0, 0, 0, .2); cursor: zoom-in; } .info-shot figcaption { text-align: center; font-size: 12px; opacity: .75; margin-top: 4px; }
.info-tech { margin-top: 16px; padding: 10px 14px; border-radius: 12px; border: 1px dashed rgba(128, 128, 128, .5); background: rgba(128, 128, 128, .1); } .info-tech h3 { margin: 0 0 4px; font-size: 13px; text-transform: uppercase; letter-spacing: .06em; opacity: .8; } .info-tech li { font-size: 13px; }
.info-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 16px; border-top: 1px solid rgba(128, 128, 128, .25); }
.info-foot button { padding: 6px 14px; border-radius: 10px; border: 1px solid rgba(128, 128, 128, .4); background: rgba(128, 128, 128, .12); color: inherit; cursor: pointer; font: inherit; font-size: 13px; } .info-foot button:disabled { opacity: .35; cursor: default; } .info-foot .info-next { background: #2b8a8d; border-color: #2b8a8d; color: #fff; }
/* .bgp button (fond blanc) écrasait ces boutons : texte blanc sur blanc (sommaire actif, « Suivant ») */
html .bgp.llmp.info .info-toc button { background: transparent; border: 0; color: inherit; border-radius: 8px; }
html .bgp.llmp.info .info-toc button:hover { background: rgba(128, 128, 128, .16); }
html .bgp.llmp.info .info-toc button.on { background: rgba(43, 138, 141, .25); color: inherit; }
html .bgp.llmp.info .info-foot button { background: rgba(128, 128, 128, .12); border: 1px solid rgba(128, 128, 128, .4); color: inherit; }
html .bgp.llmp.info .info-foot .info-next { background: #2b8a8d; border-color: #2b8a8d; color: #fff; }
html .bgp.llmp.info .info-lang button { background: transparent; border: 0; color: inherit; }
html .bgp.llmp.info .info-lang button.on { background: #2b8a8d; color: #fff; }
html .bgp.llmp.info .info-x { background: transparent; border: 0; color: inherit; }
.info-zoom { position: absolute; inset: 0; z-index: 3; background: rgba(0, 0, 0, .78); display: flex; align-items: center; justify-content: center; padding: 16px; cursor: zoom-out; } .info-zoom img { max-width: 100%; max-height: 100%; border-radius: 10px; }
.lang-btn { font-weight: 700; min-width: 34px; }
@media (max-width: 760px) { .info-toc { flex-basis: 150px; } }
.llmp-threads { margin: 10px 0 4px; font-size: 13px; }
.llmp-threads em { font-style: normal; font-weight: 600; margin-left: 6px; }
.llmp-threads input[type=range] { flex: 1; }

/* ---- Lanceur d'application : formulaire + mini-tuile (l'icône suit les couleurs --lc / --lc2 de chaque thème) ---- */
html { --lc: #1f8f94; --lc2: #4aa3df; }
.launch-form { display: flex; flex-direction: column; gap: 8px; padding: 10px; height: 100%; overflow: auto; box-sizing: border-box; font-size: 13px; }
.launch-form input { width: 100%; box-sizing: border-box; }
.launch-row { display: flex; gap: 6px; }
.launch-row input { flex: 1; min-width: 0; }
.launch-icons { display: grid; grid-template-columns: repeat(auto-fill, minmax(34px, 1fr)); gap: 5px; }
.launch-icons button { aspect-ratio: 1; display: grid; place-items: center; padding: 0; border-radius: 9px; cursor: pointer; border: 1px solid color-mix(in srgb, currentColor 18%, transparent); background: color-mix(in srgb, currentColor 5%, transparent); color: var(--lc); }
.launch-icons button:hover { background: color-mix(in srgb, var(--lc) 16%, transparent); }
.launch-icons button.on { outline: 2px solid var(--lc); background: color-mix(in srgb, var(--lc) 22%, transparent); }
.launch-icons img { width: 22px; height: 22px; object-fit: contain; }
.launch-ok { font-weight: 600; }

.launch { position: relative; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; padding: 6px; box-sizing: border-box; cursor: pointer; outline: none; user-select: none; container-type: size; }
.launch-badge { display: grid; place-items: center; width: min(52cqw, 62cqh); aspect-ratio: 1; color: var(--lc); transition: transform .18s ease, filter .18s ease;
  filter: drop-shadow(0 0 7px color-mix(in srgb, var(--lc) 55%, transparent)); }
.launch-badge .launch-svg, .launch-badge img { width: 100%; height: 100%; object-fit: contain; }
.launch:hover .launch-badge, .launch:focus-visible .launch-badge { transform: scale(1.1); filter: drop-shadow(0 0 12px var(--lc)); }
.launch:active .launch-badge { transform: scale(.95); }
.launch-name { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: clamp(10px, 11cqw, 14px); font-weight: 600; }
.launch-state { min-height: 1.2em; font-size: 10px; opacity: .75; }
.launch-state.err { color: #e5484d; opacity: 1; white-space: normal; text-align: center; font-size: 10px; max-height: 3.6em; overflow: hidden; }
.launch.busy .launch-badge { animation: launch-pulse .8s ease-in-out infinite; }
@keyframes launch-pulse { 50% { transform: scale(1.14); } }
.launch-gear { position: absolute; right: 4px; bottom: 4px; border: 0; background: none; color: inherit; opacity: 0; cursor: pointer; font-size: 13px; }
.launch:hover .launch-gear { opacity: .6; }
.launch-gear:hover { opacity: 1 !important; }

/* Mini-tuile : pas d'en-tête visible (il apparaît au survol, pour déplacer / colorier / fermer) */
.tile-mini .tile-head { position: absolute; top: 0; left: 0; right: 0; z-index: 3; padding: 2px 6px !important; min-height: 0; opacity: 0; transition: opacity .15s; background: transparent !important; border: 0 !important; }
.tile-mini:hover .tile-head, .tile-mini:focus-within .tile-head { opacity: 1; }
.tile-mini .tile-title, .tile-mini .tile-zoom { display: none; }
.tile-mini .tile-head { justify-content: flex-end; gap: 4px; min-height: 22px; cursor: grab; }
.tile-mini .tile-body { border-radius: inherit; }
.tile-mini .tile-resize { opacity: 0; }
.tile-mini:hover .tile-resize { opacity: 1; }
html[data-eco="on"] .launch-badge, html[data-eco="on"] .launch:hover .launch-badge { filter: none; }
html[data-eco="on"] .launch.busy .launch-badge { animation: none; }
html[data-theme="ember"] .launch-badge { color: var(--em-primary); filter: drop-shadow(0 0 8px color-mix(in srgb, var(--em-warn) 65%, transparent)); }
html[data-theme="zenith"] .launch-badge { color: var(--zn-primary); }
.lang-btn { display: inline-flex; align-items: center; justify-content: center; }
.lang-btn .flag { display: block; border-radius: 2px; box-shadow: 0 0 0 1px rgba(0, 0, 0, .25); }

/* ---- Tuile météo : mini-tuile (image, ville, température) + formulaire ---- */
html { --wx-cloud: #eef3f9; }
html[data-theme="ember"], html[data-theme="zenith"] { --wx-cloud: #aab4c2; }
.wx-cloud { fill: var(--wx-cloud); stroke: color-mix(in srgb, var(--wx-cloud) 55%, #6b7a8c); }
.wx { position: relative; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 6px; box-sizing: border-box; cursor: pointer; outline: none; user-select: none; container-type: size; text-align: center; }
.wx-img { width: min(58cqw, 48cqh); aspect-ratio: 1; display: grid; place-items: center; filter: drop-shadow(0 3px 6px rgba(0, 0, 0, .18)); transition: transform .18s ease; }
.wx:hover .wx-img { transform: scale(1.08); }
.wx-svg { width: 100%; height: 100%; }
.wx-wait { font-size: 28px; opacity: .6; }
.wx.busy .wx-img { animation: launch-pulse 1.2s ease-in-out infinite; }
.wx-city { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; font-size: clamp(11px, 9cqw, 16px); }
.wx-temp { font-size: clamp(22px, 22cqw, 40px); font-weight: 700; line-height: 1; letter-spacing: -.02em; }
.wx-sub { font-size: clamp(9px, 6.5cqw, 12px); opacity: .7; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wx-err { font-size: 10px; color: #e5484d; max-height: 2.4em; overflow: hidden; }
.wx-tools { position: absolute; right: 3px; bottom: 3px; display: flex; gap: 2px; opacity: 0; transition: opacity .15s; }
.wx:hover .wx-tools, .wx:focus-within .wx-tools { opacity: 1; }
.wx-tools button { border: 0; background: color-mix(in srgb, currentColor 10%, transparent); color: inherit; border-radius: 6px; cursor: pointer; font-size: 11px; padding: 2px 5px; }
.wx-tools button:hover { background: color-mix(in srgb, currentColor 22%, transparent); }
/* ---- Tuile horloge ---- */
.clk { position: relative; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; padding: 8px; box-sizing: border-box; container-type: size; user-select: none; }
.clk-lm { height: 1.15em; width: auto; aspect-ratio: 4 / 3; vertical-align: -.2em; margin-right: .4em; opacity: .85; }
.clk-lm-s { width: 28px; height: 21px; vertical-align: middle; margin-right: 6px; opacity: .8; }
.clk-digital { display: grid; place-items: center; }
.clk-time { font-size: clamp(22px, 24cqw, 80px); font-weight: 700; line-height: 1; letter-spacing: -.02em; font-variant-numeric: tabular-nums; white-space: nowrap; }
.clk-time small { font-size: .45em; opacity: .65; font-weight: 600; } .clk-time em { font-size: .3em; font-style: normal; margin-left: 4px; opacity: .7; }
.clk-dial { width: min(78cqw, 62cqh); aspect-ratio: 1; filter: drop-shadow(0 3px 6px rgba(0, 0, 0, .18)); }
.clk-face { fill: color-mix(in srgb, currentColor 6%, transparent); stroke: color-mix(in srgb, currentColor 45%, transparent); stroke-width: 1.4; }
.clk-tick { stroke: color-mix(in srgb, currentColor 45%, transparent); stroke-width: .8; } .clk-tick.big { stroke: currentColor; stroke-width: 1.6; }
.clk-num { fill: currentColor; font-size: 9px; font-weight: 600; }
.clk-h, .clk-m { stroke: currentColor; } .clk-s { stroke: #e5484d; } .clk-pin { fill: #e5484d; }
.clk-city { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; font-size: clamp(11px, 8cqw, 18px); }
.clk-date { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: clamp(9px, 5.5cqw, 12px); opacity: .7; text-transform: capitalize; }
.clk-tools { position: absolute; right: 3px; bottom: 3px; display: flex; gap: 2px; opacity: 0; transition: opacity .15s; }
.clk:hover .clk-tools, .clk:focus-within .clk-tools { opacity: 1; }
.clk-tools button { border: 0; background: color-mix(in srgb, currentColor 10%, transparent); color: inherit; border-radius: 6px; cursor: pointer; font-size: 11px; padding: 2px 5px; }
.clk-tools button:hover { background: color-mix(in srgb, currentColor 22%, transparent); }
.wx-form { display: flex; flex-direction: column; gap: 8px; padding: 10px; height: 100%; overflow: auto; box-sizing: border-box; font-size: 13px; }
.wx-form input { width: 100%; box-sizing: border-box; }
.wx-form input:not([type]), .wx-form input[type="text"] { min-height: 42px; padding: 8px 12px; font-size: 15px; border-radius: 8px; }
.wx-results { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 3px; }
.wx-results button { width: 100%; text-align: left; display: flex; flex-direction: column; padding: 5px 8px; border-radius: 8px; cursor: pointer; }
.wx-results small { opacity: .65; font-size: 11px; }
.wx-picked { margin: 0; font-weight: 600; }
.wx-units { display: flex; gap: 6px; }
.wx-units button { flex: 1; padding: 6px; border-radius: 8px; cursor: pointer; border: 1px solid color-mix(in srgb, currentColor 22%, transparent); background: none; color: inherit; }
.wx-units button.on { outline: 2px solid var(--lc); background: color-mix(in srgb, var(--lc) 16%, transparent); font-weight: 600; }
html[data-eco="on"] .wx.busy .wx-img { animation: none; }

/* ---- Tuile Santé ---- */
.hl { display: flex; flex-direction: column; gap: 8px; padding: 10px; height: 100%; overflow: auto; box-sizing: border-box; font-size: 12.5px; }
.hl-status { display: flex; align-items: center; gap: 8px; font-weight: 600; padding: 6px 10px; border-radius: 10px; background: color-mix(in srgb, currentColor 6%, transparent); }
.hl-dot { width: 10px; height: 10px; border-radius: 50%; background: #2fbf9b; box-shadow: 0 0 8px #2fbf9b; }
.hl-status.warn .hl-dot { background: #ff7a1a; box-shadow: 0 0 8px #ff7a1a; }
.hl-gauge { display: grid; grid-template-columns: 92px 1fr 70px; align-items: center; gap: 8px; }
.hl-gl { opacity: .75; }
.hl-gv { text-align: right; font-variant-numeric: tabular-nums; }
.hl-bar { height: 8px; border-radius: 6px; background: color-mix(in srgb, currentColor 12%, transparent); overflow: hidden; }
.hl-bar div { height: 100%; border-radius: 6px; transition: width .4s ease; background: #2fbf9b; }
.hl-bar.warn div { background: #ff9f1a; }
.hl-bar.bad div { background: #e5484d; }
.hl-info { margin: 0; display: grid; gap: 3px; }
.hl-info div { display: grid; grid-template-columns: 92px 1fr; gap: 8px; }
.hl-info dt { opacity: .6; }
.hl-info dd { margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hl-orph { margin: 0; padding: 6px 10px 6px 24px; border-radius: 8px; background: color-mix(in srgb, #e5484d 14%, transparent); font-size: 12px; }
.hl-actions { display: flex; gap: 8px; margin-top: auto; }
.hl-actions button { flex: 1; padding: 7px 10px; border-radius: 9px; cursor: pointer; }
.hl-restart { font-weight: 600; }
.hl-msg { margin: 0; }

.notif-row { display: flex; align-items: center; gap: 8px; padding: 3px 4px; font-size: 13px; cursor: pointer; }
.notif-row.sub { padding-left: 22px; font-size: 12px; opacity: .85; }

/* Tuile agrandie sur tout le dashboard (état local, non sauvegardé) */
.tile.tile-max, .tile.tile-max:hover { position: fixed !important; inset: 0 !important; width: auto !important; height: auto !important; transform: none !important; border-radius: 0; }
.tile.tile-max .tile-head { cursor: default; }

/* ↻ qui tourne pendant une actualisation */
@keyframes spin360 { to { transform: rotate(360deg); } }
.spin { animation: spin360 1.6s linear infinite; opacity: .75; }
html[data-eco="on"] .spin { animation-duration: 2.5s; }

/* Tableau + graphiques d'une tuile MCP (DataChart.jsx). Palette --dc-1..8 : héritée du thème actif (voir theme-*.css). */
:root {
  --dc-1: #1f9aa0; --dc-2: #4f86f7; --dc-3: #f2994a; --dc-4: #e5605f; --dc-5: #8e7cc3; --dc-6: #4cb782; --dc-7: #e3b93c; --dc-8: #c26fb4;
  --dc-grid: color-mix(in srgb, currentColor 14%, transparent); --dc-ink: currentColor; --dc-soft: color-mix(in srgb, currentColor 62%, transparent);
  --dc-gap: var(--tile-bg, #fff);
}
.dc { display: flex; flex-direction: column; gap: 10px; font-size: 12px; }
.dc-bar, .dc-filters { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; }
.dc-bar label { display: flex; flex-direction: column; gap: 2px; font-size: 11px; opacity: .85; }
.dc select, .dc input { max-width: 150px; font-size: 12px; }
.dc-filter { display: flex; gap: 4px; align-items: center; }
.dc-filter input { width: 90px; }
.dc-chart { min-height: 120px; padding: 10px 8px 6px; border-radius: 12px; background: color-mix(in srgb, currentColor 5%, transparent); border: 1px solid color-mix(in srgb, currentColor 10%, transparent); }
.dc-svg { width: 100%; max-height: 250px; display: block; overflow: visible; }
.dc-grid { stroke: var(--dc-grid); stroke-dasharray: 3 4; }
.dc-tick { fill: var(--dc-soft); } .dc-val { fill: var(--dc-ink); } .dc-center { fill: var(--dc-ink); } .dc-center-sub { fill: var(--dc-soft); }
.dc-dot { fill: var(--dc-gap); stroke-width: 2.5; transition: r .15s; } .dc-dot:hover { r: 6; }
.dc-line { stroke-dasharray: 1; stroke-dashoffset: 0; animation: dc-draw .9s ease-out both; }
.dc-area { animation: dc-fade .9s ease-out both; }
.dc-bar-g { transform-box: fill-box; transform-origin: 50% 100%; animation: dc-grow .55s cubic-bezier(.2, .8, .3, 1) both; }
.dc-bar-g:hover rect { filter: brightness(1.15) drop-shadow(0 2px 6px rgba(0, 0, 0, .25)); }
.dc-arc { stroke: var(--dc-gap); stroke-width: 2; transform-box: fill-box; transform-origin: center; animation: dc-pop .5s cubic-bezier(.2, .8, .3, 1) both; transition: transform .15s, filter .15s; }
.dc-arc:hover { transform: scale(1.05); filter: drop-shadow(0 3px 8px rgba(0, 0, 0, .3)); }
.dc-pie { display: flex; gap: 14px; align-items: center; flex-wrap: wrap; justify-content: center; }
.dc-pie .dc-svg { width: 170px; flex: none; }
.dc-legend { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; min-width: 130px; }
.dc-legend li { display: flex; align-items: center; gap: 6px; }
.dc-legend i { width: 10px; height: 10px; border-radius: 3px; flex: none; }
.dc-legend span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 150px; }
.dc-legend em { font-style: normal; opacity: .6; font-size: 11px; min-width: 32px; text-align: right; }
@keyframes dc-grow { from { transform: scaleY(0); opacity: 0; } }
@keyframes dc-pop { from { transform: scale(.6); opacity: 0; } }
@keyframes dc-draw { from { stroke-dashoffset: 1; } }
@keyframes dc-fade { from { opacity: 0; } }
.dc-cap { text-align: center; margin: 6px 0 0; }
.dc-scroll { max-height: 220px; overflow: auto; }
.dc-table table { border-collapse: collapse; width: 100%; }
.dc-table th, .dc-table td { text-align: left; padding: 3px 8px; border-bottom: 1px solid var(--dc-grid); white-space: nowrap; max-width: 220px; overflow: hidden; text-overflow: ellipsis; }
.dc-table th { position: sticky; top: 0; background: var(--dc-gap); color: inherit; }
.dc-table tbody tr:hover { background: color-mix(in srgb, currentColor 7%, transparent); }
.dc-src { margin: 0; }
.dc-json pre { margin: 4px 0 0; font-size: 11px; white-space: pre-wrap; word-break: break-all; }

/* Menu latéral (Sidebar.jsx), à DROITE, à la place du « + » : pastille ronde identique à l'ancienne bulle (même position, même habillage de thème) ;
   un clic la fait grandir vers le haut ET le bas en rail d'icônes (64 px) ; le survol du rail l'élargit vers la gauche pour afficher les libellés.
   Couleurs --sb-* surchargées par thème. */
:root { --sb-bg: rgba(255, 255, 255, .6); --sb-fg: #14383a; --sb-muted: rgba(20, 56, 58, .6); --sb-hover: rgba(255, 255, 255, .55); --sb-accent: #1f9aa0; --sb-line: rgba(20, 56, 58, .14); --sb-w: 68px; --sb-wide: 272px; }
.sidebar { position: fixed; z-index: 100001; right: 20px; top: calc(50% - var(--sb-h, 420px) / 2); height: var(--sb-h, 420px); width: 64px; display: flex; flex-direction: column; padding: 8px 8px; box-sizing: border-box; overflow: hidden;
  border-radius: 32px; background: var(--sb-bg); color: var(--sb-fg); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border: 1px solid var(--sb-line); box-shadow: 0 10px 30px rgba(0, 0, 0, .25);
  transition: width .32s cubic-bezier(.2, .8, .3, 1), height .34s cubic-bezier(.2, .8, .3, 1), top .34s cubic-bezier(.2, .8, .3, 1), right .34s, border-radius .34s, padding .3s, background .25s, box-shadow .3s; }
.sidebar.open:hover { width: var(--sb-wide); }
/* réduit : exactement la bulle « + » d'avant (position : à droite, centrée en hauteur) */
.sidebar.closed { top: calc(50% - 26px); height: 52px; width: 52px; padding: 0; border: 0; border-radius: 50%; background: transparent; backdrop-filter: none; -webkit-backdrop-filter: none; overflow: visible; box-shadow: none; }
.sb-bubble { position: absolute; inset: 0; z-index: 2; display: grid; place-items: center; transition: opacity .2s, transform .3s; }
.sidebar.open .sb-bubble { opacity: 0; transform: scale(.4); pointer-events: none; }
.sidebar.closed .sb-scroll, .sidebar.closed .sb-foot, .sidebar.closed .sb-head { opacity: 0; pointer-events: none; }
.sb-scroll, .sb-foot, .sb-head { transition: opacity .25s .12s; }
.sb-scroll { flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; margin: 4px -8px; padding: 0 8px; scrollbar-width: none; }
.sb-scroll::-webkit-scrollbar { display: none; }
.sb-sec { margin: 12px 0 4px; height: 14px; font-size: 10px; letter-spacing: .12em; text-transform: uppercase; color: var(--sb-muted); white-space: nowrap; overflow: hidden; text-align: right; padding-right: 12px; }
.sb-sec span { opacity: 0; transition: opacity .2s; } .sidebar.open:hover .sb-sec span { opacity: 1; transition-delay: .12s; }
/* chaque ligne : l'icône reste collée au bord droit (colonne fixe de 48 px), le libellé s'étale à sa gauche */
.sb-item { position: relative; display: flex; flex-direction: row-reverse; align-items: center; gap: 4px; width: 100%; height: 40px; padding: 0; margin: 2px 0; border: 0; border-radius: 12px; background: none; color: inherit; font: inherit; font-size: 13px; cursor: pointer; white-space: nowrap; overflow: hidden;
  transition: background .18s, color .18s; }
.sb-item:hover { background: var(--sb-hover); }
.sb-item:hover .sb-ico { transform: scale(1.12); color: var(--sb-accent); }
.sb-item.on { color: var(--sb-accent); font-weight: 600; }
.sb-item.on::before { content: ""; position: absolute; right: 1px; top: 9px; bottom: 9px; width: 3px; border-radius: 3px; background: var(--sb-accent); }
.sb-ico { flex: none; width: 48px; height: 40px; display: grid; place-items: center; transition: transform .18s, color .18s; }
.sb-label { flex: 1; text-align: right; padding-left: 14px; padding-right: 6px; opacity: 0; transform: translateX(8px); transition: opacity .2s, transform .28s; }
.sidebar.open:hover .sb-label { opacity: 1; transform: none; transition-delay: .08s; }
.sb-brand { font-weight: 700; letter-spacing: .04em; }
.sb-dot { position: absolute; right: 8px; top: 7px; width: 7px; height: 7px; border-radius: 50%; background: var(--sb-accent); box-shadow: 0 0 8px var(--sb-accent); }
.sb-toggle .sb-ico { transition: transform .3s; } .sb-toggle:hover .sb-ico { transform: rotate(90deg); }
html[data-eco="on"] .sidebar, html[data-eco="on"] .sb-label, html[data-eco="on"] .sb-item, html[data-eco="on"] .sb-bubble { transition: none !important; }
.sb-item.off { opacity: .4; }
.sb-item[aria-pressed="false"] .sb-ico { opacity: .55; }
.tile-chartbtn[aria-pressed="true"] { opacity: 1; color: var(--accent, #1f9aa0); background: color-mix(in srgb, currentColor 14%, transparent); }
.tile-chartbtn.nodata { opacity: .4; }
/* Alerte sonore d'une tuile */
.alert-wrap { position: relative; display: inline-flex; }
.tile-alertbtn { opacity: .55; }
.tile-alertbtn.on { opacity: 1; color: var(--accent, #1f9aa0); }
.tile-alertbtn.ringing { opacity: 1; color: #e5484d; animation: alert-ring .5s ease-in-out infinite alternate; }
@keyframes alert-ring { from { transform: rotate(-16deg); } to { transform: rotate(16deg); } }
html[data-eco="on"] .tile-alertbtn.ringing { animation: none; }
@media (prefers-reduced-motion: reduce) { .tile-alertbtn.ringing { animation: none; } }
.alert-pop { position: fixed; z-index: 100000; visibility: hidden; width: 280px; max-height: calc(100vh - 16px); overflow-y: auto; min-width: 240px; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px;
  background: var(--tile-bg, #fff); color: var(--tile-fg, #222); border: 1px solid rgba(128,128,128,.35); border-radius: 10px; box-shadow: 0 8px 24px rgba(0,0,0,.28); font-size: 12px; cursor: default; }
.alert-row { display: flex; align-items: center; gap: 6px; }
.alert-row select { flex: 1; min-width: 0; font: inherit; }
.alert-mini, .alert-add { font: inherit; cursor: pointer; border: 1px solid rgba(128,128,128,.4); background: transparent; color: inherit; border-radius: 6px; padding: 2px 8px; }
.alert-mini:hover, .alert-add:hover { background: color-mix(in srgb, currentColor 12%, transparent); }
.alert-err { color: #e5484d; }

/* Tableau interactif : tri par colonne, filtres = / ≠ depuis les cellules */
.dc-hint { font-weight: 400; font-size: 11px; margin-left: 6px; }
.dc-table th { cursor: pointer; user-select: none; } .dc-table th:hover, .dc-table th.sorted { color: var(--accent, #1f9aa0); }
.dc-fbtn { border: 0; background: none; color: inherit; opacity: 0; cursor: pointer; font-size: 10px; padding: 0 2px; } .dc-table th:hover .dc-fbtn { opacity: .7; } .dc-fbtn:hover { opacity: 1 !important; }
.dc-cell { position: relative; padding-right: 44px !important; }
.dc-cb { position: absolute; right: 2px; top: 50%; transform: translateY(-50%); display: none; gap: 2px; padding: 1px; background: var(--dc-gap); border: 1px solid var(--dc-grid); border-radius: 7px; }
.dc-cell:hover .dc-cb, .dc-cell.hov .dc-cb { display: flex; }
.dc-cb button { border: 0; background: none; color: inherit; border-radius: 5px; font-size: 11px; line-height: 1; padding: 1px 5px; cursor: pointer; }
.dc-cb button:hover, .dc-cb button.on { background: var(--dc-1); color: #fff; border-color: var(--dc-1); }
.tile-max .dc-scroll { max-height: calc(100vh - 330px); }
.tile-max .dc-table th, .tile-max .dc-table td { max-width: 420px; }


/* Boutons du menu latéral : jamais de cadre ni de fond de thème (seul le survol colore la ligne) */
:is(.sidebar, .sbf) button.sb-item, :is(.sidebar, .sbf) button.sb-item:hover, :is(.sidebar, .sbf) button.sb-item:focus-visible { border: 0 !important; box-shadow: none !important; outline: none; }
:is(.sidebar, .sbf) button.sb-item { background: none !important; }
:is(.sidebar, .sbf) button.sb-item:hover:not(:disabled) { background: var(--sb-hover) !important; }


/* Menu unique : lignes, actions au survol, champs d'ajout, pastilles d'état */
.sb-row { position: relative; margin: 2px 0; }
.sb-row > .sb-item { margin: 0; }
.sb-acts { position: absolute; left: 4px; top: 50%; transform: translateY(-50%); display: flex; gap: 2px; opacity: 0; pointer-events: none; transition: opacity .2s; z-index: 2; }
.sidebar.open:hover .sb-acts { opacity: 1; pointer-events: auto; transition-delay: .12s; }
.sb-row.has-acts .sb-label { padding-left: 70px; }
.sb-act { width: 28px; height: 28px; display: grid; place-items: center; border: 0 !important; background: none !important; box-shadow: none !important; color: inherit; font-size: 15px; border-radius: 8px; cursor: pointer; opacity: .75; padding: 0; }
.sb-act:hover:not(:disabled) { background: var(--sb-hover) !important; opacity: 1; color: var(--sb-accent); } .sb-act:disabled { opacity: .3; cursor: default; }
.sb-label { overflow: hidden; text-overflow: ellipsis; }
.sb-icobtn { border: 0; background: none; color: inherit; cursor: pointer; padding: 0; } .sb-icobtn:disabled { opacity: .45; cursor: default; }
.sb-form .sb-item { cursor: default; } .sb-form .sb-item:hover { background: none; }
.sb-form .sb-label { padding-left: 8px; padding-right: 0; }
.sb-form input, .sb-form select { width: 100%; box-sizing: border-box; font-size: 12px; padding: 5px 8px; border-radius: 8px; border: 1px solid var(--sb-line); background: color-mix(in srgb, var(--sb-fg) 8%, transparent); color: var(--sb-fg); outline: none; }
.sb-form input:focus, .sb-form select:focus { border-color: var(--sb-accent); }
.sb-form select option { color: #111; }
.sb-range { display: flex; flex-direction: column; gap: 2px; margin: 2px 14px 6px 0; font-size: 11px; color: var(--sb-muted); text-align: right; } .sb-range input { width: 100%; accent-color: var(--sb-fg); }
.sb-note { margin: 2px 14px 4px 0; font-size: 11px; color: var(--sb-muted); text-align: right; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .sb-note.err { color: #e5483d; }
.sb-st { position: absolute; right: 7px; top: 8px; width: 8px; height: 8px; border-radius: 50%; background: #8a94a3; box-shadow: 0 0 0 2px var(--sb-bg, transparent); }
.sb-st.on { background: #19b37a; } .sb-st.off { background: #e5483d; }
.sb-led { width: 12px; height: 12px; border-radius: 50%; background: #8a94a3; box-shadow: 0 0 8px currentColor; display: block; }
.sb-led.ok { background: #19b37a; color: #19b37a; } .sb-led.warn { background: #ff9a1f; color: #ff9a1f; } .sb-led.bad { background: #e5483d; color: #e5483d; }
:is(.sidebar, .sbf) button.sb-icobtn { background: none !important; border: 0 !important; box-shadow: none !important; }
.sb-gpu { display: inline-flex; flex-direction: row; align-items: center; justify-content: center; width: auto; height: 28px; gap: 5px; padding: 0 6px; font-size: 10px; letter-spacing: .06em; cursor: help; } .sb-gpu .sb-led { width: 9px; height: 9px; }

/* Pastille Vulkan sur l'icône du moteur LLM : ondes + halo vert si actif ; dérive orange -> rouge qui pulse si OFF (effet d'origine) */
.sb-vk { --c: #8a94a3; position: absolute; right: 12px; bottom: 10px; width: 9px; height: 9px; border-radius: 50%; z-index: 1; pointer-events: none;
  background: radial-gradient(circle at 35% 30%, #fff 0, var(--c) 45%, color-mix(in srgb, var(--c) 70%, #000) 100%); box-shadow: 0 0 6px var(--c); }
.sb-vk.on { --c: #19b37a; animation: vk-glow 2.2s ease-in-out infinite; }
.sb-vk.off { --c: #ff7a1a; animation: vk-heat 2.6s ease-in-out infinite alternate; }
.sb-vk.on::before, .sb-vk.on::after, .sb-vk.off::before, .sb-vk.off::after { content: ""; position: absolute; inset: -2px; border-radius: 50%; border: 2px solid var(--c); opacity: 0; animation: vk-wave 2.2s ease-out infinite; }
.sb-vk.on::after, .sb-vk.off::after { animation-delay: 1.1s; }
html[data-eco="on"] .sb-vk::before, html[data-eco="on"] .sb-vk::after { display: none; }

/* Bouton « éteindre » (plein écran seulement) */
:is(.sidebar, .sbf) button.sb-power .sb-ico { color: #e5483d; }
:is(.sidebar, .sbf) button.sb-power:hover:not(:disabled) { background: rgba(229, 72, 61, .16) !important; }
:is(.sidebar, .sbf) button.sb-power:hover .sb-ico { color: #ff5b4f; }

/* Moteur LLM : voyant rond d'état + pictogramme GPU (puce électronique) sur son coin + puce de texte quand le menu est déployé */
.sb-llmico { position: relative; display: grid; place-items: center; width: 100%; height: 100%; }
.sb-vk.chip { width: 15px; height: 15px; border-radius: 4px; background: none; box-shadow: none; right: 5px; bottom: 5px; top: auto; display: grid; place-items: center; color: var(--c); }
.sb-vk.chip svg { width: 15px; height: 15px; stroke: currentColor; }
.sb-vk.chip::before, .sb-vk.chip::after { border-radius: 6px; }
.sb-vk.bad { --c: #e5483d; animation: vk-heat 2.6s ease-in-out infinite alternate; }
.sb-item .sb-label:has(.sb-name) { display: flex; align-items: center; gap: 8px; min-width: 0; }
.sb-name { overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.sb-chip { flex: none; font-size: 10px; letter-spacing: .05em; padding: 1px 7px; border-radius: 999px; border: 1px solid currentColor; color: #8a94a3; }
.sb-chip.on { color: #19b37a; } .sb-chip.off { color: #ff7a1a; } .sb-chip.bad { color: #e5483d; }
.sidebar.open:hover .sb-llmico .sb-vk { display: none; } /* menu déployé : la puce de texte prend le relais (pas de doublon) */
@keyframes vk-chip-pulse { 0%, 100% { filter: drop-shadow(0 0 2px currentColor); } 50% { filter: drop-shadow(0 0 7px currentColor); } }
.sb-vk.chip.on, .sb-vk.chip.off, .sb-vk.chip.bad { animation: vk-chip-pulse 1.8s ease-in-out infinite; background: none; }
html[data-eco="on"] .sb-vk.chip { animation: none; }
.sb-vk.chip::before, .sb-vk.chip::after { display: none; }

/* crayon : la ligne Moteur LLM est modifiable (clic = réglages : moteur, modèle, GPU) */
.sb-edit { flex: none; display: grid; place-items: center; opacity: .55; transition: opacity .15s, color .15s; }
.sb-edit svg { width: 14px; height: 14px; }
.sb-item:hover .sb-edit { opacity: 1; color: var(--sb-accent); }

/* Météo : animations au SURVOL seulement (nuage qui arrive, pluie, neige, soleil qui brille, éclair, brouillard, lune) ; coupées en mode économique ou si l'OS demande moins d'animations */
.wx-rays, .wx-core, .wx-moon, .wx-cloudg, .wx-drop, .wx-flake, .wx-bolt, .wx-fog1, .wx-fog2 { transform-box: fill-box; transform-origin: center; }
.wx:hover .wx-rays { animation: wx-spin 9s linear infinite; }
.wx:hover .wx-core { animation: wx-shine 1.6s ease-in-out infinite; }
.wx:hover .wx-moon { animation: wx-moonglow 2.4s ease-in-out infinite; }
.wx:hover .wx-cloudg { animation: wx-arrive .9s ease-out, wx-drift 4.5s .9s ease-in-out infinite alternate; }
.wx:hover .wx-drop { animation: wx-fall .9s ease-in infinite; }
.wx:hover .wx-flake { animation: wx-snow 2.2s ease-in-out infinite; }
.wx:hover .wx-bolt { animation: wx-flash 1.3s steps(1, end) infinite; }
.wx:hover .wx-fog1 { animation: wx-fog 3s ease-in-out infinite alternate; }
.wx:hover .wx-fog2 { animation: wx-fog 3.6s ease-in-out infinite alternate-reverse; }
@keyframes wx-spin { to { transform: rotate(360deg); } }
@keyframes wx-shine { 0%, 100% { transform: scale(1); filter: drop-shadow(0 0 2px #ffd23f); } 50% { transform: scale(1.1); filter: drop-shadow(0 0 9px #ffd23f); } }
@keyframes wx-moonglow { 0%, 100% { filter: drop-shadow(0 0 1px #dfe6f5); } 50% { filter: drop-shadow(0 0 8px #dfe6f5); } }
@keyframes wx-arrive { from { transform: translateX(-22px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
@keyframes wx-drift { from { transform: translateX(-2px); } to { transform: translateX(3px); } }
@keyframes wx-fall { 0% { transform: translateY(-5px); opacity: 0; } 25% { opacity: 1; } 100% { transform: translateY(9px); opacity: 0; } }
@keyframes wx-snow { 0% { transform: translate(0, -5px); opacity: 0; } 25% { opacity: 1; } 50% { transform: translate(3px, 1px); } 100% { transform: translate(-2px, 8px); opacity: 0; } }
@keyframes wx-flash { 0%, 55%, 100% { opacity: 1; filter: none; } 60% { opacity: .15; } 66% { opacity: 1; filter: drop-shadow(0 0 7px #ffd23f) brightness(1.4); } 72% { opacity: .3; } 78% { opacity: 1; } }
@keyframes wx-fog { from { transform: translateX(-4px); } to { transform: translateX(4px); } }
html[data-eco="on"] .wx * { animation: none !important; }

/* interrupteur ON/OFF dans le menu « + » */
.sb-sw { margin-left: auto; display: inline-flex; align-items: center; gap: 5px; flex: none; font-size: 9px; letter-spacing: .06em; opacity: .85; }
.sb-sw i { position: relative; width: 26px; height: 14px; border-radius: 7px; background: rgba(128,128,128,.45); transition: background .2s; }
.sb-sw i::after { content: ""; position: absolute; top: 2px; left: 2px; width: 10px; height: 10px; border-radius: 50%; background: #fff; transition: transform .2s; }
.sb-sw.on i { background: #3fb950; } .sb-sw.on i::after { transform: translateX(12px); }

/* =====================================================================================================================
   Menu « + » en mode FUSION (menu Thème > Fusion des menus) : capsule d'icônes de sections ; une fenêtre s'ouvre au niveau du
   bouton cliqué et le « absorbe » (filtre goo). La fenêtre hérite du thème : fond --sbf-fill, contour --sbf-line (animé et
   lumineux dans Ember). Chaque thème définit --sbf-fill (opaque), et peut surcharger --sbf-line / --sbf-glow.
   ===================================================================================================================== */
@property --sbf-lc { syntax: "<color>"; inherits: true; initial-value: #3a4a5a; }
@property --sbf-gc { syntax: "<color>"; inherits: true; initial-value: transparent; }
:root { --sbf-fill: #e3f0f1; }
.sbf { position: fixed; z-index: 100001; right: 20px; top: calc(50% - var(--sbf-caps, 420px) / 2); width: 394px; height: var(--sbf-caps, 420px); pointer-events: none; color: var(--sb-fg);
  --sbf-lc: color-mix(in srgb, var(--sb-accent) 45%, var(--sb-line)); --sbf-gc: transparent; --sbf-gr: 0px; }
.sbf-stage { position: absolute; inset: 0; }
.sbf-bar { position: absolute; right: 0; top: 0; width: 54px; border-radius: 27px; background: var(--sbf-fill); border: 1px solid var(--sbf-lc); z-index: 1; box-shadow: 0 10px 30px rgba(0, 0, 0, .25); pointer-events: auto; }
.sbf-caps { position: absolute; right: 0; top: 0; width: 54px; padding: 8px 6px; box-sizing: border-box; display: flex; flex-direction: column; gap: 4px; z-index: 6; pointer-events: auto;
  max-height: calc(100vh - 40px); overflow-y: auto; overflow-x: hidden; scrollbar-width: none; }  /* trop d'icônes : la colonne défile (sans ascenseur visible, fondu en haut/bas) */
.sbf-caps::-webkit-scrollbar { display: none; }
.sbf-caps.over { -webkit-mask-image: linear-gradient(transparent, #000 16px, #000 calc(100% - 16px), transparent); mask-image: linear-gradient(transparent, #000 16px, #000 calc(100% - 16px), transparent); }
.sbf .sbf-btn { position: relative; flex: none; width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; padding: 0; border: 0 !important; background: none !important; box-shadow: none !important; color: var(--sb-muted); cursor: pointer; transition: color .15s, background .15s; }
.sbf .sbf-btn:hover:not(:disabled) { background: none !important; color: var(--sb-accent); }  /* survol = même rendu que dans la fenêtre : aucun cadre, seule la couleur de l'icône change */
.sbf .sbf-btn.on { color: var(--sb-accent); background: none !important; z-index: 1; }
.sbf .sbf-btn svg { width: 20px; height: 20px; }
.sbf .sbf-power { color: #e5483d; } .sbf .sbf-power:hover:not(:disabled) { background: rgba(229, 72, 61, .16) !important; color: #ff5b4f; }
.sbf-led { position: absolute; right: 3px; bottom: 3px; width: 9px !important; height: 9px !important; }
.sbf-sep { height: 1px; background: var(--sb-line); margin: 3px 6px; flex: none; }
/* blob : deux couches filtrées (contour puis remplissage) ; le contour est la forme élargie de 1,5 px */
.sbf .goo { position: absolute; inset: 0; pointer-events: none; }
.sbf .goo.line { z-index: 2; filter: url(#sbf-goo) drop-shadow(0 0 var(--sbf-gr) var(--sbf-gc)); transition: opacity .2s; }
.sbf .goo.fill { z-index: 3; filter: url(#sbf-goo); transition: opacity .2s; }
.sbf.closed .goo { opacity: 0; }
.sbf .goo div { position: absolute; transition: top .32s cubic-bezier(.3, .8, .3, 1), right .32s cubic-bezier(.3, .8, .3, 1), width .32s cubic-bezier(.3, .8, .3, 1), height .32s cubic-bezier(.3, .8, .3, 1); }
.sbf .goo .circ { right: 7px; width: 40px; height: 40px; border-radius: 50%; }
.sbf .goo .neck { height: 40px; }
.sbf .goo .pane { border-radius: 20px 0 20px 20px; }  /* coin haut droit carré : le bord haut file droit jusqu'au bouton */
.sbf .goo.line div { background: var(--sbf-lc); box-shadow: 0 0 0 1.5px var(--sbf-lc); }
.sbf .goo.fill div { background: var(--sbf-fill); }
/* contenu de la fenêtre */
.sbf-in { position: absolute; right: 58px; width: 330px; box-sizing: border-box; z-index: 5; overflow: hidden; padding: 10px 12px; border-radius: 20px 0 20px 20px; opacity: 0; pointer-events: none; scrollbar-width: thin; scrollbar-color: var(--sbf-lc) transparent;
  transition: opacity .12s, top .32s cubic-bezier(.3, .8, .3, 1), height .32s cubic-bezier(.3, .8, .3, 1); }
.sbf-in.show { opacity: 1; pointer-events: auto; transition: opacity .2s .16s, top .32s cubic-bezier(.3, .8, .3, 1), height .32s cubic-bezier(.3, .8, .3, 1); }
.sbf-in.settled { overflow-y: auto; }  /* ascenseur : seulement si le contenu dépasse (fenêtre bornée à l'écran), jamais pendant l'animation */
.sbf-in::-webkit-scrollbar { width: 6px; } .sbf-in::-webkit-scrollbar-thumb { background: var(--sbf-lc); border-radius: 3px; } .sbf-in::-webkit-scrollbar-track { background: transparent; }
.sbf-inner { min-height: 20px; }
.sbf-title { margin: 2px 6px 8px; display: flex; justify-content: space-between; font-size: 11px; letter-spacing: .12em; text-transform: uppercase; color: var(--sb-muted); }
.sbf-title b { min-width: 22px; height: 20px; padding: 0 8px; box-sizing: border-box; border-radius: 10px; display: grid; place-items: center; font-size: 11px; letter-spacing: 0; background: var(--sb-accent); color: var(--sbf-fill); box-shadow: 0 0 10px color-mix(in srgb, var(--sb-accent) 55%, transparent); }
/* les lignes du menu classique, remises à l'endroit (icône à gauche, libellé lisible, actions à droite) */
.sbf-in .sb-item { flex-direction: row; }
.sbf-in .sb-ico { width: 34px; }
.sbf-in .sb-label { opacity: 1; transform: none; text-align: left; padding: 0 6px 0 2px; transition: none; }
.sbf-in .sb-row.has-acts .sb-label { padding-left: 2px; padding-right: 70px; }
.sbf-in .sb-acts { left: auto; right: 4px; }
.sbf-in .sb-row:hover .sb-acts { opacity: 1; pointer-events: auto; }
.sbf-in .sb-item.on::before { right: auto; left: 0; }
.sbf-in .sb-st { right: auto; left: 26px; top: 7px; }
.sbf-in .sb-dot { right: 8px; }
.sbf-in .sb-note { text-align: left; margin: 2px 8px 4px; }
.sbf-in .sb-form .sb-label { padding-left: 2px; }
.sbf-in .sb-sw { margin-left: auto; padding-right: 6px; }
.sbf-in .sb-sec { display: none; }
html[data-eco="on"] .sbf, html[data-eco="on"] .sbf * { transition: none !important; animation: none !important; }

/* Fenêtre de déverrouillage du coffre au démarrage */
.unlock-gate { position: fixed; inset: 0; z-index: 10000; display: grid; place-items: center; background: rgba(10, 14, 24, .55); backdrop-filter: blur(6px); }
.unlock-box { width: 340px; display: flex; flex-direction: column; gap: 10px; padding: 18px; border-radius: 14px; background: var(--tile-bg, #fff); color: var(--tile-fg, #222); box-shadow: 0 16px 48px rgba(0,0,0,.4); }
.unlock-box input { font: inherit; padding: 7px 9px; }
.unlock-actions { display: flex; gap: 8px; }
.unlock-actions .primary { flex: 1; }

/* Recherche globale (Ctrl+K) et code TOTP du coffre */
.spal-back { position: fixed; inset: 0; z-index: 10001; display: flex; justify-content: center; align-items: flex-start; padding-top: 14vh; background: rgba(10, 14, 24, .45); backdrop-filter: blur(5px); }
.spal { width: min(560px, 92vw); display: flex; flex-direction: column; gap: 6px; padding: 12px; border-radius: 14px; background: var(--tile-bg, #fff); color: var(--tile-fg, #222); box-shadow: 0 16px 48px rgba(0, 0, 0, .45); }
.spal input { font: inherit; font-size: 16px; padding: 10px 12px; min-height: 42px; }
.spal-list { max-height: 50vh; overflow-y: auto; }
.spal-g { margin: 8px 6px 2px; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; opacity: .6; }
.spal-row { display: flex; justify-content: space-between; gap: 10px; width: 100%; padding: 7px 10px; border: 0; border-radius: 8px; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.spal-row small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 50%; }
.spal-row.on { background: color-mix(in srgb, var(--tile-fg, #222) 12%, transparent); }
.spal-empty, .spal-foot { margin: 4px 6px; font-size: 12px; }
.totp-row { display: flex; align-items: center; gap: 10px; margin-top: 4px; }
.totp-code { font-family: ui-monospace, monospace; font-size: 24px; letter-spacing: .12em; font-variant-numeric: tabular-nums; }

.alert-global { margin-top: 8px; padding-top: 8px; border-top: 1px solid currentColor; border-top-color: color-mix(in srgb, currentColor 20%, transparent); display: flex; flex-direction: column; gap: 4px; font-size: 12px; }
.alert-global input[type="range"] { flex: 1; min-width: 0; }
.alert-global input[type="time"] { width: 78px; font-size: 12px; }
.alert-global input[type="text"], .alert-global input[type="number"] { flex: 1; min-width: 0; width: 70px; font-size: 12px; }

/* Croix de fermeture commune aux fenêtres flottantes */
.win-x { position: absolute; top: 6px; right: 8px; z-index: 2; width: 22px; height: 22px; padding: 0; border: 0; background: none; color: inherit; opacity: .6; font-size: 18px; line-height: 1; cursor: pointer; border-radius: 6px; }
.win-x:hover { opacity: 1; color: #e5484d; background: color-mix(in srgb, currentColor 10%, transparent); }
.spal, .unlock-box { position: relative; }
.spal input { padding-right: 34px; }
.alert-pop > .alert-row:first-of-type { padding-right: 24px; }
.locked-note { display: flex; flex-direction: column; gap: 8px; align-items: flex-start; }
.gpu-state { display: inline-flex; align-items: center; gap: 5px; }
.gpu-dot { width: 9px; height: 9px; border-radius: 50%; background: #8a94a3; display: inline-block; }
.gpu-state.on .gpu-dot { background: #19b37a; box-shadow: 0 0 8px #19b37a; } .gpu-state.wait .gpu-dot { background: #ff9a1f; }
.llmp-gpu-stop { margin: 2px 0 6px; }
.llma-gpu { display: flex; flex-wrap: wrap; gap: 4px 14px; align-items: center; font-size: .93em; margin: 6px 0; } .llma-gpu b { font-variant-numeric: tabular-nums; } .llma-gpu .sys-spark { width: 100%; }

/* Sélecteur de langue du menu « + » : drapeaux seuls */
.sb-flags { display: flex; gap: 8px; padding: 4px 14px 8px; }
.sb-flag { display: grid; place-items: center; width: 40px; height: 30px; padding: 0; border-radius: 8px; border: 1px solid transparent !important; background: none !important; color: inherit; cursor: pointer; opacity: .6; box-shadow: none !important; }
.sb-flag:hover { opacity: 1; }
.sb-flag.on { opacity: 1; border-color: var(--sb-accent) !important; }
.info-lang button { display: inline-grid; place-items: center; padding: 4px 8px; }

/* Écrans du dashboard (menu Réglages) : boîtes cliquables, une par écran, + pour en créer (4 max) */
.sb-screens { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; padding: 4px 8px 6px 0; }
.scr-wrap { position: relative; display: inline-flex; }
.scr-box { position: relative; width: 36px; height: 32px; display: grid; place-items: center; border: 1px solid color-mix(in srgb, currentColor 22%, transparent); border-radius: 8px; background: none; color: inherit; cursor: pointer; padding: 0; transition: background .18s, color .18s, border-color .18s; }
.scr-box:hover { background: var(--sb-hover); color: var(--sb-accent); }
.scr-box.on { color: var(--sb-accent); border-color: var(--sb-accent); background: color-mix(in srgb, var(--sb-accent) 14%, transparent); }
.scr-box svg { width: 22px; height: 19px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.scr-box b { position: absolute; top: 7px; left: 0; right: 0; text-align: center; font-size: 9px; line-height: 12px; pointer-events: none; }
.scr-add { border-style: dashed; opacity: .8; }
.scr-del { position: absolute; top: -5px; right: -5px; width: 15px; height: 15px; display: none; place-items: center; border: 0; border-radius: 50%; background: #e5483d; color: #fff; font-size: 13px; line-height: 1; cursor: pointer; padding: 0; }
.scr-wrap:hover .scr-del { display: grid; }

/* Didacticiel de démarrage (DemoTour.jsx) : écran virtuel opaque, au-dessus de tout (y compris du coffre) */
.demo-ov { position: fixed; inset: 0; z-index: 100000; pointer-events: auto; overflow: hidden; }
body.demo-on nav.sidebar, body.demo-on nav.sbf { visibility: hidden; }
body.demo-on .demo-ov nav.sidebar, body.demo-on .demo-ov nav.sbf { visibility: visible; pointer-events: none; }
.demo-ov nav.sidebar.open { width: var(--sb-wide); } /* le survol réel est remplacé par l'état piloté */
.demo-bar { position: absolute; left: 0; right: 0; top: 0; height: 26px; display: flex; gap: 18px; align-items: center; padding: 0 14px; font-size: 13px; background: #e9edf2; color: #222; transform: translateY(-100%); transition: transform .35s; box-shadow: 0 2px 8px rgba(0, 0, 0, .3); z-index: 5; }
.demo-bar.on { transform: none; }
.demo-hot { outline: 2px solid #ffd54a; outline-offset: 2px; border-radius: 8px; animation: demo-pulse 1.1s infinite; }
@keyframes demo-pulse { 50% { box-shadow: 0 0 0 5px rgba(255, 213, 74, .45); } }
.demo-cur { position: fixed; z-index: 200000; margin: -3px 0 0 -4px; transition: left .9s ease, top .9s ease; filter: drop-shadow(0 2px 3px rgba(0, 0, 0, .5)); pointer-events: none; }
.demo-cur.click { animation: demo-click .4s; } @keyframes demo-click { 50% { transform: scale(.8); } }
.demo-card { position: absolute; z-index: 150000; left: 50%; bottom: 44px; transform: translateX(-50%); width: min(560px, 92vw); padding: 16px 20px; border-radius: 16px; background: #fff; color: #1a2230; box-shadow: 0 14px 44px rgba(0, 0, 0, .5); }
.demo-card h3 { margin: 6px 0 4px; font-size: 17px; } .demo-card p { margin: 0 0 12px; font-size: 14px; line-height: 1.45; }
.demo-dots { display: flex; gap: 6px; } .demo-dots i { width: 8px; height: 8px; border-radius: 50%; background: #c5ccd6; } .demo-dots i.on { background: #2b8a8d; }
.demo-actions { display: flex; align-items: center; gap: 8px; } .demo-actions span { flex: 1; } .demo-actions label { font-size: 12px; color: #55606f; }
.demo-actions button { padding: 6px 14px; border-radius: 9px; border: 1px solid #c5ccd6; background: #f3f5f8; color: inherit; cursor: pointer; font: inherit; font-size: 13px; }
.demo-actions button.pri { background: #2b8a8d; border-color: #2b8a8d; color: #fff; }
html[data-eco="on"] .demo-cur, html[data-eco="on"] .demo-bar { transition: none; }
.demo-ov .sidebar.open .sb-sec span { opacity: 1; transition-delay: .12s; } .demo-ov .sidebar.open .sb-label { opacity: 1; transform: none; transition-delay: .08s; }
.demo-ov .sidebar.open .sb-acts { opacity: 1; transition-delay: .12s; } .demo-ov .sidebar.open .sb-llmico .sb-vk { display: none; }

/* Météo : palette et × toujours visibles, comme sur les autres tuiles (les autres mini-tuiles gardent l'en-tête au survol) */
.tile-wx.tile-mini .tile-head { opacity: 1; }
.tile-wx.tile-mini .tile-head .tile-btn, .tile-wx.tile-mini .tile-head .tile-close { color: inherit; }

/* Mode sommeil : fenêtre masquée → animations gelées */
html[data-sleep="on"] *, html[data-sleep="on"] *::before, html[data-sleep="on"] *::after { animation-play-state: paused !important; }

/* Aperçu des écrans : à gauche de la rangée, un petit écran (contour seul) par écran créé ; clic = alignement des fenêtres */
.scr-overview { margin-right: auto; background: none !important; }
.scr-overview svg { width: 26px; height: 23px; }
.scr-overview svg rect:not(:first-child) { fill: none; stroke-width: 1.3; }
.scr-overview svg rect.act { stroke: var(--sb-accent); stroke-width: 1.8; }
.sb-screens { flex-wrap: nowrap; gap: 4px; padding-left: 8px; }
.sb-screens .scr-box { width: 31px; flex: none; }
.sb-screens .scr-overview { width: 36px; }

/* Bases de connaissances */
.kb { display: flex; flex-direction: column; gap: 8px; padding: 10px; height: 100%; box-sizing: border-box; font-size: 12.5px; }
.kb-row, .kb-new { display: flex; gap: 6px; align-items: center; }
.kb-row input, .kb-row select, .kb-new input { flex: 1; min-width: 0; }
.kb-new { flex: 1; }
.kb .kb-row input, .kb .kb-row select, .kb .kb-new input, .kb .kb-row button, .kb .kb-new button { box-sizing: border-box; height: 38px; min-height: 38px; padding: 0 12px; font-size: 14px; line-height: 1.2; }
.kb .kb-row button, .kb .kb-new button { flex: none; min-width: 38px; }
.kb .kb-row, .kb .kb-new { gap: 8px; }
.kb-drop { border: 1.5px dashed color-mix(in srgb, currentColor 35%, transparent); border-radius: 10px; padding: 12px; text-align: center; cursor: pointer; opacity: .85; }
.kb-drop.on, .kb-drop:hover { border-color: var(--sb-accent); background: color-mix(in srgb, var(--sb-accent) 10%, transparent); }
.kb-note, .kb-msg { margin: 0; font-size: 11.5px; }
.kb-list { flex: 1; overflow: auto; display: flex; flex-direction: column; gap: 4px; min-height: 0; }
.kb-doc { display: flex; gap: 8px; align-items: center; }
.kb-doc > button:first-child { flex: 1; text-align: left; background: none; border: 0; color: inherit; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 2px 0; }
.kb-doc em { opacity: .6; font-size: 11px; white-space: nowrap; }
.kb-x { background: none; border: 0; color: inherit; cursor: pointer; font-size: 15px; }
.kb-hit { display: flex; flex-direction: column; gap: 2px; text-align: left; background: color-mix(in srgb, currentColor 6%, transparent); border: 0; border-radius: 8px; padding: 6px 8px; color: inherit; cursor: pointer; }
.kb-hit:hover { background: color-mix(in srgb, var(--sb-accent) 14%, transparent); }
.kb-hit em { opacity: .6; font-size: 11px; font-style: normal; }
.kb-hit span { opacity: .85; }
.kb-back { align-self: flex-start; background: none; border: 0; color: inherit; cursor: pointer; opacity: .75; }
.kb-text { margin: 0; padding: 10px; height: 100%; overflow: auto; box-sizing: border-box; white-space: pre-wrap; word-break: break-word; font: 12px/1.5 inherit; }

/* Tableur (SheetTile.jsx) : couleurs dérivées de currentColor, donc valables dans tous les thèmes. */
.sheet { display: flex; flex-direction: column; height: 100%; min-height: 0; font-size: 12px; --sh-line: color-mix(in srgb, currentColor 16%, transparent); --sh-head: color-mix(in srgb, currentColor 8%, transparent); --sh-acc: var(--dc-2, #4f86f7); }
.sheet button, .sheet select, .sheet input { font: inherit; color: inherit; }
.sh-tools { display: flex; flex-wrap: wrap; gap: 3px; align-items: center; padding: 4px 2px; }
.sh-b, .sh-sel, .sh-col { height: 24px; min-width: 24px; padding: 0 6px; border: 1px solid var(--sh-line); border-radius: 5px; background: transparent; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
.sh-b:hover, .sh-col:hover, .sh-tab:hover { background: var(--sh-head); }
.sh-b.on { background: color-mix(in srgb, var(--sh-acc) 30%, transparent); border-color: var(--sh-acc); }
.sh-sel { padding: 0 2px; max-width: 120px; background: transparent; }
.sh-sel option { color: #222; background: #fff; }
.sh-col { position: relative; overflow: hidden; } .sh-col input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.sh-sep { width: 1px; height: 18px; background: var(--sh-line); margin: 0 3px; }
.sh-menu { position: relative; }
.sh-pop { position: absolute; z-index: 30; top: 27px; left: 0; display: flex; flex-direction: column; min-width: 230px; padding: 4px; border-radius: 8px; background: var(--tile-bg, #fff); border: 1px solid var(--sh-line); box-shadow: 0 8px 24px rgba(0,0,0,.35); }
.sh-pop button { text-align: left; padding: 6px 8px; border: 0; border-radius: 5px; background: transparent; cursor: pointer; } .sh-pop button:hover { background: var(--sh-head); }
.sh-bar { display: flex; gap: 4px; align-items: center; padding: 2px; }
.sh-name { width: 64px; text-align: center; } .sh-fx { opacity: .6; font-style: italic; }
.sh-name, .sh-formula { height: 24px; padding: 0 6px; border: 1px solid var(--sh-line); border-radius: 5px; background: transparent; } .sh-formula { flex: 1; min-width: 0; }
.sh-body { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.sh-grid { flex: 1; min-height: 80px; overflow: auto; position: relative; outline: none; border: 1px solid var(--sh-line); border-radius: 4px; user-select: none; }
.sh-canvas { position: relative; }
.sh-top { position: sticky; top: 0; z-index: 4; display: flex; }
.sh-corner { position: sticky; left: 0; z-index: 5; flex: none; background: var(--tile-bg, #fff); border-right: 1px solid var(--sh-line); border-bottom: 1px solid var(--sh-line); box-sizing: border-box; }
.sh-colh { position: relative; flex: none; background: var(--tile-bg, #fff); }
.sh-main { display: flex; }
.sh-rowh { position: sticky; left: 0; z-index: 3; flex: none; background: var(--tile-bg, #fff); }
.sh-h { position: absolute; display: flex; align-items: center; justify-content: center; box-sizing: border-box; background-image: linear-gradient(var(--sh-head), var(--sh-head)); border-right: 1px solid var(--sh-line); border-bottom: 1px solid var(--sh-line); cursor: pointer; }
.sh-h.on { background-image: linear-gradient(color-mix(in srgb, var(--sh-acc) 35%, transparent), color-mix(in srgb, var(--sh-acc) 35%, transparent)); }
.sh-rz { position: absolute; right: -3px; top: 0; width: 7px; height: 100%; cursor: col-resize; z-index: 2; }
.sh-cells { position: relative; flex: none; }
.sh-c { position: absolute; height: 24px; line-height: 23px; padding: 0 5px; box-sizing: border-box; overflow: hidden; white-space: nowrap; text-overflow: clip; border-right: 1px solid var(--sh-line); border-bottom: 1px solid var(--sh-line); }
.sh-c.sel { background-image: linear-gradient(color-mix(in srgb, var(--sh-acc) 22%, transparent), color-mix(in srgb, var(--sh-acc) 22%, transparent)); }
.sh-c.act { outline: 2px solid var(--sh-acc); outline-offset: -2px; z-index: 2; }
.sh-c.spill { overflow: visible; z-index: 1; } .sh-c.spill .sh-t { overflow: hidden; flex: none; white-space: nowrap; }
.sh-c.err { color: var(--dc-4, #e5605f); }
.sh-in { position: absolute; inset: 0; width: 100%; height: 100%; box-sizing: border-box; padding: 0 5px; border: 2px solid var(--sh-acc); background: var(--tile-bg, #fff); outline: none; z-index: 6; min-width: 120px; }
.sh-charts { flex: 0 0 46%; min-height: 120px; overflow: auto; display: flex; flex-wrap: wrap; gap: 8px; padding: 6px 2px; border-top: 1px solid var(--sh-line); margin-top: 4px; }
.sh-chart { flex: 1 1 320px; min-width: 0; }
.sh-chart-h { display: flex; gap: 6px; align-items: center; margin-bottom: 4px; } .sh-chart-h input { width: 110px; height: 22px; border: 1px solid var(--sh-line); border-radius: 5px; background: transparent; padding: 0 5px; }
.sh-foot { display: flex; align-items: center; gap: 8px; padding-top: 3px; }
.sh-tabs { display: flex; gap: 2px; overflow-x: auto; max-width: 55%; }
.sh-tab { height: 22px; padding: 0 10px; border: 1px solid var(--sh-line); border-radius: 5px 5px 0 0; background: transparent; cursor: pointer; white-space: nowrap; }
.sh-tab.on { background: color-mix(in srgb, var(--sh-acc) 28%, transparent); border-color: var(--sh-acc); font-weight: 600; }
.sh-stat { flex: 1; text-align: right; opacity: .8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .sh-save { min-width: 16px; text-align: center; opacity: .7; } .sh-save.err { color: var(--dc-4, #e5605f); }
.sh-c.wrap { white-space: normal; display: flex; overflow: hidden; line-height: 1.25; padding-top: 2px; } .sh-t { max-width: 100%; overflow: hidden; }
.sh-c { display: flex; align-items: safe center; }  /* texte plus haut que la ligne : aligné en haut, jamais rogné des deux côtés */ .sh-c.wrap .sh-t { white-space: pre-wrap; overflow-wrap: anywhere; }
.sh-dv { position: absolute; right: 0; top: 0; width: 18px; height: 100%; opacity: .85; padding: 0; border: 0; border-left: 1px solid var(--sh-line); background: var(--tile-bg, #fff); cursor: pointer; z-index: 3; }
.sh-dv option { color: #222; background: #fff; }
.sh-img { position: absolute; z-index: 1; object-fit: fill; pointer-events: none; }

/* Tuile Rapport (ReportTile.jsx, report/blocks.jsx). « themed » hérite du thème (cartes translucides), « paper » = fond clair (impression). */
.rp-root { display: flex; flex-direction: column; height: 100%; min-height: 0; font-size: 12px; }
.rp-bar { display: flex; gap: 6px; align-items: center; padding: 2px 2px 6px; flex-wrap: wrap; }
.rp-grow { flex: 1; }
.rp-btn, .rp-mini { font: inherit; font-size: 12px; padding: 3px 9px; border-radius: 8px; border: 1px solid color-mix(in srgb, currentColor 22%, transparent); background: color-mix(in srgb, currentColor 7%, transparent); color: inherit; cursor: pointer; }
.rp-btn:hover:not(:disabled), .rp-mini:hover, .rp-btn.on { background: color-mix(in srgb, currentColor 16%, transparent); }
.rp-btn:disabled { opacity: .4; cursor: default; }
.rp-mini { padding: 1px 7px; align-self: end; }
.rp-main { display: flex; flex: 1; min-height: 0; gap: 8px; }
.rp-scroll { flex: 1; min-width: 0; overflow: auto; }
.rp { --rp-1: #c0143c; --rp-2: #0d9488; --rp-3: #b45309; --rp-4: #15803d; --rp-line: color-mix(in srgb, currentColor 16%, transparent); --rp-card: color-mix(in srgb, currentColor 5%, transparent); --rp-mutc: color-mix(in srgb, currentColor 58%, transparent); padding: 4px; }
.rp.paper { --rp-line: #dfe5ee; --rp-card: #fff; --rp-mutc: #6b778c; background: #f5f7fb; color: #1b2333; border-radius: 10px; padding: 14px; }
.rp-head h2 { margin: 0; font-size: 20px; letter-spacing: .03em; text-transform: uppercase; }
.rp-head p { margin: 2px 0 10px; color: var(--rp-mutc); letter-spacing: .08em; text-transform: uppercase; font-size: 11px; }
.rp-title-in, .rp-sub-in { width: 100%; box-sizing: border-box; margin-bottom: 4px; font: inherit; background: transparent; color: inherit; border: 1px dashed var(--rp-line); border-radius: 6px; padding: 3px 6px; }
.rp-title-in { font-size: 18px; font-weight: 700; }
.rp-grid { display: grid; grid-template-columns: repeat(12, 1fr); gap: 10px; }
.rp-card { position: relative; border: 1px solid var(--rp-line); background: var(--rp-card); border-radius: 10px; padding: 10px 12px; min-width: 0; cursor: pointer; }
.rp-card.sel { outline: 2px solid var(--rp-2); }
.rp-ct { margin: 0 0 2px; font-size: 11px; letter-spacing: .09em; text-transform: uppercase; color: var(--rp-mutc); border-left: 3px solid var(--rp-1); padding-left: 7px; }
.rp-card:not(.t-kpi) .rp-ct { font-size: 13px; color: inherit; font-weight: 700; }
.rp-sub { color: var(--rp-mutc); font-size: 11px; margin-bottom: 6px; }
.rp-x { position: absolute; top: 4px; right: 4px; display: flex; gap: 2px; }
.rp-x button { font-size: 10px; padding: 0 5px; border-radius: 5px; border: 1px solid var(--rp-line); background: var(--rp-card); color: inherit; cursor: pointer; }
.rp-empty, .rp-err { padding: 10px; color: var(--rp-mutc); text-align: center; }
.rp-err { color: #d4483b; text-align: left; font-size: 11px; word-break: break-word; }
.rp-warn { margin: 0 0 10px; padding: 8px 12px; border-radius: 8px; border: 1px solid #b45309; background: rgba(180, 83, 9, .14); color: var(--rp-textc, inherit); font-size: 12px; line-height: 1.4; word-break: break-word; }
.rp-every { white-space: nowrap; margin-right: 8px; }
.rp-styles { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.rp-sty { display: flex; align-items: center; gap: 7px; font: inherit; font-size: 11px; padding: 5px 7px; border-radius: 8px; border: 1px solid var(--rp-line); background: transparent; color: inherit; cursor: pointer; text-align: left; }
.rp-sty.on { outline: 2px solid var(--rp-2); } .rp-sty:hover { background: color-mix(in srgb, currentColor 8%, transparent); }
.rp-sty-dots { display: inline-flex; gap: 2px; } .rp-sty-dots i { width: 9px; height: 9px; border-radius: 50%; display: block; }
.rp-ok { color: #2f9e5b; } .rp-mut { color: var(--rp-mutc); }
.rp-kpi-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 4px; }
.rp-kpi-v { font-size: 24px; letter-spacing: -.01em; }
.rp-pill { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; background: color-mix(in srgb, currentColor 9%, transparent); white-space: nowrap; }
.rp-pill.up, .rp-tbl td.up { color: #15803d; } .rp-pill.up { background: #e6f6ec; }
.rp-pill.down, .rp-tbl td.down { color: #c62828; } .rp-pill.down { background: #fdeaea; }
.rp-svg { width: 100%; height: auto; display: block; }
.rp-ax { font-size: 10px; fill: var(--rp-mutc); } .rp-ax.b { font-weight: 700; }
line.rp-gl { stroke: var(--rp-line); }
.rp-last { font-size: 11px; font-weight: 700; paint-order: stroke; stroke: var(--rp-card, #fff); stroke-width: 3px; stroke-linejoin: round; }
.rp-legend { display: flex; gap: 12px; justify-content: flex-end; font-size: 10px; text-transform: uppercase; letter-spacing: .06em; color: var(--rp-mutc); }
.rp-legend i, .rp-note i, .rp-dot { display: inline-block; width: 9px; height: 9px; border-radius: 2px; margin-right: 5px; }
.rp-dot { border-radius: 50%; margin: 0; flex: none; }
.rp-rank-row { display: grid; grid-template-columns: 90px 1fr auto 44px; gap: 8px; align-items: center; padding: 5px 0; }
.rp-rank-l { font-weight: 700; } .rp-rank-v { text-align: right; }
.rp-track { height: 10px; border-radius: 6px; background: color-mix(in srgb, currentColor 9%, transparent); overflow: hidden; } .rp-track i { display: block; height: 100%; border-radius: 6px; }
.rp-grade { font-size: 10px; font-weight: 700; border: 1px solid; border-radius: 5px; padding: 0 6px; }
.rp-note { margin-top: 6px; font-size: 10px; text-transform: uppercase; letter-spacing: .05em; color: var(--rp-mutc); }
.rp-stack { display: flex; gap: 4px; height: 16px; margin: 6px 0 8px; } .rp-stack i { border-radius: 3px; }
.rp-donut { width: 130px; height: 130px; display: block; margin: 0 auto 6px; } .rp-donut-t { font-size: 16px; font-weight: 700; fill: currentColor; }
.rp-mix-row { display: grid; grid-template-columns: 12px 1fr auto auto; gap: 8px; align-items: center; padding: 5px 0; border-bottom: 1px solid var(--rp-line); }
.rp-mix-row small { color: var(--rp-mutc); }
.rp-tbl-wrap { overflow: auto; } .rp-tbl { width: 100%; border-collapse: collapse; }
.rp-tbl th { text-align: left; font-size: 10px; letter-spacing: .07em; text-transform: uppercase; color: var(--rp-mutc); padding: 4px 6px; border-bottom: 1px solid var(--rp-line); }
.rp-tbl td { padding: 6px; border-bottom: 1px solid var(--rp-line); } .rp-tbl .n { text-align: right; } .rp-tbl td.f { font-weight: 700; }
.rp-funnel { display: flex; align-items: center; gap: 2px; }
.rp-fstep { display: flex; align-items: center; flex: 1; min-width: 0; gap: 2px; }
.rp-farrow { display: flex; flex-direction: column; align-items: center; font-size: 10px; color: var(--rp-mutc); } .rp-farrow small { font-size: 9px; }
.rp-fbox { flex: 1; min-width: 0; color: #fff; border-radius: 6px; padding: 8px 4px; text-align: center; display: flex; flex-direction: column; } .rp-fbox b { font-size: 16px; } .rp-fbox span { font-size: 9px; text-transform: uppercase; letter-spacing: .06em; }
.rp-side { width: 300px; flex: none; display: flex; flex-direction: column; min-height: 0; border-left: 1px solid var(--rp-line); padding-left: 8px; }
.rp-tabs { display: flex; gap: 4px; margin-bottom: 6px; } .rp-tabs button { flex: 1; font: inherit; padding: 4px; border-radius: 7px; border: 1px solid var(--rp-line); background: transparent; color: inherit; cursor: pointer; } .rp-tabs .on { background: color-mix(in srgb, currentColor 14%, transparent); font-weight: 700; }
.rp-side-b { overflow: auto; min-height: 0; flex: 1; padding-right: 4px; }
.rp-ed { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px; }
.rp-f { display: flex; flex-direction: column; gap: 2px; font-size: 10px; color: var(--rp-mutc); min-width: 0; } .rp-f.wide { grid-column: 1 / -1; }
.rp-f input, .rp-f select, .rp-f textarea, .rp-src-n, .rp-src-h select { font: inherit; font-size: 12px; color: inherit; background: color-mix(in srgb, currentColor 6%, transparent); border: 1px solid var(--rp-line); border-radius: 6px; padding: 3px 5px; min-width: 0; width: 100%; box-sizing: border-box; }
.rp-sub-ed { grid-column: 1 / -1; display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding: 6px; border: 1px dashed var(--rp-line); border-radius: 8px; position: relative; }
.rp-sub-ed .rp-mini { position: absolute; top: 3px; right: 3px; }
.rp-chk { grid-column: 1 / -1; display: flex; gap: 6px; align-items: center; font-size: 11px; }
.rp-hint { grid-column: 1 / -1; font-size: 11px; color: var(--rp-mutc); margin: 4px 0; }
.rp-src { border: 1px solid var(--rp-line); border-radius: 9px; padding: 6px; margin-bottom: 8px; }
.rp-src-h { display: flex; gap: 4px; margin-bottom: 6px; } .rp-src-n { font-weight: 700; }
.rp-src-s { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.rp-add { display: flex; gap: 4px; flex-wrap: wrap; }
.rp-colors { display: flex; gap: 6px; grid-column: 1 / -1; } .rp-colors input { width: 38px; height: 26px; padding: 0; border: 1px solid var(--rp-line); border-radius: 6px; background: none; }
.rp-welcome { padding: 30px; }

/* Tuile Chat */
.chat { display: flex; flex-direction: column; height: 100%; gap: 6px; min-height: 0; }
.chat-bar { display: flex; gap: 8px; align-items: center; justify-content: space-between; flex-wrap: wrap; font-size: 12px; }
.chat-bar select { font: inherit; max-width: 200px; }
.chat-log { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; padding: 2px 2px 2px 0; }
.chat-msg { max-width: 92%; padding: 7px 10px; border-radius: 10px; background: color-mix(in srgb, currentColor 8%, transparent); overflow-wrap: anywhere; }
.chat-msg.user { align-self: flex-end; background: color-mix(in srgb, currentColor 16%, transparent); }
.chat-who { display: block; font-size: 10px; opacity: .6; margin-bottom: 2px; }
.chat-txt { white-space: pre-wrap; line-height: 1.4; }
.chat-img { max-width: 100%; max-height: 320px; border-radius: 8px; margin-top: 6px; object-fit: contain; }
.chat-data { margin-top: 6px; }
.chat-data > summary { cursor: pointer; font-size: 12px; opacity: .8; }
.chat-in { display: flex; gap: 6px; align-items: flex-end; }
.chat-in textarea { flex: 1; font: inherit; resize: none; padding: 6px 8px; }
.chat-dots { display: inline-flex; gap: 5px; align-items: center; height: 18px; }
.chat-dots i { width: 7px; height: 7px; border-radius: 50%; background: currentColor; opacity: .3; animation: chat-dot 1.2s infinite ease-in-out; }
.chat-dots i:nth-child(2) { animation-delay: .2s; }
.chat-dots i:nth-child(3) { animation-delay: .4s; }
@keyframes chat-dot { 0%, 80%, 100% { opacity: .25; transform: translateY(0); } 40% { opacity: 1; transform: translateY(-4px); } }
html[data-eco="on"] .chat-dots i { animation: none; opacity: .6; }
@media (prefers-reduced-motion: reduce) { .chat-dots i { animation: none; opacity: .6; } }
.chat-bar label { display: inline-flex; align-items: center; gap: 6px; }

/* Filet de sécurité (Boundary.jsx) */
.boundary { display: flex; flex-direction: column; gap: 8px; padding: 14px; align-items: flex-start; }
.boundary p { margin: 0; overflow-wrap: anywhere; }
.boundary-actions { display: flex; gap: 8px; flex-wrap: wrap; }

/* Graphiques importés d'Excel (XChart.jsx) */
.sh-xchart { position: absolute; z-index: 1; overflow: hidden; }
.xchart-svg { display: block; font: 10px sans-serif; }
.xc-bg { fill: var(--panel, rgba(255, 255, 255, 0.04)); stroke: var(--border, rgba(128, 128, 128, 0.35)); }
.xc-title { fill: currentColor; font-weight: 600; font-size: 12px; }
.xc-lbl { fill: currentColor; opacity: 0.75; font-size: 9px; }
.xc-val { fill: #fff; font-size: 10px; font-weight: 600; pointer-events: none; }
.xc-grid { stroke: currentColor; opacity: 0.12; }
.xc-axis { stroke: currentColor; opacity: 0.4; }

/* Dossier Excel du Tableur */
.sh-xl { min-width: 300px; max-height: 320px; overflow: auto; padding: 6px; }
.sh-xl-save { display: flex; gap: 4px; margin-bottom: 6px; }
.sh-xl-save input { flex: 1; min-width: 0; }
.sh-xl-row { display: flex; align-items: center; gap: 4px; padding: 2px 0; }
.sh-xl-n { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sh-xl-s, .sh-xl-empty { opacity: 0.6; font-size: 11px; }
.sh-xl-row button { width: auto; padding: 1px 6px; }
.soft-err { padding: 6px 8px; font-size: 11px; opacity: 0.7; border: 1px dashed currentColor; border-radius: 4px; }

/* Tableur : sélecteur de fonctions, barre d'un graphique, assistant de graphique */
button.sh-fx { border: 1px solid var(--sh-line); background: transparent; color: inherit; border-radius: 6px; padding: 0 8px; height: 24px; cursor: pointer; opacity: .8; font-style: italic; }
button.sh-fx:hover { opacity: 1; background: var(--sh-head); }
.sh-fn { width: 300px; gap: 4px; top: 28px; }
.sh-fn input, .sh-fn select { height: 24px; border: 1px solid var(--sh-line); border-radius: 6px; padding: 0 6px; background: transparent; color: inherit; }
.sh-fn-list { max-height: 300px; overflow: auto; display: flex; flex-direction: column; }
.sh-fn-list button { display: flex; gap: 8px; align-items: baseline; } .sh-fn-list i { opacity: .55; font-size: 11px; } .sh-fn-list em { margin-left: auto; opacity: .5; font-size: 10px; font-style: normal; }
.sh-xchart:hover { z-index: 3; }
.sh-xc-bar { position: absolute; top: 4px; right: 4px; display: none; gap: 2px; padding: 2px; border-radius: 6px; background: color-mix(in srgb, var(--tile-bg, #fff) 88%, transparent); border: 1px solid var(--sh-line); }
.sh-xchart:hover .sh-xc-bar { display: flex; }
.sh-xc-bar button, .sh-xc-grip { width: 22px; height: 22px; display: grid; place-items: center; border: 0; border-radius: 4px; background: transparent; color: inherit; cursor: pointer; padding: 0; font-size: 13px; }
.sh-xc-grip { cursor: move; } .sh-xc-bar button:hover, .sh-xc-grip:hover { background: var(--sh-head); }
.sh-xc-size { position: absolute; right: 0; bottom: 0; width: 14px; height: 14px; cursor: nwse-resize; display: none; background: linear-gradient(135deg, transparent 50%, currentColor 50%); opacity: .5; }
.sh-xchart:hover .sh-xc-size { display: block; }
.xc-ax-title { fill: currentColor; opacity: .8; font-size: 10px; font-weight: 600; }
.cw { position: fixed; z-index: 9000; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(980px, 96vw); max-height: 92vh; display: flex; flex-direction: column; border-radius: 12px; background: var(--tile-bg, #fff); color: var(--text, #222); border: 1px solid var(--border, rgba(128,128,128,.4)); box-shadow: 0 18px 60px rgba(0,0,0,.45); font-size: 12px; }
.cw-h { padding: 12px 16px 8px; font-weight: 700; font-size: 14px; }
.cw-body { display: flex; gap: 14px; padding: 0 16px; min-height: 0; flex: 1; overflow: hidden; }
.cw-left { flex: 1 1 54%; overflow: auto; padding-right: 6px; } .cw-prev { flex: 0 0 470px; }
.cw-sec { margin: 10px 0 4px; font-weight: 700; opacity: .7; text-transform: uppercase; font-size: 10px; letter-spacing: .05em; }
.cw-kinds { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; }
.cw-kind { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 6px 2px; font-size: 10px; border: 1px solid var(--border, rgba(128,128,128,.4)); border-radius: 8px; background: transparent; color: inherit; cursor: pointer; }
.cw-kind span { font-size: 18px; line-height: 1.1; } .cw-kind:hover { background: color-mix(in srgb, currentColor 8%, transparent); } .cw-kind.on { border-color: var(--accent, #4b7bec); background: color-mix(in srgb, var(--accent, #4b7bec) 18%, transparent); }
.cw-row { display: flex; align-items: center; gap: 8px; margin: 4px 0; } .cw-row > input:not([type=checkbox]), .cw-row > select { flex: 1; min-width: 0; }
.cw input:not([type=checkbox]):not([type=color]), .cw select { height: 24px; border: 1px solid var(--border, rgba(128,128,128,.4)); border-radius: 6px; padding: 0 6px; background: transparent; color: inherit; } .cw input.bad { border-color: #e5484d; }
.cw-series { display: flex; flex-direction: column; gap: 4px; } .cw-s { display: flex; gap: 4px; } .cw-s input[type=color] { width: 26px; height: 24px; padding: 0; border: 0; background: none; } .cw-s input:not([type=color]) { flex: 1; min-width: 0; }
.cw-canvas { border-radius: 8px; overflow: hidden; } .cw-f { display: flex; justify-content: flex-end; gap: 8px; padding: 10px 16px 14px; }
@media (max-width: 800px) { .cw-body { flex-direction: column; overflow: auto; } .cw-prev { flex: none; } }
.sh-mem { font-size: 11px; padding: 1px 8px; border-radius: 10px; white-space: nowrap; background: rgba(240,170,40,.25); color: #b36b00; }
.sh-mem.crit { background: rgba(220,50,50,.25); color: #c02020; font-weight: 600; }
.sh-mem button { margin-left: 6px; font-size: 10px; padding: 0 6px; cursor: pointer; }

/* Tableur : menu Outils et clic droit */
.sheet { position: relative; }
.sh-pop.sh-actions { width: 520px; max-width: 92vw; max-height: 60vh; overflow: auto; display: grid; grid-template-columns: 1fr 1fr; gap: 2px 10px; }
.sh-actions .sh-tg { display: flex; flex-direction: column; } .sh-actions .sh-tg b { padding: 6px 8px 2px; opacity: .65; font-size: 11px; text-transform: uppercase; letter-spacing: .04em; }
.sh-ctx { position: absolute; z-index: 40; min-width: 240px; max-height: 70vh; overflow: auto; }

html.vault-gate .sidebar { filter: blur(6px); pointer-events: none; }

/* Explorateur « Données reçues » de la tuile Rapport */
.rp-xp { margin-top: 8px; border-top: 1px solid var(--line, rgba(128,128,128,.25)); padding-top: 8px; }
.rp-xp-b { max-height: 260px; overflow: auto; margin-top: 6px; font-size: 12px; display: grid; gap: 3px; }
.rp-xp-n b { font-weight: 600; }
.rp-xp-f { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; margin: 2px 0; }
.rp-xp-n .rp-btn, .rp-xp-f .rp-btn { padding: 1px 7px; font-size: 11px; }
.rp-q { display: inline-grid; place-items: center; width: 14px; height: 14px; margin-left: 5px; border-radius: 50%; border: 1px solid currentColor; font-size: 10px; font-style: normal; opacity: .6; cursor: help; vertical-align: middle; }
.rp-q:hover, .rp-q:focus { opacity: 1; outline: none; }
.rp-help { margin-left: auto; font-size: 11px; padding: 2px 8px; border-radius: 999px; border: 1px solid rgba(128,128,128,.4); background: transparent; color: inherit; cursor: pointer; }

```

<!-- FILE: frontend/src/theme-ember.css sha256=55dbac99cfcb2bcd0a0946cc2e147a10bf59c66b3256ead2425d597eab5b5117 -->
```css
/* Thème « Braise » : charbon, panneaux peu arrondis à filets fins, accents ambre / orange / rouge (d'après un tableau de bord sombre Pinterest). Dérivé de Zenith. */
/* ================= Thème « Zenith » : sombre, plat, cartes unies à bordure fine (esprit shadcn / tableaux de bord pro) =================
   Actif quand <html data-theme="zenith">. Chargé après style.css : surcharge le thème « Liquid Glass ».
   Palette : fond quasi noir, cartes gris foncé, bordures fines, texte clair ; accents bleu / émeraude / ambre / violet / rose.
   La couleur « Fond » choisie dans le nuancier d'une tuile devient son filet d'accent supérieur ; le texte reste clair. */
html[data-theme="ember"] {
  --em-bg: #14171b; --em-card: #1c2026; --em-card-2: #242931; --em-border: #2c323b; --em-border-2: #3d4551;
  --em-fg: #e9ebee; --em-muted: #8d95a1; --em-primary: #f5b800; --em-primary-fg: #1a1300;
  --em-ok: #2fbf9b; --em-warn: #ff7a1a; --em-bad: #e5382d; --em-violet: #ff7a1a;
  --lc: var(--em-primary); --lc2: var(--em-warn);
  color-scheme: dark;
}
html[data-theme="ember"] body { background: var(--em-bg) !important; color: var(--em-fg); font-family: "Geist", Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }

/* ---- cartes ---- */
html[data-theme="ember"] .tile {
  background: var(--em-card); color: var(--em-fg); border: 1px solid var(--em-border); border-radius: 12px;
  backdrop-filter: none; -webkit-backdrop-filter: none; animation: none;
  box-shadow: inset 0 3px 0 var(--tile-bg, transparent), 0 1px 2px rgba(0, 0, 0, .5); transition: border-color .15s, box-shadow .15s;
}
html[data-theme="ember"] .tile::before { display: none; }
html[data-theme="ember"] .tile:hover { transform: none; border-color: var(--em-border-2); box-shadow: inset 0 3px 0 var(--tile-bg, transparent), 0 6px 20px rgba(0, 0, 0, .55); }
html[data-theme="ember"] .tile-head { background: transparent; border-bottom: 1px solid var(--em-border); border-radius: 12px 12px 0 0; padding: 12px 16px 10px; }
html[data-theme="ember"] .tile-title { font-weight: 600; letter-spacing: .01em; color: var(--em-fg); }
html[data-theme="ember"] .tile-body { border-radius: 0 0 12px 12px; }
html[data-theme="ember"] .tile-zoom { color: var(--em-muted); }
html[data-theme="ember"] .tile-resize { background: linear-gradient(135deg, transparent 52%, var(--em-border-2) 52%); border-radius: 0 0 12px 0; opacity: 1; }
html[data-theme="ember"] .tile-close, html[data-theme="ember"] .tile-btn { color: var(--em-muted); opacity: 1; }
html[data-theme="ember"] .tile-close:hover, html[data-theme="ember"] .tile-btn:hover { background: var(--em-card-2); color: var(--em-fg); }
html[data-theme="ember"] .tile-title-input { background: var(--em-card-2); color: var(--em-fg); border-color: var(--em-primary); box-shadow: 0 0 0 2px rgba(245, 184, 0, .3); }

/* ---- listes, blocs ---- */
html[data-theme="ember"] .item { background: var(--em-card-2); border: 1px solid var(--em-border); border-left-width: 3px; border-radius: 10px; box-shadow: none; }
html[data-theme="ember"] .item.clickable:hover { background: #26262b; transform: none; }
html[data-theme="ember"] .item.high { border-left-color: var(--em-bad); } html[data-theme="ember"] .item.medium { border-left-color: var(--em-warn); } html[data-theme="ember"] .item.low { border-left-color: var(--em-primary); }
html[data-theme="ember"] .item p, html[data-theme="ember"] .muted { color: var(--em-muted); opacity: 1; }
html[data-theme="ember"] .err { color: #fb7185; }
html[data-theme="ember"] .tile-body h4, html[data-theme="ember"] .ask-label { color: var(--em-muted); opacity: 1; letter-spacing: .06em; }
html[data-theme="ember"] pre.long, html[data-theme="ember"] .sys-card, html[data-theme="ember"] .creds, html[data-theme="ember"] .ask-quote { background: var(--em-card-2); border-color: var(--em-border); color: var(--em-fg); }
html[data-theme="ember"] .ask-quote { border-left-color: var(--em-primary); }
html[data-theme="ember"] .sys-spark { background: #101013; color: var(--em-primary); }
html[data-theme="ember"] .detail > div { border-bottom-color: var(--em-border); }
html[data-theme="ember"] .cal-ev.live { background: rgba(16, 185, 129, .14); border-left-color: var(--em-ok); }
html[data-theme="ember"] .cal-day.today h4 { color: #7b93ff; }
html[data-theme="ember"] .creds-ok { color: var(--em-ok); }
html[data-theme="ember"] .status.on { background: var(--em-ok); color: var(--em-ok); } html[data-theme="ember"] .status.off { background: var(--em-bad); color: var(--em-bad); }

/* ---- champs et boutons (sombres) ---- */
html[data-theme="ember"] :where(input, select, textarea):where(:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"])) {
  background: #101013 !important; color: var(--em-fg) !important; border: 1px solid var(--em-border) !important; border-radius: 8px !important; box-shadow: none;
}
html[data-theme="ember"] :is(input, select, textarea):focus { border-color: var(--em-primary) !important; box-shadow: 0 0 0 2px rgba(245, 184, 0, .3) !important; }
html[data-theme="ember"] ::placeholder { color: #6d6d76 !important; }
html[data-theme="ember"] :where(button:not(.tile-close):not(.tile-btn):not(.pal-sw):not(.pal-x):not(.row-name):not(.row-btn):not(.add-bubble)) {
  background: var(--em-card-2) !important; color: var(--em-fg) !important; border: 1px solid var(--em-border) !important; border-radius: 8px !important; box-shadow: none; transform: none;
}
html[data-theme="ember"] :where(button:not(.tile-close):not(.tile-btn):not(.pal-sw):not(.pal-x):not(.row-name):not(.row-btn):not(.add-bubble)):hover:not(:disabled) { background: #2a2a30 !important; border-color: var(--em-border-2) !important; }
html[data-theme="ember"] :is(.primary, .llmp-save, .creds button[type="submit"], .add-panel form button, .cal-seg button.on, .sys-sort.on, .sys-view button.on, .bgp button.on, .vault-lock .primary, .ask .primary) {
  background: var(--em-primary) !important; color: var(--em-primary-fg) !important; border-color: var(--em-primary) !important;
}
html[data-theme="ember"] button:disabled { opacity: .45; }

/* ---- panneaux flottants, menu « + », nuancier ---- */
html[data-theme="ember"] :is(.add-panel, .pal-pop, .spal, .unlock-box, .bgp, .llmp) {
  background: var(--em-card); color: var(--em-fg); border: 1px solid var(--em-border-2); border-radius: 12px; backdrop-filter: none; -webkit-backdrop-filter: none;
  box-shadow: 0 12px 40px rgba(0, 0, 0, .65); animation: none;
}
html[data-theme="ember"] .pal-bar { background: var(--em-card-2); color: var(--em-muted); border-radius: 12px 12px 0 0; }
html[data-theme="ember"] .pal-x { color: var(--em-muted); background: none !important; border: 0 !important; } html[data-theme="ember"] .pal-x:hover { color: #fb7185; }
html[data-theme="ember"] :is(.add-panel h3, .pal-label) { color: var(--em-muted); }
html[data-theme="ember"] :is(.add-item, .pal-reset) { background: var(--em-card-2); color: var(--em-fg); border-color: var(--em-border); }
html[data-theme="ember"] .add-item:hover { background: #2a2a30; }
html[data-theme="ember"] .row-name { background: var(--em-card-2); color: var(--em-fg); border: 1px solid var(--em-border); border-radius: 8px; }
html[data-theme="ember"] .row-name:hover { background: #2a2a30; border-color: var(--em-border-2); }
html[data-theme="ember"] .row-btn:hover:not(:disabled) { background: #2a2a30; color: var(--em-fg); border-color: var(--em-border-2); }
html[data-theme="ember"] .row-btn.plus:hover:not(:disabled) { background: rgba(16, 185, 129, .18); border-color: var(--em-ok); color: var(--em-ok); }
html[data-theme="ember"] .row-btn:not(.plus):hover:not(:disabled) { background: rgba(244, 63, 94, .18); border-color: var(--em-bad); color: var(--em-bad); }
html[data-theme="ember"] .row-btn { background: var(--em-card-2); color: var(--em-fg); border-color: var(--em-border); }
html[data-theme="ember"] .add-bubble { background: var(--em-primary); color: #fff; border: 0; backdrop-filter: none; box-shadow: 0 6px 20px rgba(245, 184, 0, .45); }
html[data-theme="ember"] .add-bubble:hover { background: #d99f00; transform: scale(1.06); }
html[data-theme="ember"] .llmp-choices label { background: var(--em-card-2); border-color: var(--em-border); }
html[data-theme="ember"] .llmp-choices label.on { background: #2b2410; box-shadow: 0 0 0 2px var(--em-primary); }
html[data-theme="ember"] .pal-sw { border-color: var(--em-border-2); }
html[data-theme="ember"] .bgp-preview { border-color: var(--em-border); opacity: .55; }

/* ---- ascenseurs ---- */
html[data-theme="ember"] ::-webkit-scrollbar-thumb { background: #3a3a42; background-clip: padding-box; }
html[data-theme="ember"] ::-webkit-scrollbar-thumb:hover { background: #55555f; background-clip: padding-box; }

/* Transparence (menu Thème) */
html[data-transp][data-theme="ember"] .tile { background: color-mix(in srgb, var(--em-card) calc(var(--to) * 1%), transparent); }
html[data-transp="on"][data-theme="ember"] .tile { backdrop-filter: blur(14px) saturate(1.3); -webkit-backdrop-filter: blur(14px) saturate(1.3); }

html[data-theme="ember"] .wk-head { background: var(--em-card); } html[data-theme="ember"] .wk-ev { background: color-mix(in srgb, #4c6ef5 35%, var(--em-card)); color: var(--em-fg); border-left-color: #5b7cff; }
html[data-theme="ember"] .wk-col, html[data-theme="ember"] .wk-allday { border-color: rgba(255, 255, 255, .1); } html[data-theme="ember"] .wk-col { background-image: linear-gradient(to bottom, rgba(255, 255, 255, .08) 1px, transparent 1px); }
html[data-theme="ember"] .cal-tip { background: #1b2230; color: #e6edf7; border-color: rgba(255, 255, 255, .12); }
/* ---- spécifique Braise : charbon, angles peu arrondis, filets fins, titres capitales espacées, accents ambre / orange / rouge ---- */
html[data-theme="ember"] body { background: radial-gradient(1000px 700px at 50% 0%, #1f242b 0%, transparent 70%), var(--em-bg) !important; }
html[data-theme="ember"] .tile { border-radius: 6px; background: linear-gradient(180deg, #20252c, var(--em-card)); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .06), 0 2px 4px rgba(0, 0, 0, .5), 0 14px 30px rgba(0, 0, 0, .55); }
html[data-theme="ember"] .tile:hover { box-shadow: inset 0 1px 0 rgba(255, 255, 255, .09), 0 3px 6px rgba(0, 0, 0, .55), 0 20px 40px rgba(0, 0, 0, .65); }
html[data-theme="ember"] .tile-head { border-radius: 6px 6px 0 0; padding: 10px 14px 9px; background: rgba(255, 255, 255, .025); }
html[data-theme="ember"] .tile-title { text-transform: uppercase; letter-spacing: .12em; font-size: .78em; font-weight: 600; }
html[data-theme="ember"] .tile-body { border-radius: 0 0 6px 6px; }
html[data-theme="ember"] .tile-resize { border-radius: 0 0 6px 0; }
html[data-theme="ember"] .tile-body h4 { color: var(--em-primary); opacity: 1; letter-spacing: .1em; }
html[data-theme="ember"] .item { border-left: 3px solid var(--em-primary); border-radius: 4px; }
html[data-theme="ember"] .status.on { color: var(--em-ok); } html[data-theme="ember"] .status.off { color: var(--em-bad); }
html[data-theme="ember"] .ext-link { color: var(--em-primary); }
html[data-theme="ember"] :is(.add-panel h3, .pal-label) { color: var(--em-primary); text-transform: uppercase; letter-spacing: .12em; font-size: .8em; }
html[data-theme="ember"] :is(.add-panel, .pal-pop, .spal, .unlock-box, .bgp, .llmp) { border-radius: 6px; }
html[data-theme="ember"] .add-bubble { background: linear-gradient(145deg, #ffcb2e, #ff7a1a); color: #1a1300; box-shadow: 0 6px 20px rgba(255, 122, 26, .4); }
html[data-theme="ember"] .add-bubble:hover { background: linear-gradient(145deg, #ffd84d, #ff8c3a); }
html[data-theme="ember"] :is(.vault-lock .primary, .mail button.primary) { background: var(--em-primary); color: #1a1300; }
html[data-theme="ember"] .ck.op { background: linear-gradient(145deg, #ffcb2e, #ff7a1a); color: #1a1300; border: 0; }
html[data-theme="ember"] .mail :is(button, input, select, textarea), html[data-theme="ember"] .mail-form :is(input, select), html[data-theme="ember"] .ck, html[data-theme="ember"] .cal button { background: var(--em-card-2); color: var(--em-fg); border: 1px solid var(--em-border-2); }
html[data-theme="ember"] .mail button.primary { background: var(--em-primary); color: #1a1300; border: 0; }
html[data-theme="ember"] .mail button.danger { color: #ff6a5e; }
html[data-theme="ember"] .mail-row.on, html[data-theme="ember"] .mail-folders button.on { background: rgba(245, 184, 0, .14); }
html[data-theme="ember"] .mail-row:hover { background: rgba(255, 255, 255, .05); }
html[data-theme="ember"] .mail-panes, html[data-theme="ember"] :is(.mail-folders, .mail-list) { border-color: var(--em-border); }
html[data-theme="ember"] .calc-screen { background: #0f1215; border: 1px solid var(--em-border); }
html[data-theme="ember"] ::selection { background: rgba(245, 184, 0, .3); }

/* ---- survol : contour de braise tournant (dégradé conique animé, masqué pour ne laisser qu'un anneau de 2 px) ----
   Désactivé en mode économique (règle globale `data-eco` : ::before masqué, animations coupées). */
@property --em-angle { syntax: "<angle>"; initial-value: 0deg; inherits: false; }
@keyframes em-spin { to { --em-angle: 360deg; } }
html[data-theme="ember"] .tile::before {
  display: block; content: ""; position: absolute; inset: -1px; border-radius: inherit; padding: 2px; pointer-events: none; z-index: 5;
  background: conic-gradient(from var(--em-angle), transparent 0deg, #7a1d0c 40deg, #e5382d 90deg, #ff7a1a 140deg, #ffcb2e 175deg, #ff7a1a 210deg, #e5382d 250deg, #7a1d0c 300deg, transparent 340deg);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
  opacity: 0; transition: opacity .25s ease;
}
html[data-theme="ember"] .tile:hover::before { opacity: 1; animation: em-spin 2.6s linear infinite; }
html[data-theme="ember"] .tile:hover { box-shadow: inset 0 1px 0 rgba(255, 255, 255, .09), 0 0 22px rgba(255, 110, 20, .28), 0 20px 40px rgba(0, 0, 0, .65); }

/* ---- actualisation : lever de soleil. Une lueur orange monte du bas de la tuile, culmine, puis s'efface :
   la tuile retrouve sa couleur d'origine. Joué une fois par actualisation (composant .tile-sun rendu par Tile.jsx). ---- */
html[data-theme="ember"] .tile-sun {
  /* cadre FIXE qui découpe aux bords de la tuile (coins arrondis compris) ; seul le dégradé intérieur bouge */
  display: block; position: absolute; inset: 0; border-radius: inherit; overflow: hidden; pointer-events: none; z-index: 4; clip-path: inset(0 round var(--tile-r, 6px));
}
html[data-theme="ember"] .tile-sun::after {
  content: ""; position: absolute; inset: 0; opacity: 0; transform-origin: 50% 100%;
  background:
    radial-gradient(110% 75% at 50% 118%, #fff3b0 0%, #ffcb2e 14%, #ff7a1a 36%, #e5382d 58%, rgba(122, 29, 12, .55) 76%, transparent 92%),
    linear-gradient(0deg, rgba(255, 110, 20, .45), rgba(229, 56, 45, .12) 60%, transparent);
  animation: em-sunrise 3s cubic-bezier(.35, .1, .3, 1) 1 both;
}
@keyframes em-sunrise { /* monte du bas, culmine, puis S'ÉTEINT SUR PLACE : la base reste fixe (aucun remontée à la disparition) */
  0%   { opacity: 0;   transform: translateY(70%) scale(1); }
  45%  { opacity: .82; transform: translateY(0)   scale(1.05); }
  62%  { opacity: .7;  transform: translateY(0)   scale(1.05); }
  100% { opacity: 0;   transform: translateY(0)   scale(1.05); }
}

/* ---- mode économique : les deux effets de Braise restent actifs. Ils sont événementiels et brefs (survol d'une tuile,
   3 s après une actualisation) : coût négligeable. Les règles globales `data-eco` (animations/::before coupés, !important)
   sont surpassées ici par spécificité ; tout le reste du mode économique (flou, filtres, reflets, transitions) reste coupé. ---- */
html[data-theme="ember"][data-eco="on"] .tile::before { display: block !important; }
html[data-theme="ember"][data-eco="on"] .tile:hover::before { opacity: 1; animation: em-spin 2.6s linear infinite !important; }
html[data-theme="ember"][data-eco="on"] .tile-sun { display: block; }
html[data-theme="ember"][data-eco="on"] .tile-sun::after { animation: em-sunrise 3s cubic-bezier(.35, .1, .3, 1) 1 both !important; }

/* Palette des graphiques (DataChart) */
html[data-theme="ember"] { --dc-1: #f5b800; --dc-2: #ff7a1a; --dc-3: #e5382d; --dc-4: #2fbf9b; --dc-5: #ffd24d; --dc-6: #c2410c; --dc-7: #8d95a1; --dc-8: #fb7185; --dc-gap: var(--em-card); }

/* Menu latéral */
html[data-theme="ember"] { --sb-bg: var(--em-card); --sb-fg: var(--em-fg); --sb-muted: var(--em-muted); --sb-hover: var(--em-card-2); --sb-accent: var(--em-primary); --sb-line: var(--em-border); }

/* ---- menu « + » en mode fusion : fenêtre braise, contour qui s'illumine (rouge → orange → jaune) et rayonne ---- */
@keyframes sbf-ember {
  0%   { --sbf-lc: #c2301f; --sbf-gc: rgba(229, 56, 45, .45); --sbf-gr: 4px; }
  50%  { --sbf-lc: #ff7a1a; --sbf-gc: rgba(255, 122, 26, .75); --sbf-gr: 9px; }
  100% { --sbf-lc: #ffcb2e; --sbf-gc: rgba(255, 203, 46, .8); --sbf-gr: 12px; }
}
html[data-theme="ember"] { --sbf-fill: var(--em-card); }
html[data-theme="ember"] .sbf { animation: sbf-ember 2.8s ease-in-out infinite alternate; }
html[data-theme="ember"] .sbf .sbf-title b { background: linear-gradient(145deg, #ffcb2e, #ff7a1a); color: #1a1300; }

html[data-theme="ember"] :is(.spal, .unlock-box) { --tile-fg: var(--em-fg); }

```

<!-- FILE: frontend/src/theme-lightning.css sha256=9abdd9f5bf8fab126cf46b0870409fab472c8305ca2e42d91376dc0b7c1a8951 -->
```css
/* ================= Thème « Lightning » : d'après un tableau de bord « Project Management » (Pinterest) =================
   Fond dégradé vert -> bleu profond, gros panneaux très arrondis dégradés blanc -> bleu glacier, ombres portées marquées,
   menus en bleu nuit (comme la barre latérale) avec surbrillance cyan, accents turquoise / bleu électrique / orange.
   Actif quand <html data-theme="lightning">. Chargé après style.css et theme-zenith.css. */
html[data-theme="lightning"] {
  --lt-ink: #0e2748; --lt-muted: #5d7894; --lt-navy: #0a2447; --lt-navy-2: #0c3560; --lt-cyan: #5eead4; --lt-teal: #00c2a8; --lt-blue: #1e7bff; --lt-orange: #e8591a;
  --lt-card-1: #ffffff; --lt-card-2: #d3e8ee; --lt-line: rgba(14, 39, 72, .10); --lt-ok: #12a67f; --lt-bad: #e5484d;
  --lt-grad: linear-gradient(135deg, #00c2a8, #1e7bff);
  --lt-shadow: 0 2px 4px rgba(0, 20, 50, .25), 0 14px 30px rgba(0, 20, 50, .32);
  --accent: var(--lt-blue); --lc: var(--lt-teal); --lc2: var(--lt-blue); color-scheme: light;
}
html[data-theme="lightning"] body {
  background: radial-gradient(900px 600px at -5% -10%, #49b36c 0%, transparent 60%), linear-gradient(135deg, #2f9f6b 0%, #0a6f7d 32%, #0a4a8a 66%, #0a2b6c 100%) fixed !important;
  color: var(--lt-ink); font-family: "Inter Variable", Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}

/* ---- panneaux ---- */
html[data-theme="lightning"] .tile {
  color: var(--tile-fg, var(--lt-ink)); border: 1px solid rgba(255, 255, 255, .65); border-radius: 30px; backdrop-filter: none; -webkit-backdrop-filter: none; animation: none;
  box-shadow: var(--lt-shadow), inset 0 1px 0 #fff; transition: box-shadow .18s, transform .18s;
}
html[data-theme="lightning"][data-transp] .tile, html[data-theme="lightning"][data-eco="on"][data-transp] .tile {
  background: linear-gradient(150deg,
    color-mix(in srgb, color-mix(in srgb, var(--tile-bg, #fff) 14%, var(--lt-card-1)) calc(var(--to) * 1%), transparent),
    color-mix(in srgb, color-mix(in srgb, var(--tile-bg, #fff) 26%, var(--lt-card-2)) calc(var(--to) * .92%), transparent)) !important;
}
html[data-theme="lightning"][data-transp="on"] .tile { backdrop-filter: blur(10px) saturate(1.15); -webkit-backdrop-filter: blur(10px) saturate(1.15); }
html[data-theme="lightning"] .tile::before { display: none; }
html[data-theme="lightning"] .tile:hover { transform: translateY(-3px); box-shadow: 0 4px 8px rgba(0, 20, 50, .28), 0 24px 46px rgba(0, 20, 50, .40), inset 0 1px 0 #fff; }
html[data-theme="lightning"] .tile-head { background: transparent; border-bottom: 0; border-radius: 30px 30px 0 0; padding: 18px 24px 6px; }
html[data-theme="lightning"] .tile-title { font-weight: 700; letter-spacing: -.01em; font-size: 1.05em; color: var(--lt-ink); }
html[data-theme="lightning"] .tile-body, html[data-theme="lightning"] .tile-body:has(.web) { border-radius: 0 0 30px 30px; }
html[data-theme="lightning"] .tile-body { padding-left: 24px; padding-right: 24px; }
html[data-theme="lightning"] .tile-body:has(:is(.web, .mail, .note, .calc, .term-wrap)) { padding-left: 0; padding-right: 0; }
html[data-theme="lightning"] .tile-resize { border-radius: 0 0 30px 0; }
html[data-theme="lightning"] .tile-close, html[data-theme="lightning"] .tile-btn { color: var(--lt-muted); }
html[data-theme="lightning"] .tile-close:hover, html[data-theme="lightning"] .tile-btn:hover { background: var(--lt-bad); color: #fff; }
html[data-theme="lightning"] .tile-title-input { border-color: var(--lt-blue); box-shadow: 0 0 0 3px rgba(30, 123, 255, .22); }
html[data-theme="lightning"] .tile-body h4 { color: var(--lt-muted); opacity: 1; }

/* ---- blocs, listes ---- */
html[data-theme="lightning"] .item { border-radius: 16px; background: rgba(255, 255, 255, .78); border: 1px solid var(--lt-line); border-left: 4px solid var(--lt-teal); box-shadow: 0 2px 6px rgba(0, 40, 70, .08); }
html[data-theme="lightning"] .item.clickable:hover { background: #fff; box-shadow: 0 6px 16px rgba(0, 40, 70, .16); }
html[data-theme="lightning"] :is(.sys-card, pre.long, .creds, .ask-quote) { border-radius: 16px; border-color: var(--lt-line); background: rgba(255, 255, 255, .7); }
html[data-theme="lightning"] .ask-quote { border-left-color: var(--lt-blue); }
html[data-theme="lightning"] .ext-link { color: var(--lt-blue); }
html[data-theme="lightning"] .status.on { color: var(--lt-ok); } html[data-theme="lightning"] .status.off { color: var(--lt-bad); }
html[data-theme="lightning"] ::selection { background: rgba(30, 123, 255, .28); }
html[data-theme="lightning"] :is(button, input, select, textarea) { border-radius: 12px; }
html[data-theme="lightning"] :is(.vault-lock, .vault-bar, .secret, .mail, .mail-form) :is(input, select, textarea) { background: rgba(255, 255, 255, .85); border: 1px solid rgba(14, 39, 72, .18); }
html[data-theme="lightning"] :is(.vault-lock, .vault-bar, .secret, .mail) input:focus, html[data-theme="lightning"] :is(.mail, .secret) :is(select, textarea):focus { box-shadow: 0 0 0 3px rgba(30, 123, 255, .25); border-color: var(--lt-blue); background: #fff; }
html[data-theme="lightning"] :is(.vault-lock, .vault-bar, .secret, .mail, .cal) button, html[data-theme="lightning"] .ck { background: linear-gradient(180deg, #fff, #e3f0f4); border: 1px solid rgba(14, 39, 72, .14); color: var(--lt-ink); box-shadow: 0 1px 3px rgba(0, 40, 70, .12); }
html[data-theme="lightning"] :is(.vault-lock, .vault-bar, .secret, .mail, .cal) button:hover:not(:disabled), html[data-theme="lightning"] .ck:hover { background: #fff; box-shadow: 0 4px 10px rgba(0, 40, 70, .18); }
html[data-theme="lightning"] :is(.vault-lock .primary, .mail button.primary, .ck.op) { background: var(--lt-grad); color: #fff; border: 0; }
html[data-theme="lightning"] .calc-screen { background: linear-gradient(145deg, var(--lt-navy), var(--lt-navy-2)); color: #fff; border-radius: 18px; }
html[data-theme="lightning"] .mail-row.on, html[data-theme="lightning"] .mail-folders button.on { background: rgba(30, 123, 255, .14); }
html[data-theme="lightning"] .mail-row:hover { background: rgba(255, 255, 255, .6); }
html[data-theme="lightning"] .mail-panes, html[data-theme="lightning"] :is(.mail-folders, .mail-list) { border-color: var(--lt-line); }

/* ---- menu « + », nuancier, panneaux : bleu nuit façon barre latérale, surbrillance cyan ---- */
html[data-theme="lightning"] :is(.add-panel, .pal-pop, .spal, .unlock-box, .bgp, .llmp) {
  background: linear-gradient(170deg, var(--lt-navy-2), var(--lt-navy)); color: #eaf6ff; border: 1px solid rgba(94, 234, 212, .25); border-radius: 30px;
  backdrop-filter: none; -webkit-backdrop-filter: none; box-shadow: 0 24px 60px rgba(0, 10, 30, .55); animation: none;
}
html[data-theme="lightning"] .pal-bar { background: rgba(255, 255, 255, .06); color: var(--lt-cyan); border-radius: 30px 30px 0 0; }
html[data-theme="lightning"] :is(.add-panel h3, .pal-label) { color: var(--lt-cyan); opacity: 1; }
html[data-theme="lightning"] :is(.add-panel, .pal-pop, .spal, .unlock-box, .bgp, .llmp) :is(.muted, small, p) { color: #a9c4dc; }
html[data-theme="lightning"] :is(.add-item, .pal-reset, .row-name, .row-btn) { background: rgba(255, 255, 255, .07); color: #eaf6ff; border: 1px solid rgba(255, 255, 255, .10); }
html[data-theme="lightning"] :is(.add-item, .row-name):hover { background: rgba(94, 234, 212, .18); border-color: rgba(94, 234, 212, .5); }
html[data-theme="lightning"] .row-btn.plus:hover:not(:disabled) { background: rgba(94, 234, 212, .3); border-color: var(--lt-cyan); color: #fff; }
html[data-theme="lightning"] .row-btn:not(.plus):hover:not(:disabled) { background: rgba(229, 72, 77, .35); border-color: var(--lt-bad); color: #fff; }
html[data-theme="lightning"] .add-panel :is(input, select), html[data-theme="lightning"] :is(.bgp, .llmp, .pal-pop) :is(input, select, textarea) { background: rgba(255, 255, 255, .09); color: #eaf6ff; border: 1px solid rgba(255, 255, 255, .18); }
html[data-theme="lightning"] .add-panel select option { color: #0e2748; }
html[data-theme="lightning"] .add-panel :is(input, select):focus { background: rgba(255, 255, 255, .16); box-shadow: 0 0 0 2px rgba(94, 234, 212, .4); }
html[data-theme="lightning"] .add-bubble { background: var(--lt-grad); color: #fff; border: 0; box-shadow: 0 10px 28px rgba(0, 20, 60, .5), inset 0 1px 0 rgba(255, 255, 255, .4); }
html[data-theme="lightning"] .add-bubble:hover { background: linear-gradient(135deg, #00d6ba, #3b8bff); transform: scale(1.07); }
html[data-theme="lightning"] .llmp-choices label { background: rgba(255, 255, 255, .06); border-color: rgba(255, 255, 255, .12); }
html[data-theme="lightning"] .llmp-choices label.on { background: rgba(94, 234, 212, .16); box-shadow: 0 0 0 2px var(--lt-cyan); }
html[data-theme="lightning"] ::-webkit-scrollbar-thumb { background: rgba(14, 39, 72, .28); background-clip: padding-box; }
html[data-theme="lightning"] ::-webkit-scrollbar-thumb:hover { background: rgba(14, 39, 72, .5); background-clip: padding-box; }
html[data-eco="on"][data-theme="lightning"] :is(.bgp, .add-panel, .pal-pop, .spal, .unlock-box, .llmp) { background: var(--lt-navy) !important; }

/* Palette des graphiques (DataChart) */
html[data-theme="lightning"] { --dc-1: #00c2a8; --dc-2: #1e7bff; --dc-3: #e8591a; --dc-4: #0a2447; --dc-5: #5eead4; --dc-6: #12a67f; --dc-7: #7aa7ff; --dc-8: #e5484d; --dc-gap: var(--lt-card-1); }

/* Menu latéral */
html[data-theme="lightning"] { --sb-bg: linear-gradient(180deg, #0a2447, #0c3560); --sb-fg: #eaf6fb; --sb-muted: #9fc3d6; --sb-hover: rgba(255, 255, 255, .1); --sb-accent: var(--lt-cyan); --sb-line: rgba(255, 255, 255, .12); }

/* ---- menu « + » en mode fusion : bleu nuit, contour cyan légèrement lumineux ---- */
html[data-theme="lightning"] { --sbf-fill: #0b2d55; }
html[data-theme="lightning"] .sbf { --sbf-lc: rgba(94, 234, 212, .55); --sbf-gc: rgba(94, 234, 212, .35); --sbf-gr: 6px; }

html[data-theme="lightning"] :is(.spal, .unlock-box) { --tile-fg: #eaf6ff; }

```

<!-- FILE: frontend/src/theme-mint.css sha256=0cd91137636c1da77e8d030f70bda20a8412fd03b0760de927c74ef98abbdb0d -->
```css
/* ================= Thème « Menthe » : d'après le modèle Genially « Dashboard basique » =================
   Fond menthe quadrillé de filets, panneaux clairs à angles droits, titres teal soulignés, accents indigo + teal,
   bouton « + » rond indigo. Actif quand <html data-theme="mint">. Chargé après style.css. */
html[data-theme="mint"] {
  --mt-bg: #b7e4e1; --mt-line: rgba(26, 154, 142, .22); --mt-card: #f3fbfa; --mt-head: #dcefee; --mt-card-2: #e4f3f2; --mt-border: #bfe0dd; --mt-border-2: #8fcac5;
  --mt-fg: #2b2a66; --mt-muted: #5f7f86; --mt-teal: #1a9a8e; --mt-indigo: #3e3b7c; --mt-ok: #1a9a8e; --mt-bad: #d6455d;
  --accent: var(--mt-teal); --lc: var(--mt-teal); --lc2: var(--mt-indigo); color-scheme: light;
}
html[data-theme="mint"] body {
  background-color: var(--mt-bg) !important;
  background-image: repeating-linear-gradient(0deg, transparent 0 179px, var(--mt-line) 179px 181px), repeating-linear-gradient(90deg, transparent 0 239px, var(--mt-line) 239px 241px) !important;
  color: var(--mt-fg); font-family: "DM Sans", "Inter Variable", Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}

/* ---- panneaux ---- */
html[data-theme="mint"] .tile { color: var(--tile-fg, var(--mt-fg)); border: 0; border-radius: 2px; backdrop-filter: none; -webkit-backdrop-filter: none; animation: none; box-shadow: 0 2px 0 rgba(26, 154, 142, .25), 0 8px 18px rgba(26, 100, 100, .12); transition: box-shadow .15s, transform .15s; }
html[data-theme="mint"][data-transp] .tile, html[data-theme="mint"][data-eco="on"][data-transp] .tile {
  background: color-mix(in srgb, color-mix(in srgb, var(--tile-bg, #fff) 22%, var(--mt-card)) calc(var(--to) * 1%), transparent) !important;
}
html[data-theme="mint"][data-transp="on"] .tile { backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); }
html[data-theme="mint"] .tile::before { display: none; }
html[data-theme="mint"] .tile:hover { transform: translateY(-1px); box-shadow: 0 3px 0 rgba(26, 154, 142, .4), 0 14px 28px rgba(26, 100, 100, .18); }
/* en-tête : bandeau pâle, titre teal gras souligné d'un filet teal (comme « Write a title here ») */
html[data-theme="mint"] .tile-head { background: var(--mt-head) linear-gradient(var(--mt-teal), var(--mt-teal)) 16px 100% / calc(100% - 32px) 2px no-repeat; border-bottom: 0; border-radius: 2px 2px 0 0; padding: 12px 16px 12px; }
html[data-theme="mint"] .tile-title { font-weight: 700; color: var(--mt-teal); letter-spacing: -.01em; font-size: 1.05em; }
html[data-theme="mint"] .tile-body, html[data-theme="mint"] .tile-body:has(.web) { border-radius: 0 0 2px 2px; }
html[data-theme="mint"] .tile-resize { border-radius: 0; }
html[data-theme="mint"] .tile-close, html[data-theme="mint"] .tile-btn { color: var(--mt-indigo); }
html[data-theme="mint"] .tile-close:hover, html[data-theme="mint"] .tile-btn:hover { background: var(--mt-indigo); color: #fff; }
html[data-theme="mint"] .tile-title-input { border-color: var(--mt-teal); box-shadow: 0 0 0 3px rgba(26, 154, 142, .22); }
html[data-theme="mint"] .tile-body h4 { color: var(--mt-teal); opacity: 1; }

/* ---- blocs, listes ---- */
html[data-theme="mint"] .item { border-radius: 2px; background: #fff; border: 0; border-left: 4px solid var(--mt-teal); box-shadow: none; }
html[data-theme="mint"] .item.clickable:hover { background: var(--mt-card-2); }
html[data-theme="mint"] :is(.sys-card, pre.long, .creds, .ask-quote) { border-radius: 2px; border-color: var(--mt-border); background: #fff; }
html[data-theme="mint"] .ask-quote { border-left-color: var(--mt-indigo); }
html[data-theme="mint"] .ext-link { color: var(--mt-indigo); }
html[data-theme="mint"] .status.on { color: var(--mt-ok); } html[data-theme="mint"] .status.off { color: var(--mt-bad); }
html[data-theme="mint"] ::selection { background: rgba(26, 154, 142, .3); }
html[data-theme="mint"] :is(button, input, select, textarea) { border-radius: 2px; }
html[data-theme="mint"] :is(.vault-lock, .vault-bar, .secret, .add-panel, .mail, .mail-form) :is(input, select, textarea) { background: #fff; border: 1px solid var(--mt-border-2); }
html[data-theme="mint"] :is(.vault-lock, .vault-bar, .secret, .add-panel, .mail) input:focus, html[data-theme="mint"] :is(.mail, .secret) :is(select, textarea):focus { box-shadow: 0 0 0 3px rgba(26, 154, 142, .25); border-color: var(--mt-teal); background: #fff; }
html[data-theme="mint"] :is(.vault-lock, .vault-bar, .secret, .mail, .cal) button, html[data-theme="mint"] .ck { background: #fff; border: 1px solid var(--mt-border-2); color: var(--mt-fg); }
html[data-theme="mint"] :is(.vault-lock, .vault-bar, .secret, .mail, .cal) button:hover:not(:disabled), html[data-theme="mint"] .ck:hover { background: var(--mt-card-2); }
html[data-theme="mint"] :is(.vault-lock .primary, .mail button.primary) { background: var(--mt-indigo); color: #fff; border: 0; }
html[data-theme="mint"] .ck.op { background: var(--mt-teal); color: #fff; border: 0; }
html[data-theme="mint"] .calc-screen { background: var(--mt-indigo); color: #fff; border-radius: 2px; }
html[data-theme="mint"] .mail-row.on, html[data-theme="mint"] .mail-folders button.on { background: rgba(26, 154, 142, .18); }
html[data-theme="mint"] .mail-row:hover { background: var(--mt-card-2); }

/* ---- panneaux flottants, menu « + », nuancier ---- */
html[data-theme="mint"] :is(.add-panel, .pal-pop, .spal, .unlock-box, .bgp, .llmp) { background: var(--mt-card); color: var(--mt-fg); border: 0; border-top: 4px solid var(--mt-teal); border-radius: 2px; backdrop-filter: none; -webkit-backdrop-filter: none; box-shadow: 0 16px 40px rgba(26, 100, 100, .28); animation: none; }
html[data-theme="mint"] .pal-bar { background: var(--mt-head); color: var(--mt-teal); border-radius: 0; }
html[data-theme="mint"] :is(.add-panel h3, .pal-label) { color: var(--mt-teal); border-bottom: 2px solid var(--mt-teal); padding-bottom: 3px; opacity: 1; }
html[data-theme="mint"] :is(.add-item, .pal-reset, .row-name, .row-btn) { background: #fff; color: var(--mt-fg); border: 1px solid var(--mt-border); }
html[data-theme="mint"] :is(.add-item, .row-name):hover { background: var(--mt-card-2); border-color: var(--mt-border-2); }
html[data-theme="mint"] .row-btn.plus:hover:not(:disabled) { background: var(--mt-teal); border-color: var(--mt-teal); color: #fff; }
html[data-theme="mint"] .row-btn:not(.plus):hover:not(:disabled) { background: var(--mt-bad); border-color: var(--mt-bad); color: #fff; }
html[data-theme="mint"] .add-bubble { background: var(--mt-indigo); color: #fff; border: 0; box-shadow: 0 8px 20px rgba(62, 59, 124, .45); }
html[data-theme="mint"] .add-bubble:hover { background: #2f2c66; transform: scale(1.06); }
html[data-theme="mint"] .llmp-choices label { background: #fff; border-color: var(--mt-border); }
html[data-theme="mint"] .llmp-choices label.on { background: var(--mt-card-2); box-shadow: 0 0 0 2px var(--mt-teal); }
html[data-theme="mint"] ::-webkit-scrollbar-thumb { background: #8fcac5; background-clip: padding-box; }
html[data-theme="mint"] ::-webkit-scrollbar-thumb:hover { background: var(--mt-teal); background-clip: padding-box; }
html[data-eco="on"][data-theme="mint"] :is(.bgp, .add-panel, .pal-pop, .spal, .unlock-box) { background: var(--mt-card) !important; }

/* Palette des graphiques (DataChart) */
html[data-theme="mint"] { --dc-1: #1a9a8e; --dc-2: #3e3b7c; --dc-3: #f0a24a; --dc-4: #d6455d; --dc-5: #6b66c9; --dc-6: #57c7bd; --dc-7: #e3b93c; --dc-8: #9a7bd0; --dc-gap: var(--mt-card); }

/* Menu latéral */
html[data-theme="mint"] { --sb-bg: var(--mt-card); --sb-fg: var(--mt-indigo); --sb-muted: var(--mt-muted); --sb-hover: var(--mt-head); --sb-accent: var(--mt-teal); --sb-line: var(--mt-border); }

/* ---- menu « + » en mode fusion ---- */
html[data-theme="mint"] { --sbf-fill: var(--mt-card); }
html[data-theme="mint"] .sbf { --sbf-lc: var(--mt-border-2); }

html[data-theme="mint"] :is(.spal, .unlock-box) { --tile-fg: var(--mt-fg); }

```

<!-- FILE: frontend/src/theme-zenith.css sha256=173da584baf416204a9340394515dc0698dfd3673f2768351ce743381f94218f -->
```css
/* ================= Thème « Zenith » : sombre, plat, cartes unies à bordure fine (esprit shadcn / tableaux de bord pro) =================
   Actif quand <html data-theme="zenith">. Chargé après style.css : surcharge le thème « Liquid Glass ».
   Palette : fond quasi noir, cartes gris foncé, bordures fines, texte clair ; accents bleu / émeraude / ambre / violet / rose.
   La couleur « Fond » choisie dans le nuancier d'une tuile devient son filet d'accent supérieur ; le texte reste clair. */
html[data-theme="zenith"] {
  --zn-bg: #0a0a0b; --zn-card: #17171a; --zn-card-2: #1e1e22; --zn-border: #2c2c31; --zn-border-2: #3a3a41;
  --zn-fg: #f4f4f5; --zn-muted: #9a9aa3; --zn-primary: #4361ee; --zn-primary-fg: #fff;
  --zn-ok: #10b981; --zn-warn: #f59e0b; --zn-bad: #f43f5e; --zn-violet: #a855f7;
  --lc: var(--zn-primary); --lc2: var(--zn-violet);
  color-scheme: dark;
}
html[data-theme="zenith"] body { background: var(--zn-bg) !important; color: var(--zn-fg); font-family: "Geist", Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }

/* ---- cartes ---- */
html[data-theme="zenith"] .tile {
  background: var(--zn-card); color: var(--zn-fg); border: 1px solid var(--zn-border); border-radius: 12px;
  backdrop-filter: none; -webkit-backdrop-filter: none; animation: none;
  box-shadow: inset 0 3px 0 var(--tile-bg, transparent), 0 1px 2px rgba(0, 0, 0, .5); transition: border-color .15s, box-shadow .15s;
}
html[data-theme="zenith"] .tile::before { display: none; }
html[data-theme="zenith"] .tile:hover { transform: none; border-color: var(--zn-border-2); box-shadow: inset 0 3px 0 var(--tile-bg, transparent), 0 6px 20px rgba(0, 0, 0, .55); }
html[data-theme="zenith"] .tile-head { background: transparent; border-bottom: 1px solid var(--zn-border); border-radius: 12px 12px 0 0; padding: 12px 16px 10px; }
html[data-theme="zenith"] .tile-title { font-weight: 600; letter-spacing: .01em; color: var(--zn-fg); }
html[data-theme="zenith"] .tile-body { border-radius: 0 0 12px 12px; }
html[data-theme="zenith"] .tile-zoom { color: var(--zn-muted); }
html[data-theme="zenith"] .tile-resize { background: linear-gradient(135deg, transparent 52%, var(--zn-border-2) 52%); border-radius: 0 0 12px 0; opacity: 1; }
html[data-theme="zenith"] .tile-close, html[data-theme="zenith"] .tile-btn { color: var(--zn-muted); opacity: 1; }
html[data-theme="zenith"] .tile-close:hover, html[data-theme="zenith"] .tile-btn:hover { background: var(--zn-card-2); color: var(--zn-fg); }
html[data-theme="zenith"] .tile-title-input { background: var(--zn-card-2); color: var(--zn-fg); border-color: var(--zn-primary); box-shadow: 0 0 0 2px rgba(67, 97, 238, .3); }

/* ---- listes, blocs ---- */
html[data-theme="zenith"] .item { background: var(--zn-card-2); border: 1px solid var(--zn-border); border-left-width: 3px; border-radius: 10px; box-shadow: none; }
html[data-theme="zenith"] .item.clickable:hover { background: #26262b; transform: none; }
html[data-theme="zenith"] .item.high { border-left-color: var(--zn-bad); } html[data-theme="zenith"] .item.medium { border-left-color: var(--zn-warn); } html[data-theme="zenith"] .item.low { border-left-color: var(--zn-primary); }
html[data-theme="zenith"] .item p, html[data-theme="zenith"] .muted { color: var(--zn-muted); opacity: 1; }
html[data-theme="zenith"] .err { color: #fb7185; }
html[data-theme="zenith"] .tile-body h4, html[data-theme="zenith"] .ask-label { color: var(--zn-muted); opacity: 1; letter-spacing: .06em; }
html[data-theme="zenith"] pre.long, html[data-theme="zenith"] .sys-card, html[data-theme="zenith"] .creds, html[data-theme="zenith"] .ask-quote { background: var(--zn-card-2); border-color: var(--zn-border); color: var(--zn-fg); }
html[data-theme="zenith"] .ask-quote { border-left-color: var(--zn-primary); }
html[data-theme="zenith"] .sys-spark { background: #101013; color: var(--zn-primary); }
html[data-theme="zenith"] .detail > div { border-bottom-color: var(--zn-border); }
html[data-theme="zenith"] .cal-ev.live { background: rgba(16, 185, 129, .14); border-left-color: var(--zn-ok); }
html[data-theme="zenith"] .cal-day.today h4 { color: #7b93ff; }
html[data-theme="zenith"] .creds-ok { color: var(--zn-ok); }
html[data-theme="zenith"] .status.on { background: var(--zn-ok); color: var(--zn-ok); } html[data-theme="zenith"] .status.off { background: var(--zn-bad); color: var(--zn-bad); }

/* ---- champs et boutons (sombres) ---- */
html[data-theme="zenith"] :where(input, select, textarea):where(:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"])) {
  background: #101013 !important; color: var(--zn-fg) !important; border: 1px solid var(--zn-border) !important; border-radius: 8px !important; box-shadow: none;
}
html[data-theme="zenith"] :is(input, select, textarea):focus { border-color: var(--zn-primary) !important; box-shadow: 0 0 0 2px rgba(67, 97, 238, .3) !important; }
html[data-theme="zenith"] ::placeholder { color: #6d6d76 !important; }
html[data-theme="zenith"] :where(button:not(.tile-close):not(.tile-btn):not(.pal-sw):not(.pal-x):not(.row-name):not(.row-btn):not(.add-bubble)) {
  background: var(--zn-card-2) !important; color: var(--zn-fg) !important; border: 1px solid var(--zn-border) !important; border-radius: 8px !important; box-shadow: none; transform: none;
}
html[data-theme="zenith"] :where(button:not(.tile-close):not(.tile-btn):not(.pal-sw):not(.pal-x):not(.row-name):not(.row-btn):not(.add-bubble)):hover:not(:disabled) { background: #2a2a30 !important; border-color: var(--zn-border-2) !important; }
html[data-theme="zenith"] :is(.primary, .llmp-save, .creds button[type="submit"], .add-panel form button, .cal-seg button.on, .sys-sort.on, .sys-view button.on, .bgp button.on, .vault-lock .primary, .ask .primary) {
  background: var(--zn-primary) !important; color: var(--zn-primary-fg) !important; border-color: var(--zn-primary) !important;
}
html[data-theme="zenith"] button:disabled { opacity: .45; }

/* ---- panneaux flottants, menu « + », nuancier ---- */
html[data-theme="zenith"] :is(.add-panel, .pal-pop, .spal, .unlock-box, .bgp, .llmp) {
  background: var(--zn-card); color: var(--zn-fg); border: 1px solid var(--zn-border-2); border-radius: 12px; backdrop-filter: none; -webkit-backdrop-filter: none;
  box-shadow: 0 12px 40px rgba(0, 0, 0, .65); animation: none;
}
html[data-theme="zenith"] .pal-bar { background: var(--zn-card-2); color: var(--zn-muted); border-radius: 12px 12px 0 0; }
html[data-theme="zenith"] .pal-x { color: var(--zn-muted); background: none !important; border: 0 !important; } html[data-theme="zenith"] .pal-x:hover { color: #fb7185; }
html[data-theme="zenith"] :is(.add-panel h3, .pal-label) { color: var(--zn-muted); }
html[data-theme="zenith"] :is(.add-item, .pal-reset) { background: var(--zn-card-2); color: var(--zn-fg); border-color: var(--zn-border); }
html[data-theme="zenith"] .add-item:hover { background: #2a2a30; }
html[data-theme="zenith"] .row-name { background: var(--zn-card-2); color: var(--zn-fg); border: 1px solid var(--zn-border); border-radius: 8px; }
html[data-theme="zenith"] .row-name:hover { background: #2a2a30; border-color: var(--zn-border-2); }
html[data-theme="zenith"] .row-btn:hover:not(:disabled) { background: #2a2a30; color: var(--zn-fg); border-color: var(--zn-border-2); }
html[data-theme="zenith"] .row-btn.plus:hover:not(:disabled) { background: rgba(16, 185, 129, .18); border-color: var(--zn-ok); color: var(--zn-ok); }
html[data-theme="zenith"] .row-btn:not(.plus):hover:not(:disabled) { background: rgba(244, 63, 94, .18); border-color: var(--zn-bad); color: var(--zn-bad); }
html[data-theme="zenith"] .row-btn { background: var(--zn-card-2); color: var(--zn-fg); border-color: var(--zn-border); }
html[data-theme="zenith"] .add-bubble { background: var(--zn-primary); color: #fff; border: 0; backdrop-filter: none; box-shadow: 0 6px 20px rgba(67, 97, 238, .45); }
html[data-theme="zenith"] .add-bubble:hover { background: #3651d6; transform: scale(1.06); }
html[data-theme="zenith"] .llmp-choices label { background: var(--zn-card-2); border-color: var(--zn-border); }
html[data-theme="zenith"] .llmp-choices label.on { background: #20233a; box-shadow: 0 0 0 2px var(--zn-primary); }
html[data-theme="zenith"] .pal-sw { border-color: var(--zn-border-2); }
html[data-theme="zenith"] .bgp-preview { border-color: var(--zn-border); opacity: .55; }

/* ---- ascenseurs ---- */
html[data-theme="zenith"] ::-webkit-scrollbar-thumb { background: #3a3a42; background-clip: padding-box; }
html[data-theme="zenith"] ::-webkit-scrollbar-thumb:hover { background: #55555f; background-clip: padding-box; }

/* Transparence (menu Thème) */
html[data-transp][data-theme="zenith"] .tile { background: color-mix(in srgb, var(--zn-card) calc(var(--to) * 1%), transparent); }
html[data-transp="on"][data-theme="zenith"] .tile { backdrop-filter: blur(14px) saturate(1.3); -webkit-backdrop-filter: blur(14px) saturate(1.3); }

/* Palette des graphiques (DataChart) */
html[data-theme="zenith"] { --dc-1: #4c6ef5; --dc-2: #2fbf9b; --dc-3: #f5b800; --dc-4: #9775fa; --dc-5: #f06595; --dc-6: #22b8cf; --dc-7: #ff922b; --dc-8: #94d82d; --dc-gap: var(--zn-card); }

/* Menu latéral */
html[data-theme="zenith"] { --sb-bg: var(--zn-card); --sb-fg: var(--zn-fg); --sb-muted: var(--zn-muted); --sb-hover: var(--zn-card-2); --sb-accent: #6b86ff; --sb-line: var(--zn-border); }

/* ---- menu « + » en mode fusion ---- */
html[data-theme="zenith"] { --sbf-fill: var(--zn-card); }
html[data-theme="zenith"] .sbf { --sbf-lc: #3a4a8f; --sbf-gc: rgba(67, 97, 238, .35); --sbf-gr: 6px; }

/* fenêtres flottantes (Ctrl+K, coffre) : fond et texte du thème */
html[data-theme="zenith"] :is(.spal, .unlock-box) { --tile-fg: var(--zn-fg); }

```
