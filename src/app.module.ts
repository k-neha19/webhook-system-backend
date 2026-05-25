import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { WebhooksModule } from './webhooks/webhooks.module';
import { EventsModule } from './events/events.module';
import { PrismaModule } from './prisma/prisma.module';
import { RabbitmqModule } from './rabbitmq/rabbitmq.module';
import { GatewayModule } from './gateway/gateway.module';

@Module({
  imports: [
    PrismaModule,
    RabbitmqModule,
    GatewayModule,
    AuthModule,
    WebhooksModule,
    EventsModule,
  ],
})
export class AppModule {}
