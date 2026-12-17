import Link from 'next/link';
import { api, ApiError, qs } from '@/lib/api';
import type { ListaMunicipios } from '@/lib/types';
import { dataHora, documento } from '@/lib/format';
import { MunicipioStatus } from '@/components/municipio-status';
import { sincronizarMunicipios } from '@/app/actions';

const UFS = 'AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO'.split(' ');

type SP = { busca?: string; uf?: string; status?: string; pagina?: string };

export default async function MunicipiosPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  let dados: ListaMunicipios | null = null;
  let erro: string | null = null;
  try {
    dados = await api<ListaMunicipios>(`/municipios${qs({ ...sp, porPagina: 50 })}`, { semEmitente: true });
  } catch (e) {
    erro = e instanceof ApiError ? e.message : 'Falha ao consultar a lista de municípios';
  }
  const totalPaginas = dados ? Math.max(1, Math.ceil(dados.totalFiltrado / dados.porPagina)) : 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Municípios na NFS-e Nacional</h1>
          <p className="text-sm text-slate-600">
            Convênio, código IBGE e CNPJ da prefeitura, do painel público de adesões do gov.br/nfse.
            {dados?.atualizadoNaFonteEm && <> Fonte atualizada em {dataHora(dados.atualizadoNaFonteEm)}; baixada em {dataHora(dados.baixadoEm)}.</>}
          </p>
        </div>
        <form action={sincronizarMunicipios}>
          <button className="btn-secondary">Sincronizar agora</button>
        </form>
      </div>

      {erro && <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{erro}</p>}

      <form className="card grid gap-3 sm:grid-cols-6">
        <input name="busca" defaultValue={sp.busca} placeholder="Município, código IBGE ou CNPJ" className="input sm:col-span-3" />
        <select name="uf" defaultValue={sp.uf ?? ''} className="input">
          <option value="">Todas as UFs</option>
          {UFS.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
        <select name="status" defaultValue={sp.status ?? ''} className="input">
          <option value="">Qualquer status</option>
          <option>Conveniado Ativo</option>
          <option>Conveniado - Nao Ativo</option>
        </select>
        <div className="flex gap-2">
          <button className="btn-primary">Buscar</button>
          <Link href="/municipios" className="btn-secondary">
            Limpar
          </Link>
        </div>
      </form>

      {dados && (
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-b bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2">Município</th>
                <th className="px-4 py-2">IBGE</th>
                <th className="px-4 py-2">CNPJ da prefeitura</th>
                <th className="px-4 py-2">Situação</th>
                <th className="px-4 py-2">Emissor nacional</th>
              </tr>
            </thead>
            <tbody>
              {dados.itens.map((m) => (
                <tr key={m.codigoMunicipio} className="border-b last:border-0">
                  <td className="px-4 py-2">
                    {m.municipio}/{m.uf}
                  </td>
                  <td className="px-4 py-2 font-mono text-xs">{m.codigoMunicipio}</td>
                  <td className="px-4 py-2 font-mono text-xs">{m.cnpj ? documento(m.cnpj) : '—'}</td>
                  <td className="px-4 py-2">
                    <MunicipioStatus municipio={m} compacto />
                    <div className="text-xs text-slate-500">{m.statusPersonalizado}</div>
                  </td>
                  <td className="px-4 py-2">{m.aderenteEmissorNacional ?? '—'}</td>
                </tr>
              ))}
              {dados.itens.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                    Nenhum município encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <div className="flex flex-wrap items-center gap-2 px-4 py-3 text-xs text-slate-500">
            {dados.totalFiltrado} de {dados.total} municípios · página {dados.pagina} de {totalPaginas}
            {dados.pagina > 1 && (
              <Link className="btn-secondary py-1" href={`/municipios${qs({ ...sp, pagina: dados.pagina - 1 })}`}>
                Anterior
              </Link>
            )}
            {dados.pagina < totalPaginas && (
              <Link className="btn-secondary py-1" href={`/municipios${qs({ ...sp, pagina: dados.pagina + 1 })}`}>
                Próxima
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
