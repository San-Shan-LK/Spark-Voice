import { Injectable } from "@nestjs/common";

@Injectable()
export class ServerMetaService {
  getServerMeta(port: number): Record<string, unknown> {
    return {
      http: `http://localhost:${port}`,
      ws: `ws://localhost:${port}/ws`,
      health: `http://localhost:${port}/health`,
      tokenApi: `http://localhost:${port}/api/auth/demo-token?userId=demo-user`,
      sessionsApi: `http://localhost:${port}/api/sessions?limit=20`,
      refreshApi: `http://localhost:${port}/api/auth/refresh`,
      metrics: `http://localhost:${port}/metrics`,
      openApi: `http://localhost:${port}/openapi.json`
    };
  }
}
