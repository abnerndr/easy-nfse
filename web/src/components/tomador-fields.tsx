'use client';

import { useState } from 'react';
import { Campo } from './ui';
import type { Cliente } from '@/lib/types';

/** Campos do tomador — usados no cadastro de cliente e na nota avulsa (prefixo "tomador."). */
export function TomadorFields({ prefixo = '', inicial, documentoFixo = false }: { prefixo?: string; inicial?: Partial<Cliente>; documentoFixo?: boolean }) {
  const n = (k: string) => `${prefixo}${k}`;
  const [tipo, setTipo] = useState(inicial?.tipoPessoa ?? 'JURIDICA');

  return (
    <div className="grid gap-3 sm:grid-cols-6">
      <Campo label="Tipo" className="sm:col-span-1">
        <select name={n('tipoPessoa')} value={tipo} onChange={(e) => setTipo(e.target.value as 'FISICA' | 'JURIDICA')} disabled={documentoFixo} className="input">
          <option value="JURIDICA">CNPJ</option>
          <option value="FISICA">CPF</option>
        </select>
      </Campo>
      <Campo label={tipo === 'FISICA' ? 'CPF' : 'CNPJ'} className="sm:col-span-2">
        <input name={n('documento')} defaultValue={inicial?.documento} required={!documentoFixo} disabled={documentoFixo} className="input" />
      </Campo>
      <Campo label={tipo === 'FISICA' ? 'Nome' : 'Razão social'} className="sm:col-span-3">
        <input name={n('nome')} defaultValue={inicial?.nome} required maxLength={300} className="input" />
      </Campo>
      <Campo label="Inscrição municipal" className="sm:col-span-2">
        <input name={n('inscricaoMunicipal')} defaultValue={inicial?.inscricaoMunicipal ?? ''} className="input" />
      </Campo>
      <Campo label="E-mail" className="sm:col-span-2">
        <input type="email" name={n('email')} defaultValue={inicial?.email ?? ''} className="input" />
      </Campo>
      <Campo label="Telefone" className="sm:col-span-2">
        <input name={n('telefone')} defaultValue={inicial?.telefone ?? ''} className="input" />
      </Campo>
      <Campo label="CEP" className="sm:col-span-1">
        <input name={n('cep')} defaultValue={inicial?.cep} required className="input" />
      </Campo>
      <Campo label="Logradouro" className="sm:col-span-3">
        <input name={n('logradouro')} defaultValue={inicial?.logradouro} required className="input" />
      </Campo>
      <Campo label="Número" className="sm:col-span-1">
        <input name={n('numero')} defaultValue={inicial?.numero} required className="input" />
      </Campo>
      <Campo label="Complemento" className="sm:col-span-1">
        <input name={n('complemento')} defaultValue={inicial?.complemento ?? ''} className="input" />
      </Campo>
      <Campo label="Bairro" className="sm:col-span-2">
        <input name={n('bairro')} defaultValue={inicial?.bairro} required className="input" />
      </Campo>
      <Campo label="Município" className="sm:col-span-2">
        <input name={n('municipio')} defaultValue={inicial?.municipio} required className="input" />
      </Campo>
      <Campo label="Código IBGE" className="sm:col-span-1">
        <input name={n('codigoMunicipioIbge')} defaultValue={inicial?.codigoMunicipioIbge} required pattern="\d{7}" title="7 dígitos" className="input" />
      </Campo>
      <Campo label="UF" className="sm:col-span-1">
        <input name={n('uf')} defaultValue={inicial?.uf} required maxLength={2} className="input uppercase" />
      </Campo>
    </div>
  );
}
