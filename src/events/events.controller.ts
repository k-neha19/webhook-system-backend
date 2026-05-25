import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  Headers,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiTags,
  ApiOperation,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { EventsService } from './events.service';

@ApiTags('Events')
@Controller('events')
export class EventsController {
  constructor(private eventsService: EventsService) {}

  @Post('incoming/:webhookId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Handle incoming webhook event (public endpoint)' })
  async handleIncoming(
    @Param('webhookId') webhookId: string,
    @Body() payload: any,
    @Headers('x-event-type') eventType?: string,
  ) {
    return this.eventsService.handleIncoming(webhookId, payload, eventType);
  }

  @Get()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'List webhook events' })
  @ApiQuery({ name: 'webhookId', required: false })
  @ApiQuery({ name: 'status', required: false })
  findAll(
    @Request() req,
    @Query('webhookId') webhookId?: string,
    @Query('status') status?: string,
  ) {
    return this.eventsService.findAll(webhookId, status, req.user.id);
  }

  @Post(':id/retry')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Retry a failed event' })
  retry(@Request() req, @Param('id') id: string) {
    return this.eventsService.retryFailed(id, req.user.id);
  }
}
