import 'reflect-metadata';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { env } from './config/env.js';
import { AppModule } from './app.module.js';

// BigInt (dpsNumero) não é serializável por padrão em JSON
(BigInt.prototype as unknown as { toJSON: () => string }).toJSON = function (this: bigint) {
  return this.toString();
};

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: false });
  app.enableCors({ origin: env.CORS_ORIGIN.split(',') });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.enableShutdownHooks();
  await app.listen(env.PORT);
  Logger.log(`API em http://localhost:${env.PORT} — NFS-e: ${env.NFSE_ENV} / ${env.NFSE_LAYOUT}`, 'Bootstrap');
}

void bootstrap();
