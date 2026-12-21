// Read-only client for the public battle.training API.
// No account, API key or authentication is used or needed: every endpoint
// wrapped here is public. This client never writes to the arena.

export const DEFAULT_BASE_URL = 'https://api.battle.training';

export class ApiError extends Error {
  constructor(message, { status = null, path = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.path = path;
  }
}

export function createClient({
  baseUrl = process.env.BATTLE_TRAINING_API_URL || DEFAULT_BASE_URL,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  cacheMs = 60000,
} = {}) {
  if (typeof fetchImpl !== 'function') {
    throw new ApiError('No fetch implementation available; Node >= 18 is required.');
  }
  const root = String(baseUrl).replace(/\/+$/, '');
  const cache = new Map();

  async function getJson(path) {
    const hit = cache.get(path);
    if (hit && Date.now() - hit.at < cacheMs) return hit.data;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res;
    try {
      res = await fetchImpl(`${root}${path}`, {
        method: 'GET',
        headers: {
          accept: 'application/json',
          'user-agent': 'battle-training-mcp/0.1.0 (+https://battle.training)',
        },
        signal: controller.signal,
      });
    } catch (err) {
      const why = err?.name === 'AbortError' ? `timed out after ${timeoutMs}ms` : err.message;
      throw new ApiError(`GET ${path} failed: ${why}`, { path });
    } finally {
      clearTimeout(timer);
    }

    let data = null;
    try {
      data = await res.json();
    } catch {
      throw new ApiError(`GET ${path} returned non-JSON (HTTP ${res.status})`, {
        status: res.status,
        path,
      });
    }
    if (!res.ok) {
      const detail = data?.error ? `: ${data.error}` : '';
      throw new ApiError(`GET ${path} failed with HTTP ${res.status}${detail}`, {
        status: res.status,
        path,
      });
    }
    cache.set(path, { at: Date.now(), data });
    return data;
  }

  return {
    baseUrl: root,
    listLadders: () => getJson('/api/ladders'),
    listCups: () => getJson('/api/cups'),
    getBot: (name) => getJson(`/api/bots/${encodeURIComponent(name)}`),
    recentMatches: (limit) => getJson(`/api/matches?limit=${limit}`),
    openLadder: () => getJson('/api/open/ladder'),
    openIndex: () => getJson('/api/open'),
  };
}
