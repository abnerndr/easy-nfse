'use client';

import { useActionState } from 'react';
import { salvarEmitente, type FormState } from '@/app/actions';
import type { Emitente } from '@/lib/types';
import { Campo, FormMensagem, SubmitButton } from './ui';

export function EmitenteForm({ emitente }: { emitente?: Emitente }) {
  const [state, action] = useActionState<FormState, FormData>(salvarEmitente, {});
  const e = emitente;
  return (
    <form action={action} className="card grid gap-3 sm:grid-cols-6">
      {e && <input type="hidden" name="id" value={e.id} />}
      <Campo label="Razão social" className="sm:col-span-4">
        <input name="razaoSocial" defaultValue={e?.razaoSocial} required className="input" />
      </Campo>
      <Campo label="CNPJ" className="sm:col-span-2">
        <input name="cnpj" defaultValue={e?.cnpj} required={!e} disabled={!!e} className="input" />
      </Campo>
      <Campo label="Nome fantasia" className="sm:col-span-3">
        <input name="nomeFantasia" defaultValue={e?.nomeFantasia ?? ''} className="input" />
      </Campo>
      <Campo label="Inscrição municipal" className="sm:col-span-1">
        <input name="inscricaoMunicipal" defaultValue={e?.inscricaoMunicipal ?? ''} className="input" />
      </Campo>
      <Campo label="E-mail" className="sm:col-span-1">
        <input type="email" name="email" defaultValue={e?.email ?? ''} className="input" />
      </Campo>
      <Campo label="Telefone" className="sm:col-span-1">
        <input name="telefone" defaultValue={e?.telefone ?? ''} className="input" />
      </Campo>
      <Campo label="CEP" className="sm:col-span-1">
        <input name="cep" defaultValue={e?.cep} required className="input" />
      </Campo>
      <Campo label="Logradouro" className="sm:col-span-3">
        <input name="logradouro" defaultValue={e?.logradouro} required className="input" />
      </Campo>
      <Campo label="Número" className="sm:col-span-1">
        <input name="numero" defaultValue={e?.numero} required className="input" />
      </Campo>
      <Campo label="Complemento" className="sm:col-span-1">
        <input name="complemento" defaultValue={e?.complemento ?? ''} className="input" />
      </Campo>
      <Campo label="Bairro" className="sm:col-span-2">
        <input name="bairro" defaultValue={e?.bairro} required className="input" />
      </Campo>
      <Campo label="Município" className="sm:col-span-2">
        <input name="municipio" defaultValue={e?.municipio} required className="input" />
      </Campo>
      <Campo label="Código IBGE" className="sm:col-span-1">
        <input name="codigoMunicipioIbge" defaultValue={e?.codigoMunicipioIbge} required pattern="\d{7}" className="input" />
      </Campo>
      <Campo label="UF" className="sm:col-span-1">
        <input name="uf" defaultValue={e?.uf} required maxLength={2} className="input uppercase" />
      </Campo>
      <Campo label="Simples Nacional" className="sm:col-span-2">
        <select name="opcaoSimplesNacional" defaultValue={String(e?.opcaoSimplesNacional ?? 3)} className="input">
          <option value="1">1 — Não optante</option>
          <option value="2">2 — MEI</option>
          <option value="3">3 — ME/EPP</option>
        </select>
      </Campo>
      <Campo label="Regime de apuração (só ME/EPP)" className="sm:col-span-2">
        <select name="regimeApuracaoSN" defaultValue={e?.regimeApuracaoSN ? String(e.regimeApuracaoSN) : ''} className="input">
          <option value="">—</option>
          <option value="1">1 — Federais e municipal pelo SN</option>
          <option value="2">2 — Federais pelo SN, ISSQN fora</option>
          <option value="3">3 — Federais e municipal fora do SN</option>
        </select>
      </Campo>
      <Campo label="Regime especial" className="sm:col-span-1">
        <select name="regimeEspecialTributacao" defaultValue={String(e?.regimeEspecialTributacao ?? 0)} className="input">
          <option value="0">0 — Nenhum</option>
          <option value="1">1 — Ato cooperado</option>
          <option value="2">2 — Estimativa</option>
          <option value="3">3 — ME municipal</option>
          <option value="4">4 — Notário/registrador</option>
          <option value="5">5 — Profissional autônomo</option>
          <option value="6">6 — Sociedade de profissionais</option>
          <option value="9">9 — Outros</option>
        </select>
      </Campo>
      <Campo label="Série da DPS" className="sm:col-span-1">
        <input name="serieDpsPadrao" defaultValue={e?.serieDpsPadrao ?? '1'} pattern="\d{1,5}" className="input" />
      </Campo>
      <div className="space-y-3 sm:col-span-6">
        <FormMensagem state={state} />
        <SubmitButton>{e ? 'Salvar emitente' : 'Cadastrar emitente'}</SubmitButton>
      </div>
    </form>
  );
}
