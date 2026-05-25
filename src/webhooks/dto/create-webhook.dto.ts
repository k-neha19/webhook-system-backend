import { IsNotEmpty, IsString, IsUrl } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateWebhookDto {
  @ApiProperty({ example: 'https://api.github.com/webhooks' })
  @IsUrl()
  @IsNotEmpty()
  sourceUrl: string;

  @ApiProperty({ example: 'https://myapp.com/webhook/callback' })
  @IsUrl()
  @IsNotEmpty()
  callbackUrl: string;

  @ApiProperty({ example: 'push', description: 'Event type to subscribe to' })
  @IsString()
  @IsNotEmpty()
  eventType: string;
}
