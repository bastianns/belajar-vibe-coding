import { describe, expect, it, mock } from 'bun:test';
import { Elysia } from 'elysia';
import { EmailAlreadyRegisteredError, InvalidCredentialsError } from '../services/user-services';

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

mock.module('../services/user-services', () => ({
  EmailAlreadyRegisteredError,
  InvalidCredentialsError,
  registerUser: registerUserMock,
  loginUser: loginUserMock,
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
