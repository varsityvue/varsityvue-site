-- Score-slot registration for the first six 2026 Regional Final schedules.
-- All prerequisites and collisions are checked in the same transaction as the insert.
begin;
set local lock_timeout = '5s';
create temporary table regional_schedule (
  game_id text primary key, away_slug text not null, home_slug text not null,
  away_parent text not null, home_parent text not null
) on commit drop;
insert into regional_schedule values
  ('2026-regional-final-2a-d1-ii-1', 'mason', 'muenster', '2026-regional-semifinal-2a-d1-ii-2', '2026-regional-semifinal-2a-d1-ii-1'),
  ('2026-regional-final-2a-d2-ii-1', 'windthorst', 'santo', '2026-regional-semifinal-2a-d2-ii-1', '2026-regional-semifinal-2a-d2-ii-2'),
  ('2026-regional-final-3a-d1-i-1', 'peaster', 'wall', '2026-regional-semifinal-3a-d1-i-1', '2026-regional-semifinal-3a-d1-i-2'),
  ('2026-regional-final-3a-d2-i-1', 'canadian', 'jacksboro', '2026-regional-semifinal-3a-d2-i-1', '2026-regional-semifinal-3a-d2-i-2'),
  ('2026-regional-final-4a-d1-iii-1', 'stafford', 'stephenville', '2026-regional-semifinal-4a-d1-iii-1', '2026-regional-semifinal-4a-d1-iii-2'),
  ('2026-regional-final-4a-d2-i-1', 'graham', 'brock', '2026-regional-semifinal-4a-d2-i-1', '2026-regional-semifinal-4a-d2-i-2');

lock table private.canonical_game_identity in share row exclusive mode;
do $$
declare
  matched integer;
begin
  -- Lock the exact semifinal rows until commit. A later score correction is a separate transaction.
  perform 1 from public.game_state s
  where s.game_id in (select away_parent from regional_schedule union all select home_parent from regional_schedule)
  for share;
  with required(parent, winner) as (
    select away_parent, away_slug from regional_schedule
    union all select home_parent, home_slug from regional_schedule
  )
  select count(*) into matched from required r
  join public.game_state s on s.game_id = r.parent
  join private.canonical_game_identity c on c.game_id = s.game_id
    and c.home_school_slug = s.home_school_slug and c.away_school_slug = s.away_school_slug
  where s.verified and s.status = 'final' and s.result_type = 'played'
    and s.home_score >= 0 and s.away_score >= 0 and s.home_score <> s.away_score
    and r.winner = case when s.home_score > s.away_score then s.home_school_slug else s.away_school_slug end;
  if matched <> 12 then raise exception 'Regional Semifinal winners or score identities changed'; end if;

  if exists (
    select 1 from regional_schedule r join private.canonical_game_identity c on c.game_id = r.game_id
    where (c.away_school_slug, c.home_school_slug) is distinct from (r.away_slug, r.home_slug)
  ) or exists (
    select 1 from regional_schedule r join private.canonical_game_identity c
      on c.game_id like '2026-regional-final-%' and c.game_id <> r.game_id
      and least(c.away_school_slug,c.home_school_slug) = least(r.away_slug,r.home_slug)
      and greatest(c.away_school_slug,c.home_school_slug) = greatest(r.away_slug,r.home_slug)
  ) then raise exception 'Existing canonical identity conflicts with Regional schedule'; end if;

  if exists (
    select 1 from regional_schedule r
    where not exists (select 1 from private.canonical_game_identity c where c.game_id = r.game_id)
    and (exists (select 1 from public.game_state s where s.game_id = r.game_id)
      or exists (select 1 from public.score_submissions s where s.game_id = r.game_id)
      or exists (select 1 from public.internal_score_submissions s where s.game_id = r.game_id))
  ) then raise exception 'Regional scoring activity predates registration'; end if;

  insert into private.canonical_game_identity (game_id, away_school_slug, home_school_slug)
    select game_id, away_slug, home_slug from regional_schedule
    on conflict (game_id) do nothing;
end $$;
commit;
