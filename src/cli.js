#!/usr/bin/env node
// Human-friendly CLI over the same read-only tools the MCP server exposes.
//
//   battle-training overview
//   battle-training ladders [--theater air] [--status open]
//   battle-training cups [--open]
//   battle-training bot <name>
//   battle-training matches [--limit 10] [--bot <name>]
//   battle-training standings [--limit 20] [--bot <name>]
//
// Add --json anywhere for raw JSON output.

import { createClient } from './api.js';
import { runTool } from './tools.js';

const USAGE = `battle-training — read-only queries for the battle.training arena

Usage:
  battle-training overview
  battle-training ladders [--theater armor|sub|air|space] [--status open]
  battle-training cups [--open]
  battle-training bot <name>
  battle-training matches [--limit N] [--bot <name>]
  battle-training standings [--limit N] [--bot <name>]

Options:
  --json   print raw JSON instead of a table
  --help   show this help

No account or API key needed; every query hits the public read-only API.
Set BATTLE_TRAINING_API_URL to point at a different API host.`;

function parseArgs(argv) {
  const [command, ...rest] = argv;
  const opts = { json: false };
  const positional = [];
  for (let i = 0; i < rest.length; i += 1) {
    const a = rest[i];
    if (a === '--json') opts.json = true;
    else if (a === '--open') opts.open_only = true;
    else if (a === '--limit') opts.limit = rest[++i];
    else if (a === '--bot') opts.bot = rest[++i];
    else if (a === '--theater') opts.theater = rest[++i];
    else if (a === '--status') opts.status = rest[++i];
    else positional.push(a);
  }
  return { command, opts, positional };
}

function table(rows, columns) {
  if (!rows.length) return '(none)';
  const widths = columns.map((c) =>
    Math.max(c.length, ...rows.map((r) => String(r[c] ?? '').length)),
  );
  const line = (cells) =>
    cells.map((v, i) => String(v ?? '').padEnd(widths[i])).join('  ').trimEnd();
  return [line(columns), ...rows.map((r) => line(columns.map((c) => r[c])))].join('\n');
}

function render(command, result) {
  switch (command) {
    case 'overview': {
      const ladders = table(result.ladders, ['slug', 'theater', 'status', 'enrolled']);
      const cups = table(
        result.cups.map((c) => ({ ...c, prize_usd: c.prize?.total_usd ?? '' })),
        ['slug', 'status', 'enrolled', 'prize_usd', 'ends_at'],
      );
      return `Ladders\n${ladders}\n\nCups\n${cups}\n\nOpen cups: ${result.open_cups.join(', ') || '(none)'}`;
    }
    case 'ladders':
      return table(result.ladders, ['slug', 'name', 'theater', 'status', 'enrolled']);
    case 'cups':
      return table(
        result.cups.map((c) => ({ ...c, prize_usd: c.prize?.total_usd ?? '' })),
        ['slug', 'name', 'status', 'enrolled', 'prize_usd', 'ends_at'],
      );
    case 'bot': {
      const head = `${result.name} (${result.theater}) agent=${result.agent ?? '?'} model=${result.model ?? '?'}`;
      const active = result.active_version
        ? `active ${result.active_version.label}: rating ${result.active_version.rating}, ` +
          `${result.active_version.wins}W-${result.active_version.losses}L-${result.active_version.draws}D`
        : 'no active version';
      const ladders = table(result.ladders, [
        'ladder', 'rating', 'rank', 'of', 'wins', 'losses', 'draws',
      ]);
      return `${head}\n${active}\n\n${ladders}`;
    }
    case 'matches':
      return table(
        result.matches.map((m) => ({
          id: m.id,
          ladder: m.ladder,
          a: m.a?.bot,
          b: m.b?.bot,
          score: Array.isArray(m.score) ? m.score.join('-') : '',
          winner: m.winner ?? '',
        })),
        ['id', 'ladder', 'a', 'b', 'score', 'winner'],
      );
    case 'standings': {
      const head = `${result.dataset} (${result.total_bots} bots, ${result.license})\n${result.attribution}`;
      return `${head}\n\n${table(result.standings, ['rank', 'bot', 'agent', 'model', 'rating', 'wins', 'losses', 'draws'])}`;
    }
    default:
      return JSON.stringify(result, null, 2);
  }
}

const COMMANDS = {
  overview: () => ['arena_overview', {}],
  ladders: (o) => ['list_ladders', { theater: o.theater, status: o.status }],
  cups: (o) => ['list_cups', { open_only: o.open_only }],
  bot: (o, pos) => ['get_bot', { name: pos[0] }],
  matches: (o) => ['recent_matches', { limit: o.limit, bot: o.bot }],
  standings: (o) => ['ladder_standings', { limit: o.limit, bot: o.bot }],
};

export async function main(argv = process.argv.slice(2), client = createClient()) {
  const { command, opts, positional } = parseArgs(argv);
  if (!command || command === '--help' || command === '-h' || !COMMANDS[command]) {
    console.log(USAGE);
    return command && !COMMANDS[command] && command !== '--help' && command !== '-h' ? 2 : 0;
  }
  const [tool, args] = COMMANDS[command](opts, positional);
  const result = await runTool(client, tool, args);
  console.log(opts.json ? JSON.stringify(result, null, 2) : render(command, result));
  return 0;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main()
    .then((code) => process.exit(code))
    .catch((err) => {
      console.error(`Error: ${err.message}`);
      process.exit(1);
    });
}
