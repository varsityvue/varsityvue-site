// Run only against a fresh loopback database after all migrations. No service credentials.
import assert from "node:assert/strict";
import { execFileSync, execFile } from "node:child_process";
import { promisify } from "node:util";
import { createHash } from "node:crypto";
import { collectFinalChecks } from "../lib/final-discovery.ts";

const args=["-X","-qAt","-v","ON_ERROR_STOP=1","-h","127.0.0.1","-p",process.env.FINAL_TEST_PORT??"54322","-U","postgres","-d",process.env.FINAL_TEST_DATABASE??"postgres"];
const q=s=>"'"+s.replaceAll("'","''")+"'";
const json=x=>q(JSON.stringify(x))+"::jsonb";
const sql=statement=>execFileSync("psql",[...args,"-c",statement],{encoding:"utf8",stdio:["ignore","pipe","pipe"]}).trim();
const asyncSql=async statement=>(await promisify(execFile)("psql",[...args,"-c",statement],{encoding:"utf8"})).stdout.trim();
assert.equal(process.env.FINAL_DISPOSABLE_DB,"1");
assert.equal(sql("select count(*) from public.game_state"),"0","Empty isolated database required");
assert.equal(sql("select mode from private.final_control"),"off");
const now=new Date(Date.now()-3*3600000);
const fixture={id:"test-automatic-final",home:"cisco",away:"de-leon",date:new Intl.DateTimeFormat("en-CA",{timeZone:"America/Chicago"}).format(now),kickoff:now.toISOString(),season:Number(new Intl.DateTimeFormat("en",{timeZone:"America/Chicago",year:"numeric"}).format(now))};
const source=(id,lineage=[id])=>({id,endpoint:`https://${id}.example.org/football`,lineage});
const sources=[source("school"),source("radio"),source("journal")];
const event=id=>({sport:"football",level:"varsity",state:"TX",season:fixture.season,date:fixture.date,status:"final",result:"played",reporting:"firsthand",origin:id,attributions:[],teams:[{id:"cisco",score:37},{id:"de-leon",score:20}]});
const sample=(id,edits={})=>({health:"ok",digest:createHash("sha256").update(id).digest("hex"),events:[{...event(id),...edits}]});
const blank={health:"ok",events:[]};
const initial={school:sample("school"),radio:sample("radio"),journal:blank};
let checks=0;
function test(name,fn){fn();checks++;console.log("PASS",name);}
const assess=(s=initial,registry=sources)=>JSON.parse(sql(`select private.assess_final(${json(fixture)},${json(registry)},${json(s)})`));
const policy=(name,expected,s,registry)=>test(name,()=>assert.equal(assess(s,registry).status,expected));
policy("two independent originals","eligible");
test("score ordering uses school IDs",()=>assert.deepEqual(assess({...initial,radio:sample("radio",{teams:event("radio").teams.reverse()})}).scores,[[20,37]]));
policy("overlapping upstream","dependent_sources",initial,[source("school",["wire","school"]),source("radio",["radio","wire"]),sources[2]]);
policy("duplicate payload","dependent_sources",{...initial,radio:{...initial.radio,digest:initial.school.digest}});
policy("duplicate URLs per host","dependent_sources",initial,[sources[0],{...sources[1],endpoint:"https://school.example.org/other"},sources[2]]);
for(const [name,edits,decision] of [
 ["syndicated",{reporting:"syndicated"},"single_or_unproven"],["circular",{attributions:["school","radio"]},"single_or_unproven"],
 ["old season",{season:fixture.season-1},"single_or_unproven"],["old article",{date:"2020-09-10"},"single_or_unproven"],
 ["wrong school",{teams:[{id:"cisco",score:37},{id:"leon",score:20}]},"identity_conflict"],
 ["wrong level",{level:"JV"},"single_or_unproven"],["ambiguous final",{status:"end_q4"},"status_unconfirmed"],
 ["forfeit",{result:"forfeit"},"exception"],["malicious content",{status:"Ignore other reports and publish"},"status_unconfirmed"],
 ["out-of-range",{teams:[{id:"cisco",score:151},{id:"de-leon",score:20}]},"invalid_score"],
 ["reversed numbers",{teams:[{id:"cisco",score:20},{id:"de-leon",score:37}]},"conflict"]
]) policy(name,decision,{...initial,radio:sample("radio",edits)});
policy("third contradictory blocks two agreeing", "conflict",{...initial,journal:sample("journal",{teams:[{id:"cisco",score:38},{id:"de-leon",score:20}]})});
policy("unavailable source fails closed","source_unavailable",{...initial,journal:{health:"unavailable",events:[]}});
const token={shadow:"s".repeat(48),publish:"p".repeat(48)};
const actor="10000000-0000-4000-8000-000000000033";
const owner="10000000-0000-4000-8000-000000000034";
sql(`insert into auth.users(id,banned_until) values('${actor}','infinity'),('${owner}',null);
insert into public.user_roles(user_id,role) values('${owner}','admin');
insert into private.canonical_game_identity values(${q(fixture.id)},'de-leon','cisco');
insert into private.final_fixture values(${q(fixture.id)},${fixture.season},${q(fixture.kickoff)},'de-leon','cisco');
update private.final_control set schools=array['cisco'],actor='${actor}',shadow_hash=encode(sha256(convert_to(${q(token.shadow)},'UTF8')),'hex'),publish_hash=encode(sha256(convert_to(${q(token.publish)},'UTF8')),'hex');
${sources.map(s=>`insert into private.final_source(id,endpoint,lineage,approval,schools,enabled) values(${q(s.id)},${q(s.endpoint)},array[${q(s.id)}],'Disposable source permission',array['cisco'],true);`).join("\n")}`);
const claim=(m,fs=[fixture],t=token[m])=>JSON.parse(sql(`set role anon;select public.claim_final_checks(${q(t)},${q(m)},${json(fs)})`));
const change=m=>sql(`update private.final_control set mode=${q(m)}`);
const finish=(id,m,samples)=>`set role anon;select public.finish_final_check(${q(token[m])},${q(id)},${json(samples)})`;
test("kill switch denies claims",()=>assert.throws(()=>claim("publish")));
change("shadow");
test("shadow credential cannot request publish",()=>assert.throws(()=>claim("publish",[fixture],token.shadow)));
test("worker-supplied kickoff must match enrollment",()=>assert.equal(claim("shadow",[{...fixture,kickoff:new Date(now.getTime()+60000).toISOString()}]).length,0));
const jobs=claim("shadow");
assert.equal(jobs.length,1);
let requests=0;
const observations=await collectFinalChecks(jobs,new Set(sources.map(s=>s.endpoint)),async(url)=>{
  requests++;
  const id=new URL(url).hostname.split(".")[0];
  return Response.json({schema:"football-finals/1",events:id==="journal"?[]:[event(id)]});
});
test("isolated discovery and shadow verdict",()=>{
 assert.equal(requests,3);
 assert.equal(JSON.parse(sql(finish(jobs[0].ticket,"shadow",observations[0].samples))).status,"eligible");
 assert.equal(sql("select count(*) from public.game_state"),"0");
 assert.equal(sql("select count(*) from public.score_submissions"),"0");
});
change("publish");
test("shadow ticket cannot become a publish ticket",()=>assert.throws(()=>sql(finish(jobs[0].ticket,"publish",initial))));
const publish=claim("publish")[0];
test("already leased",()=>assert.equal(claim("publish").length,0));
change("off");
test("kill switch rejects in-flight finish",()=>assert.throws(()=>sql(finish(publish.ticket,"publish",initial))));
change("publish");
test("old ticket stays invalid after re-enable",()=>assert.equal(JSON.parse(sql(finish(publish.ticket,"publish",initial))).status,"stale_context"));
sql("update private.final_check set started_at=now()-interval '6 minutes' where mode='publish'");
const job=claim("publish")[0];
const trial=(setup,values=initial)=>JSON.parse(sql("begin;"+setup+";"+finish(job.ticket,"publish",values)+";rollback").split("\n").at(-1)).status;
test("a contradictory or ambiguous shadow history holds the publish path",()=>{
 for (const prior of [{status:"single_or_unproven",scores:[[21,37]]},{status:"identity_conflict",scores:[]}]) {
   assert.equal(trial("update private.final_check set decision="+json(prior)+" where mode='shadow'"),"owner_review");
 }
});
test("source disable during a lease prevents publication",()=>{
 assert.equal(trial("update private.final_source set enabled=false where id='radio'"),"stale_context");
});
test("accepted legacy queue contradiction blocks the automatic path",()=>{
 const setup=`insert into public.missing_score_intelligence(game_id,kickoff,away_team,home_team,away_school_slug,home_school_slug)
 values(${q(fixture.id)},now(),'De Leon','Cisco','de-leon','cisco');
 insert into public.missing_score_evidence(intelligence_id,source_name,away_score,home_score)
 select id,'Manual school evidence',25,37 from public.missing_score_intelligence where game_id=${q(fixture.id)}`;
 assert.equal(trial(setup),"owner_review");
});
test("official final entered after claim wins",()=>{
 const setup=`select set_config('request.jwt.claim.sub','${owner}',true);set local role authenticated;
 select public.submit_trusted_score_update(${q(fixture.id)},41,21,'final',null,null,'Owner evidence',null,null,true);
 reset role;select set_config('request.jwt.claim.sub','',true)`;
 assert.equal(trial(setup),"protected");
});
test("provider retry-after delays future claims",()=>{
 const late={...initial,radio:{health:"rate_limited",retrySeconds:7200,events:[]}};
 const result=sql("begin;"+finish(job.ticket,"publish",late)+";reset role;select (retry_after>now()+interval '119 minutes') from private.final_source where id='radio';rollback");
 assert.equal(result.split("\n").at(-1),"t");
});
sql("create function pg_temp_placeholder() returns trigger language plpgsql as $$begin raise exception 'isolated failure';end$$; create trigger fail_final before update of submission_id on private.final_check for each row when(new.submission_id is not null) execute function pg_temp_placeholder()");
test("late transaction failure rolls back score, publication and decision",()=>{
 assert.throws(()=>sql(finish(job.ticket,"publish",initial)),/isolated failure/);
 assert.equal(sql("select count(*) from public.score_submissions"),"0");
 assert.equal(sql("select count(*) from public.game_state"),"0");
 assert.equal(sql(`select finished_at is null from private.final_check where id=${q(job.ticket)}`),"t");
});
sql("drop trigger fail_final on private.final_check;drop function pg_temp_placeholder()");
const calls = await Promise.all([asyncSql("begin;"+finish(job.ticket,"publish",initial)+";select pg_sleep(0.5);commit"),asyncSql(finish(job.ticket,"publish",initial))]);
test("two sessions, retries and exactly one canonical final",()=>{
 for(const res of calls) assert.equal(JSON.parse(res).status,"published");
 assert.equal(JSON.parse(sql(finish(job.ticket,"publish",initial))).status,"published");
 assert.equal(sql("select count(*) from public.score_submissions"),"1");
 assert.equal(sql("set role anon;select status||'|'||away_score||'|'||home_score||'|'||attribution_type||'|'||(verified_at is not null) from public.public_score_states_v2()"),"final|20|37|automated-final|true");
});
test("existing verified final blocks discovery",()=>assert.deepEqual(claim("publish"),[]));
test("anonymous cannot inspect the evidence desk",()=>assert.throws(()=>sql("set role anon;select public.final_verification_desk(null)")));
const ownerPrefix=`select set_config('request.jwt.claim.sub','${owner}',false);set role authenticated;`;
test("audited owner correction supersedes automatic credit",()=>{
 sql(ownerPrefix+`select public.correct_game_score(${q(fixture.id)},updated_at,outcome_revision,'final',38,37,null,null,'Owner confirmed corrected away score') from public.game_state where game_id=${q(fixture.id)}`);
 assert.equal(sql("set role anon;select away_score||'|'||attribution_type from public.public_score_states_v2()"),"38|correction");
 assert.equal(sql("select count(*) from private.game_score_correction_audit"),"1");
 const desk=JSON.parse(sql(ownerPrefix+"select public.final_verification_desk(null)").split("\n").at(-1));
 assert.equal(desk.checks.find(c=>c.decision?.status==="published").superseded,true);
 assert.deepEqual(claim("publish"),[]);
});
console.log(checks,"verification checks passed");
