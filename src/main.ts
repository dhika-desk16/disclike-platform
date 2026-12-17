
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';

import { AppModule } from './app.module.js';
async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const frontendUrl = process.env.APP_BASE_URL;

  if (!frontendUrl) {
    throw new Error('APP_BASE_URL is required');
  }

  const frontendOrigin = new URL(frontendUrl).origin;

  app.enableCsrfProtection({
    trustedOrigins: [
      new URL(frontendOrigin).origin,
    ],
  });

  app.setGlobalPrefix('api/v1');

  app.use(cookieParser());

  app.enableCors({
    origin: frontendOrigin,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Device-Id',
    ],
  });


  app.enableShutdownHooks();


  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  await app.listen(process.env.PORT ?? 3000);
}

await bootstrap();
