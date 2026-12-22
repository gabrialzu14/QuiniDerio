"use client";
import {useEffect,useState} from "react";
import {supabase} from "../lib/supabase";

const PRESET={title:"🎄 Tu Wrapped Navideño 🎁",body:"¿Y si la temporada acabase hoy? Descubre tus aciertos y cómo quedaría la clasificación. 👀"};

/** Aviso push libre para todos los jugadores con notificaciones activas. */
export default function Broadcast(){
 const[title,setTitle]=useState(PRESET.title);
 const[body,setBody]=useState(PRESET.body);
 const[reach,setReach]=useState<{devices:number,players:number}|null>(null);
 const[busy,setBusy]=useState(false);
 const[armed,setArmed]=useState(false);
 const[result,setResult]=useState<string|null>(null);
 const[error,setError]=useState<string|null>(null);
 useEffect(()=>{void(async()=>{
  const {data:{session}}=await supabase.auth.getSession();if(!session)return;
  const res=await fetch("/api/admin/broadcast",{headers:{Authorization:"Bearer "+session.access_token}}).catch(()=>null);
  if(res?.ok)setReach(await res.json());
 })()},[]);
 useEffect(()=>{if(!armed)return;const t=setTimeout(()=>setArmed(false),3500);return()=>clearTimeout(t)},[armed]);
 const ready=title.trim().length>0&&body.trim().length>0&&!busy;
 async function send(){
  setBusy(true);setError(null);setResult(null);
  try{
   const {data:{session}}=await supabase.auth.getSession();if(!session)throw new Error("Vuelve a iniciar sesión.");
   const res=await fetch("/api/admin/broadcast",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},body:JSON.stringify({title,body,url:"/"})});
   const data=await res.json().catch(()=>({}));
   if(!res.ok)throw new Error(data.error||"No se ha podido enviar el aviso.");
   setResult(`Enviado a ${data.players} jugadores (${data.accepted} de ${data.devices} dispositivos).`+(data.expired?` ${data.expired} dispositivos ya no estaban activos.`:"")+(data.failed?` ${data.failed} fallaron.`:""));
  }catch(e){setError(e instanceof Error?e.message:"No se ha podido enviar el aviso.")}
  finally{setBusy(false)}
 }
 return <div className="admActionCard admBroadcast">
  <div><span className="admEyebrow">NOTIFICACIÓN A TODOS</span><h3>Enviar aviso</h3>
   <p>{reach?`Llegará a ${reach.players} jugadores con las notificaciones activadas (${reach.devices} dispositivos).`:"Llega a todos los jugadores con las notificaciones activadas."}</p></div>
  <label className="admBroadcastField"><span>Título</span><input value={title} maxLength={80} disabled={busy} onChange={e=>{setTitle(e.target.value);setResult(null)}}/></label>
  <label className="admBroadcastField"><span>Mensaje</span><textarea value={body} maxLength={240} rows={3} disabled={busy} onChange={e=>{setBody(e.target.value);setResult(null)}}/></label>
  <div className="admBroadcastPreview" aria-label="Vista previa"><b>{title||"Título"}</b><span>{body||"Mensaje"}</span></div>
  {result&&<small className="admBroadcastOk" role="status">{result}</small>}
  {error&&<small role="alert">{error}</small>}
  <button type="button" className={"admBtn admBtnPrimary"+(armed?" is-armed":"")} disabled={!ready} onClick={()=>{if(armed){setArmed(false);void send()}else setArmed(true)}}>
   {busy?"Enviando…":armed?"Confirmar · enviar a todos":"Enviar aviso"}</button>
 </div>;
}
