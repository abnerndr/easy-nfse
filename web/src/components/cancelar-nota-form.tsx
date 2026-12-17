'use client';

import { useActionState } from 'react';
import { cancelarNota, type FormState } from '@/app/actions';
import { Campo, FormMensagem, SubmitButton } from './ui';

export function CancelarNotaForm({ notaId }: { notaId: string }) {
  const [state, action] = useActionState<FormState, FormData>(cancelarNota, {});
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm('Cancelar esta NFS-e na Sefin? Esta ação não pode ser desfeita.')) e.preventDefault();
      }}
      className="card space-y-3"
    >
      <h2 className="text-sm font-semibold">Cancelar NFS-e</h2>
      <input type="hidden" name="id" value={notaId} />
      <Campo label="Motivo">
        <select name="codigoMotivo" className="input" defaultValue="1">
          <option value="1">1 — Erro na emissão</option>
          <option value="2">2 — Serviço não prestado</option>
          <option value="9">9 — Outros</option>
        </select>
      </Campo>
      <Campo label="Justificativa (15 a 255 caracteres)">
        <textarea name="motivo" required minLength={15} maxLength={255} rows={2} className="input" />
      </Campo>
      <FormMensagem state={state} />
      <SubmitButton className="btn-danger" pendente="Enviando evento…">
        Cancelar na Sefin
      </SubmitButton>
    </form>
  );
}
