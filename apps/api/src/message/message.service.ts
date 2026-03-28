import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateMessageDto } from './dto/create-message.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { ChatGateway } from '../chat/chat.gateway';
import {RedisService} from "../redis/redis.service";

@Injectable()
export class MessageService {
  constructor(
  private readonly prisma: PrismaService,
  private readonly chatGateway: ChatGateway,
  private readonly redisService: RedisService,
) {}

  async create(dto: CreateMessageDto) {
    const [workspace, user, channel] = await Promise.all([
      this.prisma.workspace.findUnique({
        where: { id: dto.workspaceId },
      }),
      this.prisma.user.findUnique({
        where: { id: dto.userId },
      }),
      this.prisma.channel.findUnique({
        where: { id: dto.channelId },
      }),
    ]);

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (!channel) {
      throw new NotFoundException('Channel not found');
    }

    if (user.workspaceId !== dto.workspaceId) {
      throw new BadRequestException('User does not belong to this workspace');
    }

    if (channel.workspaceId !== dto.workspaceId) {
      throw new BadRequestException('Channel does not belong to this workspace');
    }

   const message = await this.prisma.message.create({
  data: {
    content: dto.content,
    userId: dto.userId,
    channelId: dto.channelId,
    workspaceId: dto.workspaceId,
  },
  include: {
    user: true,
    channel: true,
  },
});

const cacheKey = `messages:${dto.workspaceId}:${dto.channelId}`;
await this.redisService.del(cacheKey);

this.chatGateway.emitNewMessage(dto.channelId, message);

return message;
  }

  async findByChannel(channelId: string, workspaceId: string) {
  const channel = await this.prisma.channel.findUnique({
    where: { id: channelId },
  });

  if (!channel) {
    throw new NotFoundException('Channel not found');
  }

  if (channel.workspaceId !== workspaceId) {
    throw new BadRequestException('Channel does not belong to this workspace');
  }

  const cacheKey = `messages:${workspaceId}:${channelId}`;

  const cached = await this.redisService.get(cacheKey);
  if (cached) {
    return JSON.parse(cached);
  }

  const messages = await this.prisma.message.findMany({
    where: {
      channelId,
      workspaceId,
    },
    include: {
      user: true,
    },
    orderBy: {
      createdAt: 'asc',
    },
  });

  await this.redisService.set(cacheKey, JSON.stringify(messages), 60);

  return messages;
}
}