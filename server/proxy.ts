import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import cors from 'cors';

// ─── Types ────────────────────────────────────────────────────────────────────

interface CacheEntry {
  data: unknown;
  fetchedAt: number;
}

interface NyfiQueryParams {
  startDate?: string;
  endDate?: string;
  indexNames?: string | string[];
}

// ─── Cache ────────────────────────────────────────────────────────────────────

const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 1 week — NYFI publishes once/week
const cache = new Map<string, CacheEntry>();

function buildCacheKey(params: NyfiQueryParams): string {
  const names = Array.isArray(params.indexNames)
    ? [...params.indexNames].sort().join(',')
    : (params.indexNames ?? '');
  return `nyfi:${names}:${params.startDate ?? ''}:${params.endDate ?? ''}`;
}

function isCacheValid(entry: CacheEntry): boolean {
  return Date.now() - entry.fetchedAt < CACHE_TTL_MS;
}

// ─── Handler (portable — no Express types in the core logic) ─────────────────

/**
 * Core handler logic. Separated from Express so it can be dropped into a
 * Vercel/Netlify serverless function with only a thin adapter around it.
 */
export async function handleNyfiRequest(params: NyfiQueryParams): Promise<unknown> {
  const apiKey = process.env.NYFI_API_KEY;
  if (!apiKey) {
    throw new Error('NYFI_API_KEY is not set in the environment');
  }

  const cacheKey = buildCacheKey(params);
  const cached = cache.get(cacheKey);

  if (cached && isCacheValid(cached)) {
    console.log(`[nyfi] cache hit — ${cacheKey}`);
    return cached.data;
  }

  // Build upstream URL
  const upstream = new URL('https://dataapi.nyshex.com/index/v1/list');
  if (params.startDate) upstream.searchParams.set('startDate', params.startDate);
  if (params.endDate) upstream.searchParams.set('endDate', params.endDate);

  const names = Array.isArray(params.indexNames)
    ? params.indexNames
    : params.indexNames
      ? [params.indexNames]
      : [];

  names.forEach((name) => upstream.searchParams.append('indexNames', name));

  console.log(`[nyfi] fetching upstream — ${upstream.toString()}`);

  const res = await fetch(upstream.toString(), {
    headers: { Authorization: `ApiKey ${apiKey}` },
  });

  if (!res.ok) {
    throw new Error(`NYFI API error: ${res.status} ${res.statusText}`);
  }

  const data: unknown = await res.json();

  cache.set(cacheKey, { data, fetchedAt: Date.now() });
  console.log(`[nyfi] cached — ${cacheKey}`);

  return data;
}

// ─── Express Server ───────────────────────────────────────────────────────────

const app = express();

app.use(
  cors({
    origin: ['http://localhost:3000', 'http://localhost:5173'],
  }),
);

app.get('/api/nyfi', async (req: Request, res: Response) => {
  try {
    const params: NyfiQueryParams = {
      startDate: req.query.startDate as string | undefined,
      endDate: req.query.endDate as string | undefined,
      indexNames: req.query.indexNames as string | string[] | undefined,
    };

    const data = await handleNyfiRequest(params);
    res.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[nyfi] error: ${message}`);
    res.status(502).json({ error: message });
  }
});

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`[nyfi proxy] listening on http://localhost:${PORT}`);
});
