---
name: serversmtp
description: Use when the user wants to send a transactional email or SMS through ServerSMTP, check a sending domain's DNS (SPF, DKIM, DMARC), find out whether an email was delivered, or wire ServerSMTP into their code. Works through the ServerSMTP MCP server (send_email, validate_email, check_dns, list_domains, list_templates, list_emails and related tools).
---

# ServerSMTP

ServerSMTP is a Romanian transactional email and SMS service (API, SMTP, campaigns, automations) on AWS SES, billed in lei. The MCP server `serversmtp` in this plugin reaches `https://api.serversmtp.ro/mcp` with the key in `SERVERSMTP_API_KEY`.

## Before sending
- The sender domain must be verified in the user's account. Call `list_domains` and use a verified one; if none is verified, point the user to https://serversmtp.ro/dashboard/domains and `check_dns`.
- For a test without DNS, send from `onboarding@serversmtp.ro` to the user's own address, or to `delivered@serversmtp.ro`, `bounced@serversmtp.ro` or `complained@serversmtp.ro` (simulated results, no quota used).
- Never invent DNS values, DKIM tokens or API keys. Never print the API key.

## Sending
- `send_email` sends one message. A `200` with status `sent` means AWS SES accepted it, not that it reached the inbox.
- To check the result later, call `list_emails` and read the status: `delivered`, `bounced`, `complained` or `rejected`.
- Do not resend automatically after a timeout or an unknown result; check `list_emails` first, or reuse the same `Idempotency-Key`.

## In code
- HTTP API: `POST https://api.serversmtp.ro/v1/send` with `Authorization: Bearer $SERVERSMTP_API_KEY`.
- Node.js: `npm install serversmtp` (also renders React Email components); other SDKs and SMTP settings: https://serversmtp.ro/docs#biblioteci.
- Keep the key in an environment variable or secret store, never in the browser or in Git.

## Where to look
- Documentation (Romanian): https://serversmtp.ro/docs
- Delivery logs: https://serversmtp.ro/dashboard/logs
- Webhooks for delivery events: https://serversmtp.ro/docs#webhookuri-livrare
