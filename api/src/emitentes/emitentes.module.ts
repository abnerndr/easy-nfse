import { Module } from '@nestjs/common';
import { EmitentesController } from './emitentes.controller.js';
import { EmitentesService } from './emitentes.service.js';

@Module({ controllers: [EmitentesController], providers: [EmitentesService], exports: [EmitentesService] })
export class EmitentesModule {}
