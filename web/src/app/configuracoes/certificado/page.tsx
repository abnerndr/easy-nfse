import { api, emitenteAtual } from '@/lib/api';
import { data } from '@/lib/format';
import { CertificadoForm } from '@/components/certificado-form';

interface CertificadoItem {
  id: string;
  titular: string;
  validoDe: string;
  validoAte: string;
  ativo: boolean;
  thumbprintSha1: string;
}

export default async function CertificadoPage() {
  if (!(await emitenteAtual())) return <p className="text-sm text-slate-600">Selecione um emitente.</p>;
  const certs = await api<CertificadoItem[]>('/certificados');
  const diasRestantes = (v: string) => Math.floor((new Date(v).getTime() - Date.now()) / 86_400_000);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Certificado digital A1</h1>
      <CertificadoForm />
      {certs.length > 0 && (
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-b bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2">Titular</th>
                <th className="px-4 py-2">Validade</th>
                <th className="px-4 py-2">Situação</th>
              </tr>
            </thead>
            <tbody>
              {certs.map((c) => {
                const dias = diasRestantes(c.validoAte);
                return (
                  <tr key={c.id} className="border-b last:border-0">
                    <td className="px-4 py-2">
                      {c.titular}
                      <div className="font-mono text-[10px] text-slate-400">{c.thumbprintSha1}</div>
                    </td>
                    <td className="px-4 py-2">
                      {data(c.validoDe)} a {data(c.validoAte)}
                      {c.ativo && dias <= 30 && <div className="text-xs text-amber-700">vence em {dias} dia(s)</div>}
                    </td>
                    <td className="px-4 py-2">{c.ativo ? 'Ativo' : 'Inativo'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
