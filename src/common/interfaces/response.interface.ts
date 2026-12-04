import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request, Response } from 'express';
import { Observable, map } from 'rxjs';

import { ApiSuccessResponse } from '../interfaces/api-success-response.interface.js';

export const RESPONSE_MESSAGE_KEY = 'response_message';
export const RESPONSE_META_KEY = 'response_meta';

@Injectable()
export class ResponseInterceptor<T>
  implements NestInterceptor<T, ApiSuccessResponse<T>>
{
  constructor(private readonly reflector: Reflector) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiSuccessResponse<T>> {
    const httpContext = context.switchToHttp();
    const request = httpContext.getRequest<Request>();
    const response = httpContext.getResponse<Response>();

    const message =
      this.reflector.getAllAndOverride<string>(
        RESPONSE_MESSAGE_KEY,
        [context.getHandler(), context.getClass()],
      ) ?? 'Request completed successfully';

    const meta =
      this.reflector.getAllAndOverride<unknown>(
        RESPONSE_META_KEY,
        [context.getHandler(), context.getClass()],
      ) ?? null;

    return next.handle().pipe(
      map((data: T) => {
        // Do not wrap responses that have no content.
        if (response.statusCode === 204 || data === undefined) {
          return data as ApiSuccessResponse<T>;
        }

        const result: ApiSuccessResponse<T> = {
          success: true,
          message,
          data,
          meta,
          timestamp: new Date().toISOString(),
          path: request.originalUrl,
        };

        return result;
      }),
    );
  }
}