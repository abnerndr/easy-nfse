import Link from 'next/link';
import { api, emitenteAtual, qs } from '@/lib/api';
import type { Cliente, Paginado } from '@/lib/types';
import { documento } from '@/lib/format';

export default async function ClientesPage({ searchParams }: { searchParams: Promise<{ busca?: string; pagina?: string }> }) {
  if (!(await emitenteAtual())) return <p className="text-sm text-slate-600">Selecione ou cadastre um emitente para começar.</p>;
  const sp = await searchParams;
  const dados = await api<Paginado<Cliente>>(`/clientes${qs({ busca: sp.busca, pagina: sp.pagina })}`);
  const totalPaginas = Math.max(1, Math.ceil(dados.total / dados.porPagina));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Clientes</h1>
        <Link href="/clientes/novo" className="btn-primary">
          Novo cliente
        </Link>
      </div>
      <form className="flex gap-2">
        <input name="busca" defaultValue={sp.busca} placeholder="Buscar por nome ou CPF/CNPJ" className="input max-w-sm" />
        <button className="btn-secondary">Buscar</button>
      </form>
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="border-b bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2">Nome / Razão social</th>
              <th className="px-4 py-2">CPF/CNPJ</th>
              <th className="px-4 py-2">Município</th>
              <th className="px-4 py-2 text-right">Notas</th>
            </tr>
          </thead>
          <tbody>
            {dados.itens.map((c) => (
              <tr key={c.id} className="border-b last:border-0 hover:bg-slate-50">
                <td className="px-4 py-2">
                  <Link href={`/clientes/${c.id}`} className="font-medium underline-offset-2 hover:underline">
                    {c.nome}
                  </Link>
                </td>
                <td className="px-4 py-2 font-mono text-xs">{documento(c.documento)}</td>
                <td className="px-4 py-2">
                  {c.municipio}/{c.uf}
                </td>
                <td className="px-4 py-2 text-right">{c._count?.notas ?? 0}</td>
              </tr>
            ))}
            {dados.itens.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                  Nenhum cliente encontrado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {totalPaginas > 1 && (
        <div className="flex gap-2 text-sm">
          {Array.from({ length: totalPaginas }, (_, i) => i + 1).map((p) => (
            <Link key={p} href={`/clientes${qs({ busca: sp.busca, pagina: p })}`} className={p === dados.pagina ? 'btn-primary py-1' : 'btn-secondary py-1'}>
              {p}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
