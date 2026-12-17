import { Injectable } from '@nestjs/common';

import { BrevoProvider } from './providers/brevo.provider.js';
import type {
  SendEmailOptions,
  SendEmailResult,
} from './interfaces/send-email.interfaces.js';

@Injectable()
export class EmailService {
  constructor(private readonly brevoProvider: BrevoProvider) {}

  async send(options: SendEmailOptions): Promise<SendEmailResult> {
    return this.brevoProvider.send(options);
  }
}