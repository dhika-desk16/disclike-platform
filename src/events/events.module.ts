
import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { MessageModule } from '../message/message.module.js';
import { EventsGateway } from './events.gateway.js';

@Module({
    imports: [AuthModule, MessageModule],
    providers: [EventsGateway],
    exports: [EventsGateway],
})
export class EventsModule { }
