/* Neon tube around the main buttons: a still red → violet → blue edge (no moving light). */
export default function RunLight({id}:{id:string}){
  return <svg className="qdRunLight" aria-hidden="true" focusable="false">
    <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ff2448"/><stop offset=".5" stopColor="#b833ff"/><stop offset="1" stopColor="#2470ff"/></linearGradient></defs>
    <rect className="qdRunLightTrack" width="100%" height="100%" rx="13.25" stroke={`url(#${id})`}/>
  </svg>;
}
