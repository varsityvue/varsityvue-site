// Real Auth/PostgREST boundary, against the disposable CI Supabase only.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
const values=Object.fromEntries(readFileSync(process.env.KEEPER_LOCAL_ENV,"utf8").split("\n").filter(l=>l.includes("=")).map(l=>{const i=l.indexOf("="); return [l.slice(0,i),l.slice(i+1).replace(/^"|"$/g,"")];}));
const api=values.API_URL, key=values.ANON_KEY, service=values.SERVICE_ROLE_KEY;
assert.equal(api,"http://127.0.0.1:54321","Disposable local Supabase required");assert.ok(key&&service);
const sql=q=>execFileSync("psql",["-X","-At","-v","ON_ERROR_STOP=1","-h","127.0.0.1","-p","54322","-U","postgres","-d","postgres","-c",q],{env:{...process.env,PGPASSWORD:"postgres"},encoding:"utf8"}).trim();
async function user(kind){
 const email="clock-api-"+kind+"@example.invalid",password=randomBytes(24).toString("base64url");
 let r=await fetch(api+"/auth/v1/admin/users",{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify({email,password,email_confirm:true})});assert.ok(r.ok);
 const id=(await r.json()).id;assert.match(id,/^[0-9a-f-]{36}$/);
 r=await fetch(api+"/auth/v1/token?grant_type=password",{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify({email,password})});assert.ok(r.ok);return {id,token:(await r.json()).access_token};
}
async function call(name,actor,args){
 const response=await fetch(api+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:key,Authorization:"Bearer "+(actor?.token??key),"Content-Type":"application/json"},body:JSON.stringify(args)});
 return {status:response.status,body:await response.json().catch(()=>null)};
}
const keeper=await user("keeper"),operator=await user("operator"),member=await user("member");
sql(`insert into public.user_roles(user_id,role) values('${keeper.id}','scorekeeper'),('${operator.id}','moderator');
 insert into public.contributor_school_assignments(user_id,school_slug,assignment_role) values('${keeper.id}','clock-api-away','scorekeeper');
 insert into private.canonical_game_identity values('__clock_api_keeper__','clock-api-away','clock-api-home'),('__clock_api_moderator__','clock-api-away','clock-api-home'),('__clock_api_correct__','clock-api-away','clock-api-home');
 insert into public.game_state(game_id,status,home_score,away_score,period,clock,verified,verified_at,away_school_slug,home_school_slug)
 select game_id,'live',14,21,'2nd','04:00',true,now(),away_school_slug,home_school_slug from private.canonical_game_identity where game_id like '__clock_api_%';`);
const state=id=>JSON.parse(sql(`select row_to_json(s) from public.game_state s where game_id='${id}'`));
const id="__clock_api_keeper__", mod="__clock_api_moderator__", correction="__clock_api_correct__";
const keeperArgs=()=>{const s=state(id);return {p_game_id:id,p_home_score:14,p_away_score:28,p_period:"2nd",p_clock:"04:00",p_expected_state_updated_at:s.updated_at,p_expected_state_revision:s.score_revision,p_confirm_score_decrease:false,p_clock_intent:"preserve"};};
const moderatorArgs=()=>{const s=state(mod);return {p_game_id:mod,p_home_score:14,p_away_score:28,p_game_status:"live",p_period:"3rd",p_clock:"04:00",p_source_note:null,p_expected_state_updated_at:s.updated_at,p_expected_state_revision:s.score_revision,p_expected_state_absent:false,p_clock_intent:"set"};};
const correctionArgs=()=>{const s=state(correction);return {p_game_id:correction,p_expected_updated_at:s.updated_at,p_expected_outcome_revision:s.outcome_revision,p_status:"live",p_away_score:28,p_home_score:14,p_period:"3rd",p_clock:"04:00",p_reason:"disposable API correction",p_clock_intent:"preserve"};};
let r=await call("submit_assigned_scorekeeper_update_clock_v2",member,keeperArgs());assert.equal(r.body?.code,"42501",JSON.stringify(r));
r=await call("submit_assigned_scorekeeper_update_clock_v2",null,keeperArgs());assert.ok(r.status>=400);
r=await call("submit_assigned_scorekeeper_update_clock_v2",keeper,keeperArgs());assert.equal(r.status,200,JSON.stringify(r));assert.equal(state(id).clock,null);
r=await call("submit_assigned_scorekeeper_update_clock_v2",keeper,{...keeperArgs(),p_clock_intent:"set",p_clock:"0:00"});assert.equal(r.status,200,JSON.stringify(r));assert.equal(state(id).clock,"0:00");
r=await call("submit_trusted_score_update_clock_v2",keeper,moderatorArgs());assert.equal(r.body?.code,"42501",JSON.stringify(r));
r=await call("submit_trusted_score_update_clock_v2",operator,moderatorArgs());assert.equal(r.status,200,JSON.stringify(r));assert.equal(state(mod).clock,"04:00");
r=await call("correct_game_score_clock_v2",keeper,correctionArgs());assert.equal(r.body?.code,"42501",JSON.stringify(r));
r=await call("correct_game_score_clock_v2",operator,correctionArgs());assert.ok(r.status>=200&&r.status<300,JSON.stringify(r));assert.equal(state(correction).clock,null);
assert.equal(sql("select count(*) from private.game_score_correction_audit where game_id='__clock_api_correct__'"),"1");
r=await call("publish_trusted_score_clock_v2",keeper,{});assert.ok(r.status>=400,"Private function unexpectedly exposed");
console.log("Real local Auth and PostgREST clock RPC authorization, resolution, and audit passed.");
