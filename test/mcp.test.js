import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '../src/api.js';
import { createHandler } from '../src/mcp.js';
import { mockFetch, defaultRoutes } from './fixtures.js';

const handler = () =>
  createHandler(
    createClient({ baseUrl: 'https://example.test', fetchImpl: mockFetch(defaultRoutes()) }),
  );

test('initialize returns server info and protocol version', async () => {
  const r = await handler()({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  assert.equal(r.id, 1);
  assert.equal(r.result.serverInfo.name, 'battle-training-mcp');
  assert.ok(r.result.protocolVersion);
});

test('tools/list describes every tool with a schema', async () => {
  const r = await handler()({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.equal(r.result.tools.length, 6);
  for (const t of r.result.tools) {
    assert.ok(t.description.length > 20, t.name);
    assert.equal(t.inputSchema.type, 'object');
  }
});

test('tools/call returns JSON text content', async () => {
  const r = await handler()({
    jsonrpc: '2.0', id: 3, method: 'tools/call',
    params: { name: 'get_bot', arguments: { name: 'example-bot' } },
  });
  assert.equal(r.result.isError, false);
  const parsed = JSON.parse(r.result.content[0].text);
  assert.equal(parsed.name, 'example-bot');
});

test('tools/call errors come back as isError content, not a crash', async () => {
  const r = await handler()({
    jsonrpc: '2.0', id: 4, method: 'tools/call',
    params: { name: 'get_bot', arguments: { name: 'ghost' } },
  });
  assert.equal(r.result.isError, true);
  assert.match(r.result.content[0].text, /No public bot/);
});

test('notifications get no response; unknown methods get -32601', async () => {
  const h = handler();
  assert.equal(await h({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
  const r = await h({ jsonrpc: '2.0', id: 5, method: 'resources/list' });
  assert.equal(r.error.code, -32601);
});
