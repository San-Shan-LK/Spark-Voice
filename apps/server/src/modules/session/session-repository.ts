import { Pool } from "pg";

export interface PersistMessageInput {
  sessionId: string;
  role: "user" | "assistant" | "system";
  content: string;
}

export interface PersistSummaryInput {
  sessionId: string;
  summary: string;
  actionItems: string[];
}

export interface SessionWithSummary {
  sessionId: string;
  userId: string;
  title: string | null;
  startedAt: string;
  endedAt: string | null;
  durationMs: number | null;
  messageCount: number;
  summary: string | null;
  actionItems: string[];
}

export interface SessionMessage {
  role: "user" | "assistant" | "system";
  content: string;
  createdAt: string;
}

export interface SessionDetail {
  sessionId: string;
  userId: string;
  title: string | null;
  startedAt: string;
  endedAt: string | null;
  durationMs: number | null;
  messageCount: number;
  summary: string | null;
  actionItems: string[];
  messages: SessionMessage[];
}

export class SessionRepository {
  constructor(private readonly pool: Pool) {}

  /** 初始化库表与索引（启动时幂等执行）。 */
  async initSchema(): Promise<void> {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS sessions (
        id text PRIMARY KEY,
        user_id text NOT NULL,
        title text,
        status text NOT NULL,
        started_at timestamptz NOT NULL DEFAULT now(),
        ended_at timestamptz,
        duration_ms integer,
        message_count integer NOT NULL DEFAULT 0
      );
      ALTER TABLE sessions ADD COLUMN IF NOT EXISTS title text;
      ALTER TABLE sessions ADD COLUMN IF NOT EXISTS duration_ms integer;
      ALTER TABLE sessions ADD COLUMN IF NOT EXISTS message_count integer NOT NULL DEFAULT 0;

      CREATE TABLE IF NOT EXISTS messages (
        id bigserial PRIMARY KEY,
        session_id text NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
        role text NOT NULL,
        content text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS summaries (
        session_id text PRIMARY KEY REFERENCES sessions(id) ON DELETE CASCADE,
        summary text NOT NULL,
        action_items jsonb NOT NULL DEFAULT '[]'::jsonb,
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE INDEX IF NOT EXISTS idx_messages_session_created
        ON messages(session_id, created_at DESC);
    `);
  }

  async createSession(sessionId: string, userId: string): Promise<void> {
    await this.pool.query(
      `INSERT INTO sessions (id, user_id, title, status, started_at, message_count)
       VALUES ($1, $2, $3, 'active', now(), 0)
       ON CONFLICT (id) DO NOTHING`,
      [sessionId, userId, "新会话"]
    );
  }

  async finishSession(sessionId: string): Promise<void> {
    await this.pool.query(
      `UPDATE sessions
       SET status = 'ended',
           ended_at = now(),
           duration_ms = GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (now() - started_at)) * 1000)::int)
       WHERE id = $1`,
      [sessionId]
    );
  }

  async setSessionTitleIfEmpty(sessionId: string, title: string): Promise<void> {
    await this.pool.query(
      `UPDATE sessions
       SET title = $2
       WHERE id = $1 AND (title IS NULL OR title = '' OR title = '新会话')`,
      [sessionId, title]
    );
  }

  async saveMessage(input: PersistMessageInput): Promise<void> {
    await this.pool.query(
      `INSERT INTO messages (session_id, role, content)
       VALUES ($1, $2, $3)`,
      [input.sessionId, input.role, input.content]
    );
    await this.pool.query(
      `UPDATE sessions
       SET message_count = message_count + 1
       WHERE id = $1`,
      [input.sessionId]
    );
  }

  async saveSummary(input: PersistSummaryInput): Promise<void> {
    await this.pool.query(
      `INSERT INTO summaries (session_id, summary, action_items, updated_at)
       VALUES ($1, $2, $3::jsonb, now())
       ON CONFLICT (session_id)
       DO UPDATE SET summary = EXCLUDED.summary,
                     action_items = EXCLUDED.action_items,
                     updated_at = now()`,
      [input.sessionId, input.summary, JSON.stringify(input.actionItems)]
    );
  }

  async listSessionsWithSummary(userId: string, limit: number): Promise<SessionWithSummary[]> {
    // limit 做边界保护，避免异常请求拖垮数据库。
    const safeLimit = Math.max(1, Math.min(limit, 100));
    const { rows } = await this.pool.query(
      `SELECT
          s.id AS "sessionId",
          s.user_id AS "userId",
          s.title AS "title",
          s.started_at AS "startedAt",
          s.ended_at AS "endedAt",
          s.duration_ms AS "durationMs",
          s.message_count AS "messageCount",
          sm.summary AS "summary",
          COALESCE(sm.action_items, '[]'::jsonb) AS "actionItems"
        FROM sessions s
        LEFT JOIN summaries sm ON sm.session_id = s.id
        WHERE s.user_id = $1
        ORDER BY s.started_at DESC
        LIMIT $2`,
      [userId, safeLimit]
    );
    return rows as SessionWithSummary[];
  }

  async getSessionDetail(userId: string, sessionId: string): Promise<SessionDetail | null> {
    const sessionResult = await this.pool.query(
      `SELECT
          s.id AS "sessionId",
          s.user_id AS "userId",
          s.title AS "title",
          s.started_at AS "startedAt",
          s.ended_at AS "endedAt",
          s.duration_ms AS "durationMs",
          s.message_count AS "messageCount",
          sm.summary AS "summary",
          COALESCE(sm.action_items, '[]'::jsonb) AS "actionItems"
        FROM sessions s
        LEFT JOIN summaries sm ON sm.session_id = s.id
        WHERE s.user_id = $1 AND s.id = $2
        LIMIT 1`,
      [userId, sessionId]
    );
    const session = (sessionResult.rows[0] as Omit<SessionDetail, "messages"> | undefined) ?? null;
    if (!session) return null;

    const messagesResult = await this.pool.query(
      `SELECT role, content, created_at AS "createdAt"
       FROM messages
       WHERE session_id = $1
       ORDER BY created_at ASC`,
      [sessionId]
    );

    return {
      ...session,
      messages: messagesResult.rows as SessionMessage[]
    };
  }
}
