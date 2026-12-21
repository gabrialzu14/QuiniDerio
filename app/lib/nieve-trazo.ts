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
/** Altura del borde de un recuadro de esquinas redondas (0 en el tramo recto). */
const bordeRedondo=(ancho:number,radio:number)=>(x:number)=>{const c=x<radio?radio-x:x>ancho-radio?x-(ancho-radio):0;return c?radio-Math.sqrt(Math.max(0,radio*radio-c*c)):0};

export const FORMAS_NIEVE=10;
/** Cuánta nieve hay en cada punto t (0..1 del ancho) según la forma. Las diez formas son distintas entre sí. */
function perfil(forma:number,r:()=>number):(t:number)=>number{
 const a=r(),b=r(),c=r(),monte=(t:number,cx:number,w:number)=>suave(1-Math.abs(t-cx)/w);
 switch(forma%FORMAS_NIEVE){
  case 0:return()=>1;                                                                   // manto entero
  case 1:{const fin=.45+a*.2;return t=>suave((fin-t)/(fin*.6))*(.7+.3*(1-t))}           // amontonada a la izquierda
  case 2:{const ini=.35+a*.2;return t=>suave((t-ini)/((1-ini)*.6))*(.7+.3*t)}           // amontonada a la derecha
  case 3:{const cx=.5+(a-.5)*.2,w=.36+b*.1;return t=>monte(t,cx,w)**.55}                // en el centro
  case 4:{const g=.35+a*.3,w=.07+b*.05;return t=>suave((Math.abs(t-g)-w)/.07)}          // con un claro
  case 5:{const cs=[.1+a*.06,.48+b*.08,.86+c*.05];return t=>Math.max(...cs.map(x=>monte(t,x,.12)))**.65} // tres islas
  case 6:{const sube=a<.5;return t=>.28+.72*(sube?t:1-t)}                               // rampa de viento
  case 7:{const f=a*6.28,l=2+Math.round(b*2);return t=>.22+.78*(.5+.5*Math.sin(t*Math.PI*2*l+f))**1.4} // ondas
  case 8:{const cx=.22+a*.56;return t=>Math.max(.2,monte(t,cx,.3)**.8)}                // un gran montón
  default:return()=>.6;                                                                 // capa fina que gotea
 }
}

/**
 * Nieve posada ENCIMA del borde superior de un recuadro (y=0 es el borde) que rebosa un poco por delante en goterones redondos.
 * Devuelve la nieve, su sombra, el brillo del filo y la altura de la nieve en cada x (para posar objetos).
 */
export function trazarNieve({ancho,radio,semilla,forma,alto,caida}:{ancho:number;radio:number;semilla:number;forma:number;alto:number;caida:number}){
 const r=azar(semilla),m=perfil(forma,r),e=bordeRedondo(ancho,radio),x0=radio*.15,x1=ancho-radio*.15;
 const h=bultos(r,x0-10,x1+10,18,46),goteo=forma%FORMAS_NIEVE===9;
 const gotas:{x:number;w:number;h:number}[]=[];
 for(let x=x0+6+r()*14;x<x1-6;x+=(goteo?9:20)+r()*(goteo?14:40))gotas.push({x,w:4+r()*(goteo?5:7),h:.3+r()**1.5*.7});
 const g=(x:number)=>{let v=0;for(const q of gotas){const u=Math.abs(x-q.x)/q.w;if(u<1)v=Math.max(v,q.h*Math.cos(u*Math.PI/2)**1.3)}return v};
 const caeL=radio*.45+8,pasos=Math.max(16,Math.round((x1-x0)/3)),xs:number[]=[],cimas:number[]=[];
 let nieve="",sombra="",brillo="",tramo:{x:number;k:number}[]=[];
 const cerrar=()=>{
  if(tramo.length>3){
   const cima:P[]=tramo.map(p=>[p.x,e(p.x)-alto*p.k*(.35+.65*h(p.x))]);
   const pie:P[]=tramo.map(p=>[p.x,e(p.x)+caida*p.k*(.12+.88*g(p.x))]);
   nieve+=curva(cima,"M")+curva([...pie].reverse(),"L")+"Z";
   sombra+=curva(cima.map(([x,y])=>[x,y+1.6]),"M")+curva([...pie].reverse().map(([x,y])=>[x,y+1.8]),"L")+"Z";
   brillo+=curva(cima.map(([x,y])=>[x,y+1]),"M");
  }
  tramo=[];
 };
 for(let i=0;i<=pasos;i++){
  const x=x0+(x1-x0)*i/pasos,k=m((x-x0)/(x1-x0))*suave((x-x0)/caeL)*suave((x1-x)/caeL);
  xs.push(x);cimas.push(k>.04?e(x)-alto*k*(.35+.65*h(x)):e(x));
  if(k>.04)tramo.push({x,k});else cerrar();
 }
 cerrar();
 /** y de la superficie (nieve o borde) en x. */
 const cimaEn=(x:number)=>{let i=Math.round((x-x0)/(x1-x0)*pasos);i=Math.max(0,Math.min(pasos,i));return cimas[i]};
 const destellos:P[]=[];
 for(let k=0;k<Math.max(2,Math.round(ancho/70));k++){const i=Math.floor(r()*xs.length);if(cimas[i]<e(xs[i])-2)destellos.push([n1(xs[i]),n1(cimas[i]+2)])}
 return{nieve,sombra,brillo,destellos,cimaEn};
}

/** Montoncito de nieve por dentro de la base de un recuadro, bajo un adorno. y=0 es el borde de abajo. */
export function trazarMonton({ancho,radio,semilla,centro,largo,alto}:{ancho:number;radio:number;semilla:number;centro:number;largo:number;alto:number}){
 const r=azar(semilla),e=bordeRedondo(ancho,radio),a=Math.max(radio*.6,centro-largo/2),b=Math.min(ancho-radio*.6,centro+largo/2),h=bultos(r,a-6,b+6,10,22);
 const cima:P[]=[],pie:P[]=[];
 for(let i=0;i<=24;i++){const x=a+(b-a)*i/24,env=suave((x-a)/(largo*.3))*suave((b-x)/(largo*.3));cima.push([x,-e(x)-env*alto*(.5+.5*h(x))]);pie.push([x,-e(x)])}
 return{nieve:curva(cima,"M")+curva([...pie].reverse(),"L")+"Z",brillo:curva(cima.map(([x,y])=>[x,y+.9]),"M")};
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
