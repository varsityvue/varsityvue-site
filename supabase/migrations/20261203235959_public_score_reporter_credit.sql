-- Snapshot the verified organization account once. Renaming another user cannot claim this credit.
create table private.score_reporting_owner (user_id uuid primary key references auth.users(id) on delete cascade);
revoke all on private.score_reporting_owner from public, anon, authenticated;
insert into private.score_reporting_owner
select id from auth.users where lower(email) = 'info@varsityvue.com' and email_confirmed_at is not null;

-- Mark only future authenticated approvals, after corroborate_score_publication binds the event.
create function private.mark_score_report_credit() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.payload := coalesce(new.payload, '{}'::jsonb) - 'report_credit_v1';
  if new.event_type = 'approved' and new.payload->>'publisher_bound_v1' = 'true' then
    new.payload := new.payload || jsonb_build_object('report_credit_v1', true);
  end if;
  return new;
end;
$$;
revoke all on function private.mark_score_report_credit() from public, anon, authenticated;
create trigger zz_mark_score_report_credit before insert on public.score_submission_events
for each row execute function private.mark_score_report_credit();

create or replace function public.public_score_states()
returns table (
  game_id text, status text, home_score integer, away_score integer,
  period text, clock text, verified boolean, kickoff_override timestamptz,
  result_type text, official_winner_school_slug text,
  attribution_type text, attribution_username text
)
language sql stable security definer set search_path = '' as $$
  with states as (
    select g.*,
      (
        select case when e.payload->>'report_credit_v1'='true' then 'report' else 'legacy' end from public.score_submissions s
        join public.score_submission_events e on e.submission_id=s.id
        where s.id=g.source_submission_id and s.game_id=g.game_id and s.status='approved'
          and s.reviewed_by=g.updated_by and e.actor_id=s.reviewed_by and e.event_type='approved'
          and e.created_at=g.verified_at and e.payload->>'publisher_bound_v1'='true'
          and s.game_status=g.status and s.home_score=g.home_score and s.away_score=g.away_score
          and s.period is not distinct from g.period and s.clock is not distinct from g.clock
          and e.payload @> jsonb_build_object('game_id',g.game_id,'game_status',g.status,
            'home_score',g.home_score,'away_score',g.away_score,'period',g.period,'clock',g.clock)
        order by e.created_at desc, e.id desc limit 1
      ) as credit_version,
      exists (
        select 1 from private.game_score_correction_audit a
        where a.game_id=g.game_id and g.source_submission_id is null
          and a.corrected_state = jsonb_build_object('status',g.status,'away_score',g.away_score,
            'home_score',g.home_score,'period',g.period,'clock',g.clock,'result_type',g.result_type,
            'official_winner_school_slug',g.official_winner_school_slug,'outcome_revision',g.outcome_revision)
      ) or exists (
        select 1 from private.game_outcome_audit a
        where a.game_id=g.game_id and a.new_outcome_revision=g.outcome_revision
          and a.new_status=g.status and a.new_verified=g.verified
          and a.new_result_type=g.result_type
          and a.new_away_score is not distinct from g.away_score
          and a.new_home_score is not distinct from g.home_score
          and a.new_official_winner_school_slug is not distinct from g.official_winner_school_slug
          and a.new_verified_at is not distinct from g.verified_at
      ) as corrected
    from public.game_state g where g.verified
  ), classified as (
    select g.*, case when g.credit_version='report' then reporter.username else p.username end as username,
      case
        when g.status='final' and g.result_type in ('forfeit','no_contest') then 'outcome'
        when g.corrected then 'correction'
        when g.credit_version='report' and g.status in ('live','final') and g.home_score is not null and g.away_score is not null then
          case when owner.user_id is not null then 'owner-report'
               when reporter.id is not null and private.is_active_member(reporter.id) then 'reporter'
               else 'none' end
        when g.status='live' and g.home_score is not null and g.away_score is not null
          and g.credit_version='legacy' and p.id is not null and private.is_active_member(p.id) then 'publisher'
        when g.status='final' and g.credit_version='legacy' and g.result_type in ('played','tie') then 'verified'
        else 'none'
      end as public_attribution
    from states g left join public.profiles p on p.id=g.updated_by
    left join public.score_submissions source on source.id=g.source_submission_id
    left join public.profiles reporter on reporter.id=source.submitted_by
    left join private.score_reporting_owner owner on owner.user_id=source.submitted_by
  )
  select g.game_id,g.status,g.home_score,g.away_score,g.period,g.clock,g.verified,
    g.kickoff_override,g.result_type,g.official_winner_school_slug,g.public_attribution,
    case when g.public_attribution in ('publisher','reporter')
      and g.username collate "C" ~ '^[a-z0-9_]{3,30}$'
      and g.username not in ('varsityvue','admin','administrator','moderator','support','official')
      then g.username else null end
  from classified g;
$$;
