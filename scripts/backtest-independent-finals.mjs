// The policy query reads no VarsityVue score rows. Corrections can only further restrict live eligibility.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
const root=new URL("../docs/final-verification/",import.meta.url);
const {fixtures,sources,reports}=JSON.parse(readFileSync(new URL("replay.json",root)));
const jobs=fixtures.map(fixture=>{
  const registered=new Map();
  const samples={};
  for(const row of reports.filter(r=>r.game===fixture.id)){
    const source=sources[row.source];
    registered.set(row.source,{id:row.source,endpoint:source.url,lineage:source.lineage});
    const event={sport:"football",level:"varsity",state:"TX",season:fixture.season,date:fixture.date,
      status:"final",result:"played",reporting:row.kind,origin:row.source,attributions:row.kind==="syndicated"?source.lineage:[],
      teams:row.teams.map(([id,score])=>({id,score}))};
    // Digest identifies this research transcription, not an original page byte capture.
    const digest=createHash("sha256").update(JSON.stringify([source.url,row.teams])).digest("hex");
    samples[row.source]={health:"ok",digest,events:[event]};
  }
  return {fixture,sources:[...registered.values()],samples};
});
const sql=`begin read only;
select jsonb_build_object('id',r->'fixture'->>'id','decision',private.assess_final(r->'fixture',r->'sources',r->'samples'))
from jsonb_array_elements('${JSON.stringify(jobs).replaceAll("'","''")}'::jsonb) r;rollback;`;
const rows=execFileSync("psql",["-X","-qAt","-v","ON_ERROR_STOP=1","-h","127.0.0.1","-p",process.env.FINAL_TEST_PORT??"54322","-U","postgres","-d",process.env.FINAL_TEST_DATABASE??"postgres"],{input:sql,encoding:"utf8"}).trim().split("\n").map(line=>JSON.parse(line));
const counts={};
for(const r of rows)counts[r.decision.status]=(counts[r.decision.status]??0)+1;
// Open the held-out answer key only after the eligibility query finishes.
const answerKey=JSON.parse(readFileSync(new URL("held-out-finals.json",root)));
const eligible=rows.filter(r=>r.decision.status==="eligible");
const verified=eligible.filter(r=>Object.hasOwn(answerKey,r.id));
const correct=verified.filter(r=>JSON.stringify(r.decision.scores)===JSON.stringify([answerKey[r.id].awayHome]));
console.log(JSON.stringify({correct:correct.length,incorrect:verified.length-correct.length,unchecked:eligible.length-verified.length,fixtures:rows.length,reports:reports.length,withExternalRows:jobs.filter(j=>j.sources.length).length,counts,eligible},null,2));

assert.deepEqual(eligible.map(r=>r.id).sort(),Object.keys(answerKey).sort());
assert.equal(correct.length,eligible.length);
