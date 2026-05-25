import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { WebhooksService } from './webhooks.service';
import { CreateWebhookDto } from './dto/create-webhook.dto';

@ApiTags('Webhooks')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('webhooks')
export class WebhooksController {
  constructor(private webhooksService: WebhooksService) {}

  @Post()
  @ApiOperation({ summary: 'Subscribe to a webhook' })
  @ApiResponse({ status: 201, description: 'Webhook subscribed' })
  create(@Request() req, @Body() dto: CreateWebhookDto) {
    return this.webhooksService.create(req.user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all webhook subscriptions' })
  @ApiQuery({ name: 'eventType', required: false })
  findAll(@Request() req, @Query('eventType') eventType?: string) {
    return this.webhooksService.findAll(req.user.id, eventType);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get webhook details with events' })
  findOne(@Request() req, @Param('id') id: string) {
    return this.webhooksService.findOne(id, req.user.id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel webhook subscription' })
  cancel(@Request() req, @Param('id') id: string) {
    return this.webhooksService.cancel(id, req.user.id);
  }
}
