import { env } from './env.js';

/**
 * URLs base da NFS-e Nacional.
 * - Leiaute 1.01 (nt004): Sefin em /SefinNacional.
 * - Leiaute 1.02 (nt009): em Produção a Sefin usa o endpoint /v2; na Produção
 *   Restrita os releases da NT 009 ficam no endpoint atual.
 * Qualquer valor pode ser sobrescrito por NFSE_SEFIN_URL / NFSE_ADN_URL.
 */
const BASES = {
  homologacao: {
    sefin: 'https://sefin.producaorestrita.nfse.gov.br/SefinNacional',
    adn: 'https://adn.producaorestrita.nfse.gov.br/contribuintes',
  },
  producao: {
    sefin: 'https://sefin.nfse.gov.br/SefinNacional',
    adn: 'https://adn.nfse.gov.br/contribuintes',
  },
} as const;

export interface NfseEndpoints {
  sefin: string;
  adn: string;
}

export function nfseEndpoints(): NfseEndpoints {
  const base = BASES[env.NFSE_ENV];
  const sefinPadrao =
    env.NFSE_ENV === 'producao' && env.NFSE_LAYOUT === 'nt009' ? 'https://sefin.nfse.gov.br/v2' : base.sefin;
  return {
    sefin: env.NFSE_SEFIN_URL ?? sefinPadrao,
    adn: env.NFSE_ADN_URL ?? base.adn,
  };
}

/** tpAmb da DPS: 1 = Produção, 2 = Homologação (Produção Restrita). */
export function tpAmb(): '1' | '2' {
  return env.NFSE_ENV === 'producao' ? '1' : '2';
}
