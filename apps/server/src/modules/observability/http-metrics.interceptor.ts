import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from "@nestjs/common";
import { Observable, finalize } from "rxjs";
import { incLabeled } from "../common/metrics";

@Injectable()
export class HttpMetricsInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest<{ method?: string; route?: { path?: string }; url?: string }>();
    const res = http.getResponse<{ statusCode?: number }>();
    const method = req.method ?? "UNKNOWN";
    const route = req.route?.path ?? (typeof req.url === "string" ? req.url.split("?")[0] : "/");

    return next.handle().pipe(
      finalize(() => {
        incLabeled("sparkvoice_http_requests_total", {
          method,
          route: String(route),
          status: String(res.statusCode ?? 200)
        });
      })
    );
  }
}
