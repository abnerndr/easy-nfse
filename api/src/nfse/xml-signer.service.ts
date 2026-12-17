import { Injectable } from '@nestjs/common';
import { signDpsXml, signPedRegEventoXml, type A1Certificate } from 'open-nfse';

/**
 * XMLDSig conforme o padrão da NFS-e Nacional:
 * RSA-SHA256, digest SHA-256, transforms enveloped-signature + exc-c14n,
 * Reference URI = #Id do elemento assinado (infDPS / infPedReg), KeyInfo com X509.
 */
@Injectable()
export class XmlSignerService {
  assinarDps(xml: string, certificado: A1Certificate): string {
    return signDpsXml(xml, certificado);
  }

  assinarEvento(xml: string, certificado: A1Certificate): string {
    return signPedRegEventoXml(xml, certificado);
  }
}
