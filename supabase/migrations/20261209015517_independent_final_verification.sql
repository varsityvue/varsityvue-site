begin;
-- Only database operators can authorize an origin, its upstreams, or a worker.
create table private.final_control (
  singleton boolean primary key default true check(singleton),
  revision bigint not null default 0,
  mode text not null default 'off' check(mode in ('off','shadow','publish')),
  schools text[] not null default '{}',
  shadow_hash text check(shadow_hash ~ '^[0-9a-f]{64}$'),
  publish_hash text check(publish_hash ~ '^[0-9a-f]{64}$'),
  actor uuid references public.profiles(id),
  check (shadow_hash is null or publish_hash is null or shadow_hash <> publish_hash)
);
insert into private.final_control default values;
create function private.bump_final_control() returns trigger language plpgsql set search_path='' as $$
begin new.revision:=old.revision+1; return new; end $$;
create trigger final_control_changed before update on private.final_control
 for each row execute function private.bump_final_control();
-- Frozen schedule scope, imported by an operator from the reviewed repository catalog.
-- A worker cannot mint a game date or enroll another school.
create table private.final_fixture (
 game_id text primary key references private.canonical_game_identity(game_id),
 season integer not null, kickoff timestamptz not null, away text not null, home text not null,
 check(away<>home), check(season=extract(year from kickoff at time zone 'America/Chicago'))
);
create unique index final_fixture_match on private.final_fixture(season,
 ((kickoff at time zone 'America/Chicago')::date),least(home,away),greatest(home,away));
alter table private.final_fixture enable row level security;
revoke all on private.final_fixture from public,anon,authenticated,service_role;
create table private.final_source (
  id text primary key check(id ~ '^[a-z0-9_-]{1,60}$'),
  endpoint text not null unique check(endpoint ~ '^https://[a-z0-9.-]+/[A-Za-z0-9._~/%?=&-]*$'),
  -- Include the editorial owner, reporter pool, score supplier and any upstream feed.
  lineage text[] not null check(cardinality(lineage) between 1 and 32 and array_position(lineage,null) is null and array_to_string(lineage,' ') ~ '^[a-z0-9][-a-z0-9_.]*( [a-z0-9][-a-z0-9_.]*)*$'),
  approval text not null check(length(btrim(approval)) >= 12),
  schools text[] not null,
  sportspress jsonb check(sportspress is null or jsonb_typeof(sportspress)='object'),
  retry_after timestamptz,
  enabled boolean not null default false
);
create table private.final_check (
  id uuid primary key default gen_random_uuid(), mode text not null check(mode in ('shadow','publish')),
  control_revision bigint not null, game_id text not null, fixture jsonb not null, sources jsonb not null,
  started_at timestamptz not null default clock_timestamp(), finished_at timestamptz,
  samples jsonb, decision jsonb, submission_id uuid unique references public.score_submissions(id)
);
create index final_check_game on private.final_check(game_id,mode,started_at desc);
create unique index final_check_publication on private.final_check(game_id) where submission_id is not null;
alter table private.final_check enable row level security;
alter table private.final_source enable row level security;
alter table private.final_control enable row level security;
revoke all on private.final_check,private.final_source,private.final_control from public,anon,authenticated,service_role;

create function private.final_authorized(c private.final_control, token text, requested text)
returns boolean language sql immutable set search_path='' as $$
 select coalesce(requested=c.mode and length(token) between 32 and 256 and
 encode(sha256(convert_to(token,'UTF8')),'hex')=case requested
 when 'shadow' then c.shadow_hash when 'publish' then c.publish_hash end,false)
$$;
create function private.final_sources(f jsonb) returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg((to_jsonb(s)-'retry_after') order by s.id),'[]') from private.final_source s
 where s.enabled and s.schools && array[f->>'away',f->>'home']
$$;

-- Pure policy shared by retrospective replay, shadow and the production transaction.
-- A trusted collector supplies bounded observations. The database supplies lineage and coverage.
create function private.assess_final(f jsonb, sources jsonb, samples jsonb)
returns jsonb language sql immutable set search_path='' as $$
 with registry as (
   select s->>'id' id,s->'lineage' lineage,split_part(s->>'endpoint','/',3) host
   from jsonb_array_elements(sources) s
 ), reports as (
   select r.*, samples->r.id->>'digest' digest, e,
    e->'teams'->0 a,e->'teams'->1 b
   from registry r cross join lateral jsonb_array_elements(case
    when jsonb_typeof(samples->r.id->'events')='array' then samples->r.id->'events' else '[]' end) e
 ), matched as (
   select *,case when a->>'id'=f->>'away' then a->'score' else b->'score' end away,
            case when a->>'id'=f->>'home' then a->'score' else b->'score' end home
   from reports where e->>'sport'='football' and e->>'level'='varsity'
    and e->>'state'='TX' and e->'season'=f->'season' and e->>'date'=f->>'date'
    and jsonb_typeof(e->'teams')='array' and jsonb_array_length(e->'teams')=2
    and ((a->>'id'=f->>'away' and b->>'id'=f->>'home') or
         (a->>'id'=f->>'home' and b->>'id'=f->>'away'))
 ), finals as (
   select *,jsonb_build_array(away,home) score from matched
   where e->>'status'='final' and jsonb_typeof(away)='number' and jsonb_typeof(home)='number'
    and away::text ~ '^([0-9]|[1-9][0-9]|1[0-4][0-9]|150)$'
    and home::text ~ '^([0-9]|[1-9][0-9]|1[0-4][0-9]|150)$'
 ), direct as (
   select * from finals where e->>'origin'=id and e->>'reporting'='firsthand'
    and e->'attributions'='[]'::jsonb and digest ~ '^[a-f0-9]{64}$'
    and away<>home and e->>'result'='played'
 ), scores as (select distinct score from finals),
 pairs as (select 1 from direct a join direct b on a.id<b.id and a.host<>b.host
   and a.digest<>b.digest and a.score=b.score
   where not exists(select 1 from jsonb_array_elements_text(a.lineage) x
                    where b.lineage ? x))
 select jsonb_build_object('policy',1,'status',case
   when (select count(*) from scores)>1 then 'conflict'
   when exists(select from reports where e->>'sport'='football' and e->>'state'='TX' and e->>'level'='varsity'
      and e->'season'=f->'season' and e->>'date'=f->>'date'
      and (a->>'id' in (f->>'away',f->>'home') or b->>'id' in (f->>'away',f->>'home'))
      and not coalesce((a->>'id'=f->>'away' and b->>'id'=f->>'home') or (a->>'id'=f->>'home' and b->>'id'=f->>'away'),false)) then 'identity_conflict'
   when exists(select from matched where e->>'status' in ('postponed','cancelled','forfeit','no_contest')
       or (e->>'status'='final' and (e->>'result' is distinct from 'played' or away=home))) then 'exception'
   when exists(select from registry where samples->id->>'health' is distinct from 'ok') then 'source_unavailable'
   when exists(select from matched where e->>'status' is distinct from 'final') then 'status_unconfirmed'
   when (select count(*) from matched)<>(select count(*) from finals) then 'invalid_score'
   when exists(select from pairs) then 'eligible'
   when (select count(distinct id) from direct)>1 then 'dependent_sources'
   when exists(select from finals) then 'single_or_unproven'
   else 'insufficient' end,
   'scores',coalesce((select jsonb_agg(score order by score) from scores),'[]'),
   'direct_sources',(select count(distinct id) from direct))
$$;

create function public.claim_final_checks(token text, requested text, fixtures jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c private.final_control; f jsonb; src jsonb; k timestamptz; t uuid; jobs jsonb := '[]';
begin
 select * into strict c from private.final_control where singleton for update;
 if not private.final_authorized(c,token,requested) then raise insufficient_privilege; end if;
 if jsonb_typeof(fixtures) is distinct from 'array' or jsonb_array_length(fixtures)>128 then raise exception 'Invalid fixture batch'; end if;
 for f in select value from jsonb_array_elements(fixtures) order by value->>'kickoff',value->>'id' loop
   if not (c.schools && array[f->>'away',f->>'home']) then continue; end if;
   k:=(f->>'kickoff')::timestamptz;
   if k is null or k not between now()-interval '12 hours' and now()-interval '90 minutes'
     or f->>'date' is distinct from (k at time zone 'America/Chicago')::date::text
     or f->>'season' is distinct from extract(year from k at time zone 'America/Chicago')::int::text
     or not exists(select from private.final_fixture where game_id=f->>'id' and kickoff=k and season::text=f->>'season'
       and away=f->>'away' and home=f->>'home')
     or exists(select from private.final_source where enabled and schools && array[f->>'away',f->>'home'] and retry_after>now())
     or not exists(select from private.canonical_game_identity where game_id=f->>'id'
       and away_school_slug=f->>'away' and home_school_slug=f->>'home')
     or exists(select from public.game_state where game_id=f->>'id' and
       (status in ('final','postponed','cancelled') or (kickoff_override is not null and kickoff_override<>k)))
     or exists(select from private.final_check where game_id=f->>'id' and mode=requested
       and (started_at>now()-case when now()-k<interval '150 minutes' and coalesce(decision->>'status','insufficient')='insufficient'
              then interval '15 minutes' else interval '5 minutes' end or decision->>'status' in ('eligible','published','conflict','identity_conflict','exception','owner_review')))
     or (select count(*) from private.final_check where game_id=f->>'id' and mode=requested)>=24
   then continue; end if;
   src:=private.final_sources(f);
   if jsonb_array_length(src) not between 1 and 4 then continue; end if;
   insert into private.final_check(mode,control_revision,game_id,fixture,sources) values(requested,c.revision,f->>'id',f,src) returning id into t;
   jobs:=jobs||jsonb_build_array(jsonb_build_object('ticket',t,'fixture',f,'sources',src));
   exit when jsonb_array_length(jobs)>=2;
 end loop;
 return jobs;
end $$;

create function public.finish_final_check(token text, ticket uuid, samples jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c private.final_control; j private.final_check; g public.game_state; verdict jsonb;
 score jsonb; sub uuid; h int; a int; receipt record;
begin
 select * into strict c from private.final_control where singleton for share;
 select * into j from private.final_check where id=ticket;
 if not private.final_authorized(c,token,j.mode) then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(hashtextextended(j.game_id,7319));
 select * into g from public.game_state where game_id=j.game_id for update;
 select * into strict j from private.final_check where id=ticket for update;
 if j.finished_at is not null then return j.decision; end if;
 if jsonb_typeof(samples) is distinct from 'object' or pg_column_size(samples)>131072 then raise exception 'Invalid sample batch'; end if;
 -- Source and coverage controls are rechecked after the lease. Config changes cannot promote a shadow ticket.
 lock table private.final_source in share row exclusive mode;
 -- Respect provider backoff across games and worker invocations.
 update private.final_source s set retry_after=greatest(s.retry_after,now()+make_interval(secs=>case
    when samples->s.id->>'retrySeconds' ~ '^[0-9]{1,9}$' then greatest(300,(samples->s.id->>'retrySeconds')::int)
    else 3600 end))
 where samples->s.id->>'health'='rate_limited' and exists(select from jsonb_array_elements(j.sources) x where x->>'id'=s.id);
 verdict:=private.assess_final(j.fixture,j.sources,samples);
 if c.revision<>j.control_revision or not exists(select from private.final_fixture where game_id=j.game_id
   and kickoff=(j.fixture->>'kickoff')::timestamptz and away=j.fixture->>'away' and home=j.fixture->>'home' for share)
   or j.started_at<clock_timestamp()-interval '4 minutes' or
   not(c.schools && array[j.fixture->>'away',j.fixture->>'home']) or private.final_sources(j.fixture)<>j.sources or
   not exists(select from private.canonical_game_identity where game_id=j.game_id and away_school_slug=j.fixture->>'away' and home_school_slug=j.fixture->>'home' for share)
   or (g.kickoff_override is not null and g.kickoff_override<>(j.fixture->>'kickoff')::timestamptz) then
   verdict:=verdict||'{"status":"stale_context"}';
 elsif g.status in ('final','postponed','cancelled') or g.result_type in ('forfeit','no_contest','tie') then
   verdict:=verdict||'{"status":"protected"}';
 elsif verdict->>'status'='eligible' then
   perform 1 from public.missing_score_intelligence where game_id=j.game_id for update;
   perform 1 from public.missing_score_evidence e join public.missing_score_intelligence i on i.id=e.intelligence_id
    where i.game_id=j.game_id order by e.id for update of e;
   score:=verdict->'scores'->0; a:=(score->>0)::int; h:=(score->>1)::int;
   if exists(select from private.final_check p cross join lateral jsonb_array_elements(p.decision->'scores') previous
      where p.game_id=j.game_id and previous<>score)
     or exists(select from private.final_check p where p.game_id=j.game_id
        and p.decision->>'status' in ('conflict','identity_conflict','exception','owner_review'))
     or exists(select from public.missing_score_evidence e join public.missing_score_intelligence i on i.id=e.intelligence_id
        where i.game_id=j.game_id and e.review_status in ('pending','deferred','approved') and e.away_score is not null
        and (e.away_score,e.home_score) is distinct from (a,h))
     or exists(select from public.missing_score_intelligence where game_id=j.game_id and (status='dismissed' or (status='open' and last_discovery_status='searching')))
     or exists(select from public.score_submissions where game_id=j.game_id and status='pending' and game_status='final' and (away_score,home_score) is distinct from (a,h))
     or exists(select from private.game_score_correction_audit where game_id=j.game_id)
     or (g.verified and (g.home_score>h or g.away_score>a)) then
      verdict:=verdict||'{"status":"owner_review"}';
   elsif j.mode='publish' then
     if c.actor is null or exists(select from public.user_roles where user_id=c.actor and role<>'member')
       or not exists(select from auth.users where id=c.actor and banned_until>=clock_timestamp()+interval '30 days')
       then raise exception 'A locked non-privileged automation identity is required'; end if;
     -- Ordinary pending submission and existing approval trigger; no direct game_state writes.
     insert into public.score_submissions(game_id,submitted_by,home_score,away_score,game_status,source_note,
       expected_state_updated_at,expected_state_revision,expected_state_absent)
       values(j.game_id,c.actor,h,a,'final','VarsityVue automatic final verification '||j.id,
         g.updated_at,g.score_revision,g.game_id is null) returning id into sub;
     update public.score_submissions set status='approved',reviewed_by=c.actor,review_note='Independent final reports verified.'
       where id=sub and status='pending';
     select * into strict receipt from public.game_state where game_id=j.game_id and source_submission_id=sub
       and verified and status='final' and result_type='played' and home_score=h and away_score=a
       and home_school_slug=j.fixture->>'home' and away_school_slug=j.fixture->>'away';
     verdict:=verdict||jsonb_build_object('status','published','outcome_revision',receipt.outcome_revision);
   end if;
 end if;
 update private.final_check set samples=finish_final_check.samples,decision=verdict,
   finished_at=clock_timestamp(),submission_id=sub where id=ticket;
 return verdict;
end $$;

-- Existing v2 read contract; attribution follows the currently winning submission only.
create function public.automated_final_ids() returns setof text
language sql stable security definer set search_path='' as $$
 select j.game_id from private.final_check j join public.game_state g
 on g.game_id=j.game_id and g.source_submission_id=j.submission_id
 where g.verified and g.status='final' and g.result_type='played' and j.mode='publish' and j.submission_id is not null
   and j.decision->'scores'->0=jsonb_build_array(g.away_score,g.home_score)
   and j.decision->'outcome_revision'=to_jsonb(g.outcome_revision)
$$;
create or replace function public.public_score_states_v2()
returns table(game_id text,status text,home_score integer,away_score integer,period text,clock text,
 verified boolean,kickoff_override timestamptz,result_type text,official_winner_school_slug text,
 attribution_type text,attribution_username text,verified_at timestamptz)
language sql stable security invoker set search_path='' as $$
 select s.game_id,s.status,s.home_score,s.away_score,s.period,s.clock,s.verified,s.kickoff_override,
 s.result_type,s.official_winner_school_slug,case when a.id is not null then 'automated-final' else s.attribution_type end,
 case when a.id is null then s.attribution_username end,g.verified_at
 from public.public_score_states() s join public.public_game_state g using(game_id)
 left join public.automated_final_ids() a(id) on a.id=s.game_id where g.verified and s.verified
$$;

create function public.final_verification_desk(game_filter text default null, category text default 'recent')
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not private.can_moderate_scores() then raise insufficient_privilege; end if;
 return jsonb_build_object('as_of',statement_timestamp(),'mode',(select mode from private.final_control),'sources',(select count(*) from private.final_source where enabled),
  'checks',coalesce((select jsonb_agg(to_jsonb(rows) order by started_at desc) from (
   select j.id,j.mode,j.game_id,j.started_at,j.finished_at,j.decision,j.fixture,j.submission_id,
    j.sources,j.samples,case when j.submission_id is not null then credit.id is null end as superseded
   from private.final_check j left join public.automated_final_ids() credit(id) on credit.id=j.game_id
   where (game_filter is null or j.game_id=game_filter) and case category
    when 'recent' then true when 'eligible' then j.decision->>'status'='eligible'
    when 'published' then j.submission_id is not null
    when 'exceptions' then (coalesce(j.decision->>'status','pending') not in ('published','eligible','protected'))
     and not exists(select from private.final_check newer where newer.game_id=j.game_id and newer.mode=j.mode and newer.started_at>j.started_at)
    else false end order by j.started_at desc limit 100) rows),'[]'::jsonb));
end $$;
revoke all on function private.bump_final_control(),private.final_authorized(private.final_control,text,text),private.final_sources(jsonb),
 private.assess_final(jsonb,jsonb,jsonb), public.automated_final_ids(),public.claim_final_checks(text,text,jsonb),
 public.finish_final_check(text,uuid,jsonb),public.final_verification_desk(text,text) from public,anon,authenticated,service_role;
grant execute on function public.automated_final_ids() to anon,authenticated;
grant execute on function public.claim_final_checks(text,text,jsonb),public.finish_final_check(text,uuid,jsonb) to anon;
grant execute on function public.final_verification_desk(text,text) to authenticated;
commit;
