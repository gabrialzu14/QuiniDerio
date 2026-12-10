/* «Letrero vivo»: a dim neon tube around the button and a light that runs along the whole edge at an even speed.
   pathLength=100 makes the dash and its travel independent of the button's size. */
export default function RunLight({id}:{id:string}){
  return <svg className="qdRunLight" aria-hidden="true" focusable="false">
    <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ff2448"/><stop offset=".5" stopColor="#b833ff"/><stop offset="1" stopColor="#2470ff"/></linearGradient></defs>
    <rect className="qdRunLightTrack" width="100%" height="100%" rx="13.25" stroke={`url(#${id})`}/>
    <rect className="qdRunLightDash" width="100%" height="100%" rx="13.25" pathLength={100} stroke={`url(#${id})`}/>
    <rect className="qdRunLightCore" width="100%" height="100%" rx="13.25" pathLength={100}/>
  </svg>;
}
