#!/usr/bin/env node
import readline from "node:readline";
import { createServerSmtpMcp, handleJsonRpc } from "../src/server.mjs";

const server = createServerSmtpMcp();
const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on("line", async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    process.stdout.write(
      JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }) + "\n",
    );
    return;
  }
  const response = await handleJsonRpc(server, parsed);
  if (response) {
    process.stdout.write(JSON.stringify(response) + "\n");
  }
});
