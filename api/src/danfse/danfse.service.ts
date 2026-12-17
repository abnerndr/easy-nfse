import { Injectable } from '@nestjs/common';
import { gerarDanfse, parseNfseXml } from 'open-nfse';

/**
 * Gera o DANFSe localmente a partir do XML autorizado (layout da NT 008, via open-nfse,
 * licença MIT). Em Produção Restrita o PDF traz "NFS-e SEM VALIDADE JURÍDICA".
 */
@Injectable()
export class DanfseService {
  async gerar(nfseXml: string, opcoes: { cancelada?: boolean } = {}): Promise<Buffer> {
    const nfse = parseNfseXml(nfseXml);
    return gerarDanfse(nfse, opcoes.cancelada ? { situacao: 'cancelada' } : {});
  }
}
