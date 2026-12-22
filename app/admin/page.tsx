"use client";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {supabase} from "../lib/supabase";
import {publishedQuiniRounds} from "../lib/quiz-fixtures";
import "./admin.css";
import "../neon-theme.css";
import "../neon-theme-light.css";
import "../neon-theme-light-extra.css";
import MatchEditor from "./MatchEditor";
import usePageScrollLock from "../components/usePageScrollLock";
import CreateRound from "./CreateRound";
import FederationImport from "./FederationImport";
import Broadcast from "./Broadcast";
import {venueLabel,type ManagedMatch,type MatchDetails} from "../lib/match-details";
import {derioCrestFor} from "../lib/derio-crest";
const ADMIN="gabrialzueta@gmail.com";
const PUBLISHED_ROUNDS=publishedQuiniRounds();
const CURRENT_ROUND=PUBLISHED_ROUNDS[PUBLISHED_ROUNDS.length-1]??1;
type Status="scheduled"|"live"|"finished"|"suspended";
type Match=ManagedMatch&{round:number,team:string,opponent:string,home_score:number,away_score:number,yellow_cards:number,red_cards:number,status:Status,is_home:boolean|null,scheduled_at?:string|null};
type Card={id:string,round:number,team:string,person:string,card_type:"yellow"|"red",created_at:string};
type View="results"|"pending"|"round"|"create";
type SaveState="saving"|"saved"|"error";
type Toast={id:number,kind:"success"|"error",text:string,undo?:{label:string,run:()=>void}};
type ReminderRecipient={user_id:string;username:string;status:"accepted"|"failed"|"no_subscription"|"unknown";reason:string|null;accepted_devices:number;failed_devices:number;created_at?:string};
type ReminderResult={round:number;requestId:string;summary:{total:number;accepted:number;failed:number;no_subscription:number;unknown:number};reports:ReminderRecipient[]};
const STAFF:Record<string,string[]>={"Derio A":["Aner Blanco","Julen de Miguel","Gabri Alzueta"],"Derio B":["Gorka Barrio","David Perez","Mikel Elejalde"],"Derio Fem":["Iker Ibarluzea","Galder Ferreiro","Omar El Kabouri"],"Derio Fem B":["Ibai Mateos","Eneko Sanchez","Aner Taranilla"],"Juvenil A":["Peio Garcia","Koldo Corral"],"Juvenil B":["Mikel Tara","Asel Ibañez"],"Cadete B":["Gaizka Garcia","Galder Carreras"]};
const STATUS_LABEL:Record<Status,string>={live:"En juego",scheduled:"Por jugar",finished:"Final",suspended:"Suspendido"};
const GROUPS:[Status,string][]=[["live","En juego"],["scheduled","Por jugar"],["finished","Finalizados"],["suspended","Suspendidos"]];
/** Score taps are grouped: the last value is saved once the admin stops tapping for a moment. */
const SCORE_DEBOUNCE_MS=450;
const kickoffLabel=(iso?:string|null)=>{
 if(!iso)return"Sin hora";
 const date=new Date(iso);if(Number.isNaN(date.getTime()))return"Sin hora";
 return new Intl.DateTimeFormat("es-ES",{weekday:"short",day:"numeric",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Madrid"}).format(date).replace(",","").replace(/^\w/,c=>c.toUpperCase());
};

export default function AdminPage(){
 const[allowed,setAllowed]=useState<boolean|null>(null);
 const[matches,setMatches]=useState<Match[]>([]),[cards,setCards]=useState<Card[]>([]);
 const[busy,setBusy]=useState(""),[loading,setLoading]=useState(true);
 const[message,setMessage]=useState<{kind:"success"|"error",text:string}|null>(null);
 const[loadError,setLoadError]=useState("");
 const[pending,setPending]=useState<{user_id:string,username:string,sent:number,total:number}[]>([]);
 const[pendingError,setPendingError]=useState(false);
 const[round,setRound]=useState(CURRENT_ROUND),[view,setView]=useState<View>("results");
 const[publishedRounds,setPublishedRounds]=useState<number[]>(PUBLISHED_ROUNDS);
 const[activeRound,setActiveRound]=useState<number|null>(null);
 const initialRoundSelection=useRef(false);
 const[activeRoundError,setActiveRoundError]=useState("");
 const[reminderSending,setReminderSending]=useState("");
 const[reminderSent,setReminderSent]=useState<Record<string,boolean>>({});
 const[reminderReport,setReminderReport]=useState<ReminderResult|null>(null);
 const[reminderHistory,setReminderHistory]=useState<ReminderRecipient[]>([]);
 const[reminderHistoryOpen,setReminderHistoryOpen]=useState(false);
 const[reminderHistoryLoading,setReminderHistoryLoading]=useState(false);
 const reminderRequests=useRef(new Map<string,string>());
 // Per-match work: the rest of the panel stays usable while one match saves.
 const[teamBusy,setTeamBusy]=useState<Record<string,string>>({});
 const[saveState,setSaveState]=useState<Record<string,SaveState>>({});
 const[picker,setPicker]=useState<{team:string,type:"yellow"|"red"}|null>(null);
 const[toast,setToast]=useState<Toast|null>(null);
 const matchesRef=useRef<Match[]>([]);
 useEffect(()=>{matchesRef.current=matches},[matches]);
 const roundRef=useRef(round);
 useEffect(()=>{roundRef.current=round},[round]);
 const scoreTimers=useRef(new Map<string,ReturnType<typeof setTimeout>>());
 const scoreSeq=useRef(new Map<string,number>());
 const savedTimers=useRef(new Map<string,ReturnType<typeof setTimeout>>());
 usePageScrollLock(!!reminderReport||reminderHistoryOpen);
 useEffect(()=>{setReminderSent({});reminderRequests.current.clear()},[round]);
 const requestId=useRef(0);

 const showToast=useCallback((t:Omit<Toast,"id">)=>{setToast({...t,id:Date.now()})},[]);
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(null),toast.undo?6000:3200);return()=>clearTimeout(t)},[toast]);

 const load=useCallback(async(selectedRound:number,quiet=false)=>{
  const id=++requestId.current;if(!quiet)setLoading(true);setLoadError("");setPendingError(false);
  try{
   const {data:{session}}=await supabase.auth.getSession();
   const [matchResult,cardResult,pendingResult]=await Promise.all([
    supabase.from("quini_live_matches").select("*").eq("round",selectedRound).order("scheduled_at",{ascending:true}),
    supabase.from("quini_match_cards").select("*").eq("round",selectedRound).order("created_at",{ascending:true}),
    session?fetch("/api/admin/pending?round="+selectedRound,{headers:{Authorization:"Bearer "+session.access_token}}).catch(()=>null):Promise.resolve(null)
   ]);
   if(id!==requestId.current)return;
   if(matchResult.error||cardResult.error)throw new Error("load");
   setMatches((matchResult.data||[]) as Match[]);setCards((cardResult.data||[]) as Card[]);
   const json=await pendingResult?.json().catch(()=>null);if(id!==requestId.current)return;
   setPending(pendingResult?.ok?(json?.pending||[]):[]);setPendingError(!pendingResult?.ok);return true;
  }catch{if(id===requestId.current){setMatches([]);setCards([]);setPending([]);setLoadError("No se ha podido cargar la jornada. Inténtalo de nuevo.")}return false}
  finally{if(id===requestId.current)setLoading(false)}
 },[]);
 useEffect(()=>{document.body.classList.add("qd-mounted");return()=>document.body.classList.remove("qd-mounted")},[]);
 useEffect(()=>{
  let active=true;
  const verify=async()=>{const {data:{session}}=await supabase.auth.getSession();let user=session?.user||null;if(session){const fresh=await supabase.auth.getUser();user=fresh.data.user||user}if(active)setAllowed(user?.email?.trim().toLowerCase()===ADMIN)};
  void verify();const {data:listener}=supabase.auth.onAuthStateChange(()=>{setTimeout(()=>{if(active)void verify()},0)});
  return()=>{active=false;listener.subscription.unsubscribe();requestId.current++};
 },[]);
 useEffect(()=>{
  if(!allowed)return;
  let active=true;
  const loadList=async()=>{
   const [games,rests]=await Promise.all([supabase.from("quini_live_matches").select("round"),supabase.from("quini_rest_fixtures").select("round")]);
   if(!active||games.error||rests.error)return;
   const all=new Set([...PUBLISHED_ROUNDS,...(games.data||[]).map(v=>v.round),...(rests.data||[]).map(v=>v.round)]);
   setPublishedRounds([...all].sort((a,b)=>a-b));
  };
  const loadCurrentRound=async()=>{
   const {data,error}=await supabase.from("quini_app_settings").select("active_round").eq("id",1).maybeSingle();
   if(!active)return;
   if(error||!data){setActiveRoundError("No se ha podido consultar la jornada activa.");return}
   setActiveRoundError("");
   const current=Number(data.active_round);
   setActiveRound(current);
   if(!initialRoundSelection.current&&Number.isInteger(current)&&current>0){initialRoundSelection.current=true;setRound(current)}
  };
  void loadList();void loadCurrentRound();
  const interval=window.setInterval(()=>{if(document.visibilityState==="visible"){void loadList();void loadCurrentRound()}},20000);
  const resume=()=>{if(document.visibilityState==="visible"){void loadCurrentRound();void loadList()}};
  document.addEventListener("visibilitychange",resume);
  return()=>{active=false;window.clearInterval(interval);document.removeEventListener("visibilitychange",resume)};
 },[allowed]);
 const syncPromiseRef=useRef<Promise<void>|null>(null);
 useEffect(()=>{
  if(!allowed)return;
  let active=true;
  if(!syncPromiseRef.current){
   syncPromiseRef.current=fetch("/api/rounds/sync",{method:"POST",cache:"no-store"})
    .then(response=>{if(!response.ok)throw new Error("fixture_sync")})
    .catch(()=>{syncPromiseRef.current=null});
  }
  void syncPromiseRef.current.then(()=>{if(active)void load(round)});
  return()=>{active=false};
 },[round,allowed,load]);

 /** One request per action; the answer is the updated match, merged into the card without reloading the round. */
 const post=useCallback(async(team:string,action:string,extra:Record<string,unknown>={},keepalive=false)=>{
  const {data:{session}}=await supabase.auth.getSession();if(!session)throw new Error("La sesión ha caducado. Vuelve a acceder al panel.");
  const res=await fetch("/api/admin/live",{method:"POST",keepalive,headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},body:JSON.stringify({round:roundRef.current,team,action,...extra})});
  const json=await res.json().catch(()=>null);
  if(!res.ok)throw new Error(json?.message||"No se ha podido guardar el cambio. Comprueba la conexión e inténtalo de nuevo.");
  return json as (Partial<Match>&{cards?:Card[]})|null;
 },[]);
 const merge=useCallback((team:string,row:(Partial<Match>&{cards?:Card[]})|null,keepScore=false)=>{
  if(!row)return;
  const {cards:teamCards,...fields}=row;
  setMatches(list=>list.map(m=>{
   if(m.team!==team)return m;
   const next={...m,...fields} as Match;
   if(keepScore){next.home_score=m.home_score;next.away_score=m.away_score}
   return next;
  }));
  if(teamCards)setCards(list=>[...list.filter(c=>c.team!==team),...teamCards]);
 },[]);
 const markSaved=useCallback((team:string,state:SaveState)=>{
  setSaveState(s=>({...s,[team]:state}));
  const old=savedTimers.current.get(team);if(old)clearTimeout(old);
  if(state==="saved")savedTimers.current.set(team,setTimeout(()=>setSaveState(s=>{const n={...s};delete n[team];return n}),1800));
 },[]);

 // --- Scores: instant on screen, saved once with the final value ---
 const sendScore=useCallback(async(team:string,keepalive=false)=>{
  scoreTimers.current.delete(team);
  const m=matchesRef.current.find(x=>x.team===team);if(!m)return;
  const seq=(scoreSeq.current.get(team)||0)+1;scoreSeq.current.set(team,seq);
  try{
   const row=await post(team,"score",{home:m.home_score,away:m.away_score},keepalive);
   if(scoreSeq.current.get(team)!==seq||scoreTimers.current.has(team))return; // a newer tap is on its way
   merge(team,row);markSaved(team,"saved");
  }catch(e){
   if(scoreSeq.current.get(team)!==seq)return;
   markSaved(team,"error");
   showToast({kind:"error",text:e instanceof Error?e.message:"No se ha podido guardar el marcador."});
   void load(roundRef.current,true);
  }
 },[post,merge,markSaved,showToast,load]);
 const flushScores=useCallback(async(keepalive=false)=>{
  const teams=[...scoreTimers.current.keys()];
  for(const team of teams){const t=scoreTimers.current.get(team);if(t)clearTimeout(t)}
  await Promise.all(teams.map(team=>sendScore(team,keepalive)));
 },[sendScore]);
 const bump=(team:string,side:"home"|"away",delta:1|-1)=>{
  if("vibrate" in navigator)try{navigator.vibrate(8)}catch{}
  setMatches(list=>list.map(m=>{
   if(m.team!==team)return m;
   const key=side==="home"?"home_score":"away_score";
   return {...m,[key]:Math.max(0,Math.min(99,m[key]+delta))};
  }));
  markSaved(team,"saving");
  const old=scoreTimers.current.get(team);if(old)clearTimeout(old);
  scoreTimers.current.set(team,setTimeout(()=>void sendScore(team),SCORE_DEBOUNCE_MS));
 };
 // Never lose a score: save pending taps when the page is hidden or closed.
 useEffect(()=>{
  const flush=()=>{if(scoreTimers.current.size)void flushScores(true)};
  const onHide=()=>{if(document.visibilityState==="hidden")flush()};
  window.addEventListener("pagehide",flush);document.addEventListener("visibilitychange",onHide);
  return()=>{window.removeEventListener("pagehide",flush);document.removeEventListener("visibilitychange",onHide)};
 },[flushScores]);

 // --- Other match actions: optimistic where the outcome is certain ---
 const run=async(team:string,action:string,extra:Record<string,unknown>={},optimistic?:Partial<Match>,success?:string)=>{
  if(teamBusy[team])return false;
  setTeamBusy(b=>({...b,[team]:action}));setMessage(null);
  if(scoreTimers.current.has(team)){const t=scoreTimers.current.get(team);if(t)clearTimeout(t);await sendScore(team)}
  const before=matchesRef.current.find(m=>m.team===team);
  if(optimistic)setMatches(list=>list.map(m=>m.team===team?{...m,...optimistic}:m));
  try{
   const row=await post(team,action,extra);merge(team,row);
   if(action==="addCard"||action==="removeCard")setPicker(null);
   if(success)showToast({kind:"success",text:success});
   return true;
  }catch(e){
   if(before&&optimistic)setMatches(list=>list.map(m=>m.team===team?before:m));
   showToast({kind:"error",text:e instanceof Error?e.message:"No se ha podido guardar el cambio."});
   return false;
  }finally{setTeamBusy(b=>{const n={...b};delete n[team];return n})}
 };
 const finish=async(m:Match)=>{
  const ok=await run(m.team,"finish",{}, {status:"finished"});
  if(ok){
   const latest=matchesRef.current.find(x=>x.team===m.team)||m;
   const home=latest.is_home===false?latest.opponent:(latest.fixture_details?.teamLabel||latest.team),away=latest.is_home===false?(latest.fixture_details?.teamLabel||latest.team):latest.opponent;
   showToast({kind:"success",text:"Final · "+home+" "+latest.home_score+"-"+latest.away_score+" "+away,undo:{label:"Deshacer",run:()=>void run(m.team,"reopen",{}, {status:"live"},"Partido reabierto")}});
  }
 };

 const remind=async(playerIds:string[])=>{
  if(reminderSending||!playerIds.length)return;
  const targets=playerIds.filter(id=>!reminderSent[id]);
  if(!targets.length)return;
  const key=round+":"+[...targets].sort().join(",");
  const requestId=reminderRequests.current.get(key)||crypto.randomUUID();
  reminderRequests.current.set(key,requestId);
  setReminderSending(targets.length>1?"bulk":targets[0]);setMessage(null);
  try{
   const {data:{session}}=await supabase.auth.getSession();if(!session)throw new Error("session");
   const res=await fetch("/api/admin/pending",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},body:JSON.stringify({playerIds:targets,round,requestId})});
   const json=await res.json().catch(()=>null);
   if(!res.ok||!json?.reports)throw new Error(json?.error||"push");
   const report=json as ReminderResult;
   setReminderReport(report);
   setReminderSent(previous=>{const updated={...previous};for(const row of report.reports)if(row.status==="accepted")updated[row.user_id]=true;return updated});
   reminderRequests.current.delete(key);
  }catch{setMessage({kind:"error",text:"No se ha podido confirmar el envío. Vuelve a intentarlo: se reutilizará el identificador para evitar duplicados."})}
  finally{setReminderSending("")}
 };
 const showReminderHistory=async()=>{
  setReminderHistoryOpen(true);setReminderHistoryLoading(true);
  try{
   const {data:{session}}=await supabase.auth.getSession();if(!session)throw new Error("session");
   const res=await fetch("/api/admin/pending?round="+round+"&history=1",{headers:{Authorization:"Bearer "+session.access_token}});
   if(!res.ok)throw new Error("history");
   const json=await res.json();
   setReminderHistory(json.reports||[]);
  }catch{setReminderHistory([]);setMessage({kind:"error",text:"No se ha podido consultar el historial de recordatorios."})}
  finally{setReminderHistoryLoading(false)}
 };
 const finishRound=async()=>{
  if(busy)return;setBusy("bulk");setMessage(null);
  await flushScores();
  const liveTeams=matchesRef.current.filter(m=>m.status==="live").map(m=>m.team);
  setMatches(list=>list.map(m=>m.status==="live"?{...m,status:"finished"}:m));
  const results=await Promise.allSettled(liveTeams.map(team=>post(team,"finish").then(row=>merge(team,row))));
  setBusy("");
  if(results.every(r=>r.status==="fulfilled"))showToast({kind:"success",text:liveTeams.length+" partidos finalizados"});
  else{void load(round,true);setMessage({kind:"error",text:"No se han podido finalizar todos los partidos. Revisa sus estados antes de volver a intentarlo."})}
 };
 const advanceRound=async()=>{
  if(activeRound===null||busy)return;
  const next=activeRound+1;
  if(!publishedRounds.includes(next)){setMessage({kind:"error",text:"Debes crear la Jornada "+next+" antes de activarla."});return}
  setBusy("advance");setMessage(null);
  try{
   const {data:{session}}=await supabase.auth.getSession();
   if(!session)throw new Error("La sesión ha caducado. Vuelve a acceder al panel.");
   const response=await fetch("/api/admin/advance-round",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},body:JSON.stringify({expectedRound:activeRound})});
   const result=await response.json().catch(()=>({}));
   if(!response.ok||!result.ok)throw new Error(result.error||"No se ha podido activar la jornada.");
   const advanced=Number(result.activeRound);
   setActiveRound(advanced);changeRound(advanced);setView("round");
   window.dispatchEvent(new Event("quini-round-advanced"));
   setMessage({kind:"success",text:"Jornada "+advanced+" activada. Los jugadores ya pueden acceder a la nueva quiniela."});
   void load(advanced,true);
  }catch(error){setMessage({kind:"error",text:error instanceof Error?error.message:"No se ha podido avanzar de jornada."})}
  finally{setBusy("")}
 };
 const changeRound=(n:number)=>{void flushScores();setRound(n);setPicker(null);setReminderSent({});setMessage(null);setSaveState({})};

 const live=matches.filter(m=>m.status==="live").length,finished=matches.filter(m=>m.status==="finished").length,scheduled=matches.filter(m=>m.status==="scheduled").length;
 const grouped=useMemo(()=>GROUPS.map(([status,label])=>[label,matches.filter(m=>m.status===status).sort((a,b)=>String(a.scheduled_at||"").localeCompare(String(b.scheduled_at||"")))] as const).filter(([,list])=>list.length),[matches]);
 const navLocked=!!busy||!!reminderSending;

 if(allowed===null)return <main className="adm admCenter"><section role="status"><div className="admSpinner"/><h1>Cargando administración…</h1><p>Comprobando tu sesión.</p></section></main>;
 if(!allowed)return <main className="adm admCenter"><section><span className="admEyebrow">QUINIDERIO · ADMINISTRACIÓN</span><h1>Acceso restringido</h1><p>Este panel no está disponible para esta cuenta.</p><a className="admBtn admBtnPrimary" href="/">Volver a QuiniDerio</a></section></main>;
 return <main className="adm">
  <header className="admBar">
   <a href="/" className="admIconBtn" aria-label="Volver a QuiniDerio"><Icon name="back"/></a>
   <div className="admBarTitle"><small>QuiniDerio · Admin</small><b>Jornada {round}</b></div>
   {live>0?<span className="admLivePill"><i aria-hidden="true"/>{live} en juego</span>:<span className="admMutedPill">{activeRound===null?"…":"Activa: J"+activeRound}</span>}
  </header>

  <div className="admRounds" role="navigation" aria-label="Seleccionar jornada">
   {publishedRounds.map(n=><button type="button" key={n} disabled={navLocked} aria-current={round===n&&view!=="create"?"page":undefined} className={round===n&&view!=="create"?"is-on":""} onClick={()=>{changeRound(n);if(view==="create")setView("results")}}>J{n}{activeRound===n&&<i aria-label=" (activa)"/>}</button>)}
   <button type="button" className={"admRoundNew"+(view==="create"?" is-on":"")} aria-current={view==="create"?"page":undefined} onClick={()=>{setView("create");setMessage(null)}}><Icon name="plus"/>Nueva</button>
  </div>

  <div className="admTabs" role="tablist" aria-label="Secciones">
   {([["results","Resultados"],["round","Jornada"]] as [View,string][]).map(([key,label])=><button type="button" role="tab" key={key} aria-selected={view===key} className={view===key?"is-on":""} onClick={()=>setView(key)}>{label}{key==="pending"&&!pendingError&&pending.length>0&&<span className="admTabCount">{pending.length}</span>}</button>)}
  </div>

  {message&&<div className={"admBanner "+message.kind} role={message.kind==="error"?"alert":"status"}><span>{message.text}</span><button type="button" aria-label="Cerrar aviso" onClick={()=>setMessage(null)}><Icon name="close"/></button></div>}

  {view!=="create"&&loadError?<section className="admEmpty" role="alert"><h2>No se ha podido cargar la jornada</h2><p>{loadError}</p><button type="button" className="admBtn admBtnPrimary" onClick={()=>void load(round)}>Reintentar</button></section>
  :view!=="create"&&loading?<section className="admSkeleton" role="status" aria-label={"Cargando jornada "+round}>{[0,1,2].map(i=><div key={i}/>)}</section>:<>
   {view==="create"&&<CreateRound nextRound={Math.max(0,...publishedRounds)+1}
    onCreated={(created,newActive)=>{
     setPublishedRounds(prev=>[...new Set([...prev,created])].sort((a,b)=>a-b));
     changeRound(created);setView("results");
     if(Number.isInteger(newActive)&&newActive>0){setActiveRound(newActive);window.dispatchEvent(new Event("quini-round-advanced"))}
     setMessage({kind:"success",text:newActive===created
      ?"Jornada "+created+" publicada y activada automáticamente. Los jugadores ya pueden pronosticar."
      :"Jornada "+created+" publicada. Se activará al llegar a esa jornada; actualmente está activa la J"+newActive+"."});
     void load(created,true);
    }}/>}

   {view==="results"&&<section aria-label="Resultados de la jornada" className="admResults">
    <div className="admSummary">
     <div><b>{finished}/{matches.length}</b><span>finalizados</span></div>
     <div className="admSummaryLive"><b>{live}</b><span>en juego</span></div>
     <div><b>{scheduled}</b><span>por jugar</span></div>
     <progress max={Math.max(1,matches.length)} value={finished} aria-label={finished+" de "+matches.length+" partidos finalizados"}/>
    </div>
    {matches.length?grouped.map(([label,list])=><section key={label} className="admGroup" aria-label={label}>
     <h3>{label}<span>{list.length}</span></h3>
     {list.map(m=><MatchCard key={m.team} m={m} round={round} cards={cards.filter(c=>c.team===m.team)} busy={teamBusy[m.team]||""} save={saveState[m.team]} picker={picker?.team===m.team?picker.type:null}
      onBump={(side,delta)=>bump(m.team,side,delta)}
      onStart={()=>void run(m.team,"start",{}, {status:"live"},"Partido iniciado · "+m.team)}
      onFinish={()=>void finish(m)}
      onReopen={()=>void run(m.team,"reopen",{}, {status:"live"},"Partido reabierto · "+m.team)}
      onSwap={()=>void run(m.team,"setHome",{isHome:m.is_home!==true}, m.is_home===null?{is_home:true}:{is_home:!m.is_home,home_score:m.away_score,away_score:m.home_score})}
      onPicker={type=>setPicker(p=>p?.team===m.team&&p.type===type?null:{team:m.team,type})}
      onAddCard={(type,person)=>void run(m.team,"addCard",{cardType:type,person},undefined,(type==="yellow"?"Amarilla":"Roja")+" · "+person)}
      onRemoveCard={id=>void run(m.team,"removeCard",{cardId:id},undefined,"Tarjeta eliminada")}
      onSaveDetails={async details=>run(m.team,"details",{details},undefined,"Datos guardados · "+m.team)}/>)}
    </section>):<div className="admEmpty"><h3>No hay partidos en esta jornada</h3><p>Esta jornada todavía no contiene partidos publicados. Créala desde «Nueva».</p></div>}
   </section>}

   {view==="pending"&&<section aria-labelledby="admin-pending-title" className="admPanel">
    <div className="admPanelHead"><div><h2 id="admin-pending-title">Pronósticos pendientes</h2><p>Quién falta en la J{round} y el resultado real del envío push.</p></div><span className="admCountPill">{pendingError?"—":pending.length}</span></div>
    <div className="admRow">
     <button type="button" className="admBtn admBtnPrimary admGrow" disabled={!!reminderSending||pendingError||!pending.some(p=>!reminderSent[p.user_id])} onClick={()=>void remind(pending.filter(p=>!reminderSent[p.user_id]).map(p=>p.user_id))}><Icon name="bell"/>{reminderSending==="bulk"?"Procesando envíos…":"Recordar a todos"}</button>
     <button type="button" className="admBtn" onClick={()=>void showReminderHistory()}>Historial</button>
    </div>
    {pendingError?<div className="admEmpty" role="alert"><h3>No se han podido consultar los pendientes</h3><p>Comprueba la conexión y vuelve a intentarlo.</p><button type="button" className="admBtn" onClick={()=>void load(round)}>Reintentar</button></div>
    :pending.length?<div className="admList">{pending.map(p=><article key={p.user_id} className="admListItem"><span className="admAvatar" aria-hidden="true">{p.username?.[0]?.toUpperCase()}</span><div><b>{p.username}</b><small>{p.sent}/{p.total} pronósticos enviados</small></div><button type="button" className={"admBtn admBtnSmall"+(reminderSent[p.user_id]?" is-done":"")} disabled={!!reminderSending||!!reminderSent[p.user_id]} onClick={()=>void remind([p.user_id])}>{reminderSending===p.user_id?"Enviando…":reminderSent[p.user_id]?<><Icon name="check"/>Enviado</>:"Recordar"}</button></article>)}</div>
    :<div className="admEmpty is-ok"><Icon name="check"/><h3>Todo enviado</h3><p>Todos los participantes han completado sus pronósticos.</p></div>}
   </section>}

   {view==="round"&&<section className="admPanel" aria-labelledby="admin-control-title">
    <div className="admPanelHead"><div><span className="admEyebrow">JORNADA {round}</span><h2 id="admin-control-title">Control de jornada</h2><p>Acciones globales para cerrar la jornada y abrir la siguiente.</p></div></div>
    <div className="admStatCard"><div><b>{finished} de {matches.length}</b><span>partidos finalizados · {live} en juego</span></div><progress max={Math.max(1,matches.length)} value={finished}/></div>
    <div className="admActionCard"><div><h3>Finalizar partidos en juego</h3><p>Se cerrarán los {live} partidos que están en juego y se avisará a los jugadores.</p></div>
     <Armed className="admBtn admBtnDanger" disabled={!!busy||live===0} label={busy==="bulk"?"Finalizando…":"Finalizar en juego"} armedLabel={"Confirmar · "+live+" partidos"} onConfirm={()=>void finishRound()} icon={<Icon name="stop"/>}/></div>
    <div className="admActionCard is-accent"><div><span className="admEyebrow">JORNADA ACTIVA PARA LOS JUGADORES</span><h3>{activeRound===null?"Consultando…":"Jornada "+activeRound}</h3><p>Abre la siguiente quiniela para todos. Los pronósticos y resultados anteriores no cambian.</p>
      {activeRound!==null&&!publishedRounds.includes(activeRound+1)&&<small>Primero crea y publica la Jornada {activeRound+1} desde «Nueva».</small>}
      {activeRoundError&&<small role="alert">{activeRoundError}</small>}</div>
     <Armed className="admBtn admBtnPrimary" disabled={!!busy||loading||activeRound===null||!publishedRounds.includes((activeRound??0)+1)} label={busy==="advance"?"Activando…":activeRound===null?"Cargando…":"Avanzar a J"+(activeRound+1)} armedLabel={"Confirmar · activar J"+((activeRound??0)+1)} onConfirm={()=>void advanceRound()} icon={<Icon name="next"/>}/></div>
    <Broadcast/>
    <details className="admTool"><summary>Cargar datos de la federación</summary><FederationImport onSaved={()=>void load(round,true)}/></details>
   </section>}
  </>}

  {toast&&<div key={toast.id} className={"admToast "+toast.kind} role={toast.kind==="error"?"alert":"status"}><Icon name={toast.kind==="error"?"alert":"check"}/><span>{toast.text}</span>{toast.undo&&<button type="button" onClick={()=>{toast.undo?.run();setToast(null)}}>{toast.undo.label}</button>}</div>}

  {reminderReport&&<div className="admOverlay" role="presentation" onClick={()=>setReminderReport(null)}>
   <section role="dialog" aria-modal="true" aria-label="Informe de envío de recordatorios" className="admSheet" onClick={event=>event.stopPropagation()}>
    <div className="admSheetHead"><div><small>JORNADA {reminderReport.round}</small><h2>Informe de recordatorios</h2><p>Indican aceptación del proveedor, no entrega al dispositivo.</p></div><button type="button" className="admIconBtn" aria-label="Cerrar" onClick={()=>setReminderReport(null)}><Icon name="close"/></button></div>
    <div className="admReportStats">
     <div><strong>{reminderReport.summary.total}</strong><span>Destinatarios</span></div>
     <div className="ok"><strong>{reminderReport.summary.accepted}</strong><span>Aceptados</span></div>
     <div className="bad"><strong>{reminderReport.summary.failed}</strong><span>Fallidos</span></div>
     <div className="unk"><strong>{reminderReport.summary.no_subscription+reminderReport.summary.unknown}</strong><span>Sin suscripción</span></div>
    </div>
    <div className="admList">{reminderReport.reports.map(person=><ReminderItem key={person.user_id} person={person}/>)}</div>
    <button type="button" className="admBtn admBtnPrimary admBlock" onClick={()=>setReminderReport(null)}>Cerrar informe</button>
   </section>
  </div>}
  {reminderHistoryOpen&&<div className="admOverlay" role="presentation" onClick={()=>setReminderHistoryOpen(false)}>
   <section role="dialog" aria-modal="true" aria-label="Historial de recordatorios" className="admSheet" onClick={event=>event.stopPropagation()}>
    <div className="admSheetHead"><div><small>JORNADA {round}</small><h2>Historial de recordatorios</h2><p>Últimos registros guardados en el servidor.</p></div><button type="button" className="admIconBtn" aria-label="Cerrar" onClick={()=>setReminderHistoryOpen(false)}><Icon name="close"/></button></div>
    <div className="admList">{reminderHistoryLoading?<p className="admHint">Consultando registros…</p>:reminderHistory.length?reminderHistory.map((person,index)=><ReminderItem key={person.user_id+":"+index} person={person} history/>):<p className="admHint">No hay registros anteriores para esta jornada.</p>}</div>
    <button type="button" className="admBtn admBtnPrimary admBlock" onClick={()=>setReminderHistoryOpen(false)}>Cerrar historial</button>
   </section>
  </div>}
 </main>;
}

function MatchCard({m,round,cards,busy,save,picker,onBump,onStart,onFinish,onReopen,onSwap,onPicker,onAddCard,onRemoveCard,onSaveDetails}:{
 m:Match,round:number,cards:Card[],busy:string,save?:SaveState,picker:"yellow"|"red"|null,
 onBump:(side:"home"|"away",delta:1|-1)=>void,onStart:()=>void,onFinish:()=>void,onReopen:()=>void,onSwap:()=>void,
 onPicker:(type:"yellow"|"red")=>void,onAddCard:(type:"yellow"|"red",person:string)=>void,onRemoveCard:(id:string)=>void,
 onSaveDetails:(details:MatchDetails)=>Promise<boolean>
}){
 const isHome=m.is_home===true,label=m.fixture_details?.teamLabel||m.team;
 const derio=derioCrestFor(round),rival=m.fixture_details?.crest||"";
 const home={name:isHome?label:m.opponent,crest:isHome?derio:rival,score:m.home_score},away={name:isHome?m.opponent:label,crest:isHome?rival:derio,score:m.away_score};
 const venue=venueLabel(m.fixture_details?.venue||"",m.fixture_details?.location||"");
 const scoreLocked=m.status==="finished"||m.status==="suspended"||(!!busy&&busy!=="score");
 const cardsAllowed=m.status==="live"||m.status==="finished";
 return <article className={"admMatch is-"+m.status} aria-label={home.name+" contra "+away.name} aria-busy={!!busy}>
  <div className="admMeta">
   <b>{kickoffLabel(m.scheduled_at)}</b><span>{m.team}{venue?" · "+venue:""}</span>
   {save&&<span className={"admSave "+save} role="status">{save==="saving"?"Guardando…":save==="saved"?<><Icon name="check"/>Guardado</>:"Error"}</span>}
   <span className={"admBadge "+m.status}>{m.status==="live"&&<i aria-hidden="true"/>}{STATUS_LABEL[m.status]}</span>
  </div>
  {m.is_home===null&&<p className="admHint is-warn">Define quién juega en casa antes de iniciar el partido.</p>}
  <TeamRow side="Local" team={home} disabled={scoreLocked} onMinus={()=>onBump("home",-1)} onPlus={()=>onBump("home",1)}/>
  <TeamRow side="Visitante" team={away} disabled={scoreLocked} onMinus={()=>onBump("away",-1)} onPlus={()=>onBump("away",1)}/>
  <div className="admActions">
   {m.status==="scheduled"?<button type="button" className="admBtn admBtnPrimary admGrow" disabled={!!busy||m.is_home===null} onClick={onStart}><Icon name="play"/>{busy==="start"?"Iniciando…":"Iniciar partido"}</button>
   :m.status==="live"?<Armed className="admBtn admBtnFinish admGrow" disabled={!!busy} label={busy==="finish"?"Finalizando…":"Finalizar partido"} armedLabel={"Confirmar final "+m.home_score+"-"+m.away_score} onConfirm={onFinish} icon={<Icon name="stop"/>}/>
   :<button type="button" className="admBtn admGrow" disabled={!!busy} onClick={onReopen}><Icon name="refresh"/>{busy==="reopen"?"Reabriendo…":"Reabrir para corregir"}</button>}
   <button type="button" className="admIconBtn admSquare" disabled={!!busy} aria-label={m.is_home===null?"Definir local":"Invertir local y visitante"} title={m.is_home===null?"Definir local":"Invertir local y visitante"} onClick={onSwap}><Icon name="swap"/></button>
  </div>
  {cardsAllowed&&<div className="admCards">
   <div className="admCardButtons">
    <button type="button" className={"admCardBtn yellow"+(picker==="yellow"?" is-on":"")} aria-expanded={picker==="yellow"} disabled={!!busy} onClick={()=>onPicker("yellow")}><i aria-hidden="true"/>Amarilla</button>
    <button type="button" className={"admCardBtn red"+(picker==="red"?" is-on":"")} aria-expanded={picker==="red"} disabled={!!busy} onClick={()=>onPicker("red")}><i aria-hidden="true"/>Roja</button>
   </div>
   {picker&&<div className="admPicker" role="group" aria-label={"¿A quién se le muestra la "+(picker==="yellow"?"amarilla":"roja")+"?"}>
    <small>{picker==="yellow"?"Amarilla":"Roja"} · ¿a quién?</small>
    <div>{(STAFF[m.team]||[]).map(person=><button type="button" key={person} disabled={!!busy} onClick={()=>onAddCard(picker,person)}>{person}</button>)}</div>
   </div>}
   {cards.length>0&&<ul className="admCardList" aria-label="Tarjetas mostradas">{cards.map(card=><li key={card.id}><i className={card.card_type} aria-hidden="true"/><span>{card.person}</span><RemoveCard disabled={!!busy} onConfirm={()=>onRemoveCard(card.id)} who={card.person}/></li>)}</ul>}
  </div>}
  {m.status==="scheduled"&&<p className="admHint">Las tarjetas se registran con el partido en juego.</p>}
  <MatchEditor match={m} disabled={!!busy} onSave={onSaveDetails}/>
 </article>;
}

function TeamRow({side,team,disabled,onMinus,onPlus}:{side:string,team:{name:string,crest:string,score:number},disabled:boolean,onMinus:()=>void,onPlus:()=>void}){
 return <div className="admTeam">
  <span className="admCrest">{team.crest?<img src={team.crest} alt="" loading="lazy"/>:<i aria-hidden="true">{team.name.slice(0,2).toUpperCase()}</i>}</span>
  <span className="admTeamName"><small>{side}</small><b>{team.name}</b></span>
  <div className="admStepper">
   <button type="button" aria-label={"Quitar gol "+side.toLowerCase()} disabled={disabled||team.score<=0} onClick={onMinus}><Icon name="minus"/></button>
   <output aria-live="polite" aria-label={"Goles "+side.toLowerCase()}>{team.score}</output>
   <button type="button" aria-label={"Añadir gol "+side.toLowerCase()} disabled={disabled} onClick={onPlus}><Icon name="plus"/></button>
  </div>
 </div>;
}

/** Two taps instead of a system dialog: the first arms the button, the second confirms (it disarms after 3.5 s). */
function Armed({label,armedLabel,onConfirm,disabled,className,icon}:{label:string,armedLabel:string,onConfirm:()=>void,disabled?:boolean,className:string,icon?:React.ReactNode}){
 const[armed,setArmed]=useState(false);
 useEffect(()=>{if(!armed)return;const t=setTimeout(()=>setArmed(false),3500);return()=>clearTimeout(t)},[armed]);
 useEffect(()=>{if(disabled)setArmed(false)},[disabled]);
 return <button type="button" className={className+(armed?" is-armed":"")} disabled={disabled} onClick={()=>{if(armed){setArmed(false);onConfirm()}else setArmed(true)}}>{icon}{armed?armedLabel:label}</button>;
}
function RemoveCard({onConfirm,disabled,who}:{onConfirm:()=>void,disabled:boolean,who:string}){
 const[armed,setArmed]=useState(false);
 useEffect(()=>{if(!armed)return;const t=setTimeout(()=>setArmed(false),3500);return()=>clearTimeout(t)},[armed]);
 return <button type="button" className={"admRemove"+(armed?" is-armed":"")} disabled={disabled} aria-label={armed?"Confirmar eliminar tarjeta de "+who:"Eliminar tarjeta de "+who} onClick={()=>{if(armed){setArmed(false);onConfirm()}else setArmed(true)}}>{armed?"Eliminar":<Icon name="close"/>}</button>;
}
function ReminderItem({person,history=false}:{person:ReminderRecipient,history?:boolean}){
 const text=person.status==="accepted"?"Aceptada por el servicio push":person.status==="failed"?(history?"Fallido":"Envío fallido"):person.status==="no_subscription"?"Sin suscripción activa":(history?"Pendiente / desconocido":"Estado desconocido");
 return <article className={"admListItem admReminder "+person.status}><span className="admDot" aria-hidden="true"/><div><b>{person.username}</b><small>{text}</small>{person.reason&&<small>{person.reason}</small>}{!history&&person.accepted_devices>0&&<small>{person.accepted_devices} dispositivo(s) aceptados{person.failed_devices>0?" · "+person.failed_devices+" fallidos":""}</small>}{history&&person.created_at&&<small>{new Date(person.created_at).toLocaleString("es-ES")}</small>}</div></article>;
}
type IconName="back"|"plus"|"minus"|"play"|"stop"|"refresh"|"swap"|"check"|"close"|"alert"|"bell"|"next";
function Icon({name}:{name:IconName}){
 const paths:Record<IconName,React.ReactNode>={
  back:<path d="m15 18-6-6 6-6"/>,
  plus:<><path d="M12 5v14"/><path d="M5 12h14"/></>,
  minus:<path d="M5 12h14"/>,
  play:<path d="m8 5 11 7-11 7V5Z"/>,
  stop:<rect x="6" y="6" width="12" height="12" rx="2"/>,
  refresh:<><path d="M3 12a9 9 0 0 1 15-6l3 3"/><path d="M21 3v6h-6"/><path d="M21 12a9 9 0 0 1-15 6l-3-3"/><path d="M3 21v-6h6"/></>,
  swap:<><path d="m7 7-4 4 4 4"/><path d="M3 11h18"/><path d="m17 3 4 4-4 4"/><path d="M21 7H3"/></>,
  check:<path d="m5 12 5 5 9-10"/>,
  close:<><path d="M6 6l12 12"/><path d="M18 6 6 18"/></>,
  alert:<><path d="M12 8v5"/><path d="M12 16.5v.5"/><circle cx="12" cy="12" r="9"/></>,
  bell:<><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15Z"/><path d="M10 20a2 2 0 0 0 4 0"/></>,
  next:<><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></>
 };
 return <svg aria-hidden="true" className="admIcon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}
