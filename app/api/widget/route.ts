import {NextRequest,NextResponse} from "next/server";
import {createClient} from "@supabase/supabase-js";

// Read-only summary for the iPhone widget: the active round, its matches in kick-off order and,
// for ?player=<user id>, whether that player has sent the picks of every match of the round.
export const runtime="nodejs";
export const dynamic="force-dynamic";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req:NextRequest){
 const headers={"Cache-Control":"no-store"};
 try{
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL||"";
  const db=createClient(url,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||"",{auth:{persistSession:false}});
  const {data:settings,error:e1}=await db.from("quini_app_settings").select("active_round").eq("id",1).single();
  if(e1||!settings)throw e1||new Error("settings");
  const round=Number(settings.active_round);
  const {data:matches,error:e2}=await db.from("quini_live_matches")
   .select("team,opponent,is_home,scheduled_at,status,home_score,away_score").eq("round",round).order("scheduled_at",{ascending:true});
  if(e2)throw e2;
  let sent:boolean|null=null;
  const player=req.nextUrl.searchParams.get("player")||"";
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(UUID.test(player)&&key){
   // Picks are private, so only a yes/no leaves the server, never the picks themselves.
   const admin=createClient(url,key,{auth:{persistSession:false}});
   const {count,error}=await admin.from("quini_picks").select("team",{count:"exact",head:true}).eq("round",round).eq("user_id",player);
   if(error)throw error;
   sent=(count||0)>=(matches||[]).length&&(matches||[]).length>0;
  }
  return NextResponse.json({
   round,sent,
   matches:(matches||[]).map(m=>({team:m.team,opponent:m.opponent,home:m.is_home,at:m.scheduled_at,status:m.status,
    derio:m.is_home?m.home_score:m.away_score,rival:m.is_home?m.away_score:m.home_score}))
  },{headers});
 }catch(e){console.error("quini-widget",e);return NextResponse.json({error:"widget"},{status:500,headers})}
}
