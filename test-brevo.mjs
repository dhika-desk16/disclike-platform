import { NestFactory } from '@nestjs/core';

import { AppModule } from './dist/app.module.js';
import { EmailService } from './dist/email/email.service.js';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);

  try {
    const emailService = app.get(EmailService);

    const result = await emailService.send({
      to: 'dhikaprasetya342@gmail.com',
      recipientName: 'Disclike Developer',
      subject: 'Disclike - Email Integration Test',
      html: `
        <h2>Email Integration Test</h2>
        <p>Integrasi email Disclike dengan Brevo berhasil.</p>
        <p>Email ini dikirim melalui Brevo REST API.</p>
      `,
      text: 'Integrasi email Disclike dengan Brevo berhasil.',
    });

    console.log('Permintaan email diterima oleh Brevo.');
    console.log('Message ID:', result.messageId);
  } finally {
    await app.close();
  }
}

await bootstrap();
