import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { parseNfseXml } from 'open-nfse';
import { Prisma, type NotaFiscal } from '../generated/prisma/client.js';
import { Ambiente, StatusEvento, StatusNota, TipoEvento } from '../generated/prisma/enums.js';
import { env } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { StorageService } from '../storage/storage.service.js';
import { chaveObjeto } from '../storage/storage-keys.js';
import { DanfseService } from '../danfse/danfse.service.js';
import { NfseService } from '../nfse/nfse.service.js';
import { SequenciaDpsService } from '../nfse/sequencia-dps.service.js';
import { assertDocumentoValido } from '../clientes/clientes.service.js';
import type { DadosDps, EnderecoTomador, MensagemSefin, TomadorSnapshot } from '../nfse/types.js';
import { CancelarNotaDto, EmitirNotaDto, QueryNotasDto } from './dto/nota.dto.js';

const ambienteAtual = (): Ambiente => (env.NFSE_ENV === 'producao' ? Ambiente.PRODUCAO : Ambiente.HOMOLOGACAO);
const resumo = (erros: MensagemSefin[]) => erros.map((e) => `[${e.codigo}] ${e.descricao}${e.complemento ? ` — ${e.complemento}` : ''}`).join(' | ');

@Injectable()
export class NotasService {
  private readonly logger = new Logger(NotasService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly nfse: NfseService,
    private readonly sequencia: SequenciaDpsService,
    private readonly danfse: DanfseService,
  ) {}

  // ---------------------------------------------------------------------------
  // Consulta
  // ---------------------------------------------------------------------------

  async listar(emitenteId: string, q: QueryNotasDto) {
    // Homologação e produção não se misturam: lista o ambiente configurado em NFSE_ENV
    const where: Prisma.NotaFiscalWhereInput = { emitenteId, ambiente: ambienteAtual() };
    if (q.clienteId) where.clienteId = q.clienteId;
    else if (q.avulsas) where.clienteId = null;
    if (q.status) where.status = q.status;
    if (q.de || q.ate) {
      where.competencia = {
        ...(q.de ? { gte: new Date(q.de) } : {}),
        ...(q.ate ? { lte: new Date(q.ate) } : {}),
      };
    }
    if (q.busca) {
      const t = q.busca.trim();
      where.OR = [
        { tomadorNome: { contains: t, mode: 'insensitive' } },
        { tomadorDocumento: { contains: t.replace(/[^0-9A-Za-z]/g, '').toUpperCase() || t } },
        { numeroNfse: t },
        { chaveAcesso: t },
      ];
    }
    const [total, itens] = await this.prisma.$transaction([
      this.prisma.notaFiscal.count({ where }),
      this.prisma.notaFiscal.findMany({
        where,
        orderBy: { dataEmissao: 'desc' },
        skip: (q.pagina - 1) * q.porPagina,
        take: q.porPagina,
        select: {
          id: true,
          clienteId: true,
          status: true,
          ambiente: true,
          numeroNfse: true,
          chaveAcesso: true,
          dataEmissao: true,
          competencia: true,
          valorServico: true,
          tomadorNome: true,
          tomadorDocumento: true,
          mensagemRejeicao: true,
        },
      }),
    ]);
    return { total, pagina: q.pagina, porPagina: q.porPagina, itens };
  }

  async obter(emitenteId: string, id: string) {
    const nota = await this.prisma.notaFiscal.findFirst({
      where: { id, emitenteId },
      include: { eventos: { orderBy: { createdAt: 'desc' } }, cliente: { select: { id: true, nome: true } } },
    });
    if (!nota) throw new NotFoundException('Nota não encontrada');
    return nota;
  }

  // ---------------------------------------------------------------------------
  // Emissão
  // ---------------------------------------------------------------------------

  async emitir(emitenteId: string, dto: EmitirNotaDto, idempotencyKey?: string) {
    if (idempotencyKey) {
      const anterior = await this.prisma.notaFiscal.findUnique({ where: { idempotencyKey } });
      if (anterior) {
        if (anterior.emitenteId !== emitenteId) throw new ConflictException('Idempotency-Key já utilizada');
        return this.obter(emitenteId, anterior.id);
      }
    }

    const emitente = await this.prisma.emitente.findUnique({ where: { id: emitenteId } });
    if (!emitente) throw new NotFoundException('Emitente não encontrado');

    const tomador = await this.resolverTomador(emitenteId, dto);
    const ambiente = ambienteAtual();
    const serie = dto.serie ?? emitente.serieDpsPadrao;
    const competencia = new Date(`${dto.competencia.slice(0, 10)}T12:00:00-03:00`);
    // Alguns segundos no passado: evita rejeição por dhEmi "no futuro" quando o relógio local está adiantado
    const dataEmissao = new Date(Date.now() - 10_000);
    const codigoMunicipioPrestacao = dto.servico.codigoMunicipioPrestacao ?? emitente.codigoMunicipioIbge;
    const numero = await this.sequencia.proximo(emitenteId, ambiente, serie);

    const dados: DadosDps = {
      emitente,
      serie,
      numero,
      dataEmissao,
      competencia,
      servico: { ...dto.servico, codigoMunicipioPrestacao },
      valores: {
        valorServico: dto.valores.valorServico,
        aliquotaIss: dto.valores.aliquotaIss,
        issRetido: dto.valores.issRetido,
        totalTributos: {
          ...(dto.valores.pTotTribSN !== undefined ? { pTotTribSN: dto.valores.pTotTribSN } : {}),
          ...(dto.valores.pTotTrib ? { pTotTrib: dto.valores.pTotTrib } : {}),
        },
      },
      tomador,
    };

    // 1) Monta, valida e assina (falhas aqui não consomem nada além do número)
    const preparada = await this.nfse.prepararDps(emitenteId, dados);

    // 2) Persiste PENDENTE + DPS assinada no R2 ANTES de enviar (rastreabilidade em caso de queda)
    const dpsXmlKey = await this.storage.salvar(
      chaveObjeto({ ambiente, clienteId: dto.clienteId ?? null, competencia, identificador: preparada.idDps, tipo: 'dps' }),
      preparada.dpsXmlAssinado,
      'application/xml',
    );
    const valorIss =
      dto.valores.aliquotaIss !== undefined ? Math.round(dto.valores.valorServico * dto.valores.aliquotaIss) / 100 : undefined;

    let nota: NotaFiscal;
    try {
      nota = await this.prisma.notaFiscal.create({
        data: {
          emitenteId,
          clienteId: dto.clienteId ?? null,
          ambiente,
          status: StatusNota.PENDENTE,
          idempotencyKey: idempotencyKey ?? null,
          dpsSerie: serie,
          dpsNumero: numero,
          dpsId: preparada.idDps,
          dataEmissao,
          competencia,
          codigoTributacaoNacional: dto.servico.codigoTributacaoNacional,
          codigoTributacaoMunicipal: dto.servico.codigoTributacaoMunicipal,
          codigoNbs: dto.servico.codigoNbs,
          descricaoServico: dto.servico.descricao,
          codigoMunicipioPrestacao,
          valorServico: new Prisma.Decimal(dto.valores.valorServico),
          aliquotaIss: dto.valores.aliquotaIss !== undefined ? new Prisma.Decimal(dto.valores.aliquotaIss) : null,
          valorIss: valorIss !== undefined ? new Prisma.Decimal(valorIss) : null,
          issRetido: dto.valores.issRetido,
          valorLiquido: new Prisma.Decimal(dto.valores.valorServico - (dto.valores.issRetido && valorIss ? valorIss : 0)),
          tomadorTipoPessoa: tomador.tipoPessoa,
          tomadorDocumento: tomador.documento,
          tomadorNome: tomador.nome,
          tomadorInscricaoMunicipal: tomador.inscricaoMunicipal ?? null,
          tomadorEmail: tomador.email ?? null,
          tomadorTelefone: tomador.telefone ?? null,
          tomadorEndereco: tomador.endereco as unknown as Prisma.InputJsonValue,
          dpsXmlKey,
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002' && idempotencyKey) {
        // Só é corrida de idempotência se a chave de fato já existir; outro P2002 sobe como erro
        const existente = await this.prisma.notaFiscal.findUnique({ where: { idempotencyKey } });
        if (existente && existente.emitenteId === emitenteId) return this.obter(emitenteId, existente.id);
      }
      throw err;
    }

    // 3) Envia
    const resultado = await this.nfse.enviarDps(preparada);

    if (resultado.tipo === 'INDETERMINADA') {
      await this.prisma.notaFiscal.update({
        where: { id: nota.id },
        data: { mensagemRejeicao: `Sem resposta da Sefin (${resultado.erro}). Use "reprocessar" para conferir.` },
      });
      return this.obter(emitenteId, nota.id);
    }

    const r = resultado.resposta;
    if (!r.ok) {
      await this.prisma.notaFiscal.update({
        where: { id: nota.id },
        data: {
          status: StatusNota.REJEITADA,
          codigoRejeicao: r.erros[0]?.codigo,
          mensagemRejeicao: resumo(r.erros),
          respostaSefin: r.bruto as Prisma.InputJsonValue,
        },
      });
      return this.obter(emitenteId, nota.id);
    }

    await this.concluirAutorizacao(nota, r.chaveAcesso, r.nfseXml, r.bruto, r.dataProcessamento);
    return this.obter(emitenteId, nota.id);
  }

  /** Para notas PENDENTES (timeout): consulta a Sefin pela DPS e conclui se já foi autorizada. */
  async reprocessar(emitenteId: string, id: string) {
    const nota = await this.obter(emitenteId, id);
    if (nota.status !== StatusNota.PENDENTE) throw new BadRequestException(`Nota está ${nota.status}; nada a reprocessar`);
    this.assertMesmoAmbiente(nota);
    const r = await this.nfse.reconciliar(emitenteId, nota.dpsId);
    if (!r) {
      await this.prisma.notaFiscal.update({
        where: { id },
        data: {
          status: StatusNota.REJEITADA,
          mensagemRejeicao: 'A Sefin não possui NFS-e para esta DPS (não foi processada). Emita novamente.',
        },
      });
    } else {
      await this.concluirAutorizacao(nota, r.chaveAcesso, r.nfseXml, { reconciliado: true });
    }
    return this.obter(emitenteId, id);
  }

  private async concluirAutorizacao(nota: NotaFiscal, chaveAcesso: string, nfseXml: string, bruto: unknown, dataProc?: Date) {
    const base = { ambiente: nota.ambiente, clienteId: nota.clienteId, competencia: nota.competencia, identificador: chaveAcesso };
    const nfseXmlKey = await this.storage.salvar(chaveObjeto({ ...base, tipo: 'nfse' }), nfseXml, 'application/xml');
    // DPS assinada também com o nome da chave (a original, nomeada pelo Id da DPS, é mantida)
    const dpsXmlKey = nota.dpsXmlKey
      ? await this.storage.copiar(nota.dpsXmlKey, chaveObjeto({ ...base, tipo: 'dps' })).catch(() => nota.dpsXmlKey)
      : null;

    let numeroNfse: string | undefined;
    let dataAutorizacao = dataProc;
    try {
      const parsed = parseNfseXml(nfseXml);
      numeroNfse = parsed.infNFSe.nNFSe;
      dataAutorizacao ??= parsed.infNFSe.dhProc;
    } catch (err) {
      this.logger.error(`XML da NFS-e ${chaveAcesso} não pôde ser lido: ${(err as Error).message}`);
    }

    const danfsePdfKey = await this.gerarPdf(nota, chaveAcesso, nfseXml).catch((err: Error) => {
      // A nota já está autorizada: falha no PDF não pode desfazer isso. O download gera sob demanda.
      this.logger.error(`DANFSe de ${chaveAcesso} não gerado: ${err.message}`);
      return null;
    });

    await this.prisma.notaFiscal.update({
      where: { id: nota.id },
      data: {
        status: StatusNota.AUTORIZADA,
        chaveAcesso,
        numeroNfse,
        dataAutorizacao: dataAutorizacao ?? new Date(),
        nfseXmlKey,
        danfsePdfKey,
        dpsXmlKey,
        codigoRejeicao: null,
        mensagemRejeicao: null,
        respostaSefin: bruto as Prisma.InputJsonValue,
      },
    });
  }

  private async gerarPdf(nota: Pick<NotaFiscal, 'ambiente' | 'clienteId' | 'competencia'>, chaveAcesso: string, nfseXml: string, cancelada = false) {
    const pdf = await this.danfse.gerar(nfseXml, { cancelada });
    return this.storage.salvar(
      chaveObjeto({ ambiente: nota.ambiente, clienteId: nota.clienteId, competencia: nota.competencia, identificador: chaveAcesso, tipo: 'pdf' }),
      pdf,
      'application/pdf',
    );
  }

  private async resolverTomador(emitenteId: string, dto: EmitirNotaDto): Promise<TomadorSnapshot> {
    if (dto.clienteId) {
      const c = await this.prisma.cliente.findFirst({ where: { id: dto.clienteId, emitenteId, deletedAt: null } });
      if (!c) throw new NotFoundException('Cliente não encontrado');
      return {
        tipoPessoa: c.tipoPessoa,
        documento: c.documento,
        nome: c.nome,
        inscricaoMunicipal: c.inscricaoMunicipal,
        email: c.email,
        telefone: c.telefone,
        endereco: {
          cep: c.cep,
          logradouro: c.logradouro,
          numero: c.numero,
          complemento: c.complemento,
          bairro: c.bairro,
          codigoMunicipioIbge: c.codigoMunicipioIbge,
          municipio: c.municipio,
          uf: c.uf,
        },
      };
    }
    const t = dto.tomador;
    if (!t) throw new BadRequestException('Informe clienteId (nota vinculada) ou tomador (nota avulsa)');
    assertDocumentoValido(t.tipoPessoa, t.documento);
    const endereco: EnderecoTomador = {
      cep: t.cep,
      logradouro: t.logradouro,
      numero: t.numero,
      complemento: t.complemento ?? null,
      bairro: t.bairro,
      codigoMunicipioIbge: t.codigoMunicipioIbge,
      municipio: t.municipio,
      uf: t.uf,
    };
    return {
      tipoPessoa: t.tipoPessoa,
      documento: t.documento,
      nome: t.nome,
      inscricaoMunicipal: t.inscricaoMunicipal ?? null,
      email: t.email ?? null,
      telefone: t.telefone ?? null,
      endereco,
    };
  }

  // ---------------------------------------------------------------------------
  // Cancelamento
  // ---------------------------------------------------------------------------

  async cancelar(emitenteId: string, id: string, dto: CancelarNotaDto) {
    const nota = await this.obter(emitenteId, id);
    if (nota.status !== StatusNota.AUTORIZADA || !nota.chaveAcesso) {
      throw new BadRequestException(`Só é possível cancelar nota AUTORIZADA (atual: ${nota.status})`);
    }
    this.assertMesmoAmbiente(nota);
    const recente = nota.eventos.find(
      (e) => e.tipo === TipoEvento.CANCELAMENTO && e.status === StatusEvento.PENDENTE && Date.now() - e.createdAt.getTime() < 60_000,
    );
    if (recente) throw new ConflictException('Já existe um pedido de cancelamento em andamento para esta nota');
    const emitente = await this.prisma.emitente.findUniqueOrThrow({ where: { id: emitenteId } });

    // 1) Monta, valida e assina ANTES de registrar o evento: falhas aqui não deixam lixo PENDENTE
    const preparado = await this.nfse.prepararCancelamento(emitenteId, {
      chaveAcesso: nota.chaveAcesso,
      cnpjAutor: emitente.cnpj,
      codigoMotivo: dto.codigoMotivo,
      motivo: dto.motivo,
    });
    const base = { ambiente: nota.ambiente, clienteId: nota.clienteId, competencia: nota.competencia, identificador: nota.chaveAcesso };
    const pedidoXmlKey = await this.storage.salvar(chaveObjeto({ ...base, tipo: 'evento-pedido' }), preparado.pedidoXmlAssinado, 'application/xml');

    const evento = await this.prisma.notaEvento.create({
      data: {
        notaFiscalId: id,
        tipo: TipoEvento.CANCELAMENTO,
        codigoEvento: '101101',
        codigoMotivo: dto.codigoMotivo,
        motivo: dto.motivo,
        pedidoXmlKey,
      },
    });

    // 2) Envia
    let resultado: Awaited<ReturnType<NfseService['enviarCancelamento']>>;
    try {
      resultado = await this.nfse.enviarCancelamento(preparado);
    } catch (err) {
      await this.prisma.notaEvento.update({
        where: { id: evento.id },
        data: { status: StatusEvento.REJEITADO, mensagemRejeicao: `Erro local: ${(err as Error).message}` },
      });
      throw err;
    }

    if (resultado.tipo === 'INDETERMINADO') {
      // Fica PENDENTE: a Sefin pode ter registrado. Nova tentativa é liberada após 1 minuto;
      // se o evento já existir, a Sefin rejeita e a mensagem dela aparece no histórico.
      await this.prisma.notaEvento.update({
        where: { id: evento.id },
        data: { mensagemRejeicao: `Sem resposta da Sefin (${resultado.erro}). Confira no Portal Nacional ou tente de novo em 1 minuto.` },
      });
      throw new UnprocessableEntityException('A Sefin não respondeu ao pedido de cancelamento. Confira o status e tente novamente em 1 minuto.');
    }

    const r = resultado.resposta;
    if (!r.ok) {
      await this.prisma.notaEvento.update({
        where: { id: evento.id },
        data: {
          status: StatusEvento.REJEITADO,
          codigoRejeicao: r.erros[0]?.codigo,
          mensagemRejeicao: resumo(r.erros),
          respostaSefin: r.bruto as Prisma.InputJsonValue,
        },
      });
      throw new UnprocessableEntityException({ message: 'Cancelamento rejeitado pela Sefin', erros: r.erros });
    }

    const eventoXmlKey = await this.storage
      .salvar(chaveObjeto({ ...base, tipo: 'evento' }), r.eventoXml, 'application/xml')
      .catch((err: Error) => {
        this.logger.error(`XML do evento de ${nota.chaveAcesso} não salvo no R2: ${err.message}`);
        return null;
      });
    await this.prisma.$transaction([
      this.prisma.notaEvento.updateMany({
        where: { notaFiscalId: id, tipo: TipoEvento.CANCELAMENTO, status: StatusEvento.PENDENTE, NOT: { id: evento.id } },
        data: { status: StatusEvento.REJEITADO, mensagemRejeicao: 'Substituído por pedido registrado com sucesso' },
      }),
      this.prisma.notaEvento.update({
        where: { id: evento.id },
        data: { eventoXmlKey, status: StatusEvento.REGISTRADO, dataRegistro: new Date(), mensagemRejeicao: null, respostaSefin: r.bruto as Prisma.InputJsonValue },
      }),
      this.prisma.notaFiscal.update({ where: { id }, data: { status: StatusNota.CANCELADA } }),
    ]);

    // DANFSe atualizado com a marca de cancelada (melhor esforço)
    if (nota.nfseXmlKey) {
      try {
        const xml = (await this.storage.ler(nota.nfseXmlKey)).toString('utf8');
        const key = await this.gerarPdf(nota, nota.chaveAcesso, xml, true);
        await this.prisma.notaFiscal.update({ where: { id }, data: { danfsePdfKey: key } });
      } catch (err) {
        this.logger.warn(`DANFSe cancelado de ${nota.chaveAcesso} não regenerado: ${(err as Error).message}`);
      }
    }
    return this.obter(emitenteId, id);
  }

  /** A API só fala com a Sefin do NFSE_ENV atual: operar nota de outro ambiente daria resultado errado. */
  private assertMesmoAmbiente(nota: Pick<NotaFiscal, 'ambiente'>) {
    if (nota.ambiente !== ambienteAtual()) {
      throw new BadRequestException(`Nota emitida em ${nota.ambiente}; a API está configurada para ${ambienteAtual()} (NFSE_ENV).`);
    }
  }

  // ---------------------------------------------------------------------------
  // Download (Signed URL do R2)
  // ---------------------------------------------------------------------------

  async download(emitenteId: string, id: string, tipo: 'pdf' | 'xml' | 'dps') {
    const nota = await this.obter(emitenteId, id);
    const nomeBase = nota.numeroNfse ? `NFSe-${nota.numeroNfse}` : nota.dpsId;
    let key: string | null;
    let nome: string;

    if (tipo === 'dps') {
      key = nota.dpsXmlKey;
      nome = `${nota.dpsId}.xml`;
    } else if (tipo === 'xml') {
      key = nota.nfseXmlKey;
      nome = `${nomeBase}.xml`;
    } else {
      key = nota.danfsePdfKey;
      nome = `${nomeBase}.pdf`;
      if (!key && nota.nfseXmlKey && nota.chaveAcesso) {
        const xml = (await this.storage.ler(nota.nfseXmlKey)).toString('utf8');
        key = await this.gerarPdf(nota, nota.chaveAcesso, xml, nota.status === StatusNota.CANCELADA);
        await this.prisma.notaFiscal.update({ where: { id }, data: { danfsePdfKey: key } });
      }
    }
    if (!key) throw new NotFoundException(`Arquivo "${tipo}" indisponível para esta nota (status ${nota.status})`);
    return {
      url: await this.storage.urlAssinada(key, nome),
      expiraEm: new Date(Date.now() + env.R2_SIGNED_URL_TTL_SECONDS * 1000).toISOString(),
    };
  }
}
