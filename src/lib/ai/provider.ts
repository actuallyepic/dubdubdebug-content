// Vercel AI Gateway configuration
// The AI Gateway API key is automatically picked up from process.env.AI_GATEWAY_API_KEY

// Default model for the application
export const DEFAULT_MODEL = 'openai/gpt-5-mini';

// Available models through Vercel AI Gateway
export const MODELS = {
  GPT_5_MINI: 'openai/gpt-5-mini',
  CLAUDE_4_SONNET: 'anthropic/claude-4-sonnet',
} as const;

export type ModelId = typeof MODELS[keyof typeof MODELS];