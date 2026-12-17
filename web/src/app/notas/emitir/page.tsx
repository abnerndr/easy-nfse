import Link from 'next/link';
import { api, emitenteAtual } from '@/lib/api';
import type { Cliente, Emitente, Paginado } from '@/lib/types';
import { documento } from '@/lib/format';
import { EmitirNotaForm } from '@/components/emitir-nota-form';

export default async function EmitirPage({ searchParams }: { searchParams: Promise<{ clienteId?: string; modo?: string }> }) {
  const emitenteId = await emitenteAtual();
  if (!emitenteId) return <p className="text-sm text-slate-600">Selecione um emitente.</p>;
  const sp = await searchParams;
  const [emitente, clientes] = await Promise.all([
    api<Emitente>(`/emitentes/${emitenteId}`, { semEmitente: true }),
    api<Paginado<Cliente>>('/clientes?porPagina=100'),
  ]);

  if (emitente.certificados.length === 0) {
    return (
      <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
        O emitente não tem certificado A1 ativo. <Link href="/configuracoes/certificado" className="underline">Importe o certificado</Link> antes de emitir.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Emitir NFS-e</h1>
      <p className="text-sm text-slate-600">
        Prestador: {emitente.razaoSocial} — {documento(emitente.cnpj)}
      </p>
      <EmitirNotaForm
        key={sp.modo ?? 'padrao'}
        clientes={clientes.itens.map((c) => ({ id: c.id, nome: c.nome, documento: documento(c.documento) }))}
        clienteIdInicial={sp.clienteId}
        modoInicial={sp.modo === 'avulsa' ? 'avulsa' : undefined}
        opcaoSimplesNacional={emitente.opcaoSimplesNacional}
      />
    </div>
  );
}
