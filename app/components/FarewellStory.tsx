"use client";

import {useCallback, useEffect, useRef, useState} from "react";
import {FAREWELL_PHOTO_MS, FAREWELL_STORY as story, canSkipForward, clampVolume, closeVisible, gestureTarget, nextPhoto, previousPhoto, progressWidths, stepVolume} from "../lib/farewell-story";
import "./farewell-story-popup.css";

type Stage = "intro" | "story";

/**
 * Two-step surprise: a short message with a "Cuéntame" button, then a full-screen
 * photo story. The tap on the button is the user gesture that lets the song start with sound.
 */
export default function FarewellStory({onDone}: {onDone: () => void}) {
  const [stage, setStage] = useState<Stage>("intro");
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [introGone, setIntroGone] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  // iPhone browsers ignore the page's volume (the phone's own buttons control it): there the slider is not shown.
  const [volumeControl, setVolumeControl] = useState(false);
  const [hint, setHint] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [finished, setFinished] = useState(false);
  const count = story.photos.length;
  const audio = useRef<HTMLAudioElement>(null);
  const goButton = useRef<HTMLButtonElement>(null);
  const modal = useRef<HTMLElement>(null);
  const storyRef = useRef<HTMLDivElement>(null);
  const bars = useRef<(HTMLElement | null)[]>([]);
  const live = useRef({index: 0, elapsed: 0, held: false, last: 0, wantSound: false, muted: false, finished: false, volume: 1, lastVolume: 1});
  const gesture = useRef({x: 0, y: 0, t: 0, moved: false});
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (fn: () => void, ms: number) => {timers.current.push(setTimeout(fn, ms))};
  const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Photos and song load while the message is on screen. Silent autoplay is allowed everywhere,
  // so the button only has to remove the silence.
  useEffect(() => {
    story.photos.forEach(src => {const img = new Image(); img.src = src});
    const el = audio.current;
    if (el) {
      el.volume = 0.5; setVolumeControl(Math.abs(el.volume - 0.5) < 0.01); el.volume = 1;
      el.muted = true; el.load(); void el.play()?.catch(() => {/* primed again by the button */});
    }
    modal.current?.focus({preventScroll: true}); // el foco va al cuadro, no al botón: así Cuéntame no aparece «seleccionado»
    return () => {timers.current.forEach(clearTimeout); el?.pause()};
  }, []);

  const paint = useCallback(() => {
    const widths = progressWidths(live.current.index, live.current.elapsed, count);
    widths.forEach((w, i) => {const bar = bars.current[i]; if (bar) bar.style.width = w + "%"});
  }, [count]);

  const go = useCallback((target: number) => {
    live.current.index = Math.max(0, Math.min(count - 1, target));
    live.current.elapsed = 0;
    setIndex(live.current.index);
    paint();
  }, [count, paint]);
  // First pass: mandatory, only the clock moves forward. When the last photo ends the story restarts and
  // the close button stays fixed (`finished`); from then on swiping or tapping forward is free and loops.
  const advance = useCallback((manual: boolean) => {
    const l = live.current;
    if (manual && !canSkipForward(l.finished)) return;
    if (l.index < count - 1) {go(l.index + 1); return}
    if (!l.finished) {l.finished = true; setFinished(true)}
    go(nextPhoto(l.index, count, true));
  }, [count, go]);
  const forward = useCallback(() => advance(true), [advance]);
  const backward = useCallback(() => go(previousPhoto(live.current.index)), [go]);

  // One clock for the progress bars: 5 s per photo, paused while the finger is held down.
  useEffect(() => {
    if (stage !== "story") return;
    let frame = 0;
    live.current.last = performance.now();
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = now - live.current.last; live.current.last = now;
      if (live.current.held || document.hidden) return;
      live.current.elapsed += dt;
      if (live.current.elapsed >= FAREWELL_PHOTO_MS) advance(false); else paint();
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [stage, advance, paint]);

  const showHint = (ms: number) => {setHint(true); later(() => setHint(false), ms)};

  const start = () => {
    const button = goButton.current, el = audio.current;
    const rect = button?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2, y = rect ? rect.top + rect.height / 2 : window.innerHeight * .7;
    const far = Math.max(Math.hypot(x, y), Math.hypot(window.innerWidth - x, y), Math.hypot(x, window.innerHeight - y), Math.hypot(window.innerWidth - x, window.innerHeight - y));
    storyRef.current?.style.setProperty("--fw-x", x + "px");
    storyRef.current?.style.setProperty("--fw-y", y + "px");
    storyRef.current?.style.setProperty("--fw-r", Math.ceil(far * 1.05) + "px");
    live.current = {...live.current, index: 0, elapsed: 0, held: false, muted: false, finished: false};
    setIndex(0); setMuted(false); setStage("story");
    requestAnimationFrame(() => requestAnimationFrame(() => setOpen(true)));
    later(() => setIntroGone(true), reduced() ? 300 : 760);
    // This tap is the permission the browser requires for sound: remove the silence and start from the beginning.
    if (el) {
      el.muted = false; el.volume = 1;
      try {el.currentTime = 0} catch {/* not seekable yet */}
      void el.play()?.catch(() => {live.current.wantSound = true});
      later(() => {if (!live.current.muted && (el.paused || el.currentTime === 0)) live.current.wantSound = true}, 400);
    }
    showHint(4200);
  };

  // If the browser still blocked the sound, the next touch inside the story starts it (no hunting for the speaker).
  const unlockSound = () => {
    const el = audio.current;
    if (!live.current.wantSound || live.current.muted || !el) return;
    el.muted = false;
    void el.play().then(() => {live.current.wantSound = false}).catch(() => {/* retry on the next touch */});
  };

  /** The speaker button brings back the volume the player had before silencing it (taken when they start to move the control). */
  const rememberVolume = () => {if (live.current.volume > 0) live.current.lastVolume = live.current.volume};
  /** Volume 0 is the same as muted; any other value turns the sound back on. */
  const applyVolume = (value: number) => {
    const el = audio.current, next = clampVolume(value), silent = next === 0;
    live.current.volume = next; live.current.muted = silent; live.current.wantSound = false;
    setVolume(next); setMuted(silent); setHint(false);
    if (el) {el.volume = next; el.muted = silent; if (!silent && el.paused) void el.play().catch(() => {})}
  };
  const toggleMute = () => {
    if (volumeControl) {
      if (live.current.muted) applyVolume(live.current.lastVolume || 1);
      else {rememberVolume(); applyVolume(0)}
      return;
    }
    // iPhone: only the sound can be switched off from the page.
    const el = audio.current, next = !live.current.muted;
    live.current.muted = next; live.current.wantSound = false; setMuted(next); setHint(false);
    if (el) {el.muted = next; if (!next && el.paused) void el.play().catch(() => {})}
  };

  const finish = () => {
    if (leaving) return;
    setLeaving(true);
    later(() => {audio.current?.pause(); onDone()}, reduced() ? 0 : 260);
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    unlockSound();
    if ((event.target as HTMLElement).closest("button, input")) return;
    gesture.current = {x: event.clientX, y: event.clientY, t: performance.now(), moved: false};
    live.current.held = true;
    storyRef.current?.classList.add("isHeld");
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (Math.abs(event.clientX - gesture.current.x) > 12 || Math.abs(event.clientY - gesture.current.y) > 12) gesture.current.moved = true;
  };
  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!live.current.held) return;
    live.current.held = false;
    storyRef.current?.classList.remove("isHeld");
    const box = event.currentTarget.getBoundingClientRect();
    const action = gestureTarget(event.clientX - gesture.current.x, event.clientY - gesture.current.y, performance.now() - gesture.current.t, gesture.current.moved, event.clientX - box.left, box.width);
    if (action === "next") forward(); else if (action === "previous") backward();
  };
  const onPointerCancel = () => {live.current.held = false; storyRef.current?.classList.remove("isHeld")};

  // Keyboard: arrows move through the photos; Escape deliberately does nothing (the close button only exists on the last photo).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Tab") {event.preventDefault(); (stage === "intro" ? goButton.current : storyRef.current)?.focus({preventScroll: true}); return}
      if (event.key === "Escape") {event.preventDefault(); return}
      if (stage !== "story") return;
      unlockSound();
      if (event.key === "ArrowRight") forward();
      if (event.key === "ArrowLeft") backward();
      if (volumeControl && (event.key === "ArrowUp" || event.key === "ArrowDown")) {event.preventDefault(); rememberVolume(); applyVolume(stepVolume(live.current.volume, event.key === "ArrowUp" ? 1 : -1))}
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });
  useEffect(() => {if (stage === "story") storyRef.current?.focus({preventScroll: true})}, [stage]);

  return (
    <>
      <audio ref={audio} src={story.song} preload="auto" loop aria-hidden="true"/>
      {!introGone ? <div className={"qdFwOverlay" + (stage === "story" ? " isHandOff" : "")} aria-hidden={stage === "story"}>
        <div className="qdFwGlow" aria-hidden="true"/>
        <section ref={modal} tabIndex={-1} className="qdFwModal" role="dialog" aria-modal="true" aria-labelledby="qdFwTitle">
          <span className="qdFwEyebrow">QUINIDERIO</span>
          <h2 id="qdFwTitle" className="qdFwTitle">
            <span className="qdFwLine isOne">Primero gana la derecha</span><br/>
            <span className="qdFwLine isTwo">y ahora esto<span className="qdFwDots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></span>
          </h2>
          <span className="qdFwAction"><button ref={goButton} className="qdFwButton" type="button" onClick={start} disabled={stage === "story"}><span>Cuéntame</span><svg className="qdFwArrow" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></span>
        </section>
      </div> : null}
      <div ref={storyRef} tabIndex={-1} className={"qdFwStory" + (stage === "story" ? " isMounted" : "") + (open ? " isOpen" : "") + (leaving ? " isLeaving" : "")} role="dialog" aria-modal="true" aria-label="Fotos" aria-hidden={stage !== "story"}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel}>
        <div className="qdFwSlides">
          {story.photos.map((src, i) => <div key={src} className={"qdFwSlide" + (i === index ? " isOn" : "") + (i % 2 ? " isAlt" : "") + (i === 0 ? " isFit" : "") + (i === 0 && open ? " isFirst" : "")}>
            {i === 0 ? <img className="qdFwBg" src={src} alt="" draggable={false}/> : null}
            <img className={i === 0 ? "qdFwFg" : undefined} src={src} alt={"Foto " + (i + 1)} draggable={false}/>
          </div>)}
        </div>
        <div className="qdFwShade" aria-hidden="true"/>
        <div className="qdFwBars" aria-hidden="true">{story.photos.map((src, i) => <i key={src} style={{"--i": i} as React.CSSProperties}><em ref={node => {bars.current[i] = node}}/></i>)}</div>
        <div className="qdFwTop">
          {volumeControl ? <input className="qdFwVolume" type="range" min={0} max={100} step={1} value={Math.round(volume * 100)} aria-label="Volumen" aria-valuetext={Math.round(volume * 100) + " %"} onPointerDown={rememberVolume} style={{"--v": Math.round(volume * 100) + "%"} as React.CSSProperties} onChange={event => applyVolume(Number(event.currentTarget.value) / 100)}/> : null}
          <button type="button" className="qdFwIcon" aria-label={muted ? "Activar el sonido" : "Silenciar"} onClick={toggleMute}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/>{muted ? <path d="m16 9 5 6m0-6-5 6"/> : volume < 0.5 ? <path d="M15.5 8.5a5 5 0 0 1 0 7"/> : <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a9 9 0 0 1 0 12"/>}</svg>
          </button>
          <button type="button" className={"qdFwIcon qdFwClose" + (closeVisible(index, count, finished) ? " isShown" : "")} aria-label="Cerrar" tabIndex={closeVisible(index, count, finished) ? 0 : -1} aria-hidden={!closeVisible(index, count, finished)} onClick={finish}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
          </button>
        </div>
        <div className={"qdFwHint" + (hint ? " isShown" : "")} role="status" aria-live="polite">
          <span className="qdFwEq" aria-hidden="true"><i/><i/><i/><i/></span>
          <span><b>Sube el volumen</b><small>para escuchar la canción</small></span>
        </div>
      </div>
    </>
  );
}
