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

  const match = authorizationHeader.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();
  return token ? token : null;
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
  .get('/current', async ({ headers, set }) => {
    const token = extractBearerToken(headers.authorization);
    if (!token) {
      set.status = 401;
      return { error: 'Unauthorized' };
    }

    try {
      const user = await getCurrentUser(token);
      set.status = 200;
      return { data: user };
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        set.status = 401;
        return { error: error.message };
      }

      set.status = 500;
      return { error: 'Internal server error' };
    }
  })
  .delete('/logout', async ({ headers, set }) => {
    const token = extractBearerToken(headers.authorization);
    if (!token) {
      set.status = 401;
      return { error: 'Unauthorized' };
    }

    try {
      await logoutUser(token);
      set.status = 200;
      return { data: 'OK' };
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        set.status = 401;
        return { error: error.message };
      }

      set.status = 500;
      return { error: 'Internal server error' };
    }
  });
