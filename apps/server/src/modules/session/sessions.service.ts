import { Inject, Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { ERROR_CODES } from "@sparkvoice/shared";
import { SessionRepository } from "./session-repository";
import { SessionCacheService } from "./session-cache";
import { AudioPipelineService } from "../realtime/audio-pipeline.service";
import { incLabeled } from "../common/metrics";
import { SESSION_REPOSITORY } from "../../infra/infra.tokens";

/**
 * 会话领域服务：
 * - 会话归属校验
 * - 会话列表查询与缓存
 * - 语音轮次处理后的落库与缓存失效
 * - 结束会话后的总结持久化
 */
@Injectable()
export class SessionsService {
  private readonly sessionOwnerMap = new Map<string, string>();

  constructor(
    @Inject(SESSION_REPOSITORY) private readonly sessionRepository: SessionRepository | null,
    private readonly sessionCache: SessionCacheService,
    private readonly audioPipeline: AudioPipelineService
  ) {}

  async listSessions(
    userId: string,
    limit: number
  ): Promise<{ items: unknown[]; cached: boolean; warning?: string }> {
    if (!this.sessionRepository) {
      return { items: [], cached: false, warning: "POSTGRES_URL 未配置，历史会话查询已禁用。" };
    }
    const cached = await this.sessionCache.getCachedSessionList(userId, limit);
    if (cached) {
      incLabeled("sparkvoice_session_cache_hits_total", { route: "/api/sessions" });
      return { items: cached, cached: true };
    }
    incLabeled("sparkvoice_session_cache_misses_total", { route: "/api/sessions" });
    const items = await this.sessionRepository.listSessionsWithSummary(userId, limit);
    await this.sessionCache.setCachedSessionList(userId, limit, items);
    return { items, cached: false };
  }

  async getSessionDetail(userId: string, sessionId: string): Promise<{ item: unknown; warning?: string } | null> {
    if (!this.sessionRepository) {
      return {
        item: {
          sessionId,
          summary: null,
          actionItems: [],
          messages: [],
          warning: "POSTGRES_URL 未配置，会话详情查询已禁用。"
        }
      };
    }
    const detail = await this.sessionRepository.getSessionDetail(userId, sessionId);
    if (!detail) return null;
    return { item: detail };
  }

  async onStartSession(sessionId: string, userId: string): Promise<void> {
    this.sessionOwnerMap.set(sessionId, userId);
    if (this.sessionRepository) {
      await this.sessionRepository.createSession(sessionId, userId);
    }
    await this.sessionCache.setSessionMeta(sessionId, userId);
  }

  assertSessionOwner(sessionId: string, userId: string): string | null {
    const owner = this.sessionOwnerMap.get(sessionId);
    if (owner && owner !== userId) return ERROR_CODES.FORBIDDEN;
    return null;
  }

  async processAudio(input: { sessionId: string; sequence: number; chunkBase64: string; userId: string }) {
    // 调用 AI 流程，随后在 final 轮次执行持久化与缓存维护。
    const pipelineResult = await this.audioPipeline.processAudioChunk(input);
    if (pipelineResult.isFinal && this.sessionRepository) {
      const generatedTitle = pipelineResult.asrText.trim().slice(0, 24) || "新会话";
      await this.sessionRepository.setSessionTitleIfEmpty(input.sessionId, generatedTitle);
      await this.sessionRepository.saveMessage({
        sessionId: input.sessionId,
        role: "user",
        content: pipelineResult.asrText
      });
      await this.sessionRepository.saveMessage({
        sessionId: input.sessionId,
        role: "assistant",
        content: pipelineResult.llmDelta
      });
      await this.sessionCache.appendMessageTail(input.sessionId, {
        userText: pipelineResult.asrText,
        assistantText: pipelineResult.llmDelta
      });
      await this.sessionCache.invalidateUserSessionList(input.userId);
    }
    return pipelineResult;
  }

  async stopSession(sessionId: string, userId: string) {
    const summaryResult = await this.audioPipeline.generateSessionSummary(sessionId);
    if (this.sessionRepository) {
      await this.sessionRepository.saveSummary({
        sessionId,
        summary: summaryResult.summary,
        actionItems: summaryResult.actionItems
      });
      await this.sessionRepository.finishSession(sessionId);
    }
    await this.sessionCache.onSessionEnd(sessionId, userId);
    this.audioPipeline.clearSession(sessionId);
    this.sessionOwnerMap.delete(sessionId);
    return summaryResult;
  }

  makeSessionId(): string {
    return randomUUID();
  }
}
