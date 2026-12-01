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

function Piece({className, clip}:{className:string;clip:string}){
  return <g className={"qdSpPiece "+className}><image href={SPLASH_CREST} width="306" height="420" clipPath={`url(#${clip})`}/></g>;
}

export default function AppSplash({ready}:{ready:boolean}){
  let k = 0;
  return <main className={"qdLaunch qdSplash "+(ready?"is-ready":"")} role="status" aria-label="Cargando Quiniderio">
    <div className="qdSplashStage">
      <svg className="qdSplashCrest" viewBox="0 0 306 420" width="150" height="206" role="img" aria-label="Escudo del CD Derio">
        <defs>
          <linearGradient id="qdsp-grad" x1="0" x2="1"><stop stopColor="#ef334f"/><stop offset="1" stopColor="#338de0"/></linearGradient>
          <clipPath id="qdsp-tl"><rect x="0" y="0" width="155" height="171"/></clipPath>
          <clipPath id="qdsp-tr"><rect x="152" y="0" width="154" height="171"/></clipPath>
          <clipPath id="qdsp-rl"><rect x="0" y="164" width="107" height="256"/></clipPath>
          <clipPath id="qdsp-rr"><rect x="198" y="164" width="108" height="256"/></clipPath>
          <clipPath id="qdsp-bb"><path clipRule="evenodd" d="M104 164H202V420H104Z M153 222a50 50 0 1 0 0.01 0Z"/></clipPath>
          <clipPath id="qdsp-em"><circle cx="153" cy="272" r="50"/></clipPath>
        </defs>
        <path className="qdSpOutline" pathLength={1} d="M6 22 Q80 24 153 6 Q226 24 300 22 L300 290 Q298 372 153 416 Q8 372 6 290 Z"/>
        <Piece className="tl" clip="qdsp-tl"/>
        <Piece className="tr" clip="qdsp-tr"/>
        <Piece className="rl" clip="qdsp-rl"/>
        <Piece className="rr" clip="qdsp-rr"/>
        <Piece className="bb" clip="qdsp-bb"/>
        <Piece className="em" clip="qdsp-em"/>
        <circle className="qdSpWave" cx="153" cy="272" r="50"/>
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
