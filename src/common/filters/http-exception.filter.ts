import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

import {
  ApiErrorDetail,
  ApiErrorResponse,
} from '../interfaces/api-error-response.interface.js';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();

    const isHttpException = exception instanceof HttpException;

    const statusCode = isHttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    const exceptionResponse = isHttpException
      ? exception.getResponse()
      : null;

    const responseBody =
      typeof exceptionResponse === 'object' &&
      exceptionResponse !== null
        ? exceptionResponse as Record<string, unknown>
        : null;

    const rawMessage = responseBody?.['message'];

    const details: ApiErrorDetail[] | null =
      Array.isArray(rawMessage)
        ? rawMessage.map((item) => ({
            message: String(item),
          }))
        : null;

    const message = this.getMessage(
      isHttpException,
      exceptionResponse,
      statusCode,
    );

    const errorResponse: ApiErrorResponse = {
      success: false,
      message,
      error: {
        code: this.getErrorCode(statusCode),
        details,
      },
      timestamp: new Date().toISOString(),
      path: request.originalUrl,
    };

    if (!isHttpException || statusCode >= 500) {
      this.logger.error(
        `${request.method} ${request.originalUrl} - ${statusCode}`,
        exception instanceof Error
          ? exception.stack
          : String(exception),
      );
    }

    response.status(statusCode).json(errorResponse);
  }

  private getMessage(
    isHttpException: boolean,
    exceptionResponse: string | object | null,
    statusCode: number,
  ): string {
    if (!isHttpException) {
      return 'Internal server error';
    }

    if (typeof exceptionResponse === 'string') {
      return exceptionResponse;
    }

    if (
      typeof exceptionResponse === 'object' &&
      exceptionResponse !== null
    ) {
      const message = (exceptionResponse as Record<string, unknown>)['message'];

      if (typeof message === 'string') {
        return message;
      }

      if (Array.isArray(message)) {
        return 'Validation failed';
      }
    }

    return statusCode >= 500
      ? 'Internal server error'
      : HttpStatus[statusCode] ?? 'Request failed';
  }

  private getErrorCode(statusCode: number): string {
    const errorCodes: Record<number, string> = {
      400: 'BAD_REQUEST',
      401: 'UNAUTHORIZED',
      403: 'FORBIDDEN',
      404: 'NOT_FOUND',
      405: 'METHOD_NOT_ALLOWED',
      409: 'CONFLICT',
      410: 'GONE',
      413: 'PAYLOAD_TOO_LARGE',
      415: 'UNSUPPORTED_MEDIA_TYPE',
      422: 'UNPROCESSABLE_ENTITY',
      429: 'TOO_MANY_REQUESTS',
      500: 'INTERNAL_SERVER_ERROR',
      502: 'BAD_GATEWAY',
      503: 'SERVICE_UNAVAILABLE',
      504: 'GATEWAY_TIMEOUT',
    };

    return errorCodes[statusCode] ?? 'HTTP_ERROR';
  }
}