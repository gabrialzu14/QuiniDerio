"use client";
import {createContext, memo, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode} from "react";
import {WRAPPED_TEAM_SIZE, type WrappedLine, type WrappedPlayer, type WrappedScore} from "../lib/wrapped";

/* Pantallas del Wrapped. Una idea por pantalla: el dato se ve dibujado y el texto se queda en lo justo. */
export type Ranked = WrappedScore & {rank: number};
export const HeldContext = createContext<{current: boolean}>({current: false});
export const avatarUrl = (p: WrappedPlayer) => p.hasPic ? `/api/avatar/${p.userId}` : null;
const vars = (v: Record<string, string | number>) => v as CSSProperties;
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Cifra que sube hasta su valor; se para mientras se mantiene el dedo apoyado. Con varias partes, sube por tramos. */
function Count({parts, ms, delays}: {parts: number[], ms: number, delays: number[]}) {
  const held = useContext(HeldContext), total = parts.reduce((a, b) => a + b, 0), [value, setValue] = useState(0);
  useEffect(() => {
    if (calm()) {setValue(total); return}
    let frame = 0, last = performance.now(), t = 0;
    const tick = (now: number) => {
      const dt = now - last; last = now; if (!held.current) t += dt;
      let sum = 0, pending = false;
      parts.forEach((p, i) => {const k = Math.min(1, Math.max(0, (t - delays[i]) / ms)); sum += p * (1 - (1 - k) ** 3); if (k < 1) pending = true});
      setValue(Math.round(sum)); if (pending) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // Los datos no cambian mientras la pantalla está abierta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <><span aria-hidden="true">{value}</span><i className="qdWrSr">{total}</i></>;
}

/** Foto del jugador: se ve la inicial hasta que llega la imagen, que entra con un fundido. */
export function Avatar({p, delay}: {p: WrappedPlayer, delay?: number}) {
  const src = avatarUrl(p), [ok, setOk] = useState(false), [failed, setFailed] = useState(false), img = useRef<HTMLImageElement>(null);
  useEffect(() => {if (img.current?.complete && img.current.naturalWidth) setOk(true)}, []);
  return <span className="qdWrAvatar" style={delay === undefined ? undefined : vars({"--d": delay + "s"})}><span aria-hidden="true">{(p.name || "?").trim()[0]?.toUpperCase() || "?"}</span>
    {src && !failed && <img ref={img} src={src} alt="" decoding="async" className={ok ? "isOn" : ""} onLoad={() => setOk(true)} onError={() => setFailed(true)}/>}</span>;
}

/* ---------- 1. Quiniela: un anillo con una bombilla por partido ---------- */
const BULBS = ["#ff3b5c", "#ffcd40", "#3df58a", "#46b0ff", "#c77dff"], COUNT_MS = 2400, COUNT_FROM = 500;
const Ring = memo(function Ring({total, lit}: {total: number, lit: number}) {
  const size = Math.min(1.25, 917 / total / 9.4);
  const at = (i: number) => {const a = i / total * 360 - 90, r = a * Math.PI / 180; return {a: a + 90, x: 170 + 146 * Math.cos(r), y: 170 + 146 * Math.sin(r)}};
  // Cada bombilla se enciende justo cuando la cifra llega a ella (misma curva que el contador).
  const when = (i: number) => vars({"--d": ((COUNT_FROM + COUNT_MS * (1 - (1 - (i + 1) / lit) ** (1 / 3))) / 1000).toFixed(3) + "s"});
  const bulb = "M0 4.6C3 4.6 3.7 2.2 3.5.2C3.3-2.8 1.6-5.6 0-6.4C-1.6-5.6-3.3-2.8-3.5.2C-3.7 2.2-3 4.6 0 4.6Z";
  const place = (i: number) => {const p = at(i); return `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.a.toFixed(1)}) scale(${size.toFixed(2)})`};
  return <svg className="qdWrRing" viewBox="0 0 340 340" aria-hidden="true">
    <defs>{BULBS.map((c, k) => <radialGradient key={k} id={"qdWrB" + k}><stop offset="0" stopColor="#fff" stopOpacity=".9"/><stop offset=".22" stopColor={c} stopOpacity=".75"/><stop offset="1" stopColor={c} stopOpacity="0"/></radialGradient>)}</defs>
    <circle className="qdWrWire" cx="170" cy="170" r="139.5"/>
    {Array.from({length: total}, (_, i) => <path key={i} className="qdWrBulbOff" d={bulb} transform={place(i)}/>)}
    {BULBS.map((c, k) => <g key={k} className="qdWrTwinkle" style={vars({"--k": k})}>
      {Array.from({length: lit}, (_, i) => i).filter(i => i % 5 === k).map(i => {const p = at(i); return <circle key={i} className="qdWrOn" style={when(i)} cx={p.x.toFixed(1)} cy={p.y.toFixed(1)} r={13 * size} fill={`url(#qdWrB${k})`}/>})}
    </g>)}
    {Array.from({length: lit}, (_, i) => <g key={i} transform={place(i)}><path className="qdWrOn" style={when(i)} d={bulb} fill={BULBS[i % 5]}/><path className="qdWrOn" style={when(i)} d="M-1.7-2.4Q-2.4.2-1.6 2" fill="none" stroke="#fff" strokeWidth="1" strokeLinecap="round"/></g>)}
  </svg>;
});
export function Quiniela({me, matches, rank, players, best}: {me: WrappedScore, matches?: number, rank: number, players: number, best: WrappedScore}) {
  const hits = me.player.hits, total = Math.max(matches || 0, hits, 1), mine = best.player.userId === me.player.userId;
  return <>
    <h2>Has acertado</h2>
    <div className="qdWrDial"><Ring total={total} lit={hits}/>
      <div className="qdWrDialText"><b className="qdWrNeon"><Count parts={[hits]} ms={COUNT_MS} delays={[COUNT_FROM]}/></b><small>{matches ? `de ${matches} partidos` : "partidos"}</small></div>
    </div>
    <div className="qdWrPair">
      <p><small>Tu puesto</small><b>{rank}º<i> de {players}</i></b></p>
      <p><small>Quien más</small><b className="qdWrWho"><Avatar p={best.player}/><span>{mine ? "Tú" : best.player.name}</span><em>{best.player.hits}</em></b></p>
    </div>
  </>;
}

/* ---------- 2. Predicciones: del puesto que dijiste al que ocupa hoy ---------- */
export function Posiciones({me}: {me: WrappedScore}) {
  return <>
    <h2>¿Y si acabase hoy?</h2>
    <p className="qdWrKey"><span><i className="isYou"/>Tú</span><span><i className="isNow"/>Hoy</span></p>
    <ul className="qdWrTracks">{me.teams.map((t, i) => {
      const max = WRAPPED_TEAM_SIZE[t.key] || 18, pct = (v: string) => Math.min(100, Math.max(0, (parseInt(v) - 1) / (max - 1) * 100));
      const has = !Number.isNaN(parseInt(t.guess)), now = pct(t.actual) || 0, you = has ? pct(t.guess) : now;
      return <li key={t.key} className={"is" + t.state} style={vars({"--i": i, "--you": you, "--now": now, "--a": Math.min(you, now), "--b": Math.max(you, now)})}>
        <b>{t.label}</b>
        <span className="qdWrFromTo">{t.state === "hit" ? <><strong>{t.actual}</strong><em>+{t.points}</em></> : <>{t.guess}<svg viewBox="0 0 16 10" aria-label="hoy"><path d="M1 5h13M10.5 1.5 14 5l-3.5 3.5"/></svg><strong>{t.actual}</strong></>}</span>
        <div className="qdWrTrack" aria-hidden="true"><i className={"qdWrTail" + (now < you ? " isUp" : "")}/>{has && <i className="qdWrYou"/>}<span className="qdWrMover"><i/></span></div>
      </li>;
    })}</ul>
    <p className="qdWrResult"><span>{me.exact} {me.exact === 1 ? "acertada" : "acertadas"}</span><b>+{me.teamPoints}</b></p>
  </>;
}

/* ---------- 3. Quién acierta más posiciones ---------- */
export function Clavadas({scores, positions, meId}: {scores: WrappedScore[], positions: Record<string, number>, meId: string}) {
  const best = Math.max(0, ...scores.map(s => s.exact)), leaders = best ? scores.filter(s => s.exact === best) : [], names = leaders.map(s => s.player.name);
  let k = 0;
  return <>
    <h2>Más posiciones acertadas</h2>
    {leaders.length > 0 && <div className={"qdWrHero n" + Math.min(3, leaders.length)}>
      <div className="qdWrFaces">{leaders.slice(0, 3).map((s, i) => <span key={s.player.userId} className="qdWrFace"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" pathLength="1"/></svg><Avatar p={s.player} delay={.25 + i * .15}/></span>)}</div>
      <p><b>{names.length === 1 ? names[0] : names.slice(0, -1).join(", ") + " y " + names.at(-1)}</b><span>{best} de 7</span></p>
    </div>}
    <ul className="qdWrCrowd">{Object.keys(WRAPPED_TEAM_SIZE).map((team, i) => {
      const who = scores.filter(s => s.teams.find(t => t.key === team)?.state === "hit");
      return <li key={team} style={vars({"--i": i})}><b>{team}</b><i>{positions[team] ? positions[team] + "º" : "—"}</i>
        <span>{who.length ? <>{who.slice(0, 6).map(s => <span key={s.player.userId} className={s.player.userId === meId ? "isMe" : ""} title={s.player.name}><Avatar p={s.player} delay={1.3 + .09 * k++}/></span>)}{who.length > 6 && <em>+{who.length - 6}</em>}</> : <small>Nadie</small>}</span></li>;
    })}</ul>
  </>;
}

/* ---------- 4. Comparativa y tarjetas ---------- */
const Up = () => <svg className="qdWrIcon isUp" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 18.5V6M6.5 11.2 12 5.7l5.5 5.5"/></svg>;
const Down = () => <svg className="qdWrIcon isDown" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5.5V18M6.5 12.8l5.5 5.5 5.5-5.5"/></svg>;
const Red = () => <svg className="qdWrIcon" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="3" width="12.5" height="18" rx="2.4" transform="rotate(8 12 12)" fill="#ff2448"/><path d="M8.8 5.3l7.6 1.1" stroke="#fff" strokeOpacity=".6" strokeWidth="1.2" strokeLinecap="round"/></svg>;
const Yellow = () => <svg className="qdWrIcon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.4" y="4.2" width="10.5" height="15.5" rx="2.2" transform="rotate(-10 9 12)" fill="#c98208"/><rect x="9" y="4.2" width="10.5" height="15.5" rx="2.2" transform="rotate(8 14 12)" fill="#ffce3a"/></svg>;
const Dinio = () => <img className="qdWrIcon isPhoto" src="/api/assets/entrenadores/DinioDerio.jpeg?opt=4" alt=""/>;
const CARD: Record<string, [string, () => ReactNode]> = {
  highest: ["Más arriba", Up], lowest: ["Más abajo", Down], firstCoach: ["Entrenador", Red], coachCards: ["Entrenador", Yellow],
  assistantCoachExpulsions: ["2º entrenador", Red], assistantCoachCards: ["2º entrenador", Yellow], firstDelegate: ["Delegado", Red], delegateCards: ["Delegado", Yellow], dinio: ["¿Dimite Dinio?", Dinio],
};
export const CARD_FROM = 1, CARD_EVERY = .85;
export function Tarjetas({lines}: {lines: WrappedLine[]}) {
  const done = lines.filter(l => l.state !== "pending"), pending = lines.filter(l => l.state === "pending");
  return <>
    <h2>Comparativa y tarjetas</h2>
    <ul className="qdWrCards">{done.map((l, i) => {
      const [role, Icon] = CARD[l.key];
      return <li key={l.key} className={"is" + l.state} style={vars({"--i": i, "--d": (CARD_FROM + i * CARD_EVERY).toFixed(2) + "s"})} aria-label={`${l.label}: dijiste ${l.guess}, va ${l.actual}`}>
        <p><Icon/>{role}</p>
        {l.state === "hit" ? <><b>{l.guess}</b><em>+{l.points}</em></> : <><b className="qdWrSaid"><span>{l.guess}</span></b><div><s>{l.guess}</s><b>{l.actual}</b></div></>}
      </li>;
    })}</ul>
    {pending.length > 0 && <p className="qdWrPending"><span>Por decidir</span>{pending.map(l => {const [role, Icon] = CARD[l.key]; return <i key={l.key} aria-label={l.label}><Icon/>{role}</i>})}</p>}
  </>;
}

/* ---------- 5. Total ---------- */
export function Total({me, from, to}: {me: WrappedScore, from: number, to: number}) {
  const parts = [me.player.hits, me.teamPoints, me.extraPoints], sum = me.total || 1, names = ["Quiniela", "Posiciones", "Comparativa"];
  return <>
    <h2>Tu total</h2>
    <b className="qdWrNeon qdWrTotal"><Count parts={parts} ms={900} delays={[400, 1500, 2600]}/></b>
    <div className="qdWrTube" aria-hidden="true">{parts.map((p, i) => p > 0 && <i key={i} className={"c" + i} style={vars({"--w": p / sum, "--i": i})}/>)}</div>
    <ul className="qdWrParts">{parts.map((p, i) => <li key={i} className={"c" + i} style={vars({"--i": i})}><b>{i ? "+" : ""}{p}</b><small>{names[i]}</small></li>)}</ul>
    <p className={"qdWrJump " + (to < from ? "isUp" : to > from ? "isDown" : "")}>{to === from ? <>Sigues <b>{to}º</b></> : <><span>{from}º</span><svg viewBox="0 0 40 16" aria-label="pasas a"><path d="M2 8h34M29 2l7 6-7 6"/></svg><b>{to}º</b></>}</p>
  </>;
}

/* ---------- 6. Clasificación ---------- */
/** Cambio de cifra con fundido: la anterior se va difuminada hacia arriba y la nueva entra desde abajo. */
function Swap({from, to, on, delay = 0}: {from: ReactNode, to: ReactNode, on: boolean, delay?: number}) {
  return <span className={"qdWrSwap" + (on ? " isOn" : "")} style={vars({"--d": delay + "ms"})}><em aria-hidden={on}>{from}</em><em aria-hidden={!on}>{to}</em></span>;
}
const ROW = 56;
export function Clasificacion({before, after, meId, onAgain, onClose}: {before: Ranked[], after: Ranked[], meId: string, onAgain: () => void, onClose: () => void}) {
  const [moved, setMoved] = useState(false), [settled, setSettled] = useState(false), [open, setOpen] = useState<string | null>(null), [detail, setDetail] = useState(0), board = useRef<HTMLDivElement>(null);
  const place = useMemo(() => new Map(after.map((s, i) => [s.player.userId, i])), [after]);
  useEffect(() => {const a = setTimeout(() => setMoved(true), 1500), b = setTimeout(() => setSettled(true), 3600); return () => {clearTimeout(a); clearTimeout(b)}}, []);
  // Si tu fila acaba fuera de la pantalla, la vista la acompaña.
  useLayoutEffect(() => {
    const scroller = board.current?.closest<HTMLElement>(".qdWrScene"), i = place.get(meId);
    if (!moved || !scroller || !board.current || i === undefined) return;
    const top = board.current.offsetTop + i * ROW;
    if (top + ROW > scroller.scrollTop + scroller.clientHeight - 24) scroller.scrollTo({top: top - scroller.clientHeight / 2, behavior: calm() ? "auto" : "smooth"});
  }, [moved, meId, place]);
  // El desglose crece con los aciertos de cada persona: las filas de abajo se apartan lo que mida.
  useLayoutEffect(() => {const box = board.current?.querySelector<HTMLElement>(".qdWrDetail"); setDetail(box ? box.offsetHeight + 6 : 0)}, [open]);
  const openAt = open ? moved ? place.get(open)! : before.findIndex(s => s.player.userId === open) : -1;
  return <>
    <h2 className="qdWrTitleSwap"><Swap from="Ahora" to="Si acabase hoy" on={moved}/></h2>
    <div ref={board} className={"qdWrBoard qdWrInteractive" + (settled ? " isSettled" : "")} style={{height: before.length * ROW + detail}}>
      {before.map((s, from) => {
        const id = s.player.userId, target = place.get(id)!, at = moved ? target : from, y = at * ROW + (openAt >= 0 && at > openAt ? detail : 0);
        const move = s.rank - after[target].rank, isOpen = open === id, wait = Math.abs(target - from) * 25, delay = settled ? 0 : 250 + wait;
        return <div key={id} className={"qdWrRow" + (id === meId ? " isMe" : "") + (isOpen ? " isOpen" : "")} style={{transform: `translateY(${y}px)`, transitionDelay: moved && !settled ? wait + "ms" : "0ms", zIndex: id === meId ? 2 : 1}}>
          <button type="button" className="qdWrRowHead" style={vars({"--i": from})} onClick={() => {setMoved(true); setSettled(true); setOpen(isOpen ? null : id)}} aria-expanded={isOpen}>
            <span className="qdWrRank"><Swap from={s.rank} to={after[target].rank} on={moved} delay={delay}/></span>
            <Avatar p={s.player}/>
            <span className="qdWrName">{s.player.name}</span>
            <span className={"qdWrMove " + (move > 0 ? "up" : "down")}>{moved && move !== 0 && <i>{move > 0 ? "▲" : "▼"}{Math.abs(move)}</i>}</span>
            <b className="qdWrPts"><Swap from={s.player.hits} to={s.total} on={moved} delay={delay}/></b>
            <svg className="qdWrChevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 9.5 5 5 5-5"/></svg>
          </button>
          {isOpen && <div className="qdWrDetail">
            <p><span>Quiniela</span><b>{s.player.hits}</b></p>
            <p><span>Posiciones</span><b>+{s.teamPoints}</b></p>
            <p><span>Comparativa y tarjetas</span><b>+{s.extraPoints}</b></p>
            <p className="qdWrDetailHits">{[...s.teams, ...s.extras].filter(l => l.state === "hit").map(l => <i key={l.key}>{l.label}</i>)}</p>
          </div>}
        </div>;
      })}
    </div>
    <div className="qdWrActions"><button type="button" className="qdWrGhost" onClick={onAgain}>Ver otra vez</button><button type="button" className="qdWrGo" onClick={onClose}>Cerrar</button></div>
    <p className="qdWrFine">Simulación: estos puntos se suman al acabar la temporada.</p>
  </>;
}
