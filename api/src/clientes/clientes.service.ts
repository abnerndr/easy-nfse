import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { validateCnpj, validateCpf } from 'open-nfse';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateClienteDto, QueryClientesDto, UpdateClienteDto } from './dto/cliente.dto.js';

export function assertDocumentoValido(tipoPessoa: 'FISICA' | 'JURIDICA', documento: string): void {
  const ok = tipoPessoa === 'FISICA' ? documento.length === 11 && safe(() => validateCpf(documento)) : documento.length === 14 && safe(() => validateCnpj(documento));
  if (!ok) throw new BadRequestException(tipoPessoa === 'FISICA' ? 'CPF inválido' : 'CNPJ inválido');
}

/** validateCpf/validateCnpj da open-nfse lançam erro (ou retornam false) quando inválido. */
function safe(fn: () => unknown): boolean {
  try {
    return fn() !== false;
  } catch {
    return false;
  }
}

@Injectable()
export class ClientesService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(emitenteId: string, q: QueryClientesDto) {
    const where: Prisma.ClienteWhereInput = { emitenteId, deletedAt: null };
    if (q.busca) {
      const termo = q.busca.trim();
      where.OR = [
        { nome: { contains: termo, mode: 'insensitive' } },
        { nomeFantasia: { contains: termo, mode: 'insensitive' } },
        { documento: { contains: termo.replace(/[^0-9A-Za-z]/g, '').toUpperCase() || termo } },
      ];
    }
    const [total, itens] = await this.prisma.$transaction([
      this.prisma.cliente.count({ where }),
      this.prisma.cliente.findMany({
        where,
        orderBy: { nome: 'asc' },
        skip: (q.pagina - 1) * q.porPagina,
        take: q.porPagina,
        include: { _count: { select: { notas: true } } },
      }),
    ]);
    return { total, pagina: q.pagina, porPagina: q.porPagina, itens };
  }

  async obter(emitenteId: string, id: string) {
    const c = await this.prisma.cliente.findFirst({ where: { id, emitenteId, deletedAt: null } });
    if (!c) throw new NotFoundException('Cliente não encontrado');
    return c;
  }

  async criar(emitenteId: string, dto: CreateClienteDto) {
    assertDocumentoValido(dto.tipoPessoa, dto.documento);
    const existente = await this.prisma.cliente.findUnique({
      where: { emitenteId_documento: { emitenteId, documento: dto.documento } },
    });
    if (existente && !existente.deletedAt) throw new ConflictException('Já existe cliente com este CPF/CNPJ');
    if (existente) {
      // Reativa o cadastro excluído em vez de duplicar (unique emitente+documento)
      return this.prisma.cliente.update({
        where: { id: existente.id },
        // Campos opcionais não informados são limpos: o cadastro reativado não herda dados antigos
        data: { nomeFantasia: null, inscricaoMunicipal: null, email: null, telefone: null, complemento: null, ...dto, deletedAt: null },
      });
    }
    return this.prisma.cliente.create({ data: { ...dto, emitenteId } });
  }

  async atualizar(emitenteId: string, id: string, dto: UpdateClienteDto) {
    await this.obter(emitenteId, id);
    return this.prisma.cliente.update({ where: { id }, data: dto });
  }

  /** Soft delete: as notas continuam vinculadas e consultáveis. */
  async remover(emitenteId: string, id: string) {
    await this.obter(emitenteId, id);
    await this.prisma.cliente.update({ where: { id }, data: { deletedAt: new Date() } });
  }
}
