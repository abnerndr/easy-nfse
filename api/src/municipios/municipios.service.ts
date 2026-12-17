import { Injectable, Logger, NotFoundException, OnModuleInit, ServiceUnavailableException } from '@nestjs/common';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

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

interface Arquivo {
  atualizadoNaFonteEm: string | null;
  baixadoEm: string;
  total: number;
  municipios: MunicipioNfse[];
}

// Funciona em src/ (ts) e em dist/ (js): os dois ficam a dois níveis de api/
const ARQUIVO = fileURLToPath(new URL('../../data/municipios-conveniados.json', import.meta.url));
const SCRIPT = fileURLToPath(new URL('../../scripts/sync-convenios.mjs', import.meta.url));
const UM_DIA = 24 * 60 * 60 * 1000;

const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();

/**
 * Situação dos municípios na NFS-e Nacional (convênio, CNPJ da prefeitura, código IBGE),
 * a partir do Power BI público do gov.br/nfse. O arquivo é renovado uma vez por dia.
 */
@Injectable()
export class MunicipiosService implements OnModuleInit {
  private readonly logger = new Logger(MunicipiosService.name);
  private dados: Arquivo | null = null;
  private porCodigo = new Map<string, MunicipioNfse>();
  private sincronizando: Promise<void> | null = null;

  onModuleInit() {
    this.carregar();
    const velho = !existsSync(ARQUIVO) || Date.now() - statSync(ARQUIVO).mtimeMs > UM_DIA;
    if (velho) {
      // Em segundo plano: a API sobe mesmo sem internet
      this.sincronizar().catch((err: Error) => this.logger.warn(`Sincronização de convênios falhou: ${err.message}`));
    }
  }

  info() {
    return {
      disponivel: !!this.dados,
      total: this.dados?.total ?? 0,
      atualizadoNaFonteEm: this.dados?.atualizadoNaFonteEm ?? null,
      baixadoEm: this.dados?.baixadoEm ?? null,
    };
  }

  listar(q: { busca?: string; uf?: string; status?: string; pagina: number; porPagina: number }) {
    const lista = this.exigirDados().municipios;
    const termo = q.busca ? semAcento(q.busca.trim()) : '';
    const digitos = q.busca?.replace(/\D/g, '') ?? '';
    const filtrada = lista.filter(
      (m) =>
        (!q.uf || m.uf === q.uf.toUpperCase()) &&
        (!q.status || m.status === q.status) &&
        (!termo ||
          semAcento(m.municipio).includes(termo) ||
          (digitos.length >= 4 && (m.codigoMunicipio.startsWith(digitos) || (m.cnpj ?? '').startsWith(digitos)))),
    );
    const inicio = (q.pagina - 1) * q.porPagina;
    return { ...this.info(), totalFiltrado: filtrada.length, pagina: q.pagina, porPagina: q.porPagina, itens: filtrada.slice(inicio, inicio + q.porPagina) };
  }

  /** null quando a lista ainda não foi baixada ou o código não aparece nela. */
  buscar(codigoIbge: string): MunicipioNfse | null {
    return this.porCodigo.get(codigoIbge) ?? null;
  }

  obter(codigoIbge: string): MunicipioNfse {
    this.exigirDados();
    const m = this.buscar(codigoIbge);
    if (!m) throw new NotFoundException(`Município ${codigoIbge} não consta na lista da NFS-e Nacional`);
    return m;
  }

  /** Roda scripts/sync-convenios.mjs (mesma lógica do `npm run convenios:sync`) e recarrega. */
  sincronizar(): Promise<void> {
    this.sincronizando ??= new Promise<void>((resolve, reject) => {
      const filho = spawn(process.execPath, [SCRIPT, ARQUIVO], { stdio: ['ignore', 'pipe', 'pipe'] });
      let saida = '';
      filho.stdout.on('data', (d: Buffer) => (saida += d.toString()));
      filho.stderr.on('data', (d: Buffer) => (saida += d.toString()));
      filho.on('error', reject);
      filho.on('close', (code) => {
        if (code === 0) {
          this.carregar();
          this.logger.log(saida.trim());
          resolve();
        } else reject(new Error(saida.trim() || `sync-convenios terminou com código ${code}`));
      });
    }).finally(() => {
      this.sincronizando = null;
    });
    return this.sincronizando;
  }

  private carregar() {
    if (!existsSync(ARQUIVO)) return;
    try {
      const dados = JSON.parse(readFileSync(ARQUIVO, 'utf8')) as Arquivo;
      this.dados = dados;
      this.porCodigo = new Map(dados.municipios.map((m) => [m.codigoMunicipio, m]));
    } catch (err) {
      this.logger.error(`Arquivo de convênios ilegível: ${(err as Error).message}`);
    }
  }

  private exigirDados(): Arquivo {
    if (!this.dados) {
      throw new ServiceUnavailableException('Lista de municípios ainda não baixada. Rode `npm run convenios:sync -w api` ou use "Sincronizar".');
    }
    return this.dados;
  }
}
