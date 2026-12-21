/* Formas de la nieve de Navidad de QuiniDerio. Todo sale de una semilla: misma semilla, mismo dibujo. */
export function azar(semilla:number){let s=semilla>>>0;return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}}

const n1=(v:number)=>Math.round(v*10)/10;
const suave=(v:number)=>{const c=Math.max(0,Math.min(1,v));return c*c*(3-2*c)};
type P=[number,number];
/** Curva continua por los puntos medios: sin picos ni esquinas. */
function curva(p:P[],inicio:"M"|"L"){
 let d=`${inicio}${n1(p[0][0])} ${n1(p[0][1])}`;
 for(let i=1;i<p.length-1;i++)d+=`Q${n1(p[i][0])} ${n1(p[i][1])} ${n1((p[i][0]+p[i+1][0])/2)} ${n1((p[i][1]+p[i+1][1])/2)}`;
 const u=p[p.length-1];return d+`L${n1(u[0])} ${n1(u[1])}`;
}
/** Bultos redondos de nieve (almohadas): la altura en x es el mayor de varios semióvalos. */
function bultos(r:()=>number,x0:number,x1:number,min:number,max:number){
 const b:{c:number;w:number;h:number}[]=[];
 for(let x=x0;x<x1;){const w=min+r()*(max-min);b.push({c:x+w*.5,w:w*.62,h:.55+r()*.45});x+=w*(.55+r()*.3)}
 return(x:number)=>{let h=0;for(const q of b){const u=(x-q.c)/q.w;if(u>-1&&u<1)h=Math.max(h,q.h*Math.sqrt(1-u*u))}return h};
}
/** Carámbano: fino, con la punta un poco torcida. */
function carambano(x:number,y:number,w:number,l:number,tuerce:number){
 return `M${n1(x-w/2)} ${n1(y-.6)}Q${n1(x-w*.22)} ${n1(y+l*.55)} ${n1(x+tuerce)} ${n1(y+l)}Q${n1(x+w*.26)} ${n1(y+l*.5)} ${n1(x+w/2)} ${n1(y-.6)}Z`;
}
/** Altura del borde de un recuadro de esquinas redondas (0 en el tramo recto). */
const bordeRedondo=(ancho:number,radio:number)=>(x:number)=>{const c=x<radio?radio-x:x>ancho-radio?x-(ancho-radio):0;return c?radio-Math.sqrt(Math.max(0,radio*radio-c*c)):0};

/**
 * Nieve en almohadas posada ENCIMA del borde superior de un recuadro (y=0 es el borde).
 * Devuelve la nieve, su sombra azulada y los carámbanos que cuelgan por delante.
 */
export function trazarAlmohada({ancho,radio,semilla,alto,carambanos=7}:{ancho:number;radio:number;semilla:number;alto:number;carambanos?:number}){
 const r=azar(semilla),e=bordeRedondo(ancho,radio),x0=radio*.35,x1=ancho-radio*.35,h=bultos(r,x0-10,x1,22,54);
 const pasos=Math.max(12,Math.round((x1-x0)/3)),cima:P[]=[],pie:P[]=[];
 for(let i=0;i<=pasos;i++){
  const x=x0+(x1-x0)*i/pasos,env=suave((x-x0)/26)*suave((x1-x)/26);
  cima.push([x,e(x)-env*alto*(.25+.75*h(x))]);pie.push([x,e(x)+env*2.2]);
 }
 const nieve=curva(cima,"M")+curva([...pie].reverse(),"L")+"Z";
 const sombra=curva(cima.map(([x,y])=>[x,y+2.4]),"M")+curva([...pie].reverse().map(([x,y])=>[x,y+1.4]),"L")+"Z";
 let hielo="";
 for(let k=0;k<carambanos;k++){const x=x0+30+(x1-x0-60)*(k+.15+r()*.7)/carambanos;hielo+=carambano(x,e(x)+2,2.6+r()*2.2,4+r()**1.5*9,(r()-.5)*1.4)}
 // Destellos sobre la nieve: puntos de la cima donde brilla un cristal.
 const destellos:P[]=Array.from({length:Math.max(3,Math.round(ancho/60))},()=>{const p=cima[Math.floor(r()*cima.length)];return[n1(p[0]),n1(p[1]+1.5)]});
 return{nieve,sombra,hielo,destellos};
}

/**
 * Escarcha colgando POR DENTRO del borde superior de un recuadro: arriba sigue el borde, abajo hace goterones y carámbanos.
 * tramo: qué parte del borde lleva hielo (0..1).
 */
export function trazarEscarcha({ancho,radio,semilla,alto,tramo}:{ancho:number;radio:number;semilla:number;alto:number;tramo:[number,number]}){
 const r=azar(semilla),e=bordeRedondo(ancho,radio),x0=Math.max(radio*.2,tramo[0]*ancho),x1=Math.min(ancho-radio*.2,tramo[1]*ancho);
 const h=bultos(r,x0-8,x1,16,40),pasos=Math.max(12,Math.round((x1-x0)/3)),arriba:P[]=[],abajo:P[]=[];
 const caeIzq=tramo[0]<=.02?6:30,caeDer=tramo[1]>=.98?6:30;
 for(let i=0;i<=pasos;i++){
  const x=x0+(x1-x0)*i/pasos,env=suave((x-x0)/caeIzq)*suave((x1-x)/caeDer);
  arriba.push([x,e(x)-1]);abajo.push([x,e(x)+env*alto*(.3+.7*h(x))]);
 }
 const nieve=curva(arriba,"M")+curva([...abajo].reverse(),"L")+"Z";
 const sombra=curva(arriba,"M")+curva([...abajo].reverse().map(([x,y])=>[x,y+1.6]),"L")+"Z";
 let hielo="";const n=Math.max(2,Math.round((x1-x0)/34));
 for(let k=0;k<n;k++){const x=x0+16+(x1-x0-32)*(k+.1+r()*.8)/n,i=Math.round((x-x0)/(x1-x0)*pasos),y=abajo[Math.max(0,Math.min(pasos,i))][1];
  if(y-e(x)<2)continue;hielo+=carambano(x,y,2.4+r()*2.2,4+r()**1.4*8,(r()-.5)*1.2)}
 return{nieve,sombra,hielo};
}

/** Copete de nieve en lo alto de un botón 1 X 2, en una caja de 100×14 (la parte de arriba es y=0). */
export function trazarCopete(semilla:number){
 const r=azar(semilla),a=r()*.45,b=a+.4+r()*(.55-a*.5),h=bultos(r,a*100-6,b*100+6,14,30),alto=6+r()*4;
 const x0=Math.max(0,a*100),x1=Math.min(100,b*100),pasos=30,abajo:P[]=[];
 for(let i=0;i<=pasos;i++){const x=x0+(x1-x0)*i/pasos,env=suave((x-x0)/(x0<1?2:12))*suave((x1-x)/(x1>99?2:12));abajo.push([x,env*alto*(.35+.65*h(x))])}
 const nieve=`M${n1(x0)} -1`+curva(abajo,"L")+`L${n1(x1)} -1Z`;
 const sombra=`M${n1(x0)} -1`+curva(abajo.map(([x,y])=>[x,y+1.3]),"L")+`L${n1(x1)} -1Z`;
 return{nieve,sombra};
}
