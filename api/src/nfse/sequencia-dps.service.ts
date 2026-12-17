import { Injectable } from '@nestjs/common';
import type { Ambiente } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Próximo nDPS, atômico por emitente + ambiente + série (seguro sob concorrência). */
@Injectable()
export class SequenciaDpsService {
  constructor(private readonly prisma: PrismaService) {}

  async proximo(emitenteId: string, ambiente: Ambiente, serie: string, tentativa = 0): Promise<bigint> {
    try {
      return await this.incrementar(emitenteId, ambiente, serie);
    } catch (err) {
      // Duas primeiras emissões simultâneas podem colidir no INSERT (P2002): tenta de novo
      if ((err as { code?: string }).code === 'P2002' && tentativa < 2) return this.proximo(emitenteId, ambiente, serie, tentativa + 1);
      throw err;
    }
  }

  private async incrementar(emitenteId: string, ambiente: Ambiente, serie: string): Promise<bigint> {
    const seq = await this.prisma.sequenciaDps.upsert({
      where: { emitenteId_ambiente_serie: { emitenteId, ambiente, serie } },
      create: { emitenteId, ambiente, serie, ultimoNumero: 1n },
      update: { ultimoNumero: { increment: 1n } },
    });
    return seq.ultimoNumero;
  }
}
