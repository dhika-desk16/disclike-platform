
import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type {
  SendEmailOptions,
  SendEmailResult,
} from '../interfaces/send-email.interfaces.js';

@Injectable()
export class BrevoProvider {
  private readonly logger = new Logger(BrevoProvider.name);

  private readonly apiKey: string;
  private readonly senderEmail: string;
  private readonly senderName: string;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.getOrThrow<string>('BREVO_API_KEY');
    this.senderEmail = this.configService.getOrThrow<string>(
      'MAIL_FROM_ADDRESS',
    );
    this.senderName = this.configService.getOrThrow<string>('MAIL_FROM_NAME');
  }

  async send(options: SendEmailOptions): Promise<SendEmailResult> {
    const payload = {
      sender: {
        name: this.senderName,
        email: this.senderEmail,
      },
      to: [
        {
          email: options.to,
          ...(options.recipientName
            ? { name: options.recipientName }
            : {}),
        },
      ],
      subject: options.subject,
      htmlContent: options.html,
      ...(options.text ? { textContent: options.text } : {}),
    };

    let response: Response;

    try {
      response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'api-key': this.apiKey,
          'content-type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
    } catch (error) {
      this.logger.error(
        'Unable to connect to Brevo API',
        error instanceof Error ? error.stack : undefined,
      );

      throw new ServiceUnavailableException(
        'Unable to connect to the email provider',
      );
    }

    const responseBody: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      this.logger.error(
        `Brevo API error (HTTP ${response.status}): ${JSON.stringify(responseBody)}`,
      );

      throw new ServiceUnavailableException(
        `Email provider rejected the request (HTTP ${response.status})`,
      );
    }

    if (
      typeof responseBody !== 'object' ||
      responseBody === null ||
      !('messageId' in responseBody) ||
      typeof responseBody.messageId !== 'string'
    ) {
      this.logger.error('Brevo API returned an invalid response');

      throw new ServiceUnavailableException(
        'Email provider returned an invalid response',
      );
    }

    return {
      messageId: responseBody.messageId,
    };
  }
}
