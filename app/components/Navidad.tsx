"use client";
import {useEffect,useLayoutEffect,useMemo,useRef,useState,useSyncExternalStore,type CSSProperties,type RefObject} from "react";
import {esNavidad} from "../lib/navidad";
import {azar,FORMAS_NIEVE,trazarCopete,trazarMonton,trazarNieve} from "../lib/nieve-trazo";
import {ADORNOS} from "./navidad-adornos";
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
 let cable=`M${x0.toFixed(1)} -2`,luces="";
 for(let i=0;i<tramos;i++){const a=x0+paso*i,b=a+paso,m=(a+b)/2;cable+=`Q${m.toFixed(1)} 6 ${b.toFixed(1)} -2`;
  luces+=`<g class="nv-bombilla" style="--c:${LUCES[i%LUCES.length]};--d:${(i*.14-14).toFixed(2)}s" transform="translate(${m.toFixed(1)} 2)"><rect x="-1.4" y="-1.6" width="2.8" height="2.4" rx=".5" class="nv-casquillo"/><ellipse cy="3" rx="2.4" ry="3.4" class="nv-cristal"/></g>`}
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
type Zona={l:number;t:number;r:number;b:number};
const MAX_ADORNOS=ADORNOS.length;
const choca=(z:Zona,lista:Zona[])=>lista.some(q=>z.l<q.r&&z.r>q.l&&z.t<q.b&&z.b>q.t);
/** ¿Es un recuadro de contenido? Redondeado, con fondo o borde y de buen tamaño. */
function esRecuadro(el:HTMLElement,anchoMax:number){
 if(el.matches("a,input,label,select,textarea,img,nav,ul,li"))return false;
 const w=el.offsetWidth,h=el.offsetHeight;if(w<(el.matches("button")?96:120)||h<54||w>anchoMax+4)return false;
 const st=getComputedStyle(el);
 if((parseFloat(st.borderTopLeftRadius)||0)<12||st.position==="fixed"||st.visibility==="hidden")return false;
 return st.backgroundImage!=="none"||!/^(transparent|rgba\(0, 0, 0, 0\))$/.test(st.backgroundColor)||parseFloat(st.borderTopWidth)>0;
}
/** Todo lo que un adorno no puede tapar: textos, iconos, imágenes y botones. */
function obstaculos(raiz:HTMLElement,capa:HTMLElement,o:DOMRect,cajas:HTMLElement[]){
 const rs:Zona[]=[],add=(q:DOMRect)=>{if(q.width>0&&q.height>0)rs.push({l:q.left-o.left,t:q.top-o.top,r:q.right-o.left,b:q.bottom-o.top})};
 for(const n of raiz.querySelectorAll<HTMLElement>("img,svg,canvas,video,button,input,select,textarea,a,[role=img]")){
  if(capa.contains(n)||cajas.includes(n))continue;
  // Fondos grandes (fotos de cabecera, decorados) no cuentan: los adornos pueden ir encima.
  const q=n.getBoundingClientRect();if(n.matches("img,svg,canvas,video,[role=img]")&&(q.width>150||q.height>120))continue;
  if(getComputedStyle(n).visibility==="hidden")continue;add(q)}
 const w=document.createTreeWalker(raiz,NodeFilter.SHOW_TEXT,{acceptNode:n=>capa.contains(n)||!n.textContent?.trim()?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
 const rango=document.createRange();
 while(w.nextNode()){rango.selectNodeContents(w.currentNode);for(const q of rango.getClientRects())add(q)}
 return rs;
}
/** Hueco libre (px) entre lo más bajo del contenido del recuadro y su borde inferior. */
function huecoAbajo(el:HTMLElement){
 const b=el.getBoundingClientRect(),borde=parseFloat(getComputedStyle(el).borderBottomWidth)||0;let bajo=b.top;
 for(const n of el.querySelectorAll<HTMLElement>("*")){if(n.closest(".nv-recuadros,.nv-copete"))continue;const q=n.getBoundingClientRect();if(q.width>0&&q.height>0&&q.height<b.height*.85&&q.bottom<=b.bottom+1)bajo=Math.max(bajo,q.bottom)}
 const t=document.createRange(),tw=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
 while(tw.nextNode()){if(!tw.currentNode.textContent?.trim())continue;t.selectNodeContents(tw.currentNode);for(const q of t.getClientRects())if(q.bottom<=b.bottom+1)bajo=Math.max(bajo,q.bottom)}
 return b.bottom-borde-bajo;
}

const MODOS=["cuelga","arriba","base"] as const;

/** Capa dentro de la pestaña: sigue a cada recuadro, así la nieve se mueve con él y no cambia ni su tamaño ni su recorte. */
export function NieveRecuadros({tab}:{tab:string}){
 const activa=useNavidad();
 const ref=useRef<HTMLDivElement|null>(null);
 useLayoutEffect(()=>{
  const capa=ref.current,raiz=capa?.parentElement;
  if(!activa||!capa||!raiz)return;
  const base=[...tab].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,11);
  const puestos=new Map<HTMLElement,{g:HTMLDivElement;clave:string}>();
  let raf=0,hasta=0,espera=0,vivo=true;
  const seguir=()=>{
   const o=capa.getBoundingClientRect();
   for(const[el,p]of puestos){const b=el.getBoundingClientRect();p.g.style.transform=`translate(${(b.left-o.left).toFixed(1)}px,${(b.top-o.top).toFixed(1)}px)`}
   raf=performance.now()<hasta?requestAnimationFrame(seguir):0;
  };
  const animar=(ms:number)=>{hasta=Math.max(hasta,performance.now()+ms);if(!raf)raf=requestAnimationFrame(seguir)};
  const construir=()=>{
   espera=0;if(!vivo)return;
   const anchoMax=raiz.clientWidth,cajas:HTMLElement[]=[];
   const tw=document.createTreeWalker(raiz,NodeFilter.SHOW_ELEMENT,{acceptNode:n=>{
    const el=n as HTMLElement;
    if(el===capa||el.matches('[role="dialog"],[aria-modal="true"]'))return NodeFilter.FILTER_REJECT;
    if(esRecuadro(el,anchoMax)){cajas.push(el);return NodeFilter.FILTER_REJECT}
    return NodeFilter.FILTER_SKIP;
   }});
   while(tw.nextNode()){/* recorre */}
   const o=capa.getBoundingClientRect();let obs:Zona[]|null=null;const ocupado:Zona[]=[];
   let adornos=0,turnoAdorno=base%ADORNOS.length,turnoModo=base%3,previo=false;
   const vistos=new Set<HTMLElement>(),usados=new Set<string>();
   cajas.forEach((el,i)=>{
    vistos.add(el);
    const w=el.offsetWidth,h=el.offsetHeight,radio=parseFloat(getComputedStyle(el).borderTopLeftRadius)||16,clave=`${w}|${h}|${radio}|${i}`;
    const viejo=puestos.get(el);
    if(viejo&&viejo.clave===clave){const z=viejo.g.dataset.zona;if(z){ocupado.push(JSON.parse(z));adornos++;previo=true;if(viejo.g.dataset.adorno)usados.add(viejo.g.dataset.adorno)}else previo=false;return}
    viejo?.g.remove();
    const b=el.getBoundingClientRect(),bx=b.left-o.left,by=b.top-o.top;
    const s=base*7919+i*104729,r=azar(s),forma=(base+i)%FORMAS_NIEVE;
    const alto=8+r()*5,caida=forma===9?6+r()*3:2.5+r()*3.5;
    const n=trazarNieve({ancho:w,radio,semilla:s,forma,alto,caida});
    // Unas cajas llevan la nieve arriba y otras abajo, acumulada en el fondo.
    // En Inicio el primer recuadro lleva las luces de Navidad arriba (y la nieve abajo).
    const luces=tab==="inicio"&&i===0,hueco=huecoAbajo(el),abajo=hueco>=12&&(luces||(i+(tab==="inicio"?1:base))%2===1);
    let tapa=`<svg class="nv-tapa" style="left:-6px;top:-30px" width="${w+12}" height="${36+caida}" viewBox="-6 -30 ${w+12} ${36+caida}"><path class="nv-n-sombra" d="${n.sombra}"/><path class="nv-n-nieve" d="${n.nieve}"/><path class="nv-n-grano" d="${n.nieve}"/><path class="nv-n-brillo" d="${n.brillo}"/>${destellosSvg(n.destellos)}</svg>`;
    if(abajo){const k=forma%5,hm=Math.min(8+r()*4,(hueco-3)*.75),tramos:[number,number][]=k===0?[[w/2,w]]:k===1?[[w*.32,w*.64]]:k===2?[[w*.68,w*.64]]:k===3?[[w/2,w*.7]]:[[w*.26,w*.44],[w*.74,w*.44]];
     tapa=`<svg class="nv-tapa nv-fondo-nieve" style="left:0;top:${h-hm-8}px" width="${w}" height="${hm+8}" viewBox="0 ${-hm-8} ${w} ${hm+8}">`+tramos.map(([c,l],q)=>{const m=trazarMonton({ancho:w,radio,semilla:s+11+q,centro:c,largo:l,alto:hm*(q?.8:1)});return`<path class="nv-n-nieve" d="${m.nieve}"/><path class="nv-n-grano" d="${m.nieve}"/><path class="nv-n-brillo" d="${m.brillo}"/>`}).join("")+`</svg>`}
    if(luces){if(!abajo)tapa="";tapa+=`<svg class="nv-luces" style="left:0;top:-4px" width="${w}" height="16" viewBox="0 -4 ${w} 16">${guirnaldaSvg(radio*.9,w-radio*.9)}</svg>`}
    // Un adorno por recuadro como mucho, nunca encima de textos ni botones, y no en todos.
    let adorno="",zona:Zona|null=null,antes="",elegido="";
    if(adornos<MAX_ADORNOS){
     obs??=obstaculos(raiz,capa,o,cajas);
     const margen=Math.max(14,radio*.8),lados=r()<.5?(["der","izq"] as const):(["izq","der"] as const);
     busca:for(const esc of [1.2,.85])for(let k=0;k<3;k++){const modo=MODOS[(turnoModo+k)%3];
      for(const lado of lados)for(const dentro of [0,w*.2])for(let j=0;j<ADORNOS.length;j++){
       const n2=(turnoAdorno+j)%ADORNOS.length,a0=ADORNOS[n2],a={...a0,w:Math.round(a0.w*esc),h:Math.round(a0.h*esc)};
       if((modo==="cuelga")!==(a.modo==="cuelga")||usados.has(a0.id))continue;
       const x=lado==="der"?w-margen-a.w-dentro:margen+dentro;let top:number;
       if(modo==="cuelga"){if(luces||h<a.h+24)continue;top=2}
       else if(modo==="arriba"){if(abajo||luces)continue;top=n.cimaEn(x+a.w/2)+2.5-a.h;if(by+top<0)continue}
       else{if(h<a.h+30)continue;top=h-(abajo?10:4)-a.h}
       const z={l:bx+x-4,t:by+top-2,r:bx+x+a.w+4,b:by+(modo==="cuelga"?top+a.h+4:modo==="arriba"?2:h)};
       if(choca(z,obs)||choca(z,ocupado))continue;
       zona=z;
       const dibujo=`<div class="nv-adorno nv-${modo}" style="left:${x}px;top:${top.toFixed(1)}px;width:${a.w}px;height:${a.h}px"><svg viewBox="0 0 ${a0.w} ${a0.h}" width="${a.w}" height="${a.h}">${a.svg}</svg></div>`;
       if(modo==="base"&&!abajo){const largo=a.w+16,lim=radio*.7+largo/2,centro=Math.min(Math.max(x+a.w/2,lim),w-lim);const m=trazarMonton({ancho:w,radio,semilla:s+3,centro,largo,alto:6});antes=`<svg class="nv-monton" style="left:0;top:${h-14}px" width="${w}" height="14" viewBox="0 -14 ${w} 14"><path class="nv-n-nieve" d="${m.nieve}"/><path class="nv-n-grano" d="${m.nieve}"/><path class="nv-n-brillo" d="${m.brillo}"/></svg>`}
       adorno=dibujo;turnoAdorno=n2+1;usados.add(a0.id);elegido=a0.id;turnoModo=(turnoModo+k+1)%3;
       if(modo==="cuelga"){antes=dibujo;adorno=""}
       break busca;
      }}
    }
    const g=document.createElement("div");g.className="nv-caja";
    g.innerHTML=antes+tapa+adorno;
    if(zona){g.dataset.zona=JSON.stringify(zona);g.dataset.adorno=elegido;ocupado.push(zona);adornos++;previo=true}else previo=false;
    g.style.transform=`translate(${bx.toFixed(1)}px,${by.toFixed(1)}px)`;
    capa.append(g);puestos.set(el,{g,clave});
   });
   for(const[el,p]of puestos)if(!vistos.has(el)){p.g.remove();puestos.delete(el)}
   animar(1200);
  };
  const pedir=(ms=250)=>{if(!espera)espera=window.setTimeout(construir,ms)};
  const mo=new MutationObserver(m=>{if(m.some(x=>!capa.contains(x.target)))pedir()});
  mo.observe(raiz,{childList:true,subtree:true,attributes:true,attributeFilter:["class","data-revealed"]});
  const ro=new ResizeObserver(()=>{pedir(120);animar(600)});ro.observe(raiz);
  // La pestaña entra animada: la nieve se posa cuando ya está quieta.
  pedir(450);
  return()=>{vivo=false;mo.disconnect();ro.disconnect();cancelAnimationFrame(raf);window.clearTimeout(espera);capa.replaceChildren()};
 },[activa,tab]);
 return activa?<div ref={ref} className="nv-recuadros" aria-hidden="true"/>:null;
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
