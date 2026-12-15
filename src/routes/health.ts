import { Elysia } from 'elysia';
import { sql } from 'drizzle-orm';
import { db } from '../db';

export const healthRoute = new Elysia({ prefix: '/health' }).get('/', async () => {
  let database: 'connected' | 'disconnected' = 'disconnected';

  try {
    await db.execute(sql`SELECT 1`);
    database = 'connected';
  } catch {
    database = 'disconnected';
  }

  return {
    status: 'ok',
    database,
    timestamp: new Date().toISOString(),
  };
});
