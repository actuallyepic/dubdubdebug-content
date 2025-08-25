// Action Router core (skeleton). Will be extended to resolve and execute actions
// from frontend and backend registries with validation and idempotency.

export type ActionExecute<TInput, TOutput> = (input: TInput) => Promise<TOutput>;

export type ActionEntry<TInput = unknown, TOutput = unknown> = {
  name: string;
  description?: string;
  execute: ActionExecute<TInput, TOutput>;
};

export class ActionRegistry {
  private map = new Map<string, ActionEntry>();

  register(entry: ActionEntry) {
    this.map.set(entry.name, entry);
  }

  get(name: string) {
    return this.map.get(name);
  }

  list() {
    return Array.from(this.map.values());
  }
}

export const frontendRegistry = new ActionRegistry();
export const backendRegistry = new ActionRegistry();

export async function executeAction<T = unknown>(name: string, input: unknown): Promise<T> {
  const entry = backendRegistry.get(name) ?? frontendRegistry.get(name);
  if (!entry) throw new Error(`Unknown action: ${name}`);
  return entry.execute(input as never) as Promise<T>;
}

