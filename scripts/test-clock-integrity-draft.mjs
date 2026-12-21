import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
const migrationRoot = new URL("../supabase/migrations/", import.meta.url);
const migrations = readdirSync(migrationRoot).filter(f=>f.endsWith(".sql")&&!f.endsWith("_clock_integrity_v2.sql")).sort().map(f=>readFileSync(new URL(f,migrationRoot),"utf8"));
function definition(name) {
  const escaped=name.replaceAll(".","\\.");
  const re=new RegExp("create (?:or replace )?function "+escaped+"\\([^;]*?\\bas\\s+(\\$\\w*\\$)[\\s\\S]*?\\1\\s*;","gi");
  const matches=migrations.flatMap(s=>[...s.matchAll(re)]);
  assert.ok(matches.length,name);
  return matches.at(-1)[0];
}
const candidateFiles=readdirSync(migrationRoot).filter(f=>f.endsWith("_clock_integrity_v2.sql"));
assert.equal(candidateFiles.length,1,"Exactly one clock-integrity migration is required");
const draft=readFileSync(new URL(candidateFiles[0],migrationRoot),"utf8");
const seed=`insert into public.game_state(game_id,status,home_score,away_score,period,clock,verified,updated_at,score_revision,outcome_revision,away_school_slug,home_school_slug)
values('fixture','live',14,21,'2nd','04:00',true,'2026-10-16T23:59:00Z',7,2,'away','home')`;
const actor="00000000-0000-4000-8000-000000000001";
async function fixture() {
 const db=new PGlite();
 await db.exec(`
 create role anon; create role authenticated; create role service_role;
 create schema private; create schema auth;
 grant usage on schema private, auth to authenticated;
 create type public.user_role as enum ('admin','moderator','scorekeeper');
 create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.actor',true),'')::uuid$$;
 create function private.has_role(public.user_role) returns boolean language sql as $$select auth.uid() is not null and current_setting('test.kind',true)=$1::text$$;
 create function private.can_moderate_scores() returns boolean language sql as $$select private.has_role('admin') or private.has_role('moderator')$$;
 create function private.assigned_scorekeeper_authority(text) returns jsonb language plpgsql as $$begin
 if auth.uid() is null or not private.has_role('scorekeeper') then raise exception using errcode='42501', message='Fixture denies assignment'; end if;
 return jsonb_build_object('actor_id',auth.uid(),'school_slug','away','assignment_role','scorekeeper','active',true); end$$;
 create table public.game_state(game_id text primary key,status text,home_score integer,away_score integer,period text,clock text,source_submission_id uuid,verified boolean,verified_at timestamptz,updated_by uuid,result_type text,official_winner_school_slug text,updated_at timestamptz default now(),score_revision bigint default 0,outcome_revision bigint default 0,away_school_slug text,home_school_slug text);
 create table public.score_submissions(id uuid primary key default gen_random_uuid(),game_id text,submitted_by uuid,home_score integer,away_score integer,game_status text,period text,clock text,source_note text,status text default 'pending',reviewed_by uuid,reviewed_at timestamptz,review_note text,expected_state_updated_at timestamptz,expected_state_revision bigint,expected_state_absent boolean);
 create table public.score_submission_events(submission_id uuid,event_type text,actor_id uuid,note text,payload jsonb,created_at timestamptz default now());
 create table private.game_score_correction_audit(id bigint generated always as identity primary key,game_id text,actor_id uuid,occurred_at timestamptz,reason text,previous_state jsonb,corrected_state jsonb);
 create table private.pickem_contest_finalizations(week_id uuid,generation integer,state text,correction_audit_id bigint);
 create table private.pickem_contest_finalization_history(week_id uuid,generation integer,correction_audit_id bigint);
 create table private.pickem_winner_claims(week_id uuid,generation integer,decision text,correction_audit_id bigint);
 create table public.pickem_games(week_id uuid,game_id text);
 -- Direct edits are available only to an authenticated fixture moderator via RLS.
 grant select,update on public.game_state to authenticated;
 alter table public.game_state enable row level security;
 create policy read_state on public.game_state for select to authenticated using(true);
 create policy direct_update on public.game_state for update to authenticated using(private.can_moderate_scores()) with check(private.can_moderate_scores());
 `);
 for(const name of ["private.publish_trusted_score","public.submit_trusted_score_update","public.submit_assigned_scorekeeper_update","private.correct_game_score_base","public.correct_game_score","public.apply_score_submission_review","private.bind_score_publication_actor","private.corroborate_score_publication","private.bump_game_score_revision"]) await db.exec(definition(name));
 await db.exec(`
 -- Mirror existing legacy ACLs relevant to the candidate.
 revoke all on function private.publish_trusted_score(text,integer,integer,text,text,text,text,timestamptz,bigint,boolean,boolean,boolean) from public,anon,authenticated,service_role;
 grant execute on function private.publish_trusted_score(text,integer,integer,text,text,text,text,timestamptz,bigint,boolean,boolean,boolean) to authenticated;
 revoke all on function private.correct_game_score_base(text,timestamptz,bigint,text,integer,integer,text,text,text) from public,anon,authenticated;
 revoke all on function public.correct_game_score(text,timestamptz,bigint,text,integer,integer,text,text,text) from public,anon;
 grant execute on function public.correct_game_score(text,timestamptz,bigint,text,integer,integer,text,text,text) to authenticated;
 create trigger review before update on public.score_submissions for each row execute function public.apply_score_submission_review();
 create trigger aa_bind_score_publication_actor before insert or update on public.game_state for each row execute function private.bind_score_publication_actor();
 create trigger corroborate_score_publication before insert on public.score_submission_events for each row execute function private.corroborate_score_publication();
 create trigger game_state_bump_score_revision before update on public.game_state for each row execute function private.bump_game_score_revision();
 `);
 await db.exec(draft);
 return db;
}
const timestamp="2026-10-16T23:59:00Z";
const state=async db=>(await db.query("select status,home_score,away_score,period,clock,score_revision,outcome_revision from public.game_state where game_id='fixture'")).rows[0];
const assigned=(db,{home=14,away=21,period="2nd",clock="04:00",revision=7,confirm=false,mode="preserve",legacy=false}={})=>db.query(legacy
 ? "select public.submit_assigned_scorekeeper_update('fixture',$1,$2,$3,$4,$5,$6,$7)"
 : "select public.submit_assigned_scorekeeper_update_clock_v2('fixture',$1,$2,$3,$4,$5,$6,$7,$8)",[home,away,period,clock,timestamp,revision,confirm,...(legacy?[]:[mode])]);
const moderator=(db,{home=14,away=21,status="live",period="2nd",clock="04:00",mode="preserve",revision=7,legacy=false}={})=>db.query(legacy
 ? "select public.submit_trusted_score_update('fixture',$1,$2,$3,$4,$5,null,$6,$7,false)"
 : "select public.submit_trusted_score_update_clock_v2('fixture',$1,$2,$3,$4,$5,null,$6,$7,false,$8)",[home,away,status,period,clock,timestamp,revision,...(legacy?[]:[mode])]);
const correct=(db,{home=14,away=21,status="live",period="2nd",clock="04:00",mode="preserve",revision=2,legacy=false}={})=>db.query(legacy
 ? "select public.correct_game_score('fixture',$1,$2,$3,$4,$5,$6,$7,'test correction')"
 : "select public.correct_game_score_clock_v2('fixture',$1,$2,$3,$4,$5,$6,$7,'test correction',$8)",[timestamp,revision,status,away,home,period,clock,...(legacy?[]:[mode])]);
const cases=[
 ["legacy assigned score change drops same clock", "scorekeeper", db=>assigned(db,{away:28,legacy:true}), null],
 ["legacy moderator period change drops equivalent leading-zero clock", "moderator",db=>moderator(db,{period:"3rd",clock:"4:00",legacy:true}),null],
 ["legacy moderator distinct new observation survives", "moderator",db=>moderator(db,{away:28,clock:"03:00",legacy:true}),"03:00"],
 ["legacy same context retains submitted time", "scorekeeper",db=>assigned(db,{legacy:true,clock:"03:15"}),"03:15"],
 ["v2 preserved clock uses canonical time not requested time", "scorekeeper",db=>assigned(db,{clock:"02:00"}),"04:00"],
 ["v2 score change with preserved clock clears", "scorekeeper",db=>assigned(db,{away:28,clock:"02:00"}),null],
 ["v2 period change with preserved clock clears", "moderator",db=>moderator(db,{period:"3rd"}),null],
 ["v2 explicit same clock can be re-entered after score change", "scorekeeper",db=>assigned(db,{away:28,mode:"set"}),"04:00"],
 ["v2 zero is an explicit clock", "moderator",db=>moderator(db,{away:28,mode:"set",clock:"0:00"}),"0:00"],
 ["v2 explicit clear ignores clock", "scorekeeper",db=>assigned(db,{mode:"clear"}),null],
 ["v2 halftime always clears even with set intent", "scorekeeper",db=>assigned(db,{period:"Halftime",mode:"set"}),null],
 ["v2 final always clears", "moderator",db=>moderator(db,{status:"final",mode:"set"}),null],
 ["legacy correction drops same clock", "moderator",db=>correct(db,{home:17,legacy:true}),null],
 ["v2 correction clears on period change", "moderator",db=>correct(db,{period:"3rd"}),null],
 ["v2 correction explicit same clock permitted", "moderator",db=>correct(db,{period:"3rd",mode:"set"}),"04:00"],
 ["v2 correction status upcoming clears period and clock","moderator",db=>correct(db,{status:"upcoming",mode:"set"}),null],
 ["v2 correction admin final clears period and clock","admin",db=>correct(db,{status:"final",mode:"set"}),null],
 ["legacy direct authenticated score change drops inherited clock","moderator",db=>db.exec("update public.game_state set away_score=28,updated_by=auth.uid() where game_id='fixture'"),null],
 ["legacy direct authenticated explicit new clock survives","moderator",db=>db.exec("update public.game_state set away_score=28,clock='03:00',updated_by=auth.uid() where game_id='fixture'"),"03:00"],
 ["legacy direct authenticated unrelated metadata preserves clock","moderator",db=>db.exec("update public.game_state set updated_by=auth.uid() where game_id='fixture'"),"04:00"]
];
const failures=[
 ["assigned stale revision rejects", "scorekeeper",db=>assigned(db,{revision:6}),"PT409"],
 ["moderator stale revision rejects", "moderator",db=>moderator(db,{revision:6}),"PT409"],
 ["assigned unconfirmed decrease rejects","scorekeeper",db=>assigned(db,{away:20}),"22023"],
 ["assigned invalid clock rejects","scorekeeper",db=>assigned(db,{mode:"set",clock:"15:01"}),"22023"],
 ["v2 set needs nonblank clock","moderator",db=>moderator(db,{mode:"set",clock:null}),"22023"],
 ["v2 unknown intent rejects","moderator",db=>moderator(db,{mode:"legacy"}),"22023"],
 ["unassigned actor cannot publish","member",db=>assigned(db,{away:28}),"42501"],
 ["assigned actor cannot use trusted operator RPC","scorekeeper",db=>moderator(db,{away:28}),"42501"],
 ["assigned actor cannot use correction RPC","scorekeeper",db=>correct(db,{home:21}),"42501"],
 ["correction stale outcome revision rejects","moderator",db=>correct(db,{home:21,revision:1}),"PT409"],
 ["moderator cannot publish correction final","moderator",db=>correct(db,{status:"final"}),"42501"]
];
test("real repository function bodies with clock draft: focused disposable transaction tests",async t=>{
 const db=await fixture();
 try{
  for(const [name,kind,call,expected] of cases) await t.test(name,async()=>{
   await db.exec("begin;"+seed+";set test.actor='"+actor+"';set test.kind='"+kind+"';set local role authenticated;");
   try{
    await call(db);
    await db.exec("reset role");
    const g=await state(db);
    assert.equal(g.clock,expected);
    if(g.status!=="live") assert.equal(g.period,null);
    const s=(await db.query("select s.clock,e.payload->>'clock' approved_clock,e.payload->>'publisher_bound_v1' publisher_bound from public.score_submissions s join public.score_submission_events e on e.submission_id=s.id and e.event_type='approved'")).rows[0];
    if(name.includes("correction")) {
      const audit=(await db.query("select corrected_state->>'clock' clock,previous_state->>'clock' old_clock from private.game_score_correction_audit")).rows[0];assert.equal(audit.clock,expected);assert.equal(audit.old_clock,"04:00");
    } else if(!name.includes("direct")) {assert.equal(s.clock,expected);assert.equal(s.approved_clock,expected);assert.equal(s.publisher_bound,"true");}
   }finally{await db.exec("rollback");}
  });
  for(const [name,kind,call,code] of failures) await t.test(name,async()=>{
    await db.exec("begin;"+seed+";set test.actor='"+actor+"';set test.kind='"+kind+"';set local role authenticated;savepoint rejected;");
    try{await assert.rejects(call(db),e=>e.code===code);await db.exec("rollback to rejected;reset role;");assert.equal((await state(db)).clock,"04:00");assert.equal((await db.query("select count(*) n from public.score_submissions")).rows[0].n,0);assert.equal((await db.query("select count(*) n from private.game_score_correction_audit")).rows[0].n,0);}finally{await db.exec("rollback");}
  });
  await t.test("new entry points cannot execute as anon; role grant stays authenticated",async()=>{
    const r=await db.query("select proname,prosecdef,has_function_privilege('anon',p.oid,'execute') anon,has_function_privilege('authenticated',p.oid,'execute') authenticated from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and proname like '%clock_v2' order by proname");
    assert.equal(r.rows.length,3);for(const row of r.rows){assert.equal(row.prosecdef,false);assert.equal(row.anon,false);assert.equal(row.authenticated,true);}
  });
 }finally{await db.close();}
});
