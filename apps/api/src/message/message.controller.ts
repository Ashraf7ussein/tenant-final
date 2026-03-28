import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { MessageService } from './message.service';
import { CreateMessageDto } from './dto/create-message.dto';

@Controller('messages')
export class MessageController {
  constructor(private readonly messageService: MessageService) {}

  @Post()
  create(@Body() dto: CreateMessageDto) {
    return this.messageService.create(dto);
  }

  @Get()
  findByChannel(
    @Query('channelId') channelId: string,
    @Query('workspaceId') workspaceId: string,
  ) {
    return this.messageService.findByChannel(channelId, workspaceId);
  }
}