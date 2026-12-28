import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';

/**
 * Ensures every API error (validation, auth, domain, or unexpected) returns one predictable JSON shape.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request & { requestId?: string }>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let error = 'Internal Server Error';
    let message: string | string[] = 'An unexpected error occurred';

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
        error = HttpStatus[statusCode] || 'Error';
      } else if (typeof body === 'object' && body !== null) {
        const res = body as Record<string, any>;
        message = res.message ?? message;
        error = res.error ?? HttpStatus[statusCode] ?? 'Error';
      }
    } else if (exception && typeof exception === 'object' && 'code' in exception) {
      const mongoErr = exception as { code?: number; keyValue?: Record<string, unknown> };
      if (mongoErr.code === 11000) {
        statusCode = HttpStatus.CONFLICT;
        error = 'Conflict';
        const field = mongoErr.keyValue ? Object.keys(mongoErr.keyValue).join(', ') : 'record';
        message = `A record with this ${field} already exists`;
      }
    } else if (exception instanceof Error && exception.name === 'CastError') {
      statusCode = HttpStatus.BAD_REQUEST;
      error = 'Bad Request';
      message = 'Invalid identifier format';
    }

    const requestId = request.requestId ?? (request.headers['x-request-id'] as string) ?? 'unknown';

    if (statusCode >= 500) {
      console.error(
        JSON.stringify({
          level: 'error',
          requestId,
          method: request.method,
          path: request.originalUrl,
          statusCode,
          error: exception instanceof Error ? exception.message : String(exception),
          timestamp: new Date().toISOString(),
        }),
      );
    }

    response.status(statusCode).json({
      statusCode,
      error,
      message,
      requestId,
      timestamp: new Date().toISOString(),
      path: request.originalUrl,
    });
  }
}
