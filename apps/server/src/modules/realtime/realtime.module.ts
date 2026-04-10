import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { SessionModule } from "../session/session.module";
import { RealtimeGateway } from "./realtime.gateway";

@Module({
  imports: [SessionModule, AuthModule],
  providers: [RealtimeGateway]
})
export class RealtimeModule {}
