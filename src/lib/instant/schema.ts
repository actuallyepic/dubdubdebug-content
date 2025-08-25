
import { i } from '@instantdb/react';

const _schema = i.schema({
  entities: {
    $users: i.entity({
      email: i.string().unique().indexed().optional(),
    }),
    content: i.entity({
      tmdbId: i.string().indexed(),
      type: i.string().indexed(),
      title: i.string().indexed(),
      releaseYear: i.number().indexed(),
      genres: i.json<string[]>(),
      metadata: i.json(),
      canonicalImage: i.string().optional(),
    }),
    watchRecords: i.entity({
      userId: i.string().indexed(),
      contentId: i.string().indexed(),
      seasonId: i.string().optional(),
      episodeId: i.string().optional(),
      startedAt: i.number().indexed(),
      finishedAt: i.number().indexed().optional(),
      rating: i.number().indexed().optional(),
      likedAspects: i.json<string[]>().optional(),
      dislikedAspects: i.json<string[]>().optional(),
      notes: i.string().optional(),
      tags: i.json<string[]>().optional(),
      rewatch: i.boolean().indexed().optional(),
      source: i.string().optional(),
      contextSnapshotId: i.string().optional(),
      createdAt: i.number().indexed(),
      updatedAt: i.number().indexed(),
    }),
    events: i.entity({
      userId: i.string().indexed(),
      timestamp: i.number().indexed(),
      type: i.string().indexed(),
      payload: i.json(),
      sessionId: i.string().indexed(),
    }),
    prompts: i.entity({
      name: i.string().indexed().unique(),
      version: i.number().indexed(),
      parentVersionId: i.string().optional(),
      status: i.string().indexed(),
      content: i.string(),
      parameters: i.json().optional(),
      tags: i.json<string[]>().optional(),
      owner: i.string(),
      createdAt: i.number().indexed(),
      updatedAt: i.number().indexed(),
    }),
    actions: i.entity({
      name: i.string().indexed().unique(),
      description: i.string(),
      category: i.string().indexed(),
      inputContract: i.json(),
      preconditions: i.json().optional(),
      riskLevel: i.string().optional(),
      visibility: i.string().optional(),
      executionMode: i.string().optional(),
      createdAt: i.number().indexed(),
    }),
    externalSources: i.entity({
      contentId: i.string().indexed(),
      provider: i.string().indexed(),
      externalId: i.string().indexed(),
      fetchedAt: i.number().indexed(),
      rawPayload: i.json(),
    }),
  },
  links: {
    watchRecordContent: {
      forward: { on: 'watchRecords', has: 'one', label: 'content' },
      reverse: { on: 'content', has: 'many', label: 'watchRecords' },
    },
    externalSourceContent: {
      forward: { on: 'externalSources', has: 'one', label: 'content' },
      reverse: { on: 'content', has: 'many', label: 'externalSources' },
    },
  },
});

// This helps Typescript display better intellisense
type AppSchema = typeof _schema;
const schema: AppSchema = _schema;

export type { AppSchema };
export default schema;