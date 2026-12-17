import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { X509Certificate } from 'node:crypto';
import { parsePfx } from 'open-nfse';
import { PrismaService } from '../prisma/prisma.service.js';
import { AesGcmService } from '../crypto/aes-gcm.service.js';

/** AAD amarra o texto cifrado ao emitente: não dá para "mover" um certificado de tenant. */
/** Prisma 7 espera Uint8Array<ArrayBuffer> em campos Bytes. */
const bytes = (b: Buffer): Uint8Array<ArrayBuffer> => new Uint8Array(b);

export const aadCertificado = (emitenteId: string, campo: 'pfx' | 'senha') => `cert:${emitenteId}:${campo}`;

@Injectable()
export class CertificadosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aes: AesGcmService,
  ) {}

  async importar(emitenteId: string, pfx: Buffer, senha: string) {
    const emitente = await this.prisma.emitente.findUnique({ where: { id: emitenteId } });
    if (!emitente) throw new NotFoundException('Emitente não encontrado');

    let a1: ReturnType<typeof parsePfx>;
    try {
      // node-forge lê também .pfx com cifras legadas (RC2/3DES) que o OpenSSL 3 recusa
      a1 = parsePfx(pfx, senha);
    } catch {
      throw new BadRequestException('Não foi possível abrir o .pfx: arquivo ou senha inválidos');
    }
    if (a1.expiresOn.getTime() < Date.now()) {
      throw new BadRequestException(`Certificado vencido em ${a1.expiresOn.toISOString().slice(0, 10)}`);
    }

    const x509 = new X509Certificate(a1.certPem);
    const thumbprintSha1 = x509.fingerprint.replace(/:/g, '').toUpperCase();
    const cn = /CN=([^\n,]+)/.exec(x509.subject)?.[1] ?? a1.subject;
    const documentoTitular = /:(\d{11}|\d{14})\s*$/.exec(cn)?.[1] ?? '';

    if (documentoTitular.length === 14 && documentoTitular.slice(0, 8) !== emitente.cnpj.slice(0, 8)) {
      throw new BadRequestException('O certificado pertence a outro CNPJ (raiz diferente da do emitente)');
    }

    const pfxC = this.aes.cifrar(pfx, aadCertificado(emitenteId, 'pfx'));
    const senhaC = this.aes.cifrar(Buffer.from(senha, 'utf8'), aadCertificado(emitenteId, 'senha'));

    return this.prisma.$transaction(async (tx) => {
      await tx.certificado.updateMany({ where: { emitenteId, ativo: true }, data: { ativo: false } });
      const cert = await tx.certificado.upsert({
        where: { emitenteId_thumbprintSha1: { emitenteId, thumbprintSha1 } },
        create: {
          emitenteId,
          pfxCifrado: bytes(pfxC.dados),
          pfxIv: bytes(pfxC.iv),
          pfxAuthTag: bytes(pfxC.authTag),
          senhaCifrada: bytes(senhaC.dados),
          senhaIv: bytes(senhaC.iv),
          senhaAuthTag: bytes(senhaC.authTag),
          versaoChave: pfxC.versaoChave,
          titular: cn,
          documentoTitular,
          numeroSerie: x509.serialNumber,
          thumbprintSha1,
          validoDe: a1.issuedOn,
          validoAte: a1.expiresOn,
          ativo: true,
        },
        update: {
          pfxCifrado: bytes(pfxC.dados),
          pfxIv: bytes(pfxC.iv),
          pfxAuthTag: bytes(pfxC.authTag),
          senhaCifrada: bytes(senhaC.dados),
          senhaIv: bytes(senhaC.iv),
          senhaAuthTag: bytes(senhaC.authTag),
          versaoChave: pfxC.versaoChave,
          ativo: true,
        },
      });
      return {
        id: cert.id,
        titular: cert.titular,
        documentoTitular: cert.documentoTitular,
        validoDe: cert.validoDe,
        validoAte: cert.validoAte,
        thumbprintSha1: cert.thumbprintSha1,
      };
    });
  }

  listar(emitenteId: string) {
    return this.prisma.certificado.findMany({
      where: { emitenteId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, titular: true, validoDe: true, validoAte: true, ativo: true, thumbprintSha1: true },
    });
  }
}
