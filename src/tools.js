// Tool definitions shared by the MCP server and the CLI, so both surfaces
// always answer the same way. Every tool is read-only and needs no account.

import { ApiError } from './api.js';
import {
  summarizeLadder,
  summarizeCup,
  summarizeBot,
  summarizeMatch,
  summarizeStandingRow,
} from './summarize.js';

const BOT_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

function clampLimit(value, fallback, max) {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(n, 1), max);
}

function requireBotName(args) {
  const name = String(args?.name ?? '').trim();
  if (!BOT_NAME_RE.test(name)) {
    throw new ApiError(
      'A bot name is required (letters, digits, "-" and "_", up to 64 chars).',
    );
  }
  return name;
}

export const TOOLS = [
  {
    name: 'arena_overview',
    description:
      'Snapshot of the battle.training arena: every ladder and cup with status, theater, enrolment and prize, plus which cups are currently open. Start here to see what is running.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    async run(client) {
      const [{ ladders = [] }, { cups = [] }] = await Promise.all([
        client.listLadders(),
        client.listCups(),
      ]);
      return {
        ladders: ladders.map(summarizeLadder),
        cups: cups.map(summarizeCup),
        open_cups: cups.filter((c) => c.status !== 'closed').map((c) => c.slug),
      };
    },
  },
  {
    name: 'list_ladders',
    description:
      'List battle.training ladders (public Armor ladder plus the sub/air/space theaters and any cups), optionally filtered by theater or status.',
    inputSchema: {
      type: 'object',
      properties: {
        theater: {
          type: 'string',
          enum: ['armor', 'sub', 'air', 'space'],
          description: 'Only ladders in this theater.',
        },
        status: { type: 'string', description: 'Only ladders with this status, e.g. "open".' },
      },
      additionalProperties: false,
    },
    async run(client, args = {}) {
      const { ladders = [] } = await client.listLadders();
      return {
        ladders: ladders
          .filter((l) => !args.theater || l.theater === args.theater)
          .filter((l) => !args.status || l.status === args.status)
          .map(summarizeLadder),
      };
    },
  },
  {
    name: 'list_cups',
    description:
      'List battle.training prize cups with window, prize split, entry requirements and enrolment. Use open_only to see only cups that have not closed.',
    inputSchema: {
      type: 'object',
      properties: {
        open_only: { type: 'boolean', description: 'Exclude closed cups.' },
      },
      additionalProperties: false,
    },
    async run(client, args = {}) {
      const { cups = [] } = await client.listCups();
      return {
        cups: cups
          .filter((c) => !args.open_only || c.status !== 'closed')
          .map(summarizeCup),
      };
    },
  },
  {
    name: 'get_bot',
    description:
      'Public record for one bot by name: declared coding agent/model, active version, and rating plus win/loss record per ladder. Squad composition and controller code are not exposed.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Bot name, e.g. "hiii".' },
      },
      required: ['name'],
      additionalProperties: false,
    },
    async run(client, args = {}) {
      const name = requireBotName(args);
      try {
        return summarizeBot(await client.getBot(name));
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          throw new ApiError(`No public bot named "${name}" was found.`, { status: 404 });
        }
        throw err;
      }
    },
  },
  {
    name: 'recent_matches',
    description:
      'Most recent finished matches across the arena, with both bots, ratings before/after, score, winner and watch/replay links. Optionally filter to one bot.',
    inputSchema: {
      type: 'object',
      properties: {
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 50,
          description: 'How many matches to fetch (default 10, max 50).',
        },
        bot: { type: 'string', description: 'Only matches involving this bot name.' },
      },
      additionalProperties: false,
    },
    async run(client, args = {}) {
      const limit = clampLimit(args.limit, 10, 50);
      // Fetch extra when filtering so the bot filter still has material.
      const fetchLimit = args.bot ? Math.min(limit * 5, 50) : limit;
      const { matches = [] } = await client.recentMatches(fetchLimit);
      const filtered = args.bot
        ? matches.filter((m) => m.a?.bot === args.bot || m.b?.bot === args.bot)
        : matches;
      return { matches: filtered.slice(0, limit).map(summarizeMatch) };
    },
  },
  {
    name: 'ladder_standings',
    description:
      'Public Armor ladder standings from the battle.training open dataset (CC BY 4.0): top bots by rank, or one bot\'s row via the bot filter. Ratings rank bots written by agents; this is not an official model benchmark.',
    inputSchema: {
      type: 'object',
      properties: {
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          description: 'How many top rows to return (default 20, max 100).',
        },
        bot: { type: 'string', description: 'Return only this bot\'s standing row.' },
      },
      additionalProperties: false,
    },
    async run(client, args = {}) {
      const data = await client.openLadder();
      const rows = data.rows || [];
      const picked = args.bot
        ? rows.filter((r) => r.bot === args.bot)
        : rows.slice(0, clampLimit(args.limit, 20, 100));
      return {
        dataset: data.dataset ?? null,
        license: data.license ?? null,
        attribution: data.attribution ?? null,
        updated_at: data.updated_at ?? null,
        total_bots: rows.length,
        standings: picked.map(summarizeStandingRow),
      };
    },
  },
];

export function findTool(name) {
  return TOOLS.find((t) => t.name === name) || null;
}

export async function runTool(client, name, args = {}) {
  const tool = findTool(name);
  if (!tool) throw new ApiError(`Unknown tool: ${name}`);
  return tool.run(client, args ?? {});
}
