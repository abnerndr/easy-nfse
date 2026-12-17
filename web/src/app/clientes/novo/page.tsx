import { ClienteForm } from '@/components/cliente-form';

export default function NovoClientePage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Novo cliente</h1>
      <ClienteForm />
    </div>
  );
}
