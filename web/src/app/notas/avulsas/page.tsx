import Link from 'next/link';
import { api, emitenteAtual, qs } from '@/lib/api';
import type { NotaResumo, Paginado } from '@/lib/types';
import { NotasTable } from '@/components/notas-table';
import { NotasFiltros } from '@/components/notas-filtros';

type SP = { de?: string; ate?: string; status?: string; busca?: string; pagina?: string };

export default async function NotasAvulsasPage({ searchParams }: { searchParams: Promise<SP> }) {
  if (!(await emitenteAtual())) return <p className="text-sm text-slate-600">Selecione um emitente.</p>;
  const sp = await searchParams;
  const notas = await api<Paginado<NotaResumo>>(`/notas${qs({ ...sp, avulsas: true })}`);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Notas avulsas</h1>
        <Link href="/notas/emitir?modo=avulsa" className="btn-primary">
          Emitir avulsa
        </Link>
      </div>
      <div className="card">
        <NotasFiltros acao="/notas/avulsas" valores={sp} />
        <NotasTable dados={notas} />
      </div>
    </div>
  );
}
