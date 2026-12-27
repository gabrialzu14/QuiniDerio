"use client";
import {useEffect, useRef, useState} from "react";
import CREST from "./neon-crest.json";
import bow from "./wrapped/lazo.webp";

/* Portada: la pantalla es un regalo envuelto con papel del Derio. Al abrirlo salta el lazo, el papel se parte por la cinta y sale la luz. */
type Raw = [number, number, number, number, number, number[]];

/** Papel de regalo: escudos del Derio en línea fina y estrellas, alternados. Se pinta una vez y se repite como fondo. */
function paper(): string {
  const w = 132, h = 168, k = 2, cv = document.createElement("canvas"); cv.width = w * k; cv.height = h * k;
  const c = cv.getContext("2d"); if (!c) return "";
  c.lineCap = c.lineJoin = "round";
  const crest = (cx: number, cy: number, turn: number) => {
    const s = 46 / 1460 * k; c.save(); c.translate(cx * k, cy * k); c.rotate(turn); c.scale(s, s); c.translate(-730, -1000);
    c.strokeStyle = "rgba(168,184,255,.34)";
    for (const [, , lw, , , f] of CREST as unknown as Raw[]) {
      const step = f.length > 400 ? 6 : 2; c.lineWidth = 26 * lw; c.beginPath(); c.moveTo(f[0], f[1]);
      for (let i = step; i < f.length; i += step) c.lineTo(f[i], f[i + 1]);
      c.stroke();
    }
    c.restore();
  };
  const star = (cx: number, cy: number, r: number) => {
    c.strokeStyle = "rgba(196,150,255,.4)"; c.lineWidth = 1.3 * k;
    for (let i = 0; i < 3; i++) {const a = Math.PI / 3 * i + .26; c.beginPath(); c.moveTo((cx - Math.cos(a) * r) * k, (cy - Math.sin(a) * r) * k); c.lineTo((cx + Math.cos(a) * r) * k, (cy + Math.sin(a) * r) * k); c.stroke()}
  };
  crest(33, 42, -.14); crest(99, 126, -.14); star(99, 40, 7); star(33, 124, 7); star(66, 83, 3.5); star(66, 2, 3.5); star(66, 166, 3.5);
  return `url(${cv.toDataURL()})`;
}

export default function WrappedCover({rounds, opening, onOpen}: {rounds: number, opening: boolean, onOpen: () => void}) {
  const [pattern] = useState(paper), [ready, setReady] = useState(false), img = useRef<HTMLImageElement>(null);
  useEffect(() => {if (img.current?.complete) setReady(true)}, []);
  const sheet = <span className="qdWrPaper"><i style={{backgroundImage: pattern}}/><u/></span>;
  return <section className={"qdWrCover" + (opening ? " isOpening" : "")} aria-label="Tu Wrapped Navideño">
    <div className="qdWrLight" aria-hidden="true"/>
    <div className="qdWrFlap isRight" aria-hidden="true">{sheet}</div>
    <div className="qdWrFlap isLeft">{sheet}
      <div className="qdWrCoverText">
        <p>Tu Wrapped<br/>Navideño 🎄🎁</p>
        <h2><b>{rounds}</b> <span>jornadas</span></h2>
      </div>
    </div>
    <i className="qdWrRibbon" aria-hidden="true"/>
    <img ref={img} className={"qdWrBow" + (ready ? " isOn" : "")} src={bow.src} width={bow.width} height={bow.height} alt="" draggable={false} onLoad={() => setReady(true)} onError={() => setReady(true)}/>
    <button type="button" className="qdWrGo" onClick={onOpen}>Abrir</button>
  </section>;
}
