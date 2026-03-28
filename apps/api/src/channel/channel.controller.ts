import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ChannelService } from './channel.service';
import { CreateChannelDto } from './dto/create-channel.dto';

@Controller('channels')
export class ChannelController {
  constructor(private readonly channelService: ChannelService) {}

  @Post()
  create(@Body() dto: CreateChannelDto) {
    return this.channelService.create(dto);
  }

  @Get()
  findByWorkspace(@Query('workspaceId') workspaceId: string) {
    return this.channelService.findByWorkspace(workspaceId);
  }
}