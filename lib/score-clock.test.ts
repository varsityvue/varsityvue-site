import test from "node:test";
import assert from "node:assert/strict";
import { scoreClockValue } from "./score-clock";
import { livePeriodClock } from "./live-period";
import { assignedLivePayload } from "./assigned-scorekeeper";

const third = { away: 31, home: 21, clock: "2:31", period: "3rd" };
const fourth = { away: 38, home: 24, clock: "12:00", period: "4th" };

for (const [saved, home, period] of [[third, "24", "3rd"], [fourth, "31", "4th"]] as const) {
  test(`Davenport reaches ${home} in ${period} without confirming ${saved.clock}`, () => {
    const clock = scoreClockValue(saved, String(saved.away), home, null, period);
    assert.equal(clock, "");
    assert.equal(livePeriodClock(period, clock), null);
    const form = new FormData();
    for (const [name, value] of Object.entries({
      game_id: "semifinal", away_score: String(saved.away), home_score: home, period, clock,
      expected_state_updated_at: "2026-12-12T23:00:00.123456Z", expected_state_revision: "8",
    })) form.set(name, value);
    const payload = assignedLivePayload(form);
    assert.equal(payload.p_period, period);
    assert.equal(payload.p_clock, null);
    assert.equal(payload.p_expected_state_revision, 8);
  });
}

test("away change, both changed, decreases and zero clear inherited time", () => {
  for (const [away, home] of [["38","21"], ["38","24"], ["28","21"], ["0","0"]])
    assert.equal(scoreClockValue(third, away, home, null, "3rd"), "");
});
test("new time, explicit re-entry of saved time and an explicit clear are distinct", () => {
  for (const value of ["1:32", "2:31", "0:00", ""])
    assert.equal(scoreClockValue(third, "31", "24", value, "3rd"), value);
  assert.equal(scoreClockValue(third, "31", "21", "", "3rd"), "");
});
test("clock-only update, same period, and undo keep their intended values", () => {
  assert.equal(scoreClockValue(fourth, "38", "24", "10:00", "4th"), "10:00");
  assert.equal(scoreClockValue(third, "31", "21", null, "4th"), "");
  assert.equal(scoreClockValue(third, "31", "21", null, "3rd"), "2:31");
  assert.equal(scoreClockValue({ ...third, clock: null }, "31", "21", null, "OT"), "");
});
test("no invented time on first entry, unknown clock or end of play", () => {
  assert.equal(scoreClockValue({ away: null, home: null, clock: null, period: null }, "0", "0", null, "1st"), "");
  assert.equal(scoreClockValue(fourth, "38", "31", null, "OT2"), "");
  for (const draft of [null, "0:01"]) {
    assert.equal(scoreClockValue(third, "31", "21", draft, "halftime"), "");
    assert.equal(scoreClockValue(third, "31", "21", draft, "3rd", "final"), "");
    assert.equal(scoreClockValue(fourth, "38", "24", draft, "4th", "upcoming"), "");
  }
});

test("period-only changes clear inherited time, including overtime and unknown transitions", () => {
  for (const period of ["4th", "OT", "OT2", ""]) {
    assert.equal(scoreClockValue(third, "31", "21", null, period), "");
  }
  assert.equal(scoreClockValue({ ...third, period: "OT" }, "31", "21", null, "OT2"), "");
  assert.equal(scoreClockValue({ ...third, period: null }, "31", "21", null, "3rd"), "");
  assert.equal(scoreClockValue({ ...third, period: " 3rd " }, "31", "21", null, "3rd"), "2:31");
});

test("explicit clock before or after a period and score change is retained", () => {
  for (const draft of ["12:00", "2:31", "0:00", ""]) {
    assert.equal(scoreClockValue(third, "31", "21", draft, "4th"), draft);
    assert.equal(scoreClockValue(third, "38", "24", draft, "4th"), draft);
  }
});

test("period-only update submits a blank clock and keeps concurrency token", () => {
  const clock = scoreClockValue(third, "31", "21", null, "4th");
  const form = new FormData();
  for (const [name, value] of Object.entries({
    game_id: "semifinal", away_score: "31", home_score: "21", period: "4th", clock,
    expected_state_updated_at: "2026-12-12T23:00:00.123456Z", expected_state_revision: "8",
  })) form.set(name, value);
  const payload = assignedLivePayload(form);
  assert.equal(payload.p_period, "4th");
  assert.equal(payload.p_clock, null);
  assert.equal(payload.p_expected_state_revision, 8);
});

test("empty score inputs cannot inherit the saved clock", () => {
  assert.equal(scoreClockValue(third, "", "21", null, "3rd"), "");
  assert.equal(scoreClockValue(third, "31", "", null, "3rd"), "");
});

test("clock intent distinguishes explicit entry from an inherited display value", async () => {
  const { scoreClockIntent, parseClockIntent } = await import("./score-clock");
  for (const [draft, period, status, expected] of [
    [null,"3rd","live","preserve"], ["2:31","4th","live","set"],
    ["0:00","3rd","live","set"], ["","3rd","live","clear"],
    ["  ","3rd","live","clear"], ["2:31","Halftime","live","clear"],
    ["2:31","4th","final","clear"], [null,"3rd","upcoming","clear"],
  ] as const) assert.equal(scoreClockIntent(draft,period,status),expected);
  const form=new FormData();
  assert.equal(parseClockIntent(form),null);
  for(const intent of ["preserve","set","clear"] as const) {
    form.set("clock_intent",intent);
    assert.equal(parseClockIntent(form),intent);
  }
  for(const invalid of ["legacy","auto","","SET"]) {
    form.set("clock_intent",invalid);
    assert.throws(()=>parseClockIntent(form),/Invalid clock confirmation/);
  }
});
