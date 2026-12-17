import { Global, Module } from '@nestjs/common';
import { AesGcmService } from './aes-gcm.service.js';

@Global()
@Module({ providers: [AesGcmService], exports: [AesGcmService] })
export class CryptoModule {}
