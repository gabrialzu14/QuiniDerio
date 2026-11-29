import {supabase} from "./supabase";

type PushError="unsupported"|"native"|"install"|"webview"|"dismissed"|"prompt_hidden"|"denied"|"permission"|"login"|"vapid"|"subscribe"|"subscription_keys"|"subscription"|"renew"|"profile_not_found"|"network"|"timeout"|"save"|"delivery";
export type PushState={supported:boolean;enabled:boolean;permission:NotificationPermission|"unsupported";verified:boolean;error?:PushError};
const fail=(code:PushError)=>new Error(code);
const ua=()=>typeof navigator==="undefined"?"":navigator.userAgent;
export const isAndroid=()=>/Android/i.test(ua());
const isIOS=()=>/iPad|iPhone|iPod/.test(ua())||(/Macintosh/.test(ua())&&typeof navigator!=="undefined"&&navigator.maxTouchPoints>1);
/** In-app browsers (WhatsApp, Instagram, Facebook, Gmail...) on Android cannot receive web push. */
const androidWebView=()=>isAndroid()&&(/; wv\)|FBAN|FBAV|FB_IAB|Instagram|Line\/|WhatsApp|GSA\//i.test(ua()));
/** Opens the current page in Chrome from an Android in-app browser. */
export function chromeIntentUrl(){
 const u=new URL(window.location.href);
 return "intent://"+u.host+u.pathname+u.search+"#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url="+encodeURIComponent(u.href)+";end";
}
export function pushErrorCode(error:unknown):string{return error instanceof Error?error.message:String(error||"")}
function environmentError():PushError|null{
 const host=window as typeof window & {QuiniWidgets?:unknown;webkit?:{messageHandlers?:{quiniWidgets?:unknown}}};
 if(host.QuiniWidgets||host.webkit?.messageHandlers?.quiniWidgets)return "native";
 const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
 const standalone=window.matchMedia("(display-mode: standalone)").matches||(navigator as Navigator & {standalone?:boolean}).standalone===true;
 if(ios&&!standalone)return "install";
 if(androidWebView())return "webview";
 if(!("serviceWorker"in navigator)||!("PushManager"in window)||!("Notification"in window))return "unsupported";
 return null;
}
async function deadline<T>(promise:Promise<T>,ms=10000):Promise<T>{
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{return await Promise.race([promise,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(fail("timeout")),ms)})])}
 finally{if(timer)clearTimeout(timer)}
}
let preparedRegistration:ServiceWorkerRegistration|undefined;
let preparing:Promise<ServiceWorkerRegistration>|undefined;
function registration():Promise<ServiceWorkerRegistration>{
 if(preparedRegistration?.active)return Promise.resolve(preparedRegistration);
 if(preparing)return preparing;
 preparing=(async()=>{
  try{
   await deadline(navigator.serviceWorker.register("/sw.js",{scope:"/",updateViaCache:"none"}),20000);
   preparedRegistration=await deadline(navigator.serviceWorker.ready,20000);
   return preparedRegistration;
  }catch(e){if(e instanceof Error&&e.message==="timeout")throw e;throw fail("network")}
 })().finally(()=>{preparing=undefined});
 return preparing;
}
async function pushRequest(method:"GET"|"POST"|"DELETE",body?:unknown,tokenOverride?:string,path="/api/push"){
 let token=tokenOverride;
 if(!token){const {data:{session}}=await deadline(supabase.auth.getSession());token=session?.access_token}
 if(!token)throw fail("login");
 for(let attempt=0;attempt<2;attempt++){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  let response:Response;
  try{response=await fetch(path,{method,headers:{Authorization:"Bearer "+token,...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:"no-store",signal:controller.signal})}
  catch{throw fail(controller.signal.aborted?"timeout":"network")}
  finally{clearTimeout(timer)}
  if(response.status===401&&attempt===0){
   const refreshed=await deadline(supabase.auth.refreshSession());
   if(refreshed.error||!refreshed.data.session?.access_token)throw fail("login");
   token=refreshed.data.session.access_token;continue;
  }
  const data=await response.json().catch(()=>null);
  if(response.status===401)throw fail("login");
  if(!response.ok)throw fail(data?.error==="profile_not_found"?"profile_not_found":data?.error==="subscription"?(path.endsWith("/test")?"subscription":"subscription_keys"):path.endsWith("/test")?"delivery":"save");
  if(!data||(method!=="GET"&&data.ok!==true))throw fail("save");
  return data;
 }
 throw fail("login");
}
function remember(enabled:boolean){
 try{localStorage.setItem("quiniderio-notifications",String(enabled))}catch{}
 window.dispatchEvent(new CustomEvent("quiniderio-push-state",{detail:enabled}));
}
let checking:Promise<PushState>|undefined;
export function getPushState():Promise<PushState>{
 if(enabling)return enabling.then(()=>getPushState(),()=>getPushState());
 if(checking)return checking;
 checking=(async():Promise<PushState>=>{
  const error=environmentError();
  if(error)return {supported:false,enabled:false,permission:"unsupported",verified:true,error};
  const permission=Notification.permission;
  try{
   // Prepare the worker before showing either activation button. Safari needs
   // subscribe() itself to run in the tap handler, without awaiting worker setup.
   const reg=await registration();
   if(permission!=="granted")return {supported:true,enabled:false,permission,verified:true};
   const sub=await deadline(reg.pushManager.getSubscription());
   if(!sub&&(isIOS()||healed))return {supported:true,enabled:false,permission,verified:true};
   const data=await pushRequest("GET");
   if(!Array.isArray(data.endpoints))throw fail("save");
   if(sub&&data.endpoints.includes(sub.endpoint))return {supported:true,enabled:true,permission,verified:true};
   if(await heal(reg,sub,data.endpoints))return {supported:true,enabled:true,permission,verified:true};
   return {supported:true,enabled:false,permission,verified:true};
  }catch(e){return {supported:true,enabled:false,permission,verified:false,error:(e instanceof Error?e.message:"save") as PushError}}
 })().finally(()=>{checking=undefined});
 return checking;
}
function keyBytes(s:string){const p="=".repeat((4-s.length%4)%4);return Uint8Array.from(atob((s+p).replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0))}
function applicationServerKey(){
 const key=process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
 try{if(!key)throw fail("vapid");const bytes=keyBytes(key);if(bytes.length!==65||bytes[0]!==4)throw fail("vapid");return bytes}
 catch{throw fail("vapid")}
}
async function subscribe(reg:ServiceWorkerRegistration,key:Uint8Array<ArrayBuffer>,allowReset=true):Promise<PushSubscription>{
 const create=()=>{
  // Do not time out a native permission dialog while the user is reading it.
  const prompting=Notification.permission==="default";
  const pending=reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
  return prompting?pending:deadline(pending,45000);
 };
 try{return await create()}
 catch(error){
  // A previous VAPID key can leave an unusable subscription in this browser.
  if(allowReset&&(error as DOMException)?.name==="InvalidStateError"&&Notification.permission==="granted"){
   const old=await deadline(reg.pushManager.getSubscription());
   if(old){if(!await deadline(old.unsubscribe()))throw fail("subscribe");return subscribe(reg,key,false)}
  }
  if(Notification.permission==="denied")throw fail("denied");
  if((error as DOMException)?.name==="NotAllowedError")throw fail("permission");
  if((error as DOMException)?.name==="InvalidAccessError")throw fail("vapid");
  throw error instanceof Error&&error.message==="timeout"?error:fail("subscribe");
 }
}
let enabling:Promise<boolean>|undefined;
export function enablePush():Promise<boolean>{
 if(enabling)return enabling;
 enabling=(async()=>{
  const error=environmentError();if(error)throw fail(error);
  if(Notification.permission==="denied")throw fail("denied");
  const key=applicationServerKey();
  if(!isIOS()){
   // Chrome on Android can show its "quiet" prompt (or Android's own system
   // dialog) and leave the request pending; never spin forever on it.
   if(Notification.permission!=="granted"){
    const asked=Notification.requestPermission();
    const ready=registration();ready.catch(()=>{});
    const result=await Promise.race([asked,new Promise<"timeout">(r=>setTimeout(()=>r("timeout"),20000))]);
    if(result==="timeout")throw fail("prompt_hidden");
    if(result==="denied")throw fail("denied");
    if(result!=="granted")throw fail("dismissed");
   }
   const reg=await registration();
   const sub=await subscribe(reg,key);
   return finishEnable(reg,key,sub);
  }
  let reg:ServiceWorkerRegistration,sub:PushSubscription;
  if(preparedRegistration?.active){
   reg=preparedRegistration;
   // subscribe() also prompts for permission; call it before the first await.
   sub=await subscribe(reg,key);
  }else{
   // A very early tap can precede preflight. Keep this permission request in
   // the original gesture and prepare the worker concurrently.
   const permission=Notification.permission==="granted"?Promise.resolve("granted"):Notification.requestPermission();
   const ready=registration();
   const [granted,worker]=await Promise.all([permission,ready]);
   if(granted!=="granted")return false;
   reg=worker;sub=await subscribe(reg,key);
  }
  return finishEnable(reg,key,sub);
 })().finally(()=>{enabling=undefined});
 return enabling;
}
async function finishEnable(reg:ServiceWorkerRegistration,key:Uint8Array<ArrayBuffer>,sub:PushSubscription){
  {
  const status=await pushRequest("GET");
  if(Array.isArray(status.inactiveEndpoints)&&status.inactiveEndpoints.includes(sub.endpoint)){
   // Provider 404/410 errors disable the server row, but getSubscription() can
   // still return that dead endpoint. Replace it rather than re-enabling it.
   const expired=sub.endpoint;
   if(!await deadline(sub.unsubscribe()))throw fail("subscribe");
   sub=await subscribe(reg,key);
   if(sub.endpoint===expired)throw fail("renew");
  }
  const json=sub.toJSON();if(!json.keys?.p256dh||!json.keys?.auth)throw fail("subscription_keys");
  // On a server/network failure retain this subscription so Retry can save it.
  // Browser permission and server registration are two separate states.
  await pushRequest("POST",{subscription:{endpoint:sub.endpoint,keys:json.keys}});
  remember(true);return true;
  }
}
let healed=false;
/**
 * Android/desktop: once the browser permission is granted, a subscription can be
 * recreated without any prompt. FCM sometimes expires endpoints; heal them on
 * app open so the player does not have to activate notifications again.
 */
async function heal(reg:ServiceWorkerRegistration,sub:PushSubscription|null,endpoints:string[]):Promise<boolean>{
 if(healed||isIOS()||Notification.permission!=="granted")return false;
 try{if(localStorage.getItem("quiniderio-notifications")==="false")return false}catch{}
 if(sub&&endpoints.includes(sub.endpoint))return false;
 healed=true;
 try{
  const key=applicationServerKey();
  const fresh=sub??await subscribe(reg,key);
  return await finishEnable(reg,key,fresh);
 }catch{return false}
}
export async function disablePush(){
 const error=environmentError();if(error)throw fail(error);
 const reg=await registration(),sub=await reg.pushManager.getSubscription();
 if(sub){await pushRequest("DELETE",{endpoint:sub.endpoint});await sub.unsubscribe()}
 remember(false);
}
export async function testPush(token?:string){
 const error=environmentError();if(error)throw fail(error);
 if(Notification.permission!=="granted")throw fail("permission");
 const reg=await registration(),sub=await reg.pushManager.getSubscription();if(!sub)throw fail("subscription");
 await pushRequest("POST",{endpoint:sub.endpoint},token,"/api/push/test");
 return true;
}
export function pushErrorMessage(error:unknown):string{
 const code=error instanceof Error?error.message:String(error||"");
 const messages:Record<PushError,string>={
  unsupported:isAndroid()?"Este navegador no admite notificaciones. Abre QuiniDerio en Chrome para activarlas.":"Este dispositivo no admite notificaciones web push.",
  native:"Esta versión nativa no incluye notificaciones web. Abre QuiniDerio desde el icono instalado con Safari.",
  webview:"Estás abriendo QuiniDerio dentro de otra app (WhatsApp, Instagram, Gmail…), que no permite notificaciones. Ábrelo en Chrome y actívalas desde allí.",
  dismissed:isAndroid()?"No se ha concedido el permiso. Pulsa de nuevo Activar notificaciones y elige «Permitir». Si no aparece la ventana: en Chrome toca el candado (o ⋮ → Información del sitio) → Permisos → Notificaciones → Permitir; con la app instalada, mantén pulsado el icono de QuiniDerio → Información de la app → Notificaciones → Permitir.":"Necesitamos permiso para enviarte avisos. Pulsa de nuevo y elige «Permitir».",
  prompt_hidden:"El permiso no ha aparecido o sigue pendiente. Si ves un aviso o una campana en la parte superior o inferior de la pantalla, tócalo y elige «Permitir». Si no, en Chrome: ⋮ → Configuración → Configuración de sitios → Notificaciones → Permitir para QuiniDerio. Después pulsa de nuevo Activar notificaciones.",
  install:"En iPhone o iPad: abre QuiniDerio en Safari, pulsa Compartir → Añadir a pantalla de inicio y ábrela desde ese icono para activar las notificaciones.",
  denied:isAndroid()
   ?"Las notificaciones están bloqueadas en este móvil. Con la app instalada: mantén pulsado el icono de QuiniDerio → Información de la app → Notificaciones → Permitir. En Chrome: toca el candado junto a la dirección (o ⋮ → Información del sitio) → Permisos → Notificaciones → Permitir. Revisa también Ajustes de Android → Aplicaciones → Chrome → Notificaciones. Después vuelve y pulsa Activar notificaciones."
   :"Las notificaciones están bloqueadas. En iPhone: Ajustes → Notificaciones → QuiniDerio → Permitir notificaciones. Después, vuelve y pulsa Activar notificaciones.",
  permission:"Necesitamos permiso para enviarte avisos.",
  login:"Tu sesión ha caducado. Inicia sesión de nuevo y vuelve a activar las notificaciones.",
  vapid:"La configuración de notificaciones de QuiniDerio no está completa.",
  subscribe:"No se ha podido crear la suscripción del dispositivo. Vuelve a intentarlo.",
  subscription_keys:"La suscripción del dispositivo está incompleta. No se ha podido registrar.",
  subscription:"Activa primero las notificaciones en este dispositivo.",
  renew:"El dispositivo conserva una suscripción caducada. Cierra y vuelve a abrir QuiniDerio y pulsa Activar notificaciones para renovarla.",
  profile_not_found:"No se ha encontrado tu perfil. Inicia sesión de nuevo para completar el registro.",
  network:"No se ha podido conectar. Comprueba tu conexión y vuelve a intentarlo.",
  timeout:"La conexión ha tardado demasiado. Vuelve a intentarlo.",
  save:"El permiso está concedido, pero no se ha podido guardar el dispositivo. Puedes volver a intentarlo.",
  delivery:"No se ha podido enviar la notificación de prueba. Vuelve a intentarlo."
 };
 return messages[code as PushError]||"No se han podido activar las notificaciones. Vuelve a intentarlo.";
}
