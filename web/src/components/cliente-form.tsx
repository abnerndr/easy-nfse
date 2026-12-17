'use client';

import { useActionState } from 'react';
import { salvarCliente, type FormState } from '@/app/actions';
import type { Cliente } from '@/lib/types';
import { TomadorFields } from './tomador-fields';
import { Campo, FormMensagem, SubmitButton } from './ui';

export function ClienteForm({ cliente }: { cliente?: Cliente }) {
  const [state, action] = useActionState<FormState, FormData>(salvarCliente, {});
  return (
    <form action={action} className="card space-y-4">
      {cliente && <input type="hidden" name="id" value={cliente.id} />}
      <TomadorFields inicial={cliente} documentoFixo={!!cliente} />
      <Campo label="Nome fantasia (opcional)">
        <input name="nomeFantasia" defaultValue={cliente?.nomeFantasia ?? ''} className="input" />
      </Campo>
      <FormMensagem state={state} />
      <SubmitButton>{cliente ? 'Salvar alterações' : 'Cadastrar cliente'}</SubmitButton>
    </form>
  );
}
