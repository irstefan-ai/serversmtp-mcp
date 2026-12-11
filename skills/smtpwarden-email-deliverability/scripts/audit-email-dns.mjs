#!/usr/bin/env node
// Standalone Zero-Key Email Deliverability DNS Auditor (Node.js 18+)
// Usage: node scripts/audit-email-dns.mjs example.com [selector1,selector2]

import dns from "node:dns/promises";

const domain = (process.argv[2] || "").trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0];
if (!domain || !domain.includes(".")) {
  console.error("Usage: node scripts/audit-email-dns.mjs <domain> [dkimSelectorsCommaSeparated]");
  process.exit(1);
}

const extraSelectors = (process.argv[3] || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const COMMON_SELECTORS = [
  ...new Set([...extraSelectors, "default", "google", "selector1", "selector2", "s1", "s2", "k1", "resend", "pm", "mail"]),
];

async function resolveTxtFlat(host) {
  try {
    const records = await dns.resolveTxt(host);
    return records.map((chunks) => chunks.join(""));
  } catch {
    return [];
  }
}

async function countSpfLookups(targetDomain, visited = new Set()) {
  if (visited.has(targetDomain)) return { count: 0, loop: true };
  visited.add(targetDomain);
  const txts = await resolveTxtFlat(targetDomain);
  const spf = txts.find((t) => /^v=spf1(\s|$)/i.test(t));
  if (!spf) return { count: 0, loop: false };

  let count = 0;
  let loop = false;
  const tokens = spf.trim().split(/\s+/).slice(1);

  for (const raw of tokens) {
    const mech = raw.replace(/^[+\-~?]/, "");
    if (/^(include:|redirect=)/i.test(mech)) {
      count += 1;
      const sub = mech.split(/[:=]/)[1];
      if (sub) {
        const child = await countSpfLookups(sub, visited);
        count += child.count;
        if (child.loop) loop = true;
      }
    } else if (/^(a|mx|ptr|exists)(:|\/|$)/i.test(mech)) {
      count += 1;
    }
  }
  return { count, loop };
}

async function main() {
  const findings = [];
  const rootTxt = await resolveTxtFlat(domain);
  const spfRecords = rootTxt.filter((t) => /^v=spf1(\s|$)/i.test(t));

  // 1. MX check
  let mx = [];
  try {
    mx = await dns.resolveMx(domain);
  } catch {
    mx = [];
  }

  // 2. SPF check
  let spfLookupInfo = { count: 0, loop: false };
  if (spfRecords.length === 0) {
    findings.push({ severity: "CRITICAL", check: "SPF", message: `No v=spf1 TXT record found on ${domain}.` });
  } else if (spfRecords.length > 1) {
    findings.push({
      severity: "CRITICAL",
      check: "SPF",
      message: `Multiple (${spfRecords.length}) v=spf1 records found on ${domain}. Receivers treat this as SPF PermError. Merge them into a single TXT record.`,
    });
  } else {
    spfLookupInfo = await countSpfLookups(domain);
    if (spfLookupInfo.count > 10) {
      findings.push({
        severity: "CRITICAL",
        check: "SPF_LOOKUPS",
        message: `SPF exceeds RFC 7208 10-lookup limit (${spfLookupInfo.count} DNS lookups).`,
      });
    }
    if (/\+all(\s|$)/i.test(spfRecords[0])) {
      findings.push({ severity: "CRITICAL", check: "SPF_ALL", message: "SPF ends with '+all', allowing anyone on the internet to spoof this domain." });
    }
  }

  // 3. DMARC check
  const dmarcTxt = await resolveTxtFlat(`_dmarc.${domain}`);
  const dmarcRecords = dmarcTxt.filter((t) => /^v=DMARC1\s*;/i.test(t));
  if (dmarcRecords.length === 0) {
    findings.push({
      severity: "CRITICAL",
      check: "DMARC",
      message: `Missing _dmarc.${domain} TXT record (mandatory for Gmail & Yahoo bulk sender compliance).`,
    });
  } else if (dmarcRecords.length > 1) {
    findings.push({ severity: "HIGH", check: "DMARC", message: `Multiple DMARC records found on _dmarc.${domain}. Keep exactly one.` });
  } else {
    const dmarc = dmarcRecords[0];
    if (/;\s*p=none(\s*;|$)/i.test(dmarc)) {
      findings.push({
        severity: "WARN",
        check: "DMARC_POLICY",
        message: "DMARC policy is p=none (monitoring only). Upgrade to p=quarantine or p=reject once SPF/DKIM pass consistently.",
      });
    }
    if (!/rua=mailto:/i.test(dmarc)) {
      findings.push({ severity: "LOW", check: "DMARC_RUA", message: "No rua=mailto: aggregate reporting address configured in DMARC." });
    }
  }

  // 4. DKIM selector probe
  const foundDkim = [];
  for (const sel of COMMON_SELECTORS) {
    const host = `${sel}._domainkey.${domain}`;
    const txt = await resolveTxtFlat(host);
    const match = txt.find((t) => /p=[A-Za-z0-9+/=]{32,}/.test(t));
    if (match) {
      const keyMatch = match.match(/p=([A-Za-z0-9+/=]+)/);
      const keyBytes = keyMatch ? Buffer.from(keyMatch[1], "base64").length : 0;
      foundDkim.push({ selector: sel, host, approxBits: keyBytes * 8 });
    }
  }
  if (foundDkim.length === 0) {
    findings.push({
      severity: "WARN",
      check: "DKIM",
      message: `No DKIM key found across common selectors (${COMMON_SELECTORS.join(", ")}). Pass your custom selector as the 2nd CLI argument to verify it.`,
    });
  }

  console.log(
    JSON.stringify(
      {
        domain,
        mx: mx.sort((a, b) => a.priority - b.priority),
        spf: { records: spfRecords, dnsLookups: spfLookupInfo.count, maxAllowedLookups: 10 },
        dmarc: dmarcRecords,
        dkimDetected: foundDkim,
        findings,
        healthy: !findings.some((f) => f.severity === "CRITICAL" || f.severity === "HIGH"),
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("DNS audit failed:", err.message);
  process.exit(1);
});
