import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as amqp from 'amqplib';

export const WEBHOOK_QUEUE = 'webhook_events';
export const RETRY_QUEUE = 'webhook_retry';

@Injectable()
export class RabbitmqService implements OnModuleInit {
  private readonly logger = new Logger(RabbitmqService.name);
  private connection: amqp.Connection;
  private channel: amqp.Channel;
  private isConnected = false;

  async onModuleInit() {
    await this.connect();
  }

  private async connect() {
    try {
      const url = process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672';
      this.connection = await amqp.connect(url);
      this.channel = await this.connection.createChannel();

      await this.channel.assertQueue(WEBHOOK_QUEUE, { durable: true });
      await this.channel.assertQueue(RETRY_QUEUE, {
        durable: true,
        arguments: {
          'x-dead-letter-exchange': '',
          'x-dead-letter-routing-key': WEBHOOK_QUEUE,
          'x-message-ttl': 30000,
        },
      });

      this.isConnected = true;
      this.logger.log('✅ Connected to RabbitMQ');
    } catch (error) {
      this.isConnected = false;
      this.logger.warn('⚠️ RabbitMQ not available, running without message queue');
    }
  }

  async publish(queue: string, message: object): Promise<boolean> {
    if (!this.isConnected || !this.channel) return false;
    try {
      return this.channel.sendToQueue(
        queue,
        Buffer.from(JSON.stringify(message)),
        { persistent: true },
      );
    } catch {
      return false;
    }
  }

  async consume(queue: string, handler: (msg: any) => Promise<void>): Promise<void> {
    if (!this.isConnected || !this.channel) return;
    try {
      await this.channel.consume(queue, async (msg) => {
        if (msg) {
          try {
            const content = JSON.parse(msg.content.toString());
            await handler(content);
            this.channel.ack(msg);
          } catch {
            this.channel.nack(msg, false, false);
          }
        }
      });
    } catch (error) {
      this.logger.error('Error consuming messages:', error);
    }
  }

  isAvailable(): boolean {
    return this.isConnected;
  }
}
