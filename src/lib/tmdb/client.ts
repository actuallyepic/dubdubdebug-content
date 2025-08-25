// TMDB client wrapper (server-side)
// Note: Do not expose API key to the client; this module is intended for server use.

const TMDB_BASE = 'https://api.themoviedb.org/3';

type TmdbSearchResult = {
  id: number;
  media_type?: 'movie' | 'tv' | 'person';
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  genre_ids?: number[];
  overview?: string;
  poster_path?: string | null;
  vote_average?: number;
  popularity?: number;
};

export type IdentifyCandidate = {
  tmdbId: string;
  title: string;
  type: 'movie' | 'tv';
  releaseYear?: number;
  posterUrl?: string;
  confidence: number; // 0..1 normalized
};

function getApiKey(): string {
  const key = process.env.TMDB_API_KEY;
  if (!key) {
    throw new Error('Missing TMDB_API_KEY');
  }
  return key;
}

async function tmdbFetch<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const apiKey = getApiKey();
  const url = new URL(`${TMDB_BASE}${path}`);
  url.searchParams.set('api_key', apiKey);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url.toString(), { next: { revalidate: 60 } });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`TMDB error ${res.status}: ${text}`);
  }
  return res.json() as Promise<T>;
}

export function imageUrl(path: string | null | undefined, size: 'w154' | 'w342' | 'w500' | 'original' = 'w342'): string | undefined {
  if (!path) return undefined;
  return `https://image.tmdb.org/t/p/${size}${path}`;
}

export async function searchMulti(query: string, type?: 'movie' | 'tv'): Promise<IdentifyCandidate[]> {
  // Use different endpoints for better results when type is provided
  if (type === 'movie') {
    const data = await tmdbFetch<{ results: TmdbSearchResult[] }>(`/search/movie`, { query });
    return normalizeResults(data.results, 'movie');
  }
  if (type === 'tv') {
    const data = await tmdbFetch<{ results: TmdbSearchResult[] }>(`/search/tv`, { query });
    return normalizeResults(data.results, 'tv');
  }
  const data = await tmdbFetch<{ results: TmdbSearchResult[] }>(`/search/multi`, { query });
  return normalizeResults(data.results);
}

function normalizeResults(results: TmdbSearchResult[], forcedType?: 'movie' | 'tv'): IdentifyCandidate[] {
  const mapped = results
    .filter((r) => (forcedType ? true : r.media_type === 'movie' || r.media_type === 'tv'))
    .map<IdentifyCandidate>((r) => {
      const type = (forcedType ?? (r.media_type as 'movie' | 'tv')) || 'movie';
      const title = r.title || r.name || 'Untitled';
      const date = r.release_date || r.first_air_date;
      const year = date ? Number.parseInt(date.slice(0, 4) || '') : undefined;
      const popularity = r.popularity ?? 0;
      const vote = r.vote_average ?? 0;
      // Simple heuristic for confidence: normalize pop + vote
      const confidence = Math.max(0, Math.min(1, (popularity / 100 + vote / 10) / 2));
      return {
        tmdbId: String(r.id),
        title,
        type,
        releaseYear: Number.isFinite(year) ? year : undefined,
        posterUrl: imageUrl(r.poster_path),
        confidence,
      };
    });

  // Deduplicate by tmdbId keeping highest confidence
  const byId = new Map<string, IdentifyCandidate>();
  for (const c of mapped) {
    const existing = byId.get(c.tmdbId);
    if (!existing || c.confidence > existing.confidence) byId.set(c.tmdbId, c);
  }
  return Array.from(byId.values()).slice(0, 10);
}

