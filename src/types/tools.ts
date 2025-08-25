import { z } from 'zod';

export const identifyContentSchema = z.object({
  description: z.string(),
  type: z.enum(['movie', 'tv']).optional(),
});

export const askFollowUpSchema = z.object({
  question: z.string(),
  controlType: z.enum(['text', 'select', 'multiselect', 'chips', 'date', 'slider', 'stars', 'stepper']),
  options: z.array(z.string()).optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  step: z.number().optional(),
});

export const saveWatchRecordSchema = z.object({
  contentId: z.string(),
  userId: z.string(),
  seasonId: z.string().optional(),
  episodeId: z.string().optional(),
  startedAt: z.number(),
  finishedAt: z.number().optional(),
  rating: z.number().min(0).max(10).optional(),
  likedAspects: z.array(z.string()).optional(),
  dislikedAspects: z.array(z.string()).optional(),
  notes: z.string().optional(),
  tags: z.array(z.string()).optional(),
  rewatch: z.boolean().optional(),
  source: z.string().optional(),
});

export const searchLibrarySchema = z.object({
  query: z.string(),
  filters: z.object({
    type: z.enum(['movie', 'tv']).optional(),
    genre: z.string().optional(),
    year: z.number().optional(),
    rating: z.object({
      $gte: z.number().optional(),
      $lte: z.number().optional(),
    }).optional(),
  }).optional(),
});

export const logEventSchema = z.object({
  type: z.enum(['search', 'click', 'add', 'edit', 'view', 'acceptRecommendation', 'dismissRecommendation', 'openCommandPalette', 'toolInvocation', 'promptEdit']),
  payload: z.record(z.unknown()),
});

export type IdentifyContentInput = z.infer<typeof identifyContentSchema>;
export type AskFollowUpInput = z.infer<typeof askFollowUpSchema>;
export type SaveWatchRecordInput = z.infer<typeof saveWatchRecordSchema>;
export type SearchLibraryInput = z.infer<typeof searchLibrarySchema>;
export type LogEventInput = z.infer<typeof logEventSchema>;