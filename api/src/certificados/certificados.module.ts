import { Module } from '@nestjs/common';
import { CertificadosController } from './certificados.controller.js';
import { CertificadosService } from './certificados.service.js';
import { PfxLoaderService } from './pfx-loader.service.js';

@Module({
  controllers: [CertificadosController],
  providers: [CertificadosService, PfxLoaderService],
  exports: [PfxLoaderService],
})
export class CertificadosModule {}
