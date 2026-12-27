"use client";
import {memo,useEffect,useLayoutEffect,useMemo,useRef,useState,useSyncExternalStore,type CSSProperties,type RefObject} from "react";
import {esNavidad} from "../lib/navidad";
import {azar,trazarCopete,trazarMonton,trazarNieve} from "../lib/nieve-trazo";
import {trazarBase,trazarNieve as trazarNieveP3,type TipoNieve} from "../lib/nieve-p3";
import "./navidad.css";
import {preload} from "react-dom";
import arbol from "./navidad-intro/arbol.webp";
import bosque from "./navidad-intro/bosque.webp";
import brazo from "./navidad-intro/brazo.webp";
import muneco from "./navidad-intro/muneco.webp";
import suelo from "./navidad-intro/suelo.webp";
import aArbol from "./navidad-adornos/arbol.webp";
import aBolas from "./navidad-adornos/bolas.webp";
import aCampanas from "./navidad-adornos/campanas.webp";
import aChistera from "./navidad-adornos/chistera.webp";
import aEsferas from "./navidad-adornos/esferas.webp";
import aGorro from "./navidad-adornos/gorro.webp";
import aRegalos from "./navidad-adornos/regalos.webp";
import aTxapela from "./navidad-adornos/txapela.webp";

const sinCambios=()=>()=>{};
/** En el servidor siempre es false: el tema se decide con la fecha del móvil y no hay desajustes al hidratar. */
/** El servidor también decide si es Navidad: así la escena de la intro llega en el primer pintado y no aparece de golpe al arrancar. */
export function useNavidad(){return useSyncExternalStore(sinCambios,()=>esNavidad(),()=>esNavidad())}
const claro=()=>document.documentElement.dataset.theme==="light";

/* ---------- Nevada de cristales: tres planos de profundidad, 10 s al entrar en la app ---------- */
type Copo={x:number;y:number;v:number;fase:number;giro:number;ang:number;a:number;plano:0|1|2|3;s:number;suave:boolean};
const NEVADA_MS=10000,REENTRADA_MS=60000;
/** Polvo lejano, copos a media distancia, cristales cercanos y unos pocos copos desenfocados casi pegados a la pantalla. */
const PLANOS=[{n:42,r:[.7,1.5],v:[18,32],a:[.35,.75]},{n:24,r:[2.1,4],v:[34,54],a:[.55,.95]},{n:7,r:[5.4,8],v:[54,74],a:[.7,1]},{n:4,r:[8,13],v:[86,120],a:[.14,.26]}] as const;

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
  let sprites:Dibujo[]=[];
  const hacerSprites=()=>{sprites=[copoSuave(1.5,dpr,.45,luz),cristal(3.9,dpr,luz),cristal(7.5,dpr,luz),copoSuave(13,dpr,.12,luz),copoSuave(3.9,dpr,.3,luz)]};
  const RADIO=[1.5,3.9,7.5,13];
  const nuevo=(plano:0|1|2|3,y:number):Copo=>{const p=PLANOS[plano],q=Math.random();
   return{x:Math.random()*ancho,y,v:p.v[0]+q*(p.v[1]-p.v[0]),fase:Math.random()*6.28,giro:(Math.random()-.5)*1.4,ang:Math.random()*6.28,a:p.a[0]+Math.random()*(p.a[1]-p.a[0]),plano,s:p.r[0]+q*(p.r[1]-p.r[0]),suave:Math.random()<.4}};
  const medir=()=>{dpr=Math.min(window.devicePixelRatio||1,2);ancho=window.innerWidth;alto=window.innerHeight;lienzo.width=ancho*dpr;lienzo.height=alto*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);hacerSprites()};
  const pintar=(t:number)=>{
   const dt=Math.min((t-previo)/1000,.05);previo=t;
   const nieva=t-inicio<NEVADA_MS,l=claro();if(l!==luz){luz=l;hacerSprites()}
   ctx.clearRect(0,0,ancho,alto);
   const brisa=9*Math.sin(t/3700)+5*Math.sin(t/1490+1);
   copos=copos.filter(c=>{
    c.y+=c.v*dt;c.x+=(Math.sin(t/1100+c.fase)*(8+c.plano*5)+brisa*(.4+c.plano*.45))*dt;c.ang+=c.giro*dt;
    if(c.y>alto+16){if(!nieva)return false;c.y=-16;c.x=Math.random()*ancho}
    if(c.x>ancho+16)c.x=-16;else if(c.x<-16)c.x=ancho+16;
    // Los cristales giran sobre sí mismos y destellan al ponerse de frente.
    const canto=c.plano===2?.45+.55*Math.abs(Math.cos(t/1000+c.fase)):1,sp=sprites[c.plano===1&&c.suave?4:c.plano],w=sp.lado*c.s/RADIO[c.plano];
    ctx.globalAlpha=c.a*(c.plano===2?.55+.45*canto:1);
    const cs=Math.cos(c.ang)*dpr,sn=Math.sin(c.ang)*dpr;ctx.setTransform(cs*canto,sn*canto,-sn,cs,c.x*dpr,c.y*dpr);ctx.drawImage(sp.c,-w/2,-w/2,w,w);
    return true;
   });
   ctx.setTransform(dpr,0,0,dpr,0,0);
   ctx.globalAlpha=1;
   raf=copos.length?requestAnimationFrame(pintar):0; // sin copos no se gasta batería
  };
  const arrancar=()=>{if(!raf&&copos.length){previo=performance.now();raf=requestAnimationFrame(pintar)}};
  const nevar=()=>{inicio=performance.now();copos=([0,1,2,3] as const).flatMap(p=>Array.from({length:PLANOS[p].n},()=>nuevo(p,-Math.random()*alto)));arrancar()};
  const visibilidad=()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;oculta=Date.now()}else if(oculta&&Date.now()-oculta>REENTRADA_MS)nevar();else arrancar()};
  medir();nevar();
  window.addEventListener("resize",medir);document.addEventListener("visibilitychange",visibilidad);
  return()=>{cancelAnimationFrame(raf);window.removeEventListener("resize",medir);document.removeEventListener("visibilitychange",visibilidad)};
 },[]);
 return <canvas ref={ref} className="nv-nevada" aria-hidden="true"/>;
}

/** Degradados, brillo de las bolas y grano de la nieve: una sola vez por página. */
function NieveDefs(){
 return <svg className="nv-defs" width="0" height="0" aria-hidden="true"><defs>
  <linearGradient id="nv-g-nieve" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff"/><stop offset=".55" stopColor="#f0f7ff"/><stop offset="1" stopColor="#cfe2f6"/></linearGradient>
  <linearGradient id="nv-g-fondo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e6f1fc"/><stop offset="1" stopColor="#a8c6e7"/></linearGradient>
  <linearGradient id="nv-g-caja" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff"/><stop offset=".5" stopColor="#f3f8ff"/><stop offset="1" stopColor="#d5e4f7"/></linearGradient>
  <linearGradient id="nv-g-bajo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#f0a3bb"/><stop offset=".5" stopColor="#bfa4f2"/><stop offset="1" stopColor="#8db2f5"/></linearGradient>
  <linearGradient id="nv-g-metal" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#7c8ba3"/><stop offset=".35" stopColor="#dfe8f6"/><stop offset="1" stopColor="#4a5872"/></linearGradient>
  <pattern id="nv-grano" width="9" height="8" patternUnits="userSpaceOnUse"><circle cx="1.6" cy="2" r=".6" fill="#9dbde0" opacity=".5"/><circle cx="6.2" cy="5.8" r=".5" fill="#a6c5e6" opacity=".45"/><circle cx="5" cy="1.2" r=".45" fill="#fff"/><circle cx="2.8" cy="6.4" r=".35" fill="#fff"/><circle cx="8" cy="3.4" r=".3" fill="#c3d9f0"/></pattern>
 </defs></svg>;
}
/** Nevada al entrar en la app (solo en Navidad). */
export function Nevada(){return useNavidad()?<><NieveDefs/><NevadaCristal/></>:null}

const destellosSvg=(d:[number,number][],clase="nv-destello")=>d.map(([x,y],i)=>`<path class="${clase}" style="animation-delay:${(-i*.73).toFixed(2)}s" d="M${x} ${y-3}L${x+.7} ${y-.7}L${x+3} ${y}L${x+.7} ${y+.7}L${x} ${y+3}L${x-.7} ${y+.7}L${x-3} ${y}L${x-.7} ${y-.7}Z"/>`).join("");

/* ---------- Barra de navegación: dos capas de nieve con textura y goterones redondos ---------- */
const LUCES=["#ff3b5c","#ffd23f","#3df58a","#3fb6ff","#c77dff"];
const LUCES_RGB=["255,59,92","255,205,64","61,245,138","70,176,255","199,125,255"];
/** Guirnalda de luces de colores que cuelga entre clavos a lo largo de `ancho` (y=0 es la línea donde se sujeta).
 *  Las bombillas son un dibujo fijo; lo que parpadea son cinco capas de halos (una por color) que solo cambian de opacidad. */
function guirnaldaHtml(ancho:number){
 const tramos=Math.max(6,Math.round(ancho/30)),paso=ancho/tramos;
 let cable="M0 0",luces="";const halos:string[][]=LUCES.map(()=>[]);
 for(let i=0;i<tramos;i++){const a=paso*i,b=a+paso,m=(a+b)/2,k=i%LUCES.length,giro=(i*37%13-6)*1.6;cable+=`Q${m.toFixed(1)} 9 ${b.toFixed(1)} 0`;
  luces+=`<g transform="translate(${m.toFixed(1)} 4.4) rotate(${giro.toFixed(1)})"><path d="M0 1.2C2.5 1.2 3.1 3 3 4.6C2.9 6.8 1.3 9 0 9.6C-1.3 9-2.9 6.8-3 4.6C-3.1 3-2.5 1.2 0 1.2Z" fill="${LUCES[k]}"/><path d="M0 1.2C2.5 1.2 3.1 3 3 4.6C2.9 6.8 1.3 9 0 9.6C1 7.6 1.4 4 0 1.2Z" fill="#000" opacity=".22"/><path d="M-1.6 3.1Q-2 4.9-1.2 6.4" fill="none" stroke="#fff" stroke-width=".9" stroke-linecap="round" opacity=".9"/><rect x="-1.7" y="-1.3" width="3.4" height="3" rx=".7" fill="url(#nv-g-metal) #9fb0c8"/><path d="M-1.7 .2H1.7" stroke="#3c4a63" stroke-width=".4"/></g>`;
  halos[k].push(`radial-gradient(circle 15px at ${m.toFixed(1)}px 20px,rgba(255,255,255,.85) 0,rgba(${LUCES_RGB[k]},.8) 12%,rgba(${LUCES_RGB[k]},.28) 36%,rgba(${LUCES_RGB[k]},0) 100%)`)}
 return`<svg width="${ancho}" height="18" viewBox="0 -2 ${ancho} 18"><path class="nv-cable" d="${cable}"/><path class="nv-cable nv-cable-luz" d="${cable}"/>${luces}</svg>`
  +halos.map((h,k)=>h.length?`<i style="background-image:${h.join(",")};animation-delay:${(-k*.56).toFixed(2)}s"></i>`:"").join("");
}
/** Nieve fija sobre la barra de navegación. Va DENTRO de la propia barra (que no recorta lo que sobresale):
 *  se mueve con ella sin medir posiciones ni recolocarse, así que no puede parpadear al cambiar de pestaña.
 *  Solo se vuelve a dibujar si cambia el ancho de la barra (girar el móvil): va con memo y los destellos son siempre
 *  el mismo objeto, porque React reescribe el innerHTML en cuanto le llega uno nuevo aunque el texto sea igual. */
export const NieveBarra=memo(function NieveBarra(){
 const ref=useRef<SVGSVGElement>(null);
 const[forma,setForma]=useState<{w:number;r:number}>({w:0,r:24});
 useLayoutEffect(()=>{
  const nav=ref.current?.parentElement;if(!nav)return;
  const medir=()=>{const w=Math.round(nav.offsetWidth),r=Math.round(parseFloat(getComputedStyle(nav).borderTopLeftRadius)||24);
   setForma(f=>f.w===w&&f.r===r?f:{w,r})};
  medir();
  const ro=new ResizeObserver(medir);ro.observe(nav);
  return()=>ro.disconnect();
 },[]);
 const{w,r}=forma;
 const dibujo=useMemo(()=>{
  if(!w)return null;
  const atras=trazarNieve({ancho:w,radio:r,semilla:77,forma:7,alto:17,caida:1});
  const frente=trazarNieve({ancho:w,radio:r,semilla:2026,forma:9,alto:10,caida:6.5});
  return{atras,frente,destellos:{__html:destellosSvg([...frente.destellos,...atras.destellos])}};
 },[w,r]);
 return <svg ref={ref} className="nv-barra" width={w||1} height={50} viewBox={`0 -30 ${w||1} 50`} aria-hidden="true">
  {dibujo&&<>
  <path className="nv-n-fondo" d={dibujo.atras.nieve}/>
  <path className="nv-n-grano" d={dibujo.atras.nieve}/>
  <path className="nv-n-brillo nv-n-brillo-fondo" d={dibujo.atras.brillo}/>
  <path className="nv-n-sombra" d={dibujo.frente.sombra}/>
  <path className="nv-n-nieve" d={dibujo.frente.nieve}/>
  <path className="nv-n-grano" d={dibujo.frente.nieve}/>
  <path className="nv-n-brillo" d={dibujo.frente.brillo}/>
  <g dangerouslySetInnerHTML={dibujo.destellos}/></>}
 </svg>;
});

/* ---------- Copete de nieve en lo alto de algunos botones 1 X 2 ---------- */
/** El azar sale del partido: en cada partido uno o dos botones llevan nieve, y no cambia al pulsar. */
export function CopeteBoton({partido,boton}:{partido:number;boton:number}){
 const activa=useNavidad();
 if(!activa)return null;
 const r=azar(partido*7919+13),dos=r()<.35,elegido=Math.floor(r()*3);
 if(dos?boton===elegido:boton!==elegido)return null;
 const t=trazarCopete(partido*104729+boton*31);
 return <span className="nv-copete" aria-hidden="true"><svg viewBox="0 -1 100 15" preserveAspectRatio="none"><path className="nv-n-sombra" d={t.sombra}/><path className="nv-n-nieve" d={t.nieve}/></svg></span>;
}

/* ---------- Nieve encima de los recuadros (10 formas) y adornos repartidos ---------- */
/* ---------- Nieve de los recuadros: la misma que en Porra 3 RFEF ----------
   Se coloca por la posición del recuadro dentro de la pestaña (offsetTop/offsetLeft), no por cómo se ve en pantalla,
   así no se descoloca con animaciones ni scroll, y se dibuja antes de que el navegador pinte: no parpadea. */
const REPARTO:(TipoNieve|null)[]=["izquierda","claros","manto","derecha",null,"islas","centro"];
/* Los adornos son renders 3D con la misma luz de neón que la intro (rojo a la izquierda, azul a la derecha). w y h: tamaño en pantalla.
   Sin bastones: se quitaron a petición. Las campanas y las bolas van colgadas arriba, en algún recuadro suelto. */
type Adorno={src:string;w:number;h:number;pie?:number;vivo?:boolean};
const ADORNOS_P:Adorno[]=[
 {src:aChistera.src,w:62,h:62,pie:38,vivo:true},{src:aRegalos.src,w:56,h:44,pie:56},{src:aTxapela.src,w:65,h:60,pie:36,vivo:true},{src:aArbol.src,w:44,h:67,pie:44},{src:aBolas.src,w:51,h:36,pie:46},
];
const COLGADOS:Adorno[]=[{src:aCampanas.src,w:50,h:43},{src:aEsferas.src,w:41,h:48}],MAX_COLGADOS=3;
const MAX_ADORNOS=5,ALTO_BASE=10,MARGEN=16,TALLAS=[1,.84];
const adornoHtml=(a:Adorno,k:number)=>`<img src="${a.src}" width="${Math.round(a.w*k)}" height="${Math.round(a.h*k)}" alt="" decoding="sync">`;
/** Nieve con volumen: sombra en el recuadro, cara de abajo teñida por el neón, cuerpo con degradado, grano, filo de luz y algún destello. */
const nieveHtml=(t:{blanco:string;sombra:string;brillo:string},destellos:[number,number][]=[])=>
 `<path class="nr-hondo" d="${t.sombra}" transform="translate(0 1.6)"/><path class="nr-sombra" d="${t.sombra}"/><path class="nr-blanco" d="${t.blanco}"/><path class="nv-n-grano" d="${t.blanco}"/><path class="nr-brillo" d="${t.brillo}"/>${destellos.map(([x,y])=>`<path class="nr-destello" d="M${x} ${y-3}L${x+.6} ${y-.6}L${x+3} ${y}L${x+.6} ${y+.6}L${x} ${y+3}L${x-.6} ${y+.6}L${x-3} ${y}L${x-.6} ${y-.6}Z"/>`).join("")}`;
/** Recuadro de contenido: redondeado, con fondo o borde, de buen tamaño y que no sea un botón. */
function esRecuadro(el:HTMLElement){
 if(el.matches("a,button,input,label,select,textarea,img,nav,ul,li"))return false;
 if(el.offsetWidth<150||el.offsetHeight<56)return false;
 const st=getComputedStyle(el);
 if((parseFloat(st.borderTopLeftRadius)||0)<12||st.position==="fixed"||st.visibility==="hidden")return false;
 return st.backgroundImage!=="none"||!/^(transparent|rgba\(0, 0, 0, 0\))$/.test(st.backgroundColor)||parseFloat(st.borderTopWidth)>0;
}
/** ¿Está libre esa zona del recuadro? Nunca se tapa texto, iconos, botones ni el borde de un recuadro interior. */
function zonaLibre(el:HTMLElement,zonas:{l:number;r:number;t:number;b:number}[]){
 const choca=(q:DOMRect)=>q.width>0&&q.height>0&&zonas.some(z=>q.left<z.r&&q.right>z.l&&q.top<z.b&&q.bottom>z.t);
 for(const n of el.querySelectorAll("svg,img,button,input,textarea,a"))if(choca(n.getBoundingClientRect()))return false;
 for(const n of el.querySelectorAll<HTMLElement>("div,section,article,span,p,ul,li,header,footer")){
  const q=n.getBoundingClientRect();if(!choca(q)||zonas.every(z=>q.left<=z.l+2&&q.right>=z.r-2&&q.top<=z.t+2&&q.bottom>=z.b-2||q.left>=z.r||q.right<=z.l||q.top>=z.b||q.bottom<=z.t))continue;
  const st=getComputedStyle(n);
  if(parseFloat(st.borderTopWidth)>0&&parseFloat(st.borderBottomWidth)>0||parseFloat(st.borderTopLeftRadius)>0&&(st.backgroundImage!=="none"||!/^(transparent|rgba\(0, 0, 0, 0\))$/.test(st.backgroundColor)))return false;
 }
 const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),rango=document.createRange();
 while(w.nextNode()){if(!w.currentNode.textContent?.trim())continue;rango.selectNodeContents(w.currentNode);for(const q of rango.getClientRects())if(choca(q))return false}
 return true;
}
/** Un adorno que quepa de verdad y que no haya salido ya en esta pestaña. */
function elegirAdorno(el:HTMLElement,desde:number,usados:Set<number>){
 const c=el.getBoundingClientRect();
 for(const talla of TALLAS)for(const lado of ["der","izq"] as const)for(let k=0;k<ADORNOS_P.length;k++){
  const n=(desde+k)%ADORNOS_P.length;if(usados.has(n))continue;
  const w=ADORNOS_P[n].w*talla,h=ADORNOS_P[n].h*talla,x=lado==="der"?c.right-w-MARGEN:c.left+MARGEN;
  if(c.height<h+16)continue;
  if(zonaLibre(el,[{l:x-4,r:x+w+4,t:c.bottom-h-7,b:c.bottom},{l:c.left,r:c.right,t:c.bottom-ALTO_BASE,b:c.bottom}]))return{n,lado,talla};
 }
 return null;
}
/** Campanas o bolas colgadas en una esquina de arriba, bajo la nieve: solo si no tapan nada. */
function elegirColgado(el:HTMLElement,a:Adorno){
 const c=el.getBoundingClientRect();
 if(c.height<a.h+36)return null;
 for(const lado of ["der","izq"] as const){
  const x=lado==="der"?c.right-a.w-MARGEN-6:c.left+MARGEN+6;
  if(zonaLibre(el,[{l:x-4,r:x+a.w+4,t:c.top+4,b:c.top+a.h+8}]))return lado;
 }
 return null;
}
type Posado={g:HTMLDivElement;n:number;clave:string;claveBase:string;base:HTMLDivElement|null;adorno:number};
/** Si el recuadro entra animado, su nieve hace exactamente la misma entrada. */
function acompanar(el:HTMLElement,g:HTMLElement,pagina:HTMLElement){
 for(let n:HTMLElement|null=el;n&&n!==pagina;n=n.parentElement)for(const a of n.getAnimations()){
  if(!(a.effect instanceof KeyframeEffect)||a.effect.getTiming().iterations===Infinity)continue;
  const c=a.effect.getKeyframes();
  if(!c.some(k=>"opacity" in k||"transform" in k))continue;
  const e=el.getBoundingClientRect(),q=n.getBoundingClientRect();
  g.style.transformOrigin=`${q.left-e.left+q.width/2}px ${q.top-e.top+q.height/2}px`;
  const copia=g.animate(c,{...a.effect.getTiming(),fill:"both"});copia.currentTime=a.currentTime;
  return;
 }
}
/** Va dentro de la pestaña: la capa se mueve con ella y no altera el tamaño ni el recorte de los recuadros. */
export function NieveRecuadros({tab}:{tab:string}){
 const activa=useNavidad();
 const ref=useRef<HTMLDivElement|null>(null);
 // Todo ocurre antes de que el navegador pinte: al cambiar de pestaña o refrescar, la nieve ya está puesta.
 useLayoutEffect(()=>{
  const capa=ref.current,pagina=capa?.parentElement;
  if(!activa||!capa||!pagina)return;
  const base=[...tab].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7);
  const puestos=new Map<HTMLElement,Posado>();
  let siguiente=base%REPARTO.length;
  const colocar=()=>{
   const vistos=new Set<HTMLElement>();let colgados=0,previoColgado=false,puestosBase=0,turno=base%ADORNOS_P.length,i=0,previo=false;const usados=new Set<number>();
   const cajas:HTMLElement[]=[];
   const tw=document.createTreeWalker(pagina,NodeFilter.SHOW_ELEMENT,{acceptNode:n=>{
    const el=n as HTMLElement;
    if(el===capa||el.matches('[role="dialog"],[aria-modal="true"],[data-revealed="no"]'))return NodeFilter.FILTER_REJECT;
    if(esRecuadro(el)){cajas.push(el);return NodeFilter.FILTER_REJECT} // nunca un recuadro dentro de otro
    return NodeFilter.FILTER_SKIP;
   }});
   while(tw.nextNode()){/* recorre */}
   for(const el of cajas){
    const w=el.offsetWidth,h=el.offsetHeight;
    let x=0,y=0,o:HTMLElement|null=el;
    while(o&&o!==pagina){x+=o.offsetLeft;y+=o.offsetTop;o=o.offsetParent as HTMLElement|null}
    if(!o)continue; // fijo en pantalla
    vistos.add(el);i++;
    let p=puestos.get(el);const nuevo=!p;
    if(!p){const g=document.createElement("div");g.className="nr-posada";capa.append(g);p={g,n:siguiente++,clave:"",claveBase:"",base:null,adorno:-1};puestos.set(el,p)}
    const estilo=getComputedStyle(el),radio=parseFloat(estilo.borderTopLeftRadius)||20,relleno=parseFloat(estilo.paddingTop)||16;
    const clave=`${w}|${radio}`;
    if(clave!==p.clave){
     p.clave=clave;
     const tipo=REPARTO[p.n%REPARTO.length],s=base+p.n*7919,r=azar(s);
     const t=tipo&&trazarNieveP3({ancho:w,radio,semilla:s,tipo,alto:5+r()*4.5,caida:Math.min(6+r()*5,relleno-2)});
     p.g.querySelector(".nr-capa")?.remove();
     if(t)p.g.insertAdjacentHTML("afterbegin",`<svg class="nr-capa" width="${w+12}" height="70" viewBox="-6 -24 ${w+12} 70">${nieveHtml(t,t.destellos)}</svg>`);
    }
    p.g.style.left=`${x}px`;p.g.style.top=`${y}px`;
    if(nuevo)acompanar(el,p.g,pagina);
    // Base nevada con adorno: solo donde sobra sitio, y de vez en cuando se salta uno para que no vayan seguidos.
    const claveBase=`${w}|${h}|${el.textContent?.length}|${i}|${previo}`;
    if(claveBase!==p.claveBase){
     p.claveBase=claveBase;p.base?.remove();p.base=null;p.adorno=-1;
     const e=!(previo&&i%3===2)&&h>=70&&puestosBase<MAX_ADORNOS?elegirAdorno(el,turno,usados):null;
     if(e){
      const a=ADORNOS_P[e.n],aw=a.w*e.talla,s=base+p.n*104729,t=trazarBase({ancho:w,radio,semilla:s,lado:e.lado,alto:ALTO_BASE});
      const izq=e.lado==="der"?w-aw-MARGEN:MARGEN,centro=izq+aw/2,delante=trazarMonton({ancho:w,radio,semilla:s+1,centro,largo:(a.pie||a.w)*e.talla*1.5,alto:6.5});
      p.adorno=e.n;p.base=document.createElement("div");p.base.className="nr-base";
      p.base.innerHTML=`<svg class="nr-monton" width="${w}" height="40" viewBox="0 -40 ${w} 40">${nieveHtml(t)}<ellipse cx="${centro}" cy="-5" rx="${(a.pie||a.w)*e.talla*.56}" ry="3" class="nr-pisada"/></svg><div class="nr-adorno${a.vivo?" nr-muneco":""}" style="left:${izq}px">${adornoHtml(a,e.talla)}</div><svg class="nr-monton" width="${w}" height="40" viewBox="0 -40 ${w} 40"><path class="nr-blanco" d="${delante.nieve}"/><path class="nv-n-grano" d="${delante.nieve}"/><path class="nr-brillo" d="${delante.brillo}"/></svg>`;
      p.g.append(p.base);
     }else if(colgados<MAX_COLGADOS&&!previoColgado&&h>=80){
      // De vez en cuando, campanas o bolas colgadas arriba en vez de adorno abajo.
      const a=COLGADOS[(colgados+base)%COLGADOS.length],lado=elegirColgado(el,a);
      if(lado){p.base=document.createElement("div");p.base.className="nr-colgado";p.base.dataset.cuelga="1";
       p.base.style.left=`${lado==="der"?w-a.w-MARGEN-6:MARGEN+6}px`;
       p.base.innerHTML=`<div class="nr-adorno">${adornoHtml(a,1)}</div>`;
       p.g.append(p.base)}
     }
    }
    previoColgado=!!p.base?.dataset.cuelga;
    if(p.base?.dataset.cuelga){p.base.style.top="2px";colgados++}
    else if(p.base){p.base.style.top=`${h}px`;puestosBase++;usados.add(p.adorno);turno=p.adorno+1}
    previo=!!p.base;
   }
   for(const[el,p]of puestos)if(!vistos.has(el)){p.g.remove();puestos.delete(el)}
  };
  const mo=new MutationObserver(m=>{if(m.some(x=>!capa.contains(x.target)))colocar()});
  mo.observe(pagina,{childList:true,subtree:true,attributes:true,attributeFilter:["data-revealed"]});
  const ro=new ResizeObserver(colocar);ro.observe(pagina);
  let guirnalda:HTMLElement|null=null,ro2:ResizeObserver|null=null;
  const cabecera=document.querySelector<HTMLElement>(".brandBar");
  // La cabecera no cambia entre pestañas: si la guirnalda ya está y mide lo mismo, se deja tal cual (no parpadea).
  if(cabecera){const colgar=()=>{const ln=getComputedStyle(cabecera,"::after"),l=parseFloat(ln.left)||0,rr=parseFloat(ln.right)||0,ancho=cabecera.clientWidth-l-rr,y=parseFloat(ln.top)||cabecera.clientHeight;
    const clave=`${l}|${y}|${ancho}`;guirnalda=cabecera.querySelector<HTMLElement>(":scope>.nv-luces");
    if(guirnalda?.dataset.clave===clave)return;guirnalda?.remove();guirnalda=null;
    if(ancho<60)return;guirnalda=document.createElement("div");guirnalda.className="nv-luces";guirnalda.setAttribute("aria-hidden","true");guirnalda.style.cssText=`left:${l}px;top:${y}px;width:${ancho}px`;guirnalda.innerHTML=guirnaldaHtml(ancho);guirnalda.dataset.clave=clave;cabecera.append(guirnalda)};
   colgar();ro2=new ResizeObserver(colgar);ro2.observe(cabecera)}
  colocar();
  return()=>{mo.disconnect();ro.disconnect();ro2?.disconnect();capa.replaceChildren()};
 },[activa,tab]);
 return activa?<div ref={ref} className="nr-recuadros" aria-hidden="true"/>:null;
}

/** Va dentro de la fila (no del nombre, que recorta): se coloca sobre la foto midiendo dónde está. */
export function GorroNavidad(){
 const activa=useNavidad();
 const ref=useRef<HTMLImageElement|null>(null);
 useLayoutEffect(()=>{
  const g=ref.current,fila=g?.parentElement,foto=fila?.querySelector(".rankingAvatar");if(!g||!fila||!foto)return;
  if(getComputedStyle(fila).position==="static")fila.style.position="relative";
  const colocar=()=>{const base=fila.getBoundingClientRect(),f=foto.getBoundingClientRect(),w=f.width*.98;
   g.style.width=`${w}px`;g.style.left=`${f.left-base.left-fila.clientLeft-f.width*.13}px`;g.style.top=`${f.top-base.top-fila.clientTop-w*.4}px`;g.style.visibility="visible"};
  colocar();const ro=new ResizeObserver(colocar);ro.observe(fila);return()=>ro.disconnect();
 },[activa]);
 return activa?<img ref={ref} className="nv-gorro" src={aGorro.src} width={42} height={30} alt="" aria-hidden="true" decoding="sync"/>:null;
}

/* ---------- Intro de carga: claro nevado con el árbol encendido, el muñeco de nieve y el bosque al fondo ----------
   Los dibujos son renders 3D iluminados con el rojo y el azul del neón del escudo; encima nieva en un lienzo. */
/** Bombillas del árbol en la imagen (x %, y %, color): sobre cada una se enciende un halo. */
const BOMBILLAS:[number,number,number][]=[[38.7,33.8,0],[31.7,43.2,1],[53.8,33.5,2],[33.0,73.1,3],[30.9,57.1,4],[65.0,49.1,0],[54.8,86.4,1],[62.2,59.4,2],[71.8,70.1,3],[50.3,64.6,4],[60.7,43.6,0],[51.5,43.5,1],[35.3,63.7,2],[28.2,66.6,3],[25.9,76.5,4],[44.8,20.8,0],[41.9,80.3,1],[62.0,78.7,2],[68.4,91.3,3],[69.1,41.9,4],[41.0,50.4,0],[70.1,56.8,1],[38.6,25.1,2],[61.2,71.9,3],[72.6,81.5,4],[57.6,55.1,0],[55.1,25.6,1],[48.1,57.6,2],[75.0,63.2,3],[62.0,29.2,4],[63.3,35.9,0],[42.6,68.5,1],[26.2,92.0,2],[32.6,80.2,3],[50.2,73.4,4],[28.6,85.3,0]];
const ESTRELLA_Y=8.2;
const TONOS_LUZ=["255,190,70","255,56,76","84,150,255","196,96,255","84,255,140"];
const HALOS=TONOS_LUZ.map((c,k)=>BOMBILLAS.filter(b=>b[2]===k).map(([x,y])=>`radial-gradient(circle calc(var(--nv-arbol)*.075) at ${x}% ${y}%,rgba(${c},.95),rgba(${c},.5) 18%,rgba(${c},.16) 45%,rgba(${c},0))`).join(","));
/** Si la imagen llega con la intro ya en marcha entra con un fundido, sin aparecer de golpe. */
const suave=(el:HTMLImageElement|null)=>{if(el&&!el.complete){el.classList.add("nv-tarde");const lista=()=>el.classList.remove("nv-tarde");el.addEventListener("load",lista,{once:true});el.addEventListener("error",lista,{once:true})}};

/* Nieve de la intro: polvo lejano, copos y cristales a media distancia y copos desenfocados muy cerca.
   La posición sale del tiempo (sin acumular errores) y al pasar junto al escudo los copos cogen el color del neón. */
type CopoIntro={capa:0|1|2|3;x:number;y:number;v:number;r:number;f:number;w:number;amp:number;giro:number;a:number};
const CAPAS_INTRO=[{n:95,r:[.6,1.3],v:[15,28],a:[.3,.75],p:.35},{n:44,r:[2,3.9],v:[32,52],a:[.6,1],p:.7},{n:9,r:[5.5,8.5],v:[50,68],a:[.75,1],p:1},{n:10,r:[8,16],v:[82,120],a:[.2,.42],p:1.5}] as const;
const NEON_INTRO=["#ff3b5c","#c04dff","#4a8bff"];
type Dibujo={c:HTMLCanvasElement;lado:number};
function copoSuave(R:number,dpr:number,borde:number,luz=false):Dibujo{
 const lado=Math.ceil(R*2*dpr),c=document.createElement("canvas");c.width=c.height=lado;const x=c.getContext("2d")!;
 const g=x.createRadialGradient(lado/2,lado/2,0,lado/2,lado/2,lado/2);g.addColorStop(0,luz?"rgba(132,172,218,1)":"rgba(255,255,255,1)");g.addColorStop(borde,luz?"rgba(142,180,222,.8)":"rgba(236,245,255,.82)");g.addColorStop(1,luz?"rgba(150,186,226,0)":"rgba(205,226,255,0)");
 x.fillStyle=g;x.fillRect(0,0,lado,lado);return{c,lado:lado/dpr};
}
function tenido(d:Dibujo,color:string):Dibujo{
 const c=document.createElement("canvas");c.width=d.c.width;c.height=d.c.height;const x=c.getContext("2d")!;
 x.drawImage(d.c,0,0);x.globalCompositeOperation="source-atop";x.globalAlpha=.78;x.fillStyle=color;x.fillRect(0,0,c.width,c.height);return{c,lado:d.lado};
}
function NieveIntro(){
 const ref=useRef<HTMLCanvasElement|null>(null);
 useEffect(()=>{
  const lienzo=ref.current,ctx=lienzo?.getContext("2d");if(!lienzo||!ctx)return;
  const quieto=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W=0,H=0,dpr=1,raf=0,t0=0,copos:CopoIntro[]=[],dibujos:Dibujo[][]=[];
  const medir=()=>{
   dpr=Math.min(window.devicePixelRatio||1,2);W=lienzo.clientWidth;H=lienzo.clientHeight;lienzo.width=Math.round(W*dpr);lienzo.height=Math.round(H*dpr);
   const base=[copoSuave(1.3,dpr,.45),cristal(3.9,dpr,false),cristal(8.5,dpr,false),copoSuave(17,dpr,.12),copoSuave(3.9,dpr,.3)];
   dibujos=base.map(d=>[d,...NEON_INTRO.map(c=>tenido(d,c))]);
   const r=azar(2026),k=Math.min(2,Math.max(.7,W*H/334836)),entre=([a,b]:readonly[number,number],q:number)=>a+(b-a)*q;
   copos=CAPAS_INTRO.flatMap((c,capa)=>Array.from({length:Math.round(c.n*k)},()=>{const q=r();
    return{capa:capa as CopoIntro["capa"],x:r(),y:r(),v:entre(c.v,q),r:entre(c.r,q),f:r()*6.28,w:.5+r()*.9,amp:(5+r()*11)*c.p,giro:(r()-.5)*1.5,a:entre(c.a,r())}}));
  };
  const pintar=(ms:number)=>{
   if(!t0)t0=ms;const s=(ms-t0)/1000,t=s+30,M=22;
   /* caja del escudo (la misma cuenta que AppSplash) y cuánto alumbra ya */
   const cw=Math.min(W*.74,H*.4088),ch=cw/.73,cy=H*.4,neon=quieto?1:Math.min(1,s/3.8);
   /* sobre el nombre la nieve se atenúa: siempre se lee limpio */
   const letra=Math.min(W*.115,H*.064),nombre=cy+ch/2+letra*1.35;
   const viento=8*t+30*Math.sin(t*.31)+9*Math.sin(t*.83+1);
   ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,lienzo.width,lienzo.height);
   for(const c of copos){
    const p=CAPAS_INTRO[c.capa].p,an=W+M*2,al=H+M*2;
    let x=(c.x*an+viento*p+Math.sin(t*c.w+c.f)*c.amp)%an;if(x<0)x+=an;x-=M;
    const y=(c.y*al+c.v*t+Math.sin(t*c.w*1.7+c.f)*c.amp*.25)%al-M;
    const dx=Math.max(Math.abs(x-W/2)-cw/2,0),dy=Math.max(Math.abs(y-cy)-ch/2,0),luz=Math.max(0,1-Math.hypot(dx,dy)/(cw*.34))*neon*(c.capa===3?.5:.85);
    /* los cristales giran también sobre sí mismos y destellan al ponerse de frente */
    const ang=c.f+t*c.giro,canto=c.capa===2?.45+.55*Math.abs(Math.cos(t*.9*c.w+c.f)):1,sobre=Math.max(0,1-Math.max(Math.abs(x-W/2)/(cw/2+14),Math.abs(y-nombre)/(letra*1.1))),brillo=(c.capa===2?.6+.4*canto:1)*(1-Math.min(1,sobre*5)*.88);
    const juego=dibujos[c.capa===1&&c.f>4.2?4:c.capa],R=[1.3,3.9,8.5,17][c.capa],lado=juego[0].lado*c.r/R;
    const cs=Math.cos(ang)*dpr,sn=Math.sin(ang)*dpr;ctx.setTransform(cs*canto,sn*canto,-sn,cs,x*dpr,y*dpr);
    const pon=(d:Dibujo,a:number)=>{if(a>.01){ctx.globalAlpha=a*c.a*brillo;ctx.drawImage(d.c,-lado/2,-lado/2,lado,lado)}};
    pon(juego[0],1-luz*.75);
    if(luz>0){const u=Math.min(1.999,Math.max(0,(y-cy+ch/2)/ch*2)),i=Math.floor(u);pon(juego[1+i],luz*(1-u+i));pon(juego[2+i],luz*(u-i))}
   }
   ctx.globalAlpha=1;if(!quieto)raf=requestAnimationFrame(pintar);
  };
  medir();raf=requestAnimationFrame(pintar);
  const ro=new ResizeObserver(()=>{if(lienzo.clientWidth!==W||lienzo.clientHeight!==H){medir();if(quieto)pintar(performance.now())}});ro.observe(lienzo);
  return()=>{cancelAnimationFrame(raf);ro.disconnect()};
 },[]);
 return <canvas ref={ref} className="nv-nieve-intro"/>;
}

export function NavidadIntro(){
 const activa=useNavidad();
 if(!activa)return null;
 for(const i of[suelo,arbol,muneco,bosque,brazo])preload(i.src,{as:"image"});
 return <div className="nv-intro" aria-hidden="true">
  <div className="nv-escena">
   <i className="nv-bosque" style={{backgroundImage:`url(${bosque.src})`}}/>
   <i className="nv-suelo" style={{backgroundImage:`linear-gradient(180deg,rgba(2,3,8,0) 45%,rgba(2,3,8,.6)),url(${suelo.src})`}}/>
   <div className="nv-arbol">
    <img ref={suave} src={arbol.src} width={arbol.width} height={arbol.height} alt="" decoding="async"/>
    {HALOS.map((h,k)=><i key={k} className="nv-halos" style={{backgroundImage:h,animationDelay:`${-k*.62}s`,animationDuration:`${1.5+k*.22}s`}}/>)}
    <i className="nv-estrella" style={{top:ESTRELLA_Y+"%"}}/>
   </div>
   <div className="nv-muneco">
    <img ref={suave} className="nv-saludo" src={brazo.src} width={brazo.width} height={brazo.height} alt="" decoding="async"/>
    <img ref={suave} src={muneco.src} width={muneco.width} height={muneco.height} alt="" decoding="async"/>
   </div>
  </div>
  <NieveIntro/>
 </div>;
}
