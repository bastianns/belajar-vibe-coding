import { eq } from 'drizzle-orm';
import { db } from '../db';
import { users } from '../db/schema';

export class EmailAlreadyRegisteredError extends Error {
  constructor() {
    super('Email sudah terdaftar');
    this.name = 'EmailAlreadyRegisteredError';
  }
}

export interface RegisterUserInput {
  name: string;
  email: string;
  password: string;
}

function isDuplicateEntryError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const err = error as { code?: string; errno?: number; cause?: { code?: string; errno?: number } };
  return (
    err.code === 'ER_DUP_ENTRY' ||
    err.errno === 1062 ||
    err.cause?.code === 'ER_DUP_ENTRY' ||
    err.cause?.errno === 1062
  );
}

export async function registerUser(input: RegisterUserInput): Promise<void> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();

  const existingUsers = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existingUsers.length > 0) {
    throw new EmailAlreadyRegisteredError();
  }

  const hashedPassword = await Bun.password.hash(input.password, {
    algorithm: 'bcrypt',
    cost: 10,
  });

  try {
    await db.insert(users).values({
      name,
      email,
      password: hashedPassword,
    });
  } catch (error) {
    if (isDuplicateEntryError(error)) {
      throw new EmailAlreadyRegisteredError();
    }
    throw error;
  }
}
