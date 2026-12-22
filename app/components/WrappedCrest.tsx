"use client";
import {useMemo} from "react";
import CREST from "./neon-crest.json";

/* Fondo del Wrapped: el escudo del CD Derio en neón (el mismo trazado que la intro).
   Cada pantalla se acerca a una pieza —iglesia, árbol, CDD— o enseña el escudo entero, y sus líneas se dibujan solas. */
type Raw = [number, number, number, number, number, number[]];
type Piece = "escudo" | "iglesia" | "arbol" | "cdd";
const GROUP: Record<Piece, number[]> = {escudo: [0, 1, 2, 3], iglesia: [2], arbol: [3], cdd: [1]};
const BOX: Record<Piece, [number, number, number, number]> = {
  escudo: [-60, -40, 1580, 2080], iglesia: [60, 150, 660, 560], arbol: [800, 130, 540, 660], cdd: [440, 1030, 580, 580]
};
const strokes = (CREST as unknown as Raw[]).map(([t0, d, w, g, , f]) => {
  const pts: string[] = [];
  const step = f.length > 400 ? 4 : 2;
  for (let i = 0; i < f.length; i += step) pts.push(Math.round(f[i]) + "," + Math.round(f[i + 1]));
  if ((f.length - 2) % step) pts.push(Math.round(f[f.length - 2]) + "," + Math.round(f[f.length - 1]));
  return {t0, d, w, g, pts: pts.join(" ")};
});

export default function WrappedCrest({piece}: {piece: Piece}) {
  const list = useMemo(() => {
    const own = strokes.filter(s => GROUP[piece].includes(s.g));
    const first = Math.min(...own.map(s => s.t0));
    return own.map(s => ({...s, delay: (s.t0 - first) * .7}));
  }, [piece]);
  const [x, y, w, h] = BOX[piece], sw = Math.max(w, h) / 120;
  return <svg className={"qdWrCrest is-" + piece} viewBox={`${x} ${y} ${w} ${h}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <defs><linearGradient id="qdWrCrestG" gradientUnits="userSpaceOnUse" x1="438" y1="0" x2="1022" y2="2000">
      <stop offset=".04" stopColor="#ff2448"/><stop offset=".48" stopColor="#b833ff"/><stop offset=".86" stopColor="#2470ff"/></linearGradient></defs>
    {list.map((s, i) => <g key={i} style={{"--d": s.delay + "s", "--l": s.d * .8 + "s"} as React.CSSProperties}>
      <polyline className="qdWrCrestTube" points={s.pts} pathLength={1} strokeWidth={sw * s.w}/>
      <polyline className="qdWrCrestCore" points={s.pts} pathLength={1} strokeWidth={sw * s.w * .35}/>
    </g>)}
  </svg>;
}
