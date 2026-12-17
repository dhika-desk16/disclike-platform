import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { EmailModule } from './email/email.module.js';

import { ResponseInterceptor } from './common/interceptors/response.interceptor.js';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';
import { AuthorizationModule } from './authorization/authorization.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { CommunityModule } from './community/community.module.js';
import { MessageModule } from './message/message.module.js';
import { EventsModule } from './events/events.module.js';
import { LiveKitModule } from './livekit/livekit.module.js';
import { FriendshipModule } from './friendship/friendship.module.js';
import { UserModule } from './user/user.module.js';
import { DirectMessageModule } from './direct-message/direct-message.module.js';
import { NotificationModule } from './notification/notification.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    PrismaModule,
    AuthModule,
    EmailModule,
    AuthorizationModule,
    CommunityModule,
    FriendshipModule,
    MessageModule,
    EventsModule,
    LiveKitModule,
    UserModule,
    DirectMessageModule,
    NotificationModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_INTERCEPTOR,
      useClass: ResponseInterceptor,
    },
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
  ],
})
export class AppModule { }