import {NextRequest,NextResponse} from "next/server";
import {createClient} from "@supabase/supabase-js";
import webpush from "web-push";

export const runtime="nodejs";
export const maxDuration=60;
const ADMIN="gabrialzueta@gmail.com";

function client(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)throw new Error("supabase_env");
 return createClient(url,key,{auth:{persistSession:false}});
}
async function verify(req:NextRequest,db:ReturnType<typeof client>){
 const token=req.headers.get("authorization")?.replace(/^Bearer\s+/i,"");
 if(!token)return false;
 const {data,error}=await db.auth.getUser(token);
 return !error&&data.user?.email?.trim().toLowerCase()===ADMIN;
}

/** GET: cuántos dispositivos y jugadores recibirían el aviso. */
export async function GET(req:NextRequest){
 const headers={"Cache-Control":"no-store"};
 try{
  const db=client();
  if(!await verify(req,db))return NextResponse.json({error:"Acceso restringido."},{status:403,headers});
  const {data,error}=await db.from("push_subscriptions").select("player_id").eq("enabled",true);
  if(error)throw error;
  return NextResponse.json({devices:data.length,players:new Set(data.map(r=>r.player_id)).size},{headers});
 }catch{return NextResponse.json({error:"No se ha podido consultar."},{status:500,headers})}
}

/** POST {title, body, url?}: envía un aviso push a todos los dispositivos activos. */
export async function POST(req:NextRequest){
 const headers={"Cache-Control":"no-store"};
 try{
  const db=client();
  if(!await verify(req,db))return NextResponse.json({error:"Acceso restringido."},{status:403,headers});
  const input=await req.json().catch(()=>({}));
  const title=String(input.title||"").trim().slice(0,80),body=String(input.body||"").trim().slice(0,240);
  const url=typeof input.url==="string"&&input.url.startsWith("/")?input.url.slice(0,200):"/";
  if(!title||!body)return NextResponse.json({error:"Escribe título y mensaje."},{status:400,headers});
  const pub=process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,priv=process.env.VAPID_PRIVATE_KEY;
  if(!pub||!priv)throw new Error("vapid_env");
  webpush.setVapidDetails(process.env.VAPID_SUBJECT||"mailto:admin@quiniderio.app",pub,priv);
  const {data:subs,error}=await db.from("push_subscriptions").select("id,player_id,endpoint,p256dh,auth").eq("enabled",true);
  if(error)throw error;
  const payload=JSON.stringify({title,body,url,tag:"quiniderio-aviso-"+Date.now()});
  const stats={devices:subs.length,accepted:0,failed:0,expired:0,players:0};
  const reached=new Set<string>();
  for(let i=0;i<subs.length;i+=10){
   await Promise.all(subs.slice(i,i+10).map(async s=>{
    try{
     await webpush.sendNotification({endpoint:s.endpoint,keys:{p256dh:s.p256dh,auth:s.auth}},payload,{TTL:86400,urgency:"normal",timeout:10000});
     stats.accepted++;reached.add(s.player_id);
    }catch(e){
     const code=Number((e as {statusCode?:number})?.statusCode||0);
     if(code===404||code===410){stats.expired++;await db.from("push_subscriptions").update({enabled:false,updated_at:new Date().toISOString()}).eq("id",s.id)}
     else stats.failed++;
    }
   }));
  }
  stats.players=reached.size;
  return NextResponse.json({ok:true,...stats},{headers});
 }catch(e){console.error("admin-broadcast",e);return NextResponse.json({error:"No se ha podido enviar el aviso."},{status:500,headers})}
}
