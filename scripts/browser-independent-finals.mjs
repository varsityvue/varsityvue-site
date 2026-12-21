// Disposable local Supabase. Run after the independent-finals SQL suite with next start on port 3000.
import { readFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { chromium } from "playwright";
const env=Object.fromEntries(readFileSync(process.env.FINAL_LOCAL_ENV,"utf8").split("\n").filter(l=>l.includes("=")).map(line=>{
 const cut=line.indexOf("="); return [line.slice(0,cut),line.slice(cut+1).replace(/^"|"$/g,"")];
}));
assert.equal(env.API_URL,"http://127.0.0.1:54321");
const email="final-verification-browser@example.invalid", password=randomBytes(30).toString("base64url");
const call=async(path,key,body)=>{
 const response=await fetch(env.API_URL+path,{method:"POST",headers:{apikey:key,Authorization:`Bearer ${key}`,"Content-Type":"application/json"},body:JSON.stringify(body)});
 assert.ok(response.ok,path+" returned "+response.status); return response.json();
};
const user=await call("/auth/v1/admin/users",env.SERVICE_ROLE_KEY,{email,password,email_confirm:true});
assert.match(user.id,/^[a-f0-9-]{36}$/);
execFileSync("psql",["-X","-v","ON_ERROR_STOP=1","-h","127.0.0.1","-p","54322","-U","postgres","-d","postgres","-c",`insert into public.user_roles(user_id,role) values('${user.id}','admin')`],{env:{...process.env,PGPASSWORD:"postgres"}});
const session=await call("/auth/v1/token?grant_type=password",env.ANON_KEY,{email,password});
const browser=await chromium.launch();
try {
 const context=await browser.newContext({viewport:{width:390,height:844}});
 const page=await context.newPage();
 const url="http://127.0.0.1:3000/internal/score-intelligence/verification";
 await page.goto(url);
 assert.match(page.url(),/\/login/);
 const values=("base64-"+Buffer.from(JSON.stringify(session)).toString("base64url")).match(/.{1,3180}/g);
 await context.addCookies(values.map((value,i)=>({name:values.length===1?"sb-127-auth-token":`sb-127-auth-token.${i}`,value,url:"http://127.0.0.1:3000",sameSite:"Lax"})));
 await page.goto(url);
 await page.getByRole("heading",{name:"Final score verification"}).waitFor();
 const published=page.locator("article").filter({hasText:"Superseded by a later official decision"});
 await published.getByText("Evidence and reporting origins").click();
 await published.getByText("Reporting chain · radio").waitFor();
 assert.match(await published.innerText(),/de-leon 20/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth),false);
 mkdirSync("final-verification-browser",{recursive:true});
 await page.screenshot({path:"final-verification-browser/desk-mobile.png",fullPage:true});
 await page.setViewportSize({width:1280,height:850});
 await page.screenshot({path:"final-verification-browser/desk-desktop.png",fullPage:true});
 await page.getByLabel("Show").selectOption("eligible");
 await page.getByRole("button",{name:"Filter history"}).click();
 await page.getByText("Eligible in shadow",{exact:true}).waitFor();
 assert.equal(await page.locator("article").count(),1);
 await page.getByLabel("Game ID").fill("missing-fixture");
 await page.getByRole("button",{name:"Filter history"}).click();
 await page.getByText("No verification checks recorded for this selection.").waitFor();
 console.log("Anonymous redirect, authenticated owner, corrected publication history, source expansion, game filter and mobile overflow passed.");
} finally { await browser.close(); }
