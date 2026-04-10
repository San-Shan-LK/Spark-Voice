import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway
} from "@nestjs/websockets";
import { ERROR_CODES, WS_EVENTS } from "@sparkvoice/shared";
import type { Socket } from "socket.io";
import { JwtAuthService } from "../auth/jwt-auth";
import { RateLimiterService } from "../../infra/rate-limiter.service";
import { SessionsService } from "../session/sessions.service";
import { incLabeled } from "../common/metrics";
import { log } from "../common/logger";

/**
 * 实时 WebSocket 网关：
 * - 连接时鉴权
 * - 每条消息限流
 * - 将消息路由到会话服务并回推事件给前端
 */
@WebSocketGateway({
  path: "/ws",
  cors: { origin: "*" },
  transports: ["websocket"]
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly clientUserMap = new Map<string, string>();

  constructor(
    private readonly jwt: JwtAuthService,
    private readonly rateLimiter: RateLimiterService,
    private readonly sessions: SessionsService
  ) {}

  handleConnection(client: Socket): void {
    const token = typeof client.handshake.query.token === "string" ? client.handshake.query.token : null;
    const user = token ? this.jwt.verifyToken(token) : null;
    if (!user) {
      incLabeled("sparkvoice_auth_failures_total", { channel: "ws", reason: "token" });
      client.emit(WS_EVENTS.SERVER_ERROR, {
        code: ERROR_CODES.UNAUTHORIZED,
        message: "WebSocket 鉴权失败，请先获取 token。"
      });
      client.disconnect(true);
      return;
    }
    this.clientUserMap.set(client.id, user.userId);
    log("info", "ws_connected", { clientId: client.id, userId: user.userId });
  }

  handleDisconnect(client: Socket): void {
    const userId = this.clientUserMap.get(client.id);
    this.clientUserMap.delete(client.id);
    log("info", "ws_closed", { clientId: client.id, userId });
  }

  @SubscribeMessage(WS_EVENTS.CLIENT_START_SESSION)
  async handleStart(@ConnectedSocket() client: Socket, @MessageBody() payload: { sessionId?: string }) {
    const userId = this.clientUserMap.get(client.id);
    if (!userId) return;
    const rate = await this.rateLimiter.hit(`ws:${userId}`);
    if (!rate.allowed) {
      incLabeled("sparkvoice_rate_limited_total", { channel: "ws" });
      client.emit(WS_EVENTS.SERVER_ERROR, {
        code: ERROR_CODES.RATE_LIMITED,
        message: `请求过快，请 ${rate.retryAfterMs}ms 后重试。`
      });
      return;
    }
    const sessionId = payload?.sessionId ?? this.sessions.makeSessionId();
    await this.sessions.onStartSession(sessionId, userId);
    incLabeled("sparkvoice_ws_messages_total", { event: WS_EVENTS.CLIENT_START_SESSION });
    client.emit(WS_EVENTS.SERVER_ASR_PARTIAL, {
      sessionId,
      text: "会话已建立，开始发送音频分片或文本消息。",
      isFinal: false
    });
  }

  @SubscribeMessage(WS_EVENTS.CLIENT_AUDIO_CHUNK)
  async handleAudio(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { sessionId?: string; sequence?: number; chunkBase64?: string }
  ) {
    // 音频分片核心路径：校验 -> 处理 -> 回推 ASR/LLM/TTS 事件。
    const userId = this.clientUserMap.get(client.id);
    if (!userId) return;
    const rate = await this.rateLimiter.hit(`ws:${userId}`);
    if (!rate.allowed) {
      incLabeled("sparkvoice_rate_limited_total", { channel: "ws" });
      client.emit(WS_EVENTS.SERVER_ERROR, {
        code: ERROR_CODES.RATE_LIMITED,
        message: `请求过快，请 ${rate.retryAfterMs}ms 后重试。`
      });
      return;
    }
    const sessionId = payload?.sessionId ?? "unknown-session";
    const ownerError = this.sessions.assertSessionOwner(sessionId, userId);
    if (ownerError) {
      client.emit(WS_EVENTS.SERVER_ERROR, { code: ownerError, message: "无权访问该会话。" });
      return;
    }
    try {
      const sequence = payload?.sequence ?? 0;
      const result = await this.sessions.processAudio({
        sessionId,
        sequence,
        chunkBase64: payload?.chunkBase64 ?? "",
        userId
      });
      incLabeled("sparkvoice_ws_messages_total", { event: WS_EVENTS.CLIENT_AUDIO_CHUNK });
      client.emit(WS_EVENTS.SERVER_ASR_PARTIAL, {
        sessionId,
        text: result.asrText,
        isFinal: result.isFinal
      });
      client.emit(WS_EVENTS.SERVER_LLM_DELTA, { sessionId, delta: result.llmDelta });
      if (result.ttsChunkBase64) {
        client.emit(WS_EVENTS.SERVER_TTS_CHUNK, {
          sessionId,
          chunkBase64: result.ttsChunkBase64,
          mimeType: result.ttsMimeType
        });
      }
    } catch (error) {
      incLabeled("sparkvoice_ws_errors_total", { stage: "message_handler" });
      log("error", "ws_message_failed", {
        userId,
        error: error instanceof Error ? error.message : "unknown_error"
      });
      client.emit(WS_EVENTS.SERVER_ERROR, {
        code: ERROR_CODES.BAD_MESSAGE,
        message: "消息格式错误，请检查 event/payload。"
      });
    }
  }

  @SubscribeMessage(WS_EVENTS.CLIENT_STOP_SESSION)
  async handleStop(@ConnectedSocket() client: Socket, @MessageBody() payload: { sessionId?: string }) {
    const userId = this.clientUserMap.get(client.id);
    if (!userId) return;
    const sessionId = payload?.sessionId ?? "unknown-session";
    const ownerError = this.sessions.assertSessionOwner(sessionId, userId);
    if (ownerError) {
      client.emit(WS_EVENTS.SERVER_ERROR, { code: ownerError, message: "无权结束该会话。" });
      return;
    }
    const summary = await this.sessions.stopSession(sessionId, userId);
    incLabeled("sparkvoice_ws_messages_total", { event: WS_EVENTS.CLIENT_STOP_SESSION });
    client.emit(WS_EVENTS.SERVER_SESSION_SUMMARY, {
      sessionId,
      summary: summary.summary,
      actionItems: summary.actionItems
    });
  }
}
