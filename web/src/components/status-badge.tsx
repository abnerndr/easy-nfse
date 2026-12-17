import type { StatusNota } from '@/lib/types';

const estilos: Record<StatusNota, string> = {
  AUTORIZADA: 'bg-emerald-100 text-emerald-800',
  PENDENTE: 'bg-amber-100 text-amber-800',
  REJEITADA: 'bg-red-100 text-red-800',
  CANCELADA: 'bg-slate-200 text-slate-700',
};

export function StatusBadge({ status }: { status: StatusNota }) {
  return <span className={`inline-block rounded px-2 py-0.5 text-xs font-semibold ${estilos[status]}`}>{status}</span>;
}
