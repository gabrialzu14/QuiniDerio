"use client";

import {useEffect, useRef, useState} from "react";
import {createPortal} from "react-dom";
import {supabase} from "../lib/supabase";
import {wrappedExpired, type WrappedPlayer, type WrappedSnapshot} from "../lib/wrapped";
import usePageScrollLock from "./usePageScrollLock";
import WrappedStory from "./WrappedStory";

const OTHER_DIALOG = '[aria-modal="true"],.roundPendingOverlay,.pushPromptBackdrop,.assistantPredictionOverlay';
const SEEN_KEY = "quiniderio-wrapped-seen";
const AFTER_OTHERS_EVENTS = ["quiniderio-david-popup-closed", "quiniderio-suspended-popup-closed", "quiniderio-coach-popup-closed", "quiniderio-first-coach-popup-closed", "quiniderio-farewell-popup-closed"];
/** Lanzar este evento abre el repaso de nuevo (botón de Inicio). */
export const OPEN_WRAPPED_EVENT = "quiniderio-open-wrapped";

/** Estado compartido con el botón de Inicio: solo aparece cuando el jugador ya lo ha visto y sigue vigente. */
/* El último estado se guarda en el móvil para que el botón salga en Inicio nada más entrar. */
const REPLAY_KEY = "quiniderio-wrapped-replay";
type ReplayMemo = {id: string, userId: string, until: number};
function readMemo(): ReplayMemo | null {
  try {const m = JSON.parse(localStorage.getItem(REPLAY_KEY) || "null"); return m && m.until > Date.now() ? m : null} catch {return null}
}
let replayable = typeof window !== "undefined" && !!readMemo();
const listeners = new Set<(v: boolean) => void>();
function setReplayable(v: boolean, memo?: {id: string, userId: string, expiresAt?: string}) {
  try {
    if (!v) localStorage.removeItem(REPLAY_KEY);
    else if (memo) localStorage.setItem(REPLAY_KEY, JSON.stringify({id: memo.id, userId: memo.userId, until: memo.expiresAt ? Date.parse(memo.expiresAt) : Date.now() + 864e5 * 30}));
  } catch {}
  if (replayable === v) return; replayable = v; listeners.forEach(fn => fn(v));
}
export function useWrappedReplay(): boolean {
  const [v, setV] = useState(replayable);
  useEffect(() => {setV(replayable); listeners.add(setV); return () => {listeners.delete(setV)}}, []);
  return v;
}

type Loaded = {id: string, snapshot: WrappedSnapshot, players: WrappedPlayer[]};

async function loadWrapped(signal?: AbortSignal): Promise<Loaded | null> {
  const base = supabase.from("quini_wrapped").select("id,data").eq("active", true).order("created_at", {ascending: false}).limit(1);
  const {data: rows, error} = await (signal ? base.abortSignal(signal) : base);
  if (error) throw error;
  const row = rows?.[0];
  if (!row) return null;
  const snap = row.data as WrappedSnapshot;
  if (snap.untilRound || snap.expiresAt) {
    const {data: live, error: e0} = snap.untilRound ? await supabase.from("quini_live_matches").select("status").eq("round", snap.untilRound) : {data: [], error: null};
    if (e0) throw e0;
    if (wrappedExpired(snap, (live || []).map((r: any) => r.status))) return null;
  }
  const [{data: standings, error: e1}, {data: profiles, error: e2}] = await Promise.all([
    supabase.from("quini_standings").select("user_id,username,hits"),
    supabase.from("quini_public_profiles").select("user_id,username,season,dinio,has_profile_pic"),
  ]);
  if (e1 || e2) throw e1 || e2;
  const byId = new Map((profiles || []).map((p: any) => [p.user_id, p]));
  const players: WrappedPlayer[] = (standings || []).map((s: any) => {
    const p: any = byId.get(s.user_id) || {};
    return {userId: s.user_id, name: s.username || p.username || "—", hits: Number(s.hits) || 0, season: p.season && typeof p.season === "object" ? p.season : null, dinio: p.dinio || "", hasPic: !!p.has_profile_pic};
  });
  return {id: row.id, snapshot: row.data as WrappedSnapshot, players};
}

/**
 * «Tras las primeras N jornadas…»: se abre una vez por jugador y versión del repaso
 * (misma tabla de avisos leídos que el resto de ventanas), después de los demás avisos.
 */
export default function WrappedPopup() {
  const [userId, setUserId] = useState("");
  const [data, setData] = useState<Loaded | null>(null);
  const identity = useRef("");
  const opened = useRef(false);
  usePageScrollLock(!!data);

  useEffect(() => {
    let active = true, observed = false;
    const sync = (id: string) => {if (!active || identity.current === id) return; identity.current = id; opened.current = false; setData(null); setUserId(id); if (readMemo()?.userId !== id) setReplayable(false)};
    const {data: {subscription}} = supabase.auth.onAuthStateChange((_e, session) => {observed = true; sync(session?.user?.id || "")});
    void supabase.auth.getSession().then(({data: {session}}) => {if (!observed) sync(session?.user?.id || "")}).catch(() => {});
    return () => {active = false; identity.current = ""; subscription.unsubscribe()};
  }, []);

  // Apertura a mano desde Mi cuenta, aunque ya se haya visto.
  useEffect(() => {
    const open = () => {if (opened.current) return; void loadWrapped().then(d => {if (d && !opened.current) {opened.current = true; setData(d)}}).catch(() => {})};
    window.addEventListener(OPEN_WRAPPED_EVENT, open);
    return () => window.removeEventListener(OPEN_WRAPPED_EVENT, open);
  }, []);

  // El botón de Inicio se decide al momento, sin esperar a que toque enseñar el pop-up.
  useEffect(() => {
    if (!userId) return;
    let active = true;
    void (async () => {
      try {
        const loaded = await loadWrapped();
        if (!active || identity.current !== userId) return;
        if (!loaded) {setReplayable(false); return}
        const memo = {id: loaded.id, userId, expiresAt: loaded.snapshot.expiresAt};
        try {if (sessionStorage.getItem(SEEN_KEY) === loaded.id + ":" + userId) {setReplayable(true, memo); return}} catch {}
        const {data: ack, error} = await supabase.from("quini_announcement_acknowledgements").select("announcement_id").eq("user_id", userId).eq("announcement_id", loaded.id);
        if (!active || identity.current !== userId || error) return;
        setReplayable(!!ack?.length, memo);
      } catch {}
    })();
    return () => {active = false};
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    let active = true, checking = false, done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();
    const blocked = () => document.body.classList.contains("qd-entering") || !!document.querySelector(OTHER_DIALOG);
    const schedule = (ms: number) => {if (timer) clearTimeout(timer); if (active && !done) timer = setTimeout(() => void check(), ms)};
    const check = async () => {
      if (!active || done || checking || opened.current || document.hidden) return;
      if (blocked()) {schedule(900); return}
      checking = true;
      try {
        const loaded = await loadWrapped(controller.signal);
        if (!active || identity.current !== userId) return;
        if (!loaded) {done = true; return}
        try {if (sessionStorage.getItem(SEEN_KEY) === loaded.id + ":" + userId) {done = true; return}} catch {}
        const {data: ack, error} = await supabase.from("quini_announcement_acknowledgements").select("announcement_id")
          .eq("user_id", userId).eq("announcement_id", loaded.id).abortSignal(controller.signal);
        if (!active || identity.current !== userId) return;
        if (error || !Array.isArray(ack)) {schedule(5000); return}
        if (ack.length) {done = true; return}
        if (!loaded.players.some(p => p.userId === userId)) {done = true; return}
        if (document.hidden || blocked()) {schedule(900); return}
        opened.current = true; setData(loaded);
      } catch {if (active) schedule(5000)} finally {checking = false}
    };
    const resume = () => schedule(1200);
    const events = ["focus", "online", ...AFTER_OTHERS_EVENTS];
    schedule(3200);
    events.forEach(e => window.addEventListener(e, resume));
    document.addEventListener("visibilitychange", resume);
    return () => {active = false; controller.abort(); if (timer) clearTimeout(timer); events.forEach(e => window.removeEventListener(e, resume)); document.removeEventListener("visibilitychange", resume)};
  }, [userId]);

  const close = async () => {
    const id = identity.current, current = data;
    opened.current = false; setData(null);
    if (id && current) setReplayable(true, {id: current.id, userId: id, expiresAt: current.snapshot.expiresAt});
    window.dispatchEvent(new Event("quiniderio-wrapped-popup-closed"));
    if (!id || !current) return;
    try {sessionStorage.setItem(SEEN_KEY, current.id + ":" + id)} catch {}
    try {
      const {data: {user}} = await supabase.auth.getUser();
      if (user?.id !== id) return;
      await supabase.from("quini_announcement_acknowledgements").upsert({user_id: id, announcement_id: current.id}, {onConflict: "user_id,announcement_id", ignoreDuplicates: true});
    } catch {/* puede volver a salir una vez en otra visita */}
  };

  if (!data || typeof document === "undefined") return null;
  return createPortal(<WrappedStory snapshot={data.snapshot} players={data.players} meId={userId} onDone={() => void close()}/>, document.body);
}
