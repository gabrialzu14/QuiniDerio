"use client";

import {useEffect, useRef, useState} from "react";
import {createPortal} from "react-dom";
import {supabase} from "../lib/supabase";
import {FAREWELL_STORY as story} from "../lib/farewell-story";
import usePageScrollLock from "./usePageScrollLock";
import FarewellStory from "./FarewellStory";

const OTHER_DIALOG = '[aria-modal="true"],.roundPendingOverlay,.pushPromptBackdrop,.assistantPredictionOverlay';
const SEEN_KEY = "quiniderio-farewell-story-seen";
/** Tied to the announcement version: publishing a new version shows it again even in the same browser session. */
const seenValue = (userId: string) => story.announcementId + ":" + userId;
/** Every other notice goes first; this one waits for them and for the first screen to settle. */
const AFTER_OTHERS_EVENTS = ["quiniderio-david-popup-closed", "quiniderio-suspended-popup-closed", "quiniderio-coach-popup-closed", "quiniderio-first-coach-popup-closed"];

/**
 * One-time surprise for every signed-in player. The server remembers it on every device
 * (same acknowledgement table as the other notices); it is confirmed when the last photo is closed.
 */
export default function FarewellStoryPopup() {
  const [userId, setUserId] = useState("");
  const [open, setOpen] = useState(false);
  const identity = useRef("");
  const opened = useRef(false);
  const acknowledged = useRef(new Set<string>());
  usePageScrollLock(open);

  useEffect(() => {
    let active = true, observed = false;
    const sync = (id: string) => {
      if (!active || identity.current === id) return;
      identity.current = id; opened.current = false; setOpen(false); setUserId(id);
    };
    const {data: {subscription}} = supabase.auth.onAuthStateChange((_event, session) => {observed = true; sync(session?.user?.id || "")});
    void supabase.auth.getSession().then(({data: {session}}) => {if (!observed) sync(session?.user?.id || "")}).catch(() => {/* the next auth event retries */});
    return () => {active = false; identity.current = ""; subscription.unsubscribe()};
  }, []);

  useEffect(() => {
    if (!userId) return;
    let active = true, checking = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();
    const seenHere = () => {try {return sessionStorage.getItem(SEEN_KEY) === seenValue(userId)} catch {return false}};
    const blocked = () => document.body.classList.contains("qd-entering") || !!document.querySelector(OTHER_DIALOG);
    const schedule = (delay: number) => {
      if (timer) clearTimeout(timer);
      if (active) timer = setTimeout(() => void check(), delay);
    };
    const check = async () => {
      if (!active || checking || opened.current || acknowledged.current.has(userId) || seenHere() || document.hidden) return;
      if (blocked()) {schedule(900); return}
      checking = true;
      try {
        const {data, error} = await supabase.from("quini_announcement_acknowledgements")
          .select("announcement_id").eq("user_id", userId).eq("announcement_id", story.announcementId)
          .abortSignal(controller.signal);
        if (!active || identity.current !== userId) return;
        if (error || !Array.isArray(data)) {schedule(5000); return}
        if (data.length) {acknowledged.current.add(userId); return}
        // Another notice may have opened while the request was in flight.
        if (document.hidden || blocked()) {schedule(900); return}
        opened.current = true; setOpen(true);
      } catch {if (active) schedule(5000)} finally {checking = false}
    };
    const resume = () => schedule(1200);
    const events = ["focus", "online", ...AFTER_OTHERS_EVENTS];
    schedule(2600);
    events.forEach(event => window.addEventListener(event, resume));
    document.addEventListener("visibilitychange", resume);
    return () => {
      active = false; controller.abort(); if (timer) clearTimeout(timer);
      events.forEach(event => window.removeEventListener(event, resume));
      document.removeEventListener("visibilitychange", resume);
    };
  }, [userId]);

  const done = async () => {
    const id = identity.current;
    opened.current = false; setOpen(false);
    try {sessionStorage.setItem(SEEN_KEY, seenValue(id))} catch {/* private mode */}
    window.dispatchEvent(new Event("quiniderio-farewell-popup-closed"));
    if (!id) return;
    try {
      const {data: {user}, error: authError} = await supabase.auth.getUser();
      if (authError || user?.id !== id) return;
      const {error} = await supabase.from("quini_announcement_acknowledgements").upsert({user_id: id, announcement_id: story.announcementId}, {onConflict: "user_id,announcement_id", ignoreDuplicates: true});
      if (!error) acknowledged.current.add(id);
    } catch {/* not saved: it may appear once more on the next visit, never again in this session */}
  };

  if (!open || typeof document === "undefined") return null;
  return createPortal(<FarewellStory onDone={() => void done()}/>, document.body);
}
