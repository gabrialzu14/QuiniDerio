"use client";
import {useEffect,useRef,useState} from "react";
import {supabase} from "../lib/supabase";
import {ROUND_TEAMS,type RoundTeam} from "../lib/new-round";
import {buildRoundDefaults,type HistoricalMatch,type HistoricalRest,type RoundAutoDefaults} from "../lib/round-defaults";
import "./create-round.css";

type GameForm={
 team:RoundTeam;
 rest:boolean;
 isHome:boolean;
 opponent:string;
 date:string;
 time:string;
 venue:string;
 location:string;
 competition:string;
 federationRound:string;
 derioPosition:string;
 opponentPosition:string;
 derioPoints:string;
 opponentPoints:string;
 derioForm:string;
 opponentForm:string;
 crest:string;
 file:File|null;
};
const COMPETITIONS:Record<RoundTeam,string>={
 "Derio A":"3ª RFEF","Derio B":"Derio B","Derio Fem":"FEM Liga Vasca",
 "Derio Fem B":"FEM B","Juvenil A":"Juvenil A","Juvenil B":"Juvenil B","Cadete B":"Cadete B"
};
const makeInitial=():GameForm[]=>
 ROUND_TEAMS.map(team=>({
  team,rest:false,isHome:true,opponent:"",date:"",time:"",venue:"Ibaiondo",location:"Derio",
  competition:COMPETITIONS[team],federationRound:"",derioPosition:"",
  opponentPosition:"",derioPoints:"",opponentPoints:"",
  derioForm:"",opponentForm:"",crest:"",file:null
 }));
const textFieldNames=["opponent","venue","location","competition","federationRound","derioPosition","opponentPosition","derioPoints","opponentPoints","derioForm","opponentForm"] as const;
function CrestPreview({file,src}:{file:File|null,src:string}){
 const[objectUrl,setObjectUrl]=useState("");
 useEffect(()=>{
  if(!file){setObjectUrl("");return}
  const url=URL.createObjectURL(file);
  setObjectUrl(url);
  return()=>URL.revokeObjectURL(url);
 },[file]);
 return <div className="qdNewCrestPreview">
  {objectUrl||src?<img src={objectUrl||src} alt="Vista previa del escudo"/>:
   <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M12 22s8-4 8-11V4l-8-2-8 2v7c0 7 8 11 8 11Z"/><path d="m8 12 3 3 5-5"/></svg>}
 </div>;
}
export default function CreateRound({nextRound,onCreated}:{nextRound:number,onCreated:(round:number,activeRound:number)=>void}){
 const[round,setRound]=useState(nextRound);
 const[games,setGames]=useState<GameForm[]>(makeInitial);
 const[busy,setBusy]=useState(false);
 const[progress,setProgress]=useState("");
 const[error,setError]=useState("");
 const[expanded,setExpanded]=useState<RoundTeam[]>([...ROUND_TEAMS]);
 // Draft prepared from the federation by the weekly load (quini_round_drafts).
 const[fedDraft,setFedDraft]=useState<{games:Partial<GameForm>[],notes:string[],updated_at:string}|null>(null);
 const[localReady,setLocalReady]=useState(false);
 const ready=useRef(false);
 const submitLock=useRef(false);
 const manualFields=useRef(new Set<string>());
 const autoDefaults=useRef<Partial<Record<RoundTeam,RoundAutoDefaults>>>({});
 useEffect(()=>{manualFields.current.clear();autoDefaults.current={};setRound(nextRound);setGames(makeInitial());ready.current=false},[nextRound]);
 useEffect(()=>{
  if(!ready.current){
   try{
    const saved=localStorage.getItem("qd-admin-round-draft-"+round);
    if(saved){
     const parsed=JSON.parse(saved);
     if(Array.isArray(parsed)&&parsed.length===ROUND_TEAMS.length&&
        parsed.every((g:GameForm,i:number)=>g.team===ROUND_TEAMS[i])){
      setGames(parsed.map((g:GameForm)=>({...g,file:null})));
     }
    }
   }catch{}
   ready.current=true;
   setLocalReady(true);
  }
 },[round]);
 useEffect(()=>{
  let active=true;setFedDraft(null);
  void supabase.from("quini_round_drafts").select("games,notes,updated_at").eq("round",round).maybeSingle()
   .then(({data})=>{if(active&&data)setFedDraft(data as any)});
  return()=>{active=false};
 },[round]);
 useEffect(()=>{
  // Apply each federation draft once; later manual edits are kept in the local draft.
  if(!fedDraft||!localReady)return;
  const key="qd-admin-round-fed-applied-"+round;
  try{if(localStorage.getItem(key)===fedDraft.updated_at)return}catch{}
  setGames(previous=>previous.map(game=>{
   const draft=fedDraft.games.find(g=>g.team===game.team);
   if(!draft)return game;
   for(const field of ["derioPoints","derioForm","federationRound","venue","location"])manualFields.current.add(game.team+":"+field);
   const {team:_team,crest,file:_file,...fields}=draft as GameForm;
   return {...game,...fields,crest:game.crest||crest||"",file:game.file};
  }));
  try{localStorage.setItem(key,fedDraft.updated_at)}catch{}
 },[fedDraft,localReady,round]);
 useEffect(()=>{
  if(!ready.current||busy)return;
  const id=window.setTimeout(()=>{
   try{localStorage.setItem("qd-admin-round-draft-"+round,JSON.stringify(games.map(({file,...rest})=>rest)))}catch{}
  },350);
  return()=>window.clearTimeout(id);
 },[games,round,busy]);
 const refreshRoundDefaults=async()=>{
  const [gamesResult,restsResult]=await Promise.all([
   supabase.from("quini_live_matches")
    .select("round,team,is_home,home_score,away_score,status,fixture_details")
    .lt("round",round).order("round",{ascending:true}),
   supabase.from("quini_rest_fixtures")
    .select("round,team,federation_round")
    .lt("round",round)
  ]);
  if(gamesResult.error||restsResult.error)throw gamesResult.error||restsResult.error;
  const defaults=buildRoundDefaults(
   (gamesResult.data||[]) as HistoricalMatch[],
   (restsResult.data||[]) as HistoricalRest[],round);
  autoDefaults.current=defaults;
  setGames(previous=>previous.map(game=>{
   const auto=defaults[game.team];
   const patch:Partial<GameForm>={};
   for(const field of ["derioPoints","derioForm","federationRound"] as const){
    if(manualFields.current.has(game.team+":"+field))continue;
    const raw=field==="federationRound"
     ?game.rest?auto.restFederationRound:auto.federationRound
     :auto[field];
    patch[field]=raw===null?"":String(raw);
   }
   if(game.isHome){
    if(!manualFields.current.has(game.team+":venue"))patch.venue="Ibaiondo";
    if(!manualFields.current.has(game.team+":location"))patch.location="Derio";
   }
   return {...game,...patch};
  }));
  return defaults;
 };
 useEffect(()=>{
  const timer=window.setTimeout(()=>{
   if(ready.current)void refreshRoundDefaults().catch(()=>setError("No se han podido actualizar los datos automáticos del Derio."));
  },0);
  return()=>window.clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[round]);
 const edit=(team:RoundTeam,patch:Partial<GameForm>)=>{
  for(const field of ["derioPoints","derioForm","federationRound","venue","location"] as const){
   if(field in patch)manualFields.current.add(team+":"+field);
  }
  setGames(previous=>previous.map(game=>{
   if(game.team!==team)return game;
   const adjusted={...patch};
   if(typeof patch.isHome==="boolean"&&patch.isHome!==game.isHome){
    if(patch.isHome){
     adjusted.venue="Ibaiondo";
     adjusted.location="Derio";
    }else{
     if(game.venue==="Ibaiondo")adjusted.venue="";
     if(game.location==="Derio")adjusted.location="";
    }
    manualFields.current.delete(team+":venue");
    manualFields.current.delete(team+":location");
   }
   if(typeof patch.rest==="boolean"&&patch.rest!==game.rest){
    const auto=autoDefaults.current[team];
    if(auto&&!manualFields.current.has(team+":federationRound")){
     const fed=patch.rest?auto.restFederationRound:auto.federationRound;
     adjusted.federationRound=fed===null?"":String(fed);
    }
   }
   return {...game,...adjusted};
  }));
 };
 const input=(g:GameForm,key:typeof textFieldNames[number],label:string,opts?:{type?:string;placeholder?:string;min?:number;max?:number;pattern?:string})=>
  <label className="qdNewField" key={key}>{label}
   <input name={g.team+"-"+key} type={opts?.type||"text"} value={g[key]}
    placeholder={opts?.placeholder} min={opts?.min} max={opts?.max} pattern={opts?.pattern}
    onChange={e=>edit(g.team,{[key]:e.target.value})} maxLength={opts?.type==="number"?undefined:key==="venue"||key==="location"?160:key==="opponent"?80:80}/>
  </label>;
 const num=(value:string)=>value.trim()===""?null:Number(value);
 const publish=async(event:React.FormEvent<HTMLFormElement>)=>{
  event.preventDefault();
  if(submitLock.current)return;
  const scheduled=games.filter(g=>!g.rest);
  if(!scheduled.length){setError("Añade al menos un partido. Los demás equipos pueden descansar.");return}
  // El navegador no valida (en iPhone bloqueaba el botón sin avisar): se revisa aquí y se abre lo que falta.
  const missing=(g:GameForm)=>[!g.opponent.trim()&&"rival",!g.date&&"fecha",!g.time&&"hora",!g.venue.trim()&&"campo"].filter(Boolean) as string[];
  const formOk=(v:string)=>/^[VvEeDd]{0,5}$/.test(v);
  const pending=scheduled.filter(g=>missing(g).length||!formOk(g.derioForm)||!formOk(g.opponentForm));
  if(pending.length){
   setExpanded(prev=>[...new Set([...prev,...pending.map(g=>g.team)])]);
   setError("Falta completar: "+pending.map(g=>g.team+" ("+(missing(g).join(", ")||"forma: solo V, E o D")+")").join(" · ")+". Si un equipo no juega, marca «Descansa».");
   window.setTimeout(()=>document.querySelector(".qdCreateRoundError")?.scrollIntoView({behavior:"smooth",block:"center"}),50);
   return;
  }
  if(!window.confirm("¿Publicar la jornada "+round+" con "+scheduled.length+" partidos y "+(games.length-scheduled.length)+" descansos? Si es la siguiente jornada, se activará automáticamente. Después podrás editar los partidos en el panel."))return;
  submitLock.current=true;setBusy(true);setError("");setProgress("Comprobando datos…");
  try{
   const auto=await refreshRoundDefaults();
   const {data:{session}}=await supabase.auth.getSession();
   if(!session)throw new Error("La sesión ha caducado. Accede de nuevo al panel.");
   const token=session.access_token;
   const updated=games.map(g=>{
    const calculated=auto[g.team];
    const use=(field:"derioForm"|"derioPoints"|"federationRound",value:string)=>
     manualFields.current.has(g.team+":"+field)?g[field]:value;
    const fed=g.rest?calculated.restFederationRound:calculated.federationRound;
    return {...g,
     derioForm:use("derioForm",calculated.derioForm),
     derioPoints:use("derioPoints",calculated.derioPoints===null?"":String(calculated.derioPoints)),
     federationRound:use("federationRound",fed===null?"":String(fed)),
     venue:g.isHome&&!manualFields.current.has(g.team+":venue")?"Ibaiondo":g.venue,
     location:g.isHome&&!manualFields.current.has(g.team+":location")?"Derio":g.location
    };
   });
   for(const g of updated){
    if(g.rest||!g.file)continue;
    setProgress("Subiendo escudo de "+g.team+"…");
    const data=new FormData();
    data.set("file",g.file);
    data.set("team",g.team);
    const response=await fetch("/api/admin/crests",{
     method:"POST",headers:{Authorization:"Bearer "+token},body:data
    });
    const json=await response.json().catch(()=>({}));
    if(!response.ok||!json.crest)throw new Error(json.error||"No se ha podido subir un escudo.");
    g.crest=json.crest;
    g.file=null;
    edit(g.team,{crest:g.crest,file:null});
   }
   setProgress("Validando y publicando jornada "+round+"…");
   const payload={
    round,
    games:updated.map(g=>g.rest?{
     team:g.team,status:"rest",competition:g.competition,
     federationRound:num(g.federationRound)
    }:{
     team:g.team,status:"scheduled",is_home:g.isHome,
     details:{
      teamLabel:g.team,opponent:g.opponent.trim(),
      date:g.date.split("-").reverse().join("/"),time:g.time,
      venue:g.venue.trim(),location:g.location.trim(),crest:g.crest,
      competition:g.competition.trim(),federationRound:num(g.federationRound),
      derioPosition:num(g.derioPosition),opponentPosition:num(g.opponentPosition),
      derioPoints:num(g.derioPoints),opponentPoints:num(g.opponentPoints),
      derioForm:g.derioForm.toUpperCase(),opponentForm:g.opponentForm.toUpperCase()
     }
    })
   };
   const response=await fetch("/api/admin/round",{
    method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},
    body:JSON.stringify(payload)
   });
   const json=await response.json().catch(()=>({}));
   if(!response.ok||!Number.isInteger(json.activeRound))throw new Error(json.error||"No se ha podido confirmar la activación de la jornada.");
   try{localStorage.removeItem("qd-admin-round-draft-"+round)}catch{}
   setProgress("");
   onCreated(round,Number(json.activeRound));
  }catch(e){
   setError(e instanceof Error?e.message:"No se ha podido publicar la jornada.");
  }finally{submitLock.current=false;setBusy(false);setProgress("")}
 };
 const totalScheduled=games.filter(g=>!g.rest).length;
 return <section className="qdCreateRound" aria-labelledby="qd-create-round-title">
  <div className="qdCreateRoundHeading">
   <div><span className="adminEyebrow">GESTIÓN DE JORNADAS</span><h2 id="qd-create-round-title">Crear jornada</h2>
    <p>Configura todos los encuentros, escudos y descansos. Se publicarán juntos y, si corresponde la siguiente jornada, quedarán activados automáticamente.</p></div>
   <label className="qdCreateRoundNumber">Jornada
    <input type="number" min={1} max={60} value={round} disabled={busy}
     onChange={e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>=1&&n<=60){ready.current=false;manualFields.current.clear();autoDefaults.current={};setRound(n);setGames(makeInitial())}}}/>
   </label>
  </div>
  <div className="qdCreateRoundSummary">
   <span><strong>{totalScheduled}</strong> partidos</span>
   <span><strong>{games.length-totalScheduled}</strong> descansos</span>
   <span>7 equipos del CD Derio</span>
  </div>
  {fedDraft&&<div className="qdFedDraftNotice" role="status">
   <b>Datos cargados de la federación</b>
   <span>Actualizados el {new Date(fedDraft.updated_at).toLocaleString("es-ES",{weekday:"long",day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"})}. Revisa cada partido, añade los escudos que falten y publica.</span>
   {fedDraft.notes.length>0&&<ul>{fedDraft.notes.map(note=><li key={note}>{note}</li>)}</ul>}
  </div>}
  <form onSubmit={publish} className="qdCreateRoundForm" noValidate>
   {games.map(g=><article className={"qdCreateRoundMatch "+(g.rest?"isRest":"")} key={g.team}>
    <header>
     <div><span className="qdCreateTeamIndex">{ROUND_TEAMS.indexOf(g.team)+1}</span>
      <div><h3>{g.team}</h3><small>{g.rest?"Descansa esta jornada":g.opponent||"Rival pendiente"}</small></div></div>
     <div className="qdCreateMatchActions">
      <label className="qdNewRestToggle"><input type="checkbox" checked={g.rest} disabled={busy}
       onChange={e=>edit(g.team,{rest:e.target.checked})}/> Descansa</label>
      <button type="button" aria-expanded={expanded.includes(g.team)}
       onClick={()=>setExpanded(prev=>prev.includes(g.team)?prev.filter(team=>team!==g.team):[...prev,g.team])}>
       {expanded.includes(g.team)?"Contraer":"Editar"}
      </button>
     </div>
    </header>
    {expanded.includes(g.team)&&<div className="qdCreateRoundFields">
     {g.rest?<div className="qdCreateRestHint">Este equipo descansa. No se creará un partido ni se solicitarán pronósticos.</div>:<>
      <div className="qdNewCrestBlock">
       <CrestPreview file={g.file} src={g.crest}/>
       <label className="qdNewCrestUpload">Escudo del rival
        <input type="file" accept="image/png,image/jpeg,image/webp,image/avif" disabled={busy}
         onChange={e=>{
          const file=e.target.files?.[0]||null;
          if(file&&file.size>4*1024*1024){setError("El escudo debe pesar menos de 4 MB.");e.target.value="";return}
          edit(g.team,{file});
         }}/>
        <small>PNG, JPG, WebP o AVIF · máximo 4 MB</small>
       </label>
       {(g.file||g.crest)&&<button type="button" disabled={busy} onClick={()=>edit(g.team,{file:null,crest:""})}>Quitar</button>}
      </div>
      <div className="qdNewRoundGrid">
       {input(g,"opponent","Equipo rival",{placeholder:"Nombre del club rival"})}
       <label className="qdNewField">Condición
        <select value={g.isHome?"home":"away"} disabled={busy}
         onChange={e=>edit(g.team,{isHome:e.target.value==="home"})}>
         <option value="home">Juega en casa</option><option value="away">Juega fuera</option>
        </select>
       </label>
       <label className="qdNewField">Fecha
        <input type="date" value={g.date} disabled={busy} required min="2020-01-01" max="2100-12-31"
         onChange={e=>edit(g.team,{date:e.target.value})}/>
       </label>
       <label className="qdNewField">Hora (España)
        <input type="time" value={g.time} disabled={busy} required
         onChange={e=>edit(g.team,{time:e.target.value})}/>
       </label>
       {input(g,"venue","Campo de juego",{placeholder:"Ibaiondo"})}
       {input(g,"location","Localidad",{placeholder:"Derio"})}
      </div>
     </>}
     <h4>Competición y estadísticas {g.rest?"(opcional)":"(opcionales)"}</h4>
     <div className="qdNewRoundGrid">
      {input(g,"competition","Competición")}
      {input(g,"federationRound","Jornada federativa",{type:"number",min:1,max:100})}
      {!g.rest&&<>
       {input(g,"derioPosition","Posición del Derio",{type:"number",min:1,max:999})}
       {input(g,"opponentPosition","Posición del rival",{type:"number",min:1,max:999})}
       {input(g,"derioPoints","Puntos del Derio",{type:"number",min:0,max:999})}
       {input(g,"opponentPoints","Puntos del rival",{type:"number",min:0,max:999})}
       {input(g,"derioForm","Forma del Derio",{placeholder:"VVEVD",pattern:"[VvEeDd]{0,5}"})}
       {input(g,"opponentForm","Forma del rival",{placeholder:"EDVVE",pattern:"[VvEeDd]{0,5}"})}
      </>}
     </div>
    </div>}
   </article>)}
   {error&&<p className="qdCreateRoundError" role="alert">{error}</p>}
   {progress&&<p className="qdCreateRoundProgress" role="status"><span className="qdCreateRoundSpinner"/>{progress}</p>}
   <div className="qdCreateRoundFooter">
    <p>Los datos se guardan temporalmente como borrador en este dispositivo. Publicar no borra jornadas anteriores, resultados ni pronósticos. Los escudos se subirán al guardar.</p>
    <button type="submit" className="adminPrimary" disabled={busy||!totalScheduled}>
     {busy?"Publicando…":`Publicar jornada ${round}`}
    </button>
   </div>
  </form>
 </section>;
}
