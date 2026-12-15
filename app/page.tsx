// deployment-sync: 2026-09-25
"use client";
import ManagedFixtures,{useFixtures,useActiveRound} from "./components/ManagedFixtures";
import {currentStandings,matchdayThreeStandings,currentForm,matchdayThreeForm} from "./lib/team-context";
import {standing} from "./lib/match-details";
import {saturdaySundayBoundary} from "./lib/weekend-boundary";
import ConnectionStatus from "./components/ConnectionStatus";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {createPortal} from "react-dom";
import "./ranking-bands.css";
import "./david-expulsion.css";
import "./cards-panel.css";
import "./mobile-interactions.css";
import "./engagement.css";
import "./dynamic-motion.css";
import "./quiniela-visual.css";
import "./neon-theme.css";
import "./neon-theme-light.css";
import "./neon-theme-light-extra.css";
import {roundNeedsRefresh} from "./lib/live-window";
import MatchScore from "./components/MatchScore";
import RoundRail from "./components/RoundRail";
import {AnimatedNumber,useScrollReveal} from "./components/DynamicMotion";
import {supabase} from "./lib/supabase";
import {publishedFixtureSignature,type Fixture} from "./lib/quiz-fixtures";
import PushPrompt,{enablePush,disablePush,getPushState,testPush,pushErrorMessage,pushErrorCode,chromeIntentUrl} from "./components/PushPrompt";
import PredictionReminder from "./components/PredictionReminder";
import DavidCardCorrectionPopup from "./components/DavidCardCorrectionPopup";
import SuspendedResultPopup from "./components/SuspendedResultPopup";
import CoachChangePopup from "./components/CoachChangePopup";
import FirstCoachExpulsionPopup from "./components/FirstCoachExpulsionPopup";
import IkerExpulsionPopup from "./components/IkerExpulsionPopup";
import IbarluWinsPopup from "./components/IbarluWinsPopup";
import PlenoJ8Popup from "./components/PlenoJ8Popup";
import FarewellStoryPopup from "./components/FarewellStoryPopup";
import AvatarZoom from "./components/AvatarZoom";
import {derioCrestFor} from "./lib/derio-crest";
import {DERIO_COACH_CHANGE,currentCoachName,normalizeCoachPredictions} from "./lib/coach-change";
import {seasonOutcome,type SeasonOutcome} from "./lib/season-results";
import PullToRefresh from "./components/PullToRefresh";
import BottomNavigation from "./components/BottomNavigation";
import useTabNavigation from "./components/useTabNavigation";
import useRoundScope from "./components/useRoundScope";
import usePageScrollLock from "./components/usePageScrollLock";
import useRoundInPlay from "./components/useRoundInPlay";
import useRoundStarted from "./components/useRoundStarted";
import useBackDismiss from "./components/useBackDismiss";
import HomeSummary,{type RankingDestination} from "./components/HomeSummary";
import AppSplash,{SPLASH_EXTRA_MS,releaseSplash,whenIntroDone} from "./components/AppSplash";
import RunLight from "./components/RunLight";
import DataLoading from "./components/DataLoading";
import VoteTrend from "./components/VoteTrend";
import PlayerRoundSheet from "./components/PlayerRoundSheet";
import {summarizePlayerPerformance} from "./lib/player-performance";
import RoundRecap from "./components/RoundRecap";
import AvatarImage from "./components/AvatarImage";
import {tapHaptic,successHaptic} from "./lib/haptics";
import {rankingMoves} from "./lib/ranking-moves";
import {liveClock} from "./lib/live-minute";


async function compressProfileImage(file:File){return new Promise<string>((resolve,reject)=>{const img=new Image();const url=URL.createObjectURL(file);img.onload=()=>{const max=320;const scale=Math.min(1,max/Math.max(img.width,img.height));const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const ctx=canvas.getContext("2d");if(!ctx){URL.revokeObjectURL(url);reject(new Error("canvas"));return}ctx.drawImage(img,0,0,canvas.width,canvas.height);URL.revokeObjectURL(url);resolve(canvas.toDataURL("image/webp",.68))};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("image"))};img.src=url})}

const SB="/api/assets";
const publicAvatar=(userId:string)=>`/api/avatar/${userId}`;
async function currentSessionUser(){const {data:{session}}=await supabase.auth.getSession();return session?.user||null}
const asset=(path:string)=>`${SB}/${path}${path.includes("?")?"&":"?"}opt=4`;
const HOME_COVER=asset("branding/ImagenPortada.png?v=202609281640");
const teamData=[
 {name:"Derio A",competition:"3ª RFEF",max:18,coach:DERIO_COACH_CHANGE.current,photo:DERIO_COACH_CHANGE.photo,zones:{1:"champion",2:"playoff",3:"playoff",4:"playoff",5:"playoff",16:"relegation",17:"relegation",18:"relegation"}},
 {name:"Derio B",competition:"DERIO B",max:18,coach:"Gorka Barrio",photo:asset("entrenadores/GorkaBarrio2.png?v=20260930-2"),zones:{1:"champion",2:"promotion",3:"playoff",16:"relegation",17:"relegation",18:"relegation"}},
 {name:"Derio Fem",competition:"DERIO FEM",max:16,coach:"Iker Ibarluzea",photo:asset("entrenadores/IkerIbarluzea.png"),zones:{1:"champion",2:"promotion",3:"promotion",14:"relegation",15:"relegation",16:"relegation"}},
 {name:"Derio Fem B",competition:"DERIO B FEM",max:16,coach:"Ibai Mateos",photo:asset("entrenadores/IbaiMateos2.png"),zones:{1:"champion",2:"playoff",15:"relegation",16:"relegation"}},
 {name:"Juvenil A",competition:"JUVENIL A",max:18,coach:"Peio Garcia",photo:asset("entrenadores/PeioGarcia2.png"),zones:{1:"champion",2:"promotion",16:"relegation",17:"relegation",18:"relegation"}},
 {name:"Juvenil B",competition:"JUVENIL B",max:16,coach:"Mikel Tara",photo:asset("entrenadores/MikelTara.png"),zones:{1:"champion",2:"playoff",14:"relegation",15:"relegation",16:"relegation"}},
 {name:"Cadete B",competition:"CADETE B",max:15,coach:"Gaizka Garcia",photo:asset("entrenadores/GaizkaGarcia.png"),zones:{1:"champion",2:"playoff",14:"relegation",15:"relegation"}}
];
const teams=teamData.map(t=>t.name);
const weeklyTeams=teams;
const coaches=teamData.map(team=>team.coach);
const delegates=["Gabri Alzueta","Mikel Elejalde","Omar El Kabouri","Aner Taranilla","Koldo Corral","Asel Ibañez","Galder Carreras"];
const assistantCoaches=["Julen de Miguel","David Perez","Galder Ferreiro","Eneko Sanchez"];
const assistantCoachTeam:Record<string,string>={"Julen de Miguel":"Derio A","David Perez":"Derio B","Galder Ferreiro":"Fem A","Eneko Sanchez":"Fem B"};
// Production sync: 2026-10-01
type LiveMatch={home_score:number,away_score:number,status:string,started_at?:string|null,scheduled_at?:string|null};
type Season={positions:Record<string,string>,highest:string,lowest:string,firstCoach:string,coachCards:string,assistantCoachExpulsions:string,assistantCoachCards:string,firstDelegate:string,delegateCards:string};
type LiveCard={id:string,round:number,team:string,person:string,card_type:"yellow"|"red",created_at:string};
type StaffCardUnassigned={team:string,person:string,card_type:"yellow"|"red",quantity:number};
type StaffCardsSummary={team:string,person:string,yellow:number,red:number};
function summarizeStaffCards(cards:LiveCard[],unassigned:StaffCardUnassigned[]):StaffCardsSummary[]{
 const map=new Map<string,StaffCardsSummary>();
 const add=(team:string,person:string,type:"yellow"|"red",count:number)=>{
  const key=team.trim().toLocaleLowerCase("es")+"|"+person.trim().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("es");
  const row=map.get(key)||{team:team.trim(),person:person.trim(),yellow:0,red:0};
  row[type]+=count;map.set(key,row);
 };
 // These historic totals are explicitly not tied to a match until its jornada is confirmed.
 for(const item of unassigned){if(Number.isInteger(item.quantity)&&item.quantity>0)add(item.team,item.person,item.card_type,item.quantity)}
 for(const card of cards)add(card.team,card.person,card.card_type,1);
 return [...map.values()].sort((a,b)=>b.red-a.red||b.yellow-a.yellow||a.person.localeCompare(b.person,"es"));
}
function StaffCardIcon({type}:{type:"yellow"|"red"}){
 return <svg className={"qdCardSymbol qdCardSymbol-"+type} aria-hidden="true" viewBox="0 0 18 25" width="18" height="25" fill="none">
  <rect x="2" y="1.5" width="14" height="22" rx="2.5" fill="currentColor" stroke="currentColor" strokeWidth="1"/>
  <path d="M4.5 4H13" stroke="#fff" strokeOpacity=".35" strokeWidth="1.5" strokeLinecap="round"/>
 </svg>;
}

const empty:Season={positions:{},highest:"",lowest:"",firstCoach:"",coachCards:"",assistantCoachExpulsions:"",assistantCoachCards:"",firstDelegate:"",delegateCards:""};

export default function Home(){return <ManagedFixtures><HomeContent/></ManagedFixtures>}
function HomeContent(){
 const quizFixtures=useFixtures();
 const activeRound=useActiveRound();
 const [name,setName]=useState(""); const [hydrated,setHydrated]=useState(false); const [headerProfilePic,setHeaderProfilePic]=useState(""); const [showSplash,setShowSplash]=useState(true); const [splashMinElapsed,setSplashMinElapsed]=useState(false); const [splashCap,setSplashCap]=useState(false); const [warmReady,setWarmReady]=useState(false); const [imagesReady,setImagesReady]=useState(false); const [assetsReady,setAssetsReady]=useState(false); const [email,setEmail]=useState(""); const [profileStatus,setProfileStatus]=useState(""); const [password,setPassword]=useState(""); const [username,setUsername]=useState(""); const [recovering,setRecovering]=useState(false); const [recoveryPassword,setRecoveryPassword]=useState(""); const [register,setRegister]=useState(false); const [authSubmitting,setAuthSubmitting]=useState(false); const [profileImage,setProfileImage]=useState<File|null>(null); const [rankingDestination,setRankingDestination]=useState<RankingDestination|null>(null); const [step,setStep]=useState<"name"|"season"|"surprise"|"home">("name");
 useEffect(()=>{document.body.classList.add("qd-mounted");return()=>document.body.classList.remove("qd-mounted")},[]);
 useEffect(()=>{
  // Only already-published fixtures are registered; never overwrite existing results.
  const signature=publishedFixtureSignature();
  try{if(localStorage.getItem("qd-fixture-sync-v1")===signature)return}catch{}
  void fetch("/api/rounds/sync",{method:"POST",cache:"no-store"})
   .then(async res=>{if(!res.ok)throw new Error("round_sync");try{localStorage.setItem("qd-fixture-sync-v1",signature)}catch{}})
   .catch(()=>{/* Retry on the next visit; do not interrupt navigation. */});
 },[]);

 // The intro is always played in full; meanwhile data and first-screen images load in the background.
 // Once it ends, the splash waits for them at most SPLASH_EXTRA_MS more (the loader bar shows then).
 useEffect(()=>{let off=false,cap=0;whenIntroDone().then(()=>{if(off)return;setSplashMinElapsed(true);cap=window.setTimeout(()=>setSplashCap(true),SPLASH_EXTRA_MS)});return()=>{off=true;window.clearTimeout(cap)}},[]);
 useEffect(()=>{const {data:{subscription}}=supabase.auth.onAuthStateChange((event)=>{if(event==="PASSWORD_RECOVERY"){setRecovering(true);setProfileStatus("")}});return()=>subscription.unsubscribe()},[]);
 useEffect(()=>{let disposed=false;
 const critical:string[]=[];
 const loadImage=(src:string,high=false)=>new Promise<void>(resolve=>{const im=new Image();if(high)im.fetchPriority="high";im.decoding="async";im.onload=()=>resolve();im.onerror=()=>resolve();im.src=src;if(im.complete)resolve()});
 Promise.race([Promise.all(critical.map(src=>loadImage(src,true))),new Promise<void>(resolve=>window.setTimeout(resolve,3500))]).then(()=>{if(!disposed){setAssetsReady(true);setImagesReady(true)}});
 const warm=["/api/assets/branding/LogoApp.png",asset("branding/LogoApp.png"),HOME_COVER];
 Promise.race([Promise.all(warm.map(src=>loadImage(src))),new Promise<void>(resolve=>window.setTimeout(resolve,4000))]).then(()=>{if(!disposed)setWarmReady(true)});
 const saved=localStorage.getItem("quiniderio-player");if(saved){try{const x=JSON.parse(saved);if(x.name){setName(x.name);setDinio(x.dinio||"");if(x.season&&typeof x.season==="object"){const ls=normalizeCoachPredictions(x.season);setSeason({...empty,...ls,positions:ls.positions&&typeof ls.positions==="object"?ls.positions:{}})}setStep(x.completed?"home":(x.onboardingStep==="surprise"?"surprise":"season"))}}catch{}}
 try{const raw=localStorage.getItem("quiniderio-picks");if(raw)setPicks(JSON.parse(raw));const rounds=localStorage.getItem("quiniderio-saved-rounds");if(rounds)setSavedRounds(JSON.parse(rounds))}catch{}
 setHydrated(true);
 let hasCached=false;try{const cached=JSON.parse(localStorage.getItem("quiniderio-federation-cache")||"{}");if(Array.isArray(cached.teams)){setFedGames(cached.teams);hasCached=true}}catch{}
 if(hasCached)setDataLoading(false);
 const controller=new AbortController();const timeout=window.setTimeout(()=>controller.abort(),5000);
 fetch("/api/federation",{signal:controller.signal,cache:"default"}).then(r=>{if(!r.ok)throw new Error("federation");return r.json()}).then(d=>{const next=d.teams||[];setFedGames(next);try{localStorage.setItem("quiniderio-federation-cache",JSON.stringify({teams:next,at:Date.now()}))}catch{}setOffline(false)}).catch(()=>setOffline(true)).finally(()=>{window.clearTimeout(timeout);setDataLoading(false)});
 return()=>{disposed=true;controller.abort();window.clearTimeout(timeout)};
},[]);
 const [season,setSeason]=useState<Season>(empty); const [assistantPrompt,setAssistantPrompt]=useState(false); const [fedGames,setFedGames]=useState<Array<{name:string,opponent?:string,status?:string,date?:string,time?:string,venue?:string,isHome?:boolean,federationRound?:number}>>([]); const [dataLoading,setDataLoading]=useState(true); const [offline,setOffline]=useState(false); const [surprise,setSurprise]=useState<"intro"|"vote">("intro"); const [dinio,setDinio]=useState(""); const [toast,setToast]=useState(""); const [submitToast,setSubmitToast]=useState<"Enviado!"|"Actualizado!"|"">(""); const [updateSuccessSequence,setUpdateSuccessSequence]=useState(0); const updateSuccessTimer=useRef<number|null>(null); const {tab,navigateTab,dashboardRef,entryKey}=useTabNavigation(); const [picks,setPicks]=useState<Record<string,string>>({}); const [liveMatches,setLiveMatches]=useState<Record<string,LiveMatch>>({}); const [liveCards,setLiveCards]=useState<LiveCard[]>([]); const [cardUnassigned,setCardUnassigned]=useState<StaffCardUnassigned[]>([]); const [totalPot,setTotalPot]=useState(0); const [quizRound,setQuizRound]=useState(3);
 const quizRoundManual=useRef(false);
 useEffect(()=>{
  const choose=()=>{if(!quizRoundManual.current)setQuizRound(activeRound)};
  choose();
  const id=window.setInterval(choose,30000);
  return()=>window.clearInterval(id);
 },[activeRound]);
 const [savedRounds,setSavedRounds]=useState<Record<number,boolean>>({}); const [refreshVersion,setRefreshVersion]=useState(0);
 useEffect(()=>{if(tab!=="clasificacion")setRankingDestination(null)},[tab]);
 useEffect(()=>{if(!imagesReady||!hydrated||!splashMinElapsed)return;if(!splashCap&&(dataLoading||!warmReady))return;document.body.classList.add("qd-entering");releaseSplash();setShowSplash(false);const t=window.setTimeout(()=>document.body.classList.remove("qd-entering"),650);return()=>window.clearTimeout(t)},[imagesReady,hydrated,splashMinElapsed,splashCap,dataLoading,warmReady]);
 const refreshData=useCallback(async():Promise<boolean>=>{
  setDataLoading(true);
  const controller=new AbortController();
  const timeout=window.setTimeout(()=>controller.abort(),12000);
  try{
   const response=await fetch("/api/federation",{cache:"reload",signal:controller.signal});
   if(!response.ok)throw new Error("refresh");
   const payload=await response.json();
   if(!Array.isArray(payload.teams))throw new Error("invalid_data");
   setFedGames(payload.teams);
   try{localStorage.setItem("quiniderio-federation-cache",JSON.stringify({teams:payload.teams,at:Date.now()}))}catch{}
   setOffline(false);
   // Reload Supabase-backed match/card data and remount the active view.
   // User picks live in HomeContent state and are never reset.
   setRefreshVersion(version=>version+1);
   return true;
  }catch{
   setOffline(true);
   return false;
  }finally{
   window.clearTimeout(timeout);
   setDataLoading(false);
  }
 },[]);
 // Native browser scrolling and pull-to-refresh avoid rerendering during touch gestures.

 const complete=useMemo(()=>teams.every(t=>season.positions[t])&&season.highest&&season.lowest&&season.firstCoach&&season.coachCards&&season.assistantCoachExpulsions&&season.assistantCoachCards&&season.firstDelegate&&season.delegateCards,[season]);
 const select=(key:keyof Season,value:string)=>setSeason(s=>{const next={...s,[key]:value};const saved=localStorage.getItem("quiniderio-player");if(saved){try{const x=JSON.parse(saved);localStorage.setItem("quiniderio-player",JSON.stringify({...x,season:next,onboardingStep:"season"}))}catch{}}return next;});
 useEffect(()=>{if(!hydrated)return;try{localStorage.setItem("quiniderio-picks",JSON.stringify(picks))}catch{}},[picks,hydrated]);
 useEffect(()=>{if(!hydrated)return;void (async()=>{const user=await currentSessionUser();if(!user)return;let previous:any={};try{previous=JSON.parse(localStorage.getItem("quiniderio-player")||"{}")}catch{}const [{data:profile},{data:publicProfile}]=await Promise.all([supabase.from("quini_profiles").select("username,season,dinio,completed").eq("user_id",user.id).maybeSingle(),supabase.from("quini_public_profiles").select("has_profile_pic").eq("user_id",user.id).maybeSingle()]);if(profile){const s=normalizeCoachPredictions(profile.season||empty);const localPic=typeof previous.profilePic==="string"?previous.profilePic.trim():"";const reusableLocalPic=localPic&&!localPic.startsWith("data:")?localPic:"";const resolvedPic=reusableLocalPic||(publicProfile?.has_profile_pic?publicAvatar(user.id):"");setHeaderProfilePic(resolvedPic);setName(profile.username||user.email?.split("@")[0]||"Jugador");setSeason({...empty,...s,positions:s.positions||{}});setDinio(profile.dinio||"");setAssistantPrompt(!!profile.completed&&(!s.assistantCoachExpulsions||!s.assistantCoachCards));localStorage.setItem("quiniderio-player",JSON.stringify({...previous,name:profile.username,email:user.email,completed:profile.completed,season:s,userId:user.id,onboardingStep:profile.completed?"home":"season",profilePic:resolvedPic}));setStep(profile.completed?"home":"season")}const {data:rows}=await supabase.from("quini_picks").select("round,team,pick").eq("user_id",user.id);if(rows?.length){const remote:Record<string,string>={};const rounds:Record<number,boolean>={};for(const row of rows){remote[`${row.round}:${row.team}`]=row.pick;rounds[row.round]=true}setPicks(remote);setSavedRounds(rounds)}})()},[hydrated]);
 useEffect(()=>{if(!hydrated)return;try{localStorage.setItem("quiniderio-saved-rounds",JSON.stringify(savedRounds))}catch{}},[savedRounds,hydrated]);
 useEffect(()=>{if(!hydrated)return;let active=true;let lastCheck=0;const checkAssistantPredictions=async(force=false)=>{const now=Date.now();if(!force&&now-lastCheck<5*60*1000)return;lastCheck=now;const {data:{session}}=await supabase.auth.getSession();const user=session?.user;if(!user)return;const {data:profile,error}=await supabase.from("quini_profiles").select("completed,season").eq("user_id",user.id).maybeSingle();if(error){console.error("assistant prediction check",error);return}if(!active||!profile?.completed)return;const s=(profile.season||{}) as Partial<Season>;const missing=!String(s.assistantCoachExpulsions||"").trim()||!String(s.assistantCoachCards||"").trim();setSeason(prev=>({...prev,...s,positions:s.positions||prev.positions}));setAssistantPrompt(missing)};void checkAssistantPredictions(true);const onFocus=()=>void checkAssistantPredictions();const onVisible=()=>{if(document.visibilityState==="visible")void checkAssistantPredictions()};window.addEventListener("focus",onFocus);document.addEventListener("visibilitychange",onVisible);return()=>{active=false;window.removeEventListener("focus",onFocus);document.removeEventListener("visibilitychange",onVisible)}},[hydrated]);
 useEffect(()=>{
  if(!hydrated||step!=="home")return;
  let active=true;
  const loadCards=async()=>{
   const [{data:cards,error:cardError},{data:unassigned,error:historicalError}]=await Promise.all([
    supabase.from("quini_match_cards").select("id,round,team,person,card_type,created_at").order("created_at",{ascending:true}),
    supabase.from("quini_staff_card_unassigned").select("team,person,card_type,quantity")
   ]);
   if(!active)return;
   if(!cardError)setLiveCards((cards||[]) as LiveCard[]);
   if(!historicalError)setCardUnassigned((unassigned||[]) as StaffCardUnassigned[]);
  };
  const loadMatches=async()=>{
   const {data}=await supabase.from("quini_live_matches").select("team,home_score,away_score,status,started_at,scheduled_at").eq("round",quizRound);
   if(!active||!data)return;
   const next:Record<string,LiveMatch>={};
   for(const m of data)next[m.team]=m;
   setLiveMatches(next);
  };
  void loadCards();void loadMatches();
  let refreshTimer:ReturnType<typeof setTimeout>|undefined;
  const scheduleCardsRefresh=()=>{
   if(refreshTimer)clearTimeout(refreshTimer);
   refreshTimer=setTimeout(()=>void loadCards(),350);
  };
  const visible=()=>{if(document.visibilityState==="visible")void loadCards()};
  document.addEventListener("visibilitychange",visible);
  const channel=supabase.channel("quini-live-matches-and-all-staff-cards-"+quizRound)
   .on("postgres_changes",{event:"*",schema:"public",table:"quini_live_matches"},payload=>{
    const row=(payload.new||payload.old) as {round?:number;team?:string;home_score?:number;away_score?:number;status?:string;started_at?:string|null;scheduled_at?:string|null};
    if(row.round!==undefined&&row.round!==quizRound)return;
    if(!row.team)return;
    if(payload.eventType==="DELETE"){
     setLiveMatches(prev=>{const next={...prev};delete next[row.team as string];return next});
     return;
    }
    setLiveMatches(prev=>({...prev,[row.team as string]:{home_score:Number(row.home_score??0),away_score:Number(row.away_score??0),status:String(row.status||"scheduled"),started_at:row.started_at??null,scheduled_at:row.scheduled_at??null}}));
   })
   .on("postgres_changes",{event:"*",schema:"public",table:"quini_match_cards"},scheduleCardsRefresh)
   .subscribe();
  return()=>{
   active=false;
   if(refreshTimer)clearTimeout(refreshTimer);
   document.removeEventListener("visibilitychange",visible);
   void supabase.removeChannel(channel);
  };
 },[quizRound,hydrated,step,refreshVersion]);
 useEffect(()=>{if(!hydrated||step!=="home")return;let active=true;let refreshTimer:number|undefined;const loadPot=async()=>{const {data}=await supabase.from("quini_pot_standings").select("pot_euros");if(active)setTotalPot((data||[]).reduce((sum:number,row:any)=>sum+Number(row.pot_euros||0),0))};const schedulePotRefresh=()=>{if(refreshTimer)window.clearTimeout(refreshTimer);refreshTimer=window.setTimeout(()=>void loadPot(),1200)};void loadPot();const channel=supabase.channel("pot-total-live").on("postgres_changes",{event:"*",schema:"public",table:"quini_live_matches"},schedulePotRefresh).subscribe();return()=>{active=false;if(refreshTimer)window.clearTimeout(refreshTimer);void supabase.removeChannel(channel)}},[hydrated,step,refreshVersion]);
 if(showSplash) return <AppSplash ready={assetsReady}/>;
 if(step==="name") return <main className="authScreen"><Brand/><section className="authWrap"><div className="authLogo"><img src={asset("branding/LogoApp.png")} alt="QuiniDerio"/><p>LA QUINIELA DEL CD DERIO</p></div><form className="authForm" onSubmit={async e=>{e.preventDefault();if(authSubmitting)return;setAuthSubmitting(true);setProfileStatus("");try{if(register){if(username.trim().length<3)return;const n=username.trim();const reg=await fetch("/api/register",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password,username:n})});const payload=await reg.json().catch(()=>({}));if(!reg.ok){setProfileStatus(payload.error||"No se ha podido crear la cuenta.");return}const {data,error}=await supabase.auth.signInWithPassword({email,password});if(error||!data.user){setProfileStatus("Cuenta creada. Inicia sesión para continuar.");setRegister(false);return}await supabase.from("quini_profiles").update({season,completed:false,updated_at:new Date().toISOString()}).eq("user_id",data.user.id);localStorage.setItem("quiniderio-player",JSON.stringify({name:n,email,completed:false,onboardingStep:"season",season,userId:data.user.id}));setName(n);setStep("season")}else if(email&&password){const {data,error}=await supabase.auth.signInWithPassword({email,password});if(error){setProfileStatus("Email o contraseña incorrectos");return}const [{data:profile},{data:publicProfile}]=await Promise.all([supabase.from("quini_profiles").select("username,season,dinio,completed").eq("user_id",data.user.id).maybeSingle(),supabase.from("quini_public_profiles").select("has_profile_pic").eq("user_id",data.user.id).maybeSingle()]);const n=profile?.username||data.user.user_metadata?.username||email.split("@")[0];const s=normalizeCoachPredictions(profile?.season||season);setName(n);setSeason(s);setDinio(profile?.dinio||"");const loginPic=publicProfile?.has_profile_pic?publicAvatar(data.user.id):"";setHeaderProfilePic(loginPic);localStorage.setItem("quiniderio-player",JSON.stringify({name:n,email:data.user.email,completed:!!profile?.completed,onboardingStep:profile?.completed?"home":"season",season:s,userId:data.user.id,profilePic:loginPic}));setStep(profile?.completed?"home":"season")}}finally{setAuthSubmitting(false)}}}><div className="authTabs"><button type="button" className={!register?"active":""} onClick={()=>setRegister(false)}>Iniciar sesión</button><button type="button" className={register?"active":""} onClick={()=>setRegister(true)}>Registrarme</button></div><h1>{register?"Crea tu cuenta":"Bienvenido"}</h1><p>{register?"Completa tu perfil para empezar a jugar.":"Accede a tu cuenta de QuiniDerio."}</p><label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="tu@email.com" autoComplete="email"/></label><label>Contraseña<input type="password" required minLength={6} value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••" autoComplete={register?"new-password":"current-password"}/></label>{register&&<><label>Nombre de usuario<input required minLength={3} value={username} onChange={e=>setUsername(e.target.value)} placeholder="Nombre que verán los demás"/></label><label className="profileUpload"><span>Imagen de perfil <small>Opcional</small></span><input type="file" accept="image/*" onChange={e=>setProfileImage(e.target.files?.[0]||null)}/><b>{profileImage?profileImage.name:"Elegir imagen"}</b></label></>}{!register&&<button type="button" className="later" onClick={async()=>{setProfileStatus("");if(!email.trim()){setProfileStatus("Escribe primero tu email.");return}const {error}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:"https://quiniderio.vercel.app/"});if(error){const msg=(error.message||"").toLowerCase();setProfileStatus(msg.includes("rate")||msg.includes("429")?"Has solicitado demasiados enlaces. Espera unos minutos y vuelve a intentarlo.":"No se ha podido enviar el enlace. Inténtalo de nuevo.")}else setProfileStatus("Te hemos enviado un enlace para cambiar tu contraseña.")}}>He olvidado mi contraseña</button>}<button className="authContinue">{register?"Crear cuenta y continuar":"Entrar"}</button>{profileStatus&&<small className="authStatus">{profileStatus}</small>}</form></section></main>;
 if(recovering)return <main className="gameScreen"><Brand/><section className="authWrap"><form className="authForm" onSubmit={async e=>{e.preventDefault();setProfileStatus("");if(recoveryPassword.length<6){setProfileStatus("La contraseña debe tener al menos 6 caracteres.");return}const {error}=await supabase.auth.updateUser({password:recoveryPassword});if(error){setProfileStatus("No se ha podido actualizar la contraseña.");return}setRecovering(false);setRecoveryPassword("");setProfileStatus("Contraseña actualizada. Ya puedes iniciar sesión.")}}><h1>Nueva contraseña</h1><p>Introduce la nueva contraseña para tu cuenta.</p><label>Nueva contraseña<input type="password" required minLength={6} value={recoveryPassword} onChange={e=>setRecoveryPassword(e.target.value)} autoComplete="new-password" placeholder="••••••••"/></label><button className="authContinue">Guardar nueva contraseña</button>{profileStatus&&<small className="authStatus">{profileStatus}</small>}</form></section></main>;
 if(step==="season") { const done=teams.filter(t=>season.positions[t]).length+[season.highest,season.lowest,season.firstCoach,season.coachCards,season.assistantCoachExpulsions,season.assistantCoachCards,season.firstDelegate,season.delegateCards].filter(Boolean).length; const total=14; return <main className="gameScreen seasonSetupScreen"><Brand/><div className="setupProgress"><div><span>PREDICCIONES DE TEMPORADA</span><b>{done}/{total}</b></div><div className="progressTrack"><i style={{width:`${Math.round(done/total*100)}%`}}/></div></div><div className="seasonHead"><p className="eyebrow">ANTES DE EMPEZAR</p><h1>Tus predicciones</h1><p>Estas elecciones son para toda la temporada. Cuando las confirmes no podrás modificarlas.</p></div><section className="season">
 <div className={`predictionIntro ${teams.every(t=>season.positions[t])?"completed":""}`}><span className="stepBadge">01</span><h2>¿Dónde acabará cada Derio?</h2><p>Elige una posición para cada equipo. <strong>+20 puntos</strong> por cada posición exacta.</p></div><div className="positionCards">{teamData.map(t=><article className={"positionCard "+(season.positions[t.name]?"selected":"")} key={t.name}><div className="coachPhoto"><img src={t.photo} alt={`Entrenador ${t.coach}`} /></div><div className="clubInfo"><small>{t.competition}</small><h3>{t.name}</h3><p>{t.coach}</p></div><div className="positionPicker"><span>POSICIÓN FINAL</span><div className="zoneLegend">
 {Object.values(t.zones).includes("champion")&&<><i className="champion"/>Campeón</>}
 {Object.values(t.zones).includes("promotion")&&<><i className="promotion"/>Ascenso</>}
 {Object.values(t.zones).includes("playoff")&&<><i className="playoff"/>Playoff</>}
 {Object.values(t.zones).includes("relegation")&&<><i className="relegation"/>Descenso</>}
</div><div className="rankGrid">{Array.from({length:t.max},(_,i)=>{const v=String(i+1);const zone=t.zones[i+1 as keyof typeof t.zones]||"";return <button type="button" aria-label={`${v}º de ${t.max}${zone?" · "+zone:""}`} aria-pressed={season.positions[t.name]===v} className={`${season.positions[t.name]===v?"active ":""}${zone}`} key={v} onClick={()=>setSeason(s=>{const next={...s,positions:{...s.positions,[t.name]:v}};const saved=localStorage.getItem("quiniderio-player");if(saved){try{const x=JSON.parse(saved);localStorage.setItem("quiniderio-player",JSON.stringify({...x,season:next,onboardingStep:"season"}))}catch{}}return next})}>{v}<sup>º</sup></button>})}</div></div></article>)}</div>
 <div className={`categoryLabel ${season.highest&&season.lowest?"completed":""}`}><span className="stepBadge">02</span><div><b>Comparativa Derio</b><small>¿Quién terminará más arriba y más abajo?</small></div></div><Choice title="Derio que queda más arriba" visual="up" points="+10" value={season.highest} options={teams} onChange={v=>select("highest",v)}/><Choice title="Derio que queda más abajo" visual="down" points="+10" value={season.lowest} options={teams} onChange={v=>select("lowest",v)}/>
 <div className={`categoryLabel ${season.firstCoach&&season.coachCards?"completed":""}`}><span className="stepBadge">03</span><div><b>Entrenadores</b></div></div><Choice title="Primer entrenador expulsado" visual="red" points="+15" value={season.firstCoach} options={coaches} onChange={v=>select("firstCoach",v)}/><Choice title="Entrenador con más tarjetas" visual="cards" points="+15" value={season.coachCards} options={coaches} onChange={v=>select("coachCards",v)}/><Choice title="Primer 2º entrenador expulsado" visual="red" points="+5" value={season.assistantCoachExpulsions} options={assistantCoaches} onChange={v=>select("assistantCoachExpulsions",v)}/><Choice title="Segundo entrenador con más tarjetas" visual="cards" points="+5" value={season.assistantCoachCards} options={assistantCoaches} onChange={v=>select("assistantCoachCards",v)}/>
 <div className={`categoryLabel ${season.firstDelegate&&season.delegateCards?"completed":""}`}><span className="stepBadge">04</span><div><b>Delegados</b><small>Las últimas predicciones antes de confirmar</small></div></div><Choice title="Primer delegado expulsado" visual="red" points="+15" value={season.firstDelegate} options={delegates} onChange={v=>select("firstDelegate",v)}/><Choice title="Delegado con más tarjetas" visual="cards" points="+15" value={season.delegateCards} options={delegates} onChange={v=>select("delegateCards",v)}/>
 </section><div className="confirmDock"><div><b>{complete?"Todo listo":"Completa tus elecciones"}</b><small>{complete?"Podrás revisar antes de entrar":`${14-done} pendientes`}</small></div><button className="submit" disabled={!complete} onClick={async()=>{const user=await currentSessionUser();if(user)await supabase.from("quini_profiles").update({season,updated_at:new Date().toISOString()}).eq("user_id",user.id);const saved=localStorage.getItem("quiniderio-player");if(saved){try{const x=JSON.parse(saved);localStorage.setItem("quiniderio-player",JSON.stringify({...x,season,onboardingStep:"surprise"}))}catch{}}setStep("surprise")}}>{complete?"Confirmar":"Continuar"}</button></div></main>; }
 if(step==="surprise") return <main><Brand/><div className="lockedBackdrop"><div className={"surprise "+(surprise==="vote"?"vote":"")}>{surprise==="intro"?<><div className="alertMark">!</div><p className="eyebrow">¡ESPERA!</p><h1>Falta la predicción<br/>más importante...</h1><button onClick={()=>setSurprise("vote")}>DIME</button></>:<><img className="dinioSupabase" src={asset("entrenadores/DinioDerio.jpeg")} alt="Dinio"/><p className="eyebrow">ÚLTIMA PREDICCIÓN</p><h2>¿Dimitirá Dinio esta temporada?</h2><strong className="extra">+5 puntos extra</strong><div className="yesno"><button className={dinio==="SI"?"active":""} onClick={()=>setDinio("SI")}>SÍ</button><button className={dinio==="NO"?"active":""} onClick={()=>setDinio("NO")}>NO</button></div><button className="confirm" disabled={!dinio} onClick={async()=>{const user=await currentSessionUser();if(user)await supabase.from("quini_profiles").update({season,dinio,completed:true,updated_at:new Date().toISOString()}).eq("user_id",user.id);localStorage.setItem("quiniderio-player",JSON.stringify({name,email,completed:true,dinio,season,userId:user?.id}));setStep("home")}}>Confirmar y entrar</button></>}</div></div></main>;
 return <main ref={dashboardRef} className="dashboard gameScreen"><PullToRefresh onRefresh={refreshData}/><Brand avatar={name[0]?.toUpperCase()} avatarUrl={headerProfilePic} name={name} onHome={()=>navigateTab("mas")}/>{assistantPrompt&&typeof document!=="undefined"&&createPortal(<div className="assistantPredictionOverlay"><section className="assistantPredictionModal"><p className="eyebrow">NUEVAS PREDICCIONES</p><h2>Completa tus pronósticos</h2><p>Hemos añadido dos predicciones de segundo entrenador. Son obligatorias y valen <b>5 puntos</b> cada una.</p><div className="assistantPredictionField"><small>PRIMER 2º ENTRENADOR EXPULSADO · +5</small><div>{assistantCoaches.map(x=><button type="button" className={season.assistantCoachExpulsions===x?"active":""} onClick={()=>select("assistantCoachExpulsions",x)} key={"exp-"+x}><b>{x}</b><small>{assistantCoachTeam[x]}</small></button>)}</div></div><div className="assistantPredictionField"><small>SEGUNDO ENTRENADOR CON MÁS TARJETAS · +5</small><div>{assistantCoaches.map(x=><button type="button" className={season.assistantCoachCards===x?"active":""} onClick={()=>select("assistantCoachCards",x)} key={"cards-"+x}><b>{x}</b><small>{assistantCoachTeam[x]}</small></button>)}</div></div><button type="button" className="assistantPredictionSave" disabled={!season.assistantCoachExpulsions||!season.assistantCoachCards} onClick={async()=>{const user=await currentSessionUser();if(!user)return;const next={...season};const {error}=await supabase.from("quini_profiles").update({season:next,updated_at:new Date().toISOString()}).eq("user_id",user.id);if(error){setToast("No se han podido guardar");return}try{const x=JSON.parse(localStorage.getItem("quiniderio-player")||"{}");localStorage.setItem("quiniderio-player",JSON.stringify({...x,season:next}))}catch{}setAssistantPrompt(false);setSubmitToast("Actualizado!");window.setTimeout(()=>setSubmitToast(""),1300)}}>Guardar y continuar</button></section></div>,document.body)}<CoachChangePopup/><FirstCoachExpulsionPopup/><IbarluWinsPopup active={tab==="quiniela"}/><PlenoJ8Popup/><AvatarZoom/><IkerExpulsionPopup/><DavidCardCorrectionPopup/><SuspendedResultPopup/><FarewellStoryPopup/><PushPrompt/><RoundRecap username={name}/><PredictionReminder/><ConnectionStatus/>{offline&&<div className="connectionBadge" role="status">Sin conexión · datos guardados</div>}{dataLoading&&fedGames.length===0&&<DataLoading/>}{toast&&<div className="gameToast">{toast}</div>}{submitToast&&tab==="quiniela"&&typeof document!=="undefined"?createPortal(<div className="qdSaveToast" key={updateSuccessSequence} role="status" aria-live="polite"><span className="qdSaveToastTick" aria-hidden="true"><svg viewBox="0 0 32 32" width="28" height="28" fill="none" stroke="#fff" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" focusable="false"><path d="m5 16 8 8L27 9"/></svg></span><strong>{submitToast==="Actualizado!"?"Actualizado":"Enviado"}</strong></div>,document.body):submitToast&&<div className="submitSuccessToast" role="status"><b>{submitToast}</b></div>}<div key={tab+"-"+refreshVersion} className={"qdTabEnter qdTab-"+tab}>{tab==="inicio"&&<HomeOverview onRanking={destination=>{setRankingDestination(destination);navigateTab("clasificacion")}} savedRounds={savedRounds} onOpenQuiniela={round=>{quizRoundManual.current=true;setQuizRound(round);navigateTab("quiniela")}} onTab={navigateTab} picks={picks} liveMatches={liveMatches} liveRound={quizRound} liveCards={liveCards} cardUnassigned={cardUnassigned} totalPot={totalPot}/>} {tab==="quiniela"&&<GameQuiniela picks={picks} setPicks={setPicks} liveMatches={liveMatches} round={quizRound} setRound={n=>{quizRoundManual.current=true;setQuizRound(n)}} saved={!!savedRounds[quizRound]} onSave={async()=>{
 try{
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user)throw new Error("session");
  const rows=weeklyTeams.filter(team=>quizFixtures[quizRound]?.[team]?.status!=="rest"&&picks[`${quizRound}:${team}`]).map(team=>({user_id:user.id,round:quizRound,team,pick:picks[`${quizRound}:${team}`]}));
  if(!rows.length)throw new Error("empty");
  const {error}=await supabase.from("quini_picks").upsert(rows,{onConflict:"user_id,round,team"});
  if(error)throw error;
  const wasSaved=!!savedRounds[quizRound];setSavedRounds(v=>({...v,[quizRound]:true}));setToast("");setSubmitToast(wasSaved?"Actualizado!":"Enviado!");successHaptic();setUpdateSuccessSequence(v=>v+1);if(updateSuccessTimer.current!==null)window.clearTimeout(updateSuccessTimer.current);updateSuccessTimer.current=window.setTimeout(()=>{setSubmitToast("");updateSuccessTimer.current=null},1800);
  void supabase.auth.getSession().then(({data:{session}})=>{if(!session?.access_token)return;return fetch("/api/push",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},body:JSON.stringify({action:"submitted",round:quizRound})})}).catch(()=>{});
 }catch{setSubmitToast("");setToast("No se pudo guardar. Revisa tu conexión y vuelve a intentarlo.");window.setTimeout(()=>setToast(""),5000)}
}}/>} {tab==="pronosticos"&&<MyPredictions key={entryKey} picks={picks} round={quizRound} dinio={dinio} season={season} onEdit={()=>navigateTab("quiniela")} onRequireLogin={()=>{setRegister(false);setStep("name")}}/>} {tab==="clasificacion"&&<Ranking key={entryKey} destination={rankingDestination}/>} {tab==="mas"&&<More name={name} dinio={dinio} season={season} onTab={navigateTab} onProfilePicChange={setHeaderProfilePic} onRequireLogin={()=>{setRegister(false);setStep("name")}}/>}</div><BottomNavigation tab={tab} onNavigate={next=>{setRankingDestination(null);navigateTab(next)}}/></main>
}
function HomeOverview({savedRounds,onOpenQuiniela,onTab,onRanking,picks,liveMatches,liveRound,liveCards,cardUnassigned,totalPot}:{savedRounds:Record<number,boolean>,onOpenQuiniela:(round:number)=>void,onTab:(tab:"inicio"|"quiniela"|"pronosticos"|"clasificacion"|"mas")=>void,picks:Record<string,string>,liveMatches:Record<string,LiveMatch>,liveRound:number,liveCards:LiveCard[],cardUnassigned:StaffCardUnassigned[],totalPot:number,onRanking:(destination:RankingDestination)=>void}){
 const motionRoot=useRef<HTMLDivElement>(null);useScrollReveal(motionRoot);
 const quizFixtures=useFixtures();
 const staffCards=useMemo(()=>summarizeStaffCards(liveCards,cardUnassigned),[liveCards,cardUnassigned]);
 const currentRound=useActiveRound();
 const [homeRound,setHomeRound]=useState(currentRound);
 const homeRoundManual=useRef(false);
 useEffect(()=>{if(!homeRoundManual.current)setHomeRound(currentRound)},[currentRound]);
 const standings=homeRound===3?matchdayThreeStandings:homeRound===2?currentStandings:{"Derio A":"EVVVE","Beasain":"15º · 4 pts","Derio B":"EDDE","Escolapios":"3º · 6 pts","Derio Fem":"13º · 1 pto","Lakua":"10º · 3 pts","Juvenil A":"VDDV","Iturrigorri A":"8º · 3 pts"};
 const [homeLiveMatches,setHomeLiveMatches]=useState(liveMatches);
 const [liveNow,setLiveNow]=useState(()=>Date.now());
 useEffect(()=>{const id=window.setInterval(()=>setLiveNow(Date.now()),30000);return()=>window.clearInterval(id)},[]);
 const [homeRanking,setHomeRanking]=useState<Array<{user_id:string,username:string,hits:number}>>([]);
 const [homeUserId,setHomeUserId]=useState("");
 useEffect(()=>{if(homeRound===liveRound){setHomeLiveMatches(liveMatches);return}let active=true;void supabase.from("quini_live_matches").select("team,home_score,away_score,status,started_at,scheduled_at").eq("round",homeRound).then(({data})=>{if(!active)return;const next:Record<string,LiveMatch>={};for(const m of data||[])next[m.team]={home_score:Number(m.home_score||0),away_score:Number(m.away_score||0),status:String(m.status||"scheduled"),started_at:m.started_at??null,scheduled_at:m.scheduled_at??null};setHomeLiveMatches(next)});return()=>{active=false}},[homeRound,liveRound,liveMatches]);
 useEffect(()=>{let active=true;let timer:number|undefined;const load=async()=>{const [{data:b},{data:{user}}]=await Promise.all([supabase.from("quini_standings").select("user_id,username,hits").order("hits",{ascending:false}),supabase.auth.getUser()]);if(!active)return;setHomeRanking(((b||[]) as any[]).sort((x,y)=>Number(y.hits)-Number(x.hits)||String(x.username).localeCompare(String(y.username),"es")));setHomeUserId(user?.id||"")};const refresh=()=>{if(timer)window.clearTimeout(timer);timer=window.setTimeout(()=>void load(),500)};void load();const channel=supabase.channel("home-ranking-live").on("postgres_changes",{event:"*",schema:"public",table:"quini_live_matches"},refresh).on("postgres_changes",{event:"*",schema:"public",table:"quini_picks"},refresh).subscribe();return()=>{active=false;if(timer)window.clearTimeout(timer);void supabase.removeChannel(channel)}},[]);
 const leader=homeRanking[0];
 const myRankIndex=homeRanking.findIndex(r=>r.user_id===homeUserId);
 const myRank=myRankIndex>=0?homeRanking[myRankIndex]:null;

 const fixtureTs=(g:{date?:string,time?:string})=>{if(!g.date)return Number.MAX_SAFE_INTEGER;const [d,m,y]=g.date.split("/").map(Number);const [h=23,min=59]=(g.time||"23:59").split(":").map(Number);return new Date(y,m-1,d,h,min).getTime()};
 const homeGames=weeklyTeams.map(team=>({name:team,...(quizFixtures[homeRound]?.[team]||{})})).sort((a,b)=>fixtureTs(a)-fixtureTs(b));
 const weekendBoundaryIndex=saturdaySundayBoundary(homeGames);
 const now=Date.now();
 const playable=homeGames.filter(g=>g.status!=="rest");
 const firstKickoff=playable.length?Math.min(...playable.map(fixtureTs)):Number.MAX_SAFE_INTEGER;
 const liveCount=playable.filter(g=>homeLiveMatches[g.name]?.status==="live").length;
 const finalCount=playable.filter(g=>["final","finished"].includes(homeLiveMatches[g.name]?.status)).length;
 const suspendedCount=playable.filter(g=>homeLiveMatches[g.name]?.status==="suspended").length;
 const resolvedCount=finalCount+suspendedCount;
 const started=now>=firstKickoff||liveCount>0||resolvedCount>0;
 const finished=playable.length>0&&resolvedCount===playable.length&&liveCount===0;
 const provisionalHits=playable.reduce((n,g)=>{const db=homeLiveMatches[g.name];if(!db||!["live","final","finished"].includes(db.status))return n;const actual=Number(db.home_score)===Number(db.away_score)?"X":Number(db.home_score)>Number(db.away_score)?"1":"2";return n+(picks[homeRound+":"+g.name]===actual?1:0)},0);
 const pendingCount=Math.max(0,playable.length-liveCount-resolvedCount);
 const [roundNoticeOpen,setRoundNoticeOpen]=useState(false); const [roundNoticeLeaving,setRoundNoticeLeaving]=useState(false);
 useEffect(()=>{if(homeRound!==1||!finished||!suspendedCount)return;try{if(localStorage.getItem("qd-round1-pending-result-v1")!=="seen")setRoundNoticeOpen(true)}catch{setRoundNoticeOpen(true)}},[homeRound,finished,suspendedCount]);
 usePageScrollLock(roundNoticeOpen);

 return <div ref={motionRoot} className="qdHome">
  {roundNoticeOpen&&typeof document!=="undefined"&&createPortal(<div className={"roundPendingOverlay "+(roundNoticeLeaving?"isLeaving":"")} role="dialog" aria-modal="true" aria-labelledby="roundPendingTitle"><section className="roundPendingModal"><button type="button" aria-label="Cerrar" onClick={()=>{setRoundNoticeLeaving(true);setTimeout(()=>{setRoundNoticeOpen(false);setRoundNoticeLeaving(false);try{localStorage.setItem("qd-round1-pending-result-v1","seen")}catch{}window.dispatchEvent(new CustomEvent("quiniderio-suspended-popup-closed"))},260)}}>×</button><small>JORNADA 1 · FINALIZADA</small><h2 id="roundPendingTitle">Resultado pendiente</h2><p>La Jornada 1 se da por finalizada, pero queda pendiente el partido suspendido por la lluvia.</p><div className="roundPendingFixture"><div><img src={asset("Escudos/IbaiondoNerbioi.png")} alt="Ibaiondo Nerbioi A"/><b>Ibaiondo Nerbioi A</b></div><span>SUSPENDIDO</span><div><ClubCrest src="/api/assets/Escudos/cd_derio.png" name="Derio Fem B"/><b>Derio Fem B</b></div></div><p>Cuando se dispute, actualizaremos automáticamente el resultado, la puntuación y la clasificación de la Jornada 1.</p><button type="button" className="roundPendingClose" onClick={()=>{setRoundNoticeLeaving(true);setTimeout(()=>{setRoundNoticeOpen(false);setRoundNoticeLeaving(false);try{localStorage.setItem("qd-round1-pending-result-v1","seen")}catch{}window.dispatchEvent(new CustomEvent("quiniderio-suspended-popup-closed"))},260)}}>Entendido</button></section></div>,document.body)}
  <aside className="qdSide">
   <div className="qdSideTitle">MENÚ</div>
   <button className="active" onClick={()=>onTab("inicio")}><HomeIcon/>Inicio</button>
   <button onClick={()=>onTab("quiniela")}><TargetIcon/>Quiniela</button>
   <button onClick={()=>onTab("pronosticos")}><UsersIcon/>Mis pronósticos</button>
   <button onClick={()=>onTab("clasificacion")}><StandingsIcon/>Clasificación</button>
   <button onClick={()=>onTab("mas")}><AccountIcon/>Mi cuenta</button>
   <div className="qdSeason"><small>TEMPORADA</small><b>2026/27</b></div>
  </aside>
  <div className="qdHomeMain">
   <HomeSummary round={currentRound} stage={(()=>{
    if(liveRound!==currentRound)return "open";
    const current=weeklyTeams.map(team=>quizFixtures[currentRound]?.[team]).filter(game=>game&&game.status!=="rest");
    const rows=Object.values(liveMatches);
    const resolved=rows.filter(row=>["finished","final"].includes(row.status)).length;
    const allFinished=current.length>0&&resolved===current.length;
    if(allFinished)return "finished";
    const kickoff=current.map(game=>fixtureTs(game||{})).reduce((a,b)=>Math.min(a,b),Number.MAX_SAFE_INTEGER);
    return rows.some(row=>["live","finished","final","suspended"].includes(row.status))||Date.now()>=kickoff?"live":"open";
   })()} submitted={!!savedRounds[currentRound]} totalPot={totalPot} leader={leader} myRank={myRank} position={myRankIndex>=0?myRankIndex+1:null} onQuiniela={()=>onOpenQuiniela(currentRound)} onRanking={onRanking}/>

   <section className="qdRound">
    <div className="qdRoundHead"><div><h2>Partidos de la jornada</h2></div><span className="qdMatchdayPill">Jornada {homeRound}</span></div>
    <div className="qdRoundTabs">{[...new Set(Object.keys(quizFixtures).map(Number))].filter(Number.isFinite).sort((a,b)=>a-b).map(n=><button type="button" aria-pressed={n===homeRound} disabled={n>currentRound} className={(n===homeRound?"active ":"")+(n>currentRound?"locked":"")} onClick={()=>{if(n<=currentRound){homeRoundManual.current=true;setHomeRound(n)}}} key={n}>J{n}</button>)}</div>
    <div className="qdFixtureList">{homeGames.map((game,index)=>{const rival=game.opponent||"Por confirmar";const isHome=game.isHome!==false;const label=game.teamLabel||game.name;const home=isHome?label:rival;const away=isHome?rival:label;const db=homeLiveMatches[game.name];const matchState=db?.status==="suspended"?"SUSPENDIDO":db&&["final","finished"].includes(db.status)?"FINALIZADO":db?.status==="live"?"EN JUEGO":"PENDIENTE";return game.status==="rest"?<div className="qdFixture qdRest" key={game.name}><div className="qdClub home"><b>{game.name}</b><ClubCrest src={derioCrestFor(homeRound)} name={game.name}/></div><div className="qdKick"><small>Jornada {homeRound}</small><strong>Descanso</strong></div><div className="qdClub qdRestLabel"><b>Sin partido</b></div></div>:<div className={"qdFixture "+(matchState==="EN JUEGO"?"isLive":matchState==="FINALIZADO"?"isFinished":matchState==="SUSPENDIDO"?"isSuspended":"")+(index===weekendBoundaryIndex?" qdWeekendBoundaryStart":"")+(index===weekendBoundaryIndex-1?" qdWeekendBoundaryEnd":"")} key={game.name}><div className="qdClub home"><span className="qdClubName"><b>{home}</b>{(()=>{const value=standing(isHome?game.derioPosition:game.opponentPosition,isHome?game.derioPoints:game.opponentPoints,standings[home]);return value&&!/^[EVD\s]+$/i.test(value.trim())?<small>{value}</small>:null})()}<FormDots team={home} round={homeRound} value={isHome?game.derioForm:game.opponentForm}/></span><ClubCrest src={game.isHome===false?rivalCrestFor(homeRound,game.name,game.crest):derioCrestFor(homeRound)} name={home} normalized/></div><div className="qdKick">{matchState==="EN JUEGO"?<LiveTag team={game.name} match={db} now={liveNow} compact/>:<small className={"qdMatchState "+(matchState==="FINALIZADO"?"finished":matchState==="SUSPENDIDO"?"suspended":"")}>{matchState==="PENDIENTE"?(game.date||"Fecha pendiente"):matchState}</small>}<strong>{db&&matchState!=="PENDIENTE"?db.home_score+" - "+db.away_score:game.time||"—"}</strong></div><div className="qdClub"><ClubCrest src={game.isHome===false?derioCrestFor(homeRound):rivalCrestFor(homeRound,game.name,game.crest)} name={away} normalized/><span className="qdClubName"><b>{away}</b>{(()=>{const value=standing(!isHome?game.derioPosition:game.opponentPosition,!isHome?game.derioPoints:game.opponentPoints,standings[away]);return value&&!/^[EVD\s]+$/i.test(value.trim())?<small>{value}</small>:null})()}<FormDots team={away} round={homeRound} value={!isHome?game.derioForm:game.opponentForm}/></span></div></div>})}</div>
   </section>
   {staffCards.length>0&&<section className="qdCardsTable" aria-label="Tarjetas del cuerpo técnico">
    <div className="qdCardsHead"><h2>Tarjetas</h2></div>
    <div className="qdCardsRows"><div className="qdCardsHeaderRow"><span>Nombre</span><span>Equipo</span><span>Tarjetas</span></div>
     {staffCards.map(person=><div className="qdCardsRow" key={person.team+"|"+person.person}>
      <b>{person.person}</b><span className="qdCardTeam">{person.team}</span>
      <div className="qdCardCounts">
       {person.yellow>0&&<span className="qdCardCount" aria-label={person.yellow+" tarjetas amarillas"}><StaffCardIcon type="yellow"/><strong><AnimatedNumber value={person.yellow} prefix="x"/></strong></span>}
       {person.red>0&&<span className="qdCardCount" aria-label={person.red+" tarjetas rojas"}><StaffCardIcon type="red"/><strong><AnimatedNumber value={person.red} prefix="x"/></strong></span>}
      </div>
     </div>)}
    </div>
   </section>}
  </div>
 </div>
}
function Brand({avatar,avatarUrl,name,onHome}:{avatar?:string,avatarUrl?:string,name?:string,onHome?:()=>void}){return <header className="brandBar glassHeader"><div className="brandMark"><img src="/api/assets/branding/LogoApp.png" alt="QuiniDerio"/><div><b className="logo"><span className="qd-quini">QUINI</span><span className="qd-de">DE</span><span className="qd-rio">RIO</span></b><small>LA QUINIELA DEL CD DERIO</small></div></div>{avatar&&<button type="button" className="avatar userChip" onClick={onHome} aria-label="Abrir Mi cuenta"><span>{avatarUrl?<img src={avatarUrl} alt="" className="headerAvatarImg"/>:avatar}</span>{name&&<b title={name}>{name}</b>}</button>}</header>}
function Choice({title,points,value,options,onChange,visual}:{title:string,points:string,value:string,options:string[],onChange:(v:string)=>void,visual?:"up"|"down"|"red"|"cards"}){return <section className={`choice visualChoice ${visual||""}`}><span className="choiceHead"><span className="choiceTitle">{visual&&<i className={`choiceVisual ${visual}`} aria-hidden="true">{visual==="up"?"↑":visual==="down"?"↓":visual==="red"?"":<><u></u><u></u></>}</i>}<b>{title}</b></span><em>{points}</em></span><div className="optionCards">{options.map(o=><button type="button" aria-pressed={value===o} className={value===o?"active":""} onClick={()=>onChange(o)} key={o}><i>{o.split(" ").map(x=>x[0]).slice(0,2).join("")}</i><strong>{o}</strong></button>)}</div></section>}


// Confirmed directly from the club's federation screenshots; unknown times stay unknown.
const rivalCrests:Record<string,string>={
 "Derio A":asset("Escudos/BEASAIN.png"),
 "Derio Fem":asset("Escudos/Lakua.png"),
 "Derio Fem B":asset("Escudos/IbaiondoNerbioi.png"),
 "Derio B":asset("Escudos/Escolapios.png"),
 "Juvenil A":asset("Escudos/Iturrigorri.png"),
 "Juvenil B":asset("Escudos/SD%20LEIOA.png")
}
function rivalCrestFor(round:number,team:string,crest?:string){return crest||(round<=3?rivalCrests[team]:undefined)}
/** Red blinking dot with the estimated minute ("23'", "Descanso", "90+'"). */
function LiveTag({team,match,now,compact=false}:{team:string,match?:LiveMatch,now:number,compact?:boolean}){
 const clock=liveClock(team,match?.started_at,match?.scheduled_at,now);
 const text=clock?(compact?clock.label:clock.phase==="break"?"Descanso":"En juego · "+clock.label):"En juego";
 return <b className={"qdLiveTag"+(clock?.phase==="break"?" is-break":"")+(compact?" is-compact":"")} aria-label={clock?(clock.phase==="break"?"Descanso":"En juego, minuto "+clock.label.replace("'","")):"En juego"}><i aria-hidden="true"/>{text}</b>;
}
/** Places gained or lost since the previous jornada (general ranking only). */
function RankingMove({value}:{value:number}){if(!value)return null;const n=Math.abs(value);return <small className={"rankingMove "+(value>0?"up":"down")}><span aria-hidden="true">{value>0?"▲":"▼"}{n}</span><span className="qdSrOnly">{(value>0?"sube ":"baja ")+n+(n===1?" puesto":" puestos")}</span></small>}
function FormDots({team,round=2,value}:{team:string,round?:number,value?:string}){const form=value??(round===3?matchdayThreeForm[team]:undefined)??currentForm[team];if(!form)return null;const words=[...form].map(r=>r==="V"?"victoria":r==="D"?"derrota":"empate").join(", ");return <span className="teamFormDots" role="img" aria-label={`Últimos resultados: ${words}`}>{[...form].map((r,i)=><i key={i} className={r==="V"?"win":r==="D"?"loss":"draw"}/>)}</span>}
/** League position and points are separate in Tu quiniela only. */
function QuinielaStanding({position,points,fallback}:{position?:number|null,points?:number|null,fallback?:string}){
 const summary=standing(position,points,fallback);
 if(!summary||/^[EVD\s]+$/i.test(summary.trim()))return null;
 const place=summary.match(/(\d+)\s*\.?\s*[º°]/)?.[1];
 const score=summary.match(/(-?\d+)\s*pts?/i)?.[1];
 if(place===undefined&&score===undefined)return null;
 return <span className="qdStandingPills" role="group" aria-label="Posición y puntos en liga">
  {place!==undefined&&<span className="qdStandingPill qdStandingPillRank" aria-label={"Posición "+place}>{place}º</span>}
  {score!==undefined&&<span className="qdStandingPill qdStandingPillPoints" aria-label={score+" puntos"}>{score} pts</span>}
 </span>;
}
/** Never infer a confirmed live game only from a scheduled kickoff. */
function quinielaMatchStatus(status:string|undefined,kickoff:number|null,now:number){
 if(status==="suspended")return "suspended" as const;
 if(status==="live")return "live" as const;
 if(status==="final"||status==="finished")return "finished" as const;
 if(kickoff!==null&&now>=kickoff)return "pending-result" as const;
 return "scheduled" as const;
}
function GameQuiniela({picks,setPicks,liveMatches,round,setRound,saved,onSave}:{picks:Record<string,string>,liveMatches:Record<string,LiveMatch>,setPicks:(value:Record<string,string>|((prev:Record<string,string>)=>Record<string,string>))=>void,round:number,setRound:(round:number)=>void,saved:boolean,onSave:()=>Promise<void>}){
 const quizFixtures=useFixtures();
 const standingsForRound=round===3?matchdayThreeStandings:currentStandings;
 const [saving,setSaving]=useState(false); const [clock,setClock]=useState(()=>Date.now()); useEffect(()=>{const id=window.setInterval(()=>setClock(Date.now()),30000);return()=>window.clearInterval(id)},[]); const fixtureOrder=(g:{date?:string,time?:string,status?:string})=>{if(g.status==="rest")return Number.MAX_SAFE_INTEGER;if(!g.date)return Number.MAX_SAFE_INTEGER-1;const [d,m,y]=g.date.split("/").map(Number);const [h=23,min=59]=(g.time||"23:59").split(":").map(Number);return new Date(y,m-1,d,h,min).getTime()}; const games=weeklyTeams.map(team=>({name:team,...(quizFixtures[round]?.[team]||{})})).map(game=>game.name==="Cadete B"&&round===1?{...game,status:"rest",opponent:undefined,date:undefined,time:undefined,venue:undefined}:game).sort((a,b)=>fixtureOrder(a)-fixtureOrder(b));
 const playableGames=games.filter(game=>game.status!=="rest");
 const done=playableGames.filter(game=>picks[`${round}:${game.name}`]).length;
 const pending=playableGames.filter(game=>!game.opponent).length;
 const parseKickoff=(date?:string,time?:string)=>{if(!date||!time)return null;const [d,m,y]=date.split("/").map(Number);const [h,min]=time.split(":").map(Number);if(!d||!m||!y||Number.isNaN(h)||Number.isNaN(min))return null;return new Date(y,m-1,d,h,min).getTime()};
 const kickoffs=playableGames.map(g=>parseKickoff(g.date,g.time)).filter((v):v is number=>v!==null);
 const firstKickoff=kickoffs.length?Math.min(...kickoffs):null;
 const roundClosed=firstKickoff!==null&&Date.now()>=firstKickoff;
 // In play from the first kickoff until every fixture is finished or suspended.
 const roundInPlay=roundClosed&&playableGames.some(g=>!["finished","final","suspended"].includes(String(liveMatches[g.name]?.status||"")));
 return <section className="tabPage">
  <div className="pageTop compactTop"><h1>Tu quiniela</h1><p>Toca 1, X o 2 en cada partido.</p></div>
  <div className="qdQuinielaRoundRow"><h2 className="qdQuinielaRoundHeading">Jornada {round}</h2>{roundInPlay&&<span className="qdRoundLiveBadge" role="status"><i aria-hidden="true"/>Jornada en juego</span>}</div>
  <div className="matchStack">{games.map((game,i)=>{
   const {name:team,date="",time="",venue="",federationRound,competition}=game;
   const rival=game.opponent||"Rival por confirmar";
   const isHome=game.isHome!==false;
   const teamLabel=game.teamLabel||team;const home=isHome?teamLabel:rival,away=isHome?rival:teamLabel;
   const label=competition==="Amistoso"?"AMISTOSO":federationRound?`${competition||"Liga"} · Jornada ${federationRound}`:`JORNADA DE LIGA PENDIENTE`;
   const pickKey=`${round}:${team}`;const currentPick=picks[pickKey];
   const match=liveMatches[game.name],kickoff=parseKickoff(date,time),status=quinielaMatchStatus(match?.status,kickoff,clock);
   const statusText=status==="live"?"En juego":status==="finished"?"Finalizado":status==="suspended"?"Suspendido":"";
   if(game.status==="rest")return <article className="matchCard restCard" key={team}><div className="matchMeta"><span>{team.toUpperCase()} · JORNADA {round}</span><em>Descanso</em></div><div className="restTeam"><ClubCrest src={derioCrestFor(round)} name={team}/><div><b>CD Derio {team}</b></div></div><div className="restNotice">Esta jornada no disputa partido</div></article>;
   return <article className={"matchCard qdStadiumMatch "+(currentPick?"picked":"")} key={team}>
    <div className="fixtureInfo"><span>{date?`${date} · ${time||"Hora por confirmar"}`:competition==="Amistoso"?"Este fin de semana · Hora por confirmar":"Fecha por confirmar"}</span><span>{venue||"Lugar por confirmar"}</span></div>
    <div className="versus"><div><ClubCrest src={isHome?derioCrestFor(round):rivalCrestFor(round,team,game.crest)} name={home} normalized/><b>{home}</b><QuinielaStanding position={isHome?game.derioPosition:game.opponentPosition} points={isHome?game.derioPoints:game.opponentPoints} fallback={standingsForRound[home]}/><FormDots team={home} round={round} value={isHome?game.derioForm:game.opponentForm}/></div><strong>VS</strong><div><ClubCrest src={isHome?rivalCrestFor(round,team,game.crest):derioCrestFor(round)} name={away} normalized/><b>{away}</b><QuinielaStanding position={!isHome?game.derioPosition:game.opponentPosition} points={!isHome?game.derioPoints:game.opponentPoints} fallback={standingsForRound[away]}/><FormDots team={away} round={round} value={!isHome?game.derioForm:game.opponentForm}/></div></div>
    {(status==="live"||status==="finished")&&<div className={"liveMatchStrip "+(status==="live"?"live":"final")}>{status==="live"?<LiveTag team={team} match={match} now={clock}/>:<b>FINAL</b>}<strong>{match&&Number.isFinite(match.home_score)&&Number.isFinite(match.away_score)?match.home_score+" - "+match.away_score:"—"}</strong></div>}<div className="qdPickPanel"><div className="qdPickPanelHeading"><span className="pickHint">ELIGE TU PRONÓSTICO</span>{statusText&&<span className={"qdFixtureStatus qdFixtureStatus-"+status} aria-label={"Estado del partido: "+statusText}><i aria-hidden="true"/>{statusText}</span>}</div>
    <div className="oneXtwo">{["1","X","2"].map(x=><button disabled={roundClosed||!game.opponent||saving} aria-label={`${x}: ${x==="1"?`gana ${home}`:x==="X"?"empate":`gana ${away}`}`} aria-pressed={currentPick===x} className={currentPick===x?"active pick"+x:"pick"+x} onClick={()=>{if(currentPick!==x)tapHaptic();setPicks(v=>({...v,[pickKey]:x}))}} key={x}><b>{x}</b><small>{x==="1"?"LOCAL":x==="X"?"EMPATE":"VISITANTE"}</small></button>)}</div></div>
   </article>
  })}</div>
  <div className="roundDock"><div className="roundDockStatus"><b>{roundClosed?"Jornada cerrada":done===playableGames.length?"Pronóstico completo":done+"/"+playableGames.length+" elegidos"}</b><small>{roundClosed?"El primer partido ya ha comenzado":pending?`Pendientes ${pending} rivales por confirmar`:done===playableGames.length?"Puedes revisar tus elecciones antes de enviarlas":"Completa todos los partidos"}</small></div><button className="savePrediction" disabled={done<playableGames.length||playableGames.length===0||roundClosed||pending>0||saving} onClick={async()=>{if(saving)return;setSaving(true);try{await onSave()}finally{setSaving(false)}}}><RunLight id="qdRunLightSave"/><span>{saving?"Guardando…":saved?"Actualizar pronóstico":"Confirmar pronóstico"}</span></button></div>
 </section>
}
const outcomeClass=(o:SeasonOutcome)=>o?" is-"+o:"";
function OutcomeBadge({outcome}:{outcome:SeasonOutcome}){return outcome?<em className={"seasonOutcome "+outcome} title="Los puntos se suman al acabar la temporada">{outcome==="hit"?"✓ Acierto":"✗ Fallo"}</em>:null}
function DinioImage(){const [failed,setFailed]=useState(false);return failed?<div className="dinioFallback" role="img" aria-label="Imagen de Dinio pendiente"><img src="/api/assets/Escudos/cd_derio.png" alt=""/><strong>DINIO</strong></div>:<img src="/dinio.png" alt="Dinio y CD Derio" onError={()=>setFailed(true)}/>;}
function QuiniCover(){return <section className="quiniCover uploadedCover mobileCover" aria-label="QuiniDerio"><img src={HOME_COVER} alt="QuiniDerio · CD Derio"/></section>}
function CoachesPanel(){return <section className="coachesPanel"><div className="coachesIntro"><ClubCrest src="/api/assets/Escudos/cd_derio.png" name="CD Derio"/><div><p className="eyebrow">CD DERIO</p><h2>El equipo</h2><small>Entrenadores de la temporada</small></div></div><div className="coachGrid">{teamData.map(t=><article key={t.name}><div className="coachAvatar"><img src={t.photo} alt={`Entrenador ${t.coach}`} /></div><b>{t.coach}</b><small>{t.name}</small></article>)}</div></section>}
function ClubCrest({src,name,normalized=false}:{src?:string,name:string,normalized?:boolean}){const iturrigorri=/iturrigorri/i.test(name)||/Iturrigorri\.png/i.test(src||"");const normalizedSrc=normalized&&src?.startsWith("/api/assets/Escudos/")?src+(src.includes("?")?"&":"?")+"normalize=1&rev=20261013a":src;return normalizedSrc?<span className={"crestBox "+(iturrigorri?"crestIturrigorri":"")+(normalized?" crestNormalized":"")}><img src={normalizedSrc} alt={`Escudo de ${name}`} loading="eager" decoding="async"/></span>:<i aria-hidden="true">?</i>}
/** Last loaded rivals' predictions per round, kept while the app is open. */
const predictionsCache=new Map<string,{seasons:Array<{user_id:string,username:string,season:Season,dinio:string,profile_pic:string}>,picks:Array<{user_id:string,team:string,pick:string}>,results:Array<{team:string,home_score:number|null,away_score:number|null,status:string}>}>();
function MyPredictions({picks,round,dinio,season,onEdit,onRequireLogin}:{picks:Record<string,string>,round:number,dinio:string,season:Season,onEdit:()=>void,onRequireLogin:()=>void}){
 const quizFixtures=useFixtures();
 const activeRound=useActiveRound(); const roundLive=useRoundInPlay(activeRound);
 const [roundScope,selectRoundScope]=useRoundScope(activeRound);
 const selectedScope=roundScope==="all"?"season":roundScope;
 const motionRoot=useRef<HTMLElement>(null);useScrollReveal(motionRoot);
 const enabledRounds=new Set(Object.entries(quizFixtures)
  .filter(([number,games])=>Number(number)<=activeRound&&Object.values(games).some(game=>game.status!=="rest"&&!!game.opponent))
  .map(([number])=>Number(number)));
 enabledRounds.add(activeRound);
 const availableRounds=Array.from({length:Math.max(18,activeRound+8,...enabledRounds)},(_,i)=>i+1);
 const selectedRound=typeof selectedScope==="number"&&enabledRounds.has(selectedScope)?selectedScope:activeRound;
 const cacheKey=selectedScope+":"+selectedRound;
 // Coming back to this tab shows the last data at once and refreshes it quietly.
 const [rivalSeasons,setRivalSeasons]=useState<Array<{user_id:string,username:string,season:Season,dinio:string,profile_pic:string}>>(()=>predictionsCache.get(cacheKey)?.seasons||[]);
 const [rivalPicks,setRivalPicks]=useState<Array<{user_id:string,team:string,pick:string}>>(()=>predictionsCache.get(cacheKey)?.picks||[]);
 const [rivalResults,setRivalResults]=useState<Array<{team:string,home_score:number|null,away_score:number|null,status:string}>>(()=>predictionsCache.get(cacheKey)?.results||[]);
 const [rivalsLoading,setRivalsLoading]=useState(()=>!predictionsCache.has(cacheKey));
 const [rivalsError,setRivalsError]=useState(false);
 const [sessionRequired,setSessionRequired]=useState(false);
 const [rivalsRefresh,setRivalsRefresh]=useState(0);

 useEffect(()=>{
  const controller=new AbortController();
  type Result={team:string;home_score:number|null;away_score:number|null;status:string};
  let revision=0,request=0,initialResultsReady=false;
  let watchRows:Result[]=[];
  const updates=new Map<string,{row:Result|null;revision:number}>();
  const merge=(rows:Result[],since:number)=>{
   const latest=new Map(rows.map(row=>[row.team,row]));
   for(const [team,update] of updates)if(update.revision>since){if(update.row)latest.set(team,update.row);else latest.delete(team)}
   return [...latest.values()];
  };
  const refreshResults=async()=>{
   if(selectedScope==="season"||controller.signal.aborted||document.visibilityState!=="visible")return;
   const since=revision,id=++request;
   const {data,error}=await supabase.from("quini_live_matches").select("team,home_score,away_score,status,started_at,scheduled_at").eq("round",selectedRound).abortSignal(controller.signal);
   if(!controller.signal.aborted&&!error&&id===request){watchRows=merge(data||[],since);setRivalResults(watchRows)}
  };
  const channel=selectedScope==="season"?null:supabase.channel("prediction-scores-"+selectedRound)
   .on("postgres_changes",{event:"*",schema:"public",table:"quini_live_matches",filter:"round=eq."+selectedRound},payload=>{
    if(controller.signal.aborted)return;
    const data=payload.eventType==="DELETE"?payload.old:payload.new;
    if(!data.team||data.round===undefined){void refreshResults();return}
    if(Number(data.round)!==selectedRound)return;
    const row:Result|null=payload.eventType==="DELETE"?null:{team:String(data.team),status:String(data.status),home_score:typeof data.home_score==="number"?data.home_score:null,away_score:typeof data.away_score==="number"?data.away_score:null};
    updates.set(String(data.team),{row,revision:++revision});
    setRivalResults(previous=>{const next=previous.filter(item=>item.team!==data.team);watchRows=row?[...next,row]:next;return watchRows});
   }).subscribe(status=>{if(status==="SUBSCRIBED"&&initialResultsReady)void refreshResults()});
  const resume=()=>void refreshResults();
  if(channel){window.addEventListener("focus",resume);window.addEventListener("online",resume);document.addEventListener("visibilitychange",resume)}
  const poll=channel?window.setInterval(()=>{if(initialResultsReady&&navigator.onLine&&roundNeedsRefresh(quizFixtures[selectedRound]||{},watchRows))void refreshResults()},30000):null;
  const cached=predictionsCache.get(cacheKey);
  if(cached){setRivalSeasons(cached.seasons);setRivalPicks(cached.picks);setRivalResults(cached.results);setRivalsLoading(false);setRivalsError(false)}
  else{setRivalsLoading(true);setRivalsError(false);setRivalPicks([]);setRivalResults([])}
  void(async()=>{try{
   // La consulta de perfiles públicos no debe fallar porque haya caducado
   // la sesión local. Supabase RLS sigue protegiendo los pronósticos privados.
   const {data:{session},error:sessionError}=await supabase.auth.getSession();
   const user=session?.user;
   if(sessionError)console.warn("No se ha podido recuperar la sesión:",sessionError);
   if(!controller.signal.aborted)setSessionRequired(!user);
   const seasonMode=selectedScope==="season";
   const since=revision,id=++request;
   const [profiles,predictions,results]=await Promise.all([
    supabase.from("quini_public_profiles").select(seasonMode?"user_id,username,season,dinio,has_profile_pic":"user_id,username,has_profile_pic").order("username").abortSignal(controller.signal),
    !seasonMode?supabase.from("quini_picks").select("user_id,team,pick").eq("round",selectedRound).abortSignal(controller.signal):Promise.resolve({data:[],error:null}),
    !seasonMode?supabase.from("quini_live_matches").select("team,home_score,away_score,status,started_at,scheduled_at").eq("round",selectedRound).abortSignal(controller.signal):Promise.resolve({data:[],error:null})
   ]);
   if(controller.signal.aborted)return;
   if(profiles.error||predictions.error||results.error){console.error("Error consultando pronósticos",{profiles:profiles.error,predictions:predictions.error,results:results.error});throw new Error("load")}
   const seasons=((profiles.data||[]) as any[]).filter(x=>!user||x.user_id!==user.id).map(x=>({...x,profile_pic:x.has_profile_pic?publicAvatar(x.user_id):""}));
   const picks=(predictions.data||[]) as any;
   setRivalSeasons(seasons);setRivalPicks(picks);
   initialResultsReady=true;
   if(id===request){watchRows=merge((results.data||[]) as Result[],since);setRivalResults(watchRows)}
   predictionsCache.set(cacheKey,{seasons,picks,results:watchRows});
  }catch{if(!controller.signal.aborted)setRivalsError(true)}
  finally{if(!controller.signal.aborted)setRivalsLoading(false)}})();
  return()=>{controller.abort();if(poll!==null)window.clearInterval(poll);window.removeEventListener("focus",resume);window.removeEventListener("online",resume);document.removeEventListener("visibilitychange",resume);if(channel)void supabase.removeChannel(channel)};
 },[selectedScope,selectedRound,rivalsRefresh]);
 useEffect(()=>{const entry=predictionsCache.get(cacheKey);if(entry)entry.results=rivalResults},[rivalResults,cacheKey]);

 const playableTeams=teams.filter(team=>quizFixtures[selectedRound]?.[team]?.status!=="rest");
 const roundKickoffs=playableTeams.map(team=>{const game=quizFixtures[selectedRound]?.[team];if(!game?.date||!game?.time)return null;const [d,m,y]=game.date.split("/").map(Number);const [h,min]=game.time.split(":").map(Number);if(!d||!m||!y||Number.isNaN(h)||Number.isNaN(min))return null;return new Date(y,m-1,d,h,min).getTime()}).filter((v):v is number=>v!==null);
 const firstRoundKickoff=roundKickoffs.length?Math.min(...roundKickoffs):null;
 const hasStartedMatch=rivalResults.some(result=>["live","finished","final"].includes(result.status));
 const rivalsUnlocked=hasStartedMatch||(firstRoundKickoff!==null&&Date.now()>=firstRoundKickoff);
 const picksByPlayerTeam=useMemo(()=>new Map(rivalPicks.map(x=>[`${x.user_id}:${x.team}`,x.pick])),[rivalPicks]);
 const roundMatchTeams=[...playableTeams].sort((a,b)=>{
  const toTs=(team:string)=>{const game=quizFixtures[selectedRound]?.[team];if(!game?.date||!game?.time)return Number.MAX_SAFE_INTEGER;const [d,m,y]=game.date.split("/").map(Number),[h,min]=game.time.split(":").map(Number);return new Date(y,m-1,d,h,min).getTime()};
  return toTs(a)-toTs(b);
 });

 return <section ref={motionRoot} className={"tabPage predictionsPage unifiedPredictionsPage"+(selectedScope==="season"?"":" roundPredictionsMode")}>
  <div className="pageTop porraPageTop"><p className="eyebrow">TEMPORADA 2026/27</p><h1>Todos los Pronósticos</h1><p>Consulta tus predicciones y las de los demás participantes.</p></div>
  {sessionRequired&&<div role="status" className="predictionSessionNotice"><b>Sesión no disponible</b><p>Vuelve a iniciar sesión para consultar todos los pronósticos. Los datos públicos seguirán visibles.</p><button type="button" onClick={onRequireLogin}>Iniciar sesión</button></div>}
  <RoundRail value={roundScope} onChange={selectRoundScope} rounds={availableRounds} currentRound={activeRound} enabledRounds={enabledRounds} live={roundLive} initialLabel="Predicciones iniciales" label="Jornada de pronósticos"/>

  {selectedScope==="season"?<>
   <section className="predictionOwnerSection">
    <div className="predictionSectionTitle"><div><small>MI PRONÓSTICO</small><h2>Predicciones iniciales</h2></div></div>
    <div className="seasonStickerGrid">
     {teamData.map(t=><article className="seasonSticker teamSticker" key={t.name}><div className="stickerPhoto"><img src={t.photo} alt={t.coach}/><span>{t.name}</span></div><div className="stickerCopy"><small>POSICIÓN FINAL</small><strong>{season.positions[t.name]?<AnimatedNumber value={Number(season.positions[t.name])} suffix="º"/>:"—"}</strong><b>{t.coach}</b></div></article>)}
     <article className="seasonSticker miniSticker"><small>MÁS ARRIBA</small><strong>↑</strong><b>{season.highest||"—"}</b></article>
     <article className="seasonSticker miniSticker"><small>MÁS ABAJO</small><strong>↓</strong><b>{season.lowest||"—"}</b></article>
     <article className={"seasonSticker miniSticker coachSticker"+outcomeClass(seasonOutcome("firstCoach",currentCoachName(season.firstCoach)))}><small>PRIMER ENTRENADOR EXPULSADO</small><strong className="redCardMark"></strong><b>{currentCoachName(season.firstCoach)||"—"}</b><OutcomeBadge outcome={seasonOutcome("firstCoach",currentCoachName(season.firstCoach))}/></article>
     <article className="seasonSticker miniSticker coachSticker"><small>MÁS TARJETAS · ENTRENADOR</small><strong className="twoCardIcons" aria-hidden="true"><i></i><i></i></strong><b>{currentCoachName(season.coachCards)||"—"}</b></article>
     <article className={"seasonSticker miniSticker coachSticker"+outcomeClass(seasonOutcome("assistantCoachExpulsions",season.assistantCoachExpulsions))}><small>PRIMER 2º ENTRENADOR EXPULSADO</small><strong className="redCardMark"></strong><b>{season.assistantCoachExpulsions||"—"}</b><OutcomeBadge outcome={seasonOutcome("assistantCoachExpulsions",season.assistantCoachExpulsions)}/></article>
     <article className="seasonSticker miniSticker coachSticker"><small>MÁS TARJETAS · SEGUNDO ENTRENADOR</small><strong className="twoCardIcons" aria-hidden="true"><i></i><i></i></strong><b>{season.assistantCoachCards||"—"}</b></article>
     <article className={"seasonSticker miniSticker"+outcomeClass(seasonOutcome("firstDelegate",season.firstDelegate))}><small>PRIMER DELEGADO EXPULSADO</small><strong className="redCardMark"></strong><b>{season.firstDelegate||"—"}</b><OutcomeBadge outcome={seasonOutcome("firstDelegate",season.firstDelegate)}/></article>
     <article className="seasonSticker miniSticker"><small>MÁS TARJETAS · DELEGADO</small><strong className="cardsMark" aria-hidden="true"></strong><b>{season.delegateCards||"—"}</b></article>
     <article className={"seasonSticker dinioSticker"+outcomeClass(seasonOutcome("dinio",dinio))}><img src={asset("entrenadores/DinioDerio.jpeg")} alt="Dinio"/><div><small>EXTRA · TEMPORADA</small><b>¿Dimitirá Dinio?</b><strong>{dinio||"—"}</strong><OutcomeBadge outcome={seasonOutcome("dinio",dinio)}/></div></article>
    </div>
   </section>
   <section className="rivalsPanel rivalsTab unifiedRivalsSection">
    <div className="predictionSectionTitle"><div><small>PARTICIPANTES</small><h2>Pronósticos de temporada</h2></div></div>
    {rivalsLoading?<div className="predictionsSkeleton" role="status" aria-label="Cargando pronósticos">{Array.from({length:6},(_,i)=><div className="predictionsSkeletonRow" key={i}><i/><span><b/><small/></span><em/></div>)}</div>:rivalsError?<div role="alert" className="rivalsEmpty"><b>No se pudieron cargar los pronósticos</b><button type="button" onClick={()=>setRivalsRefresh(n=>n+1)}>Reintentar</button></div>:rivalSeasons.length?<div className="rivalFullPredictions">{rivalSeasons.map(x=><section className="rivalPredictionBlock" key={x.user_id}><div className="rivalPlayerBanner"><span className="rankingAvatar"><AvatarImage src={x.profile_pic} name={x.username}/></span><div><small>PARTICIPANTE</small><b>{x.username}</b></div></div><div className="seasonStickerGrid">{teamData.map(t=><article className="seasonSticker teamSticker" key={t.name}><div className="stickerPhoto"><img src={t.photo} alt={t.coach}/><span>{t.name}</span></div><div className="stickerCopy"><small>POSICIÓN FINAL</small><strong>{x.season?.positions?.[t.name]?<AnimatedNumber value={Number(x.season.positions[t.name])} suffix="º"/>:"—"}</strong><b>{t.coach}</b></div></article>)}<article className="seasonSticker miniSticker"><small>MÁS ARRIBA</small><strong>↑</strong><b>{x.season?.highest||"—"}</b></article><article className="seasonSticker miniSticker"><small>MÁS ABAJO</small><strong>↓</strong><b>{x.season?.lowest||"—"}</b></article><article className={"seasonSticker miniSticker coachSticker"+outcomeClass(seasonOutcome("firstCoach",currentCoachName(x.season?.firstCoach||"")))}><small>PRIMER ENTRENADOR EXPULSADO</small><strong className="redCardMark"></strong><b>{currentCoachName(x.season?.firstCoach||"")||"—"}</b><OutcomeBadge outcome={seasonOutcome("firstCoach",currentCoachName(x.season?.firstCoach||""))}/></article><article className="seasonSticker miniSticker coachSticker"><small>MÁS TARJETAS · ENTRENADOR</small><strong className="twoCardIcons" aria-hidden="true"><i></i><i></i></strong><b>{currentCoachName(x.season?.coachCards||"")||"—"}</b></article><article className={"seasonSticker miniSticker coachSticker"+outcomeClass(seasonOutcome("assistantCoachExpulsions",x.season?.assistantCoachExpulsions))}><small>PRIMER 2º ENTRENADOR EXPULSADO</small><strong className="redCardMark"></strong><b>{x.season?.assistantCoachExpulsions||"—"}</b><OutcomeBadge outcome={seasonOutcome("assistantCoachExpulsions",x.season?.assistantCoachExpulsions)}/></article><article className="seasonSticker miniSticker coachSticker"><small>MÁS TARJETAS · SEGUNDO ENTRENADOR</small><strong className="twoCardIcons" aria-hidden="true"><i></i><i></i></strong><b>{x.season?.assistantCoachCards||"—"}</b></article><article className={"seasonSticker miniSticker"+outcomeClass(seasonOutcome("firstDelegate",x.season?.firstDelegate))}><small>PRIMER DELEGADO EXPULSADO</small><strong className="redCardMark"></strong><b>{x.season?.firstDelegate||"—"}</b><OutcomeBadge outcome={seasonOutcome("firstDelegate",x.season?.firstDelegate)}/></article><article className="seasonSticker miniSticker"><small>MÁS TARJETAS · DELEGADO</small><strong className="cardsMark" aria-hidden="true"></strong><b>{x.season?.delegateCards||"—"}</b></article><article className={"seasonSticker dinioSticker"+outcomeClass(seasonOutcome("dinio",x.dinio))}><img src={asset("entrenadores/DinioDerio.jpeg")} alt="Dinio"/><div><small>EXTRA · TEMPORADA</small><b>¿Dimitirá Dinio?</b><strong>{x.dinio||"—"}</strong><OutcomeBadge outcome={seasonOutcome("dinio",x.dinio)}/></div></article></div></section>)}</div>:<div className="rivalsEmpty"><UsersIcon/><b>Aún no hay otros pronósticos publicados</b></div>}
   </section>
  </>:<section className="rivalsPanel rivalsTab matchRivalsPanel unifiedRoundPredictions">
   <div className="predictionSectionTitle"><div><small>JORNADA {selectedRound}</small><h2>Pronósticos</h2><p>Tu pronóstico y el de los demás participantes, partido a partido.</p></div></div>
   {rivalsLoading?<div className="predictionsSkeleton" role="status" aria-label="Cargando pronósticos">{Array.from({length:5},(_,i)=><div className="predictionsSkeletonRow" key={i}><i/><span><b/><small/></span><em/></div>)}</div>:rivalsError?<div role="alert" className="rivalsEmpty"><b>No se pudieron cargar los pronósticos</b><button type="button" onClick={()=>setRivalsRefresh(n=>n+1)}>Reintentar</button></div>:<div className="matchRivalsList">{roundMatchTeams.map(team=>{
    const game=quizFixtures[selectedRound]?.[team]||{};
    const opponent=game.opponent||"Rival por confirmar",isHome=game.isHome!==false;
    const teamLabel=game.teamLabel||team;const home=isHome?teamLabel:opponent,away=isHome?opponent:teamLabel;
    const result=rivalResults.find(r=>r.team===team);
    const winningPick=result&&["finished","final"].includes(result.status)&&typeof result.home_score==="number"&&typeof result.away_score==="number"?(result.home_score>result.away_score?"1":result.home_score<result.away_score?"2":"X"):null;
    const finished=winningPick!==null;
    const myPick=picks[`${selectedRound}:${team}`];
    const entries=rivalSeasons.map(player=>({player,pick:picksByPlayerTeam.get(`${player.user_id}:${team}`)})).filter(entry=>entry.pick);
    return <article className="matchRivalsCard" key={team}><header className="matchRivalsFixture"><div className="matchRivalsTeam matchRivalsTeamHome"><ClubCrest src={isHome?derioCrestFor(selectedRound):rivalCrestFor(selectedRound,team,game.crest)} name={home} normalized/><b className="matchRivalsTeamName">{home}</b></div><div className="matchRivalsCenter"><small className="matchRivalsDate">{game.date||"Fecha pendiente"} · {game.time||"Hora pendiente"}</small><MatchScore home={result?.home_score} away={result?.away_score} status={result?.status}/><small className="matchRivalsVenue">{game.venue||"Campo por confirmar"}</small></div><div className="matchRivalsTeam matchRivalsTeamAway"><ClubCrest src={isHome?rivalCrestFor(selectedRound,team,game.crest):derioCrestFor(selectedRound)} name={away} normalized/><b className="matchRivalsTeamName">{away}</b></div></header>{rivalsUnlocked&&hasStartedMatch&&!sessionRequired&&<VoteTrend key={selectedRound+":"+team} votes={rivalPicks.filter(row=>row.team===team).map(row=>row.pick)}/>} {!rivalsUnlocked?<p className="matchRivalsEmpty">Los pronósticos de los rivales estarán disponibles cuando comience la jornada.</p>:<ul className="matchRivalsPlayers">{myPick&&<li className="currentPlayerPick"><span className="rankingAvatar currentUserAvatar">TÚ</span><b>Mi pronóstico</b><strong className={"pickResult hasPick pick"+myPick+" "+(finished?"resultKnown ":"")+(winningPick===myPick?"predictionCorrect":"")}>{myPick}</strong></li>}{entries.map(({player,pick})=><li key={player.user_id}><span className="rankingAvatar"><AvatarImage src={player.profile_pic} name={player.username} lazy/></span><b>{player.username}</b><strong className={"pickResult hasPick pick"+pick+" "+(finished?"resultKnown ":"")+(winningPick===pick?"predictionCorrect":"")}>{pick}</strong></li>)}{!myPick&&!entries.length&&<li className="matchRivalsEmpty">Aún no hay pronósticos para este partido.</li>}</ul>}</article>
   })}</div>}
  </section>}
 </section>
}
/** Select the round whose Thursday 21:00 Europe/Madrid opening has passed. */
function madridMinuteKey(date:Date):number{
 const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Madrid",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(date);
 const value=(kind:string)=>Number(parts.find(part=>part.type===kind)?.value||0);
 return ((((value("year")*100+value("month"))*100+value("day"))*100+value("hour"))*100+value("minute"));
}
function quiniRoundOpeningKey(fixtures:Record<string,Partial<Fixture>>):number|null{
 const dates=Object.values(fixtures).filter(game=>game.status!=="rest"&&game.opponent&&game.date&&game.time).map(game=>{
  const [d,m,y]=String(game.date).split("/").map(Number);
  return d&&m&&y?Date.UTC(y,m-1,d):NaN;
 }).filter(Number.isFinite).sort((a,b)=>a-b);
 if(!dates.length)return null;
 const thursday=new Date(dates[0]);
 thursday.setUTCDate(thursday.getUTCDate()-(thursday.getUTCDay()+3)%7);
 return (((thursday.getUTCFullYear()*100+thursday.getUTCMonth()+1)*100+thursday.getUTCDate())*100+21)*100;
}
type RankingCache={board:Array<{user_id:string,username:string,hits:number}>,pot:Array<{user_id:string,username:string,pot_euros:number}>,profiles:Record<string,{username:string,profile_pic:string}>,finishedCounts:Record<number,number>,roundScores:Array<{user_id:string,round:number,hits:number,picks_count:number}>,roundMatchStatuses:Array<{round:number,status:string}>,roundMissing:Array<{user_id:string,round:number}>,availableRounds:number[],currentUserId:string};
/** Last loaded ranking, kept while the app is open so switching tabs never blinks a skeleton. */
let rankingCache:RankingCache|null=null;
function Ranking({destination}:{destination:RankingDestination|null}){
 const quizFixtures=useFixtures();
 const activeRound=useActiveRound(); const roundLive=useRoundInPlay(activeRound);
 const cache=rankingCache;
 const[board,setBoard]=useState<Array<{user_id:string,username:string,hits:number}>>(cache?.board||[]);
 const[pot,setPot]=useState<Array<{user_id:string,username:string,pot_euros:number}>>(cache?.pot||[]);
 const[profiles,setProfiles]=useState<Record<string,{username:string,profile_pic:string}>>(cache?.profiles||{});
 const[view,setView]=useState<"hits"|"pot">(destination==="pot"?"pot":"hits");
 // Until the round starts the tab opens General; once it starts (and until the next one is published) it opens that round. Links to "my position" or the pot open General.
 const roundStarted=useRoundStarted(activeRound);
 const[rankingScope,selectRankingScope]=useRoundScope(activeRound,destination?"all":undefined,roundStarted?activeRound:"all");
 const rankingRound=rankingScope==="all"?null:rankingScope;
 const motionRoot=useRef<HTMLElement>(null);useScrollReveal(motionRoot);
 const[currentUserId,setCurrentUserId]=useState(cache?.currentUserId||"");
 const ownRowRef=useRef<HTMLButtonElement|null>(null);
 const scrolledToSelf=useRef(false);
 const[finishedCounts,setFinishedCounts]=useState<Record<number,number>>(cache?.finishedCounts||{});
 const[roundScores,setRoundScores]=useState<Array<{user_id:string,round:number,hits:number,picks_count:number}>>(cache?.roundScores||[]);
 const[roundMatchStatuses,setRoundMatchStatuses]=useState<Array<{round:number,status:string}>>(cache?.roundMatchStatuses||[]);
 // Players who did not send a started round (they pay 3 € to the pot): shown as «No enviado» in that round's tables.
 const[roundMissing,setRoundMissing]=useState<Array<{user_id:string,round:number}>>(cache?.roundMissing||[]);
 const[availableRounds,setAvailableRounds]=useState<number[]>(cache?.availableRounds||[1,2,3]);
 const[selected,setSelected]=useState<any>(null);
 const visibleRankingRounds=Array.from({length:Math.max(18,activeRound+8,...availableRounds)},(_,i)=>i+1);
 const[detail,setDetail]=useState<Array<{round:number,team:string,pick:string,opponent:string,home_score:number,away_score:number,result:string}>>([]);
 const[potDetail,setPotDetail]=useState<Array<{round:number,amount:number,missed?:boolean}>>([]);
 const[detailLoading,setDetailLoading]=useState(false);
 usePageScrollLock(!!selected);
 useBackDismiss(!!selected,()=>setSelected(null));
 useEffect(()=>{if(!selected)return;const close=(event:KeyboardEvent)=>{if(event.key==="Escape")setSelected(null)};window.addEventListener("keydown",close);return()=>window.removeEventListener("keydown",close)},[selected]);
 const[rankingLoading,setRankingLoading]=useState(!cache);
 useEffect(()=>{void(async()=>{const [{data:b},{data:p},{data:ps},{data:rs},{data:lm},{data:miss}]=await Promise.all([
  supabase.from("quini_standings").select("user_id,username,hits").order("hits",{ascending:false}),
  supabase.from("quini_pot_standings").select("user_id,username,pot_euros").order("pot_euros",{ascending:false}),
  supabase.from("quini_public_profiles").select("user_id,username,has_profile_pic"),
  supabase.from("quini_round_scores").select("user_id,round,hits,picks_count"),
  supabase.from("quini_live_matches").select("round,status"),
  supabase.from("quini_round_missing").select("user_id,round")
 ]);const map:Record<string,{username:string,profile_pic:string}>={};for(const x of ps||[])map[x.user_id]={username:x.username,profile_pic:x.has_profile_pic?publicAvatar(x.user_id):""};try{const user=await currentSessionUser();if(user){setCurrentUserId(user.id);const local=JSON.parse(localStorage.getItem("quiniderio-player")||"{}");const localPic=typeof local.profilePic==="string"?local.profilePic.trim():"";if(localPic&&map[user.id])map[user.id].profile_pic=localPic}}catch{}setProfiles(map);const counts:Record<number,number>={};for(const m of lm||[]){const r=Number(m.round);if(m.status==="finished")counts[r]=(counts[r]||0)+1;}setFinishedCounts(counts);setRoundScores((rs||[]) as any);setRoundMatchStatuses((lm||[]) as Array<{round:number,status:string}>);setAvailableRounds([...new Set([...Object.entries(quizFixtures).filter(([,games])=>quiniRoundOpeningKey(games)!==null).map(([round])=>Number(round)),...(lm||[]).map((m:any)=>Number(m.round))])].sort((a,b)=>a-b));// Ties keep a stable order (by name), as in the per-jornada views.
const nextBoard=((b||[]) as any[]).sort((x,y)=>Number(y.hits)-Number(x.hits)||String(x.username).localeCompare(String(y.username),"es"));const nextPot=((p||[]) as any[]).sort((x,y)=>Number(y.pot_euros)-Number(x.pot_euros)||String(x.username).localeCompare(String(y.username),"es"));setBoard(nextBoard);setPot(nextPot);setRoundMissing(((miss||[]) as any[]).map(m=>({user_id:String(m.user_id),round:Number(m.round)})));setRankingLoading(false);
const nextRounds=[...new Set([...Object.entries(quizFixtures).filter(([,games])=>quiniRoundOpeningKey(games)!==null).map(([round])=>Number(round)),...(lm||[]).map((m:any)=>Number(m.round))])].sort((a,b)=>a-b);
let me="";try{me=(await currentSessionUser())?.id||""}catch{}
rankingCache={board:nextBoard,pot:nextPot,profiles:map,finishedCounts:counts,roundScores:(rs||[]) as any,roundMatchStatuses:(lm||[]) as any,roundMissing:(miss||[]) as any,availableRounds:nextRounds,currentUserId:me}})()},[]);
 useEffect(()=>{if(destination!=="self"||rankingLoading||!currentUserId||view!=="hits"||rankingRound!==null||scrolledToSelf.current)return;const frame=requestAnimationFrame(()=>{const row=ownRowRef.current;if(!row)return;scrolledToSelf.current=true;row.scrollIntoView({block:"center",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});row.focus({preventScroll:true})});return()=>cancelAnimationFrame(frame)},[destination,rankingLoading,currentUserId,view,rankingRound]);
 const openPlayer=async(row:any)=>{setSelected(row);setDetail([]);setPotDetail([]);setDetailLoading(true);if(view==="pot"){const{data:finishedMatches}=await supabase.from("quini_live_matches").select("round,team,status,started_at");const byRound=new Map<number,{total:number,done:number,started:boolean}>();for(const m of finishedMatches||[]){const r=Number(m.round);const x=byRound.get(r)||{total:0,done:0,started:false};x.total++;if(["live","finished","final","suspended"].includes(String(m.status))||m.started_at)x.started=true;if(["finished","final","suspended"].includes(String(m.status)))x.done++;byRound.set(r,x)}const rounds=[...byRound.entries()].filter(([,x])=>x.total>0&&x.done===x.total).map(([r])=>r).sort((a,b)=>a-b);const amounts:Array<{round:number,amount:number,missed?:boolean}>=[];for(const round of rounds){const {data:roundRows}=await supabase.from("quini_round_scores").select("user_id,hits,picks_count").eq("round",round);const rr=roundRows||[];const finishedCount=(await supabase.from("quini_live_matches").select("team",{count:"exact",head:true}).eq("round",round).eq("status","finished")).count||0;const sorted=[...new Set(rr.map((x:any)=>Number(x.hits)))].sort((a,b)=>a-b);const me=rr.find((x:any)=>x.user_id===row.user_id);let amount=0,missed=false;if(!me){const{count:pc}=await supabase.from("quini_picks").select("team",{count:"exact",head:true}).eq("round",round).eq("user_id",row.user_id);const{count:ex}=await supabase.from("quini_pot_exemptions").select("round",{count:"exact",head:true}).eq("round",round).eq("user_id",row.user_id);if(!pc&&!ex){amount=3;missed=true}}if(me){if(Number(me.hits)===finishedCount&&Number(me.hits)>0)amount=-3;else{const rank=sorted.indexOf(Number(me.hits))+1;amount=rank===1?2:rank===2?1:0}}amounts.push({round:Number(round),amount,missed})}
 // Una jornada ya empezada y sin terminar: solo se muestra la multa de 3 € si no se envió, porque se suma desde que empieza.
 for(const [round,x] of byRound.entries()){if(!x.started||(x.total>0&&x.done===x.total))continue;const{count:pc}=await supabase.from("quini_picks").select("team",{count:"exact",head:true}).eq("round",round).eq("user_id",row.user_id);const{count:ex}=await supabase.from("quini_pot_exemptions").select("round",{count:"exact",head:true}).eq("round",round).eq("user_id",row.user_id);if(!pc&&!ex)amounts.push({round:Number(round),amount:3,missed:true})}
 amounts.sort((a,b)=>a.round-b.round);setPotDetail(amounts)}setDetailLoading(false)};
 const roundPot=(round:number,userId:string)=>{const scores=roundScores.filter(s=>Number(s.round)===round);const mine=scores.find(s=>s.user_id===userId);if(!mine)return 0;const values=[...new Set(scores.map(s=>Number(s.hits)))].sort((a,b)=>a-b);const hits=Number(mine.hits);if(hits>0&&hits===(finishedCounts[round]||0))return -3;const rank=values.indexOf(hits)+1;return rank===1?2:rank===2?1:0};
 const missedRound=(round:number,userId:string)=>roundMissing.some(m=>m.round===round&&m.user_id===userId);
 const rows:any[]=view==="pot"?(rankingRound===null?pot:[...pot].map(row=>{const missing=missedRound(rankingRound,row.user_id);return{...row,missing,pot_euros:roundPot(rankingRound,row.user_id)+(missing?3:0)}}).sort((a,b)=>b.pot_euros-a.pot_euros||a.username.localeCompare(b.username,"es"))):rankingRound===null?board:[...board].map(row=>({...row,missing:missedRound(rankingRound,row.user_id),hits:roundScores.find(score=>score.user_id===row.user_id&&Number(score.round)===rankingRound)?.hits||0})).sort((a,b)=>Number(a.missing)-Number(b.missing)||b.hits-a.hits||a.username.localeCompare(b.username,"es"));
 const moves=view==="hits"&&rankingRound===null?rankingMoves(rows as any,roundScores as any):new Map<string,number>();
 // Bote (general and per jornada): whoever pays the most is red (ties included), the rest blue.
 const topPot=view==="pot"&&rows.length?Math.max(...rows.map((row:any)=>Number(row.pot_euros)||0)):0;
 const profileFor=(row:any)=>profiles[row.user_id]||Object.values(profiles).find(p=>p.username?.trim().toLowerCase()===String(row.username||"").trim().toLowerCase());
 const correct=detail.filter(x=>x.pick===x.result).length,total=detail.length,pct=total?Math.round(correct/total*100):0;
 const rounds=[...new Set(detail.map(x=>x.round))]; const avg=rounds.length?correct/rounds.length:0;
 return <section ref={motionRoot} className="tabPage"><div className="pageTop porraPageTop"><p className="eyebrow">CLASIFICACIÓN</p><h1>{view==="hits"?(rankingRound===null?"Clasificación general":`Clasificación · Jornada ${rankingRound}`):rankingRound===null?"Bote acumulado":`Bote · Jornada ${rankingRound}`}</h1><p>{view==="hits"?(rankingRound===null?"Aciertos acumulados durante la temporada.":`Aciertos correspondientes a la jornada ${rankingRound}.`):rankingRound===null?"Penalización acumulada de la temporada.":`Penalización correspondiente a la jornada ${rankingRound}.`}</p></div><div className="rankingTabs"><button className={view==="hits"?"active":""} onClick={()=>setView("hits")}>Aciertos</button><button className={view==="pot"?"active":""} onClick={()=>setView("pot")}>Bote acumulado</button></div><RoundRail value={rankingScope} onChange={selectRankingScope} rounds={visibleRankingRounds} currentRound={activeRound} enabledRounds={new Set([...availableRounds,activeRound])} live={roundLive} switcher initialLabel="General" label="Jornada de clasificación"/>{rows.length?<><div className="rankingHeader"><span>#</span><span>JUGADOR</span><span>{view==="hits"?"ACIERTOS":"BOTE"}</span></div><div className="rankingRows">{rows.map((row:any,i)=>{const profile=profileFor(row);const isSelf=destination==="self"&&view==="hits"&&rankingRound===null&&row.user_id===currentUserId;return <button type="button" ref={isSelf?ownRowRef:undefined} aria-current={isSelf?"true":undefined} className={"rankingRow rankingRowButton "+(view==="hits"&&i===0?"rankingLeader ":"")+(isSelf?"rankingSelf ":"")+(view==="hits"&&rankingRound===null?(i<Math.floor(rows.length/2)?"rankingUpper":i>=Math.ceil(rows.length/2)?"rankingLower":"rankingMiddle"):view==="pot"?(rankingRound!==null?(Number(row.pot_euros)>=2?"rankingPotFirst":Number(row.pot_euros)===1?"rankingPotSecond":"rankingPotRest"):(Number(row.pot_euros)===topPot&&topPot>0?"rankingPotFirst":"rankingPotRest")):"")} onClick={()=>void openPlayer(row)} key={row.user_id||row.username}><span className="qdStaticRank">{i+1}</span><b className="rankingPlayer"><span className="rankingAvatar"><AvatarImage src={profile?.profile_pic} name={row.username}/></span><span>{row.username}{isSelf&&<small className="rankingSelfBadge">Tú</small>}<RankingMove value={moves.get(row.user_id)||0}/></span></b><strong className={row.missing?"rankingMissingValue":undefined}>{row.missing&&<small className="rankingMissingTag">No enviado</small>}{!(row.missing&&view==="hits")&&<AnimatedNumber value={Number(view==="hits"?row.hits:row.pot_euros)} suffix={view==="pot"?" €":""}/>}</strong></button>})}</div></>:rankingLoading?<div className="rankingSkeleton" aria-label="Cargando clasificación">{Array.from({length:7},(_,i)=><div className="rankingSkeletonRow" key={i} style={{animationDelay:`${i*70}ms`}}><i/><span/><b/></div>)}</div>:null}
 {selected&&view==="hits"&&<PlayerRoundSheet player={{user_id:selected.user_id,username:selected.username,profile_pic:profileFor(selected)?.profile_pic}} initialRound={rankingRound??activeRound} rounds={availableRounds} maxRound={activeRound} fixtures={quizFixtures} performance={summarizePlayerPerformance(roundScores,roundMatchStatuses,selected.user_id)} onClose={()=>setSelected(null)}/>} 
 {selected&&view==="pot"&&typeof document!=="undefined"&&createPortal(<div className="playerStatsOverlay" onClick={()=>setSelected(null)}><section role="dialog" aria-modal="true" aria-label={"Estadísticas de "+selected.username} className="playerStatsModal" onClick={e=>e.stopPropagation()}><header><div className="playerStatsIdentity"><span className="playerStatsAvatar"><AvatarImage src={profileFor(selected)?.profile_pic} name={selected.username}/></span><h2>{selected.username}</h2></div><button type="button" aria-label="Cerrar estadísticas" onClick={()=>setSelected(null)}>×</button></header>{detailLoading?<div className="predictionsSkeleton compact" role="status" aria-label="Cargando estadísticas">{Array.from({length:4},(_,i)=><div className="predictionsSkeletonRow" key={i}><i/><span><b/><small/></span><em/></div>)}</div>:view==="pot"?<div className="playerPotDetail"><div className="playerMatchTitle"><div><span>BOTE ACUMULADO</span><b>Desglose por jornada</b></div></div>{potDetail.map(item=><article key={item.round}><b>J{item.round}</b><strong>{item.amount===0?"-":`${item.amount}€`}</strong>{item.missed&&<small className="potMissedRound">Jornada no realizada</small>}</article>)}</div>:<><div className="playerStatsSummary"><article><b>{correct}</b><small>ACIERTOS</small></article><article><b>{avg.toLocaleString("es-ES",{minimumFractionDigits:2,maximumFractionDigits:2})}</b><small>MEDIA / JORNADA</small></article><article><b>{pct}%</b><small>% DE ACIERTO</small></article></div><p className="playerStatsCalculated">Calculado sobre {total} pronósticos de {rounds.length} jornadas finalizadas.</p><div className="playerMatchList"><div className="playerMatchTitle"><div><span>PRONÓSTICOS</span><b>Desglose general</b></div><small>{total}</small></div>{detail.length?detail.map((x,i)=>{const hit=x.pick===x.result;const game=(quizFixtures[x.round]?.[x.team]||{}) as any;const home=game.isHome===false?x.opponent:x.team,away=game.isHome===false?x.team:x.opponent;return <article className={hit?"hit":""} key={x.round+"-"+x.team+"-"+i}><div><small>J{x.round}</small><b>{home} <em>{x.home_score}-{x.away_score}</em> {away}</b></div><span><small>PRONÓSTICO</small><strong>{x.pick}</strong></span></article>}):<div className="playerStatsEmpty">Todavía no hay partidos finalizados para calcular estadísticas.</div>}</div></>}</section></div>,document.body)}
 </section>
}
function ScoreRulesIcon(){return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/></svg>}
function PotRulesIcon(){return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 8h12l-1 11H7L6 8Z"/><path d="M9 8V5h6v3"/><path d="M9 13h6"/></svg>}
function ClassificationFormatIcon(){return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 19V12h4v7"/><path d="M10 19V8h4v11"/><path d="M15 19V4h4v15"/><path d="M3 19h18"/></svg>}
function More({name,dinio,season,onTab,onProfilePicChange,onRequireLogin}:{name:string,dinio:string,season:Season,onTab:(tab:"inicio"|"quiniela"|"pronosticos"|"clasificacion"|"mas")=>void,onProfilePicChange?:(pic:string)=>void,onRequireLogin:()=>void}){
 const [panel,setPanel]=useState<"season"|"extra"|"rules"|"potRules"|"classificationFormat"|"name"|"pending"|null>(null); const [pendingPlayers,setPendingPlayers]=useState<Array<{user_id:string,username:string,profile_pic:string,sent:number,total:number,push?:boolean}>>([]); const [pendingRound,setPendingRound]=useState(2); const [pendingLoading,setPendingLoading]=useState(false); const [reminderSending,setReminderSending]=useState<string>(""); const [reminderSent,setReminderSent]=useState<Record<string,boolean>>({});
 // Reminders only go to players with notifications on; the server reports what each push service accepted.
 const sendReminders=async(ids:string[],key:string)=>{if(reminderSending||!ids.length)return;setReminderSending(key);try{const {data:{session}}=await supabase.auth.getSession();if(!session)throw new Error("session");const res=await fetch("/api/admin/pending",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},body:JSON.stringify({playerIds:ids,round:pendingRound})});const json=await res.json().catch(()=>null);if(!res.ok)throw new Error("push");const ok=(json?.reports||[]).filter((r:any)=>r.status==="accepted").map((r:any)=>r.user_id as string);setReminderSent(v=>({...v,...Object.fromEntries(ok.map((id:string)=>[id,true]))}));if(ok.length<ids.length)setProfileStatus(ok.length?"Algunos recordatorios no se han podido entregar.":"No se ha podido enviar el recordatorio push.")}catch{setProfileStatus("No se ha podido enviar el recordatorio push.")}finally{setReminderSending("")}};
 const [theme,setTheme]=useState<"dark"|"light">("dark");
 const [pushEnabled,setPushEnabled]=useState(false); const [pushBusy,setPushBusy]=useState(false); const [pushStatus,setPushStatus]=useState(""); const [pushCode,setPushCode]=useState(""); const [pushTestBusy,setPushTestBusy]=useState(false); const pushBusyRef=useRef(false); const pushTestBusyRef=useRef(false); const [editName,setEditName]=useState(name); const [profilePic,setProfilePic]=useState(""); const [profileStatus,setProfileStatus]=useState(""); const [accountEmail,setAccountEmail]=useState(""); const [adminSessionActive,setAdminSessionActive]=useState(false); const [cropSrc,setCropSrc]=useState(""); const [cropZoom,setCropZoom]=useState(1); const [cropX,setCropX]=useState(0); const [cropY,setCropY]=useState(0); const [cropRatio,setCropRatio]=useState(1); const [cropDrag,setCropDrag]=useState<{x:number,y:number,ox:number,oy:number}|null>(null);
 useEffect(()=>{
    const t=(localStorage.getItem("quiniderio-theme") as "dark"|"light")||"dark";
    document.documentElement.dataset.nav="bottom";
    localStorage.removeItem("quiniderio-nav");
    setTheme(t);
    setPushEnabled(localStorage.getItem("quiniderio-notifications")==="true");
    const adminEmail="gabrialzueta@gmail.com";
    const adminUserId="12da0fa3-5168-400e-be73-530149e54a48";
    let cachedAdmin=false;
    try{
      const saved=JSON.parse(localStorage.getItem("quiniderio-player")||"{}");
      setProfilePic(saved.profilePic||"");
      cachedAdmin=String(saved.email||"").trim().toLowerCase()===adminEmail
        && saved.userId===adminUserId;
    }catch{}
    // La pantalla principal admite un perfil local aunque Auth caduque.
    // No ocultar los accesos del perfil admin por ese motivo: la API y /admin
    // siguen verificando el usuario autenticado antes de permitir acciones.
    if(cachedAdmin)setAccountEmail(adminEmail);
    let active=true;
    let check=0;
    const refreshAdmin=async()=>{
      const id=++check;
      try{
        const {data:{session}}=await supabase.auth.getSession();
        if(!active||id!==check)return;
        const sessionUser=session?.user;
        if(!sessionUser){
          setAccountEmail(cachedAdmin?adminEmail:"");
          setAdminSessionActive(false);
          return;
        }
        const isAdmin=sessionUser.id===adminUserId
          && sessionUser.email?.trim().toLowerCase()===adminEmail;
        setAccountEmail(isAdmin?adminEmail:"");
        setAdminSessionActive(isAdmin);
        // No quitar el acceso visible por un fallo temporal de red al validar.
        const {data:{user},error}=await supabase.auth.getUser();
        if(!active||id!==check||error||!user)return;
        const verified=user.id===adminUserId&&user.email?.trim().toLowerCase()===adminEmail;
        setAccountEmail(verified?adminEmail:"");
        setAdminSessionActive(verified);
      }catch{
        if(active&&id===check){
          setAccountEmail(cachedAdmin?adminEmail:"");
          setAdminSessionActive(false);
        }
      }
    };
    const onVisible=()=>{if(document.visibilityState==="visible")void refreshAdmin()};
    const onFocus=()=>void refreshAdmin();
    void refreshAdmin();
    const {data:listener}=supabase.auth.onAuthStateChange((event)=>{
      if(event==="SIGNED_OUT"){
        check++;
        cachedAdmin=false;
        setAccountEmail("");
        setAdminSessionActive(false);
        return;
      }
      window.setTimeout(()=>{if(active)void refreshAdmin()},0);
    });
    document.addEventListener("visibilitychange",onVisible);
    window.addEventListener("focus",onFocus);
    return()=>{
      active=false;
      listener.subscription.unsubscribe();
      document.removeEventListener("visibilitychange",onVisible);
      window.removeEventListener("focus",onFocus);
    };
  },[]);
 useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem("quiniderio-theme",theme)},[theme]);
 useEffect(()=>{
  let active=true;let timer:ReturnType<typeof setTimeout>|undefined;
  const sync=async()=>{const state=await getPushState();if(!active)return;if(state.verified){setPushEnabled(state.enabled);try{localStorage.setItem("quiniderio-notifications",String(state.enabled))}catch{}}};
  const visible=()=>{if(document.visibilityState==="visible")void sync()};
  const changed=(event:Event)=>{const enabled=(event as CustomEvent).detail;if(typeof enabled==="boolean")setPushEnabled(enabled);else void sync()};
  const {data:{subscription}}=supabase.auth.onAuthStateChange(()=>{if(timer)clearTimeout(timer);timer=setTimeout(()=>void sync(),0)});
  void sync();window.addEventListener("focus",visible);window.addEventListener("quiniderio-push-state",changed);document.addEventListener("visibilitychange",visible);
  return()=>{active=false;if(timer)clearTimeout(timer);subscription.unsubscribe();window.removeEventListener("focus",visible);window.removeEventListener("quiniderio-push-state",changed);document.removeEventListener("visibilitychange",visible)};
 },[]);
 usePageScrollLock(!!cropSrc);
 useBackDismiss(!!cropSrc,()=>setCropSrc(""));
 usePageScrollLock(!!panel);
 useBackDismiss(!!panel,()=>setPanel(null));
 useEffect(()=>{if(!panel)return;const close=(event:KeyboardEvent)=>{if(event.key==="Escape")setPanel(null)};window.addEventListener("keydown",close);return()=>window.removeEventListener("keydown",close)},[panel]);
 const toggleNotifications=async()=>{
  if(pushBusyRef.current||pushTestBusyRef.current)return;pushBusyRef.current=true;setPushBusy(true);setPushStatus("");setPushCode("");
  try{if(pushEnabled){await disablePush();setPushEnabled(false);setPushStatus("Notificaciones desactivadas")}else if(await enablePush()){setPushEnabled(true);setPushStatus("Notificaciones activadas")}else setPushStatus(pushErrorMessage("dismissed"))}
  catch(e){setPushStatus(pushErrorMessage(e));setPushCode(pushErrorCode(e))}finally{pushBusyRef.current=false;setPushBusy(false)}
 };
 const sendTestNotification=async()=>{
  if(!pushEnabled||pushBusyRef.current||pushTestBusyRef.current)return;
  pushTestBusyRef.current=true;setPushTestBusy(true);setPushStatus("");
  try{
   await testPush();
   setPushStatus("Prueba enviada. Comprueba si has recibido un aviso de QuiniDerio en este dispositivo.");
  }catch(error){
   setPushStatus(pushErrorMessage(error));
   const state=await getPushState();
   if(state.verified)setPushEnabled(state.enabled);
  }finally{pushTestBusyRef.current=false;setPushTestBusy(false)}
 };

 return <section className="tabPage profilePage porraAccount">
  <div className="accountTitle"><p className="eyebrow">TEMPORADA 2026/27</p><h1>Mi cuenta</h1><p>Gestiona tu perfil, apariencia y datos de tu cuenta.</p></div>
  <div className="accountProfileCard">
   <div className="accountIdentity"><div className="bigAvatar">{profilePic?<img src={profilePic} alt="Foto de perfil"/>:name[0]?.toUpperCase()}</div><div><h2>{name}</h2></div></div>
   <div className="profilePhotoActions"><label className="photoAction"><span className="cameraIcon" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z"/><circle cx="12" cy="13" r="3"/></svg></span>Cambiar foto<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const f=e.target.files?.[0];if(!f)return;if(f.size>5*1024*1024){setProfileStatus("La imagen supera 5 MB");e.currentTarget.value="";return}const reader=new FileReader();reader.onload=()=>{const src=String(reader.result||"");const im=new Image();im.onload=()=>{setCropRatio(im.width/im.height);setCropSrc(src);setCropZoom(1);setCropX(0);setCropY(0)};im.src=src};reader.readAsDataURL(f);e.currentTarget.value=""}}/></label><button type="button" className="removePhoto" disabled={!profilePic} onClick={async()=>{setProfilePic("");onProfilePicChange?.("");setProfileStatus("Foto eliminada");const user=await currentSessionUser();if(user)await supabase.from("quini_profiles").update({profile_pic:"",updated_at:new Date().toISOString()}).eq("user_id",user.id);try{const x=JSON.parse(localStorage.getItem("quiniderio-player")||"{}");localStorage.setItem("quiniderio-player",JSON.stringify({...x,profilePic:""}))}catch{}}}>Eliminar foto</button></div>
   <small className="photoHint">JPG, PNG o WebP · Máximo 5 MB {profileStatus&&<b>· {profileStatus}</b>}</small>{cropSrc&&typeof document!=="undefined"&&createPortal(<div className="avatarCropOverlay"><div className="avatarCropModal"><div className="avatarCropTop"><div><small>AJUSTAR FOTO</small><b>Foto de perfil</b></div><button type="button" onClick={()=>setCropSrc("")}>×</button></div><div className="avatarCropStage" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);setCropDrag({x:e.clientX,y:e.clientY,ox:cropX,oy:cropY})}} onPointerMove={e=>{if(cropDrag){const stage=e.currentTarget.clientWidth,circle=stage-20;const baseW=cropRatio>=1?stage*cropRatio:stage,baseH=cropRatio>=1?stage:stage/cropRatio;const maxX=Math.max(0,(baseW*cropZoom-circle)/2),maxY=Math.max(0,(baseH*cropZoom-circle)/2);setCropX(Math.max(-maxX,Math.min(maxX,cropDrag.ox+e.clientX-cropDrag.x)));setCropY(Math.max(-maxY,Math.min(maxY,cropDrag.oy+e.clientY-cropDrag.y)))}}} onPointerUp={()=>setCropDrag(null)} onPointerCancel={()=>setCropDrag(null)}><img src={cropSrc} alt="Ajustar foto" style={{transform:`translate(${cropX}px,${cropY}px) scale(${cropZoom})`}}/><div className="avatarCropCircle"/></div><div className="avatarZoom"><small>Zoom</small><input aria-label="Zoom de foto" type="range" min="1" max="3" step=".01" value={cropZoom} onChange={e=>{const z=Number(e.target.value),stage=Math.min(window.innerWidth*.68,240),circle=stage-20;const baseW=cropRatio>=1?stage*cropRatio:stage,baseH=cropRatio>=1?stage:stage/cropRatio;const maxX=Math.max(0,(baseW*z-circle)/2),maxY=Math.max(0,(baseH*z-circle)/2);setCropZoom(z);setCropX(x=>Math.max(-maxX,Math.min(maxX,x)));setCropY(y=>Math.max(-maxY,Math.min(maxY,y)))}}/></div><div className="avatarCropActions"><button type="button" onClick={()=>setCropSrc("")}>Cancelar</button><button type="button" className="primary" onClick={async()=>{try{const img=new Image();img.src=cropSrc;await new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject()});const size=256,stage=260;const canvas=document.createElement("canvas");canvas.width=size;canvas.height=size;const ctx=canvas.getContext("2d");if(!ctx)throw new Error("canvas");const base=Math.max(stage/img.width,stage/img.height);const scale=base*cropZoom;const dw=img.width*scale,dh=img.height*scale;const sx=(stage-dw)/2+cropX,sy=(stage-dh)/2+cropY;ctx.drawImage(img,sx*size/stage,sy*size/stage,dw*size/stage,dh*size/stage);const v=canvas.toDataURL("image/webp",.68);const user=await currentSessionUser();if(user)await supabase.from("quini_profiles").update({profile_pic:v,updated_at:new Date().toISOString()}).eq("user_id",user.id);const x=JSON.parse(localStorage.getItem("quiniderio-player")||"{}");localStorage.setItem("quiniderio-player",JSON.stringify({...x,profilePic:v}));setProfilePic(v);onProfilePicChange?.(v);setProfileStatus("Foto ajustada y guardada");setCropSrc("")}catch{setProfileStatus("No se pudo guardar la foto")}}}>Guardar foto</button></div></div></div>,document.body)}
   <div className="profileFields"><button type="button" className="profileNameButton" onClick={()=>{setEditName(name);setPanel("name")}}><span><small>NOMBRE EN LA PORRA</small><b>{name}</b><em>Este será el nombre que verán los demás participantes.</em></span><strong>Editar ›</strong></button></div>
  </div>
  <div className="accountSection accountQuick"><h3>Cuenta</h3><div className="accountList">
   <button type="button" onClick={()=>onTab("pronosticos")}><span><TargetIcon/></span><div><b>Mis pronósticos</b><small>Consulta tus pronósticos de jornada</small></div><em>›</em></button>
   <button type="button" onClick={()=>setPanel("rules")}><span><ScoreRulesIcon/></span><div><b>Cómo se puntúa</b><small>Reglas y sistema de puntos</small></div><em>›</em></button><button type="button" onClick={()=>setPanel("potRules")}><span><PotRulesIcon/></span><div><b>Reglas del bote</b><small>Penalizaciones y recuperación del bote</small></div><em>›</em></button><button type="button" onClick={()=>setPanel("classificationFormat")}><span><ClassificationFormatIcon/></span><div><b>Formato de clasificación</b><small>Ajuste final del bote según tu posición</small></div><em>›</em></button>
  </div></div>
  <div className="accountSection"><h3>Apariencia</h3><div className="accountList settingList">
   <div className="settingRow"><span className="settingIcon">◐</span><div><b>Modo de visualización</b><small>Elige el aspecto de la aplicación</small></div><div className="segmented"><button className={theme==="dark"?"active":""} onClick={()=>setTheme("dark")}>Oscuro</button><button className={theme==="light"?"active":""} onClick={()=>setTheme("light")}>Claro</button></div></div>

  </div></div>
  <div className="accountSection"><h3>Notificaciones</h3><div className="accountList settingList"><div className="settingRow notificationSetting"><span className="settingIcon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg></span><div><b>Activar notificaciones</b><small>Avisos de pronósticos pendientes, cierre de jornada y resultados</small></div><button type="button" role="switch" aria-checked={pushEnabled} aria-label={pushBusy?"Actualizando notificaciones":"Activar notificaciones"} aria-busy={pushBusy} disabled={pushBusy||pushTestBusy} className={"switch "+(pushEnabled?"on":"")} onClick={toggleNotifications}><i/></button></div>{pushBusy&&<p role="status">Actualizando notificaciones…</p>}{pushEnabled&&<div className="pushTestActions"><button type="button" className="pushTestButton" disabled={pushBusy||pushTestBusy} aria-busy={pushTestBusy} onClick={sendTestNotification}>{pushTestBusy?"Enviando prueba…":"Enviar notificación de prueba"}</button></div>}{pushStatus&&<p className="pushSettingStatus" role="status" aria-live="polite">{pushStatus}</p>}{(pushCode==="webview"||pushCode==="unsupported"&&/Android/i.test(navigator.userAgent))&&<div className="pushTestActions"><a className="pushTestButton pushOpenChrome" href={chromeIntentUrl()}>Abrir en Chrome</a></div>}</div></div>
  {accountEmail==="gabrialzueta@gmail.com"&&<div className="accountSection adminAccountSection"><h3>Administración</h3>{!adminSessionActive&&<div role="status" className="adminSessionNotice"><b>Vuelve a iniciar sesión para administrar</b><p>La app conserva tu perfil, pero no se ha podido validar la sesión de administrador.</p><button type="button" onClick={onRequireLogin}>Iniciar sesión</button></div>}<div className="accountList"><button type="button" className="adminPendingEntry" disabled={!adminSessionActive} onClick={async()=>{setPanel("pending");setPendingLoading(true);const {data:{session}}=await supabase.auth.getSession();if(!session){setPendingLoading(false);return}const res=await fetch("/api/admin/pending",{headers:{Authorization:"Bearer "+session.access_token}});const json=await res.json().catch(()=>({pending:[],round:2}));if(res.ok&&json.round)setPendingRound(Number(json.round));setPendingPlayers(res.ok?(json.pending||[]):[]);setPendingLoading(false)}}><span className="accountMonoIcon" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg></span><div><b>Pronósticos pendientes</b><small>Ver quién no ha enviado la jornada</small></div><em>›</em></button><button type="button" className="adminPanelEntry" disabled={!adminSessionActive} onClick={()=>{window.location.href="/admin"}}><span className="accountMonoIcon" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1.1V21h-4v-.1A1.7 1.7 0 0 0 8.6 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-.6-1 1.7 1.7 0 0 0-1.1-.4H3v-4h.1A1.7 1.7 0 0 0 4.6 8.6a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-.6 1.7 1.7 0 0 0 .4-1.1V3h4v.1A1.7 1.7 0 0 0 15.4 4.6a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.4 9c.12.36.33.7.6 1 .3.27.67.4 1.1.4h.1v4h-.1c-.43 0-.8.13-1.1.4-.27.3-.48.64-.6 1Z"/></svg></span><div><b>Panel Admin</b><small>Gestionar jornada, resultados, goles y tarjetas</small></div><em>›</em></button></div></div>}
  <div className="accountSection sessionSection"><h3>Sesión</h3><div className="accountList"><button type="button" className="logoutAccount" onClick={async()=>{await supabase.auth.signOut();localStorage.removeItem("quiniderio-player");sessionStorage.clear();window.location.reload()}}><span className="accountMonoIcon" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 17l5-5-5-5"/><path d="M15 12H3"/><path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5"/></svg></span><div><b>Cerrar sesión</b><small>Salir de tu cuenta en este dispositivo</small></div><em>›</em></button><button type="button" className="deleteAccount" onClick={async()=>{if(window.confirm("¿Seguro que quieres eliminar tu cuenta? Esta acción borrará tu perfil, tus pronósticos y tus datos guardados y no se puede deshacer.")){const {data:{session}}=await supabase.auth.getSession();if(session){const res=await fetch("/api/account",{method:"DELETE",headers:{Authorization:"Bearer "+session.access_token}});if(!res.ok){setProfileStatus("No se ha podido eliminar la cuenta");return}}await supabase.auth.signOut();localStorage.removeItem("quiniderio-player");localStorage.removeItem("quiniderio-player-id");localStorage.removeItem("quiniderio-picks");localStorage.removeItem("quiniderio-saved-rounds");localStorage.removeItem("quiniderio-notifications");localStorage.removeItem("quiniderio-federation-cache");sessionStorage.clear();window.location.reload()}}}><span aria-hidden="true">×</span><div><b>Eliminar cuenta</b><small>Eliminar permanentemente tu cuenta y sus datos</small></div><em>›</em></button></div></div>
  {panel&&typeof document!=="undefined"&&createPortal(<div className="detailBackdrop" onClick={()=>setPanel(null)}><section role="dialog" aria-modal="true" className={"detailSheet "+(panel==="name"?"nameSheet":"")} onClick={event=>event.stopPropagation()}><div className="detailSheetHead"><div><small>QUINIDERIO · 2026/27</small><h2>{panel==="extra"?"Predicción extra":panel==="name"?"Cambiar nombre":panel==="pending"?"Pronósticos pendientes":panel==="potRules"?"Reglas del bote":panel==="classificationFormat"?"Formato de clasificación":"Cómo se puntúa"}</h2></div><button type="button" aria-label="Cerrar" onClick={()=>setPanel(null)}>×</button></div>{panel==="pending"&&<div className="adminPendingSheet">{pendingLoading?<div className="adminPendingLoading">Comprobando pronósticos…</div>:pendingPlayers.length?(()=>{const reachable=pendingPlayers.filter(p=>p.push);const toSend=reachable.filter(p=>!reminderSent[p.user_id]).map(p=>p.user_id);return <><div className="adminPendingSummary"><b>{pendingPlayers.length}</b><span>pendientes · Jornada {pendingRound}<small>{reachable.length} con notificaciones activas</small></span><button type="button" className="pendingPushAll" disabled={!!reminderSending||!toSend.length} onClick={()=>void sendReminders(toSend,"all")}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>{reminderSending==="all"?"Enviando…":toSend.length?"Recordar a "+toSend.length:"Enviados"}</button></div><div className="adminPendingList">{pendingPlayers.map(p=><div key={p.user_id} className={"pendingRow"+(p.push?"":" is-off")}><span className="rankingAvatar"><AvatarImage src={p.profile_pic} name={p.username}/></span><div><b>{p.username}</b><small>{p.sent}/{p.total} pronósticos enviados</small><i className="pendingProgress" aria-hidden="true"><i style={{width:(p.total?Math.round(p.sent/p.total*100):0)+"%"}}/></i></div>{p.push?<button type="button" className={"pendingPushButton"+(reminderSent[p.user_id]?" is-sent":"")} disabled={!!reminderSending||!!reminderSent[p.user_id]} aria-label={"Recordar a "+p.username} onClick={()=>void sendReminders([p.user_id],p.user_id)}>{reminderSent[p.user_id]?<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>:<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>}{reminderSending===p.user_id||reminderSending==="all"&&!reminderSent[p.user_id]?"Enviando…":reminderSent[p.user_id]?"Enviado":"Recordar"}</button>:<span className="pendingPushOff" title="No tiene activadas las notificaciones"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M13.73 21a2 2 0 0 1-3.46 0"/><path d="M18.63 13A17.9 17.9 0 0 1 18 8"/><path d="M6.26 6.26A5.9 5.9 0 0 0 6 8c0 7-3 7-3 9h14"/><path d="M18 8a6 6 0 0 0-9.33-5"/><path d="M2 2l20 20"/></svg>No activo</span>}</div>)}</div></>})():<div className="adminPendingAllDone"><b>Todo enviado</b><small>No quedan participantes con pronósticos pendientes.</small></div>}</div>}{panel==="name"&&<div className="nameEditor"><label>NOMBRE EN LA PORRA<input autoFocus maxLength={30} value={editName} onChange={e=>setEditName(e.target.value)} /></label><div><small>Lo verán los demás participantes.</small><b>{editName.length}/30</b></div><button type="button" disabled={editName.trim().length<3||editName.trim()===name} onClick={async()=>{const next=editName.trim();const user=await currentSessionUser();if(user)await supabase.from("quini_profiles").update({username:next,updated_at:new Date().toISOString()}).eq("user_id",user.id);try{const x=JSON.parse(localStorage.getItem("quiniderio-player")||"{}");localStorage.setItem("quiniderio-player",JSON.stringify({...x,name:next}));setPanel(null);window.location.reload()}catch{}}}>Guardar nombre</button></div>}{panel==="extra"&&<div className="detailExtra"><p>¿Dimitirá Dinio esta temporada?</p><strong>{dinio||"Sin respuesta guardada"}</strong><small>Predicción confirmada · +5 puntos si aciertas</small></div>}{panel==="rules"&&<div className="detailRows">{[["Quiniela semanal","+1 punto por acierto"],["Posición final exacta","+20 puntos por equipo"],["Derio más arriba o abajo","+10 puntos cada uno"],["Entrenadores y delegados","+15 puntos por acierto"],["2º Entrenador","+5 puntos por acierto"],["Predicción extra de Dinio","+5 puntos por acierto"]].map(([label,value])=><div className="detailRow" key={label}><span>{label}</span><b>{value}</b></div>)}<div className="detailRow qdCardTieRule"><span>Desempate por número de tarjetas</span><p>En caso de empate en el número de tarjetas, se tendrá en cuenta quién haya alcanzado primero dicha cantidad. El primero en llegar a ese número de tarjetas será el ganador del desempate.</p></div></div>}{panel==="potRules"&&<div className="detailRows">{[["Último Clasificado Jornada","2 €"],["Anteúltimo Clasificado Jornada","1 €"],["Pleno aciertos Jornada","Recupera 3 €"],["Si no gana ningún equipo","Todos 3 €"],["No realizar la quiniela","3 €"]].map(([label,value])=><div className="detailRow" key={label}><span>{label}</span><b>{value}</b></div>)}</div>}{panel==="classificationFormat"&&<div className="classificationFormat"><p>Al finalizar la temporada, la posición de cada participante aplicará un ajuste sobre su penalización acumulada del bote: las cantidades negativas la reducen y las positivas la incrementan.</p><div className="classificationFormatGrid">{[["1.º","−10 €"],["2.º","−9 €"],["3.º","−8 €"],["4.º","−7 €"],["5.º","−6 €"],["6.º","−5 €"],["7.º","−4 €"],["8.º","−2 €"],["9.º","0 €"],["10.º","+2 €"],["11.º","+4 €"],["12.º","+5 €"],["13.º","+6 €"],["14.º","+7 €"],["15.º","+8 €"],["16.º","+9 €"],["17.º","+10 €"]].map(([pos,value])=><div className="classificationFormatRow" key={pos}><span>{pos}</span><b className={value.startsWith("−")?"reduce":value.startsWith("+")?"increase":"neutral"}>{value}</b></div>)}</div></div>}</section></div>,document.body)}
 </section>
}
function HomeIcon(){return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3Z"/></svg>}
function TargetIcon(){return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 7a5 5 0 1 0 5 5"/><path d="M12 11a1 1 0 1 0 1 1"/><path d="m14.5 9.5 5-5"/><path d="M17 4.5h2.5V7"/></svg>}
function UsersIcon(){return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2.5 20v-1.5A4.5 4.5 0 0 1 7 14h2a4.5 4.5 0 0 1 4.5 4.5V20M14 14h1.5a4 4 0 0 1 4 4V20"/></svg>}
function StandingsIcon(){return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 20V10h4v10M10 20V4h4v16M16 20v-7h4v7M2 20h20"/></svg>}
function AccountIcon(){return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>}
