import assert from "node:assert/strict";
import test from "node:test";
import { cashChartLayout } from "../lib/cash-chart";

test("the desktop cash chart keeps its original layout and tick intervals", () => {
  assert.deepEqual(cashChartLayout(-30, 40), {
    width: 640,
    height: 220,
    labelSize: 10,
    dateY: 218,
    gridValues: [-30, -20, -10, 0, 10, 20, 30, 40],
    dateDays: [0, 30, 60, 90],
  });
});

test("the mobile cash chart uses the measured width, 12px labels and fewer ticks", () => {
  const layout = cashChartLayout(-30, 40, 332);
  assert.equal(layout.width, 332);
  assert.equal(layout.labelSize, 12);
  assert.deepEqual(layout.gridValues, [-20, 0, 20, 40]);
  assert.deepEqual(layout.dateDays, [0, 45, 90]);
});
