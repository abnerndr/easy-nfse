import { Injectable, Logger } from '@nestjs/common';
import { Agent, request } from 'node:https';
import { gunzipSync, gzipSync } from 'node:zlib';
import type { A1Certificate } from 'open-nfse';
import { env } from '../config/env.js';
import { nfseEndpoints } from '../config/nfse-endpoints.js';
import type { MensagemSefin, RespostaEmissao, RespostaEvento } from './types.js';

interface HttpResult {
  status: number;
  body: unknown;
}

export class SefinIndisponivelError extends Error {
  constructor(
    message: string,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'SefinIndisponivelError';
  }
}

export const gzipB64 = (xml: string): string => gzipSync(Buffer.from(xml, 'utf8')).toString('base64');
export const gunzipB64 = (b64: string): string => gunzipSync(Buffer.from(b64, 'base64')).toString('utf8');

/**
 * Cliente HTTP da Sefin Nacional com mTLS (certificado A1 do emitente).
 * - POST /nfse                       { dpsXmlGZipB64 }
 * - POST /nfse/{chave}/eventos       { pedidoRegistroEventoXmlGZipB64 }
 * - GET  /dps/{id}                   reconciliação após timeout
 * - GET  /nfse/{chave}               XML da NFS-e autorizada
 */
@Injectable()
export class SefinClientService {
  private readonly logger = new Logger(SefinClientService.name);
  /** Um Agent por certificado (reaproveita conexões TLS). */
  private readonly agents = new Map<string, Agent>();

  async emitir(dpsXmlAssinado: string, cert: A1Certificate, certId: string): Promise<RespostaEmissao> {
    const r = await this.http('POST', '/nfse', cert, certId, { dpsXmlGZipB64: gzipB64(dpsXmlAssinado) });
    const b = (r.body && typeof r.body === 'object' ? r.body : {}) as Record<string, unknown>;
    const chave = (b.chaveAcesso ?? b.ChaveAcesso) as string | undefined;

    if (r.status >= 200 && r.status < 300) {
      // Sem chave num 2xx (corpo vazio/não-JSON) não dá para afirmar nada: reconciliar depois
      if (!chave) throw new SefinIndisponivelError(`Sefin respondeu HTTP ${r.status} sem chave de acesso`);
      const nfseB64 = b.nfseXmlGZipB64 as string | undefined;
      // Chave presente = NFS-e autorizada; se o XML não veio junto, baixa pela chave
      const nfseXml = nfseB64 ? gunzipB64(nfseB64) : await this.baixarNfseXml(chave, cert, certId);
      return {
        ok: true,
        chaveAcesso: chave,
        nfseXml,
        dataProcessamento: b.dataHoraProcessamento ? new Date(String(b.dataHoraProcessamento)) : undefined,
        alertas: mensagens(b.alertas ?? b.Alertas),
        bruto: semBase64(b),
      };
    }
    if (transitorio(r.status)) throw new SefinIndisponivelError(`Sefin respondeu HTTP ${r.status}`);
    return { ok: false, httpStatus: r.status, erros: mensagensOuPadrao(b.erros ?? b.Erros ?? b.erro ?? b.Erro, r), bruto: b };
  }

  async registrarEvento(chaveAcesso: string, pedidoAssinado: string, cert: A1Certificate, certId: string): Promise<RespostaEvento> {
    const r = await this.http('POST', `/nfse/${chaveAcesso}/eventos`, cert, certId, {
      pedidoRegistroEventoXmlGZipB64: gzipB64(pedidoAssinado),
    });
    const b = (r.body ?? {}) as Record<string, unknown>;
    if (r.status >= 200 && r.status < 300 && typeof b.eventoXmlGZipB64 === 'string') {
      return { ok: true, eventoXml: gunzipB64(b.eventoXmlGZipB64), bruto: semBase64(b) };
    }
    if (transitorio(r.status)) throw new SefinIndisponivelError(`Sefin respondeu HTTP ${r.status}`);
    return { ok: false, httpStatus: r.status, erros: mensagensOuPadrao(b.erro ?? b.Erro ?? b.erros ?? b.Erros, r), bruto: b };
  }

  /**
   * Chave da NFS-e gerada a partir da DPS. Retorna null SOMENTE quando a Sefin afirma que a
   * DPS não existe (404); qualquer outra resposta lança erro (não dá para concluir nada).
   * A Sefin atual aceita os 42 dígitos sem "DPS"; versões anteriores aceitavam o Id completo.
   */
  async consultarChavePorDps(idDps: string, cert: A1Certificate, certId: string): Promise<string | null> {
    const chaveDe = (r: HttpResult): string => {
      const b = (r.body ?? {}) as Record<string, unknown>;
      const chave = (b.chaveAcesso ?? b.ChaveAcesso) as string | undefined;
      if (!chave) throw new SefinIndisponivelError('Sefin respondeu 200 sem chave de acesso na consulta da DPS');
      return chave;
    };
    const curta = await this.http('GET', `/dps/${idDps.replace(/^DPS/, '')}`, cert, certId);
    if (curta.status === 200) return chaveDe(curta);
    if (curta.status !== 400 && curta.status !== 404) {
      throw new SefinIndisponivelError(`Consulta da DPS respondeu HTTP ${curta.status}`);
    }
    const completa = await this.http('GET', `/dps/${idDps}`, cert, certId);
    if (completa.status === 200) return chaveDe(completa);
    if (completa.status === 404) return null;
    if (completa.status === 400 && curta.status === 404) return null;
    throw new SefinIndisponivelError(`Consulta da DPS respondeu HTTP ${curta.status}/${completa.status}`);
  }

  async baixarNfseXml(chaveAcesso: string, cert: A1Certificate, certId: string): Promise<string> {
    const r = await this.http('GET', `/nfse/${chaveAcesso}`, cert, certId);
    const b = (r.body ?? {}) as Record<string, unknown>;
    if (r.status !== 200 || typeof b.nfseXmlGZipB64 !== 'string') {
      throw new SefinIndisponivelError(`Não foi possível baixar a NFS-e ${chaveAcesso} (HTTP ${r.status})`);
    }
    return gunzipB64(b.nfseXmlGZipB64);
  }

  private agent(cert: A1Certificate, certId: string): Agent {
    let a = this.agents.get(certId);
    if (!a) {
      a = new Agent({ key: cert.keyPem, cert: cert.certPem, keepAlive: true, maxSockets: 4, minVersion: 'TLSv1.2' });
      this.agents.set(certId, a);
    }
    return a;
  }

  private http(method: 'GET' | 'POST', path: string, cert: A1Certificate, certId: string, json?: unknown): Promise<HttpResult> {
    const url = new URL(nfseEndpoints().sefin.replace(/\/$/, '') + path);
    const payload = json === undefined ? undefined : Buffer.from(JSON.stringify(json));

    return new Promise<HttpResult>((resolve, reject) => {
      const req = request(
        url,
        {
          method,
          agent: this.agent(cert, certId),
          timeout: env.NFSE_TIMEOUT_MS,
          headers: {
            accept: 'application/json',
            ...(payload ? { 'content-type': 'application/json; charset=utf-8', 'content-length': payload.length } : {}),
          },
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (c: Buffer) => chunks.push(c));
          res.on('end', () => {
            const text = Buffer.concat(chunks).toString('utf8');
            let body: unknown = text;
            try {
              body = text ? JSON.parse(text) : null;
            } catch {
              /* corpo não-JSON (HTML de erro do gateway) */
            }
            this.logger.debug(`${method} ${url.pathname} -> ${res.statusCode}`);
            resolve({ status: res.statusCode ?? 0, body });
          });
        },
      );
      req.on('timeout', () => req.destroy(new SefinIndisponivelError(`Timeout após ${env.NFSE_TIMEOUT_MS} ms em ${path}`)));
      req.on('error', (err) =>
        reject(err instanceof SefinIndisponivelError ? err : new SefinIndisponivelError(`Falha de rede em ${path}: ${err.message}`, err)),
      );
      if (payload) req.write(payload);
      req.end();
    });
  }
}

/** Timeout de gateway, limite de requisições e erros do servidor: resultado desconhecido. */
const transitorio = (status: number) => status === 408 || status === 429 || status >= 500;

function mensagens(raw: unknown): MensagemSefin[] {
  const arr = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return arr.flatMap((m) => {
    if (!m || typeof m !== 'object') return [];
    const o = m as Record<string, unknown>;
    const codigo = (o.codigo ?? o.Codigo) as string | undefined;
    const descricao = (o.descricao ?? o.Descricao) as string | undefined;
    const complemento = (o.complemento ?? o.Complemento) as string | undefined;
    if (!codigo && !descricao) return [];
    return [{ codigo: codigo ?? 'SEM_CODIGO', descricao: descricao ?? '', ...(complemento ? { complemento } : {}) }];
  });
}

function mensagensOuPadrao(raw: unknown, r: HttpResult): MensagemSefin[] {
  const m = mensagens(raw);
  return m.length ? m : [{ codigo: `HTTP_${r.status}`, descricao: typeof r.body === 'string' ? r.body.slice(0, 500) : JSON.stringify(r.body).slice(0, 500) }];
}

/** Remove os XMLs em base64 antes de persistir a resposta bruta (já ficam no R2). */
function semBase64(b: Record<string, unknown>): Record<string, unknown> {
  const { nfseXmlGZipB64: _n, eventoXmlGZipB64: _e, ...resto } = b;
  return resto;
}
