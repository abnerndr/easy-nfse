'use client';

import { useActionState } from 'react';
import { enviarCertificado, type FormState } from '@/app/actions';
import { Campo, FormMensagem, SubmitButton } from './ui';

export function CertificadoForm() {
  const [state, action] = useActionState<FormState, FormData>(enviarCertificado, {});
  return (
    <form action={action} className="card space-y-3">
      <Campo label="Arquivo do certificado A1 (.pfx / .p12)">
        <input type="file" name="pfx" accept=".pfx,.p12" required className="input" />
      </Campo>
      <Campo label="Senha do certificado">
        <input type="password" name="senha" required autoComplete="off" className="input" />
      </Campo>
      <p className="text-xs text-slate-500">
        O arquivo e a senha são cifrados com AES-256-GCM antes de ir para o banco. O certificado anterior é desativado.
      </p>
      <FormMensagem state={state} />
      <SubmitButton pendente="Importando…">Importar certificado</SubmitButton>
    </form>
  );
}
