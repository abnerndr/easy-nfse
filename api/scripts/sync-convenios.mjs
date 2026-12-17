#!/usr/bin/env node
/**
 * Baixa a tabela pública "Acompanhamento NFS-e" (Power BI publicado na web pelo
 * portal gov.br/nfse → Monitoramento de adesões) e grava
 * api/data/municipios-conveniados.json.
 *
 * Usa a mesma API anônima que o navegador usa para desenhar o relatório
 * (publish-to-web): não há login nem token além da chave pública do link.
 * Se a Receita trocar o link ou o modelo, ajuste REPORT_URL / COLUNAS.
 *
 * Uso:  node scripts/sync-convenios.mjs [arquivo-de-saida]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPORT_URL =
  process.env.NFSE_CONVENIOS_PBI_URL ??
  'https://app.powerbi.com/view?r=eyJrIjoiNGQ4YTcxNmMtMzdhNC00Mzc5LTllM2EtMjY1MTM3NWQyZDgyIiwidCI6IjZmNDlhYTQzLTgyMmEtNGMyMC05NjcwLWRiNzcwMGJmMWViMCJ9';

const TABELA = 'AcompanhamentoNFSe';
/** coluna no Power BI → campo no JSON */
const COLUNAS = {
  CodigoMunicipio: 'codigoMunicipio',
  NomeMunicipio: 'municipio',
  UF: 'uf',
  CNPJ: 'cnpj',
  Status: 'status',
  StatusPersonalizado: 'statusPersonalizado',
  Convenios: 'convenio',
  AderenteAmbienteNacional: 'aderenteAmbienteNacional',
  AderenteEmissorNacional: 'aderenteEmissorNacional',
  AtivoNaBase: 'ativoNaBase',
  Populacao: 'populacao',
};

const here = dirname(fileURLToPath(import.meta.url));
const saida = resolve(process.argv[2] ?? resolve(here, '../data/municipios-conveniados.json'));

async function main() {
  const { k: resourceKey } = JSON.parse(Buffer.from(new URL(REPORT_URL).searchParams.get('r'), 'base64').toString('utf8'));
  const headers = { 'X-PowerBI-ResourceKey': resourceKey, 'Content-Type': 'application/json' };

  // 1) Cluster: a página do relatório traz o resolvedClusterUri (…-redirect); a API usa …-api
  const html = await (await fetch(REPORT_URL)).text();
  const redirect = /resolvedClusterUri\s*=\s*'([^']+)'/.exec(html)?.[1];
  if (!redirect) throw new Error('Não encontrei o cluster do Power BI na página do relatório (o link mudou?)');
  const api = redirect.replace('-redirect.', '-api.').replace(/\/$/, '');

  // 2) Ids do modelo, do dataset e do relatório
  const mx = await getJson(`${api}/public/reports/${resourceKey}/modelsAndExploration?preferReadOnlySession=true`, { headers });
  const model = mx.models[0];
  const reportId = mx.exploration?.report?.objectId;

  // 3) Consulta semântica com todas as colunas, paginando por RestartTokens
  const nomes = Object.keys(COLUNAS);
  const linhas = [];
  let restart;
  do {
    const corpo = {
      version: '1.0.0',
      queries: [
        {
          Query: {
            Commands: [
              {
                SemanticQueryDataShapeCommand: {
                  Query: {
                    Version: 2,
                    From: [{ Name: 'a', Entity: TABELA, Type: 0 }],
                    Select: nomes.map((p) => ({
                      Column: { Expression: { SourceRef: { Source: 'a' } }, Property: p },
                      Name: `a.${p}`,
                    })),
                  },
                  Binding: {
                    Primary: { Groupings: [{ Projections: nomes.map((_, i) => i) }] },
                    DataReduction: {
                      DataVolume: 4,
                      Primary: { Window: { Count: 30000, ...(restart ? { RestartTokens: restart } : {}) } },
                    },
                    Version: 1,
                  },
                },
              },
            ],
          },
          QueryId: '',
          ApplicationContext: { DatasetId: model.dbName, Sources: [{ ReportId: reportId }] },
        },
      ],
      cancelQueries: [],
      modelId: model.id,
    };
    const r = await getJson(`${api}/public/reports/querydata?synchronous=true`, { method: 'POST', headers, body: JSON.stringify(corpo) });
    const ds = r.results?.[0]?.result?.data?.dsr?.DS?.[0];
    if (!ds) throw new Error(`Resposta inesperada do Power BI: ${JSON.stringify(r).slice(0, 300)}`);
    linhas.push(...decodificar(ds));
    restart = ds.RT;
  } while (restart);

  const municipios = linhas
    .map((v) => Object.fromEntries(nomes.map((p, i) => [COLUNAS[p], normalizar(COLUNAS[p], v[i])])))
    .sort((a, b) => (a.uf + a.municipio).localeCompare(b.uf + b.municipio, 'pt-BR'));

  mkdirSync(dirname(saida), { recursive: true });
  writeFileSync(
    saida,
    JSON.stringify(
      {
        fonte: 'gov.br/nfse — Monitoramento de adesões (Power BI público)',
        relatorio: REPORT_URL,
        atualizadoNaFonteEm: model.LastRefreshTime ?? null,
        baixadoEm: new Date().toISOString(),
        total: municipios.length,
        municipios,
      },
      null,
      2,
    ),
  );
  console.log(`${municipios.length} municípios gravados em ${saida}`);
}

/** Decodifica o formato compacto DSR do Power BI (R = repete o anterior, Ø = nulo, DN = dicionário). */
function decodificar(ds) {
  const dicts = ds.ValueDicts ?? {};
  const linhas = [];
  let schema = [];
  let anterior = [];
  for (const ph of ds.PH ?? []) {
    for (const row of ph.DM0 ?? []) {
      if (row.S) schema = row.S;
      const repete = row.R ?? 0;
      const nulo = row['Ø'] ?? 0;
      const valores = [];
      let c = 0;
      for (let i = 0; i < schema.length; i++) {
        if (repete & (1 << i)) valores.push(anterior[i]);
        else if (nulo & (1 << i)) valores.push(null);
        else {
          let v = row.C?.[c++];
          if (schema[i].DN && typeof v === 'number') v = dicts[schema[i].DN]?.[v];
          valores.push(v);
        }
      }
      anterior = valores;
      linhas.push(valores);
    }
  }
  return linhas;
}

function normalizar(campo, v) {
  if (v === undefined) return null;
  if (campo === 'cnpj' && v !== null) return String(v).replace(/\D/g, '').padStart(14, '0');
  if (campo === 'codigoMunicipio' && v !== null) return String(v).replace(/\D/g, '');
  return v;
}

async function getJson(url, init) {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`HTTP ${res.status} em ${url}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
