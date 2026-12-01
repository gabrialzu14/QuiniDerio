/* Pantalla de carga inicial: el escudo del CD Derio se monta por partes y debajo sube QUINIDERIO letra a letra.
   Se pinta ya en el HTML del servidor, así que la animación empieza con el primer fotograma, sin esperar a React.
   La salida la hace `releaseSplash()`: deja una copia encima de la app que se desvanece mientras la app entra. */
export const SPLASH_CREST = "/splash-crest.webp";
/** Duración de la intro completa (escudo, marca y lema). La app nunca entra antes de que acabe. */
export const SPLASH_MIN_MS = 2600;
/** Espera máxima extra, tras la intro, a que lleguen los datos y las imágenes de la primera pantalla. */
export const SPLASH_EXTRA_MS = 2500;

const LETTERS: [string, string][] = [["qd-quini", "QUINI"], ["qd-de", "DE"], ["qd-rio", "RIO"]];
/* Huecos decrecientes entre letras: se lee como una ola, no como un metrónomo. */
const LETTER_DELAYS = [0, .04, .08, .11, .14, .17, .2, .23, .25, .27];

/* Trazados medidos píxel a píxel sobre splash-crest.webp (306×420). */
/* El emblema es un círculo perfecto (centro 152,4 · 277, radio 49,5): cubre todo el blanco y cae sobre su aro negro. */
const EMBLEM_CX = 152.4, EMBLEM_CY = 277, EMBLEM_R = 49.5;
const EMBLEM = `M${EMBLEM_CX - EMBLEM_R} ${EMBLEM_CY}a${EMBLEM_R} ${EMBLEM_R} 0 1 0 ${EMBLEM_R * 2} 0a${EMBLEM_R} ${EMBLEM_R} 0 1 0 ${-EMBLEM_R * 2} 0Z`;
/* Franjas rojas con una muesca en arco donde el emblema invade su línea negra (rectángulo menos círculo). */
const notchY = (x:number) => Math.sqrt(EMBLEM_R ** 2 - (x - EMBLEM_CX) ** 2);
const RED_LEFT = `M0 165H107V${(EMBLEM_CY - notchY(107)).toFixed(2)}A${EMBLEM_R} ${EMBLEM_R} 0 0 0 107 ${(EMBLEM_CY + notchY(107)).toFixed(2)}V420H0Z`;
const RED_RIGHT = `M198 165H306V420H198V${(EMBLEM_CY + notchY(198)).toFixed(2)}A${EMBLEM_R} ${EMBLEM_R} 0 0 0 198 ${(EMBLEM_CY - notchY(198)).toFixed(2)}Z`;
const OUTLINE_LEFT = "M155 6 L150 6 L144 9 L141 9 L134 12 L131 12 L122 15 L118 15 L117 16 L113 16 L107 18 L102 18 L101 19 L85 20 L84 21 L48 22 L47 21 L25 20 L24 19 L18 19 L17 18 L12 18 L6 16 L6 282 L7 283 L9 296 L13 308 L21 325 L27 335 L40 352 L53 365 L68 377 L85 388 L107 399 L140 411 L143 411 L151 414";
const OUTLINE_RIGHT = "M155 6 L168 11 L187 15 L188 16 L204 18 L205 19 L212 19 L213 20 L221 20 L222 21 L258 22 L259 21 L272 21 L273 20 L281 20 L282 19 L300 17 L300 278 L299 279 L298 291 L293 307 L284 326 L269 348 L258 360 L248 369 L219 389 L189 403 L155 414 L151 414";

/* Cada pieza crece desde su propio centro (en unidades del escudo), no desde el centro de la imagen entera. */
function Piece({className, clip, origin}:{className:string;clip:string;origin:string}){
  return <g className={"qdSpPiece "+className} style={{transformOrigin:origin}}><image href={SPLASH_CREST} width="306" height="420" clipPath={`url(#${clip})`}/></g>;
}

export default function AppSplash({ready}:{ready:boolean}){
  let k = 0;
  return <main className={"qdLaunch qdSplash "+(ready?"is-ready":"")} role="status" aria-label="Cargando Quiniderio">
    <div className="qdSplashStage">
      <svg className="qdSplashCrest" viewBox="0 0 306 420" width="150" height="206" role="img" aria-label="Escudo del CD Derio">
        <defs>
          <linearGradient id="qdsp-grad" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#338de0"/><stop offset="1" stopColor="#ef334f"/></linearGradient>
          {/* Recortes medidos sobre el escudo: cada corte pasa por el centro de una línea negra, así no se ven juntas.
              Las tres piezas de abajo dejan fuera el círculo del emblema: el hueco queda limpio, sin restos blancos. */}
          <clipPath id="qdsp-tl"><rect x="0" y="0" width="153" height="166"/></clipPath>
          <clipPath id="qdsp-tr"><rect x="152" y="0" width="154" height="166"/></clipPath>
          <clipPath id="qdsp-rl"><path d={RED_LEFT}/></clipPath>
          <clipPath id="qdsp-rr"><path d={RED_RIGHT}/></clipPath>
          <clipPath id="qdsp-bb"><path clipRule="evenodd" d={"M104 165H201V420H104Z "+EMBLEM}/></clipPath>
          <clipPath id="qdsp-em"><circle cx={EMBLEM_CX} cy={EMBLEM_CY} r={EMBLEM_R}/></clipPath>
        </defs>
        {/* Contorno calcado del borde negro del escudo: se dibuja por las dos mitades a la vez, de arriba abajo */}
        <path className="qdSpOutline" pathLength={1} d={OUTLINE_LEFT}/>
        <path className="qdSpOutline" pathLength={1} d={OUTLINE_RIGHT}/>
        <Piece className="tl" clip="qdsp-tl" origin="76.5px 83px"/>
        <Piece className="tr" clip="qdsp-tr" origin="229px 83px"/>
        <Piece className="rl" clip="qdsp-rl" origin="53px 292px"/>
        <Piece className="rr" clip="qdsp-rr" origin="252px 292px"/>
        <Piece className="bb" clip="qdsp-bb" origin="152.5px 292px"/>
        <Piece className="em" clip="qdsp-em" origin="152.4px 277px"/>
        <circle className="qdSpWave" cx={EMBLEM_CX} cy={EMBLEM_CY} r={EMBLEM_R}/>
        <image className="qdSpFull" href={SPLASH_CREST} width="306" height="420"/>
      </svg>
      <b className="qdSplashWordmark qdWordmark" aria-label="QuiniDerio">
        {LETTERS.map(([cls, text]) => <span key={cls} className={cls} aria-hidden="true">
          {[...text].map(ch => { const i = k++; return <i key={i} style={{animationDelay:`${(1.45+LETTER_DELAYS[i]).toFixed(2)}s`}}>{ch}</i>; })}
        </span>)}
      </b>
      <small className="qdSplashTagline">La quiniela del CD Derio</small>
    </div>
    <div className="qdSplashLoader" aria-hidden="true"><span className="qdSplashTrack"><i/></span><small>Preparando la jornada…</small></div>
  </main>;
}

/** Se resuelve cuando la intro ha terminado de verdad: espera a que acaben las animaciones del escudo, la marca
    y el lema (no la barra de carga), contando desde que se pintaron, no desde que se abrió la página.
    Así la intro se ve entera aunque el móvil tarde en pintar el primer fotograma. */
export function whenIntroDone():Promise<void>{
  if(typeof document==="undefined")return Promise.resolve();
  const splash=document.querySelector<HTMLElement>(".qdSplash:not(.is-leaving)");
  if(!splash)return Promise.resolve();
  const intro=(splash.getAnimations?.({subtree:true})||[]).filter(a=>{
    const target=(a.effect as KeyframeEffect|null)?.target as Element|null;
    return !target?.closest(".qdSplashLoader")&&Number.isFinite(a.effect?.getTiming().iterations??1);
  });
  // Sin Web Animations API: el tiempo de la intro desde ahora (nunca menos).
  if(!intro.length)return new Promise(resolve=>window.setTimeout(resolve,SPLASH_MIN_MS));
  return Promise.all(intro.map(a=>a.finished.catch(()=>undefined))).then(()=>undefined);
}

/** Sustituye la pantalla de carga por una copia que se desvanece encima de la app (≈420 ms) y luego se borra.
    La copia conserva el punto exacto de cada animación, así nada da un salto. */
export function releaseSplash(){
  if(typeof document==="undefined")return;
  const live=document.querySelector<HTMLElement>(".qdSplash:not(.is-leaving)");
  if(!live)return;
  const ghost=live.cloneNode(true) as HTMLElement;
  ghost.classList.add("is-leaving");
  ghost.setAttribute("aria-hidden","true");
  ghost.removeAttribute("role");
  ghost.removeAttribute("aria-label");
  const nodes=(root:Element)=>[root,...Array.from(root.querySelectorAll("*"))];
  const name=(a:Animation)=>(a as CSSAnimation).animationName||"";
  const times=nodes(live).map(el=>new Map((el.getAnimations?.()||[]).map(a=>[name(a),a.currentTime])));
  document.body.appendChild(ghost);
  nodes(ghost).forEach((el,i)=>(el.getAnimations?.()||[]).forEach(a=>{const t=times[i]?.get(name(a));if(t!=null)a.currentTime=t}));
  const done=()=>ghost.remove();
  ghost.addEventListener("animationend",event=>{if(event.target===ghost)done()});
  window.setTimeout(done,900);
}
