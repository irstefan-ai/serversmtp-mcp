// Official ServerSMTP MCP server core (JSON-RPC 2.0 over stdio, zero external dependencies).

export const PROTOCOL_VERSION = "2024-11-05";
export const SERVER_INFO = { name: "serversmtp-mcp", version: "1.0.0" };

export const MCP_TOOLS = [
  {
    name: "check_dns_health",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    description: "Check public SPF, DKIM, DMARC, MX and BIMI DNS records for any domain using ServerSMTP.",
    inputSchema: {
      type: "object",
      properties: {
        domain: { type: "string", description: "Domain name (e.g. magazin.ro)" },
        dkim_selector: { type: "string", description: "Optional DKIM selector" },
      },
      required: ["domain"],
    },
  },
  {
    name: "verify_api_key",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    description: "Verify that the configured SERVERSMTP_API_KEY is active and valid.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "send_email",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    description: "Send a transactional email through ServerSMTP POST /v1/send (requires verified sender domain and unique idempotency_key).",
    inputSchema: {
      type: "object",
      properties: {
        idempotency_key: { type: "string", description: "Unique stable key (8-200 chars: letters, digits, _ . : -)" },
        from: { type: "string", description: "Verified sender address (e.g. Magazin <comenzi@magazin.ro>)" },
        to: {
          oneOf: [{ type: "string" }, { type: "array", items: { type: "string" } }],
          description: "Recipient email address or array of up to 50 addresses",
        },
        subject: { type: "string", description: "Email subject (1-200 chars, single line)" },
        html: { type: "string", description: "HTML body (optional if text is provided)" },
        text: { type: "string", description: "Plain text body (optional if html is provided)" },
        replyTo: { type: "string", description: "Optional Reply-To email address" },
        cc: { type: "array", items: { type: "string" }, description: "Optional CC addresses" },
        bcc: { type: "array", items: { type: "string" }, description: "Optional BCC addresses" },
      },
      required: ["idempotency_key", "from", "to", "subject"],
    },
  },
  {
    name: "send_sms",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    description: "Send an SMS to a Romanian mobile number (+407...) via ServerSMTP POST /v1/sms/send.",
    inputSchema: {
      type: "object",
      properties: {
        idempotency_key: { type: "string", description: "Unique stable key (8-200 chars)" },
        to: { type: "string", description: "Romanian mobile number (+407... or 07...)" },
        text: { type: "string", description: "SMS text (up to 4 segments)" },
        keep_diacritics: { type: "boolean", description: "Preserve Romanian diacritics (UCS-2, 70 chars/segment)" },
        sender_id: { type: "string", description: "Optional approved alphanumeric brand Sender ID (3-11 chars)" },
      },
      required: ["idempotency_key", "to", "text"],
    },
  },
  {
    name: "trigger_event",
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true },
    description: "Trigger ServerSMTP email/SMS automations for a contact via POST /v1/events (e.g. comanda.expediata, cos.abandonat).",
    inputSchema: {
      type: "object",
      properties: {
        event: { type: "string", description: "Event name (lowercase letters, digits, dot, dash, underscore)" },
        email: { type: "string", description: "Contact email address" },
        audience_id: { type: "string", description: "Optional audience UUID to auto-create/update contact" },
        phone: { type: "string", description: "Optional Romanian mobile number (+407...) for SMS steps" },
        data: { type: "object", description: "Optional template variables (e.g. { awb, order_reference })" },
      },
      required: ["event", "email"],
    },
  },
  {
    name: "list_audiences",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    description: "List ServerSMTP audiences for the API key's organization.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "upsert_contact",
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true },
    description: "Add or update a subscribed contact in a ServerSMTP audience.",
    inputSchema: {
      type: "object",
      properties: {
        audience_id: { type: "string", description: "Target audience UUID" },
        email: { type: "string", description: "Contact email address" },
        first_name: { type: "string", description: "First name" },
        last_name: { type: "string", description: "Last name" },
        phone: { type: "string", description: "Optional mobile phone (+407...)" },
        tags: { type: "array", items: { type: "string" }, description: "Optional tags (e.g. ['vip'])" },
        consent_source: { type: "string", description: "Consent source header (default: mcp)" },
      },
      required: ["audience_id", "email"],
    },
  },
  {
    name: "list_inbound_emails",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    description: "List received inbound emails on your verified inbound domains.",
    inputSchema: {
      type: "object",
      properties: {
        offset: { type: "integer", description: "Pagination offset (default 0)" },
      },
    },
  },
  {
    name: "list_scheduled_sends",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    description: "List upcoming scheduled emails queued via /v1/send/scheduled.",
    inputSchema: { type: "object", properties: {} },
  },
];

export function createServerSmtpMcp({
  apiKey = process.env.SERVERSMTP_API_KEY || "",
  baseUrl = process.env.SERVERSMTP_API_URL || "https://api.serversmtp.ro",
  fetcher = globalThis.fetch,
} = {}) {
  const cleanBase = String(baseUrl).replace(/\/+$/, "");

  async function request(path, { method = "GET", body, auth = true, headers = {} } = {}) {
    if (auth && !apiKey) {
      throw new Error("SERVERSMTP_API_KEY is not configured in the MCP server environment.");
    }
    const reqHeaders = {
      Accept: "application/json",
      "User-Agent": "serversmtp-mcp/1.0.0",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(auth ? { Authorization: `Bearer ${apiKey}` } : {}),
      ...headers,
    };
    const res = await fetcher(`${cleanBase}${path}`, {
      method,
      headers: reqHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let parsed;
    try {
      parsed = text ? JSON.parse(text) : {};
    } catch {
      parsed = { raw: text };
    }
    if (!res.ok) {
      const msg = parsed?.message || `HTTP ${res.status}`;
      throw new Error(`ServerSMTP API error (${res.status}): ${msg}`);
    }
    return parsed;
  }

  async function callTool(name, args = {}) {
    switch (name) {
      case "check_dns_health":
        return request("/public/dns-check", {
          method: "POST",
          auth: false,
          body: {
            domain: args.domain,
            ...(args.dkim_selector ? { dkimSelector: args.dkim_selector } : {}),
          },
        });
      case "verify_api_key":
        return request("/v1/auth/check", { method: "POST" });
      case "send_email": {
        const { idempotency_key, ...payload } = args;
        if (!idempotency_key) throw new Error("idempotency_key is required for send_email.");
        return request("/v1/send", {
          method: "POST",
          headers: { "Idempotency-Key": String(idempotency_key) },
          body: payload,
        });
      }
      case "send_sms": {
        const { idempotency_key, ...payload } = args;
        if (!idempotency_key) throw new Error("idempotency_key is required for send_sms.");
        return request("/v1/sms/send", {
          method: "POST",
          headers: { "Idempotency-Key": String(idempotency_key) },
          body: payload,
        });
      }
      case "trigger_event":
        return request("/v1/events", { method: "POST", body: args });
      case "list_audiences":
        return request("/v1/audiences");
      case "upsert_contact": {
        const { audience_id, consent_source = "mcp", ...contact } = args;
        if (!audience_id) throw new Error("audience_id is required.");
        return request(`/v1/audiences/${encodeURIComponent(audience_id)}/contacts`, {
          method: "POST",
          headers: { "X-Consent-Source": String(consent_source) },
          body: contact,
        });
      }
      case "list_inbound_emails": {
        const offset = Number.isInteger(args.offset) && args.offset >= 0 ? args.offset : 0;
        return request(`/v1/inbound/emails?offset=${offset}`);
      }
      case "list_scheduled_sends":
        return request("/v1/send/scheduled");
      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  }

  return { callTool };
}

export async function handleJsonRpc(server, msg) {
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return {
      jsonrpc: "2.0",
      id: msg?.id ?? null,
      error: { code: -32600, message: "Invalid JSON-RPC request" },
    };
  }
  const hasId = Object.prototype.hasOwnProperty.call(msg, "id") && msg.id !== undefined;
  const reply = (result) => (hasId ? { jsonrpc: "2.0", id: msg.id, result } : null);
  const fail = (code, message) => (hasId ? { jsonrpc: "2.0", id: msg.id, error: { code, message } } : null);

  if (msg.method === "initialize") {
    return reply({
      protocolVersion: PROTOCOL_VERSION,
      capabilities: { tools: {} },
      serverInfo: SERVER_INFO,
    });
  }
  if (msg.method === "notifications/initialized") {
    return null;
  }
  if (msg.method === "ping") {
    return reply({});
  }
  if (msg.method === "tools/list") {
    return reply({ tools: MCP_TOOLS });
  }
  if (msg.method === "tools/call") {
    const toolName = msg.params?.name;
    const args = msg.params?.arguments ?? {};
    if (typeof toolName !== "string") return fail(-32602, "Missing tool name");
    try {
      const data = await server.callTool(toolName, args);
      return reply({
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      });
    } catch (err) {
      return reply({
        isError: true,
        content: [{ type: "text", text: err instanceof Error ? err.message : "Tool execution failed" }],
      });
    }
  }
  return fail(-32601, `Method not found: ${msg.method}`);
}
