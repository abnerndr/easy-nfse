import { api, emitenteAtual, qs } from '@/lib/api';
import type { Cliente, NotaResumo, Paginado } from '@/lib/types';
import { NotasTable } from '@/components/notas-table';
import { NotasFiltros } from '@/components/notas-filtros';

type SP = { clienteId?: string; de?: string; ate?: string; status?: string; busca?: string; pagina?: string };

export default async function NotasPage({ searchParams }: { searchParams: Promise<SP> }) {
  if (!(await emitenteAtual())) return <p className="text-sm text-slate-600">Selecione um emitente.</p>;
  const sp = await searchParams;
  const [notas, clientes] = await Promise.all([
    api<Paginado<NotaResumo>>(`/notas${qs(sp)}`),
    api<Paginado<Cliente>>('/clientes?porPagina=100'),
  ]);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Todas as notas</h1>
      <div className="card">
        <NotasFiltros acao="/notas" valores={sp} clientes={clientes.itens.map((c) => ({ id: c.id, nome: c.nome }))} />
        <NotasTable dados={notas} />
      </div>
    </div>
  );
}
