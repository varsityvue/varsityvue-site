-- Clock-specific regression fixtures. Run only on a disposable Supabase reset.
begin;
create temp table clock_actors(label text,id uuid);
insert into clock_actors values
 ('moderator','00000000-0000-4000-8000-000000008001'),
 ('admin','00000000-0000-4000-8000-000000008002'),
 ('keeper','00000000-0000-4000-8000-000000008003'),
 ('unassigned','00000000-0000-4000-8000-000000008004'),
 ('member','00000000-0000-4000-8000-000000008005');
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
 select id,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',label||'-clock@example.invalid','!',now(),'{}','{}',now(),now() from clock_actors;
insert into public.user_roles(user_id,role) select id,
 (case when label in ('moderator','admin') then label else 'scorekeeper' end)::public.user_role
 from clock_actors where label<>'member';
insert into public.contributor_school_assignments(user_id,school_slug,assignment_role,active)
 select id,'clock-away','scorekeeper',true from clock_actors where label='keeper';
insert into private.canonical_game_identity
 select '__clock_'||n||'__','clock-away','clock-home' from unnest(array['keeper_legacy','keeper_preserve','keeper_set','keeper_clear','keeper_halftime','keeper_fail','moderator_legacy','moderator_preserve','moderator_set','moderator_final','correct_legacy','correct_preserve','correct_set','correct_final','direct']) n;
insert into public.game_state(game_id,status,home_score,away_score,period,clock,verified,verified_at,away_school_slug,home_school_slug)
 select game_id,'live',14,21,'2nd','04:00',true,now(),away_school_slug,home_school_slug
 from private.canonical_game_identity where game_id like '__clock_%';
create temp table clock_tokens as select game_id,updated_at,score_revision,outcome_revision from public.game_state where game_id like '__clock_%';
grant select on clock_actors,clock_tokens to authenticated;
-- Public wrappers only; resolve real Auth uid/active contributor/grants.
set local role authenticated;
select set_config('request.jwt.claim.sub',(select id::text from clock_actors where label='keeper'),true);
select public.submit_assigned_scorekeeper_update(game_id,14,28,'2nd','4:00',updated_at,score_revision,false)
 from clock_tokens where game_id='__clock_keeper_legacy__';
select public.submit_assigned_scorekeeper_update_clock_v2(game_id,14,28,'2nd','02:00',updated_at,score_revision,false,'preserve')
 from clock_tokens where game_id='__clock_keeper_preserve__';
select public.submit_assigned_scorekeeper_update_clock_v2(game_id,14,28,'2nd','04:00',updated_at,score_revision,false,'set')
 from clock_tokens where game_id='__clock_keeper_set__';
select public.submit_assigned_scorekeeper_update_clock_v2(game_id,14,21,'2nd','04:00',updated_at,score_revision,false,'clear')
 from clock_tokens where game_id='__clock_keeper_clear__';
select public.submit_assigned_scorekeeper_update_clock_v2(game_id,14,21,'Halftime','04:00',updated_at,score_revision,false,'set')
 from clock_tokens where game_id='__clock_keeper_halftime__';
do $$ declare t record; begin
 select * into t from clock_tokens where game_id='__clock_keeper_fail__';
 begin perform public.submit_assigned_scorekeeper_update_clock_v2(t.game_id,14,28,'3rd','04:00',t.updated_at,t.score_revision+1,false,'set'); raise exception 'stale revision accepted'; exception when sqlstate 'PT409' then null; end;
 begin perform public.submit_assigned_scorekeeper_update_clock_v2(t.game_id,14,20,'2nd','04:00',t.updated_at,t.score_revision,false,'set'); raise exception 'unconfirmed decrease accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.submit_assigned_scorekeeper_update_clock_v2(t.game_id,14,28,'2nd','15:01',t.updated_at,t.score_revision,false,'set'); raise exception 'invalid clock accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.submit_trusted_score_update_clock_v2(t.game_id,14,28,'live','2nd','04:00',null,t.updated_at,t.score_revision,false,'set'); raise exception 'keeper acquired moderator authority'; exception when insufficient_privilege then null; end;
 begin perform public.correct_game_score_clock_v2(t.game_id,t.updated_at,t.outcome_revision,'live',28,14,'2nd','04:00','forged correction','set'); raise exception 'keeper acquired correction authority'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub',(select id::text from clock_actors where label='unassigned'),true);
do $$ declare t record; begin
 select * into t from clock_tokens where game_id='__clock_keeper_fail__';
 begin perform public.submit_assigned_scorekeeper_update_clock_v2(t.game_id,14,28,'3rd','04:00',t.updated_at,t.score_revision,false,'set'); raise exception 'unassigned accepted'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub',(select id::text from clock_actors where label='moderator'),true);
select public.submit_trusted_score_update(game_id,14,21,'live','3rd','04:00',null,updated_at,score_revision,false)
 from clock_tokens where game_id='__clock_moderator_legacy__';
select public.submit_trusted_score_update_clock_v2(game_id,14,28,'live','2nd','02:00',null,updated_at,score_revision,false,'preserve')
 from clock_tokens where game_id='__clock_moderator_preserve__';
select public.submit_trusted_score_update_clock_v2(game_id,14,28,'live','3rd','0:00',null,updated_at,score_revision,false,'set')
 from clock_tokens where game_id='__clock_moderator_set__';
select public.submit_trusted_score_update_clock_v2(game_id,14,28,'final','4th','04:00',null,updated_at,score_revision,false,'set')
 from clock_tokens where game_id='__clock_moderator_final__';
select public.correct_game_score(game_id,updated_at,outcome_revision,'live',28,14,'2nd','04:00','legacy correction') from clock_tokens where game_id='__clock_correct_legacy__';
select public.correct_game_score_clock_v2(game_id,updated_at,outcome_revision,'live',21,14,'3rd','04:00','period correction','preserve') from clock_tokens where game_id='__clock_correct_preserve__';
select public.correct_game_score_clock_v2(game_id,updated_at,outcome_revision,'live',28,14,'3rd','04:00','explicit clock correction','set') from clock_tokens where game_id='__clock_correct_set__';
update public.game_state set away_score=28,updated_by=auth.uid() where game_id='__clock_direct__';
select set_config('request.jwt.claim.sub',(select id::text from clock_actors where label='admin'),true);
select public.correct_game_score_clock_v2(game_id,updated_at,outcome_revision,'final',28,14,'4th','04:00','final correction','set')
 from clock_tokens where game_id='__clock_correct_final__';
reset role;
do $$ declare wrong text; begin
 select string_agg(g.game_id,',') into wrong from public.game_state g
 join (values
 ('keeper_legacy',null),('keeper_preserve',null),('keeper_set','04:00'),('keeper_clear',null),('keeper_halftime',null),('keeper_fail','04:00'),
 ('moderator_legacy',null),('moderator_preserve',null),('moderator_set','0:00'),('moderator_final',null),
 ('correct_legacy',null),('correct_preserve',null),('correct_set','04:00'),('correct_final',null),('direct',null)
 ) e(name,clock) on g.game_id='__clock_'||e.name||'__' where g.clock is distinct from e.clock;
 if wrong is not null then raise exception 'Wrong canonical clock: %',wrong; end if;
 if (select count(*) from public.game_state where game_id like '__clock_%')<>15 then raise exception 'Fixture state count changed'; end if;
 if exists(select 1 from public.score_submissions where game_id='__clock_keeper_fail__') then raise exception 'Rejected write was recorded'; end if;
 if exists(select 1 from public.game_state where game_id in ('__clock_moderator_final__','__clock_correct_final__') and (status<>'final' or period is not null or clock is not null)) then raise exception 'FINAL timing not cleared';end if;
 if not exists(select 1 from public.game_state where game_id='__clock_keeper_halftime__' and status='live' and period='Halftime' and clock is null) then raise exception 'Halftime lost LIVE status';end if;
 if (select count(*) from private.game_score_correction_audit where game_id like '__clock_%')<>4 then raise exception 'Correction audits missing';end if;
 if exists(select 1 from public.game_state g join public.score_submissions s on s.id=g.source_submission_id
  where g.game_id like '__clock_%' and s.clock is distinct from g.clock) then raise exception 'Submission/canonical clock mismatch';end if;
 if (select count(*) from public.score_submission_events e join public.score_submissions s on e.submission_id=s.id
  where s.game_id like '__clock_%' and e.event_type='approved' and e.payload->>'publisher_bound_v1'='true')<>9 then raise exception 'Publisher corroboration mismatch';end if;
 if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like '%clock_v2' and (p.prosecdef or has_function_privilege('anon',p.oid,'execute') or not has_function_privilege('authenticated',p.oid,'execute'))) then raise exception 'v2 public grant or definer broadened';end if;
end $$;
rollback;
