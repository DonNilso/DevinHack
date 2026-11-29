import assert from "node:assert/strict";
import test from "node:test";
import { requireDemoWrites } from "../lib/demo-policy";
test("shared visitors cannot write unless the private-demo switch is explicitly enabled", () => {
  const saved = process.env.DEMO_ALLOW_WRITES;
  try {
    delete process.env.DEMO_ALLOW_WRITES;
    assert.throws(requireDemoWrites, /read-only/);
    for (const v of ["false", "on", "1", "TRUE"]) {
      process.env.DEMO_ALLOW_WRITES = v;
      assert.throws(requireDemoWrites, /read-only/);
    }
    process.env.DEMO_ALLOW_WRITES = "true";
    assert.doesNotThrow(requireDemoWrites);
  } finally {
    if (saved === undefined) delete process.env.DEMO_ALLOW_WRITES;
    else process.env.DEMO_ALLOW_WRITES = saved;
  }
});
