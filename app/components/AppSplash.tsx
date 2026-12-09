"use client";
import {useEffect,useRef,useState,type CSSProperties} from "react";
import localFont from "next/font/local";
import CREST from "./neon-crest.json";
import "./app-splash.css";

/* Montserrat oficial de Google Fonts (v9, variable 100–900, normal y cursiva), incluida en app/fonts
   para que la build no dependa de descargarla. El navegador solo baja la cursiva si se usa. */
const montserrat=localFont({src:[
  {path:"../fonts/Montserrat-latin-var.woff2",weight:"100 900",style:"normal"},
  {path:"../fonts/Montserrat-latin-var-italic.woff2",weight:"100 900",style:"italic"},
],display:"swap"});

/* Pantalla de carga inicial: intro de neón. Cada línea del escudo vectorizado del CD Derio se dibuja desde cero
   como un tubo de neón rojo-azul, el letrero se enciende y QUINIDERIO aparece letra a letra (Montserrat, como la Derio Cup).
   Se entra tocando la pantalla, en cualquier momento; mientras tanto la app carga datos e imágenes por detrás. */
/** Espera máxima extra, tras tocar, a que lleguen los datos y las imágenes de la primera pantalla. */
export const SPLASH_EXTRA_MS = 2500;
type Raw=[number,number,number,number,number,number[]];
type Stroke={t0:number;d:number;w:number;L:number;f:number[];cum:Float32Array;n:number};
const CW=1460,CH=2000,DRAW_END=4.0,END=5.2;
const cl=(x:number,a=0,b=1)=>Math.min(b,Math.max(a,x));
const seg=(t:number,a:number,b:number)=>cl((t-a)/(b-a));
const io=(t:number)=>t<.5?4*t*t*t:1-((-2*t+2)**3)/2;
const out=(t:number)=>1-(1-t)**3;
let strokes:Stroke[]|null=null;
function prepare(){
 if(strokes)return strokes;
 strokes=(CREST as unknown as Raw[]).map(([t0,d,w,,,f])=>{const n=f.length/2,cum=new Float32Array(n);let acc=0;
  for(let i=1;i<n;i++){acc+=Math.hypot(f[2*i]-f[2*i-2],f[2*i+1]-f[2*i-1]);cum[i]=acc}
  return{t0,d,w,L:acc,f,cum,n}});
 return strokes;
}
function trace(c:CanvasRenderingContext2D,s:Stroke,from:number,to:number){
 const{f,cum}=s;let i=1;
 while(i<s.n&&cum[i]<from)i++;
 const pt=(k:number,len:number)=>{const a=cum[k-1],b=cum[k],u=b>a?(len-a)/(b-a):0;return[f[2*k-2]+(f[2*k]-f[2*k-2])*u,f[2*k-1]+(f[2*k+1]-f[2*k-1])*u]};
 const p0=pt(Math.min(i,s.n-1),from);c.moveTo(p0[0],p0[1]);
 for(;i<s.n&&cum[i]<to;i++)c.lineTo(f[2*i],f[2*i+1]);
 const p1=pt(Math.min(i,s.n-1),to);c.lineTo(p1[0],p1[1]);
}
export function crestBox(W:number,H:number){const cw=Math.min(W*.74,H*.56*CW/CH),ch=cw*CH/CW;return{cw,ch,x:(W-cw)/2,y:H*.4-ch/2,s:cw/CW}}

/* Neon colours from the CD Derio crest: saturated glass at the edge, pastel body and a hot white centre. */
const TUBE:[number,string][]=[[.04,"#ff2448"],[.48,"#b833ff"],[.86,"#2470ff"]];
const CORE:[number,string][]=[[.04,"#ffd6dd"],[.48,"#f3d9ff"],[.86,"#d5e3ff"]];
function grad(c:CanvasRenderingContext2D,stops:[number,string][]){const g=c.createLinearGradient(CW*.3,0,CW*.7,CH);for(const[o,col]of stops)g.addColorStop(o,col);return g}
function layer(){const c=document.createElement("canvas");return{c,x:c.getContext("2d")!}}
type Vis=[Stroke,number,number,boolean,number];

function createRenderer(cv:HTMLCanvasElement){
 const ctx=cv.getContext("2d")!,list=prepare(),tube=layer(),mask=layer();
 /* Light around the tubes at three radii (in tube widths): tight halo, wide halo and the light falling on the wall. */
 const LV=[{q:.5,r:3.2,a:1.1},{q:.25,r:9,a:.85},{q:.125,r:26,a:.6}].map(o=>({...o,...layer()}));
 const settle=Math.max(...list.map(s=>s.t0+s.d))+.4;
 let W=0,H=0,k=1,cached=false;
 const resize=()=>{k=Math.min(window.devicePixelRatio||1,3);W=cv.clientWidth;H=cv.clientHeight;
  cv.width=tube.c.width=Math.round(W*k);cv.height=tube.c.height=Math.round(H*k);
  mask.c.width=Math.round(W*k*.5);mask.c.height=Math.round(H*k*.5);
  for(const L of LV){L.c.width=Math.max(1,Math.round(W*k*L.q));L.c.height=Math.max(1,Math.round(H*k*L.q))}
  cached=false};
 const paint=(t:number,b:ReturnType<typeof crestBox>)=>{
  const tw=cl(b.cw/118,2,3.4)/b.s,vis:Vis[]=[];
  for(const s of list){const p=io(seg(t,s.t0,s.t0+s.d)),len=s.L*p;if(len<tw*.6)continue;
   /* a line fades in from nothing while it starts, so no dot appears where it begins */
   vis.push([s,len,p<1?cl(len/(tw*3)):1,p<1,p<1?1:1-seg(t,s.t0+s.d,s.t0+s.d+.35)])}
  const setT=(c:CanvasRenderingContext2D,q:number)=>c.setTransform(b.s*k*q,0,0,b.s*k*q,b.x*k*q,b.y*k*q);
  /* 1) light mask: white strokes slightly wider than the glass */
  const m=mask.x;m.setTransform(1,0,0,1,0,0);m.clearRect(0,0,mask.c.width,mask.c.height);setT(m,.5);m.lineJoin="round";m.strokeStyle="#fff";
  for(const[s,len,ga,drawing]of vis){m.beginPath();trace(m,s,0,len);m.lineCap=drawing?"butt":"round";m.globalAlpha=ga;m.lineWidth=tw*s.w*1.35;m.stroke()}
  m.globalAlpha=1;
  /* 2) real gaussian light: the shadow of an off-canvas copy of the mask (works in Safari too), then tinted red→violet→blue */
  for(const L of LV){const x=L.x,w=L.c.width,h=L.c.height,off=w+h+200;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,w,h);
   x.shadowColor="#fff";x.shadowBlur=L.r*tw*b.s*k*L.q;x.shadowOffsetX=off;x.drawImage(mask.c,-off,0,w,h);
   x.shadowColor="transparent";x.shadowBlur=0;x.shadowOffsetX=0;
   x.globalCompositeOperation="source-in";setT(x,L.q);x.fillStyle=grad(x,TUBE);x.fillRect(-CW,-CH,CW*3,CH*3);x.globalCompositeOperation="source-over"}
  /* 3) the glass tube, pass by pass so where tubes meet the bright cores stay on top and no dark seams appear */
  const c=tube.x;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,tube.c.width,tube.c.height);setT(c,1);c.lineJoin="round";
  for(const[style,wk,ak]of[[grad(c,TUBE),1,1],[grad(c,CORE),.5,1],["#fff",.2,.75]]as[CanvasGradient|string,number,number][]){c.strokeStyle=style;
   for(const[s,len,ga,drawing]of vis){c.beginPath();trace(c,s,0,len);c.lineCap=drawing?"butt":"round";c.globalAlpha=ga*ak;c.lineWidth=tw*s.w*wk;c.stroke()}}
  /* fine glints at the drawing tips */
  c.lineCap="round";c.strokeStyle="#fff";
  for(const[s,len,ga,,fade]of vis){if(fade<=0)continue;const hl=Math.min(len,s.L*.1,70);c.beginPath();trace(c,s,len-hl*.5,len);c.globalAlpha=ga*fade;c.lineWidth=tw*s.w*.55;c.stroke()}
  c.globalAlpha=1;
 };
 const draw=(t:number)=>{
  if(!W)return;const b=crestBox(W,H);
  /* once every line is lit the layers no longer change: only the switch-on flicker is recomposed */
  if(!(cached&&t>=settle)){paint(t,b);cached=t>=settle}
  const fl=[1,.25,1,.5,.15,1,.7,1],ft=seg(t,3.45,3.95),flick=ft>0&&ft<1?fl[Math.floor(ft*fl.length)]:1;
  const on=out(seg(t,3.8,4.3)),lit=(.8+.2*on)*flick,glow=(.72+.28*on)*flick;
  /* 4) dark wall, light spill, halos and the glass on top */
  ctx.setTransform(1,0,0,1,0,0);
  const cx=W*k/2,cy=(b.y+b.ch*.45)*k,g=ctx.createRadialGradient(cx,cy,0,cx,cy,Math.max(W,H)*k*.8);
  g.addColorStop(0,"#0b0f22");g.addColorStop(1,"#020308");ctx.fillStyle=g;ctx.fillRect(0,0,cv.width,cv.height);
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";ctx.globalCompositeOperation="lighter";
  for(let i=LV.length-1;i>=0;i--){ctx.globalAlpha=LV[i].a*glow;ctx.drawImage(LV[i].c,0,0,cv.width,cv.height)}
  ctx.globalCompositeOperation="source-over";ctx.globalAlpha=lit;ctx.drawImage(tube.c,0,0);ctx.globalAlpha=1;
 };
 return{resize,draw,size:()=>({W,H})};
}

let tapped=false;
const waiters:(()=>void)[]=[];
function tapIntro(){if(tapped)return;tapped=true;waiters.splice(0).forEach(fn=>fn())}

export default function AppSplash({ready}:{ready:boolean}){
 const canvas=useRef<HTMLCanvasElement>(null);
 const [phase,setPhase]=useState<"play"|"name"|"prompt">("play");
 const [entering,setEntering]=useState(false);
 const [wordTop,setWordTop]=useState<number|null>(null);
 useEffect(()=>{
  tapped=false;
  const cv=canvas.current;if(!cv)return;
  const r=createRenderer(cv),reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let t=reduce?END:0,start=0,raf=0,named=false,prompted=false;
  const place=()=>{r.resize();const{W,H}=r.size(),b=crestBox(W,H);setWordTop(b.y+b.ch+Math.min(W*.115,H*.064)*.85);r.draw(Math.min(t,DRAW_END+.6))};
  const tick=(now:number)=>{if(!start)start=now;t=(now-start)/1000;r.draw(Math.min(t,DRAW_END+.6));
   if(!named&&t>=DRAW_END){named=true;setPhase("name")}
   if(!prompted&&t>=4.6){prompted=true;setPhase("prompt")}
   if(t<DRAW_END+.6)raf=requestAnimationFrame(tick)};
  place();
  if(reduce)setPhase("prompt");else raf=requestAnimationFrame(tick);
  const ro=new ResizeObserver(place);ro.observe(cv);
  return()=>{cancelAnimationFrame(raf);ro.disconnect()};
 },[]);
 const enter=()=>{setEntering(true);tapIntro()};
 return <div className={"qdNeonIntro qdSplash"+(ready?" is-ready":"")} role="button" tabIndex={0} aria-label="QuiniDerio. Toca para empezar"
  onClick={enter} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();enter()}}}>
  <canvas ref={canvas} aria-hidden="true"/>
  <div className={"qdNeonWord "+montserrat.className+(phase!=="play"?" is-on":"")} style={{top:wordTop??undefined,visibility:wordTop===null?"hidden":undefined}} aria-hidden="true">
   <b>{"QUINI".split("").map((ch,i)=><i key={i} style={{"--k":i} as CSSProperties}>{ch}</i>)}<span>{"DERIO".split("").map((ch,i)=><i key={i} style={{"--k":i+5} as CSSProperties}>{ch}</i>)}</span></b>
   <small className={phase==="prompt"||entering?"is-on":""}>{entering?"Cargando…":"Toca para empezar"}</small>
  </div>
 </div>;
}

/** Se resuelve cuando se toca la intro (o al momento si no hay intro en pantalla). */
export function whenIntroDone():Promise<void>{
 if(typeof document==="undefined"||tapped||!document.querySelector(".qdNeonIntro:not(.is-leaving)"))return Promise.resolve();
 return new Promise(resolve=>waiters.push(resolve));
}

/** Sustituye la intro por una copia (con el neón ya pintado) que se desvanece encima de la app y luego se borra. */
export function releaseSplash(){
 if(typeof document==="undefined")return;
 const live=document.querySelector<HTMLElement>(".qdNeonIntro:not(.is-leaving)");
 if(!live)return;
 const ghost=live.cloneNode(true) as HTMLElement;
 ghost.classList.add("is-leaving");
 ghost.setAttribute("aria-hidden","true");
 ghost.removeAttribute("role");ghost.removeAttribute("aria-label");ghost.removeAttribute("tabindex");
 const from=live.querySelector("canvas"),to=ghost.querySelector("canvas");
 if(from&&to){to.width=from.width;to.height=from.height;to.getContext("2d")?.drawImage(from,0,0)}
 document.body.appendChild(ghost);
 const done=()=>ghost.remove();
 ghost.addEventListener("animationend",event=>{if(event.target===ghost)done()});
 window.setTimeout(done,900);
}
