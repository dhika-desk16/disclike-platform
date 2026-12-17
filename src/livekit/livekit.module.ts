
import { Module } from '@nestjs/common';
import { LiveKitService } from './livekit.service.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { LiveKitController } from './livekit.controller.js';

@Module({
    imports: [AuthModule,
        AuthorizationModule],
    controllers: [LiveKitController],
    providers: [LiveKitService],
    exports: [LiveKitService],
})
export class LiveKitModule { }
