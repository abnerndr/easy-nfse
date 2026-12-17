import type { Emitente } from '../generated/prisma/client.js';

export interface EnderecoTomador {
  cep: string;
  logradouro: string;
  numero: string;
  complemento?: string | null;
  bairro: string;
  codigoMunicipioIbge: string;
  municipio: string;
  uf: string;
}

export interface TomadorSnapshot {
  tipoPessoa: 'FISICA' | 'JURIDICA';
  documento: string;
  nome: string;
  inscricaoMunicipal?: string | null;
  email?: string | null;
  telefone?: string | null;
  endereco: EnderecoTomador;
}

export interface TotalTributos {
  /** Percentual aproximado do Simples Nacional (ME/EPP). */
  pTotTribSN?: number;
  /** Percentuais aproximados federal/estadual/municipal (Não optante). */
  pTotTrib?: { federal: number; estadual: number; municipal: number };
}

export interface DadosDps {
  emitente: Emitente;
  serie: string;
  numero: bigint;
  dataEmissao: Date;
  competencia: Date;
  servico: {
    codigoTributacaoNacional: string;
    codigoTributacaoMunicipal?: string;
    codigoNbs?: string;
    descricao: string;
    codigoMunicipioPrestacao: string;
  };
  valores: {
    valorServico: number;
    aliquotaIss?: number;
    issRetido: boolean;
    totalTributos?: TotalTributos;
  };
  tomador: TomadorSnapshot;
}

export interface MensagemSefin {
  codigo: string;
  descricao: string;
  complemento?: string;
}

export type RespostaEmissao =
  | {
      ok: true;
      chaveAcesso: string;
      nfseXml: string;
      dataProcessamento?: Date;
      alertas: MensagemSefin[];
      bruto: unknown;
    }
  | { ok: false; httpStatus: number; erros: MensagemSefin[]; bruto: unknown };

export type RespostaEvento =
  | { ok: true; eventoXml: string; bruto: unknown }
  | { ok: false; httpStatus: number; erros: MensagemSefin[]; bruto: unknown };
