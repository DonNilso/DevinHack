import assert from "node:assert/strict";
import test from "node:test";
import { demoAccount, resetDemoAccountCache } from "../lib/demo-account";

test("passwordless entry verifies the seed and uses the exporter session for workspace reads", async (t) => {
  resetDemoAccountCache();
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://demo.invalid";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "fixture-public";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "fixture-server";
  const user = {
    id: "33333333-3333-4333-8333-333333333333",
    email: "sundaram@demo.tradepassport.dev",
    email_confirmed_at: "2026-01-01T00:00:00Z",
  };
  let existingEmail = "other@example.invalid";
  let role = "exporter";
  let generated = 0;
  let profileChecks = 0;
  t.mock.method(
    globalThis,
    "fetch",
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = new Request(input, init);
      const url = new URL(req.url);
      const path = url.pathname;
      assert.equal(url.origin, process.env.NEXT_PUBLIC_SUPABASE_URL);
      if (path === "/rest/v1/exporters" || path.startsWith("/auth/v1/admin/")) {
        assert.equal(req.headers.get("apikey"), "fixture-server");
        if (path === "/rest/v1/exporters") {
          assert.equal(url.searchParams.get("iec_code"), "eq.AAKCS4821R");
          return Response.json({ owner_id: user.id });
        }
        if (path === `/auth/v1/admin/users/${user.id}`)
          return Response.json({ ...user, email: existingEmail });
        assert.equal(path, "/auth/v1/admin/generate_link");
        const body = await req.json();
        assert.equal(body.type, "magiclink");
        assert.equal(body.email, user.email);
        generated++;
        return Response.json({
          ...user,
          verification_type: "magiclink",
          hashed_token: "fixture-hash",
        });
      }
      assert.equal(req.headers.get("apikey"), "fixture-public");
      if (path === "/auth/v1/verify") {
        const body = await req.json();
        assert.equal(body.type, "email");
        assert.equal(body.token_hash, "fixture-hash");
        return Response.json({
          user,
          access_token: "fixture-session",
          refresh_token: "fixture-refresh",
          expires_in: 3600,
          token_type: "bearer",
        });
      }
      assert.equal(req.headers.get("authorization"), "Bearer fixture-session");
      if (path === "/rest/v1/profiles") {
        profileChecks++;
        return Response.json({ role });
      }
      assert.equal(path, "/rest/v1/orders");
      return Response.json([]);
    },
  );

  await assert.rejects(demoAccount(), /seeded Sundaram account/);
  assert.equal(generated, 0);
  existingEmail = user.email;
  const account = await demoAccount();
  assert.equal(account.user.id, user.id);
  assert.equal(generated, 1);
  assert.equal(profileChecks, 1);
  // Warm call reuses cached session without re-querying profiles.
  const cachedAccount = await demoAccount();
  assert.equal(cachedAccount.user.id, user.id);
  assert.equal(profileChecks, 1);
  assert.deepEqual((await account.client.from("orders").select("id")).data, []);
  // Non-exporter profile is rejected on fresh session establishment.
  resetDemoAccountCache();
  role = "analyst";
  await assert.rejects(demoAccount(), /seeded exporter profile/);
});
