
import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { EventsModule } from '../events/events.module.js';
import { NotificationModule } from '../notification/notification.module.js';

import { DirectMessageController } from './direct-message.controller.js';
import { DirectMessageService } from './direct-message.service.js';

@Module({
    imports: [
        AuthModule,
        EventsModule,
        NotificationModule,
    ],
    controllers: [DirectMessageController],
    providers: [DirectMessageService],
    exports: [DirectMessageService],
})
export class DirectMessageModule {}
