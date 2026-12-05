-- Additive public read contract. Both sources use the same statement snapshot.
-- No backfill. After reverting the application, DROP FUNCTION public.public_score_states_v2().
create function public.public_score_states_v2()
returns table (
  game_id text, status text, home_score integer, away_score integer,
  period text, clock text, verified boolean, kickoff_override timestamptz,
  result_type text, official_winner_school_slug text,
  attribution_type text, attribution_username text, verified_at timestamptz
)
language sql stable security invoker set search_path = '' as $$
  select s.*, g.verified_at from public.public_score_states() s
  join public.public_game_state g using (game_id)
  where g.verified and s.verified;
$$;
revoke all on function public.public_score_states_v2() from public;
grant execute on function public.public_score_states_v2() to anon, authenticated;
