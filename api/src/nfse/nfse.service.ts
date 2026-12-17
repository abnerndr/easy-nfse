import { Injectable, Logger } from '@nestjs/common';
import type { A1Certificate } from 'open-nfse';
import { PfxLoaderService } from '../certificados/pfx-loader.service.js';
import { DpsBuilderService } from './dps-builder.service.js';
import { EventoBuilderService, type DadosCancelamento } from './evento-builder.service.js';
import { SefinClientService, SefinIndisponivelError } from './sefin-client.service.js';
import { XmlSignerService } from './xml-signer.service.js';
import type { DadosDps, RespostaEmissao, RespostaEvento } from './types.js';

export type ResultadoEmissao =
  | { tipo: 'RESPONDIDA'; idDps: string; dpsXmlAssinado: string; resposta: RespostaEmissao }
  /** Sem resposta (timeout/rede/5xx): a DPS pode ter sido autorizada — reconciliar depois. */
  | { tipo: 'INDETERMINADA'; idDps: string; dpsXmlAssinado: string; erro: string };

export interface DpsPreparada {
  idDps: string;
  dpsXmlAssinado: string;
  a1: A1Certificate;
  certificadoId: string;
}

export interface CancelamentoPreparado {
  chaveAcesso: string;
  pedidoXmlAssinado: string;
  a1: A1Certificate;
  certificadoId: string;
}

export type ResultadoEvento =
  | { tipo: 'RESPONDIDO'; pedidoXmlAssinado: string; resposta: RespostaEvento }
  | { tipo: 'INDETERMINADO'; pedidoXmlAssinado: string; erro: string };

/** Orquestra a integração fiscal: monta → valida (XSD) → assina → GZip/Base64 → envia (mTLS). */
@Injectable()
export class NfseService {
  private readonly logger = new Logger(NfseService.name);

  constructor(
    private readonly pfx: PfxLoaderService,
    private readonly dpsBuilder: DpsBuilderService,
    private readonly eventoBuilder: EventoBuilderService,
    private readonly signer: XmlSignerService,
    private readonly sefin: SefinClientService,
  ) {}

  /** Etapa 1: monta, valida no XSD e assina. Nada é enviado. */
  async prepararDps(emitenteId: string, dados: DadosDps): Promise<DpsPreparada> {
    const { a1, certificadoId } = await this.pfx.carregarAtivo(emitenteId);
    const { idDps, xml } = await this.dpsBuilder.montar(dados);
    return { idDps, dpsXmlAssinado: this.signer.assinarDps(xml, a1), a1, certificadoId };
  }

  /** Etapa 2: envia a DPS assinada (GZip + Base64, mTLS). */
  async enviarDps(p: DpsPreparada): Promise<ResultadoEmissao> {
    const { idDps, dpsXmlAssinado } = p;
    try {
      const resposta = await this.sefin.emitir(dpsXmlAssinado, p.a1, p.certificadoId);
      return { tipo: 'RESPONDIDA', idDps, dpsXmlAssinado, resposta };
    } catch (err) {
      if (err instanceof SefinIndisponivelError) {
        this.logger.warn(`Emissão ${idDps} indeterminada: ${err.message}`);
        return { tipo: 'INDETERMINADA', idDps, dpsXmlAssinado, erro: err.message };
      }
      throw err;
    }
  }

  /** Após timeout: descobre se a DPS virou NFS-e e, se sim, baixa o XML autorizado. */
  async reconciliar(emitenteId: string, idDps: string): Promise<{ chaveAcesso: string; nfseXml: string } | null> {
    const { a1, certificadoId } = await this.pfx.carregarAtivo(emitenteId);
    const chave = await this.sefin.consultarChavePorDps(idDps, a1, certificadoId);
    if (!chave) return null;
    return { chaveAcesso: chave, nfseXml: await this.sefin.baixarNfseXml(chave, a1, certificadoId) };
  }

  /** Monta, valida (XSD) e assina o pedido de cancelamento. Nada é enviado. */
  async prepararCancelamento(emitenteId: string, dados: DadosCancelamento): Promise<CancelamentoPreparado> {
    const { a1, certificadoId } = await this.pfx.carregarAtivo(emitenteId);
    const pedido = await this.eventoBuilder.cancelamento(dados);
    return { chaveAcesso: dados.chaveAcesso, pedidoXmlAssinado: this.signer.assinarEvento(pedido, a1), a1, certificadoId };
  }

  async enviarCancelamento(p: CancelamentoPreparado): Promise<ResultadoEvento> {
    try {
      const resposta = await this.sefin.registrarEvento(p.chaveAcesso, p.pedidoXmlAssinado, p.a1, p.certificadoId);
      return { tipo: 'RESPONDIDO', pedidoXmlAssinado: p.pedidoXmlAssinado, resposta };
    } catch (err) {
      if (err instanceof SefinIndisponivelError) return { tipo: 'INDETERMINADO', pedidoXmlAssinado: p.pedidoXmlAssinado, erro: err.message };
      throw err;
    }
  }
}
