---
name: serversmtp-deliverability
description: Audit SPF, DKIM, DMARC, MX, and BIMI DNS records to fix spam issues, and send idempotent transactional emails and SMS via the ServerSMTP MCP server or standard SMTP.
---

# Transactional Email & SPF/DKIM/DMARC Deliverability Doctor

Use this skill when diagnosing why transactional emails land in Gmail/Yahoo/Outlook spam folders, auditing SPF/DKIM/DMARC DNS records, or wiring idempotent transactional email and SMS sending into an application.

## 1. Using the Connected `serversmtp` MCP Server

- Before sending, verify that the sender domain is verified (`list_domains` / `check_dns`). For sandbox testing without DNS changes, you can send to `delivered@serversmtp.ro`, `bounced@serversmtp.ro`, or `complained@serversmtp.ro`.
- Use `send_email` with a deterministic `Idempotency-Key` (for example, `order-receipt-<orderId>`) so webhook retries never deliver duplicate emails.
- Always check `list_emails` (`delivered`, `bounced`, `complained`, `rejected`) before resending after a network timeout.

## 2. SPF / DKIM / DMARC Deliverability Checklist (Gmail & Yahoo Bulk Sender Rules)

1. **SPF (`v=spf1`):** Must exist as a single TXT record on the root/Return-Path domain, stay strictly under the **10 recursive DNS lookup RFC 7208 limit** (`include`, `a`, `mx`, `ptr`, `exists`, `redirect`), and end with `~all` or `-all` (never `+all` or `?all`).
2. **DKIM:** Use at least **2048-bit RSA** (or Ed25519) keys and align `d=` with the visible `From:` domain.
3. **DMARC (`_dmarc.<domain>`):** Require at least `v=DMARC1; p=none; rua=mailto:...` when starting monitoring, progressing to `p=quarantine` or `p=reject` with `adkim=s; aspf=s` once legitimate senders are aligned.
4. **Multipart & Headers:** Always include both `text/plain` and `text/html` parts, and add `List-Unsubscribe` + `List-Unsubscribe-Post: List-Unsubscribe=One-Click` on recurring notifications.
