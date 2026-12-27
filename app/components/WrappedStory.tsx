"use client";

import {useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode} from "react";
import {rankScores, wrappedScore, type WrappedPlayer, type WrappedSnapshot} from "../lib/wrapped";
import WrappedCover from "./WrappedCover";
import WrappedCrest, {type CrestView} from "./WrappedCrest";
import {avatarUrl, CARD_EVERY, CARD_FROM, Clasificacion, Clavadas, HeldContext, Posiciones, Quiniela, Tarjetas, Total} from "./WrappedScenes";
import "./wrapped-story.css";

const TEAMS = ["Derio A", "Derio B", "Derio Fem", "Derio Fem B", "Juvenil A", "Juvenil B", "Cadete B"];
const CAMERA: CrestView[] = ["escudo", "iglesia", "arbol", "cdd", "iglesia", "arbol", "escudo"];
const COUNT = CAMERA.length, LAST = COUNT - 1, LEAVE_MS = 480;
type View = {id: number, i: number, dir: 1 | -1, out: boolean};

export default function WrappedStory({snapshot, players, meId, onDone}: {snapshot: WrappedSnapshot, players: WrappedPlayer[], meId: string, onDone: () => void}) {
  const [views, setViews] = useState<View[]>([{id: 0, i: 0, dir: 1, out: false}]);
  const [cover, setCover] = useState<"closed" | "opening" | "gone">("closed");
  const [held, setHeld] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const bars = useRef<(HTMLElement | null)[]>([]);
  const clock = useRef(0), paused = useRef(false);
  const touch = useRef({x: 0, y: 0, t: 0});
  const root = useRef<HTMLDivElement>(null);
  const index = views[views.length - 1].i;

  const scores = useMemo(() => players.map(p => wrappedScore(p, snapshot, TEAMS)), [players, snapshot]);
  const byHits = useMemo(() => rankScores(scores, s => s.player.hits), [scores]);
  const byTotal = useMemo(() => rankScores(scores, s => s.total), [scores]);
  const me = byHits.find(s => s.player.userId === meId), hitsRank = me?.rank || 0;
  const totalRank = byTotal.find(s => s.player.userId === meId)?.rank || 0;
  const cards = me?.extras.filter(l => l.state !== "pending").length || 0;
  /** Tiempo de cada pantalla (ms). La portada espera al botón y la última no avanza sola. */
  const slideMs = useMemo(() => [0, 7000, 8500, 7500, Math.round((CARD_FROM + cards * CARD_EVERY + 2.4) * 1000), 7500, 0], [cards]);

  // Las fotos se piden en cuanto se abre el repaso, para que estén listas cuando toque.
  useEffect(() => {players.forEach(p => {const src = avatarUrl(p); if (src) {const i = new Image(); i.decoding = "async"; i.src = src}})}, [players]);

  /** La pantalla que se va sigue un momento en su sitio para salir a la vez que entra la nueva. */
  const go = useCallback((n: number) => {
    clock.current = 0;
    setViews(list => {
      const now = list[list.length - 1], next = Math.max(1, Math.min(LAST, n));
      if (next === now.i && n > LAST) return list;
      const dir = next < now.i ? -1 : 1;
      return [...list.filter(v => !v.out && v.i > 0).map(v => ({...v, out: true, dir} as View)), {id: now.id + 1, i: next, dir, out: false}];
    });
  }, []);
  useEffect(() => {
    if (!views.some(v => v.out)) return;
    const t = setTimeout(() => setViews(list => list.filter(v => !v.out)), LEAVE_MS);
    return () => clearTimeout(t);
  }, [views]);

  const open = useCallback(() => {
    if (cover !== "closed") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {setCover("gone"); go(1); return}
    setCover("opening"); setTimeout(() => go(1), 520); setTimeout(() => setCover("gone"), 1500);
  }, [cover, go]);

  // Barras de progreso: un único reloj, en pausa con el dedo apoyado o la pestaña oculta.
  useEffect(() => {
    let frame = 0, last = performance.now();
    const ms = slideMs[index];
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = now - last; last = now;
      if (!paused.current && !document.hidden && ms) {clock.current += dt; if (clock.current >= ms) {go(index + 1); return}}
      bars.current.forEach((bar, k) => {const i = k + 1; if (bar) bar.style.transform = `scaleX(${i < index ? 1 : i > index ? 0 : ms ? Math.min(1, clock.current / ms) : 1})`});
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [index, go, slideMs]);

  const close = () => {setLeaving(true); setTimeout(onDone, 260)};
  useEffect(() => {root.current?.focus({preventScroll: true})}, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (index === 0) {if (e.key === "ArrowRight") open()}
      else if (e.key === "ArrowRight") go(index + 1);
      else if (e.key === "ArrowLeft") go(index - 1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  // Toque a la derecha: siguiente; a la izquierda: anterior. Mantener pulsado: pausa.
  const hold = (on: boolean) => {paused.current = on; setHeld(on)};
  const onDown = (e: PointerEvent) => {touch.current = {x: e.clientX, y: e.clientY, t: performance.now()}; hold(true)};
  const onUp = (e: PointerEvent) => {
    hold(false);
    if (index === 0 || (e.target as HTMLElement).closest("button,a,.qdWrInteractive")) return;
    const dx = e.clientX - touch.current.x, dy = e.clientY - touch.current.y, dt = performance.now() - touch.current.t;
    if (Math.abs(dy) > 40 || dt > 450) return;
    if (Math.abs(dx) > 50) {go(dx < 0 ? index + 1 : index - 1); return}
    go(e.clientX > window.innerWidth * .35 ? index + 1 : index - 1);
  };

  const scene = (i: number): ReactNode => {
    if (!me) return null;
    if (i === 1) return <Quiniela me={me} matches={snapshot.matches} rank={hitsRank} players={scores.length} best={hitsRank === 1 ? me : byHits[0]}/>;
    if (i === 2) return <Posiciones me={me}/>;
    if (i === 3) return <Clavadas scores={byTotal} positions={snapshot.positions} meId={meId}/>;
    if (i === 4) return <Tarjetas lines={me.extras}/>;
    if (i === 5) return <Total me={me} from={hitsRank} to={totalRank}/>;
    return <Clasificacion before={byHits} after={byTotal} meId={meId} onAgain={() => go(1)} onClose={close}/>;
  };

  return <HeldContext.Provider value={paused}>
    <div ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Tu Wrapped Navideño: ${snapshot.rounds} jornadas`}
      className={"qdWrStory isSlide" + index + (held ? " isHeld" : "") + (leaving ? " isLeaving" : "")}
      onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => hold(false)} onContextMenu={e => e.preventDefault()}>
      <div className="qdWrWash" aria-hidden="true"><i/><i/><i/></div>
      <WrappedCrest view={CAMERA[index]}/>
      {views.filter(v => v.i > 0).map(v => <section key={v.id} className={`qdWrScene s${v.i} ${v.out ? "isOut" : "isIn"}`} style={{"--dir": v.dir} as CSSProperties} aria-hidden={v.out || undefined}>{scene(v.i)}</section>)}
      {index > 0 && <div className="qdWrBars" aria-hidden="true">{Array.from({length: LAST}, (_, i) => <i key={i}><em ref={el => {bars.current[i] = el}}/></i>)}</div>}
      {cover !== "gone" && <WrappedCover rounds={snapshot.rounds} opening={cover === "opening"} onOpen={open}/>}
      <button type="button" className="qdWrClose" aria-label="Cerrar repaso" onClick={close}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    </div>
  </HeldContext.Provider>;
}
