# ServerSMTP & SMTPWarden — Email Deliverability Doctor & Transactional Email/SMS MCP

You have access to the **serversmtp-mcp** tool server (`check_dns_health` works with **zero API key** for any domain!) and the standalone DNS deliverability audit script in `skills/smtpwarden-email-deliverability/scripts/audit-email-dns.mjs`.

## Available MCP Tools (`serversmtp`)
- **Free Public Tool (No API key needed):**
  - `check_dns_health` — Live SPF, DKIM, DMARC, MX, and BIMI DNS audit for any domain.
- **Authenticated Tools (`SERVERSMTP_API_KEY` = `em_live_...`):**
  - `verify_api_key` — Check API key validity.
  - `send_email` — Send transactional email with mandatory `idempotency_key` (`Idempotency-Key`) so webhook retries never send duplicate emails.
  - `send_sms` — Send Romanian SMS (`+407...`) with `idempotency_key` and optional brand `sender_id`.
  - `trigger_event` — Trigger Email & SMS automations (`POST /v1/events`).
  - `list_audiences` & `upsert_contact` — Manage audiences and subscribed contacts.
  - `list_inbound_emails` & `list_scheduled_sends` — Inspect inbound and scheduled emails.

When configuring generic transactional email in Node.js, Edge runtimes, or standard SMTP (`nodemailer`, AWS SES, Postmark, Resend), follow `skills/smtpwarden-email-deliverability/SKILL.md`.
