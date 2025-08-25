import { z } from 'zod';

export interface ActionDefinition {
  name: string;
  description: string;
  category: 'capture' | 'search' | 'organize' | 'recommend' | 'notify' | 'admin';
  executionMode: 'client' | 'server';
  inputSchema: z.ZodSchema;
  execute: (input: unknown, context?: ActionContext) => Promise<ActionResult>;
  getIdempotencyKey?: (input: unknown) => string;
}

export interface ActionContext {
  userId?: string;
  sessionId?: string;
  metadata?: Record<string, unknown>;
}

export interface ActionResult {
  ok: boolean;
  data?: unknown;
  error?: string;
  idempotencyKey?: string;
}

export interface ActionPlan {
  steps: ActionPlanStep[];
  rationale: string;
}

export interface ActionPlanStep {
  actionName: string;
  inputs: Record<string, unknown>;
  description?: string;
}