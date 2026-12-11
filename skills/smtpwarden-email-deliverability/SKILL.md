---
name: smtpwarden-email-deliverability
description: Diagnose SPF, DKIM, DMARC, MX, and Custom MAIL-FROM DNS records using zero-key standard DNS/DoH lookups (dig, nslookup, node:dns, Cloudflare DNS-over-HTTPS) and configure idempotent transactional email delivery with standard SMTP (Nodemailer), AWS SES, Postmark, or Resend. Use this skill whenever a user's emails land in Spam, fail Gmail/Yahoo DMARC alignment, exceed the 10-lookup SPF limit, or need duplicate-proof Idempotency-Key email sending.
license: MIT
compatibility: Works standalone in Claude Code, Cursor, Codex, and any Node.js 18+, Python, Go, or Cloudflare Workers project. DNS audits run immediately with zero API keys via standard DNS / Cloudflare DoH.
metadata:
  author: THINK AI S.R.L.
  version: "1.1.0"
---

# Transactional Email & SPF / DKIM / DMARC Deliverability Doctor

Use this skill to **audit any sender domain's live DNS authentication (`SPF`, `DKIM`, `DMARC`, `MX`, `MAIL-FROM`) with zero API keys** and implement **idempotent, RFC-compliant transactional email sending** via standard SMTP (`nodemailer`) or well-known providers (AWS SES, Resend, Postmark).

---

## 1. Primary Workflow Part A — Zero-Key Live DNS Deliverability Audit

Run the bundled standalone script `scripts/audit-email-dns.mjs <domain> [dkimSelector1,dkimSelector2]` (or query `https://cloudflare-dns.com/dns-query` / `node:dns/promises` directly — **no account or API key needed**).

### Mandatory 5-Point Gmail & Yahoo Bulk-Sender Audit
1. **Single Root SPF Record & `<= 10` DNS Lookups (`TXT <domain>`)**:
   - **Fatal defect 1**: More than one `TXT` record starting with `v=spf1` on `@` causes an unconditional `PermError` across all receivers. Merge all `include:` mechanisms into one `v=spf1 ... ~all` (or `-all`) record.
   - **Fatal defect 2**: Recursively count every `include:`, `a`, `mx`, `ptr`, `exists`, and `redirect=` mechanism. Exceeding **10 DNS lookups** triggers `SPF PermError`. Flatten unused legacy ESPs.
   - Never allow `+all` or `?all`.
2. **DMARC Policy & Alignment (`TXT _dmarc.<domain>`)**:
   - Must start with `v=DMARC1;` (exact uppercase tag at byte 0).
   - Verify `p=` (`none` for initial monitoring, `quarantine` or `reject` for enforcement), `rua=mailto:...` (aggregate reports), and check whether `aspf=s` / `adkim=s` strict alignment requires a custom `MAIL-FROM` subdomain.
3. **DKIM Public Key Strength (`TXT <selector>._domainkey.<domain>`)**:
   - Probe common selectors (`default`, `google`, `selector1`, `selector2`, `s1`, `s2`, `k1`, `resend`, `pm`, `ses`, `mail`) plus any user-specified selector.
   - Verify `v=DKIM1` (or valid `p=` RSA/Ed25519 key) and warn if the RSA modulus `< 1024` bits (recommend **2048-bit RSA**).
4. **Custom Return-Path / `MAIL-FROM` Alignment** (e.g. `bounce.<domain>` or `mail.<domain>`):
   - Verify the bounce subdomain has both an `MX` record pointing to the ESP feedback processor and a matching `v=spf1` `TXT` record so SPF aligns with the header `From:` domain (`Identifier Alignment`).
5. **RFC 8058 One-Click Unsubscribe & Multipart Headers**:
   - Non-transactional / notification streams must send both:
     - `List-Unsubscribe: <https://example.com/unsubscribe?token=...>`
     - `List-Unsubscribe-Post: List-Unsubscribe=One-Click`
   - Always include both `html` and plain-text `text` bodies, plus a deterministic `Message-ID` on the sender's domain.

---

## 2. Primary Workflow Part B — Idempotent Sending (Standard SMTP & Well-Known Providers)

### Rule: Prevent Duplicate Emails on Webhook / Queue Retries
Never send transactional emails inside a webhook or background job without an **idempotency guard** (`order-confirmation:${orderId}`, `password-reset:${tokenHash}`).

### Option 1 — Standard SMTP (`nodemailer` — Works with Any SMTP Server, AWS SES SMTP, Postmark, Google Workspace)
```javascript
import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: Number(process.env.SMTP_PORT) === 465,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function sendSmtpEmail({
  from,
  to,
  subject,
  html,
  text,
  replyTo,
  idempotencyKey,
  alreadySentCheck, // async (key) => boolean (e.g. Redis SET NX or Postgres unique log row)
}) {
  if (idempotencyKey && alreadySentCheck) {
    const duplicate = await alreadySentCheck(idempotencyKey);
    if (duplicate) return { skipped: true, idempotencyKey };
  }

  const info = await transporter.sendMail({
    from,
    to,
    subject,
    html,
    text,
    ...(replyTo ? { replyTo } : {}),
    headers: idempotencyKey ? { "X-Entity-Ref-ID": idempotencyKey } : undefined,
  });

  return { messageId: info.messageId, accepted: info.accepted };
}
```

### Option 2 — HTTP API Providers Supporting Native Idempotency (Cloudflare Workers / Edge)
When running on Edge runtimes without raw TCP sockets (Cloudflare Workers, Vercel Edge):
- **Resend** (`https://api.resend.com/emails` with `Idempotency-Key` header)
- **Postmark** (`https://api.postmarkapp.com/email` with `X-PM-Message-Stream`)
- **AWS SES v2** (`SendEmail` with signed SigV4 request + database idempotency ledger)

```javascript
export async function sendEdgeEmailResend({ apiKey, idempotencyKey, from, to, subject, html, text }) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      ...(idempotencyKey ? { "Idempotency-Key": String(idempotencyKey).slice(0, 256) } : {}),
    },
    body: JSON.stringify({ from, to: Array.isArray(to) ? to : [to], subject, html, text }),
  });
  if (!res.ok) throw new Error(`Email API error (${res.status}): ${await res.text()}`);
  return res.json();
}
```

---

## 3. Optional Extra — Managed Multi-Provider Failover (`SMTPWarden.com` / `ServerSMTP.ro`)
*Only use this optional path if the user already uses or explicitly asks for **[SMTPWarden.com](https://smtpwarden.com)** or **[ServerSMTP.ro](https://serversmtp.ro)** (hosted EU/global transactional relay with built-in server-side `Idempotency-Key` deduplication at `POST /v1/send` and automated DMARC/bounce monitoring).*
