'use client';

import { useActionState, useState } from 'react';
import { emitirNota, type FormState } from '@/app/actions';
import { TomadorFields } from './tomador-fields';
import { Campo, FormMensagem, SubmitButton } from './ui';

interface Props {
  clientes: { id: string; nome: string; documento: string }[];
  clienteIdInicial?: string;
  modoInicial?: 'vinculada' | 'avulsa';
  /** 1 = Não optante, 2 = MEI, 3 = ME/EPP (Simples) */
  opcaoSimplesNacional: number;
}

export function EmitirNotaForm({ clientes, clienteIdInicial, modoInicial, opcaoSimplesNacional }: Props) {
  const [state, action] = useActionState<FormState, FormData>(emitirNota, {});
  const [modo, setModo] = useState<'vinculada' | 'avulsa'>(modoInicial ?? (clienteIdInicial || clientes.length ? 'vinculada' : 'avulsa'));
  // Uma chave por tela: reenviar o formulário (duplo clique, F5) não gera nota duplicada
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const regime = opcaoSimplesNacional === 3 ? 'sn' : opcaoSimplesNacional === 1 ? 'normal' : 'mei';

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <input type="hidden" name="modo" value={modo} />
      <input type="hidden" name="regimeTributos" value={regime} />

      <section className="card space-y-4">
        <div className="flex gap-2">
          {(['vinculada', 'avulsa'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModo(m)}
              className={modo === m ? 'btn-primary' : 'btn-secondary'}
            >
              {m === 'vinculada' ? 'Cliente cadastrado' : 'Nota avulsa'}
            </button>
          ))}
        </div>
        {modo === 'vinculada' ? (
          <Campo label="Cliente (tomador)">
            <select name="clienteId" defaultValue={clienteIdInicial ?? ''} required className="input">
              <option value="">Selecione…</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome} — {c.documento}
                </option>
              ))}
            </select>
          </Campo>
        ) : (
          <>
            <p className="text-sm text-slate-500">Os dados do tomador ficam gravados só nesta nota (pasta “Notas avulsas”).</p>
            <TomadorFields prefixo="tomador." />
          </>
        )}
      </section>

      <section className="card grid gap-3 sm:grid-cols-6">
        <h2 className="text-sm font-semibold sm:col-span-6">Serviço</h2>
        <Campo label="Competência" className="sm:col-span-2">
          <input type="date" name="competencia" defaultValue={hoje} required className="input" />
        </Campo>
        <Campo label="Cód. tributação nacional (cTribNac)" className="sm:col-span-2">
          <input name="codigoTributacaoNacional" required pattern="\d{6}" placeholder="ex.: 010701" title="6 dígitos" className="input" />
        </Campo>
        <Campo label="Cód. tributação municipal (opcional)" className="sm:col-span-1">
          <input name="codigoTributacaoMunicipal" pattern="\d{3}" className="input" />
        </Campo>
        <Campo label="Código NBS (opcional)" className="sm:col-span-1">
          <input name="codigoNbs" pattern="\d{9}" className="input" />
        </Campo>
        <Campo label="Descrição do serviço" className="sm:col-span-6">
          <textarea name="descricao" required maxLength={2000} rows={3} className="input" />
        </Campo>
        <Campo label="Município da prestação (IBGE) — vazio = município do emitente" className="sm:col-span-3">
          <input name="codigoMunicipioPrestacao" pattern="\d{7}" className="input" />
        </Campo>
      </section>

      <section className="card grid gap-3 sm:grid-cols-6">
        <h2 className="text-sm font-semibold sm:col-span-6">Valores</h2>
        <Campo label="Valor do serviço (R$)" className="sm:col-span-2">
          <input type="number" name="valorServico" step="0.01" min="0.01" required className="input" />
        </Campo>
        {regime !== 'mei' && (
          <Campo label="Alíquota ISS (%)" className="sm:col-span-1">
            <input type="number" name="aliquotaIss" step="0.01" min="0" max="5" className="input" />
          </Campo>
        )}
        <label className="flex items-end gap-2 pb-2 text-sm sm:col-span-2">
          <input type="checkbox" name="issRetido" /> ISS retido pelo tomador
        </label>
        {regime === 'sn' && (
          <Campo label="% aprox. tributos (Simples)" className="sm:col-span-2">
            <input type="number" name="pTotTribSN" step="0.01" min="0" max="100" required className="input" />
          </Campo>
        )}
        {regime === 'normal' && (
          <>
            <Campo label="% tributos federais" className="sm:col-span-2">
              <input type="number" name="pFed" step="0.01" min="0" max="100" required className="input" />
            </Campo>
            <Campo label="% tributos estaduais" className="sm:col-span-2">
              <input type="number" name="pEst" step="0.01" min="0" max="100" defaultValue="0" className="input" />
            </Campo>
            <Campo label="% tributos municipais" className="sm:col-span-2">
              <input type="number" name="pMun" step="0.01" min="0" max="100" required className="input" />
            </Campo>
          </>
        )}
      </section>

      <FormMensagem state={state} />
      <SubmitButton pendente="Emitindo na Sefin…">Emitir NFS-e</SubmitButton>
    </form>
  );
}
