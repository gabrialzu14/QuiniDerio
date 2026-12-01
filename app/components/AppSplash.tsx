/* Pantalla de carga inicial.
   Se pinta ya en el HTML del servidor, así que la entrada (escudo → marca → lema) empieza con el primer
   fotograma, sin esperar a React. La salida la hace `releaseSplash()`: deja una copia encima de la app
   que se desvanece mientras la app entra por debajo, en lugar de desaparecer de golpe. */
export const SPLASH_CREST = "/splash-crest.webp";

export default function AppSplash({ready}:{ready:boolean}){
  return <main className={"qdLaunch qdSplash "+(ready?"is-ready":"")} role="status" aria-label="Cargando Quiniderio">
    <div className="qdSplashGlow" aria-hidden="true"><i/><i/></div>
    <div className="qdSplashStage">
      <div className="qdSplashCrest">
        <span className="qdSplashHalo" aria-hidden="true"/>
        <img src={SPLASH_CREST} alt="Escudo del CD Derio" width={306} height={420} fetchPriority="high" decoding="async"/>
        <span className="qdSplashShine" aria-hidden="true"/>
      </div>
      <b className="qdSplashWordmark qdWordmark" aria-label="QuiniDerio">
        <span className="qd-quini"><span>QUINI</span></span><span className="qd-de"><span>DE</span></span><span className="qd-rio"><span>RIO</span></span>
      </b>
      <small className="qdSplashTagline">La quiniela del CD Derio</small>
    </div>
    <div className="qdSplashLoader" aria-hidden="true"><span className="qdSplashTrack"><i/></span><small>Preparando la jornada…</small></div>
  </main>;
}

/** Sustituye la pantalla de carga por una copia que se desvanece encima de la app (≈420 ms) y luego se borra.
    La copia conserva el punto exacto de cada animación, así el halo y la barra no dan un salto. */
export function releaseSplash(){
  if(typeof document==="undefined")return;
  const live=document.querySelector<HTMLElement>(".qdSplash:not(.is-leaving)");
  if(!live)return;
  const ghost=live.cloneNode(true) as HTMLElement;
  ghost.classList.add("is-leaving");
  ghost.setAttribute("aria-hidden","true");
  ghost.removeAttribute("role");
  ghost.removeAttribute("aria-label");
  const nodes=(root:HTMLElement)=>[root,...Array.from(root.querySelectorAll<HTMLElement>("*"))];
  const name=(a:Animation)=>(a as CSSAnimation).animationName||"";
  const times=nodes(live).map(el=>new Map((el.getAnimations?.()||[]).map(a=>[name(a),a.currentTime])));
  document.body.appendChild(ghost);
  nodes(ghost).forEach((el,i)=>(el.getAnimations?.()||[]).forEach(a=>{const t=times[i]?.get(name(a));if(t!=null)a.currentTime=t}));
  const done=()=>ghost.remove();
  ghost.addEventListener("animationend",event=>{if(event.target===ghost)done()});
  window.setTimeout(done,900);
}
