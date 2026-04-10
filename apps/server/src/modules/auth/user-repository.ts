import { Pool } from "pg";
import { randomUUID } from "node:crypto";

export interface AuthUserRecord {
  id: string;
  email: string;
  passwordHash: string;
  nickname: string;
  avatarUrl: string;
  createdAt: string;
}

export interface UserRepository {
  initSchema(): Promise<void>;
  createUser(input: {
    email: string;
    passwordHash: string;
    nickname: string;
    avatarUrl: string;
  }): Promise<AuthUserRecord>;
  getUserByEmail(email: string): Promise<AuthUserRecord | null>;
  getUserById(id: string): Promise<AuthUserRecord | null>;
}

export class PgUserRepository implements UserRepository {
  constructor(private readonly pool: Pool) {}

  async initSchema(): Promise<void> {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id text PRIMARY KEY,
        email text NOT NULL UNIQUE,
        password_hash text NOT NULL,
        nickname text NOT NULL DEFAULT '',
        avatar_url text NOT NULL DEFAULT '',
        created_at timestamptz NOT NULL DEFAULT now()
      );
      ALTER TABLE users ADD COLUMN IF NOT EXISTS nickname text NOT NULL DEFAULT '';
      ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url text NOT NULL DEFAULT '';
    `);
  }

  async createUser(input: {
    email: string;
    passwordHash: string;
    nickname: string;
    avatarUrl: string;
  }): Promise<AuthUserRecord> {
    const id = randomUUID();
    const { rows } = await this.pool.query(
      `INSERT INTO users (id, email, password_hash, nickname, avatar_url, created_at)
       VALUES ($1, $2, $3, $4, $5, now())
       RETURNING id, email, password_hash AS "passwordHash", nickname, avatar_url AS "avatarUrl", created_at AS "createdAt"`,
      [id, input.email, input.passwordHash, input.nickname, input.avatarUrl]
    );
    return rows[0] as AuthUserRecord;
  }

  async getUserByEmail(email: string): Promise<AuthUserRecord | null> {
    const { rows } = await this.pool.query(
      `SELECT id, email, password_hash AS "passwordHash", nickname, avatar_url AS "avatarUrl", created_at AS "createdAt"
       FROM users
       WHERE email = $1
       LIMIT 1`,
      [email]
    );
    return (rows[0] as AuthUserRecord | undefined) ?? null;
  }

  async getUserById(id: string): Promise<AuthUserRecord | null> {
    const { rows } = await this.pool.query(
      `SELECT id, email, password_hash AS "passwordHash", nickname, avatar_url AS "avatarUrl", created_at AS "createdAt"
       FROM users
       WHERE id = $1
       LIMIT 1`,
      [id]
    );
    return (rows[0] as AuthUserRecord | undefined) ?? null;
  }
}

export class InMemoryUserRepository implements UserRepository {
  private readonly usersByEmail = new Map<string, AuthUserRecord>();
  private readonly usersById = new Map<string, AuthUserRecord>();

  async initSchema(): Promise<void> {
    return;
  }

  async createUser(input: {
    email: string;
    passwordHash: string;
    nickname: string;
    avatarUrl: string;
  }): Promise<AuthUserRecord> {
    const id = randomUUID();
    const user: AuthUserRecord = {
      id,
      email: input.email,
      passwordHash: input.passwordHash,
      nickname: input.nickname,
      avatarUrl: input.avatarUrl,
      createdAt: new Date().toISOString()
    };
    this.usersByEmail.set(user.email, user);
    this.usersById.set(user.id, user);
    return user;
  }

  async getUserByEmail(email: string): Promise<AuthUserRecord | null> {
    return this.usersByEmail.get(email) ?? null;
  }

  async getUserById(id: string): Promise<AuthUserRecord | null> {
    return this.usersById.get(id) ?? null;
  }
}
