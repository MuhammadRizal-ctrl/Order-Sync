import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { AppController } from "./app.controller";
import { AuthService } from "./auth/auth.service";
import { AuthGuard } from "./auth/auth.guard";
import { RolesGuard } from "./auth/roles.guard";
import { RecomputeService } from "./engine/recompute.service";
import { IngestionService } from "./ingestion/ingestion.service";
import { PrismaService } from "./prisma.service";
import { WebhooksService } from "./webhooks/webhooks.service";

@Module({
  imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET ?? "ordersync-dev-secret",
      signOptions: { expiresIn: "12h" },
    }),
  ],
  controllers: [AppController],
  providers: [PrismaService, AuthService, AuthGuard, RolesGuard, RecomputeService, IngestionService, WebhooksService],
})
export class AppModule {}
