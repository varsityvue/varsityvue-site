-- Register the four UIL-confirmed 5A and 6A finals in published matchup order.
-- https://www.uiltexas.org/football/state
-- Inserts only missing canonical identities. No scores or submissions are written.
-- All prerequisites and collisions are checked in the same transaction as the insert.
begin;
set local lock_timeout = '5s';
create temporary table championship_schedule (
  game_id text primary key, away_slug text not null, home_slug text not null
) on commit drop;
insert into championship_schedule values
  ('2026-state-championship-5a-d2', 'mansfield-timberview', 'fort-bend-crawford'),
  ('2026-state-championship-6a-d2', 'north-crowley', 'sheldon-king'),
  ('2026-state-championship-5a-d1', 'frisco-lone-star', 'smithson-valley'),
  ('2026-state-championship-6a-d1', 'allen', 'katy');

lock table private.canonical_game_identity in share row exclusive mode;
-- Hold off scoring writes during the pre-registration activity check and insert.
-- The five-second lock timeout limits waiting on busy scoring tables.
lock table public.game_state, public.score_submissions, public.internal_score_submissions in share mode;
do $$
begin
  if exists (
    select 1 from championship_schedule r join private.canonical_game_identity c on c.game_id = r.game_id
    where (c.away_school_slug, c.home_school_slug) is distinct from (r.away_slug, r.home_slug)
  ) or exists (
    select 1 from championship_schedule r join private.canonical_game_identity c
      on c.game_id like '2026-state-championship-%' and c.game_id <> r.game_id
      and (c.away_school_slug in (r.away_slug, r.home_slug)
        or c.home_school_slug in (r.away_slug, r.home_slug))
  ) then raise exception 'Existing canonical identity conflicts with State Championship schedule'; end if;

  if exists (
    select 1 from championship_schedule r
    where not exists (select 1 from private.canonical_game_identity c where c.game_id = r.game_id)
    and (exists (select 1 from public.game_state s where s.game_id = r.game_id)
      or exists (select 1 from public.score_submissions s where s.game_id = r.game_id)
      or exists (select 1 from public.internal_score_submissions s where s.game_id = r.game_id))
  ) then raise exception 'Championship scoring activity predates registration'; end if;

  if exists (
    select 1 from championship_schedule r join public.game_state s on s.game_id = r.game_id
    where (s.away_school_slug, s.home_school_slug) is distinct from (r.away_slug, r.home_slug)
  ) then raise exception 'Existing State Championship score state has conflicting sides'; end if;

  insert into private.canonical_game_identity (game_id, away_school_slug, home_school_slug)
    select game_id, away_slug, home_slug from championship_schedule
    on conflict (game_id) do nothing;
end $$;
commit;
