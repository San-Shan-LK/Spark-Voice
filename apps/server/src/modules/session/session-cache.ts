import { createClient, type RedisClientType } from "redis";
import type { SessionWithSummary } from "./session-repository";

const LIST_CACHE_TTL_SEC = 30;
const SESSION_META_TTL_SEC = 86_400;
const TAIL_MAX = 20;

/**
 * Redis 会话热数据：元信息、最近消息摘要、用户会话列表短缓存。
 * 未配置 REDIS_URL 时所有方法为空操作，不影响主链路。
 */
export class SessionCacheService {
  private client: RedisClientType | undefined;
  private connected = false;

  constructor(redisUrl: string | undefined) {
    if (redisUrl) {
      this.client = createClient({ url: redisUrl });
      this.client.on("error", () => {
        this.connected = false;
      });
    }
  }

  async connect(): Promise<void> {
    if (!this.client) return;
    await this.client.connect();
    this.connected = true;
  }

  private prefixMeta(sessionId: string): string {
    return `sv:session:${sessionId}:meta`;
  }

  private prefixTail(sessionId: string): string {
    return `sv:session:${sessionId}:tail`;
  }

  private userListKey(userId: string, limit: number): string {
    return `sv:user:${userId}:sessions:l${limit}`;
  }

  async setSessionMeta(sessionId: string, userId: string): Promise<void> {
    if (!this.client || !this.connected) return;
    const payload = JSON.stringify({ sessionId, userId, updatedAt: new Date().toISOString() });
    await this.client.set(this.prefixMeta(sessionId), payload, { EX: SESSION_META_TTL_SEC });
  }

  /** 在 final 轮次持久化后追加一条“摘要行”，便于排障与后续就近读取 */
  async appendMessageTail(
    sessionId: string,
    pair: { userText: string; assistantText: string }
  ): Promise<void> {
    if (!this.client || !this.connected) return;
    const line = JSON.stringify({
      t: Date.now(),
      u: pair.userText.slice(0, 500),
      a: pair.assistantText.slice(0, 500)
    });
    const key = this.prefixTail(sessionId);
    await this.client.rPush(key, line);
    await this.client.lTrim(key, -TAIL_MAX, -1);
    await this.client.expire(key, SESSION_META_TTL_SEC);
  }

  async invalidateUserSessionList(userId: string): Promise<void> {
    if (!this.client || !this.connected) return;
    const pattern = `sv:user:${userId}:sessions:*`;
    const keys = await this.client.keys(pattern);
    if (keys.length) await this.client.del(keys);
  }

  async getCachedSessionList(userId: string, limit: number): Promise<SessionWithSummary[] | null> {
    if (!this.client || !this.connected) return null;
    const raw = await this.client.get(this.userListKey(userId, limit));
    if (!raw) return null;
    try {
      return JSON.parse(raw) as SessionWithSummary[];
    } catch {
      return null;
    }
  }

  async setCachedSessionList(userId: string, limit: number, items: SessionWithSummary[]): Promise<void> {
    if (!this.client || !this.connected) return;
    await this.client.set(this.userListKey(userId, limit), JSON.stringify(items), {
      EX: LIST_CACHE_TTL_SEC
    });
  }

  async onSessionEnd(sessionId: string, userId: string): Promise<void> {
    if (!this.client || !this.connected) return;
    await this.client.del([this.prefixMeta(sessionId), this.prefixTail(sessionId)]);
    await this.invalidateUserSessionList(userId);
  }
}
