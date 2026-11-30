import {NextRequest,NextResponse,after} from "next/server";
import {createClient} from "@supabase/supabase-js";
import {validateDetails,kickoffUtc} from "../../../lib/match-details";
import webpush from "web-push";
const url=process.env.NEXT_PUBLIC_SUPABASE_URL||"";const key=process.env.SUPABASE_SERVICE_ROLE_KEY||"";const ADMIN="gabrialzueta@gmail.com";
function db(){if(!url||!key)throw new Error("supabase_env");return createClient(url,key,{auth:{persistSession:false}})}
async function sendToAllPlayerEndpoints(client:ReturnType<typeof db>,notificationKey:string,kind:string,title:string,body:string,openUrl="/"){
 const {data:subs}=await client.from("push_subscriptions").select("player_id,endpoint,p256dh,auth").eq("enabled",true);
 const players=new Map<string,any[]>();for(const s of subs||[])players.set(s.player_id,[...(players.get(s.player_id)||[]),s]);
 for(const [playerId,endpoints] of players){
  const playerKey=notificationKey+":"+playerId;
  const {data:already}=await client.from("push_notification_log").select("id").eq("notification_key",playerKey).limit(1);
  if(already?.length)continue;
  let delivered=false;
  for(const s of endpoints){try{await webpush.sendNotification({endpoint:s.endpoint,keys:{p256dh:s.p256dh,auth:s.auth}},JSON.stringify({title,body,url:openUrl,tag:"quiniderio-"+notificationKey}),{TTL:86400,urgency:"normal"});delivered=true}catch(e:any){if(e?.statusCode===404||e?.statusCode===410)await client.from("push_subscriptions").update({enabled:false,updated_at:new Date().toISOString()}).eq("endpoint",s.endpoint)}}
  if(delivered)await client.from("push_notification_log").insert({player_id:playerId,round_id:null,kind,notification_key:playerKey});
 }
}
async function sendFinalPush(round:number,team:string,opponent:string,isHome:boolean|null,home:number,away:number){
 const client=db(),pub=process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY||"",priv=process.env.VAPID_PRIVATE_KEY||"";if(!pub||!priv)return;
 webpush.setVapidDetails(process.env.VAPID_SUBJECT||"mailto:admin@quiniderio.app",pub,priv);
 await sendToAllPlayerEndpoints(client,"result:"+round+":"+team,"result","FINAL",(isHome===null?"Partido":(isHome?team:opponent))+" "+home+"-"+away+" "+(isHome===null?opponent:(isHome?opponent:team)));
}
async function sendRoundCompletePush(round:number){
 const client=db();const {data:matches}=await client.from("quini_live_matches").select("team,status").eq("round",round);
 const expected=["Derio A","Derio B","Derio Fem","Derio Fem B","Juvenil A","Juvenil B"];
 if(!expected.every(team=>["finished","final","suspended"].includes(String((matches||[]).find(m=>m.team===team)?.status||""))))return;
 const pub=process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY||"",priv=process.env.VAPID_PRIVATE_KEY||"";if(!pub||!priv)return;
 webpush.setVapidDetails(process.env.VAPID_SUBJECT||"mailto:admin@quiniderio.app",pub,priv);
 await sendToAllPlayerEndpoints(client,"round_complete:"+round,"round_complete","Jornada "+round+" finalizada","Ya están disponibles los resultados y la clasificación.","/?tab=clasificacion");
}
async function admin(req:NextRequest){const token=req.headers.get("authorization")?.replace(/^Bearer\s+/i,"");if(!token)return null;const {data}=await db().auth.getUser(token);return data.user?.email?.toLowerCase()===ADMIN?data.user:null}
async function syncCardTotals(round:number,team:string){const client=db();const [{count:yellow},{count:red}]=await Promise.all([client.from("quini_match_cards").select("*",{count:"exact",head:true}).eq("round",round).eq("team",team).eq("card_type","yellow"),client.from("quini_match_cards").select("*",{count:"exact",head:true}).eq("round",round).eq("team",team).eq("card_type","red")]);const {data,error}=await client.from("quini_live_matches").update({yellow_cards:yellow||0,red_cards:red||0,updated_at:new Date().toISOString()}).eq("round",round).eq("team",team).select().single();if(error)throw error;return data}
async function cardsFor(round:number,team:string){const {data}=await db().from("quini_match_cards").select("*").eq("round",round).eq("team",team);return [...(data||[])].sort((a:any,b:any)=>String(a.created_at||"").localeCompare(String(b.created_at||"")))}
/**
 * Every action answers with the updated match row (and, for card actions, that team's cards),
 * so the admin panel can update one card without reloading the whole round.
 * Score changes use absolute values ("score"), which makes repeated taps idempotent.
 * Push notifications for a finished match are sent after the response.
 */
export async function POST(req:NextRequest){try{
 const b=await req.json().catch(()=>({}));const round=Number(b.round||1),team=String(b.team||"");
 const client=db();
 const [user,{data:row}]=await Promise.all([admin(req),client.from("quini_live_matches").select("*").eq("round",round).eq("team",team).single()]);
 if(!user)return NextResponse.json({error:"forbidden"},{status:403});
 if(!row)return NextResponse.json({error:"match",message:"No se ha encontrado el partido."},{status:404});
 if(b.action==="details"){
  let details;try{details=validateDetails(b.details)}catch(e){return NextResponse.json({error:"details",message:e instanceof Error?e.message:"Datos no válidos."},{status:400})}
  const {data,error}=await client.from("quini_live_matches").update({fixture_details:details,opponent:details.opponent,scheduled_at:kickoffUtc(details.date,details.time),updated_at:new Date().toISOString()}).eq("round",round).eq("team",team).select().single();if(error)throw error;return NextResponse.json(data);
 }
 if(b.action==="addCard"){
  if(row.status!=="live"&&row.status!=="finished")return NextResponse.json({error:"match_not_played",message:"Solo se pueden registrar tarjetas en partidos en juego o finalizados."},{status:409});
  const person=String(b.person||"").trim(),cardType=String(b.cardType||"");if(!person||!["yellow","red"].includes(cardType))return NextResponse.json({error:"card"},{status:400});
  const {error}=await client.from("quini_match_cards").insert({round,team,person,card_type:cardType});if(error)throw error;
  const [match,cards]=await Promise.all([syncCardTotals(round,team),cardsFor(round,team)]);return NextResponse.json({...match,cards});
 }
 if(b.action==="removeCard"){
  const cardId=String(b.cardId||"");if(!cardId)return NextResponse.json({error:"card"},{status:400});
  const {error}=await client.from("quini_match_cards").delete().eq("id",cardId).eq("round",round).eq("team",team);if(error)throw error;
  const [match,cards]=await Promise.all([syncCardTotals(round,team),cardsFor(round,team)]);return NextResponse.json({...match,cards});
 }
 if(b.action==="setHome"){
  if(typeof b.isHome!=="boolean")return NextResponse.json({error:"isHome"},{status:400});
  const {data,error}=await client.from("quini_live_matches").update({is_home:b.isHome,
   fixture_details:{...(row.fixture_details||{}),
    ...(b.isHome?{venue:"Ibaiondo",location:"Derio"}:
      {venue:row.fixture_details?.venue==="Ibaiondo"?"":row.fixture_details?.venue||"",
       location:row.fixture_details?.location==="Derio"?"":row.fixture_details?.location||""})},
   ...(row.is_home!==null&&row.is_home!==b.isHome?{home_score:row.away_score,away_score:row.home_score}:{}),
   updated_at:new Date().toISOString()}).eq("round",round).eq("team",team).select().single();if(error)throw error;return NextResponse.json(data);
 }
 const patch:any={updated_at:new Date().toISOString()};
 if(b.action==="start"){if(row.is_home===null)return NextResponse.json({error:"home_not_set",message:"Define quién juega en casa antes de iniciar el partido."},{status:409});patch.status="live";patch.started_at=row.started_at||new Date().toISOString()}
 else if(b.action==="finish"){patch.status="finished";patch.finished_at=new Date().toISOString()}
 else if(b.action==="reopen"){patch.status="live";patch.finished_at=null}
 else if(b.action==="score"){
  const home=Number(b.home),away=Number(b.away);
  if(!Number.isInteger(home)||!Number.isInteger(away)||home<0||away<0||home>99||away>99)return NextResponse.json({error:"score",message:"Marcador no válido."},{status:400});
  if(row.status==="finished")return NextResponse.json({error:"finished",message:"Reabre el partido para corregir el marcador."},{status:409});
  patch.home_score=home;patch.away_score=away;
 }
 else if(b.action==="homeGoal")patch.home_score=row.home_score+1;
 else if(b.action==="homeGoalRemove")patch.home_score=Math.max(0,row.home_score-1);
 else if(b.action==="awayGoal")patch.away_score=row.away_score+1;
 else if(b.action==="awayGoalRemove")patch.away_score=Math.max(0,row.away_score-1);
 else return NextResponse.json({error:"action"},{status:400});
 const {data,error}=await client.from("quini_live_matches").update(patch).eq("round",round).eq("team",team).select().single();if(error)throw error;
 if(b.action==="finish")after(async()=>{try{await sendFinalPush(round,team,data.opponent,data.is_home,data.home_score,data.away_score);await sendRoundCompletePush(round)}catch(e){console.error("final-push",e)}});
 return NextResponse.json(data);
}catch(e){console.error(e);return NextResponse.json({error:"update"},{status:500})}}
