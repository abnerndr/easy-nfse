import Link from 'next/link';
import { notFound } from 'next/navigation';
import { api, ApiError, qs } from '@/lib/api';
import type { Cliente, NotaResumo, Paginado } from '@/lib/types';
import { cep, documento } from '@/lib/format';
import { NotasTable } from '@/components/notas-table';
import { NotasFiltros } from '@/components/notas-filtros';
import { removerCliente } from '@/app/actions';

type SP = { de?: string; ate?: string; status?: string; busca?: string; pagina?: string };

/** Perfil do cliente + "pasta" com todas as notas emitidas para ele. */
export default async function ClientePage({ params, searchParams }: { params: Promise<{ clienteId: string }>; searchParams: Promise<SP> }) {
  const { clienteId } = await params;
  const sp = await searchParams;

  let cliente: Cliente;
  try {
    cliente = await api<Cliente>(`/clientes/${clienteId}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  const notas = await api<Paginado<NotaResumo>>(`/notas${qs({ clienteId, ...sp })}`);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">{cliente.nome}</h1>
          <p className="text-sm text-slate-600">
            {documento(cliente.documento)}
            {cliente.inscricaoMunicipal && ` · IM ${cliente.inscricaoMunicipal}`}
          </p>
          <p className="text-sm text-slate-600">
            {cliente.logradouro}, {cliente.numero}
            {cliente.complemento && ` — ${cliente.complemento}`} · {cliente.bairro} · {cliente.municipio}/{cliente.uf} · CEP {cep(cliente.cep)} · IBGE{' '}
            {cliente.codigoMunicipioIbge}
          </p>
          {(cliente.email || cliente.telefone) && (
            <p className="text-sm text-slate-600">{[cliente.email, cliente.telefone].filter(Boolean).join(' · ')}</p>
          )}
        </div>
        <div className="flex gap-2">
          <Link href={`/notas/emitir?clienteId=${cliente.id}`} className="btn-primary">
            Emitir nota
          </Link>
          <Link href={`/clientes/${cliente.id}/editar`} className="btn-secondary">
            Editar
          </Link>
          <form action={removerCliente}>
            <input type="hidden" name="id" value={cliente.id} />
            <button className="btn-secondary text-red-700" title="As notas continuam arquivadas">
              Excluir
            </button>
          </form>
        </div>
      </div>

      <section className="card">
        <h2 className="mb-3 text-sm font-semibold">Notas deste cliente</h2>
        <NotasFiltros acao={`/clientes/${cliente.id}`} valores={sp} />
        <NotasTable dados={notas} mostrarTomador={false} />
      </section>
    </div>
  );
}
