import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { MunicipiosService } from '../municipios/municipios.service.js';
import { CreateEmitenteDto, UpdateEmitenteDto } from './dto/emitente.dto.js';

@Injectable()
export class EmitentesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly municipios: MunicipiosService,
  ) {}

  listar() {
    return this.prisma.emitente.findMany({
      where: { ativo: true },
      orderBy: { razaoSocial: 'asc' },
      select: { id: true, razaoSocial: true, cnpj: true, municipio: true, uf: true },
    });
  }

  async obter(id: string) {
    const e = await this.prisma.emitente.findUnique({
      where: { id },
      include: {
        certificados: {
          where: { ativo: true },
          select: { id: true, titular: true, validoAte: true, thumbprintSha1: true },
        },
      },
    });
    if (!e) throw new NotFoundException('Emitente não encontrado');
    // Situação do município do prestador na NFS-e Nacional (null = lista não baixada / código fora da lista)
    return { ...e, municipioNfse: this.municipios.buscar(e.codigoMunicipioIbge) };
  }

  async criar(dto: CreateEmitenteDto) {
    const existe = await this.prisma.emitente.findUnique({ where: { cnpj: dto.cnpj } });
    if (existe) throw new ConflictException('Já existe emitente com este CNPJ');
    return this.prisma.emitente.create({ data: dto });
  }

  async atualizar(id: string, dto: UpdateEmitenteDto) {
    await this.obter(id);
    return this.prisma.emitente.update({ where: { id }, data: dto });
  }
}
