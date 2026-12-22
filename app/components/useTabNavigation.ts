"use client";
import {startTransition,useEffect,useLayoutEffect,useRef,useState} from "react";
import type {MainTab} from "./BottomNavigation";

const HOME:MainTab="inicio";
const TABS:MainTab[]=["inicio","quiniela","pronosticos","clasificacion","mas"];
const isTab=(value:unknown):value is MainTab=>TABS.includes(value as MainTab);
const tabFromState=(state:unknown):MainTab=>{
  const value=(state as {qdTab?:unknown}|null)?.qdTab;
  return isTab(value)?value:HOME;
};
/** `/?tab=quiniela` (notifications, home-screen shortcuts) opens that tab. */
export const tabFromUrl=(href:string):MainTab|null=>{
  try{const value=new URL(href,"https://quiniderio.local").searchParams.get("tab");return isTab(value)?value:null}catch{return null}
};

/**
 * Tabs keep at most one history entry above Inicio, so the Android back
 * button/gesture returns to Inicio instead of closing the installed app,
 * and a second back from Inicio leaves as usual. The hash is never touched:
 * Supabase recovery links rely on it.
 */
export default function useTabNavigation(){
  const [tab,setTab]=useState<MainTab>(HOME);
  /**
   * Every tab stays rendered in a hidden <Activity>, so a tap shows it at once.
   * A tab gets a fresh copy (its key changes) when the user leaves it, prepared in
   * the background, so coming back still starts on the current round as before.
   */
  const [tabKeys,setTabKeys]=useState<Record<MainTab,number>>({inicio:0,quiniela:0,pronosticos:0,clasificacion:0,mas:0});
  const renew=(t:MainTab)=>setTabKeys(k=>({...k,[t]:k[t]+1}));
  const dashboardRef=useRef<HTMLElement>(null);
  const tabRef=useRef<MainTab>(HOME);
  tabRef.current=tab;
  const scrollToTop=(behavior:ScrollBehavior)=>{
    dashboardRef.current?.scrollTo({top:0,behavior});
    window.scrollTo({top:0,behavior});
  };
  /**
   * The new tab renders as a transition: the bar answers the tap at once and the
   * content swaps in as soon as it is ready, with a short fade (CSS, opacity only,
   * so the document scroller is never transformed).
   */
  const changeTab=(next:MainTab)=>{startTransition(()=>setTab(next))};
  const navigateTab=(next:MainTab)=>{
    const current=tabRef.current;
    if(next===current){
      renew(current);
      scrollToTop(window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth");
      return;
    }
    if(next===HOME&&tabFromState(history.state)!==HOME){
      // Reuse the existing Inicio entry so forward history never piles up.
      history.back();
      changeTab(HOME);
      tabRef.current=HOME;
      return;
    }
    if(current===HOME)history.pushState({qdTab:next},"");
    else history.replaceState({qdTab:next},"");
    changeTab(next);
    tabRef.current=next;
  };
  const navigateRef=useRef(navigateTab);
  navigateRef.current=navigateTab;
  useEffect(()=>{
    const requested=tabFromUrl(location.href);
    // A reload on a pushed entry starts on Inicio; drop the stale tab marker and any ?tab=.
    if(requested||tabFromState(history.state)!==HOME){
      const clean=requested?location.pathname+location.hash:undefined;
      history.replaceState({qdTab:HOME},"",clean);
    }
    if(requested&&requested!==HOME)navigateRef.current(requested);
    const onPop=(event:PopStateEvent)=>{
      const next=tabFromState(event.state);
      if(next!==tabRef.current){startTransition(()=>setTab(next));tabRef.current=next}
    };
    // A notification tapped while the app is already open.
    const onWorkerMessage=(event:MessageEvent)=>{
      if(event.data?.type!=="OPEN_URL")return;
      const next=tabFromUrl(String(event.data.url||""));
      if(next)navigateRef.current(next);
    };
    window.addEventListener("popstate",onPop);
    navigator.serviceWorker?.addEventListener("message",onWorkerMessage);
    return()=>{
      window.removeEventListener("popstate",onPop);
      navigator.serviceWorker?.removeEventListener("message",onWorkerMessage);
    };
  },[]);
  // Once a tab is hidden, prepare a fresh copy of it in the background.
  const shownTab=useRef<MainTab>(HOME);
  useEffect(()=>{
    const left=shownTab.current;shownTab.current=tab;
    if(left!==tab)startTransition(()=>renew(left));
  },[tab]);
  // The document owns scrolling on desktop and installed mobile apps.
  useLayoutEffect(()=>{
    scrollToTop("instant");
  },[tab]);
  return {tab,navigateTab,dashboardRef,tabKeys};
}
