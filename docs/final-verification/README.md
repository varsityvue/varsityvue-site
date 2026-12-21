# Independent final score verification

**Decision for December 9, 2026.** The verification and publication path can be reviewed and released dormant. Keep production off. Three retrospective games qualified. All three scores were correct, but we have no measured game-night arrival times or approved production source pair for De Leon or Cisco. Opening a public scoreboard and licensing its automated use are separate decisions.

## What was recovered

The December 9 audit found 629 registered game identities, 148 missing-score queue entries and 121 automated evidence records across 63 games in production. Thirty games had excerpts from more than one domain. All 121 records came from search excerpts. Twelve correction audit records existed across the database. The legacy worker starts looking four hours after kickoff and revisits a game on a two-hour cooldown. Its Brave search, moderator evidence review and missing-score queue remain in service. Candidate scores from that queue can block publication if they disagree. Excerpts contribute zero affirmative votes.

The inspected Work context, local checkouts and working trees, 243 upstream branches, draft/open PRs, repository fixtures, research files, migrations and production catalogs did not yield an unfinished autonomous final publisher or a historical replay of its rules. The normalized function bodies of the production approval trigger, owner correction and both public score readers matched the isolated pre-migration baseline. Existing evidence intake, score freshness (#208), state semifinals (#210), personalized brackets (#218), subsequent broadcast updates and the official score approval trigger provided the starting point.

## What happens at game time

1. The existing five-minute cron calls the new worker after legacy score discovery. The default mode is off. The worker considers enrolled varsity football games from 90 minutes through 12 hours after the frozen kickoff. Its default school scope is De Leon and Cisco.
2. PostgreSQL issues short-lived tickets for games whose identities, approved scope, school slugs and kickoff match the reviewed catalog. It excludes existing terminal results. The endpoint list, reporting lineage and source permission record are snapshotted for each check.
3. The worker reads approved HTTPS JSON endpoints, once per endpoint in a batch. It stores normalized candidate records, document digests, observation times, health and reporting lineage in the private evidence history. No LLM is in this path.
4. The database policy requires two separately attributable firsthand, explicitly final, ordinary played results for the same Texas varsity football matchup, Central game date and season. Each numeric score is keyed to the school. Reordering the teams is harmless. Swapping the scores creates a conflict.
5. The reports must have disjoint reviewed owner/reporter/supplier/upstream identifiers, different hosts and different raw document hashes. A syndicated or attributed result can veto a conflicting score but cannot vote. Any registered source that fails for that check prevents publication. Ambiguous status, exceptional outcomes, ties, wrong opponents on the same day and disagreement require further review.
6. In publish mode, the existing per-game transaction lock, canonical identity, current score revision, source permissions and prior evidence are rechecked. Earlier contrary observations, including shadow observations, owner corrections and opposing pending submissions hold the result. A successful transaction inserts an ordinary pending score submission, uses the existing approval trigger, verifies its canonical receipt, and records the decision together. It cannot replace an existing verified final.
7. Existing Game Centers, Games, Scoreboard, school schedules, standings, brackets and score history consume the official result. The public V2 score contract retains the freshness timestamp and adds the label “Final verified automatically by VarsityVue” only while the matching submission, score, outcome and revision remain current. A subsequent correction removes the automatic credit. Editorial school Legacy articles are separately authored.

The migration adds four private tables for controls, reviewed schedule scope, origins and decision history. It replaces the existing V2 reader with the same signature and adds narrowly scoped claim, finish, attribution and moderator-history functions. The existing score submission and game state tables remain authoritative. Moderator access permits investigation. Existing owner authorization governs final corrections. Anonymous readers can see automatic attribution on published results, but cannot read the evidence history or change controls.

## Historical replay

The 175 unique fixtures cover the 148 Scout cases, the 25 distinct De Leon/Cisco fixtures and all 24 regional finals, with overlap. Five of the queue games had a correction and no retained excerpt. Selection favors the operator’s schools, playoff coverage and the historical missing-score queue. It is not a random statewide accuracy study.

| Eligibility result | Games | Evidence |
| --- | ---: | --- |
| Eligible and correct | 3 | De Leon 42–7 over Albany, Stephenville 43–14 over Stafford and Muenster 55–48 over Mason |
| Eligible and incorrect | 0 | All three eligible results had a held-out comparison |
| Single or unproven | 125 | Includes identical scoreboard totals without documented firsthand reporting |
| Dependent sources | 1 | De Leon–Cisco game tabs resolve to the same scorekeeper and provider |
| Conflicting final scores | 2 | Madisonville–West Orange-Stark had competing 63–0 and 8–0 reports. Mason–De Leon had competing 28–6 and 21–0 reports |
| Conflicting opponent identity | 1 | Regional coverage named both Lorena and Loraine |
| Insufficient | 43 | No normalized external report in the replay |

The replay includes 168 public observations across 132 fixtures. The initial 75 were manually normalized. A further 92 dated statewide results matched on both school names, and a separately bylined game story supplied the last observation. Three qualifying pairs could be documented. Two combined a named team scorekeeper with an independently reported Big Country Preps article. The third paired Brandon McAuliffe’s game story with Paul Harris’s independently reported scoring summary. The Big Country Preps articles ran the day after each game. Public publication dates cannot establish when both results first became available. A UIL page embedding a MaxPreps widget belongs to the same reporting chain as the corresponding MaxPreps result. [MaxPreps partnership description](https://support.maxpreps.com/hc/en-us/articles/53622864961051-MaxPreps-and-the-University-Interscholastic-League-UIL)

The replay calls the same SQL policy used by the worker inside a read-only transaction. It opens the held-out answer key only after the eligibility query finishes. Albany’s comparison comes from the already published static score, the other two from the verified public score read model. Source URLs and the rationale for each reporting origin are in [replay.json](replay.json). [Scout archive summary](scout-archive.json) · [Held-out scores](held-out-finals.json)

Three of 175 screened games qualified (1.7%), or three of the 132 with normalized reports (2.3%). The remaining 172 would still need evidence or manual handling if full coverage were mandatory. There is no defensible 90% supported-coverage figure or 15-minute publication-latency result. Defining “supported” after seeing which games passed would make the eligibility metric circular.

## Isolated validation and the operator desk

A disposable PostgreSQL 17 database exercised the migration, source controls and canonical score triggers. An injected collector returned two independent simulated reports and one empty response. Shadow mode stored an eligible decision and left both canonical state and score submissions empty. A separate disposable publish exercise produced one submission and one final across two database sessions. A forced late failure rolled back both. The owner changed the winning school through the existing correction operation and the public read model changed attribution. The tests cover the freshness projection, standings and playoff advancement after correction. The current semifinals had not yet finished on the date of the audit. No postseason result was monitored prospectively.

The existing Missing Score Folder links to **Final score verification**. Choose current exceptions, shadow eligible or publication history, optionally filter by a game ID, then expand the original reporting chains. History preserves the original automatic decision after an owner correction. Expired tickets and unavailable sources remain visible. Each game links to its current public result, correction editor and official history.

[Mobile desk screenshot](desk-mobile.png) · [Desktop desk screenshot](desk-desktop.png). These screenshots use a real disposable database history and the actual component with production CSS. The matching Actions workflow additionally exercises the authenticated Next.js route and stores full-browser screenshots as an artifact.

## Source enrollment and future activation

These are instructions for a separately authorized rollout. The migration starts off with no actor, tokens, fixtures or sources.

1. Confirm the production version of the approval trigger, correction and public V2 functions, database grants and migration ledger against the tested baseline. Apply the single reviewed migration to an isolated project first. Some previously deployed migrations have different ledger identifiers from the repository. Review the SQL and schema diff before selecting or recording a migration. Avoid replaying an entire historical migration directory on production.
2. Establish two genuinely independent sources for the pilot with permission for automated retrieval, evidence retention and score republication. Record the permission reference, editorial owner, reporter pool, score supplier, syndication relationships and evidence that each source covers these schools independently. If one party is a reseller, include its upstream IDs. A native WordPress feed being public does not establish permission or independent authorship.
3. Enroll each source in private.final_source with its exact endpoint, allowed school slugs, complete lineage, permission reference in approval, and enabled flag. Review DNS/hosting and recheck after ownership or infrastructure changes. Choose either the agreed JSON contract or the SportsPress native event adapter. For SportsPress, bind leagueId, seasonId, numeric school IDs, original reporter author IDs, scoreField and season in the sportspress JSON. A paginated/incomplete response, unknown competition map or missing explicit final prevents that source from supplying a vote.
4. Generate the frozen fixture manifest with `node --import tsx scripts/final-verification-scope.ts 2027 de-leon cisco`. Review school assignments, date, kickoff and canonical registration before applying its output on that target. Update an enrollment explicitly when kickoff changes. Do not silently overwrite it.
5. Use the existing server-side cron secret and a separate random 32–256-character token for each worker mode. Store only SHA-256 token hashes (hex of UTF-8 bytes) in private.final_control. Keep the two secrets separate. Populate the allowed school array. Configure the exact database URL, the same NEXT_PUBLIC_SUPABASE_URL, its publishable key, FINAL_VERIFICATION_DATABASE, FINAL_COVERAGE_SCHOOLS (comma-separated), FINAL_SOURCE_ENDPOINTS (whitespace-separated exact URLs), and the applicable FINAL_SHADOW_TOKEN or FINAL_PUBLISH_TOKEN. Credentials embedded in URLs are unsupported. For isolated staging, set FINAL_ISOLATED_PROJECT_REF and FINAL_VERIFICATION_MODE=shadow. The worker rejects the production reference from preview and publishes only from a production worker.
6. With isolated source rights established, enable shadow in both the isolated app and private.final_control. Review every eligible result against a held-out adjudication. Log scheduled games even when no source reports. Capture first qualifying evidence time, decision/publication time, contradictory cases, moderator minutes, request counts and billed usage. Define the supported schools and games *before* each game night. Four measured De Leon/Cisco game nights fit the pilot. Review postseason fixtures only when they fall inside the established scope.
7. Only after separate release approval, deploy the reviewed commit and migration dormant. Production shadow requires its own authorization. Before any future publish activation, have an administrator establish a dedicated nonprivileged auth/profile identity banned from sign-in with at least 30 days remaining, record it as actor and verify there are no privileged roles. Confirm backup/restore and the kill switch, actual endpoint permissions, staging receipts and prospective outcomes. Set the app mode and database mode to publish only with an explicit activation decision. Pilot routing, the existing correction desk and the manual game-night workflow remain available.

The JSON contract uses an object with schema `football-finals/1` and an events array. Each event supplies sport, level, state, season, Central date, status, result, reporting, origin, attributions and exactly two school-ID/score pairs. A direct vote requires `football`, `varsity`, `TX`, `final`, `played`, `firsthand`, the enrolled publisher identifier and empty attributions. Optional recordId and same-origin permalink improve traceability. Native SportsPress additionally requires the explicit event excerpt “Final” and consistent per-team win/loss outcomes. The adapter does not infer a final from a post being published.

## Emergency stop, rollback and operating limits

An authorized database operator can stop new claims and finishes immediately at transaction commit:

```sql
update private.final_control set mode = 'off' where singleton;
```

Set FINAL_VERIFICATION_MODE=off separately and remove/rotate the affected token. An update to control increments its revision, invalidating unfinished tickets. A transaction already committed remains in official history. Disable a suspect source, inspect its affected receipts and leave the private evidence tables intact. Revert the application change through a reviewed release if needed. If a reader rollback is necessary, restore the previous public_score_states_v2 definition from the deployed freshness migration. Keeping the evidence tables preserves the investigation and the option to restore the attribution reader.

For a wrong score or winner, use the existing admin correction editor with a reason and confirm both schools, score, bracket, standings and public history afterwards. Use the existing exceptional-outcome workflow for a documented forfeit or no-contest. A full reopening of a finalized game is outside the authorized correction workflow and requires a separately reviewed recovery. A code rollback cannot retract previously delivered notifications. Do not bulk-delete official rows.

**Cost and workload.** The worker adds no scheduled service, paid provider or AI inference. With the mode off it makes zero new source requests. At most two games and four endpoints per game are checked per invocation, with 24 checks per game per mode. Two games with four distinct endpoints each could generate 192 requests over their windows in one mode. Shared endpoints are fetched once per batch. Polls use a five-minute minimum gap, an early 15-minute gap for empty results, provider retry instructions, six-second fetch timeouts and a 128 KiB per-response cap. Two games can wait for a later tick; timeouts, source availability or a late final can miss the target. Existing infrastructure has variable runtime, network and retention costs. Actual marginal dollars, publication latency and owner time saved were not measured. At five minutes per displaced manual check the three retrospective decisions represent fifteen gross minutes before exception review and source maintenance.

**Integrity boundary.** Only reviewed operators can change origins and lineage. Worker credentials and the collector remain trusted components. Hashes support comparison and investigation, not authorship proofs. Full copyrighted documents are not archived; the normalized report, endpoint, digest and decision are retained. Undisclosed common suppliers can still defeat independence, and an unavailable source sacrifices coverage in favor of a hold. Logged provider rights and a prospective independent-source pilot are prerequisites to a production go decision.

## Reproducing the checks and reviewing files

The PR workflow uses Supabase CLI 2.119.0, a freshly reset local database, the SQL integration suite, the replay, Next production build and Chromium. Run the destructive fixture setup only against a disposable loopback database. Starting with an empty migrated local Supabase instance:

```sh
PGPASSWORD=postgres FINAL_DISPOSABLE_DB=1 node --import tsx scripts/test-independent-finals.mjs
PGPASSWORD=postgres node scripts/backtest-independent-finals.mjs
node --import tsx --test lib/final-discovery.test.ts
npm run lint
npx tsc --noEmit
```

| Change | Files |
| --- | --- |
| Transaction, private tables, policy, attribution and desk read access | supabase/migrations/20261209015517_independent_final_verification.sql |
| Authorized sources, schedule selection, cron, cache invalidation | lib/final-discovery.ts, lib/final-verification-worker.ts, app/api/cron/product-emails/route.ts |
| Public credit and existing admin navigation | lib/public-score-state.ts, app/internal/score-intelligence/page.tsx |
| Filterable evidence desk | app/internal/score-intelligence/verification/page.tsx and FinalDesk.tsx |
| Scope manifest, policy replay, integration and browser verification | scripts/final-verification-scope.ts, scripts/backtest-independent-finals.mjs, scripts/test-independent-finals.mjs, scripts/browser-independent-finals.mjs, lib/final-discovery.test.ts |
| CI, source register, held-out results, aggregate archive, screenshots and rollout | .github/workflows/independent-final-verification.yml and docs/final-verification/ |
