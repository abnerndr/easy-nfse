import Link from 'next/link';
import { api, emitenteAtual } from '@/lib/api';
import type { Emitente } from '@/lib/types';
import { EmitenteForm } from '@/components/emitente-form';
import { MunicipioStatus } from '@/components/municipio-status';

export default async function EmitentePage({ searchParams }: { searchParams: Promise<{ novo?: string }> }) {
  const sp = await searchParams;
  const id = await emitenteAtual();
  const emitente = id && !sp.novo ? await api<Emitente>(`/emitentes/${id}`, { semEmitente: true }).catch(() => undefined) : undefined;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">{emitente ? 'Emitente (prestador)' : 'Novo emitente'}</h1>
        {emitente && (
          <Link href="/configuracoes/emitente?novo=1" className="btn-secondary">
            Cadastrar outro emitente
          </Link>
        )}
      </div>
      {emitente && (
        <div className="card flex flex-wrap items-center gap-3 text-sm">
          <span className="font-medium">
            {emitente.municipio}/{emitente.uf} na NFS-e Nacional:
          </span>
          <MunicipioStatus municipio={emitente.municipioNfse} />
          <Link href={`/municipios?busca=${emitente.codigoMunicipioIbge}`} className="text-xs underline">
            ver na lista
          </Link>
        </div>
      )}
      <EmitenteForm key={emitente?.id ?? 'novo'} emitente={emitente} />
    </div>
  );
}
