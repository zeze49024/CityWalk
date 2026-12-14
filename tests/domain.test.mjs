import test from "node:test";
import assert from "node:assert/strict";
import {
  demoPlaces,
  origin,
  canCheck,
  offset,
  openNow,
  pick,
  initial,
  stats,
  lengthOf,
  direction,
} from "../src/domain.ts";
test("100m, freshness and accuracy gate", () => {
  assert.ok(canCheck(origin, offset(origin, 99, 0), 30, 30000));
  assert.ok(!canCheck(origin, offset(origin, 101, 0), 30, 10));
  assert.ok(!canCheck(origin, origin, 90, 500));
  assert.ok(!canCheck(origin, origin, 25, 30001));
});
test("radius, category and last selection", () => {
  const coffee = { ...initial, filters: [1] };
  assert.equal(pick(demoPlaces, origin, coffee, [], "demo1").id, "demo11");
  assert.equal(
    pick(demoPlaces, origin, { ...initial, filters: [2], radius: 0.5 }, []),
    undefined,
  );
  assert.equal(
    pick(demoPlaces, origin, { ...coffee, radius: 0.5 }, []).id,
    "demo11",
  );
});
test("unvisited preference increases odds", () => {
  const bag = demoPlaces.slice(0, 2);
  assert.equal(
    pick(bag, origin, initial, [bag[0].id], undefined, () => 0.35).id,
    bag[1].id,
  );
});
test("overnight opening and unknown schedules", () => {
  const date = new Date(2026, 1, 1, 1, 30);
  assert.equal(openNow("22:00-02:00", date), true);
  assert.equal(openNow("09:00-12:00 13:00-20:00", date), false);
  assert.equal(openNow(undefined, date), undefined);
});
test("track length, orientation and leveling", () => {
  assert.equal(lengthOf([origin, offset(origin, 300, 400)]), 500);
  assert.equal(direction(origin, offset(origin, 0, -10)), 0);
  const visits = demoPlaces.slice(0, 5).map((place) => ({ place, xp: 80 }));
  const result = stats(visits);
  assert.equal(result.level, 5);
  assert.equal(result.badges.filter((b) => b[1]).length, 3);
});
