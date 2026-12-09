import assert from "node:assert/strict";
import { test } from "node:test";
import { collectFinalChecks, verificationFixtures, type Job } from "./final-discovery";
import { applyGameState } from "./resolve-game-score-state";
import { scoreAttributionText } from "./public-score-state";
import type { Game } from "@/types/platform";

const start="2026-11-07T01:00:00Z";
const game={id:"pilot-game",season:2026,gameType:"regular",awaySchoolSlug:"de-leon",homeSchoolSlug:"cisco",kickoff:start,status:"scheduled"} as Game;
const now=Date.parse(start)+3*3_600_000;
const fixture=verificationFixtures([game],now)[0];
const endpoint="https://radio.example.org/scores";
const job:Job={ticket:"fixture",fixture,sources:[{id:"radio",endpoint}]};
const allowed=new Set([endpoint]);
const event={sport:"football",level:"varsity",state:"TX",season:2026,date:"2026-11-06",status:"final",result:"played",reporting:"firsthand",origin:"radio",attributions:[],teams:[{id:"cisco",score:37},{id:"de-leon",score:20}]};
const payload=(events:unknown[])=>Response.json({schema:"football-finals/1",events});

test("Central game day and static final, bye and pregame guards",()=>{
  assert.equal(fixture.date,"2026-11-06");
  assert.deepEqual(verificationFixtures([{...game,status:"final"},{...game,gameType:"bye"},{...game,kickoff:"2026-11-06"}],now),[]);
  assert.deepEqual(verificationFixtures([game],Date.parse(start)),[]);
});
test("one request per approved endpoint per batch; preserves same-feed contrary results",async()=>{
  let requests=0;
  const out=await collectFinalChecks([job,job],allowed,async(url,options)=>{
    requests++;assert.equal(String(url),endpoint);assert.equal(options?.redirect,"error");
    return payload([event,{...event,teams:[{id:"cisco",score:38},{id:"de-leon",score:20}]}]);
  });
  assert.equal(requests,1);assert.equal(out[1].samples.radio.events.length,2);
});
test("malformed feed, html and excess response size all hold",async()=>{
  for(const response of [new Response("<script>alert(1)</script>"),payload([42]),Response.json({pad:"a".repeat(150000)})]){
    const [result]=await collectFinalChecks([job],allowed,async()=>response);
    assert.notEqual(result.samples.radio.health,"ok");
  }
});
test("unapproved endpoint never fetched; provider cooldown preserved",async()=>{
  let calls=0;
  const [unapproved]=await collectFinalChecks([job],new Set(),async()=>{calls++;return payload([]);});
  assert.equal(calls,0);assert.equal(unapproved.samples.radio.health,"unapproved_endpoint");
  const [limit]=await collectFinalChecks([job],allowed,async()=>new Response(null,{status:429,headers:{"retry-after":"7200"}}));
  assert.equal(limit.samples.radio.retrySeconds,7200);
});
test("verified final supersedes a stale live score with neutral attribution",()=>{
  const result=applyGameState({...game,status:"live",homeScore:14,awayScore:7},{
    game_id:game.id,verified:true,status:"final",result_type:"played",away_score:20,home_score:37,
    period:null,clock:null,kickoff_override:null,official_winner_school_slug:null,verified_at:start,attribution_type:"automated-final"});
  assert.equal(result.status,"final");assert.equal(result.homeScore,37);
  assert.equal(scoreAttributionText(result,true),"Final verified automatically by VarsityVue");
});
