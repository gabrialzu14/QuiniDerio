"use client";
import {useEffect,useLayoutEffect,useMemo,useRef,useState,useSyncExternalStore,type CSSProperties,type RefObject} from "react";
import {esNavidad} from "../lib/navidad";
import {azar,trazarAlmohada,trazarCopete,trazarEscarcha} from "../lib/nieve-trazo";
import "./navidad.css";

const sinCambios=()=>()=>{};
/** En el servidor siempre es false: el tema se decide con la fecha del móvil y no hay desajustes al hidratar. */
export function useNavidad(){return useSyncExternalStore(sinCambios,()=>esNavidad(),()=>false)}
const claro=()=>document.documentElement.dataset.theme==="light";

/* ---------- Nevada de cristales: tres planos de profundidad, 10 s al entrar en la app ---------- */
type Copo={x:number;y:number;v:number;fase:number;giro:number;ang:number;a:number;plano:0|1|2;s:number};
const NEVADA_MS=10000,REENTRADA_MS=60000;
const PLANOS=[{n:46,r:[.7,1.5],v:[20,34]},{n:34,r:[3,4.6],v:[38,58]},{n:12,r:[6,9],v:[66,92]}] as const;

/** Cristal de seis brazos con dos ramitas por brazo, pintado una vez en un lienzo pequeño. */
function cristal(R:number,dpr:number,luz:boolean){
 const glow=R*1.3,lado=Math.ceil((R+glow)*2*dpr),c=document.createElement("canvas");c.width=c.height=lado;
 const x=c.getContext("2d")!;x.translate(lado/2,lado/2);x.scale(dpr,dpr);
 x.strokeStyle=luz?"#7aa6d6":"#f4faff";x.lineCap="round";x.lineWidth=Math.max(.8,R*.16);
 x.shadowColor=luz?"rgba(70,120,190,.45)":"rgba(140,200,255,.95)";x.shadowBlur=glow*dpr*.8;
 x.beginPath();
 for(let i=0;i<6;i++){const g=i*Math.PI/3,cx=Math.cos(g),sy=Math.sin(g);x.moveTo(0,0);x.lineTo(cx*R,sy*R);
  for(const[t,l]of[[.5,.34],[.76,.22]]){const px=cx*R*t,py=sy*R*t;for(const s of[-1,1]){const h=g+s*Math.PI/4;x.moveTo(px,py);x.lineTo(px+Math.cos(h)*R*l,py+Math.sin(h)*R*l)}}}
 x.stroke();x.shadowBlur=0;x.fillStyle=luz?"#9cc2e8":"#fff";x.beginPath();x.arc(0,0,R*.18,0,6.283);x.fill();
 return{c,lado:lado/dpr};
}

function NevadaCristal(){
 const ref=useRef<HTMLCanvasElement|null>(null);
 useEffect(()=>{
  const lienzo=ref.current,ctx=lienzo?.getContext("2d");
  if(!lienzo||!ctx||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  let ancho=0,alto=0,dpr=1,raf=0,previo=0,inicio=0,oculta=0,copos:Copo[]=[],luz=claro();
  let sprites:{c:HTMLCanvasElement;lado:number}[]=[];
  const hacerSprites=()=>{sprites=[3.8,7.5].map(R=>cristal(R,dpr,luz))};
  const nuevo=(plano:0|1|2,y:number):Copo=>{const p=PLANOS[plano],q=Math.random();
   return{x:Math.random()*ancho,y,v:p.v[0]+q*(p.v[1]-p.v[0]),fase:Math.random()*6.28,giro:(Math.random()-.5)*1.4,ang:Math.random()*6.28,a:.45+Math.random()*.55,plano,s:(p.r[0]+q*(p.r[1]-p.r[0]))}};
  const medir=()=>{dpr=Math.min(window.devicePixelRatio||1,2);ancho=window.innerWidth;alto=window.innerHeight;lienzo.width=ancho*dpr;lienzo.height=alto*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);hacerSprites()};
  const pintar=(t:number)=>{
   const dt=Math.min((t-previo)/1000,.05);previo=t;
   const nieva=t-inicio<NEVADA_MS,l=claro();if(l!==luz){luz=l;hacerSprites()}
   ctx.clearRect(0,0,ancho,alto);
   copos=copos.filter(c=>{
    c.y+=c.v*dt;c.x+=Math.sin(t/1100+c.fase)*(8+c.plano*6)*dt;c.ang+=c.giro*dt;
    if(c.y>alto+12){if(!nieva)return false;c.y=-12;c.x=Math.random()*ancho}
    if(c.x>ancho+12)c.x=-12;else if(c.x<-12)c.x=ancho+12;
    // Los cristales cercanos titilan.
    const brillo=c.plano===2?.7+.3*Math.sin(t/260+c.fase*3):1;
    ctx.globalAlpha=c.a*brillo*(c.plano===0?.55:1);
    if(c.plano===0){ctx.fillStyle=luz?"#8fb4dc":"#e8f3ff";ctx.beginPath();ctx.arc(c.x,c.y,c.s,0,6.283);ctx.fill()}
    else{const sp=sprites[c.plano-1],k=c.s/(c.plano===1?3.8:7.5),w=sp.lado*k;ctx.save();ctx.translate(c.x,c.y);ctx.rotate(c.ang);ctx.drawImage(sp.c,-w/2,-w/2,w,w);ctx.restore()}
    return true;
   });
   ctx.globalAlpha=1;
   raf=copos.length?requestAnimationFrame(pintar):0; // sin copos no se gasta batería
  };
  const arrancar=()=>{if(!raf&&copos.length){previo=performance.now();raf=requestAnimationFrame(pintar)}};
  const nevar=()=>{inicio=performance.now();copos=([0,1,2] as const).flatMap(p=>Array.from({length:PLANOS[p].n},()=>nuevo(p,-Math.random()*alto)));arrancar()};
  const visibilidad=()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;oculta=Date.now()}else if(oculta&&Date.now()-oculta>REENTRADA_MS)nevar();else arrancar()};
  medir();nevar();
  window.addEventListener("resize",medir);document.addEventListener("visibilitychange",visibilidad);
  return()=>{cancelAnimationFrame(raf);window.removeEventListener("resize",medir);document.removeEventListener("visibilitychange",visibilidad)};
 },[]);
 return <canvas ref={ref} className="nv-nevada" aria-hidden="true"/>;
}

/** Nevada al entrar en la app (solo en Navidad). */
export function Nevada(){return useNavidad()?<NevadaCristal/>:null}

/* ---------- Nieve en almohadas y guirnalda de luces sobre la barra de navegación ---------- */
const LUCES=["#ff3b5c","#ffd23f","#3df58a","#3fb6ff","#c77dff"];
export function NieveBarra({nav}:{nav:RefObject<HTMLElement|null>}){
 const[caja,setCaja]=useState<{x:number;y:number;w:number;r:number}|null>(null);
 useLayoutEffect(()=>{
  const el=nav.current;if(!el)return;
  const medir=()=>{const b=el.getBoundingClientRect(),r=parseFloat(getComputedStyle(el).borderTopLeftRadius)||24;
   setCaja(c=>c&&c.x===b.left&&c.y===b.top&&c.w===b.width&&c.r===r?c:{x:b.left,y:b.top,w:b.width,r})};
  medir();
  const ro=new ResizeObserver(medir);ro.observe(el);
  const mo=new MutationObserver(medir);mo.observe(document.documentElement,{attributes:true,attributeFilter:["data-nav","data-theme"]});
  window.addEventListener("resize",medir);
  // La barra entra con una animación: se vuelve a medir cuando termina.
  const t=window.setTimeout(medir,900);
  return()=>{ro.disconnect();mo.disconnect();window.removeEventListener("resize",medir);window.clearTimeout(t)};
 },[nav]);
 const w=caja?.w||0,r=caja?.r||24;
 const dibujo=useMemo(()=>{
  if(!w)return null;
  const s=trazarAlmohada({ancho:w,radio:r,semilla:2026,alto:11});
  // Cable con caídas suaves entre clavos y una bombilla en cada caída.
  const x0=r*.9,x1=w-r*.9,tramos=Math.max(6,Math.round((x1-x0)/30)),paso=(x1-x0)/tramos;
  let cable=`M${x0.toFixed(1)} -1`;const bombillas:{x:number;y:number}[]=[];
  for(let i=0;i<tramos;i++){const a=x0+paso*i,b=a+paso,m=(a+b)/2;cable+=`Q${m.toFixed(1)} 7 ${b.toFixed(1)} -1`;bombillas.push({x:m,y:3})}
  return{...s,cable,bombillas};
 },[w,r]);
 if(!caja||!dibujo)return null;
 return <svg className="nv-barra" style={{left:caja.x,top:caja.y-26,width:w}} width={w} height={46} viewBox={`0 -26 ${w} 46`} aria-hidden="true">
  <path className="nv-sombra" d={dibujo.sombra}/>
  <path className="nv-blanco" d={dibujo.nieve}/>
  {dibujo.destellos.map(([x,y],i)=><path key={i} className="nv-destello" d={`M${x} ${y-3}L${x+.7} ${y-.7}L${x+3} ${y}L${x+.7} ${y+.7}L${x} ${y+3}L${x-.7} ${y+.7}L${x-3} ${y}L${x-.7} ${y-.7}Z`} style={{animationDelay:`${-i*.73}s`}}/>)}
  <path className="nv-cable" d={dibujo.cable}/>
  {dibujo.bombillas.map((b,i)=><g key={i} className="nv-bombilla" style={{"--c":LUCES[i%LUCES.length],"--d":`${(i*.14-14).toFixed(2)}s`} as CSSProperties} transform={`translate(${b.x.toFixed(1)} ${b.y})`}>
   <rect x="-1.4" y="-1.6" width="2.8" height="2.4" rx=".5" className="nv-casquillo"/><ellipse cy="3" rx="2.4" ry="3.4" className="nv-cristal"/>
  </g>)}
 </svg>;
}

/* ---------- Copete de nieve en lo alto de algunos botones 1 X 2 ---------- */
/** El azar sale del partido: en cada partido uno o dos botones llevan nieve, y no cambia al pulsar. */
export function CopeteBoton({partido,boton}:{partido:number;boton:number}){
 const activa=useNavidad();
 if(!activa)return null;
 const r=azar(partido*7919+13),dos=r()<.35,elegido=Math.floor(r()*3);
 if(dos?boton===elegido:boton!==elegido)return null;
 const t=trazarCopete(partido*104729+boton*31);
 return <span className="nv-copete" aria-hidden="true"><svg viewBox="0 -1 100 15" preserveAspectRatio="none"><path className="nv-sombra" d={t.sombra}/><path className="nv-blanco" d={t.nieve}/></svg></span>;
}

/* ---------- Nieve colgando por dentro del borde de arriba de una tarjeta ---------- */
const TRAMOS:([number,number]|null)[]=[[0,1],[0,.55],[.42,1],null,[.2,.8],[0,.38]];
export function EscarchaTarjeta({semilla}:{semilla:number}){
 const activa=useNavidad();
 const ref=useRef<HTMLSpanElement|null>(null);
 const[caja,setCaja]=useState<{w:number;r:number}|null>(null);
 useLayoutEffect(()=>{
  const el=ref.current,padre=el?.parentElement;if(!el||!padre)return;
  const medir=()=>{const w=padre.clientWidth,r=parseFloat(getComputedStyle(padre).borderTopLeftRadius)||20;setCaja(c=>c&&c.w===w&&c.r===r?c:{w,r})};
  medir();const ro=new ResizeObserver(medir);ro.observe(padre);return()=>ro.disconnect();
 },[activa]);
 const tramo=TRAMOS[Math.abs(semilla)%TRAMOS.length];
 const t=useMemo(()=>caja&&tramo?trazarEscarcha({ancho:caja.w,radio:caja.r,semilla:semilla*7919+5,alto:5.5,tramo}):null,[caja,tramo,semilla]);
 if(!activa||!tramo)return null;
 return <span ref={ref} className="nv-escarcha" aria-hidden="true">{t&&caja&&<svg width={caja.w} height={24} viewBox={`0 0 ${caja.w} 24`}>
  <path className="nv-sombra" d={t.sombra}/><path className="nv-blanco" d={t.nieve}/>
 </svg>}</span>;
}

/* ---------- Gorro de Papá Noel para el líder de la clasificación ---------- */
/** Va dentro de la fila (no del nombre, que recorta): se coloca sobre la foto midiendo dónde está. */
export function GorroNavidad(){
 const activa=useNavidad();
 const ref=useRef<SVGSVGElement|null>(null);
 useLayoutEffect(()=>{
  const g=ref.current,fila=g?.parentElement,foto=fila?.querySelector(".rankingAvatar");if(!g||!fila||!foto)return;
  if(getComputedStyle(fila).position==="static")fila.style.position="relative";
  const colocar=()=>{const base=fila.getBoundingClientRect(),f=foto.getBoundingClientRect();
   g.style.left=`${f.left-base.left-fila.clientLeft-f.width*.3}px`;g.style.top=`${f.top-base.top-fila.clientTop-f.height*.44}px`;g.style.visibility="visible"};
  colocar();const ro=new ResizeObserver(colocar);ro.observe(fila);return()=>ro.disconnect();
 },[activa]);
 if(!activa)return null;
 return <svg ref={ref} className="nv-gorro" viewBox="0 0 52 40" aria-hidden="true">
  <defs><linearGradient id="nv-gorro-rojo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff4a5f"/><stop offset="1" stopColor="#c2122b"/></linearGradient></defs>
  <path fill="url(#nv-gorro-rojo)" d="M8 30C9 16 18 5 30 4.5C38 4.2 45 9 47 19C44 16.5 41.5 16 39 17C41.5 21 42.5 25.5 42.5 30Z"/>
  <path fill="#9e0d22" opacity=".55" d="M39 17C35.5 15 31.5 15.4 28.5 17C33 19 36.5 24 37 30H42.5C42.5 25.5 41.5 21 39 17Z"/>
  <path fill="#fff" opacity=".35" d="M13 27C14 17 20 10.5 28 8C22 13 18.5 19 18 27Z"/>
  <rect x="4" y="26.5" width="42" height="10.5" rx="5.25" fill="#f8fbff"/>
  <g fill="#dbe8f6"><circle cx="11" cy="33" r="1.6"/><circle cx="19" cy="31" r="1.4"/><circle cx="27" cy="33.4" r="1.7"/><circle cx="35" cy="31.2" r="1.4"/><circle cx="41" cy="33.2" r="1.5"/></g>
  <circle className="nv-pompon" cx="47" cy="20.5" r="5" fill="#f8fbff"/>
 </svg>;
}

/* ---------- Intro de carga: Papá Noel cruza en trineo y abajo esperan el árbol y el muñeco de nieve ---------- */
const RENO="M8 20Q9 14 17 14L32 14Q38 14 39 18Q39 23 34 24L14 24Q8 24 8 20ZM35 15L40 8Q42 4 46 5L50 7.5Q51.5 9.5 48.5 10L44 10L39 17M42 5L39-1M40.5 2L37 1.5M44 4.5L46-1.5M45.2 1.5L48.5 .5M34 23L41 28L44 27M31 24L35 31M13 23L6 27L3 26M16 24L11 31M8.5 18L4.5 16";
const COPITOS=Array.from({length:26},(_,i)=>{const r=azar(900+i);return{l:r()*100,s:2+r()*3.5,d:5+r()*5,t:-r()*8,o:.35+r()*.5}});
const BOLAS:[number,number,number][]=[[38,36,0],[50,38.5,1],[62,34,2],[32,67,3],[44,70.5,0],[56,70,1],[68,65,2],[24,103,1],[37,107.5,3],[50,109,0],[63,107.5,2],[76,102,1]];
export function NavidadIntro(){
 const activa=useNavidad();
 if(!activa)return null;
 return <div className="nv-intro" aria-hidden="true">
  {COPITOS.map((c,i)=><i key={i} className="nv-copito" style={{left:c.l+"%",width:c.s,height:c.s,opacity:c.o,animationDuration:c.d+"s",animationDelay:c.t+"s"}}/>)}
  <div className="nv-vuelo"><div className="nv-vaiven">
   <svg viewBox="-200 -8 420 80">
    <defs><linearGradient id="nv-estela" x1="0" x2="1"><stop offset="0" stopColor="#ffd56a" stopOpacity="0"/><stop offset="1" stopColor="#ffe9a8"/></linearGradient></defs>
    <path className="nv-estela" d="M4 60C-30 50-62 68-100 56C-130 47-162 60-198 52"/>
    <path className="nv-estela nv-estela-fina" d="M6 54C-24 44-58 58-96 48C-126 40-160 50-196 44"/>
    <path className="nv-riendas" d="M84 30Q110 36 140 38M84 31Q140 28 182 30"/>
    <g className="nv-reno" transform="translate(128 26)"><path d={RENO}/><circle cx="45.5" cy="7" r=".9" className="nv-ojo"/></g>
    <g className="nv-reno" transform="translate(170 20)"><path d={RENO}/><circle cx="45.5" cy="7" r=".9" className="nv-ojo"/><circle cx="50.6" cy="8.6" r="2" className="nv-nariz"/></g>
    <path className="nv-saco" d="M22 42Q18 26 28 21Q37 18 40 27Q45 33 43 42Z"/>
    <path className="nv-santa" d="M48 42Q48 28 59 25Q70 27 70 42ZM66 32L84 30"/>
    <circle cx="60" cy="19.5" r="6" className="nv-cara"/>
    <path className="nv-barba" d="M52 18.5Q51 29 55 34Q57.5 37.5 60 37.5Q62.5 37.5 65 34Q69 29 68 18.5Q65 23 60 23Q55 23 52 18.5Z"/><path className="nv-bigote" d="M55.5 22.6Q58 20.6 60 22.4Q62 20.6 64.5 22.6"/>
    <path className="nv-santa" d="M53.5 16Q57 3 70 7L75 12"/><circle cx="75.5" cy="13" r="2.4" className="nv-blanca"/>
    <path className="nv-ribete" d="M53 16L67 16"/>
    <path className="nv-trineo" d="M10 58L78 58Q88 58 90 46L90 38Q84 42 74 42L30 42Q20 42 16 30Q6 30 6 40Q6 52 10 58Z"/>
    <path className="nv-patin" d="M4 58Q-2 64 8 66L80 66Q92 66 94 56M22 66L24 58M66 66L64 58"/>
   </svg>
  </div></div>
  <div className="nv-escena">
   <svg className="nv-suelo" viewBox="0 0 400 70" preserveAspectRatio="none">
    <defs><linearGradient id="nv-suelo-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#eef7ff" stopOpacity=".95"/><stop offset=".55" stopColor="#9cc4ea" stopOpacity=".55"/><stop offset="1" stopColor="#3d6fa8" stopOpacity=".15"/></linearGradient></defs>
    <path className="nv-ladera" d="M0 34Q50 14 110 28T230 24T330 20T400 26L400 70L0 70Z"/>
    <path className="nv-cresta" d="M0 34Q50 14 110 28T230 24T330 20T400 26"/>
   </svg>
   <svg className="nv-arbol" viewBox="-4 -8 108 140">
    <path className="nv-tronco" d="M44 112L44 127L56 127L56 112"/>
    <path className="nv-copa" d="M50 8L74 44L62 44L84 76L68 76L94 112L6 112L32 76L16 76L38 44L26 44Z"/>
    <path className="nv-guirnalda" d="M33 33Q50 41 67 31M26 64Q50 74 74 62M18 100Q50 112 84 98"/>
    {BOLAS.map(([x,y,c],i)=><circle key={i} cx={x} cy={y} r="2.7" className={"nv-bola nv-bola-"+c} style={{animationDelay:`${-i*.37}s`}}/>)}
    <path className="nv-estrella" d="M50-5L52.9 1.9L60.3 2.4L54.6 7.1L56.4 14.3L50 10.4L43.6 14.3L45.4 7.1L39.7 2.4L47.1 1.9Z"/>
   </svg>
   <svg className="nv-muneco" viewBox="0 0 100 130">
    <path className="nv-brazo" d="M25 88L9 74M13 78L6 79"/>
    <g className="nv-saludo"><path className="nv-brazo" d="M75 88L91 72M87 76L94 76.5"/></g>
    <circle cx="50" cy="96" r="28" className="nv-bola-nieve"/>
    <circle cx="50" cy="50" r="19" className="nv-bola-nieve"/>
    <path className="nv-sombrero" d="M40 34L42 14L58 14L60 34M35 34L65 34"/><path className="nv-cinta" d="M41.5 29L58.5 29"/>
    <path className="nv-ojos" d="M40 47Q43 42.5 46 47M54 47Q57 42.5 60 47"/>
    <circle cx="38" cy="55" r="3.2" className="nv-mejilla"/><circle cx="62" cy="55" r="3.2" className="nv-mejilla"/>
    <path className="nv-zanahoria" d="M50 50L63 53L50 55Z"/>
    <path className="nv-sonrisa" d="M41 57Q50 67 59 57"/>
    <path className="nv-bufanda" d="M33 67Q50 75 67 67M60 71L65 85"/>
    <g className="nv-botones"><circle cx="50" cy="86" r="2.6"/><circle cx="50" cy="97" r="2.6"/><circle cx="50" cy="108" r="2.6"/></g>
   </svg>
  </div>
 </div>;
}
