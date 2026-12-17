export type StatusNota = 'PENDENTE' | 'AUTORIZADA' | 'CANCELADA' | 'REJEITADA';
export type TipoPessoa = 'FISICA' | 'JURIDICA';

export interface Paginado<T> {
  total: number;
  pagina: number;
  porPagina: number;
  itens: T[];
}

export interface EmitenteResumo {
  id: string;
  razaoSocial: string;
  cnpj: string;
  municipio: string;
  uf: string;
}

export interface Emitente extends EmitenteResumo {
  nomeFantasia: string | null;
  inscricaoMunicipal: string | null;
  email: string | null;
  telefone: string | null;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string | null;
  bairro: string;
  codigoMunicipioIbge: string;
  opcaoSimplesNacional: number;
  regimeApuracaoSN: number | null;
  regimeEspecialTributacao: number;
  serieDpsPadrao: string;
  certificados: { id: string; titular: string; validoAte: string; thumbprintSha1: string }[];
  municipioNfse: MunicipioNfse | null;
}

export interface Cliente {
  id: string;
  tipoPessoa: TipoPessoa;
  documento: string;
  nome: string;
  nomeFantasia: string | null;
  inscricaoMunicipal: string | null;
  email: string | null;
  telefone: string | null;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string | null;
  bairro: string;
  codigoMunicipioIbge: string;
  municipio: string;
  uf: string;
  _count?: { notas: number };
}

export interface NotaResumo {
  id: string;
  clienteId: string | null;
  status: StatusNota;
  ambiente: 'HOMOLOGACAO' | 'PRODUCAO';
  numeroNfse: string | null;
  chaveAcesso: string | null;
  dataEmissao: string;
  competencia: string;
  valorServico: string;
  tomadorNome: string;
  tomadorDocumento: string;
  mensagemRejeicao: string | null;
}

export interface NotaEvento {
  id: string;
  tipo: string;
  codigoEvento: string;
  status: 'PENDENTE' | 'REGISTRADO' | 'REJEITADO';
  motivo: string;
  mensagemRejeicao: string | null;
  dataRegistro: string | null;
  createdAt: string;
}

export interface Nota extends NotaResumo {
  dpsId: string;
  dpsSerie: string;
  dpsNumero: string;
  dataAutorizacao: string | null;
  codigoTributacaoNacional: string;
  codigoTributacaoMunicipal: string | null;
  descricaoServico: string;
  codigoMunicipioPrestacao: string;
  aliquotaIss: string | null;
  valorIss: string | null;
  issRetido: boolean;
  valorLiquido: string | null;
  tomadorTipoPessoa: TipoPessoa;
  tomadorEmail: string | null;
  tomadorEndereco: Record<string, string | null>;
  codigoRejeicao: string | null;
  dpsXmlKey: string | null;
  nfseXmlKey: string | null;
  danfsePdfKey: string | null;
  eventos: NotaEvento[];
  cliente: { id: string; nome: string } | null;
}

export interface MunicipioNfse {
  codigoMunicipio: string;
  municipio: string;
  uf: string;
  cnpj: string | null;
  status: string | null;
  statusPersonalizado: string | null;
  convenio: string | null;
  aderenteAmbienteNacional: string | null;
  aderenteEmissorNacional: string | null;
  ativoNaBase: string | null;
  populacao: number | null;
}

export interface ListaMunicipios {
  disponivel: boolean;
  total: number;
  totalFiltrado: number;
  atualizadoNaFonteEm: string | null;
  baixadoEm: string | null;
  pagina: number;
  porPagina: number;
  itens: MunicipioNfse[];
}
