import { Module } from '@nestjs/common';
import { DanfseModule } from '../danfse/danfse.module.js';
import { NfseModule } from '../nfse/nfse.module.js';
import { NotasController } from './notas.controller.js';
import { NotasService } from './notas.service.js';

@Module({ imports: [NfseModule, DanfseModule], controllers: [NotasController], providers: [NotasService] })
export class NotasModule {}
