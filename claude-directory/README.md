# ServerSMTP & SMTPWarden — Email Deliverability Doctor & Transactional Email/SMS

Official integration for [ServerSMTP.ro](https://serversmtp.ro) and [SMTPWarden.com](https://smtpwarden.com) — audit SPF, DKIM, DMARC, MX, and BIMI DNS records, diagnose Gmail and Yahoo spam placement issues, validate email addresses, and send idempotent transactional emails through your account.

## Data & Privacy

When you run DNS deliverability checks or email validation, only the domain name or email address you specify is sent to the ServerSMTP API to perform live DNS and syntax diagnostics. When you authorize your organization API key and use account tools, requests are sent to ServerSMTP.ro strictly with the parameters you provide (such as sender, recipient, subject, template ID, or domain queries) and are protected by your API key scopes and IP policies.

## Included Tools

- **Public Deliverability & Validation Diagnostics:**
  - `check_dns` — Audit SPF, DKIM, and DMARC DNS records for any domain.
  - `validate_email` — Check email syntax, common typos, disposable domains, and MX records.
- **Authenticated Account & Transactional Email Tools:**
  - `send_email` — Send an idempotent transactional email (HTML, plain text, or saved template).
  - `list_domains` — Inspect organization domains and DNS verification status.
  - `list_templates` — List saved transactional email templates and folders.
  - `list_topics` — List unsubscribe preference center topics.
  - `list_suppressions` — Review hard bounces, complaints, and manual suppressions.
  - `list_campaigns` — Inspect broadcast campaigns and delivery status.
  - `list_emails` — View recent sent emails and delivery receipts.

## Included Skill

- **serversmtp-deliverability** — Step-by-step deliverability checklist covering RFC 7208 SPF 10-lookup limits, 2048-bit DKIM alignment, DMARC progression, one-click List-Unsubscribe headers, and idempotent transactional email sending.

## Links

- [Documentation](https://serversmtp.ro/docs#plugin-agenti)
- [Privacy Policy](https://serversmtp.ro/confidentialitate)
- License: MIT
