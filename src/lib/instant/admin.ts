import { init, id } from '@instantdb/admin';
import type { AppSchema } from './schema';

if (!process.env.INSTANT_ADMIN_TOKEN) {
  throw new Error('INSTANT_ADMIN_TOKEN is not set');
}

const APP_ID = process.env.NEXT_PUBLIC_INSTANT_APP_ID!;
const ADMIN_TOKEN = process.env.INSTANT_ADMIN_TOKEN;

export const adminDb = init<AppSchema>({
  appId: APP_ID,
  adminToken: ADMIN_TOKEN,
});

export { id };