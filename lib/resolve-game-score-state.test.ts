import test from 'node:test';
import assert from 'node:assert/strict';
import {getGameById,getGames} from './games';
import {applyGameState} from './resolve-game-score-state';
import {getGamePresentation} from './game-presentation';
import {buildBracketLayout} from './playoff-bracket-layout';
import type {PublicScoreState} from './public-score-state';
const game=getGameById('de-leon-vs-alvord-2026-bi-district')!;
const state=(patch:Partial<PublicScoreState>={}):PublicScoreState=>({game_id:game.id,status:'final',home_score:40,away_score:24,period:null,clock:null,verified:true,kickoff_override:null,result_type:'played',official_winner_school_slug:null,...patch});
test('all 32 reviewed first-round finals survive absent production score state',()=>{
 const nodes=buildBracketLayout('2A-D1',getGames()).nodes.filter(n=>n.round===0);
 assert.equal(nodes.length,32);assert.ok(nodes.every(n=>getGamePresentation(n.game!).kind==='verified_final'));
 assert.ok(nodes.every(n=>applyGameState(n.game!).publicScoreVerified));
});
test('missing, unverified and incomplete score states cannot erase or splice a reviewed final',()=>{
 for(const value of [undefined,state({verified:false,home_score:0,away_score:0,status:'live'}),state({home_score:41,away_score:null}),state({home_score:null,away_score:null,status:'live'}),state({game_id:'wrong'}),state({status:'scheduled',home_score:null,away_score:null}),state({status:'upcoming',home_score:0,away_score:0})])assert.deepEqual(applyGameState(game,value),game);
 assert.equal(game.homeScore,40);assert.equal(game.awayScore,24);
});
test('complete authoritative corrections and explicit outcomes preserve precedence',()=>{
 const corrected=applyGameState(game,state({home_score:42,away_score:24,attribution_type:'correction'}));
 assert.equal(corrected.homeScore,42);assert.equal(corrected.scoreAttribution?.type,'correction');
 assert.equal(applyGameState(game,state({status:'cancelled',home_score:null,away_score:null})).status,'cancelled');
 const outcome=applyGameState(game,state({home_score:null,away_score:null,result_type:'no_contest'}));
 assert.equal(outcome.resultType,'no_contest');assert.equal(outcome.homeScore,undefined);assert.equal(outcome.awayScore,undefined);assert.equal(outcome.score,undefined);
});

test('an incomplete final cannot splice a previous live score into an advancing winner',()=>{
 const live={...game,status:'live' as const,publicScoreVerified:true,homeScore:14,awayScore:7};
 assert.deepEqual(applyGameState(live,state({home_score:21,away_score:null})),live);
 assert.deepEqual(applyGameState(live,state({home_score:null,away_score:21})),live);
});

test("refresh, unrelated edits, fan submissions and late LIVE payloads cannot renew a score or reopen a final", () => {
  const scoreVerifiedAt = "2026-12-05T02:00:00Z";
  const live = {...game, status: "live" as const, scoreVerifiedAt, publicScoreVerified: true};
  const now = new Date("2026-12-05T04:05:00Z");
  for (const incoming of [state({ status: "live", verified_at: scoreVerifiedAt }),
    state({ status: "live", verified_at: "2026-12-05T01:00:00Z" }),
    state({ status: "live", verified: false, verified_at: now.toISOString() })]) {
    assert.equal(getGamePresentation(applyGameState(live, incoming), now).label, "Awaiting score update");
  }
  const update = state({ status: "live", verified_at: now.toISOString(), home_score: 0, away_score: 0 });
  assert.equal(getGamePresentation(applyGameState(live, update), now).freshness, "fresh");
  const final = applyGameState(live, state());
  assert.equal(getGamePresentation(applyGameState(final, update), now).kind, "verified_final");
});
