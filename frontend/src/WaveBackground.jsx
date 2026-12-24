import { useEffect, useRef } from "react";

// Ondulation d'arrière-plan façon PS3 (XMB) : rubans de soie en dégradé qui ondulent lentement, derrière les tuiles.
// Canvas plein écran, ~30 images/s, en pause quand la fenêtre est masquée ; coupée si le système demande moins d'animations.
// Deux fines lignes ondulantes en dégradé (le reste du décor reste calme) : trait lumineux + très fin ruban translucide dessous.
const RIBBONS = [
  { amp: 0.07, freq: 1.3, speed: 0.14, base: 0.66, thick: 0.020, phase: 0.0, a: 0.95, line: 2.6 },
  { amp: 0.05, freq: 2.1, speed: -0.11, base: 0.75, thick: 0.012, phase: 2.4, a: 0.75, line: 1.6 },
];

export default function WaveBackground({ theme }) {
  const ref = useRef();
  useEffect(() => {
    const cv = ref.current, ctx = cv.getContext("2d");
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const dark = theme === "zenith" || theme === "ember";
    let raf, last = 0, w = 0, h = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5); // plafonné : le fond ne doit pas coûter cher
      w = window.innerWidth; h = window.innerHeight;
      cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const draw = (ts) => {
      raf = requestAnimationFrame(draw);
      if (document.hidden || ts - last < 33) return;
      last = ts;
      const t = ts / 1000;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
      RIBBONS.forEach((r, i) => {
        const y = (x, off) => h * (r.base + off) + Math.sin((x / w) * Math.PI * 2 * r.freq + t * r.speed * 2 + r.phase) * h * r.amp
          + Math.sin((x / w) * Math.PI * 2 * r.freq * 0.55 - t * r.speed * 1.3 + r.phase * 2) * h * r.amp * 0.55;
        const lower = (x) => y(x, r.thick) + Math.sin((x / w) * 5 + t * 0.3 + i) * h * 0.02; // bord inférieur décalé : ruban « soie »

        ctx.beginPath();
        for (let x = 0; x <= w + 8; x += 8) ctx[x ? "lineTo" : "moveTo"](x, y(x, 0));
        for (let x = w + 8; x >= 0; x -= 8) ctx.lineTo(x, lower(x));
        ctx.closePath();

        // Dégradé horizontal (bleu, cyan, violet, rose) dont la teinte dérive lentement ; transparent aux deux bords.
        const h0 = (dark ? 200 : 165) + i * 55 + Math.sin(t * 0.07 + i) * 30; // clair : sarcelle -> bleu ; sombre : bleu -> violet
        const [sat, lig] = dark ? [92, 64] : [95, 72];
        const grad = (alphaMax) => {
          const gx = ctx.createLinearGradient(0, 0, w, 0);
          [[0, 0], [0.2, 0.7], [0.5, 1], [0.8, 0.7], [1, 0]].forEach(([p, f], j) => gx.addColorStop(p, `hsla(${h0 + j * 40}, ${sat}%, ${lig}%, ${alphaMax * f})`));
          return gx;
        };
        // 1) très fin ruban translucide
        ctx.fillStyle = grad(r.a * (dark ? 0.28 : 0.40));
        ctx.fill();
        // 2) trait lumineux sur l'arête supérieure, avec halo
        ctx.beginPath();
        for (let x = 0; x <= w + 8; x += 8) ctx[x ? "lineTo" : "moveTo"](x, y(x, 0));
        ctx.shadowColor = `hsla(${h0 + 50}, ${sat}%, ${lig}%, ${dark ? 0.9 : 0.8})`;
        ctx.shadowBlur = 16;
        ctx.strokeStyle = grad(r.a * (dark ? 0.85 : 0.95));
        ctx.lineWidth = r.line;
        ctx.lineCap = "round";
        ctx.stroke();
        ctx.shadowBlur = 0;
      });
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, [theme]);
  return <canvas ref={ref} className="waves" aria-hidden="true" />;
}
