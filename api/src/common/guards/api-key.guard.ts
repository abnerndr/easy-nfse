import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import { env } from '../../config/env.js';

/** Proteção mínima: a API só é chamada pelo servidor do Next.js, com x-api-key. */
@Injectable()
export class ApiKeyGuard implements CanActivate {
  private readonly expected = Buffer.from(env.API_KEY);

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const received = Buffer.from(String(req.headers['x-api-key'] ?? ''));
    if (received.length !== this.expected.length || !timingSafeEqual(received, this.expected)) {
      throw new UnauthorizedException('x-api-key inválida');
    }
    return true;
  }
}
