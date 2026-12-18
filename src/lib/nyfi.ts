// ─── NYFI Data Types ─────────────────────────────────────────────────────────

export interface NyfiValue {
  type?: string;        // e.g. "40GP/HC"
  value: number;        // Rate in USD
  message: string | null;
}

export interface NyfiSubIndex {
  index: string;        // e.g. "Far East to USWC"
  abbreviation: string; // e.g. "FEUSWC"
  values: NyfiValue[];
}

export interface NyfiIndex {
  index: string;        // e.g. "TRANS-PACIFIC EASTBOUND"
  abbreviation: string; // e.g. "TPEB"
  values: NyfiValue[];
  subIndices: NyfiSubIndex[];
}

export interface NyfiTimeframe {
  timeframe: string;    // ISO week format: "YYYY-WW" e.g. "2024-21"
  publishDate: string;  // "YYYY-MM-DD"
  indices: NyfiIndex[];
}

export interface NyfiResponse {
  timeframes: NyfiTimeframe[];
}

// ─── Client ──────────────────────────────────────────────────────────────────

export interface NyfiFetchParams {
  startDate?: string;   // ISO 8601
  endDate?: string;     // ISO 8601
  indexNames?: string[];
}

export class NyfiApiError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'NyfiApiError';
  }
}

/**
 * Fetches NYFI indices from the local proxy server.
 * Never calls the NYFI API directly — the API key stays server-side.
 */
export async function fetchNyfiIndices(
  params: NyfiFetchParams = {},
): Promise<NyfiResponse> {
  const query = new URLSearchParams();

  if (params.startDate) query.set('startDate', params.startDate);
  if (params.endDate) query.set('endDate', params.endDate);
  if (params.indexNames?.length) {
    params.indexNames.forEach((name) => query.append('indexNames', name));
  }

  const url = `/api/nyfi${query.toString() ? `?${query.toString()}` : ''}`;

  let response: Response;
  try {
    response = await fetch(url);
  } catch (err) {
    throw new NyfiApiError(
      `Network error reaching NYFI proxy: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  if (!response.ok) {
    throw new NyfiApiError(
      `NYFI proxy returned ${response.status}: ${response.statusText}`,
      response.status,
    );
  }

  const data: unknown = await response.json();
  return data as NyfiResponse;
}
