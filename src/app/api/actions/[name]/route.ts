import { NextRequest } from 'next/server';
import { adminDb } from '@/lib/instant/admin';

export const maxDuration = 20;

export async function POST(req: NextRequest, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const input = await req.json().catch(() => ({}));

  try {
    switch (name) {
      case 'upsertContentFromTmdb': {
        // Minimal placeholder: ensure a content row exists for a given tmdbId
        const { tmdbId, title, type, releaseYear, canonicalImage, genres, metadata } = input as Record<string, unknown>;
        if (!tmdbId || !title || !type) {
          return new Response('Missing required fields', { status: 400 });
        }
        // Try a naive upsert by deterministic id from tmdbId
        const contentId = `tmdb-${String(tmdbId)}`;
        await adminDb.transact(
          adminDb.tx.content[contentId].update({
            tmdbId: String(tmdbId),
            title: String(title),
            type: String(type),
            releaseYear: releaseYear as number | undefined,
            canonicalImage: canonicalImage as string | undefined,
            genres: (genres as string[]) ?? [],
            metadata: metadata ?? {},
          })
        );
        return Response.json({ id: contentId, tmdbId: String(tmdbId) });
      }
      default:
        return new Response('Unknown action', { status: 404 });
    }
  } catch (e) {
    return new Response((e as Error).message, { status: 500 });
  }
}
