import { anoMes } from '../common/utils/digits.js';

export type TipoArquivo = 'dps' | 'nfse' | 'pdf' | 'evento-pedido' | 'evento';

const SUFIXO: Record<TipoArquivo, string> = {
  dps: '-dps.xml',
  nfse: '.xml',
  pdf: '.pdf',
  'evento-pedido': '-cancelamento-pedido.xml',
  evento: '-cancelamento.xml',
};

/**
 * clientes/{clienteId}/{aaaa-mm}/{chaveAcesso}.(xml|pdf)
 * avulsas/{aaaa-mm}/{chaveAcesso}.(xml|pdf)
 * A DPS assinada é salva antes de existir chave (com o Id da DPS) e copiada para
 * {chave}-dps.xml após a autorização. Em homologação tudo fica sob homologacao/.
 */
export function chaveObjeto(p: {
  ambiente: 'HOMOLOGACAO' | 'PRODUCAO';
  clienteId: string | null;
  competencia: Date;
  identificador: string;
  tipo: TipoArquivo;
}): string {
  const pasta = p.clienteId ? `clientes/${p.clienteId}` : 'avulsas';
  // Homologação fica isolada em homologacao/: Ids de DPS se repetem entre ambientes
  const prefixo = p.ambiente === 'HOMOLOGACAO' ? 'homologacao/' : '';
  return `${prefixo}${pasta}/${anoMes(p.competencia)}/${p.identificador}${SUFIXO[p.tipo]}`;
}
