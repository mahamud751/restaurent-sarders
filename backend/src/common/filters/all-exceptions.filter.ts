import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { Prisma } from '@prisma/client';

interface ErrorBody {
  statusCode: number;
  message: string | string[];
  error: string;
}

const STATUS_TEXT: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  413: 'Payload Too Large',
  422: 'Unprocessable Entity',
  500: 'Internal Server Error',
};

/** Global exception filter producing the standard NestJS error shape for all errors. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http') return;
    const { httpAdapter } = this.adapterHost;
    const ctx = host.switchToHttp();
    const body = this.toBody(exception);

    if (body.statusCode >= 500) {
      const req = ctx.getRequest<{ method?: string; url?: string }>();
      this.logger.error(
        `${req.method} ${req.url} -> ${body.statusCode}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }
    httpAdapter.reply(ctx.getResponse(), body, body.statusCode);
  }

  private toBody(exception: unknown): ErrorBody {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') {
        return { statusCode: status, message: res, error: STATUS_TEXT[status] ?? exception.name };
      }
      const r = res as Partial<ErrorBody> & { message?: string | string[] };
      return {
        statusCode: status,
        message: r.message ?? exception.message,
        error: r.error ?? STATUS_TEXT[status] ?? exception.name,
      };
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      switch (exception.code) {
        case 'P2002': {
          const target = (exception.meta?.target as string[] | string | undefined) ?? 'field';
          const fields = Array.isArray(target) ? target.join(', ') : target;
          return this.make(HttpStatus.CONFLICT, `A record with this ${fields} already exists`);
        }
        case 'P2025':
          return this.make(
            HttpStatus.NOT_FOUND,
            (exception.meta?.cause as string | undefined) ?? 'Record not found',
          );
        case 'P2003':
          return this.make(
            HttpStatus.CONFLICT,
            'Operation violates a relation constraint (record is referenced elsewhere)',
          );
        case 'P2000':
          return this.make(HttpStatus.BAD_REQUEST, 'Value too long for one of the fields');
        case 'P2023':
          return this.make(HttpStatus.BAD_REQUEST, 'Invalid identifier format');
        default:
          return this.make(HttpStatus.BAD_REQUEST, `Database error (${exception.code})`);
      }
    }

    if (exception instanceof Prisma.PrismaClientValidationError) {
      return this.make(HttpStatus.BAD_REQUEST, 'Invalid data supplied');
    }

    return this.make(HttpStatus.INTERNAL_SERVER_ERROR, 'Internal server error');
  }

  private make(status: number, message: string): ErrorBody {
    return { statusCode: status, message, error: STATUS_TEXT[status] ?? 'Error' };
  }
}
