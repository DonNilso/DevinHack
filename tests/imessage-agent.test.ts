import assert from "node:assert/strict";
import test from "node:test";
import { runImessageAssistant } from "../lib/imessage-agent";
import { sendImessage } from "../lib/delivery";

function makeFakeSupabase(state: {
  exporters: Record<string, any>[];
  orders: Record<string, any>[];
  banks?: Record<string, any>[];
  applications?: Record<string, any>[];
  quotes?: Record<string, any>[];
  messages?: Record<string, any>[];
  order_events?: Record<string, any>[];
}) {
  const tables: Record<string, Record<string, any>[]> = {
    exporters: state.exporters,
    orders: state.orders,
    banks: state.banks ?? [],
    applications: state.applications ?? [],
    quotes: state.quotes ?? [],
    messages: state.messages ?? [],
    order_events: state.order_events ?? [],
    screenings: [],
    recommendations: [],
  };

  return {
    from(table: string) {
      let rows = [...(tables[table] ?? [])];
      let mode: "select" | "update" | "insert" = "select";
      let payload: any = null;
      const filters: ((r: Record<string, any>) => boolean)[] = [];

      const applyFilters = () =>
        (tables[table] ?? []).filter((r) => filters.every((f) => f(r)));

      const builder: any = {
        select() {
          return builder;
        },
        eq(col: string, val: unknown) {
          filters.push((r) => r[col] === val);
          return builder;
        },
        in(col: string, vals: unknown[]) {
          filters.push((r) => vals.includes(r[col]));
          return builder;
        },
        contains(col: string, obj: Record<string, unknown>) {
          filters.push((r) => {
            const cur = r[col] ?? {};
            return Object.entries(obj).every(([k, v]) => cur[k] === v);
          });
          return builder;
        },
        order() {
          return builder;
        },
        limit(n: number) {
          rows = rows.slice(0, n);
          return builder;
        },
        update(patch: Record<string, unknown>) {
          mode = "update";
          payload = patch;
          return builder;
        },
        insert(row: Record<string, unknown>) {
          mode = "insert";
          payload = row;
          return builder;
        },
        async single() {
          const res = await exec();
          const data = Array.isArray(res.data) ? res.data[0] : res.data;
          return { data: data ?? null, error: null };
        },
        async maybeSingle() {
          const res = await exec();
          const data = Array.isArray(res.data) ? res.data[0] : res.data;
          return { data: data ?? null, error: null };
        },
        then(resolve: any, reject: any) {
          return exec().then(resolve, reject);
        },
      };

      const exec = async () => {
        if (mode === "insert") {
          const inserted = { id: crypto.randomUUID(), ...payload };
          tables[table].push(inserted);
          return { data: inserted, error: null };
        }
        if (mode === "update") {
          const matched = applyFilters();
          for (const r of matched) Object.assign(r, payload);
          return { data: matched, error: null };
        }
        return { data: applyFilters(), error: null };
      };

      return builder;
    },
  } as any;
}

test("runImessageAssistant answers general questions directly without requiring an order", async () => {
  const service = makeFakeSupabase({
    exporters: [
      {
        id: "exp-1",
        legal_name: "Sundaram Knitwear Pvt Ltd",
        phone: "+14155550100",
      },
    ],
    orders: [],
  });

  const anthropic = {
    messages: {
      async create(req: any) {
        assert.equal(req.model, "claude-sonnet-5-5");
        assert.ok(Array.isArray(req.tools) && req.tools.length > 0);
        return {
          stop_reason: "end_turn",
          content: [
            {
              type: "text",
              text: "PCFC stands for Packing Credit in Foreign Currency.",
            },
          ],
        };
      },
    },
  } as any;

  const result = await runImessageAssistant(
    {
      message: "What does PCFC stand for?",
      conversationId: "conv-1",
      remoteNumber: "+14155550100",
    },
    { anthropic, service },
  );

  assert.equal(
    result.reply,
    "PCFC stands for Packing Credit in Foreign Currency.",
  );
  assert.equal(result.touchedOrderId, null);
  assert.deepEqual(result.editsMade, []);
});

test("runImessageAssistant executes update_order tool and records audit event", async () => {
  const orderId = "11111111-1111-4111-8111-111111111111";
  const state = {
    exporters: [
      {
        id: "exp-1",
        legal_name: "Sundaram Knitwear Pvt Ltd",
        phone: "+14155550100",
      },
    ],
    orders: [
      {
        id: orderId,
        exporter_id: "exp-1",
        buyer_name: "Nordic Retail AB",
        lc_number: "LC-2026-001",
        amount: 50000,
        currency: "USD",
        status: "uploaded",
        extracted_fields: {
          buyer_name: "Nordic Retail AB",
          lc_number: "LC-2026-001",
          amount: 50000,
          currency: "USD",
        },
      },
    ],
    order_events: [] as Record<string, any>[],
  };
  const service = makeFakeSupabase(state);

  let turn = 0;
  const anthropic = {
    messages: {
      async create() {
        turn++;
        if (turn === 1) {
          return {
            stop_reason: "tool_use",
            content: [
              {
                type: "tool_use",
                id: "tool-1",
                name: "update_order",
                input: {
                  order_query: "LC-2026-001",
                  amount: 62500,
                  buyer_name: "Nordic Retail Group AB",
                },
              },
            ],
          };
        }
        return {
          stop_reason: "end_turn",
          content: [
            {
              type: "text",
              text: "Updated LC-2026-001: buyer is now Nordic Retail Group AB and amount is USD 62,500.",
            },
          ],
        };
      },
    },
  } as any;

  const result = await runImessageAssistant(
    {
      message: "Change LC-2026-001 amount to 62500 and buyer to Nordic Retail Group AB",
      conversationId: "conv-2",
      remoteNumber: "+14155550100",
    },
    { anthropic, service },
  );

  assert.equal(state.orders[0].amount, 62500);
  assert.equal(state.orders[0].buyer_name, "Nordic Retail Group AB");
  assert.equal(state.orders[0].extracted_fields.amount, 62500);
  assert.equal(state.order_events.length, 1);
  assert.equal(state.order_events[0].event_type, "imessage_agent_edit");
  assert.equal(result.touchedOrderId, orderId);
  assert.equal(result.editsMade.length, 1);
  assert.match(result.reply, /62,500/);
});

test("runImessageAssistant executes update_exporter_profile tool", async () => {
  const state = {
    exporters: [
      {
        id: "exp-1",
        legal_name: "Sundaram Knitwear Pvt Ltd",
        branch: "Tiruppur Main",
        phone: "+14155550100",
      },
    ],
    orders: [],
  };
  const service = makeFakeSupabase(state);

  let turn = 0;
  const anthropic = {
    messages: {
      async create() {
        turn++;
        if (turn === 1) {
          return {
            stop_reason: "tool_use",
            content: [
              {
                type: "tool_use",
                id: "tool-2",
                name: "update_exporter_profile",
                input: { branch: "Mumbai Fort" },
              },
            ],
          };
        }
        return {
          stop_reason: "end_turn",
          content: [{ type: "text", text: "Updated your branch to Mumbai Fort." }],
        };
      },
    },
  } as any;

  const result = await runImessageAssistant(
    {
      message: "Change my branch to Mumbai Fort",
      conversationId: "conv-3",
      remoteNumber: "+14155550100",
    },
    { anthropic, service },
  );

  assert.equal(state.exporters[0].branch, "Mumbai Fort");
  assert.equal(result.editsMade.length, 1);
  assert.match(result.reply, /Mumbai Fort/);
});

test("sendImessage posts to Inkbox with idempotency key and parses wrapped response", async (t) => {
  process.env.INKBOX_API_KEY = "test-inkbox-key";
  t.mock.method(
    globalThis,
    "fetch",
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = new Request(input, init);
      assert.equal(req.url, "https://inkbox.ai/api/v1/imessage/messages");
      assert.equal(req.headers.get("X-API-Key"), "test-inkbox-key");
      assert.equal(req.headers.get("Idempotency-Key"), "reply-msg-42");
      const body = await req.json();
      assert.deepEqual(body, { to: "+14155550100", text: "Hello back!" });
      return Response.json({
        message: { id: "out-1", conversation_id: "conv-99" },
      });
    },
  );

  const sent = await sendImessage("+14155550100", "Hello back!", "reply-msg-42");
  assert.equal(sent.id, "out-1");
  assert.equal(sent.conversation_id, "conv-99");
  assert.equal(sent.phone, "+14155550100");
});
