export interface Content {
  id: string;
  tmdbId: string;
  type: 'movie' | 'tv';
  title: string;
  releaseYear: number;
  genres: string[];
  metadata: Record<string, unknown>;
  canonicalImage?: string;
}

export interface WatchRecord {
  id: string;
  userId: string;
  contentId: string;
  seasonId?: string;
  episodeId?: string;
  startedAt: number;
  finishedAt?: number;
  rating?: number;
  likedAspects?: string[];
  dislikedAspects?: string[];
  notes?: string;
  tags?: string[];
  rewatch?: boolean;
  source?: string;
  contextSnapshotId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Event {
  id: string;
  userId: string;
  timestamp: number;
  type: 'search' | 'click' | 'add' | 'edit' | 'view' | 'acceptRecommendation' | 'dismissRecommendation' | 'openCommandPalette' | 'toolInvocation' | 'promptEdit';
  payload: Record<string, unknown>;
  sessionId: string;
}

export interface Prompt {
  id: string;
  name: string;
  version: number;
  parentVersionId?: string;
  status: 'draft' | 'active' | 'deprecated';
  content: string;
  parameters?: Record<string, unknown>;
  tags?: string[];
  owner: string;
  createdAt: number;
  updatedAt: number;
}

export interface Action {
  id: string;
  name: string;
  description: string;
  category: 'capture' | 'search' | 'organize' | 'recommend' | 'notify' | 'admin';
  inputContract: Record<string, unknown>;
  preconditions?: Record<string, unknown>;
  riskLevel?: string;
  visibility?: string;
  executionMode?: 'client' | 'server';
  createdAt: number;
}

export interface ExternalSource {
  id: string;
  contentId: string;
  provider: string;
  externalId: string;
  fetchedAt: number;
  rawPayload: Record<string, unknown>;
}

export interface EntityTypes {
  content: Content;
  watchRecords: WatchRecord;
  events: Event;
  prompts: Prompt;
  actions: Action;
  externalSources: ExternalSource;
}