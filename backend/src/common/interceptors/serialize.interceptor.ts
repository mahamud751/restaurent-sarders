import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, map } from 'rxjs';
import { serialize } from '../utils/serialize';

/**
 * Converts Prisma Decimal/BigInt values to numbers (deeply) and strips sensitive
 * user fields (`password`, `pin` -> `hasPin`) from every HTTP response.
 */
@Injectable()
export class SerializeInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(map((data) => serialize(data)));
  }
}
