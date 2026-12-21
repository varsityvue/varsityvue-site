-- DRAFT ONLY: clock-integrity v2; no migration history or deployment.
-- Explicit intent only changes timing; every existing actor, revision,
-- review, authority-evidence and Pick 'Em check remains in place.
-- Installation must be a single transaction. The drift checks must pass.
do $guard$
begin

 if md5(pg_get_functiondef('private.correct_game_score_base(text,timestamptz,bigint,text,integer,integer,text,text,text)'::regprocedure)) <> '251acc65710379e3ec892f59a84b24e7' then
  raise exception 'Clock fix preimage drift: private.correct_game_score_base';
 end if;

 if md5(pg_get_functiondef('private.publish_trusted_score(text,integer,integer,text,text,text,text,timestamptz,bigint,boolean,boolean,boolean)'::regprocedure)) <> '4f54ec11064508359a616842369818e0' then
  raise exception 'Clock fix preimage drift: private.publish_trusted_score';
 end if;

 if md5(pg_get_functiondef('public.correct_game_score(text,timestamptz,bigint,text,integer,integer,text,text,text)'::regprocedure)) <> '1e820926fde7f99bfd5c8c29ead3fbce' then
  raise exception 'Clock fix preimage drift: public.correct_game_score';
 end if;

 if md5(pg_get_functiondef('public.submit_assigned_scorekeeper_update(text,integer,integer,text,text,timestamptz,bigint,boolean)'::regprocedure)) <> '44aa553bb42cfc41712e62208749a8b9' then
  raise exception 'Clock fix preimage drift: public.submit_assigned_scorekeeper_update';
 end if;

 if md5(pg_get_functiondef('public.submit_trusted_score_update(text,integer,integer,text,text,text,text,timestamptz,bigint,boolean)'::regprocedure)) <> 'dbda5599e8b1df4a4cd65678b2e2ff2a' then
  raise exception 'Clock fix preimage drift: public.submit_trusted_score_update';
 end if;

end;
$guard$;

-- Pure resolution over the locked, authoritative old state. No data access.
create function private.resolve_confirmed_score_clock(
 p_old_status text,p_old_home integer,p_old_away integer,p_old_period text,p_old_clock text,
 p_status text,p_home integer,p_away integer,p_period text,p_clock text,p_intent text
) returns text language plpgsql immutable security invoker set search_path = '' as $function$
declare
 proposed text := nullif(btrim(p_clock),'');
 stored text := nullif(btrim(p_old_clock),'');
 same_context boolean :=
  p_old_status is not distinct from 'live' and p_old_home is not distinct from p_home
  and p_old_away is not distinct from p_away
  and nullif(btrim(p_old_period),'') is not distinct from nullif(btrim(p_period),'');
begin
 if p_intent is null or p_intent not in ('set','clear','preserve','legacy') then
  raise exception using errcode='22023',message='Invalid clock confirmation.';
 end if;
 if p_status is distinct from 'live' or lower(btrim(p_period))='halftime' then
  return null;
 end if;
 if p_intent='clear' then return null; end if;
 if p_intent='preserve' then
  -- Ignore client-supplied clock. A preserve assertion cannot introduce time.
  return case when same_context then stored else null end;
 end if;
 if p_intent='set' then
  if proposed is null then
   raise exception using errcode='22023',message='Enter a clock to confirm it.';
  end if;
  return proposed;
 end if;
 -- Legacy API clients cannot express explicit re-entry of the same clock.
 -- They can still enter a genuinely different clock, including an initial
 -- clock. Suppressing all legacy clock changes would break that contract.
 -- Treat 04:00 and 4:00 as the same inherited time.
 if not same_context and
  regexp_replace(proposed,'^0([0-9]:[0-5][0-9])$','\1') is not distinct from
  regexp_replace(stored,'^0([0-9]:[0-5][0-9])$','\1') then
  return null;
 end if;
 return proposed;
end;
$function$;

revoke all on function private.resolve_confirmed_score_clock(text,integer,integer,text,text,text,integer,integer,text,text,text) from public, anon, authenticated, service_role;
grant execute on function private.resolve_confirmed_score_clock(text,integer,integer,text,text,text,integer,integer,text,text,text) to authenticated;


CREATE FUNCTION private.publish_trusted_score_clock_v2(p_game_id text, p_home_score integer, p_away_score integer, p_game_status text, p_period text, p_clock text, p_source_note text, p_expected_state_updated_at timestamp with time zone, p_expected_state_revision bigint, p_expected_state_absent boolean, p_assigned_scorekeeper boolean, p_confirm_score_decrease boolean, p_clock_intent text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid := auth.uid(); submission uuid; authority jsonb;
 g public.game_state%rowtype; s public.score_submissions%rowtype;
begin
 if actor is null or p_assigned_scorekeeper is null then
  raise exception using errcode='42501',message='Trusted score authority required.';
 end if;
 if not p_assigned_scorekeeper and not private.can_moderate_scores() then
  raise exception using errcode='42501',message='Trusted score authority required.';
 end if;
 if p_game_status is null or p_game_status not in ('live','final') or p_away_score is null or p_home_score is null
 or p_away_score not between 0 and 150 or p_home_score not between 0 and 150
 or char_length(coalesce(p_period,''))>30 or char_length(coalesce(p_clock,''))>30
 or char_length(coalesce(p_source_note,''))>1000 then
  raise exception using errcode='22023',message='Invalid score or status.';
 end if;
 -- Halftime remains LIVE, with no running clock.
 if p_game_status='live' and btrim(p_period)='Halftime' then p_clock := null; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_game_id,7319));
 select * into g from public.game_state where game_id=p_game_id for update;
 if p_assigned_scorekeeper then
  -- Authorization is not inferred from the caller-selected path flag.
  authority := private.assigned_scorekeeper_authority(p_game_id);
  if p_game_status<>'live' or p_expected_state_absent is distinct from false or p_source_note is not null then
   raise exception using errcode='22023',message='Assigned scorekeepers may publish LIVE fields only.';
  end if;
  if p_expected_state_updated_at is null or p_expected_state_revision is null
   or g.updated_at is distinct from p_expected_state_updated_at or g.score_revision is distinct from p_expected_state_revision then
   raise exception using errcode = 'PT409',message='Game changed — review the current score.';
  end if;
  if nullif(btrim(p_period),'') is not null and btrim(p_period) !~ '^(1st|2nd|Halftime|3rd|4th|OT|OT[2-9][0-9]*)$' then
   raise exception using errcode='22023',message='Choose a valid quarter, halftime, or overtime period.';
  end if;
  -- Optional football clock: 0:00 through 15:00, seconds 00–59.
  if nullif(btrim(p_clock),'') is not null and btrim(p_clock) !~ '^((0?[0-9]|1[0-4]):[0-5][0-9]|15:00)$' then
   raise exception using errcode='22023',message='Use a game clock from 0:00 through 15:00 (minutes:seconds).';
  end if;
  if (p_home_score<g.home_score or p_away_score<g.away_score) and p_confirm_score_decrease is distinct from true then
   raise exception using errcode='22023',message='Confirm the score decrease before publishing.';
  end if;
 end if;
 -- Authoritative clock handling runs under the same game lock.
 p_clock := private.resolve_confirmed_score_clock(g.status,g.home_score,g.away_score,g.period,g.clock,
  p_game_status,p_home_score,p_away_score,p_period,p_clock,p_clock_intent);
 insert into public.score_submissions(game_id,submitted_by,home_score,away_score,game_status,period,clock,source_note,
 expected_state_updated_at,expected_state_revision,expected_state_absent)
 values(p_game_id,actor,p_home_score,p_away_score,p_game_status,
 case when p_game_status='live' then nullif(btrim(p_period),'') else null end,
 case when p_game_status='live' then nullif(btrim(p_clock),'') else null end,
 nullif(btrim(p_source_note),''),p_expected_state_updated_at,p_expected_state_revision,p_expected_state_absent)
 returning id into submission;
 if p_assigned_scorekeeper then
  insert into public.score_submission_events(submission_id,event_type,actor_id,note,payload)
  values(submission,'note_added',actor,'Assigned scorekeeper LIVE publication authorization.',
   jsonb_build_object('kind','assigned_scorekeeper_authority_v1','submission_id',submission,'authority',authority,
   'home_score',p_home_score,'away_score',p_away_score,'period',nullif(btrim(p_period),''),'clock',nullif(btrim(p_clock),'')));
 end if;
 -- The existing review trigger remains the sole canonical publication mechanism.
 update public.score_submissions set status='approved',reviewed_by=actor,
 review_note='Approved at submission by trusted score authority.' where id=submission and status='pending';
 select * into s from public.score_submissions where id=submission;
 select * into g from public.game_state where game_id=p_game_id;
 if s.status<>'approved' or s.submitted_by is distinct from actor or s.reviewed_by is distinct from actor
 or g.source_submission_id is distinct from submission or g.updated_by is distinct from actor or not g.verified
 or g.status is distinct from p_game_status or g.home_score is distinct from p_home_score or g.away_score is distinct from p_away_score
 or g.period is distinct from s.period or g.clock is distinct from s.clock then
  raise exception using errcode='55000',message='Trusted publication verification failed.';
 end if;
 if p_assigned_scorekeeper and not exists(select 1 from public.score_submission_events e
  where e.submission_id=submission and e.event_type='approved' and e.actor_id=actor and e.payload->>'publisher_bound_v1'='true') then
  raise exception using errcode='55000',message='Assigned publisher corroboration failed.';
 end if;
 return submission;
end $function$
;

revoke all on function private.publish_trusted_score_clock_v2(text,integer,integer,text,text,text,text,timestamptz,bigint,boolean,boolean,boolean,text) from public, anon, authenticated, service_role;
grant execute on function private.publish_trusted_score_clock_v2(text,integer,integer,text,text,text,text,timestamptz,bigint,boolean,boolean,boolean,text) to authenticated;


CREATE OR REPLACE FUNCTION private.publish_trusted_score(p_game_id text, p_home_score integer, p_away_score integer, p_game_status text, p_period text, p_clock text, p_source_note text, p_expected_state_updated_at timestamp with time zone, p_expected_state_revision bigint, p_expected_state_absent boolean, p_assigned_scorekeeper boolean, p_confirm_score_decrease boolean)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 return private.publish_trusted_score_clock_v2(p_game_id,p_home_score,p_away_score,p_game_status,p_period,p_clock,p_source_note,p_expected_state_updated_at,p_expected_state_revision,p_expected_state_absent,p_assigned_scorekeeper,p_confirm_score_decrease,'legacy');
end;
$function$
;

CREATE FUNCTION public.submit_trusted_score_update_clock_v2(p_game_id text, p_home_score integer, p_away_score integer, p_game_status text, p_period text, p_clock text, p_source_note text, p_expected_state_updated_at timestamp with time zone, p_expected_state_revision bigint, p_expected_state_absent boolean, p_clock_intent text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or not private.can_moderate_scores() then
  raise exception using errcode='42501',message='Trusted score authority required.';
 end if;
 if p_clock_intent is null or p_clock_intent not in ('set','clear','preserve') then
  raise exception using errcode='22023',message='Invalid clock confirmation.';
 end if;
 return private.publish_trusted_score_clock_v2(p_game_id,p_home_score,p_away_score,p_game_status,p_period,p_clock,p_source_note,
 p_expected_state_updated_at,p_expected_state_revision,p_expected_state_absent,false,false,p_clock_intent);
end $function$
;

revoke all on function public.submit_trusted_score_update_clock_v2(text,integer,integer,text,text,text,text,timestamptz,bigint,boolean,text) from public, anon, authenticated, service_role;
grant execute on function public.submit_trusted_score_update_clock_v2(text,integer,integer,text,text,text,text,timestamptz,bigint,boolean,text) to authenticated;


CREATE FUNCTION public.submit_assigned_scorekeeper_update_clock_v2(p_game_id text, p_home_score integer, p_away_score integer, p_period text, p_clock text, p_expected_state_updated_at timestamp with time zone, p_expected_state_revision bigint, p_confirm_score_decrease boolean, p_clock_intent text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if p_clock_intent is null or p_clock_intent not in ('set','clear','preserve') then
  raise exception using errcode='22023',message='Invalid clock confirmation.';
 end if;
 return private.publish_trusted_score_clock_v2(p_game_id,p_home_score,p_away_score,'live',p_period,p_clock,null,
 p_expected_state_updated_at,p_expected_state_revision,false,true,p_confirm_score_decrease,p_clock_intent);
end $function$
;

revoke all on function public.submit_assigned_scorekeeper_update_clock_v2(text,integer,integer,text,text,timestamptz,bigint,boolean,text) from public, anon, authenticated, service_role;
grant execute on function public.submit_assigned_scorekeeper_update_clock_v2(text,integer,integer,text,text,timestamptz,bigint,boolean,text) to authenticated;


CREATE FUNCTION private.correct_game_score_base_clock_v2(p_game_id text, p_expected_updated_at timestamp with time zone, p_expected_outcome_revision bigint, p_status text, p_away_score integer, p_home_score integer, p_period text, p_clock text, p_reason text, p_clock_intent text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor_id uuid := auth.uid();
  stored public.game_state%rowtype;
  next_result text;
  next_period text := nullif(btrim(p_period), '');
  next_clock text := nullif(btrim(p_clock), '');
  reason text := nullif(btrim(p_reason), '');
  changed_at timestamptz := clock_timestamp();
begin
  if actor_id is null or not (private.has_role('moderator'::public.user_role) or private.has_role('admin'::public.user_role)) then
    raise exception using errcode = '42501', message = 'Score correction requires a moderator or administrator.';
  end if;
  if nullif(btrim(p_game_id), '') is null or p_expected_updated_at is null or p_expected_outcome_revision is null then
    raise exception using errcode = '22023', message = 'A game and current revision are required.';
  end if;
  if p_status not in ('upcoming', 'live', 'final') or p_away_score is null or p_home_score is null
     or p_away_score < 0 or p_home_score < 0 or p_away_score > 150 or p_home_score > 150
     or char_length(coalesce(next_period, '')) > 30 or char_length(coalesce(next_clock, '')) > 30
     or reason is null or char_length(reason) > 500 then
    raise exception using errcode = '22023', message = 'Invalid score, state, period, clock, or correction reason.';
  end if;
  select state.* into stored from public.game_state state where state.game_id = p_game_id for update;
  if not found or stored.verified is not true or stored.status not in ('upcoming', 'scheduled', 'live', 'final') then
    raise exception using errcode = '22023', message = 'Only an existing verified playable game may be corrected.';
  end if;
  if stored.updated_at is distinct from p_expected_updated_at or stored.outcome_revision <> p_expected_outcome_revision then
    raise exception using errcode = 'PT409', message = 'Game changed after opening the editor. Refresh and review it again.';
  end if;
  if (stored.status = 'final' or p_status = 'final') and not private.has_role('admin'::public.user_role) then
    raise exception using errcode = '42501', message = 'Only an administrator may set or correct a final score.';
  end if;
  if stored.status = 'final' and p_status <> 'final' then
    raise exception using errcode = '22023', message = 'A finalized result cannot be reopened from score correction.';
  end if;
  if stored.result_type in ('forfeit', 'no_contest') then
    raise exception using errcode = '22023', message = 'Use the canonical outcome editor for an exceptional result.';
  end if;
  if p_status = 'final' and (stored.away_school_slug is null or stored.home_school_slug is null or stored.away_school_slug = stored.home_school_slug) then
    raise exception using errcode = '22023', message = 'Final requires complete canonical team identity.';
  end if;
  next_clock := private.resolve_confirmed_score_clock(stored.status,stored.home_score,stored.away_score,
    stored.period,stored.clock,p_status,p_home_score,p_away_score,p_period,p_clock,p_clock_intent);
  if p_status <> 'live' then next_period := null; end if;
  if p_status = 'final' then
    next_result := case when p_away_score = p_home_score then 'tie' else 'played' end;
  else
    next_result := null;
  end if;
  if stored.status is not distinct from p_status and stored.away_score is not distinct from p_away_score
    and stored.home_score is not distinct from p_home_score and stored.period is not distinct from next_period
    and stored.clock is not distinct from next_clock and stored.result_type is not distinct from next_result then
    raise exception using errcode = '22023', message = 'Nothing changed.';
  end if;
  update public.game_state set status = p_status, away_score = p_away_score, home_score = p_home_score,
    period = next_period, clock = next_clock, result_type = next_result,
    official_winner_school_slug = null,
    outcome_revision = stored.outcome_revision + 1,
    source_submission_id = null,
    verified = true, verified_at = case when p_status = 'final' and stored.status <> 'final' then changed_at else stored.verified_at end,
    updated_by = actor_id, updated_at = changed_at
  where game_id = p_game_id;
  insert into private.game_score_correction_audit(game_id, actor_id, occurred_at, reason, previous_state, corrected_state)
  select p_game_id, actor_id, changed_at, reason,
    jsonb_build_object('status', stored.status, 'away_score', stored.away_score, 'home_score', stored.home_score,
      'period', stored.period, 'clock', stored.clock, 'result_type', stored.result_type,
      'official_winner_school_slug', stored.official_winner_school_slug, 'outcome_revision', stored.outcome_revision),
    jsonb_build_object('status', state.status, 'away_score', state.away_score, 'home_score', state.home_score,
      'period', state.period, 'clock', state.clock, 'result_type', state.result_type,
      'official_winner_school_slug', state.official_winner_school_slug, 'outcome_revision', state.outcome_revision)
  from public.game_state state where state.game_id = p_game_id;
end;
$function$
;

revoke all on function private.correct_game_score_base_clock_v2(text,timestamptz,bigint,text,integer,integer,text,text,text,text) from public, anon, authenticated, service_role;


CREATE OR REPLACE FUNCTION private.correct_game_score_base(p_game_id text, p_expected_updated_at timestamp with time zone, p_expected_outcome_revision bigint, p_status text, p_away_score integer, p_home_score integer, p_period text, p_clock text, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 perform private.correct_game_score_base_clock_v2(p_game_id,p_expected_updated_at,p_expected_outcome_revision,p_status,p_away_score,p_home_score,p_period,p_clock,p_reason,'legacy');
end;
$function$
;

CREATE FUNCTION private.correct_game_score_clock_v2(p_game_id text, p_expected_updated_at timestamp with time zone, p_expected_outcome_revision bigint, p_status text, p_away_score integer, p_home_score integer, p_period text, p_clock text, p_reason text, p_clock_intent text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare audit_id bigint; affected_weeks uuid[];
begin
  if auth.uid() is null or not (private.has_role('moderator'::public.user_role) or private.has_role('admin'::public.user_role)) then
    raise exception using errcode='42501', message='Score correction requires a moderator or administrator.';
  end if;
  select array_agg(distinct f.week_id) into affected_weeks
    from private.pickem_contest_finalizations f join public.pickem_games g on g.week_id=f.week_id
    where g.game_id=p_game_id and f.state='current';
  perform 1 from private.pickem_contest_finalizations f
    where f.week_id=any(affected_weeks) order by f.week_id for update;
  perform private.correct_game_score_base_clock_v2(p_game_id,p_expected_updated_at,p_expected_outcome_revision,
    p_status,p_away_score,p_home_score,p_period,p_clock,p_reason,p_clock_intent);
  select id into audit_id from private.game_score_correction_audit
    where game_id=p_game_id order by id desc limit 1;
  update private.pickem_contest_finalizations set correction_audit_id=audit_id
    where week_id=any(affected_weeks) and state<>'current' and correction_audit_id is null;
  update private.pickem_contest_finalization_history h set correction_audit_id=audit_id
    from private.pickem_contest_finalizations f where h.week_id=f.week_id
      and h.generation=f.generation and h.week_id=any(affected_weeks)
      and f.state<>'current' and h.correction_audit_id is null;
  update private.pickem_winner_claims c set correction_audit_id=audit_id
    from private.pickem_contest_finalizations f where c.week_id=f.week_id
      and c.generation=f.generation and c.week_id=any(affected_weeks)
      and f.state='superseded' and c.decision='superseded'
      and c.correction_audit_id is null;
end; $function$
;

revoke all on function private.correct_game_score_clock_v2(text,timestamptz,bigint,text,integer,integer,text,text,text,text) from public, anon, authenticated, service_role;
grant execute on function private.correct_game_score_clock_v2(text,timestamptz,bigint,text,integer,integer,text,text,text,text) to authenticated;


CREATE OR REPLACE FUNCTION public.correct_game_score(p_game_id text, p_expected_updated_at timestamp with time zone, p_expected_outcome_revision bigint, p_status text, p_away_score integer, p_home_score integer, p_period text, p_clock text, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 perform private.correct_game_score_clock_v2(p_game_id,p_expected_updated_at,p_expected_outcome_revision,p_status,p_away_score,p_home_score,p_period,p_clock,p_reason,'legacy');
end;
$function$
;

CREATE FUNCTION public.correct_game_score_clock_v2(p_game_id text, p_expected_updated_at timestamp with time zone, p_expected_outcome_revision bigint, p_status text, p_away_score integer, p_home_score integer, p_period text, p_clock text, p_reason text, p_clock_intent text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY INVOKER
 SET search_path TO ''
AS $function$
begin
 if p_clock_intent is null or p_clock_intent not in ('set','clear','preserve') then
  raise exception using errcode='22023',message='Invalid clock confirmation.';
 end if;
 perform private.correct_game_score_clock_v2(p_game_id,p_expected_updated_at,p_expected_outcome_revision,
  p_status,p_away_score,p_home_score,p_period,p_clock,p_reason,p_clock_intent);
end;
$function$;

revoke all on function public.correct_game_score_clock_v2(text,timestamptz,bigint,text,integer,integer,text,text,text,text) from public, anon, authenticated, service_role;
grant execute on function public.correct_game_score_clock_v2(text,timestamptz,bigint,text,integer,integer,text,text,text,text) to authenticated;


create function private.guard_direct_authenticated_score_clock()
returns trigger language plpgsql security invoker set search_path = '' as $function$
begin
 if current_user='authenticated' and (
   new.status is distinct from old.status or new.home_score is distinct from old.home_score
   or new.away_score is distinct from old.away_score or new.period is distinct from old.period
   or new.clock is distinct from old.clock) then
  new.clock := private.resolve_confirmed_score_clock(old.status,old.home_score,old.away_score,old.period,old.clock,
    new.status,new.home_score,new.away_score,new.period,new.clock,'legacy');
 end if;
 return new;
end;
$function$;
revoke all on function private.guard_direct_authenticated_score_clock() from public,anon,authenticated,service_role;
create trigger ab_guard_direct_authenticated_score_clock
before update on public.game_state for each row execute function private.guard_direct_authenticated_score_clock();
