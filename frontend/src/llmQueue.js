// File d'attente FIFO globale : une seule requête LLM (tuile MCP ou skill) à la fois, dans l'ordre d'arrivée.
// Démarrage, actualisation automatique, bouton ↻ et changement de moteur passent tous par ici : jamais de rafale sur le LLM.
let chain = Promise.resolve();
export const enqueueLlm = (job) => { chain = chain.then(job).catch(() => {}); return chain; };
