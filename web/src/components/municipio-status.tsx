import type { MunicipioNfse } from '@/lib/types';
import { documento } from '@/lib/format';

/** Situação de um município na NFS-e Nacional, como publicada no painel do gov.br/nfse. */
export function MunicipioStatus({ municipio, compacto = false }: { municipio: MunicipioNfse | null; compacto?: boolean }) {
  if (!municipio) {
    return <span className="text-xs text-slate-500">Município fora da lista da NFS-e Nacional (ou lista ainda não sincronizada).</span>;
  }
  const ativo = municipio.status === 'Conveniado Ativo';
  const cor = ativo ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900';
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-xs">
      <span className={`rounded px-2 py-0.5 font-semibold ${cor}`}>{municipio.status ?? 'Sem status'}</span>
      {!compacto && (
        <span className="text-slate-600">
          {municipio.statusPersonalizado} · emissor nacional: {municipio.aderenteEmissorNacional ?? '—'} · prefeitura{' '}
          {municipio.cnpj ? documento(municipio.cnpj) : '—'}
        </span>
      )}
    </span>
  );
}
