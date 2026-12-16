import { describe, expect, it, mock } from 'bun:test';
import { Elysia } from 'elysia';
import {
  EmailAlreadyRegisteredError,
  InvalidCredentialsError,
  UnauthorizedError,
} from '../services/user-services';

const registerUserMock = mock(async (input: { name: string; email: string; password: string }) => {
  if (input.email === 'existing@localhost') {
    throw new EmailAlreadyRegisteredError();
  }
});

const loginUserMock = mock(async (input: { email: string; password: string }) => {
  if (input.email === 'eko@localhost' && input.password === 'rahasia') {
    return '550e8400-e29b-41d4-a716-446655440000';
  }
  throw new InvalidCredentialsError();
});

const getCurrentUserMock = mock(async (token: string) => {
  if (token === '550e8400-e29b-41d4-a716-446655440000') {
    return {
      id: 1,
      name: 'Eko',
      email: 'eko@localhost',
      created_at: new Date('2026-12-16T01:30:00.000Z'),
    };
  }
  throw new UnauthorizedError();
});

const logoutUserMock = mock(async (token: string) => {
  if (token !== '550e8400-e29b-41d4-a716-446655440000') {
    throw new UnauthorizedError();
  }
});

mock.module('../services/user-services', () => ({
  EmailAlreadyRegisteredError,
  InvalidCredentialsError,
  UnauthorizedError,
  registerUser: registerUserMock,
  loginUser: loginUserMock,
  getCurrentUser: getCurrentUserMock,
  logoutUser: logoutUserMock,
}));

const { usersRoute } = await import('./users-route');
const app = new Elysia().use(usersRoute);

describe('POST /api/users', () => {
  it('returns 201 and { data: "OK" } when registration succeeds', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Eko',
          email: 'eko@localhost',
          password: 'rahasia',
        }),
      }),
    );

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ data: 'OK' });
  });

  it('returns 409 and { error: "Email sudah terdaftar" } when email already exists', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Eko',
          email: 'existing@localhost',
          password: 'rahasia',
        }),
      }),
    );

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: 'Email sudah terdaftar' });
  });

  it('returns 400 and { error: "Input tidak valid" } when body is invalid', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: '',
          email: 'invalid-email',
          password: '',
        }),
      }),
    );

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Input tidak valid' });
  });
});

describe('POST /api/users/login', () => {
  it('returns 200 and { data: token } when credentials are valid', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/users/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'eko@localhost',
          password: 'rahasia',
        }),
      }),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: '550e8400-e29b-41d4-a716-446655440000' });
  });

  it('returns 401 and { error: "Email atau password salah" } when credentials are invalid', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/users/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'eko@localhost',
          password: 'salah',
        }),
      }),
    );

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Email atau password salah' });
  });

  it('returns 400 and { error: "Input tidak valid" } when body is invalid', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/users/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'invalid-email',
          password: '',
        }),
      }),
    );

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Input tidak valid' });
  });
});

describe('GET /api/users/current', () => {
  it('returns 200 and user data without password when token is valid', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/users/current', {
        method: 'GET',
        headers: {
          Authorization: 'Bearer 550e8400-e29b-41d4-a716-446655440000',
        },
      }),
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: Record<string, unknown> };
    expect(body).toEqual({
      data: {
        id: 1,
        name: 'Eko',
        email: 'eko@localhost',
        created_at: '2026-12-16T01:30:00.000Z',
      },
    });
    expect(body.data).not.toHaveProperty('password');
  });

  it('returns 401 when Authorization header is missing', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/users/current', {
        method: 'GET',
      }),
    );

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Unauthorized' });
  });

  it('returns 401 when Authorization header is not Bearer format', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/users/current', {
        method: 'GET',
        headers: {
          Authorization: 'Basic abc123',
        },
      }),
    );

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Unauthorized' });
  });

  it('returns 401 when token contains internal whitespace', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/users/logout', {
        method: 'DELETE',
        headers: {
          Authorization: 'Bearer invalid token',
        },
      }),
    );

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Unauthorized' });
  });

  it('returns 401 when token is not found', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/users/current', {
        method: 'GET',
        headers: {
          Authorization: 'Bearer invalid-token',
        },
      }),
    );

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Unauthorized' });
  });
});

describe('DELETE /api/users/logout', () => {
  it('returns 200 and { data: "OK" } when token is valid', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/users/logout', {
        method: 'DELETE',
        headers: {
          Authorization: 'Bearer 550e8400-e29b-41d4-a716-446655440000',
        },
      }),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: 'OK' });
  });

  it('returns 401 when Authorization header is missing', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/users/logout', {
        method: 'DELETE',
      }),
    );

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Unauthorized' });
  });

  it('returns 401 when Authorization header is not Bearer format', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/users/logout', {
        method: 'DELETE',
        headers: {
          Authorization: 'Basic abc123',
        },
      }),
    );

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Unauthorized' });
  });

  it('returns 401 when token contains internal whitespace', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/users/logout', {
        method: 'DELETE',
        headers: {
          Authorization: 'Bearer invalid token',
        },
      }),
    );

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Unauthorized' });
  });

  it('returns 401 when token is not found', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/users/logout', {
        method: 'DELETE',
        headers: {
          Authorization: 'Bearer invalid-token',
        },
      }),
    );

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Unauthorized' });
  });
});
