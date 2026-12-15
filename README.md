# `serversmtp-mcp` — Official ServerSMTP.ro & SMTPWarden.com MCP Server & AI Agent Plugin

[![M8ven Score](https://m8ven.ai/badge/mcp/irstefan-ai-serversmtp-mcp-cpesgk?v=0ef9488f95165590e7142bb3fecac827)](https://m8ven.ai/mcp/irstefan-ai-serversmtp-mcp-cpesgk?s=readme)

Connect **[ServerSMTP.ro](https://serversmtp.ro)** and **[SMTPWarden.com](https://smtpwarden.com)** directly to **Google Gemini CLI**, **Anthropic Claude Code / Claude Desktop**, **OpenAI Codex CLI**, **Cursor**, **Windsurf**, or **Antigravity**.

Includes:
- **Zero-Key Public DNS Deliverability Doctor (`check_dns_health` + `audit-email-dns.mjs`)** — inspect SPF (recursive 10-lookup RFC 7208 limit), DKIM (RSA key length), DMARC policy/alignment, MX, and BIMI for **any domain** without an API key.
- **Idempotent Transactional Email & Romanian SMS MCP Tools** (`send_email`, `send_sms`, `trigger_event`, `list_audiences`, `upsert_contact`, `list_inbound_emails`, `list_scheduled_sends`).
- **Remote Streamable HTTP MCP Endpoint:** `https://api.serversmtp.ro/mcp`

---

## One-Command AI Agent Installation

- **Google Gemini CLI (Official Extensions Gallery):**
  ```bash
  gemini extensions install https://github.com/irstefan-ai/serversmtp-mcp
  ```
- **Anthropic Claude Code:**
  ```bash
  /plugin marketplace add irstefan-ai/serversmtp-mcp
  ```
- **OpenAI Codex CLI:**
  ```bash
  codex plugin marketplace add irstefan-ai/serversmtp-mcp
  ```
- **Universal Agent Skills (`skills.sh` / Cursor / Windsurf / Antigravity):**
  ```bash
  npx skills add irstefan-ai/serversmtp-mcp
  ```

---

## Direct MCP Configuration (`mcp.json`)

### Option A: Remote HTTP MCP (Zero Install)
```json
{
  "mcpServers": {
    "serversmtp": {
      "url": "https://api.serversmtp.ro/mcp",
      "headers": {
        "Authorization": "Bearer em_live_YOUR_API_KEY"
      }
    }
  }
}
```

### Option B: Local Stdio Bridge (`npx serversmtp-mcp`)
```json
{
  "mcpServers": {
    "serversmtp": {
      "command": "npx",
      "args": ["-y", "serversmtp-mcp"],
      "env": {
        "SERVERSMTP_API_KEY": "em_live_YOUR_API_KEY"
      }
    }
  }
}
```
*(Omit `SERVERSMTP_API_KEY` if you only need the free public `check_dns_health` tool.)*

---

## Included Tools (9)
- `check_dns_health` — **Free, no API key required**: public SPF, DKIM, DMARC, MX, and BIMI check for any domain
- `verify_api_key` — Verify your `SERVERSMTP_API_KEY`
- `send_email` — Send transactional email via `POST /v1/send` with mandatory `Idempotency-Key`
- `send_sms` — Send Romanian SMS (`+407…`) via `POST /v1/sms/send` (supports brand Sender ID)
- `trigger_event` — Trigger Email & SMS automations via `POST /v1/events`
- `list_audiences` & `upsert_contact` — Inspect audiences and upsert contacts with tags
- `list_inbound_emails` — Inspect inbound received emails
- `list_scheduled_sends` — Inspect scheduled transactional emails

## License
MIT © 2026 [ServerSMTP.ro](https://serversmtp.ro) & [SMTPWarden.com](https://smtpwarden.com)
