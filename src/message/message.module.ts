
import { Module } from '@nestjs/common';

import { MessageService } from './message.service.js';
import { MessageController } from './message.controller.js';
import { AuthModule } from '../auth/auth.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { MessageAttachmentController } from './attachments/message-attachment.controller.js';
import { MessageAttachmentService } from './attachments/message-attachment.service.js';
import { StorageService } from './attachments/storage.service.js';

@Module({
    imports: [AuthModule, AuthorizationModule],
    controllers: [MessageController, MessageAttachmentController],
    providers: [MessageService, MessageAttachmentService,
        StorageService],
    exports: [MessageService],
})
export class MessageModule { }
