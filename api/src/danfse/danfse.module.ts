import { Module } from '@nestjs/common';
import { DanfseService } from './danfse.service.js';

@Module({ providers: [DanfseService], exports: [DanfseService] })
export class DanfseModule {}
