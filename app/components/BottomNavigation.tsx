"use client";
import {useEffect,useLayoutEffect,useRef,useState} from "react";
import type {CSSProperties,ReactNode} from "react";
import {createPortal,flushSync} from "react-dom";
import "./bottom-navigation.css";
import {NieveBarra,useNavidad} from "./Navidad";
export type MainTab="inicio"|"quiniela"|"pronosticos"|"clasificacion"|"mas";
const items:[MainTab,string,ReactNode][]=[
  ["inicio","Inicio",<HomeIcon key="i"/>],
  ["quiniela","Quiniela",<TargetIcon key="q"/>],
  ["pronosticos","Pronósticos",<UsersIcon key="p"/>],
  ["clasificacion","Clasificación",<StandingsIcon key="c"/>],
  ["mas","Mi cuenta",<AccountIcon key="m"/>]
];
export default function BottomNavigation({tab,onNavigate}:{tab:MainTab,onNavigate:(tab:MainTab)=>void}){
  const [mounted,setMounted]=useState(false);
  const navidad=useNavidad();
  useEffect(()=>setMounted(true),[]);
  // La barra marca la pestaña pulsada al instante, sin esperar a que se pinte su contenido.
  const [pressed,setPressed]=useState<MainTab|null>(null);
  const [prevTab,setPrevTab]=useState(tab);
  if(prevTab!==tab){setPrevTab(tab);setPressed(null)}
  const shown=pressed??tab;
  const active=items.findIndex(([id])=>id===shown);
  const go=(id:MainTab)=>{if(id!==tab)flushSync(()=>setPressed(id));onNavigate(id)};
  const navRef=useRef<HTMLElement|null>(null);
  const [marker,setMarker]=useState<{x:number,w:number}|null>(null);
  // Each tab is as wide as its label plus an equal share of the spare room, so the gaps between labels
  // look even ("Inicio" is short, "Clasificación" long). The marker follows the active tab's real box.
  useLayoutEffect(()=>{
    const nav=navRef.current;if(!nav)return;
    const measure=()=>{const b=nav.querySelectorAll("button")[active] as HTMLElement|undefined;if(b)setMarker(m=>m&&m.x===b.offsetLeft&&m.w===b.offsetWidth?m:{x:b.offsetLeft,w:b.offsetWidth})};
    measure();
    const ro=typeof ResizeObserver==="undefined"?null:new ResizeObserver(measure);ro?.observe(nav);
    void document.fonts?.ready.then(measure);
    return()=>ro?.disconnect();
  },[active,mounted]);
  const indicatorStyle={"--active-index":active,...(marker?{"--qd-ind-x":marker.x+"px","--qd-ind-w":marker.w+"px"}:{})} as CSSProperties;
  if(!mounted)return null;
  // Keep the fixed dock outside the scrolling/animated dashboard. In iOS PWAs,
  // that ancestor can clip or rebase a fixed child during startup and tab changes.
  return createPortal(<><nav ref={navRef} className={"liquidNav qdMotionNav"+(marker?" qdNavMeasured":"")} aria-label="Navegación principal" style={indicatorStyle}>
    <span className="navIndicator" aria-hidden="true"/>
    {items.map(([id,label,icon])=><button type="button" key={id} aria-label={label}
      aria-current={shown===id?"page":undefined} className={shown===id?"active":""} onClick={()=>go(id)}>
      <span className="navIcon">{icon}</span><small>{label}</small>
    </button>)}
    {navidad&&<NieveBarra/>}
  </nav></>,document.body);
}
function HomeIcon(){return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3Z"/></svg>}
function TargetIcon(){return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 7a5 5 0 1 0 5 5"/><path d="M12 11a1 1 0 1 0 1 1"/><path d="m14.5 9.5 5-5"/><path d="M17 4.5h2.5V7"/></svg>}
function UsersIcon(){return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2.5 20v-1.5A4.5 4.5 0 0 1 7 14h2a4.5 4.5 0 0 1 4.5 4.5V20M14 14h1.5a4 4 0 0 1 4 4V20"/></svg>}
function StandingsIcon(){return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 20V10h4v10M10 20V4h4v16M16 20v-7h4v7M2 20h20"/></svg>}
function AccountIcon(){return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>}
