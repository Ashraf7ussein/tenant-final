import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { WorkspaceModule } from './workspace/workspace.module';
import { PrismaModule } from '../prisma/prisma.module';
import { UserModule } from './user/user.module';
import { ChannelModule } from './channel/channel.module';
import { MessageModule } from './message/message.module';

@Module({
  imports: [WorkspaceModule, PrismaModule, UserModule, ChannelModule, MessageModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
