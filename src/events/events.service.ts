import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import axios from 'axios';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { RabbitmqService, WEBHOOK_QUEUE } from '../rabbitmq/rabbitmq.service';
import { EventsGateway } from '../gateway/events.gateway';

const MAX_RETRIES = 3;

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(
    private prisma: PrismaService,
    private rabbitmq: RabbitmqService,
    private gateway: EventsGateway,
  ) {}

  async handleIncoming(webhookId: string, payload: any, eventType?: string) {
    const webhook = await this.prisma.webhookSubscription.findUnique({
      where: { id: webhookId },
    });

    if (!webhook || !webhook.isActive) {
      throw new NotFoundException('Webhook subscription not found or inactive');
    }

    if (eventType && webhook.eventType !== eventType && webhook.eventType !== '*') {
      return { message: 'Event type filtered out', status: 'filtered' };
    }

    const event = await this.prisma.webhookEvent.create({
      data: {
        payload,
        status: 'PENDING',
        webhookId,
      },
      include: { webhook: true },
    });

    this.gateway.broadcastWebhookEvent({
      ...event,
      webhookSourceUrl: webhook.sourceUrl,
      webhookEventType: webhook.eventType,
    });

    if (this.rabbitmq.isAvailable()) {
      await this.rabbitmq.publish(WEBHOOK_QUEUE, {
        eventId: event.id,
        webhookId,
        callbackUrl: webhook.callbackUrl,
        payload,
        secretKey: webhook.secretKey,
      });
    } else {
      await this.deliverEvent(event.id, webhook.callbackUrl, payload, webhook.secretKey);
    }

    return event;
  }

  async deliverEvent(
    eventId: string,
    callbackUrl: string,
    payload: any,
    secretKey: string,
    retryCount = 0,
  ) {
    const signature = crypto
      .createHmac('sha256', secretKey)
      .update(JSON.stringify(payload))
      .digest('hex');

    try {
      await axios.post(callbackUrl, payload, {
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': `sha256=${signature}`,
          'X-Webhook-Timestamp': Date.now().toString(),
        },
        timeout: 10000,
      });

      await this.prisma.webhookEvent.update({
        where: { id: eventId },
        data: { status: 'DELIVERED', retryCount },
      });

      this.logger.log(`✅ Event ${eventId} delivered`);
    } catch (error) {
      this.logger.warn(`❌ Event ${eventId} delivery failed (attempt ${retryCount + 1})`);

      if (retryCount < MAX_RETRIES) {
        await this.prisma.webhookEvent.update({
          where: { id: eventId },
          data: { status: 'RETRYING', retryCount: retryCount + 1 },
        });

        setTimeout(
          () =>
            this.deliverEvent(eventId, callbackUrl, payload, secretKey, retryCount + 1),
          Math.pow(2, retryCount) * 5000,
        );
      } else {
        await this.prisma.webhookEvent.update({
          where: { id: eventId },
          data: { status: 'FAILED', retryCount },
        });
      }
    }
  }

  async findAll(webhookId?: string, status?: string, userId?: string) {
    const whereClause: any = {};

    if (webhookId) {
      whereClause.webhookId = webhookId;
    }

    if (status) {
      whereClause.status = status;
    }

    if (userId) {
      whereClause.webhook = { userId };
    }

    return this.prisma.webhookEvent.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        webhook: {
          select: { sourceUrl: true, eventType: true, callbackUrl: true },
        },
      },
    });
  }

  async retryFailed(eventId: string, userId: string) {
    const event = await this.prisma.webhookEvent.findUnique({
      where: { id: eventId },
      include: { webhook: true },
    });

    if (!event) throw new NotFoundException('Event not found');
    if (event.webhook.userId !== userId) {
      throw new NotFoundException('Event not found');
    }

    await this.prisma.webhookEvent.update({
      where: { id: eventId },
      data: { status: 'RETRYING', retryCount: 0 },
    });

    await this.deliverEvent(
      eventId,
      event.webhook.callbackUrl,
      event.payload,
      event.webhook.secretKey,
    );

    return { message: 'Retry initiated' };
  }
}
