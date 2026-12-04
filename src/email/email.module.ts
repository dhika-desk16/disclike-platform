import { Module } from '@nestjs/common';

import { EmailService } from './email.service.js';
import { BrevoProvider } from './providers/brevo.provider.js';

@Module({
  providers: [EmailService, BrevoProvider],
  exports: [EmailService],
})
export class EmailModule {}