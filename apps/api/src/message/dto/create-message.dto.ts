import { IsString, MinLength } from 'class-validator';

export class CreateMessageDto {
  @IsString()
  @MinLength(1)
  content!: string;

  @IsString()
  userId!: string;

  @IsString()
  channelId!: string;

  @IsString()
  workspaceId!: string;
}