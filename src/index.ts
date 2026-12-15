import { Elysia } from 'elysia';
import { healthRoute } from './routes/health';

const port = Number(process.env.PORT ?? 3000);

const app = new Elysia()
  .get('/', () => ({ message: 'API is running' }))
  .use(healthRoute)
  .listen(port);

console.log(`Server running at http://${app.server?.hostname}:${app.server?.port}`);

export type App = typeof app;
