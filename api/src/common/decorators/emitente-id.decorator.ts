import { BadRequestException, createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

/** Tenant da requisição: header `x-emitente-id` (enviado pelo Next.js). */
export const EmitenteId = createParamDecorator((_: unknown, ctx: ExecutionContext): string => {
  const req = ctx.switchToHttp().getRequest<Request>();
  const id = req.headers['x-emitente-id'];
  if (typeof id !== 'string' || id.length === 0) {
    throw new BadRequestException('Header x-emitente-id é obrigatório');
  }
  return id;
});
