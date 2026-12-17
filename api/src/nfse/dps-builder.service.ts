import { BadRequestException, Injectable } from '@nestjs/common';
import {
  buildDps,
  buildDpsXml,
  OpcaoSimplesNacional,
  RegimeApuracaoSimplesNacional,
  RegimeEspecialTributacao,
  TipoAmbienteDps,
  TipoRetISSQN,
  validateDpsXml,
  type BuildDpsParams,
  type DPS,
  type TomadorInput,
  type ValoresInput,
} from 'open-nfse';
import { env } from '../config/env.js';
import { tpAmb } from '../config/nfse-endpoints.js';
import type { DadosDps } from './types.js';

export interface DpsMontada {
  dps: DPS;
  idDps: string;
  /** XML ainda NÃO assinado, já validado contra o XSD do leiaute. */
  xml: string;
}

/**
 * Converte os dados do domínio (Prisma) para a DPS do leiaute configurado
 * (NFSE_LAYOUT) e valida contra o XSD oficial empacotado na open-nfse.
 */
@Injectable()
export class DpsBuilderService {
  async montar(d: DadosDps): Promise<DpsMontada> {
    const params = this.toParams(d);
    let dps: DPS;
    try {
      dps = buildDps(params);
    } catch (err) {
      // RuleViolationError traz o código da regra (ex.: E0712) na mensagem
      throw new BadRequestException(`DPS inválida: ${(err as Error).message}`);
    }

    const xml = buildDpsXml(dps);
    const validacao = await validateDpsXml(xml, { layout: env.NFSE_LAYOUT, throwOnInvalid: false });
    if (!validacao.valid) {
      throw new BadRequestException({
        message: 'DPS não passou na validação do XSD',
        violacoes: validacao.violations,
      });
    }
    return { dps, idDps: dps.infDPS.Id, xml };
  }

  private toParams(d: DadosDps): BuildDpsParams {
    const e = d.emitente;
    const t = d.tomador;

    const tomador: TomadorInput = {
      documento: t.tipoPessoa === 'FISICA' ? { CPF: t.documento } : { CNPJ: t.documento },
      nome: t.nome,
      ...(t.inscricaoMunicipal ? { inscricaoMunicipal: t.inscricaoMunicipal } : {}),
      ...(t.email ? { email: t.email } : {}),
      ...(t.telefone ? { fone: t.telefone } : {}),
      endereco: {
        codMunicipio: t.endereco.codigoMunicipioIbge,
        cep: t.endereco.cep,
        logradouro: t.endereco.logradouro,
        numero: t.endereco.numero,
        bairro: t.endereco.bairro,
        ...(t.endereco.complemento ? { complemento: t.endereco.complemento } : {}),
      },
    };

    const tot = d.valores.totalTributos;
    const valores: ValoresInput = {
      vServ: d.valores.valorServico,
      ...(d.valores.aliquotaIss !== undefined ? { aliqIss: d.valores.aliquotaIss } : {}),
      tpRetISSQN: d.valores.issRetido ? TipoRetISSQN.RetidoPeloTomador : TipoRetISSQN.NaoRetido,
      ...(tot?.pTotTribSN !== undefined ? { pTotTribSN: tot.pTotTribSN } : {}),
      ...(tot?.pTotTrib
        ? {
            pTotTrib: {
              pTotTribFed: tot.pTotTrib.federal,
              pTotTribEst: tot.pTotTrib.estadual,
              pTotTribMun: tot.pTotTrib.municipal,
            },
          }
        : {}),
    };

    return {
      layout: env.NFSE_LAYOUT,
      tpAmb: tpAmb() === '1' ? TipoAmbienteDps.Producao : TipoAmbienteDps.Homologacao,
      verAplic: env.NFSE_VER_APLIC,
      serie: d.serie,
      nDPS: d.numero.toString(),
      dhEmi: d.dataEmissao,
      dCompet: d.competencia,
      emitente: {
        cnpj: e.cnpj,
        codMunicipio: e.codigoMunicipioIbge,
        ...(e.inscricaoMunicipal ? { inscricaoMunicipal: e.inscricaoMunicipal } : {}),
        ...(e.email ? { email: e.email } : {}),
        ...(e.telefone ? { fone: e.telefone } : {}),
        regime: {
          opSimpNac: String(e.opcaoSimplesNacional) as OpcaoSimplesNacional,
          regEspTrib: String(e.regimeEspecialTributacao) as RegimeEspecialTributacao,
          ...(e.regimeApuracaoSN ? { regApTribSN: String(e.regimeApuracaoSN) as RegimeApuracaoSimplesNacional } : {}),
        },
      },
      servico: {
        cTribNac: d.servico.codigoTributacaoNacional,
        descricao: d.servico.descricao,
        codMunicipioPrestacao: d.servico.codigoMunicipioPrestacao,
        ...(d.servico.codigoTributacaoMunicipal ? { cTribMun: d.servico.codigoTributacaoMunicipal } : {}),
        ...(d.servico.codigoNbs ? { cNBS: d.servico.codigoNbs } : {}),
      },
      valores,
      tomador,
    } as BuildDpsParams;
  }
}
