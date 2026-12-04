import 'dotenv/config';

import { NestFactory } from '@nestjs/core';
import { AppModule } from './src/app.module.js';
import { EmailService } from './src/email/email.service.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule);

  try {
    const emailService = app.get(EmailService);

    const result = await emailService.send({
      to: 'dhikaryast@gmail.com',
      recipientName: 'Disclike Developer',
      subject: 'Disclike - Email Integration Test',
      html: `
        <h2>Email Integration Test</h2>
        <p>Integrasi email Disclike dengan Brevo berhasil.</p>
        <p>Email ini dikirim melalui Brevo REST API.</p>
      `,
      text: 'Integrasi email Disclike dengan Brevo berhasil.',
    });

    console.log('Email berhasil dikirim.');
    console.log('Message ID:', result.messageId);
  } finally {
    await app.close();
  }
}

await bootstrap();