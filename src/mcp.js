#!/usr/bin/env node
// Minimal Model Context Protocol server over stdio (newline-delimited
// JSON-RPC 2.0), zero dependencies. Exposes the read-only battle.training
// tools from tools.js to any MCP-capable coding agent.
//
// Supported methods: initialize, ping, tools/list, tools/call.
// Notifications (no id) are accepted and ignored, per the MCP spec.

import { createInterface } from 'node:readline';
import { createClient } from './api.js';
import { TOOLS, runTool } from './tools.js';

export const SERVER_INFO = { name: 'battle-training-mcp', version: '0.1.0' };
export const PROTOCOL_VERSION = '2024-11-05';

export function createHandler(client) {
  return async function handle(message) {
    const { id, method, params } = message ?? {};
    const isNotification = id === undefined || id === null;
    const reply = (result) => ({ jsonrpc: '2.0', id, result });
    const fail = (code, text) => ({
      jsonrpc: '2.0',
      id,
      error: { code, message: text },
    });

    try {
      switch (method) {
        case 'initialize':
          return reply({
            protocolVersion: params?.protocolVersion || PROTOCOL_VERSION,
            capabilities: { tools: {} },
            serverInfo: SERVER_INFO,
          });
        case 'ping':
          return reply({});
        case 'tools/list':
          return reply({
            tools: TOOLS.map(({ name, description, inputSchema }) => ({
              name,
              description,
              inputSchema,
            })),
          });
        case 'tools/call': {
          const name = params?.name;
          if (!name) return fail(-32602, 'tools/call requires params.name');
          try {
            const result = await runTool(client, name, params.arguments ?? {});
            return reply({
              content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
              isError: false,
            });
          } catch (err) {
            return reply({
              content: [{ type: 'text', text: `Error: ${err.message}` }],
              isError: true,
            });
          }
        }
        default:
          if (isNotification) return null;
          return fail(-32601, `Method not found: ${method}`);
      }
    } catch (err) {
      if (isNotification) return null;
      return fail(-32603, `Internal error: ${err.message}`);
    }
  };
}

export function serve(client = createClient(), input = process.stdin, output = process.stdout) {
  const handle = createHandler(client);
  const rl = createInterface({ input, crlfDelay: Infinity });
  rl.on('line', async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let message;
    try {
      message = JSON.parse(trimmed);
    } catch {
      output.write(
        `${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })}\n`,
      );
      return;
    }
    const response = await handle(message);
    if (response) output.write(`${JSON.stringify(response)}\n`);
  });
  return rl;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  serve();
}
