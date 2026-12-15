import assert from "node:assert/strict";
import http from "node:http";
import { createHmac } from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
const evidence = "unified-games-browser-evidence";
mkdirSync(evidence, { recursive: true });
const clockDirectory = mkdtempSync(`${tmpdir()}/varsityvue-browser-clock-`);
const clockFile = `${clockDirectory}/time`;
writeFileSync(clockFile, "");
const origin = "http://127.0.0.1:3019";
const id = "00000000-0000-4000-8000-000000000001";
const payload = {
  sub: id,
  aud: "authenticated",
  role: "authenticated",
  iat: Math.floor(Date.now() / 1000),
  exp: Math.floor(Date.now() / 1000) + 3600,
};
const body = [{ alg: "HS256", typ: "JWT" }, payload]
  .map((x) => Buffer.from(JSON.stringify(x)).toString("base64url"))
  .join(".");
const session = {
  access_token: `${body}.${createHmac("sha256", "fixture-only").update(body).digest("base64url")}`,
  refresh_token: "fixture",
  expires_at: payload.exp,
  expires_in: 3600,
  token_type: "bearer",
  user: {
    id,
    aud: "authenticated",
    role: "authenticated",
    app_metadata: {},
    user_metadata: {},
  },
};
let mode = "normal";
let writes = 0;
let directoryFollowFixture = false;
let fixtureCiscoFollow = false;
let fixtureFollowWrites = 0;
let fixtureFollowActions = 0;
let scoreCalls = 0;
let telemetryRequests = 0;
let browserMutations = 0;
let devDiagnosticReads = 0;
const browserRequestAudit = [];
const rows = [
  {
    game_id: "de-leon-at-hawley-2026-week-7",
    status: "live",
    verified_at: new Date().toISOString(),
    home_score: 0,
    away_score: 0,
    verified: true,
    attribution_type: "publisher",
    attribution_username: "friday_fan",
  },
  {
    game_id: "albany-at-stamford-2026-week-7",
    status: "final",
    home_score: 107,
    away_score: 100,
    verified: true,
    result_type: "played",
  },
  {
    game_id: "anson-at-cisco-2026-week-7",
    status: "postponed",
    verified: true,
  },
  {
    game_id: "comanche-at-millsap-2026-week-7",
    status: "cancelled",
    verified: true,
  },
  {
    game_id: "crawford-at-hubbard-2026-week-7",
    status: "final",
    verified: true,
    result_type: "forfeit",
    official_winner_school_slug: "hubbard",
  },
  {
    game_id: "eastland-at-clifton-2026-week-7",
    status: "scheduled",
    verified: true,
    kickoff_override: new Date(Date.now() - 3600000).toISOString(),
  },
  {
    game_id: "hamlin-at-goldthwaite-2026-week-7",
    status: "final",
    verified: true,
    result_type: "no_contest",
  },
  {
    game_id: "merkel-at-jacksboro-2026-week-7",
    status: "live",
    verified_at: new Date().toISOString(),
    verified: true,
  },
];
const api = http.createServer((req, res) => {
  res.setHeader("Content-Type", "application/json");
  const path = req.url;
  const send = (x) => res.end(JSON.stringify(x));
  if (
    ["POST", "PUT", "PATCH", "DELETE"].includes(req.method) &&
    !(req.method === "POST" && new URL(path,"http://127.0.0.1:54329").pathname === "/rest/v1/rpc/public_score_states_v2")
  )
    writes++;
  if (directoryFollowFixture && path.includes('/rest/v1/school_follows') && req.method === 'POST') {
    let body = ''; req.on('data', chunk => body += chunk); req.on('end', () => {
      const row = JSON.parse(body);
      assert.equal(row.user_id, id); assert.equal(row.school_slug, 'cisco');
      fixtureCiscoFollow = true; fixtureFollowWrites++; send([]);
    }); return;
  }
  if (directoryFollowFixture && path.includes('/rest/v1/school_follows') && req.method === 'DELETE') {
    assert.equal(new URL(path, origin).searchParams.get('school_slug'), 'eq.cisco');
    fixtureCiscoFollow = false; fixtureFollowWrites++; return send([]);
  }
  if (path.startsWith("/auth/v1/user")) return send(session.user);
  if (
    mode === "failure" &&
    (path.includes("public_score_states") ||
      path.includes("public_game_state") ||
      path.includes("school_follows"))
  ) {
    res.statusCode = 503;
    return send({ message: "Isolated unavailable fixture" });
  }
  if (path.includes("public_score_states")) {
    scoreCalls++;
    return send(mode === "schedule" ? [] : rows);
  }
  if (path.includes("pickem_weeks")) return send({id:"fixture-week", title:"Week 6 Pick ’Em",season:2026,week:6,status:"open",closes_at:"2026-10-03T00:00:01Z"});
  if (path.includes("pickem_games")) return send({lock_at:"2026-10-03T00:00:00Z"});
  if (mode === "following-failure" && path.includes("school_follows")) {
    res.statusCode = 503; return send({message:"Isolated following-only failure"});
  }
  if (path.includes("school_follows")) {
    const school = new URL(path, "http://127.0.0.1").searchParams.get("school_slug");
    return send([{ school_slug: "de-leon" }, { school_slug: "hawley" }, ...(fixtureCiscoFollow ? [{ school_slug: "cisco" }] : [])].filter(row => !school || school.startsWith("in.") || school === `eq.${row.school_slug}`));
  }
  if (path.includes("member_account_status"))
    return send([{ status: "active" }]);
  send([]);
});
await new Promise((r) => api.listen(54329, "127.0.0.1", r));

let app,
  browser,
  log = "";
const results = [];
const controlledOrdering = [];
const pass = (name) => {
  results.push({ name, status: "PASS" });
  console.log("PASS", name);
};
function start() {
  app = spawn(
    process.execPath,
    [
      "--import", fileURLToPath(new URL("./test-browser-clock.mjs", import.meta.url)),
      "node_modules/next/dist/bin/next",
      "dev",
      "--hostname",
      "127.0.0.1",
      "--port",
      "3019",
    ],
    {
      stdio: ["ignore", "pipe", "pipe"],
      detached: process.platform !== "win32",
      env: {
        ...process.env,
        VARSITYVUE_BROWSER_CLOCK_FILE: clockFile,
        NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54329",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture-public-key",
        SUPABASE_SERVICE_ROLE_KEY: "",
        FOLLOW_INTENT_SECRET: "isolated-browser-fixture-follow-intent-secret",
        RESEND_API_KEY: "",
        CRON_SECRET: "",
        NEXT_PUBLIC_COVERAGE_DEMAND_ENABLED: "false",
        COVERAGE_DEMAND_INGESTION_ENABLED: "false",
        COVERAGE_DEMAND_MONITOR_ENABLED: "false",
        COVERAGE_DEMAND_FLEET_ENABLED: "false",
      },
    },
  );
  app.stdout.on("data", (d) => (log += d));
  app.stderr.on("data", (d) => (log += d));
}
async function ready() {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(origin + "/games")).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw Error(log.slice(-3000));
}
async function context(options = {}) {
  const c = await browser.newContext(options);
  await c.route(/https?:\/\/(?!127\.0\.0\.1|localhost)/, (r) => r.abort());
  c.on("page", page => page.on("request", request => {
    if (new URL(request.url()).pathname === "/api/coverage-demand") telemetryRequests++;
    if (["POST","PUT","PATCH","DELETE"].includes(request.method())) {
      const url=new URL(request.url());
      // Next 16's installed devtools/shared/stack-frame.js uses POST to read
      // source frames. This exact local diagnostic endpoint does not mutate
      // application data; every other mutating-method request stays counted.
      const diagnostic=request.method()==="POST" && url.origin===origin && url.pathname==="/__nextjs_original-stack-frames";
      if(diagnostic) devDiagnosticReads++; else { browserMutations++; if(directoryFollowFixture && url.origin === origin && url.pathname.startsWith("/schools")) fixtureFollowActions++; }
      browserRequestAudit.push({method:request.method(),origin:url.origin,path:url.pathname,classification:diagnostic?"read-only-dev-diagnostic":"mutation"});
      if(!diagnostic) console.log("UNEXPECTED_BROWSER_MUTATION",request.method(),url.origin,url.pathname);
    }
  }));
  await c.addInitScript(() => {
    localStorage.setItem("coverage_measurement_v2", "disabled");
    window.locationCalls = 0;
    window.geoCallbacks = [];
    Object.defineProperty(navigator, "geolocation", {
      value: {
        getCurrentPosition(success, error, options) {
          window.locationCalls++;
          window.geoCallbacks.push({ success, error, options });
        },
      },
    });
  });
  return c;
}
async function authenticated(c) {
  await c.addCookies([
    {
      name: "sb-127-auth-token",
      value:
        "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url"),
      domain: "127.0.0.1",
      path: "/",
    },
  ]);
}
async function nativeGet(page, action) {
  const navigation=page.waitForEvent("framenavigated",{predicate:frame=>frame===page.mainFrame()});
  await action(); await navigation; await page.waitForLoadState("domcontentloaded");
}
async function chooseStatus(page, value, native = false) {
  const filters = page.locator(".weekly-filters");
  if ((await filters.getAttribute("open")) === null) await filters.locator("summary").click();
  await page.getByRole("combobox", {name:"Game status", exact:true}).selectOption(value);
  const apply=()=>page.getByRole("button", {name:"Apply filters", exact:true}).click();
  if(native) await nativeGet(page,apply); else await apply();
}
async function settled(page) {
  try {
    await page.waitForFunction(() => {
      const q = new URLSearchParams(location.search);
      const active = document.querySelector('select[name="filter"]');
      // SSR controls alone do not prove hydration. Every synthetic context
      // seeds a declined preference; this visible status appears only after
      // the Nearby owner mounts and reconciles that preference.
      const nearbyReady = q.get('mode') !== 'nearby' ||
        document.querySelector('.weekly-measurement [role="status"]')?.textContent.includes('Preference: don’t share');
      return q.has("season") && active?.value === (q.get("filter") ?? "all") && nearbyReady;
    }, null, { timeout: 15000 });
  } catch (error) {
    console.error("HYDRATION FAILURE", await page.locator("body").innerText());
    await page.screenshot({ path: `${evidence}/failure.png`, fullPage: true });
    throw error;
  }
}
async function nearMePresentation(page, route) {
  const label = route.slice(1);
  for (const width of [390, 430, 1280]) {
    await page.setViewportSize({width, height:900});
    for (const week of [6, 7, 8, 9, 10, 11]) {
      await page.goto(origin + route + `?season=2026&week=${week}&mode=nearby`);
      await settled(page);
      await page.waitForFunction(()=>document.querySelector('.weekly-measurement [role=status]')?.textContent.includes('Preference: don’t share'));
      assert.match(await page.locator('.weekly-measurement').innerText(), /Collection is currently off.*Preference: don’t share/);
      assert.equal(await page.locator('.weekly-measurement').getByRole('link',{name:'Privacy',exact:true}).getAttribute('href'), '/privacy#regional-measurement');
      assert.equal(await page.locator('.weekly-empty').count(),0);
      assert.doesNotMatch(await page.locator('.weekly-refresh').innerText(), /0 games/);
      if ([6,7].includes(week)) await page.screenshot({path:`${evidence}/near-me-${week===6?'unavailable':'missing'}-${label}-${width}.png`,fullPage:true});
      if ([7,8,9].includes(week)) {
        assert.equal(await page.locator('.weekly-location').count(),1);
        assert.equal(await page.locator('.weekly-nearby-state').count(),0);
      } else {
        assert.equal(await page.locator('.weekly-location').count(),0);
        assert.equal(await page.locator('.weekly-nearby-state').count(),1);
        assert.equal(await page.getByRole('button',{name:'Use my location',exact:true}).count(),0);
      }
    }
    await page.goto(origin + route + '?season=2026&week=7&mode=nearby&q=NoSuchSchool');
    await settled(page);
    await page.getByLabel('Or choose a school').selectOption('de-leon');
    assert.equal(await page.locator('.weekly-empty').count(),1);
    await page.getByRole('button',{name:'Review Filters',exact:true}).click();
    assert.equal(await page.locator('.weekly-filters summary').evaluate(e=>e===document.activeElement),true);
    assert.equal(await page.locator('#weekly-search').inputValue(),'NoSuchSchool');
    await page.locator('.weekly-filters summary').click();
    await page.screenshot({path:`${evidence}/near-me-empty-${label}-${width}.png`,fullPage:true});
    await page.locator('#weekly-search').fill('');await page.getByRole('button',{name:'Search',exact:true}).click();
    assert.equal(await page.getByLabel('Or choose a school').inputValue(),'de-leon');
    const ids = await page.locator('[data-game-id]').evaluateAll(es=>es.map(e=>e.dataset.gameId));
    assert.ok(ids.length > 0);
    await page.route('**/api/games/snapshot**',r=>r.fulfill({status:503,body:'{}'}));
    await page.getByRole('button',{name:'Refresh scores',exact:true}).click();
    await page.getByRole('button',{name:'Retry score refresh',exact:true}).waitFor();
    assert.deepEqual(await page.locator('[data-game-id]').evaluateAll(es=>es.map(e=>e.dataset.gameId)),ids);
    assert.equal(await page.getByLabel('Or choose a school').inputValue(),'de-leon');
    assert.match(await page.locator('main').innerText(),/Last available results remain/);
    await page.unroute('**/api/games/snapshot**');
    await page.goto(origin + route + '?season=2026&week=7&mode=nearby');await settled(page);
    // Keep measurement declined throughout this discovery suite. Activation
    // and withdrawal transitions remain covered by pure preference tests.
    await page.locator('.weekly-measurement summary').click();
    const decline=page.getByRole('button',{name:'Don’t share regional usage',exact:true});
    await decline.focus(); await page.keyboard.press('Enter');
    assert.match(await page.locator('.weekly-measurement').innerText(),/Collection is currently off.*Preference: don’t share/);
    assert.equal(await page.evaluate(()=>localStorage.getItem('coverage_measurement_v2')),'disabled');
    await page.locator('.weekly-measurement summary').click();
    await page.getByLabel('Or choose a school').selectOption('de-leon');
    await page.screenshot({path:`${evidence}/near-me-compact-${label}-${width}.png`,fullPage:true});
    await page.evaluate(()=>document.documentElement.style.fontSize='200%');
    await page.locator('.weekly-measurement summary').click();
    assert.equal(await page.getByRole('button',{name:'Allow regional measurement',exact:true}).isVisible(),true);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true);
    await page.screenshot({path:`${evidence}/near-me-text-200-${label}-${width}.png`,fullPage:true});
  }
  pass(`${route}: concise gated/missing/empty states; privacy, declined dormant preference, keyboard, 390/430/1280 and 200% text; failed refresh retains center/results`);
}

async function statusRegressions(page, route, noJavaScript = false) {
  const label = route.slice(1);
  const ids = () => page.locator("[data-game-id]").evaluateAll(es => es.map(e => e.dataset.gameId).sort());
  const status = page.locator('select[name="filter"]');
  const scopes = [
    ["result=verified", "verified finals only", false, true],
    ["state=current", "current and unresolved games", true, false],
    ["state=current&result=verified", "verified finals only + current and unresolved games", true, true],
    ["status=final", "verified finals only", false, true],
    ["view=current&status=final", "current and unresolved games", true, false],
    ["status=upcoming", "current and unresolved games", true, false],
    ["status=district", "current and unresolved games", true, false],
    ["view=completed&state=current&result=verified", "verified finals only + current and unresolved games", true, true],
  ];
  for (const [legacy, text, current, verified] of scopes) {
    await page.goto(origin + route + "?season=2026&week=7&" + legacy);
    if (!noJavaScript) await settled(page);
    assert.match(await status.locator("option:checked").textContent(), new RegExp(text.replaceAll("+", "\\+")));
    assert.match(await page.locator(".weekly-filters summary").getAttribute("aria-label"), /active/);
    const original = await ids();
    if (current) assert.ok(!original.includes("albany-at-stamford-2026-week-7"));
    if (verified) assert.ok(!original.includes("comanche-at-millsap-2026-week-7"));
    if (current && verified) assert.deepEqual(original, []);
    // Merely applying the panel must preserve the selected exact legacy scope.
    await chooseStatus(page, await status.inputValue(),noJavaScript);
    if (!noJavaScript) await settled(page);
    assert.deepEqual(await ids(), original);
    const retained = new URL(page.url()).searchParams;
    assert.equal(retained.get("filter").includes("-current"), current);
    assert.equal(retained.get("filter").includes("-verified"), verified);
    for (const target of ["all", "upcoming", "completed"]) {
      await page.goto(origin + route + "?season=2026&week=7&" + legacy);
      if (!noJavaScript) await settled(page);
      await chooseStatus(page, target,noJavaScript);
      if (!noJavaScript) await settled(page);
      assert.equal(await status.inputValue(), target);
      if (!noJavaScript) {
        const q = new URL(page.url()).searchParams;
        assert.equal(q.has("state"), false); assert.equal(q.has("result"), false);
      }
      assert.equal(await page.getByText(/Legacy link scope/).count(), 0);
      const actual = await ids();
      await page.goto(origin + route + "?season=2026&week=7&filter=" + target + (legacy === "status=district" ? "&district=1" : ""));
      if (!noJavaScript) await settled(page);
      assert.deepEqual(actual, await ids(), `${route}: ${legacy} -> ${target}`);
    }
  }
  for (const target of ["all", "live", "upcoming", "completed"]) {
    await page.goto(origin + route + "?season=2026&week=7&filter=" + target + "&state=current&result=verified&status=final&view=current");
    if (!noJavaScript) await settled(page);
    assert.equal(await status.inputValue(), target);
    assert.equal(await page.getByText(/Legacy link scope/).count(), 0);
    const actual = await ids();
    await page.goto(origin + route + "?season=2026&week=7&filter=" + target);
    if (!noJavaScript) await settled(page);
    assert.deepEqual(actual, await ids());
  }
  // Preserve non-status refinements even when a native GET retains contradictory hidden keys.
  const refinements = { q: "Hawley", classification: "2A Division I", district: "1", following: "1", mode: "nearby", radius: "100" };
  await page.goto(origin + route + "?season=2026&week=7&state=current&" + new URLSearchParams(refinements));
  if (!noJavaScript) {
    await settled(page);
    await page.getByLabel("Or choose a school").selectOption("de-leon");
  }
  await chooseStatus(page, "all",noJavaScript);
  if (!noJavaScript) await settled(page);
  const q = new URL(page.url()).searchParams;
  for (const [key, value] of Object.entries(refinements)) assert.equal(q.get(key), value);
  assert.equal(new URL(page.url()).pathname, route);
  if (!noJavaScript) {
    assert.equal(await page.getByLabel("Or choose a school").inputValue(), "de-leon");
    assert.deepEqual(await ids(), ["de-leon-at-hawley-2026-week-7"]);
  }
  await page.screenshot({ path: `${evidence}/${label}-status-refinements-${noJavaScript ? "no-js" : "js"}.png`, fullPage: true });
  pass(`${label}: ${noJavaScript ? "native GET" : "hydrated"} legacy scope matrix, exact intersections, explicit status precedence and retained refinements`);
}
async function nearbyStatusRegression(page, route) {
  const label = route.slice(1);
  // The seven-Upcoming assertion is explicitly a pre-kickoff scenario.
  // Pin server-rendered fetchedAt as well as browser time; keep timers real.
  writeFileSync(clockFile, "2026-10-05T20:00:00Z");
  await page.clock.setFixedTime(new Date("2026-10-05T20:00:00Z"));
  mode = "schedule";
  // Real catalog, no dynamic score overrides: reproduce both the clean and restricted sequences.
  for (const legacy of [false, true]) {
    await page.goto(origin + route + "?season=2026&week=6&mode=nearby" + (legacy ? "&result=verified" : ""));
    await settled(page);
    assert.equal(await page.getByRole("button", { name: "Use my location", exact: true }).count(),0);
    await page.getByRole("link", { name: "Week 7", exact: true }).click();
    await page.getByLabel("Or choose a school").selectOption("de-leon");
    assert.equal(await page.locator("[data-game-id]").count(), legacy ? 0 : 7);
    if (legacy) {
      await page.locator(".weekly-filters summary").click();
      assert.equal(await page.locator('select[name="filter"]').inputValue(), "legacy-all-verified");
      assert.match(await page.locator(".weekly-filters summary").getAttribute("aria-label"), /active/);
      await page.screenshot({ path: `${evidence}/${label}-de-leon-verified-empty.png`, fullPage: true });
      await chooseStatus(page, "legacy-all-verified");
      assert.equal(await page.locator("[data-game-id]").count(), 0);
      await chooseStatus(page, "all");
      assert.equal(await page.locator("[data-game-id]").count(), 7);
      assert.equal(await page.getByLabel("Or choose a school").inputValue(), "de-leon");
    }
  }
  const before = await page.locator(".weekly-refresh p").innerText();
  mode = "failure";
  await page.getByRole("button", { name: "Refresh scores", exact: true }).click();
  await page.getByRole("button", { name: "Retry score refresh", exact: true }).waitFor();
  assert.equal(await page.locator("[data-game-id]").count(), 7);
  assert.equal(await page.locator(".weekly-refresh p").innerText(), before);
  assert.equal(await page.getByLabel("Or choose a school").inputValue(), "de-leon");
  assert.match(await page.locator("main").innerText(), /Live scores are unavailable/);
  await page.screenshot({ path: `${evidence}/${label}-de-leon-refresh-failure.png`, fullPage: true });
  mode = "schedule";
  await chooseStatus(page, "upcoming");
  assert.equal(await page.locator("[data-game-id]").count(), 7);
  await chooseStatus(page, "completed");
  assert.equal(await page.locator("[data-game-id]").count(), 0);
  assert.equal(await page.getByLabel("Or choose a school").inputValue(), "de-leon");
  await page.goBack();
  await page.waitForFunction(() => document.querySelector('select[name="filter"]')?.value === "upcoming");
  // History deliberately clears precise memory-only centers, as before this correction.
  assert.equal(await page.locator("[data-game-id]").count(), 0);
  await page.getByLabel("Or choose a school").selectOption("de-leon");
  assert.equal(await page.locator("[data-game-id]").count(), 7);
  await page.goForward();
  await page.waitForFunction(() => document.querySelector('select[name="filter"]')?.value === "completed");
  assert.equal(await page.locator("[data-game-id]").count(), 0);
  await page.goto(origin + route + "?season=2026&week=7&mode=nearby&state=current");
  await settled(page);
  await page.getByLabel("Or choose a school").selectOption("de-leon");
  const card = page.locator("[data-game-id]").first();
  await card.locator("summary").click();
  const href = await card.getByRole("link", { name: "Game Center →", exact: true }).getAttribute("href");
  const returnUrl = new URL(href, origin).searchParams.get("return");
  assert.equal(new URL(returnUrl, origin).pathname, route);
  assert.match(returnUrl, /filter=legacy-all-current/); assert.match(returnUrl, /state=current/);
  assert.ok(!/latitude|longitude/.test(returnUrl));
  await page.goto(origin + href);
  await page.getByRole("link", { name: "← Back to Games", exact: true }).click();
  await settled(page);
  assert.equal(await page.locator('select[name="filter"]').inputValue(), "legacy-all-current");
  assert.equal(await page.locator("[data-game-id]").count(), 0);
  assert.equal(await page.evaluate(() => window.locationCalls), 0);
  pass(`${label}: clean seven-game and legacy-zero sequence; explicit statuses preserve center; failed refresh retains seven rows/timestamp; history and detail returns clear center only`);
  writeFileSync(clockFile, "");
  await page.clock.setSystemTime(new Date());
  mode = "normal";
}
// Inspect the controls and rendered text, not just document overflow.
async function assertActionLayout(page) {
  const failures = await page.locator("[data-game-id]").evaluateAll(cards => {
    const overlaps = (a,b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
    return cards.flatMap(card => {
      const buttons = [card.querySelector(".weekly-share button"), card.querySelector(".weekly-actions summary")];
      const boxes = buttons.map(e => e.getBoundingClientRect());
      const problems = [];
      if (boxes.some(r => r.width < 44 || r.height < 44)) problems.push("target");
      if (overlaps(boxes[0],boxes[1])) problems.push("controls");
      for (const e of card.querySelectorAll(".weekly-teams span,.weekly-teams strong,.weekly-meta")) {
        if (boxes.some(r => overlaps(r,e.getBoundingClientRect()))) problems.push(e.textContent);
        if (e.scrollWidth > e.clientWidth + 1) problems.push("text overflow: " + e.textContent);
      }
      return problems.map(problem => ({id:card.dataset.gameId,problem}));
    });
  });
  assert.deepEqual(failures, [], "Actions must not collide with names/scores/venue or each other");
}
async function stressCardText(page) {
  await page.locator('[data-game-id="albany-at-stamford-2026-week-7"]').evaluate(card => {
    const names = card.querySelectorAll(".weekly-teams span");
    names[0].textContent = "Canyon West Plains High School Football";
    names[1].textContent = "Stephenville Yellow Jackets High School Football";
    card.querySelectorAll(".weekly-meta")[1].textContent = "Illustrative Extremely Long Community Memorial Football Stadium · Long Venue City, Texas";
  });
}
async function refinementRegressions(page, route) {
  const label = route.slice(1);
  const unknown = 'Unknown fixture classification';
  const params = new URLSearchParams({season:'2026',week:'7',filter:'legacy-completed-current-verified',q:'Hawley',classification:unknown,district:'1',following:'1',mode:'nearby',radius:'100'});
  const link = origin + route + '?' + params;
  for (const width of [390,400,430,1280]) {
    await page.setViewportSize({width,height:900});
    await page.goto(link); await settled(page);
    await page.getByLabel('Or choose a school').selectOption('de-leon');
    assert.match(await page.locator('.weekly-filters summary').getAttribute('aria-label'), /8 active refinements/);
    await page.locator('.weekly-filters summary').click();
    assert.equal(await page.locator('select[name="classification"]').inputValue(),unknown);
    const before = new URL(page.url()).search;
    await page.getByRole('button',{name:'Apply filters',exact:true}).click();
    assert.equal(new URL(page.url()).search,before);
    assert.equal(await page.getByLabel('Or choose a school').inputValue(),'de-leon');
    for (const zoom of ['100%','200%']) {
      await page.evaluate(value=>document.documentElement.style.fontSize=value,zoom);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true, `${route} ${width} ${zoom}`);
    }
    await page.screenshot({path:`${evidence}/${label}-refinements-${width}.png`,fullPage:true});
    await page.evaluate(()=>document.documentElement.style.fontSize='100%');
  }
  const clears = [
    ['Search: Hawley','q'],['Completed','filter'],['Current and unresolved games','current'],['Verified finals only','verified'],
    [`Classification: ${unknown}`,'classification'],['District games only','district'],['Following only','following'],['Radius: 100 miles','radius']
  ];
  for (const [name,key] of clears) {
    await page.goto(link); await settled(page);
    await page.getByLabel('Or choose a school').selectOption('de-leon');
    const before = Object.fromEntries(new URL(page.url()).searchParams);
    const clear = page.getByRole('link',{name:`Clear ${name}`,exact:true});
    await clear.focus(); await page.keyboard.press('Enter');
    assert.match(await page.locator('.weekly-filters summary').getAttribute('aria-label'),/7 active refinements/);
    assert.equal(await page.locator('.weekly-filters summary').evaluate(e=>e===document.activeElement),true);
    assert.equal(await page.getByLabel('Or choose a school').inputValue(),'de-leon');
    const after = new URL(page.url()).searchParams;
    for (const field of ['q','classification','district','following','radius']) if(field !== key) assert.equal(after.get(field),before[field]);
    if(key !== 'current') assert.equal(after.get('state'),'current');
    if(key !== 'verified') assert.equal(after.get('result'),'verified');
    if(route === '/scoreboard') assert.equal(after.get('intent'),'scores');
    await page.goBack(); await settled(page);
    assert.match(await page.locator('.weekly-filters summary').getAttribute('aria-label'),/8 active refinements/);
    assert.equal(await page.locator('[data-game-id]').count(),0);
    await page.goForward(); await settled(page);
    assert.match(await page.locator('.weekly-filters summary').getAttribute('aria-label'),/7 active refinements/);
    const shared = page.url(); await page.goto(shared); await settled(page);
    assert.equal(page.url(),shared);
  }
  await page.goto(origin+route+'?season=2026&week=7&result=current'); await settled(page);
  assert.equal(await page.locator('select[name="filter"]').inputValue(),'all');
  assert.equal(await page.getByRole('navigation',{name:'Applied refinements'}).count(),0);
  await page.goto(origin+route+'?season=2026&week=7&q=nonexistent-fixture'); await settled(page);
  assert.equal(await page.getByRole('heading',{name:'No games match these filters',exact:true}).count(),1);
  assert.match(await page.locator('.weekly-refresh').innerText(),/0 games/);
  mode='failure';
  for (const nearby of [false,true]) {
    await page.goto(origin+route+'?season=2026&week=7&q=nonexistent-fixture'+(nearby?'&mode=nearby':'')); await settled(page);
    if(nearby) await page.getByLabel('Or choose a school').selectOption('de-leon');
    assert.match(await page.locator('main').innerText(),/Live scores (are unavailable|could not be loaded)/);
    assert.equal(await page.getByRole('heading',{name:'No games match these filters',exact:true}).count(),0);
    assert.doesNotMatch(await page.locator('.weekly-refresh').innerText(),/0 games/);
  }
  mode='normal';
  assert.equal(await page.evaluate(()=>window.locationCalls),0);
  for (const week of [6,7,8,9,10,11]) {
    await page.goto(origin+route+`?season=2026&week=${week}&mode=nearby&result=verified`); await settled(page);
    assert.match(await page.locator('.weekly-filters summary').getAttribute('aria-label'),/1 active refinement/);
    assert.equal(await page.getByRole('button',{name:'Use my location',exact:true}).count(),[7,8,9].includes(week)?1:0);
    assert.doesNotMatch(await page.locator('.weekly-refresh').innerText(),/0 games/);
    assert.match(await page.locator('.weekly-measurement').innerText(),/Preference: don’t share/);
  }
  pass(`${route}: counts, unknown classification unchanged Apply, all individual clears, keyboard focus, shared/history restoration, result=current ignored, genuine empty versus failure, supported/unsupported weeks, mobile and 200% text; measurement declined`);
}

async function allGamesRefinements(page, route) {
  const gameId = 'de-leon-at-hawley-2026-week-7';
  for (const width of [390,400,430,1280]) for (const text of ['100%','200%']) {
    await page.setViewportSize({width,height:900});
    await page.goto(origin+route+'?season=2026&week=7&q=Hawley&following=1'); await settled(page);
    await page.evaluate(value => document.documentElement.style.fontSize=value,text);
    const your = page.locator('section[aria-labelledby="your-teams"]');
    assert.equal(await your.locator(`[data-game-id="${gameId}"]`).count(),1);
    assert.equal(await page.locator(`[data-game-id="${gameId}"]`).count(),1,'Two followed schools must produce one canonical game');
    assert.match(await page.locator('.weekly-filters summary').getAttribute('aria-label'),/2 active refinements/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true);
    // Bring each clear into the viewport and verify its focus/click target is
    // unobscured, rather than treating lack of horizontal overflow as usability.
    for (const label of ['Clear Search: Hawley','Clear Following only']) {
      const link=page.getByRole('link',{name:label,exact:true}); await link.focus();
      await link.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
      await page.screenshot({path:`${evidence}/${route.slice(1)}-clear-focus-${width}-${text.replace('%','')}.png`});
      assert.equal(await link.evaluate(e=>{const r=e.getBoundingClientRect();const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return e===document.activeElement && (hit===e || e.contains(hit));}),true);
    }
    const clear=page.getByRole('link',{name:'Clear Search: Hawley',exact:true});
    await clear.focus(); await page.keyboard.press('Enter');
    assert.equal(new URL(page.url()).searchParams.has('q'),false);
    assert.equal(new URL(page.url()).searchParams.get('following'),'1');
    assert.equal(await page.locator(`[data-game-id="${gameId}"]`).count(),1);
    assert.equal(await page.locator('.weekly-filters summary').evaluate(e=>e===document.activeElement),true);
    await page.getByRole('link',{name:'Clear Following only',exact:true}).focus(); await page.keyboard.press('Enter');
    assert.equal(new URL(page.url()).searchParams.has('following'),false);
    assert.equal(await page.locator(`[data-game-id="${gameId}"]`).count(),1);
    assert.equal(await your.locator(`[data-game-id="${gameId}"]`).count(),1);
    const ids=await page.locator('[data-game-id]').evaluateAll(es=>es.map(e=>e.dataset.gameId));
    assert.equal(new Set(ids).size,ids.length);
    await page.screenshot({path:`${evidence}/${route.slice(1)}-all-teams-${width}-${text.replace('%','')}.png`,fullPage:true});
    await chooseStatus(page,'live');
    assert.equal(await page.locator(`[data-game-id="${gameId}"]`).count(),1);
    assert.equal(await page.locator('[data-game-id]').count(),2);
    const row=page.locator(`[data-game-id="${gameId}"]`); await row.locator('summary').focus(); await page.keyboard.press('Enter');
    const detail=row.getByRole('link',{name:'Game Center →'}); await detail.focus(); await page.keyboard.press('Enter');
    await page.getByRole('link',{name:'← Back to Games'}).waitFor();
    await page.getByRole('link',{name:'← Back to Games'}).focus(); await page.keyboard.press('Enter'); await settled(page);
    assert.equal(new URL(page.url()).pathname,route);
    assert.equal(new URL(page.url()).searchParams.get('filter'),'live');
    if(route==='/scoreboard') assert.equal(new URL(page.url()).searchParams.get('intent'),'scores');
    await page.getByRole('link',{name:'Week 8',exact:true}).focus(); await page.keyboard.press('Enter');
    assert.equal(new URL(page.url()).searchParams.get('week'),'8');
    await page.goBack(); await settled(page); assert.equal(new URL(page.url()).searchParams.get('week'),'7');
    await page.evaluate(()=>document.documentElement.style.fontSize='100%');
  }
  // Seed an unavailable season through a shared link; both options are native
  // server-rendered controls, not injected fake UI.
  await page.goto(origin+route+'?season=2025&week=all&classification=Unavailable&result=verified'); await settled(page);
  await page.getByLabel('Season',{exact:true}).selectOption('2026');
  assert.equal(new URL(page.url()).searchParams.get('season'),'2026');
  assert.equal(new URL(page.url()).searchParams.get('classification'),'Unavailable');
  assert.equal(new URL(page.url()).searchParams.get('result'),'verified');
  await page.goBack(); await settled(page); assert.equal(new URL(page.url()).searchParams.get('season'),'2025');
  // Exercise rapid traversals while Next may still have a pending router commit.
  // The restored URL and controls must agree, including shared-link refinements.
  for (let traversal = 0; traversal < 5; traversal++) {
    for (const [direction, season] of [['goForward', '2026'], ['goBack', '2025']]) {
      await page[direction]();
      await page.waitForFunction(expected => {
        const query = new URLSearchParams(location.search);
        return query.get('season') === expected &&
          document.querySelector('select[name="season"]')?.value === expected;
      }, season, { timeout: 5000 });
      const restored = new URL(page.url());
      assert.equal(restored.searchParams.get('season'), season);
      assert.equal(await page.getByLabel('Season', { exact: true }).inputValue(), season);
      assert.equal(restored.searchParams.get('classification'), 'Unavailable');
      assert.equal(restored.searchParams.get('result'), 'verified');
      assert.equal(restored.searchParams.get('week'), 'all');
    }
  }
  // A late router commit must not overwrite the final restored entry.
  await page.waitForTimeout(1000);
  assert.equal(new URL(page.url()).searchParams.get('season'), '2025');
  assert.equal(await page.getByLabel('Season', { exact: true }).inputValue(), '2025');
  pass(`${route}: All Games/Your Teams 390/400/430/1280 at 100/200% text, unobscured keyboard clears, canonical dedupe, filter/navigation/Game Center and season history`);
}
async function followingFailure(page,route) {
  mode='following-failure';
  for(const nearby of [false,true]) {
    const url=origin+route+'?season=2026&week=7&following=1'+(nearby?'&mode=nearby':'');
    await page.goto(url); await settled(page);
    if(nearby) {
      await page.waitForFunction(()=>document.querySelector('.weekly-measurement [role=status]')?.textContent.includes('Preference: don’t share'));
      await page.getByLabel('Or choose a school').selectOption('hawley');
    }
    assert.match(await page.locator('main').innerText(),/Your Teams could not be loaded/);
    assert.doesNotMatch(await page.locator('main').innerText(),/No followed matchups|Follow schools to|Live scores (are unavailable|could not be loaded)/);
    assert.equal(await page.locator('.weekly-follow-prompt').count(),0);
    assert.equal(await page.getByRole('heading',{name:'No games match these filters',exact:true}).count(),0);
    assert.doesNotMatch(await page.locator('.weekly-refresh').innerText(),/0 games/);
    const retry=page.getByRole('link',{name:'retry Your Teams',exact:true});
    assert.equal(new URL(await retry.getAttribute('href'),origin).pathname,route);
    assert.equal(new URL(await retry.getAttribute('href'),origin).searchParams.get('following'),'1');
    await page.screenshot({path:`${evidence}/${route.slice(1)}-following-only-failure-${nearby?'nearby':'all'}.png`,fullPage:true});
    mode='normal'; await retry.focus(); await nativeGet(page,()=>page.keyboard.press('Enter')); await settled(page);
    if(nearby) {
      await page.waitForFunction(()=>document.querySelector('.weekly-measurement [role=status]')?.textContent.includes('Preference: don’t share'));
      await page.getByLabel('Or choose a school').selectOption('hawley');
    }
    assert.doesNotMatch(await page.locator('main').innerText(),/Your Teams could not be loaded/);
    assert.equal(await page.locator('[data-game-id="de-leon-at-hawley-2026-week-7"]').count(),1);
    assert.equal(new URL(page.url()).searchParams.get('following'),'1');
    if(route==='/scoreboard') assert.equal(new URL(page.url()).searchParams.get('intent'),'scores');
    mode='following-failure';
  }
  mode='normal';
  pass(`${route}: following-only failure with successful scores has no false empty/team prompt; keyboard native GET retry recovers the same scope`);
}
async function orderedRefreshes(page,route) {
  for(const change of ['refinement','location','week','mode','history','season','fragment']) for(const obsolete of ['success','failure']) for(const order of ['newer-first','obsolete-first']) {
    await page.goto(origin+route+(change==='season'?'?season=2025&week=all&state=current':'?season=2026&week=7&mode=nearby&state=current')); await settled(page);
    if(change!=='season') await page.getByLabel('Or choose a school').selectOption('de-leon');
    // A controlled fetch that intentionally ignores AbortSignal models a
    // transport already completing. Every completion is acknowledged, and
    // success JSON consumption proves the generation guard was reached.
    await page.evaluate(async()=>{
      const realFetch=window.fetch.bind(window);
      const baseline=await (await realFetch('/api/games/snapshot')).json();
      window.refreshFixture={baseline,requests:[]};
      window.fetch=(input,options)=>{
        if(String(input)!=='/api/games/snapshot') return realFetch(input,options);
        const record={signal:options.signal,jsonRead:false,outcome:null};
        window.refreshFixture.requests.push(record);
        return new Promise((resolve,reject)=>{
          record.complete=(outcome,at)=>new Promise(done=>{
            record.outcome=outcome;
            if(outcome==='failure') reject(new Error('Controlled obsolete failure'));
            else resolve({ok:true,json:async()=>{record.jsonRead=true;return {...baseline,games:window.refreshFixture.requests[0]===record?[]:baseline.games,fetchedAt:at};}});
            // Acknowledgement occurs after async fetch/json continuations;
            // frames flush React rendering. No fixed timing assumption.
            setTimeout(()=>requestAnimationFrame(()=>requestAnimationFrame(done)),0);
          });
        });
      };
    });
    await page.getByRole('button',{name:'Refresh scores',exact:true}).click();
    await page.waitForFunction(()=>window.refreshFixture.requests.length===1);
    if(change==='refinement') await page.getByRole('link',{name:'Clear Current and unresolved games',exact:true}).click();
    if(change==='location') await page.getByLabel('Or choose a school').selectOption('hawley');
    if(change==='week') await page.getByRole('link',{name:'Week 8',exact:true}).click();
    if(change==='mode') await page.getByRole('link',{name:'All Games',exact:true}).click();
    if(change==='history') {await page.getByRole('link',{name:'Week 8',exact:true}).click();await page.goBack();await settled(page);}
    if(change==='season') await page.getByLabel('Season',{exact:true}).selectOption('2026');
    if(change==='fragment') {await page.evaluate(()=>location.hash='upcoming');await page.waitForFunction(()=>document.querySelector('select[name="filter"]').value==='upcoming');}
    assert.equal(await page.evaluate(()=>window.refreshFixture.requests[0].signal.aborted),true,`${change}: invalidate obsolete request`);
    await page.getByRole('button',{name:'Refresh scores',exact:true}).click();
    await page.waitForFunction(()=>window.refreshFixture.requests.length===2);
    const snapshot=()=>page.evaluate(()=>({url:location.href,rows:[...document.querySelectorAll('[data-game-id]')].map(e=>[e.dataset.gameId,e.innerText]),refresh:document.querySelector('.weekly-refresh').innerText,busy:document.querySelector('.weekly-refresh-icon').disabled,notices:[...document.querySelectorAll('.weekly-notice')].map(e=>e.innerText),status:document.querySelector('select[name="filter"]').value}));
    if(order==='newer-first') await page.evaluate(()=>window.refreshFixture.requests[1].complete('success','2026-10-05T20:00:00Z'));
    const current=await snapshot();
    assert.equal(current.busy,order==='obsolete-first');
    await page.evaluate(outcome=>window.refreshFixture.requests[0].complete(outcome,'2026-10-10T00:00:00Z'),obsolete);
    assert.equal(await page.evaluate(()=>window.refreshFixture.requests[0].outcome),obsolete);
    if(obsolete==='success') assert.equal(await page.evaluate(()=>window.refreshFixture.requests[0].jsonRead),true);
    assert.deepEqual(await snapshot(),current,`${route} ${change} ${order}: obsolete ${obsolete} cannot replace current results/loading/state`);
    if(order==='obsolete-first') await page.evaluate(()=>window.refreshFixture.requests[1].complete('success','2026-10-05T20:00:00Z'));
    assert.equal((await snapshot()).busy,false);
    assert.equal(await page.evaluate(()=>window.refreshFixture.requests[1].jsonRead),true);
    controlledOrdering.push({route,change,obsolete,completionOrder:order==='newer-first'?['newer-success',`obsolete-${obsolete}`]:[`obsolete-${obsolete}`,'newer-success'],aborted:true,jsonConsumed:obsolete==='success',preserved:true});
  }
  pass(`${route}: deterministic both completion orders for obsolete success/failure, including current loading state, after refinement/location/week/mode/history/season/fragment; abort and JSON consumption acknowledged`);
}

try {
 {
  start();
  await ready();
  browser = await chromium.launch({ args: ["--no-sandbox"], executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  const catalogContext = await context();
  const catalogPage = await catalogContext.newPage();
  for (const width of [390, 1280]) {
    await catalogPage.setViewportSize({ width, height: 900 });
    // This assertion exercises the Area-week hub. The next-game card advances with the clock.
    writeFileSync(clockFile, "2026-11-19T18:00:00Z");
    await catalogPage.goto(origin + '/schools/panhandle', { waitUntil: 'domcontentloaded' });
    await catalogPage.getByRole('heading', { name: 'Panhandle', exact: true }).waitFor();
    const recordTile = (school, label) => catalogPage.getByRole('heading', { name: school, exact: true }).locator('xpath=ancestor::section[1]').getByText(label, { exact: true }).locator('..');
    const overview = catalogPage.getByText('Season Overview', { exact: true }).locator('..');
    if (width === 1280) {
      const heading = catalogPage.getByRole('heading', { name: 'Panhandle', exact: true });
      assert.equal(await heading.evaluate(element => element.getBoundingClientRect().height <= Number.parseFloat(getComputedStyle(element).lineHeight) * 1.25), true, 'single-word planned school title fits one desktop line');
    }
    assert.match(await catalogPage.locator('main').innerText(), /Forsan/);
    await catalogPage.locator('a[href="/games/2026-area-2a-d1-i-1"]').filter({visible:true}).first().waitFor();
    assert.match(await catalogPage.locator('main').innerText(), /Fri, Nov 20/);
    assert.match(await catalogPage.locator('main').innerText(), /7:00 PM/);
    assert.match(await catalogPage.locator('main').innerText(), /Peoples Bank Stadium, Wolfforth/);
    assert.doesNotMatch(await catalogPage.locator('main').innerText(), /Pre-district standings|until district play begins/i);
    assert.equal(await catalogPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `catalog hub overflow at ${width}`);
    await catalogPage.screenshot({ path: `${evidence}/playoff-catalog-hub-${width}.png`, fullPage: true });
    writeFileSync(clockFile, "2026-11-23T18:00:00Z");
    await catalogPage.reload({ waitUntil: 'domcontentloaded' });
    await catalogPage.locator('a[href="/games/2026-regional-semifinal-2a-d1-i-1"]:visible').first().waitFor();
    assert.match(await catalogPage.locator('main').innerText(), /Ballinger/);
    assert.match(await catalogPage.locator('main').innerText(), /Lowrey Field, Lubbock/);
    assert.equal(await recordTile('Panhandle', 'Season record').locator('p').first().innerText(), '8-4', 'Panhandle hub shows its verified record through Area');
    assert.equal(await overview.locator('p').nth(1).innerText(), '8-4', 'Panhandle season overview matches its record tile');
    await catalogPage.goto(origin + '/schools/nocona', { waitUntil: 'domcontentloaded' });
    // Both Week 9 at Muenster and the bi-district game against Cisco are in the catalog.
    assert.equal(await recordTile('Nocona', 'Tracked games').locator('p').first().innerText(), '0-2', 'Nocona labels its two tracked losses');
    assert.equal(await overview.locator('p').nth(1).innerText(), '0-2', 'Nocona overview matches its tracked results');
    writeFileSync(clockFile, "");
    await catalogPage.goto(origin + '/districts/2a-d1-district-1', { waitUntil: 'domcontentloaded' });
    await catalogPage.getByText('This hub currently lists playoff schools added to VarsityVue. District membership and 2026 results may be incomplete.', { exact: true }).waitFor();
    const districtText = await catalogPage.locator('main').innerText();
    assert.match(districtText, /District membership and 2026 results may be incomplete/);
    assert.match(districtText, /Results Pending/i);
    assert.doesNotMatch(districtText, /Not Started|Pre-district standings|until district play begins/i);
    assert.equal(await catalogPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `planned district overflow at ${width}`);
    await catalogPage.screenshot({ path: `${evidence}/playoff-catalog-district-${width}.png`, fullPage: true });
  }
  // Exact candidate playoff UX in the existing read-only fixture, without deployment bypass.
  for (const width of [390, 1280]) {
    await catalogPage.setViewportSize({ width, height: 900 });
    await catalogPage.goto(origin + '/playoffs', { waitUntil: 'domcontentloaded' });
    const schoolSelect = catalogPage.getByLabel('Browse all playoff schools', { exact: true });
    assert.equal(await schoolSelect.locator('option').count(), 384);
    await schoolSelect.selectOption('2A-D2|1|Wheeler');
    const teamPath = catalogPage.locator('#team-path');
    assert.match(await teamPath.innerText(), /Seymour/);
    assert.match(await teamPath.innerText(), /7:00 PM CST/);
    assert.match(await teamPath.innerText(), /Vernon/);
    await teamPath.locator('a[href="/games/2026-bi-district-2a-d2-ii-8"]').waitFor({state:'visible'});
    assert.equal(await teamPath.locator('a[href="/games/2026-bi-district-2a-d2-ii-8"]').getAttribute('href'), '/games/2026-bi-district-2a-d2-ii-8');
    await teamPath.scrollIntoViewIfNeeded();
    assert.equal(await catalogPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `playoff path overflow at ${width}`);
    await catalogPage.screenshot({path:`${evidence}/playoff-path-${width}.png`});
    await teamPath.locator('a[href="/games/2026-area-2a-d2-ii-4"]').waitFor({state:'visible'});
    assert.match(await teamPath.innerText(), /Holliday/);
    await teamPath.locator('a[href="/games/2026-bi-district-2a-d2-ii-8"]').click();
    await catalogPage.getByRole('heading', {level:1, name:/Seymour.*Wheeler/}).waitFor();
    assert.equal(await catalogPage.getByText('Neutral site', {exact:true}).count(), 0);
    assert.equal(await catalogPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `playoff Game Center overflow at ${width}`);
    await catalogPage.screenshot({path:`${evidence}/playoff-game-center-${width}.png`});
    await catalogPage.goto(origin + '/games/cisco-vs-nocona-2026-bi-district');
    const noconaLinks = await catalogPage.locator('main a[href="/schools/nocona"]:visible').all();
    assert.ok(noconaLinks.length > 0);
    for (const link of noconaLinks) assert.doesNotMatch(await link.innerText(), /0-0/);
    await catalogPage.screenshot({path:`${evidence}/playoff-nocona-record-${width}.png`});
  }
  pass('Playoff live candidate: all 384 qualified choices, Wheeler schedule and Game Center, unknown neutrality/record presentation, no overflow at 390/1280; screenshots');
  await catalogContext.close();
  pass('Playoff catalog: planned hub unknown record and empty schedule; partial district membership/results notice; no horizontal overflow at 390/1280; read-only fixture screenshots');
  {
    const centerContext = await context();
    const center = await centerContext.newPage();
    const original = { ...rows[0] };
    const runtimeErrors = [];
    center.on('pageerror', error => runtimeErrors.push(error.message));
    let checks = 0;
    center.on('request', request => { if (request.url().endsWith('/api/games/snapshot')) checks++; });
    await center.clock.install();
    for (const width of [390, 1280]) {
      await center.setViewportSize({ width, height: 900 });
      await center.goto(origin + '/games/albany-at-stamford-2026-week-7');
      const story = center.getByRole('link', { name: 'Read Game Preview →', exact: true });
      assert.equal(await story.getAttribute('href'), '/coverage/albany-stamford-century-old-rivalry-week-7-2026');
      await story.scrollIntoViewIfNeeded();
      assert.equal(await story.isVisible(), true);
      assert.equal(await center.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await center.screenshot({ path: `${evidence}/game-center-article-${width}.png`, fullPage: true });
      await story.click();
      await center.getByRole('heading', { name: 'Albany at Stamford: Another Chapter in a Century-Old Rivalry', exact: true }).waitFor();
    }
    await center.setViewportSize({ width: 390, height: 900 });
    await center.goto(origin + '/games/' + original.game_id);
    assert.equal(await center.getByRole('link', { name: 'Read Game Preview →', exact: true }).count(), 0);
    const score = () => center.locator('a[href="/schools/hawley"] [data-team-score]');
    await center.getByRole('button', { name: 'Refresh scores', exact: true }).waitFor();
    await center.waitForFunction(() => document.body.innerText.includes('Scores checked'));
    assert.equal(await score().innerText(), '0');
    rows[0] = { ...original, home_score: 7 };
    await center.clock.runFor(30000);
    await center.waitForFunction(() => document.querySelector('a[href="/schools/hawley"] [data-team-score]')?.textContent === '7');
    assert.match(await center.locator('main').innerText(), /Updated by @friday_fan/);
    mode = 'failure';
    await center.getByRole('button', { name: 'Refresh scores', exact: true }).click();
    await center.getByRole('button', { name: 'Retry scores', exact: true }).waitFor();
    assert.equal(await score().innerText(), '7');
    assert.match(await center.locator('main').innerText(), /Updated by @friday_fan/);
    mode = 'normal';
    rows[0] = { ...original, home_score: 14 };
    await center.getByRole('button', { name: 'Retry scores', exact: true }).click();
    await center.waitForFunction(() => document.querySelector('a[href="/schools/hawley"] [data-team-score]')?.textContent === '14');
    await centerContext.setOffline(true);
    await center.getByRole('status').filter({ hasText: 'Offline' }).waitFor();
    const paused = checks;
    await center.clock.runFor(30000);
    assert.equal(checks, paused);
    assert.equal(await score().innerText(), '14');
    await centerContext.setOffline(false);
    await center.getByRole('button', { name: 'Refresh scores', exact: true }).waitFor();
    rows[0] = { ...original, status: 'final', home_score: 21, result_type: 'played' };
    await center.clock.runFor(30000);
    await center.waitForFunction(() => document.querySelector('a[href="/schools/hawley"] [data-team-score]')?.textContent === '21');
    const completed = checks;
    await center.clock.runFor(60000);
    assert.equal(checks, completed, 'FINAL must stop automatic snapshot requests');
    assert.deepEqual(runtimeErrors, []);
    await center.screenshot({ path: `${evidence}/game-center-refresh-final.png`, fullPage: true });
    rows[0] = original;
    await centerContext.close();
    pass('Game Center: actual RSC LIVE refresh, failure retention and attribution, retry recovery, offline pause, FINAL stops polling, no browser runtime errors');
  }
  let c = await context();
  await authenticated(c);
  let page = await c.newPage();
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error("BROWSER RUNTIME ERROR", e.message);
  });
  for (const route of ["/games", "/scoreboard"]) {
    await allGamesRefinements(page, route);
    // The history regression deliberately restores entries with pending router work.
    // Start the independent failure scenario in a fresh document, keeping the same
    // authenticated context and error assertions, so late history navigation cannot
    // abort its initial full-page navigation.
    await page.close();
    page = await c.newPage();
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error("BROWSER RUNTIME ERROR", e.message);
    });
    await followingFailure(page, route);
    await orderedRefreshes(page, route);
  }
  for (const route of ["/games", "/scoreboard"]) {
    await nearMePresentation(page, route);
    await page.setViewportSize({ width: 390, height: 900 });
    await statusRegressions(page, route);
    await nearbyStatusRegression(page, route);
  }
  {
    for (const route of ["/games", "/scoreboard"]) await refinementRegressions(page, route);
    const nativeContext = await context({javaScriptEnabled:false});
    await authenticated(nativeContext);
    const native = await nativeContext.newPage();
    for (const route of ["/games", "/scoreboard"]) {
      await statusRegressions(native, route, true);
      await native.goto(origin+route+'?season=2026&week=7&result=verified&classification=Unknown%20fixture%20classification');
      await native.locator('.weekly-filters summary').click();
      assert.equal(await native.locator('select[name="classification"]').inputValue(),'Unknown fixture classification');
      await nativeGet(native,()=>native.getByRole('button',{name:'Apply filters',exact:true}).click());
      assert.equal(new URL(native.url()).searchParams.get('classification'),'Unknown fixture classification');
      await nativeGet(native,()=>native.getByRole('link',{name:'Clear Verified finals only',exact:true}).click());
      assert.equal(new URL(native.url()).searchParams.get('classification'),'Unknown fixture classification');
      assert.equal(new URL(native.url()).searchParams.has('result'),false);
    }
    await nativeContext.close();
  }
  for (const route of ["/games", "/scoreboard"]) {
  const label = route.slice(1);
  for (const width of [390, 400, 430, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(origin + route + "?week=7");
    await settled(page);
    assert.equal(
      await page.getByRole("heading", { name: /Your Teams/ }).count(),
      1,
    );
    assert.equal(
      await page
        .locator('[data-game-id="de-leon-at-hawley-2026-week-7"]')
        .count(),
      1,
    );
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (width < 1024)
      assert.ok(
        await page.locator(".weekly-mobile-nav").evaluate((e) => {
          const r = e.getBoundingClientRect();
          return r.bottom <= innerHeight + 1 && r.top >= innerHeight - 100;
        }),
        "Mobile navigation must sit at the viewport bottom",
      );

    await page.screenshot({
      path: `${evidence}/${label}-weekly-${width}.png`,
      fullPage: true,
    });
    await chooseStatus(page, "live");
    assert.equal(await page.locator("[data-game-id]").count(), 2);
    assert.match(
      await page.locator("main").innerText(),
      /Updated by @friday_fan/,
    );
    assert.equal(
      await page
        .locator(
          '[data-game-id="de-leon-at-hawley-2026-week-7"] .weekly-teams strong',
        )
        .allTextContents()
        .then((x) => x.join(",")),
      "0,0",
    );
    await page.screenshot({
      path: `${evidence}/${label}-live-${width}.png`,
      fullPage: true,
    });
    await chooseStatus(page, "completed");
    assert.match(await page.locator("main").innerText(), /Cancelled/);
    assert.match(await page.locator("main").innerText(), /Forfeit/);
    assert.equal(
      await page
        .locator(
          '[data-game-id="crawford-at-hubbard-2026-week-7"] .weekly-teams strong',
        )
        .allTextContents()
        .then((x) => x.join(",")),
      ",",
    );
    const scoredFinal = page.locator('[data-game-id="albany-at-stamford-2026-week-7"]');
    assert.deepEqual(await scoredFinal.locator(".weekly-teams strong").allTextContents(), ["100","107"]);
    assert.ok(await scoredFinal.evaluate(e => {
      const share = e.querySelector(".weekly-share button").getBoundingClientRect();
      const actions = e.querySelector(".weekly-actions summary").getBoundingClientRect();
      return [...e.querySelectorAll(".weekly-teams strong")].every(score => score.getBoundingClientRect().right <= Math.min(share.left, actions.left));
    }), "Three-digit final scores must not intersect share or overflow actions");
    await page.screenshot({
      path: `${evidence}/${label}-completed-${width}.png`,
      fullPage: true,
    });
  }
    await page.goto(origin + route + "?week=7&view=current");
    await settled(page);
    assert.match(await page.locator("main").innerText(), /Legacy link scope/);
    await page.screenshot({ path: `${evidence}/${label}-current-1280.png`, fullPage: true });
    for (const width of [390, 400, 430, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(origin + route + "?week=7&view=current");
      await settled(page);
      assert.match(await page.locator("main").innerText(), /Legacy link scope/);
      await page.screenshot({ path: `${evidence}/${label}-current-${width}.png`, fullPage: true });
      await page.goto(origin + route + "?week=7&mode=nearby");
      await settled(page);
      await page.getByLabel("Or choose a school").selectOption("hawley");
      assert.ok(await page.locator("[data-game-id]").count() > 0);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: `${evidence}/${label}-nearby-${width}.png`, fullPage: true });
      await page.goto(origin + route + "?week=7&filter=live");
      await settled(page);
      await page.evaluate(() => document.documentElement.style.fontSize = "200%");
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.ok(await page.evaluate(() => ![document.documentElement, document.body, document.querySelector("main")].some(e => ["hidden", "clip"].includes(getComputedStyle(e).overflowX))));
      assert.ok(await page.locator('footer [aria-label="VarsityVue home"] h2').evaluate(e => {
        const style = getComputedStyle(e);
        return e.getBoundingClientRect().height <= parseFloat(style.lineHeight) * 2 + 1;
      }), "Enlarged footer brand must remain readable within two lines");
      await page.getByRole("button", { name: "Refresh scores", exact: true }).focus();
      assert.ok(await page.getByRole("button", { name: "Refresh scores", exact: true }).evaluate(e => getComputedStyle(e).outlineStyle !== "none"));
      await chooseStatus(page, "completed");
      assert.match(await page.locator("main").innerText(), /Cancelled/);
      assert.equal(new URL(page.url()).pathname, route);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (width < 1024) {
        assert.ok(await page.locator(".weekly-mobile-nav").evaluate(e => {
          const r = e.getBoundingClientRect();
          return r.bottom <= innerHeight + 1 && [...e.querySelectorAll("a")].every(a => a.scrollWidth <= a.clientWidth && a.scrollHeight <= a.clientHeight);
        }));
      }
      await stressCardText(page);
      await assertActionLayout(page);
      await page.screenshot({ path: `${evidence}/${label}-text-200-${width}.png`, fullPage: true });
    }
    await page.goto(origin + route + "?week=7&filter=live");
    await settled(page);
    const row = page.locator('[data-game-id="de-leon-at-hawley-2026-week-7"]');
    await row.locator("summary").click();
    const detailHref = await row.getByRole("link", { name: "Game Center →" }).getAttribute("href");
    await page.goto(origin + detailHref);
    await page.getByRole("link", { name: "← Back to Games" }).click();
    await settled(page);
    assert.equal(new URL(page.url()).pathname, route);
    assert.match(page.url(), /week=7.*filter=live/);
    for (const [fragment, expected] of [["live-now", "live"], ["final-scores", "completed"], ["upcoming", "upcoming"], ["nearby-games", "nearby"]]) {
      await page.goto(origin + route + "?week=7#" + fragment);
      await settled(page);
      assert.equal(new URL(page.url()).pathname, route);
      assert.match(page.url(), expected === "nearby" ? /mode=nearby/ : new RegExp("filter=" + expected));
      assert.ok(page.url().endsWith("#all-matchups"));
    }
  }
  pass(
    "Both aliases: Current, Nearby, 200% text, 390/400/430/1280 layouts: followed dedupe, authoritative live, zero scores, completed and exceptional outcomes, no overflow",
  );
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(origin + "/games?week=7&mode=nearby");
  await settled(page);
  assert.equal(await page.evaluate(() => window.locationCalls), 0);
  await page.getByLabel("Or choose a school").selectOption("hawley");
  assert.ok((await page.locator("[data-game-id]").count()) > 0);
  assert.match(await page.locator("main").innerText(), /nearest first/);
  assert.equal(await page.evaluate(() => window.locationCalls), 0);
  assert.ok(!page.url().includes("latitude"));
  await page.screenshot({ path: `${evidence}/nearby-390.png`, fullPage: true });
  await page
    .getByRole("button", { name: "Use my location", exact: true })
    .click();
  assert.equal(await page.evaluate(() => window.locationCalls), 1);
  assert.deepEqual(await page.evaluate(() => window.geoCallbacks[0].options), {
    enableHighAccuracy: false,
    timeout: 10000,
    maximumAge: 0,
  });
  await page.getByRole("link", { name: "Week 8", exact: true }).click();
  await page.evaluate(() =>
    window.geoCallbacks[0].success({
      coords: { latitude: 32.6, longitude: -99.7, accuracy: 10 },
    }),
  );
  assert.match(
    await page.locator("main").innerText(),
    /Choose a school or use your location/,
  );
  assert.ok(!page.url().includes("latitude"));
  await page.getByRole("link", { name: "Week 6", exact: true }).click();
  assert.match(
    await page.locator("main").innerText(),
    /Near Me is unavailable for Week 6/,
  );
  assert.equal(await page.getByRole("button", { name: "Use my location" }).count(), 0);
  await page.screenshot({
    path: `${evidence}/nearby-unavailable-390.png`,
    fullPage: true,
  });
  pass(
    "Nearby explicit permission, school fallback, stale callback cancellation, week gate, no coordinates in URL",
  );
  for (const [legacy, filter] of [
    ["final", "completed"],
    ["upcoming", "all"],
    ["district", "all"],
  ]) {
    await page.goto(origin + `/games?status=${legacy}`);
    await settled(page);
    assert.match(page.url(), /week=all/);
    assert.match(await page.locator("main").innerText(), /Legacy link scope/);
    if (filter === "completed")
      assert.equal(
        await page
          .locator('[data-game-id="comanche-at-millsap-2026-week-7"]')
          .count(),
        0,
      );
  }
  const response = await fetch(
    origin + "/scoreboard?week=7&q=Hawley&filter=live&latitude=32",
    { redirect: "manual" },
  );
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("location"), null);
  assert.match(await response.text(), /Games &amp; Scores/);
  await page.goto(origin + "/scoreboard?week=7#live-now");
  await settled(page);
  console.log("LEGACY FRAGMENT URL", page.url());
  assert.equal(await page.locator('select[name="filter"]').inputValue(), "live");
  await chooseStatus(page, "upcoming");
  await page.goBack();
  await page.waitForFunction(() => document.querySelector('select[name="filter"]')?.value === "live");
  await page.goForward();
  await page.waitForFunction(() => document.querySelector('select[name="filter"]')?.value === "upcoming");
  pass(
    "Direct 200 aliases, fragments, history and legacy final/current/district semantics",
  );
  await page.goto(origin + "/games?week=7&filter=live");
  await settled(page);
  const first = page.locator('[data-game-id="de-leon-at-hawley-2026-week-7"]');
  await first.locator("summary").click();
  const detail = await first
    .getByRole("link", { name: "Game Center →" })
    .getAttribute("href");
  await page.goto(origin + detail);
  await page.getByRole("link", { name: "← Back to Games" }).click();
  await settled(page);
  assert.match(page.url(), /week=7/);
  assert.match(page.url(), /filter=live/);
  mode = "failure";
  await page.getByRole("button", { name: "Refresh scores", exact: true }).click();
  await page.getByRole("button", { name: "Retry score refresh", exact: true }).waitFor();
  assert.match(await first.innerText(), /Updated by @friday_fan/);
  assert.equal(await page.locator("[data-game-id]").count(), 2);
  await page.screenshot({
    path: `${evidence}/stale-error-390.png`,
    fullPage: true,
  });
  mode = "normal";
  rows[0] = {
    ...rows[0],
    status: "final",
    home_score: 14,
    away_score: 7,
    attribution_type: "verified",
    attribution_username: null,
  };
  await first.locator("summary").click();
  await page.getByRole("button", { name: "Retry score refresh", exact: true }).click();
  await page
    .getByRole("button", { name: "Apply updates", exact: true })
    .waitFor();
  assert.match(await first.innerText(), /Final · moved to Completed/);
  assert.equal(await first.locator("details").getAttribute("open"), "");
  assert.match(await first.locator(".weekly-teams").innerText(), /7/);
  await page
    .getByRole("button", { name: "Apply updates", exact: true })
    .click();
  assert.equal(await first.count(), 0);
  pass(
    "Game Center returns public filters; refresh failure retains attribution; live-to-final keeps row/actions until Apply updates",
  );
  rows[0] = {
    ...rows[0],
    status: "live",
    verified_at: new Date().toISOString(),
    attribution_type: "publisher",
    attribution_username: "friday_fan",
  };
  await page.goto(origin + "/games?week=7&filter=live");
  await settled(page);
  await page.getByRole("button", { name: "Refresh scores", exact: true }).focus();
  assert.ok(
    await page
      .getByRole("button", { name: "Refresh scores", exact: true })
      .evaluate((e) => getComputedStyle(e).outlineStyle !== "none"),
  );
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  await page.screenshot({
    path: `${evidence}/text-200-390.png`,
    fullPage: true,
  });
  console.log(
    "ENLARGED LAYOUT",
    await page.evaluate(() => ({
      width: innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      overflow: [...document.querySelectorAll("body *")]
        .filter((e) => {
          const r = e.getBoundingClientRect();
          return (
            r.right > innerWidth + 1 &&
            r.width > 0 &&
            getComputedStyle(e).position !== "absolute" &&
            !e.closest(".weekly-tabs,.weekly-status-filters")
          );
        })
        .map((e) => ({
          tag: e.tagName,
          cls: e.className,
          text: e.textContent?.slice(0, 60),
          right: e.getBoundingClientRect().right,
        }))
        .slice(0, 12),
    })),
  );
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.screenshot({
    path: `${evidence}/text-200-390.png`,
    fullPage: true,
  });
  assert.equal(errors.length, 0, errors.join("\n"));
  pass("Visible keyboard focus, 200% root text, no browser runtime errors");

  const timed = await c.newPage();
  let refreshRequests = 0;
  timed.on("request", (r) => {
    if (r.url().endsWith("/api/games/snapshot")) refreshRequests++;
  });
  await timed.clock.install();
  await timed.goto(origin + "/games?week=7&filter=live");
  await settled(timed);
  let nextResponse = timed.waitForResponse((r) =>
    r.url().endsWith("/api/games/snapshot"),
  );
  await timed.clock.runFor(30000);
  await nextResponse;
  assert.equal(refreshRequests, 1);
  await timed.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const hiddenRequests = refreshRequests;
  await timed.clock.runFor(30000);
  assert.equal(refreshRequests, hiddenRequests);
  nextResponse = timed.waitForResponse((r) =>
    r.url().endsWith("/api/games/snapshot"),
  );
  await timed.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: false,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await nextResponse;
  await c.setOffline(true);
  await timed.getByText(/Offline · refresh paused/).waitFor();
  const offlineRequests = refreshRequests;
  await timed.clock.runFor(30000);
  assert.equal(refreshRequests, offlineRequests);
  nextResponse = timed.waitForResponse((r) =>
    r.url().endsWith("/api/games/snapshot"),
  );
  await c.setOffline(false);
  await nextResponse;
  const snapshot = await fetch(origin + "/api/games/snapshot").then((r) =>
    r.json(),
  );
  assert.ok(
    !JSON.stringify(snapshot).match(
      /sourceReferences|verifiedAt|source_submission_id|updated_by|applicant_id|submitted_by/,
    ),
  );
  let release;
  const delayed = new Promise((r) => (release = r));
  let started;
  const pendingRefresh = new Promise((r) => (started = r));
  await timed.route("**/api/games/snapshot", async (route) => {
    started();
    await delayed;
    try {
      await route.fulfill({
        json: {
          ...snapshot,
          games: snapshot.games.map((g) => ({
            ...g,
            homeScore: 999,
            awayScore: 999,
          })),
        },
      });
    } catch {
      /* Request was cancelled by the week change. */
    }
  });
  await timed.getByRole("button", { name: "Refresh scores", exact: true }).click();
  await pendingRefresh;
  await timed.getByRole("link", { name: "Week 8", exact: true }).click();
  release();
  await settled(timed);
  assert.equal(await timed.locator("[data-game-id]").count(), 0);
  assert.match(timed.url(), /week=8/);
  await timed.close();
  pass(
    "30-second foreground cadence, hidden/offline pause and resume, public snapshot allowlist, old refresh cancelled on week change",
  );
  await c.close();
  c = await context({ javaScriptEnabled: false });
  await authenticated(c);
  for (const route of ["/games", "/scoreboard"]) {
    const native = await c.newPage();
    await statusRegressions(native, route, true);
    await native.close();
  }
  for (const route of ["/games", "/scoreboard"]) {
  page = await c.newPage();
  await page.goto(origin + route + "?week=7");
  assert.ok((await page.locator("[data-game-id]").count()) > 0);
  await chooseStatus(page, "completed");
  assert.match(page.url(), /filter=completed/);
  assert.match(await page.locator("main").innerText(), /Cancelled/);
  assert.equal(new URL(page.url()).pathname, route);
  }
  // Native-GET legacy transitions also require the raw catalog's pre-kickoff Upcoming game.
  writeFileSync(clockFile, "2026-10-05T20:00:00Z");
  for (const route of ["/games", "/scoreboard"]) {
    page = await c.newPage();
    const ids = () => page.locator("[data-game-id]").evaluateAll(es => es.map(e => e.dataset.gameId).sort());
    for (const [legacy, target, expected, excluded] of [
      ["state=current", "completed", "albany-at-stamford-2026-week-7", "rio-vista-at-tolar-2026-week-7"],
      ["result=verified&filter=legacy-completed", "upcoming", "rio-vista-at-tolar-2026-week-7", "albany-at-stamford-2026-week-7"],
      ["view=current", "completed", "albany-at-stamford-2026-week-7", "rio-vista-at-tolar-2026-week-7"],
      ["status=final", "upcoming", "rio-vista-at-tolar-2026-week-7", "albany-at-stamford-2026-week-7"],
    ]) {
      await page.goto(origin + route + "?season=2026&week=7&filter=" + target);
      const ordinary = await ids();
      assert.ok(ordinary.includes(expected)); assert.ok(!ordinary.includes(excluded));
      await page.goto(origin + route + "?season=2026&week=7&" + legacy);
      await chooseStatus(page,target);
      const url = new URL(page.url());
      assert.equal(url.searchParams.get("state"),null);
      assert.equal(url.searchParams.get("result"),null);
      assert.deepEqual(await ids(), ordinary, "Legacy transition must select the same games as the ordinary status URL");
    }
    await authenticated(c);
    await page.goto(origin + route + "?season=2026&week=7&state=current&q=Hawley&following=1&classification=2A+Division+I&district=1&mode=nearby&radius=100");
    // School centers are memory-only: SSR must retain public Nearby context without inventing a location.
    await chooseStatus(page,"completed");
    const q = new URL(page.url()).searchParams;
    for (const [key,value] of Object.entries({season:"2026",week:"7",q:"Hawley",following:"1",classification:"2A Division I",district:"1",mode:"nearby",radius:"100"})) assert.equal(q.get(key),value);
    assert.match(await page.locator("main").innerText(),/Near Me needs JavaScript/);
    assert.equal(await page.locator('.weekly-location').isVisible(),false);
    assert.equal(await page.locator('.weekly-measurement').getByRole('link',{name:'Privacy',exact:true}).isVisible(),true);
    assert.equal(await page.getByRole('link',{name:'Browse All Games',exact:true}).isVisible(),true);
    await page.close();
  }
  await c.close();
  writeFileSync(clockFile, "");
  pass("F2: Both aliases without JavaScript: legacy current/verified transitions match expected ordinary games; unrelated public context preserved");
  c = await context();
  await authenticated(c);
  page = await c.newPage();
  mode = "failure";
  await page.goto(origin + "/games?week=7");
  await settled(page);
  assert.match(
    await page.locator("main").innerText(),
    /Scheduled information and repository results remain available/,
  );
  assert.match(
    await page.locator("main").innerText(),
    /Your Teams could not be loaded/,
  );
  mode = "normal";
  await c.close();
  pass("Initial score and follow outage show independent fallback messages");
  const sharing = await context();
  await sharing.addInitScript(() => {
    window.shared = []; window.copied = []; window.shareMode = "native"; window.clipboardMode = "success";
    Object.defineProperty(navigator, "share", {configurable:true, value: async data => {
      window.shared.push(data);
      if (window.shareMode === "cancel") throw new DOMException("Cancelled", "AbortError");
      if (window.shareMode === "copy") throw new Error("Unavailable");
      if (window.shareMode === "deferred") return new Promise((resolve,reject) => {window.resolveShare=resolve;window.rejectShare=reject;});
    }});
    Object.defineProperty(navigator, "clipboard", {configurable:true, value:{writeText:async data => {
      window.copied.push(data);
      if (window.clipboardMode === "reject") throw new Error("Clipboard unavailable");
      if (window.clipboardMode === "deferred") return new Promise(resolve => {window.resolveCopy=resolve;});
    }}});
  });
  const sharePage = await sharing.newPage();
  sharePage.on("pageerror", e => errors.push(e.message));
  const spotlightPath = "/spotlight/bremond-jaden-scott-2026";
  const spotlightUrl = "https://varsityvue.com" + spotlightPath;
  await sharePage.setViewportSize({width: 390, height: 844});
  await sharePage.goto(origin + "/schools/bremond");
  const athleteShare = sharePage.locator("#jaden-scott-2026").getByRole("button", { name: /^Share Jaden Scott/ });
  await athleteShare.click();
  await sharePage.waitForFunction(url => window.shared.at(-1)?.url === url, spotlightUrl);
  assert.equal(await sharePage.locator('meta[property="og:url"]').getAttribute("content"), "https://varsityvue.com/schools/bremond");
  await sharePage.goto(origin + spotlightPath + "?fbclid=test");
  assert.equal(await sharePage.locator('meta[property="og:url"]').getAttribute("content"), spotlightUrl);
  assert.equal(await sharePage.locator('meta[property="og:image"]').getAttribute("content"), spotlightUrl + "/card.png");
  await sharePage.evaluate(() => window.shareMode = "copy");
  await athleteShare.click();
  await sharePage.getByText("Link copied", {exact: true}).waitFor();
  assert.deepEqual(await sharePage.evaluate(() => window.copied), [spotlightUrl]);
  pass("Bremond hub and athlete shares have separate URLs. The spotlight copies its canonical link and declares the photo card.");
  for (const width of [390,400,430,1280]) {
    await sharePage.setViewportSize({width,height:900});
    for (const slug of ["hamilton","santo","de-leon","stephenville"]) {
      await sharePage.goto(origin + "/schools/" + slug);
      await sharePage.getByRole("button",{name:/^Share /}).first().waitFor();
      assert.equal(await sharePage.getByText("Follow this team to see its games and coverage first. Email alerts are a separate choice in Account.").count(),0);
      assert.ok(await sharePage.getByRole("button",{name:/^Follow /}).count());
      const button = sharePage.getByRole("button",{name:/^Share /}).first();
      const box = await button.boundingBox(); assert.ok(box.width >=44 && box.height >=44);
      await button.click();
      assert.equal(await sharePage.evaluate(() => window.shared.at(-1).url), "https://varsityvue.com/schools/"+slug);
      assert.equal(await sharePage.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
      await sharePage.screenshot({path:`${evidence}/school-${slug}-${width}.png`,fullPage:true});
      await sharePage.evaluate(() => document.documentElement.style.fontSize = "200%");
      assert.ok(await sharePage.locator("h1").evaluate(e => e.scrollWidth <= e.clientWidth + 1), "Enlarged school name must wrap inside its column");
      assert.ok(await sharePage.locator("h1").evaluate(e => {
        const h=e.getBoundingClientRect(), section=e.closest("section");
        const controls=[...section.querySelectorAll("button")].map(b=>b.getBoundingClientRect());
        return controls.every(b => h.left >= b.right || h.right <= b.left || h.top >= b.bottom || h.bottom <= b.top);
      }), "School title must not collide with Follow/Share");
      await button.click();
      assert.equal(await sharePage.evaluate(() => window.shared.at(-1).url), "https://varsityvue.com/schools/"+slug);
      await sharePage.evaluate(() => window.scrollTo(0,0));
      const heroBox = await sharePage.locator("section").filter({has:sharePage.locator("h1")}).boundingBox();
      await sharePage.screenshot({path:`${evidence}/school-${slug}-text-200-${width}.png`,fullPage:true,clip:heroBox});
      assert.ok(await sharePage.locator("h1").evaluate(e => {
        const hero=e.closest("section"), bounds=hero.getBoundingClientRect();
        return [...hero.querySelectorAll("button")].every(control => {
          const b=control.getBoundingClientRect();
          return b.left >= bounds.left && b.right <= bounds.right && b.width >=44 && b.height >=44;
        });
      }), "Enlarged hero controls must remain accessible inside the hero");
      console.log("SCHOOL TEXT 200",slug,width,await sharePage.evaluate(() => [...document.querySelectorAll("body *")].filter(e => {const b=e.getBoundingClientRect();return b.right > innerWidth+1 && b.width && getComputedStyle(e).position !== "absolute";}).slice(0,8).map(e=>({tag:e.tagName,class:e.className,text:e.textContent.slice(0,60)}))));
    }
    await sharePage.goto(origin+"/schools");
    await sharePage.getByRole('heading', {level:1,name:'Teams',exact:true}).waitFor();
    await sharePage.getByRole('searchbox').fill('Cisco');
    const cisco = sharePage.locator('[data-team-slug="cisco"]');
    await cisco.getByRole('button', {name:'Follow Cisco',exact:true}).waitFor();
    assert.equal(await sharePage.locator('[data-team-slug]').count(),1);
    assert.equal(await cisco.locator('a button, a form').count(),0);
    assert.equal(await sharePage.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
    await sharePage.screenshot({path:`${evidence}/directory-${width}.png`,fullPage:true});
    await sharePage.goto(origin + '/coverage');
    const storyButtons = sharePage.getByRole('button', {name:/^Share /});
    assert.ok(await storyButtons.count() > 1);
    for(const button of (await storyButtons.all()).slice(0,2)) {
      await button.click();
      const shared = await sharePage.evaluate(() => window.shared.at(-1));
      assert.match(shared.url, /^https:\/\/varsityvue\.com\/coverage\/[a-z0-9-]+$/);
      assert.equal(new URL(sharePage.url()).pathname,'/coverage');
    }
    assert.equal(await sharePage.locator('a button').count(),0);
    assert.equal(await sharePage.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
    await sharePage.evaluate(() => window.shareMode='cancel');
    const beforeCancel = await sharePage.evaluate(() => window.copied.length);
    await storyButtons.first().click();
    assert.equal(await sharePage.evaluate(() => window.copied.length),beforeCancel);
    await sharePage.evaluate(() => window.shareMode='copy');
    await storyButtons.first().click();
    await sharePage.getByRole('status').filter({hasText:'Link copied'}).waitFor();
    assert.match(await sharePage.evaluate(() => window.copied.at(-1)), /https:\/\/varsityvue\.com\/coverage\//);
    await sharePage.evaluate(() => window.shareMode='native');
    await sharePage.screenshot({path:`${evidence}/coverage-sharing-${width}.png`,fullPage:true});
    await sharePage.goto(origin+"/games?week=7"); await settled(sharePage);
    assert.equal(await sharePage.locator(".weekly-status-filters").count(),0);
    assert.equal(await sharePage.getByRole("button",{name:"Share",exact:true}).count(),0);
    for (const filter of ["all","live","completed","upcoming"]) {
      await chooseStatus(sharePage,filter);
      assert.equal(await sharePage.locator('select[name="filter"]').inputValue(),filter);
      if (await sharePage.locator("[data-game-id]").count()) {
        const game = sharePage.locator("[data-game-id]").first();
        const id = await game.getAttribute("data-game-id");
        await game.getByRole("button",{name:/^Share /}).click();
        const data = await sharePage.evaluate(() => window.shared.at(-1));
        assert.equal(data.url, "https://varsityvue.com/games/"+encodeURIComponent(id));
        assert.ok(!data.url.includes("return="));
      }
    }
    await sharePage.screenshot({path:`${evidence}/sharing-${width}.png`,fullPage:true});
  }
  await sharePage.goto(origin+"/games?week=7&filter=live"); await settled(sharePage);
  const shareButton = sharePage.locator("[data-game-id]").first().getByRole("button",{name:/^Share /});
  await sharePage.evaluate(() => window.shareMode="cancel"); await shareButton.click();
  assert.equal(await sharePage.evaluate(() => window.copied.length),0);
  await sharePage.evaluate(() => window.shareMode="copy"); await shareButton.click();
  await sharePage.getByRole("status").filter({hasText:"Link copied"}).waitFor();
  assert.match(await sharePage.evaluate(() => window.copied.at(-1)),/https:\/\/varsityvue.com\/games\//);
  await sharePage.evaluate(() => Object.defineProperty(navigator,"share",{value:undefined})); await shareButton.click();
  assert.equal(await sharePage.evaluate(() => window.copied.length),2);
  await sharePage.clock.install();
  await sharePage.evaluate(() => {
    // Restore a deferred native mock after the no-native fallback test.
    Object.defineProperty(navigator,"share",{value:data => {window.shared.push(data);return new Promise((resolve,reject) => {window.resolveShare=resolve;window.rejectShare=reject;});}});
  });
  const attempts = await sharePage.evaluate(() => window.shared.length);
  // Two activations in the same browser task exercise the synchronous guard.
  await shareButton.evaluate(button => {button.click();button.click();button.dispatchEvent(new MouseEvent("click",{bubbles:true}));});
  assert.equal(await sharePage.evaluate(() => window.shared.length),attempts+1);
  assert.equal(await sharePage.evaluate(() => window.copied.length),2);
  assert.equal(await shareButton.isDisabled(),true);
  await sharePage.evaluate(() => window.resolveShare());
  await sharePage.waitForFunction(() => !document.querySelector(".weekly-share button").disabled);
  await shareButton.click();
  await sharePage.evaluate(() => window.rejectShare(new DOMException("Cancelled","AbortError")));
  await sharePage.waitForFunction(() => !document.querySelector(".weekly-share button").disabled);
  assert.equal(await sharePage.evaluate(() => window.copied.length),2);
  await shareButton.click();
  await sharePage.evaluate(() => {window.clipboardMode="deferred"; window.rejectShare(new Error("Unavailable"));});
  await sharePage.waitForFunction(() => typeof window.resolveCopy === "function");
  await shareButton.evaluate(button => {button.click();button.dispatchEvent(new MouseEvent("click",{bubbles:true}));});
  assert.equal(await sharePage.evaluate(() => window.shared.length),attempts+3);
  assert.equal(await sharePage.evaluate(() => window.copied.length),3);
  await sharePage.evaluate(() => window.resolveCopy());
  await sharePage.waitForFunction(() => !document.querySelector(".weekly-share button").disabled);
  pass("F3: Deferred native and clipboard promises guard repeated activation; success/cancel/rejection release guard; cancel never copies");
  await sharePage.evaluate(() => {Object.defineProperty(navigator,"share",{value:undefined});window.clipboardMode="success";});
  const feedback = sharePage.getByRole("status").filter({hasText:"Link copied"});
  await sharePage.clock.runFor(3000);
  await shareButton.click();
  await sharePage.clock.runFor(1001);
  assert.equal(await feedback.count(),1,"Older feedback timeout cannot dismiss newer feedback");
  const secondButton = sharePage.locator("[data-game-id]").nth(1).getByRole("button",{name:/^Share /});
  await secondButton.click();
  assert.equal(await feedback.count(),2);
  assert.ok(await feedback.evaluateAll(es => {
    const [a,b] = es.map(e=>e.getBoundingClientRect());
    return a.bottom <= b.top || b.bottom <= a.top || a.right <= b.left || b.right <= a.left;
  }),"Multiple copied messages must not occupy identical fixed coordinates");
  await assertActionLayout(sharePage);
  await sharePage.screenshot({path:`${evidence}/copied-multiple-cards.png`,fullPage:true});
  await sharePage.clock.runFor(4001);
  assert.equal(await feedback.count(),0,"Copied feedback expires after four seconds");
  await shareButton.click();
  const previousScore=rows[0].home_score;
  rows[0].home_score=previousScore+1;
  await sharePage.getByRole("button",{name:"Refresh scores",exact:true}).click();
  await sharePage.waitForFunction(() => !document.querySelector('[data-game-id="de-leon-at-hawley-2026-week-7"] [role="status"]').textContent);
  assert.equal(await feedback.count(),0,"Changed share content resets obsolete feedback immediately");
  rows[0].home_score=previousScore;
  await shareButton.click();
  await sharePage.getByRole("link",{name:"Week 8",exact:true}).click();
  await sharePage.clock.runFor(5000);
  assert.equal(await feedback.count(),0,"Feedback and timer do not survive card unmount");
  pass("F4: Local live status feedback, multiple cards, four-second expiry, stale timeout protection and navigation cleanup");
  // Capture the external-protocol attempt; this does not launch a physical email client.
  await sharePage.goto(origin+"/games?week=7&filter=live");await settled(sharePage);
  await sharePage.evaluate(() => {Object.defineProperty(navigator,"share",{value:undefined});window.clipboardMode="reject";});
  const protocol = await sharing.newCDPSession(sharePage);
  await protocol.send("Page.enable");
  const emailAttempt = new Promise(resolve => protocol.on("Page.frameRequestedNavigation",event => {
    if (event.url.startsWith("mailto:")) resolve(event.url);
  }));
  await sharePage.locator("[data-game-id]").first().getByRole("button",{name:/^Share /}).click();
  const email = await emailAttempt;
  assert.match(decodeURIComponent(email),/https:\/\/varsityvue.com\/games\//);
  assert.match(email,/subject=/); assert.match(email,/body=/);
  await protocol.detach();
  pass("Email fallback emits a canonical mailto draft URL (isolated browser observation only)");
  await authenticated(sharing);
  await sharePage.goto(origin+"/schools/de-leon");
  await sharePage.getByRole("button",{name:/Unfollow/}).waitFor();
  assert.ok(await sharePage.getByRole("status").filter({hasText:"Following"}).count());
  await sharePage.goto(origin+"/schools/hamilton"); await sharePage.getByRole("button",{name:/^Follow /}).waitFor();
  await sharePage.goto(origin+"/games?week=7&q=no-such-team"); await settled(sharePage);
  assert.equal(await sharePage.locator("[data-game-id]").count(),0);
  assert.equal(await sharePage.locator(".weekly-follow-prompt").count(),0);
  await sharePage.goto(origin+"/games?week=7&q=no-such-team&following=1"); await settled(sharePage);
  assert.ok(await sharePage.locator(".weekly-follow-prompt").count());
  assert.deepEqual(errors,[]);
  await sharing.close();
  pass("School heroes/directory 390/430/1280; follow states; canonical native/cancel/clipboard sharing; status panel and followed empty scope");
  assert.equal(writes, 0);
  assert.equal(telemetryRequests, 0);
  assert.equal(browserMutations, fixtureFollowActions);
  const promotionsContext = await context();
  const promotions = await promotionsContext.newPage();
  await promotions.setViewportSize({width:390,height:900});
  await promotions.goto(origin+'/games?season=2026&week=7');await settled(promotions);
  const full = promotions.locator('.weekly-scorekeeper .weekly-promo-description');
  assert.equal(await full.isVisible(),true);
  assert.match(await promotions.locator('.weekly-membership').innerText(),/Follow your teams through the playoffs./);
  assert.match(await promotions.locator('.weekly-pickem').innerText(),/Closed.*Week 6 Pick/si);
  const allHeight = await promotions.locator('.weekly-scorekeeper').evaluate(e=>e.getBoundingClientRect().height);
  await promotions.getByRole('link',{name:'Near Me',exact:true}).click();
  assert.equal(await full.isVisible(),false);
  assert.match(await promotions.locator('.weekly-membership').innerText(),/Follow teams free/);
  assert.equal(await promotions.locator('.weekly-membership .weekly-promo-description').isVisible(),false);
  assert.equal(await promotions.locator('.weekly-pickem .weekly-promo-description').isVisible(),false);
  assert.ok(await promotions.locator('.weekly-scorekeeper').evaluate(e=>e.getBoundingClientRect().height)<allHeight);
  for (const width of [390,430,1280]) {
    await promotions.setViewportSize({width,height:900});
    await promotions.evaluate(()=>document.documentElement.style.fontSize='200%');
    assert.equal(await promotions.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await promotions.screenshot({path:`${evidence}/near-me-promotions-text-200-${width}.png`,fullPage:true});
  }
  await promotions.getByRole('link',{name:'All Games',exact:true}).click();
  assert.equal(await full.isVisible(),true);
  assert.match(await promotions.locator('.weekly-membership').innerText(),/Follow your teams through the playoffs./);
  await promotionsContext.close();
  directoryFollowFixture = true;
  const directoryContext = await context(); await authenticated(directoryContext);
  const directoryPage = await directoryContext.newPage();
  await directoryPage.goto(origin + '/schools');
  await directoryPage.getByRole('searchbox').fill('Cisco');
  await directoryPage.locator('[data-team-slug="cisco"]').getByRole('button',{name:'Follow Cisco',exact:true}).click();
  await directoryPage.waitForURL('**/schools/cisco?followed=cisco');
  assert.equal(fixtureCiscoFollow,true);
  await directoryPage.goto(origin + '/schools');
  await directoryPage.getByRole('searchbox').fill('Cisco');
  await directoryPage.locator('[data-team-slug="cisco"]').getByRole('button',{name:'Unfollow Cisco',exact:true}).click();
  await directoryPage.waitForURL('**/schools/cisco?unfollowed=cisco');
  assert.equal(fixtureCiscoFollow,false);
  assert.equal(fixtureFollowWrites,2);
  mode = 'following-failure'; await directoryPage.goto(origin + '/schools');
  await directoryPage.getByRole('searchbox').fill('Cisco');
  await directoryPage.locator('[data-team-slug="cisco"]').getByRole('alert').waitFor();
  assert.equal(await directoryPage.locator('[data-team-slug="cisco"]').getByRole('button',{name:/Follow/}).count(),0);
  mode = 'normal'; await directoryContext.close();
  const guestDirectory = await context(); const guestPage = await guestDirectory.newPage();
  await guestPage.goto(origin + '/schools'); await guestPage.getByRole('searchbox').fill('Cisco');
  await guestPage.locator('[data-team-slug="cisco"]').getByRole('button',{name:'Follow Cisco',exact:true}).click();
  await guestPage.waitForURL('**/login?**');
  assert.match(new URL(guestPage.url()).searchParams.get('next'), /cisco/);
  assert.equal(fixtureFollowWrites,2,'Signed-out follow must not write a database follow');
  await guestDirectory.close(); directoryFollowFixture = false;
  pass('Teams: Cisco search with direct follow at 390/400/430/1280, saved Following and Unfollow, read failure, signed-out intent; Coverage native sharing, cancellation and clipboard without card navigation');
  pass('Near Me promotions shrink on client mode transitions; All Games restores original copy/layout; truthful closed contest; signed-out 200% text');
  assert.equal(writes,fixtureFollowWrites); assert.equal(browserMutations,fixtureFollowActions); assert.equal(telemetryRequests,0);
  pass("Synthetic backend: only explicit directory follow/unfollow fixture writes; declined measurement and zero telemetry requests");
  writeFileSync(
    `${evidence}/results.json`,
    JSON.stringify(
      {
        head: execFileSync("git", ["rev-parse", "HEAD"], {encoding: "utf8"}).trim(),
        tree: execFileSync("git", ["rev-parse", "HEAD^{tree}"], {encoding: "utf8"}).trim(),
        results,
        controlledOrdering,
        scoreCalls,
        writes,
        fixtureFollowWrites,
        fixtureFollowActions,
        telemetryRequests,
        browserMutations,
        devDiagnosticReads,
        browserRequestAudit,
        fixture:
          "All scores/statuses are illustrative. Local synthetic Supabase only.",
      },
      null,
      2,
    ),
  );
  if (process.env.KEEP_FIXTURE === "1") {
    console.log("FIXTURE_READY");
    await new Promise(() => {});
  }
 }
} finally {
  if (browser) await browser.close();
  if (app) {
    try {
      if (process.platform !== "win32") process.kill(-app.pid, "SIGTERM");
      else app.kill("SIGTERM");
    } catch {
      /* Only this fixture process group is stopped. */
    }
  }
  api.closeAllConnections();
  api.close();
  writeFileSync(`${evidence}/server.log`, log);
  rmSync(clockDirectory, { recursive: true, force: true });
}
