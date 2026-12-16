import { Elysia, t } from 'elysia';
import {
  EmailAlreadyRegisteredError,
  InvalidCredentialsError,
  UnauthorizedError,
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
} from '../services/user-services';

function extractBearerToken(authorizationHeader?: string): string | null {
  if (!authorizationHeader) {
    return null;
  }

  const match = authorizationHeader.trim().match(/^Bearer\s+(\S+)$/i);
  return match?.[1] ?? null;
}

async function withBearerAuth<T>(
  authorizationHeader: string | undefined,
  set: { status?: number | string },
  action: (token: string) => Promise<T>,
): Promise<{ data: T } | { error: string }> {
  const token = extractBearerToken(authorizationHeader);
  if (!token) {
    set.status = 401;
    return { error: 'Unauthorized' };
  }

  try {
    const data = await action(token);
    set.status = 200;
    return { data };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      set.status = 401;
      return { error: error.message };
    }

    set.status = 500;
    return { error: 'Internal server error' };
  }
}

export const usersRoute = new Elysia({ prefix: '/api/users' })
  .onError(({ code, set }) => {
    if (code === 'VALIDATION') {
      set.status = 400;
      return { error: 'Input tidak valid' };
    }
  })
  .post(
    '/',
    async ({ body, set }) => {
      try {
        await registerUser(body);
        set.status = 201;
        return { data: 'OK' };
      } catch (error) {
        if (error instanceof EmailAlreadyRegisteredError) {
          set.status = 409;
          return { error: error.message };
        }

        set.status = 500;
        return { error: 'Internal server error' };
      }
    },
    {
      body: t.Object({
        name: t.String({ minLength: 1 }),
        email: t.String({ minLength: 3, pattern: '^[^\\s@]+@[^\\s@]+$' }),
        password: t.String({ minLength: 1 }),
      }),
    },
  )
  .post(
    '/login',
    async ({ body, set }) => {
      try {
        const token = await loginUser(body);
        set.status = 200;
        return { data: token };
      } catch (error) {
        if (error instanceof InvalidCredentialsError) {
          set.status = 401;
          return { error: error.message };
        }

        set.status = 500;
        return { error: 'Internal server error' };
      }
    },
    {
      body: t.Object({
        email: t.String({ minLength: 3, pattern: '^[^\\s@]+@[^\\s@]+$' }),
        password: t.String({ minLength: 1 }),
      }),
    },
  )
  .get('/current', ({ headers, set }) =>
    withBearerAuth(headers.authorization, set, (token) => getCurrentUser(token)),
  )
  .delete('/logout', ({ headers, set }) =>
    withBearerAuth(headers.authorization, set, async (token) => {
      await logoutUser(token);
      return 'OK';
    }),
  );
