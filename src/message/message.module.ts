
import { Module } from '@nestjs/common';

import { MessageService } from './message.service.js';
import { MessageController } from './message.controller.js';
import { AuthModule } from '../auth/auth.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';

@Module({
    imports: [AuthModule, AuthorizationModule],
    controllers: [MessageController],
    providers: [MessageService],
    exports: [MessageService],
})
export class MessageModule { }
