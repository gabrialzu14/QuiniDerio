"use client";

import {useCallback, useEffect, useMemo, useRef, useState} from "react";
import {rankScores, wrappedScore, type WrappedLine, type WrappedPlayer, type WrappedScore, type WrappedSnapshot} from "../lib/wrapped";
import WrappedCrest from "./WrappedCrest";
import "./wrapped-story.css";

const TEAMS = ["Derio A", "Derio B", "Derio Fem", "Derio Fem B", "Juvenil A", "Juvenil B", "Cadete B"];
/** Tiempo de cada pantalla (ms). La primera es la portada (con botón) y la última no avanza sola. */
const SLIDE_MS = [0, 7000, 11000, 8000, 12000, 9000, 0];
const COUNT = SLIDE_MS.length;
const avatar = (p: WrappedPlayer) => p.hasPic ? `/api/avatar/${p.userId}` : null;

function useCountUp(target: number, run: boolean, ms = 1200, delay = 0) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!run) {setValue(0); return}
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {setValue(target); return}
    let frame = 0; const start = performance.now() + delay;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / ms));
      setValue(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, run, ms, delay]);
  return value;
}

/** Foto del jugador: se ve la inicial hasta que llega la imagen, que entra con un fundido. */
function Avatar({p}: {p: WrappedPlayer}) {
  const src = avatar(p), [ok, setOk] = useState(false), [failed, setFailed] = useState(false), img = useRef<HTMLImageElement>(null);
  useEffect(() => {if (img.current?.complete && img.current.naturalWidth) setOk(true)}, []);
  return <span className="qdWrAvatar"><span aria-hidden="true">{(p.name || "?").trim()[0]?.toUpperCase() || "?"}</span>
    {src && !failed && <img ref={img} src={src} alt="" decoding="async" className={ok ? "isOn" : ""} onLoad={() => setOk(true)} onError={() => setFailed(true)}/>}</span>;
}

/** Cambio de cifra con fundido: la anterior se va difuminada hacia arriba y la nueva entra desde abajo. */
function Swap({from, to, on, delay = 0}: {from: React.ReactNode, to: React.ReactNode, on: boolean, delay?: number}) {
  return <span className={"qdWrSwap" + (on ? " isOn" : "")} style={{"--d": delay + "ms"} as React.CSSProperties}><em>{from}</em><em aria-hidden={!on}>{to}</em></span>;
}

/** Lluvia de confeti de neón. */
const CONFETI = Array.from({length: 36}, (_, i) => {const r = Math.sin(i * 91.7) * 10000; const f = r - Math.floor(r); const g = Math.sin(i * 37.3) * 10000; const h = g - Math.floor(g);
  return {l: f * 100, d: 1.6 + h * 1.6, w: i % 3 ? 6 : 9, c: ["#ff2448", "#b833ff", "#2470ff", "#3df58a", "#ffd23f"][i % 5], r: h * 360, t: f * .5}});
function Confetti({delay = 0}: {delay?: number}) {
  return <div className="qdWrConfetti" aria-hidden="true">{CONFETI.map((c, i) => <i key={i} style={{left: c.l + "%", width: c.w, background: c.c, animationDuration: c.d + "s", animationDelay: delay + c.t + "s", "--r": c.r + "deg"} as React.CSSProperties}/>)}</div>;
}

function Mark({state}: {state: WrappedLine["state"]}) {
  return <i className={"qdWrMark is" + state} aria-label={state === "hit" ? "Acierto" : state === "miss" ? "Fallo" : "Sin decidir"}>{state === "hit" ? "✓" : state === "miss" ? "✕" : "…"}</i>;
}

export default function WrappedStory({snapshot, players, meId, onDone}: {snapshot: WrappedSnapshot, players: WrappedPlayer[], meId: string, onDone: () => void}) {
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [reordered, setReordered] = useState(false);
  const [settled, setSettled] = useState(false);
  const bars = useRef<(HTMLElement | null)[]>([]);
  const clock = useRef({elapsed: 0, last: 0});
  const touch = useRef({x: 0, y: 0, t: 0});
  const root = useRef<HTMLDivElement>(null);

  const scores = useMemo(() => players.map(p => wrappedScore(p, snapshot, TEAMS)), [players, snapshot]);
  const me: WrappedScore | undefined = scores.find(s => s.player.userId === meId);
  const byHits = useMemo(() => rankScores(scores, s => s.player.hits), [scores]);
  const byTotal = useMemo(() => rankScores(scores, s => s.total), [scores]);
  const hitsRank = byHits.find(s => s.player.userId === meId)?.rank;
  const totalRank = byTotal.find(s => s.player.userId === meId)?.rank;
  const bestHits = byHits[0];
  const bestExact = Math.max(0, ...scores.map(s => s.exact));
  const exactLeaders = scores.filter(s => bestExact > 0 && s.exact === bestExact).map(s => s.player.name);
  const teamCrowd = TEAMS.map(team => ({team, n: scores.filter(s => s.teams.find(t => t.key === team)?.state === "hit").length}));

  // Las fotos se piden en cuanto se abre el repaso, para que estén listas en la clasificación.
  useEffect(() => {players.forEach(p => {if (p.hasPic) {const i = new Image(); i.decoding = "async"; i.src = avatar(p)!}})}, [players]);

  const go = useCallback((n: number) => {
    const next = Math.max(0, Math.min(COUNT - 1, n));
    clock.current.elapsed = 0; setIndex(next); setOpenRow(null);
  }, []);

  // Barras de progreso: un único reloj, en pausa con el dedo apoyado o la pestaña oculta.
  useEffect(() => {
    let frame = 0; clock.current.last = performance.now();
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = now - clock.current.last; clock.current.last = now;
      const ms = SLIDE_MS[index];
      if (!held && !document.hidden && ms) {clock.current.elapsed += dt; if (clock.current.elapsed >= ms) {go(index + 1); return}}
      bars.current.forEach((bar, i) => {
        if (!bar) return;
        const slide = i + 1;
        bar.style.width = (slide < index ? 100 : slide > index ? 0 : ms ? Math.min(100, clock.current.elapsed / ms * 100) : 100) + "%";
      });
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [index, held, go]);

  // Una a una, cada tarjeta recibe una pulsación automática y enseña el resultado.
  useEffect(() => {
    if (index !== 4) return;
    const keys = me?.extras.map(l => l.key) || [];
    const timers = keys.map((k, i) => setTimeout(() => setFlipped(f => ({...f, [k]: true})), 1000 + i * 1000));
    return () => timers.forEach(clearTimeout);
  }, [index, me]);

  // La clasificación final arranca con el orden actual y se recoloca con los puntos de las predicciones.
  useEffect(() => {
    if (index !== COUNT - 1) {setReordered(false); setSettled(false); return}
    const t = setTimeout(() => setReordered(true), 1500), u = setTimeout(() => setSettled(true), 3600);
    return () => {clearTimeout(t); clearTimeout(u)};
  }, [index]);

  useEffect(() => {
    root.current?.focus({preventScroll: true});
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(index + 1);
      else if (e.key === "ArrowLeft") go(index - 1);
      else if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const close = () => {setLeaving(true); setTimeout(onDone, 260)};

  // Toque a la derecha: siguiente; a la izquierda: anterior. Mantener pulsado: pausa.
  const onDown = (e: React.PointerEvent) => {touch.current = {x: e.clientX, y: e.clientY, t: performance.now()}; setHeld(true)};
  const onUp = (e: React.PointerEvent) => {
    setHeld(false);
    if ((e.target as HTMLElement).closest("button,a,.qdWrInteractive")) return;
    const dx = e.clientX - touch.current.x, dy = e.clientY - touch.current.y, dt = performance.now() - touch.current.t;
    if (Math.abs(dy) > 40 || dt > 450 || index === 0) return;
    if (Math.abs(dx) > 50) {go(dx < 0 ? index + 1 : index - 1); return}
    go(e.clientX > window.innerWidth * .35 ? index + 1 : index - 1);
  };

  const hits = useCountUp(me?.player.hits || 0, index === 1, 1400, 300);
  const teamPts = useCountUp(me?.teamPoints || 0, index === 2, 900, 7000);
  const sumHits = useCountUp(me?.player.hits || 0, index === 5, 900, 400);
  const sumTeams = useCountUp(me?.teamPoints || 0, index === 5, 900, 1500);
  const sumExtras = useCountUp(me?.extraPoints || 0, index === 5, 900, 2600);
  const sumTotal = useCountUp(me?.total || 0, index === 5, 1300, 3700);

  const n = scores.length;
  const ROW = 56, DETAIL = 162;
  return <div ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Repaso tras ${snapshot.rounds} jornadas`}
    className={"qdWrStory isSlide" + index + (held ? " isHeld" : "") + (leaving ? " isLeaving" : "")}
    onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => setHeld(false)} onContextMenu={e => e.preventDefault()}>
    <div className="qdWrAurora" aria-hidden="true"><i/><i/><i/></div>
    <WrappedCrest key={"c" + index} piece={(["escudo", "iglesia", "arbol", "cdd", "iglesia", "arbol", "escudo"] as const)[index]}/>
    {index > 0 && <div className="qdWrBurst" key={"b" + index} aria-hidden="true"/>}
    {index > 0 && <div className="qdWrBars" aria-hidden="true">{Array.from({length: COUNT - 1}, (_, i) => <i key={i}><em ref={el => {bars.current[i] = el}}/></i>)}</div>}
    <button type="button" className="qdWrClose" aria-label="Cerrar repaso" onClick={close}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>

    {index === 0 && <section className="qdWrSlide qdWrIntro" key="s0">
      <p className="qdWrEyebrow"><i className="qdWrEmoji">🎄</i> TU WRAPPED NAVIDEÑO <i className="qdWrEmoji">🎁</i></p>
      <h1><span className="qdWrLine l1">Tras las primeras</span><span className="qdWrLine l2"><b className="qdWrBig">{snapshot.rounds}</b> jornadas</span><span className="qdWrLine l3">de QuiniDerio<span className="qdWrDots"><i>.</i><i>.</i><i>.</i></span></span></h1>
      <p className="qdWrLine l4 qdWrLead">vamos a hacer un repaso.</p>
      <p className="qdWrLine l5 qdWrSub">¿Y si la temporada acabase hoy?</p>
      <button type="button" className="qdWrGo qdWrLine l6" onClick={() => go(1)}>Empezar <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>
    </section>}

    {index === 1 && <section className="qdWrSlide" key="s1">
      <p className="qdWrEyebrow">TU QUINIELA</p>
      <h2 className="qdWrRise d1">Has acertado</h2>
      <div className="qdWrHuge qdWrRise d2"><span className="qdWrNeonOn">{hits}</span><small>{snapshot.matches ? <>de {snapshot.matches}<br/>partidos</> : "partidos"}</small></div>
      {hitsRank && <p className="qdWrRise d3 qdWrPill">Ahora mismo eres <b>{hitsRank}º</b> de {n}</p>}
      {bestHits && <p className="qdWrRise d4 qdWrNote">{bestHits.player.userId === meId ? "¡Nadie ha acertado más que tú! 👑" : <>El que más: <b>{bestHits.player.name}</b> con {bestHits.player.hits}</>}</p>}
      <p className="qdWrRise d5 qdWrNote dim">Pero la quiniela no lo es todo…</p>
    </section>}

    {index === 2 && me && <section className="qdWrSlide" key="s2">
      <p className="qdWrEyebrow">PREDICCIONES INICIALES</p>
      <h2 className="qdWrRise d1">¿Dónde acabará cada Derio?</h2>
      <p className="qdWrRise d1 qdWrNote dim">Si la liga terminase hoy…</p>
      <div className="qdWrTeams">{me.teams.map((t, i) => <div key={t.key} className={"qdWrTeam is" + t.state} style={{"--i": i} as React.CSSProperties}>
        <b>{t.label}</b>
        <span className="qdWrTeamPos"><small>HOY</small>{t.actual}</span>
        <span className="qdWrTeamGuess"><small>TÚ</small>{t.guess}</span>
        <Mark state={t.state}/>
        {t.state === "hit" && <em className="qdWrPlus">+20</em>}
      </div>)}</div>
      <p className="qdWrSubtotal"><span>{me.exact} {me.exact === 1 ? "posición exacta" : "posiciones exactas"}</span><b>+{teamPts}</b></p>
    </section>}

    {index === 3 && <section className="qdWrSlide" key="s3">
      <p className="qdWrEyebrow">ENTRE TODOS</p>
      <h2 className="qdWrRise d1">Las posiciones más difíciles</h2>
      <div className="qdWrCrowd">{teamCrowd.map((c, i) => <div key={c.team} style={{"--i": i, "--w": n ? c.n / n : 0} as React.CSSProperties}>
        <span>{c.team} <small>{snapshot.positions[c.team]}º</small></span><i><em/></i><b>{c.n}</b>
      </div>)}</div>
      <p className="qdWrRise d5 qdWrNote">{exactLeaders.length ? <>{exactLeaders.length === 1 ? "Quien más posiciones acierta es " : "Los que más posiciones aciertan son "}<b>{exactLeaders.length === 1 ? exactLeaders[0] : exactLeaders.slice(0, -1).join(", ") + " y " + exactLeaders.at(-1)}</b>, con un total de <b>{bestExact}</b>.</> : "Nadie ha clavado todavía ninguna posición."}</p>
    </section>}

    {index === 4 && me && <section className="qdWrSlide" key="s4">
      <p className="qdWrEyebrow">PREDICCIONES INICIALES</p>
      <h2 className="qdWrRise d1">Comparativa y tarjetas</h2>
      <div className="qdWrCards">{me.extras.map((l, i) => {
        const open = !!flipped[l.key];
        return <button type="button" key={l.key} className={"qdWrCard qdWrInteractive is" + l.state + (open ? " isOpen" : "")} style={{"--i": i} as React.CSSProperties}
          aria-label={`${l.label}: tu predicción ${l.guess}, ahora ${l.actual}`} onClick={() => setFlipped(f => ({...f, [l.key]: !f[l.key]}))}>
          <span className="qdWrCardIn"><i className="qdWrTap" aria-hidden="true"/>
            <span className="qdWrCardFront"><small>{l.label}</small><b>{l.guess}</b><em>+{l.max} en juego</em></span>
            <span className="qdWrCardBack"><small>{l.label}</small><b>{l.actual}</b><em>{l.state === "hit" ? `¡+${l.max}!` : l.state === "pending" ? "Aún por decidir" : "Tú: " + l.guess}</em><Mark state={l.state}/></span>
          </span>
        </button>;
      })}</div>
    </section>}

    {index === 5 && me && <section className="qdWrSlide" key="s5">
      <p className="qdWrEyebrow">SI ACABASE HOY</p>
      <h2 className="qdWrRise d1">Tus puntos</h2>
      <div className="qdWrSum">
        <p className="qdWrSumRow r1"><span>Quiniela</span><b>{sumHits}</b></p>
        <p className="qdWrSumRow r2"><span>Posiciones de los Derio</span><b>+{sumTeams}</b></p>
        <p className="qdWrSumRow r3"><span>Comparativa y tarjetas</span><b>+{sumExtras}</b></p>
        <p className="qdWrSumTotal r4"><span>TOTAL</span><b>{sumTotal}</b></p>
      </div>
      <Confetti delay={4.9}/>
      {totalRank && hitsRank && <p className="qdWrRise d6 qdWrPill">{totalRank < hitsRank ? <>Subirías del <b>{hitsRank}º</b> al <b>{totalRank}º</b> ▲</> : totalRank > hitsRank ? <>Bajarías del <b>{hitsRank}º</b> al <b>{totalRank}º</b> ▼</> : <>Te mantendrías <b>{totalRank}º</b></>}</p>}
    </section>}

    {index === COUNT - 1 && <section className="qdWrSlide qdWrFinal" key="s6">
      <p className="qdWrEyebrow">CLASIFICACIÓN SI ACABASE HOY</p>
      <h2 className="qdWrRise d1" key={reordered ? "h1" : "h0"}>{reordered ? "Así quedaría todo" : "Así vais ahora…"}</h2>
      <p className="qdWrNote dim qdWrRise d1" key={reordered ? "p1" : "p0"}>{reordered ? "Quiniela + predicciones iniciales. Toca a cualquiera para ver su desglose." : "Solo con la quiniela. Sumamos las predicciones…"}</p>
      <div className={"qdWrBoard qdWrInteractive" + (settled ? " isSettled" : "")} style={{height: n * ROW + (openRow ? DETAIL : 0)}}>
        {byHits.map(s => {
          const target = reordered ? byTotal.findIndex(x => x.player.userId === s.player.userId) : byHits.indexOf(s);
          const from = byHits.indexOf(s);
          const openIdx = openRow ? (reordered ? byTotal : byHits).findIndex(x => x.player.userId === openRow) : -1;
          const y = target * ROW + (openIdx >= 0 && target > openIdx ? DETAIL : 0);
          const move = (byHits.find(x => x.player.userId === s.player.userId)?.rank || 0) - (byTotal.find(x => x.player.userId === s.player.userId)?.rank || 0);
          const isOpen = openRow === s.player.userId;
          return <div key={s.player.userId} className={"qdWrRow" + (s.player.userId === meId ? " isMe" : "") + (isOpen ? " isOpen" : "")} style={{transform: `translateY(${y}px)`, transitionDelay: reordered && !settled ? `${Math.abs(target - from) * 25}ms` : "0ms"}}>
            <button type="button" className="qdWrRowHead" onClick={() => {setSettled(true); setReordered(true); setOpenRow(isOpen ? null : s.player.userId)}} aria-expanded={isOpen}>
              <span className="qdWrRank"><Swap from={s.rank} to={byTotal[byTotal.findIndex(x => x.player.userId === s.player.userId)].rank} on={reordered} delay={settled ? 0 : 250 + Math.abs(target - from) * 25}/></span>
              <Avatar p={s.player}/>
              <span className="qdWrName">{s.player.name}</span>
              {reordered && move !== 0 && <span className={"qdWrMove " + (move > 0 ? "up" : "down")}>{move > 0 ? "▲" : "▼"}{Math.abs(move)}</span>}
              <b className="qdWrPts"><Swap from={s.player.hits} to={s.total} on={reordered} delay={settled ? 0 : 250 + Math.abs(target - from) * 25}/><small>pts</small></b>
            </button>
            {isOpen && <div className="qdWrDetail">
              <p><span>Quiniela</span><b>{s.player.hits}</b></p>
              <p><span>Posiciones ({s.exact}/7)</span><b>+{s.teamPoints}</b></p>
              <p><span>Comparativa y tarjetas</span><b>+{s.extraPoints}</b></p>
              <p className="qdWrDetailHits">{[...s.teams, ...s.extras].filter(l => l.state === "hit").map(l => <i key={l.key}>{l.label}</i>)}</p>
            </div>}
          </div>;
        })}
      </div>
      {reordered && <Confetti delay={1.1}/>}
      <div className="qdWrActions">
        <button type="button" className="qdWrGhost" onClick={() => {setFlipped({}); go(1)}}>Ver otra vez</button>
        <button type="button" className="qdWrGo" onClick={close}>Cerrar</button>
      </div>
      <p className="qdWrFine">Simulación con la clasificación de cada equipo tras la última jornada. Nada de esto suma todavía: los puntos de las predicciones se reparten al final de la temporada.</p>
    </section>}
  </div>;
}
