import { describe, expect, it, mock } from 'bun:test';
import { Elysia } from 'elysia';
import { EmailAlreadyRegisteredError } from '../services/user-services';

const registerUserMock = mock(async (input: { name: string; email: string; password: string }) => {
  if (input.email === 'existing@localhost') {
    throw new EmailAlreadyRegisteredError();
  }
});

mock.module('../services/user-services', () => ({
  EmailAlreadyRegisteredError,
  registerUser: registerUserMock,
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
