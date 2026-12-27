"use client";
import {useId,useState} from "react";
import AvatarImage from "./AvatarImage";
import {AnimatedNumber} from "./DynamicMotion";
import {currentCoachName} from "../lib/coach-change";
import {seasonOutcome} from "../lib/season-results";
import "./season-predictions.css";

export type SeasonTeam={name:string;max:number;coach:string;photo:string;zones:Partial<Record<number,string>>};
export type SeasonChoices={positions?:Record<string,string>;highest?:string;lowest?:string;firstCoach?:string;coachCards?:string;assistantCoachExpulsions?:string;assistantCoachCards?:string;firstDelegate?:string;delegateCards?:string};
export type SeasonRival={user_id:string;username:string;season:SeasonChoices|null;dinio:string;profile_pic:string};

const DINIO="/api/assets/entrenadores/DinioDerio.jpeg?opt=4";
const ZONAS:Record<string,string>={champion:"Campeón",promotion:"Ascenso",playoff:"Playoff",relegation:"Descenso"};
/** Solo se señala el acierto (borde verde encendido); lo demás queda igual. Los puntos se suman a mano al acabar la temporada. */
const acierto=(campo:Parameters<typeof seasonOutcome>[0],valor?:string|null)=>seasonOutcome(campo,valor)==="hit";
const hit=(si:boolean)=>si?" is-hit":"";

function Roja(){return <svg className="spCardIcon" viewBox="0 0 20 24" aria-hidden="true"><rect x="4" y="2.5" width="12.5" height="18.5" rx="2.4" transform="rotate(8 10 12)" fill="#ff2448"/><path d="M6.4 4.6l7.8 1.1" stroke="#fff" strokeOpacity=".55" strokeWidth="1.2" strokeLinecap="round"/></svg>}
function Amarillas(){return <svg className="spCardIcon" viewBox="0 0 20 24" aria-hidden="true"><rect x="2.4" y="3" width="11" height="16.5" rx="2.2" transform="rotate(-9 8 11)" fill="#d98f06"/><rect x="6.6" y="4" width="11" height="16.5" rx="2.2" transform="rotate(7 12 12)" fill="#ffc02e"/><path d="M8.9 5.9l6.6.8" stroke="#fff" strokeOpacity=".7" strokeWidth="1.1" strokeLinecap="round"/></svg>}

function Equipo({equipo,valor,destacado}:{equipo:SeasonTeam;valor?:string;destacado?:boolean}){
 const puesto=Number(valor)||0,zona=puesto?equipo.zones[puesto]:undefined;
 return <li className={"spTeam"+(destacado?" spTeamMain":"")} data-zone={zona||"none"}>
  <img className="spTeamPhoto" src={equipo.photo} alt="" loading="lazy" decoding="async"/>
  <div className="spTeamInfo">
   <b className="spTeamName">{equipo.name}</b>
   <strong className="spTeamPos">{puesto?<AnimatedNumber value={puesto} suffix="º"/>:"—"}</strong>
   <span className="spTeamZone">{zona?ZONAS[zona]:puesto?`de ${equipo.max}`:"Sin elegir"}</span>
   <small className="spTeamCoach">{equipo.coach}</small>
  </div>
 </li>;
}

/** Predicciones iniciales de un participante: posición final de cada equipo, extremos, tarjetas y Dinio. */
export function SeasonBoard({equipos,season,dinio}:{equipos:SeasonTeam[];season:SeasonChoices|null|undefined;dinio?:string}){
 const s=season||{},entrenador=currentCoachName(s.firstCoach||""),masEntrenador=currentCoachName(s.coachCards||"");
 const filas=[
  {rol:"Entrenador",primero:entrenador,ok:acierto("firstCoach",entrenador),mas:masEntrenador},
  {rol:"Segundo entrenador",primero:s.assistantCoachExpulsions,ok:acierto("assistantCoachExpulsions",s.assistantCoachExpulsions),mas:s.assistantCoachCards},
  {rol:"Delegado",primero:s.firstDelegate,ok:acierto("firstDelegate",s.firstDelegate),mas:s.delegateCards},
 ];
 return <div className="spBoard">
  <ul className="spTeams">{equipos.map((e,i)=><Equipo key={e.name} equipo={e} valor={s.positions?.[e.name]} destacado={i===0}/>)}</ul>
  <div className="spEnds">
   <div className="spEnd spEndUp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5.5M5.8 11.5 12 5.2l6.2 6.3"/></svg><span><small>Quedará más arriba</small><b>{s.highest||"—"}</b></span></div>
   <div className="spEnd spEndDown"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v13.5M5.8 12.5l6.2 6.3 6.2-6.3"/></svg><span><small>Quedará más abajo</small><b>{s.lowest||"—"}</b></span></div>
  </div>
  <table className="spCards">
   <thead><tr><td/><th scope="col"><span><Roja/>Primer expulsado</span></th><th scope="col"><span><Amarillas/>Más tarjetas</span></th></tr></thead>
   <tbody>{filas.map(f=><tr key={f.rol}><th scope="row">{f.rol}</th><td><span className={"spPick"+hit(f.ok)}>{f.primero||"—"}{f.ok&&<i className="spSr">, acierto</i>}</span></td><td><span className="spPick">{f.mas||"—"}</span></td></tr>)}</tbody>
  </table>
  <div className={"spDinio"+hit(acierto("dinio",dinio))}><img src={DINIO} alt="" loading="lazy" decoding="async"/><b>¿Dimitirá Dinio?</b><strong>{dinio||"—"}{acierto("dinio",dinio)&&<i className="spSr">, acierto</i>}</strong></div>
 </div>;
}

/** Una fila por participante; al pulsarla se despliegan sus predicciones. */
export function SeasonRivals({equipos,rivales}:{equipos:SeasonTeam[];rivales:SeasonRival[]}){
 const [abierto,setAbierto]=useState("");
 return <ul className="spRivals">{rivales.map(x=><Rival key={x.user_id} equipos={equipos} x={x} abierto={abierto===x.user_id} onToggle={()=>setAbierto(v=>v===x.user_id?"":x.user_id)}/>)}</ul>;
}
function Rival({equipos,x,abierto,onToggle}:{equipos:SeasonTeam[];x:SeasonRival;abierto:boolean;onToggle:()=>void}){
 const id=useId(),primero=equipos[0],puesto=x.season?.positions?.[primero.name];
 // Una vez abierto se queda montado, para que al plegarlo también se vea el movimiento.
 const [montado,setMontado]=useState(false);
 const aciertos=[acierto("firstCoach",currentCoachName(x.season?.firstCoach||"")),acierto("assistantCoachExpulsions",x.season?.assistantCoachExpulsions),acierto("firstDelegate",x.season?.firstDelegate),acierto("dinio",x.dinio)].filter(Boolean).length;
 return <li className={"spRival"+(abierto?" is-open":"")}>
  <button type="button" aria-expanded={abierto} aria-controls={id} onClick={()=>{setMontado(true);onToggle()}}>
   <span className="rankingAvatar"><AvatarImage src={x.profile_pic} name={x.username} lazy/></span>
   <span className="spRivalName"><b>{x.username}</b><small>{puesto?`${primero.name}: ${puesto}º`:"Sin predicciones"}</small></span>
   {aciertos>0&&<span className="spRivalHits">{aciertos} {aciertos===1?"acierto":"aciertos"}</span>}
   <svg className="spChevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6.5 9.5 5.5 5.5 5.5-5.5"/></svg>
  </button>
  <div className="spRivalBody" id={id} inert={!abierto}><div>{montado&&<SeasonBoard equipos={equipos} season={x.season} dinio={x.dinio}/>}</div></div>
 </li>;
}
