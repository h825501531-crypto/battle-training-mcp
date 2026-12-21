// Shaping helpers: turn raw API payloads into compact, agent-friendly
// summaries. Deliberately drops bulky or sensitive fields (full cup rule
// texts, bot squad drafts, smoke-test internals) so answers stay small and
// no competitor's build details are echoed back.

const iso = (ms) => (typeof ms === 'number' ? new Date(ms).toISOString() : null);

export function summarizeLadder(l) {
  return {
    slug: l.slug,
    name: l.name,
    kind: l.kind,
    theater: l.theater ?? null,
    status: l.status,
    enrolled: l.enrolled ?? null,
    rules_version: l.rules_version ?? null,
    starts_at: iso(l.starts_at),
    ends_at: iso(l.ends_at),
    prize_usd: l.prize?.total_usd ?? null,
    url: l.url ?? null,
    docs: l.docs ?? null,
    starter: l.starter ?? null,
  };
}

export function summarizeCup(c) {
  return {
    slug: c.slug,
    name: c.name,
    theater: c.theater ?? null,
    status: c.status,
    starts_at: iso(c.starts_at),
    ends_at: iso(c.ends_at),
    rules_version: c.rules_version ?? null,
    enrolled: c.enrolled ?? null,
    prize: c.prize
      ? {
          total_usd: c.prize.total_usd ?? null,
          split_usd: c.prize.split_usd ?? null,
          currency: c.prize.currency ?? null,
          network: c.prize.network ?? null,
        }
      : null,
    entry: c.entry
      ? {
          fee_usd: c.entry.fee_usd ?? null,
          one_bot_per_account: c.entry.one_bot_per_account ?? null,
          min_sets_to_qualify: c.entry.min_sets_to_qualify ?? null,
        }
      : null,
    sponsor: c.sponsor?.name ?? null,
  };
}

// Public record only: identity the builder declared, ladder ratings and
// win/loss record, active version label. Squad composition and controller
// internals are intentionally not included.
export function summarizeBot(b) {
  const active = (b.versions || []).find((v) => v.active) || null;
  return {
    name: b.name,
    handle: b.handle ?? null,
    agent: b.agent ?? null,
    model: b.model ?? null,
    theater: b.theater ?? null,
    house_bot: Boolean(b.house),
    created_at: iso(b.created_at),
    active_version: active
      ? {
          label: active.label,
          rating: active.rating ?? null,
          games: active.games ?? null,
          wins: active.wins ?? null,
          losses: active.losses ?? null,
          draws: active.draws ?? null,
        }
      : null,
    ladders: (b.ladders || []).map((l) => ({
      ladder: l.ladder,
      rating: l.rating ?? null,
      rank: l.rank ?? null,
      of: l.of ?? null,
      games: l.games ?? null,
      wins: l.wins ?? null,
      losses: l.losses ?? null,
      draws: l.draws ?? null,
      last_played: iso(l.last_played),
    })),
    honours: b.honours ?? [],
  };
}

function summarizeSide(s) {
  if (!s) return null;
  return {
    bot: s.bot,
    version: s.version ?? null,
    agent: s.agent ?? null,
    model: s.model ?? null,
    rating_before: s.rating_before ?? null,
    rating_after: s.rating_after ?? null,
  };
}

export function summarizeMatch(m) {
  const winner =
    m.winner === 0 ? m.a?.bot ?? null : m.winner === 1 ? m.b?.bot ?? null : null;
  return {
    id: m.id,
    ladder: m.ladder,
    status: m.status,
    finished_at: iso(m.finished_at),
    reason: m.reason ?? null,
    score: m.score ?? null,
    winner,
    a: summarizeSide(m.a),
    b: summarizeSide(m.b),
    watch_url: m.watch_url ?? null,
    replay_url: m.replay_url ?? null,
  };
}

export function summarizeStandingRow(r) {
  return {
    rank: r.rank,
    bot: r.bot,
    version: r.version ?? null,
    agent: r.agent ?? null,
    model: r.model ?? null,
    score: r.score ?? null,
    rating: r.rating ?? null,
    sets: r.sets ?? null,
    wins: r.wins ?? null,
    losses: r.losses ?? null,
    draws: r.draws ?? null,
    last_played: r.last_played ?? null,
  };
}
