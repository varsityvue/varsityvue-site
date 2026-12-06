-- Register the 12 state semifinals after verifying all 24 regional champions.
-- Inserts only missing canonical identities. No scores or submissions are written.
-- All prerequisites and collisions are checked in the same transaction as the insert.
begin;
set local lock_timeout = '5s';
create temporary table semifinal_schedule (
  game_id text primary key, away_slug text not null, home_slug text not null,
  away_parent text not null, home_parent text not null
) on commit drop;
insert into semifinal_schedule values
  ('2026-state-semifinal-2a-d1-1', 'panhandle', 'muenster', '2026-regional-final-2a-d1-i-1', '2026-regional-final-2a-d1-ii-1'),
  ('2026-state-semifinal-2a-d1-2', 'san-augustine', 'shiner', '2026-regional-final-2a-d1-iii-1', '2026-regional-final-2a-d1-iv-1'),
  ('2026-state-semifinal-2a-d2-1', 'gruver', 'windthorst', '2026-regional-final-2a-d2-i-1', '2026-regional-final-2a-d2-ii-1'),
  ('2026-state-semifinal-2a-d2-2', 'collinsville', 'bremond', '2026-regional-final-2a-d2-iii-1', '2026-regional-final-2a-d2-iv-1'),
  ('2026-state-semifinal-3a-d1-1', 'wall', 'gunter', '2026-regional-final-3a-d1-i-1', '2026-regional-final-3a-d1-ii-1'),
  ('2026-state-semifinal-3a-d1-2', 'columbus', 'yoakum', '2026-regional-final-3a-d1-iii-1', '2026-regional-final-3a-d1-iv-1'),
  ('2026-state-semifinal-3a-d2-1', 'canadian', 'bells', '2026-regional-final-3a-d2-i-1', '2026-regional-final-3a-d2-ii-1'),
  ('2026-state-semifinal-3a-d2-2', 'jefferson', 'east-bernard', '2026-regional-final-3a-d2-iii-1', '2026-regional-final-3a-d2-iv-1'),
  ('2026-state-semifinal-4a-d1-1', 'springtown', 'lindale', '2026-regional-final-4a-d1-i-1', '2026-regional-final-4a-d1-ii-1'),
  ('2026-state-semifinal-4a-d1-2', 'stephenville', 'comal-davenport', '2026-regional-final-4a-d1-iii-1', '2026-regional-final-4a-d1-iv-1'),
  ('2026-state-semifinal-4a-d2-1', 'carthage', 'brock', '2026-regional-final-4a-d2-ii-1', '2026-regional-final-4a-d2-i-1'),
  ('2026-state-semifinal-4a-d2-2', 'west-orange-stark', 'robinson', '2026-regional-final-4a-d2-iii-1', '2026-regional-final-4a-d2-iv-1');

lock table private.canonical_game_identity in share row exclusive mode;
-- Hold off scoring writes during the pre-registration activity check and insert.
-- The five-second lock timeout limits waiting on busy scoring tables.
lock table public.game_state, public.score_submissions, public.internal_score_submissions in share mode;
do $$
declare
  matched integer;
begin
  with required(parent, winner) as (
    select away_parent, away_slug from semifinal_schedule
    union all select home_parent, home_slug from semifinal_schedule
  )
  select count(*) into matched from required r
  join public.game_state s on s.game_id = r.parent
  join private.canonical_game_identity c on c.game_id = s.game_id
    and c.home_school_slug = s.home_school_slug and c.away_school_slug = s.away_school_slug
  where s.verified and s.status = 'final' and s.result_type = 'played'
    and s.home_score >= 0 and s.away_score >= 0 and s.home_score <> s.away_score
    and r.winner = case when s.home_score > s.away_score then s.home_school_slug else s.away_school_slug end;
  if matched <> 24 then raise exception 'Regional Final winners or score identities changed'; end if;

  if exists (
    select 1 from semifinal_schedule r join private.canonical_game_identity c on c.game_id = r.game_id
    where (c.away_school_slug, c.home_school_slug) is distinct from (r.away_slug, r.home_slug)
  ) or exists (
    select 1 from semifinal_schedule r join private.canonical_game_identity c
      on c.game_id like '2026-state-semifinal-%' and c.game_id <> r.game_id
      and (c.away_school_slug in (r.away_slug, r.home_slug)
        or c.home_school_slug in (r.away_slug, r.home_slug))
  ) then raise exception 'Existing canonical identity conflicts with State Semifinal schedule'; end if;

  if exists (
    select 1 from semifinal_schedule r
    where not exists (select 1 from private.canonical_game_identity c where c.game_id = r.game_id)
    and (exists (select 1 from public.game_state s where s.game_id = r.game_id)
      or exists (select 1 from public.score_submissions s where s.game_id = r.game_id)
      or exists (select 1 from public.internal_score_submissions s where s.game_id = r.game_id))
  ) then raise exception 'Semifinal scoring activity predates registration'; end if;

  if exists (
    select 1 from semifinal_schedule r join public.game_state s on s.game_id = r.game_id
    where (s.away_school_slug, s.home_school_slug) is distinct from (r.away_slug, r.home_slug)
  ) then raise exception 'Existing State Semifinal score state has conflicting sides'; end if;

  insert into private.canonical_game_identity (game_id, away_school_slug, home_school_slug)
    select game_id, away_slug, home_slug from semifinal_schedule
    on conflict (game_id) do nothing;
end $$;
commit;
