"use client";
import {useEffect,useLayoutEffect,useMemo,useRef,useState,useSyncExternalStore,type CSSProperties,type RefObject} from "react";
import {esNavidad} from "../lib/navidad";
import {azar,trazarCopete,trazarNieve} from "../lib/nieve-trazo";
import {trazarBase,trazarNieve as trazarNieveP3,type TipoNieve} from "../lib/nieve-p3";
import "./navidad.css";
import {preload} from "react-dom";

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

/** Degradados, brillo de las bolas y grano de la nieve: una sola vez por página. */
function NieveDefs(){
 return <svg className="nv-defs" width="0" height="0" aria-hidden="true"><defs>
  <linearGradient id="nv-g-nieve" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff"/><stop offset=".55" stopColor="#f0f7ff"/><stop offset="1" stopColor="#cfe2f6"/></linearGradient>
  <linearGradient id="nv-g-fondo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e6f1fc"/><stop offset="1" stopColor="#a8c6e7"/></linearGradient>
  <radialGradient id="nv-g-bola" cx=".38" cy=".34" r=".78"><stop offset=".42" stopColor="#000" stopOpacity="0"/><stop offset="1" stopColor="#000" stopOpacity=".4"/></radialGradient>
  <pattern id="nv-grano" width="9" height="8" patternUnits="userSpaceOnUse"><circle cx="1.6" cy="2" r=".6" fill="#9dbde0" opacity=".5"/><circle cx="6.2" cy="5.8" r=".5" fill="#a6c5e6" opacity=".45"/><circle cx="5" cy="1.2" r=".45" fill="#fff"/><circle cx="2.8" cy="6.4" r=".35" fill="#fff"/><circle cx="8" cy="3.4" r=".3" fill="#c3d9f0"/></pattern>
 </defs></svg>;
}
/** Nevada al entrar en la app (solo en Navidad). */
export function Nevada(){return useNavidad()?<><NieveDefs/><NevadaCristal/></>:null}

const destellosSvg=(d:[number,number][],clase="nv-destello")=>d.map(([x,y],i)=>`<path class="${clase}" style="animation-delay:${(-i*.73).toFixed(2)}s" d="M${x} ${y-3}L${x+.7} ${y-.7}L${x+3} ${y}L${x+.7} ${y+.7}L${x} ${y+3}L${x-.7} ${y+.7}L${x-3} ${y}L${x-.7} ${y-.7}Z"/>`).join("");

/* ---------- Barra de navegación: dos capas de nieve con textura y goterones redondos ---------- */
const LUCES=["#ff3b5c","#ffd23f","#3df58a","#3fb6ff","#c77dff"];
/** Guirnalda de luces de colores que cuelga entre clavos, de x0 a x1 (y=0 es la línea donde se sujeta). */
function guirnaldaSvg(x0:number,x1:number){
 const tramos=Math.max(6,Math.round((x1-x0)/30)),paso=(x1-x0)/tramos;
 let cable=`M${x0.toFixed(1)} 0`,luces="";
 for(let i=0;i<tramos;i++){const a=x0+paso*i,b=a+paso,m=(a+b)/2;cable+=`Q${m.toFixed(1)} 9 ${b.toFixed(1)} 0`;
  luces+=`<g class="nv-bombilla" style="--c:${LUCES[i%LUCES.length]};--d:${(i*.14-14).toFixed(2)}s" transform="translate(${m.toFixed(1)} 4.6)"><rect x="-1.4" y="-1.6" width="2.8" height="2.4" rx=".5" class="nv-casquillo"/><ellipse cy="3" rx="2.4" ry="3.4" class="nv-cristal"/></g>`}
 return`<path class="nv-cable" d="${cable}"/>`+luces;
}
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
  const atras=trazarNieve({ancho:w,radio:r,semilla:77,forma:7,alto:17,caida:1});
  const frente=trazarNieve({ancho:w,radio:r,semilla:2026,forma:9,alto:10,caida:6.5});
  return{atras,frente,destellos:destellosSvg([...frente.destellos,...atras.destellos])};
 },[w,r]);
 if(!caja||!dibujo)return null;
 return <svg className="nv-barra" style={{left:caja.x,top:caja.y-30,width:w}} width={w} height={50} viewBox={`0 -30 ${w} 50`} aria-hidden="true">
  <path className="nv-n-fondo" d={dibujo.atras.nieve}/>
  <path className="nv-n-grano" d={dibujo.atras.nieve}/>
  <path className="nv-n-brillo nv-n-brillo-fondo" d={dibujo.atras.brillo}/>
  <path className="nv-n-sombra" d={dibujo.frente.sombra}/>
  <path className="nv-n-nieve" d={dibujo.frente.nieve}/>
  <path className="nv-n-grano" d={dibujo.frente.nieve}/>
  <path className="nv-n-brillo" d={dibujo.frente.brillo}/>
  <g dangerouslySetInnerHTML={{__html:dibujo.destellos}}/>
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
 return <span className="nv-copete" aria-hidden="true"><svg viewBox="0 -1 100 15" preserveAspectRatio="none"><path className="nv-n-sombra" d={t.sombra}/><path className="nv-n-nieve" d={t.nieve}/></svg></span>;
}

/* ---------- Nieve encima de los recuadros (10 formas) y adornos repartidos ---------- */
/* ---------- Nieve de los recuadros: la misma que en Porra 3 RFEF ----------
   Se coloca por la posición del recuadro dentro de la pestaña (offsetTop/offsetLeft), no por cómo se ve en pantalla,
   así no se descoloca con animaciones ni scroll, y se dibuja antes de que el navegador pinte: no parpadea. */
const REPARTO:(TipoNieve|null)[]=["izquierda","claros","manto","derecha",null,"islas","centro"];
const MUNECO=(txapela:boolean)=>`<ellipse cx="22" cy="55" rx="21" ry="5" fill="#a8c8e4"/><ellipse cx="22" cy="54" rx="20" ry="4" fill="#f7fbff"/>
<path d="M12 33L3 26M5.5 28L3.5 31M32 33L41 25M38.5 27L41 30" stroke="#7a4d2c" stroke-width="1.7" stroke-linecap="round"/>
<circle cx="22" cy="42" r="13" fill="#a8c8e4"/><circle cx="21.3" cy="41.3" r="12.3" fill="#f7fbff"/><circle cx="22" cy="22" r="9.5" fill="#a8c8e4"/><circle cx="21.5" cy="21.5" r="8.9" fill="#f7fbff"/>
<g fill="#1d2a38"><circle cx="18.5" cy="20" r="1.3"/><circle cx="25" cy="20" r="1.3"/><circle cx="21.5" cy="39.5" r="1.3"/><circle cx="21.5" cy="45" r="1.3"/></g><path d="M21.5 22L29.5 24L21.5 24.8Z" fill="#ff8a2b"/><path d="M17.8 25.8Q20.5 28.2 23.5 27" fill="none" stroke="#1d2a38" stroke-width="1.1" stroke-linecap="round"/>
${txapela?`<path d="M14 30Q22 34 30 30L29 34Q22 37 15 34Z" fill="#3b78c9"/><path d="M25 33L31 42L27 43L22.5 34.5Z" fill="#2c60a8"/><path d="M9.5 14.5C9 9 16 7.5 22 7.5C29 7.5 35.5 9.5 34 14C31 17 13 17.5 9.5 14.5Z" fill="#33445a" stroke="#8fa9c4" stroke-width=".8"/><path d="M22 8V5.5" stroke="#8fa9c4" stroke-width="1.8" stroke-linecap="round"/>`
:`<path d="M14 30Q22 34 30 30L29 34Q22 37 15 34Z" fill="#d81f2f"/><path d="M18 33L13.5 42L17.5 43L21.5 34.5Z" fill="#a81322"/><path d="M15 13L15.7 3.5H27.3L28 13Z" fill="#33445a" stroke="#8fa9c4" stroke-width=".8"/><rect x="15.2" y="9.5" width="12.7" height="2.6" fill="#d81f2f"/><rect x="11" y="12.3" width="21" height="2.7" rx="1.3" fill="#1b222c"/>`}`;
const REGALOS_P=`<rect x="17" y="6" width="25" height="27" rx="2.5" fill="#c81e30"/><rect x="33" y="6" width="9" height="27" rx="2.5" fill="#a31425"/><rect x="26.5" y="6" width="5" height="27" fill="#ffd34d"/><rect x="15.5" y="4" width="28" height="7" rx="2" fill="#e23546"/><rect x="26.5" y="4" width="5" height="7" fill="#ffe28a"/><path d="M29 4C24-3 18-1 20 2.5C21.5 4.5 26 4.5 29 4C34-3 40-1 38 2.5C36.5 4.5 32 4.5 29 4Z" fill="#ffd34d"/>
<rect x="2" y="18" width="20" height="16" rx="2" fill="#2f8a58"/><rect x="15" y="18" width="7" height="16" rx="2" fill="#1f6b43"/><rect x="10" y="18" width="4" height="16" fill="#fff"/><rect x="1" y="16" width="22" height="5.5" rx="1.7" fill="#3ba56b"/><rect x="10" y="16" width="4" height="5.5" fill="#fff"/><path d="M12 16C8 10.5 3.5 12 5 14.5C6 16.2 9.5 16.3 12 16C16 10.5 20.5 12 19 14.5C18 16.2 14.5 16.3 12 16Z" fill="#fff"/>
<path d="M15.5 5.2C18 2.8 21 4.6 24 3.2" fill="none" stroke="#f9fcff" stroke-width="2.6" stroke-linecap="round"/>`;
const ARBOL_P=`<path d="M16 42H22V51H16Z" fill="#6b4529"/><path d="M19 24L37 45Q28 48 19 45Q10 48 1 45Z" fill="#176040"/><path d="M19 14L33 33Q26 36 19 33.5Q12 36 5 33Z" fill="#1f7a4d"/><path d="M19 5L29 21Q24 24 19 21.5Q14 24 9 21Z" fill="#2f8a58"/>
<path d="M19 6.5L23.5 13.5Q21 13 19 15Q16.5 13 14.5 13.5ZM9.5 27.5L5 33Q8 34 10.5 33Q11 30 9.5 27.5ZM28.5 27.5L33 33Q30 34.5 27.5 33Q27 30 28.5 27.5ZM7 38.5L1 45Q5 46.7 8.5 45.5Q9.5 41.5 7 38.5ZM31 38.5L37 45Q33 46.7 29.5 45.5Q28.5 41.5 31 38.5Z" fill="#f9fcff"/>
<path d="M19 0L20.5 3.4L24 3.8L21.4 6.2L22.1 9.8L19 8L15.9 9.8L16.6 6.2L14 3.8L17.5 3.4Z" fill="#ffd34d"/><g><circle cx="15" cy="19" r="1.7" fill="#ff4d5e"/><circle cx="23" cy="29" r="1.9" fill="#ffc93c"/><circle cx="14" cy="30" r="1.8" fill="#46b8ff"/><circle cx="19" cy="40" r="2" fill="#ff4d5e"/><circle cx="26" cy="41" r="1.8" fill="#46b8ff"/><circle cx="12" cy="41" r="1.8" fill="#ffc93c"/></g>`;
const BOLAS_NIEVE=`<ellipse cx="22" cy="31" rx="21" ry="3.2" fill="#a8c8e4"/><circle cx="12" cy="22" r="8.6" fill="#a8c8e4"/><circle cx="11.4" cy="21.4" r="8" fill="#f7fbff"/><circle cx="32" cy="22.5" r="8.2" fill="#a8c8e4"/><circle cx="31.4" cy="21.9" r="7.6" fill="#f7fbff"/><circle cx="21.5" cy="11.5" r="8" fill="#a8c8e4"/><circle cx="20.9" cy="10.9" r="7.4" fill="#f7fbff"/><g fill="#fff"><circle cx="8.5" cy="18.5" r="1.8"/><circle cx="18" cy="8" r="1.7"/><circle cx="29" cy="19" r="1.6"/></g><g fill="#cfe2f3"><circle cx="14" cy="25" r=".9"/><circle cx="24" cy="14" r=".8"/><circle cx="34" cy="25" r=".8"/></g>`;
const CAMPANA=(x:number,g:number)=>`<g transform="rotate(${g} ${x} 11)"><path d="M${x} 11C${x-5.5} 11 ${x-6.5} 16 ${x-6.5} 21.5C${x-6.5} 25.5 ${x-8.5} 27.5 ${x-8.5} 28.5H${x+8.5}C${x+8.5} 27.5 ${x+6.5} 25.5 ${x+6.5} 21.5C${x+6.5} 16 ${x+5.5} 11 ${x} 11Z" fill="#f2b534"/><path d="M${x-3.5} 15Q${x-4.5} 20 ${x-4} 24" fill="none" stroke="#ffe08a" stroke-width="1.6" stroke-linecap="round"/><path d="M${x-8.5} 28.5H${x+8.5}" stroke="#c98a12" stroke-width="2" stroke-linecap="round"/><circle cx="${x}" cy="31" r="2.3" fill="#c98a12"/></g>`;
const CAMPANAS_P=`<path d="M19 0V9" stroke="#b81828" stroke-width="2"/>${CAMPANA(12,-16)}${CAMPANA(26,16)}<path d="M19 9C13.5 3.5 7 5.5 10 10C11.5 12 15.5 11.5 19 9C24.5 3.5 31 5.5 28 10C26.5 12 22.5 11.5 19 9Z" fill="#d81f2f"/><path d="M19 9L15 17M19 9L23 17" stroke="#d81f2f" stroke-width="2.4" stroke-linecap="round"/><circle cx="19" cy="9" r="2.6" fill="#ffd34d"/>`;
// Sin bastones: se quitaron a petición. Las campanas van colgadas arriba, en algún recuadro suelto.
const ADORNOS_P:{svg:string;w:number;h:number;vivo?:boolean}[]=[
 {svg:MUNECO(false),w:44,h:60,vivo:true},{svg:REGALOS_P,w:44,h:36},{svg:MUNECO(true),w:44,h:60,vivo:true},{svg:ARBOL_P,w:38,h:52},{svg:BOLAS_NIEVE,w:44,h:34},
];
const COLGADO={svg:CAMPANAS_P,w:38,h:34},MAX_COLGADOS=3;
const MAX_ADORNOS=5,ALTO_BASE=10,MARGEN=16;
/** Recuadro de contenido: redondeado, con fondo o borde, de buen tamaño y que no sea un botón. */
function esRecuadro(el:HTMLElement){
 if(el.matches("a,button,input,label,select,textarea,img,nav,ul,li"))return false;
 if(el.offsetWidth<150||el.offsetHeight<56)return false;
 const st=getComputedStyle(el);
 if((parseFloat(st.borderTopLeftRadius)||0)<12||st.position==="fixed"||st.visibility==="hidden")return false;
 return st.backgroundImage!=="none"||!/^(transparent|rgba\(0, 0, 0, 0\))$/.test(st.backgroundColor)||parseFloat(st.borderTopWidth)>0;
}
/** ¿Está libre esa zona del recuadro? Nunca se tapa texto, iconos ni botones. */
function zonaLibre(el:HTMLElement,zonas:{l:number;r:number;t:number;b:number}[]){
 const choca=(q:DOMRect)=>q.width>0&&q.height>0&&zonas.some(z=>q.left<z.r&&q.right>z.l&&q.top<z.b&&q.bottom>z.t);
 for(const n of el.querySelectorAll("svg,img,button,input,textarea,a"))if(choca(n.getBoundingClientRect()))return false;
 const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),rango=document.createRange();
 while(w.nextNode()){if(!w.currentNode.textContent?.trim())continue;rango.selectNodeContents(w.currentNode);for(const q of rango.getClientRects())if(choca(q))return false}
 return true;
}
function elegirAdorno(el:HTMLElement,desde:number){
 const c=el.getBoundingClientRect();
 for(const lado of ["der","izq"] as const)for(let k=0;k<ADORNOS_P.length;k++){
  const n=(desde+k)%ADORNOS_P.length,a=ADORNOS_P[n],x=lado==="der"?c.right-a.w-MARGEN:c.left+MARGEN;
  if(c.height<a.h+16)continue;
  if(zonaLibre(el,[{l:x-4,r:x+a.w+4,t:c.bottom-a.h-6,b:c.bottom},{l:c.left,r:c.right,t:c.bottom-ALTO_BASE,b:c.bottom}]))return{n,lado};
 }
 return null;
}
/** Campanas colgadas en una esquina de arriba, bajo la nieve: solo si no tapan nada. */
function elegirColgado(el:HTMLElement){
 const c=el.getBoundingClientRect(),a=COLGADO;
 if(c.height<a.h+40)return null;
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
   const vistos=new Set<HTMLElement>();let colgados=0,previoColgado=false,puestosBase=0,turno=base%ADORNOS_P.length,i=0,previo=false;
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
     if(t)p.g.insertAdjacentHTML("afterbegin",`<svg class="nr-capa" width="${w+12}" height="70" viewBox="-6 -24 ${w+12} 70"><path class="nr-sombra" d="${t.sombra}"/><path class="nr-blanco" d="${t.blanco}"/></svg>`);
    }
    p.g.style.left=`${x}px`;p.g.style.top=`${y}px`;
    if(nuevo)acompanar(el,p.g,pagina);
    // Base nevada con adorno: solo donde sobra sitio, y de vez en cuando se salta uno para que no vayan seguidos.
    const claveBase=`${w}|${h}|${el.textContent?.length}|${i}|${previo}`;
    if(claveBase!==p.claveBase){
     p.claveBase=claveBase;p.base?.remove();p.base=null;p.adorno=-1;
     const e=!(previo&&i%3===2)&&h>=70&&puestosBase<MAX_ADORNOS?elegirAdorno(el,turno):null;
     if(e){
      const a=ADORNOS_P[e.n],s=base+p.n*104729,t=trazarBase({ancho:w,radio,semilla:s,lado:e.lado,alto:ALTO_BASE});
      p.adorno=e.n;p.base=document.createElement("div");p.base.className="nr-base";
      p.base.innerHTML=`<svg class="nr-monton" width="${w}" height="40" viewBox="0 -40 ${w} 40"><path class="nr-sombra" d="${t.sombra}"/><path class="nr-blanco" d="${t.blanco}"/></svg><div class="nr-adorno${a.vivo?" nr-muneco":""}" style="${e.lado==="der"?`left:${w-a.w-MARGEN}px`:`left:${MARGEN}px`}"><svg viewBox="-1 -3 ${a.w+2} ${a.h+3}" width="${a.w+2}" height="${a.h+3}">${a.svg}</svg></div>`;
      p.g.append(p.base);
     }else if(colgados<MAX_COLGADOS&&!previoColgado&&h>=80){
      // De vez en cuando, campanas colgadas arriba en vez de adorno abajo.
      const lado=elegirColgado(el);
      if(lado){const a=COLGADO;p.base=document.createElement("div");p.base.className="nr-colgado";p.base.dataset.cuelga="1";
       p.base.style.left=`${lado==="der"?w-a.w-MARGEN-6:MARGEN+6}px`;
       p.base.innerHTML=`<div class="nr-adorno"><svg viewBox="-1 -1 ${a.w+2} ${a.h+2}" width="${a.w+2}" height="${a.h+2}">${a.svg}</svg></div>`;
       p.g.append(p.base)}
     }
    }
    previoColgado=!!p.base?.dataset.cuelga;
    if(p.base?.dataset.cuelga){p.base.style.top="2px";colgados++}
    else if(p.base){p.base.style.top=`${h}px`;puestosBase++;turno=p.adorno+1}
    previo=!!p.base;
   }
   for(const[el,p]of puestos)if(!vistos.has(el)){p.g.remove();puestos.delete(el)}
  };
  const mo=new MutationObserver(m=>{if(m.some(x=>!capa.contains(x.target)))colocar()});
  mo.observe(pagina,{childList:true,subtree:true,attributes:true,attributeFilter:["data-revealed"]});
  const ro=new ResizeObserver(colocar);ro.observe(pagina);
  let guirnalda:SVGSVGElement|null=null,ro2:ResizeObserver|null=null;
  const cabecera=document.querySelector<HTMLElement>(".brandBar");
  // La cabecera no cambia entre pestañas: si la guirnalda ya está y mide lo mismo, se deja tal cual (no parpadea).
  if(cabecera){const colgar=()=>{const ln=getComputedStyle(cabecera,"::after"),l=parseFloat(ln.left)||0,rr=parseFloat(ln.right)||0,ancho=cabecera.clientWidth-l-rr,y=parseFloat(ln.top)||cabecera.clientHeight;
    const clave=`${l}|${y}|${ancho}`;guirnalda=cabecera.querySelector<SVGSVGElement>(":scope>.nv-luces");
    if(guirnalda?.dataset.clave===clave)return;guirnalda?.remove();guirnalda=null;
    if(ancho<60)return;const d=document.createElement("div");d.innerHTML=`<svg class="nv-luces" style="left:${l}px;top:${y}px" width="${ancho}" height="16" viewBox="0 -2 ${ancho} 16" aria-hidden="true">${guirnaldaSvg(0,ancho)}</svg>`;guirnalda=d.firstElementChild as SVGSVGElement;guirnalda.dataset.clave=clave;cabecera.append(guirnalda)};
   colgar();ro2=new ResizeObserver(colgar);ro2.observe(cabecera)}
  colocar();
  return()=>{mo.disconnect();ro.disconnect();ro2?.disconnect();capa.replaceChildren()};
 },[activa,tab]);
 return activa?<div ref={ref} className="nr-recuadros" aria-hidden="true"/>:null;
}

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
const COPITOS=Array.from({length:26},(_,i)=>{const r=azar(900+i);return{l:r()*100,s:2+r()*3.5,d:5+r()*5,t:-r()*8,o:.35+r()*.5}});
const BOLAS:[number,number,number][]=[[38,36,0],[50,38.5,1],[62,34,2],[32,67,3],[44,70.5,0],[56,70,1],[68,65,2],[24,103,1],[37,107.5,3],[50,109,0],[63,107.5,2],[76,102,1]];
/** Trineo de la imagen con vida: las patas de los renos galopan, los cuerpos trotan y el trineo se mece. */
const TRINEO={src:"/navidad-trineo.webp",w:641,h:249,margen:8,fotos:16,ciclo:520};
function TrineoVivo(){
 preload(TRINEO.src,{as:"image",fetchPriority:"high"});
 const ref=useRef<HTMLCanvasElement|null>(null);
 useEffect(()=>{
  const lienzo=ref.current;if(!lienzo)return;
  const ctx=lienzo.getContext("2d");if(!ctx)return;
  let raf=0,vivo=true;const img=new Image();img.decoding="async";img.src=TRINEO.src;
  img.onload=()=>{
   if(!vivo)return;
   const {w,h,margen:m,fotos}=TRINEO,H=h+m*2;
   const tmp=document.createElement("canvas");tmp.width=w;tmp.height=h;const tc=tmp.getContext("2d");if(!tc)return;
   tc.drawImage(img,0,0,w,h);const src=tc.getImageData(0,0,w,h).data;
   const quieto=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
   // Cada foto del ciclo: las patas se cizallan bajo la tripa (onda a lo largo de la recua) y el cuerpo sube y baja.
   const cuadros=Array.from({length:quieto?1:fotos},(_,f)=>{
    const t=f/fotos,out=new ImageData(w,H),d=out.data;
    for(let x=0;x<w;x++){
     const reno=Math.min(1,Math.max(0,(x-138)/14)),fase=2*Math.PI*(t+x/118);
     const bote=reno*1.8*Math.sin(fase+Math.PI/2)+(1-reno)*1.1*Math.sin(2*Math.PI*t*2),tripa=163+(x-150)*.052;
     for(let y=0;y<H;y++){
      const yo=y-m-bote,pata=reno*Math.min(1,Math.max(0,(yo-tripa)/52));
      const sx=Math.round(x-(pata>0?6.5*Math.pow(pata,1.15)*Math.sin(fase):0)),sy=Math.round(yo);
      if(sx<0||sx>=w||sy<0||sy>=h)continue;
      const i=(sy*w+sx)*4,o=(y*w+x)*4;d[o]=src[i];d[o+1]=src[i+1];d[o+2]=src[i+2];d[o+3]=src[i+3];
     }
    }
    const c=document.createElement("canvas");c.width=w;c.height=H;c.getContext("2d")?.putImageData(out,0,0);return c;
   });
   const pintar=(ms:number)=>{
    const f=Math.floor(ms/TRINEO.ciclo*cuadros.length)%cuadros.length;
    ctx.clearRect(0,0,w,H);ctx.drawImage(cuadros[f],0,0);
    if(cuadros.length>1)raf=requestAnimationFrame(pintar);
   };
   raf=requestAnimationFrame(pintar);
  };
  return()=>{vivo=false;cancelAnimationFrame(raf)};
 },[]);
 return <canvas ref={ref} className="nv-trineo-img" width={TRINEO.w} height={TRINEO.h+TRINEO.margen*2} style={{aspectRatio:`${TRINEO.w}/${TRINEO.h+TRINEO.margen*2}`,height:"auto"}}/>;
}

export function NavidadIntro(){
 const activa=useNavidad();
 if(!activa)return null;
 return <div className="nv-intro" aria-hidden="true">
  {COPITOS.map((c,i)=><i key={i} className="nv-copito" style={{left:c.l+"%",width:c.s,height:c.s,opacity:c.o,animationDuration:c.d+"s",animationDelay:c.t+"s"}}/>)}
  <div className="nv-vuelo"><div className="nv-vaiven"><div className="nv-galope">
   <svg className="nv-estela-svg" viewBox="-200 20 210 50">
    <defs><linearGradient id="nv-estela" x1="0" x2="1"><stop offset="0" stopColor="#ffd56a" stopOpacity="0"/><stop offset="1" stopColor="#ffe9a8"/></linearGradient></defs>
    <path className="nv-estela" d="M4 60C-30 50-62 68-100 56C-130 47-162 60-198 52"/>
    <path className="nv-estela nv-estela-fina" d="M6 54C-24 44-58 58-96 48C-126 40-160 50-196 44"/>
   </svg>
   <TrineoVivo/>
  </div></div></div>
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
