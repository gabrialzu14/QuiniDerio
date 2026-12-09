"use client";
import {useEffect,useRef,useState,type CSSProperties} from "react";
import localFont from "next/font/local";
import CREST from "./neon-crest.json";
import "./app-splash.css";

/* Montserrat va incluida en el proyecto (app/fonts) para que la build no dependa de descargarla de Google Fonts. */
const montserrat=localFont({src:[
  {path:"../fonts/montserrat-latin-300-normal.woff2",weight:"300",style:"normal"},
  {path:"../fonts/montserrat-latin-500-normal.woff2",weight:"500",style:"normal"},
  {path:"../fonts/montserrat-latin-800-normal.woff2",weight:"800",style:"normal"},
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

function createRenderer(cv:HTMLCanvasElement){
 const ctx=cv.getContext("2d")!,layer=document.createElement("canvas"),lx=layer.getContext("2d")!;
 const lv=[0,1,2,3].map(()=>{const c=document.createElement("canvas");return{c,x:c.getContext("2d")!}});
 const list=prepare();let W=0,H=0,k=1;
 const resize=()=>{k=Math.min(window.devicePixelRatio||1,2);W=cv.clientWidth;H=cv.clientHeight;cv.width=layer.width=Math.round(W*k);cv.height=layer.height=Math.round(H*k)};
 const draw=(t:number)=>{
  if(!W)return;const b=crestBox(W,H);
  lx.setTransform(1,0,0,1,0,0);lx.clearRect(0,0,layer.width,layer.height);
  lx.setTransform(b.s*k,0,0,b.s*k,b.x*k,b.y*k);lx.lineJoin="round";
  const gr=lx.createLinearGradient(CW*.3,0,CW*.7,CH);gr.addColorStop(.04,"#ff2b4e");gr.addColorStop(.48,"#c03cff");gr.addColorStop(.86,"#2b7bff");
  const tube=Math.max(1.6,b.cw/150)/b.s,heads:[Stroke,number,number][]=[];
  for(const s of list){const p=io(seg(t,s.t0,s.t0+s.d)),len=s.L*p,ga=cl(len/(tube*14));if(len<tube*.6)continue;
   lx.beginPath();trace(lx,s,0,len);lx.lineCap=p<1?"butt":"round";
   lx.strokeStyle=gr;lx.lineWidth=tube*s.w;lx.globalAlpha=ga;lx.stroke();
   lx.strokeStyle="rgba(255,240,250,.55)";lx.lineWidth=tube*s.w*.34;lx.stroke();
   const fade=p<1?1:1-seg(t,s.t0+s.d,s.t0+s.d+.3);if(fade>0)heads.push([s,len,fade*ga])}
  /* fine glints at the drawing tips */
  lx.lineCap="butt";
  for(const[s,len,fade]of heads){const hl=Math.min(len,s.L*.12,90);
   lx.beginPath();trace(lx,s,len-hl,len);lx.globalAlpha=.9*fade;lx.strokeStyle="#ffe8f4";lx.lineWidth=tube*s.w*.55;lx.stroke();
   lx.beginPath();trace(lx,s,len-hl*.35,len);lx.globalAlpha=fade;lx.strokeStyle="#fff";lx.lineWidth=tube*s.w*.4;lx.stroke()}
  lx.globalAlpha=1;
  let src:HTMLCanvasElement=layer;
  for(const L of lv){const w=Math.max(1,src.width>>1),h=Math.max(1,src.height>>1);if(L.c.width!==w||L.c.height!==h){L.c.width=w;L.c.height=h}
   L.x.clearRect(0,0,w,h);L.x.imageSmoothingQuality="high";L.x.drawImage(src,0,0,w,h);src=L.c}
  ctx.setTransform(1,0,0,1,0,0);
  const cx=W*k/2,cy=(b.y+b.ch*.45)*k,g=ctx.createRadialGradient(cx,cy,0,cx,cy,Math.max(W,H)*k*.8);
  g.addColorStop(0,"#0d1226");g.addColorStop(1,"#020308");ctx.fillStyle=g;ctx.fillRect(0,0,cv.width,cv.height);
  const fl=[1,.25,1,.5,.15,1,.7,1],ft=seg(t,3.45,3.95),flick=ft>0&&ft<1?fl[Math.floor(ft*fl.length)]:1;
  const on=out(seg(t,3.8,4.3)),base=(.82+.18*on)*flick;
  ctx.globalCompositeOperation="lighter";
  ctx.globalAlpha=.8*base*(.7+.5*on);ctx.drawImage(lv[3].c,0,0,cv.width,cv.height);
  ctx.globalAlpha=.8*base;ctx.drawImage(lv[2].c,0,0,cv.width,cv.height);
  ctx.globalAlpha=.6*base;ctx.drawImage(lv[1].c,0,0,cv.width,cv.height);
  ctx.globalAlpha=base;ctx.drawImage(layer,0,0);
  ctx.globalCompositeOperation="source-over";ctx.globalAlpha=1;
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
