'use client';

import { useFormStatus } from 'react-dom';
import type { FormState } from '@/app/actions';

export function SubmitButton({ children, className = 'btn-primary', pendente = 'Enviando…' }: { children: React.ReactNode; className?: string; pendente?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? pendente : children}
    </button>
  );
}

export function FormMensagem({ state }: { state: FormState }) {
  if (state.erro) return <p className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">{state.erro}</p>;
  if (state.ok) return <p className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{state.ok}</p>;
  return null;
}

export function Campo({ label, children, className = '' }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
    </label>
  );
}
