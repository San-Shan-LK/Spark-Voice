import { Controller, Get } from "@nestjs/common";
import { loadOpenApiSpec } from "../../load-openapi";

/** 暴露 OpenAPI JSON，便于 Swagger/Apifox 导入。 */
@Controller()
export class OpenApiController {
  @Get("openapi.json")
  getOpenApi() {
    return loadOpenApiSpec();
  }
}
