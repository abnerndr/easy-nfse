import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ApiKeyGuard } from './common/guards/api-key.guard.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { CryptoModule } from './crypto/crypto.module.js';
import { StorageModule } from './storage/storage.module.js';
import { EmitentesModule } from './emitentes/emitentes.module.js';
import { CertificadosModule } from './certificados/certificados.module.js';
import { ClientesModule } from './clientes/clientes.module.js';
import { NotasModule } from './notas/notas.module.js';
import { MunicipiosModule } from './municipios/municipios.module.js';
import { HealthController } from './health.controller.js';

@Module({
  imports: [PrismaModule, CryptoModule, StorageModule, EmitentesModule, CertificadosModule, ClientesModule, NotasModule, MunicipiosModule],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ApiKeyGuard }],
})
export class AppModule {}
