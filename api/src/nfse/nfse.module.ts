import { Module } from '@nestjs/common';
import { CertificadosModule } from '../certificados/certificados.module.js';
import { DpsBuilderService } from './dps-builder.service.js';
import { EventoBuilderService } from './evento-builder.service.js';
import { NfseService } from './nfse.service.js';
import { SefinClientService } from './sefin-client.service.js';
import { SequenciaDpsService } from './sequencia-dps.service.js';
import { XmlSignerService } from './xml-signer.service.js';

@Module({
  imports: [CertificadosModule],
  providers: [NfseService, DpsBuilderService, EventoBuilderService, XmlSignerService, SefinClientService, SequenciaDpsService],
  exports: [NfseService, SequenciaDpsService],
})
export class NfseModule {}
