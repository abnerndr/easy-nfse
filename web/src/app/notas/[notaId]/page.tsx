import Link from 'next/link';
import { notFound } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import type { Nota } from '@/lib/types';
import { competencia, dataHora, documento, moeda } from '@/lib/format';
import { StatusBadge } from '@/components/status-badge';
import { CancelarNotaForm } from '@/components/cancelar-nota-form';
import { reprocessarNota } from '@/app/actions';

export default async function NotaPage({ params }: { params: Promise<{ notaId: string }> }) {
  const { notaId } = await params;
  let n: Nota;
  try {
    n = await api<Nota>(`/notas/${notaId}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  const end = n.tomadorEndereco;
  const dl = (tipo: 'pdf' | 'xml' | 'dps') => `/api/notas/${n.id}/download?tipo=${tipo}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 text-xl font-semibold">
            {n.numeroNfse ? `NFS-e nº ${n.numeroNfse}` : `DPS ${n.dpsSerie}/${n.dpsNumero}`} <StatusBadge status={n.status} />
          </h1>
          <p className="text-sm text-slate-600">
            {n.ambiente === 'HOMOLOGACAO' ? 'Homologação (Produção Restrita) — sem validade jurídica' : 'Produção'}
          </p>
          {n.chaveAcesso && <p className="mt-1 break-all font-mono text-xs text-slate-500">Chave: {n.chaveAcesso}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {n.danfsePdfKey || n.nfseXmlKey ? (
            <a href={dl('pdf')} className="btn-primary">
              DANFSe (PDF)
            </a>
          ) : null}
          {n.nfseXmlKey && (
            <a href={dl('xml')} className="btn-secondary">
              XML da NFS-e
            </a>
          )}
          {n.dpsXmlKey && (
            <a href={dl('dps')} className="btn-secondary">
              XML da DPS assinada
            </a>
          )}
        </div>
      </div>

      {n.status === 'REJEITADA' && n.mensagemRejeicao && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <strong>Rejeitada pela Sefin:</strong> {n.mensagemRejeicao}
        </div>
      )}
      {n.status === 'PENDENTE' && (
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <span>{n.mensagemRejeicao ?? 'Aguardando retorno da Sefin.'}</span>
          <form action={reprocessarNota}>
            <input type="hidden" name="id" value={n.id} />
            <button className="btn-secondary py-1">Consultar na Sefin</button>
          </form>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card space-y-1 text-sm">
          <h2 className="mb-2 font-semibold">Tomador</h2>
          <p>
            {n.cliente ? (
              <Link href={`/clientes/${n.cliente.id}`} className="underline">
                {n.tomadorNome}
              </Link>
            ) : (
              <>
                {n.tomadorNome} <span className="text-xs text-slate-500">(avulsa)</span>
              </>
            )}
          </p>
          <p>{documento(n.tomadorDocumento)}</p>
          <p className="text-slate-600">
            {end.logradouro}, {end.numero} · {end.bairro} · {end.municipio}/{end.uf}
          </p>
          {n.tomadorEmail && <p className="text-slate-600">{n.tomadorEmail}</p>}
        </section>
        <section className="card space-y-1 text-sm">
          <h2 className="mb-2 font-semibold">Valores</h2>
          <p>Serviço: {moeda(n.valorServico)}</p>
          <p>
            ISS: {n.aliquotaIss ? `${Number(n.aliquotaIss).toLocaleString('pt-BR')}%` : '—'} · {moeda(n.valorIss)} {n.issRetido && '(retido)'}
          </p>
          <p>Líquido: {moeda(n.valorLiquido)}</p>
          <p className="text-slate-600">
            Emissão {dataHora(n.dataEmissao)} · Competência {competencia(n.competencia)}
            {n.dataAutorizacao && ` · Autorizada ${dataHora(n.dataAutorizacao)}`}
          </p>
        </section>
        <section className="card text-sm md:col-span-2">
          <h2 className="mb-2 font-semibold">Serviço</h2>
          <p className="text-slate-600">
            cTribNac {n.codigoTributacaoNacional}
            {n.codigoTributacaoMunicipal && ` · cTribMun ${n.codigoTributacaoMunicipal}`} · Local da prestação (IBGE) {n.codigoMunicipioPrestacao}
          </p>
          <p className="mt-2 whitespace-pre-wrap">{n.descricaoServico}</p>
        </section>
      </div>

      {n.eventos.length > 0 && (
        <section className="card text-sm">
          <h2 className="mb-2 font-semibold">Eventos</h2>
          <ul className="space-y-2">
            {n.eventos.map((e) => (
              <li key={e.id} className="border-b pb-2 last:border-0">
                <strong>{e.tipo}</strong> ({e.codigoEvento}) — {e.status} · {dataHora(e.dataRegistro ?? e.createdAt)}
                <div className="text-slate-600">{e.motivo}</div>
                {e.mensagemRejeicao && <div className="text-red-700">{e.mensagemRejeicao}</div>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {n.status === 'AUTORIZADA' && <CancelarNotaForm notaId={n.id} />}
    </div>
  );
}
