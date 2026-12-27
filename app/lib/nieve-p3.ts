/** Dibuja nieve posada sobre el borde superior de un recuadro. Misma semilla = mismo dibujo. */
export type TipoNieve="manto"|"izquierda"|"derecha"|"claros"|"islas"|"centro";
export function azar(semilla:number){let s=semilla>>>0;return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}}

const suave=(v:number)=>{const c=Math.max(0,Math.min(1,v));return c*c*(3-2*c)};
const n1=(v:number)=>v.toFixed(1);

/** Curva continua que pasa por los puntos medios: sin picos ni esquinas. */
function curva(p:[number,number][],inicio:"M"|"L"){
  let d=`${inicio}${n1(p[0][0])} ${n1(p[0][1])}`;
  for(let i=1;i<p.length-1;i++)d+=`Q${n1(p[i][0])} ${n1(p[i][1])} ${n1((p[i][0]+p[i+1][0])/2)} ${n1((p[i][1]+p[i+1][1])/2)}`;
  const u=p[p.length-1];return d+`L${n1(u[0])} ${n1(u[1])}`;
}

export function trazarNieve({ancho,radio,semilla,tipo,alto,caida}:{ancho:number;radio:number;semilla:number;tipo:TipoNieve;alto:number;caida:number}){
  const r=azar(semilla),margen=radio*.16,util=ancho-margen*2;
  const tramos:[number,number][]=
    tipo==="manto"?[[0,1]]:
    tipo==="izquierda"?[[0,.46+r()*.2]]:
    tipo==="derecha"?[[.36+r()*.2,1]]:
    tipo==="claros"?[[0,.26+r()*.12],[.5+r()*.1,1]]:
    tipo==="islas"?[[.03,.17+r()*.06],[.33+r()*.06,.6+r()*.08],[.8+r()*.05,.98]]:
    [[.14+r()*.1,.76+r()*.12]];
  // Las esquinas del recuadro son redondas: la nieve sigue esa curva.
  const borde=(x:number)=>{const c=x<radio?radio-x:x>ancho-radio?x-(ancho-radio):0;return c?radio-Math.sqrt(Math.max(0,radio*radio-c*c)):0};
  let blanco="",sombra="",brillo="";const destellos:[number,number][]=[];
  for(const[a,b]of tramos){
    const x0=margen+a*util,x1=margen+b*util,largo=x1-x0;
    const sube=a===0?16:Math.min(largo*.45,26+r()*34),baja=b===1?16:Math.min(largo*.45,26+r()*34);
    const l1=17+r()*15,l2=7+r()*5,f1=r()*6.3,f2=r()*6.3,f3=r()*6.3;
    const gotas:{x:number;w:number;h:number}[]=[];
    for(let x=x0+8+r()*18;x<x1-8;x+=15+r()*34)gotas.push({x,w:7+r()*6,h:.25+r()**1.6*.75});
    const cima:[number,number][]=[],pie:[number,number][]=[],pieBlanco:[number,number][]=[];
    const pasos=Math.max(8,Math.round(largo/4));
    for(let i=0;i<=pasos;i++){
      const x=x0+largo*i/pasos,e=borde(x),env=suave((x-x0)/sube)*suave((x1-x)/baja);
      const monte=.5+.5*(Math.sin(x/l1+f1)*.68+Math.sin(x/l2+f2)*.32);
      let g=0;for(const q of gotas){const u=Math.abs(x-q.x)/q.w;if(u<1)g=Math.max(g,q.h*Math.cos(u*Math.PI/2)**1.25)}
      const baja0=env*caida*(.2+.14*Math.sin(x/l1*1.6+f3)+.66*g);
      cima.push([x,e-env*alto*(.38+.62*monte)]);pie.push([x,e+baja0]);pieBlanco.push([x,e+baja0*.7-env*.9]);
    }
    const arriba=curva(cima,"M"),nucleo=cima.slice(2,-2);
    // Filo de luz justo bajo la cresta y algún destello donde la nieve es más alta.
    if(nucleo.length>3)brillo+=curva(nucleo.map(([x,y])=>[x,y+1.1]),"M");
    for(let k=Math.max(1,Math.round(largo/110));k--;){const[x,y]=nucleo[Math.floor(r()*nucleo.length)]||cima[0];if(borde(x)-y>alto*.45)destellos.push([Math.round(x*10)/10,Math.round((y+2.6)*10)/10])}
    sombra+=arriba+curva(pie.reverse(),"L")+"Z";blanco+=arriba+curva(pieBlanco.reverse(),"L")+"Z";
  }
  return{blanco,sombra,brillo,destellos};
}

/** Nieve amontonada en la base, por dentro del recuadro. El suelo es y=0 y sigue las esquinas redondas. */
export function trazarBase({ancho,radio,semilla,lado,alto}:{ancho:number;radio:number;semilla:number;lado:"der"|"izq";alto:number}){
  const r=azar(semilla),largo=ancho*(.45+r()*.55),m=radio*.3,f1=r()*6.3,f2=r()*6.3,l1=20+r()*18,l2=9+r()*5;
  const borde=(d:number)=>d<radio?radio-Math.sqrt(Math.max(0,radio*radio-(radio-d)**2)):0;
  const cima:[number,number][]=[],pie:[number,number][]=[];
  const fin=Math.min(largo,ancho-m),pasos=Math.max(10,Math.round((fin-m)/5));
  for(let i=0;i<=pasos;i++){
    const d=m+(fin-m)*i/pasos,x=lado==="izq"?d:ancho-d,e=borde(Math.min(d,ancho-d));
    // Más alta junto a la esquina, donde se apoya el adorno, y se va perdiendo.
    const env=suave((d-m)/14)*suave((fin-d)/(fin*.6))*(.62+.38*suave(1-d/(fin*.55)));
    const h=env*alto*(.72+.2*Math.sin(d/l1+f1)+.08*Math.sin(d/l2+f2));
    cima.push([x,-e-h]);pie.push([x,-e]);
  }
  const brillo=curva(cima.slice(1,-3).map(([x,y])=>[x,y+2.2]),"M");
  pie.reverse();
  return{brillo,sombra:curva(cima,"M")+curva(pie,"L")+"Z",blanco:curva(cima.map(([x,y],i)=>[x,Math.min(y+1.5,pie[pasos-i][1])]),"M")+curva(pie,"L")+"Z"};
}

/** Nieve en la base de un botón 1 X 2, en una caja de 100×12. Hay seis formas; la semilla cambia el detalle. */
export function trazarBoton(semilla:number,forma:number){
  const r=azar(semilla),alto=5.5+r()*3,f=r()*6.3,l=7+r()*6,c=.3+r()*.4,a=.5+r()*.25;
  const monte=(t:number,centro:number,ancho:number)=>suave(1-Math.abs(t-centro)/ancho);
  const perfil=(t:number)=>
    forma===0?suave(1-t/a):                                   // cae hacia la izquierda
    forma===1?suave(1-(1-t)/a):                               // cae hacia la derecha
    forma===2?monte(t,c,.42):                                 // un montón
    forma===3?.55+.3*Math.sin(t*100/l+f):                     // manto ondulado
    forma===4?Math.max(monte(t,.1,.36),monte(t,.86,.3)*.7):   // las dos esquinas
    Math.max(monte(t,c-.12,.24)*.65,monte(t,c+.22,.3));       // dos montones
  const cima:[number,number][]=Array.from({length:26},(_,i)=>{const t=i/25,p=perfil(t);return[t*100,12-p*alto-(p>.05?.5*Math.sin(t*100/3.7+f):0)]});
  const dibujo=(baja:number)=>curva(cima.map(([x,y])=>[x,Math.min(12,y+baja)]),"M")+"L100 12L0 12Z";
  return{sombra:dibujo(0),blanco:dibujo(1.3)};
}
