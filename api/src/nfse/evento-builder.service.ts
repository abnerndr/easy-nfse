import { BadRequestException, Injectable } from '@nestjs/common';
import { buildCancelamentoXml, JustificativaCancelamento, TipoAmbienteDps, validatePedRegEventoXml } from 'open-nfse';
import { env } from '../config/env.js';
import { tpAmb } from '../config/nfse-endpoints.js';

export interface DadosCancelamento {
  chaveAcesso: string;
  cnpjAutor: string;
  /** 1 = Erro na emissão, 2 = Serviço não prestado, 9 = Outros */
  codigoMotivo: 1 | 2 | 9;
  motivo: string;
}

/** Monta o pedido de registro de evento (pedRegEvento) de cancelamento — e101101. */
@Injectable()
export class EventoBuilderService {
  async cancelamento(d: DadosCancelamento): Promise<string> {
    let xml: string;
    try {
      xml = buildCancelamentoXml(
        {
          chaveAcesso: d.chaveAcesso,
          autor: { CNPJ: d.cnpjAutor },
          cMotivo: String(d.codigoMotivo) as JustificativaCancelamento,
          xMotivo: d.motivo,
          tpAmb: tpAmb() === '1' ? TipoAmbienteDps.Producao : TipoAmbienteDps.Homologacao,
          verAplic: env.NFSE_VER_APLIC,
        },
        { layout: env.NFSE_LAYOUT },
      );
    } catch (err) {
      throw new BadRequestException(`Pedido de cancelamento inválido: ${(err as Error).message}`);
    }
    const v = await validatePedRegEventoXml(xml, { layout: env.NFSE_LAYOUT, throwOnInvalid: false });
    if (!v.valid) {
      throw new BadRequestException({ message: 'Pedido de evento não passou no XSD', violacoes: v.violations });
    }
    return xml;
  }
}
