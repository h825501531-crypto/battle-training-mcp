import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '../src/api.js';
import { runTool, TOOLS } from '../src/tools.js';
import { mockFetch, defaultRoutes } from './fixtures.js';

const client = () =>
  createClient({ baseUrl: 'https://example.test', fetchImpl: mockFetch(defaultRoutes()) });

test('exposes six read-only tools', () => {
  assert.deepEqual(
    TOOLS.map((t) => t.name),
    ['arena_overview', 'list_ladders', 'list_cups', 'get_bot', 'recent_matches', 'ladder_standings'],
  );
});

test('arena_overview combines ladders and cups, flags open cups', async () => {
  const r = await runTool(client(), 'arena_overview');
  assert.equal(r.ladders.length, 2);
  assert.equal(r.cups.length, 2);
  assert.deepEqual(r.open_cups, ['jan-cup']);
  // Long rule texts are stripped from summaries.
  assert.equal(JSON.stringify(r).includes('very long rules text'), false);
});

test('list_ladders filters by theater', async () => {
  const r = await runTool(client(), 'list_ladders', { theater: 'air' });
  assert.deepEqual(r.ladders.map((l) => l.slug), ['air']);
});

test('list_cups open_only excludes closed cups and keeps prize split', async () => {
  const r = await runTool(client(), 'list_cups', { open_only: true });
  assert.equal(r.cups.length, 1);
  assert.equal(r.cups[0].prize.total_usd, 250);
  assert.equal(r.cups[0].entry.min_sets_to_qualify, 50);
});

test('get_bot returns public record without squad draft', async () => {
  const r = await runTool(client(), 'get_bot', { name: 'example-bot' });
  assert.equal(r.active_version.label, 'v2');
  assert.equal(r.ladders[0].rank, 42);
  assert.equal(JSON.stringify(r).includes('mbt'), false);
  assert.equal(JSON.stringify(r).includes('draft'), false);
});

test('get_bot rejects bad names and reports 404s plainly', async () => {
  await assert.rejects(runTool(client(), 'get_bot', { name: '../etc' }), /bot name is required/);
  await assert.rejects(runTool(client(), 'get_bot', { name: 'ghost' }), /No public bot named "ghost"/);
});

test('recent_matches resolves winner and filters by bot', async () => {
  const all = await runTool(client(), 'recent_matches', { limit: 10 });
  assert.equal(all.matches[0].winner, 'example-bot');
  const filtered = await runTool(client(), 'recent_matches', { bot: 'gamma' });
  assert.deepEqual(filtered.matches.map((m) => m.id), ['m_2']);
});

test('ladder_standings returns attribution and supports bot lookup', async () => {
  const top = await runTool(client(), 'ladder_standings', { limit: 1 });
  assert.equal(top.standings.length, 1);
  assert.match(top.attribution, /battle\.training/);
  const one = await runTool(client(), 'ladder_standings', { bot: 'example-bot' });
  assert.equal(one.standings[0].rank, 2);
  assert.equal(one.total_bots, 2);
});

test('unknown tool throws', async () => {
  await assert.rejects(runTool(client(), 'upload_bot'), /Unknown tool/);
});

test('client caches repeat GETs within the TTL', async () => {
  const fetchImpl = mockFetch(defaultRoutes());
  const c = createClient({ baseUrl: 'https://example.test', fetchImpl });
  await runTool(c, 'list_cups');
  await runTool(c, 'list_cups');
  assert.equal(fetchImpl.calls.filter((u) => u.includes('/api/cups')).length, 1);
});
