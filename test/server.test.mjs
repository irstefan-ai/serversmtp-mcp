import assert from "node:assert/strict";
import test from "node:test";

import { createServerSmtpMcp, handleJsonRpc } from "../src/server.mjs";

const origin = "https://api.example.test";
const apiKey = "fixture-api-key";
const audienceId = "92f88afa-e238-4281-80fd-316c779fb4fd";

const email = {
  from: "orders@example.test",
  to: ["customer@example.test"],
  subject: "Order confirmed",
  text: "Your order is confirmed.",
};
const sms = { to: "+40700000000", text: "Comandă confirmată", keep_diacritics: true };
const event = {
  event: "order.shipped",
  email: "customer@example.test",
  audience_id: audienceId,
  data: { tracking: "12345" },
};
const contact = { email: "customer@example.test", first_name: "Ana", tags: ["orders"] };

function rpc(server, method, params) {
  return handleJsonRpc(server, { jsonrpc: "2.0", id: 1, method, params });
}

const cases = [
  {
    name: "check_dns_health", path: "/public/dns-check", method: "POST", auth: false,
    args: { domain: "example.test", dkim_selector: "mail" },
    body: { domain: "example.test", dkimSelector: "mail" },
  },
  { name: "verify_api_key", path: "/v1/auth/check", method: "POST" },
  {
    name: "send_email", path: "/v1/send", method: "POST",
    args: { ...email, idempotency_key: "test-email-001" },
    headers: { "Idempotency-Key": "test-email-001" }, body: email,
  },
  {
    name: "send_sms", path: "/v1/sms/send", method: "POST",
    args: { ...sms, idempotency_key: "test-sms-001" },
    headers: { "Idempotency-Key": "test-sms-001" }, body: sms,
  },
  { name: "trigger_event", path: "/v1/events", method: "POST", args: event, body: event },
  { name: "list_audiences", path: "/v1/audiences" },
  {
    name: "upsert_contact", path: `/v1/audiences/${audienceId}/contacts`, method: "POST",
    args: { ...contact, audience_id: audienceId },
    headers: { "X-Consent-Source": "mcp" }, body: contact,
  },
  {
    name: "list_inbound_emails", path: "/v1/inbound/emails?offset=25",
    args: { offset: 25 },
  },
  { name: "list_scheduled_sends", path: "/v1/send/scheduled" },
];

test("tools/list returns exactly nine tools with explicit boolean annotations", async () => {
  const reply = await rpc({}, "tools/list");
  const tools = reply.result.tools;
  assert.deepEqual(tools.map(({ name }) => name), cases.map(({ name }) => name));

  const writes = {
    send_email: { destructiveHint: false, idempotentHint: true },
    send_sms: { destructiveHint: false, idempotentHint: true },
    trigger_event: { destructiveHint: true, idempotentHint: false },
    upsert_contact: { destructiveHint: true, idempotentHint: false },
  };
  for (const { name, annotations } of tools) {
    assert.deepEqual(annotations, {
      readOnlyHint: !writes[name],
      destructiveHint: writes[name]?.destructiveHint ?? false,
      idempotentHint: writes[name]?.idempotentHint ?? true,
      openWorldHint: true,
    }, name);
  }
});

for (const fixture of cases) {
  test(`tools/call: ${fixture.name}`, async () => {
    const calls = [];
    const result = { ok: true, tool: fixture.name };
    const server = createServerSmtpMcp({
      apiKey: fixture.auth === false ? "" : apiKey,
      baseUrl: `${origin}/`,
      fetcher: async (url, options) => {
        calls.push({ url, options });
        return new Response(JSON.stringify(result));
      },
    });

    const reply = await rpc(server, "tools/call", {
      name: fixture.name,
      arguments: fixture.args,
    });

    assert.deepEqual(reply, {
      jsonrpc: "2.0",
      id: 1,
      result: { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] },
    });
    assert.equal(calls.length, 1);
    const [{ url, options }] = calls;
    assert.equal(url, origin + fixture.path);
    assert.equal(options.method, fixture.method ?? "GET");
    assert.equal(options.headers.Authorization, fixture.auth === false ? undefined : `Bearer ${apiKey}`);
    assert.equal(options.headers["Content-Type"], fixture.body ? "application/json" : undefined);
    assert.deepEqual(options.body === undefined ? undefined : JSON.parse(options.body), fixture.body);
    for (const [name, value] of Object.entries(fixture.headers ?? {})) {
      assert.equal(options.headers[name], value);
    }
  });
}
