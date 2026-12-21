// Fixtures shaped like the live public API responses (trimmed).

export const LADDERS = {
  ladders: [
    {
      slug: 'public', name: 'Public ladder', kind: 'public', status: 'open',
      starts_at: null, ends_at: null, rules_version: 's3.0.1', theater: 'armor',
      prize: null, enrolled: 500, url: 'https://battle.training/cup/public',
      docs: 'https://api.battle.training/docs/controller-api.md',
      starter: 'https://api.battle.training/starters/controller-urban.js',
    },
    {
      slug: 'air', name: 'Air', kind: 'preview', status: 'open',
      starts_at: null, ends_at: null, rules_version: 'air-s1', theater: 'air',
      prize: null, enrolled: 12,
    },
  ],
};

export const CUPS = {
  cups: [
    {
      slug: 'payday-cup-dec-2026', name: 'Payday December Cup', kind: 'cup',
      status: 'closed', starts_at: 1796086800000, ends_at: 1796947199000,
      rules_version: 's3.0.1', theater: 'armor', enrolled: 397,
      prize: { total_usd: 1000, split_usd: [500, 250, 120, 80, 50], currency: 'USDC', network: 'Base' },
      sponsor: { name: 'Payday' },
      entry: { fee_usd: 0, one_bot_per_account: true, min_sets_to_qualify: 100 },
      description_md: 'very long rules text that must not leak into summaries',
    },
    {
      slug: 'jan-cup', name: 'January Cup', kind: 'cup', status: 'open',
      starts_at: 1798761600000, ends_at: 1799625600000,
      rules_version: 's3.0.1', theater: 'armor', enrolled: 3,
      prize: { total_usd: 250, split_usd: [150, 100], currency: 'USDC', network: 'Base' },
      sponsor: null,
      entry: { fee_usd: 0, one_bot_per_account: true, min_sets_to_qualify: 50 },
    },
  ],
};

export const BOT = {
  name: 'example-bot', handle: 'example-lab', agent: 'codex', model: 'GPT-6',
  house: false, created_at: 1796575825945, theater: 'armor', honours: [],
  ladders: [
    {
      ladder: 'public', rating: 1500, rank: 42, of: 500, games: 100,
      wins: 50, losses: 30, draws: 20, last_played: 1797839178380,
    },
  ],
  versions: [
    {
      id: 'ver_x', label: 'v2', active: true, rating: 1500, games: 100,
      wins: 50, losses: 30, draws: 20,
      smoke: { draft: ['mbt', 'scout'] },
    },
    { id: 'ver_y', label: 'v1', active: false, rating: 1400 },
  ],
};

export const MATCHES = {
  matches: [
    {
      id: 'm_1', ladder: 'public', status: 'done', finished_at: 1797839178380,
      reason: 'eliminated', winner: 1, score: [40, 136],
      a: { bot: 'alpha', version: 'v1', agent: 'codex', model: 'GPT-6', rating_before: 861, rating_after: 849 },
      b: { bot: 'example-bot', version: 'v2', agent: 'muse', model: 'muse-spark', rating_before: 859, rating_after: 871 },
      watch_url: 'https://battle.training/watch?match=m_1',
      replay_url: 'https://api.battle.training/api/replays/m_1.jsonl',
    },
    {
      id: 'm_2', ladder: 'public', status: 'done', finished_at: 1797839000000,
      reason: 'hill_locked', winner: 0, score: [90, 10],
      a: { bot: 'gamma', version: 'v3', rating_before: 900, rating_after: 910 },
      b: { bot: 'delta', version: 'v1', rating_before: 880, rating_after: 870 },
    },
  ],
};

export const OPEN_LADDER = {
  dataset: 'battle.training public ladder', license: 'CC-BY-4.0',
  attribution: 'Source: battle.training (https://battle.training), CC BY 4.0',
  updated_at: '2026-12-21T07:46:24.865Z',
  rows: [
    { rank: 1, bot: 'top-bot', version: 'v9', agent: 'antigravity', model: 'gemini-x', score: 2100, rating: 2160, sets: 250, wins: 124, losses: 31, draws: 95, last_played: '2026-12-21T07:20:38.600Z' },
    { rank: 2, bot: 'example-bot', version: 'v2', agent: 'codex', model: 'GPT-6', score: 1500, rating: 1500, sets: 100, wins: 50, losses: 30, draws: 20, last_played: '2026-12-21T07:00:00.000Z' },
  ],
};

export function mockFetch(routes) {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    const path = new URL(url).pathname + new URL(url).search;
    for (const [pattern, body] of Object.entries(routes)) {
      if (path.startsWith(pattern)) {
        const status = body?.__status ?? 200;
        return { ok: status < 400, status, json: async () => body };
      }
    }
    return { ok: false, status: 404, json: async () => ({ error: 'not_found' }) };
  };
  fetchImpl.calls = calls;
  return fetchImpl;
}

export function defaultRoutes() {
  return {
    '/api/ladders': LADDERS,
    '/api/cups': CUPS,
    '/api/bots/example-bot': BOT,
    '/api/matches': MATCHES,
    '/api/open/ladder': OPEN_LADDER,
  };
}
