import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateWebhookDto } from './dto/create-webhook.dto';

@Injectable()
export class WebhooksService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, dto: CreateWebhookDto) {
    const secretKey = crypto.randomBytes(32).toString('hex');
    return this.prisma.webhookSubscription.create({
      data: {
        ...dto,
        userId,
        secretKey,
      },
    });
  }

  async findAll(userId: string, eventType?: string) {
    return this.prisma.webhookSubscription.findMany({
      where: {
        userId,
        ...(eventType ? { eventType } : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { events: true } },
      },
    });
  }

  async findOne(id: string, userId: string) {
    const webhook = await this.prisma.webhookSubscription.findUnique({
      where: { id },
      include: { events: { orderBy: { createdAt: 'desc' }, take: 50 } },
    });
    if (!webhook) throw new NotFoundException('Webhook not found');
    if (webhook.userId !== userId) throw new ForbiddenException();
    return webhook;
  }

  async cancel(id: string, userId: string) {
    const webhook = await this.prisma.webhookSubscription.findUnique({
      where: { id },
    });
    if (!webhook) throw new NotFoundException('Webhook not found');
    if (webhook.userId !== userId) throw new ForbiddenException();

    return this.prisma.webhookSubscription.update({
      where: { id },
      data: { isActive: false },
    });
  }

  async verifySignature(
    webhookId: string,
    payload: string,
    signature: string,
  ): Promise<boolean> {
    const webhook = await this.prisma.webhookSubscription.findUnique({
      where: { id: webhookId },
    });
    if (!webhook) return false;

    const expected = crypto
      .createHmac('sha256', webhook.secretKey)
      .update(payload)
      .digest('hex');

    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(`sha256=${expected}`),
    );
  }
}
