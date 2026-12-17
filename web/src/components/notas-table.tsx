import Link from 'next/link';
import type { NotaResumo, Paginado } from '@/lib/types';
import { competencia, dataHora, documento, moeda } from '@/lib/format';
import { StatusBadge } from './status-badge';

export function NotasTable({ dados, mostrarTomador = true }: { dados: Paginado<NotaResumo>; mostrarTomador?: boolean }) {
  if (dados.itens.length === 0) return <p className="text-sm text-slate-500">Nenhuma nota encontrada.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b text-left text-xs uppercase text-slate-500">
          <tr>
            <th className="py-2 pr-3">Nº NFS-e</th>
            <th className="py-2 pr-3">Emissão</th>
            <th className="py-2 pr-3">Competência</th>
            {mostrarTomador && <th className="py-2 pr-3">Tomador</th>}
            <th className="py-2 pr-3 text-right">Valor</th>
            <th className="py-2 pr-3">Status</th>
            <th className="py-2" />
          </tr>
        </thead>
        <tbody>
          {dados.itens.map((n) => (
            <tr key={n.id} className="border-b last:border-0 hover:bg-slate-50">
              <td className="py-2 pr-3 font-mono">{n.numeroNfse ?? '—'}</td>
              <td className="py-2 pr-3">{dataHora(n.dataEmissao)}</td>
              <td className="py-2 pr-3">{competencia(n.competencia)}</td>
              {mostrarTomador && (
                <td className="py-2 pr-3">
                  <div>{n.tomadorNome}</div>
                  <div className="text-xs text-slate-500">
                    {documento(n.tomadorDocumento)} {n.clienteId ? '' : '· avulsa'}
                  </div>
                </td>
              )}
              <td className="py-2 pr-3 text-right">{moeda(n.valorServico)}</td>
              <td className="py-2 pr-3">
                <StatusBadge status={n.status} />
                {n.ambiente === 'HOMOLOGACAO' && <span className="ml-1 text-[10px] text-slate-400">homolog.</span>}
              </td>
              <td className="py-2 text-right">
                <Link href={`/notas/${n.id}`} className="text-slate-700 underline">
                  abrir
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-slate-500">
        {dados.total} nota(s) · página {dados.pagina} de {Math.max(1, Math.ceil(dados.total / dados.porPagina))}
      </p>
    </div>
  );
}
