import { Injectable, PreconditionFailedException } from '@nestjs/common';
import { parsePfx, type A1Certificate } from 'open-nfse';
import { PrismaService } from '../prisma/prisma.service.js';
import { AesGcmService } from '../crypto/aes-gcm.service.js';
import { aadCertificado } from './certificados.service.js';

/** Certificado decifrado em memória. Nunca persistir nem logar. */
export interface CertificadoCarregado {
  a1: A1Certificate;
  certificadoId: string;
}

@Injectable()
export class PfxLoaderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aes: AesGcmService,
  ) {}

  async carregarAtivo(emitenteId: string): Promise<CertificadoCarregado> {
    const cert = await this.prisma.certificado.findFirst({
      where: { emitenteId, ativo: true },
      orderBy: { createdAt: 'desc' },
    });
    if (!cert) throw new PreconditionFailedException('Emitente sem certificado A1 ativo');
    if (cert.validoAte.getTime() < Date.now()) {
      throw new PreconditionFailedException('Certificado A1 ativo está vencido');
    }

    const pfx = this.aes.decifrar(
      { dados: Buffer.from(cert.pfxCifrado), iv: Buffer.from(cert.pfxIv), authTag: Buffer.from(cert.pfxAuthTag), versaoChave: cert.versaoChave },
      aadCertificado(emitenteId, 'pfx'),
    );
    const senha = this.aes
      .decifrar(
        { dados: Buffer.from(cert.senhaCifrada), iv: Buffer.from(cert.senhaIv), authTag: Buffer.from(cert.senhaAuthTag), versaoChave: cert.versaoChave },
        aadCertificado(emitenteId, 'senha'),
      )
      .toString('utf8');

    return { a1: parsePfx(pfx, senha), certificadoId: cert.id };
  }
}
