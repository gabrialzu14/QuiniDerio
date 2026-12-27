"use client";
import {useEffect, useRef, useState, type CSSProperties} from "react";
import CREST from "./neon-crest.json";

/* Fondo del Wrapped: el escudo del CD Derio en neón (el mismo trazado que la intro), dibujado una sola vez en un lienzo.
   Al cambiar de pantalla no se cambia de dibujo: una cámara viaja por el escudo hasta la iglesia, el árbol o las letras.
   Solo se mueve la capa ya pintada (transform), así que no hay nada que repintar durante el viaje. */
type Raw = [number, number, number, number, number, number[]];
export type CrestView = "escudo" | "iglesia" | "arbol" | "cdd";
const X = -60, Y = -40, W = 1580, H = 2080, LINE = 9, SPEED = .6;
/** Punto del escudo que queda en el centro de la pantalla y cuánto se acerca la cámara. */
const VIEW: Record<CrestView, [number, number, number]> = {escudo: [730, 1000, 1], iglesia: [390, 430, 2.2], arbol: [1070, 460, 2.1], cdd: [730, 1320, 2.2]};
const strokes = (CREST as unknown as Raw[]).map(([t0, d, w, , , f]) => ({t0, d, w, f, n: f.length / 2}));

function tint(c: CanvasRenderingContext2D) {
  const g = c.createLinearGradient(438, 0, 1022, 2000);
  g.addColorStop(.04, "#ff2448"); g.addColorStop(.48, "#b833ff"); g.addColorStop(.86, "#2470ff");
  return g;
}
function prepare(canvas: HTMLCanvasElement, scale: number) {
  canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
  const c = canvas.getContext("2d")!;
  c.setTransform(scale, 0, 0, scale, -X * scale, -Y * scale); c.lineCap = c.lineJoin = "round";
  return c;
}

export default function WrappedCrest({view}: {view: CrestView}) {
  const lines = useRef<HTMLCanvasElement>(null), glow = useRef<HTMLCanvasElement>(null), [lit, setLit] = useState(false);
  useEffect(() => {
    if (!lines.current || !glow.current) return;
    const c = prepare(lines.current, .8), color = tint(c), done = strokes.map(() => 0);
    const trace = (ctx: CanvasRenderingContext2D, f: number[], from: number, to: number) => {
      ctx.beginPath(); ctx.moveTo(f[from * 2], f[from * 2 + 1]);
      for (let i = from + 1; i <= to; i++) ctx.lineTo(f[i * 2], f[i * 2 + 1]);
      ctx.stroke();
    };
    // El filo blanco retrocede un poco: el tubo del tramo nuevo tapa el final del anterior.
    const back = (f: number[], i: number, far: number) => {const x = f[i * 2], y = f[i * 2 + 1]; while (i > 0 && Math.hypot(f[i * 2] - x, f[i * 2 + 1] - y) < far) i--; return i};
    // Resplandor: aparte, en pequeño y pintado una sola vez; aparece cuando el trazo va por la mitad.
    const g = prepare(glow.current, .25); g.strokeStyle = tint(g); g.shadowColor = "#b833ff"; g.shadowBlur = 9;
    for (const s of strokes) {g.lineWidth = LINE * 1.6 * s.w; trace(g, s.f, 0, s.n - 1)}
    // Cada fotograma solo añade el tramo nuevo de cada línea.
    const draw = (t: number) => {
      let pending = false;
      strokes.forEach((s, i) => {
        const k = Math.min(1, Math.max(0, (t - s.t0 * SPEED) / (s.d * SPEED))), to = Math.round((s.n - 1) * k * k * (3 - 2 * k));
        if (to > done[i]) {
          c.strokeStyle = color; c.lineWidth = LINE * s.w; trace(c, s.f, done[i], to);
          c.strokeStyle = "#fff"; c.lineWidth = LINE * s.w * .34; trace(c, s.f, back(s.f, done[i], LINE), to);
          done[i] = to;
        }
        if (k < 1) pending = true;
      });
      return pending;
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {draw(99); setLit(true); return}
    let frame = 0, start = 0;
    const tick = (now: number) => {if (!start) start = now; const t = (now - start) / 1000; if (t > 1) setLit(true); if (draw(t)) frame = requestAnimationFrame(tick)};
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  const [x, y, z] = VIEW[view], fx = (x - X) / W, fy = (y - Y) / H;
  return <div className="qdWrCam" aria-hidden="true" style={{"--tx": ((.5 - fx) * z * 100).toFixed(2) + "%", "--ty": ((.5 - fy) * z * 100).toFixed(2) + "%", "--z": z} as CSSProperties}>
    <canvas ref={glow} className={lit ? "isLit" : ""}/><canvas ref={lines}/>
  </div>;
}
